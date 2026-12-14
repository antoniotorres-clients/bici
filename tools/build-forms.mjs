// Writes the XLSForm files in forms/ from forms/definitions.mjs, without a library: an xlsx is a zip of XML files.
// Entries are stored, not compressed, with a fixed date, so the same definitions always give the same bytes and
// --check can tell whether the committed files are current.
//   node tools/build-forms.mjs           writes forms/*.xlsx
//   node tools/build-forms.mjs --check   exits 1 if a committed file differs from what the definitions give
import { crc32 } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FORMS } from '../forms/definitions.mjs';

const SURVEY_COLUMNS = ['type', 'name', 'label', 'hint', 'required', 'appearance', 'relevant', 'constraint',
  'constraint_message', 'calculation', 'default', 'repeat_count', 'choice_filter'];
const CHOICE_COLUMNS = ['list_name', 'name', 'label'];
const FORMS_DIR = new URL('../forms/', import.meta.url);

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function columnName(index) {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

// Only the columns that some record uses, in the order given. A column the list does not know would be lost, so it stops the build.
function table(records, columns) {
  for (const r of records) for (const key of Object.keys(r)) if (!columns.includes(key)) throw new Error(`Unknown column ${key} in ${r.name ?? r.type}`);
  const used = columns.filter((c) => records.some((r) => r[c] !== undefined && r[c] !== null && r[c] !== ''));
  return [used, ...records.map((r) => used.map((c) => r[c] ?? ''))];
}

function sheetXml(rows) {
  const cell = (value, c, r) => (value === '' ? '' : `<c r="${columnName(c)}${r}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`);
  const body = rows.map((row, i) => `<row r="${i + 1}">${row.map((v, c) => cell(v, c, i + 1)).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="${MAIN}"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>`
  + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
  + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>'
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

// [{ name, rows }] -> the files of the workbook.
function workbookFiles(sheets) {
  const xml = (body) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${body}`;
  return [
    ['[Content_Types].xml', xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + `<Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/>`
      + sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TYPE}.worksheet+xml"/>`).join('')
      + `<Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/></Types>`)],
    ['_rels/.rels', xml(`<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`)],
    ['xl/workbook.xml', xml(`<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>`
      + sheets.map((s, i) => `<sheet name="${escape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>')],
    ['xl/_rels/workbook.xml.rels', xml(`<Relationships xmlns="${PKG}">`
      + sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      + `<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`)],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s.rows)]),
  ].map(([name, text]) => ({ name, data: Buffer.from(text, 'utf8') }));
}

// A zip of stored entries, dated 1980-01-01 00:00 so the bytes never change.
function zip(files) {
  const DATE = 0x21;
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const { name, data } of files) {
    const path = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10); local.writeUInt16LE(DATE, 12); local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(path.length, 26); local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10); central.writeUInt16LE(0, 12); central.writeUInt16LE(DATE, 14); central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(path.length, 28);
    central.writeUInt32LE(offset, 42);
    parts.push(local, path, data);
    directory.push(central, path);
    offset += local.length + path.length + data.length;
  }
  const dir = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

export function buildForm(form) {
  return zip(workbookFiles([
    { name: 'survey', rows: table(form.survey, SURVEY_COLUMNS) },
    { name: 'choices', rows: table(form.choices, CHOICE_COLUMNS) },
    { name: 'settings', rows: [Object.keys(form.settings), Object.values(form.settings)] },
  ]));
}

// The forms whose committed file differs from what the definitions give.
export function staleForms() {
  return FORMS.filter((form) => {
    try { return !readFileSync(new URL(form.file, FORMS_DIR)).equals(buildForm(form)); } catch { return true; }
  }).map((form) => form.file);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--check')) {
    const stale = staleForms();
    if (stale.length) {
      console.error(`Out of date: ${stale.join(', ')}. Run: node tools/build-forms.mjs`);
      process.exit(1);
    }
    console.log('Forms are up to date.');
  } else {
    for (const form of FORMS) {
      writeFileSync(new URL(form.file, FORMS_DIR), buildForm(form));
      console.log(`Wrote forms/${form.file}`);
    }
  }
}
