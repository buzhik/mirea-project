// v139: задания информатики с файлами «как на экзамене»: генерация (детерминированность, ZIP/ODS/ODT читаются обратно),
// ответы (JSON = генератор, для txt — пересчёт по самому файлу), скрытые мини-задания, GET /api/inf/file/:taskId/:name
// (заголовки, кэш на диске, ETag/304, доступ по тарифу/ДЗ/пробнику, лимит).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-inffiles-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", AI_PER_MINUTE: "1000", BANK_FREE_PAGES: "1",
  MAIL_PROVIDER: "log", MAIL_FROM: "Журнал <noreply@example.ru>", ADMIN_EMAIL: "boss@inffiles.ru", NEWS_REFRESH_MIN: "0", DEMO_BILLING: "", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { sentLog } = await import("../src/mail.js");
const IF = await import("../src/inf-files/index.js");
const { unzip, zip, ods, odt } = await import("../src/inf-files/lib.js");
const B = await import("../src/bank/index.js");
const ROOT = new URL("../../", import.meta.url);
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let ipN = 1;
function client() {
  let cookie = ""; const ip = `10.9.${ipN}.${ipN++}`;
  const f = async (method, p, body, hdr = {}) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip, ...hdr }; if (cookie) h.cookie = cookie;
    let b; if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || "";
    return { status: r.status, h: r.headers, body: ct.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  };
  return f;
}
async function reg(email, role) {
  const c = client(); let me = (await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role })).body;
  if (me.needCode) { const L = [...sentLog].reverse().find((l) => l.to === email && /код/.test(l.subject)); me = (await c("POST", "/api/auth/register/verify", { email, code: L.subject.slice(0, 6) })).body; }
  return { c, me };
}
const grantPro = (email) => db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE email=?").run(Date.now() + 30 * 864e5, email);
const readJ = (f) => JSON.parse(fs.readFileSync(new URL("content/inf/tasks/" + f, ROOT), "utf8"));
/** простая проверка XML: теги закрываются в правильном порядке */
function wellFormed(xml) {
  const st = []; for (const m of xml.replace(/<\?xml[^>]*\?>/, "").matchAll(/<(\/?)([A-Za-z][\w:.-]*)[^>]*?(\/?)>/g)) {
    if (m[3]) continue; if (!m[1]) st.push(m[2]); else assert.equal(st.pop(), m[2], "XML: незакрытый тег " + m[2]); }
  assert.equal(st.length, 0, "XML: незакрытые теги");
}
function checkOdf(buf, mime) {
  const E = unzip(buf); assert.equal(E[0].name, "mimetype"); assert.equal(E[0].data.toString(), mime);
  assert.equal(buf.readUInt16LE(8), 0, "mimetype без сжатия"); assert.equal(buf.toString("latin1", 30, 38), "mimetype");
  const names = E.map((e) => e.name); for (const n of ["META-INF/manifest.xml", "content.xml", "styles.xml", "meta.xml"]) assert.ok(names.includes(n), n);
  for (const e of E) if (e.name.endsWith(".xml")) wellFormed(e.data.toString("utf8"));
  return E.find((e) => e.name === "content.xml").data.toString("utf8");
}

