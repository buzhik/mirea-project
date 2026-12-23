// v146: «Аналитика группы» (цифры, фильтры, скорость), выгрузки CSV / xlsx (разбор обратно), FSRS (формулы и расписание),
// очередь «Работа над ошибками» (ДЗ, пробник, ответы, выдача как ДЗ), карточки на сервере (перенос из браузера, повторы офлайн), доступ.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-an-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", AI_PER_MINUTE: "200", ADMIN_EMAIL: "boss@an.ru", NEWS_REFRESH_MIN: "0", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const F = await import("../src/fsrs.js");
const AN = await import("../src/analytics.js");
const RV = await import("../src/review.js");
const { bankAll, isHidden } = await import("../src/bank/index.js");
const { unzip } = await import("../src/inf-files/lib.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let k = 0;
async function user(role, first = "Петя", last = "Иванов") {
  let cookie = ""; const ip = `10.77.${++k}.${k}`;
  const raw = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; return r; };
  const c = async (method, p, body) => { const r = await raw(method, p, body); return { status: r.status, body: await r.json().catch(() => ({})) }; };
  c.raw = raw;
  assert.equal((await c("POST", "/api/auth/register", { email: `a${k}x${Date.now() % 1e6}@an.ru`, password: "password123", consent: true, role, firstName: first, lastName: last })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
async function link(t, s, subjs) {
  await t("POST", "/api/link/request", { code: s.code }); const lk = (await s("GET", "/api/link")).body.links.find((l) => l.status === "pending");
  assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200);
  if (subjs) { const l = (await t("GET", "/api/link")).body.links.find((x) => x.other.id === s.id); assert.equal((await t("POST", "/api/link/subjects", { id: l.id, subjs })).status, 200); }
}
const ids = (exam, n, cnt) => bankAll(exam, n).filter((x) => !isHidden(x) && !x.block && String(x.answer || "").trim()).slice(0, cnt).map((x) => x.id);
/** ДЗ через API: ученик отвечает (right — номера позиций с верным ответом), сдаёт */
async function solve(t, s, exam, taskIds, right) {
  const hw = (await t("POST", "/api/hw", { student_id: s.id, exam, ids: taskIds })).body; assert.ok(hw.id, JSON.stringify(hw));
  for (const [j, it] of hw.items.entries()) { const a = right(j, it) ? it.answer : "999777"; assert.equal((await s("POST", `/api/hw/${hw.id}/item/${it.id}`, { answer: a })).status, 200); }
  const fin = await s("POST", `/api/hw/${hw.id}/work/finish`, {}); assert.equal(fin.status, 200);
  return fin.body;
}
// разбор CSV (кавычки, «;», CRLF) — обратная проверка выгрузки
function parseCsv(txt) {
  assert.equal(txt.charCodeAt(0), 0xfeff, "BOM в начале"); txt = txt.slice(1);
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < txt.length; i++) { const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true; else if (ch === ";") { row.push(cell); cell = ""; } else if (ch === "\r" && txt[i + 1] === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i++; } else cell += ch; }
  assert.equal(cell, ""); assert.equal(row.length, 0, "файл кончается переводом строки"); return rows;
}
// разбор xlsx: общие строки + первый лист → массив строк (числа — числами, даты — серийными числами)
function parseXlsx(buf, sheet = 1) {
  const files = Object.fromEntries(unzip(buf).map((f) => [f.name, f.data.toString("utf8")]));
  for (const need of ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/sharedStrings.xml", `xl/worksheets/sheet${sheet}.xml`]) assert.ok(files[need], "нет части " + need);
  const un = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const sst = [...files["xl/sharedStrings.xml"].matchAll(/<si><t[^>]*>([\s\S]*?)<\/t><\/si>/g)].map((m) => un(m[1]));
  const col = (ref) => [...ref.replace(/\d+/g, "")].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const rows = [];
  for (const rm of files[`xl/worksheets/sheet${sheet}.xml`].matchAll(/<row r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const r = []; for (const cm of rm[2].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const v = (cm[3] || "").match(/<v>([\s\S]*?)<\/v>/); if (!v) continue; r[col(cm[1])] = / t="s"/.test(cm[2]) ? sst[+v[1]] : +v[1]; }
    rows[+rm[1] - 1] = r; }
  return { rows, files };
}

// ---------------- FSRS ----------------
test("FSRS: начальные стабильность и сложность, кривая забывания, интервал при R = 90 %", () => {
  assert.deepEqual([1, 2, 3, 4].map((g) => F.initStability(g)), [0.40255, 1.18385, 3.173, 15.69105]);
  const D0 = (g) => Math.min(10, Math.max(1, 7.1949 - Math.exp(0.5345 * (g - 1)) + 1));
  for (const g of [1, 2, 3, 4]) assert.ok(Math.abs(F.initDifficulty(g) - D0(g)) < 1e-12);
  assert.ok(Math.abs(F.initDifficulty(3) - 5.2825) < 1e-3, "«Хорошо» — сложность ≈ 5,28 (как в ts-fsrs)");
  assert.equal(F.initDifficulty(1), 7.1949);
  for (const s of [0.4, 3.173, 10, 123.4]) assert.ok(Math.abs(F.forgettingCurve(s, s) - 0.9) < 1e-12, "через S дней R = 90 %");
  assert.equal(F.forgettingCurve(0, 5), 1); assert.ok(F.forgettingCurve(30, 5) < F.forgettingCurve(10, 5));
  assert.equal(F.nextInterval(3.173), 3); assert.equal(F.nextInterval(0.4), 1, "не меньше 1 дня"); assert.equal(F.nextInterval(1e9), 36500);
  assert.ok(Math.abs(F.FACTOR - (Math.pow(0.9, 1 / F.DECAY) - 1)) < 1e-15);
});

test("FSRS: формулы повторения (вспомнил / забыл / в тот же день / сложность) — пересчёт вручную", () => {
  const w = F.W, d = 5.2825, s = 3.173, r = F.forgettingCurve(5, s);
  const recall = s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp((1 - r) * w[10]) - 1));
  assert.ok(Math.abs(F.nextRecallStability(d, s, r, 3) - recall) < 1e-9);
  assert.ok(Math.abs(F.nextRecallStability(d, s, r, 2) - s * (1 + (recall / s - 1) * w[15])) < 1e-9, "«Трудно» — штраф w15");
  assert.ok(Math.abs(F.nextRecallStability(d, s, r, 4) - s * (1 + (recall / s - 1) * w[16])) < 1e-9, "«Легко» — бонус w16");
  const forget = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]);
  assert.ok(Math.abs(F.nextForgetStability(d, s, r) - Math.min(s, forget)) < 1e-9); assert.ok(F.nextForgetStability(d, 50, 0.5) <= 50, "после ошибки стабильность не растёт");
  assert.ok(Math.abs(F.nextShortTermStability(s, 3) - s * Math.exp(w[17] * w[18])) < 1e-12);
  const D0_4 = 7.1949 - Math.exp(0.5345 * 3) + 1, nd = (dd, g) => Math.min(10, Math.max(1, w[7] * D0_4 + (1 - w[7]) * (dd + (-w[6] * (g - 3) * (10 - dd)) / 9)));
  for (const g of [1, 2, 3, 4]) assert.ok(Math.abs(F.nextDifficulty(d, g) - nd(d, g)) < 1e-12);
  assert.ok(F.nextDifficulty(d, 1) > d && F.nextDifficulty(d, 4) < d, "ошибка — сложнее, «легко» — проще");
});

