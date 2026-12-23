// v150: достижения ученика — значки за решённые задания, серию дней, освоенные номера и пробники; «новые» отдаются один раз.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-v150a-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "https://v150.test", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { bankAll } = await import("../src/bank/index.js");
const { dayKey } = await import("../src/study.js");
const { BADGES } = await import("../src/achieve.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let k = 0;
async function user(role = "student") {
  let cookie = ""; const ip = `10.151.${++k}.${k}`;
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  assert.equal((await c("POST", "/api/auth/register", { email: `a${k}x${Date.now() % 1e6}@v150.ru`, password: "password123", consent: true, role, firstName: "Петя", lastName: "Значков" })).status, 200);
  c.id = (await c("GET", "/api/me")).body.id; return c;
}
const ids = (L) => L.filter((b) => b.earned).map((b) => b.id).sort();

test("новичок: ни одного значка, ближайшая цель — «Первый шаг»", async () => {
  const S = await user(); const r = (await S("GET", "/api/achievements")).body;
  assert.equal(r.total, BADGES.length); assert.equal(r.earned, 0); assert.deepEqual(r.fresh, []);
  assert.ok(r.badges.every((b) => b.id && b.icon && b.title && b.desc && b.goal > 0 && b.value === 0 && !b.earned));
  for (const g of ["bank", "streak", "master", "mock"]) assert.ok(r.groups[g], g);
  const h = (await S("GET", "/api/achievements/home")).body;
  assert.equal(h.earned, 0); assert.equal(h.next.id, "first"); assert.deepEqual(h.recent, []); assert.match(h.hint, /0 из 1/);
});

test("первое верное решение даёт значок сразу в ответе /api/bank/mark — и только один раз", async () => {
  const S = await user(); const [a, b] = bankAll("ege", 2);
  let r = await S("POST", "/api/bank/mark", { exam: "ege", n: 2, id: a.id, ok: false }); assert.deepEqual(r.body.fresh, []);
  r = await S("POST", "/api/bank/mark", { exam: "ege", n: 2, id: a.id, ok: true });
  assert.deepEqual(r.body.fresh.map((x) => x.id), ["first"]); assert.equal(r.body.fresh[0].earned, true);
  r = await S("POST", "/api/bank/mark", { exam: "ege", n: 2, id: b.id, ok: true }); assert.deepEqual(r.body.fresh, []);
  const h = (await S("GET", "/api/achievements/home")).body;
  assert.equal(h.earned, 1); assert.equal(h.recent[0].id, "first"); assert.deepEqual(h.fresh, []); assert.equal(h.stats.correct, 2);
  assert.ok(h.recent[0].at > 0);
});

test("10 верных, освоенный номер, исправленные ошибки, продуктивный день, два предмета", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const S = await user(); const L = bankAll("oge", 7).slice(0, 12);
  for (const t of L.slice(0, 5)) await S("POST", "/api/bank/mark", { exam: "oge", n: 7, id: t.id, ok: false });
  let last; for (const t of L) last = await S("POST", "/api/bank/mark", { exam: "oge", n: 7, id: t.id, ok: true });
  const r = (await S("GET", "/api/achievements")).body;
  for (const id of ["first", "c10", "m1", "fix5", "day10"]) assert.ok(ids(r.badges).includes(id), id + " не получен: " + ids(r.badges));
  assert.ok(!ids(r.badges).includes("c50"));
  assert.deepEqual(r.stats.mastered, ["ОГЭ №7"]);
  assert.equal(r.badges.find((b) => b.id === "c50").value, 12);
  assert.ok(!ids(r.badges).includes("multi"));
  const ru = bankAll("rege", 4)[0];
  if (ru) { const m = await S("POST", "/api/bank/mark", { exam: "rege", n: 4, id: ru.id, ok: true }); assert.deepEqual(m.body.fresh.map((x) => x.id), ["multi"]); }
  // номер не освоен при низкой точности
  const S2 = await user(); const L2 = bankAll("ege", 4).slice(0, 14);
  for (const t of L2) { await S2("POST", "/api/bank/mark", { exam: "ege", n: 4, id: t.id, ok: false }); }
  for (const t of L2.slice(0, 10)) await S2("POST", "/api/bank/mark", { exam: "ege", n: 4, id: t.id, ok: true });
  assert.ok(!ids((await S2("GET", "/api/achievements")).body.badges).includes("m1"), "10 верных из 14 решённых (71 %) — номер ещё не освоен");
});

test("серия дней 3 и 7 и пробники — из study_days и mocks", async () => {
  const S = await user();
  const ins = db.prepare("INSERT INTO study_days(user_id,day,n) VALUES(?,?,?)");
  for (let i = 0; i < 7; i++) ins.run(S.id, dayKey(Date.now() - i * 864e5), 3);
  db.prepare("INSERT INTO mocks(id,user_id,exam,kim,tasks,created_at,finished_at) VALUES(?,?,?,?,?,?,?)").run("mk" + S.id, S.id, "ege", "1", "[]", Date.now(), Date.now());
  const r = (await S("GET", "/api/achievements/home")).body;
  assert.equal(r.stats.streak, 7); assert.equal(r.stats.mocks, 1);
  assert.deepEqual(r.fresh.map((x) => x.id).sort(), ["mock1", "s3", "s7"]);
  assert.deepEqual((await S("GET", "/api/achievements/home")).body.fresh, [], "новые отдаются один раз");
  // значок остаётся, даже если серия прервалась
  db.prepare("DELETE FROM study_days WHERE user_id=?").run(S.id);
  const a = (await S("GET", "/api/achievements")).body; assert.ok(ids(a.badges).includes("s7")); assert.equal(a.stats.streak, 0);
});

test("достижения — только свои; без входа 401; POST не принимается", async () => {
  const S = await user(), T = await user("tutor");
  await S("POST", "/api/bank/mark", { exam: "ege", n: 1, id: bankAll("ege", 1)[0].id, ok: true });
  assert.equal((await T("GET", "/api/achievements")).body.earned, 0);
  assert.equal((await fetch(base + "/api/achievements", { headers: { "x-requested-with": "tutor" } })).status, 401);
  assert.notEqual((await S("POST", "/api/achievements", {})).status, 200);
});
