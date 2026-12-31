// Loads the records repo, checks it, and joins records into the shapes pages need.
// Reads only the folders named in TYPES; anything else in the repo (drafts, raw
// material) is never read.
import fs from "node:fs";
import path from "node:path";
import * as yaml from "js-yaml";
import Ajv from "ajv/dist/2020.js";
import markdownIt from "markdown-it";
import initBib, { parseVerbatim } from "@retorquere/bibtex-parser";
import { makeConverter } from "./latex.js";

// The .bib parser is WebAssembly and must be loaded first.
await initBib({
  module_or_path: fs.readFileSync(new URL(import.meta.resolve("@retorquere/bibtex-parser").replace(/index\.js$/, "bibtex_parser_bg.wasm"))),
});

const TYPES = ["publications", "talks", "events", "education", "positions", "awards",
  "teaching", "courses", "service"];
// Every field publications.bib may use. A typo in a field name fails the build.
const BIB_FIELDS = new Set(["title", "author", "date", "year", "journaltitle", "journal", "booktitle",
  "volume", "number", "pages", "series", "doi", "eprint", "eprinttype", "eprintclass", "pubstate",
  "abstract", "ids", "related", "type", "institution", "publisher", "location", "url"]);

export function recordsDir() {
  return path.resolve(process.env.RECORDS_DIR ?? new URL("../../guilhermezeus-records", import.meta.url).pathname);
}

// CORE_SCHEMA: no timestamp type, so 2025-03-08 stays the string "2025-03-08".
// A bare year (`date: 2023`) reads as a number, so turn date fields back into text.
const DATE_KEYS = new Set(["date", "start", "end", "dates"]);
function datesAsText(value, key) {
  if (DATE_KEYS.has(key) && typeof value === "number") return String(value);
  if (value && typeof value === "object" && !Array.isArray(value))
    for (const k of Object.keys(value)) value[k] = datesAsText(value[k], k);
  if (Array.isArray(value)) value.forEach((v) => datesAsText(v));
  return value;
}
const readYaml = (file) => datesAsText(yaml.load(fs.readFileSync(file, "utf8"), { schema: yaml.CORE_SCHEMA }) ?? {});

