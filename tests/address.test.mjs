// The page's public address is antoniotorres.eu/bici/; GitHub Pages only publishes its files.
// The small script at the top of index.html moves a visit on GitHub Pages there, once per tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const page = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
const script = page.match(/<script id="address">([\s\S]*?)<\/script>/)[1];

function visit(href, store = new Map(), { broken = false } = {}) {
  const url = new URL(href);
  const moves = [];
  const location = {
    hostname: url.hostname, pathname: url.pathname, search: url.search, hash: url.hash,
    replace: (to) => moves.push(to),
  };
  const sessionStorage = {
    getItem: (k) => { if (broken) throw new Error('blocked'); return store.has(k) ? store.get(k) : null; },
    setItem: (k, v) => { if (broken) throw new Error('blocked'); store.set(k, String(v)); },
  };
  vm.runInNewContext(script, { location, sessionStorage });
  return { moves, store };
}

test('the address script comes before any stylesheet or module', () => {
  assert.ok(page.indexOf('<script id="address">') < page.indexOf('<link rel="stylesheet"'));
  assert.ok(page.indexOf('<script id="address">') < page.indexOf('js/main.js'));
});

test('GitHub Pages moves on to Bici on antoniotorres.eu, keeping the path, query and hash', () => {
  assert.deepEqual(visit('https://antoniotorres-clients.github.io/bici/').moves, ['https://antoniotorres.eu/bici/']);
  assert.deepEqual(visit('https://antoniotorres-clients.github.io/bici').moves, ['https://antoniotorres.eu/bici']);
  assert.deepEqual(visit('https://antoniotorres-clients.github.io/bici/index.html?lang=en#tour').moves,
    ['https://antoniotorres.eu/bici/index.html?lang=en#tour']);
});

test('the mark is Bici\'s own: a tab that moved on from Field\'s page on GitHub Pages still moves on from Bici\'s', () => {
  const store = new Map([['kc.moved', '1']]);
  assert.deepEqual(visit('https://antoniotorres-clients.github.io/bici/', store).moves, ['https://antoniotorres.eu/bici/']);
  assert.equal(store.get('bici.moved'), '1');
});

test('the public address, the Worker address and localhost stay where they are', () => {
  for (const href of ['https://antoniotorres.eu/bici/', 'https://antoniotorres.eu/bici-viewer/', 'http://localhost:8000/', 'http://127.0.0.1:5500/site/',
    'https://bici-site.example.workers.dev/bici/']) {
    assert.deepEqual(visit(href).moves, [], href);
  }
});

test('a second visit in the same tab stays, so the two addresses can never bounce', () => {
  const first = visit('https://antoniotorres-clients.github.io/bici/');
  assert.equal(first.moves.length, 1);
  assert.deepEqual(visit('https://antoniotorres-clients.github.io/bici/', first.store).moves, []);
});

test('without session storage the page stays rather than risk a loop', () => {
  assert.deepEqual(visit('https://antoniotorres-clients.github.io/bici/', new Map(), { broken: true }).moves, []);
});

test('the share preview names the public address, and its image by an absolute address', () => {
  assert.match(page, /<meta property="og:url" content="https:\/\/antoniotorres\.eu\/bici\/">/);
  assert.match(page, /<link rel="canonical" href="https:\/\/antoniotorres\.eu\/bici\/">/);
  for (const tag of ['property="og:image"', 'name="twitter:image"']) {
    assert.match(page, new RegExp(`<meta ${tag} content="https://antoniotorres\\.eu/bici/og-image\\.png">`), tag);
  }
});
