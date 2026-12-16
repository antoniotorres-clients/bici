# bici

Bici, `https://antoniotorres.eu/bici/`: the monitoring of school bike buses ("comboios de bicicletas"). The maquinistas
fill two KoboToolbox forms in KoboCollect, and the page pulls the submissions, keeps a local copy in the browser, checks
them and shows the lines, stops, trips, safety and impact, with no configuration. Personal proof of concept.

The page came from the `field` repository on 2026-12-16 (commit `20d69a8`), where Field and Bici were two editions of
one page. The Field edition's code (counts, the survey and count demos, Field's markup, icons and login) was removed
here on the same day; the survey analysis stays, for the survey tabs of a bike bus project.

## Layout

| Path | What |
|---|---|
| `site/` | The page: static HTML, CSS and JavaScript, no build step, published on GitHub Pages |
| `worker/site.js` | Cloudflare Worker `bici-site`: serves the GitHub Pages files at `antoniotorres.eu/bici` |
| `forms/` | XLSForms for KoboToolbox and their contract with the page (see `forms/README.md`) |
| `forms/media/` | Example media files for the trip form, with invented data |
| `tools/build-forms.mjs` | Writes `forms/*.xlsx` from `forms/definitions.mjs`, with no dependencies |
| `tests/` | Checks of the page, the Worker and the forms, with invented data only |

The KoboToolbox relay, Worker `kobo-relay`, is shared with Field and its code lives in the `field` repository
(`worker/relay.js`).

## Commands

Requires Node 22.

```sh
npm test              # smoke test, unit tests of the page and the Worker, checks of the forms
npm run forms         # rewrites forms/*.xlsx from forms/definitions.mjs
```

### Try the page locally without a Kobo account

```sh
node tests/mock-kobo.mjs                          # fake relay + Kobo on http://localhost:8787
python -m http.server 8000 --directory site       # Bici on http://localhost:8000
```

In the page settings (gear icon), enter `http://localhost:8787` as the relay address ("Endereço da ponte") and any token
made of letters and digits. The demo under the login opens the bike buses of two invented schools.

## Deploy

Every push to `main` publishes `site/` to GitHub Pages through `.github/workflows/deploy.yml`, at
`https://antoniotorres-clients.github.io/bici/`. The workflow adds the commit to the names of the `js` and `css` folders,
so a browser never mixes two versions. After a publish, the previous page may still show for up to 10 minutes. A visit to
the GitHub Pages address moves on to `antoniotorres.eu/bici/` (a small script at the top of `site/index.html`, once per
tab).

### Address proxy Worker (once, by hand)

`worker/site.js` serves the GitHub Pages files at `https://antoniotorres.eu/bici/`, where Bici's tokens and local copies
already live in the browser, as they are (Bici's title and link preview are in `site/index.html`). The old address `/bici-viewer`
moves on to `/bici` with the rest of the path (302 for now; 301 once the change has settled). It accepts only GET and
HEAD, serves only those paths, sends no cookies and stores nothing.

1. In the Cloudflare dashboard: Workers & Pages, Create, Create Worker. Name it `bici-site` and deploy the starter.
2. Edit code, replace everything with the contents of `worker/site.js`, Deploy.
3. In the Worker's settings, leave Workers Logs and Logpush off.
4. In the `antoniotorres.eu` zone, Workers Routes: `antoniotorres.eu/bici`, `antoniotorres.eu/bici/*`,
   `antoniotorres.eu/bici-viewer` and `antoniotorres.eu/bici-viewer/*`, each with this Worker. Never remove the old ones.

No survey data, tokens or real names belong in this repository: it is public, and examples use invented data only.
