// v151 p1: «Карта подготовки» в отчёте для родителей, рейтинг недели среди друзей, прогресс пробника между попытками.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-p1151-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { bankById } = await import("../src/bank/index.js");
const { weekStart } = await import("../src/friends.js");
const { prepOf } = await import("../src/parent.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let n = 0;
async function user(role, first, last) {
  let cookie = "";
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || ""; return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text() };
  };
  const email = `u${++n}x${Date.now() % 1e6}@p1151.ru`;
  const r = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: first, lastName: last });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; c.email = email; return c;
}
const anon = async (p) => { const r = await fetch(base + p); return { status: r.status, body: await r.text(), headers: r.headers }; };
const friends = async (A, B) => { assert.equal((await A("POST", "/api/friends/request", { code: B.code })).status, 200); const fr = (await B("GET", "/api/friends")).body.incoming[0]; assert.equal((await B("POST", "/api/friends/accept", { id: fr.id })).status, 200); };
const ans = (id) => String(bankById(id).answer).split(/\s+или\s+/)[0].replace(/\$/g, "");
async function mock(S, rightNums) {
  const m = (await S("POST", "/api/mock/new", { exam: "ege" })).body; assert.ok(m.id, JSON.stringify(m));
  assert.equal((await S("POST", `/api/mock/${m.id}/start`)).status, 200);
  const ids = JSON.parse(db.prepare("SELECT tasks FROM mocks WHERE id=?").get(m.id).tasks), b1 = {};
  // неверный ответ — заведомо не ответ задания («0» бывает верным, например в №8 по графику производной)
  for (const t of ids) if (t.n <= 12) b1[t.n] = rightNums.includes(t.n) ? ans(t.id) : "-98765,4321";
  assert.equal((await S("POST", `/api/mock/${m.id}/save`, { b1 })).status, 200);
  return (await S("POST", `/api/mock/${m.id}/finish`)).body;
}

test("рейтинг недели: только друзья-ученики и я, задания с понедельника, места и отставание от лидера", async () => {
  const A = await user("student", "Аня", "Первая"), B = await user("student", "Боря", "Второй"), C = await user("student", "Вика", "Третья"), T = await user("tutor", "Тарас", "Учитель"), X = await user("student", "Чужой", "Человек");
  await friends(A, B); await friends(A, C); await friends(A, T);
  await A("POST", "/api/study/act", { n: 12 }); await B("POST", "/api/study/act", { n: 30 }); await C("POST", "/api/study/act", { n: 5 }); await X("POST", "/api/study/act", { n: 50 });
  // прошлая неделя не считается
  const old = new Date(Date.parse(weekStart() + "T12:00:00Z") - 3 * 864e5).toISOString().slice(0, 10);
  db.prepare("INSERT INTO study_days(user_id,day,n) VALUES(?,?,?)").run(C.id, old, 100);
  const r = await A("GET", "/api/friends/week"); assert.equal(r.status, 200);
  const w = r.body; assert.equal(w.from, weekStart()); assert.equal(w.friends, 3);
  assert.deepEqual(w.items.map((x) => [x.name, x.n, x.place]), [["Боря Второй", 30, 1], ["Вы", 12, 2], ["Вика Третья", 5, 3]], "репетитор и не-друзья не попадают, прошлая неделя не считается");
  assert.deepEqual(w.me, { place: 2, n: 12, of: 3, toLead: 19 });
  assert.ok(!JSON.stringify(w).includes("@"), "почт нет");
  const solo = (await X("GET", "/api/friends/week")).body; assert.equal(solo.friends, 0); assert.equal(solo.items.length, 1); assert.equal(solo.me.place, 1);
  assert.equal((await anon("/api/friends/week")).status, 401);
});

test("прогресс пробника: попытки по порядку, сравнение по номерам с прошлой, чужой — 404, несданный — 400", async () => {
  const S = await user("student", "Петя", "Пробников"), O = await user("student", "Оля", "Чужая");
  const m1 = await mock(S, [1, 2, 3]);
  const first = (await S("GET", `/api/mock/${m1.id}/progress`)).body; assert.equal(first.attempts.length, 1); assert.equal(first.prev, null); assert.deepEqual(first.nums, []);
  const m2 = await mock(S, [1, 2, 3, 4, 5, 6]);
  const p = await S("GET", `/api/mock/${m2.id}/progress`); assert.equal(p.status, 200, JSON.stringify(p.body));
  const d = p.body; assert.equal(d.exam, "ege"); assert.deepEqual(d.attempts.map((a) => a.id), [m1.id, m2.id]); assert.ok(d.attempts[1].cur && !d.attempts[0].cur);
  assert.deepEqual(d.better, [4, 5, 6]); assert.deepEqual(d.worse, []); assert.equal(d.deltaPrimary, 3); assert.equal(d.deltaTest, m2.result.test - m1.result.test);
  assert.equal(d.nums.find((x) => x.n === 4).delta, 1); assert.equal(d.nums.find((x) => x.n === 1).delta, 0);
  assert.ok(!d.nums.some((x) => x.n === 13), "вторая часть без самопроверки не сравнивается");
  // у первой попытки предыдущей нет
  assert.equal((await S("GET", `/api/mock/${m1.id}/progress`)).body.prev, null);
  assert.equal((await O("GET", `/api/mock/${m2.id}/progress`)).status, 404, "чужой пробник");
  const open = (await O("POST", "/api/mock/new", { exam: "ege" })).body; assert.equal((await O("GET", `/api/mock/${open.id}/progress`)).status, 400);
});

