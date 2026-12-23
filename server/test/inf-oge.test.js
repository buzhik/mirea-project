// v133: ОГЭ по информатике — экзамен ioge: коды IO, часть 1 (№1–12) с автопроверкой, часть 2 — эксперт (репетитор),
// каталог из content/inf/tasks/oge_*.json (server/src/bank/inf-catalog.json), ДЗ и статистика.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-ioge-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", AI_PER_MINUTE: "1000",
  MAIL_PROVIDER: "log", MAIL_FROM: "Журнал <noreply@example.ru>", ADMIN_EMAIL: "boss@ioge.ru", NEWS_REFRESH_MIN: "0", DEMO_BILLING: "", TASKS_SOURCE: "bank" });
delete process.env.BANK_EXTRA; // настоящий каталог
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { sentLog } = await import("../src/mail.js");
const X = await import("../src/exams.js");
const B = await import("../src/bank/index.js");
const CAT = JSON.parse(fs.readFileSync(new URL("../src/bank/inf-catalog.json", import.meta.url), "utf8"));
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
async function reg(email, role) {
  const c = client(); let me = (await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role })).body;
  if (me.needCode) { const L = [...sentLog].reverse().find((l) => l.to === email && /код/.test(l.subject)); me = (await c("POST", "/api/auth/register/verify", { email, code: L.subject.slice(0, 6) })).body; }
  return { c, me };
}
const grantPro = (email) => db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE email=?").run(Date.now() + 30 * 864e5, email);
const oge = CAT.filter((x) => x.exam === "ioge");

test("ОГЭ информатика: экзамен ioge, коды IO, части", () => {
  assert.equal(X.EXAMS.ioge.subj, "inf"); assert.equal(X.EXAMS.ioge.nums, 16); assert.equal(X.EXAMS.ioge.idp, "IO"); assert.equal(X.EXAMS.ioge.grade, 9);
  assert.deepEqual(X.examsOf("inf"), ["iege", "ioge"]);
  assert.equal(X.examOfId("IO05-0001"), "ioge"); assert.equal(X.examOfId("io16-0003"), "ioge"); assert.equal(X.examOfId("IE05-0001"), "iege", "ЕГЭ не задет");
  assert.equal(X.examOfId("O05-0001"), "oge", "ОГЭ математика не задет");
  assert.ok(X.ID_RX.test("IO12-0009")); assert.ok(!X.ID_RX.test("IX12-0009"));
  for (let n = 1; n <= 12; n++) assert.equal(X.PART1("ioge", n), true, `№${n} — краткий ответ`);
  for (const n of [13, 14, 15, 16]) assert.equal(X.PART1("ioge", n), false, `№${n} — проверяет эксперт`);
  assert.equal(X.EXAM_RU("ioge"), "ОГЭ"); assert.equal(X.subjOf("ioge"), "inf");
});

test("ОГЭ информатика: каталог — все 16 номеров, ≥ 8 задач в №1–12, коды по порядку, ответы", () => {
  for (let n = 1; n <= 16; n++) assert.ok(oge.some((x) => x.n === n), `нет задач №${n}`);
  for (let n = 1; n <= 12; n++) assert.ok(oge.filter((x) => x.n === n).length >= 8, `№${n}: меньше 8 задач`);
  for (const x of oge) {
    assert.match(x.id, /^IO\d\d-\d{4}$/); assert.equal(+x.id.slice(2, 4), x.n); assert.equal(X.examOfId(x.id), "ioge");
    assert.ok(x.text && x.solution, x.id);
    if (x.n === 13 || x.n === 15) assert.equal(x.answer, "", `${x.id}: развёрнутый ответ без ключа`);
    else assert.ok(x.answer, `${x.id}: нет ответа`);
  }
  assert.equal(new Set(oge.map((x) => x.id)).size, oge.length, "коды уникальны");
  assert.equal(B.bankById("IO01-0001").exam, "ioge"); assert.equal(B.bankById("io01-0001").id, "IO01-0001");
  // ответ из ключа засчитывается сравнением информатики, неверный — нет
  for (const x of oge.filter((y) => y.answer)) { assert.ok(X.sameInf(x.answer, x.answer), x.id); assert.ok(X.sameInf(" " + x.answer.toLowerCase() + " ", x.answer), x.id); }
});

