// v154: воспроизводимые замеры для ВКР (табл. 3.1 и приложение с производительностью).
// Запуск:  cd server && node --disable-warning=ExperimentalWarning scripts/measure.mjs
// Результат: docs/audit-154/measure-<дата>.json и measure-<дата>.txt (таблица). Каталог можно сменить: MEASURE_OUT=путь.
// Число прогонов: MEASURE_RUNS (по умолчанию 5; запуск сервера — MEASURE_START_RUNS=10; sameAnswer — 7 замеров после прогрева).
// Пороги и ориентиры записаны рядом как справка, а не как условие прохождения.
// Реальные ИИ-провайдеры не вызываются (AI_PROVIDER=mock).
import os from "node:os"; import path from "node:path"; import fs from "node:fs"; import crypto from "node:crypto"; import { spawn } from "node:child_process";

const SRV = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ROOT = path.resolve(SRV, "..");
const RUNS = Math.max(1, +process.env.MEASURE_RUNS || 5), START_RUNS = Math.max(1, +process.env.MEASURE_START_RUNS || 10);
const OUT = process.env.MEASURE_OUT || path.join(ROOT, "docs", "audit-154");
const today = new Date().toISOString().slice(0, 10);

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "measure-"));
Object.assign(process.env, { DATA_DIR: DATA, AI_PROVIDER: "mock", DEMO_BILLING: "1", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", PUBLIC_URL: "http://127.0.0.1" });

// ---------- статистика ----------
const sorted = (a) => [...a].sort((x, y) => x - y);
const pct = (a, p) => { const s = sorted(a); return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))]; }; // по ближайшему рангу
const stats = (a) => ({ n: a.length, median: pct(a, 50), p95: pct(a, 95), min: Math.min(...a), max: Math.max(...a), mean: a.reduce((s, x) => s + x, 0) / a.length });
const r3 = (x) => Math.round(x * 1000) / 1000;
const rs = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? r3(v) : v]));
const ms = (t0) => Number(process.hrtime.bigint() - t0) / 1e6;

// ---------- среда ----------
const swSrc = fs.readFileSync(path.join(ROOT, "public", "sw.js"), "utf8");
const pkg = JSON.parse(fs.readFileSync(path.join(SRV, "package.json"), "utf8"));
const env = {
  date: new Date().toISOString(), node: process.version, platform: `${os.platform()} ${os.release()} ${os.arch()}`,
  cpu: os.cpus()[0]?.model || "?", cpuCount: os.cpus().length, memGb: r3(os.totalmem() / 2 ** 30),
  scorlyVersion: (swSrc.match(/const V = "tutor-v([\d.]+)"/) || [])[1] || "?", packageVersion: pkg.version,
  runs: RUNS, startRuns: START_RUNS, aiProvider: "mock",
};

const { db } = await import(SRV + "/src/db.js");
const BANK = await import(SRV + "/src/bank/index.js");
const { sameAnswer } = await import(SRV + "/src/hw.js"); const { PART1 } = await import(SRV + "/src/exams.js");
const { runSolve } = await import(SRV + "/src/solve.js");
const { createServer } = await import(SRV + "/src/server.js");

const mkUser = (id) => db.prepare("INSERT INTO users(id,email,pass_hash,created_at,role) VALUES(?,?,?,?,?)").run(id, id + "@m.ru", "x", Date.now(), "tutor");
const K = "Ты составитель КИМ ЕГЭ профиль по математике 2027 года, работаешь строго по спецификации.";
const one = (n) => K + `\n\nСоставь 1 новое задание на номер №${n}.`;
const NUMS = Array.from({ length: 19 }, (_, i) => i + 1);
const result = { env, scenarios: {}, notes: [] };
const table = [];
const row = (id, name, value, extra = "") => table.push({ id, name, value, extra });