test("файлы: ZIP/ODS/ODT собираются и читаются обратно, имена в UTF-8", () => {
  const z = zip([{ name: "Тексты/" }, { name: "Тексты/рассказ_01.txt", data: "Привет, мир!\r\n".repeat(50) }, { name: "a.bin", data: Buffer.from([1, 2, 3]) }]);
  const E = unzip(z); assert.deepEqual(E.map((e) => e.name), ["Тексты/", "Тексты/рассказ_01.txt", "a.bin"]);
  assert.equal(E[1].data.toString(), "Привет, мир!\r\n".repeat(50));
  assert.ok((z.readUInt16LE(6) & 0x800) !== 0, "флаг UTF-8 у кириллических имён");
  const s = checkOdf(ods([{ name: "Лист1", bold: true, rows: [["A", "B"], [1, 2.5], [{ date: "2026-09-01" }, { v: 7, b: "rb" }]] }]), "application/vnd.oasis.opendocument.spreadsheet");
  assert.match(s, /office:value-type="float" office:value="2\.5"/); assert.match(s, /office:date-value="2026-09-01"/); assert.match(s, /fo:border-right="2\.5pt solid/);
  const t = checkOdf(odt({ title: "Т", blocks: [{ h: "Глава I" }, { p: "a < b & c" }] }), "application/vnd.oasis.opendocument.text");
  assert.match(t, /<text:h[^>]*>Глава I<\/text:h>/); assert.match(t, /a &lt; b &amp; c/);
});

test("файлы: генерация детерминирована, файлы валидны, ответы в JSON совпадают с генератором", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  for (const g of IF.GENS) {
    const J = readJ(`${g.exam}_${String(g.n).padStart(2, "0")}_f.json`);
    assert.equal(J.length, g.count, `${g.exam} №${g.n}: заданий`); assert.ok(g.count >= (g.exam === "ege" ? 30 : g.n === 13 ? 10 : 20));
    for (const k of [1, 2, g.count]) {
      const t = IF.buildTask(g, k), t2 = IF.buildTask(g, k), j = J[k - 1];
      assert.equal(t.fg, j.fg); assert.equal(t.answer, j.answer, `${t.fg}: ответ`); assert.equal(t.text, j.text); assert.deepEqual(t.files, j.files);
      t.bufs.forEach((b, i) => assert.ok(b.buf.equals(t2.bufs[i].buf), `${t.fg}: байты меняются от запуска к запуску`));
      const again = IF.filesOf(j.fg); again.forEach((b, i) => assert.ok(b.buf.equals(t.bufs[i].buf), `${t.fg}: filesOf ≠ сборке`));
      for (const f of again) {
        assert.ok(j.text.includes(f.name), `${t.fg}: имя файла в условии`);
        if (f.name.endsWith(".ods")) checkOdf(f.buf, "application/vnd.oasis.opendocument.spreadsheet");
        else if (f.name.endsWith(".odt")) checkOdf(f.buf, "application/vnd.oasis.opendocument.text");
        else if (f.name.endsWith(".zip")) { const E = unzip(f.buf); assert.ok(E.length >= 4); for (const e of E) { if (e.name.endsWith(".png")) assert.equal(e.data.toString("latin1", 1, 4), "PNG"); if (/\.od[st]$/.test(e.name)) checkOdf(e.data, "application/vnd.oasis.opendocument." + (e.name.endsWith(".odt") ? "text" : "spreadsheet")); } }
        else assert.ok(f.buf.length > 1000 && !f.buf.includes(0));
      }
    }
  }
  // размеры как на экзамене: №24 — около миллиона символов, №17 — около 10 000 чисел, №14 ОГЭ — 1000 строк
  const t24 = IF.filesOf(readJ("ege_24_f.json")[0].fg)[0].buf; assert.ok(t24.length > 9e5 && t24.length <= 1e6);
  const t17 = IF.filesOf(readJ("ege_17_f.json")[0].fg)[0].buf.toString().trim().split("\n"); assert.ok(t17.length >= 9000 && t17.length <= 10000);
  const c14 = checkOdf(IF.filesOf(readJ("oge_14_f.json")[0].fg)[0].buf, "application/vnd.oasis.opendocument.spreadsheet"); assert.equal(c14.split("<table:table-row").length - 1, 1001);
});

test("файлы: ответ пересчитывается по самому файлу (№17, 24, 26 — txt)", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const J17 = readJ("ege_17_f.json");
  for (const j of J17.filter((x) => x.q.kind === 3).slice(0, 3)) {
    const a = IF.filesOf(j.fg)[0].buf.toString().trim().split("\n").map(Number), m = Math.max(...a.filter((x) => Math.abs(x) % 10 === j.q.e));
    const ok = a.slice(1).map((y, i) => a[i] ** 2 + y ** 2).filter((s) => s >= m * m); assert.equal(`${ok.length} ${Math.max(...ok)}`, j.answer, j.fg);
  }
  for (const j of readJ("ege_24_f.json").filter((x) => x.q.kind === 1).slice(0, 2)) {
    const s = IF.filesOf(j.fg)[0].buf.toString(); let best = 1, cur = 1; for (let i = 1; i < s.length; i++) { cur = s[i] === s[i - 1] ? 1 : cur + 1; if (cur > best) best = cur; }
    assert.equal(String(best), j.answer, j.fg);
  }
  for (const j of readJ("ege_26_f.json").filter((x) => x.q.kind === 1).slice(0, 2)) {
    const L = IF.filesOf(j.fg)[0].buf.toString().trim().split("\n"), [S] = L[0].split(" ").map(Number), a = L.slice(1).map(Number).sort((x, y) => x - y);
    let k = 0, s = 0; while (k < a.length && s + a[k] <= S) s += a[k++]; const rest = s - a[k - 1]; const big = Math.max(...a.filter((x, i) => i >= k - 1 && rest + x <= S));
    assert.equal(`${k} ${big}`, j.answer, j.fg);
  }
});

