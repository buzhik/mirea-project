// v139: файлы к заданиям информатики «как на экзамене» — общие помощники без зависимостей.
//   rng(seed)        — детерминированный генератор (xmur3 + sfc32): одно и то же зерно → одни и те же данные на любой машине;
//   zip(entries)     — ZIP-архив (deflate через node:zlib, CRC — zlib.crc32), имена в UTF-8 (флаг 11), фиксированная дата;
//   ods(sheets)      — электронная таблица OpenDocument (*.ods): листы, числа/строки/даты, ширина столбцов, жирные границы клеток;
//   odt(doc)         — текстовый документ OpenDocument (*.odt): заголовок, главы, абзацы;
//   png(w, h, draw)  — PNG-картинка RGB (для ОГЭ №12 и иллюстраций №13.1);
//   xlsx(sheets)     — v141: та же таблица в формате Excel (*.xlsx, SpreadsheetML): общие строки, даты, ширины, жирные границы.
// ODF-файлы — обычные zip-контейнеры: первым идёт несжатый «mimetype», затем META-INF/manifest.xml, content.xml, styles.xml, meta.xml.
import zlib from "node:zlib";

// ---------- случайные числа ----------
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
/** Детерминированный ГПСЧ: r() ∈ [0, 1), r.int(a, b) — целое из [a, b], r.pick(arr), r.shuffle(arr), r.chance(p) */
export function rng(seed) {
  const s = xmur3(String(seed)); let a = s(), b = s(), c = s(), d = s();
  const r = () => { a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0; let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0; return (t >>> 0) / 4294967296; };
  for (let i = 0; i < 12; i++) r();
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  r.sample = (arr, k) => r.shuffle(arr.slice()).slice(0, k);
  r.gauss = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  return r;
}

// ---------- ZIP ----------
const DOS_TIME = (10 << 11) | (0 << 5), DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 15; // 15.01.2026 10:00 — у всех файлов одна дата (детерминированность)
/** entries: [{ name, data: Buffer|string, store?: true }] (папка — имя с «/» на конце и без data) → Buffer архива */
export function zip(entries) {
  const parts = [], central = []; let off = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8"), dir = e.name.endsWith("/");
    const raw = dir ? Buffer.alloc(0) : Buffer.isBuffer(e.data) ? e.data : Buffer.from(String(e.data ?? ""), "utf8");
    const store = dir || e.store || raw.length < 64;
    const body = store ? raw : zlib.deflateRawSync(raw, { level: 6 });
    const crc = zlib.crc32(raw) >>> 0, flags = /[^\x20-\x7e]/.test(e.name) ? 0x0800 : 0, method = store ? 0 : 8;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(flags, 6); lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(DOS_TIME, 10); lh.writeUInt16LE(DOS_DATE, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    parts.push(lh, name, body);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(flags, 8); ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(DOS_TIME, 12); ch.writeUInt16LE(DOS_DATE, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(name.length, 28); ch.writeUInt16LE(0, 30); ch.writeUInt16LE(0, 32); ch.writeUInt16LE(0, 34); ch.writeUInt16LE(0, 36); ch.writeUInt32LE(dir ? 0x10 : 0x20, 38); ch.writeUInt32LE(off, 42);
    central.push(ch, name);
    off += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0, 4); end.writeUInt16LE(0, 6); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16); end.writeUInt16LE(0, 20);
  return Buffer.concat([...parts, cd, end]);
}
/** Разбор ZIP (для тестов и проверки): [{ name, data }] — читает центральный каталог, распаковывает deflate, сверяет CRC */
export function unzip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("zip: нет конца центрального каталога");
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = [];
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("zip: битый центральный каталог");
    const method = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16), cs = buf.readUInt32LE(p + 20), us = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nl);
    if (buf.readUInt32LE(lo) !== 0x04034b50) throw new Error("zip: битый локальный заголовок " + name);
    const ds = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28), raw = buf.subarray(ds, ds + cs);
    const data = method === 0 ? Buffer.from(raw) : zlib.inflateRawSync(raw);
    if (data.length !== us || (zlib.crc32(data) >>> 0) !== crc) throw new Error("zip: не сходится CRC/размер " + name);
    out.push({ name, data }); p += 46 + nl + xl + cl;
  }
  return out;
}