test("«Карта подготовки» в отчёте родителю: по номерам из ДЗ, пробников и банка; выключается; без bank_done — тоже работает", async () => {
  const T = await user("tutor", "Анна", "Картова"), S = await user("student", "Миша", "Готовый");
  assert.equal((await T("POST", "/api/link/request", { code: S.code })).status, 200);
  const L = (await S("GET", "/api/link")).body.links; assert.equal((await S("POST", "/api/link/accept", { id: L[0].id })).status, 200);
  // ДЗ: №1 — 3 верных, №2 — ошибка
  const hw = await T("POST", "/api/hw", { student_id: S.id, exam: "ege", pick: [{ n: 1, count: 3 }, { n: 2, count: 1 }] }); assert.equal(hw.status, 200, JSON.stringify(hw.body));
  const full = (await T("GET", "/api/hw/" + hw.body.id)).body; await S("POST", `/api/hw/${hw.body.id}/work/start`);
  for (const it of full.items) await S("POST", `/api/hw/${hw.body.id}/item/${it.id}`, { answer: it.n === 1 ? it.answer : "-99999" });
  await S("POST", `/api/hw/${hw.body.id}/work/finish`);
  await mock(S, [3]);
  const P = prepOf(T.id, S.id, "ege"); assert.equal(P.items.length, 19);
  const at = (k) => P.items.find((x) => x.n === k);
  assert.equal(at(1).pct, 75, "№1: 3 из 3 в ДЗ и ошибка в пробнике"); assert.equal(at(1).lvl, 2); assert.equal(at(1).total, 4);
  assert.equal(at(2).lvl, 1); assert.equal(at(3).pct, 100); assert.equal(at(3).lvl, 2, "одна попытка — ещё не «готов»");
  assert.equal(at(19).lvl, 0, "№19 без самопроверки не считается"); assert.equal(at(19).pct, null); assert.equal(P.ready, 0);
  const c = await T("POST", "/api/parent/link", { student: S.id }); assert.equal(c.status, 200); assert.equal(c.body.report.sections.prep, 1, "по умолчанию включено");
  const tok = c.body.url.split("/r/")[1], r = await anon("/r/" + tok); assert.equal(r.status, 200);
  assert.match(r.body, /Карта подготовки/); assert.match(r.body, /class="card prep151"/); assert.match(r.body, /href="\/css\/parent151\.css"/);
  assert.match(r.body, /pp-t pp-l2/); assert.match(r.body, /pp-t pp-l1/); assert.match(r.body, /pp-t pp-l0/); assert.match(r.body, /Часть 2 — развёрнутый ответ/);
  assert.ok(!/style="/.test(r.body.split('class="card prep151"')[1].split("</section>")[0]), "без встроенных стилей (CSP отчёта)");
  assert.ok(!/<script/i.test(r.body));
  // выключили — раздела нет
  assert.equal((await T("POST", "/api/parent/" + c.body.report.id, { sections: { prep: false } })).status, 200);
  assert.ok(!/Карта подготовки/.test((await anon("/r/" + tok)).body));
  // таблица банка (прогресс банка, v151) учитывается, если она есть; если её нет — карта всё равно строится
  let hasBank = true; try { db.prepare("SELECT 1 FROM bank_done LIMIT 1").get(); } catch { hasBank = false; }
  if (hasBank) {
    const t = Date.now(); for (let k = 0; k < 3; k++) db.prepare("INSERT INTO bank_done(user_id,task_id,exam,n,ok,tries,fails,first_at,last_at,ok_at) VALUES(?,?,?,?,1,1,0,?,?,?)").run(S.id, "E13-T" + k, "ege", 13, t, t, t);
    assert.equal(prepOf(T.id, S.id, "ege").items.find((x) => x.n === 13).lvl, 3, "№13 — 3 верных в банке");
  } else assert.equal(prepOf(T.id, S.id, "ege").items.find((x) => x.n === 13).lvl, 0);
  assert.equal(prepOf(T.id, "", "ege"), null); assert.equal(prepOf(T.id, S.id, "xxx"), null);
});