test("FSRS: расписание — «Хорошо» раздвигает интервалы, «Снова» сбрасывает, в тот же день — краткосрочная формула", () => {
  const t0 = Date.parse("2026-11-01T09:00:00Z"), D = F.DAY;
  let x = F.review(F.newCard(t0), F.Rating.Good, t0);
  assert.equal(x.interval, 3); assert.equal(x.card.state, F.State.Review); assert.equal(x.card.reps, 1); assert.equal(x.card.due, t0 + 3 * D);
  const ivs = [x.interval]; let c = x.card, t = t0;
  for (let i = 0; i < 4; i++) { t = c.due; x = F.review(c, F.Rating.Good, t); c = x.card; ivs.push(x.interval); }
  for (let i = 1; i < ivs.length; i++) assert.ok(ivs[i] > ivs[i - 1], "интервалы растут: " + ivs);
  assert.ok(ivs[4] > 60, "после пяти верных ответов — больше двух месяцев: " + ivs);
  const lapse = F.review(c, F.Rating.Again, c.due);
  assert.equal(lapse.card.state, F.State.Relearning); assert.equal(lapse.card.lapses, 1); assert.ok(lapse.card.s < c.s / 3, "стабильность сильно падает");
  assert.equal(lapse.interval, 1, "после ошибки — сброс: завтра снова"); assert.equal(lapse.card.due, c.due + D);
  const back = F.review(lapse.card, F.Rating.Good, lapse.card.due); assert.ok(back.interval >= 2 && back.interval < ivs[4], "после сброса интервалы растут заново: " + back.interval);
  const first = F.review(F.newCard(t0), F.Rating.Again, t0); assert.equal(first.interval, 1); assert.equal(first.card.state, F.State.Learning); assert.equal(first.card.lapses, 0);
  const same = F.review(first.card, F.Rating.Good, t0 + 3600e3); assert.ok(Math.abs(same.card.s - F.nextShortTermStability(first.card.s, 3)) < 1e-5, "повтор через час — краткосрочная формула");
  assert.equal(F.retrievability(F.newCard(t0), t0), 0); assert.ok(Math.abs(F.retrievability(x.card, x.card.last + x.card.s * D) - 0.9) < 1e-4);
});