test("файлы: мини-задания скрыты из банка, но доступны по коду (старые ДЗ)", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const C = JSON.parse(fs.readFileSync(new URL("../src/bank/inf-catalog.json", import.meta.url), "utf8"));
  const leg = C.filter((x) => x.legacy);
  assert.ok(leg.length > 900, "мини-задания помечены legacy");
  for (const [ex, n] of [["iege", 3], ["iege", 9], ["iege", 10], ["iege", 17], ["iege", 18], ["iege", 22], ["iege", 24], ["iege", 26], ["iege", 27], ["ioge", 11], ["ioge", 12], ["ioge", 14]]) {
    const all = B.bankAll(ex, n); assert.ok(all.length >= (ex === "iege" ? 30 : 20), `${ex} №${n}`); assert.ok(all.every((x) => x.files && x.fg && !x.legacy), `${ex} №${n}: в банке только задания с файлами`);
    const L = B.bankList(ex, n, { per: 50 }); assert.ok(L.items.every((x) => !x.legacy));
    for (let i = 0; i < 20; i++) assert.ok(!B.bankPick(ex, n, 3).some((x) => x.legacy));
  }
  assert.ok(B.bankAll("ioge", 13).some((x) => x.files) && B.bankAll("ioge", 13).some((x) => /13\.2/.test(x.tyName || "")), "ОГЭ №13: 13.1 с архивом, 13.2 — прежние");
  assert.ok(B.bankAll("ioge", 13).filter((x) => /13\.1/.test(x.tyName || "")).every((x) => x.files), "13.1 без файлов скрыты");
  assert.ok(B.bankAll("iege", 5).length === 300, "номера без файлов не тронуты (v148.2: 300 заданий в номере)");
  const old = B.bankById("IE17-0001"); assert.ok(old && old.legacy && /мини-версия/.test(old.tyName), "старое задание по коду находится");
  // клиентские части: мини-заданий нет, у заданий с файлами — files
  const js = fs.readFileSync(new URL("public/js/inf/ege/17.js", ROOT), "utf8"); assert.ok(!js.includes('"IE17-0001"') && js.includes('"IE17-0085"') && js.includes('"files":[{"name":"17.txt"'));
});

