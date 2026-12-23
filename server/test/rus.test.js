// v120: русский язык — экзамены rege (ЕГЭ) и roge (ОГЭ): список экзаменов, проверка ответов по правилам русского,
// банк (коды RE/RO), ДЗ с автопроверкой, доска, генератор из каталога, «Разбор с ИИ» и помощник.
// Заданий по русскому в catalog.json пока нет — подмешиваем свои через BANK_EXTRA.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-rus-"));
const T = (id, exam, n, ty, tyName, text, answer, extra = {}) => ({ id, exam, n, ty, tyName, text, answer, solution: "Правило: …\nОтвет: " + answer, src: "own", ...extra });
const EXTRA = [
  T("RE04-0001", "rege", 4, 1, "Ударения", "Укажите варианты ответов, в которых верно выделена буква, обозначающая ударный гласный звук.\n1) крАны 2) дозвОнишься 3) начАв 4) бАловать 5) позвонИт", "135"),
  T("RE04-0002", "rege", 4, 1, "Ударения", "В одном из приведённых ниже слов допущена ошибка в постановке ударения. Выпишите это слово.\nтОрты, бАнты, шАрфы, звОнит, красИвее", "звонит"),
  T("RE08-0001", "rege", 8, 1, "Грамматические ошибки", "Установите соответствие между грамматическими ошибками и предложениями.", "35142", { ordered: true }),
  T("RE13-0001", "rege", 13, 1, "НЕ и НИ", "Определите предложение, в котором НЕ со словом пишется СЛИТНО. Раскройте скобки и выпишите это слово.", "неправда"),
  T("RE27-0001", "rege", 27, 1, "Сочинение", "Напишите сочинение по прочитанному тексту.", "сочинение"),
  T("RO02-0001", "roge", 2, 1, "Грамматическая основа", "Укажите варианты ответов, в которых дано верное утверждение о грамматической основе.", "24"),
  T("RO13-0001", "roge", 13, 1, "Сочинение", "Напишите сочинение-рассуждение 13.3.", "сочинение"),
];
const extra = path.join(dir, "extra.json"); fs.writeFileSync(extra, JSON.stringify(EXTRA));
Object.assign(process.env, { DATA_DIR: dir, BANK_EXTRA: extra, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", AI_PER_MINUTE: "1000", AI_CONCURRENT: "50",
  MAIL_PROVIDER: "log", MAIL_FROM: "Журнал <noreply@example.ru>", ADMIN_EMAIL: "boss@rus.ru", NEWS_REFRESH_MIN: "0", DEMO_BILLING: "", TASKS_SOURCE: "bank" });

const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { sentLog } = await import("../src/mail.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let ipN = 1;
function client() {
  let cookie = ""; const ip = `10.8.${ipN}.${ipN++}`;
  return async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    let b; if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: (r.headers.get("content-type") || "").includes("json") ? await r.json() : await r.text() };
  };
}
async function reg(email, role) {
  const c = client(); let me = (await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role })).body;
  if (me.needCode) { const L = [...sentLog].reverse().find((l) => l.to === email && /код/.test(l.subject)); me = (await c("POST", "/api/auth/register/verify", { email, code: L.subject.slice(0, 6) })).body; }
  return { c, me };
}
const grantPro = (email) => db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE email=?").run(Date.now() + 30 * 864e5, email);

