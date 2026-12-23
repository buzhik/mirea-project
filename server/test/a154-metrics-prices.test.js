// v154 (A5): метрики — фильтр администратора/тестовых/заблокированных на ВСЕХ показателях, --include-admin, переименование
// (mocks.created, usage) с алиасами на один релиз, ключ пробника oge (миграция не нужна, история сохраняется);
// цены в статике и письмах совпадают с config.js (см. раздел «цены» ниже).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-a154m-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", ADMIN_EMAIL: "boss@adm.ru" });
const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
await import("../src/server.js"); // подтянуть все модули → создать все таблицы
const { db } = await import("../src/db.js");
const { createUser } = await import("../src/auth.js");
const MK = await import("../src/mock.js");
after(() => { fs.rmSync(dir, { recursive: true, force: true }); });

const now = Date.now(), day = new Date(now + 3 * 3600e3).toISOString().slice(0, 10), mon = day.slice(0, 7);
const U = {};
function mk(key, email, role, blocked = 0) { const u = createUser(email, "password123", null, true, role); const id = u.id || db.prepare("SELECT id FROM users WHERE email=?").get(email).id; U[key] = id; if (blocked) db.prepare("UPDATE users SET blocked_at=? WHERE id=?").run(now, id); }
function seedFor(key, i) {
  const id = U[key];
  db.prepare("INSERT INTO mocks(id,user_id,exam,kim,tasks,created_at,started_at,finished_at) VALUES(?,?,?,?,?,?,?,?)").run("m" + key.padEnd(15, "0"), id, key === "test" ? "oge" : "ege", "1", "[]", now, now, key === "stud" ? now : 0);
  db.prepare("INSERT INTO gen_log(user_id,ts,exam,mode,n) VALUES(?,?,?,?,?)").run(id, now, "ege", "variant", 5);
  db.prepare("INSERT INTO usage(user_id,month,kind,n) VALUES(?,?,?,?)").run(id, mon, "tasks", 10 + i);
  db.prepare("INSERT INTO bank_done(user_id,task_id,exam,n,ok,tries,fails,first_at,last_at,ok_at) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id, "t" + key, "ege", 1, 1, 1, 0, now, now, now);
  db.prepare("INSERT INTO help_usage(user_id,day,n) VALUES(?,?,?)").run(id, day, 3);
  db.prepare("INSERT INTO pro_requests(id,user_id,created_at,status) VALUES(?,?,?,?)").run("pr" + key, id, now, "new");
  db.prepare("INSERT INTO payments(id,user_id,provider_id,plan,amount,status,created_at) VALUES(?,?,?,?,?,?,?)").run("pay" + key, id, "pv" + key, "pro", 449, "succeeded", now);
  db.prepare("INSERT INTO achieve(user_id,badge,at) VALUES(?,?,?)").run(id, "b1", now);
  db.prepare("INSERT INTO study_days(user_id,day,n) VALUES(?,?,?)").run(id, day, 4);
  db.prepare("INSERT INTO activity(user_id,day,sec,n,last_at) VALUES(?,?,?,?,?)").run(id, day, "home", 2, now);
}
function hw(key, tutor, student, n) {
  db.prepare("INSERT INTO hw(id,tutor_id,student_id,title,created_at,finished_at) VALUES(?,?,?,?,?,?)").run("hw" + key, U[tutor], U[student], "", now, now);
  for (let i = 0; i < n; i++) db.prepare("INSERT INTO hw_items(id,hw_id,pos,exam,n,text) VALUES(?,?,?,?,?,?)").run(`hi${key}${i}`, "hw" + key, i, "ege", 1, "x");
}
function run(...args) {
  const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "src/cli.js", "metrics", ...args], { cwd: SERVER, env: { ...process.env }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const f = fs.readdirSync(dir).filter((x) => /^metrics-.*\.json$/.test(x))[0];
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); fs.unlinkSync(path.join(dir, f)); return j;
}
const sum = (rows, k = "n") => rows.reduce((s, x) => s + x[k], 0);

