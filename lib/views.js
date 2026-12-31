// Turns checked records into the data each page shows. All sorting, grouping and
// joins live here, so the WebC templates only print fields. Every printed field is
// HTML holding both languages (see lib/i18n.js).
import { bi, biHtml, escapeHtml, translator } from "./i18n.js";

const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"],
  pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
    "agosto", "setembro", "outubro", "novembro", "dezembro"],
};
const SHORT_MONTHS = {
  en: MONTHS.en.map((m) => m.slice(0, 3)),
  pt: ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."],
};

// Pages show months, never days (records keep the exact day). `short` abbreviates
// months to three letters, as the CV does.
export function formatDate(d, short = false, lang = "en") {
  if (!d) return "";
  if (typeof d === "object") return formatPeriod(d.start, d.end, short, lang);
  const [y, m] = d.split("-");
  if (!m) return y;
  // Portuguese writes "setembro de 2020", but "set. 2020" when abbreviated.
  return `${monthName(m, short, lang)}${lang === "pt" && !short ? " de" : ""} ${y}`;
}
const monthName = (m, short, lang) => (short ? SHORT_MONTHS : MONTHS)[lang][m - 1];
const date = (d, short) => bi(formatDate(d, short), formatDate(d, short, "pt"));

// "Sep 2020 – May 2024", "Sep – Dec 2022" within one year, "Jul 2026" within one month.
function formatPeriod(start, end, short, lang) {
  const [from, to] = [formatDate(start, short, lang), formatDate(end, short, lang)];
  if (from === to) return from;
  const [y1, m1] = start.split("-");
  const [y2, m2] = end.split("-");
  return y1 === y2 && m1 && m2 ? `${monthName(m1, short, lang)} – ${to}` : `${from} – ${to}`;
}
const sortKey = (d) => (typeof d === "object" ? d.start : d) ?? "";
const newestFirst = (get) => (a, b) => sortKey(get(b)).localeCompare(sortKey(get(a)));

// Publications are ordered by when they were first posted: an arXiv ID (YYMM.NNNNN)
// gives the submission month, and the ID's sequence number orders papers in the same month.
const arxivOrDate = (p) => {
  const id = p.bib.eprinttype === "arxiv" ? p.bib.eprint : "";
  return /^\d{4}\.\d{4,5}$/.test(id) ? `20${id.slice(0, 2)}-${id.slice(2, 4)}-${id}` : p.bib.date;
};

const PUBSTATE = {
  submitted: ["Submitted", "Submetido"], accepted: ["Accepted", "Aceito"],
  inpress: ["To appear", "No prelo"], forthcoming: ["To appear", "No prelo"],
};
const THESIS = {
  mathesis: bi("Master’s thesis", "Dissertação de mestrado"),
  bathesis: bi("Bachelor’s thesis", "Monografia de bacharelado"),
  phdthesis: bi("PhD thesis", "Tese de doutorado"),
};
const CITED_THESIS = { ...THESIS, phdthesis: bi("Ph.D. thesis", "Tese de doutorado") };
// "A", "A and B", "A, B, and C" / "A, B e C".
const nameList = (names) => {
  if (names.length === 1) return names[0];
  const [head, last] = [names.slice(0, -1).join(", "), names.at(-1)];
  return `${head}${bi(names.length > 2 ? ", and " : " and ", " e ")}${last}`;
};
const issue = (n) => `${bi("no.", "n.")} ${n}`;

function venueLine(p) {
  const b = p.bib;
  if (THESIS[b.type]) return `${THESIS[b.type]}, ${escapeHtml(b.institution)}`;
  const venue = b.journaltitle ?? b.journal ?? b.booktitle;
  const parts = [];
  if (venue) parts.push(escapeHtml(venue));
  else if (b.eprinttype === "arxiv") parts.push(`arXiv:${b.eprint}`);
  if (b.pubstate) parts.push(PUBSTATE[b.pubstate] ? bi(...PUBSTATE[b.pubstate]) : escapeHtml(b.pubstate));
  return parts.join(" · ");
}

