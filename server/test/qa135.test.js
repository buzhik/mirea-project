// v135: регрессии технического QA — кривые тела запросов, ключи вида «constructor», «Решение с ИИ» на тексте
// задачи по информатике, целостность каталогов (собственный ответ засчитывается, формулы без склеенных команд).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-qa135-"));
process.env.DATA_DIR = dir;
process.env.AI_PROVIDER = "mock";
process.env.DEMO_BILLING = "1";
process.env.PUBLIC_URL = "http://localhost";
process.env.AI_PER_MINUTE = "100";
delete process.env.MAIL_PROVIDER;

const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { sameAnswer } = await import("../src/hw.js");
const { PART1 } = await import("../src/exams.js");
const { autoPoints } = await import("../src/mock.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

function client() {
  let cookie = "";
  return async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    let b = null; try { b = await r.json(); } catch {} return { status: r.status, body: b };
  };
}
async function user(email, role) { const c = client(); const r = await c("POST", "/api/auth/register", { email, password: "password1", consent: true, role }); assert.equal(r.status, 200); return c; }

test("v135: тело «null», число, строка → 400, а не 500 (вход, ДЗ, приглашение, тест уровня, решение с ИИ, помощник)", async () => {
  const t = await user("qa-t@x.ru", "tutor"), s = await user("qa-s@x.ru", "student");
  for (const raw of ["null", "5", '"s"', "true"]) {
    for (const [c, p] of [[t, "/api/hw"], [s, "/api/invite/join"], [s, "/api/level/check"], [s, "/api/solve"], [s, "/api/help"], [s, "/api/help/check"], [s, "/api/study/settings"], [t, "/api/me/name"], [s, "/api/auth/login"], [t, "/api/feedback"]]) {
      const r = await c("POST", p, raw); assert.equal(r.status, 400, `${p} ${raw} → ${r.status}`); assert.equal(r.body.code, "bad_json");
    }
  }
  // обычные запросы работают как прежде
  assert.equal((await s("POST", "/api/level/check", {})).status, 404); // нет набора
  assert.equal((await s("GET", "/api/me")).status, 200);
});

test("v135: «constructor», «__proto__» и т. п. — не экзамен, не тариф, не режим (400 вместо 500 и без мусора в базе)", async () => {
  const s = await user("qa-s2@x.ru", "student");
  for (const k of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
    assert.equal((await s("GET", "/api/level/start?exam=" + k)).status, 400, "level " + k);
    assert.equal((await s("POST", "/api/billing/checkout", { plan: k })).status, 400, "checkout " + k);
    assert.equal((await s("POST", "/api/essay", { exam: k, body: "Текст сочинения ".repeat(30) })).status, 400, "essay " + k);
    assert.equal((await s("POST", "/api/help", { mode: k, id: "E01-0001" })).status, 400, "help " + k);
  }
  assert.equal(db.prepare("SELECT COUNT(*) n FROM essays WHERE exam NOT IN ('rege','roge')").get().n, 0);
  assert.equal((await s("GET", "/api/level/start?exam=ege")).status, 200);
});