before(() => {
  mk("tut", "t1@real.ru", "tutor"); mk("stud", "s1@real.ru", "student");
  mk("adm", "boss@adm.ru", "student"); mk("test", "qa1@e2e.ru", "student"); mk("blk", "bad@real.ru", "student", 1);
  ["stud", "adm", "test", "blk"].forEach(seedFor);
  hw("a", "tut", "stud", 3); hw("b", "tut", "adm", 5); hw("c", "tut", "test", 7); hw("d", "tut", "blk", 11);
  db.prepare("INSERT INTO links(id,tutor_id,student_id,status,created_at) VALUES(?,?,?,?,?)").run("l1", U.tut, U.stud, "active", now);
  db.prepare("INSERT INTO links(id,tutor_id,student_id,status,created_at) VALUES(?,?,?,?,?)").run("l2", U.tut, U.adm, "active", now);
  db.prepare("INSERT INTO chat_msgs(pair,from_id,to_id,created_at,body) VALUES(?,?,?,?,?)").run("p1", U.tut, U.stud, now, "x");
  db.prepare("INSERT INTO chat_msgs(pair,from_id,to_id,created_at,body) VALUES(?,?,?,?,?)").run("p2", U.tut, U.adm, now, "x");
});

test("по умолчанию: админ, тестовый (@e2e.ru) и заблокированный не попадают ни в один показатель", () => {
  const m = run("90");
  assert.equal(m.format, 2);
  assert.equal(m.filter.include_admin, false); assert.deepEqual(m.filter.excluded_accounts, { admin: 1, blocked: 1, test: 1 });
  assert.equal(m.users.total.student, 1); assert.equal(m.users.total.tutor, 1);
  assert.equal(m.homework.issued, 1); assert.equal(m.homework.finished, 1); assert.equal(m.homework.items, 3);
  assert.equal(sum(m.homework.by_exam), 1);
  assert.equal(m.mocks.created, 1); assert.equal(m.mocks.finished, 1); assert.equal(m.mocks.opened, 1); assert.equal(sum(m.mocks.by_exam), 1);
  assert.equal(sum(m.usage.by_kind_month), 10, "только usage настоящего ученика");
  assert.equal(sum(m.generator, "req"), 1);
  assert.equal(m.bank.tasks_tried, 1); assert.equal(m.bank.solved_ok, 1);
  assert.equal(m.engagement.help_questions, 3); assert.equal(m.engagement.badges_earned, 1); assert.equal(m.engagement.chat_messages, 1);
  assert.equal(sum(m.solved_per_day, "tasks"), 4);
  assert.equal(sum(m.money.pro_requests), 1); assert.equal(sum(m.money.payments), 1);
  assert.equal(m.links.active_tutor_student, 1); assert.equal(m.funnel_student.has_tutor, 1);
});

test("--include-admin (отладка): считаются все аккаунты, в файле пометка", () => {
  const m = run("90", "--include-admin");
  assert.equal(m.filter.include_admin, true); assert.match(m.note, /ОТЛАДОЧНЫЙ/);
  assert.equal(m.users.total.student, 4);
  assert.equal(m.homework.issued, 4); assert.equal(m.homework.items, 3 + 5 + 7 + 11);
  assert.equal(m.mocks.created, 4); assert.equal(sum(m.usage.by_kind_month), 10 + 11 + 12 + 13);
  assert.equal(sum(m.generator, "req"), 4); assert.equal(m.bank.tasks_tried, 4); assert.equal(m.engagement.help_questions, 12);
  assert.equal(sum(m.money.payments), 4); assert.equal(m.links.active_tutor_student, 2);
  // флаг можно ставить и до числа дней
  assert.equal(run("--include-admin", "30").period_days, 30);
});

test("переименование: mocks.created (+ алиас started), usage с пояснением (+ алиас ai.*), старые ключи не пропали", () => {
  const m = run("90", "--include-admin");
  assert.equal(m.mocks.created, m.mocks.started, "mocks.started — алиас created на один релиз");
  assert.equal(m.mocks.created, 4, "это COUNT(*) созданных, а не начатых");
  assert.ok(m.mocks.opened <= m.mocks.created);
  assert.match(m.usage.note, /счётчики лимитов тарифа/i); assert.match(m.usage.note, /из банка/); assert.match(m.usage.note, /пробник/);
  assert.deepEqual(m.ai.by_kind_month, m.usage.by_kind_month); assert.deepEqual(m.ai.generator, m.generator);
  assert.match(m.ai._deprecated, /v155/);
  for (const r of m.mocks.by_exam) assert.equal(r.created, r.n);
});

test("пробники с ключом oge: в MOCK_EXAMS есть явная запись legacy, история видна, метрики подписывают устаревший ключ", async () => {
  assert.ok(MK.MOCK_EXAMS.oge && MK.MOCK_EXAMS.oge.legacy, "oge поддержан явно как устаревший");
  assert.ok(!MK.MOCK_IDS.includes("oge"), "новые пробники oge по-прежнему не создаются");
  const m = run("90", "--include-admin"), r = m.mocks.by_exam.find((x) => x.exam === "oge");
  assert.ok(r && r.created === 1 && /устаревший/.test(r.legacy));
  const row = db.prepare("SELECT * FROM mocks WHERE exam='oge'").get(); assert.ok(row, "запись не потеряна");
  assert.doesNotThrow(() => MK.score(row)); // подсчёт по строке oge не падает
});

