// English and Brazilian Portuguese side by side. Every helper returns HTML: plain
// text when both languages read the same, otherwise both, and CSS shows one.
export const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const both = (en, pt) => (en === pt ? en
  : `<span data-lang="en" lang="en">${en}</span><span data-lang="pt" lang="pt-BR">${pt}</span>`);

// Two plain texts.
export const bi = (en, pt) => both(escapeHtml(en), escapeHtml(pt));
// Two pieces of HTML.
export const biHtml = both;

// Translates record values with the records repo's glossary (English text → Portuguese).
// `text` reports a missing entry; `name` is for proper names, which may stay as they are.
export function translator(glossary) {
  const missing = new Set();
  const lookup = (s) => (Object.hasOwn(glossary, s) ? glossary[s] : undefined);
  return {
    missing,
    text(s) {
      if (!s) return "";
      if (lookup(s) === undefined) missing.add(s);
      return bi(s, lookup(s) ?? s);
    },
    name: (s) => (s ? bi(s, lookup(s) ?? s) : ""),
  };
}
