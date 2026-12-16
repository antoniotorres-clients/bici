# CLAUDE.md - Bici

The Bici page (`site/`, at `https://antoniotorres.eu/bici/`) and the KoboToolbox forms of school bike buses (`forms/`);
see `README.md` for the layout and commands. KoboToolbox does form design and offline collection; the page adds a
redundant copy, quality checks, ready-made analysis and an optional AI layer.

**The bar: field data is never lost and never altered by this app.** KoboToolbox is the source of truth. Local copies
only grow; nothing here deletes or rewrites a submission.

This repository is **public** (owner decision of 2026-12-16, task drop-viewer). It holds code, forms and invented test
data only.

## Origin of the code

The page was copied from the `field` repository at commit `20d69a8` on 2026-12-16, when Field and Bici were two
editions of one page. The script `edition` in `site/index.html` always names Bici. The Field edition's code was removed
on the same day: the count screen, the survey and count demos, Field's markup, styles, icons, login and texts. What
stays: the survey analysis (the survey tabs of a bike bus project use it), Field's recognisers in `kind.js` (so a count
project never shows here as surveys) and `demo-data.js`, an invented survey study that is no longer a demo but feeds
the survey analysis tests and `dice()` of `demo-bikebus.js`. The decisions behind the shared code are those recorded in
`field`'s `CLAUDE.md` at commit `20d69a8`. From the split on, shared code diverges; a check in the hub is planned to
list the shared files that differ.

## Names that never change

Browsers keep Bici's tokens and local copies under these names, at the origin `https://antoniotorres.eu`: renaming one
hides what is already there, with no error. `tests/names.test.mjs` fails if one changes.

- localStorage and sessionStorage `bici.*`, IndexedDB `bici-viewer` (`EDITIONS.bici` in `site/js/edition.js`).
- The once-per-tab mark `bici.moved` of the move from GitHub Pages.
- The relay address `https://kobo-relay.atorresferreira.workers.dev`: the `kobo-relay` Worker is never renamed.

## Hard rules

- No survey data in the repository, ever: no real submissions, exports, screenshots of real data, names or coordinates.
  Tests and examples use invented data only.
- No tokens, keys or plain login credentials in the repository, the page source or the Worker source. They are pasted
  by the user at runtime and stay in that browser.
- The page never calls a Kobo endpoint that writes or deletes.
- Local copies are append-only: a submission missing from Kobo is marked, never removed.
- Coordinates never leave the browser, and no map source may request tiles beyond zoom 14.
- An AI call happens only when the user presses an analysis button, and carries no GPS points, submission ids, accounts
  or the answers to name, code and contact questions.
- Field names of the forms are the contract the page reads (`forms/README.md`): never rename one, add new ones.
- Global rules apply by ID: COM-01 (the page's interface text is European Portuguese, pt-PT, with an English
  translation; code, comments, docs, commits and PRs stay English), SEC-03 to SEC-08, GIT-01 to GIT-11, OUT-01.
  CLOSE-01 is the only closing block.
- Standing exception to SEC-03 and COM-08 (owner decision of 2026-12-14): once the owner has ordered a push and a pull
  request, Claude also merges that pull request itself (squash), after its checks pass if there are any, then reads
  back the merged state and the GitHub Pages deploy (SEC-04). The push and the pull request still need the owner's
  order (GIT-03).

## What a green build does not prove

`npm test` proves that the files parse and the unit tests pass. It does not prove that the Worker works once pasted,
that a real Kobo account syncs, or that the page behaves on the user's laptop: those need the deployed Worker, a real
account and a check in the browser.
