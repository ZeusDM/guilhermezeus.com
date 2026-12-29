// Converts the allowed LaTeX subset in a text field to HTML.
// Math ($...$, \(...\)) is rendered by KaTeX at build time.
// Text commands outside the fixed set throw, so the build fails.
import katex from "katex";

const ACCENTS = {
  "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308",
  "~": "\u0303", "=": "\u0304", ".": "\u0307", c: "\u0327", v: "\u030C", H: "\u030B", u: "\u0306",
};
const STYLES = { emph: "em", textit: "i", textbf: "b" };
const SYMBOLS = { ",": "\u2009", "&": "&amp;", "%": "%", "$": "$", "_": "_", "#": "#", " ": " " };

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function makeConverter(macros = {}) {
  function math(src, display, where) {
    try {
      return katex.renderToString(src, { displayMode: display, throwOnError: true, macros: { ...macros } });
    } catch (e) {
      throw new Error(`${where}: bad math "${src}": ${e.message}`);
    }
  }

  // Reads a {...} group starting at s[i] === "{". Returns [content, nextIndex].
  function group(s, i, where) {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === "\\") { j++; continue; }
      if (s[j] === "{") depth++;
      if (s[j] === "}" && --depth === 0) return [s.slice(i + 1, j), j + 1];
    }
    throw new Error(`${where}: unbalanced braces in "${s}"`);
  }

  function text(s, where) {
    let out = "";
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === "$") {
        const display = s[i + 1] === "$";
        const open = display ? 2 : 1;
        const end = s.indexOf(display ? "$$" : "$", i + open);
        if (end < 0) throw new Error(`${where}: unclosed $ in "${s}"`);
        out += math(s.slice(i + open, end), display, where);
        i = end + open;
      } else if (s.startsWith("\\(", i)) {
        const end = s.indexOf("\\)", i);
        if (end < 0) throw new Error(`${where}: unclosed \\( in "${s}"`);
        out += math(s.slice(i + 2, end), false, where);
        i = end + 2;
      } else if (c === "\\") {
        const next = s[i + 1];
        if (next in SYMBOLS) { out += SYMBOLS[next]; i += 2; continue; }
        if (next in ACCENTS && !/[a-zA-Z]/.test(next)) {
          // \'e or \'{e}
          let arg, j;
          if (s[i + 2] === "{") [arg, j] = group(s, i + 2, where);
          else [arg, j] = [s[i + 2], i + 3];
          out += escapeHtml((arg + ACCENTS[next]).normalize("NFC"));
          i = j;
          continue;
        }
        const name = /^[a-zA-Z]+/.exec(s.slice(i + 1))?.[0];
        if (name in STYLES || (name in ACCENTS && s[i + 1 + name.length] === "{")) {
          let j = i + 1 + name.length;
          while (s[j] === " ") j++;
          if (s[j] !== "{") throw new Error(`${where}: \\${name} needs {...} in "${s}"`);
          const [arg, k] = group(s, j, where);
          out += name in STYLES
            ? `<${STYLES[name]}>${text(arg, where)}</${STYLES[name]}>`
            : escapeHtml((arg + ACCENTS[name]).normalize("NFC"));
          i = k;
          continue;
        }
        throw new Error(`${where}: LaTeX command \\${name ?? next} is not allowed in "${s}"`);
      } else if (c === "{") {
        const [arg, j] = group(s, i, where); // case-protection braces: keep content
        out += text(arg, where);
        i = j;
      } else if (c === "}") {
        throw new Error(`${where}: unbalanced braces in "${s}"`);
      } else if (s.startsWith("---", i)) { out += "\u2014"; i += 3; }
      else if (s.startsWith("--", i)) { out += "\u2013"; i += 2; }
      else if (s.startsWith("``", i)) { out += "\u201C"; i += 2; }
      else if (s.startsWith("''", i)) { out += "\u201D"; i += 2; }
      else if (c === "~") { out += "\u00A0"; i += 1; }
      else { out += escapeHtml(c); i += 1; }
    }
    return out;
  }

  // Whitespace runs (including line breaks from .bib or | blocks) become one space;
  // a blank line starts a new paragraph.
  return {
    inline: (s, where) => text(s.replace(/\s+/g, " ").trim(), where),
    block: (s, where) =>
      s.trim().split(/\n\s*\n/).map((p) => `<p>${text(p.replace(/\s+/g, " "), where)}</p>`).join("\n"),
  };
}
