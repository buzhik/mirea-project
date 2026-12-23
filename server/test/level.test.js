// v133: «Узнай свой уровень» — тест без регистрации: набор без ответов, проверка один раз, лимит по адресу.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-lvl-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log" });
const { createServer } = await import("../src/server.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const H = (ip) => ({ "content-type": "application/json", "x-requested-with": "tutor", "x-forwarded-for": ip });
test("тест уровня: 10 заданий без ответов по каждому экзамену, проверка с разбором, повтор — 409, неизвестный экзамен — 400", async () => {
  for (const ex of ["ege", "oge", "rege", "iege"]) {
    const r = await fetch(`${base}/api/level/start?exam=${ex}`, { headers: H("10.60.0.1") }); assert.equal(r.status, 200, ex); const j = await r.json();
    assert.ok(j.tasks.length >= 8, ex + ": заданий " + j.tasks.length); assert.ok(!JSON.stringify(j).includes('"answer"') && !JSON.stringify(j).includes('"solution"'), "ответы не уходят до проверки");
  }
  const s = await (await fetch(`${base}/api/level/start?exam=rege`, { headers: H("10.60.0.2") })).json();
  const c = await fetch(`${base}/api/level/check`, { method: "POST", headers: H("10.60.0.2"), body: JSON.stringify({ sid: s.sid, answers: ["x"] }) }); assert.equal(c.status, 200);
  const k = await c.json(); assert.equal(k.total, s.tasks.length); assert.equal(k.right, 0); assert.ok(k.items.every((x) => x.answer && "solution" in x)); assert.ok(k.level && k.level.t);
  assert.equal((await fetch(`${base}/api/level/check`, { method: "POST", headers: H("10.60.0.2"), body: JSON.stringify({ sid: s.sid, answers: [] }) })).status, 409, "проверка один раз");
  assert.equal((await fetch(`${base}/api/level/start?exam=xxx`, { headers: H("10.60.0.3") })).status, 400);
  assert.equal((await fetch(`${base}/api/level/check`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.60.0.4" }, body: "{}" })).status, 403, "без заголовка CSRF — нельзя");
});
