// v154: тесты нефункциональных требований (НФТ-02 — время генерации, НФТ-05 — 30 одновременных запросов и аналитика на 40 учеников).
// Пороги берутся из переменных окружения, чтобы на медленной машине тест не был нестабильным, а результат всегда фиксировался как факт:
//   NFT02_TARGET_MS  (по умолчанию 70)   — целевое время 30 генераций подряд; НЕ роняет тест, если NFT_STRICT не задан (факт пишется в отчёт)
//   NFT02_LIMIT_MS   (по умолчанию 400)  — жёсткий предел для 30 генераций подряд: превышение = падение теста
//   NFT05_GEN_LIMIT_MS (по умолчанию 400) — 30 одновременных запросов генерации от 30 пользователей: все 200 и вся пачка быстрее предела
//   NFT05_AN_LIMIT_MS  (по умолчанию 400) — аналитика группы из 40 учеников (как в analytics.test.js)
//   NFT_STRICT=1 — целевое время НФТ-02 (70 мс) тоже обязательно
// Результат (факт и порог) записывается в docs/audit-154/nft-results.json; отключить запись: NFT_NO_WRITE=1.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-nft-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", AI_PER_MINUTE: "200", ADMIN_EMAIL: "boss@nft.ru", NEWS_REFRESH_MIN: "0", TASKS_SOURCE: "bank" });
const thr = (name, d) => { const v = Number(process.env[name]); return Number.isFinite(v) && process.env[name] !== "" && process.env[name] !== undefined ? v : d; };
const T = { target02: thr("NFT02_TARGET_MS", 70), limit02: thr("NFT02_LIMIT_MS", 400), gen05: thr("NFT05_GEN_LIMIT_MS", 400), an05: thr("NFT05_AN_LIMIT_MS", 400) };
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const AN = await import("../src/analytics.js");
const BANK = await import("../src/bank/index.js");
let srv, base;
const report = { date: new Date().toISOString(), node: process.version, cpu: os.cpus()[0]?.model, cpuCount: os.cpus().length, thresholds: T, results: {} };
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => {
  srv.close(); fs.rmSync(dir, { recursive: true, force: true });
  if (process.env.NFT_NO_WRITE === "1") return;
  try { const out = path.resolve(import.meta.dirname, "../../docs/audit-154"); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, "nft-results.json"), JSON.stringify(report, null, 2) + "\n"); } catch {}
});

