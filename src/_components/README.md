Components (WebC). HTML comments here would be copied into every page, so notes live in this file.

- `link-list`: a row of `[label]` links. Prop `links`: array of `{label, url}`.
- `talk-line`: one time a talk or poster was given. Prop `talk`: a talk from `lib/views.js`.

Pass objects with `:@prop="..."` (dynamic prop), not `:prop` (that renders an HTML attribute).
Do not use `webc:root="override"` in a component that receives props: in WebC 0.11 it breaks
props passed to nested components.
- `cv-section`: a CV heading with its lines. Prop `section`.
- `cv-line`: one CV line. Prop `entry` (not `line`/`item`): built by `line()` in `lib/views.js`.
  `cv-body` is its content.
- `pub-entry`: one publication, on the publications page and the CV. Prop `pub`.
- `course-line`: one course on `/coursework/`. Prop `course`.