test("exams.js: список экзаменов и сравнение ответов по русскому", async () => {
  const X = await import("../src/exams.js");
  assert.deepEqual(X.examsOf("rus"), ["rege", "roge"]); assert.equal(X.examId("rege"), "rege"); assert.equal(X.examId("xx"), "ege");
  assert.equal(X.PART1("rege", 26), true); assert.equal(X.PART1("rege", 27), false); assert.equal(X.PART1("roge", 1), false); assert.equal(X.PART1("roge", 12), true); assert.equal(X.PART1("roge", 13), false);
  assert.equal(X.examOfId("RE04-0001"), "rege"); assert.equal(X.examOfId("ro02-0001"), "roge"); assert.equal(X.examOfId("B01-F1.0"), "base"); assert.equal(X.examOfId("E01-0001"), "ege");
  assert.ok(X.ID_RX.test("RE04-0001") && X.ID_RX.test("RO13-0001") && X.ID_RX.test("B01-F1.0") && !X.ID_RX.test("RX01-0001"));
  // цифры — в любом порядке, если порядок не важен
  assert.equal(X.sameRus("531", "135"), true); assert.equal(X.sameRus("531", "135", { ordered: true }), false); assert.equal(X.sameRus("135", "135", { ordered: true }), true);
  assert.equal(X.sameRus("13", "135"), false);
  // слова: регистр, ё, пробелы, «Ответ:»
  assert.equal(X.sameRus("Звонит", "звонит"), true); assert.equal(X.sameRus("ответ: звонит.", "звонит"), true); assert.equal(X.sameRus("ЕЩЕ", "ещё"), true);
  assert.equal(X.sameRus("не правда", "неправда"), true); assert.equal(X.sameRus("правда", "неправда"), false);
  assert.equal(X.sameRus("торты", "торты или тОрты"), true);
  // sameAnswer из hw.js с указанием экзамена
  const { sameAnswer } = await import("../src/hw.js");
  assert.equal(sameAnswer("531", "135", { exam: "rege" }), true); assert.equal(sameAnswer("531", "135", { exam: "rege", ordered: true }), false);
  assert.equal(sameAnswer("531", "135"), false, "для математики порядок цифр важен"); assert.equal(sameAnswer("0,5", "1/2"), true, "математика не сломалась");
});

test("русский: meta банка, список номера, коды RE/RO, типы", async () => {
  const { c } = await reg("bank@rus.ru", "tutor"); grantPro("bank@rus.ru");
  const meta = (await c("GET", "/api/bank/meta")).body.meta;
  assert.ok(meta.rege && meta.rege[4] && meta.rege[4].count === 2, JSON.stringify(meta.rege)); assert.equal(meta.roge[2].count, 1); assert.ok(meta.ege[1] && meta.base, "математика на месте");
  const L = (await c("GET", "/api/bank/list?exam=rege&n=4")).body; assert.equal(L.exam, "rege"); assert.equal(L.total, 2); assert.ok(L.items.every((x) => x.id.startsWith("RE04-")));
  assert.deepEqual((await c("GET", "/api/bank/list?exam=rege&n=4&q=re04-0002")).body.items.map((x) => x.id), ["RE04-0002"]);
  assert.deepEqual((await c("GET", "/api/bank/list?exam=rege&n=4&q=RE04")).body.items.map((x) => x.id).sort(), ["RE04-0001", "RE04-0002"]);
  assert.deepEqual((await c("GET", "/api/bank/list?exam=roge&n=2")).body.items.map((x) => x.id), ["RO02-0001"]);
  assert.equal((await c("GET", "/api/bank/list?exam=rege&n=27")).body.items[0].id, "RE27-0001", "№27 доступен");
  assert.equal((await c("GET", "/api/bank/types?exam=rege&n=4")).body.types.length, 1);
  assert.equal((await c("GET", "/api/bank/list?exam=rege&n=9")).body.total, 0, "пустой номер — пустой список, не ошибка");
});