// ---------- 1. 3 800 генераций (200 × 19 номеров) ----------
{
  const total = [], perCall = [], runStats = [];
  for (let r = 0; r < RUNS + 1; r++) { // первый прогон — прогрев, в статистику не входит
    const uid = "m1_" + r; mkUser(uid); const t0 = process.hrtime.bigint(); let got = 0;
    for (const n of NUMS) for (let k = 0; k < 200; k++) { const c0 = process.hrtime.bigint(); const v = BANK.bankAnswer(one(n), uid); const d = ms(c0); if (Array.isArray(v) && v.length) got++; if (r) perCall.push(d); }
    const t = ms(t0); if (r) { total.push(t); runStats.push({ total_ms: r3(t), got }); }
  }
  result.scenarios.gen3800 = { definition: "200 запросов «1 задание» на каждый из 19 номеров ЕГЭ профиль через bankAnswer (то же, что отвечает генератору без ИИ)", count: 3800, total_ms: rs(stats(total)), per_call_ms: rs(stats(perCall)), runs: runStats };
  row("1", "3 800 генераций (200 × 19), весь прогон, мс", `медиана ${r3(stats(total).median)}; p95 ${r3(stats(total).p95)}; мин ${r3(stats(total).min)}; макс ${r3(stats(total).max)}`, `на одно задание: медиана ${r3(stats(perCall).median)} мс, p95 ${r3(stats(perCall).p95)} мс; успешно ${runStats.map((x) => x.got).join("/")} из 3800`);
}

// ---------- 2. доля повторов в выдаче 2 850 (19 номеров × 150) ----------
{
  const rep = [];
  for (let r = 0; r < RUNS; r++) {
    const uid = "m2_" + r; mkUser(uid); const seen = new Set(); let repeats = 0, total = 0; const byN = {};
    for (const n of NUMS) for (let k = 0; k < 150; k++) { const v = BANK.bankAnswer(one(n), uid); const t = v && v[0]; if (!t) continue; total++; const key = t.text + JSON.stringify(t.fig || ""); if (seen.has(key)) { repeats++; byN[n] = (byN[n] || 0) + 1; } else seen.add(key); }
    rep.push({ total, repeats, share: repeats / total, byN });
  }
  const sh = rep.map((x) => x.share);
  result.scenarios.repeats2850 = { definition: "один репетитор получает по 150 заданий на каждый из 19 номеров (одним по одному запросу); повтор — задание, текст и чертёж которого уже выдавались этому репетитору", count: 2850, runs: rep.map((x) => ({ total: x.total, repeats: x.repeats, share_pct: r3(x.share * 100), byN: x.byN })), share_pct: rs(Object.fromEntries(Object.entries(stats(sh)).map(([k, v]) => [k, k === "n" ? v : v * 100]))) };
  row("2", "Доля повторов в выдаче 2 850, %", `медиана ${r3(stats(sh).median * 100)}; мин ${r3(stats(sh).min * 100)}; макс ${r3(stats(sh).max * 100)}`, `повторов: ${rep.map((x) => x.repeats).join("/")} из ${rep[0].total}`);
}

