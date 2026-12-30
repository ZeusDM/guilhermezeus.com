// Turns checked records into the data each page shows. All sorting, grouping and
// joins live here, so the WebC templates only print fields.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

// Pages show months, never days (records keep the exact day). `short` abbreviates
// months to three letters, as the CV does.
export function formatDate(d, short = false) {
  if (!d) return "";
  if (typeof d === "object") return formatPeriod(d.start, d.end, short);
  const [y, m] = d.split("-");
  if (!m) return y;
  return `${monthName(m, short)} ${y}`;
}
const monthName = (m, short) => (short ? MONTHS[m - 1].slice(0, 3) : MONTHS[m - 1]);

// "Sep 2020 – May 2024", "Sep – Dec 2022" within one year, "Jul 2026" within one month.
function formatPeriod(start, end, short) {
  const [from, to] = [formatDate(start, short), formatDate(end, short)];
  if (from === to) return from;
  const [y1, m1] = start.split("-");
  const [y2, m2] = end.split("-");
  return y1 === y2 && m1 && m2 ? `${monthName(m1, short)} – ${to}` : `${from} – ${to}`;
}
const sortKey = (d) => (typeof d === "object" ? d.start : d) ?? "";
const newestFirst = (get) => (a, b) => sortKey(get(b)).localeCompare(sortKey(get(a)));

// Publications are ordered by when they were first posted: an arXiv ID (YYMM.NNNNN)
// gives the submission month, and the ID's sequence number orders papers in the same month.
const arxivOrDate = (p) => {
  const id = p.bib.eprinttype === "arxiv" ? p.bib.eprint : "";
  return /^\d{4}\.\d{4,5}$/.test(id) ? `20${id.slice(0, 2)}-${id.slice(2, 4)}-${id}` : p.bib.date;
};

const PUBSTATE = { submitted: "Submitted", accepted: "Accepted", inpress: "To appear", forthcoming: "To appear" };

function venueLine(p) {
  const b = p.bib;
  const thesis = { mathesis: "Master’s thesis", bathesis: "Bachelor’s thesis", phdthesis: "PhD thesis" }[b.type];
  if (thesis) return `${thesis}, ${b.institution}`;
  const venue = b.journaltitle ?? b.journal ?? b.booktitle;
  const parts = [];
  if (venue) parts.push(venue);
  else if (b.eprinttype === "arxiv") parts.push(`arXiv:${b.eprint}`);
  if (b.pubstate) parts.push(PUBSTATE[b.pubstate] ?? b.pubstate);
  return parts.join(" · ");
}