// ---------------- аналитика, очередь, выгрузки ----------------
let T, T2, S1, S2, S3, H1;
test("аналитика группы: проценты по номерам, среднее, ДЗ, динамика, слабые номера, фильтры", async () => {
  T = await user("tutor", "Анна", "Учитель"); T2 = await user("tutor", "Олег", "Другой");
  S1 = await user("student", "Вася", "Первый"); S2 = await user("student", "Маша", "Вторая"); S3 = await user("student", "Коля", "Русский");
  await link(T, S1); await link(T, S2); await link(T, S3, ["rus"]);
  const n1 = ids("ege", 1, 4), n2 = ids("ege", 2, 2), n5 = ids("ege", 5, 2);
  // Вася: №1 — 3 из 4, №2 — 0 из 2; Маша: №1 — 4 из 4, №5 — 1 из 2
  H1 = await solve(T, S1, "ege", [...n1, ...n2], (j, it) => (it.n === 1 ? j < 3 : false));
  assert.equal(H1.summary.ok, 3); assert.equal(H1.summary.bad, 3);
  await solve(T, S2, "ege", [...n1, ...n5], (j, it) => it.n === 1 || j === 4);
  const A = (await T("GET", "/api/analytics?subj=math&exam=ege&period=all")).body;
  assert.equal(A.exam, "ege"); assert.deepEqual(A.nums, [1, 2, 5]);
  assert.deepEqual(A.students.map((s) => s.name), ["Вася Первый", "Маша Вторая"], "только ученики математики, слабые — выше");
  const v = A.students[0], m = A.students[1];
  assert.deepEqual(v.cells[1], { ok: 3, tot: 4, pct: 75 }); assert.deepEqual(v.cells[2], { ok: 0, tot: 2, pct: 0 }); assert.equal(v.cells[5], undefined);
  assert.equal(v.avg, 50); assert.deepEqual(v.weak, [2]);
  assert.deepEqual(m.cells[1], { ok: 4, tot: 4, pct: 100 }); assert.deepEqual(m.cells[5], { ok: 1, tot: 2, pct: 50 }); assert.equal(m.avg, 83);
  assert.deepEqual(A.group.cells[1], { ok: 7, tot: 8, pct: 88 }); assert.equal(A.group.avg, 67); assert.deepEqual(A.group.weak, [2]);
  assert.deepEqual(v.trend, [null, null, null, 50], "всё — на этой неделе"); assert.equal(A.hws.length, 2); assert.equal(A.hws.find((h) => h.sid === S1.id).pct, 50);
  assert.deepEqual(v.queue, { due: 3, total: 3 }, "три ошибки Васи — в очереди"); assert.equal(A.group.queue, 4);
  // репетитор засчитал одну ошибку Васи вручную — 4 из 6, в очереди на одну меньше
  const bad = (await T("GET", "/api/hw/" + H1.id)).body.items.find((i) => i.auto === "bad");
  await T("POST", `/api/hw/${H1.id}/item/${bad.id}`, { result: "ok" });
  const B = (await T("GET", "/api/analytics?subj=math&exam=ege&period=all")).body, v2 = B.students.find((s) => s.id === S1.id);
  assert.equal(v2.ok, 4); assert.equal(v2.avg, 67); assert.deepEqual(v2.queue, { due: 2, total: 2 });
  // старое ДЗ (40 дней назад) — в «всё время», но не в «30 дней» и не в динамике
  const hid = crypto.randomBytes(6).toString("hex"), old = Date.now() - 40 * 864e5;
  db.prepare("INSERT INTO hw(id,tutor_id,student_id,title,exam,created_at,finished_at) VALUES(?,?,?,?,?,?,?)").run(hid, T.id, S2.id, "Старое", "ege", old, old);
  db.prepare("INSERT INTO hw_items(id,hw_id,pos,exam,n,text,answer,auto,student_answer,done) VALUES(?,?,0,'ege',7,'x','1','bad','2',1)").run(crypto.randomBytes(5).toString("hex"), hid);
  const all = (await T("GET", "/api/analytics?subj=math&exam=ege&period=all")).body, d30 = (await T("GET", "/api/analytics?subj=math&exam=ege&period=30")).body;
  assert.deepEqual(all.nums, [1, 2, 5, 7]); assert.deepEqual(d30.nums, [1, 2, 5]); assert.equal(d30.hws.length, 2); assert.equal(all.hws.length, 3);
  // ДЗ 10 дней назад — во второй неделе динамики
  const h2 = crypto.randomBytes(6).toString("hex"), t10 = Date.now() - 10 * 864e5;
  db.prepare("INSERT INTO hw(id,tutor_id,student_id,title,exam,created_at,finished_at) VALUES(?,?,?,?,?,?,?)").run(h2, T.id, S2.id, "Неделя назад", "ege", t10, t10);
  for (const [j, a] of ["ok", "ok", "bad", "ok"].entries()) db.prepare("INSERT INTO hw_items(id,hw_id,pos,exam,n,text,answer,auto,student_answer,done) VALUES(?,?,?,'ege',3,'x','1',?,'1',1)").run(crypto.randomBytes(5).toString("hex"), h2, j, a);
  const tr = (await T("GET", "/api/analytics?subj=math&exam=ege&period=90")).body;
  assert.deepEqual(tr.students.find((s) => s.id === S2.id).trend, [null, null, 75, 83]);
  // фильтр экзамена: по ОГЭ данных нет; русский — свой ученик
  const og = (await T("GET", "/api/analytics?subj=math&exam=oge&period=all")).body; assert.equal(og.exam, "oge"); assert.deepEqual(og.nums, []); assert.equal(og.exams.find((e) => e.id === "ege").count > 0, true);
  const ru = (await T("GET", "/api/analytics?subj=rus")).body; assert.deepEqual(ru.students.map((s) => s.name), ["Коля Русский"]); assert.ok(["rege", "roge"].includes(ru.exam));
  const bad2 = (await T("GET", "/api/analytics?subj=math&exam=rege")).body; assert.equal(bad2.exam, "ege", "чужой экзамен предмета — по умолчанию самый заполненный");
});

