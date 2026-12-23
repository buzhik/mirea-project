// v130: пробник для ЕГЭ по русскому (rege) и информатике (iege): состав варианта (№1–3 и №22–27 — по одному тексту),
// частичные баллы (№8, №22 у русского; №26, №27 — два числа у информатики), сочинение по К1–К10, время, общий лимит.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-mockx-"));
const R = (id, n, text, answer, extra = {}) => ({ id, exam: "rege", n, ty: 1, tyName: "тест", text, answer, solution: "Ответ: " + answer, src: "own", ...extra });
const I = (id, n, text, answer) => ({ id, exam: "iege", n, ty: 1, tyName: "тест", text, answer, solution: "Ответ: " + answer, src: "own" });
const SRC = (name, gapAt = 0) => [1, 2, 3, 4, 5, 6].map((k) => `(${k})${k === gapAt ? "Тут <…> пропуск" : `${name}: предложение номер ${k} исходного текста про важное`}.`).join(" ");
const rt = (name, n, q, gap) => `Прочитайте текст и выполните задание.\n\n${SRC(name, gap)}\n\n${q}`;
const EXTRA = [];
// два коротких текста для №1–3 (у №1 — пропуск в предложении 2, как в настоящем КИМ)
for (const [k, name] of [["A", "Снег"], ["B", "Эхо"]]) {
  EXTRA.push(R(`RE01-000${k === "A" ? 1 : 2}`, 1, rt(name, 1, "Подберите союз на место пропуска.", 2), "но"));
  EXTRA.push(R(`RE02-000${k === "A" ? 1 : 2}`, 2, rt(name, 2, "Значение слова.", 0), "3"));
  EXTRA.push(R(`RE03-000${k === "A" ? 1 : 2}`, 3, rt(name, 3, "Характеристики текста.", 0), "124"));
}
// два длинных текста для №22–26; у первого есть и сочинение №27, у второго — нет; плюс отдельное сочинение по третьему тексту
for (const [i, name] of [[1, "Рыбалка"], [2, "Рояль"]]) {
  EXTRA.push(R(`RE22-000${i}`, 22, rt(name, 22, "Рецензия: вставьте термины А–Г.", 0), "1245", { ordered: true }));
  for (const n of [23, 24, 25, 26]) EXTRA.push(R(`RE${n}-000${i}`, n, rt(name, n, `Вопрос №${n}.`, 0), String(n - 20)));
}
EXTRA.push(R("RE27-0001", 27, rt("Рыбалка", 27, "Напишите сочинение по прочитанному тексту.", 0), "сочинение"));
EXTRA.push(R("RE27-0002", 27, rt("Библиотека", 27, "Напишите сочинение по прочитанному тексту.", 0), "сочинение"));
for (let n = 4; n <= 21; n++) EXTRA.push(R(`RE${String(n).padStart(2, "0")}-0001`, n, `Задание ${n}.`, n === 8 ? "35142" : n === 4 ? "звонит" : String(n), n === 8 ? { ordered: true } : {}));
EXTRA.push(R("RE25-0099", 25, "Слишком длинный ответ.", "молчаливымнеразговорчивыми")); // не помещается в 17 клеточек — в вариант не попадёт
for (let n = 1; n <= 27; n++) EXTRA.push(I(`IE${String(n).padStart(2, "0")}-0001`, n, n === 6 ? "Что выведет программа?\n```python\nprint(2 + 2)\n```" : `Задача ${n}.`, n === 26 ? "12 34" : n === 27 ? "5 6" : n === 14 ? "ABC" : String(n)));
const extra = path.join(dir, "extra.json"); fs.writeFileSync(extra, JSON.stringify(EXTRA));
Object.assign(process.env, { DATA_DIR: dir, BANK_EXTRA: extra, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", AI_PER_MINUTE: "1000",
  MAIL_PROVIDER: "log", MAIL_FROM: "Журнал <noreply@example.ru>", ADMIN_EMAIL: "boss@mockx.ru", NEWS_REFRESH_MIN: "0", DEMO_BILLING: "", TASKS_SOURCE: "bank" });

const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { sentLog } = await import("../src/mail.js");
const MK = await import("../src/mock.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let ipN = 1;
function client() {
  let cookie = ""; const ip = `10.9.${ipN}.${ipN++}`;
  return async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    let b; if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: (r.headers.get("content-type") || "").includes("json") ? await r.json() : await r.text() };
  };
}
async function reg(email) {
  const c = client(); let me = (await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role: "student", firstName: "Аня", lastName: "Ли" })).body;
  if (me.needCode) { const L = [...sentLog].reverse().find((l) => l.to === email && /код/.test(l.subject)); me = (await c("POST", "/api/auth/register/verify", { email, code: L.subject.slice(0, 6) })).body; }
  return { c, me };
}
const grantPro = (email) => db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE email=?").run(Date.now() + 30 * 864e5, email);
const tasksOf = (id) => JSON.parse(db.prepare("SELECT tasks FROM mocks WHERE id=?").get(id).tasks);
const setOf = (id) => (id.match(/-000(\d)$/) || [])[1];