// An entry's authors and venue, worded as LaTeX's amsplain style prints them,
// e.g. "A and B" and "Journal <b>8</b> (2025), no. 4, 997–1019."
function citation(p) {
  const b = p.bib, h = p.bibHtml;
  const authors = nameList(p.authorList);
  const year = b.date.slice(0, 4);
  const pages = (b.pages ?? "").replace("--", "–");
  const parts = [];
  const thesis = CITED_THESIS[b.type];
  if (p.type === "article") {
    let j = h.journaltitle ?? h.journal ?? "";
    if (b.volume) j += ` <b>${b.volume}</b>`;
    parts.push(`${j} (${year})`);
    if (b.number) parts.push(issue(b.number));
    if (pages) parts.push(pages);
  } else if (p.type === "inproceedings" || p.type === "incollection") {
    parts.push(h.booktitle + (h.location && p.type === "inproceedings" ? ` (${h.location})` : ""));
    if (h.series) parts.push(h.series + (b.volume ? `, vol. ${b.volume}` : ""));
    if (h.publisher) parts.push(h.publisher);
    parts.push(year);
    if (pages) parts.push(`pp. ${pages}`);
  } else if (thesis) {
    parts.push(thesis, h.institution, year);
  } else {
    parts.push(year);
    if (b.eprinttype === "arxiv") parts.push(`arXiv:${b.eprint}`);
  }
  // "to appear" is returned apart from the venue, so the list can link it.
  const pending = b.pubstate === "inpress" || b.pubstate === "forthcoming" || b.pubstate === "accepted";
  return pending
    ? { authors, venue: parts.join(", "), toAppear: true }
    : { authors, venue: parts.join(", ") + ".", toAppear: false };
}

// CV publication view: math-CV coauthor line ("with ..."), venue without year or
// "to appear", and year / "to appear" / "preprint" in `when`.
function cvPublication(p, selfName) {
  const b = p.bib, h = p.bibHtml;
  const coauthors = p.authorList.filter((a) => a !== selfName);
  const authors = coauthors.length === 0 ? "" : `${bi("with", "com")} ${nameList(coauthors)}`;
  const pending = b.pubstate === "inpress" || b.pubstate === "forthcoming" || b.pubstate === "accepted";
  const whenText = pending ? bi("to appear", "no prelo")
    : p.type === "online" ? "preprint"
    : b.date.slice(0, 4);
  const pages = (b.pages ?? "").replace("--", "–");
  const parts = [];
  const thesis = CITED_THESIS[b.type];
  if (p.type === "article") {
    let j = h.journaltitle ?? h.journal ?? "";
    if (b.volume) j += ` <b>${b.volume}</b>`;
    if (j) parts.push(j);
    if (b.number) parts.push(issue(b.number));
    if (pages) parts.push(pages);
  } else if (p.type === "inproceedings" || p.type === "incollection") {
    parts.push(h.booktitle + (h.location && p.type === "inproceedings" ? ` (${h.location})` : ""));
    if (h.series) parts.push(h.series + (b.volume ? `, vol. ${b.volume}` : ""));
    if (h.publisher) parts.push(h.publisher);
    if (pages) parts.push(`pp. ${pages}`);
  } else if (thesis) {
    parts.push(thesis, h.institution);
  } else {
    if (b.eprinttype === "arxiv") parts.push(`arXiv:${b.eprint}`);
    if (b.pubstate && !pending) parts.push(PUBSTATE[b.pubstate] ? bi(b.pubstate, PUBSTATE[b.pubstate][1].toLowerCase()) : escapeHtml(b.pubstate));
  }
  return { authors, venue: parts.filter(Boolean).join(", ") + ".", when: whenText };
}

// Plain-BibTeX export: no abstract or site-only fields, `year` instead of `date`.
function bibtexExport(p) {
  const b = p.bib;
  const type = p.type === "thesis"
    ? (b.type === "phdthesis" ? "phdthesis" : "mastersthesis") // plain BibTeX has no bachelor's type
    : { online: "misc", report: "techreport" }[p.type] ?? p.type;
  const out = [["author", b.author], ["title", `{${b.title}}`]];
  if (b.journaltitle ?? b.journal) out.push(["journal", b.journaltitle ?? b.journal]);
  if (b.booktitle) out.push(["booktitle", b.booktitle]);
  if (b.institution) out.push(["school", b.institution]);
  if (b.type === "bathesis") out.push(["type", "Bachelor's thesis"]);
  if (b.publisher) out.push(["publisher", b.publisher]);
  if (b.url) out.push(["url", b.url]);
  for (const f of ["volume", "number", "pages", "series", "doi"]) if (b[f]) out.push([f, b[f]]);
  out.push(["year", b.date.slice(0, 4)]);
  if (b.eprinttype === "arxiv") {
    out.push(["eprint", b.eprint], ["archivePrefix", "arXiv"]);
    if (b.eprintclass) out.push(["primaryClass", b.eprintclass]);
  }
  const w = Math.max(...out.map(([k]) => k.length));
  return `@${type}{${p.id},\n${out.map(([k, v]) => `  ${k.padEnd(w)} = {${v}},`).join("\n")}\n}`;
}

