// v153: опросы — валидация, дедупликация (аккаунт/устройство/IP), промокоды из пула, режимы anon/account, сроки хранения, CSV, права и CSRF
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-survey-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", ADMIN_EMAIL: "boss@adm.ru" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const SV = await import("../src/survey.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let ipN = 10, userN = 0;
const newIp = () => `198.51.100.${++ipN}`;
/** Клиент с «браузерными» cookie (sid, sv) и своим IP */
function client(ip = newIp()) {
  const jar = {};
  const self = async (method, p, body, headers = {}) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": self.ip, ...headers };
    if (Object.keys(jar).length) h.cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
    let b = body;
    if (body !== undefined && typeof body !== "string") { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b, redirect: "manual" });
    for (const c of r.headers.getSetCookie()) { const kv = c.split(";")[0], i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const ct = r.headers.get("content-type") || "";
    const buf = ct.includes("csv") ? Buffer.from(await r.clone().arrayBuffer()) : null; // fetch.text() отбрасывает BOM — для CSV держим сырые байты
    return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text(), headers: r.headers, buf };
  };
  self.ip = ip; self.jar = jar;
  return self;
}
async function signup(role = "tutor", ip, mail) {
  const c = client(ip), email = mail || `sv${++userN}@t.ru`;
  const r = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" });
  assert.equal(r.status, 200, JSON.stringify(r.body)); c.email = email; c.id = r.body.id; return c;
}
let adm;
async function admin() {
  if (adm) return adm;
  adm = await signup("tutor", "203.0.113.200", "boss@adm.ru");
  db.prepare("UPDATE users SET email_verified=1 WHERE id=?").run(adm.id);
  return adm;
}
const QS = () => [
  { id: "q1", type: "single", text: "Вы пользуетесь Scorly?", options: ["да", "нет"] },
  { id: "q2", type: "multi", text: "Что используете?", options: ["A", "B", "C"], showIf: { q: "q1", in: ["да"] } },
  { id: "q3", type: "scale", text: "Оценка", min: 1, max: 5, minLabel: "плохо", maxLabel: "хорошо" },
  { id: "q4", type: "matrix", text: "Важность", rows: ["r1", "r2"], min: 1, max: 5 },
  { id: "q5", type: "number", text: "Минут", min: 1, max: 600, unit: "мин" },
  { id: "q6", type: "text", text: "Кратко", maxLen: 20 },
  { id: "q7", type: "long", text: "Подробно" },
];
let codeN = 0;
/** Текст «как из письма»: с мусором, ссылкой и повторами */
const codesText = (prefix, n) => Array.from({ length: n }, () => { const k = (++codeN).toString(36).toUpperCase().padStart(4, "0"), c = `${prefix}-${k}-ZZ${k.slice(0, 2)}`; return `Промокод ${c} — Pro на 5 дней. Активировать: http://localhost/billing.html?promo=${c}\n`; }).join("\n");
/** Создаёт опрос через админ-API и (по желанию) открывает его */
async function mkSurvey(over = {}, { codes = 0, open = true } = {}) {
  const a = await admin();
  const r = await a("POST", "/api/admin/survey-save", { title: "Тестовый опрос", intro: "Вступление", audience: "all", privacy: "anon", promoEnabled: true, promoDays: 5, questions: QS(), ...over });
  assert.equal(r.status, 200, JSON.stringify(r.body)); const id = r.body.id;
  if (codes) { const c = await a("POST", "/api/admin/survey-codes", { id, text: codesText("T" + id.slice(0, 3).toUpperCase(), codes) }); assert.equal(c.status, 200); assert.equal(c.body.added, codes); }
  if (open) assert.equal((await a("POST", "/api/admin/survey-status", { id, status: "open" })).status, 200);
  return id;
}
/** batch группы опроса (promo_groups.survey_id) */
const gid = (sid) => db.prepare("SELECT id FROM promo_groups WHERE survey_id=? ORDER BY created_at, id LIMIT 1").get(sid)?.id;
const OK = { q1: "да", q2: ["A", "C"], q3: 4, q4: { 0: 3, 1: 5 }, q5: 12, q6: "  привет  ", q7: "длинный\nответ" };
const submit = (c, id, answers = OK, extra = {}) => c("POST", "/api/survey/submit", { id, answers, ...extra });

test("ключ меток: data/survey.key — 32 байта hex, права 0600", () => {
  const f = path.join(dir, "survey.key");
  assert.ok(/^[0-9a-f]{64}\s*$/.test(fs.readFileSync(f, "utf8")));
  assert.equal(fs.statSync(f).mode & 0o777, 0o600);
});

test("права: не администратор — 403 на все маршруты опросов; CSRF-заголовок обязателен", async () => {
  const u = await signup("tutor"), a = await admin(), id = await mkSurvey({}, { open: false });
  for (const [m, p, b] of [["GET", "/api/admin/surveys"], ["GET", `/api/admin/survey?id=${id}`], ["GET", `/api/admin/survey-codes?id=${id}`], ["GET", `/api/admin/survey-stats?id=${id}`],
    ["GET", `/api/admin/survey-results?id=${id}`], ["GET", `/api/admin/survey-export?id=${id}`], ["POST", "/api/admin/survey-save", { title: "x", questions: [] }], ["POST", "/api/admin/survey-status", { id, status: "open" }],
    ["POST", "/api/admin/survey-banner", { id, on: true }], ["POST", "/api/admin/survey-delete", { id }], ["POST", "/api/admin/survey-duplicate", { id }], ["POST", "/api/admin/survey-codes", { id, text: "AAA-BBBB-CCCC" }],
    ["POST", "/api/admin/survey-code-del", { id, code: "AAA-BBBB-CCCC" }]]) assert.equal((await u(m, p, b)).status, 403, p);
  assert.equal((await client()("GET", "/api/admin/surveys")).status, 401, "без входа");
  assert.equal((await a("POST", "/api/admin/survey-status", { id, status: "open" }, { "x-requested-with": "" })).status, 403, "CSRF админ-POST");
  assert.equal((await client()("POST", "/api/survey/submit", { id, answers: {} }, { "x-requested-with": "" })).status, 403, "CSRF публичный POST");
  assert.equal((await client()("GET", `/api/survey/get?id=${id}`)).status, 404, "черновик гостю не виден");
});

