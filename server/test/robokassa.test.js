// v96: оплата через Робокассу — подпись ссылки, уведомление Result URL, защита от подделки
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-rk-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0",
  ROBOKASSA_LOGIN: "scorly-test", ROBOKASSA_PASS1: "pass-one-Abc123", ROBOKASSA_PASS2: "pass-two-Xyz789", ROBOKASSA_TEST: "1" });
delete process.env.DEMO_BILLING;
const { createServer } = await import("../src/server.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const md5 = (s) => crypto.createHash("md5").update(s).digest("hex").toUpperCase();

async function user(email) {
  let cookie = "";
  const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; return { status: r.status, body: await r.json().catch(() => ({})) }; };
  assert.equal((await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role: "tutor", firstName: "Тест", lastName: "Тестов" })).status, 200);
  return c;
}
const result = (params, method = "POST") => fetch(base + "/api/billing/robokassa" + (method === "GET" ? "?" + new URLSearchParams(params) : ""), method === "GET" ? {} : { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString() }).then(async (r) => ({ status: r.status, text: await r.text() }));

test("Робокасса: ссылка подписана паролем №1, сумма и тариф — с сервера", async () => {
  const c = await user("rk1@t.ru");
  const r = await c("POST", "/api/billing/checkout", { plan: "month", amount: 1 });
  assert.equal(r.status, 200); const u = new URL(r.body.url);
  assert.equal(u.origin + u.pathname, "https://auth.robokassa.ru/Merchant/Index.aspx");
  const q = u.searchParams; assert.equal(q.get("MerchantLogin"), "scorly-test"); assert.equal(q.get("IsTest"), "1");
  assert.ok(Number(q.get("OutSum")) > 1, "сумму клиент не задаёт");
  assert.equal(q.get("SignatureValue"), md5(`scorly-test:${q.get("OutSum")}:${q.get("InvId")}:pass-one-Abc123:Shp_pid=${q.get("Shp_pid")}`));
  assert.ok(!r.body.url.includes("pass-"), "пароли в ссылку не попадают");
});

test("Робокасса: настоящее уведомление включает тариф один раз; подделки отклоняются", async () => {
  const c = await user("rk2@t.ru");
  const q = new URL((await c("POST", "/api/billing/checkout", { plan: "year" })).body.url).searchParams;
  const out = q.get("OutSum"), inv = q.get("InvId"), pid = q.get("Shp_pid");
  const good = { OutSum: out, InvId: inv, Shp_pid: pid, SignatureValue: md5(`${out}:${inv}:pass-two-Xyz789:Shp_pid=${pid}`) };
  // подделки
  assert.equal((await result({ ...good, SignatureValue: md5(`${out}:${inv}:pass-one-Abc123:Shp_pid=${pid}`) })).status, 400, "подпись паролем №1 (он виден в ссылке) не принимается");
  assert.equal((await result({ ...good, SignatureValue: "0".repeat(32) })).status, 400);
  assert.equal((await result({ OutSum: "1.00", InvId: inv, Shp_pid: pid, SignatureValue: md5(`1.00:${inv}:pass-two-Xyz789:Shp_pid=${pid}`) })).status, 400, "другая сумма");
  assert.equal((await result({ ...good, Shp_pid: "deadbeefdead", SignatureValue: md5(`${out}:${inv}:pass-two-Xyz789:Shp_pid=deadbeefdead`) })).status, 400, "чужой id платежа");
  assert.equal((await c("GET", "/api/me")).body.tier, "free", "подделки тариф не включили");
  // настоящее
  const r = await result(good); assert.equal(r.status, 200); assert.equal(r.text, "OK" + inv);
  const me = (await c("GET", "/api/me")).body; assert.equal(me.tier, "pro"); const until = me.planUntil;
  assert.equal((await result(good)).status, 200, "повтор уведомления"); assert.equal((await c("GET", "/api/me")).body.planUntil, until, "повтор не продлевает второй раз");
  assert.equal((await result(good, "GET")).text, "OK" + inv, "GET тоже понимаем");
  assert.equal((await c("GET", "/api/billing/status?inv=" + inv)).body.status, "succeeded", "возврат со страницы Робокассы по номеру счёта");
  const other = await user("rk3@t.ru"); assert.equal((await other("GET", "/api/billing/status?inv=" + inv)).body.status, null, "чужой счёт не виден");
});