// ---------- 3. контрольные генерации 380 и 95 и проверка ответов ----------
// Задание считается принятым, если оно сгенерировано, ответ не пуст и собственный ответ
// проходит sameAnswer (для заданий первой части). Для 2 604 — отдельная выдача и разбивка по признакам (чертёж, автопроверка).
function control(count, uidTag) {
  const perN = Math.ceil(count / NUMS.length); const uid = "m3_" + uidTag; mkUser(uid);
  let total = 0, withAnswer = 0, accepted = 0, auto = 0, fig = 0, rejected = []; const t0 = process.hrtime.bigint();
  outer: for (const n of NUMS) for (let k = 0; k < perN; k++) {
    if (total >= count) break outer; const v = BANK.bankAnswer(one(n), uid); const t = v && v[0]; if (!t) continue; total++;
    const a = String(t.answer ?? "").trim(); if (a) withAnswer++; if (t.fig) fig++;
    if (PART1("ege", n) && a && a !== "доказательство") { auto++; if (sameAnswer(a.split(/\s+или\s+/)[0], a, { exam: "ege" })) accepted++; else rejected.push(n); }
  }
  return { generated: total, withAnswer, withFigure: fig, autoCheckable: auto, ownKeyAccepted: accepted, rejectedNums: rejected, gen_ms: ms(t0) };
}
{
  const c380 = [], c95 = [], c2604 = [];
  for (let r = 0; r < RUNS; r++) { c380.push(control(380, "a" + r)); c95.push(control(95, "b" + r)); c2604.push(control(2604, "c" + r)); }
  const med = (L, f) => pct(L.map(f), 50);
  result.scenarios.control380 = { definition: "380 заданий (19 × 20); ответ засчитан = собственный ключ проходит sameAnswer", runs: c380, gen_ms: rs(stats(c380.map((x) => x.gen_ms))) };
  result.scenarios.control95 = { definition: "95 заданий (19 × 5)", runs: c95, gen_ms: rs(stats(c95.map((x) => x.gen_ms))) };
  result.scenarios.control2604 = { definition: "2 604 задания (19 × 137, до 2 604); разбивка по признакам", runs: c2604, gen_ms: rs(stats(c2604.map((x) => x.gen_ms))) };
  row("3a", "Контрольная генерация 380 заданий, мс", `медиана ${r3(med(c380, (x) => x.gen_ms))}`, `ответ верен/автопроверяемо: ${c380[0].ownKeyAccepted}/${c380[0].autoCheckable}; сгенерировано ${c380[0].generated}`);
  row("3b", "Контрольная генерация 95 заданий, мс", `медиана ${r3(med(c95, (x) => x.gen_ms))}`, `ответ верен/автопроверяемо: ${c95[0].ownKeyAccepted}/${c95[0].autoCheckable}; сгенерировано ${c95[0].generated}`);
  row("3c", "Выдача 2 604 заданий, мс", `медиана ${r3(med(c2604, (x) => x.gen_ms))}`, `с чертежом ${c2604[0].withFigure} из ${c2604[0].generated}; автопроверяемых ${c2604[0].autoCheckable}, принято своим ключом ${c2604[0].ownKeyAccepted}`);
}

// ---------- 4. поиск аналога по условию (260 заданий без чертежа) ----------
{
  const read = (f) => JSON.parse(fs.readFileSync(SRV + "/src/bank/" + f, "utf8"));
  const pool = read("catalog.json").filter((x) => !x.fig && !x.block && !x.hidden && !x.legacy && x.text && x.text.length > 30 && x.text.length < 1500);
  let seed = 154; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); // детерминированная выборка
  const picks = []; const used = new Set(); while (picks.length < 260) { const i = Math.floor(rnd() * pool.length); if (!used.has(i)) { used.add(i); picks.push(pool[i]); } }
  const all = [], perRun = []; let found = 0, same = 0;
  for (let r = 0; r < RUNS + 1; r++) {
    const times = [];
    for (const t of picks) { const c0 = process.hrtime.bigint(); const v = await runSolve({ action: "find", text: t.text, ai: false, freeMax: 0, pref: "" }); times.push(ms(c0)); if (r === 1) { const b = v.value && v.value.bank; if (b && (b.tasks?.length || b.pick)) found++; if (v.value && v.value.level === t.exam && v.value.n === t.n) same++; } }
    if (r) { all.push(...times); perRun.push({ median: r3(pct(times, 50)), p95: r3(pct(times, 95)) }); }
  }
  result.scenarios.findAnalog = { definition: "runSolve({action:'find'}) без нейросети по 260 заданиям каталога без чертежа (выборка детерминированная, seed 154), ms на запрос", tasks: 260, found, sameExamAndNumber: same, per_call_ms: rs(stats(all)), runs: perRun, reference_from_vkr_ms: { median: 10.5, p95: 17.5 } };
  row("4", "Поиск аналога по условию, 260 заданий, мс", `медиана ${r3(stats(all).median)}; p95 ${r3(stats(all).p95)}`, `ориентир ВКР: 10,5 и 17,5; найден тип/список: ${found} из 260; номер и экзамен угаданы: ${same} из 260`);
}