test("русский: ДЗ из банка — автопроверка по правилам русского, порядок цифр, статистика; доска", async () => {
  const t = await reg("tutor@rus.ru", "tutor"), s = await reg("stu@rus.ru", "student"); grantPro("tutor@rus.ru");
  assert.equal((await t.c("POST", "/api/link/request", { code: s.me.code, subj: "rus" })).status, 200); // v137: ученик — в кабинете предмета
  const lk = (await s.c("GET", "/api/link")).body.links[0]; assert.equal((await s.c("POST", "/api/link/accept", { id: lk.id })).status, 200);
  const hw = await t.c("POST", "/api/hw", { student_id: s.me.id, exam: "rege", pick: [{ n: 4, count: 2 }], ids: ["RE08-0001", "RE13-0001", "RE27-0001"] });
  assert.equal(hw.status, 200, JSON.stringify(hw.body)); assert.equal(hw.body.exam, "rege"); assert.equal(hw.body.title, "ЕГЭ: №4, №8, №13, №27");
  assert.equal(hw.body.items.length, 5);
  assert.ok(hw.body.items.filter((i) => i.n <= 26).every((i) => i.part1), "№1–26 — краткий ответ"); assert.equal(hw.body.items.find((i) => i.n === 27).part1, false, "сочинение проверяет репетитор");
  assert.equal((await s.c("POST", `/api/hw/${hw.body.id}/work/start`)).status, 200);
  const h = (await s.c("GET", "/api/hw/" + hw.body.id)).body, by = (id) => h.items.find((i) => i.taskId === id);
  await s.c("POST", `/api/hw/${h.id}/item/${by("RE04-0001").id}`, { answer: "5 3 1" });
  await s.c("POST", `/api/hw/${h.id}/item/${by("RE04-0002").id}`, { answer: "Звонит" });
  await s.c("POST", `/api/hw/${h.id}/item/${by("RE08-0001").id}`, { answer: "53142" });
  await s.c("POST", `/api/hw/${h.id}/item/${by("RE13-0001").id}`, { answer: "не правда" });
  await s.c("POST", `/api/hw/${h.id}/item/${by("RE27-0001").id}`, { answer: "текст сочинения" });
  const fin = (await s.c("POST", `/api/hw/${h.id}/work/finish`)).body, auto = (id) => fin.items.find((i) => i.taskId === id).auto;
  assert.equal(auto("RE04-0001"), "ok", "цифры в любом порядке"); assert.equal(auto("RE04-0002"), "ok", "регистр не важен");
  assert.equal(auto("RE08-0001"), "bad", "в №8 порядок цифр важен"); assert.equal(auto("RE13-0001"), "ok", "пробелы не мешают"); assert.equal(auto("RE27-0001"), "", "сочинение не проверяется автоматически");
  const st = (await t.c("GET", "/api/hw/stats?student=" + s.me.id)).body; assert.ok(st.rege && st.rege.some((x) => x.n === 4 && x.label === "ЕГЭ №4"), JSON.stringify(st.rege));
  // задание русского на доске
  const sh = (await t.c("POST", "/api/board/with/" + s.me.id + "?subj=rus", { title: "Урок" })).body.sheet; assert.ok(sh && sh.id);
  const r = await t.c("POST", `/api/board/sheet/${sh.id}/ops`, { ops: [{ t: "put", o: { id: "b".repeat(16), k: "task", bank: "re04-0001", x: 1, y: 1, w: 300 } }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const objs = (await s.c("GET", `/api/board/sheet/${sh.id}`)).body.objs; const o = (objs.find((x) => x.o && x.o.k === "task") || objs[0]).o; assert.equal(o.bank, "RE04-0001", JSON.stringify(objs).slice(0, 400)); assert.equal(o.exam, "rege"); assert.ok(!o.answer, "ответ ученику на доску не уходит");
  const ti = (await t.c("GET", "/api/board/task/RE04-0001")).body; assert.equal(ti.exam, "rege"); assert.equal(ti.answer, "135");
  // v123: карточки уроков русского (адрес «r…») на доске
  const rm = await t.c("POST", `/api/board/sheet/${sh.id}/ops`, { ops: [{ t: "put", o: { id: "c".repeat(16), k: "mat", g: 5, li: "r3", part: "th", x: 10, y: 400, w: 560, lt: "Урок 3" } }, { t: "put", o: { id: "d".repeat(16), k: "mat", g: 5, li: "rc1", part: "tasks", x: 10, y: 800, w: 600, seed: 5, n: 6, qs: ["Вставь букву: б..рёза"] } }] });
  assert.equal(rm.status, 200, JSON.stringify(rm.body));
  assert.equal((await t.c("POST", `/api/board/sheet/${sh.id}/ops`, { ops: [{ t: "put", o: { id: "e".repeat(16), k: "mat", g: 5, li: "x3", part: "th", x: 1, y: 1, w: 560 } }] })).status, 400, "чужой адрес урока");
});

test("русский: генератор берёт задания из каталога, «Разбор с ИИ» и помощник понимают коды RE/RO", async () => {
  const { c } = await reg("gen@rus.ru", "tutor"); grantPro("gen@rus.ru");
  const K = "Ты составитель КИМ ЕГЭ русский 2027 года по русскому языку, работаешь строго по спецификации и кодификатору ФИПИ.";
  const r = await c("POST", "/api/ai", { prompt: K + "\n\nСоставь 2 разных заданий на номер №4 — Ударения (орфоэпические нормы) (часть 1, 1 балл.). Все задания с номером n=4." });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.value.length, 2);
  const texts = new Set(EXTRA.filter((x) => x.n === 4).map((x) => x.text)); assert.ok(r.body.value.every((x) => texts.has(x.text)), "задания из каталога русского");
  assert.equal(db.prepare("SELECT exam FROM gen_log ORDER BY ts DESC LIMIT 1").get().exam, "rege");
  // номер, по которому заданий в каталоге ещё нет, — понятная ошибка, а не пустой вариант; лимит не списывается
  const used = (await c("GET", "/api/me")).body.usage.tasks;
  const e9 = await c("POST", "/api/ai", { prompt: K + "\n\nСоставь 2 разных заданий на номер №9 — Правописание корней (часть 1, 1 балл.). Все задания с номером n=9." });
  assert.equal(e9.status, 409, JSON.stringify(e9.body)); assert.equal(e9.body.code, "no_tasks"); assert.match(e9.body.message, /ЕГЭ русский/);
  assert.equal((await c("GET", "/api/me")).body.usage.tasks, used, "лимит не списан");
  const v = await c("POST", "/api/ai", { prompt: "Ты составитель КИМ ОГЭ русский 2027 года по русскому языку.\n\nСоставь по одному заданию на каждый номер, вместе это часть одного варианта:\n№2 — Грамматическая основа (часть 1, 1 балл.)\n№13 — Сочинение (часть 2, 9 балл.)" });
  assert.equal(v.status, 200); assert.deepEqual(v.body.value.map((x) => x.n), [2, 13]);
  // «Разбор с ИИ»: уровень rege, ещё задания типа; find без нейросети — выбор номера
  const m = await c("POST", "/api/solve", { action: "more", text: EXTRA[0].text, level: "rege", n: 4, ty: 1, subject: "rus" });
  assert.equal(m.status, 200, JSON.stringify(m.body)); assert.deepEqual(m.body.value.tasks.map((x) => x.id), ["RE04-0002"]);
  const f = await c("POST", "/api/solve", { action: "find", text: EXTRA[1].text, force: true, level: "rege", n: 4, grade: 11, subject: "rus" });
  assert.equal(f.status, 200, JSON.stringify(f.body)); assert.equal(f.body.value.level, "rege"); assert.equal(f.body.value.label, "ЕГЭ русский · №4"); assert.equal(f.body.value.math, true);
  const Q = { action: "find", text: "Укажите варианты ответов, в которых во всех словах одного ряда пропущена одна и та же буква.", subject: "rus" };
  const f2 = await c("POST", "/api/solve", Q); assert.equal(f2.status, 200, JSON.stringify(f2.body));
  assert.equal(f2.body.value.needPick, true, "Pro без нейросети: выбор номера вручную"); assert.ok(f2.body.value.sugg.every((x) => x.level === "rege" || x.level === "roge"), "подсказки только из русского: " + JSON.stringify(f2.body.value.sugg));
  db.prepare("UPDATE users SET tier='max' WHERE email=?").run("gen@rus.ru");
  const f3 = await c("POST", "/api/solve", Q); assert.equal(f3.status, 200, JSON.stringify(f3.body)); assert.equal(f3.body.value.level, "rege", "mock-нейросеть: ЕГЭ русский"); assert.equal(f3.body.value.n, 4);
  // помощник
  const s = await reg("help@rus.ru", "student"); grantPro("help@rus.ru");
  assert.equal((await s.c("POST", "/api/help/check", { id: "RE04-0001", mine: "513" })).body.ok, true);
  assert.equal((await s.c("POST", "/api/help/check", { id: "re08-0001", mine: "53142" })).body.ok, false, "порядок важен");
  assert.equal((await s.c("POST", "/api/help/check", { id: "RO02-0001", mine: "42" })).body.ok, true);
  assert.equal((await s.c("POST", "/api/help/check", { id: "RX04-0001", mine: "1" })).status, 400, "неверный код");
  const hp = await s.c("POST", "/api/help", { id: "RE04-0002", mode: "hint" }); assert.equal(hp.status, 200, JSON.stringify(hp.body));
});
