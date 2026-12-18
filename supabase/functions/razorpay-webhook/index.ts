// Razorpay webhook: marks an application paid even if the applicant closed the tab before the
// browser-side verification ran. Configure in Razorpay Dashboard → Webhooks:
//   URL: https://<project-ref>.supabase.co/functions/v1/razorpay-webhook   Events: payment.captured, order.paid
// Secret: RAZORPAY_WEBHOOK_SECRET (Supabase → Edge Functions → Secrets). Deploy with verify_jwt = false.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const SHEET_URL = Deno.env.get("SHEETS_WEBHOOK_URL");
const SHEET_SECRET = Deno.env.get("SHEETS_WEBHOOK_SECRET");
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const enc = new TextEncoder();

async function hmacHex(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(body)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
  if (!secret) return new Response("Webhook not configured", { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  const expected = await hmacHex(secret, raw);
  if (sig.length !== expected.length || [...sig].reduce((d, c, i) => d | (c.charCodeAt(0) ^ expected.charCodeAt(i)), 0) !== 0) {
    return new Response("Invalid signature", { status: 401 });
  }
  const evt = JSON.parse(raw);
  const payment = evt?.payload?.payment?.entity;
  const orderId = payment?.order_id ?? evt?.payload?.order?.entity?.id;
  if ((evt.event === "payment.captured" || evt.event === "order.paid") && orderId) {
    const { data: app } = await db.from("applications").select("id, ref, fee_paise, payment_status").eq("razorpay_order_id", orderId).maybeSingle();
    if (app && app.payment_status !== "paid" && (!payment || payment.amount === app.fee_paise)) {
      const paidAt = new Date().toISOString();
      await db.from("applications").update({ payment_status: "paid", razorpay_payment_id: payment?.id ?? null, paid_at: paidAt }).eq("id", app.id);
      if (SHEET_URL && SHEET_SECRET) {
        await fetch(SHEET_URL, {
          method: "POST", headers: { "Content-Type": "application/json" }, redirect: "follow",
          body: JSON.stringify({ action: "payment", ref: app.ref, payment_status: "paid", payment_id: payment?.id, paid_at: paidAt, secret: SHEET_SECRET }),
        }).catch((e) => console.error("sheet sync failed", e));
      }
    }
  }
  return new Response("ok");
});