// ---------- 5. sameAnswer ----------
{
  const read = (f) => JSON.parse(fs.readFileSync(SRV + "/src/bank/" + f, "utf8"));
  const items = [];
  for (const it of [...read("catalog.json"), ...read("rus-catalog.json"), ...read("inf-catalog.json")])
    for (const t of it.block ? it.block.tasks.map((t, j) => ({ ...t, exam: it.exam, n: t.n || it.n + j })) : [it]) {
      const a = String(t.answer || "").trim(); if (a && a !== "доказательство" && PART1(t.exam, t.n)) items.push([a.split(/\s+или\s+/)[0], a, { exam: t.exam, ordered: !!t.ordered }]); }
  const runs = [];
  for (let r = 0; r < 8; r++) { const t0 = process.hrtime.bigint();
    for (let k = 0; k < 5; k++) for (const [m, a, o] of items) sameAnswer(m, a, o);
    const us = Number(process.hrtime.bigint() - t0) / 1e3 / (items.length * 5); if (r) runs.push(us); } // первый прогон — прогрев
  result.scenarios.sameAnswer = { definition: "каждое автопроверяемое задание сравнивается со своим ключом 5 раз; 7 замеров после прогрева (как scripts/bench_same_answer.mjs)", items: items.length, calls_per_run: items.length * 5, us_per_call: rs(stats(runs)), runs_us: runs.map(r3) };
  row("5", "sameAnswer, мкс на вызов", `медиана ${r3(stats(runs).median)}; мин ${r3(stats(runs).min)}; макс ${r3(stats(runs).max)}`, `заданий ${items.length} (в ВКР 40 575), 7 замеров`);
}

// ---------- 6. вариант и ДЗ «после» (HTTP, mock) ----------
{
  const srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const base = `http://127.0.0.1:${srv.address().port}`; let ipN = 0;
  const user = async (role) => {
    let cookie = ""; const ip = `10.154.${++ipN}.1`;
    const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
      const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
      return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const email = `m${ipN}${crypto.randomBytes(3).toString("hex")}@m.ru`;
    const reg = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: "Тест", lastName: "Замер" }); if (reg.status !== 200) throw new Error("register " + reg.status);
    const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c; };
  const T = await user("tutor"), S = await user("student");
  db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE id=?").run(Date.now() + 30 * 864e5, T.id);
  await S("POST", "/api/link/request", { code: T.code, subj: "math" }); const l = (await T("GET", "/api/link")).body.links.find((x) => x.status === "pending"); await T("POST", "/api/link/accept", { id: l.id });
  const varPrompt = K + "\n\nСоставь по одному заданию на каждый номер, вместе это часть одного варианта:\n" + NUMS.map((n) => `№${n} — Тема ${n} (часть 1, 1 балл.)`).join("\n");
  const vt = [], ht = []; let vOk = 0, hOk = 0;
  for (let r = 0; r < RUNS * 4; r++) {
    let c0 = process.hrtime.bigint(); const v = await T("POST", "/api/ai", { prompt: varPrompt }); const d = ms(c0); if (v.status === 200 && Array.isArray(v.body.value) && v.body.value.length) { vOk++; if (r >= 2) vt.push(d); }
    c0 = process.hrtime.bigint(); const h = await T("POST", "/api/hw", { student_id: S.id, exam: "ege", title: "Замер " + r, pick: NUMS.map((n) => ({ n, count: 1 + (r % 3) })) }); const d2 = ms(c0); if (h.status === 200) { hOk++; if (r >= 2) ht.push(d2); }
  }
  srv.close();
  result.scenarios.variantAndHw = {
    definition: "«После»: полный вариант из 19 заданий через POST /api/ai и выдача ДЗ из случайных заданий (19 номеров) через POST /api/hw, HTTP на localhost, mock-ИИ; первые 2 запроса — прогрев",
    variant_ms: vt.length ? rs(stats(vt)) : null, hw_ms: ht.length ? rs(stats(ht)) : null, ok: { variant: vOk, hw: hOk, of: RUNS * 4 },
    before: "НЕ ИЗМЕРЕНО: прежнего режима ручного подбора в коде нет; время «до» (составление вручную репетитором) нужно измерять с репетиторами хронометражем.",
  };
  row("6a", "Вариант (19 заданий) через генератор, мс", vt.length ? `медиана ${r3(stats(vt).median)}; p95 ${r3(stats(vt).p95)}` : "нет данных", `успешно ${vOk} из ${RUNS * 4}; «до» не измерено (нужны репетиторы)`);
  row("6b", "Выдача ДЗ из случайных заданий (19 номеров), мс", ht.length ? `медиана ${r3(stats(ht).median)}; p95 ${r3(stats(ht).p95)}` : "нет данных", `успешно ${hOk} из ${RUNS * 4}; «до» не измерено (нужны репетиторы)`);
}