test("настройки: баллы, время и шкалы по экзаменам", () => {
  const { MOCK_EXAMS: X } = MK;
  assert.equal(X.ege.max, 32); assert.equal(X.ege.duration, 235 * 60e3); assert.equal(X.ege.spec.length, 19); assert.equal(X.ege.short, 12); // v149: структура ФИПИ 2027 = 2026
  assert.equal(X.rege.max, 50); assert.equal(X.rege.duration, 210 * 60e3); assert.equal(X.rege.spec.length, 27); assert.equal(X.rege.short, 26);
  assert.deepEqual(X.rege.spec.filter(([, p]) => p > 1), [[8, 2], [22, 2], [27, 22]]);
  assert.equal(X.iege.max, 29); assert.equal(X.iege.duration, 235 * 60e3); assert.equal(X.iege.short, 27); assert.deepEqual(X.iege.spec.filter(([, p]) => p > 1), [[26, 2], [27, 2]]);
  assert.equal(MK.ESSAY.reduce((s, c) => s + c.max, 0), 22); assert.equal(MK.ESSAY.length, 10);
  assert.equal(X.rege.scale.length, 51); assert.equal(X.iege.scale.length, 30);
  for (const k of ["rege", "iege"]) { const s = X[k].scale; assert.equal(s[0], 0); assert.equal(s.at(-1), 100); assert.ok(s.every((v, i) => !i || v > s[i - 1]), k + ": шкала возрастает"); }
  assert.equal(MK.testScoreOf("rege", 10), 24); assert.equal(MK.testScoreOf("rege", 18), 40); assert.equal(MK.testScoreOf("iege", 6), 40); assert.equal(MK.testScoreOf("iege", 8), 46);
  assert.equal(MK.testScoreOf("ege", 6), 34, "математика — прежняя шкала");
});

test("частичные баллы: №8/№22 по позициям, №26/№27 — два числа, сочинение К1–К10", () => {
  assert.equal(MK.posPoints("35142", "35142"), 2); assert.equal(MK.posPoints("35172", "35142"), 1, "одна неверная позиция");
  assert.equal(MK.posPoints("35124", "35142"), 1, "две неверные позиции"); assert.equal(MK.posPoints("31524", "35142"), 0, "три и больше — 0");
  assert.equal(MK.posPoints("3514", "35142"), 0, "другая длина — 0"); assert.equal(MK.posPoints("", "35142"), 0);
  assert.equal(MK.twoPoints("12 34", "12 34"), 2); assert.equal(MK.twoPoints("12 35", "12 34"), 1); assert.equal(MK.twoPoints("11 34", "12 34"), 1);
  assert.equal(MK.twoPoints("34 12", "12 34"), 1, "v154.1: перестановка двух верных чисел — 1 балл"); assert.equal(MK.twoPoints("12", "12 34"), 1, "только первое число");
  assert.equal(MK.twoPoints("12 34 56", "12 34"), 0, "лишние числа"); assert.equal(MK.twoPoints("12;34", "12 34"), 2);
  const all = Object.fromEntries(MK.ESSAY.map((c) => [c.k, c.max]));
  assert.equal(MK.essayPoints(all), 22); assert.equal(MK.essayPoints({ ...all, "К1": 0 }), 22 - 1 - 3 - 2, "К1 = 0 обнуляет К2 и К3");
  assert.equal(MK.essayPoints({ "К7": 9 }), 3, "не больше максимума критерия");
});