// Research areas on the publications page, in display order.
const AREAS = [
  ["algebraic-combinatorics", bi("Algebraic Combinatorics", "Combinatória algébrica")],
  ["other-research-math", bi("Other Research Math", "Outras pesquisas em matemática")],
  ["outreach-math", bi("Outreach Math", "Divulgação matemática")],
  ["linguistics", bi("Linguistics", "Linguística")],
];

const visible = (view) => (r) => !(r.hidden_from ?? []).includes(view);

export function buildViews({ db, aliases, profile, glossary }) {
  const tr = translator(glossary);
  const linkList = (links) => links.map((l) => ({ ...l, label: tr.text(l.label) }));
  const talkView = (t, short = false) => {
    const ev = t.event ? db.events[t.event] : null;
    return {
      ...t,
      dateText: date(t.date, short),
      links: linkList(t.links ?? []),
      where: ev ? tr.name(ev.name) : tr.text(t.venue),
      whereLink: ev?.link ?? "",
      isPoster: t.kind === "poster",
    };
  };

  const publications = Object.values(db.publications)
    .filter(visible("lists"))
    .sort(newestFirst(arxivOrDate))
    .map((p) => {
      const b = p.bib;
      const links = [];
      if (b.eprinttype === "arxiv") links.push({ label: "arXiv", url: `https://arxiv.org/abs/${b.eprint}` });
      if (b.doi) links.push({ label: "DOI", url: `https://doi.org/${b.doi}` });
      if (p.publisher_link) links.push({ label: bi("Publisher", "Editora"), url: p.publisher_link });
      if (b.url) links.push({ label: bi("Repository record", "Registro no repositório"), url: b.url });
      if (p.current_pdf) links.push({ label: "PDF", url: p.current_pdf });
      if (p.repo) links.push({ label: bi("Repository", "Repositório"), url: p.repo });
      links.push(...linkList(p.links ?? []));
      const notes = tr.text(p.notes);
      const withNotes = (c) => (notes ? { ...c, venue: `${c.venue} ${notes}` } : c);
      return {
        id: p.id,
        url: `/publications/${p.id}/`,
        titleHtml: p.titleHtml,
        titleText: b.title.replace(/[{}]/g, ""), // for <title>; math stays as LaTeX source
        abstractHtml: p.abstractHtml,
        secondary: p.secondary ?? false,
        area: p.area,
        dateText: date(b.date),
        venue: venueLine(p),
        notes,
        citation: withNotes(citation(p)),
        cv: withNotes(cvPublication(p, profile.name)),
        links,
        versions: (p.versions ?? []).map((v) => ({ ...v, label: tr.text(v.label), dateText: date(v.date) })),
        bibtex: bibtexExport(p),
        talks: Object.values(db.talks)
          .filter((t) => (t.publications ?? []).includes(p.id))
          .filter(visible("publication-pages"))
          .sort(newestFirst((t) => t.date))
          .map((t) => talkView(t)),
      };
    });

  // CV: talks grouped under the first time each talk was given (the same_as chain).
  const root = (t) => (t.same_as ? root(db.talks[t.same_as]) : t);
  const groups = {};
  for (const t of Object.values(db.talks).filter(visible("cv")).filter((t) => !t.secondary)) {
    const r = root(t);
    (groups[r.id] ??= { titleHtml: r.titleHtml, items: [] }).items.push(talkView(t, true));
  }
  const cvTalks = Object.values(groups)
    .map((g) => ({ ...g, items: g.items.sort(newestFirst((t) => t.date)) }))
    .sort(newestFirst((g) => g.items[0].date));

  const cvSections = buildCv(db, publications, tr);
  const courses = Object.values(db.courses)
    .filter(visible("coursework"))
    .sort((a, b) => termKey(b.term).localeCompare(termKey(a.term)) || a.title.localeCompare(b.title));
  const courseView = (c) => ({
    title: tr.text(c.title),
    topic: tr.text(c.topic),
    links: linkList(c.links ?? []),
    when: `${termText(c.term)} · ${escapeHtml(c.institution_short || c.institution)}`,
  });
  const coursework = {
    mathematics: courses.filter((c) => c.subject === "mathematics" && !c.secondary).map(courseView),
    more: courses.filter((c) => c.subject !== "mathematics" || c.secondary).map(courseView),
  };

  // Redirects for nginx: arXiv IDs and former names (both in the .bib `ids` field).
  const redirects = Object.entries(aliases).map(([from, to]) => ({
    from: `/publications/${from}/`,
    to: `/publications/${to}/`,
  }));

  const isSiteLink = (l) => {
    try {
      const u = new URL(l.url);
      return u.hostname === "guilhermezeus.com" && (u.pathname === "/" || u.pathname === "");
    } catch {
      return l.label === "guilhermezeus.com";
    }
  };
  const contacts = [
    ...profile.emails.map((e) => ({ label: e, url: `mailto:${e}`, printOnly: false })),
    ...profile.links.map((l) => ({ ...l, printOnly: isSiteLink(l) })),
  ];
  const jumpLabels = {
    education: bi("Education", "Formação"),
    publications: bi("Publications", "Publicações"),
    talks: bi("Talks", "Palestras"),
    awards: bi("Awards", "Prêmios"),
    teaching: bi("Teaching", "Docência"),
    mentoring: bi("Mentoring", "Mentoria"),
    service: bi("Service", "Serviço"),
    organized: bi("Organized", "Organização"),
    positions: bi("Experience", "Experiência"),
    events: bi("Conferences", "Eventos"),
    languages: bi("Languages", "Idiomas"),
  };
  const hasContent = (s) => Boolean(s.lines?.length || s.more?.length || s.pubs?.length || s.morePubs?.length);
  const cvJumpLinks = [
    ...cvSections.before.filter(hasContent).map((s) => ({ id: s.id, label: jumpLabels[s.id] ?? s.heading })),
    ...(cvTalks.length ? [{ id: "talks", label: jumpLabels.talks }] : []),
    ...cvSections.after.filter(hasContent).map((s) => ({ id: s.id, label: jumpLabels[s.id] ?? s.heading })),
    ...(profile.languages ? [{ id: "languages", label: jumpLabels.languages }] : []),
  ];
  const publicationAreas = AREAS.map(([id, label]) => ({ id, label, items: publications.filter((p) => p.area === id) })).filter((a) => a.items.length);

  const languages = tr.text(profile.languages);
  return {
    publications, publicationAreas, cvTalks, cvSections, cvJumpLinks, coursework, redirects,
    profile: { ...profile, contacts, languages },
    untranslated: [...tr.missing].sort(),
  };
}