test("выгрузки: CSV (BOM, «;», кавычки) и xlsx читаются обратно и совпадают с таблицей", async () => {
  const A = (await T("GET", "/api/analytics?subj=math&exam=ege&period=all")).body;
  let r = await T.raw("GET", "/api/analytics/export?what=group&fmt=csv&subj=math&exam=ege&period=all");
  assert.equal(r.status, 200); assert.match(r.headers.get("content-type"), /text\/csv/); assert.match(r.headers.get("content-disposition"), /attachment; filename=".*\.csv"; filename\*=UTF-8''/);
  const csv = parseCsv(Buffer.from(await r.arrayBuffer()).toString("utf8"));
  assert.deepEqual(csv[0].slice(0, 6), ["Ученик", "№1", "№2", "№3", "№5", "№7"]); assert.equal(csv.length, 2 + A.students.length);
  const vasya = csv.find((x) => x[0] === "Вася Первый"); assert.deepEqual(vasya.slice(1, 9), ["100", "0", "", "", "", "67", "4", "6"]);
  assert.equal(csv.at(-1)[0], "Вся группа"); assert.ok(csv.every((x) => x.length === csv[0].length), "одинаковое число столбцов");
  r = await T.raw("GET", "/api/analytics/export?what=group&fmt=xlsx&subj=math&exam=ege&period=all");
  assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const buf = Buffer.from(await r.arrayBuffer()); assert.equal(buf.readUInt32LE(0), 0x04034b50, "zip");
  const X = parseXlsx(buf);
  assert.match(X.files["xl/workbook.xml"], /<sheet name="Группа"[^>]*\/><sheet name="Домашние задания"/);
  assert.equal(X.rows.length, csv.length);
  for (let i = 0; i < csv.length; i++) for (let j = 0; j < csv[0].length; j++) { const c = csv[i][j], x = X.rows[i][j];
    assert.equal(x === undefined ? "" : typeof x === "number" ? String(x).replace(".", ",") : x, c, `клетка ${i},${j}`); }
  const hwSheet = parseXlsx(buf, 2).rows; assert.equal(hwSheet[0][0], "Дата"); assert.ok(hwSheet.slice(1).every((x) => typeof x[0] === "number" && x[0] > 46000), "дата — числом Excel");
  // одно ДЗ
  r = await T.raw("GET", `/api/analytics/export?what=hw&fmt=csv&subj=math&id=${H1.id}`); assert.equal(r.status, 200);
  const hc = parseCsv(Buffer.from(await r.arrayBuffer()).toString("utf8"));
  assert.deepEqual(hc[0], ["№ п/п", "Экзамен", "Номер", "Код задания", "Ответ ученика", "Верный ответ", "Результат"]); assert.equal(hc.length, 7);
  assert.equal(hc.filter((x) => /^верно/.test(x[6])).length, 4); assert.ok(hc.some((x) => x[6] === "верно (репетитор)"));
  const hx = parseXlsx(Buffer.from(await (await T.raw("GET", `/api/analytics/export?what=hw&fmt=xlsx&subj=math&id=${H1.id}`)).arrayBuffer())).rows;
  assert.equal(hx.length, 7); assert.deepEqual(hx.slice(1).map((x) => x[3]), hc.slice(1).map((x) => x[3]), "коды заданий совпадают");
  // история ученика
  r = await T.raw("GET", `/api/analytics/export?what=student&fmt=csv&subj=math&id=${S2.id}`); assert.equal(r.status, 200);
  const sc = parseCsv(Buffer.from(await r.arrayBuffer()).toString("utf8")); assert.equal(sc[0][0], "Дата"); assert.equal(sc.length, 1 + 6 + 1 + 4);
  assert.match(sc[1][0], /^\d\d\.\d\d\.\d{4}$/, "дата ДД.ММ.ГГГГ"); assert.match(decodeURIComponent(r.headers.get("content-disposition").split("''")[1]), /^История_Маша_Вторая/);
});