// ---------- OpenDocument ----------
export const X = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:number="urn:oasis:names:tc:opendocument:xmlns:datastyle:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/"';
const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n';
const FONTS = '<office:font-face-decls><style:font-face style:name="Liberation Sans" svg:font-family="&apos;Liberation Sans&apos;" style:font-family-generic="swiss" style:font-pitch="variable"/><style:font-face style:name="Liberation Serif" svg:font-family="&apos;Liberation Serif&apos;" style:font-family-generic="roman" style:font-pitch="variable"/></office:font-face-decls>';
function odf(mime, content, styles, title) {
  const manifest = HEAD + `<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="${mime}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/></manifest:manifest>`;
  const meta = HEAD + `<office:document-meta ${NS} office:version="1.2"><office:meta><meta:generator>Scorly</meta:generator><dc:title>${X(title || "")}</dc:title><dc:language>ru-RU</dc:language><meta:creation-date>2026-01-15T10:00:00</meta:creation-date></office:meta></office:document-meta>`;
  return zip([{ name: "mimetype", data: mime, store: true }, { name: "META-INF/manifest.xml", data: manifest }, { name: "content.xml", data: content }, { name: "styles.xml", data: styles }, { name: "meta.xml", data: meta }]);
}
const sheetStyles = HEAD + `<office:document-styles ${NS} office:version="1.2">${FONTS}<office:styles><style:default-style style:family="table-cell"><style:paragraph-properties style:tab-stop-distance="1.25cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="10pt" fo:language="ru" fo:country="RU"/></style:default-style><style:style style:name="Default" style:family="table-cell"/></office:styles></office:document-styles>`;
/** Клетка таблицы: число, строка, { date: "2026-10-01" } или { v, b: "rb" } — v с жирной правой/нижней/левой/верхней границей (буквы r b l t) */
function cellXml(v, styleOf, def = "") {
  let st = def;
  if (v && typeof v === "object" && !(v instanceof Date)) { if (v.b) st = styleOf(v.b === "-" ? "" : v.b); if (v.date) return `<table:table-cell table:style-name="ceD" office:value-type="date" office:date-value="${v.date}"><text:p>${v.date.slice(8, 10)}.${v.date.slice(5, 7)}.${v.date.slice(0, 4)}</text:p></table:table-cell>`; v = v.v; }
  const s = st ? ` table:style-name="${st}"` : "";
  if (v === null || v === undefined || v === "") return `<table:table-cell${s}/>`;
  if (typeof v === "number") return `<table:table-cell${s} office:value-type="float" office:value="${v}"><text:p>${String(v).replace(".", ",")}</text:p></table:table-cell>`;
  return `<table:table-cell${s} office:value-type="string"><text:p>${X(v)}</text:p></table:table-cell>`;
}
/** sheets: [{ name, rows: [[клетка…]…], widths?: [см…], rowHeight?: см, bold?: true (первая строка — заголовок жирным) }] → Buffer *.ods */
const SHEETS = new WeakMap();
/** Данные, из которых собран *.ods (для копии в *.xlsx): { sheets, title } или undefined */
export const sheetsOf = (buf) => SHEETS.get(buf);
export function ods(sheets, title) {
  const borders = new Map(), styleOf = (b) => { const k = [...new Set(String(b))].filter((c) => "rblt".includes(c)).sort().join(""); if (!borders.has(k)) borders.set(k, "ceB" + (k || "0")); return borders.get(k); };
  const colStyles = new Map(), colStyle = (w) => { const k = (+w).toFixed(2); if (!colStyles.has(k)) colStyles.set(k, "co" + (colStyles.size + 1)); return colStyles.get(k); };
  const rowStyles = new Map(), rowStyle = (h) => { const k = (+h).toFixed(2); if (!rowStyles.has(k)) rowStyles.set(k, "ro" + (rowStyles.size + 1)); return rowStyles.get(k); };
  const body = sheets.map((sh) => {
    const ncol = Math.max(1, ...sh.rows.map((r) => r.length)), W = sh.widths || [];
    const cols = Array.from({ length: ncol }, (_, i) => `<table:table-column table:style-name="${colStyle(W[i] || W[W.length - 1] || 2.5)}" table:default-cell-style-name="Default"/>`).join("");
    const rs = sh.rowHeight ? ` table:style-name="${rowStyle(sh.rowHeight)}"` : "";
    const rows = sh.rows.map((r, i) => `<table:table-row${rs}>${r.map((v) => cellXml(v, styleOf, i === 0 && sh.bold ? "ceH" : "")).join("")}</table:table-row>`).join("");
    return `<table:table table:name="${X(sh.name)}">${cols}${rows}</table:table>`;
  }).join("");
  const W = (on) => (on ? "2.5pt solid #000000" : "0.06pt solid #b0b0b0");
  const auto = [...colStyles].map(([w, n]) => `<style:style style:name="${n}" style:family="table-column"><style:table-column-properties fo:break-before="auto" style:column-width="${w}cm"/></style:style>`).join("")
    + [...rowStyles].map(([h, n]) => `<style:style style:name="${n}" style:family="table-row"><style:table-row-properties style:row-height="${h}cm" style:use-optimal-row-height="false" fo:break-before="auto"/></style:style>`).join("")
    + '<number:date-style style:name="N37"><number:day number:style="long"/><number:text>.</number:text><number:month number:style="long"/><number:text>.</number:text><number:year number:style="long"/></number:date-style>'
    + '<style:style style:name="ceD" style:family="table-cell" style:parent-style-name="Default" style:data-style-name="N37"/>'
    + '<style:style style:name="ceH" style:family="table-cell" style:parent-style-name="Default"><style:text-properties fo:font-weight="bold"/></style:style>'
    + [...borders].map(([k, n]) => `<style:style style:name="${n}" style:family="table-cell" style:parent-style-name="Default"><style:table-cell-properties fo:border-left="${W(k.includes("l"))}" fo:border-right="${W(k.includes("r"))}" fo:border-top="${W(k.includes("t"))}" fo:border-bottom="${W(k.includes("b"))}"/><style:paragraph-properties fo:text-align="center"/></style:style>`).join("");
  const content = HEAD + `<office:document-content ${NS} office:version="1.2">${FONTS}<office:automatic-styles>${auto}</office:automatic-styles><office:body><office:spreadsheet>${body}</office:spreadsheet></office:body></office:document-content>`;
  const buf = odf("application/vnd.oasis.opendocument.spreadsheet", content, sheetStyles, title);
  SHEETS.set(buf, { sheets, title });
  return buf;
}