const SEASONS = { Winter: "01", Spring: "05", Summer: "06", Fall: "09" };
function termKey(term) {
  const [season, year] = term.split(" ");
  return `${year}-${SEASONS[season]}`;
}
const SEASON_PT = { Winter: "inverno", Spring: "primavera", Summer: "verão", Fall: "outono" };
const termPt = (term) => {
  const [season, year] = term.split(" ");
  return `${SEASON_PT[season]} ${year}`;
};
const termText = (term) => bi(term, termPt(term));
const PRESENT = bi("present", "atual");

// When a record happened, as text and as a sort key.
const when = (r) => {
  if (r.term) return { text: termText(r.term), key: termKey(r.term) };
  if (r.date) return { text: date(r.date, true), key: r.date };
  if (!r.start) return { text: "", key: "" };
  const text = r.end ? date({ start: r.start, end: r.end }, true) : `${date(r.start, true)} – ${PRESENT}`;
  return { text, key: r.start };
};
const byWhen = (a, b) => when(b).key.localeCompare(when(a).key);
const join = (...parts) => parts.filter(Boolean).join(", ");

// One CV line, all fields HTML. `title` leads (bold); each string in `detail` is a
// quieter line under it.
const line = ({ title, detail = [], date = "", url = "", links = [], sub = [], across = [], inline = false }) =>
  ({ titleHtml: title, detail: [detail].flat().filter(Boolean), date, url, links, sub, across, inline });

