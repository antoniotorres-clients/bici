// The page this repository publishes (owner decisions of 2026-12-14 and 2026-12-16): Bici, with its address, name,
// demos, kinds of project and place in the browser. Field, whose code this was copied from, has its own repository
// (antoniotorres-clients/field); neither shows or names the other. The inline script "edition" in index.html names the
// edition on <html>; markup of the edition carries data-only (app.css hides the rest). Pure, with no imports, so that
// every module can read it.
//
// A new product: its recogniser in kind.js (formClass and familyOf), and its kind in `kinds`. kind.js keeps Field's
// recognisers, so that a count project never shows here as surveys.
export const EDITIONS = {
  // Bike culture: school bike buses. Its IndexedDB keeps the name it had as Bici Viewer, so that the tokens, keys and
  // local copies already in a browser stay where they were.
  bici: { name: 'Bici', path: '/bici', demos: ['bikebus'], kinds: ['comboio'], prefix: 'bici.', db: 'bici-viewer', file: 'bici' },
};

const named = globalThis.document?.documentElement?.dataset?.edition;
export const EDITION_ID = Object.hasOwn(EDITIONS, named ?? '') ? named : 'bici';
export const EDITION = EDITIONS[EDITION_ID];

// The name under which this edition keeps a value in localStorage or sessionStorage.
export const storageKey = (name) => EDITION.prefix + name;