// ---------- 7. холодный старт сервера ----------
{
  const times = []; let failed = 0;
  for (let r = 0; r < START_RUNS; r++) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "measure-start-")), port = 20000 + Math.floor(Math.random() * 20000);
    const t0 = process.hrtime.bigint();
    const ch = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", SRV + "/src/server.js"], { cwd: SRV, stdio: "ignore", env: { PATH: process.env.PATH, DATA_DIR: dir, PORT: String(port), HOST: "127.0.0.1", AI_PROVIDER: "mock", MAIL_PROVIDER: "log", PUBLIC_URL: `http://127.0.0.1:${port}` } });
    let ok = false; const dead = new Promise((res) => ch.on("exit", () => res(false)));
    const poll = (async () => { for (;;) { try { const x = await fetch(`http://127.0.0.1:${port}/api/health`); if (x.ok) return true; } catch {} await new Promise((r) => setTimeout(r, 5)); if (ms(t0) > 60000) return false; } })();
    ok = await Promise.race([poll, dead]); const d = ms(t0); ch.kill("SIGKILL"); await new Promise((r) => ch.on("exit", r)); fs.rmSync(dir, { recursive: true, force: true });
    if (ok) times.push(d); else failed++;
  }
  result.scenarios.coldStart = { definition: "от spawn «node src/server.js» (пустая база, mock) до первого ответа 200 на /api/health, опрос каждые 5 мс", runs: START_RUNS, failed, ms: times.length ? rs(stats(times)) : null, runs_ms: times.map(r3) };
  row("7", "Холодный запуск сервера, мс", times.length ? `медиана ${r3(stats(times).median)}; мин ${r3(stats(times).min)}; макс ${r3(stats(times).max)}; среднее ${r3(stats(times).mean)}` : "не удалось", `прогонов ${START_RUNS}, неудачных ${failed}`);
}

// ---------- вывод ----------
fs.rmSync(DATA, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const jsonPath = path.join(OUT, `measure-${today}.json`), txtPath = path.join(OUT, `measure-${today}.txt`);
fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2) + "\n");
const head = [`Замеры Scorly v${env.scorlyVersion} — ${env.date}`, `Node ${env.node}; ${env.platform}; CPU: ${env.cpu} × ${env.cpuCount}; ОЗУ ${env.memGb} ГБ; прогонов: ${RUNS} (запуск сервера: ${START_RUNS}; sameAnswer: 7)`, ""];
const txt = head.concat(table.map((t) => `[${t.id}] ${t.name}\n      ${t.value}\n      ${t.extra}`), ["", ...result.notes.map((n) => "Примечание: " + n)]).join("\n") + "\n";
fs.writeFileSync(txtPath, txt); process.stdout.write(txt + `\nJSON: ${jsonPath}\n`);
process.exit(0);
