// v129: сочинения по русскому — отправка репетитору, баллы по критериям, доступ, предварительная проверка ИИ (mock)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-essay-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", HELP_FREE: "3", AI_PER_MINUTE: "200", ADMIN_EMAIL: "boss@essay.ru" });
const { createServer } = await import("../src/server.js");
const { ESSAY, applyRules, countWords, clampScore } = await import("../src/essay-criteria.js");
const { db } = await import("../src/db.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let n = 0;
async function user(role, email) {
  let cookie = "";
  const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; return { status: r.status, body: await r.json().catch(() => ({})) }; };
  assert.equal((await c("POST", "/api/auth/register", { email: email || `e${++n}x${Date.now() % 1e6}@t.ru`, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
async function link(t, s) { await t("POST", "/api/link/request", { code: s.code }); const lk = (await s("GET", "/api/link")).body.links.find((l) => l.status === "pending"); assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200); }
const essay = (k) => Array.from({ length: k }, (_, i) => ["Автор", "размышляет", "о", "роли", "книги", "в", "жизни", "человека", "и", "доказывает,"][i % 10]).join(" ") + ".";

test("критерии: ЕГЭ — 22 балла (К1–К10), ОГЭ — СК1–СК4 на 7 и ГК/ФК на 13", () => {
  assert.equal(ESSAY.rege.crit.length, 10); assert.equal(ESSAY.rege.crit.reduce((a, c) => a + c.max, 0), 22); assert.equal(ESSAY.rege.max, 22);
  assert.deepEqual(ESSAY.rege.crit.map((c) => c.max), [1, 3, 2, 1, 2, 1, 3, 3, 3, 3]);
  assert.equal(ESSAY.roge.crit.filter((c) => !c.joint).reduce((a, c) => a + c.max, 0), 7);
  assert.equal(ESSAY.roge.crit.filter((c) => c.joint).reduce((a, c) => a + c.max, 0), 13);
  assert.equal(countWords("Слово — слово, «ещё» 2026 год … !"), 5, "тире и многоточие — не слова");
  assert.equal(clampScore(7, 3), 3); assert.equal(clampScore(-2, 3), 0); assert.equal(clampScore("2.9", 3), 2); assert.equal(clampScore("abc", 3), 0);
});

test("правила ФИПИ: меньше 150 слов — 0 за всё; К1 = 0 обнуляет К2–К3; ОГЭ меньше 70 слов — 0 по СК", () => {
  const full = { K1: 1, K2: 3, K3: 2, K4: 1, K5: 2, K6: 1, K7: 3, K8: 3, K9: 3, K10: 3 };
  assert.equal(applyRules("rege", full, { words: 200 }).total, 22);
  const short = applyRules("rege", full, { words: 149 }); assert.equal(short.total, 0); assert.match(short.notes[0], /150 слов/);
  const pos = applyRules("rege", { ...full, K1: 0 }, { words: 200 }); assert.equal(pos.scores.K2, 0); assert.equal(pos.scores.K3, 0); assert.equal(pos.total, 22 - 6); assert.match(pos.notes[0], /К1–К3/);
  assert.equal(applyRules("rege", full, { words: 300, offText: true }).total, 0);
  const o = applyRules("roge", { SK1: 1, SK2: 3, SK3: 2, SK4: 1, GK1: 3 }, { words: 60 }); assert.equal(o.total, 0); assert.equal(o.joint, 0, "v154: меньше 70 слов — «по всем критериям» 0, грамотность тоже (МР ФИПИ ОГЭ-2026)");
  assert.equal(applyRules("roge", { SK1: 1, SK2: 3, SK3: 2, SK4: 1 }, { words: 90 }).joint, null, "ГК не ставили — нет и суммы");
});

test("сочинение: ученик отправляет, репетитор видит в списке, ставит баллы, ученик видит результат", async () => {
  const t = await user("tutor"), s = await user("student"); await link(t, s);
  const body = essay(180), source = "Исходный текст. ".repeat(40);
  let r = await s("POST", "/api/essay", { exam: "rege", body, source });
  assert.equal(r.status, 200, JSON.stringify(r.body)); const id = r.body.id; assert.equal(r.body.words, 180); assert.equal(r.body.short, false); assert.equal(r.body.status, "new");
  // репетитор: в списке, «новое», счётчик в /api/me
  let L = (await t("GET", "/api/essay")).body; assert.equal(L.list.length, 1); assert.equal(L.list[0].fresh, true); assert.equal(L.badge, 1); assert.ok(L.criteria.rege && L.criteria.roge, "критерии приходят вместе со списком");
  assert.equal((await t("GET", "/api/me")).body.essays, 1);
  assert.equal(L.list[0].student.id, s.id); assert.ok(!("body" in L.list[0]), "в списке нет полного текста");
  r = await t("GET", "/api/essay/" + id); assert.equal(r.body.body, body); assert.equal(r.body.source.trim(), source.trim()); assert.equal(r.body.me, "tutor");
  assert.equal((await t("GET", "/api/essay")).body.list[0].fresh, false, "открыл — уже не «новое»");
  // баллы: неполные — ошибка; больше максимума — обрезается
  assert.equal((await t("POST", `/api/essay/${id}/score`, { scores: { K1: { s: 1 } } })).status, 400);
  const sc = { K1: { s: 1, c: "Позиция автора понята верно" }, K2: { s: 5, c: "Хороший комментарий" }, K3: { s: 2 }, K4: { s: 1 }, K5: { s: 1, c: "Одна логическая ошибка" }, K6: { s: 1 }, K7: { s: 2 }, K8: { s: 1 }, K9: { s: 3 }, K10: { s: 2 } };
  r = await t("POST", `/api/essay/${id}/score`, { scores: sc, comment: "Молодец, подтяни пунктуацию" });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.status, "checked"); assert.equal(r.body.scores.K2.s, 3, "5 → максимум 3"); assert.equal(r.body.total, 1 + 3 + 2 + 1 + 1 + 1 + 2 + 1 + 3 + 2);
  assert.equal((await t("GET", "/api/me")).body.essays, 0, "проверено — счётчик репетитора пуст");
  // ученик: счётчик, баллы и комментарии
  assert.equal((await s("GET", "/api/me")).body.essays, 1);
  const v = (await s("GET", "/api/essay/" + id)).body; assert.equal(v.status, "checked"); assert.equal(v.total, 17); assert.equal(v.max, 22);
  assert.equal(v.scores.K1.c, "Позиция автора понята верно"); assert.equal(v.comment, "Молодец, подтяни пунктуацию"); assert.equal(v.me, "student");
  assert.equal((await s("GET", "/api/me")).body.essays, 0, "открыл — счётчик ученика пуст");
  assert.equal((await s("POST", `/api/essay/${id}/score`, { scores: sc })).status, 403, "ученик сам себе баллы не ставит");
  assert.equal((await s("DELETE", "/api/essay/" + id)).status, 409, "проверенное не удалить");
  // ОГЭ с вариантом 13.2, без ГК
  r = await s("POST", "/api/essay", { exam: "roge", topic: "13.2", body: essay(90) }); assert.equal(r.status, 200); assert.equal(r.body.topic, "13.2");
  r = await t("POST", `/api/essay/${r.body.id}/score`, { scores: { SK1: { s: 1 }, SK2: { s: 3 }, SK3: { s: 2 }, SK4: { s: 0 } } }); assert.equal(r.body.total, 6); assert.equal(r.body.joint, null);
});

test("ЕГЭ меньше 150 слов: отправить можно, но за всё 0 баллов", async () => {
  const t = await user("tutor"), s = await user("student"); await link(t, s);
  let r = await s("POST", "/api/essay", { exam: "rege", body: essay(120) }); assert.equal(r.status, 200); assert.equal(r.body.short, true); assert.equal(r.body.words, 120);
  const all = Object.fromEntries(ESSAY.rege.crit.map((c) => [c.id, { s: c.max }]));
  r = await t("POST", `/api/essay/${r.body.id}/score`, { scores: all }); assert.equal(r.status, 200); assert.equal(r.body.total, 0);
  assert.ok(Object.values(r.body.scores).every((x) => x.s === 0)); assert.match(r.body.notes.join(" "), /150 слов/);
});

test("проверки: размеры, экзамен, пустой текст, без репетитора, репетитор не отправляет", async () => {
  const t = await user("tutor"), s = await user("student"), lone = await user("student");
  assert.equal((await lone("POST", "/api/essay", { exam: "rege", body: essay(200) })).body.code, "no_tutor");
  await link(t, s);
  assert.equal((await s("POST", "/api/essay", { exam: "rege", body: "а".repeat(12001) })).status, 413, "сочинение > 12000 знаков");
  assert.equal((await s("POST", "/api/essay", { exam: "rege", body: essay(160), source: "б".repeat(15001) })).status, 413, "текст > 15000 знаков");
  assert.equal((await s("POST", "/api/essay", { exam: "rege", body: "x ".repeat(5900), source: "б".repeat(15000) })).status, 200, "на границе — можно");
  assert.equal((await s("POST", "/api/essay", { exam: "ege", body: essay(160) })).status, 400);
  assert.equal((await s("POST", "/api/essay", { exam: "rege", body: "  — … " })).status, 400);
  assert.equal((await t("POST", "/api/essay", { exam: "rege", body: essay(160) })).status, 403);
  // ученик с двумя репетиторами должен выбрать
  const t2 = await user("tutor"); await link(t2, s);
  assert.equal((await s("POST", "/api/essay", { exam: "rege", body: essay(160) })).status, 400);
  const r = await s("POST", "/api/essay", { exam: "rege", body: essay(160), tutor_id: t2.id }); assert.equal(r.status, 200);
  assert.equal((await t2("GET", "/api/essay")).body.list.length, 1); assert.equal((await t("GET", "/api/essay")).body.list.length, 1, "первому — только своё");
  assert.equal((await s("POST", "/api/essay", { exam: "rege", body: essay(160), tutor_id: lone.id })).status, 400, "не связанному — нельзя");
});

test("доступ: чужие ученики и репетиторы не видят; после отвязки репетитор теряет доступ; админ читает", async () => {
  const t = await user("tutor"), s = await user("student"), other = await user("tutor"), kid = await user("student"), admin = await user("tutor", "boss@essay.ru");
  db.prepare("UPDATE users SET email_verified=1 WHERE email='boss@essay.ru'").run();
  await link(t, s);
  const id = (await s("POST", "/api/essay", { exam: "rege", body: essay(170) })).body.id;
  for (const x of [other, kid]) {
    assert.equal((await x("GET", "/api/essay/" + id)).status, 404);
    assert.equal((await x("POST", `/api/essay/${id}/score`, { scores: { K1: 1 } })).status, 404);
    assert.equal((await x("POST", `/api/essay/${id}/ai`)).status, 404);
    assert.equal((await x("DELETE", "/api/essay/" + id)).status, 404);
    assert.equal((await x("GET", "/api/essay")).body.list.length, 0);
  }
  const a = await admin("GET", "/api/essay/" + id); assert.equal(a.status, 200); assert.equal(a.body.me, "admin");
  assert.equal((await admin("POST", `/api/essay/${id}/score`, { scores: { K1: 1 } })).status, 403, "админ только читает");
  assert.equal((await admin("POST", `/api/essay/${id}/ai`)).status, 403);
  // отвязка
  const lk = (await t("GET", "/api/link")).body.links[0]; assert.equal((await t("POST", "/api/link/decline", { id: lk.id })).status, 200);
  assert.equal((await t("GET", "/api/essay/" + id)).status, 404); assert.equal((await t("GET", "/api/essay")).body.list.length, 0);
  assert.equal((await s("GET", "/api/essay/" + id)).status, 200, "автор видит своё всегда");
  assert.equal((await s("DELETE", "/api/essay/" + id)).status, 200, "непроверенное автор может удалить");
  assert.equal((await s("GET", "/api/essay/" + id)).status, 404);
});

test("предварительная проверка ИИ (mock): баллы обрезаются до максимумов, итог считает сервер, лимит помощника", async () => {
  const t = await user("tutor"), s = await user("student"); await link(t, s);
  const id = (await s("POST", "/api/essay", { exam: "rege", body: essay(200), source: "Текст про книги." })).body.id;
  let r = await t("POST", `/api/essay/${id}/ai`); assert.equal(r.status, 200, JSON.stringify(r.body));
  const ai = r.body.ai, C = ai.criteria; assert.ok(ai && C, "есть результат ИИ");
  for (const c of ESSAY.rege.crit) { assert.ok(Number.isInteger(C[c.id].s) && C[c.id].s >= 0 && C[c.id].s <= c.max, `${c.id}: ${C[c.id].s} в пределах 0–${c.max}`); }
  assert.equal(C.K2.s, 2, "«К2» кириллицей и 2.7 → 2"); assert.equal(C.K3.s, 2, "99 → максимум 2"); assert.equal(C.K4.s, 0, "−1 → 0"); assert.equal(C.K7.s, 3);
  assert.ok(!C.K99, "лишний критерий отброшен");
  assert.equal(ai.total, 1 + 2 + 2 + 0 + 2 + 1 + 3 + 3 + 3 + 3, "итог — сумма проверенных баллов, а не 999 от модели"); assert.equal(ai.max, 22);
  assert.ok(C.K7.quotes.length && C.K7.reason, "причина и цитаты ошибок"); assert.ok(ai.summary); assert.equal(ai.by, "tutor");
  assert.equal(r.body.status, "new", "ИИ не ставит окончательную оценку"); assert.equal(r.body.quota.used, 1, "списан 1 запрос помощника");
  assert.equal((await s("GET", "/api/essay/" + id)).body.ai, null, "ученик не видит черновую проверку репетитора до оценки");
  // ученик сам (HELP_FREE=3): 2 своих проверки, третья по сочинению — лимит сочинения
  r = await s("POST", `/api/essay/${id}/ai`); assert.equal(r.status, 200); assert.equal(r.body.ai.by, "student"); assert.equal(r.body.aiLeft, 1);
  r = await s("POST", `/api/essay/${id}/ai`); assert.equal(r.status, 200); assert.equal(r.body.aiLeft, 0);
  assert.equal((await s("POST", `/api/essay/${id}/ai`)).status, 429, "не больше 3 проверок одного сочинения");
  // дневной лимит ученика: 2 потрачено из 3 — ещё одна по новому сочинению, потом 402
  const id2 = (await s("POST", "/api/essay", { exam: "rege", body: essay(160) })).body.id, id3 = (await s("POST", "/api/essay", { exam: "rege", body: essay(160) })).body.id;
  assert.equal((await s("POST", `/api/essay/${id2}/ai`)).status, 200);
  const q = await s("POST", `/api/essay/${id3}/ai`); assert.equal(q.status, 402); assert.equal(q.body.code, "quota_exceeded");
  // меньше 150 слов — ИИ тоже обязан поставить 0
  const id4 = (await s("POST", "/api/essay", { exam: "rege", body: essay(100) })).body.id;
  r = await t("POST", `/api/essay/${id4}/ai`); assert.equal(r.status, 200); assert.equal(r.body.ai.total, 0); assert.match(r.body.ai.notes.join(" "), /150 слов/);
  // ОГЭ: СК и ГК тоже обрезаются
  const id5 = (await s("POST", "/api/essay", { exam: "roge", body: essay(90), topic: "13.3" })).body.id;
  r = await t("POST", `/api/essay/${id5}/ai`); assert.equal(r.status, 200);
  assert.equal(r.body.ai.total, 1 + 2 + 2 + 0); assert.equal(r.body.ai.joint, 13); assert.equal(r.body.ai.max, 7);
});
