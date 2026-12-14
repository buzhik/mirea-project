// v154: сочинение ОГЭ через API — число слов изложения (izlWords), правило «менее 70 слов — 0 по всем критериям» и «139 слов вместе — ГК/ФК = 0»
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-a154essay-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", AI_PER_MINUTE: "200", ADMIN_EMAIL: "boss@a154.ru" });
delete process.env.RUS_OGE_YEAR;
const { createServer } = await import("../src/server.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let n = 0;
async function user(role) {
  let cookie = ""; const ip = `10.88.${++n}.${n}`;
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  assert.equal((await c("POST", "/api/auth/register", { email: `e${n}x${Date.now() % 1e6}@a154.ru`, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
const words = (k) => Array.from({ length: k }, (_, i) => "слово" + (i % 7)).join(" ") + ".";
const FULL = { SK1: 1, SK2: 3, SK3: 2, SK4: 1, GK1: 3, GK2: 3, GK3: 3, GK4: 3, FK1: 1 };

test("ОГЭ: сочинение 69/70 слов и изложение 69/70 слов — оценка репетитора и предварительная проверка ИИ (заглушка)", async () => {
  const t = await user("tutor"), s = await user("student");
  assert.equal((await t("POST", "/api/link/request", { code: s.code, subj: "rus" })).status, 200);
  const lk = (await s("GET", "/api/link")).body.links.find((l) => l.status === "pending");
  assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200);
  const send = async (w, izl) => (await s("POST", "/api/essay", { exam: "roge", topic: "13.1", body: words(w), ...(izl === undefined ? {} : { izlWords: izl }) })).body;
  const score = async (id) => (await t("POST", `/api/essay/${id}/score`, { scores: FULL })).body;
  let e = await send(69, 100); assert.equal(e.izlWords, 100); let r = await score(e.id); assert.equal(r.total, 0); assert.equal(r.joint, 0, "69 слов — 0 и по ГК/ФК");
  e = await send(70, 70); r = await score(e.id); assert.equal(r.total, 7); assert.equal(r.joint, 13, "70 + 70 = 140");
  e = await send(70, 69); r = await score(e.id); assert.equal(r.total, 7); assert.equal(r.joint, 0, "70 + 69 = 139");
  e = await send(139, 0); r = await score(e.id); assert.equal(r.joint, 0, "изложение пустое, сочинение 139"); assert.equal(r.total, 7);
  e = await send(140, 0); r = await score(e.id); assert.equal(r.joint, 0, "v154.1: изложение короче 70 слов не засчитывается");
  e = await send(140, 70); r = await score(e.id); assert.equal(r.joint, 13);
  e = await send(100); assert.equal(e.izlWords, null, "не указали — правило не применяется"); r = await score(e.id); assert.equal(r.joint, 13);
  e = await send(100, "abc"); assert.equal(e.izlWords, null);
  // ИИ-заглушка: итог считает сервер по правилам
  e = await send(60, 100); const ai = await s("POST", `/api/essay/${e.id}/ai`, {});
  assert.equal(ai.status, 200, JSON.stringify(ai.body)); assert.equal(ai.body.ai.total, 0); assert.ok(!ai.body.ai.joint);
});
