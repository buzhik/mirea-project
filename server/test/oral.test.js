// v146: итоговое собеседование (критерии 2026 и проекта 2027, записи ответов: загрузка, доступ, лимиты, удаление через 60 дней)
// и критерии ОГЭ по русскому по годам (RUS_OGE_YEAR: сочинение 13.1–13.3, пробный ОГЭ, шкала).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-oral-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", AI_PER_MINUTE: "200", ADMIN_EMAIL: "boss@oral.ru" });
delete process.env.RUS_OGE_YEAR;
const { createServer } = await import("../src/server.js");
const OC = await import("../src/oral-criteria.js");
const OR = await import("../src/oral.js");
const EC = await import("../src/essay-criteria.js");
const MK = await import("../src/mock.js");
const { db } = await import("../src/db.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let n = 0;
async function user(role, email) {
  let cookie = ""; const ip = `10.66.${++n}.${n}`;
  const c = async (method, p, body, headers = {}) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip, ...headers }; if (cookie) h.cookie = cookie;
    const raw = Buffer.isBuffer(body); if (!raw && body !== undefined) h["content-type"] = "application/json";
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || "";
    return { status: r.status, headers: r.headers, body: ct.includes("json") ? await r.json().catch(() => ({})) : Buffer.from(await r.arrayBuffer()) };
  };
  assert.equal((await c("POST", "/api/auth/register", { email: email || `o${n}x${Date.now() % 1e6}@oral.ru`, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
async function link(t, s, subj) { assert.equal((await t("POST", "/api/link/request", { code: s.code, subj })).status, 200); const lk = (await s("GET", "/api/link")).body.links.find((l) => l.status === "pending"); assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200); }
// минимальные «записи» с правильной сигнатурой
const webm = (k = 4000) => Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(k, 7)]);
const mp4 = (k = 4000) => Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from("ftypM4A "), Buffer.alloc(k, 1)]);

test("собеседование: формат 2026 — 4 задания, 20 баллов; проект 2027 — 3 задания, 17 баллов, зачёт с 10", () => {
  const A = OC.ORAL[2026], B = OC.ORAL[2027];
  assert.equal(A.tasks.length, 4); assert.equal(B.tasks.length, 3);
  assert.equal(OC.oralCrit(2026).reduce((s, c) => s + c.max, 0), 20); assert.equal(OC.oralCrit(2027).reduce((s, c) => s + c.max, 0), 17);
  assert.deepEqual(A.tasks.map((t) => t.crit.reduce((s, c) => s + c.max, 0)), [3, 4, 3, 3]);
  assert.deepEqual(B.tasks.map((t) => t.crit.reduce((s, c) => s + c.max, 0)), [3, 5, 3], "беседа по тексту — 5 вопросов по баллу");
  assert.equal(A.lit.reduce((s, c) => s + c.max, 0), 7); assert.equal(B.lit.reduce((s, c) => s + c.max, 0), 6, "без «фактической точности» — 6");
  assert.ok(!B.lit.some((c) => c.code === "Р4"));
  assert.equal(A.pass, 10); assert.equal(B.pass, 10); assert.ok(B.draft && !A.draft);
  // время: 2027 — 5 минут на подготовку к чтению, 2 минуты чтение, 2 минуты на подготовку к монологу, монолог до 3 минут
  assert.deepEqual([B.tasks[0].prep, B.tasks[0].answer, B.tasks[2].prep, B.tasks[2].answer], [300, 120, 120, 180]);
  assert.deepEqual([A.tasks[0].prep, A.tasks[2].prep], [120, 60]);
  const full = Object.fromEntries(OC.oralCrit(2027).map((c) => [c.id, c.max]));
  assert.equal(OC.oralTotal(2027, full).total, 17); assert.equal(OC.oralTotal(2027, full).passed, true);
  const sk = OC.oralTotal(2027, full, { skipped: 2 }); assert.equal(sk.total, 11, "не приступал к двум заданиям — Р1–Р3 = 0"); assert.match(sk.notes[0], /Р1–Р3/);
  assert.equal(OC.oralTotal(2026, { CH1: 1, CH2: 1, CH3: 1, P1: 2, M1: 2, D1: 2 }).passed, false, "9 баллов — незачёт");
  assert.equal(OC.oralTotal(2026, { CH1: 9, P1: -3 }).scores.CH1, 1, "балл обрезается до максимума");
});