test("валидация вопросов: типы, варианты, границы, showIf, лимиты", async () => {
  const a = await admin(), save = (questions) => a("POST", "/api/admin/survey-save", { title: "V", questions });
  const bad = async (qs, re) => { const r = await save(qs); assert.equal(r.status, 400, JSON.stringify(qs)); if (re) assert.match(r.body.message, re); };
  await bad([{ type: "zzz", text: "x" }], /тип/);
  await bad([{ type: "single", text: "x", options: ["один"] }], /два варианта/);
  await bad([{ type: "single", text: "x", options: ["а", "а"] }], /повторяются/);
  await bad([{ type: "single", text: "", options: ["а", "б"] }], /текст/);
  await bad([{ type: "matrix", text: "m", min: 1, max: 5, rows: [] }], /строк/);
  await bad([{ type: "number", text: "n", min: 10, max: 1 }], /минимума/);
  await bad([{ type: "single", text: "x", options: ["а", "б"], showIf: { q: "q1", in: ["а"] } }], /выше/);
  await bad([{ id: "q1", type: "single", text: "x", options: ["а", "б"] }, { id: "q2", type: "text", text: "y", showIf: { q: "q1", in: ["нету"] } }], /вариант/);
  await bad([{ id: "q1", type: "text", text: "x" }, { id: "q2", type: "text", text: "y", showIf: { q: "q1", in: ["а"] } }], /выбором/);
  await bad([{ id: "q1", type: "text", text: "x" }, { id: "q1", type: "text", text: "y" }], /повторяется/);
  await bad(Array.from({ length: 61 }, (_, i) => ({ type: "text", text: "q" + i })), /60/);
  assert.equal((await a("POST", "/api/admin/survey-save", { title: "", questions: [] })).status, 400);
  assert.equal((await a("POST", "/api/admin/survey-save", { title: "x", audience: "alien", questions: [] })).status, 400);
  // нормализация: id генерируются, лишние поля уходят, границы подтягиваются
  const ok = await save([{ type: "text", text: "  Имя   вопроса ", junk: 1, maxLen: 99999 }, { type: "scale", text: "ш", max: 99 }, { type: "single", text: "с", options: ["а", "б"] }]);
  assert.equal(ok.status, 200);
  const d = (await a("GET", `/api/admin/survey?id=${ok.body.id}`)).body, qs = d.questions;
  assert.deepEqual(qs.map((q) => q.id), ["q1", "q2", "q3"]);
  assert.equal(qs[0].text, "Имя вопроса"); assert.equal(qs[0].junk, undefined); assert.equal(qs[0].maxLen, 1000); assert.equal(qs[1].max, 10);
  assert.equal(d.status, "draft"); assert.equal(d.privacy, "anon"); assert.equal(d.retentionDays, 90); assert.equal(d.links.short, `/s/${d.id}`);
  assert.equal((await a("POST", "/api/admin/survey-status", { id: ok.body.id, status: "open" })).status, 200);
  const empty = (await a("POST", "/api/admin/survey-save", { title: "пустой", questions: [] })).body.id;
  assert.equal((await a("POST", "/api/admin/survey-status", { id: empty, status: "open" })).status, 400, "без вопросов не открыть");
});