test("файлы: GET /api/inf/file — заголовки, кэш на диске, ETag, доступ по тарифу, ДЗ и пробнику, лимит", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const s = await reg("stu@inffiles.ru", "student"), t = await reg("tut@inffiles.ru", "tutor"), x = await reg("other@inffiles.ru", "student"); grantPro("tut@inffiles.ru");
  const L17 = B.bankAll("iege", 17), first = L17[0], late = L17[25];
  assert.equal((await client()("GET", `/api/inf/file/${first.id}/17.txt`)).status, 401, "без входа — нельзя");
  const r = await s.c("GET", `/api/inf/file/${first.id}/17.txt`);
  assert.equal(r.status, 200); assert.equal(r.h.get("content-type"), "text/plain; charset=utf-8");
  assert.match(r.h.get("content-disposition"), /^attachment; filename="17\.txt"; filename\*=UTF-8''17\.txt$/);
  assert.equal(+r.h.get("content-length"), first.files[0].size); assert.equal(r.body.length, first.files[0].size);
  assert.match(r.h.get("cache-control"), /private/); const et = r.h.get("etag"); assert.match(et, /^"[\w-]{20,}"$/);
  assert.ok(r.body.equals(IF.filesOf(first.fg)[0].buf), "байты = генератор");
  const cached = path.join(dir, "inf-files", "v" + IF.GEN_VERSION, first.fg.replace(/\//g, "-"), "17.txt"); assert.ok(fs.existsSync(cached), "файл закэширован на диске");
  assert.equal((await s.c("GET", `/api/inf/file/${first.id}/17.txt`, undefined, { "if-none-match": et })).status, 304);
  // №27 — один файл 27.txt (формат 2027), ответ — два числа; №3 — ods
  const f27 = B.bankAll("iege", 27)[0]; assert.deepEqual(f27.files.map((f) => f.name), ["27.txt"]); assert.equal(String(f27.answer).split(" ").length, 2);
  assert.equal((await s.c("GET", `/api/inf/file/${f27.id}/27_B.txt`)).status, 404, "файла Б больше нет");
  const r27 = await s.c("GET", `/api/inf/file/${f27.id}/27.txt`); assert.equal(r27.status, 200); assert.ok(r27.body.toString().startsWith("X Y\n"));
  const f3 = B.bankAll("iege", 3)[0], r3 = await s.c("GET", `/api/inf/file/${f3.id}/3.ods`);
  assert.equal(r3.h.get("content-type"), "application/vnd.oasis.opendocument.spreadsheet"); checkOdf(r3.body, "application/vnd.oasis.opendocument.spreadsheet");
  // ошибки: чужое имя, мини-задание без файла, неизвестный код
  assert.equal((await s.c("GET", `/api/inf/file/${first.id}/18.txt`)).status, 404);
  assert.equal((await s.c("GET", `/api/inf/file/IE17-0001/17.txt`)).status, 404);
  assert.equal((await s.c("GET", `/api/inf/file/IE17-9999/17.txt`)).status, 404);
  assert.equal((await s.c("GET", `/api/inf/file/${first.id}/..%2F..%2Fchat.key`)).status, 404);
  // тариф: на бесплатном (BANK_FREE_PAGES=1) видны первые 20 заданий номера — 26-е недоступно…
  assert.equal((await s.c("GET", `/api/inf/file/${late.id}/17.txt`)).status, 403);
  assert.equal((await t.c("GET", `/api/inf/file/${late.id}/17.txt`)).status, 200, "Pro — всё");
  // …пока репетитор не выдаст его в ДЗ: тогда ученик скачивает файл, и ссылка приходит в самом ДЗ
  assert.equal((await t.c("POST", "/api/link/request", { code: s.me.code, subj: "inf" })).status, 200);
  const lk = (await s.c("GET", "/api/link")).body.links[0]; assert.equal((await s.c("POST", "/api/link/accept", { id: lk.id })).status, 200);
  const hw = await t.c("POST", "/api/hw", { student_id: s.me.id, exam: "iege", ids: [late.id, "IE17-0001"] }); assert.equal(hw.status, 200, JSON.stringify(hw.body));
  const h = (await s.c("GET", "/api/hw/" + hw.body.id)).body, it = h.items.find((i) => i.taskId === late.id);
  assert.deepEqual(it.files, [{ name: "17.txt", size: late.files[0].size, url: `/api/inf/file/${late.id}/17.txt` }]);
  assert.ok(!h.items.find((i) => i.taskId === "IE17-0001").files, "старое мини-задание рисуется как раньше, без файла");
  assert.equal((await s.c("GET", it.files[0].url)).status, 200, "ученик с заданием в ДЗ");
  assert.equal((await x.c("GET", it.files[0].url)).status, 403, "чужой ученик на бесплатном тарифе");
  // пробник КЕГЭ: ссылки по адресу пробника, код задания не раскрывается; чужому — 404
  grantPro("stu@inffiles.ru");
  const mk = (await s.c("POST", "/api/mock/new", { exam: "iege" })).body; const st = (await s.c("POST", `/api/mock/${mk.id}/start`)).body;
  const withF = st.tasks.filter((q) => q.files); assert.deepEqual(withF.map((q) => q.n), [3, 9, 10, 17, 18, 22, 24, 26, 27], "в пробнике файлы у всех номеров с файлами");
  for (const q of withF) for (const f of q.files) assert.match(f.url, new RegExp(`^/api/inf/file/m-${mk.id}-${q.n}/`));
  const q27 = withF.find((q) => q.n === 27); assert.equal(q27.files.length, 1);
  const mr = await s.c("GET", q27.files[0].url); assert.equal(mr.status, 200); assert.match(mr.h.get("content-disposition"), /filename="27\.txt"/);
  assert.equal((await x.c("GET", q27.files[0].url)).status, 404, "чужой пробник");
  // лимит: не больше 40 скачиваний в минуту
  let last = 0; for (let i = 0; i < 45; i++) last = (await x.c("GET", `/api/inf/file/${first.id}/17.txt`)).status;
  assert.equal(last, 429);
});

// ---------- v141: копия таблицы для Excel (*.xlsx) ----------
const XLSX_PARTS = ["[Content_Types].xml", "_rels/.rels", "docProps/core.xml", "docProps/app.xml", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/sharedStrings.xml"];
function checkXlsx(buf, nSheets) {
  const E = unzip(buf), names = E.map((e) => e.name);
  for (const n of XLSX_PARTS) assert.ok(names.includes(n), "xlsx: " + n);
  for (let i = 1; i <= nSheets; i++) assert.ok(names.includes(`xl/worksheets/sheet${i}.xml`), "xlsx: лист " + i);
  for (const e of E) wellFormed(e.data.toString("utf8"));
  const ct = E.find((e) => e.name === "[Content_Types].xml").data.toString();
  for (const n of names.filter((x) => x.endsWith(".xml") && x !== "[Content_Types].xml")) assert.ok(ct.includes(`PartName="/${n}"`), "Content_Types: " + n);
  const wb = E.find((e) => e.name === "xl/workbook.xml").data.toString(); assert.equal((wb.match(/<sheet /g) || []).length, nSheets);
  return Object.fromEntries(E.map((e) => [e.name, e.data.toString("utf8")]));
}
test("файлы: к каждой *.ods есть копия *.xlsx — тот же пакет, те же данные (openpyxl читает, если установлен)", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const { spawnSync } = await import("node:child_process");
  const { sheetsOf } = await import("../src/inf-files/lib.js");
  const have = spawnSync("python3", ["-c", "import openpyxl"]).status === 0;
  for (const g of IF.GENS) {
    const J = readJ(`${g.exam}_${String(g.n).padStart(2, "0")}_f.json`), j = J[0], all = IF.filesWithAlts(j.fg);
    const ods = all.filter((f) => f.name.endsWith(".ods")), xl = all.filter((f) => f.alt);
    assert.equal(xl.length, ods.length, `${j.fg}: копия xlsx у каждой таблицы`);
    assert.deepEqual(all.filter((f) => !f.alt).map((f) => f.name), j.files.map((f) => f.name), "основные файлы — как в задании");
    for (const x of xl) {
      assert.equal(x.name, x.alt.replace(/\.ods$/, ".xlsx"));
      const S = sheetsOf(ods.find((f) => f.name === x.alt).buf), P = checkXlsx(x.buf, S.sheets.length);
      if (g.n === 18) assert.match(P["xl/styles.xml"], /<left style="thick">|<right style="thick">/, "№18: жирные границы — стены");
      if (g.n === 3) assert.match(P["xl/styles.xml"], /formatCode="dd\.mm\.yyyy"/, "№3: даты");
      assert.ok(IF.filesWithAlts(j.fg).find((f) => f.name === x.name).buf.equals(x.buf), "xlsx детерминирован");
      if (!have) continue;
      const tmp = path.join(dir, `chk-${g.n}.xlsx`); fs.writeFileSync(tmp, x.buf);
      const want = S.sheets.map((sh) => ({ name: sh.name, rows: sh.rows.map((r) => r.map((v) => (v && typeof v === "object" ? (v.date || v.v) : v))) }));
      const code = `import json, sys, openpyxl\nwb = openpyxl.load_workbook(sys.argv[1])\nout = []\nfor ws in wb.worksheets:\n    rows = []\n    for r in ws.iter_rows(values_only=True):\n        r = [x.date().isoformat() if hasattr(x, 'date') else x for x in r]\n        rows.append(r)\n    out.append({'name': ws.title, 'rows': rows})\nprint(json.dumps(out, ensure_ascii=False))`;
      const r = spawnSync("python3", ["-I", "-c", code, tmp], { encoding: "utf8", maxBuffer: 64 << 20 }); assert.equal(r.status, 0, r.stderr);
      const got = JSON.parse(r.stdout);
      assert.deepEqual(got.map((s) => s.name), want.map((s) => s.name), "openpyxl: листы");
      got.forEach((s, i) => { const W = want[i].rows; assert.equal(s.rows.length, W.length, "openpyxl: строк");
        s.rows.forEach((row, k) => assert.deepEqual(row.slice(0, W[k].length), W[k].map((v) => (v === "" || v === undefined ? null : v)), `openpyxl: ${s.name}, строка ${k + 1}`)); });
    }
  }
  // по HTTP: 3.xlsx отдаётся как Excel, у задания без таблицы копии нет
  const s = await reg("xlsx@inffiles.ru", "student"); grantPro("xlsx@inffiles.ru");
  const f3 = B.bankAll("iege", 3)[0], r = await s.c("GET", `/api/inf/file/${f3.id}/3.xlsx`);
  assert.equal(r.status, 200); assert.equal(r.h.get("content-type"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.match(r.h.get("content-disposition"), /filename="3\.xlsx"/); checkXlsx(r.body, 3);
  assert.equal((await s.c("GET", `/api/inf/file/${B.bankAll("iege", 17)[0].id}/17.xlsx`)).status, 404);
});

// ---------- v141: №18 — формулы электронной таблицы из разбора, выполненные на поле из файла, дают ответ ----------
const cIdx = (ref) => { const m = ref.match(/^([A-Z]+)(\d+)$/); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; return [+m[2] - 1, c - 1]; };
const cName = (r, c) => { const { colName } = LIB; return colName(c) + (r + 1); };
let LIB = null;
function sheetRun(solution, grid) {
  const cells = new Map();
  grid.forEach((row, i) => row.forEach((v, j) => cells.set(cName(i, j), v)));
  const part = solution.split("**Программой")[0];
  const shift = (f, dr, dc) => f.replace(/([A-Z]+)(\d+)/g, (m) => { const [r, c] = cIdx(m); return cName(r + dr, c + dc); });
  for (const m of part.matchAll(/в ([A-Z]+\d+) — `(=[^`]+)`(?:[^,;\n]*?, копируем на ([A-Z]+\d+):([A-Z]+\d+))?/g)) {
    cells.set(m[1], m[2]);
    if (m[3]) { const [r0, c0] = cIdx(m[1]), [a0, b0] = cIdx(m[3]), [a1, b1] = cIdx(m[4]); for (let r = a0; r <= a1; r++) for (let c = b0; c <= b1; c++) cells.set(cName(r, c), shift(m[2], r - r0, c - c0)); }
  }
  const em = part.match(/оставляем пустыми[^:]*: ([A-Z0-9:, ]+)\./);
  if (em) for (const rg of em[1].split(", ")) { const [a, b = a] = rg.split(":"), [r0, c0] = cIdx(a), [r1, c1] = cIdx(b); for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) cells.delete(cName(r, c)); }
  const fin = part.match(/Максимальная сумма — в ([A-Z]+\d+)/)[1];
  const run = (fn) => {
    const memo = new Map();
    const val = (ref) => { if (!memo.has(ref)) { const v = cells.get(ref); memo.set(ref, typeof v === "string" ? expr(v.slice(1).replace(/МАКС/g, fn)) : v ?? null); } return memo.get(ref); };
    const term = (t) => { const m = t.match(/^(МАКС|МИН)\((.*)\)$/); if (m) { const vs = m[2].split(";").map(term).filter((x) => x !== null); return vs.length ? (m[1] === "МАКС" ? Math.max(...vs) : Math.min(...vs)) : 0; } assert.match(t, /^[A-Z]+\d+$/); return val(t); };
    const expr = (s) => { let d = 0, cur = "", sum = 0; for (const ch of s + "+") { d += ch === "(" ? 1 : ch === ")" ? -1 : 0; if (ch === "+" && !d) { sum += term(cur.trim()) || 0; cur = ""; } else cur += ch; } return sum; };
    return val(fin);
  };
  return `${run("МАКС")} ${run("МИН")}`;
}
test("файлы: №18 — решение электронной таблицей из разбора (формулы, копирование, стены) даёт ответ на поле из файла", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  LIB = await import("../src/inf-files/lib.js");
  const J = readJ("ege_18_f.json"); let cleared = 0;
  for (const j of J) {
    const S = LIB.sheetsOf(IF.filesOf(j.fg)[0].buf), grid = S.sheets[0].rows.map((r) => r.map((c) => c.v));
    assert.match(j.solution, /=МАКС\([A-Z]+\d+;[A-Z]+\d+\)\+[A-Z]+\d+/, "в разборе — общая формула с МАКС");
    assert.ok(!/исходное|_новое/.test(j.solution), "без «псевдоформул»");
    assert.equal(sheetRun(j.solution, grid), j.answer, `${j.fg}: формулы из разбора`);
    if (/оставляем пустыми/.test(j.solution)) cleared++;
  }
  // без правки формул у стен ответ в большинстве заданий другой — проверка действительно смотрит на стены
  const broken = J.filter((j) => sheetRun(j.solution.replace(/ {3}- стена[^\n]*\n?/g, ""), LIB.sheetsOf(IF.filesOf(j.fg)[0].buf).sheets[0].rows.map((r) => r.map((c) => c.v))) !== j.answer).length;
  assert.ok(broken >= J.length / 2, `без правки у стен ответ меняется лишь в ${broken} заданиях`);
  assert.ok(cleared > 0, "есть задания с недостижимыми клетками");
});
