Components (WebC). HTML comments here would be copied into every page, so notes live in this file.

- `link-list`: a row of links. Prop `links`: array of `{label, url}`.
- `pub-entry`: one publication, on the publications page and the CV. Prop `pub`.
- `cv-section`: a CV heading with its lines. Prop `section`.
- `cv-line`: one CV line. Prop `entry` (not `line`/`item`): built by `line()` in `lib/views.js`.
  `cv-body` is its content.
- `talk-line`: one time a talk or poster was given. Prop `talk`: a talk from `lib/views.js`.
- `talks-heading`: the "Talks and posters" heading with the triangle (talk) and square (poster) key.
- `course-line`: one course on `/coursework/`. Prop `course`.

Pass objects with `:@prop="..."` (dynamic prop), not `:prop` (that renders an HTML attribute).
Do not use `webc:root="override"` in a component that receives props: in WebC 0.11 it breaks
props passed to nested components.