test("ответы: проверка по определению, скрытые и неизвестные отбрасываются, обязательные — только у видимых", async () => {
  const id = await mkSurvey({ questions: [
    { id: "q1", type: "single", text: "Пользуетесь?", options: ["да", "нет"], required: true },
    { id: "q2", type: "text", text: "Что именно?", maxLen: 10, required: true, showIf: { q: "q1", in: ["да"] } },
    { id: "q3", type: "number", text: "Минут", min: 1, max: 600 }] }, { codes: 0 });
  const bad = async (a, re) => { const r = await submit(client(), id, a); assert.equal(r.status, 400, JSON.stringify(a)); assert.equal(r.body.code, "bad_answers"); if (re) assert.match(r.body.message, re); };
  await bad({}, /обязательный/); await bad(null, /хотя бы/); await bad({ q9: "x" }, /обязательный/);
  await bad({ q1: "возможно" }, /Проверьте/); await bad({ q1: ["да"] }, /Проверьте/); await bad({ q1: "нет", q3: 0 }, /Проверьте/); await bad({ q1: "нет", q3: 601 }, /Проверьте/); await bad({ q1: "нет", q3: 1.5 }, /Проверьте/);
  await bad({ q3: 5 }, /обязательный/); await bad({ q1: "да" }, /обязательный/); await bad({ q1: "да", q2: 5 }, /Проверьте/);
  // q1 = «нет»: q2 скрыт и не обязателен, его ответ отбрасывается; неизвестный q9 — тоже; текст обрезается по maxLen
  const c = client(), r = await submit(c, id, { q1: "нет", q2: "скрыто", q3: "15", q9: "зачем" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const row = db.prepare("SELECT answers FROM survey_responses WHERE survey_id=?").get(id);
  assert.deepEqual(JSON.parse(row.answers), { q1: "нет", q3: 15 });
  const r2 = await submit(client(), id, { q1: "да", q2: "  очень длинный текст ответа  " });
  assert.equal(r2.status, 200);
  assert.ok(db.prepare("SELECT answers FROM survey_responses WHERE survey_id=?").all(id).map((x) => JSON.parse(x.answers)).some((x) => x.q2 === "очень длин"));
  // без обязательных вопросов: пустой ответ и ответ только на скрытый вопрос — «ответьте хотя бы на один»
  const free = await mkSurvey({}, {});
  for (const a of [{}, { q9: "x" }, { q2: ["A"] }, { q1: "" }, { q6: "   " }]) { const r = await submit(client(), free, a); assert.equal(r.status, 400, JSON.stringify(a)); assert.match(r.body.message, /хотя бы/); }
  // слишком большое тело
  const big = await client()("POST", "/api/survey/submit", { id, answers: { q1: "нет", q2: "x".repeat(70000) } });
  assert.equal(big.status, 413);
});

test("публичная страница: cookie sv, уведомление, черновик/закрыт, предпросмотр администратора", async () => {
  const a = await admin(), id = await mkSurvey({ privacy: "anon" }, { open: false });
  assert.equal((await client()("GET", `/api/survey/get?id=${id}`)).status, 404);
  const pv = await a("GET", `/api/survey/get?id=${id}&preview=1`); assert.equal(pv.status, 200); assert.equal(pv.body.preview, true);
  const pre = await submit(a, id, OK, { preview: true }); assert.equal(pre.status, 200); assert.equal(pre.body.preview, true);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM survey_responses WHERE survey_id=?").get(id).n, 0, "предпросмотр ничего не сохраняет");
  assert.equal((await client()("GET", `/api/survey/get?id=${id}&preview=1`)).status, 404, "гость не может смотреть черновик");
  assert.equal((await (await signup())("GET", `/api/survey/get?id=${id}&preview=1`)).status, 404, "обычный пользователь — тоже");
  await a("POST", "/api/admin/survey-status", { id, status: "open" });
  const c = client(), g = await c("GET", `/api/survey/get?id=${id}`);
  assert.equal(g.status, 200);
  const sc = g.headers.getSetCookie().find((x) => x.startsWith("sv="));
  assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Lax/); assert.match(sc, /Max-Age=34560000/); assert.match(sc, /sv=[A-Za-z0-9_-]{16,}/);
  assert.equal(g.body.id, id); assert.equal(g.body.requireLogin, false); assert.equal(g.body.loggedIn, false); assert.equal(g.body.role, "guest"); assert.equal(g.body.done, false); assert.equal(g.body.closed, false);
  assert.equal(g.body.questions.length, 7); assert.ok(Array.isArray(g.body.notice) && g.body.notice.length >= 4); assert.match(g.body.notice.join(" "), /анонимный/);
  assert.equal(g.body.consentText, undefined); assert.equal(g.body.privacyUrl, "/legal/privacy.html"); assert.equal(g.body.promo.reason, "soldout"); assert.equal(g.body.promo.text, "Pro на 5 дней");
  assert.equal((await c("GET", `/api/survey/get?id=${id}`)).headers.getSetCookie().length, 0, "cookie выдаётся один раз");
  await a("POST", "/api/admin/survey-status", { id, status: "closed" });
  const cl = await client()("GET", `/api/survey/get?id=${id}`); assert.equal(cl.body.closed, true); assert.deepEqual(cl.body.questions, []);
  assert.equal((await submit(client(), id)).status, 403);
  assert.equal((await client()("GET", "/api/survey/get?id=../etc")).status, 404);
});

test("дедупликация и промокоды: аккаунт, устройство, IP, один код, исчерпание пула", async () => {
  const a = await admin(), id = await mkSurvey({ promoPerIp: 1 }, { codes: 4 });
  const free = () => db.prepare("SELECT COUNT(*) n FROM survey_codes WHERE survey_id=? AND state='free'").get(id).n;
  // гость 1: ответ + ровно один код
  const g1 = client(); await g1("GET", `/api/survey/get?id=${id}`);
  const r1 = await submit(g1, id); assert.equal(r1.status, 200, JSON.stringify(r1.body));
  assert.equal(r1.body.promoReason, ""); assert.match(r1.body.promo.code, /^T[A-Z0-9]{3}-[A-Z0-9]{4}-[A-Z0-9]{4}$/); assert.equal(r1.body.promo.url, `http://localhost/billing.html?promo=${r1.body.promo.code}`); assert.equal(r1.body.promo.text, "Pro на 5 дней");
  assert.equal(free(), 3, "выдан ровно один код");
  // тот же браузер (метка устройства) — повтор запрещён, код не уходит
  assert.equal((await submit(g1, id)).status, 409); assert.equal(free(), 3);
  assert.equal((await g1("GET", `/api/survey/get?id=${id}`)).body.done, true);
  // новое устройство с того же IP: ответ принят, но код — нет (лимит IP)
  const g2 = client(g1.ip), r2 = await submit(g2, id); assert.equal(r2.status, 200); assert.equal(r2.body.promo, null); assert.equal(r2.body.promoReason, "ip_limit"); assert.equal(free(), 3);
  assert.equal((await g2("GET", `/api/survey/get?id=${id}`)).body.done, true);
  // другой IP — новый код; затем вошедший пользователь: метка аккаунта
  const u = await signup("tutor"), r3 = await submit(u, id); assert.equal(r3.status, 200); assert.ok(r3.body.promo); assert.equal(free(), 2);
  u.ip = newIp(); delete u.jar.sv; // «чужое устройство, другой IP», но тот же аккаунт
  assert.equal((await submit(u, id)).status, 409, "повтор по метке аккаунта"); assert.equal(free(), 2);
  assert.equal((await u("GET", `/api/survey/get?id=${id}`)).body.done, true);
  // гость прошёл, затем вошёл с того же устройства — повтор по метке устройства
  const g4 = client(); await submit(g4, id); const eml = `sv${++userN}@t.ru`;
  await g4("POST", "/api/auth/register", { email: eml, password: "password123", consent: true, role: "student", firstName: "А", lastName: "Б" });
  assert.equal((await submit(g4, id)).status, 409);
  assert.equal(free(), 1);
  // последний код, потом пул пуст → ответ принят, код не выдан («soldout»)
  const r5 = await submit(client(), id); assert.ok(r5.body.promo); assert.equal(free(), 0);
  const r6 = await submit(client(), id); assert.equal(r6.status, 200); assert.equal(r6.body.promo, null); assert.equal(r6.body.promoReason, "soldout");
  assert.equal((await client()("GET", `/api/survey/get?id=${id}`)).body.promo.reason, "soldout");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM survey_responses WHERE survey_id=?").get(id).n, 6);
  // выданный код активируется стандартным механизмом и считается «активированным»
  const x = await signup("student"), act = await x("POST", "/api/promo/redeem", { code: r1.body.promo.code }); assert.equal(act.status, 200, JSON.stringify(act.body)); assert.equal(act.body.applied, true);
  const st = (await a("GET", `/api/admin/survey-stats?id=${id}`)).body.promo; const { groups: sg, ...st0 } = st; assert.deepEqual(st0, { total: 4, free: 0, issued: 4, activated: 1 }); assert.equal(sg.length, 1); assert.equal(sg[0].count, 4); assert.equal(sg[0].activated, 1); // v153: promo-блок учитывает группы
  const cl = (await a("GET", `/api/admin/survey-codes?id=${id}`)).body; assert.equal(cl.codes.filter((c) => c.activated).length, 1); assert.ok(cl.codes.every((c) => c.state === "issued"));
  // promo_per_ip = 2: два кода с одного адреса
  const id2 = await mkSurvey({ promoPerIp: 2 }, { codes: 3 }), ip = newIp();
  const p1 = await submit(client(ip), id2), p2 = await submit(client(ip), id2), p3 = await submit(client(ip), id2);
  assert.ok(p1.body.promo && p2.body.promo); assert.equal(p3.body.promo, null); assert.equal(p3.body.promoReason, "ip_limit");
});

test("пул: использованные/отключённые коды пропускаются при выдаче", async () => {
  const a = await admin(), id = await mkSurvey({}, { codes: 3 });
  const codes = (await a("GET", `/api/admin/survey-codes?id=${id}`)).body.codes.map((c) => c.code);
  db.prepare("UPDATE promos SET disabled=1 WHERE code=?").run(codes[0]); db.prepare("UPDATE promos SET used=1 WHERE code=?").run(codes[1]);
  const lst = (await a("GET", `/api/admin/survey-codes?id=${id}`)).body; assert.equal(lst.free, 1); assert.equal(lst.codes.filter((c) => c.state === "bad").length, 2);
  const r = await submit(client(), id); assert.equal(r.body.promo.code, codes[2]);
  const r2 = await submit(client(), id); assert.equal(r2.body.promoReason, "soldout");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM survey_codes WHERE survey_id=? AND state='bad'").get(id).n, 2);
  // удалить из пула можно только невыданный код
  assert.equal((await a("POST", "/api/admin/survey-code-del", { id, code: codes[2] })).status, 409);
  assert.equal((await a("POST", "/api/admin/survey-code-del", { id, code: codes[0] })).status, 200);
  assert.equal(db.prepare("SELECT 1 FROM promos WHERE code=?").get(codes[0]) !== undefined, true, "в promos код остаётся");
});

test("анонимный режим: в таблицах нет user_id, IP, устройства и времени точнее дня", async () => {
  const id = await mkSurvey({ privacy: "anon", storeRole: true }, { codes: 2 });
  const u = await signup("student"), g = client();
  await g("GET", `/api/survey/get?id=${id}`); const sv = g.jar.sv; assert.ok(sv);
  const r1 = await submit(u, id), r2 = await submit(g, id); assert.equal(r1.status, 200); assert.equal(r2.status, 200);
  const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  assert.deepEqual(cols("survey_responses"), ["id", "survey_id", "day", "role", "user_id", "consent_at", "answers"]);
  assert.deepEqual(cols("survey_marks"), ["survey_id", "kind", "mark", "n"]); assert.deepEqual(cols("survey_codes"), ["survey_id", "code", "state"]);
  const rows = db.prepare("SELECT * FROM survey_responses WHERE survey_id=?").all(id);
  assert.equal(rows.length, 2);
  for (const r of rows) { assert.equal(r.user_id, null); assert.equal(r.consent_at, ""); assert.match(r.id, /^[0-9a-f]{16}$/); assert.match(r.day, /^\d{4}-\d{2}-\d{2}$/); }
  assert.deepEqual(rows.map((r) => r.role).sort(), ["guest", "student"]);
  const marks = db.prepare("SELECT * FROM survey_marks WHERE survey_id=?").all(id);
  assert.deepEqual([...new Set(marks.map((m) => m.kind))].sort(), ["d", "i", "u"]); assert.ok(marks.every((m) => /^[0-9a-f]{32}$/.test(m.mark)));
  const dump = JSON.stringify([rows, marks, db.prepare("SELECT * FROM survey_codes WHERE survey_id=?").all(id)]);
  for (const secret of [u.id, u.email, u.ip, g.ip, sv, "198.51.100", "@t.ru"]) assert.ok(!dump.includes(secret), "в таблицах опроса не должно быть: " + secret);
  // метки разных опросов не совпадают (опросы не сопоставить)
  const id2 = await mkSurvey({ privacy: "anon" }); await submit(client(g.ip), id2);
  const m2 = db.prepare("SELECT mark FROM survey_marks WHERE survey_id=? AND kind='i'").get(id2).mark, m1 = db.prepare("SELECT mark FROM survey_marks WHERE survey_id=? AND kind='i'").get(id).mark;
  assert.notEqual(m1, m2);
  // без «сохранять роль» роль не пишется
  const id3 = await mkSurvey({ privacy: "anon", storeRole: false }); await submit(await signup("tutor"), id3);
  assert.equal(db.prepare("SELECT role FROM survey_responses WHERE survey_id=?").get(id3).role, "");
  // администратору тоже видно только день и роль
  const res = (await (await admin())("GET", `/api/admin/survey-results?id=${id}`)).body; assert.equal(res.total, 2); assert.ok(res.rows.every((x) => x.email === undefined && !("user_id" in x)));
});

test("режим account: вход и согласие обязательны, ответ связан с аккаунтом, согласие фиксируется, при удалении аккаунта ответы удаляются", async () => {
  const a = await admin(), id = await mkSurvey({ privacy: "account", audience: "student", answersRetentionDays: 365 }, { codes: 1 });
  const g = client(), gv = await g("GET", `/api/survey/get?id=${id}`);
  assert.equal(gv.body.requireLogin, true); assert.equal(gv.body.privacy, "account"); assert.match(gv.body.consentText, /14 лет/); assert.match(gv.body.notice.join(" "), /не анонимный/);
  assert.equal((await submit(g, id, OK, { consent: true })).status, 401); assert.equal((await submit(g, id)).body.code, "need_login");
  const u = await signup("student");
  assert.equal((await submit(u, id)).body.code, "no_consent"); assert.equal((await submit(u, id, OK, { consent: "yes" })).body.code, "no_consent");
  const r = await submit(u, id, OK, { consent: true }); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.ok(r.body.promo);
  const row = db.prepare("SELECT * FROM survey_responses WHERE survey_id=?").get(id);
  assert.equal(row.user_id, u.id); assert.match(row.consent_at, /^\d{4}-\d{2}-\d{2} [0-9a-f]{16}$/); assert.equal(row.role, "student");
  const res = (await a("GET", `/api/admin/survey-results?id=${id}`)).body; assert.equal(res.rows[0].email, u.email);
  const csv = (await a("GET", `/api/admin/survey-export?id=${id}`)).buf.toString("utf8"); assert.match(csv.split("\r\n")[0], /^\uFEFFДень;Роль;Email;/); assert.ok(csv.includes(u.email));
  assert.equal((await submit(u, id, OK, { consent: true })).status, 409);
  // кастомный текст согласия меняет хэш
  await a("POST", "/api/admin/survey-save", { id, consentText: "Своё согласие" });
  assert.equal((await client()("GET", `/api/survey/get?id=${id}`)).body.consentText, "Своё согласие");
  db.prepare("DELETE FROM users WHERE id=?").run(u.id);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM survey_responses WHERE survey_id=?").get(id).n, 0, "аккаунт удалён — ответы удалены");
});

test("правка структуры при наличии ответов: 409; тексты, обязательность, showIf и новые вопросы в конце — можно", async () => {
  const a = await admin(), id = await mkSurvey({}, {}); await submit(client(), id);
  const get = async () => (await a("GET", `/api/admin/survey?id=${id}`)).body, save = (patch) => a("POST", "/api/admin/survey-save", { id, ...patch });
  const qs = (await get()).questions, mod = (f) => { const c = structuredClone(qs); f(c); return c; };
  assert.equal((await save({ questions: mod((c) => { c[0].options = ["да", "нет", "может"]; }) })).status, 409);
  assert.equal((await save({ questions: mod((c) => { c[2].max = 7; }) })).status, 409);
  assert.equal((await save({ questions: mod((c) => { c[3].rows.push("r3"); }) })).status, 409);
  assert.equal((await save({ questions: mod((c) => { c[0].type = "multi"; }) })).status, 409);
  assert.equal((await save({ questions: qs.slice(0, 6) })).status, 409, "удалять нельзя");
  assert.equal((await save({ questions: mod((c) => { [c[5], c[6]] = [c[6], c[5]]; }) })).status, 409, "переставлять нельзя");
  assert.equal((await save({ privacy: "account" })).status, 409, "режим анонимности менять нельзя");
  assert.equal((await a("POST", "/api/admin/survey-status", { id, status: "draft" })).status, 409);
  const r = await save({ title: "Новое имя", questions: mod((c) => { c[0].text = "Другой текст"; c[0].hint = "подсказка"; c[2].required = true; c[1].showIf = { q: "q1", in: ["да", "нет"] }; c.push({ type: "text", text: "Новый" }); }) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const d = await get(); assert.equal(d.title, "Новое имя"); assert.equal(d.questions.length, 8); assert.equal(d.questions[7].id, "q8"); assert.equal(d.questions[0].text, "Другой текст");
  // старые ответы остались; новый вопрос в ответах просто пуст
  assert.equal(db.prepare("SELECT COUNT(*) n FROM survey_responses WHERE survey_id=?").get(id).n, 1);
});

test("статистика, результаты с пагинацией, CSV (защита от формул, мультивыбор, матрица)", async () => {
  const a = await admin(), id = await mkSurvey({}, {});
  const answers = [
    { ...OK, q3: 5, q5: 10, q6: "=1+1" }, { ...OK, q1: "нет", q2: ["B"], q3: 3, q4: { 0: 1, 1: 2 }, q5: 30, q6: "+cmd" },
    { q1: "да", q2: ["A"], q3: 4, q5: 20, q6: "@sum;\"q\"", q7: "строка1\nстрока2" }, { q1: "нет", q3: 4, q4: { 0: 5 }, q5: 600 }];
  for (const x of answers) assert.equal((await submit(client(), id, x)).status, 200);
  const st = (await a("GET", `/api/admin/survey-stats?id=${id}`)).body;
  assert.equal(st.total, 4); assert.equal(st.byRole.guest, 4); assert.equal(st.byDay.length, 1); assert.equal(st.byDay[0].n, 4);
  const q = (n) => st.questions.find((x) => x.id === n);
  assert.deepEqual(q("q1").dist, [{ label: "да", n: 2 }, { label: "нет", n: 2 }]); assert.equal(q("q1").answered, 4);
  assert.deepEqual(q("q2").dist, [{ label: "A", n: 2 }, { label: "B", n: 0 }, { label: "C", n: 1 }], "q2 скрыт при «нет» — ответ B отброшен"); assert.equal(q("q2").answered, 2);
  assert.deepEqual(q("q3").dist.map((x) => x.n), [0, 0, 1, 2, 1]); assert.equal(q("q3").avg, 4); assert.equal(q("q3").median, 4); assert.equal(q("q3").min, 3); assert.equal(q("q3").max, 5);
  assert.equal(q("q5").median, 25); assert.equal(q("q5").min, 10); assert.equal(q("q5").max, 600);
  assert.equal(q("q4").rows.length, 2); assert.equal(q("q4").rows[0].n, 3); assert.equal(q("q4").rows[0].avg, 3); assert.deepEqual(q("q4").rows[0].dist, [1, 0, 1, 0, 1]);
  assert.equal(q("q4").rows[1].n, 2); assert.equal(q("q4").rows[1].avg, 3.5); assert.deepEqual(q("q4").rows[1].dist, [0, 1, 0, 0, 1]);
  assert.equal(q("q6").texts.length, 3); assert.equal(q("q7").texts.length, 3);
  const res = (await a("GET", `/api/admin/survey-results?id=${id}&limit=3&offset=0`)).body, res2 = (await a("GET", `/api/admin/survey-results?id=${id}&limit=3&offset=3`)).body;
  assert.equal(res.total, 4); assert.equal(res.rows.length, 3); assert.equal(res2.rows.length, 1); assert.equal(new Set([...res.rows, ...res2.rows].map((r) => r.id)).size, 4);
  const ex = await a("GET", `/api/admin/survey-export?id=${id}`);
  assert.equal(ex.status, 200); assert.match(ex.headers.get("content-type"), /text\/csv/); assert.match(ex.headers.get("content-disposition"), /attachment; filename="survey-[a-z0-9]+-\d{4}-\d{2}-\d{2}\.csv"/);
  assert.deepEqual([...ex.buf.subarray(0, 3)], [0xef, 0xbb, 0xbf], "BOM"); const body = ex.buf.toString("utf8"), lines = body.split("\r\n");
  assert.ok(lines[0].includes("1. Вы пользуетесь Scorly?")); assert.ok(lines[0].includes("4. Важность [r1]") && lines[0].includes("4. Важность [r2]")); assert.ok(!lines[0].includes("Email"));
  assert.ok(body.includes("'=1+1"), "формулы экранируются"); assert.ok(body.includes("'+cmd")); assert.ok(body.includes("\"'@sum;\"\"q\"\"\""), "кавычки и «;» экранируются");
  assert.ok(body.includes("A | C"), "мультивыбор через « | »"); assert.ok(!/(^|;)=1\+1/m.test(body));
  assert.equal(lines.filter(Boolean).length, 5, "заголовок и 4 ответа");
});

test("коды: импорт из текста, настоящие списки из inputs, повторный импорт, отклонения", async () => {
  const a = await admin(), id = await mkSurvey({ promoDays: 5, promoTier: "pro" }, { open: false });
  // мусор вокруг, разный регистр, повторы внутри текста
  const t = "абв abc-1234-5678 и ABC-1234-5678, ещё xyz-aaaa-bbbb;\nZZZ-0000-1111 https://x.ru/?promo=Q2W-3E4R-5T6Y. нет: AB-1234-5678 и 12-34";
  const r = await a("POST", "/api/admin/survey-codes", { id, text: t }); assert.equal(r.status, 200);
  assert.equal(r.body.added, 4); assert.equal(r.body.created, 4); assert.equal(r.body.existed, 0); assert.equal(r.body.skipped, 0); assert.deepEqual(r.body.bad, []);
  const p = db.prepare("SELECT * FROM promos WHERE code='ABC-1234-5678'").get();
  assert.equal(p.kind, "days"); assert.equal(p.tier, "pro"); assert.equal(p.days, 5); assert.equal(p.max_uses, 1); assert.equal(p.batch, gid(id), "новые коды попадают в группу опроса"); assert.equal(p.created_by, adm.email); assert.match(p.note, /Опрос/);
  const r2 = await a("POST", "/api/admin/survey-codes", { id, text: "ABC-1234-5678 NEW-AAAA-BBBB" }); assert.equal(r2.body.added, 1); assert.equal(r2.body.skipped, 1);
  // уже существующий в promos код берётся как есть; скидочный, отключённый и использованный — отклоняются
  db.prepare("INSERT INTO promos(code,kind,tier,days,percent,max_uses,created_at) VALUES('OLD-AAAA-0001','days','ultima',30,0,1,1)").run();
  db.prepare("INSERT INTO promos(code,kind,tier,days,percent,max_uses,created_at) VALUES('DSC-AAAA-0002','discount','',0,20,1,1)").run();
  db.prepare("INSERT INTO promos(code,kind,tier,days,percent,max_uses,disabled,created_at) VALUES('OFF-AAAA-0003','days','pro',5,0,1,1,1)").run();
  db.prepare("INSERT INTO promos(code,kind,tier,days,percent,max_uses,used,created_at) VALUES('USD-AAAA-0004','days','pro',5,0,1,1,1)").run();
  const r3 = await a("POST", "/api/admin/survey-codes", { id, text: "OLD-AAAA-0001 DSC-AAAA-0002 OFF-AAAA-0003 USD-AAAA-0004" });
  assert.equal(r3.body.added, 1); assert.equal(r3.body.existed, 1); assert.equal(r3.body.created, 0); assert.equal(r3.body.bad.length, 3);
  assert.equal(db.prepare("SELECT tier,days FROM promos WHERE code='OLD-AAAA-0001'").get().tier, "ultima", "чужой код не трогаем");
  // код из пула другого опроса не берём
  const other = await mkSurvey({}, { open: false }); const r4 = await a("POST", "/api/admin/survey-codes", { id: other, text: "ABC-1234-5678" }); assert.equal(r4.body.added, 0); assert.equal(r4.body.bad.length, 1);
  // настоящие списки (если лежат рядом)
  for (const [f, n] of [["codes-tutors.txt", 50], ["codes-students.txt", 50]]) {
    const dir = process.env.SURVEY_CODES_DIR; if (!dir) continue; const file = path.join(dir, f); if (!fs.existsSync(file)) continue;
    const sid = await mkSurvey({ title: f }, { open: false }), text = fs.readFileSync(file, "utf8");
    const x = await a("POST", "/api/admin/survey-codes", { id: sid, text }); assert.equal(x.status, 200); assert.equal(x.body.added, n, f); assert.equal(x.body.created, n); assert.equal(x.body.bad.length, 0);
    assert.equal(SV.parseCodes(text).length, n); assert.ok(SV.parseCodes(text).every((c) => /^OPROS[RU]-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(c)));
    const y = await a("POST", "/api/admin/survey-codes", { id: sid, text }); assert.equal(y.body.added, 0); assert.equal(y.body.skipped, n);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM promos WHERE batch=?").get(gid(sid)).n, n, "50 кодов — одна группа");
  }
});

test("сроки: закрытие по дате и лимиту, удаление меток и ответов по retention", async () => {
  const a = await admin(), DAY = 864e5;
  // дата закрытия в прошлом — открыть нельзя; наступила после открытия — закрывается лениво и таймером
  const idD = await mkSurvey({}, {}); db.prepare("UPDATE surveys SET closes_at=? WHERE id=?").run(Date.now() - 1000, idD);
  assert.equal((await client()("GET", `/api/survey/get?id=${idD}`)).body.closed, true); assert.equal(db.prepare("SELECT status FROM surveys WHERE id=?").get(idD).status, "closed");
  assert.equal((await a("POST", "/api/admin/survey-status", { id: idD, status: "open" })).status, 400);
  const idP = await mkSurvey({}, {}); db.prepare("UPDATE surveys SET closes_at=? WHERE id=?").run(Date.now() - 1000, idP);
  assert.ok(SV.purgeSurveys().closed >= 1); assert.equal(db.prepare("SELECT status FROM surveys WHERE id=?").get(idP).status, "closed");
  // лимит ответов
  const idM = await mkSurvey({ maxResponses: 2 }, {});
  assert.equal((await submit(client(), idM)).status, 200); assert.equal(db.prepare("SELECT status FROM surveys WHERE id=?").get(idM).status, "open");
  assert.equal((await submit(client(), idM)).status, 200); assert.equal(db.prepare("SELECT status FROM surveys WHERE id=?").get(idM).status, "closed");
  assert.equal((await submit(client(), idM)).status, 403);
  // метки: через retention_days после закрытия; ответы: через answers_retention_days
  const id = await mkSurvey({ retentionDays: 30, answersRetentionDays: 100 }, {});
  await submit(client(), id); await submit(client(), id);
  const marks = () => db.prepare("SELECT COUNT(*) n FROM survey_marks WHERE survey_id=?").get(id).n, resp = () => db.prepare("SELECT COUNT(*) n FROM survey_responses WHERE survey_id=?").get(id).n;
  assert.ok(marks() >= 4); SV.purgeSurveys(); assert.ok(marks() >= 4, "пока опрос открыт — метки на месте");
  await a("POST", "/api/admin/survey-status", { id, status: "closed" });
  const setClosed = (days) => db.prepare("UPDATE surveys SET closed_at=? WHERE id=?").run(Date.now() - days * DAY, id);
  setClosed(29); SV.purgeSurveys(); assert.ok(marks() >= 4); assert.equal(resp(), 2);
  setClosed(31); const p1 = SV.purgeSurveys(); assert.equal(marks(), 0); assert.ok(p1.marks >= 4); assert.equal(resp(), 2, "ответы ещё хранятся");
  setClosed(101); const p2 = SV.purgeSurveys(); assert.equal(resp(), 0); assert.equal(p2.responses, 2);
  // 0 дней ответов — бессрочно
  const idK = await mkSurvey({ retentionDays: 1, answersRetentionDays: 0 }, {}); await submit(client(), idK); await a("POST", "/api/admin/survey-status", { id: idK, status: "closed" });
  db.prepare("UPDATE surveys SET closed_at=? WHERE id=?").run(Date.now() - 1000 * DAY, idK); SV.purgeSurveys();
  assert.equal(db.prepare("SELECT COUNT(*) n FROM survey_marks WHERE survey_id=?").get(idK).n, 0); assert.equal(db.prepare("SELECT COUNT(*) n FROM survey_responses WHERE survey_id=?").get(idK).n, 1);
});

test("плашка: роль и аудитория, пройденные скрываются, текст зависит от наличия промокодов", async () => {
  const a = await admin();
  for (const r of db.prepare("SELECT id FROM surveys WHERE banner_on=1").all()) db.prepare("UPDATE surveys SET banner_on=0 WHERE id=?").run(r.id);
  const id = await mkSurvey({ audience: "tutor", bannerText: "С подарком", bannerTextNopromo: "Без подарка" }, { codes: 1 });
  assert.equal((await a("POST", "/api/admin/survey-banner", { id, on: true })).status, 200);
  const tutor = await signup("tutor"), student = await signup("student"), guest = client();
  assert.deepEqual((await guest("GET", "/api/survey/banner")).body.items, [], "гостю плашка не нужна");
  assert.deepEqual((await student("GET", "/api/survey/banner")).body.items, [], "аудитория — репетиторы");
  const b = (await tutor("GET", "/api/survey/banner")).body.items; assert.equal(b.length, 1);
  assert.deepEqual(b[0], { id, title: "Тестовый опрос", text: "С подарком", promo: true, url: `/survey.html?id=${id}` });
  // кто-то забирает последний код — для остальных плашка без промо
  assert.ok((await submit(client(), id)).body.promo);
  const b2 = (await tutor("GET", "/api/survey/banner")).body.items[0]; assert.equal(b2.promo, false); assert.equal(b2.text, "Без подарка");
  // прошёл — плашки нет
  assert.equal((await submit(tutor, id)).status, 200); assert.deepEqual((await tutor("GET", "/api/survey/banner")).body.items, []);
  // закрытый опрос — плашки нет
  const t2 = await signup("tutor"); assert.equal((await t2("GET", "/api/survey/banner")).body.items.length, 1);
  await a("POST", "/api/admin/survey-status", { id, status: "closed" }); assert.deepEqual((await t2("GET", "/api/survey/banner")).body.items, []);
  // аудитория «все» видна и ученику
  const id2 = await mkSurvey({ audience: "all" }); await a("POST", "/api/admin/survey-banner", { id: id2, on: true });
  const it = (await student("GET", "/api/survey/banner")).body.items; assert.equal(it.length, 1); assert.equal(it[0].promo, false); assert.match(it[0].text, /Помогите улучшить Scorly/);
});

test("админка: список, алерты по кодам, дублирование, удаление, статусы", async () => {
  const a = await admin();
  const id = await mkSurvey({ title: "Алерты" }, { codes: 5 });
  assert.ok((await a("GET", "/api/admin/summary")).body.surveyAlerts >= 1, "открытый опрос с ≤5 свободных кодов даёт метку");
  const L = (await a("GET", "/api/admin/surveys")).body; const it = L.surveys.find((s) => s.id === id);
  assert.ok(L.alerts >= 1); assert.equal(it.status, "open"); assert.equal(it.responses, 0); assert.deepEqual(it.promo, { total: 5, free: 5, issued: 0, activated: 0 }); assert.equal(it.bannerOn, false); assert.equal(it.privacy, "anon");
  await submit(client(), id);
  // дубликат без ответов, кодов и меток
  const dup = await a("POST", "/api/admin/survey-duplicate", { id }); assert.equal(dup.status, 200); assert.notEqual(dup.body.id, id);
  const dd = (await a("GET", `/api/admin/survey?id=${dup.body.id}`)).body; assert.equal(dd.status, "draft"); assert.equal(dd.questions.length, 7); assert.equal(dd.promo.total, 0); assert.equal(dd.stats.total, 0); assert.match(dd.title, /копия/);
  assert.equal((await a("POST", "/api/admin/survey-status", { id: dup.body.id, status: "open" })).status, 200);
  assert.equal((await a("POST", "/api/admin/survey-status", { id: dup.body.id, status: "draft" })).status, 200, "без ответов черновик вернуть можно");
  assert.equal((await a("POST", "/api/admin/survey-status", { id: dup.body.id, status: "weird" })).status, 400);
  // удаление: ответы, метки, пул — вместе с опросом, сами промокоды остаются
  const bt = gid(id);
  const del = await a("POST", "/api/admin/survey-delete", { id }); assert.equal(del.status, 200); assert.deepEqual(del.body.deleted, { responses: 1, marks: 2, codes: 5 });
  assert.equal(db.prepare("SELECT COUNT(*) n FROM promos WHERE batch=?").get(bt).n, 5);
  assert.equal(db.prepare("SELECT survey_id s FROM promo_groups WHERE id=?").get(bt).s, "", "группа осталась, от опроса отвязана");
  for (const t of ["surveys", "survey_responses", "survey_marks", "survey_codes"]) assert.equal(db.prepare(`SELECT COUNT(*) n FROM ${t} WHERE ${t === "surveys" ? "id" : "survey_id"}=?`).get(id).n, 0);
  assert.equal((await a("GET", `/api/admin/survey?id=${id}`)).status, 404);
  assert.equal((await a("POST", "/api/admin/survey-delete", { id })).status, 404);
  assert.equal((await a("GET", "/api/admin/survey-bogus")).status, 404);
});

test("защита: лимит запросов с одного IP и блокировка IP", async () => {
  const id = await mkSurvey({}, {}), ip = "192.0.2.77";
  let last; for (let i = 0; i < 41; i++) last = await client(ip)("POST", "/api/survey/submit", { id, answers: {} });
  assert.equal(last.status, 429); assert.equal(last.body.code, "rate_limited");
  // заблокированный адрес: опросы недоступны
  assert.equal((await (await admin())("POST", "/api/admin/ip-block", { ip: "192.0.2.88", reason: "тест" })).status, 200);
  assert.equal((await client("192.0.2.88")("GET", `/api/survey/get?id=${id}`)).status, 403);
});

test("короткая ссылка /s/<id> и страница /survey.html (без входа)", async () => {
  const id = await mkSurvey({}, { open: false });
  const r = await fetch(`${base}/s/${id}`, { redirect: "manual" }); assert.equal(r.status, 302); assert.equal(r.headers.get("location"), `/survey.html?id=${id}`);
  assert.equal((await fetch(`${base}/s/${id}/`, { redirect: "manual" })).status, 302);
  assert.equal((await fetch(`${base}/s/..%2Fx`, { redirect: "manual" })).status, 404);
  const rb = await (await fetch(`${base}/robots.txt`)).text(); assert.match(rb, /Disallow: \/survey\.html/);
  if (fs.existsSync(path.resolve(import.meta.dirname, "../../public/survey.html"))) {
    const p = await fetch(`${base}/survey.html?id=${id}`); assert.equal(p.status, 200); assert.match(p.headers.get("content-type"), /text\/html/);
    assert.match(p.headers.get("content-security-policy"), /default-src 'self'/); assert.match(p.headers.get("x-robots-tag"), /noindex/); assert.equal(p.headers.get("cache-control"), "no-cache");
  }
});

// ---------- v153: группы промокодов и награда за опрос ----------
const poolOf = (sid) => db.prepare("SELECT code, state FROM survey_codes WHERE survey_id=? ORDER BY code").all(sid).map((x) => ({ ...x }));
const bodyP = (r) => JSON.stringify(r.body);

test("награда: create — создаёт группу и пул, включает промокоды; лимиты и валидация", async () => {
  const a = await admin(), id = await mkSurvey({ promoEnabled: false, promoTier: "pro", promoDays: 5 }, { open: false });
  assert.equal((await a("GET", `/api/admin/survey?id=${id}`)).body.promoEnabled, false);
  for (const bad of [{ count: 0 }, { count: 201 }, { count: 2.5 }, { count: "x" }, { tier: "max" }, { tier: "free" }, { days: 0 }, { days: 3661 }]) {
    const r = await a("POST", "/api/admin/survey-reward", { id, mode: "create", count: 3, tier: "ultima", days: 7, ...bad }); assert.equal(r.status, 400, bodyP(r));
  }
  assert.equal(poolOf(id).length, 0, "ошибочные запросы ничего не создают");
  assert.equal((await a("POST", "/api/admin/survey-reward", { id, mode: "wat" })).status, 400);
  assert.equal((await a("POST", "/api/admin/survey-reward", { id: "nope0000", mode: "create", count: 1, tier: "pro", days: 1 })).status, 404);
  const r = await a("POST", "/api/admin/survey-reward", { id, mode: "create", count: 5, prefix: "rw", tier: "ultima", days: 7, name: "Награда за опрос" });
  assert.equal(r.status, 200, bodyP(r)); assert.equal(r.body.added, 5); assert.equal(r.body.codes.length, 5);
  assert.match(r.body.codes[0], /^RW-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(r.body.group.name, "Награда за опрос"); assert.equal(r.body.group.surveyId, id); assert.equal(r.body.group.count, 5); assert.equal(r.body.group.tier, "ultima");
  assert.equal(poolOf(id).length, 5); assert.ok(poolOf(id).every((x) => x.state === "free"));
  const p = db.prepare("SELECT * FROM promos WHERE code=?").get(r.body.codes[0]); assert.equal(p.kind, "days"); assert.equal(p.tier, "ultima"); assert.equal(p.days, 7); assert.equal(p.max_uses, 1); assert.equal(p.batch, r.body.group.id);
  const d = (await a("GET", `/api/admin/survey?id=${id}`)).body;
  assert.equal(d.promoEnabled, true); assert.equal(d.promoTier, "ultima"); assert.equal(d.promoDays, 7); assert.equal(d.promo.total, 5); assert.equal(d.promo.free, 5);
  assert.equal(d.rewardGroups.length, 1); assert.equal(d.rewardGroups[0].id, r.body.group.id);
  // список «Промокоды» видит группу, привязанную к опросу
  assert.equal((await a("GET", "/api/admin/promos")).body.groups?.find((g) => g.id === r.body.group.id)?.surveyId, id);
  // награда реально выдаётся
  assert.equal((await a("POST", "/api/admin/survey-status", { id, status: "open" })).status, 200);
  const s1 = await submit(client(), id); assert.equal(s1.status, 200); assert.ok(r.body.codes.includes(s1.body.promo.code)); assert.equal(s1.body.promo.text, "Ультима на 7 дней");
  assert.equal((await a("GET", `/api/admin/survey?id=${id}`)).body.rewardGroups[0].count, 5);
  // count=1 тоже даёт группу; максимум — 200
  const id2 = await mkSurvey({}, { open: false }), r2 = await a("POST", "/api/admin/survey-reward", { id: id2, mode: "create", count: 1, tier: "pro", days: 3 });
  assert.equal(r2.status, 200); assert.equal(r2.body.group.count, 1); assert.equal(r2.body.group.name, "Опрос: Тестовый опрос");
  const id3 = await mkSurvey({}, { open: false }), r3 = await a("POST", "/api/admin/survey-reward", { id: id3, mode: "create", count: 200, tier: "pro", days: 3660 });
  assert.equal(r3.status, 200); assert.equal(r3.body.added, 200); assert.equal(poolOf(id3).length, 200);
});

test("награда: attach — существующая группа попадает в пул; отклоняются использованные, отключённые, чужие", async () => {
  const a = await admin(), PR = await import("../src/promo.js");
  const id = await mkSurvey({ promoEnabled: false }, { open: false }), other = await mkSurvey({}, { open: false });
  const g = PR.createGroup({ email: "boss@adm.ru" }, { name: "Готовая группа", tier: "ultima", days: 30, count: 6, prefix: "ATT" });
  // неподходящие коды в группе: использованный, отключённый, истёкший, код другого опроса
  const [c0, c1, c2, c3, c4] = g.codes;
  db.prepare("UPDATE promos SET used=1 WHERE code=?").run(c0); db.prepare("UPDATE promos SET disabled=1 WHERE code=?").run(c1); db.prepare("UPDATE promos SET until=? WHERE code=?").run(Date.now() - 1000, c2);
  db.prepare("INSERT INTO survey_codes(survey_id,code,state) VALUES(?,?,'free')").run(other, c3);
  // список групп для привязки
  const lst = await a("GET", `/api/admin/survey-groups?id=${id}`); assert.equal(lst.status, 200);
  const it = lst.body.groups.find((x) => x.id === g.batch); assert.ok(it); assert.equal(it.count, 6); assert.equal(it.surveyId, ""); assert.equal(it.surveyTitle, ""); assert.ok(it.free > 0 && it.text);
  const r = await a("POST", "/api/admin/survey-reward", { id, mode: "attach", groupId: g.batch }); assert.equal(r.status, 200, bodyP(r));
  assert.equal(r.body.added, 2, "годных кодов — два (c4 и последний)"); assert.equal(r.body.bad.length, 4); assert.ok(r.body.bad.some((m) => m.startsWith(c0) && /использован/.test(m)));
  assert.ok(r.body.bad.some((m) => m.startsWith(c1) && /отключ/.test(m))); assert.ok(r.body.bad.some((m) => m.startsWith(c2) && /истёк/.test(m))); assert.ok(r.body.bad.some((m) => m.startsWith(c3) && /другого опроса/.test(m)));
  assert.equal(r.body.group.surveyId, id);
  const pool = poolOf(id).map((x) => x.code); assert.ok(pool.includes(c4)); assert.ok(![c0, c1, c2, c3].some((c) => pool.includes(c)));
  assert.equal(poolOf(other).length, 1, "пул чужого опроса не тронут");
  const d = (await a("GET", `/api/admin/survey?id=${id}`)).body; assert.equal(d.promoEnabled, true); assert.equal(d.promoTier, "ultima"); assert.equal(d.promoDays, 30); assert.equal(d.rewardGroups.length, 1);
  // повтор — коды не дублируются; группа, привязанная к другому опросу, недоступна
  const r2 = await a("POST", "/api/admin/survey-reward", { id, mode: "attach", groupId: g.batch }); assert.equal(r2.status, 200); assert.equal(r2.body.added, 0); assert.equal(r2.body.skipped, 2); assert.equal(poolOf(id).length, 2);
  const r3 = await a("POST", "/api/admin/survey-reward", { id: other, mode: "attach", groupId: g.batch }); assert.equal(r3.status, 409, bodyP(r3));
  assert.ok(!(await a("GET", `/api/admin/survey-groups?id=${other}`)).body.groups.some((x) => x.id === g.batch), "привязанная к другому опросу группа не предлагается");
  assert.equal((await a("POST", "/api/admin/survey-reward", { id, mode: "attach", groupId: "ffffffff" })).status, 404);
  // скидочная группа и группа без годных кодов не привязываются
  const dg = PR.createGroup({ email: "boss@adm.ru" }, { tier: "pro", days: 3, count: 2 }); db.prepare("UPDATE promos SET used=1 WHERE batch=?").run(dg.batch);
  const r4 = await a("POST", "/api/admin/survey-reward", { id: other, mode: "attach", groupId: dg.batch }); assert.equal(r4.status, 400, bodyP(r4)); assert.equal(PR.groupInfo(dg.batch).surveyId, "");
  db.prepare("INSERT INTO promo_groups(id,name,survey_id,created_at,created_by) VALUES('disc0001','Скидки','',1,'x')").run();
  db.prepare("INSERT INTO promos(code,kind,tier,days,percent,max_uses,batch,created_at) VALUES('DIS-AAAA-0001','discount','',0,10,1,'disc0001',1)").run();
  const r5 = await a("POST", "/api/admin/survey-reward", { id: other, mode: "attach", groupId: "disc0001" }); assert.equal(r5.status, 400, bodyP(r5));
  assert.ok(!(await a("GET", `/api/admin/survey-groups?id=${other}`)).body.groups.some((x) => x.id === "disc0001"));
});

test("награда: detach — свободные коды уходят из пула, выданные остаются; группа отвязывается", async () => {
  const a = await admin(), PR = await import("../src/promo.js");
  const id = await mkSurvey({}, { open: false });
  const r = await a("POST", "/api/admin/survey-reward", { id, mode: "create", count: 4, tier: "pro", days: 5 }); assert.equal(r.status, 200);
  const gidv = r.body.group.id; assert.equal((await a("POST", "/api/admin/survey-status", { id, status: "open" })).status, 200);
  const s1 = await submit(client(), id), given = s1.body.promo.code;
  const dt = await a("POST", "/api/admin/survey-reward", { id, mode: "detach", groupId: gidv }); assert.equal(dt.status, 200, bodyP(dt)); assert.equal(dt.body.removed, 3);
  assert.deepEqual(poolOf(id), [{ code: given, state: "issued" }], "выданный код остаётся в пуле");
  assert.equal(PR.groupInfo(gidv).surveyId, ""); assert.equal(PR.groupInfo(gidv).count, 4, "коды в promos целы");
  assert.equal((await a("GET", `/api/admin/survey?id=${id}`)).body.rewardGroups.length, 0);
  assert.equal((await a("POST", "/api/admin/survey-reward", { id, mode: "detach", groupId: gidv })).status, 400, "уже отвязана");
  // выданный код по-прежнему активируется
  const u = await signup("student"), act = await u("POST", "/api/promo/redeem", { code: given }); assert.equal(act.status, 200, bodyP(act));
  // отвязанную группу можно привязать заново — выданный код остаётся, свободные возвращаются
  const re = await a("POST", "/api/admin/survey-reward", { id, mode: "attach", groupId: gidv }); assert.equal(re.status, 200); assert.equal(re.body.added, 3);
  assert.equal((await a("GET", `/api/admin/survey-groups?id=${id}`)).body.groups.some((x) => x.id === gidv), true, "своя группа в списке");
});

test("награда: импорт списка кладёт новые и существующие коды в группу опроса; поле rewardGroups и статистика", async () => {
  const a = await admin(), PR = await import("../src/promo.js");
  const id = await mkSurvey({ promoDays: 5 }, { open: false });
  db.prepare("INSERT INTO promos(code,kind,tier,days,percent,max_uses,created_at) VALUES('IMP-AAAA-0001','days','pro',5,0,1,1)").run();
  db.prepare("INSERT INTO promos(code,kind,tier,days,percent,max_uses,batch,created_at) VALUES('IMP-AAAA-0002','days','pro',5,0,1,'oldbatch',1)").run();
  const r = await a("POST", "/api/admin/survey-codes", { id, text: "NEW-AAAA-0001 NEW-AAAA-0002 IMP-AAAA-0001 IMP-AAAA-0002" }); assert.equal(r.body.added, 4); assert.equal(r.body.created, 2); assert.equal(r.body.existed, 2);
  const g = gid(id); assert.ok(g, "группа опроса создана");
  assert.deepEqual(db.prepare("SELECT code FROM promos WHERE batch=? ORDER BY code").all(g).map((x) => x.code), ["IMP-AAAA-0001", "NEW-AAAA-0001", "NEW-AAAA-0002"], "код с чужой группой остаётся в своей");
  assert.equal(PR.groupInfo(g).name, "Опрос: Тестовый опрос");
  // повторный импорт группу не плодит
  await a("POST", "/api/admin/survey-codes", { id, text: "NEW-AAAA-0003" }); assert.equal(db.prepare("SELECT COUNT(*) n FROM promo_groups WHERE survey_id=?").get(id).n, 1); assert.equal(PR.groupInfo(g).count, 4);
  const d = (await a("GET", `/api/admin/survey?id=${id}`)).body; assert.equal(d.rewardGroups.length, 1); assert.equal(d.rewardGroups[0].count, 4); assert.equal(d.rewardGroups[0].activated, 0);
  // активация кода отражается в группе и в статистике опроса
  db.prepare("UPDATE promos SET used=1 WHERE code='NEW-AAAA-0001'").run();
  const st = (await a("GET", `/api/admin/survey-stats?id=${id}`)).body.promo; assert.equal(st.activated, 1); assert.equal(st.groups[0].activated, 1); assert.equal(st.groups[0].count, 4);
  // список «Промокоды» показывает ту же группу со счётчиком
  const pg = (await a("GET", "/api/admin/promos")).body.groups.find((x) => x.id === g); assert.equal(pg.activated, 1); assert.equal(pg.count, 4); assert.equal(pg.surveyId, id);
  // CLI-путь без кодов группы не создаёт
  const empty = await mkSurvey({}, { open: false }); await a("POST", "/api/admin/survey-codes", { id: empty, text: "ничего нет" }); assert.equal(gid(empty), undefined);
});

test("награда: удаление опроса отвязывает группы, коды остаются; права администратора", async () => {
  const a = await admin(), PR = await import("../src/promo.js"), u = await signup("tutor");
  const id = await mkSurvey({}, { open: false }), r = await a("POST", "/api/admin/survey-reward", { id, mode: "create", count: 3, tier: "pro", days: 5 }), gv = r.body.group.id;
  const id2 = await mkSurvey({}, { open: false }), r2 = await a("POST", "/api/admin/survey-reward", { id: id2, mode: "create", count: 2, tier: "pro", days: 5 }), gv2 = r2.body.group.id;
  // не администратор: 403 на все новые маршруты
  assert.equal((await u("GET", `/api/admin/survey-groups?id=${id}`)).status, 403);
  assert.equal((await u("POST", "/api/admin/survey-reward", { id, mode: "detach", groupId: gv })).status, 403);
  assert.equal((await client()("POST", "/api/admin/survey-reward", { id, mode: "create", count: 1, tier: "pro", days: 1 })).status, 401);
  assert.equal((await fetch(`${base}/api/admin/survey-reward`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status, 403, "без CSRF-заголовка");
  assert.equal(PR.groupInfo(gv).surveyId, id);
  const del = await a("POST", "/api/admin/survey-delete", { id }); assert.equal(del.status, 200, bodyP(del));
  assert.equal(PR.groupInfo(gv).surveyId, "", "группа отвязана"); assert.equal(PR.groupInfo(gv).count, 3, "коды остались"); assert.equal(PR.groupInfo(gv2).surveyId, id2, "чужая группа не затронута");
  // отвязанную группу уже можно удалить, привязанную — нет
  assert.equal((await a("POST", "/api/admin/promo-group", { id: gv2, action: "delete" })).status, 409);
  assert.equal((await a("POST", "/api/admin/promo-group", { id: gv, action: "delete" })).status, 200);
});
