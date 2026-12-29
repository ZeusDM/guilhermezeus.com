// Reads a publication's errata from its own repo at build time.
// The website-details file says where: errata: { file: README.md, heading: "..." }
import markdownIt from "markdown-it";
import katex from "katex";

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The text under `heading`, up to the next heading of the same or a higher level.
export function section(markdown, heading, where) {
  const lines = markdown.split("\n");
  const i = lines.findIndex((l) => /^#+\s/.test(l) && l.replace(/^#+\s+/, "").trim() === heading);
  if (i < 0) throw new Error(`${where}: no heading "${heading}" in the errata file`);
  const level = lines[i].match(/^#+/)[0].length;
  let j = i + 1;
  while (j < lines.length && !(/^#+\s/.test(lines[j]) && lines[j].match(/^#+/)[0].length <= level)) j++;
  return lines.slice(i + 1, j).join("\n").trim();
}

// Markdown with GitHub math: $`...`$. Raw HTML in the source is not passed through,
// except <details><summary>, which becomes a collapsed block.
export function render(markdown, macros, where) {
  const math = [];
  const src = markdown.replace(/\$`([\s\S]*?)`\$/g, (_, tex) => {
    try {
      math.push(katex.renderToString(tex, { throwOnError: true, strict: "ignore", macros: { ...macros } }));
    } catch (e) {
      throw new Error(`${where}: bad math "${tex}": ${e.message}`);
    }
    return `\u0001${math.length - 1}\u0001`;
  });
  const md = markdownIt({ html: false });
  const parts = src.split(/<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/);
  let out = "";
  for (let i = 0; i < parts.length; i += 3) {
    out += md.render(parts[i]);
    if (i + 2 < parts.length)
      out += `<details class="more"><summary>${escapeHtml(parts[i + 1])}</summary>${md.render(parts[i + 2])}</details>`;
  }
  return out.replace(/\u0001(\d+)\u0001/g, (_, n) => math[n]);
}

export async function loadErrata(publication, macros) {
  const { repo, errata, id } = publication;
  const where = `publications/${id}.yaml errata`;
  const slug = repo?.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)\/?$/)?.[1];
  if (!slug) throw new Error(`${where}: needs a GitHub repo`);
  const url = `https://raw.githubusercontent.com/${slug}/HEAD/${errata.file}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${where}: ${url} returned ${res.status}`);
  return {
    html: render(section(await res.text(), errata.heading, where), macros, where),
    source: `${repo.replace(/\/$/, "")}/blob/HEAD/${errata.file}`,
  };
}
