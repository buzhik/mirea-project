// v154: выгрузка данных опросов (CSV/JSON) и числовая статистика для анкет ВКР (Р6, Р7, Р8, Р16, Р17, У7, У9, У10)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-svexp-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", ADMIN_EMAIL: "boss@adm.ru" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const SV = await import("../src/survey.js");
const DEFS = Object.fromEntries(["tutors", "students"].map((f) => [f, JSON.parse(fs.readFileSync(new URL(`../../deploy/surveys/${f}.json`, import.meta.url), "utf8"))]));
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let ipN = 20;
function client() {
  const jar = {}, ip = `198.51.100.${++ipN}`;
  const self = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip };
    if (Object.keys(jar).length) h.cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
    let b = body; if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b });
    for (const c of r.headers.getSetCookie()) { const kv = c.split(";")[0], i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const ct = r.headers.get("content-type") || "";
    const raw = Buffer.from(await r.arrayBuffer());
    return { status: r.status, headers: r.headers, raw, body: ct.includes("json") ? JSON.parse(raw.toString("utf8")) : raw.toString("utf8") };
  };
  return self;
}
let adm, n = 0;
async function admin() {
  if (adm) return adm;
  adm = client();
  const r = await adm("POST", "/api/auth/register", { email: "boss@adm.ru", password: "password123", consent: true, role: "tutor", firstName: "A", lastName: "B" });
  assert.equal(r.status, 200); db.prepare("UPDATE users SET email_verified=1 WHERE id=?").run(r.body.id);
  return adm;
}
const submit = async (id, answers) => { const c = client(); const r = await c("POST", "/api/survey/submit", { id, answers }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r; };
const seed = async (key) => { // как CLI survey-seed: черновик из deploy/surveys/*.json, затем открыть
  const def = DEFS[key]; SV.createSurvey({ email: "cli" }, def, def.id);
  assert.equal((await (await admin())("POST", "/api/admin/survey-status", { id: def.id, status: "open" })).status, 200); return def;
};
/** Разбор CSV (разделитель «;», кавычки) */
function parseCsv(t) {
  const rows = []; let r = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ";") { r.push(f); f = ""; } else if (c === "\r") {} else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else f += c; }
  if (f || r.length) { r.push(f); rows.push(r); } return rows;
}
const csvOf = async (id) => (await (await admin())("GET", `/api/admin/survey-export?id=${id}`));

let T, S;
test("сид обоих опросов: 20 и 13 вопросов, как в deploy/surveys", async () => {
  T = await seed("tutors"); S = await seed("students");
  assert.equal(T.questions.length, 20); assert.equal(S.questions.length, 13);
});

