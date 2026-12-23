// v141: «Ещё больше заданий» по математике — ОГЭ №1–5 (новые сюжеты), №24, №25, ЕГЭ база №2, 7, 8, 9.
// Каталог: объёмы, форма блоков, ответы засчитываются проверкой ДЗ; новые блоки работают в ДЗ, генераторе и «Варианте на доску».
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-m141-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", DEMO_BILLING: "", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { bankAnswer, bankList } = await import("../src/bank/index.js");
const { sameAnswer } = await import("../src/hw.js");
const CAT = JSON.parse(fs.readFileSync(new URL("../src/bank/catalog.json", import.meta.url), "utf8"));
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const of = (e, n) => CAT.filter((x) => x.exam === e && x.n === n);
const NEW = (e, n, from) => of(e, n).filter((x) => /-\d{4}$/.test(x.id) && +x.id.slice(-4) >= from && !(e === "oge" && n === 1 && +x.id.slice(-4) > 182)); // v144: O01-0183… — в math144.test.js

test("v141: объёмы номеров и новые сюжеты ОГЭ 1–5", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const want = { "oge:1": 250, "oge:24": 200, "oge:25": 250, "base:2": 300, "base:7": 300, "base:8": 300, "base:9": 300 };
  for (const [k, v] of Object.entries(want)) { const [e, n] = k.split(":"); assert.ok(of(e, +n).length >= v, `${k}: ${of(e, +n).length}`); }
  const blocks = NEW("oge", 1, 33); assert.equal(blocks.length, 150);
  const names = new Set(blocks.map((b) => b.tyName)); assert.ok(names.size >= 10, [...names].join(", "));
  for (let ty = 9; ty <= 18; ty++) assert.ok(blocks.filter((b) => b.ty === ty).length >= 15, "тип " + ty);
  for (const b of blocks) {
    assert.ok(b.block.context.length > 100 && Array.isArray(b.block.fig) && b.block.fig.length, b.id);
    assert.deepEqual(b.block.tasks.map((t) => t.n), [1, 2, 3, 4, 5], b.id);
    for (const t of b.block.tasks) { assert.match(t.answer, /^-?\d+(,\d+)?$/, `${b.id} №${t.n}`); assert.ok(t.solution.endsWith("Ответ: " + t.answer), b.id); assert.ok(sameAnswer(t.answer.replace(",", "."), t.answer, { exam: "oge" }), b.id); assert.ok(!/undefined|NaN|\[object/.test(t.text + t.solution + b.block.context), b.id); }
  }
});

test("v141: №24 — доказательства с чертежами, №25 — ответ, решение и чертёж", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const p24 = NEW("oge", 24, 13); assert.equal(p24.length, 135);
  for (const x of p24) { assert.equal(x.answer, "доказательство"); assert.equal(x.fig.type, "plane", x.id); assert.match(x.text, /Докажите/, x.id); assert.ok(x.solution.split("\n").length >= 3, x.id); }
  assert.equal(new Set(p24.map((x) => x.text)).size, p24.length, "условия №24 не повторяются");
  const p25 = NEW("oge", 25, 1); assert.equal(p25.length, 100);
  for (const x of p25) { assert.ok(x.answer && x.fig && x.fig.type === "plane", x.id); assert.ok(x.solution.endsWith("Ответ: " + x.answer), x.id); }
  assert.equal(new Set(p25.map((x) => x.text)).size, p25.length);
});

test("v141: база №2, 7, 8, 9 — новые подтипы, ответы засчитываются", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const plus = { 2: [31, 170], 7: [1, 125], 8: [26, 142], 9: [21, 142] };
  for (const [n, [from, cnt]] of Object.entries(plus)) {
    const L = NEW("base", +n, from); assert.equal(L.length, cnt, "№" + n);
    for (const x of L) { assert.ok(sameAnswer(x.answer, x.answer, { exam: "base" }), x.id); assert.ok(x.solution.endsWith("Ответ: " + x.answer), x.id); }
    const keys = new Set(L.map((x) => x.text + JSON.stringify(x.fig || ""))); assert.equal(keys.size, L.length, "повторы в №" + n);
  }
  assert.ok(new Set(NEW("base", 7, 1).map((x) => x.ty)).size >= 6);
  assert.ok(new Set(NEW("base", 9, 21).map((x) => x.ty)).size >= 6);
  // фильтр по типу в банке показывает новые подтипы; v144: придуманные сюжеты ОГЭ 1–5 (тип 12 «Стадион» и др.) скрыты, «Электроэнергия» (тип 10) осталась
  assert.equal(bankList("oge", 1, { ty: "12", per: 50 }).total, 0);
  assert.ok(bankList("oge", 1, { ty: "10", per: 50 }).items.every((x) => x.block && x.tyName === "Электроэнергия"));
});

let ipN = 1;
async function user(role, email) {
  let cookie = ""; const ip = `10.41.${ipN}.${ipN++}`;
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip, "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: (r.headers.get("content-type") || "").includes("json") ? await r.json() : await r.text() };
  };
  assert.equal((await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}

test("v141: новые блоки ОГЭ 1–5 — в ДЗ (5 заданий с общим сюжетом), в генераторе и в «Варианте на доску»", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const t = await user("tutor", "t@m141.ru"), s = await user("student", "s@m141.ru");
  db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE email=?").run(Date.now() + 30 * 864e5, "t@m141.ru");
  assert.equal((await t("POST", "/api/link/request", { code: s.code })).status, 200);
  const lk = (await s("GET", "/api/link")).body.links[0]; assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200);
  const blocks = NEW("oge", 1, 33).filter((b) => !b.hidden); const pick = blocks.filter((b) => b.ty === 10).slice(0, 3); // v144: остальные сюжеты v141 скрыты
  const hw = await t("POST", "/api/hw", { student_id: s.id, exam: "oge", ids: [...pick.map((b) => b.id), NEW("oge", 24, 13)[0].id, NEW("oge", 25, 1)[0].id] });
  assert.equal(hw.status, 200, JSON.stringify(hw.body));
  const db1 = db.prepare("SELECT * FROM hw_items WHERE hw_id=?").all(hw.body.id || hw.body.hw?.id);
  assert.equal(db1.length, 17); assert.equal(db1.filter((i) => i.grp).length, 15); assert.ok(db1.filter((i) => i.grp).every((i) => i.ctx && i.cfig));
  // генератор: запрос «практико-ориентированный блок ОГЭ» отдаёт блок из каталога
  let gotNew = false; for (let k = 0; k < 40 && !gotNew; k++) { const b = bankAnswer("Ты составитель КИМ ОГЭ. Составь практико-ориентированный блок ОГЭ — задания 1–5", 777); assert.ok(b && b.tasks.length === 5 && b.context); gotNew = CAT.some((x) => x.exam === "oge" && x.n === 1 && +x.id.slice(-4) >= 33 && !x.hidden && x.block && x.block.context === b.context); }
  assert.ok(gotNew, "генератор выдаёт и новые сюжеты");
  // «Вариант на доску»: блок и задания №24, №25
  const v = await t("POST", "/api/board/variant", { exam: "oge", nums: [{ n: 1, k: 3 }, { n: 24, k: 2 }, { n: 25, k: 2 }] });
  assert.equal(v.status, 200, JSON.stringify(v.body));
  assert.ok(v.body.tasks.some((x) => x.block && x.block.tasks.length === 5)); assert.ok(v.body.tasks.filter((x) => x.n === 24 || x.n === 25).length >= 4);
});