test("ОГЭ информатика: sameInf на ответах ОГЭ — слова, ё, два числа, десятичные", () => {
  assert.ok(X.sameInf("ХРУСТ", "ХРУСТ")); assert.ok(X.sameInf("хруст", "ХРУСТ"), "регистр не важен");
  assert.ok(X.sameInf("шестеренка", "Шестерёнка"), "ё = е"); assert.ok(X.sameInf("Ответ: 22112", "22112"));
  assert.ok(!X.sameInf("2 2112", "22112"), "программа исполнителя — без пробелов");
  assert.ok(X.sameInf("1 61,67", "1 61.67"), "№14: два числа, десятичная запятая"); assert.ok(X.sameInf("1; 61.67", "1 61.67"));
  assert.ok(!X.sameInf("61.67 1", "1 61.67"), "порядок ответов важен"); assert.ok(X.sameInf("4 62.5", "4 62.50"), "62,5 = 62,50");
  assert.ok(X.sameInf("ЖГБЕВДА", "ЖГБЕВДА")); assert.ok(!X.sameInf("ЖГБЕВАД", "ЖГБЕВДА"));
});

test("ОГЭ информатика: банк — список номера и поиск по коду IO", async () => {
  const t = await reg("tutor-list@ioge.ru", "tutor"); grantPro("tutor-list@ioge.ru");
  const L = await t.c("GET", "/api/bank/list?exam=ioge&n=3"); assert.equal(L.status, 200, JSON.stringify(L.body));
  assert.ok(L.body.total >= 8 && L.body.items.every((x) => /^IO03-/.test(x.id)), JSON.stringify(L.body).slice(0, 300));
  const q = await t.c("GET", "/api/bank/list?exam=ioge&n=3&q=IO03-0002"); assert.equal(q.status, 200); assert.deepEqual(q.body.items.map((x) => x.id), ["IO03-0002"]);
  assert.deepEqual(B.bankList("ioge", 7, { q: "io07-00" }).items.length > 0, true, "поиск по началу кода");
});

test("ОГЭ информатика: ДЗ — автопроверка части 1, часть 2 у репетитора, статистика ioge", async () => {
  const t = await reg("tutor@ioge.ru", "tutor"), s = await reg("stu@ioge.ru", "student"); grantPro("tutor@ioge.ru");
  assert.equal((await t.c("POST", "/api/link/request", { code: s.me.code, subj: "inf" })).status, 200); // v137: ученик — в кабинете предмета
  const lk = (await s.c("GET", "/api/link")).body.links[0]; assert.equal((await s.c("POST", "/api/link/accept", { id: lk.id })).status, 200);
  const k1 = oge.find((x) => x.n === 1), k10 = oge.find((x) => x.n === 10), k14 = oge.find((x) => x.n === 14), k15 = oge.find((x) => x.n === 15), k16 = oge.find((x) => x.n === 16);
  const hw = await t.c("POST", "/api/hw", { student_id: s.me.id, exam: "ioge", ids: [k1.id, k10.id, k14.id, k15.id, k16.id], pick: [{ n: 3, count: 2 }] });
  assert.equal(hw.status, 200, JSON.stringify(hw.body)); assert.equal(hw.body.exam, "ioge"); assert.equal(hw.body.items.length, 7);
  assert.ok(hw.body.items.every((i) => i.exam === "ioge"), "все задания — ОГЭ информатика");
  const part1 = (n) => hw.body.items.find((i) => i.n === n).part1;
  assert.equal(part1(1), true); assert.equal(part1(10), true); assert.equal(part1(14), false); assert.equal(part1(15), false); assert.equal(part1(16), false);
  assert.match(hw.body.title, /^ОГЭ: №1, №3, №10, №14, №15, №16/);
  assert.equal((await s.c("POST", `/api/hw/${hw.body.id}/work/start`)).status, 200);
  const h = (await s.c("GET", "/api/hw/" + hw.body.id)).body, by = (id) => h.items.find((i) => i.taskId === id);
  await s.c("POST", `/api/hw/${h.id}/item/${by(k1.id).id}`, { answer: k1.answer.toLowerCase() });
  await s.c("POST", `/api/hw/${h.id}/item/${by(k10.id).id}`, { answer: String(+k10.answer + 1) });
  await s.c("POST", `/api/hw/${h.id}/item/${by(k16.id).id}`, { answer: k16.answer });
  const fin = (await s.c("POST", `/api/hw/${h.id}/work/finish`)).body, auto = (id) => fin.items.find((i) => i.taskId === id).auto;
  assert.equal(auto(k1.id), "ok", "№1 — верно, регистр не важен"); assert.equal(auto(k10.id), "bad", "№10 — неверно");
  assert.equal(auto(k15.id), "", "№15 (Робот) не проверяется автоматически");
  const st = (await t.c("GET", "/api/hw/stats?student=" + s.me.id)).body;
  assert.ok(Array.isArray(st.ioge) && st.ioge.some((x) => x.n === 10 && x.bad === 1), JSON.stringify(st.ioge));
  assert.ok(Array.isArray(st.iege) && st.iege.length === 0, "ЕГЭ информатика не задета");
});