test("тексты тренажёра: 20 своих текстов нужной длины, по 5 вопросов, высказывание, карточки монолога с тремя темами", () => {
  const src = fs.readFileSync(path.join(HERE, "../../public/js/rus/interview-data.js"), "utf8"), win = {};
  vm.runInNewContext(src, { window: win });
  const D = win.RUS_IS; assert.ok(D && D.texts.length >= 20, "меньше 20 текстов");
  const ids = new Set();
  for (const t of D.texts) {
    assert.ok(/^[a-z0-9-]{1,24}$/.test(t.id) && !ids.has(t.id), "id текста: " + t.id); ids.add(t.id);
    const w = t.text.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
    assert.ok(w >= 150 && w <= 230, `${t.id}: ${w} слов — нужно 150–230`);
    assert.equal(t.text.split(/\n\s*\n/).length >= 3, true, t.id + ": меньше трёх абзацев");
    assert.equal(t.q.length, 5, t.id + ": нужно 5 вопросов беседы");
    assert.ok(t.quote && t.quote.length > 20, t.id + ": нет высказывания для пересказа");
  }
  assert.ok(D.cards.length >= 10);
  for (const c of D.cards) { assert.equal(c.topics.length, 3, c.id); assert.ok(c.topics[0].svg && c.topics[0].alt, c.id + ": у описания нет иллюстрации и описания"); assert.ok(c.dialog.length >= 3, c.id + ": вопросы диалога"); for (const tp of c.topics) assert.ok(tp.plan.length >= 3, c.id + ": план"); }
});

test("ОГЭ по русскому: критерии по годам, по умолчанию 2026 (37 баллов), проект 2027 — СК2 4, сочинение 8, всего 38", () => {
  assert.equal(EC.RUS_OGE_YEAR, 2026); assert.equal(EC.ESSAY.roge.year, 2026); assert.equal(EC.ESSAY.roge.max, 7);
  const S27 = EC.ESSAY_YEARS.roge[2027];
  assert.equal(S27.max, 8); assert.equal(S27.crit.filter((c) => !c.joint).reduce((s, c) => s + c.max, 0), 8);
  assert.equal(S27.crit.find((c) => c.id === "SK2").max, 4); assert.equal(S27.jointMax, 13); assert.ok(S27.draft);
  assert.equal(S27.crit.find((c) => c.id === "SK2").levels.length, 5);
  assert.equal(EC.applyRules("roge", { SK1: 1, SK2: 4, SK3: 2, SK4: 1 }, { words: 100, year: 2027 }).total, 8);
  assert.equal(EC.applyRules("roge", { SK1: 1, SK2: 4, SK3: 2, SK4: 1 }, { words: 100 }).total, 7, "по умолчанию — 2026: СК2 обрезается до 3");
  assert.equal(EC.applyRules("roge", { SK1: 1, SK2: 4, SK3: 2, SK4: 1 }, { words: 60, year: 2027 }).total, 0, "меньше 70 слов — 0 и в 2027");
  assert.equal(EC.critId("roge", "СК2", 2027), "SK2");
  assert.equal(MK.MOCK_EXAMS.roge.max, 37); assert.equal(MK.rogeSpecFor(2027).reduce((s, x) => s + x[1], 0), 38); assert.equal(MK.rogeSpecFor(2027).at(-1)[1], 21);
  assert.equal(MK.rogeSkFor(2027).find((c) => c.k === "СК2").max, 4);
  // флаг RUS_OGE_YEAR=2027 переключает всё: критерии, пробник, шкалу (отдельный процесс — конфиг читается при запуске)
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-oral27-"));
  try {
    const code = `const E=await import("./src/essay-criteria.js");const M=await import("./src/mock.js");console.log(JSON.stringify({y:E.RUS_OGE_YEAR,e:E.ESSAY.roge.max,m:M.MOCK_EXAMS.roge.max,y2:M.MOCK_EXAMS.roge.year,sk:M.ROGE_SK.find(c=>c.k==="СК2").max,p:(await import("./src/solve-rus.js")).rusEssayPrompt(E.ESSAY.roge,{source:"",body:"x",words:1}).includes("2027")}))`;
    const out = execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--input-type=module", "-e", code], { cwd: path.join(HERE, ".."), env: { ...process.env, DATA_DIR: d2, RUS_OGE_YEAR: "2027" } }).toString().trim().split("\n").pop();
    assert.deepEqual(JSON.parse(out), { y: 2027, e: 8, m: 38, y2: 2027, sk: 4, p: true });
  } finally { fs.rmSync(d2, { recursive: true, force: true }); }
});

