// v133: приглашение ученика по ссылке /j/<токен>: ссылка у репетитора, страница приглашения, присоединение, перевыпуск.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-inv-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0" });
const { createServer } = await import("../src/server.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let n = 0;
async function user(role, first, last) {
  let cookie = ""; const ip = `10.40.${n}.${n + 1}`;
  const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || ""; return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text() }; };
  const r = await c("POST", "/api/auth/register", { email: `u${++n}x${Date.now() % 1e6}@inv-test.ru`, password: "password123", consent: true, pd: true, role, firstName: first, lastName: last });
  assert.equal(r.status, 200, JSON.stringify(r.body)); return c;
}
const anon = async (p) => { const r = await fetch(base + p, { headers: { "x-forwarded-for": "10.41.0." + (++n) } }); return { status: r.status, body: await r.text(), headers: r.headers }; };

test("приглашение: ссылка, страница без скриптов и фамилии, присоединение, повтор, роль, перевыпуск", async () => {
  const T = await user("tutor", "Анна", "Репетиторова"), S = await user("student", "Петя", "Учеников"), T2 = await user("tutor", "Олег", "Другой");
  const inv = await T("GET", "/api/invite"); assert.equal(inv.status, 200); assert.match(inv.body.url, /\/j\/[A-Za-z0-9_-]{22}$/);
  const tok = inv.body.url.split("/j/")[1];
  assert.equal((await T("GET", "/api/invite")).body.url, inv.body.url, "ссылка постоянная, пока не перевыпущена");
  assert.equal((await S("GET", "/api/invite")).status, 403, "у ученика своей ссылки нет");
  const pg = await anon("/j/" + tok); assert.equal(pg.status, 200); assert.match(pg.body, /Анна Р\. приглашает/); assert.ok(!pg.body.includes("Репетиторова"), "фамилия не показывается");
  assert.ok(!/<script/i.test(pg.body), "без скриптов"); assert.match(pg.headers.get("x-robots-tag") || "", /noindex/);
  assert.match(pg.body, new RegExp(`/login\\.html\\?join=${tok}&amp;role=student#register-student`));
  assert.equal((await anon("/j/AAAAAAAAAAAAAAAAAAAAAA")).status, 404);
  assert.equal((await T2("POST", "/api/invite/join", { token: tok })).status, 400, "репетитор не присоединяется как ученик");
  const j = await S("POST", "/api/invite/join", { token: tok }); assert.equal(j.status, 200); assert.equal(j.body.already, false); assert.equal(j.body.tutor, "Анна Р.");
  const L = (await T("GET", "/api/link")).body.links; assert.ok(L.some((l) => l.status === "active"), "связь сразу активна");
  assert.equal((await S("POST", "/api/invite/join", { token: tok })).body.already, true, "повтор — без ошибки");
  assert.equal((await T("GET", "/api/invite")).body.joins, 1, "счётчик присоединившихся");
  const rs = await T("POST", "/api/invite/reset"); assert.notEqual(rs.body.url, inv.body.url);
  assert.equal((await anon("/j/" + tok)).status, 404, "старая ссылка не работает");
  assert.equal((await S("POST", "/api/invite/join", { token: tok })).status, 404);
  assert.ok((await T("GET", "/api/link")).body.links.some((l) => l.status === "active"), "присоединившиеся остаются");
});