test("CSV: экранирование и защита от формул", () => {
  assert.equal(AN.csvCell('а;б "в"'), '"а;б ""в"""'); assert.equal(AN.csvCell(12.5), "12,5"); assert.equal(AN.csvCell(null), "");
  assert.equal(AN.csvCell("=1+2"), "'=1+2"); assert.equal(AN.csvCell("-3"), "-3"); assert.equal(AN.csvCell("-0,5"), "-0,5"); assert.equal(AN.csvCell("+cmd"), "'+cmd"); assert.equal(AN.csvCell("@x"), "'@x");
  assert.equal(AN.csvCell("строка\nвторая"), '"строка\nвторая"'); assert.equal(AN.csvCell({ date: "2026-11-02" }), "02.11.2026");
  assert.deepEqual(parseCsv(AN.toCsv([["a", "b;c"], [1.5, ""]])), [["a", "b;c"], ["1,5", ""]]);
});

test("доступ: аналитика и выгрузки — только репетитору, только свои ученики и ДЗ текущего предмета", async () => {
  assert.equal((await S1("GET", "/api/analytics?subj=math")).status, 403);
  assert.equal((await S1.raw("GET", "/api/analytics/export?what=group&subj=math")).status, 403);
  assert.equal((await S1.raw("GET", `/api/analytics/export?what=hw&subj=math&id=${H1.id}`)).status, 403);
  assert.equal((await T2("GET", "/api/analytics?subj=math")).body.students.length, 0, "у другого репетитора — пусто");
  assert.equal((await T2.raw("GET", `/api/analytics/export?what=hw&subj=math&id=${H1.id}`)).status, 404, "чужое ДЗ");
  assert.equal((await T2.raw("GET", `/api/analytics/export?what=student&subj=math&id=${S1.id}`)).status, 404, "чужой ученик");
  assert.equal((await T.raw("GET", `/api/analytics/export?what=hw&subj=rus&id=${H1.id}`)).status, 404, "ДЗ математики из кабинета русского");
  assert.equal((await T.raw("GET", `/api/analytics/export?what=student&subj=rus&id=${S1.id}`)).status, 404, "ученик не записан на русский");
  assert.equal((await T.raw("GET", `/api/analytics/export?what=student&subj=math&id=${S3.id}`)).status, 404, "ученик русского — не в математике");
  assert.equal((await T.raw("GET", "/api/analytics/export?what=xxx&subj=math")).status, 400);
  assert.equal((await T("GET", "/api/review?subj=math")).status, 403, "очередь — у ученика");
  assert.equal((await S1("GET", "/api/review/sizes?subj=math")).status, 403);
  assert.equal((await S1("POST", "/api/review/assign", { student_id: S1.id, subj: "math" })).status, 403);
  assert.equal((await T2("POST", "/api/review/assign", { student_id: S1.id, subj: "math" })).status, 404, "чужому ученику ДЗ из очереди не выдать");
  const q = (await S1("GET", "/api/review?subj=math")).body.items[0];
  assert.equal((await S2("POST", "/api/review/answer", { id: q.id, answer: "1" })).status, 404, "чужая карточка очереди");
});