test("сочинение ОГЭ запоминает год критериев; форма у репетитора — по году работы", async () => {
  const t = await user("tutor"), s = await user("student"); await link(t, s, "rus");
  const r = await s("POST", "/api/essay", { exam: "roge", topic: "13.3", body: "Слово ".repeat(90) });
  assert.equal(r.status, 200); assert.equal(r.body.yr, 2026); assert.equal(r.body.max, 7);
  const L = (await t("GET", "/api/essay")).body; assert.ok(L.criteriaYears.roge[2027] && L.criteriaYears.roge[2026]);
  // работа «из 2027 года» (как если бы флаг был включён при отправке) оценивается по СК2 до 4
  db.prepare("UPDATE essays SET yr=2027 WHERE id=?").run(r.body.id);
  const sc = await t("POST", `/api/essay/${r.body.id}/score`, { scores: { SK1: 1, SK2: 4, SK3: 2, SK4: 1 } });
  assert.equal(sc.status, 200); assert.equal(sc.body.total, 8); assert.equal(sc.body.max, 8);
});

test("записи собеседования: загрузка, доступ только ученику и его репетитору по русскому, лимиты, удаление через 60 дней", async () => {
  const t = await user("tutor"), s = await user("student"), other = await user("student"), mathT = await user("tutor"), admin = await user("tutor", "boss@oral.ru");
  await link(t, s, "rus"); await link(mathT, s, "math");
  // без репетитора по русскому — нельзя
  assert.equal((await other("POST", "/api/oral", { year: 2027, variant: "gagarin" })).status, 400);
  assert.equal((await t("POST", "/api/oral", { year: 2027, variant: "gagarin" })).status, 403, "создаёт только ученик");
  assert.equal((await s("POST", "/api/oral", { year: 2030, variant: "gagarin" })).status, 400, "нет такого формата");
  assert.equal((await s("POST", "/api/oral", { year: 2027, variant: "../x" })).status, 400);
  const L0 = (await s("GET", "/api/oral")).body; assert.equal(L0.tutors.length, 1, "репетитор математики в список не попадает"); assert.equal(L0.tutors[0].id, t.id);
  assert.ok(L0.criteria[2026] && L0.criteria[2027]);
  let r = await s("POST", "/api/oral", { year: 2027, variant: "gagarin", title: "Гагарин", self: { CH1: 1, CH2: 5, B1: 1, zzz: 3 } });
  assert.equal(r.status, 200, JSON.stringify(r.body)); const id = r.body.id; assert.equal(r.body.status, "draft"); assert.deepEqual(r.body.self, { CH1: 1, CH2: 1, B1: 1 });
  // черновик не виден репетитору
  assert.equal((await t("GET", "/api/oral/" + id)).status, 404); assert.equal((await t("GET", "/api/oral")).body.list.length, 0);
  // загрузка: тип, сигнатура, размер, номер задания
  assert.equal((await s("PUT", `/api/oral/${id}/part/1`, webm(), { "content-type": "image/png" })).status, 415);
  assert.equal((await s("PUT", `/api/oral/${id}/part/1`, Buffer.from("<html>это не звук</html>".repeat(5)), { "content-type": "audio/webm" })).status, 415, "сигнатура проверяется");
  assert.equal((await s("PUT", `/api/oral/${id}/part/1`, webm(OR.ORAL_PART_MAX + 10), { "content-type": "audio/webm" })).status, 413);
  assert.equal((await s("PUT", `/api/oral/${id}/part/4`, webm(), { "content-type": "audio/webm" })).status, 400, "в 2027 году только 3 задания");
  assert.equal((await t("PUT", `/api/oral/${id}/part/1`, webm(), { "content-type": "audio/webm" })).status, 404, "чужую работу не видно");
  assert.equal((await s("POST", `/api/oral/${id}/send`, {})).status, 400, "без записей не отправить");
  r = await s("PUT", `/api/oral/${id}/part/1?sec=95`, webm(5000), { "content-type": "audio/webm;codecs=opus" }); assert.equal(r.status, 200, JSON.stringify(r.body));
  r = await s("PUT", `/api/oral/${id}/part/3`, mp4(3000), { "content-type": "audio/mp4" }); assert.equal(r.status, 200);
  r = await s("PUT", `/api/oral/${id}/part/1`, webm(4500), { "content-type": "audio/webm" }); assert.equal(r.status, 200, "перезапись того же задания");
  assert.deepEqual(r.body.partList.map((p) => [p.k, p.type, p.size]), [[1, "audio/webm", 4504], [3, "audio/mp4", 3012]]);
  assert.equal(fs.readdirSync(path.join(dir, "oral", id)).sort().join(","), "1.webm,3.m4a");
  r = await s("POST", `/api/oral/${id}/send`, { self: { CH1: 1 } }); assert.equal(r.status, 200); assert.equal(r.body.status, "new");
  assert.equal((await s("PUT", `/api/oral/${id}/part/2`, webm(), { "content-type": "audio/webm" })).status, 409, "после отправки не дописать");
  // репетитор по русскому видит и слушает; Range отдаёт кусок
  const L = (await t("GET", "/api/oral")).body; assert.equal(L.list.length, 1); assert.equal(L.badge, 1); assert.equal((await t("GET", "/api/me")).body.oral, 1);
  let a = await t("GET", `/api/oral/${id}/part/1`); assert.equal(a.status, 200); assert.equal(a.headers.get("content-type"), "audio/webm"); assert.equal(a.body.length, 4504); assert.match(a.headers.get("cache-control"), /private/);
  a = await t("GET", `/api/oral/${id}/part/3`, undefined, { range: "bytes=0-9" }); assert.equal(a.status, 206); assert.equal(a.body.length, 10); assert.equal(a.headers.get("content-range"), "bytes 0-9/3012");
  assert.equal((await t("GET", `/api/oral/${id}/part/3`, undefined, { range: "bytes=99999-" })).status, 416);
  assert.equal((await s("GET", `/api/oral/${id}/part/1`)).status, 200, "автор слушает свою запись");
  assert.equal((await t("GET", `/api/oral/${id}/part/2`)).status, 404, "задания 2 не записано");
  // остальные — не видят и не слушают: другой ученик, репетитор по математике, администратор, гость
  for (const x of [other, mathT, admin]) { assert.equal((await x("GET", `/api/oral/${id}/part/1`)).status, 404); assert.equal((await x("GET", "/api/oral/" + id)).status, 404); }
  assert.equal((await fetch(`${base}/api/oral/${id}/part/1`)).status, 401);
  assert.equal((await mathT("GET", "/api/oral")).body.list.length, 0);
  // оценка: только репетитор, все критерии обязательны
  assert.equal((await s("POST", `/api/oral/${id}/score`, { scores: {} })).status, 403);
  assert.equal((await t("POST", `/api/oral/${id}/score`, { scores: { CH1: 1 } })).status, 400);
  const sc = { CH1: { s: 1, c: "Хорошая интонация" }, CH2: 1, CH3: 0, B1: 1, B2: 1, B3: 1, B4: 0, B5: 1, M1: 2, M2: 1, R1: { s: 1, c: "звонИт" }, R2: 2, R3: 9 };
  r = await t("POST", `/api/oral/${id}/score`, { scores: sc, comment: "Зачёт, поработай над ударениями" });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.total, 14); assert.equal(r.body.scores.R3.s, 2); assert.equal(r.body.status, "checked");
  const v = (await s("GET", "/api/oral/" + id)).body; assert.equal(v.total, 14); assert.equal(v.scores.R1.c, "звонИт"); assert.equal(v.comment, "Зачёт, поработай над ударениями");
  assert.equal((await s("DELETE", "/api/oral/" + id)).status, 409, "оценённую не удалить");
  // связь по русскому снята — репетитор больше не слушает
  db.prepare("UPDATE links SET subjs='math' WHERE tutor_id=? AND student_id=?").run(t.id, s.id);
  assert.equal((await t("GET", `/api/oral/${id}/part/1`)).status, 404, "без русского в связи — нет доступа");
  db.prepare("UPDATE links SET subjs='rus' WHERE tutor_id=? AND student_id=?").run(t.id, s.id);
  // хранение: черновик удаляется через сутки, работа — через 60 дней (вместе с файлами)
  const d = (await s("POST", "/api/oral", { year: 2026, variant: "pirogov" })).body; await s("PUT", `/api/oral/${d.id}/part/4`, webm(), { "content-type": "audio/webm" });
  assert.equal(OR.purgeOral(Date.now() + 3600e3), 0, "свежие не трогаем");
  assert.equal(OR.purgeOral(Date.now() + 25 * 3600e3), 1, "черновик старше суток");
  assert.ok(!fs.existsSync(path.join(dir, "oral", d.id)));
  assert.equal(OR.purgeOral(Date.now() + 59 * 864e5), 0);
  assert.equal(OR.purgeOral(Date.now() + 61 * 864e5), 1, "через 60 дней — удалена");
  assert.ok(!fs.existsSync(path.join(dir, "oral", id))); assert.equal((await s("GET", "/api/oral/" + id)).status, 404);
});

