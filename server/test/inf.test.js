// v129: информатика — экзамен iege (КЕГЭ): коды IE, проверка ответов из двух чисел, ДЗ с автопроверкой, статистика.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-inf-"));
const T = (id, n, text, answer) => ({ id, exam: "iege", n, ty: 1, tyName: "тест", text, answer, solution: "print(42)\nОтвет: " + answer, src: "own" });
const FIG = { type: "isvg", svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" role="img"><title>Схема дорог: граф</title><circle cx="40" cy="40" r="15"/></svg>' };
const EXTRA = [T("IE05-0001", 5, "Сколько будет 2+2?", "4"), T("IE26-0001", 26, "Два числа: 12 и 34.", "12 34"), T("IE27-0001", 27, "Два числа: 5 и 6.", "5 6"), T("IE14-0001", 14, "Слово?", "ABC"),
  { ...T("IE01-0001", 1, "На рисунке схема дорог изображена в виде графа.", "15"), fig: FIG }];
const extra = path.join(dir, "extra.json"); fs.writeFileSync(extra, JSON.stringify(EXTRA));
Object.assign(process.env, { DATA_DIR: dir, BANK_EXTRA: extra, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", AI_PER_MINUTE: "1000",
  MAIL_PROVIDER: "log", MAIL_FROM: "Журнал <noreply@example.ru>", ADMIN_EMAIL: "boss@inf.ru", NEWS_REFRESH_MIN: "0", DEMO_BILLING: "", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { sentLog } = await import("../src/mail.js");
const X = await import("../src/exams.js");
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

test("информатика: список экзаменов, коды заданий и сравнение ответов", () => {
  assert.equal(X.examOfId("IE05-0001"), "iege"); assert.equal(X.subjOf("iege"), "inf"); assert.ok(X.ID_RX.test("IE27-0012"));
  assert.equal(X.PART1("iege", 27), true, "все 27 номеров — краткий ответ");
  assert.ok(X.sameInf("12 34", "12 34")); assert.ok(X.sameInf("12,34", "12 34"), "запятая как разделитель"); assert.ok(X.sameInf("  12   34 ", "12 34"));
  assert.ok(!X.sameInf("34 12", "12 34"), "порядок чисел важен"); assert.ok(!X.sameInf("1234", "12 34"), "склеивать числа нельзя");
  assert.ok(X.sameInf("3,5", "3.5")); assert.ok(X.sameInf("Ответ: abc", "ABC")); assert.ok(!X.sameInf("", "0"));
});

test("информатика: ДЗ из банка — автопроверка, два числа в №26/27, статистика", async () => {
  const t = await reg("tutor@inf.ru", "tutor"), s = await reg("stu@inf.ru", "student"); grantPro("tutor@inf.ru");
  assert.equal((await t.c("POST", "/api/link/request", { code: s.me.code, subj: "inf" })).status, 200); // v137: ученик — в кабинете предмета
  const lk = (await s.c("GET", "/api/link")).body.links[0]; assert.equal((await s.c("POST", "/api/link/accept", { id: lk.id })).status, 200);
  const hw = await t.c("POST", "/api/hw", { student_id: s.me.id, exam: "iege", ids: ["IE05-0001", "IE26-0001", "IE27-0001", "IE14-0001"] });
  assert.equal(hw.status, 200, JSON.stringify(hw.body)); assert.equal(hw.body.exam, "iege"); assert.equal(hw.body.items.length, 4);
  assert.ok(hw.body.items.every((i) => i.part1), "всё проверяется автоматически");
  assert.equal((await s.c("POST", `/api/hw/${hw.body.id}/work/start`)).status, 200);
  const h = (await s.c("GET", "/api/hw/" + hw.body.id)).body, by = (id) => h.items.find((i) => i.taskId === id);
  await s.c("POST", `/api/hw/${h.id}/item/${by("IE05-0001").id}`, { answer: "4" });
  await s.c("POST", `/api/hw/${h.id}/item/${by("IE26-0001").id}`, { answer: "12, 34" });
  await s.c("POST", `/api/hw/${h.id}/item/${by("IE27-0001").id}`, { answer: "6 5" });
  await s.c("POST", `/api/hw/${h.id}/item/${by("IE14-0001").id}`, { answer: "abc" });
  const fin = (await s.c("POST", `/api/hw/${h.id}/work/finish`)).body, auto = (id) => fin.items.find((i) => i.taskId === id).auto;
  assert.equal(auto("IE05-0001"), "ok"); assert.equal(auto("IE26-0001"), "ok", "два числа через запятую"); assert.equal(auto("IE27-0001"), "bad", "числа в другом порядке");
  assert.equal(auto("IE14-0001"), "ok", "регистр не важен");
  const st = (await t.c("GET", "/api/hw/stats?student=" + s.me.id)).body; assert.ok(Array.isArray(st.iege) && st.iege.some((x) => x.n === 5), JSON.stringify(st));
  assert.ok(st.weak.some((x) => x.exam === "iege" && x.n === 27), "v133: слабые места учитывают информатику: " + JSON.stringify(st.weak));
  const bank = await t.c("GET", "/api/bank/list?exam=iege&n=26"); assert.equal(bank.status, 200);
  // v133: рисунок к условию (№1 — граф) доходит до банка и ДЗ как { type: "isvg", svg }
  const b1 = (await t.c("GET", "/api/bank/list?exam=iege&n=1")).body, it1 = (b1.items || []).find((x) => x.id === "IE01-0001");
  assert.deepEqual(it1 && it1.fig, FIG, "в банке у №1 нет рисунка: " + JSON.stringify(b1).slice(0, 200));
  const hw2 = await t.c("POST", "/api/hw", { student_id: s.me.id, exam: "iege", ids: ["IE01-0001"] });
  assert.equal(hw2.status, 200, JSON.stringify(hw2.body));
  const h2 = (await s.c("GET", "/api/hw/" + hw2.body.id)).body; assert.deepEqual(h2.items[0].fig, FIG, "в ДЗ у ученика рисунок №1 сохраняется");
});

test("информатика: рисунки в каталоге — №1 у всех задач (граф), SVG чистый", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const C = JSON.parse(fs.readFileSync(new URL("../src/bank/inf-catalog.json", import.meta.url), "utf8"));
  const one = C.filter((x) => x.n === 1 && x.exam === "iege"); assert.ok(one.length >= 10);
  for (const x of C.filter((x) => x.fig)) for (const f of [].concat(x.fig)) {
    assert.equal(f.type, "isvg", x.id); assert.match(f.svg, /^<svg[\s>][\s\S]*<\/svg>$/, x.id); assert.match(f.svg, /<title>[^<]+<\/title>/, x.id + ": нет <title>");
    assert.ok(!/<script|<foreignObject|\son[a-z]+\s*=|javascript:/i.test(f.svg), x.id + ": в SVG скрипт"); assert.ok(!/^<svg[^>]*\swidth=/.test(f.svg), x.id + ": фиксированная ширина");
    assert.ok(!/(stroke|fill)="#/.test(f.svg), x.id + ": цвет не через currentColor"); assert.ok(f.svg.length < 20000, x.id + ": слишком большой SVG");
  }
  assert.ok(one.every((x) => x.fig && /<circle/.test(x.fig.svg) && /<line/.test(x.fig.svg)), "у каждой задачи №1 — рисунок графа");
});