test("«Работа над ошибками»: очередь ученика, ответы по FSRS, выдача как ДЗ одной кнопкой", async () => {
  let Q = (await S1("GET", "/api/review?subj=math")).body;
  assert.equal(Q.due, 2); assert.equal(Q.items.length, 2); assert.ok(Q.items.every((x) => x.text && x.answer === undefined && x.label.startsWith("ЕГЭ №")), "без ответа до решения");
  assert.equal((await S1("GET", "/api/review?subj=rus")).body.total, 0, "предметы раздельно");
  const [a, b] = Q.items, right = (id) => db.prepare("SELECT task_id FROM review WHERE id=?").get(id).task_id;
  const { bankById } = await import("../src/bank/index.js");
  let r = (await S1("POST", "/api/review/answer", { id: a.id, answer: bankById(right(a.id)).answer })).body;
  assert.equal(r.ok, true); assert.equal(r.interval, 3); assert.equal(r.due, 1); assert.ok(r.solution !== undefined);
  r = (await S1("POST", "/api/review/answer", { id: b.id, answer: "неверно" })).body;
  assert.equal(r.ok, false); assert.equal(r.interval, 1, "ошибка — завтра снова"); assert.equal(r.due, 0); assert.equal(r.total, 2);
  Q = (await S1("GET", "/api/review?subj=math")).body; assert.equal(Q.due, 0); assert.ok(Q.next > Date.now());
  // репетитор: размер очереди и ДЗ «Работа над ошибками»
  assert.deepEqual((await T("GET", "/api/review/sizes?subj=math")).body.sizes[S1.id], { due: 0, total: 2 });
  const hw = (await T("POST", "/api/review/assign", { student_id: S1.id, subj: "math" })).body;
  assert.equal(hw.title, "Работа над ошибками"); assert.equal(hw.items.length, 2); assert.equal(hw.studentId, S1.id);
  assert.equal((await T("POST", "/api/review/assign", { student_id: S2.id, subj: "rus" })).status, 404, "Маша не записана на русский");
  // ученик решает ДЗ: одно верно (повтор «Хорошо»), одно неверно (снова «на сегодня»)
  for (const [j, it] of hw.items.entries()) await S1("POST", `/api/hw/${hw.id}/item/${it.id}`, { answer: j === 0 ? bankById(it.taskId).answer : "000111" });
  await S1("POST", `/api/hw/${hw.id}/work/finish`, {});
  const rows = db.prepare("SELECT task_id, reps, due FROM review WHERE user_id=?").all(S1.id);
  assert.equal(rows.length, 2); assert.ok(rows.every((x) => x.reps === 2), "оба задания повторены второй раз");
  assert.equal((await S1("GET", "/api/review?subj=math")).body.due, 1, "ошибка в ДЗ — снова к повтору сегодня");
});

