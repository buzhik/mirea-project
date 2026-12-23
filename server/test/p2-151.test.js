// v151 (p2): «План на сегодня» (server/src/plan151.js) и «Серия не сгорит» (remindTick → streakTick в server/src/study.js).
// План: пункты из ДЗ, слабых номеров, очереди ошибок и цели дня; сами отмечаются по сегодняшней активности; только свои данные.
// Серия: вечернее напоминание 18–20 по Москве — один раз в день, только при серии ≥ 2 и без занятий сегодня, с учётом настроек.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-p2-151-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "https://myscorly.test", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const S = await import("../src/study.js");
const { sentLog } = await import("../src/mail.js");
const { dayStart } = await import("../src/plan151.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let k = 0;
async function user(role = "student", first = "Артём", last = "Ковалёв") {
  let cookie = ""; const ip = `10.151.${++k}.${k}`;
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const email = `p${k}x${Date.now() % 1e6}@p2-151.ru`;
  assert.equal((await c("POST", "/api/auth/register", { email, password: "password123", consent: true, pd: true, role, firstName: first, lastName: last })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; c.email = email; return c;
}
async function link(T, St) {
  assert.equal((await St("POST", "/api/link/request", { code: T.code, subj: "math" })).status, 200);
  const l = (await T("GET", "/api/link")).body.links.find((x) => x.other.id === St.id && x.status === "pending");
  return T("POST", "/api/link/accept", { id: l.id });
}
const D = 864e5;
const ins = (uid, id, exam, n, ok, t) => db.prepare("INSERT OR REPLACE INTO bank_done(user_id,task_id,exam,n,ok,tries,fails,first_at,last_at,ok_at) VALUES(?,?,?,?,?,?,?,?,?,?)").run(uid, id, exam, n, ok, 1, ok ? 0 : 1, t, t, ok ? t : 0);
const dayN = (uid, t, n = 5) => db.prepare("INSERT INTO study_days(user_id,day,n) VALUES(?,?,?) ON CONFLICT(user_id,day) DO UPDATE SET n=excluded.n").run(uid, S.dayKey(t), n);
const id4 = (n, i) => `E${String(n).padStart(2, "0")}-Z${String(i).padStart(3, "0")}`; // фиктивные коды для засева таблицы напрямую
/** настоящие задания банка номера (для POST /api/bank/mark) */
const real = async (U, n) => ((await U("GET", `/api/bank/list?exam=ege&n=${n}&page=1&per=20`)).body.items || []).filter((x) => !x.block).map((x) => x.id);
const realNow = Date.now;
const at = (t) => { Date.now = () => t; };
const restore = () => { Date.now = realNow; };
/** сегодня в hh:mm по Москве */
const msk = (h, m = 0) => dayStart(realNow()) + h * 3600e3 + m * 60e3;

test("план: пустой ученик — 3 пункта (два номера и цель дня), всё не выполнено", async () => {
  const A = await user();
  const r = await A("GET", "/api/plan/today?subj=math");
  assert.equal(r.status, 200); const p = r.body;
  assert.equal(p.exam, "ege"); assert.equal(p.total, 3); assert.equal(p.done, 0); assert.equal(p.allDone, false);
  assert.deepEqual(p.items.map((x) => x.kind), ["num", "num", "goal"]);
  assert.ok(p.items.every((x) => x.title && x.sub && x.goal > 0 && x.cur === 0 && !x.done));
  assert.equal(p.items[2].goal, 10, "цель дня по умолчанию — 10");
  for (const s of ["rus", "inf"]) { const q = await A("GET", "/api/plan/today?subj=" + s); assert.equal(q.status, 200, s); assert.ok(q.body.total >= 3 && q.body.total <= 5); }
  assert.equal((await A("GET", "/api/plan/today?subj=chem")).status, 400);
});

test("план: ДЗ первым, слабый номер, «Повторить ошибки», цель из онбординга; пункты сами отмечаются", async () => {
  const T = await user("tutor", "Никита", "Якимов"), St = await user(); await link(T, St);
  await St("POST", "/api/study/settings", { exam: "ege", daily: 5 });
  const hw = (await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 1, count: 2 }], title: "Векторы" })).body;
  const old = Date.now() - 3 * D;
  // №8 — слабое место (1 из 5), №1–7 — освоены, остальное не начато
  for (let n = 1; n <= 7; n++) for (let i = 1; i <= 5; i++) ins(St.id, id4(n, i), "ege", n, 1, old);
  for (let i = 1; i <= 5; i++) ins(St.id, id4(8, i), "ege", 8, i === 1 ? 1 : 0, old);
  db.prepare("INSERT INTO review(user_id,subj,exam,task_id,n,src,due,added_at) VALUES(?,?,?,?,?,?,?,?)").run(St.id, "math", "ege", id4(8, 2), 8, "hw", Date.now() - D, old);
  let p = (await St("GET", "/api/plan/today?subj=math")).body;
  assert.deepEqual(p.items.map((x) => x.kind), ["hw", "num", "review", "goal"], "ДЗ первым; с ДЗ и ошибками — один номер");
  assert.equal(p.items[0].hwId, hw.id); assert.match(p.items[0].title, /Векторы/); assert.equal(p.hwOpen, 1);
  assert.equal(p.items[1].n, 8, "самый слабый номер"); assert.equal(p.items[1].exam, "ege"); assert.match(p.items[1].sub, /1 из 5/);
  assert.equal(p.items[2].goal, 1); assert.equal(p.items[3].goal, 5, "цель дня из настроек");
  // решаем №8 в банке: три верных сегодня → пункт выполнен, номер в плане не меняется (слабость — на начало дня)
  const R8 = await real(St, 8); assert.ok(R8.length >= 5);
  for (const id of R8.slice(0, 3)) assert.equal((await St("POST", "/api/bank/mark", { id, exam: "ege", n: 8, ok: true })).status, 200);
  p = (await St("GET", "/api/plan/today?subj=math")).body;
  const num = p.items.find((x) => x.kind === "num");
  assert.equal(num.n, 8); assert.equal(num.cur, 3); assert.equal(num.done, true);
  assert.equal(p.today, 3, "верные решения в банке засчитаны в день (addActivity)");
  // повтор ошибки сегодня, ДЗ сдано сегодня, ещё два верных — цель 5
  db.prepare("UPDATE review SET last=?, due=? WHERE user_id=?").run(Date.now(), Date.now() + 3 * D, St.id);
  db.prepare("UPDATE hw SET started_at=?, finished_at=? WHERE id=?").run(Date.now(), Date.now(), hw.id);
  for (const id of R8.slice(3, 5)) await St("POST", "/api/bank/mark", { id, exam: "ege", n: 8, ok: true });
  p = (await St("GET", "/api/plan/today?subj=math")).body;
  assert.deepEqual(p.items.map((x) => [x.kind, x.done]), [["hw", true], ["num", true], ["review", true], ["goal", true]]);
  assert.equal(p.allDone, true); assert.equal(p.done, 4); assert.equal(p.items[0].sub, "Сдано сегодня");
});

