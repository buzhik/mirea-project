// v133: «Вариант на доску» (свой вариант из банка), картинки «закрепить» и «на задний план», список листов у всех участников сразу
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-bvar-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", ADMIN_EMAIL: "boss@bvar.ru", DEMO_BILLING: "", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { bankById, bankIndex } = await import("../src/bank/index.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let ipN = 1;
async function user(role, email) {
  let cookie = ""; const ip = `10.9.${ipN}.${ipN++}`;
  const c = async (method, p, body, raw) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    let b; if (raw) { b = raw.buf; h["content-type"] = raw.type; } else if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: (r.headers.get("content-type") || "").includes("json") ? await r.json() : await r.text() };
  };
  c.cookie = () => cookie; c.ip = ip;
  const r = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
const grantPro = (email) => db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE email=?").run(Date.now() + 30 * 864e5, email);
async function pair(tag, pro = true) {
  const t = await user("tutor", `t-${tag}@bvar.ru`), s = await user("student", `s-${tag}@bvar.ru`); if (pro) grantPro(`t-${tag}@bvar.ru`);
  assert.equal((await t("POST", "/api/link/request", { code: s.code })).status, 200);
  const lk = (await s("GET", "/api/link")).body.links[0]; assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200);
  return { t, s };
}

test("вариант на доску: русский — общий текст у №1–3, ответы только репетитору", async () => {
  const { t, s } = await pair("rus");
  const r = await t("POST", "/api/board/variant", { exam: "rege", nums: [{ n: 1 }, { n: 2 }, { n: 3 }, { n: 4, k: 2 }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const T = r.body.tasks; assert.equal(T.length, 5); assert.deepEqual(T.map((x) => x.n), [1, 2, 3, 4, 4]);
  assert.ok(T.slice(0, 3).every((x) => x.g && x.g === T[0].g && x.qo), "№1–3 — одна группа с общим текстом");
  assert.ok(T[0].src && /^\(1\)/.test(T[0].src), "исходный текст — у первого задания группы"); assert.ok(!T[1].src && !T[2].src, "текст отдаётся один раз");
  assert.ok(!/(^|\n)\s*\(1\)/.test(T[1].text), "в задании группы — только вопрос");
  assert.notEqual(T[3].id, T[4].id, "два разных задания №4");
  assert.ok(T.every((x) => typeof x.answer === "string" && x.answer), "репетитор видит ответы");
  const st = await s("POST", "/api/board/variant", { exam: "rege", nums: [{ n: 4 }] }); assert.equal(st.status, 200);
  assert.equal(st.body.tasks[0].answer, undefined, "ученику ответы не отдаём");
  // карточка «только вопрос» на листе: исходный текст стоит отдельно, сервер сам берёт вопрос из банка
  const sh = (await t("POST", "/api/board/with/" + s.id, { title: "Вариант · №1" })).body.sheet;
  const put = await t("POST", `/api/board/sheet/${sh.id}/ops`, { ops: [{ t: "put", o: { id: "a".repeat(16), k: "task", bank: T[1].id, x: 0, y: 0, w: 520, qo: true, text: "подмена" } }, { t: "put", o: { id: "b".repeat(16), k: "task", bank: T[3].id, x: 600, y: 0, w: 520 } }] });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  const objs = (await s("GET", "/api/board/sheet/" + sh.id)).body.objs.map((x) => x.o), q = objs.find((o) => o.id === "a".repeat(16));
  assert.equal(q.qo, true); assert.equal(q.text, T[1].text, "текст карточки — с сервера, не от клиента"); assert.ok(!q.answer);
  assert.ok(!objs.find((o) => o.id === "b".repeat(16)).qo);
});

test("вариант на доску: тариф как в банке, ОГЭ 1–5 блоком, проверки ввода", async () => {
  const { t } = await pair("free", false);
  const full = await t("POST", "/api/board/variant", { exam: "base", nums: Array.from({ length: 21 }, (_, i) => ({ n: i + 1 })) });
  assert.equal(full.status, 402, "вариант целиком — с Pro, как в генераторе"); assert.equal(full.body.code, "pro_only");
  const r = await t("POST", "/api/board/variant", { exam: "base", nums: [{ n: 1, k: 5 }, { n: 12, k: 3 }] }); assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.tasks.length, 8);
  assert.ok(r.body.tasks.every((x) => bankIndex(bankById(x.id)) < 40), "бесплатно — только задания, открытые в банке");
  assert.equal((await t("POST", "/api/board/variant", { exam: "xx", nums: [{ n: 1 }] })).status, 400);
  assert.equal((await t("POST", "/api/board/variant", { exam: "ege", nums: [{ n: 21 }] })).status, 400);
  assert.equal((await t("POST", "/api/board/variant", { exam: "ege", nums: [{ n: 1, k: 11 }] })).status, 400);
  assert.equal((await t("POST", "/api/board/variant", { exam: "ege", nums: [] })).status, 400);
  const { t: p } = await pair("oge");
  const o = await p("POST", "/api/board/variant", { exam: "oge", nums: [1, 2, 3, 4, 5, 6].map((n) => ({ n })) }); assert.equal(o.status, 200);
  assert.deepEqual(o.body.tasks.map((x) => x.n), [1, 6], "№1–5 ОГЭ — один блок"); assert.ok(o.body.tasks[0].block && o.body.tasks[0].id.startsWith("O01-"));
  assert.match(o.body.tasks[0].answer, /№1: .*№5: /);
  const all = await p("POST", "/api/board/variant", { exam: "ege", nums: Array.from({ length: 19 }, (_, i) => ({ n: i + 1 })) });
  assert.equal(all.status, 200, "на Pro — вариант целиком"); assert.equal(all.body.tasks.length, 19); assert.deepEqual(all.body.missing, []);
});

test("картинка: lock и z (на задний план) сохраняются; листы — новые первыми, событие «sheets» всем на доске", async () => {
  const { t, s } = await pair("img");
  const a = (await t("POST", "/api/board/with/" + s.id, { title: "A" })).body.sheet;
  // ученик слушает лист A — новый лист репетитора приходит ему сразу
  const ctl = new AbortController(); const got = [];
  const res = await fetch(`${base}/api/board/sheet/${a.id}/stream`, { headers: { cookie: s.cookie(), "x-requested-with": "tutor", "x-forwarded-for": s.ip }, signal: ctl.signal });
  assert.equal(res.status, 200);
  const reader = res.body.getReader(), dec = new TextDecoder(); let buf = "";
  const wait = (pred) => new Promise((ok, bad) => { const tm = setTimeout(() => bad(new Error("нет события")), 4000); (async function loop() { for (;;) { const ev = got.find(pred); if (ev) { clearTimeout(tm); return ok(ev); } const { value, done } = await reader.read(); if (done) return; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf("\n\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2); const m = line.match(/^data: (.*)$/m); if (m) got.push(JSON.parse(m[1])); } } })().catch(() => {}); });
  const b = (await t("POST", "/api/board/with/" + s.id, { title: "B" })).body.sheet, c = (await t("POST", "/api/board/with/" + s.id, { title: "C" })).body.sheet;
  const ev = await wait((e) => e.t === "sheets" && e.add && e.add.id === c.id); assert.equal(ev.by, t.id); assert.equal(ev.add.title, "C");
  assert.deepEqual((await s("GET", "/api/board/with/" + t.id)).body.sheets.map((x) => x.title), ["C", "B", "A"], "новые листы — первыми, порядок устойчивый");
  assert.equal((await t("DELETE", "/api/board/sheet/" + b.id)).status, 200);
  await wait((e) => e.t === "sheets" && e.del === b.id);
  ctl.abort();
  // картинка 1×1 PNG
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  const up = await t("POST", `/api/board/sheet/${a.id}/img`, undefined, { type: "image/png", buf: png }); assert.equal(up.status, 200, JSON.stringify(up.body));
  const id = "c".repeat(16);
  assert.equal((await t("POST", `/api/board/sheet/${a.id}/ops`, { ops: [{ t: "put", o: { id, k: "img", file: up.body.file, x: 0, y: 0, w: 100, h: 100, lock: true, z: -3 } }] })).status, 200);
  const o = (await s("GET", "/api/board/sheet/" + a.id)).body.objs.find((x) => x.id === id).o; assert.equal(o.lock, true); assert.equal(o.z, -3);
  assert.equal((await t("POST", `/api/board/sheet/${a.id}/ops`, { ops: [{ t: "put", o: { id, k: "img", file: up.body.file, x: 0, y: 0, w: 100, h: 100, z: 1e9 } }] })).status, 400, "z — в разумных пределах");
  const o2 = (await t("POST", `/api/board/sheet/${a.id}/ops`, { ops: [{ t: "put", o: { id, k: "img", file: up.body.file, x: 0, y: 0, w: 100, h: 100, lock: "yes" } }] })); assert.equal(o2.status, 200);
  assert.equal((await s("GET", "/api/board/sheet/" + a.id)).body.objs.find((x) => x.id === id).o.lock, undefined, "lock — только true; новые картинки не закреплены");
});
