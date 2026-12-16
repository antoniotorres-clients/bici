// Unit tests for the address proxy on antoniotorres.eu: Bici from its GitHub Pages files.
// The upstream fetch is stubbed: no network.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handle, movedTo, upstreamUrls, publicLocation, PAGES_ORIGIN } from '../worker/site.js';

const PUBLIC = 'https://antoniotorres.eu';
let calls;
let answer;
const realFetch = globalThis.fetch;

beforeEach(() => {
  calls = [];
  answer = () => new Response('<!DOCTYPE html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'max-age=600', ETag: '"abc"' },
  });
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return answer();
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

function req(path, { method = 'GET', headers = {} } = {}) {
  return new Request(PUBLIC + path, { method, headers });
}

test('maps the page path to the GitHub Pages files, query included, and nothing else', () => {
  assert.deepEqual(upstreamUrls(PUBLIC + '/bici/'), [PAGES_ORIGIN + '/bici/']);
  assert.deepEqual(upstreamUrls(PUBLIC + '/bici'), [PAGES_ORIGIN + '/bici']);
  assert.deepEqual(upstreamUrls(PUBLIC + '/bici/js-1a2b/main.js?v=3'), [PAGES_ORIGIN + '/bici/js-1a2b/main.js?v=3']);
  for (const path of ['/', '/bicix', '/bici-old/', '/other/bici/', '/bici-viewer', '/field/', '/field-viewer/', '/kobo-viewer/']) {
    assert.equal(upstreamUrls(PUBLIC + path), null, path);
  }
});

test('asks GitHub Pages once, whatever it answers', async () => {
  answer = () => new Response('missing', { status: 404 });
  const res = await handle(req('/bici/nope.js?x=1'));
  assert.equal(res.status, 404);
  assert.deepEqual(calls.map((c) => c.url), [PAGES_ORIGIN + '/bici/nope.js?x=1']);
  calls = [];
  answer = () => new Response(null, { status: 304 });
  assert.equal((await handle(req('/bici/'))).status, 304);
  assert.equal(calls.length, 1);
});

test('keeps GitHub Pages redirects on the address that was asked for', () => {
  assert.equal(publicLocation(PAGES_ORIGIN + '/bici/', PUBLIC, '/bici'), PUBLIC + '/bici/');
  assert.equal(publicLocation(PAGES_ORIGIN + '/bici', PUBLIC, '/bici'), PUBLIC + '/bici');
  assert.equal(publicLocation(PAGES_ORIGIN + '/bici/', PUBLIC), PUBLIC + '/bici/');
  assert.equal(publicLocation('/bici/?x=1', PUBLIC, '/bici'), '/bici/?x=1');
  assert.equal(publicLocation('https://example.org/x', PUBLIC, '/bici'), 'https://example.org/x');
  assert.equal(publicLocation(PAGES_ORIGIN + '/other/', PUBLIC, '/bici'), PAGES_ORIGIN + '/other/');
  assert.equal(publicLocation(PAGES_ORIGIN + '/bicix/', PUBLIC, '/bici'), PAGES_ORIGIN + '/bicix/');
  assert.equal(publicLocation(PAGES_ORIGIN + '/field/', PUBLIC, '/bici'), PAGES_ORIGIN + '/field/');
});

test('the old address moves straight on to the new one, keeping the path and query, without asking GitHub Pages', async () => {
  for (const [path, to] of [
    ['/bici-viewer', '/bici'], ['/bici-viewer/', '/bici/'], ['/bici-viewer/?lang=en#x', '/bici/?lang=en'],
    ['/bici-viewer/js-1a2b/main.js?v=3', '/bici/js-1a2b/main.js?v=3'],
  ]) {
    const res = await handle(req(path));
    assert.equal(res.status, 302, path);
    assert.equal(res.headers.get('Location'), PUBLIC + to, path);
    assert.equal(res.headers.get('Cache-Control'), 'no-store', path);
  }
  const head = await handle(req('/bici-viewer/', { method: 'HEAD' }));
  assert.equal(head.status, 302);
  assert.equal(calls.length, 0);
  // Field's addresses are not this Worker's: its routes never send them here.
  for (const path of ['/bici-viewerx/', '/bici-viewer-old', '/other/bici-viewer/', '/field-viewer/', '/kobo-viewer/']) assert.equal(movedTo(PUBLIC + path), null, path);
});

test('the HTML of Bici has its own title and link preview, and is served as it is', async () => {
  const page = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  answer = () => new Response(page, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': String(page.length), ETag: '"abc"' } });
  const res = await handle(req('/bici/'));
  assert.equal(res.headers.get('Content-Length'), String(page.length));
  assert.equal(await res.text(), page);
  const head = page.slice(0, page.indexOf('</head>'));
  assert.match(head, /<title>Bici<\/title>/);
  assert.match(head, /<meta property="og:url" content="https:\/\/antoniotorres\.eu\/bici\/">/);
  assert.match(head, /<meta property="og:title" content="Bici - Comboios de bicicletas, viagem a viagem\.">/);
  assert.match(head, /<meta name="twitter:card" content="summary_large_image">/);
  assert.doesNotMatch(head.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ''), /Field|share\.png/);
});

test('the share card is complete, in pt-PT, and its image is the 1200x630 PNG it names', () => {
  const page = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const head = page.slice(0, page.indexOf('</head>'));
  const meta = (key) => head.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)">`))?.[1];
  const title = 'Bici - Comboios de bicicletas, viagem a viagem.';
  assert.equal(meta('og:title'), title);
  assert.equal(meta('twitter:title'), title);
  const description = meta('description');
  assert.match(description, /^Acompanha os comboios de bicicletas da escola/);
  assert.equal(meta('og:description'), description);
  assert.equal(meta('twitter:description'), description);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('og:image'), 'https://antoniotorres.eu/bici/og-image.png');
  assert.equal(meta('twitter:image'), meta('og:image'));
  assert.ok(meta('og:image:alt'));
  assert.match(head, /<link rel="canonical" href="https:\/\/antoniotorres\.eu\/bici\/">/);
  const png = readFileSync(new URL('../site/og-image.png', import.meta.url));
  assert.equal(png.toString('latin1', 1, 4), 'PNG');
  assert.equal(png.readUInt32BE(16), Number(meta('og:image:width')));
  assert.equal(png.readUInt32BE(20), Number(meta('og:image:height')));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length < 300 * 1024, `og-image.png is ${png.length} bytes; WhatsApp may drop a heavier preview`);
});