test("миграция oge идемпотентна и на копии БД ничего не теряет", async () => {
  const { migrateMockOge } = await import("../src/mock.js");
  const copy = path.join(dir, "copy.db"); db.exec(`VACUUM INTO '${copy.replace(/'/g, "''")}'`);
  const { DatabaseSync } = await import("node:sqlite"); const c = new DatabaseSync(copy);
  const before_ = c.prepare("SELECT COUNT(*) n FROM mocks").get().n, oge0 = c.prepare("SELECT COUNT(*) n FROM mocks WHERE exam='oge'").get().n;
  const r1 = migrateMockOge(c), r2 = migrateMockOge(c);
  assert.equal(c.prepare("SELECT COUNT(*) n FROM mocks").get().n, before_, "число записей то же");
  assert.equal(c.prepare("SELECT COUNT(*) n FROM mocks WHERE exam='oge'").get().n, oge0, "ключ oge сохранён: история не переписана");
  assert.equal(r1.legacy_oge, oge0); assert.equal(r2.legacy_oge, oge0); assert.equal(r2.changed, 0, "повторный запуск ничего не меняет");
  c.close();
});

// ================= цены: статика и письма сверяются с config.js (единый источник) =================
const { config } = await import("../src/config.js");
const ROOT = path.resolve(SERVER, "..");
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const PR = { pro: config.priceMonth, proYear: config.priceYear, max: config.priceMaxMonth, maxYear: config.priceMaxYear, ultima: config.priceUltimaMonth, ultimaYear: config.priceUltimaYear };
const ALL = new Set([...Object.values(PR), ...[PR.proYear, PR.maxYear, PR.ultimaYear].map((y) => Math.round(y / 12)), 0]);
const spanVal = (html, re) => { const m = html.match(re); assert.ok(m, "не найдено: " + re); return +m[1].replace(/\D/g, ""); };

test("цены: в config.js тариф Pro 449 ₽, год 4490; Максимум 749/7490; Ультима 999/9990 (год = 10 месяцев)", () => {
  assert.deepEqual(PR, { pro: 449, proYear: 4490, max: 749, maxYear: 7490, ultima: 999, ultimaYear: 9990 });
});

test("цены: billing.html — значения-заглушки до загрузки настроек совпадают с config.js", () => {
  const h = rd("public/billing.html");
  assert.equal(spanVal(h, /id="pm">([\d\s]+)</), PR.pro); assert.equal(spanVal(h, /id="py">([\d\s]+)</), PR.proYear); assert.equal(spanVal(h, /id="pyM">([\d\s]+)</), Math.round(PR.proYear / 12));
  assert.equal(spanVal(h, /id="xm">([\d\s]+)</), PR.max); assert.equal(spanVal(h, /id="xy">([\d\s]+)</), PR.maxYear); assert.equal(spanVal(h, /id="xyM">([\d\s]+)</), Math.round(PR.maxYear / 12));
  assert.equal(spanVal(h, /id="um">([\d\s]+)</), PR.ultima); assert.equal(spanVal(h, /id="uy">([\d\s]+)</), PR.ultimaYear); assert.equal(spanVal(h, /id="uyM">([\d\s]+)</), Math.round(PR.ultimaYear / 12));
  for (const [k, key] of [["month", "pro"], ["mmonth", "max"], ["umonth", "ultima"]]) assert.equal(spanVal(h, new RegExp(`data-p="${k}">([\\d\\s]+)<`)), PR[key], "таблица сравнения: " + k);
  // любая цифра «N ₽» на странице — известная цена тарифов
  for (const m of h.matchAll(/(\d[\d\s]*)\s*₽/g)) assert.ok(ALL.has(+m[1].replace(/\D/g, "")), "неизвестная цена на billing.html: " + m[0]);
});