let k = 0;
async function user(role) {
  let cookie = ""; const ip = `10.154.${(++k >> 8) & 255}.${k & 255}`;
  const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})) }; };
  assert.equal((await c("POST", "/api/auth/register", { email: `n${k}x${Date.now() % 1e6}@nft.ru`, password: "password123", consent: true, role, firstName: "Тест", lastName: "Нагрузка" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
const pro = (id) => db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE id=?").run(Date.now() + 30 * 864e5, id);
const K = "Ты составитель КИМ ЕГЭ профиль по математике 2027 года, работаешь строго по спецификации.";
const prompt = (n) => K + `\n\nСоставь 3 разных заданий на номер №${n}.`;

test("НФТ-02: 30 генераций подряд — факт и пороги (цель 70 мс, предел 400 мс)", async () => {
  const t = await user("tutor"); pro(t.id);
  for (let i = 0; i < 3; i++) await t("POST", "/api/ai", { prompt: prompt(1 + i) }); // прогрев
  const times = []; const t0 = performance.now();
  for (let i = 0; i < 30; i++) { const c0 = performance.now(); const r = await t("POST", "/api/ai", { prompt: prompt(1 + (i % 19)) }); times.push(performance.now() - c0); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.ok(Array.isArray(r.body.value) && r.body.value.length > 0); }
  const total = performance.now() - t0, s = [...times].sort((a, b) => a - b);
  report.results.nft02 = { generations: 30, total_ms: +total.toFixed(2), per_call_median_ms: +s[14].toFixed(2), per_call_max_ms: +s[29].toFixed(2), target_ms: T.target02, limit_ms: T.limit02, target_met: total < T.target02, limit_met: total < T.limit02 };
  console.log("НФТ-02:", JSON.stringify(report.results.nft02));
  assert.ok(total < T.limit02, `30 генераций за ${total.toFixed(0)} мс при пределе ${T.limit02} мс`);
  if (process.env.NFT_STRICT === "1") assert.ok(total < T.target02, `цель НФТ-02: ${total.toFixed(0)} мс при цели ${T.target02} мс`);
});

test("НФТ-02 (без HTTP): 30 генераций из банка напрямую — быстрее предела", () => {
  const uid = "nft_direct"; db.prepare("INSERT INTO users(id,email,pass_hash,created_at,role) VALUES(?,?,?,?,?)").run(uid, uid + "@nft.ru", "x", Date.now(), "tutor");
  for (let i = 0; i < 5; i++) BANK.bankAnswer(prompt(1), uid);
  const t0 = performance.now(); for (let i = 0; i < 30; i++) assert.ok(BANK.bankAnswer(prompt(1 + (i % 19)), uid).length > 0); const ms = performance.now() - t0;
  report.results.nft02_direct = { total_ms: +ms.toFixed(2), limit_ms: T.limit02, target_ms: T.target02, target_met: ms < T.target02 };
  console.log("НФТ-02 (банк):", JSON.stringify(report.results.nft02_direct));
  assert.ok(ms < T.limit02, `${ms.toFixed(0)} мс при пределе ${T.limit02}`);
});

test("НФТ-05: 30 одновременных запросов генерации от 30 пользователей и аналитика 40 учеников — быстрее предела, ошибок нет", async () => {
  // 40 учеников × 60 ДЗ × 10 заданий (как в analytics.test.js) у одного репетитора
  const tut = await user("tutor"), insU = db.prepare("INSERT INTO users(id,email,pass_hash,created_at,role) VALUES(?,?,?,?,?)");
  const insL = db.prepare("INSERT INTO links(id,tutor_id,student_id,status,created_at,subjs) VALUES(?,?,?,'active',?,'math')");
  const insH = db.prepare("INSERT INTO hw(id,tutor_id,student_id,title,exam,created_at,finished_at) VALUES(?,?,?,?,?,?,?)");
  const insI = db.prepare("INSERT INTO hw_items(id,hw_id,pos,exam,n,text,answer,auto,student_answer,done) VALUES(?,?,?,?,?,'x','1',?,?,1)");
  const now = Date.now(); let x = 0; db.exec("BEGIN");
  for (let s = 0; s < 40; s++) { const sid = "nft" + s + crypto.randomBytes(4).toString("hex"); insU.run(sid, sid + "@p.ru", "x", now, "student"); insL.run(crypto.randomBytes(8).toString("hex"), tut.id, sid, now);
    for (let h = 0; h < 60; h++) { const hid = crypto.randomBytes(6).toString("hex"), at = now - h * 2 * 864e5; insH.run(hid, tut.id, sid, "ДЗ " + h, "oge", at, at);
      for (let i = 0; i < 10; i++) { const ok = (x++ * 7919) % 10 < 6; insI.run(crypto.randomBytes(5).toString("hex"), hid, i, "oge", 1 + ((h + i) % 19), ok ? "ok" : "bad", ok ? "1" : "2"); } } }
  db.exec("COMMIT");
  // 30 разных репетиторов с Pro (регистрация — вне замера)
  const gen = []; for (let i = 0; i < 30; i++) { const u = await user("tutor"); pro(u.id); gen.push(u); }
  AN.groupAnalytics(tut.id, { subj: "math", exam: "oge", period: "all" }); // прогрев

  // аналитика отдельно (как в analytics.test.js)
  let c0 = performance.now(); const A = AN.groupAnalytics(tut.id, { subj: "math", exam: "oge", period: "all" }); const anMs = performance.now() - c0;
  assert.equal(A.students.length, 40); assert.equal(A.group.tot, 24000);

  // 30 одновременных запросов генерации
  c0 = performance.now();
  const res = await Promise.all(gen.map((u, i) => { const s0 = performance.now(); return u("POST", "/api/ai", { prompt: prompt(1 + (i % 19)) }).then((r) => ({ r, ms: performance.now() - s0 })); }));
  const genMs = performance.now() - c0, bad = res.filter((x) => x.r.status !== 200 || !Array.isArray(x.r.body.value) || !x.r.body.value.length);

  // 30 одновременных запросов + аналитика по HTTP в тот же момент
  c0 = performance.now();
  const mixed = await Promise.all([...gen.map((u, i) => u("POST", "/api/ai", { prompt: prompt(1 + ((i + 7) % 19)) })), tut("GET", "/api/analytics?subj=math&exam=oge&period=all")]);
  const mixMs = performance.now() - c0, mixBad = mixed.filter((r) => r.status !== 200);
  const lat = res.map((x) => x.ms).sort((a, b) => a - b);

  report.results.nft05 = { parallel_generation: 30, generation_batch_ms: +genMs.toFixed(2), per_request_median_ms: +lat[14].toFixed(2), per_request_max_ms: +lat[29].toFixed(2), generation_errors: bad.length,
    analytics_students: 40, analytics_items: 24000, analytics_ms: +anMs.toFixed(2), mixed_batch_ms: +mixMs.toFixed(2), mixed_errors: mixBad.length, limit_generation_ms: T.gen05, limit_analytics_ms: T.an05,
    generation_limit_met: genMs < T.gen05, analytics_limit_met: anMs < T.an05, mixed_limit_met: mixMs < T.gen05 };
  console.log("НФТ-05:", JSON.stringify(report.results.nft05));
  assert.equal(bad.length, 0, "ошибки при параллельной генерации: " + JSON.stringify(bad.slice(0, 2).map((x) => x.r)));
  assert.equal(mixBad.length, 0, "ошибки при смешанной нагрузке");
  assert.ok(genMs < T.gen05, `30 параллельных генераций: ${genMs.toFixed(0)} мс при пределе ${T.gen05} мс`);
  assert.ok(anMs < T.an05, `аналитика 40 учеников: ${anMs.toFixed(0)} мс при пределе ${T.an05} мс`);
  assert.ok(mixMs < T.gen05, `смешанная нагрузка: ${mixMs.toFixed(0)} мс при пределе ${T.gen05} мс`);
});