test("русский: №1–3 и №22–27 — каждый блок по одному тексту; длинные ответы не попадают в вариант", async () => {
  const { c } = await reg("rs@mockx.ru"); grantPro("rs@mockx.ru");
  const sets = MK.rusTextSets(); assert.ok(sets.filter((s) => [1, 2, 3].every((n) => s.by[n])).length === 2, "два набора для №1–3 (№1 с пропуском узнан)");
  const seen13 = new Set(), seen22 = new Set();
  for (let i = 0; i < 8; i++) {
    const m = (await c("POST", "/api/mock/new", { exam: "rege" })).body; assert.equal(m.exam, "rege"); assert.equal(m.max, 50); assert.equal(m.duration, 210 * 60e3);
    const T = tasksOf(m.id); assert.equal(T.length, 27); assert.deepEqual(T.map((t) => t.n), Array.from({ length: 27 }, (_, k) => k + 1));
    const by = Object.fromEntries(T.map((t) => [t.n, t]));
    const a = new Set([1, 2, 3].map((n) => setOf(by[n].id))), b = new Set([22, 23, 24, 25, 26].map((n) => setOf(by[n].id)));
    assert.equal(a.size, 1, "№1–3 из одного текста: " + [1, 2, 3].map((n) => by[n].id)); assert.equal(b.size, 1, "№22–26 из одного текста");
    assert.equal(new Set([1, 2, 3].map((n) => by[n].g)).size, 1); assert.equal(new Set([22, 23, 24, 25, 26].map((n) => by[n].g)).size, 1); assert.notEqual(by[1].g, by[22].g);
    if (setOf(by[22].id) === "1") { assert.equal(by[27].id, "RE27-0001", "сочинение — по тексту №22–26"); assert.equal(by[27].g, by[22].g); }
    assert.notEqual(by[25].id, "RE25-0099");
    seen13.add([...a][0]); seen22.add([...b][0]);
    const s = (await c("POST", `/api/mock/${m.id}/start`)).body; assert.equal(s.tasks.length, 27);
    const t1 = s.tasks.find((t) => t.n === 1), t2 = s.tasks.find((t) => t.n === 2);
    assert.ok(/^\(1\)/.test(t1.src) && /<…>/.test(t1.src) && t1.q === "Подберите союз на место пропуска.", "КИМ: текст и вопрос отдельно"); assert.equal(t1.g, t2.g);
    assert.equal(s.deadline - s.started, 210 * 60e3, "3 ч 30 мин");
    await c("POST", `/api/mock/${m.id}/finish`);
  }
  assert.equal(seen13.size, 2, "разные тексты в разных вариантах"); assert.equal(seen22.size, 2);
});

test("русский: автопроверка с частичными баллами, замены, сочинение по критериям", async () => {
  const { c } = await reg("rs2@mockx.ru");
  const m = (await c("POST", "/api/mock/new", { exam: "rege" })).body; await c("POST", `/api/mock/${m.id}/start`);
  const ans = (n) => require1(m.id, n);
  const b1 = { 1: "НО", 4: "ЗВОНИТ", 5: "999", 8: "35172", 22: "1245", 9: "9" };
  await c("POST", `/api/mock/${m.id}/save`, { b1, repl: [{ n: "5", a: "5" }, { n: "9", a: "1" }], b2: ["Сочинение…", ""] });
  const f = (await c("POST", `/api/mock/${m.id}/finish`)).body;
  assert.equal(f.result.auto[1], ans(1) === "но" ? 1 : 0); assert.equal(f.result.auto[4], 1, "слово в любом регистре"); assert.equal(f.result.auto[5], 1, "исправлено заменой");
  assert.equal(f.result.auto[9], 0, "испорчено заменой"); assert.equal(f.result.auto[8], 1, "№8: одна ошибка — 1 балл"); assert.equal(f.result.auto[22], 2);
  assert.equal(f.result.p1, 1 + 1 + 1 + 1 + 2); assert.equal(f.result.selfDone, false); assert.ok(f.crit[27].multi.length === 10);
  assert.equal((await c("POST", `/api/mock/${m.id}/self`, { n: 27, points: 5 })).status, 400, "у сочинения — баллы по критериям");
  assert.equal((await c("POST", `/api/mock/${m.id}/self`, { n: 12, k: "К1", points: 1 })).status, 400, "тестовую часть сам себе не оценить");
  let v; for (const cr of MK.ESSAY) v = (await c("POST", `/api/mock/${m.id}/self`, { n: 27, k: cr.k, points: 99 })).body;
  assert.equal(v.self[27]["К7"], 3, "не больше максимума критерия"); assert.equal(v.result.p2, 22); assert.equal(v.result.selfDone, true);
  assert.equal(v.result.primary, 6 + 22); assert.equal(v.result.test, MK.testScoreOf("rege", 28));
  v = (await c("POST", `/api/mock/${m.id}/self`, { n: 27, k: "K1", points: 0 })).body; assert.equal(v.result.p2, 22 - 6, "К1 = 0 → К2 и К3 = 0");
  // время вышло — сдаётся сама ровно через 3 ч 30 мин
  const m2 = (await c("POST", "/api/mock/new", { exam: "rege" })).body; await c("POST", `/api/mock/${m2.id}/start`);
  db.prepare("UPDATE mocks SET started_at=? WHERE id=?").run(Date.now() - 211 * 60e3 - 100e3, m2.id);
  assert.equal((await c("POST", `/api/mock/${m2.id}/save`, { b1: { 1: "А" } })).status, 409);
  const g = (await c("GET", `/api/mock/${m2.id}`)).body; assert.equal(g.finished - g.started, 210 * 60e3);
});
function require1(id, n) { const t = tasksOf(id).find((x) => x.n === n); return JSON.parse(fs.readFileSync(extra, "utf8")).find((x) => x.id === t.id).answer; }