test("цены: welcome.html — data-p совпадают с config.js, чужих цен нет, подстановка идёт из /api/auth/config", () => {
  const h = rd("public/welcome.html");
  for (const [k, v] of Object.entries(PR)) for (const m of h.matchAll(new RegExp(`data-p="${k}">([\\d\\s]+)<`, "g"))) assert.equal(+m[1].replace(/\D/g, ""), v, "welcome data-p=" + k);
  assert.match(h, /fetch\("\/api\/auth\/config"\)/);
  const noDemo = h.replace(/<div class="chip c1 ft">.*?<\/div>/s, ""); // макет «Оплата получена +1 500 ₽» — иллюстрация, не тариф
  for (const m of noDemo.matchAll(/(\d[\d\s]*)\s*₽/g)) { const v = +m[1].replace(/\D/g, ""); if (m[1].trim() === "" ) continue; assert.ok(ALL.has(v), "неизвестная цена на welcome.html: " + m[0]); }
});

test("цены: find151.js не содержит зашитой суммы (баннер «300 ₽ в месяц» убран) и берёт цену из __plan.prices", () => {
  const j = rd("public/js/find151.js");
  assert.ok(!/300\s*₽/.test(j), "«300 ₽» не должно быть");
  for (const m of j.matchAll(/(\d[\d\s]*)\s*₽/g)) assert.ok(ALL.has(+m[1].replace(/\D/g, "")), "зашитая цена в find151.js: " + m[0]);
  assert.match(j, /__plan[^;]*prices[^;]*month/);
});

test("цены: find151.js bkProCard подставляет цену сервера (и не выводит число, пока цена не пришла)", async () => {
  const src = rd("public/js/find151.js");
  // минимальное окружение браузера, чтобы выполнить модуль и вызвать W.bkProCard
  const noop = () => {}, el = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : k === "style" ? {} : k === "classList" ? { add: noop, remove: noop, toggle: noop, contains: () => false } : el), apply: () => el });
  const W = { __plan: { prices: { month: PR.pro } }, addEventListener: noop, matchMedia: () => ({ matches: false }), location: { hash: "" }, localStorage: { getItem: () => null, setItem: noop }, document: undefined };
  const D = { addEventListener: noop, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => el, body: el, head: el, documentElement: el, readyState: "complete" };
  W.document = D;
  const fn = new Function("window", "document", "localStorage", "navigator", "setTimeout", "requestAnimationFrame", "fetch", src);
  try { fn(W, D, W.localStorage, { userAgent: "" }, noop, noop, async () => ({ ok: false, json: async () => ({}) })); } catch (e) { /* остальная часть модуля может требовать DOM — важно только bkProCard */ }
  assert.equal(typeof W.bkProCard, "function", "bkProCard определён");
  const o = { n: 5, total: 100, hidden: 50, types: 3, label: "ЕГЭ" };
  const h1 = W.bkProCard(o); assert.ok(h1.includes("449"), "цена тарифа Pro из __plan.prices"); assert.ok(!h1.includes("300 ₽"));
  W.__plan = {}; const h2 = W.bkProCard(o); assert.ok(!/\d+\s*₽/.test(h2), "без цены сервера число не показывается");
  W.__plan = { prices: { month: 555 } }; assert.ok(W.bkProCard(o).includes("555"), "значение берётся из настроек, а не из текста");
});

test("цены: extras.js (окно «нужен Pro») — запасные цены равны config.js; /api/auth/config и /api/me отдают цены из config.js", async () => {
  const x = rd("public/js/extras.js"), m = x.match(/const P0 = m\.prices \|\| \{([^}]*)\}/); assert.ok(m, "запасные цены найдены");
  const P0 = Object.fromEntries([...m[1].matchAll(/(\w+):\s*(\d+)/g)].map((a) => [a[1], +a[2]]));
  assert.deepEqual(P0, { month: PR.pro, year: PR.proYear, mmonth: PR.max, myear: PR.maxYear, umonth: PR.ultima, uyear: PR.ultimaYear });
  const { createServer } = await import("../src/server.js"); const srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try { const j = await (await fetch(`http://127.0.0.1:${srv.address().port}/api/auth/config`)).json(); assert.deepEqual(j.prices, PR); } finally { srv.close(); }
});

test("цены: письма и оферта не содержат зашитых сумм; README описывает действующий тариф", () => {
  assert.ok(!/\d\s*₽/.test(rd("server/src/mail.js")), "в письмах нет зашитых цен");
  const off = rd("public/legal/offer.html"); assert.match(off, /\{\{P_PRO_M\}\}/); assert.ok(!/\b(299|599|990)\s*₽/.test(off));
  const rm = rd("README.md"), i = rm.indexOf("**Тарифы.** Их три"); assert.ok(i >= 0);
  const t = rm.slice(i, i + 700); assert.match(t, /449 ₽ в месяц или 4490 ₽/); assert.ok(!/299 ₽ в месяц/.test(t));
});
