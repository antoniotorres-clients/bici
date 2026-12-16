// Bici (site/js/edition.js). It shared Field's code until 2026-12-16 and was copied from it: this repository publishes
// Bici only, keeps Bici's storage, shows no count project and offers only Bici's demo. All data is invented.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parseForm } from '../site/js/form.js';
import { familyOf, formClass } from '../site/js/kind.js';
import { editionUids } from '../site/js/projects.js';
import { EDITIONS, EDITION_ID, storageKey } from '../site/js/edition.js';

const load = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');
const page = read('index.html');

/* ---------- which page this is ---------- */
const script = page.match(/<script id="edition">([\s\S]*?)<\/script>/)[1];

test('the page is Bici at every address, named before anything is drawn, with its own title and icons', () => {
  assert.ok(page.indexOf('<script id="edition">') < page.indexOf('<link rel="stylesheet"'));
  assert.ok(page.indexOf('<script id="edition">') < page.indexOf('<body'));
  const attributes = {};
  vm.runInNewContext(script, { document: { documentElement: { setAttribute: (k, v) => { attributes[k] = v; } } } });
  assert.deepEqual(attributes, { 'data-edition': 'bici' });
  assert.deepEqual(Object.keys(EDITIONS), ['bici']);
  assert.match(page, /<title>Bici<\/title>/);
  // The icons are Bici's under the usual names: Field's were removed with its edition.
  const files = readdirSync(new URL('../site/', import.meta.url));
  assert.ok(!files.some((f) => /-bici\./.test(f)));
  assert.match(read('favicon.svg'), /#2a6fb0|#1f5487/i, 'the svg icon is Bici\'s blue');
});

/* ---------- storage ---------- */
test('Bici keeps the storage names it had as Bici Viewer', () => {
  assert.equal(EDITION_ID, 'bici'); // without a document, as in these tests
  assert.equal(storageKey('token'), 'bici.token');
  assert.equal(EDITIONS.bici.db, 'bici-viewer');
});

test('every name the page stores goes through the edition', () => {
  for (const f of readdirSync(new URL('../site/js/', import.meta.url)).filter((f) => f.endsWith('.js') && f !== 'edition.js')) {
    const code = read(`js/${f}`);
    assert.doesNotMatch(code, /['"`](kc|bici)\.[a-z]/i, f);
    assert.doesNotMatch(code, /indexedDB\.open\((?!DB_NAME)/, f);
  }
});

/* ---------- which projects this page shows ---------- */
const line = formClass(parseForm(load('bikebus-line-form.json')));
const trip = formClass(parseForm(load('bikebus-trip-form.json')));
const count = formClass(parseForm(load('count-form.json')));
const survey = formClass(parseForm(load('form.json')));

test('each form has its class, and a project its family', () => {
  assert.deepEqual([line, trip, count, survey], ['line', 'trip', 'count', 'survey']);
  assert.equal(familyOf([line, trip, survey]), 'comboio');
  assert.equal(familyOf([line]), 'comboio', 'a bike bus project being set up is already a bike bus project');
  assert.equal(familyOf([count, count]), 'count');
  assert.equal(familyOf([count, survey]), 'survey');
  assert.equal(familyOf([survey]), 'survey');
});

test('Bici shows bike bus projects only, never surveys or counts, and nothing while a form is not read', () => {
  const items = [
    { uid: 'a1', name: 'T25012 Menongue - Agregado' }, { uid: 'a2', name: 'T25012 Menongue - Grupo focal' },
    { uid: 'b1', name: 'T26001 Escola Alfa - Linhas' }, { uid: 'b2', name: 'T26001 Escola Alfa - Viagens' }, { uid: 'b3', name: 'T26001 Escola Alfa - Famílias' },
    { uid: 'c1', name: 'T26002 Baixa - Contagem norte' }, { uid: 'c2', name: 'T26002 Baixa - Contagem sul' },
    { uid: 'd1', name: 'Inquérito sem código' }, { uid: 'e1', name: 'Linhas sem código' },
    { uid: 'f1', name: 'T26003 Escola Beta - Linhas' }, { uid: 'f2', name: 'T26003 Escola Beta - Famílias' },
  ];
  const classes = { a1: survey, a2: survey, b1: line, b2: trip, b3: survey, c1: count, c2: count, d1: survey, e1: line, f1: line };
  // b3 is a survey of a bike bus project, so it shows here. f2 has no class yet: Escola Beta waits.
  assert.deepEqual([...editionUids(items, (uid) => classes[uid], EDITIONS.bici.kinds)].sort(), ['b1', 'b2', 'b3', 'e1']);
});

/* ---------- this page's markup ---------- */
test('the login screen offers the demo of Bici, and only that', () => {
  const blocks = [...page.matchAll(/<p class="gatedemo" data-only="(\w+)">([\s\S]*?)<\/p>/g)];
  assert.deepEqual(blocks.map((m) => m[1]), ['bici']);
  assert.deepEqual([...blocks[0][2].matchAll(/data-demo="(\w+)"/g)].map((m) => m[1]), EDITIONS.bici.demos);
  assert.equal([...page.matchAll(/data-demo="/g)].length, EDITIONS.bici.demos.length, 'no demo button outside them');
});

test('markup of one edition names Bici, which has its name and subtitle', () => {
  const ids = [...page.matchAll(/data-only="([^"]+)"/g)].flatMap((m) => m[1].split(' '));
  assert.ok(ids.length);
  assert.deepEqual([...new Set(ids)], ['bici']);
  assert.match(page, /<div data-only="bici"><b>Bici<\/b><span>[^<]+<\/span><\/div>/);
  assert.match(page, /<span data-only="bici">Bici<\/span>/);
  assert.ok(read('css/app.css').includes('html[data-edition="bici"] [data-only]:not([data-only~="bici"])'));
});

test('Bici never names Field, and has no count section', () => {
  const body = page.slice(page.indexOf('<body')).replace(/<!--[\s\S]*?-->/g, '');
  assert.doesNotMatch(body, /\bField\b(?! Counter)|count-data|Kobo Viewer/);
  for (const f of readdirSync(new URL('../site/js/', import.meta.url)).filter((f) => f.endsWith('.js'))) {
    for (const m of read(`js/${f}`).matchAll(/(['"`])(?:(?!\1)[^\n\\]|\\.)*\1/g)) assert.doesNotMatch(m[0], /\bField\b(?! Counter)/, `js/${f}: ${m[0].slice(0, 80)}`);
  }
});

test('no page is called a Viewer any more: not in the markup, nor in any text of the code', () => {
  assert.doesNotMatch(page.replace(/<!--[\s\S]*?-->/g, ''), /Viewer/);
  for (const f of readdirSync(new URL('../site/js/', import.meta.url)).filter((f) => f.endsWith('.js'))) {
    for (const m of read(`js/${f}`).matchAll(/(['"`])(?:(?!\1)[^\n\\]|\\.)*\1/g)) assert.doesNotMatch(m[0], /Viewer/, `js/${f}: ${m[0].slice(0, 80)}`);
  }
});