export function loadRecords(dir = recordsDir()) {
  const errors = [];
  const ajv = new Ajv({ allErrors: true });
  for (const f of fs.readdirSync(path.join(dir, "schemas")))
    ajv.addSchema(JSON.parse(fs.readFileSync(path.join(dir, "schemas", f), "utf8")));

  // 1. YAML records: one file per record, the ID is the file name.
  const db = {};
  for (const type of TYPES) {
    db[type] = {};
    const validate = ajv.getSchema(`${type}.json`);
    for (const f of fs.readdirSync(path.join(dir, type)).sort()) {
      if (type === "publications" && f === "publications.bib") continue;
      // A misnamed file (e.g. .yml) would otherwise be silently left out of the site.
      if (!/^[a-z0-9][a-z0-9.-]*\.yaml$/.test(f)) {
        errors.push(`${type}/${f}: file name must be a lowercase ID ending in .yaml`);
        continue;
      }
      const id = f.slice(0, -5);
      const where = `${type}/${f}`;
      let rec;
      try { rec = readYaml(path.join(dir, type, f)); }
      catch (e) { errors.push(`${where}: ${e.message}`); continue; }
      if (!validate(rec))
        for (const e of validate.errors) errors.push(`${where}: ${e.instancePath || "(record)"} ${e.message}${e.params?.additionalProperty ? `: "${e.params.additionalProperty}"` : ""}`);
      db[type][id] = { id, ...rec };
    }
  }

  // 2. Publications: .bib entries (citation details) + website-details files, matched by key.
  const bibFile = path.join(dir, "publications", "publications.bib");
  const bib = parseVerbatim(fs.readFileSync(bibFile, "utf8"));
  for (const e of bib.errors ?? []) errors.push(`publications.bib: ${e.error ?? e.message ?? JSON.stringify(e)}`);
  const details = db.publications;
  db.publications = {};
  const aliases = {};
  for (const entry of bib.entries) {
    const key = entry.key;
    const fields = entry.fields;
    const site = details[key] ?? { id: key };
    if (db.publications[key]) errors.push(`publications.bib: key ${key} used twice`);
    for (const f of Object.keys(fields)) if (!BIB_FIELDS.has(f)) errors.push(`publications.bib ${key}: unknown field "${f}"`);
    if (fields.date && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(fields.date)) errors.push(`publications.bib ${key}: date must be YYYY, YYYY-MM or YYYY-MM-DD`);
    for (const f of Object.keys(site)) if (BIB_FIELDS.has(f)) errors.push(`publications/${key}.yaml: "${f}" belongs in publications.bib`);
    if (!fields.title || !fields.author || !fields.date) errors.push(`publications.bib ${key}: needs title, author and date`);
    for (const alias of (fields.ids ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
      if (aliases[alias]) errors.push(`publications.bib: alias ${alias} used twice`);
      aliases[alias] = key;
    }
    db.publications[key] = { ...site, id: key, type: entry.type, bib: fields };
  }
  for (const key of Object.keys(details))
    if (!db.publications[key]) errors.push(`publications/${key}.yaml: no .bib entry with key ${key}`);

  // 3. Links between records must point to existing IDs.
  for (const t of Object.values(db.talks)) {
    if (t.event && !db.events[t.event]) errors.push(`talks/${t.id}.yaml: event ${t.event} does not exist`);
    if (t.same_as && !db.talks[t.same_as]) errors.push(`talks/${t.id}.yaml: same_as ${t.same_as} does not exist`);
    for (const p of t.publications ?? [])
      if (!db.publications[p]) errors.push(`talks/${t.id}.yaml: publication ${p} does not exist`);
  }

  for (const [type, field, target] of [["education", "theses", "publications"],
    ["positions", "publications", "publications"], ["awards", "event", "events"]])
    for (const r of Object.values(db[type]))
      for (const ref of [r[field] ?? []].flat().map((x) => (typeof x === "object" ? x.id : x)))
        if (!db[target][ref]) errors.push(`${type}/${r.id}.yaml: ${field} ${ref} does not exist`);



  // Service sub-items are one level deep.
  for (const s of Object.values(db.service)) {
    const parent = db.service[s.part_of];
    if (s.part_of && !parent) errors.push(`service/${s.id}.yaml: part_of ${s.part_of} does not exist`);
    else if (parent && (parent === s || parent.part_of))
      errors.push(`service/${s.id}.yaml: part_of must point to a record that is not itself a sub-item`);
  }

  // 4. Every text field must convert (allowed LaTeX only, valid math).
  const macros = fs.existsSync(path.join(dir, "macros.yaml")) ? readYaml(path.join(dir, "macros.yaml")) : {};
  const tex = makeConverter(macros);
  const conv = (fn, s, where) => { try { return fn(s, where); } catch (e) { errors.push(e.message); return ""; } };
  for (const p of Object.values(db.publications)) {
    const w = `publications.bib ${p.id}`;
    // Venue fields may hold LaTeX (e.g. `\&`), so they are converted like titles.
    p.bibHtml = {};
    for (const f of ["journaltitle", "journal", "booktitle", "series", "publisher", "institution", "location"])
      if (p.bib[f]) p.bibHtml[f] = conv(tex.inline, p.bib[f], `${w} ${f}`);
    p.authorList = (p.bib.author ?? "").split(/\s+and\s+/).map((a) => {
      const [last, first] = a.split(",").map((x) => x.trim());
      return conv(tex.inline, first ? `${first} ${last}` : last, `${w} author`);
    });
    p.titleHtml = conv(tex.inline, p.bib.title ?? "", `${w} title`);
    p.abstractHtml = p.bib.abstract ? conv(tex.block, p.bib.abstract, `${w} abstract`) : "";
  }
  for (const t of Object.values(db.talks)) {
    t.titleHtml = conv(tex.inline, t.title ?? "", `talks/${t.id}.yaml title`);
    t.abstractHtml = t.abstract ? conv(tex.block, t.abstract, `talks/${t.id}.yaml abstract`) : "";
  }

  // 5. Personal details (one file, not a record type).
  let profile;
  try { profile = readYaml(path.join(dir, "profile.yaml")); }
  catch (e) { errors.push(`profile.yaml: ${e.message}`); }
  if (profile) {
    const validate = ajv.getSchema("profile.json");
    if (!validate(profile))
      for (const e of validate.errors) errors.push(`profile.yaml: ${e.instancePath || "(file)"} ${e.message}`);
    else {
      const md = markdownIt();
      for (const f of ["position", "bio", "name_note"])
        for (const lang of Object.keys(profile[f])) profile[f][lang] = md.renderInline(profile[f][lang]);
    }
  }

  // 6. Portuguese for record values: a map from the English text, as written in the record.
  const glossaryFile = path.join(dir, "translations", "pt-BR.yaml");
  let glossary = {};
  if (fs.existsSync(glossaryFile)) {
    try { glossary = readYaml(glossaryFile); }
    catch (e) { errors.push(`translations/pt-BR.yaml: ${e.message}`); }
    for (const [en, pt] of Object.entries(glossary))
      if (typeof pt !== "string" || !pt) errors.push(`translations/pt-BR.yaml: "${en}" needs a text value`);
  }

  if (errors.length) {
    const err = new Error(`Records check failed (${errors.length}):\n  - ${errors.join("\n  - ")}`);
    err.recordErrors = errors;
    throw err;
  }
  return { db, aliases, macros, profile, glossary };
}