test("план: только свои данные и только для ученика", async () => {
  const A = await user(), B = await user(), T = await user("tutor", "Никита", "Якимов");
  for (let i = 1; i <= 3; i++) ins(B.id, id4(9, i), "ege", 9, 1, Date.now());
  dayN(B.id, Date.now(), 7);
  const a = (await A("GET", "/api/plan/today?subj=math&student=" + B.id)).body;
  assert.equal(a.today, 0); assert.ok(a.items.every((x) => x.cur === 0), "чужие решения не видны, параметр student игнорируется");
  assert.equal((await T("GET", "/api/plan/today?subj=math")).status, 403);
  const anon = await fetch(base + "/api/plan/today?subj=math", { headers: { "x-requested-with": "tutor" } });
  assert.equal(anon.status, 401);
});

test("план: вчерашнее не засчитывается сегодня; номер, начатый сегодня, не вытесняет план", async () => {
  const A = await user();
  const y = dayStart() - 2 * 3600e3; // вчера, 22:00 по Москве
  for (let i = 1; i <= 3; i++) ins(A.id, id4(1, i), "ege", 1, 1, y);
  const p = (await A("GET", "/api/plan/today?subj=math")).body;
  assert.ok(p.items.filter((x) => x.kind === "num").every((x) => x.cur === 0 && !x.done));
  const first = p.items.filter((x) => x.kind === "num").map((x) => x.n);
  for (let i = 1; i <= 4; i++) ins(A.id, id4(12, i), "ege", 12, 0, Date.now()); // сегодня впервые открыт №12 с ошибками
  const q = (await A("GET", "/api/plan/today?subj=math")).body;
  assert.deepEqual(q.items.filter((x) => x.kind === "num").map((x) => x.n), first);
});