// The talks section is built separately (cvTalks), because it groups repeated talks.
function buildCv(db, publications, tr) {
  const records = (type) => Object.values(db[type]).filter(visible("cv")).sort(byWhen);
  const pub = Object.fromEntries(publications.map((p) => [p.id, p]));
  // A section has lines shown on screen and in print, and `more` lines (screen only, collapsed).
  const section = (id, heading, list, toLine) => ({
    id,
    heading,
    lines: list.filter((r) => !r.secondary).map(toLine),
    more: list.filter((r) => r.secondary).map(toLine),
  });

  // Lines sharing a key are merged, e.g. all courses TA'd at one institution.
  const grouped = (list, key) => {
    const groups = new Map();
    for (const r of list) {
      const k = `${r.secondary ? 1 : 0}|${key(r)}`;
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }
    return [...groups.values()].map((items) => ({ items, secondary: items[0].secondary ?? false }));
  };

  // Teaching: one entry per role (and institution), with a sub-list underneath.
  // Instructor work is grouped across institutions; course assisting and tutoring
  // at one institution are two sub-lists of one entry.
  const yearSpan = (items) => {
    const from = items.map((r) => (r.term ? r.term.split(" ")[1] : (r.date ?? r.start).slice(0, 4))).sort()[0];
    const to = items.map((r) => (r.ongoing ? "present" : r.term ? r.term.split(" ")[1] : r.date?.slice(0, 4) ?? r.end?.slice(0, 4) ?? "present")).sort().at(-1);
    const year = (y) => (y === "present" ? PRESENT : y);
    return from === to ? year(from) : `${year(from)} – ${year(to)}`;
  };
  const role = (r) => (r.kind === "instructor" ? r.title : r.kind === "TA" ? "Teaching Assistant" : "Course Assistant and Tutor");
  const subName = { "course-assistant": "Course Assistant", tutor: "Tutor" };
  // One row per course: its code, title and every term, oldest term first.
  const courseRows = (items) => {
    const byName = new Map();
    for (const r of items) byName.set(r.code ?? r.title, [...(byName.get(r.code ?? r.title) ?? []), r]);
    return [...byName].sort(([a], [b]) => a.localeCompare(b)).map(([name, list]) => ({
      name: list[0].code ? escapeHtml(name) : tr.text(name),
      note: tr.text(list.find((r) => r.code && r.title)?.title),
      when: list.map((r) => r.term).sort((a, b) => termKey(a).localeCompare(termKey(b))).map(termText).join(", "),
      url: list.find((r) => r.link)?.link ?? "",
    }));
  };
  const teachingLine = ({ items }) => {
    const first = items[0];
    if (first.kind === "instructor") {
      // Ongoing places first, then the most recent.
      const ongoing = (r) => (r.start && !r.end ? 1 : 0);
      const places = [...items].sort((a, b) => ongoing(b) - ongoing(a) || byWhen(a, b));
      return line({
        title: tr.text(first.title),
        date: yearSpan(items),
        sub: [{ rows: places.map((r) => ({ name: tr.name(r.institution), note: "", when: when(r).text, url: r.link ?? "" })) }],
      });
    }
    const kinds = ["TA", "course-assistant", "tutor"].filter((k) => items.some((r) => r.kind === k));
    return line({
      title: tr.text(kinds.length === 1 && first.kind !== "TA" ? subName[kinds[0]] : role(first)),
      detail: tr.name(first.institution),
      date: yearSpan(items),
      sub: [{
        rows: kinds.flatMap((k) => courseRows(items.filter((r) => r.kind === k))
          .map((row) => (kinds.length > 1 && k === "tutor" ? { ...row, note: row.note || tr.text(subName[k]) } : row))),
      }],
    });
  };
  // University assisting first (most recent institution first), then olympiad instruction.
  const rank = (r) => ({ TA: 0, "course-assistant": 1, tutor: 1, instructor: 2 })[r.kind];
  const teaching = grouped(
    records("teaching").sort((a, b) => rank(a) - rank(b) || byWhen(a, b)),
    (r) => (r.kind === "instructor" ? role(r) : join(role(r), r.institution)),
  );

  const awards = grouped(records("awards"), (r) => r.group ?? r.id);
  // Results of one competition sit side by side under its name, each with its own
  // year and link. A single result, or a stand-alone award, is an ordinary line.
  const awardLine = ({ items }) => {
    const first = items[0];
    if (!first.group)
      return line({ title: tr.text(first.title), detail: tr.name(first.issuer), date: when(first).text, url: first.link });
    if (items.length === 1)
      return line({ title: tr.text(first.group), detail: tr.text(first.result), date: when(first).text, url: first.link });
    return line({
      title: tr.text(first.group),
      date: yearSpan(items),
      across: items.map((r) => ({ name: tr.text(r.result ?? r.title), when: when(r).text, url: r.link ?? "" })),
    });
  };

  const eventLine = (e) => line({
    title: e.short_name ? `${tr.name(e.name)} (${escapeHtml(e.short_name)})` : tr.name(e.name),
    detail: join(tr.name(e.city), e.country === "United States" ? bi("USA", "EUA") : tr.text(e.country)),
    date: date(e.dates, true),
    url: e.link,
  });
  const events = Object.values(db.events).filter(visible("cv"))
    .sort((a, b) => sortKey(b.dates).localeCompare(sortKey(a.dates)));

  const serviceLine = ({ items }) => line({
    title: tr.text(items[0].role),
    detail: [tr.text(items[0].organization), join(tr.text(items[0].mentees), items[0].topic && `${bi("on", "sobre")} ${tr.text(items[0].topic)}`)],
    date: items.map((r) => when(r).text).reverse().join(", "),
    url: items[0].link,
    sub: subLines(items),
  });
  // Repeats of one role (e.g. grading the same exam several years) share a line.
  // Sub-items (`part_of`) print under their parent, one row per role and place,
  // with the role moved into `.note`. They are hidden along with a hidden parent.
  const allService = records("service");
  const service = grouped(allService.filter((r) => !r.part_of), (r) => join(r.kind, r.role, r.organization));
  const subLines = (parents) => {
    const ids = new Set(parents.map((r) => r.id));
    const roles = new Map();
    for (const r of allService.filter((c) => ids.has(c.part_of))) {
      const orgs = roles.get(r.role) ?? new Map();
      orgs.set(r.organization, [when(r).text, ...(orgs.get(r.organization) ?? [])]);
      roles.set(r.role, orgs);
    }
    const rows = [...roles].flatMap(([role, orgs]) =>
      [...orgs].map(([org, dates]) => ({ name: tr.text(org), note: tr.text(role), when: dates.join(", "), url: "" })));
    return rows.length ? [{ rows }] : [];
  };

  return {
    before: [
      section("education", bi("Education", "Formação"), records("education").filter((r) => !r.part_of).sort((a, b) => (b.end ?? "9999").localeCompare(a.end ?? "9999")), (r) => {
        const degree = tr.text(r.degree);
        const fields = (r.fields ?? []).map((f) => tr.text(f));
        return line({
          title: fields.length ? `${degree} ${bi("in", "em")} ${fields.join(bi(" and ", " e "))}` : degree,
          detail: [tr.name(r.institution), r.advisors ? `${tr.text(r.advisor_label ?? "Supervisor")}: ${escapeHtml(r.advisors.join(", "))}` : ""].filter(Boolean).join(" · "),
          date: when(r).text,
          inline: true,
        });
      }),
      // Publications print as on the publications page, not as CV lines.
      {
        id: "publications",
        heading: bi("Publications", "Publicações"),
        lines: [],
        more: [],
        pubs: publications.filter((p) => visible("cv")(db.publications[p.id]) && !p.secondary),
        morePubs: publications.filter((p) => visible("cv")(db.publications[p.id]) && p.secondary),
      },
    ],
    after: [
      section("awards", bi("Awards", "Prêmios"), awards, awardLine),
      section("teaching", bi("Teaching", "Docência"), teaching, teachingLine),
      section("mentoring", bi("Mentoring", "Mentoria"), service.filter((g) => g.items[0].kind === "mentoring"), serviceLine),
      section("service", bi("Service", "Serviço"), service.filter((g) => g.items[0].kind !== "mentoring"), serviceLine),
      section("organized", bi("Conferences organized", "Eventos organizados"), events.filter((e) => e.role === "organized"), eventLine),
      section("positions", bi("Other experience", "Outras experiências"), records("positions"), (r) => line({
        title: tr.text(r.title),
        detail: [join(tr.name(r.institution), tr.text(r.location)), tr.text(r.topic)],
        date: when(r).text,
      })),
      {
        ...section("events", bi("Conferences attended", "Participação em eventos"), events.filter((e) => e.role === "attended"), eventLine),
        compact: true,
      },
    ].filter((s) => s.lines.length || s.more.length),
  };
}
