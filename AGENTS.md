# Website repo: notes for AI helpers

The plan behind this site is `site-plan.md` in the private records repo. Read it before structural changes.
This repo is public: never commit private material to it.

- Eleventy v3, ESM only: `eleventy.config.js` with `export default`, `"type": "module"`. Never `.eleventy.js`, `module.exports` or `require()`.
- Templates: WebC (`@11ty/eleventy-plugin-webc`) for layouts and components, Markdown for prose pages. Never put Nunjucks or Liquid syntax in `.webc` files.
- WebC: pass objects to components with `:@prop="expr"`; `:attr` renders an HTML attribute. Don't use `webc:root="override"` in components that take props. Add `webc:keep` to `<link rel="stylesheet">`. No HTML comments in components (they are copied into the output).
- All sorting, grouping and joins between records go in `lib/views.js`. Templates only print fields.
- Records live in a separate private repo (`RECORDS_DIR`, default `../guilhermezeus-records`). Only the folders listed in `lib/records.js` (`TYPES`) are read.
- Personal details (bio, addresses, links) come from `profile.yaml` in the records repo. Don't hardcode them.
- Text fields allow math plus the fixed LaTeX subset in `lib/latex.js`. Don't add commands to it without being asked.
- Files with permanent addresses (PDFs, photo) live in `static/`. Never rename or remove one.
- Every page is in English and Brazilian Portuguese. It sets `translated: true` (plus `title_pt`
  if the title differs) and writes each block twice: `data-lang="en" lang="en"` and
  `data-lang="pt" lang="pt-BR"`. In `lib/views.js`, use `bi()` from `lib/i18n.js`.
- Record values are translated by `translations/pt-BR.yaml` in the records repo. Paper and talk
  titles, abstracts, errata and proper names of conferences and institutions stay in English.
- Errata are fetched from the publication's GitHub repo at build time (`lib/errata.js`), so
  `npm run build` needs network access.
- Fonts are self-hosted from `@fontsource` packages (`src/css/fonts.css`): Space Grotesk for headings,
  titles and buttons, Inter for text, system monospace for BibTeX. No font CDNs.
- Visual style (`src/css/site.css`): sharp corners, 2px black borders, hard offset shadows, warm paper.
  Boxes and buttons only for actions; lists stay plain text, with no pills or status badges.
- After any change, run `npm run build`. It runs the records check first; a failure must stop the build.