test("пробник: неверные ответы с кратким ответом — в очередь (источник «mock»)", async () => {
  const s = await user("student");
  const mk = (await s("POST", "/api/mock/new", { exam: "ege" })).body; await s("POST", `/api/mock/${mk.id}/start`, {});
  await s("POST", `/api/mock/${mk.id}/save`, { b1: { 1: "999777", 2: "999777" } });
  const fin = (await s("POST", `/api/mock/${mk.id}/finish`, {})).body; assert.ok(fin.result);
  const rows = db.prepare("SELECT n, src FROM review WHERE user_id=? ORDER BY n").all(s.id).map((x) => ({ ...x }));
  assert.deepEqual(rows, [{ n: 1, src: "mock" }, { n: 2, src: "mock" }], "пустые ответы в очередь не идут");
  await s("POST", `/api/mock/${mk.id}/finish`, {}); assert.equal(db.prepare("SELECT COUNT(*) c FROM review WHERE user_id=?").get(s.id).c, 2, "повторная сдача не дублирует");
});

test("карточки на сервере: перенос прогресса из браузера один раз, повторы по FSRS (в том числе отложенные), мусор отбрасывается", async () => {
  const s = await user("student");
  let st = (await s("GET", "/api/cards")).body; assert.equal(st.imported, false); assert.deepEqual(st.cards, {});
  st = (await s("POST", "/api/cards/sync", { import: { trig: { 0: 3, 1: 1, 2: 0 }, log: { 5: 2 }, "bad deck!": { 0: 3 } }, reviews: [] })).body;
  assert.equal(st.imported, true); assert.equal(st.cards.trig[0].box, 3); assert.equal(st.cards.trig[1].box, 1); assert.equal(st.cards.trig[2], undefined); assert.equal(st.cards.log[5].box, 2); assert.equal(Object.keys(st.cards).length, 2);
  assert.ok(Math.abs(st.cards.trig[0].due - (Date.now() + 8 * 864e5)) < 60e3, "коробка 3 → повтор через 8 дней");
  st = (await s("POST", "/api/cards/sync", { import: { trig: { 9: 3 } } })).body; assert.equal(st.cards.trig[9], undefined, "повторный перенос не нужен");
  const t = Date.now();
  st = (await s("POST", "/api/cards/sync", { reviews: [{ deck: "trig", k: 4, ok: true, at: t - 2 * 864e5 }, { deck: "trig", k: 1, ok: false, at: t }, { deck: "trig", k: 4, ok: true, at: t - 864e5 * 1.5 }, { deck: "x y", k: 1, ok: true }, { deck: "trig", k: -1, ok: true }] })).body;
  assert.equal(st.cards.trig[1].box, 0); assert.ok(st.cards.trig[1].due - t > 0.9 * 864e5 && st.cards.trig[1].due - t < 1.1 * 864e5, "ошибка — завтра");
  assert.equal(st.cards.trig[4].box, 2); assert.equal(st.cards.trig[4].reps, 2, "два повтора по времени");
  assert.equal(db.prepare("SELECT COUNT(*) c FROM card_srs WHERE user_id=?").get(s.id).c, 4);
  const other = await user("student"); assert.deepEqual((await other("GET", "/api/cards")).body.cards, {}, "у каждого свой прогресс");
});