test("v135: «Решение с ИИ» без нейросети: текст задачи по информатике в режиме математики — подсказки номеров, а не ошибка 500", async () => {
  const s = await user("qa-s3@x.ru", "student");
  const r = await s("POST", "/api/solve", { action: "find", text: "Сколько существует натуральных чисел x, для которых выполнено неравенство 11011100(2) < x < DF(16)?" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.value.needPick || r.body.value.level !== undefined);
  for (const sg of r.body.value.sugg || []) assert.ok(["ege", "oge", "base"].includes(sg.level), "подсказка не по математике: " + sg.level);
  // задание из банка информатики дословно — тоже без 500
  const inf = JSON.parse(fs.readFileSync(new URL("../src/bank/inf-catalog.json", import.meta.url), "utf8")).find((x) => x.text.length > 80 && x.text.length < 600);
  const r2 = await s("POST", "/api/solve", { action: "find", text: inf.text });
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
});

test("v135: каталоги — у каждого задания текст и ответ, коды не повторяются, собственный ответ засчитывается (ДЗ и пробник)", () => {
  const read = (f) => JSON.parse(fs.readFileSync(new URL("../src/bank/" + f, import.meta.url), "utf8"));
  const CAT = [...read("catalog.json"), ...read("rus-catalog.json"), ...read("inf-catalog.json")];
  const ids = new Set(), bad = [];
  const glued = /\\(?:le|ge)(?![qf])[a-z](?![a-z])|\\cdot(?!s)[A-Za-z]/; // «\lex», «\cdotE» — KaTeX не знает таких команд, формула не рисуется
  const one = (id, exam, n, t, ordered) => {
    if (!String(t.text || "").trim()) bad.push(id + ": пустой текст");
    for (const f of ["text", "answer", "solution"]) if (glued.test(String(t[f] || ""))) bad.push(`${id}: склеенная команда в ${f}: ${String(t[f]).match(glued)[0]}`);
    if (!PART1(exam, n) || t.answer === "доказательство") return;
    if (!String(t.answer || "").trim()) { bad.push(id + ": нет ответа"); return; }
    for (const a of String(t.answer).split(/\s+или\s+/)) {
      if (!sameAnswer(a, t.answer, { exam, ordered })) bad.push(`${id}: ответ «${a}» не засчитывается`);
      if (["ege", "rege", "iege"].includes(exam) && !(autoPoints(exam, n, a, { ...t, ordered }) > 0)) bad.push(`${id}: в пробнике ответ «${a}» — 0 баллов`);
    }
  };
  for (const it of CAT) {
    if (ids.has(it.id)) bad.push(it.id + ": повтор кода"); ids.add(it.id);
    if (it.block) it.block.tasks.forEach((q, j) => one(`${it.id}#${j + 1}`, it.exam, q.n || j + 1, q, false)); else one(it.id, it.exam, it.n, it, !!it.ordered);
  }
  assert.deepEqual(bad.slice(0, 20), []);
});

test("v135: формулы, которые были сломаны (E(X)±k·E(Y), x между границами), рисуются KaTeX", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, (t) => {
  let katex = null; for (const p of ["katex", "/opt/npm-tools/node_modules/katex"]) { try { katex = createRequire(import.meta.url)(p); break; } catch {} }
  if (!katex) return t.skip("KaTeX не установлен");
  const CAT = JSON.parse(fs.readFileSync(new URL("../src/bank/catalog.json", import.meta.url), "utf8"));
  for (const id of ["E06-0008", "E06-0039", "E06-0100", "O13-0085", "O13-F2.6", "O13-F2.9", "O13-F2.10", "O13-F2.18", "O13-F2.19"]) {
    const it = CAT.find((x) => x.id === id); assert.ok(it, id);
    for (const f of ["text", "solution"]) for (const m of String(it[f]).matchAll(/(?<!\\)\$((?:\\\$|[^$])+?)\$/g)) assert.doesNotThrow(() => katex.renderToString(m[1], { throwOnError: true, strict: "ignore" }), `${id} ${f}: ${m[0]}`);
  }
});

test("v135: генераторы №6 ЕГЭ (E(X±kY)) и №13 ОГЭ (линейные неравенства) не склеивают команды с буквами", async () => {
  const { EGE } = await import("../src/bank/ege.js"); const { OGE } = await import("../src/bank/oge.js"); await import("../src/bank/index.js");
  const glued = /\\(?:le|ge)(?![qf])[a-z](?![a-z])|\\cdot(?!s)[A-Za-z]/;
  for (const [B, n] of [[EGE, 6], [OGE, 13]]) for (const g of B[n]) for (let i = 0; i < 60; i++) { const tk = g(); for (const f of ["text", "solution"]) assert.ok(!glued.test(tk[f]), `${n}: ${tk[f].match(glued)}`); }
});