// ---------- v141: Office Open XML (Excel *.xlsx) ----------
// Экзаменационный формат — *.ods; копия *.xlsx — для тех, у кого Excel. Те же листы и значения, ширины столбцов, высота строк,
// жирный заголовок, даты (число с форматом ДД.ММ.ГГГГ, как хранит их Excel) и жирные границы клеток (стены №18).
// Минимальный пакет SpreadsheetML: [Content_Types].xml, _rels/.rels, docProps, xl/workbook.xml (+ rels), styles, sharedStrings, листы.
const XNS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const MAIN_NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const XC = (s) => X(String(s ?? "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ""));
/** Имя столбца Excel: 0 → A, 25 → Z, 26 → AA */
export const colName = (i) => { let s = ""; for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const serial = (iso) => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5);
const sidesKey = (b) => [...new Set(String(b === "-" ? "" : b))].filter((c) => "rblt".includes(c)).sort().join("");
/** sheets — те же, что у ods() → Buffer *.xlsx */
export function xlsx(sheets, title) {
  const strs = [], sidx = new Map(), sid = (s) => { s = String(s); if (!sidx.has(s)) { sidx.set(s, strs.length); strs.push(s); } return sidx.get(s); };
  const borders = new Map([["none", 0]]), bid = (k) => { if (!borders.has(k)) borders.set(k, borders.size); return borders.get(k); };
  const xfs = new Map([["0|0|0", 0]]), xf = (num, font, border) => { const k = `${num}|${font}|${border}`; if (!xfs.has(k)) xfs.set(k, xfs.size); return xfs.get(k); };
  const ws = sheets.map((sh, si) => {
    const ncol = Math.max(1, ...sh.rows.map((r) => r.length)), W = sh.widths || [];
    const cols = Array.from({ length: ncol }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${((W[i] || W[W.length - 1] || 2.5) * 5.1).toFixed(2)}" customWidth="1"/>`).join("");
    const ht = sh.rowHeight ? ` ht="${(sh.rowHeight * 28.35).toFixed(2)}" customHeight="1"` : "";
    const rows = sh.rows.map((r, i) => `<row r="${i + 1}"${ht}>${r.map((v, j) => {
      const ref = colName(j) + (i + 1), font = i === 0 && sh.bold ? 1 : 0; let border = 0;
      if (v && typeof v === "object") {
        if (v.b) border = bid(sidesKey(v.b));
        if (v.date) return `<c r="${ref}" s="${xf(164, font, border)}"><v>${serial(v.date)}</v></c>`;
        v = v.v;
      }
      const s = xf(0, font, border), sa = s ? ` s="${s}"` : "";
      if (v === null || v === undefined || v === "") return sa ? `<c r="${ref}"${sa}/>` : "";
      if (typeof v === "number") return `<c r="${ref}"${sa}><v>${v}</v></c>`;
      return `<c r="${ref}"${sa} t="s"><v>${sid(v)}</v></c>`;
    }).join("")}</row>`).join("");
    return HEAD + `<worksheet ${XNS}><dimension ref="A1:${colName(ncol - 1)}${Math.max(1, sh.rows.length)}"/><sheetViews><sheetView workbookViewId="0"${si === 0 ? ' tabSelected="1"' : ""}/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${rows}</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`;
  });
  const side = (nm, on) => (on ? `<${nm} style="thick"><color rgb="FF000000"/></${nm}>` : `<${nm} style="thin"><color rgb="FFB0B0B0"/></${nm}>`);
  const bXml = [...borders.keys()].map((k) => (k === "none" ? "<border><left/><right/><top/><bottom/><diagonal/></border>"
    : `<border>${side("left", k.includes("l"))}${side("right", k.includes("r"))}${side("top", k.includes("t"))}${side("bottom", k.includes("b"))}<diagonal/></border>`)).join("");
  const xXml = [...xfs.keys()].map((k) => { const [num, font, border] = k.split("|").map(Number);
    return `<xf numFmtId="${num}" fontId="${font}" fillId="0" borderId="${border}" xfId="0"${num ? ' applyNumberFormat="1"' : ""}${font ? ' applyFont="1"' : ""}${border ? ' applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>' : "/>"}`; }).join("");
  const styles = HEAD + `<styleSheet ${MAIN_NS}><numFmts count="1"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Arial"/><family val="2"/></font><font><b/><sz val="10"/><name val="Arial"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="${borders.size}">${bXml}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.size}">${xXml}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const sst = HEAD + `<sst ${MAIN_NS} count="${strs.length}" uniqueCount="${strs.length}">${strs.map((s) => `<si><t${/^\s|\s$|\n/.test(s) ? ' xml:space="preserve"' : ""}>${XC(s)}</t></si>`).join("")}</sst>`;
  const wb = HEAD + `<workbook ${XNS}><workbookPr date1904="false"/><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((sh, i) => `<sheet name="${XC(String(sh.name).replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`;
  const n = sheets.length, R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", PR = "http://schemas.openxmlformats.org/package/2006/relationships";
  const wbRels = HEAD + `<Relationships xmlns="${PR}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${n + 1}" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId${n + 2}" Type="${R}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`;
  const rels = HEAD + `<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="${PR}/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${R}/extended-properties" Target="docProps/app.xml"/></Relationships>`;
  const SM = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const ct = HEAD + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${SM}.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${SM}.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="${SM}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${SM}.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`;
  const core = HEAD + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${XC(title || "")}</dc:title><dc:creator>Scorly</dc:creator><dc:language>ru-RU</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">2026-01-15T10:00:00Z</dcterms:created></cp:coreProperties>`;
  const app = HEAD + `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Scorly</Application></Properties>`;
  return zip([{ name: "[Content_Types].xml", data: ct }, { name: "_rels/.rels", data: rels }, { name: "docProps/core.xml", data: core }, { name: "docProps/app.xml", data: app },
    { name: "xl/workbook.xml", data: wb }, { name: "xl/_rels/workbook.xml.rels", data: wbRels }, { name: "xl/styles.xml", data: styles }, { name: "xl/sharedStrings.xml", data: sst },
    ...ws.map((x, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: x }))]);
}

/** doc: { title, subtitle?, blocks: [{ h: "Глава I" } | { p: "текст абзаца" }] } → Buffer *.odt */
export function odt(doc) {
  const styles = HEAD + `<office:document-styles ${NS} office:version="1.2">${FONTS}<office:styles><style:default-style style:family="paragraph"><style:paragraph-properties fo:hyphenation-ladder-count="no-limit" style:writing-mode="page"/><style:text-properties style:font-name="Liberation Serif" fo:font-size="12pt" fo:language="ru" fo:country="RU"/></style:default-style><style:style style:name="Standard" style:family="paragraph" style:class="text"/><style:style style:name="Heading_20_1" style:display-name="Heading 1" style:family="paragraph" style:parent-style-name="Standard" style:next-style-name="Standard" style:default-outline-level="1" style:class="text"><style:paragraph-properties fo:margin-top="0.42cm" fo:margin-bottom="0.21cm" fo:text-align="center" fo:keep-with-next="always"/><style:text-properties fo:font-size="14pt" fo:font-weight="bold"/></style:style></office:styles><office:automatic-styles><style:page-layout style:name="pm1"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" style:print-orientation="portrait" fo:margin-top="2cm" fo:margin-bottom="2cm" fo:margin-left="2.5cm" fo:margin-right="1.5cm"/></style:page-layout></office:automatic-styles><office:master-styles><style:master-page style:name="Standard" style:page-layout-name="pm1"/></office:master-styles></office:document-styles>`;
  const auto = '<style:style style:name="P1" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:text-align="center" fo:margin-bottom="0.2cm"/><style:text-properties fo:font-size="18pt" fo:font-weight="bold"/></style:style>'
    + '<style:style style:name="P2" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:text-align="center" fo:margin-bottom="0.5cm"/><style:text-properties fo:font-style="italic"/></style:style>'
    + '<style:style style:name="P3" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:text-align="justify" fo:text-indent="1.25cm" fo:margin-bottom="0.1cm" fo:line-height="115%"/></style:style>';
  const body = `<text:p text:style-name="P1">${X(doc.title)}</text:p>` + (doc.subtitle ? `<text:p text:style-name="P2">${X(doc.subtitle)}</text:p>` : "")
    + doc.blocks.map((b) => (b.h != null ? `<text:h text:style-name="Heading_20_1" text:outline-level="1">${X(b.h)}</text:h>` : `<text:p text:style-name="P3">${X(b.p)}</text:p>`)).join("");
  const content = HEAD + `<office:document-content ${NS} office:version="1.2">${FONTS}<office:automatic-styles>${auto}</office:automatic-styles><office:body><office:text>${body}</office:text></office:body></office:document-content>`;
  return odf("application/vnd.oasis.opendocument.text", content, styles, doc.title);
}

// ---------- PNG ----------
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, "ascii"), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); }
/** Холст w×h RGB: set(x, y, [r, g, b]), rect, circle, poly (заливка), line; toPng() → Buffer */
export function canvas(w, h, bg = [255, 255, 255]) {
  const px = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) { px[i * 3] = bg[0]; px[i * 3 + 1] = bg[1]; px[i * 3 + 2] = bg[2]; }
  const set = (x, y, c, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 3; for (let k = 0; k < 3; k++) px[i + k] = Math.round(px[i + k] * (1 - a) + c[k] * a); };
  const C = {
    w, h, set,
    rect(x0, y0, x1, y1, c) { for (let y = Math.max(0, Math.floor(y0)); y < Math.min(h, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(w, x1); x++) set(x, y, c); },
    vgrad(y0, y1, c0, c1) { for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) { const t = (y - y0) / Math.max(1, y1 - y0); const c = c0.map((v, k) => v + (c1[k] - v) * t); for (let x = 0; x < w; x++) set(x, y, c); } },
    circle(cx, cy, r, c, a = 1) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) set(x, y, c, a); },
    poly(pts, c, a = 1) { // заливка многоугольника по чётности пересечений
      const ys = pts.map((p) => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(h - 1, Math.ceil(Math.max(...ys)));
      for (let y = y0; y <= y1; y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= y + 0.5) !== (by <= y + 0.5)) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax)); }
        xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) set(x, y, c, a); }
    },
    line(x0, y0, x1, y1, c, wd = 1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1; for (let i = 0; i <= n; i++) { const t = i / n; C.circle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, wd / 2, c); } },
    toPng() {
      const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; px.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
      const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; ih[10] = 0; ih[11] = 0; ih[12] = 0;
      return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ih), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
    },
  };
  return C;
}

