// v151 p3: «что внутри Pro» в банке (поле preview без условий и ответов), сжатие статики, адреса ?v= с кэшем на год,
// версии скриптов в index.html, страницы с og-тегами (welcome.html) по-прежнему отдаются с полными адресами.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-p3151-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "https://p3.test", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0" });
const { createServer } = await import("../src/server.js");
const { bankAll, bankById } = await import("../src/bank/index.js");
const { db } = await import("../src/db.js");
const { extendPlan, paidTier } = await import("../src/plans.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let k = 0;
async function user(role) {
  let cookie = "";
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: (r.headers.get("content-type") || "").includes("json") ? await r.json() : await r.text() };
  };
  const email = `p3u${++k}x${Date.now() % 1e6}@p3151.ru`;
  const r = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, pd: true, role, firstName: "Артём", lastName: "Ковалёв" });
  assert.equal(r.status, 200, JSON.stringify(r.body)); c.email = email; return c;
}
const raw = (p, headers = {}) => fetch(base + p, { headers });

test("банк: на последней бесплатной странице — preview из 3 типов, без условий, ответов и решений", async () => {
  const S = await user("student");
  const L = (await S("GET", "/api/bank/list?exam=ege&n=6&page=2")).body;
  assert.equal(L.locked, true); assert.ok(L.hidden > 0);
  assert.equal(L.preview.length, 3);
  const free = new Set(bankAll("ege", 6).slice(0, 40).map((x) => x.id));
  for (const p of L.preview) {
    assert.deepEqual(Object.keys(p).sort(), ["ty", "tyName", "type"]); // только тип: ни id, ни текста, ни ответа
    assert.ok(Number.isInteger(p.type) && p.type > 0);
  }
  // типы совпадают с первыми закрытыми заданиями номера
  const hiddenTy = bankAll("ege", 6).filter((x) => !free.has(x.id)).slice(0, 3).map((x) => x.ty ?? 0);
  assert.deepEqual(L.preview.map((p) => p.ty), hiddenTy);
  const s = JSON.stringify(L.preview), firstHidden = bankAll("ege", 6).find((x) => !free.has(x.id));
  assert.ok(!s.includes(String(firstHidden.answer).slice(0, 6)) || String(firstHidden.answer).length < 3, "ответ закрытого задания не утекает");
  assert.ok(!s.includes(String(firstHidden.text).slice(0, 20)), "условие закрытого задания не утекает");
  // первая страница — без preview
  const L1 = (await S("GET", "/api/bank/list?exam=ege&n=6&page=1")).body; assert.equal(L1.preview, undefined);
});

test("банк: у Pro нет ни замка, ни preview", async () => {
  const S = await user("student");
  extendPlan(db.prepare("SELECT id FROM users WHERE email=?").get(S.email).id, 30, paidTier("pro"));
  const L = (await S("GET", "/api/bank/list?exam=ege&n=6&page=99")).body;
  assert.equal(L.full, true); assert.equal(L.locked, false); assert.equal(L.preview, undefined); assert.equal(L.hidden, 0);
});

test("статика: brotli и gzip со своим ETag и Vary, 304 по сжатому ETag, без сжатия — как раньше", async () => {
  const br = await raw("/js/bank.js", { "accept-encoding": "gzip, br" });
  assert.equal(br.headers.get("content-encoding"), "br"); assert.match(br.headers.get("vary") || "", /Accept-Encoding/);
  // fetch сам разжимает тело: сверяем разжатое с файлом, а размер — по content-length сжатого ответа
  const body = Buffer.from(await br.arrayBuffer()), plain = fs.readFileSync(new URL("../../public/js/bank.js", import.meta.url));
  assert.ok(body.equals(plain)); assert.ok(+br.headers.get("content-length") < plain.length / 2);
  const et = br.headers.get("etag"); assert.match(et, /-br"$/);
  assert.equal((await raw("/js/bank.js", { "accept-encoding": "br", "if-none-match": et })).status, 304);
  const gz = await raw("/js/bank.js", { "accept-encoding": "gzip" });
  assert.equal(gz.headers.get("content-encoding"), "gzip"); assert.ok(Buffer.from(await gz.arrayBuffer()).equals(plain));
  const id = await raw("/js/bank.js", { "accept-encoding": "identity" });
  assert.equal(id.headers.get("content-encoding"), null); assert.equal(id.headers.get("cache-control"), "no-cache");
  assert.ok(Buffer.from(await id.arrayBuffer()).equals(plain));
  // картинки и шрифты не сжимаются повторно
  const f = await raw("/fonts/golos-text.woff", { "accept-encoding": "br" }); assert.equal(f.headers.get("content-encoding"), null);
});

test("index.html: скрипты и стили с ?v=хеш, такой адрес кэшируется на год; чужая версия — no-cache", async () => {
  const r = await raw("/", { "accept-encoding": "identity" }); const html = await r.text();
  assert.equal(r.headers.get("cache-control"), "no-cache");
  const m = html.match(/src="\/js\/bank\.js\?v=([0-9a-f]{10})"/); assert.ok(m, "bank.js с версией");
  assert.match(html, /data-lazy="[^"]*\/js\/board\.js\?v=[0-9a-f]{10}/, "отложенные модули тоже с версией");
  assert.match(html, /href="\/fonts\/golos-text\.woff" as="font"/, "шрифт без версии — совпадает с fonts.css");
  const v = await raw("/js/bank.js?v=" + m[1]); assert.equal(v.headers.get("cache-control"), "public, max-age=31536000, immutable");
  const old = await raw("/js/bank.js?v=0000000000"); assert.equal(old.headers.get("cache-control"), "no-cache");
  const et = r.headers.get("etag"); assert.match(et, /^W\/"app-/);
  assert.equal((await raw("/", { "accept-encoding": "identity", "if-none-match": et })).status, 304);
  const b = await raw("/index.html", { "accept-encoding": "br" }); assert.equal(b.headers.get("content-encoding"), "br");
  assert.equal(await b.text(), html);
  assert.ok(r.headers.get("content-security-policy"), "CSP на месте");
});

test("og-страницы (welcome.html) по-прежнему с полными адресами и своим ETag", async () => {
  const r = await raw("/welcome.html", { "accept-encoding": "br" }); const html = await r.text();
  assert.match(html, /<meta property="og:url" content="https:\/\/p3\.test/);
  const et = r.headers.get("etag"); assert.match(et, /-og[0-9a-f]+"$/);
  assert.equal((await raw("/welcome.html", { "if-none-match": et })).status, 304);
});

test("код задания закрытой части не открывает его через list", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const S = await user("student"); const hid = bankAll("ege", 6)[100]; assert.ok(bankById(hid.id));
  const L = (await S("GET", "/api/bank/list?exam=ege&n=6&q=" + hid.id)).body;
  assert.equal(L.items.length, 0); assert.equal(L.hidden, 1);
});