test("репетиторы: ответы с блоком Г и без него; минуты, шкала, матрица, multi, защита от формул", async () => {
  const base = { q1: "от 1 до 3 лет", q2: ["ЕГЭ математика (профиль)", "ОГЭ русский"], q3: "4–7", q5: ["открытый банк ФИПИ", "составляю сам(а)"], q6: 30, q7: 90, q8: "часто", q15: { 0: 5, 1: 4, 2: 3, 3: 5, 4: 2, 5: 4, 6: 3, 7: 1 } };
  const opt = (id, i) => T.questions.find((q) => q.id === id).options[i];
  base.q1 = opt("q1", 1); base.q3 = opt("q3", 1); base.q8 = opt("q8", 3);
  const yes = (mins, grade, evil) => ({ ...base, q4: "да, регулярно", q16: mins, q17: grade, q18: mins + 5, q19: opt("q19", 0), ...(evil ? { q20: evil } : {}) });
  await submit(T.id, yes(10, 5, "=HYPERLINK(\"http://x\")"));
  await submit(T.id, yes(20, 4, "+1;2"));
  await submit(T.id, yes(60, 3));
  await submit(T.id, { ...base, q4: "нет", q16: 999, q17: 5 }); // скрытые ответы должны быть отброшены
  await submit(T.id, { ...base, q4: "нет" });
  const r = await csvOf(T.id);
  assert.equal(r.status, 200); assert.ok(r.headers.get("content-type").includes("csv"));
  assert.deepEqual([...r.raw.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  const rows = parseCsv(r.raw.toString("utf8").slice(1)); // BOM
  const cols = 2 + 19 + 8; // день, роль, 20 вопросов минус матрица (1) + 8 строк матрицы
  assert.equal(rows[0].length, cols); assert.equal(rows.length, 1 + 5);
  assert.ok(rows.every((x) => x.length === cols));
  for (const q of T.questions) assert.ok(rows[0].some((h) => h.includes(q.text)), "в шапке нет вопроса " + q.id);
  assert.equal(rows[0].filter((h) => h.startsWith("15. ")).length, 8);
  const h = (pre) => rows[0].findIndex((x) => x.startsWith(pre));
  const c2 = h("2. "), c16 = h("16. "), c20 = h("20. ");
  assert.ok(rows.slice(1).every((x) => x[c2] === "ЕГЭ математика (профиль) | ОГЭ русский"), "multi через « | »");
  const g = rows.slice(1).filter((x) => x[c16] !== ""); assert.equal(g.length, 3, "блок Г только у пользователей Scorly");
  assert.equal(rows.slice(1).filter((x) => x[c20] !== "").length, 2);
  assert.ok(rows.slice(1).some((x) => x[c20] === "'=HYPERLINK(\"http://x\")") && rows.slice(1).some((x) => x[c20] === "'+1;2"), "защита от формул");
  for (const x of rows.slice(1)) for (const v of x) assert.ok(!/^\s*[=+\-@]/.test(v) || /^-?\d/.test(v) , "ячейка не начинается с формулы: " + v);
});

test("ученики: блок В только у пользователей Scorly", async () => {
  const o = (id, i) => S.questions.find((q) => q.id === id).options[i];
  const common = { q1: [o("q1", 0)], q2: o("q2", 1), q4: [o("q4", 0)], q5: [o("q5", 0)], q6: o("q6", 0), q7: o("q7", 1), q8: [o("q8", 0)] };
  for (const [g, m] of [[5, 0], [4, 1], [2, 2]]) await submit(S.id, { ...common, q3: o("q3", 0), q9: o("q9", m), q10: g, q11: o("q11", 0), q12: o("q12", 0), q13: 3 });
  await submit(S.id, { ...common, q3: o("q3", 3), q10: 5, q13: 5 }); // без Scorly: В скрыт
  const rows = parseCsv((await csvOf(S.id)).raw.toString("utf8").slice(1));
  assert.equal(rows[0].length, 2 + 13); assert.equal(rows.length, 5);
  const c10 = rows[0].findIndex((x) => x.startsWith("10. "));
  assert.equal(rows.slice(1).filter((x) => x[c10] !== "").length, 3);
  const st = SV.statsOf(S.id).questions;
  assert.equal(st.find((q) => q.id === "q10").n, 3); assert.equal(st.find((q) => q.id === "q3").answered, 4);
});

test("JSON: метаданные, вопросы, ответы по id; без email для anon; ссылка в админке", async () => {
  const a = await admin();
  const r = await a("GET", `/api/admin/survey-export?id=${T.id}&format=json`);
  assert.equal(r.status, 200); assert.ok(r.headers.get("content-type").includes("application/json"));
  assert.ok(/survey-repetitor-.*\.json/.test(r.headers.get("content-disposition")));
  const j = r.body;
  assert.equal(j.survey.id, T.id); assert.equal(j.survey.title, T.title); assert.equal(j.survey.responsesCount, 5); assert.equal(j.survey.mode, "anon");
  assert.ok(!Number.isNaN(Date.parse(j.survey.exportedAt)));
  assert.equal(j.questions.length, 20); assert.deepEqual(j.questions.map((q) => q.id), T.questions.map((q) => q.id));
  assert.deepEqual(j.questions[3].options, T.questions[3].options); assert.equal(j.questions[14].rows.length, 8); assert.equal(j.questions[5].type, "number");
  assert.equal(j.responses.length, 5);
  for (const x of j.responses) { assert.ok(x.id && x.day && "role" in x); assert.ok(!("email" in x)); assert.ok(!("q16" in x.answers) || x.answers.q4 !== "нет"); }
  assert.equal(j.responses.filter((x) => x.answers.q16 !== undefined).length, 3);
  assert.deepEqual(j.responses.find((x) => x.answers.q17 === 5).answers.q15, { 0: 5, 1: 4, 2: 3, 3: 5, 4: 2, 5: 4, 6: 3, 7: 1 });
  // include=email для anon ничего не добавляет
  const j2 = (await a("GET", `/api/admin/survey-export?id=${T.id}&format=json&include=email`)).body;
  assert.ok(j2.responses.every((x) => !("email" in x)));
  // не админ — 403
  const u = client(); assert.equal((await u("POST", "/api/auth/register", { email: "plain@t.ru", password: "password123", consent: true, role: "student", firstName: "П", lastName: "П" })).status, 200);
  assert.equal((await u("GET", `/api/admin/survey-export?id=${T.id}&format=json`)).status, 403);
  assert.ok([401, 403].includes((await client()("GET", `/api/admin/survey-export?id=${T.id}&format=json`)).status));
  // кнопка в админке
  assert.ok(fs.readFileSync(new URL("../../public/js/admin-surveys.js", import.meta.url), "utf8").includes("format=json"));
});

test("JSON для опроса с аккаунтом: email только при include=email", async () => {
  const a = await admin();
  const sv = (await a("POST", "/api/admin/survey-save", { title: "С аккаунтом", privacy: "account", audience: "all", promoEnabled: false, questions: [{ type: "number", text: "Минут", min: 1, max: 600 }] })).body.id;
  await a("POST", "/api/admin/survey-status", { id: sv, status: "open" });
  const c = client(); const reg = await c("POST", "/api/auth/register", { email: "resp@t.ru", password: "password123", consent: true, role: "student", firstName: "Р", lastName: "Р" });
  assert.equal(reg.status, 200);
  const s = await c("POST", "/api/survey/submit", { id: sv, answers: { q1: 42 }, consent: true }); assert.equal(s.status, 200, JSON.stringify(s.body));
  const d = (await a("GET", `/api/admin/survey-export?id=${sv}&format=json`)).body;
  assert.equal(d.survey.mode, "account"); assert.equal(d.survey.emailIncluded, false); assert.ok(!("email" in d.responses[0])); assert.ok(!JSON.stringify(d).includes("resp@t.ru"));
  const e = (await a("GET", `/api/admin/survey-export?id=${sv}&format=json&include=email`)).body;
  assert.equal(e.responses[0].email, "resp@t.ru"); assert.equal(e.survey.emailIncluded, true);
});

test("статистика числовых вопросов (Р6, Р7, Р16, Р18): n, среднее, медиана, p95, min/max", () => {
  const st = SV.statsOf(T.id).questions, g = (id) => st.find((q) => q.id === id);
  const q6 = g("q6"); assert.deepEqual([q6.n, q6.avg, q6.median, q6.p95, q6.min, q6.max], [5, 30, 30, 30, 30, 30]);
  const q16 = g("q16"); // 10, 20, 60
  assert.equal(q16.n, 3); assert.equal(q16.avg, 30); assert.equal(q16.median, 20); assert.equal(q16.p95, 56); assert.equal(q16.min, 10); assert.equal(q16.max, 60);
  const q17 = g("q17"); assert.equal(q17.n, 3); assert.equal(q17.median, 4); assert.equal(q17.min, 3); assert.equal(q17.max, 5);
  assert.equal(g("q8").answered, 5);
});

test("CLI survey-stats печатает n, p95, min, max", async () => {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "src/cli.js", "survey-stats", T.id], { cwd: new URL("..", import.meta.url).pathname, env: { ...process.env }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /q16 \[number\] ответили 3, n 3, среднее 30, медиана 20, p95 56, min 10, max 60/);
});
