// v133: «Решение с ИИ» по информатике — POST /api/solve { subject: "inf", level: "iege" | "ioge" }:
// тот же тариф и лимиты, что у математики (решение — «Максимум»/«Ультима», вопрос — лимит помощника),
// ответ модели — markdown с кодом на Python; сервер вытаскивает номер задания и строку «Ответ: …».
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-infai-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", AI_PER_MINUTE: "1000", AI_CONCURRENT: "50",
  MAIL_PROVIDER: "log", MAIL_FROM: "Журнал <noreply@example.ru>", ADMIN_EMAIL: "boss@infai.ru", NEWS_REFRESH_MIN: "0", DEMO_BILLING: "", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { sentLog } = await import("../src/mail.js");
const { extendPlan } = await import("../src/plans.js");
const I = await import("../src/solve-inf.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let ipN = 1;
function client() {
  let cookie = ""; const ip = `10.11.${ipN}.${ipN++}`;
  return async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    let b; if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: (r.headers.get("content-type") || "").includes("json") ? await r.json() : await r.text() };
  };
}
async function reg(email, role = "student") {
  const c = client(); let me = (await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role })).body;
  if (me.needCode) { const L = [...sentLog].reverse().find((l) => l.to === email && /код/.test(l.subject)); me = (await c("POST", "/api/auth/register/verify", { email, code: L.subject.slice(0, 6) })).body; }
  return { c, id: db.prepare("SELECT id FROM users WHERE email=?").get(email).id };
}
const TASK = "Значение выражения 4**2025 + 2**2030 - 16 записали в двоичной системе счисления. Сколько единиц в этой записи?";

test("parseInf: номер и экзамен из заголовка, ответ — последняя строка вне кода, обёртка ```markdown снимается", () => {
  const v = I.parseInf("```markdown\n**Задание:** КЕГЭ № 24 — обработка строки\n## Решение\n1. Читаем файл.\n```python\ns = open('24.txt').read()\nprint('Ответ: 0')  # не итог\n```\n## Ответ\n**Ответ:** 17.\n```", "ioge");
  assert.equal(v.exam, "iege"); assert.equal(v.n, 24); assert.equal(v.topic, "обработка строки"); assert.equal(v.answer, "17");
  assert.match(v.md, /```python\ns = open\('24\.txt'\)/); assert.doesNotMatch(v.md, /Задание:|\*\*Ответ/); assert.doesNotMatch(v.md, /## Ответ\s*$/);
  assert.match(v.code, /open\('24\.txt'\)/);
  const o = I.parseInf("Задание: ОГЭ №10 — системы счисления\nРешение…\nОтвет: 35", "iege"); assert.equal(o.exam, "ioge"); assert.equal(o.n, 10);
  const bad = I.parseInf("Задание: КЕГЭ №99 — что-то\nтекст\nОтвет: 1", "ioge"); assert.equal(bad.n, 0, "номер вне спецификации не берём"); assert.equal(bad.exam, "ioge");
  const noAns = I.parseInf("Задание: КЕГЭ №27 — кластеры\nКод читает файл 27.txt, ответ получится после запуска.", "iege"); assert.equal(noAns.answer, ""); assert.equal(noAns.n, 27);
  assert.equal(I.parseInf("Не информатика", "iege"), null);
  // запрос к модели требует номер, рассуждение, код на Python и ответ отдельной строкой
  const p = I.infSolvePrompt(TASK, "ioge");
  assert.match(p, /номер задания/); assert.match(p, /Python/); assert.match(p, /ОТДЕЛЬНОЙ последней строкой: «Ответ: …»/); assert.match(p, /выбирай ОГЭ/); assert.match(p, /НЕ в JSON/);
  assert.ok(p.includes(TASK));
});

test("v133: информатика — решение с ИИ через mock: тариф, лимиты, markdown с кодом, вопрос по разбору", async () => {
  const { c, id } = await reg("infai@s.ru");
  // Старт и Pro — нейросеть закрыта (как у математики), даже прямым запросом
  for (const t of ["free", "pro"]) {
    if (t !== "free") extendPlan(id, 31, t);
    for (const a of ["solve", "ask"]) { const r = await c("POST", "/api/solve", { action: a, subject: "inf", level: "iege", text: TASK, q: "почему?" }); assert.equal(r.status, 402, t + " " + a); assert.equal(r.body.code, "plan_required"); }
  }
  extendPlan(id, 0, "max");
  // у информатики нет поиска в банке и аналогов — только решение и вопрос
  for (const a of ["more", "like"]) assert.equal((await c("POST", "/api/solve", { action: a, subject: "inf", level: "iege", text: TASK })).status, 400, a);
  assert.equal((await c("POST", "/api/solve", { action: "solve", subject: "inf", level: "iege", text: "x" })).status, 400);
  const s = await c("POST", "/api/solve", { action: "solve", subject: "inf", level: "iege", text: TASK });
  assert.equal(s.status, 200); const v = s.body.value;
  assert.equal(v.inf, true); assert.equal(v.exam, "iege"); assert.equal(v.n, 14); assert.equal(v.label, "КЕГЭ · №14"); assert.equal(v.answer, "4");
  assert.match(v.md, /```python[\s\S]*bin\(n\)\[2:\][\s\S]*```/, "код на Python — блоком");
  assert.match(v.md, /\| 2\^5 \|/, "таблица в markdown"); assert.doesNotMatch(v.md, /^Ответ:/m, "ответ вынесен отдельно");
  assert.equal(s.body.left.solve, 99, "решение тратит лимит solve");
  // ОГЭ: экзамен из выбора ученика
  const o = (await c("POST", "/api/solve", { action: "solve", subject: "inf", level: "ioge", text: TASK })).body.value;
  assert.equal(o.exam, "ioge"); assert.equal(o.label, "ОГЭ · №10");
  // длинное условие (таблица КЕГЭ) не обрезается до 3000 символов
  const long = TASK + "\n" + "| 1 | 2 | 3 |\n".repeat(300);
  assert.equal((await c("POST", "/api/solve", { action: "solve", subject: "inf", level: "iege", text: long })).status, 200);
  // вопрос по разбору: ответ с кодом, лимит решений не тратится
  const q = await c("POST", "/api/solve", { action: "ask", subject: "inf", level: "iege", text: TASK, solution: v.md, q: "Зачем [2:]?" });
  assert.equal(q.status, 200); assert.match(q.body.value.reply, /```python\n/); assert.match(q.body.value.reply, /0b/);
  assert.equal((await c("POST", "/api/solve", { action: "ask", subject: "inf", level: "iege", text: TASK, q: "" })).status, 400);
  const me = (await c("GET", "/api/me")).body;
  assert.equal(me.usage.solve, 3, "три решения"); assert.equal(me.gen.day, 3, "решения — генерации"); assert.equal(me.help.used, 1, "вопрос — из лимита помощника");
  // лимит исчерпан — 402, как у математики
  db.prepare("UPDATE usage SET n=? WHERE user_id=? AND kind='solve'").run(10_000, id);
  const over = await c("POST", "/api/solve", { action: "solve", subject: "inf", level: "iege", text: TASK });
  assert.equal(over.status, 402); assert.equal(over.body.code, "quota_exceeded");
});