test("скорость: 40 учеников × 60 ДЗ × 10 заданий — аналитика группы быстрее 400 мс", async () => {
  const t = await user("tutor"), insU = db.prepare("INSERT INTO users(id,email,pass_hash,created_at,role) VALUES(?,?,?,?,?)");
  const insL = db.prepare("INSERT INTO links(id,tutor_id,student_id,status,created_at,subjs) VALUES(?,?,?,'active',?,'math')");
  const insH = db.prepare("INSERT INTO hw(id,tutor_id,student_id,title,exam,created_at,finished_at) VALUES(?,?,?,?,?,?,?)");
  const insI = db.prepare("INSERT INTO hw_items(id,hw_id,pos,exam,n,text,answer,auto,student_answer,done) VALUES(?,?,?,?,?,'x','1',?,?,1)");
  const now = Date.now(); let x = 0; db.exec("BEGIN");
  for (let s = 0; s < 40; s++) { const sid = "perf" + s + crypto.randomBytes(4).toString("hex"); insU.run(sid, sid + "@p.ru", "x", now, "student"); insL.run(crypto.randomBytes(8).toString("hex"), t.id, sid, now);
    for (let h = 0; h < 60; h++) { const hid = crypto.randomBytes(6).toString("hex"), at = now - h * 2 * 864e5; insH.run(hid, t.id, sid, "ДЗ " + h, "oge", at, at);
      for (let i = 0; i < 10; i++) { const ok = (x++ * 7919) % 10 < 6; insI.run(crypto.randomBytes(5).toString("hex"), hid, i, "oge", 1 + ((h + i) % 19), ok ? "ok" : "bad", ok ? "1" : "2"); } } }
  db.exec("COMMIT");
  AN.groupAnalytics(t.id, { subj: "math", exam: "oge", period: "all" });
  const t0 = performance.now(), A = AN.groupAnalytics(t.id, { subj: "math", exam: "oge", period: "all" }), ms = performance.now() - t0;
  assert.equal(A.students.length, 40); assert.equal(A.group.tot, 24000); assert.equal(A.nums.length, 19); assert.ok(A.group.avg >= 55 && A.group.avg <= 65);
  assert.ok(ms < 400, `аналитика за ${ms.toFixed(0)} мс`);
  const r = await t.raw("GET", "/api/analytics/export?what=group&fmt=xlsx&subj=math&exam=oge&period=90"); assert.equal(r.status, 200);
  assert.equal(parseXlsx(Buffer.from(await r.arrayBuffer())).rows.length, 42);
});
