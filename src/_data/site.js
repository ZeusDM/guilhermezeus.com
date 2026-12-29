// Global data for every page. Throws (so the build fails) if any record is wrong.
import { loadRecords } from "../../lib/records.js";
import { buildViews } from "../../lib/views.js";
import { loadErrata } from "../../lib/errata.js";

export default async function () {
  const records = loadRecords();
  const views = buildViews(records);
  for (const p of views.publications) {
    const record = records.db.publications[p.id];
    p.errata = record.errata ? await loadErrata(record, records.macros) : null;
  }
  globalThis.__siteViews = views;
  return views;
}
