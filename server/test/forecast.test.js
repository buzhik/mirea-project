// v135: «Прогноз балла» — математика прогноза (интервал, уверенность, давность, 3 номера с наибольшим приростом),
// перевод в шкалы 2026 года, сбор данных из ДЗ / пробников / сочинений / разборов в банке и доступ к /api/forecast.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-fc-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", AI_PER_MINUTE: "200", ADMIN_EMAIL: "boss@fc.ru", NEWS_REFRESH_MIN: "0", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const F = await import("../src/forecast.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let k = 0;
async function user(role) {
  let cookie = ""; const ip = `10.88.${++k}.${k}`;
  const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; return { status: r.status, body: await r.json().catch(() => ({})) }; };
  assert.equal((await c("POST", "/api/auth/register", { email: `f${k}x${Date.now() % 1e6}@fc.ru`, password: "password123", consent: true, role, firstName: "Петя", lastName: "Иванов" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
const t0 = Date.parse("2026-10-30T12:00:00Z");
const many = (nums, x, k = 5, at = t0) => nums.flatMap((n) => Array.from({ length: k }, () => ({ n, x, w: 1, at })));
const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

test("шкалы: тестовый балл ЕГЭ и отметки ОГЭ / базы по таблицам 2026 года", () => {
  assert.deepEqual(Object.fromEntries(Object.keys(F.SPECS).map((e) => [e, F.maxOf(e)])), { ege: 32, rege: 50, iege: 29, roge: 37, base: 21, oge: 31, ioge: 21 });
  assert.equal(F.convert("ege", 32), 100); // v149: 19 заданий, 32 балла assert.equal(F.convert("ege", 0), 0); assert.equal(F.convert("rege", 50), 100); assert.equal(F.convert("iege", 29), 100);
  for (const [p, m] of [[7, 2], [8, 3], [14, 3], [15, 4], [21, 4], [22, 5], [31, 5]]) assert.equal(F.convert("oge", p), m, `ОГЭ математика: ${p} → «${m}»`);
  for (const [p, m] of [[4, 2], [5, 3], [10, 3], [11, 4], [16, 4], [17, 5]]) assert.equal(F.convert("ioge", p), m, `ОГЭ информатика: ${p} → «${m}»`);
  for (const [p, m] of [[6, 2], [7, 3], [11, 3], [12, 4], [16, 4], [17, 5]]) assert.equal(F.convert("base", p), m, `база: ${p} → «${m}»`);
  for (const [p, m] of [[14, 2], [15, 3], [26, 4], [33, 5]]) assert.equal(F.convert("roge", p), m, `ОГЭ русский: ${p} → «${m}»`);
  assert.equal(F.convert("ege", 99), 100, "за пределами — по краю шкалы"); assert.equal(F.convert("oge", -5), 2);
});

test("прогноз без данных: «мало данных», широкий диапазон, балл посередине", () => {
  const r = F.forecastMath("ege", [], { t: t0 });
  assert.equal(r.confidence, "low"); assert.equal(r.obs, 0); assert.equal(r.covered, 0);
  assert.ok(r.primary.hi - r.primary.lo >= 12, "широкий интервал: " + JSON.stringify(r.primary));
  assert.ok(r.score.lo < r.score.mean && r.score.mean < r.score.hi);
  assert.equal(r.nums.length, 19); assert.ok(r.nums.every((x) => x.obs === 0));
  assert.equal(r.top.length, 3);
});

test("прогноз: больше данных — уже интервал и выше точность; сильный ученик — высокий балл", () => {
  const few = F.forecastMath("ege", many(rng(1, 8), 1, 1), { t: t0 });
  const lot = F.forecastMath("ege", many(rng(1, 19), 1, 6), { t: t0 });
  assert.equal(few.confidence, "low", "8 наблюдений — мало"); assert.equal(lot.confidence, "high");
  assert.ok(lot.primary.hi - lot.primary.lo < few.primary.hi - few.primary.lo, "интервал сужается");
  assert.ok(lot.score.mean >= 90, "всё верно → около 100: " + lot.score.mean); assert.ok(lot.primary.hi <= 32);
  const weak = F.forecastMath("ege", many(rng(1, 13), 0, 4), { t: t0 });
  assert.ok(weak.score.mean < 27, "ничего не решает — ниже порога аттестата: " + weak.score.mean); assert.ok(weak.level < 0.1);
  const mid = F.forecastMath("ege", [...many(rng(1, 12), 1, 4), ...many(rng(13, 19), 0, 3)], { t: t0 });
  assert.equal(mid.confidence, "high"); assert.ok(mid.primary.mean > 11 && mid.primary.mean < 15, "часть 1 — да, часть 2 — нет: " + mid.primary.mean);
  assert.ok(mid.score.lo <= mid.score.mean && mid.score.mean <= mid.score.hi);
  const p = (r, n) => r.nums.find((x) => x.n === n).p;
  assert.ok(p(mid, 5) > 0.75 && p(mid, 19) < 0.15);
});

test("прогноз: 3 номера с наибольшим приростом — слабые и «дорогие»", () => {
  // профиль (v149: 19 заданий): часть 1 решена, №18 и №19 (по 4 балла) — нет, №13 (2 балла) — через раз
  const obs = [...many(rng(1, 12), 1, 4), ...many([14, 15, 16, 17], 1, 3), ...many([18, 19], 0, 3), { n: 13, x: 1, w: 1, at: t0 }, { n: 13, x: 0, w: 1, at: t0 }];
  const r = F.forecastMath("ege", obs, { t: t0 });
  assert.deepEqual(r.top.map((x) => x.n).sort(), [13, 18, 19].sort(), JSON.stringify(r.top));
  assert.equal(r.top[0].max, 4); assert.ok(r.top[0].gain > 1.4 && r.top[0].gain <= 1.6, "до +0,4 доли от 4 баллов");
  assert.ok(r.top.every((x) => x.gainScore >= 0));
  // ОГЭ по русскому: сочинение с грамотностью (20 баллов) — самый «дорогой» номер
  const ro = F.forecastMath("roge", [...many(rng(2, 12), 1, 3), { n: 13, x: 0.3, w: 1, at: t0 }], { t: t0 });
  assert.equal(ro.top[0].n, 13); assert.equal(ro.kind, "mark"); assert.ok([2, 3, 4, 5].includes(ro.score.mean));
});

test("прогноз: старые результаты весят меньше (вес вдвое за 60 дней), неизвестные номера — ближе к общему уровню", () => {
  const old = many([5], 0, 4, t0 - 240 * 864e5), fresh = many([5], 1, 4, t0);
  const r = F.forecastMath("ege", [...old, ...fresh], { t: t0 });
  assert.ok(r.nums.find((x) => x.n === 5).p > 0.75, "свежие верные ответы перевешивают старые ошибки");
  const a = F.forecastMath("ege", many(rng(1, 10), 1, 5), { t: t0 }), b = F.forecastMath("ege", many(rng(1, 10), 0, 5), { t: t0 });
  assert.ok(a.nums.find((x) => x.n === 12).p > b.nums.find((x) => x.n === 12).p + 0.3, "№12 без данных: у сильного — выше");
  assert.ok(a.nums.find((x) => x.n === 12).p > a.nums.find((x) => x.n === 19).p, "развёрнутый ответ без данных — ниже краткого");
  assert.throws(() => F.forecastMath("xxx", []), /экзамен/);
});

test("/api/forecast: данные из ДЗ, пробников и банка; ученик видит свой прогноз, репетитор — только своего ученика", async () => {
  const s = await user("student"), t = await user("tutor"), t2 = await user("tutor"), s2 = await user("student");
  await t("POST", "/api/link/request", { code: s.code }); const lk = (await s("GET", "/api/link")).body.links.find((l) => l.status === "pending"); assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200);
  // пусто — «мало данных»
  let r = (await s("GET", "/api/forecast?subj=math")).body;
  assert.equal(r.exam, "ege"); assert.equal(r.confidence, "low"); assert.equal(r.obs, 0); assert.deepEqual(r.exams.map((x) => x.exam), ["ege", "base", "oge"]);
  // ДЗ по ОГЭ: №1–10 верно, №11–15 неверно, сданная работа
  const hid = crypto.randomBytes(8).toString("hex"), at = Date.now();
  db.prepare("INSERT INTO hw(id,tutor_id,student_id,title,exam,created_at,finished_at) VALUES(?,?,?,?,?,?,?)").run(hid, t.id, s.id, "ДЗ", "oge", at, at);
  const ins = db.prepare("INSERT INTO hw_items(id,hw_id,pos,exam,n,text,answer,auto,student_answer,done) VALUES(?,?,?,?,?,?,?,?,?,1)");
  for (let n = 1; n <= 15; n++) for (let j = 0; j < 2; j++) ins.run(crypto.randomBytes(8).toString("hex"), hid, n * 2 + j, "oge", n, "задача", "1", n <= 10 ? "ok" : "bad", n <= 10 ? "1" : "2");
  db.prepare("INSERT INTO help_sessions(user_id,task,day,calls) VALUES(?,?,?,1)").run(s.id, "O20-0001:0", "2026-10-29");
  r = (await s("GET", "/api/forecast?subj=math")).body;
  assert.equal(r.exam, "oge", "выбран экзамен, по которому есть данные"); assert.equal(r.sources.hw, 30); assert.equal(r.sources.help, 1);
  assert.equal(r.kind, "mark"); assert.equal(r.max, 31); assert.ok(r.nums.find((x) => x.n === 3).p > 0.7 && r.nums.find((x) => x.n === 12).p < 0.4);
  assert.equal(r.exams.find((x) => x.exam === "oge").obs, 31);
  const pr = (await s("GET", "/api/forecast?subj=math&exam=ege")).body; assert.equal(pr.exam, "ege"); assert.equal(pr.obs, 0, "по профилю данных нет");
  // репетитор — тот же прогноз по своему ученику
  const tv = await t("GET", `/api/forecast?subj=math&student=${s.id}`); assert.equal(tv.status, 200); assert.equal(tv.body.exam, "oge"); assert.equal(tv.body.primary.mean, r.primary.mean);
  assert.equal((await t2("GET", `/api/forecast?subj=math&student=${s.id}`)).status, 404, "чужой репетитор — нет доступа");
  assert.equal((await s2("GET", `/api/forecast?subj=math&student=${s.id}`)).status, 404, "другой ученик — нет доступа");
  // пробник ОГЭ по русскому: тест №2–12 → данные по русскому
  const v = (await s("POST", "/api/mock/new", { exam: "roge" })).body; await s("POST", `/api/mock/${v.id}/start`); await s("POST", `/api/mock/${v.id}/finish`);
  const ru = (await s("GET", "/api/forecast?subj=rus")).body;
  assert.equal(ru.exam, "roge"); assert.equal(ru.sources.mock, 1); assert.equal(ru.sources.mockItems, 11, "изложение и сочинение не оценены — не учитываются");
  assert.ok(ru.nums.find((x) => x.n === 5).p < 0.5, "пустой бланк — ошибки"); assert.equal(ru.nums.find((x) => x.n === 1).obs, 0);
  const inf = (await s("GET", "/api/forecast?subj=inf")).body; assert.equal(inf.exam, "iege"); assert.equal(inf.confidence, "low");
  assert.equal((await s("GET", "/api/forecast?subj=math&exam=nope")).body.exam, "oge", "неизвестный экзамен — выбор по данным");
});
