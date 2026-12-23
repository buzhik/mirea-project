// «Отчёт для родителей»: закрытая ссылка /r/<token> — создание, просмотр без входа, отзыв, чужие ученики, персональные данные, срок.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-parent-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", ADMIN_EMAIL: "boss@adm.ru" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let n = 0;
async function user(role, first, last) {
  let cookie = "";
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || ""; return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text(), headers: r.headers };
  };
  const email = `p${++n}x${Date.now() % 1e6}@parent-test.ru`;
  const r = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: first, lastName: last });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; c.email = email; return c;
}
const anon = async (p) => { const r = await fetch(base + p); return { status: r.status, body: await r.text(), headers: r.headers }; };
const tokenOf = (url) => url.split("/r/")[1];
const day = (k) => { const d = new Date(Date.now() + 3 * 3600e3 + k * 864e5); return d.toISOString().slice(0, 10); };

/** репетитор с журналом (ученик «Петя Учеников», уроки, расписание, оплаты, телефон в заметке) и привязанный ученик-аккаунт */
async function setup() {
  const T = await user("tutor", "Анна", "Репетиторова"), S = await user("student", "Петя", "Учеников");
  assert.equal((await T("POST", "/api/link/request", { code: S.code })).status, 200);
  const L = (await S("GET", "/api/link")).body.links; assert.equal((await S("POST", "/api/link/accept", { id: L[0].id })).status, 200);
  const J = {
    students: [{ id: "st1", name: "Петя Учеников", rate: 2250, note: "мама +7 999 123-45-67", grade: "11" }, { id: "st2", name: "Маша Другая", rate: 1000, note: "", grade: "9" }],
    topics: [{ id: "tp1", title: "Логарифмы" }, { id: "tp2", title: "Производная" }],
    lessons: [{ id: "l1", sid: "st1", date: day(-20), price: 2250, topics: ["tp1"], note: "секретная заметка урока" }, { id: "l2", sid: "st1", date: day(-6), price: 2250, topics: ["tp2"] }, { id: "l3", sid: "st1", date: day(-2), price: 2250, topics: [] }, { id: "l9", sid: "st1", date: day(-200), price: 2250, topics: [] }],
    payments: [{ id: "p1", sid: "st1", date: day(-5), amount: 4500 }, { id: "p2", sid: "st1", date: day(-1), amount: 2250 }],
    sched: [{ id: "e1", sid: "st1", date: day(3), time: "16:30" }, { id: "e2", sid: "st1", date: day(10), time: "16:30" }],
  };
  assert.equal((await T("PUT", "/api/kv/main", { json: JSON.stringify(J) })).status, 200);
  const link = (await T("GET", "/api/link")).body.links[0];
  assert.equal((await T("POST", "/api/link/journal", { id: link.id, sid: "st1" })).status, 200);
  return { T, S, link };
}

