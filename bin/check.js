#!/usr/bin/env node
// `npm run check`: checks the records repo without building the site.
// The records repo's CI runs this same command on every push.
import { loadRecords, recordsDir } from "../lib/records.js";
import { buildViews } from "../lib/views.js";
try {
  const records = loadRecords();
  const { db } = records;
  // A missing translation shows the English text, so it warns instead of failing.
  const { untranslated } = buildViews(records);
  if (untranslated.length)
    console.warn(`No Portuguese in translations/pt-BR.yaml for:\n  - ${untranslated.join("\n  - ")}`);
  const n = Object.values(db).reduce((s, t) => s + Object.keys(t).length, 0);
  console.log(`Records OK: ${n} records in ${recordsDir()}`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
