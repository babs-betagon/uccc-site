// UCCC online applications — the only write path into the database and the documents bucket.
//
// POST { action: "start",   kind, fields, files: [{ field, name, type, size }] }
//   → validates against forms.json, creates a draft, returns { id, ref, token, uploads: [{ field, signedUrl }], fee_paise }
// POST { action: "confirm", id, token }       → checks every required document arrived, marks the application submitted
// POST { action: "pay",     id, token }       → creates (or reuses) a Razorpay order for the fee
// POST { action: "verify",  id, token, razorpay_order_id, razorpay_payment_id, razorpay_signature } → marks paid
//
// Secrets (set in Supabase → Edge Functions → Secrets): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, ALLOWED_ORIGINS (comma-separated),
// SHEETS_WEBHOOK_URL + SHEETS_WEBHOOK_SECRET (office Google Sheet, see integrations/google-sheet/Code.gs).
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import formsDoc from "./forms.json" with { type: "json" };

type Field = {
  name: string; label: string; type: string; required?: boolean; options?: string[];
  showIf?: { field: string; equals?: string; in?: string[] }; min?: number; max?: number; pattern?: string; accept?: string;
};
type Form = { kind: string; identity: { name: string; email: string; phone: string }; sections: { fields: Field[] }[]; declarations: { name: string }[] };

const FORMS = new Map<string, Form>((formsDoc.forms as Form[]).map((f) => [f.kind, f]));
const CONSENT = formsDoc.consent.name;
const BUCKET = "application-files";
const MAX_FILE = 5 * 1024 * 1024;
const MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://uccc.in").split(",").map((s) => s.trim());

function cors(origin: string | null) {
  const ok = origin && (ALLOWED.includes(origin) || /^https:\/\/uccc-site-[a-z0-9-]+\.vercel\.app$/.test(origin) || /^http:\/\/localhost:\d+$/.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ALLOWED[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

// ---- Office Google Sheet (best effort: never blocks or fails the applicant's request) ----
const SHEET_URL = Deno.env.get("SHEETS_WEBHOOK_URL");
const SHEET_SECRET = Deno.env.get("SHEETS_WEBHOOK_SECRET");

async function postSheet(payload: Record<string, unknown>) {
  if (!SHEET_URL || !SHEET_SECRET) return false;
  const res = await fetch(SHEET_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, secret: SHEET_SECRET }), redirect: "follow" });
  const out = await res.json().catch(() => ({}));
  if (!out.ok) console.error("sheet sync failed", res.status, out.error);
  return out.ok === true;
}

// deno-lint-ignore no-explicit-any
async function syncToSheet(app: any) {
  const form = FORMS.get(app.kind)!;
  const labels = new Map(form.sections.flatMap((s) => s.fields).map((f) => [f.name, f]));
  const fields: Record<string, string> = {};
  for (const [name, f] of labels) {
    if (f.type === "file") continue;
    const v = app.data[name];
    if (v !== undefined && v !== null && v !== "") fields[f.label] = String(v);
  }
  const files = [];
  for (const f of app.files as { field: string; name: string; path: string }[]) {
    const { data } = await db.storage.from(BUCKET).createSignedUrl(f.path, 900);
    if (data?.signedUrl) files.push({ label: labels.get(f.field)?.label ?? f.field, name: f.name, url: data.signedUrl });
  }
  const ok = await postSheet({
    action: "submitted", ref: app.ref, kind: app.kind, submitted_at: app.submitted_at, fee_paise: app.fee_paise,
    payment_status: app.payment_status, fields, files, declarations_count: form.declarations.length + 1,
  });
  if (ok) await db.from("applications").update({ sheet_synced_at: new Date().toISOString() }).eq("id", app.id);
}

function inBackground(p: Promise<unknown>) {
  const task = p.catch((e) => console.error("background task failed", e));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(task);
}

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function visible(f: Field, values: Record<string, unknown>) {
  if (!f.showIf) return true;
  const v = String(values[f.showIf.field] ?? "");
  if (f.showIf.equals !== undefined) return v === f.showIf.equals;
  if (f.showIf.in) return f.showIf.in.includes(v);
  return true;
}