test("отчёт: создание, просмотр без входа, предпросмотр, перевыпуск и отзыв → 404", async () => {
  const { T, S } = await setup();
  const st = await T("GET", "/api/parent?sid=st1"); assert.equal(st.status, 200); assert.equal(st.body.report, null); assert.equal(st.body.linked, true); assert.equal(st.body.journal, true); assert.equal(st.body.name, "Петя");
  const c = await T("POST", "/api/parent/link", { sid: "st1", comment: "Петя молодец,\nработаем над №13." });
  assert.equal(c.status, 200, JSON.stringify(c.body)); const tok = tokenOf(c.body.url);
  assert.match(tok, /^[A-Za-z0-9_-]{22}$/, "128 бит в base64url");
  assert.ok(c.body.url.startsWith("http://localhost/r/"));
  // в базе только хэш ссылки
  const row = db.prepare("SELECT * FROM parent_reports WHERE id=?").get(c.body.report.id);
  assert.equal(row.token_hash, crypto.createHash("sha256").update(tok).digest("hex"));
  assert.ok(!JSON.stringify(row).includes(tok), "сама ссылка в базе не хранится");
  assert.ok(Math.abs(row.expires_at - (row.created_at + 90 * 864e5)) < 5, "по умолчанию — 90 дней");

  const r = await anon("/r/" + tok); assert.equal(r.status, 200);
  assert.match(r.body, /<h1>Петя<\/h1>/); assert.match(r.body, /Анна Р\./, "репетитор — имя и инициал");
  assert.match(r.body, /работаем над №13/); assert.match(r.body, /Как читать эти цифры/);
  assert.match(r.body, /Следующее занятие/); assert.match(r.body, /16:30/);
  assert.match(r.body, /Логарифмы|Производная/);
  assert.ok(!/<script/i.test(r.body), "на странице нет скриптов");
  assert.equal(r.headers.get("cache-control"), "no-store, max-age=0");
  assert.match(r.headers.get("x-robots-tag"), /noindex/); assert.match(r.body, /<meta name="robots" content="noindex/);
  assert.match(r.headers.get("content-security-policy"), /default-src 'none'/); assert.match(r.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal(r.headers.get("referrer-policy"), "no-referrer");
  // период «весь»: тот урок, что был 200 дней назад, теперь считается
  const all = await anon("/r/" + tok + "?p=all"); assert.equal(all.status, 200); assert.match(all.body, /aria-current="page">Весь период/);
  assert.match(all.body, /<div class="big">4<\/div>/); assert.match(r.body, /<div class="big">3<\/div>/);
  // счётчик просмотров и предпросмотр (только автору)
  const st2 = (await T("GET", "/api/parent?student=" + S.id)).body.report; assert.equal(st2.views, 2); assert.equal(st2.active, true);
  const pv = await T("GET", `/api/parent/${st2.id}/preview`); assert.equal(pv.status, 200); assert.match(pv.body, /<h1>Петя<\/h1>/);
  assert.match(pv.headers.get("content-security-policy"), /frame-ancestors 'self'/);
  // настройки: разделы и комментарий
  const sv = await T("POST", "/api/parent/" + st2.id, { sections: { topics: false, next: false }, comment: "" }); assert.equal(sv.status, 200);
  assert.equal(sv.body.report.sections.topics, 0); assert.equal(sv.body.report.sections.lessons, 1);
  assert.match((await anon("/r/" + tok)).body, /data-subj="math"/);
  await T("POST", "/api/parent/" + st2.id, { exam: "rege" }); const ru = await anon("/r/" + tok); assert.match(ru.body, /data-subj="rus"/, "русский — тема «Словарь»"); assert.match(ru.body, /ЕГЭ русский · Русский язык/);
  const r2 = await anon("/r/" + tok); assert.ok(!/Логарифмы/.test(r2.body)); assert.ok(!/Следующее занятие/.test(r2.body)); assert.ok(!/Комментарий репетитора/.test(r2.body));
  // перевыпуск: старая ссылка перестаёт работать, новая работает
  const g = await T("POST", "/api/parent/link", { sid: "st1" }); const tok2 = tokenOf(g.body.url); assert.notEqual(tok2, tok); assert.equal(g.body.report.id, st2.id, "тот же отчёт");
  assert.equal((await anon("/r/" + tok)).status, 404); assert.equal((await anon("/r/" + tok2)).status, 200);
  // отзыв
  const rv = await T("POST", `/api/parent/${st2.id}/revoke`); assert.equal(rv.status, 200); assert.equal(rv.body.report.active, false);
  const gone = await anon("/r/" + tok2); assert.equal(gone.status, 404); assert.match(gone.body, /Ссылка не работает/); assert.ok(!/Петя/.test(gone.body));
  assert.equal((await anon("/r/not-a-token")).status, 404);
});

test("отчёт: чужой ученик — нельзя; ученик не создаёт отчёты; чужой отчёт не трогается", async () => {
  const { T, S } = await setup();
  const T2 = await user("tutor", "Олег", "Чужой");
  assert.equal((await T2("POST", "/api/parent/link", { student: S.id })).status, 404, "ученик не связан с этим репетитором");
  assert.equal((await T2("POST", "/api/parent/link", { sid: "st1" })).status, 404, "в журнале этого репетитора нет такого ученика");
  assert.equal((await T2("GET", "/api/parent?student=" + S.id)).status, 404);
  assert.equal((await T2("POST", "/api/parent/link", {})).status, 400);
  assert.equal((await T("POST", "/api/parent/link", { sid: "nope" })).status, 404);
  const own = await T("POST", "/api/parent/link", { student: S.id }); assert.equal(own.status, 200);
  assert.equal((await T2("POST", `/api/parent/${own.body.report.id}/revoke`)).status, 404);
  assert.equal((await T2("POST", `/api/parent/${own.body.report.id}`, { comment: "взлом" })).status, 404);
  assert.equal((await T2("GET", `/api/parent/${own.body.report.id}/preview`)).status, 404);
  assert.equal((await S("POST", "/api/parent/link", { student: S.id })).status, 403, "ученик не может");
  assert.equal((await anon("/r/" + tokenOf(own.body.url))).status, 200, "ссылка автора по-прежнему работает");
  // ученик отвязался — его ДЗ и активность больше не попадают в отчёт, журнал остаётся
  const lid = (await S("GET", "/api/link")).body.links[0].id; assert.equal((await S("POST", "/api/link/decline", { id: lid })).status, 200);
  const p = await anon("/r/" + tokenOf(own.body.url)); assert.equal(p.status, 200); assert.ok(!/Домашние задания/.test(p.body)); assert.match(p.body, /Занятия/);
});

test("отчёт: на странице нет почты, фамилии, телефона и сумм; оплата — выключена по умолчанию и только числом занятий", async () => {
  const { T, S } = await setup();
  // ДЗ: №1 — три верных ответа, №2 — ошибка
  const hw = await T("POST", "/api/hw", { student_id: S.id, exam: "ege", pick: [{ n: 1, count: 3 }, { n: 2, count: 1 }] }); assert.equal(hw.status, 200, JSON.stringify(hw.body));
  const full = (await T("GET", "/api/hw/" + hw.body.id)).body;
  assert.equal((await S("POST", `/api/hw/${hw.body.id}/work/start`)).status, 200);
  for (const it of full.items) assert.equal((await S("POST", `/api/hw/${hw.body.id}/item/${it.id}`, { answer: it.n === 1 ? it.answer : "-99999" })).status, 200);
  assert.equal((await S("POST", `/api/hw/${hw.body.id}/work/finish`)).status, 200);
  const c = await T("POST", "/api/parent/link", { sid: "st1" }); const tok = tokenOf(c.body.url);
  const r = await anon("/r/" + tok); assert.equal(r.status, 200);
  for (const bad of [S.email, T.email, "Учеников", "Репетиторова", "999 123", "+7", "секретная заметка", "4500", "4 500", "2250", "2 250", "₽", "@"]) assert.ok(!r.body.includes(bad), "на странице не должно быть: " + bad);
  assert.ok(!/Оплачено/.test(r.body), "оплата выключена по умолчанию");
  assert.match(r.body, /Домашние задания/); assert.match(r.body, /1 из 1/); assert.match(r.body, /75%/, "3 верных из 4");
  assert.match(r.body, /Получается/); assert.match(r.body, /№1/); assert.match(r.body, /Над чем работаем/); assert.match(r.body, /№2/);
  assert.ok(!/Активность/.test(r.body), "активность ученика по умолчанию выключена");
  // включаем оплату: только «оплачено занятий: N» (6750 ₽ покрывают 3 урока по порядку дат: один давний и два из этих 4 недель)
  await T("POST", "/api/parent/" + c.body.report.id, { sections: { pay: true } });
  const p = await anon("/r/" + tok); assert.match(p.body, /Оплачено занятий: <b>2<\/b>/);
  for (const bad of ["4500", "6750", "6 750", "2250", "₽"]) assert.ok(!p.body.includes(bad), "суммы не показываются: " + bad);
  const pa = await anon("/r/" + tok + "?p=all"); assert.match(pa.body, /Оплачено занятий: <b>3<\/b>/);
  // ответ API репетитору тоже без лишнего: в настройках нет ссылки-токена после создания
  const st = (await T("GET", "/api/parent?sid=st1")).body; assert.ok(!JSON.stringify(st).includes(tok));
});

test("отчёт: срок действия — истёкшая ссылка даёт 404, бессрочная работает, смена срока пересчитывает дату", async () => {
  const { T } = await setup();
  const c = await T("POST", "/api/parent/link", { sid: "st1", days: 30 }); const tok = tokenOf(c.body.url), id = c.body.report.id;
  const row = db.prepare("SELECT created_at, expires_at FROM parent_reports WHERE id=?").get(id);
  assert.ok(Math.abs(row.expires_at - (row.created_at + 30 * 864e5)) < 5);
  assert.equal((await anon("/r/" + tok)).status, 200);
  db.prepare("UPDATE parent_reports SET expires_at=? WHERE id=?").run(Date.now() - 1000, id);
  assert.equal((await anon("/r/" + tok)).status, 404, "срок вышел");
  const st = (await T("GET", "/api/parent?sid=st1")).body.report; assert.equal(st.active, false); assert.equal(st.expired, true);
  // продлеваем: бессрочно
  const sv = await T("POST", "/api/parent/" + id, { days: 0 }); assert.equal(sv.body.report.expiresAt, 0); assert.equal(sv.body.report.active, true);
  assert.equal((await anon("/r/" + tok)).status, 200);
  const s9 = await T("POST", "/api/parent/" + id, { days: 180 }); assert.ok(Math.abs(s9.body.report.expiresAt - (row.created_at + 180 * 864e5)) < 5);
  const bad = await T("POST", "/api/parent/" + id, { days: 9999 }); assert.equal(bad.body.report.days, 90, "неизвестный срок — по умолчанию 90 дней");
});

test("отчёт: частые запросы с одного адреса ограничиваются (429)", async () => {
  let last = 0; for (let i = 0; i < 130 && last !== 429; i++) last = (await anon("/r/" + crypto.randomBytes(16).toString("base64url"))).status;
  assert.equal(last, 429);
});
