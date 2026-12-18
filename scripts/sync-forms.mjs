// Generates supabase/functions/applications/forms.json (the validation rules the server uses)
// from src/data/forms.json (the full form definitions the website renders).
// `node scripts/sync-forms.mjs --check` fails if the server copy is stale.
import { readFileSync, writeFileSync } from "node:fs";
const KEEP = ["name", "label", "type", "required", "options", "showIf", "min", "max", "pattern"];
const pick = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => keys.includes(k)));
const d = JSON.parse(readFileSync("src/data/forms.json", "utf8"));
const out = JSON.stringify({
  consent: { name: d.consent.name },
  forms: d.forms.map((f) => ({
    kind: f.kind,
    identity: f.identity,
    sections: f.sections.map((s) => ({ fields: s.fields.map((x) => pick(x, KEEP)) })),
    declarations: f.declarations.map((x) => ({ name: x.name })),
  })),
});
const target = "supabase/functions/applications/forms.json";
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== out) {
    console.error("forms.json is out of sync: run `npm run sync-forms` and redeploy the `applications` Edge Function.");
    process.exit(1);
  }
} else writeFileSync(target, out);