test('serves a file with its type and cache headers, sending only cache headers upstream', async () => {
  answer = () => new Response('body{}', {
    status: 200,
    headers: { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'max-age=600', ETag: '"abc"' },
  });
  const res = await handle(req('/bici/css-1a2b/app.css', {
    headers: { Accept: 'text/css', 'If-None-Match': '"old"', Cookie: 'a=b', Authorization: 'Token x' },
  }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'text/css; charset=utf-8');
  assert.equal(res.headers.get('Cache-Control'), 'max-age=600');
  assert.equal(res.headers.get('ETag'), '"abc"');
  assert.equal(await res.text(), 'body{}');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, PAGES_ORIGIN + '/bici/css-1a2b/app.css');
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.redirect, 'manual');
  assert.deepEqual(Object.keys(calls[0].init.headers).sort(), ['Accept', 'If-None-Match']);
});

test('rewrites the trailing-slash redirect and drops cookies', async () => {
  answer = () => new Response(null, {
    status: 301,
    headers: { Location: PAGES_ORIGIN + '/bici/', 'Set-Cookie': 'x=y' },
  });
  const res = await handle(req('/bici'));
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('Location'), PUBLIC + '/bici/');
  assert.equal(res.headers.get('Set-Cookie'), null);
});

test('passes 304 and 404 through, refuses other methods and paths, reports an unreachable origin', async () => {
  answer = () => new Response(null, { status: 304 });
  assert.equal((await handle(req('/bici/'))).status, 304);
  answer = () => new Response('missing', { status: 404 });
  assert.equal((await handle(req('/bici/nope.js'))).status, 404);
  answer = () => new Response(null, { status: 200, headers: { 'Content-Type': 'text/html' } });
  const head = await handle(req('/bici/', { method: 'HEAD' }));
  assert.equal(head.status, 200);
  assert.equal(calls.at(-1).init.method, 'HEAD');
  calls = [];
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    const res = await handle(req('/bici/', { method }));
    assert.equal(res.status, 405, method);
    assert.equal(res.headers.get('Allow'), 'GET, HEAD');
  }
  assert.equal((await handle(req('/'))).status, 404);
  assert.equal((await handle(req('/field/'))).status, 404);
  assert.equal(calls.length, 0);
  globalThis.fetch = async () => { throw new TypeError('network'); };
  assert.equal((await handle(req('/bici/'))).status, 502);
});
