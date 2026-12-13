// The XLSForms keep their contract with kobo-viewer, stay quick to fill on a bike, are internally consistent, match
// their media files, and the committed .xlsx files are what the definitions give. Media files hold invented data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CONTRACT, FORMS } from '../forms/definitions.mjs';
import { buildForm, staleForms } from '../tools/build-forms.mjs';

const MEDIA = new URL('../forms/media/', import.meta.url);
const OPEN = /^begin[ _](group|repeat)$/;
const CLOSE = /^end[ _](group|repeat)$/;
const byFile = (file) => FORMS.find((f) => f.file === file);
const LINE = byFile('F1-line.xlsx');
const TRIP = byFile('F2-trip.xlsx');
const INPUT = (row) => !OPEN.test(row.type) && !/^(start|end|calculate|note)$/.test(row.type);

// Rows with a name, each with its path ("stops/girls_on") and the path of its parent.
function named(form) {
  const stack = [];
  const out = [];
  for (const row of form.survey) {
    if (CLOSE.test(row.type)) { stack.pop(); continue; }
    out.push({ ...row, parent: stack.join('/'), path: [...stack, row.name].join('/') });
    if (OPEN.test(row.type)) stack.push(row.name);
  }
  return out;
}

function readCsv(name) {
  const [head, ...lines] = readFileSync(new URL(name, MEDIA), 'utf8').trim().split(/\r?\n/);
  const columns = head.split(',');
  return { columns, rows: lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [columns[i], v]))) };
}

const columnsUsed = (form) => form.survey.flatMap((row) => Object.values(row).filter((v) => v !== null).map(String));