test("записи собеседования: не больше 6 в сутки, удаление автором, удаление аккаунта убирает файлы", async () => {
  const t = await user("tutor"), s = await user("student"); await link(t, s, "rus");
  const ids = [];
  for (let i = 0; i < OR.ORAL_PER_DAY; i++) { const r = await s("POST", "/api/oral", { year: 2026, variant: "lomonosov" }); assert.equal(r.status, 200); ids.push(r.body.id); }
  assert.equal((await s("POST", "/api/oral", { year: 2026, variant: "lomonosov" })).status, 429);
  await s("PUT", `/api/oral/${ids[0]}/part/2`, webm(), { "content-type": "audio/webm" }); await s("POST", `/api/oral/${ids[0]}/send`, {});
  assert.equal((await t("DELETE", "/api/oral/" + ids[0])).status, 403, "репетитор не удаляет");
  assert.equal((await s("DELETE", "/api/oral/" + ids[0])).status, 200); assert.ok(!fs.existsSync(path.join(dir, "oral", ids[0])));
  await s("PUT", `/api/oral/${ids[1]}/part/1`, webm(), { "content-type": "audio/webm" }); assert.ok(fs.existsSync(path.join(dir, "oral", ids[1])));
  assert.equal((await s("DELETE", "/api/me", { password: "password123" })).status, 200);
  assert.ok(!fs.existsSync(path.join(dir, "oral", ids[1])), "файлы удалённого аккаунта стёрты");
});