function validate(form: Form, raw: Record<string, unknown>, files: { field: string; name: string; type: string; size: number }[]) {
  const data: Record<string, string | number | boolean> = {};
  const fileFields: Field[] = [];
  for (const section of form.sections) {
    for (const f of section.fields) {
      if (!visible(f, raw)) continue;
      if (f.type === "file") { fileFields.push(f); continue; }
      const v = raw[f.name];
      const empty = v === undefined || v === null || String(v).trim() === "";
      if (empty) { if (f.required) throw new HttpError(422, `${f.label} is required`); continue; }
      let s = String(v).trim();
      const max = f.type === "textarea" ? 4000 : 300;
      if (s.length > max) throw new HttpError(422, `${f.label} is too long`);
      if (f.options && !f.options.includes(s)) throw new HttpError(422, `${f.label}: invalid choice`);
      if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new HttpError(422, "Enter a valid email address");
      if (f.type === "tel") { s = s.replace(/[^\d+]/g, ""); if (s.replace(/\D/g, "").length < 10) throw new HttpError(422, `${f.label}: enter a valid number`); }
      if (f.pattern && !new RegExp(`^(?:${f.pattern})$`).test(s)) throw new HttpError(422, `${f.label} is not valid`);
      if (f.type === "number") {
        const n = Number(s);
        if (!Number.isFinite(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) throw new HttpError(422, `${f.label} is not valid`);
        data[f.name] = n; continue;
      }
      data[f.name] = s;
    }
  }
  for (const d of [...form.declarations.map((x) => x.name), CONSENT]) {
    if (raw[d] !== true) throw new HttpError(422, "Please accept all declarations");
    data[d] = true;
  }
  const byField = new Map(files.map((f) => [f.field, f]));
  if (byField.size !== files.length || files.length > 12) throw new HttpError(422, "Invalid documents");
  const allowedNames = new Set(fileFields.map((f) => f.name));
  for (const f of files) {
    if (!allowedNames.has(f.field)) throw new HttpError(422, "Unexpected document");
    if (!MIME.has(f.type)) throw new HttpError(422, "Documents must be PDF, JPG or PNG");
    if (!(f.size > 0 && f.size <= MAX_FILE)) throw new HttpError(422, "Each document must be under 5 MB");
  }
  for (const f of fileFields) if (f.required && !byField.has(f.name)) throw new HttpError(422, `${f.label} is required`);
  return data;
}

async function loadOwned(id: unknown, token: unknown) {
  if (typeof id !== "string" || typeof token !== "string" || token.length < 32) throw new HttpError(400, "Bad request");
  const { data, error } = await db.from("applications").select("*").eq("id", id).maybeSingle();
  if (error || !data) throw new HttpError(404, "Application not found");
  if (!safeEqual(data.access_token_hash, await sha256(token))) throw new HttpError(403, "Not allowed");
  return data;
}

async function start(body: Record<string, unknown>) {
  const form = FORMS.get(String(body.kind));
  if (!form) throw new HttpError(400, "Unknown form");
  if (body.website) throw new HttpError(400, "Bad request"); // honeypot
  const raw = (body.fields ?? {}) as Record<string, unknown>;
  const files = (Array.isArray(body.files) ? body.files : []) as { field: string; name: string; type: string; size: number }[];
  const data = validate(form, raw, files);

  const { data: fee } = await db.from("application_fees").select("amount_paise").eq("kind", form.kind).single();
  const { data: ref, error: refErr } = await db.rpc("next_application_ref", { p_kind: form.kind });
  if (refErr) throw refErr;
  const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
  const id = crypto.randomUUID();
  const stored = files.map((f) => ({
    field: f.field, name: String(f.name).slice(0, 200), type: f.type, size: f.size,
    // The id suffix keeps paths unique even if the reference sequence is ever reset.
    path: `${new Date().getFullYear()}/${ref}-${id.slice(0, 8)}/${f.field}.${EXT[f.type]}`,
  }));

  const { error } = await db.from("applications").insert({
    id, ref, kind: form.kind,
    applicant_name: String(data[form.identity.name]), email: String(data[form.identity.email]).toLowerCase(), phone: String(data[form.identity.phone]),
    data, files: stored, access_token_hash: await sha256(token),
    fee_paise: fee?.amount_paise ?? null, payment_status: fee?.amount_paise ? "pending" : "not_required",
  });
  if (error) throw error;

  const uploads = [];
  for (const f of stored) {
    const { data: signed, error: sErr } = await db.storage.from(BUCKET).createSignedUploadUrl(f.path);
    if (sErr) throw sErr;
    uploads.push({ field: f.field, signedUrl: signed.signedUrl });
  }
  return { id, ref, token, uploads, fee_paise: fee?.amount_paise ?? null };
}

async function confirm(body: Record<string, unknown>) {
  const app = await loadOwned(body.id, body.token);
  if (app.status === "draft") {
    for (const f of app.files as { path: string }[]) {
      const dir = f.path.slice(0, f.path.lastIndexOf("/"));
      const name = f.path.slice(f.path.lastIndexOf("/") + 1);
      const { data } = await db.storage.from(BUCKET).list(dir, { search: name });
      if (!data?.some((o) => o.name === name)) throw new HttpError(409, "A document did not finish uploading. Please try again.");
    }
    const submittedAt = new Date().toISOString();
    const { error } = await db.from("applications").update({ status: "submitted", submitted_at: submittedAt }).eq("id", app.id);
    if (error) throw error;
    inBackground(syncToSheet({ ...app, status: "submitted", submitted_at: submittedAt }));
  }
  return { ref: app.ref, fee_paise: app.fee_paise, payment_status: app.payment_status };
}

function razorpayKeys() {
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const secret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!keyId || !secret) throw new HttpError(503, "Online payment is not enabled yet. The Chamber office will contact you about the fee.");
  return { keyId, secret };
}

