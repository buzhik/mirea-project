// v97: «Помощник» к готовым задачам на лёгкой модели
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-help-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", HELP_FREE: "8", AI_PER_MINUTE: "200" });
const { createServer } = await import("../src/server.js");
const { leaks } = await import("../src/help.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let n = 0;
async function user(role) {
  let cookie = "";
  const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; return { status: r.status, body: await r.json().catch(() => ({})) }; };
  assert.equal((await c("POST", "/api/auth/register", { email: `h${++n}x${Date.now() % 1e6}@t.ru`, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}

test("помощник: проверка ответа бесплатна; разбор, 5 вопросов и всё — лимит не сбрасывается", async () => {
  const s = await user("student");
  const it = (await s("GET", "/api/bank/list?exam=oge&n=6")).body.items[0];
  assert.equal((await s("POST", "/api/help/check", { id: it.id, mine: it.answer })).body.ok, true);
  assert.equal((await s("POST", "/api/help/check", { id: it.id, mine: "123456" })).body.ok, false);
  assert.equal((await s("GET", "/api/me")).body.help.used, 0, "проверка ответа не тратит лимит");
  assert.equal((await s("POST", "/api/help", { id: it.id, mode: "ask", q: "почему?" })).status, 400, "вопрос — только после объяснения");
  let r = await s("POST", "/api/help", { id: it.id, mode: "mistake", mine: "123456" });
  assert.equal(r.status, 200); assert.equal(r.body.left, 5); assert.equal(r.body.msgs.length, 2); assert.equal(r.body.msgs[0].text, "Где ошибка?");
  assert.ok(r.body.similar.n === 6 && r.body.similar.no >= 1, "ссылка на похожие задачи");
  for (let i = 0; i < 4; i++) r = await s("POST", "/api/help", { id: it.id, mode: "ask", q: "а почему так? " + i });
  r = await s("POST", "/api/help", { id: it.id, mode: "again" }); assert.equal(r.status, 200); assert.equal(r.body.left, 0);
  assert.equal((await s("POST", "/api/help", { id: it.id, mode: "ask", q: "ещё" })).status, 429, "6-й вопрос — нет");
  assert.equal((await s("POST", "/api/help", { id: it.id, mode: "explain" })).status, 429, "новое объяснение лимит не сбрасывает");
  const st = (await s("GET", `/api/help?id=${it.id}`)).body; assert.equal(st.left, 0); assert.ok(st.msgs.length >= 12, "диалог сохранён на сервере");
  assert.equal((await s("POST", "/api/help", { id: it.id, mode: "mistake", mine: it.answer })).body.correct, undefined, "сессия закрыта — ответ не нужен");
  // дневной лимит (HELP_FREE=8 в тесте): 6 уже потрачено
  const it2 = (await s("GET", "/api/bank/list?exam=oge&n=8")).body.items[0];
  assert.equal((await s("POST", "/api/help", { id: it2.id, mode: "hint" })).status, 200);
  assert.equal((await s("POST", "/api/help", { id: it2.id, mode: "ask", q: "а дальше?" })).status, 200);
  const q = await s("POST", "/api/help", { id: it2.id, mode: "ask", q: "и?" }); assert.equal(q.status, 402, "дневной лимит"); assert.match(q.body.message, /8 из 8/);
});

test("помощник в ДЗ: до завершения — только подсказка, проверка ответа запрещена; после — разбор", async () => {
  const t = await user("tutor"), s = await user("student");
  await t("POST", "/api/link/request", { code: s.code }); const lk = (await s("GET", "/api/link")).body.links[0]; await s("POST", "/api/link/accept", { id: lk.id });
  const it = (await t("GET", "/api/bank/list?exam=oge&n=9")).body.items[0];
  const hw = (await t("POST", "/api/hw", { student_id: s.id, exam: "oge", ids: [it.id] })).body;
  assert.equal((await s("POST", "/api/help/check", { id: it.id, mine: "1" })).status, 403, "ответ ДЗ заранее не проверить");
  assert.equal((await s("POST", "/api/help", { id: it.id, mode: "mistake", mine: "1" })).status, 403);
  assert.equal((await s("POST", "/api/help", { id: it.id, mode: "explain" })).status, 403);
  assert.equal((await s("POST", "/api/help", { id: it.id, mode: "hint" })).status, 200, "подсказка можно");
  assert.equal((await s("GET", `/api/help?id=${it.id}`)).body.level, "hint");
  const hid = hw.id || (await s("GET", "/api/hw")).body.list?.[0]?.id;
  assert.equal((await s("POST", `/api/hw/${hid}/work/start`)).status, 200); assert.equal((await s("POST", `/api/hw/${hid}/work/finish`)).status, 200);
  assert.equal((await s("GET", `/api/help?id=${it.id}`)).body.level, "full", "после завершения — полный разбор");
  assert.equal((await s("POST", "/api/help", { id: it.id, mode: "mistake", mine: "1" })).status, 200);
  const x = await user("student"); assert.equal((await x("POST", "/api/help", { id: "O09-9999", mode: "hint" })).status, 404, "чужое/несуществующее задание");
});

test("подсказка не должна содержать ответ (проверка утечки)", () => {
  assert.equal(leaks("Получаем $x=-5$.", "-5"), true);
  assert.equal(leaks("Перенесите слагаемые и разделите на 5.", "-5"), false, "«5» без минуса — не ответ −5");
  assert.equal(leaks("Скорость второго 10 км/ч", "10"), true);
  assert.equal(leaks("Обозначьте скорость через x и составьте уравнение по времени.", "10"), false);
  assert.equal(leaks("Ответ: 0,25", "0,25"), true); assert.equal(leaks("Ответ: $0{,}25$", "0,25"), true);
  assert.equal(leaks("Возьмите 105 и 210", "10"), false, "часть другого числа — не утечка");
});