// An entry's authors and venue, worded as LaTeX's amsplain style prints them,
// e.g. "A and B" and "Journal <b>8</b> (2025), no. 4, 997–1019."
function citation(p) {
  const b = p.bib, h = p.bibHtml;
  const names = p.authorList;
  const authors = names.length <= 2 ? names.join(" and ")
    : `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
  const year = b.date.slice(0, 4);
  const pages = (b.pages ?? "").replace("--", "–");
  const parts = [];
  const thesis = { mathesis: "Master’s thesis", bathesis: "Bachelor’s thesis", phdthesis: "Ph.D. thesis" }[b.type];
  if (p.type === "article") {
    let j = h.journaltitle ?? h.journal ?? "";
    if (b.volume) j += ` <b>${b.volume}</b>`;
    parts.push(`${j} (${year})`);
    if (b.number) parts.push(`no. ${b.number}`);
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
  const authors = coauthors.length === 0 ? ""
    : coauthors.length <= 2 ? `with ${coauthors.join(" and ")}`
    : `with ${coauthors.slice(0, -1).join(", ")}, and ${coauthors.at(-1)}`;
  const pending = b.pubstate === "inpress" || b.pubstate === "forthcoming" || b.pubstate === "accepted";
  const whenText = pending ? "to appear"
    : p.type === "online" ? "preprint"
    : b.date.slice(0, 4);
  const pages = (b.pages ?? "").replace("--", "–");
  const parts = [];
  const thesis = { mathesis: "Master’s thesis", bathesis: "Bachelor’s thesis", phdthesis: "Ph.D. thesis" }[b.type];
  if (p.type === "article") {
    let j = h.journaltitle ?? h.journal ?? "";
    if (b.volume) j += ` <b>${b.volume}</b>`;
    if (j) parts.push(j);
    if (b.number) parts.push(`no. ${b.number}`);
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
    if (b.pubstate && !pending) parts.push(b.pubstate);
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
  ["algebraic-combinatorics", "Algebraic Combinatorics"],
  ["other-research-math", "Other Research Math"],
  ["outreach-math", "Outreach Math"],
  ["linguistics", "Linguistics"],
];

const visible = (view) => (r) => !(r.hidden_from ?? []).includes(view);

export function buildViews({ db, aliases, profile }) {
  const talkView = (t, short = false) => {
    const ev = t.event ? db.events[t.event] : null;
    return {
      ...t,
      dateText: formatDate(t.date, short),
      where: ev ? ev.name : t.venue ?? "",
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
      if (p.publisher_link) links.push({ label: "Publisher", url: p.publisher_link });
      if (b.url) links.push({ label: "Repository record", url: b.url });
      if (p.current_pdf) links.push({ label: "PDF", url: p.current_pdf });
      if (p.repo) links.push({ label: "Repository", url: p.repo });
      links.push(...(p.links ?? []));
      return {
        id: p.id,
        url: `/publications/${p.id}/`,
        titleHtml: p.titleHtml,
        titleText: b.title.replace(/[{}]/g, ""), // for <title>; math stays as LaTeX source
        abstractHtml: p.abstractHtml,
        secondary: p.secondary ?? false,
        area: p.area,
        dateText: formatDate(b.date),
        venue: venueLine(p),
        citation: citation(p),
        cv: cvPublication(p, profile.name),
        links,
        versions: (p.versions ?? []).map((v) => ({ ...v, dateText: formatDate(v.date) })),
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

  const cvSections = buildCv(db, publications);
  const courses = Object.values(db.courses)
    .filter(visible("coursework"))
    .sort((a, b) => termKey(b.term).localeCompare(termKey(a.term)) || a.title.localeCompare(b.title));
  const coursework = {
    mathematics: courses.filter((c) => c.subject === "mathematics" && !c.secondary),
    more: courses.filter((c) => c.subject !== "mathematics" || c.secondary),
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
    education: "Education",
    publications: "Publications",
    talks: "Talks",
    awards: "Awards",
    teaching: "Teaching",
    mentoring: "Mentoring",
    service: "Service",
    organized: "Organized",
    positions: "Experience",
    events: "Conferences",
    languages: "Languages",
  };
  const hasContent = (s) => Boolean(s.lines?.length || s.more?.length || s.pubs?.length || s.morePubs?.length);
  const cvJumpLinks = [
    ...cvSections.before.filter(hasContent).map((s) => ({ id: s.id, label: jumpLabels[s.id] ?? s.heading })),
    ...(cvTalks.length ? [{ id: "talks", label: jumpLabels.talks }] : []),
    ...cvSections.after.filter(hasContent).map((s) => ({ id: s.id, label: jumpLabels[s.id] ?? s.heading })),
    ...(profile.languages ? [{ id: "languages", label: jumpLabels.languages }] : []),
  ];
  const publicationAreas = AREAS.map(([id, label]) => ({ id, label, items: publications.filter((p) => p.area === id) })).filter((a) => a.items.length);

  return { publications, publicationAreas, cvTalks, cvSections, cvJumpLinks, coursework, redirects, profile: { ...profile, contacts } };
}

const SEASONS = { Winter: "01", Spring: "05", Summer: "06", Fall: "09" };
function termKey(term) {
  const [season, year] = term.split(" ");
  return `${year}-${SEASONS[season]}`;
}
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// When a record happened, as text and as a sort key.
const when = (r) => {
  if (r.term) return { text: r.term, key: termKey(r.term) };
  if (r.date) return { text: formatDate(r.date, true), key: r.date };
  if (!r.start) return { text: "", key: "" };
  const text = r.end ? formatDate({ start: r.start, end: r.end }, true) : `${formatDate(r.start, true)} – present`;
  return { text, key: r.start };
};
const byWhen = (a, b) => when(b).key.localeCompare(when(a).key);
const join = (...parts) => parts.filter(Boolean).join(", ");

// One CV line. `title` is plain text; pass `titleHtml` when it is already converted.
// `title` leads (bold); each string in `detail` is a quieter line under it.
const line = ({ title, detail = [], date = "", url = "", links = [], sub = [], across = [], inline = false }) =>
  ({ titleHtml: escapeHtml(title), detail: [detail].flat().filter(Boolean), date, url, links, sub, across, inline });

// The talks section is built separately (cvTalks), because it groups repeated talks.
function buildCv(db, publications) {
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
    return from === to ? from : `${from} – ${to}`;
  };
  const role = (r) => (r.kind === "instructor" ? r.title : r.kind === "TA" ? "Teaching Assistant" : "Course Assistant and Tutor");
  const subName = { "course-assistant": "Course Assistant", tutor: "Tutor" };
  // One row per course: its code, title and every term, oldest term first.
  const courseRows = (items) => {
    const byName = new Map();
    for (const r of items) byName.set(r.code ?? r.title, [...(byName.get(r.code ?? r.title) ?? []), r]);
    return [...byName].sort(([a], [b]) => a.localeCompare(b)).map(([name, list]) => ({
      name,
      note: list.find((r) => r.code && r.title)?.title ?? "",
      when: list.map((r) => r.term).sort((a, b) => termKey(a).localeCompare(termKey(b))).join(", "),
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
        title: first.title,
        date: yearSpan(items),
        sub: [{ rows: places.map((r) => ({ name: r.institution, note: "", when: when(r).text, url: r.link ?? "" })) }],
      });
    }
    const kinds = ["TA", "course-assistant", "tutor"].filter((k) => items.some((r) => r.kind === k));
    return line({
      title: kinds.length === 1 && first.kind !== "TA" ? subName[kinds[0]] : role(first),
      detail: first.institution,
      date: yearSpan(items),
      sub: [{
        rows: kinds.flatMap((k) => courseRows(items.filter((r) => r.kind === k))
          .map((row) => (kinds.length > 1 && k === "tutor" ? { ...row, note: row.note || subName[k] } : row))),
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
      return line({ title: first.title, detail: first.issuer ?? "", date: when(first).text, url: first.link });
    if (items.length === 1)
      return line({ title: first.group, detail: first.result ?? "", date: when(first).text, url: first.link });
    return line({
      title: first.group,
      date: yearSpan(items),
      across: items.map((r) => ({ name: r.result ?? r.title, when: when(r).text, url: r.link ?? "" })),
    });
  };

  const eventLine = (e) => line({
    title: e.short_name ? `${e.name} (${e.short_name})` : e.name,
    detail: join(e.city, e.country === "United States" ? "USA" : e.country),
    date: formatDate(e.dates, true),
    url: e.link,
  });
  const events = Object.values(db.events).filter(visible("cv"))
    .sort((a, b) => sortKey(b.dates).localeCompare(sortKey(a.dates)));

  const serviceLine = ({ items }) => line({
    title: items[0].role,
    detail: [items[0].organization, join(items[0].mentees, items[0].topic)],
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
      [...orgs].map(([org, dates]) => ({ name: org, note: role, when: dates.join(", "), url: "" })));
    return rows.length ? [{ rows }] : [];
  };

  return {
    before: [
      section("education", "Education", records("education").filter((r) => !r.part_of).sort((a, b) => (b.end ?? "9999").localeCompare(a.end ?? "9999")), (r) => {
        const thesisLinks = (r.theses ?? []).map((t) => (typeof t === "string" ? { id: t, label: "Thesis" } : t))
          .filter((t) => pub[t.id] && !pub[t.id].secondary)
          .map((t) => ({ label: t.label, url: pub[t.id].url }));
        return line({
          title: join(r.degree, (r.fields ?? []).join(" and ")),
          detail: [r.institution, r.advisors ? `${r.advisor_label ?? "Supervisor"}: ${r.advisors.join(", ")}` : ""].filter(Boolean).join(" · "),
          date: when(r).text,
          links: thesisLinks,
          inline: true,
        });
      }),
      // Publications print as on the publications page, not as CV lines.
      {
        id: "publications",
        heading: "Publications",
        lines: [],
        more: [],
        pubs: publications.filter((p) => visible("cv")(db.publications[p.id]) && !p.secondary),
        morePubs: publications.filter((p) => visible("cv")(db.publications[p.id]) && p.secondary),
      },
    ],
    after: [
      section("awards", "Awards", awards, awardLine),
      section("teaching", "Teaching", teaching, teachingLine),
      section("mentoring", "Mentoring", service.filter((g) => g.items[0].kind === "mentoring"), serviceLine),
      section("service", "Service", service.filter((g) => g.items[0].kind !== "mentoring"), serviceLine),
      section("organized", "Conferences organized", events.filter((e) => e.role === "organized"), eventLine),
      section("positions", "Other experience", records("positions"), (r) => line({
        title: r.title,
        detail: [join(r.institution, r.location), r.topic],
        date: when(r).text,
      })),
      {
        ...section("events", "Conferences attended", events.filter((e) => e.role === "attended"), eventLine),
        compact: true,
      },
    ].filter((s) => s.lines.length || s.more.length),
  };
}