async function pay(body: Record<string, unknown>) {
  const app = await loadOwned(body.id, body.token);
  if (app.status === "draft") throw new HttpError(409, "Submit the application first");
  if (!app.fee_paise || app.payment_status === "not_required") throw new HttpError(409, "No online fee for this application");
  if (app.payment_status === "paid") return { already_paid: true, ref: app.ref };
  const { keyId, secret } = razorpayKeys();
  let orderId = app.razorpay_order_id as string | null;
  if (!orderId) {
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(`${keyId}:${secret}`) },
      body: JSON.stringify({ amount: app.fee_paise, currency: "INR", receipt: app.ref, notes: { ref: app.ref, kind: app.kind } }),
    });
    if (!res.ok) throw new HttpError(502, "Could not start payment. Please try again.");
    orderId = (await res.json()).id;
    await db.from("applications").update({ razorpay_order_id: orderId }).eq("id", app.id);
  }
  return { key_id: keyId, order_id: orderId, amount: app.fee_paise, ref: app.ref, name: app.applicant_name, email: app.email, phone: app.phone };
}

async function verify(body: Record<string, unknown>) {
  const app = await loadOwned(body.id, body.token);
  const { secret } = razorpayKeys();
  const orderId = String(body.razorpay_order_id ?? "");
  const paymentId = String(body.razorpay_payment_id ?? "");
  const signature = String(body.razorpay_signature ?? "");
  if (orderId !== app.razorpay_order_id) throw new HttpError(400, "Order mismatch");
  if (!safeEqual(await hmac(secret, `${orderId}|${paymentId}`), signature)) throw new HttpError(400, "Payment could not be verified");
  if (app.payment_status !== "paid") {
    const paidAt = new Date().toISOString();
    await db.from("applications").update({ payment_status: "paid", razorpay_payment_id: paymentId, paid_at: paidAt }).eq("id", app.id);
    inBackground(postSheet({ action: "payment", ref: app.ref, payment_status: "paid", payment_id: paymentId, paid_at: paidAt }));
  }
  return { ref: app.ref, payment_status: "paid" };
}

Deno.serve(async (req) => {
  const headers = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  try {
    const body = await req.json();
    const handler = ({ start, confirm, pay, verify } as Record<string, (b: Record<string, unknown>) => Promise<unknown>>)[body?.action];
    if (!handler) throw new HttpError(400, "Unknown action");
    return new Response(JSON.stringify(await handler(body)), { headers });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    return new Response(JSON.stringify({ error: status === 500 ? "Something went wrong. Please try again." : (e as Error).message }), { status, headers });
  }
});