// ---------- «Серия не сгорит» ----------
const streakMsgs = (uid) => S.pushLog.filter((x) => x.uid === uid && /сгорит сегодня/.test(x.msg.title));
const streakMails = (email) => sentLog.filter((x) => x.to === email && /сгорит сегодня/.test(x.subject));
const sub = (uid) => { const e = crypto.createECDH("prime256v1"); e.generateKeys(); db.prepare("INSERT INTO push_subs(id,user_id,endpoint,p256dh,auth,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomBytes(8).toString("hex"), uid, "https://push.example.test/" + uid, e.getPublicKey().toString("base64url"), crypto.randomBytes(16).toString("base64url"), Date.now()); };

test("серия: в 18:30 — одно push-напоминание с числом дней, повторно в тот же день — нет", async () => {
  const A = await user(); sub(A.id);
  await A("POST", "/api/study/settings", { notify: { push: true, email: false } });
  const T = msk(18, 30);
  for (let b = 1; b <= 5; b++) dayN(A.id, T - b * D);
  try {
    at(T); await S.remindTick();
    const m = streakMsgs(A.id); assert.equal(m.length, 1, "одно напоминание");
    assert.equal(m[0].msg.title, "Серия 5 дней сгорит сегодня"); assert.match(m[0].msg.body, /Реши одно задание/); assert.equal(m[0].msg.url, "/#/home");
    assert.equal(streakMails(A.email).length, 0, "письма выключены — письма нет");
    at(T + 30 * 60e3); await S.remindTick(); await S.remindTick(true);
    assert.equal(streakMsgs(A.id).length, 1, "не чаще раза в день");
  } finally { restore(); }
});

test("серия: не шлём днём, после 20:00 и ночью (даже при force), при занятиях сегодня, серии < 2 и выключенных напоминаниях", async () => {
  const A = await user(), B = await user(), C = await user(), Dd = await user();
  for (const u of [A, B, C, Dd]) { sub(u.id); await u("POST", "/api/study/settings", { notify: { push: true } }); }
  const T = msk(18, 40);
  for (let b = 1; b <= 3; b++) { dayN(A.id, T - b * D); dayN(B.id, T - b * D); dayN(Dd.id, T - b * D); }
  dayN(C.id, T - D); // серия 1
  dayN(B.id, T, 2); // B уже занимался сегодня
  await Dd("POST", "/api/study/settings", { notify: { push: false, email: false } }); // D отключил всё
  try {
    for (const h of [12, 17, 20, 23]) { at(msk(h, 10)); await S.remindTick(true); }
    at(msk(0, 30) + D); await S.remindTick(true); // после полуночи
    assert.equal(streakMsgs(A.id).length, 0, "вне 18–20 — тишина");
    at(T); await S.remindTick();
    assert.equal(streakMsgs(A.id).length, 1);
    assert.equal(streakMsgs(B.id).length, 0, "сегодня уже решал");
    assert.equal(streakMsgs(C.id).length, 0, "серия 1 день");
    assert.equal(streakMsgs(Dd.id).length, 0, "отписан"); assert.equal(streakMails(Dd.email).length, 0);
  } finally { restore(); }
});

test("серия: без push — письмо (если письма-напоминания включены) со ссылкой на план и отпиской; после отписки — нет", async () => {
  const A = await user(), B = await user();
  const T = msk(19, 0);
  for (let b = 1; b <= 4; b++) { dayN(A.id, T - b * D); dayN(B.id, T - b * D); }
  await A("POST", "/api/study/settings", { notify: { email: true } });
  await B("GET", "/api/study");
  const unsub = db.prepare("SELECT unsub FROM study WHERE user_id=?").get(B.id).unsub;
  assert.equal((await fetch(base + "/api/unsub?t=" + unsub, { method: "POST" })).status, 200);
  try {
    at(T); await S.remindTick();
    const m = streakMails(A.email); assert.equal(m.length, 1);
    assert.equal(m[0].subject, "Серия 4 дня сгорит сегодня — реши одно задание");
    assert.match(m[0].text, /https:\/\/myscorly\.test\/#\/home/); assert.match(m[0].text, /api\/unsub\?t=/);
    assert.equal(streakMails(B.email).length, 0, "отписался по ссылке — письма нет");
  } finally { restore(); }
});

test("серия: верное решение в банке сегодня засчитывается — напоминания нет", async () => {
  const A = await user(); sub(A.id); await A("POST", "/api/study/settings", { notify: { push: true } });
  for (let b = 1; b <= 3; b++) dayN(A.id, Date.now() - b * D);
  const id = (await real(A, 1))[0];
  assert.equal((await A("POST", "/api/bank/mark", { id, exam: "ege", n: 1, ok: true })).status, 200);
  const row = db.prepare("SELECT n FROM study_days WHERE user_id=? AND day=?").get(A.id, S.dayKey());
  assert.ok(row && row.n >= 1, "отметка в банке — день занятий");
  try { at(Math.min(Math.max(realNow(), msk(18, 5)), msk(19, 55))); await S.remindTick(); assert.equal(streakMsgs(A.id).length, 0); } finally { restore(); }
});