// Evaluates a relevance made only of comparisons of ${direction} and ${role} with text, joined by and, or, brackets.
function shown(relevant, values) {
  if (!relevant) return true;
  const js = relevant.replace(/\$\{(\w+)\}/g, (_, name) => {
    assert.ok(name in values, `unexpected \${${name}} in ${relevant}`);
    return JSON.stringify(values[name]);
  }).replace(/ and /g, ' && ').replace(/ or /g, ' || ').replace(/ != /g, ' !== ').replace(/ = /g, ' === ').replace(/'/g, '"');
  assert.match(js, /^[\s()"\w&|!=]+$/, js);
  return Function(`return (${js});`)();
}

test('each form has the fields kobo-viewer recognises it by, and the other form does not', () => {
  const paths = (form) => new Set(named(form).map((r) => r.path));
  for (const path of CONTRACT.line) assert.ok(paths(LINE).has(path), `line ${path}`);
  for (const path of CONTRACT.trip) assert.ok(paths(TRIP).has(path), `trip ${path}`);
  assert.ok(!CONTRACT.line.every((p) => paths(TRIP).has(p)), 'a trip form must not read as a line form');
  assert.ok(!CONTRACT.trip.every((p) => paths(LINE).has(p)), 'a line form must not read as a trip form');
  for (const form of FORMS) assert.ok(named(form).some((r) => r.name === 'bb_contract' && r.calculation === `'${CONTRACT.version}'`), form.file);
  assert.ok(named(TRIP).some((r) => r.path === 'source' && r.calculation === "'kobocollect'"), 'the trip says which client sent it');
});

test('while riding, a stop is one screen with two counters and nothing to type, wait for or answer', () => {
  const stops = named(TRIP).filter((r) => r.parent === 'stops');
  const repeat = named(TRIP).find((r) => r.path === 'stops');
  assert.equal(repeat.appearance, 'field-list');
  const inputs = stops.filter(INPUT);
  assert.deepEqual(inputs.map((r) => r.name), ['girls_on', 'boys_on', 'girls_off', 'boys_off']);
  for (const r of inputs) {
    assert.equal(r.type, 'integer', r.name);
    assert.equal(r.appearance, 'counter', r.name);
    assert.equal(r.default, '0', `${r.name}: a stop where nobody gets on needs no tap`);
  }
  for (const direction of ['to_school', 'from_school']) {
    for (const role of ['origin', 'stop', 'terminal']) {
      const visible = inputs.filter((r) => shown(r.relevant, { direction, role })).map((r) => r.name);
      const on = direction === 'to_school' ? role !== 'terminal' : role === 'origin';
      assert.deepEqual(visible, on ? ['girls_on', 'boys_on'] : ['girls_off', 'boys_off'], `${direction} ${role}`);
    }
  }
});

test('before leaving, a normal day needs no answer but the line, which repeats the last one', () => {
  const setup = named(TRIP).filter((r) => r.parent === 'setup' && INPUT(r));
  assert.equal(named(TRIP).find((r) => r.path === 'setup').appearance, 'field-list');
  const normal = setup.filter((r) => !r.relevant);
  assert.deepEqual(normal.map((r) => r.name), ['line', 'trip_date', 'status']);
  for (const r of normal) assert.ok(r.default, `${r.name} has a default`);
  assert.equal(normal.find((r) => r.name === 'line').default, '${last-saved#line}');
  assert.equal(normal.find((r) => r.name === 'status').default, 'done');
});

test('at the end, details are asked only when something happened', () => {
  const wrapup = named(TRIP).filter((r) => r.parent === 'wrapup' && INPUT(r));
  assert.equal(named(TRIP).find((r) => r.path === 'wrapup').appearance, 'field-list');
  for (const gate of ['has_changes', 'has_incidents']) assert.equal(wrapup.find((r) => r.name === gate).default, 'no', gate);
  assert.match(named(TRIP).find((r) => r.path === 'changes').relevant, /\$\{has_changes\} = 'yes'/);
  assert.match(named(TRIP).find((r) => r.path === 'incidents').relevant, /\$\{has_incidents\} = 'yes'/);
  // Leaving the train before school, or at a stop that is not one's own on the way home, must say whether the parents agreed.
  const agreed = named(TRIP).find((r) => r.path === 'changes/agreed');
  assert.equal(agreed.required, 'yes');
  for (const kind of ['off_other_stop', 'off_halfway']) assert.match(agreed.relevant, new RegExp(`'${kind}'`));
  const kinds = TRIP.choices.filter((c) => c.list_name === 'change_kind').map((c) => c.name);
  assert.deepEqual(kinds.sort(), ['first_time', 'off_halfway', 'off_other_stop', 'on_halfway', 'on_other_stop']);
});

test('groups and repeats are balanced and names are valid and unique among siblings', () => {
  for (const form of FORMS) {
    let depth = 0;
    for (const row of form.survey) {
      if (OPEN.test(row.type)) depth++;
      if (CLOSE.test(row.type)) depth--;
      assert.ok(depth >= 0, form.file);
    }
    assert.equal(depth, 0, form.file);
    const rows = named(form);
    for (const r of rows) assert.match(r.name, /^[A-Za-z_][A-Za-z0-9_]*$/, `${form.file} ${r.name}`);
    const siblings = rows.map((r) => `${r.parent}|${r.name}`);
    assert.equal(new Set(siblings).size, siblings.length, `${form.file} has a repeated name`);
  }
});

test('every ${reference} names exactly one field of its form', () => {
  for (const form of FORMS) {
    const names = named(form).map((r) => r.name);
    for (const ref of columnsUsed(form).flatMap((text) => [...text.matchAll(/\$\{(\w+)\}/g)].map((m) => m[1]))) {
      assert.equal(names.filter((n) => n === ref).length, 1, `${form.file} \${${ref}}`);
    }
    for (const [, ref] of columnsUsed(form).flatMap((text) => [...text.matchAll(/\$\{last-saved#(\w+)\}/g)])) {
      assert.equal(names.filter((n) => n === ref).length, 1, `${form.file} last-saved ${ref}`);
    }
  }
});

test('select questions use lists that exist, with unique choices, and files with the columns they filter on', () => {
  for (const form of FORMS) {
    const lists = new Map();
    for (const c of form.choices) lists.set(c.list_name, [...(lists.get(c.list_name) ?? []), c.name]);
    for (const [name, values] of lists) assert.equal(new Set(values).size, values.length, `${form.file} ${name}`);
    for (const row of form.survey) {
      const [type, arg] = row.type.split(/\s+/);
      if (/^select_(one|multiple)$/.test(type)) assert.ok(lists.has(arg), `${form.file} ${row.name}: no list ${arg}`);
      if (/^select_(one|multiple)_from_file$/.test(type)) {
        assert.ok(existsSync(new URL(arg, MEDIA)), `${form.file} ${row.name}: no ${arg}`);
        const { columns } = readCsv(arg);
        for (const column of ['name', 'label']) assert.ok(columns.includes(column), `${arg} needs ${column}`);
        for (const [, column] of String(row.choice_filter ?? '').matchAll(/(\w+) = \$\{/g)) assert.ok(columns.includes(column), `${arg} has no ${column}`);
      }
      if (row.default && /^select_(one|multiple)$/.test(type)) assert.ok(lists.get(arg).includes(row.default), `${form.file} ${row.name} default`);
    }
  }
});

test('pulldata reads columns that the media files have', () => {
  for (const form of FORMS) {
    for (const text of columnsUsed(form)) {
      for (const [, file, column, key] of text.matchAll(/pulldata\('(\w+)', '(\w+)', '(\w+)'/g)) {
        const { columns } = readCsv(`${file}.csv`);
        assert.ok(columns.includes(column), `${file}.csv has no ${column}`);
        assert.ok(columns.includes(key), `${file}.csv has no ${key}`);
      }
    }
  }
});

test('the media files agree: each line has its stops in travel order, the school at the right end, with the keys the trip form builds', () => {
  const lines = readCsv('lines.csv');
  const stops = readCsv('stops.csv');
  assert.deepEqual(lines.columns, ['name', 'label', 'direction', 'outbound', 'n_stops', 'departure']);
  assert.deepEqual(stops.columns, ['name', 'label', 'line', 'order', 'stop_id', 'planned', 'role', 'expected']);
  assert.ok(lines.rows.length > 0);
  for (const line of lines.rows) {
    assert.match(line.direction, /^(to_school|from_school)$/, line.name);
    const own = stops.rows.filter((s) => s.line === line.name);
    assert.equal(own.length, Number(line.n_stops), line.name);
    assert.ok(own.length >= 2, `${line.name} needs at least a start and the school`);
    own.forEach((s, i) => {
      assert.equal(Number(s.order), i + 1, s.name);
      assert.equal(s.name, `${line.name}-${s.order}`);
      assert.match(s.planned, /^\d{2}:\d{2}$/);
      assert.equal(s.role, i === 0 ? 'origin' : i === own.length - 1 ? 'terminal' : 'stop', s.name);
      if (i > 0) assert.ok(s.planned > own[i - 1].planned, `${s.name} is planned after the stop before`);
    });
    assert.equal(line.departure, own[0].planned, `${line.name} departs from its first stop`);
    // The school is the last stop on the way there and the first on the way back; only there is nobody expected.
    const school = line.direction === 'to_school' ? own.at(-1) : own[0];
    for (const s of own) assert.match(s.expected, s === school ? /^$/ : /^\d+$/, `${s.name} expected`);
    assert.equal(line.outbound === '', line.direction === 'to_school', `${line.name} outbound`);
  }
  assert.equal(new Set(stops.rows.map((s) => s.name)).size, stops.rows.length);
  for (const s of stops.rows) assert.ok(lines.rows.some((l) => l.name === s.line), `${s.name}: unknown line`);
});

test('a line home stops at the same places as its line to school, in reverse', () => {
  const lines = readCsv('lines.csv');
  const stops = readCsv('stops.csv');
  const ids = (name) => stops.rows.filter((s) => s.line === name).map((s) => s.stop_id);
  const home = lines.rows.filter((l) => l.direction === 'from_school');
  assert.ok(home.length > 0, 'the example has a line home');
  for (const line of home) {
    assert.ok(lines.rows.some((l) => l.name === line.outbound && l.direction === 'to_school'), `${line.name}: no outbound ${line.outbound}`);
    assert.deepEqual(ids(line.name), ids(line.outbound).reverse(), line.name);
  }
});

test('the committed .xlsx files are what the definitions give, and give the same bytes every time', () => {
  assert.deepEqual(staleForms(), []);
  for (const form of FORMS) assert.ok(buildForm(form).equals(buildForm(form)), form.file);
});

test('each workbook has the survey, choices and settings sheets, with the survey columns first', () => {
  for (const form of FORMS) {
    const text = buildForm(form).toString('utf8'); // stored entries: the XML is readable as is
    for (const sheet of ['survey', 'choices', 'settings']) assert.match(text, new RegExp(`<sheet name="${sheet}"`), `${form.file} ${sheet}`);
    assert.match(text, /<row r="1"><c r="A1" t="inlineStr"><is><t xml:space="preserve">type<\/t><\/is><\/c><c r="B1" t="inlineStr"><is><t xml:space="preserve">name</);
  }
});
