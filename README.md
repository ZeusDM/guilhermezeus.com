# guilhermezeus.com

Source of my personal website, built with Eleventy and WebC. The content (CV, publications,
coursework) lives in a separate private records repo.

Clone the records repo next to this one as `guilhermezeus-records`, or set `RECORDS_DIR`.

```sh
npm ci
npm run check   # check the records only
npm run build   # check, then build into _site/ and _nginx/redirects.conf
npm run serve   # build and serve at http://localhost:8080
npm run deploy  # clean build, then replace the live site over SSH
```

GitHub Actions runs `npm run deploy` on every push here or in the records repo, and daily.
Server setup is in `server/`.

The build needs network access: it reads errata from publication repos.