test("информатика: два числа в №26/№27 (два поля или одно с пробелом), время 3 ч 55 мин", async () => {
  const { c } = await reg("inf@mockx.ru");
  const m = (await c("POST", "/api/mock/new", { exam: "iege" })).body; assert.equal(m.exam, "iege"); assert.equal(m.max, 29); assert.deepEqual(m.two, [26, 27]); assert.equal(m.hasRepl, false);
  const s = (await c("POST", `/api/mock/${m.id}/start`)).body; assert.equal(s.tasks.length, 27); assert.equal(s.deadline - s.started, 235 * 60e3);
  assert.ok(s.tasks.find((t) => t.n === 6).text.includes("```python"), "код в условии сохраняется");
  await c("POST", `/api/mock/${m.id}/save`, { b1: { 5: "5", 14: "abc", 26: "12", "26b": "35", 27: "5  6", 3: "4" }, repl: [{ n: "3", a: "3" }] });
  const f = (await c("POST", `/api/mock/${m.id}/finish`)).body;
  assert.equal(f.b1["26b"], "35"); assert.equal(f.b1[27], "5 6", "пробел между числами сохраняется");
  assert.equal(f.result.auto[5], 1); assert.equal(f.result.auto[14], 1, "буквы — без учёта регистра"); assert.equal(f.result.auto[26], 1, "верно одно число из двух");
  assert.equal(f.result.auto[27], 2); assert.equal(f.result.auto[3], 0, "полей замены на КЕГЭ нет"); assert.equal(f.result.p1, 5); assert.equal(f.result.p2, 0);
  assert.equal(f.result.selfDone, true, "второй части нет"); assert.equal(f.result.test, 34);
  const m2 = (await c("POST", "/api/mock/new", { exam: "iege" })).body; await c("POST", `/api/mock/${m2.id}/start`);
  db.prepare("UPDATE mocks SET started_at=? WHERE id=?").run(Date.now() - 236 * 60e3 - 100e3, m2.id);
  const g = (await c("GET", `/api/mock/${m2.id}`)).body; assert.equal(g.finished - g.started, 235 * 60e3);
});

test("лимит бесплатного тарифа — общий на все экзамены; список с экзаменом; неверный экзамен; математика как раньше", async () => {
  const { c } = await reg("free@mockx.ru");
  assert.equal((await c("POST", "/api/mock/new", { exam: "oge" })).status, 400); assert.equal((await c("POST", "/api/mock/new", { exam: "x" })).status, 400);
  const e = (await c("POST", "/api/mock/new")).body; assert.equal(e.exam, "ege"); assert.equal(e.max, 32); assert.equal(e.short, 12); assert.equal(e.duration, 235 * 60e3);
  assert.equal((await c("POST", "/api/mock/new")).body.id, e.id, "незаконченный пробник продолжается");
  const r = (await c("POST", "/api/mock/new", { exam: "rege" })).body; assert.equal(r.exam, "rege"); assert.notEqual(r.id, e.id, "у русского — свой пробник");
  assert.equal((await c("POST", "/api/mock/new", { exam: "rege" })).body.id, r.id);
  const lim = await c("POST", "/api/mock/new", { exam: "iege" }); assert.equal(lim.status, 402, "третий пробник в месяц — по лимиту, даже другого предмета");
  const L = (await c("GET", "/api/mock")).body; assert.equal(L.items.length, 2); assert.equal(L.left, 0);
  assert.deepEqual(L.items.map((x) => x.exam).sort(), ["ege", "rege"]); assert.deepEqual(L.items.map((x) => x.max).sort(), [32, 50]);
  assert.equal(L.exams.rege.max, 50); assert.equal(L.exams.iege.max, 29); assert.equal(L.max, 32);
  // математика: 19 заданий (v149), автопроверка 0/1, шкала 2026
  const s = (await c("POST", `/api/mock/${e.id}/start`)).body; assert.equal(s.tasks.length, 19); assert.equal(s.tasks[0].src, undefined);
  const f = (await c("POST", `/api/mock/${e.id}/finish`)).body; assert.equal(f.result.p1, 0); assert.equal(f.crit[19].length, 5);
  const sf = (await c("POST", `/api/mock/${e.id}/self`, { n: 19, points: 4 })).body; assert.equal(sf.result.primary, 4); assert.equal(sf.result.test, 22);
  const uid = db.prepare("SELECT id FROM users WHERE email=?").get("free@mockx.ru").id;
  assert.deepEqual(MK.mockSummary(uid), { count: 1, last: 22, lastPrimary: 4, best: 22 }, "сводка для главной — по математике");
  assert.equal(MK.mockSummary(uid, "rege"), null);
});