// ---------- мелочи ----------
/** v141: строка Python для кода в разборе: короткая — одной строкой, длинная — в скобках по частям ≤ width символов
 *  (рядом стоящие строки Python склеивает сам), режем после пробела */
export function pyStr(s, width = 60, indent = "    ") {
  const q = (x) => JSON.stringify(x);
  if (s.length <= width) return q(s);
  const parts = []; let rest = s;
  while (rest.length > width + 15) { let k = rest.lastIndexOf(" ", width); if (k < width / 2) k = width; else k += 1; parts.push(rest.slice(0, k)); rest = rest.slice(k); }
  if (rest) parts.push(rest);
  return "(\n" + parts.map((x) => indent + q(x)).join("\n") + "\n)";
}
/** v141: содержимое длинного литерала {…}/[…] для кода в разборе: в одну строку, если коротко, иначе по нескольку элементов
 *  в строке с отступом (как common.wrap_items в verify) — блок кода на телефоне не уезжает вправо на сотни символов */
export function wrapItems(items, width = 78, indent = "    ") {
  items = items.map(String); const one = items.join(", ");
  if (one.length <= width - 20) return one;
  const lines = []; let cur = "";
  for (const x of items) { const nxt = cur ? cur + ", " + x : x; if (cur && (indent + nxt).length > width) { lines.push(cur + ","); cur = x; } else cur = nxt; }
  lines.push(cur + ",");
  return "\n" + lines.map((l) => indent + l).join("\n") + "\n";
}

export const kb = (n) => (n < 1024 ? `${n} Б` : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} КБ` : `${(n / 1048576).toFixed(1).replace(".", ",")} МБ`);
export const ROMAN = (n) => { const R = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]; let s = ""; for (const [v, c] of R) while (n >= v) { s += c; n -= v; } return s; };
/** Код решения/условие: число с запятой (для txt-файлов №27) */
export const comma = (x, d) => x.toFixed(d).replace(".", ",");
