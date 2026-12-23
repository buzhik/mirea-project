// v135: пробный ОГЭ по русскому (roge): шкала 2026 года (с условием о грамотности ГК1–ГК4), №10–13 — по одному тексту
// (наборы rusTextSets("roge") на настоящем банке), изложение «звучит», автопроверка №2–12, самопроверка ИК/СК/ГК/ФК, отправка сочинения.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-roge-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", AI_PER_MINUTE: "200", ADMIN_EMAIL: "boss@roge.ru", NEWS_REFRESH_MIN: "0", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const MK = await import("../src/mock.js");
const { bankById, bankAll } = await import("../src/bank/index.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let k = 0;
async function user(role) {
  let cookie = ""; const ip = `10.77.${++k}.${k}`;
  const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; return { status: r.status, body: await r.json().catch(() => ({})) }; };
  assert.equal((await c("POST", "/api/auth/register", { email: `r${k}x${Date.now() % 1e6}@roge.ru`, password: "password123", consent: true, role, firstName: "Оля", lastName: "Петрова" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
const tasksOf = (id) => JSON.parse(db.prepare("SELECT tasks FROM mocks WHERE id=?").get(id).tasks);

test("шкала ОГЭ-2026 по русскому: границы отметок и условие о грамотности ГК1–ГК4", () => {
  assert.equal(MK.MOCK_EXAMS.roge.max, 37, "6 + 11 + 7 + 13 = 37 первичных баллов");
  assert.deepEqual(MK.ROGE_IK.map((c) => c.max), [2, 2, 2]);
  assert.equal(MK.ROGE_SK.filter((c) => !c.group).reduce((s, c) => s + c.max, 0), 7, "СК1–СК4 — 7");
  assert.equal(MK.ROGE_SK.filter((c) => c.group).reduce((s, c) => s + c.max, 0), 13, "ГК1–ГК4 и ФК1 — 13");
  assert.equal(MK.MOCK_EXAMS.roge.duration, 235 * 60e3, "3 ч 55 мин");
  for (const [p, m] of [[0, 2], [14, 2], [15, 3], [25, 3], [26, 4], [32, 4], [33, 5], [37, 5]]) assert.equal(MK.rogeMark(p), m, `${p} → «${m}»`);
  assert.equal(MK.rogeMark(30, 6), 4); assert.equal(MK.rogeMark(30, 5), 3, "«4» — не меньше 6 баллов за грамотность, иначе «3»");
  assert.equal(MK.rogeMark(35, 9), 5); assert.equal(MK.rogeMark(35, 8), 4, "«5» — не меньше 9 за грамотность, иначе «4»");
  assert.equal(MK.rogeMark(35, 4), 3, "и «4» при этом тоже требует 6");
  assert.equal(MK.testScoreOf("roge", 26), 4);
  assert.equal(MK.critKey("ik2"), "ИК2"); assert.equal(MK.critKey("GK1"), "ГК1"); assert.equal(MK.critKey("СК3"), "СК3"); assert.equal(MK.critKey("K10"), "К10");
});

test("наборы текстов ОГЭ: №10–12 (и №13) по одному тексту; ЕГЭ-наборы не изменились", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const S = MK.rusTextSets("roge");
  const full = S.filter((s) => [10, 11, 12].every((n) => (s.by[n] || []).length));
  assert.ok(full.length >= 10, "в банке есть наборы с №10–12: " + full.length);
  assert.ok(full.filter((s) => (s.by[13] || []).length).length >= 10, "и с сочинением №13 по тому же тексту");
  for (const s of full) { const src = new Set([10, 11, 12, 13].flatMap((n) => (s.by[n] || []).map((it) => MK.splitSourceLines(it.text).src.slice(0, 60)))); assert.equal(src.size, 1, "в наборе " + s.id + " один исходный текст"); }
  assert.ok(S.every((s) => s.id.startsWith("o")));
  assert.ok(MK.rusTextSets().every((s) => s.id.startsWith("t")), "rege по умолчанию — свои наборы");
  const sp = MK.splitSourceLines("Прочитайте текст.\n(1)Раз. (2)Два.\nВопрос?");
  assert.deepEqual(sp, { intro: "Прочитайте текст.", src: "(1)Раз. (2)Два.", q: "Вопрос?" });
});

test("пробник roge: вариант, изложение по аудио, автопроверка №2–12, самопроверка, отметка и отправка сочинения", async () => {
  const s = await user("student"), t = await user("tutor");
  const v = await s("POST", "/api/mock/new", { exam: "roge" }); assert.equal(v.status, 200, JSON.stringify(v.body));
  assert.equal(v.body.exam, "roge"); assert.equal(v.body.max, 37); assert.deepEqual(v.body.auto, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]); assert.equal(v.body.tasks.length, 0, "до начала задания не видны");
  const id = v.body.id, T = tasksOf(id); assert.deepEqual(T.map((x) => x.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  const g = T.find((x) => x.n === 10).g; assert.ok(g && g.startsWith("o"), "№10 — из набора текстов");
  for (const n of [11, 12]) assert.equal(T.find((x) => x.n === n).g, g, `№${n} — тот же текст`);
  const st = (await s("POST", `/api/mock/${id}/start`)).body;
  const t1 = st.tasks.find((x) => x.n === 1); assert.ok(t1.listen && t1.listen.length > 200, "текст изложения — отдельно, для прослушивания"); assert.doesNotMatch(t1.q, /Текст для прослушивания/);
  const t10 = st.tasks.find((x) => x.n === 10), t13 = st.tasks.find((x) => x.n === 13);
  assert.ok(t10.src.startsWith("(1)"), "исходный текст отделён от вопроса"); assert.equal(t10.answer, undefined, "ответов до сдачи нет");
  if (t13.g) assert.equal(t13.src, t10.src, "сочинение — по тексту №10–12"); assert.match(t13.topic, /^13\.[123]$/);
  // бланк № 1: верные ответы на 2–11, в №12 — неверный; изложение и сочинение — на бланке № 2
  const b1 = {}; for (const x of T) if (x.n >= 2 && x.n <= 12) b1[x.n] = x.n === 12 ? "ОШИБКА" : bankById(x.id).answer.split(/\s+или\s+/)[0].replace(/[\s,.-]/g, "");
  assert.equal((await s("POST", `/api/mock/${id}/save`, { b1, b2: ["1) Изложение " + "слово ".repeat(80), "13.3) Сочинение " + "мысль ".repeat(90)] })).status, 200);
  const fin = (await s("POST", `/api/mock/${id}/finish`)).body;
  assert.equal(fin.result.p1, 10, "№2–11 верно, №12 — нет"); assert.equal(fin.result.auto[12], 0); assert.equal(fin.result.auto[1], undefined, "изложение не проверяется автоматически");
  assert.equal(fin.result.selfDone, false); assert.equal(fin.result.mark, 2, "без самопроверки — только 10 баллов");
  assert.equal((await s("POST", `/api/mock/${id}/self`, { n: 5, k: "ИК1", points: 2 })).status, 400, "№5 — автопроверка");
  assert.equal((await s("POST", `/api/mock/${id}/self`, { n: 1, k: "СК1", points: 1 })).status, 400, "у изложения нет СК");
  for (const [kk, p] of [["IK1", 2], ["ИК2", 2], ["ИК3", 1]]) assert.equal((await s("POST", `/api/mock/${id}/self`, { n: 1, k: kk, points: p })).status, 200);
  let r;
  for (const [kk, p] of [["СК1", 1], ["СК2", 3], ["СК3", 2], ["СК4", 1], ["ГК1", 1], ["ГК2", 1], ["ГК3", 2], ["ГК4", 1], ["ФК1", 9]]) r = (await s("POST", `/api/mock/${id}/self`, { n: 13, k: kk, points: p })).body;
  assert.equal(r.self[13]["ФК1"], 1, "балл ограничен максимумом критерия");
  assert.equal(r.result.selfDone, true); assert.equal(r.result.self[1], 5); assert.equal(r.result.self[13], 7 + 5 + 1);
  assert.equal(r.result.primary, 10 + 5 + 13); assert.equal(r.result.gk, 5);
  assert.equal(r.result.mark, 3, "28 баллов — «4» по шкале, но грамотность 5 < 6 → «3»");
  r = (await s("POST", `/api/mock/${id}/self`, { n: 13, k: "ГК1", points: 2 })).body; assert.equal(r.result.gk, 6); assert.equal(r.result.mark, 4);
  assert.equal(r.crit[1].multi.length, 3); assert.equal(r.crit[13].multi.length, 9);
  const list = (await s("GET", "/api/mock")).body; const it = list.items.find((x) => x.id === id); assert.equal(it.grade, true); assert.equal(it.test, 4); assert.equal(list.exams.roge.max, 37);
  // сочинение — репетитору (как во вкладке «Сочинения»)
  await t("POST", "/api/link/request", { code: s.code }); const lk = (await s("GET", "/api/link")).body.links.find((l) => l.status === "pending"); assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200);
  const e = await s("POST", "/api/essay", { exam: "roge", topic: t13.topic, source: r.tasks.find((x) => x.n === 13).src, body: r.b2[1] }); assert.equal(e.status, 200, JSON.stringify(e.body));
  assert.equal(e.body.exam, "roge"); assert.equal(e.body.topic, t13.topic);
  // ЕГЭ по русскому работает как раньше
  const rg = await s("POST", "/api/mock/new", { exam: "rege" }); assert.equal(rg.status, 200); assert.equal(rg.body.auto.length, 26, "ЕГЭ: автопроверка №1–26, как раньше");
  assert.equal((await s("POST", "/api/mock/new", { exam: "rege" })).body.id, rg.body.id, "незаконченный пробник продолжается");
  db.prepare("UPDATE mocks SET finished_at=1 WHERE id=?").run(rg.body.id);
  assert.equal((await s("POST", "/api/mock/new", { exam: "roge" })).status, 402, "бесплатный тариф: 2 пробника в месяц на все предметы");
});

// v138: большой банк ОГЭ по русскому — новые тексты (content/rus/gen_oge → roge_gen_text.json) собираются в свои наборы №10–13
test("v138: новые тексты ОГЭ — №10–12 и сочинения 13.1–13.3 в одном наборе, объём банка по номерам", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const S = MK.rusTextSets("roge"), isGen = (it) => /демоверсия/.test(it.src || ""), low = (s) => String(s).toLowerCase().replace(/ё/g, "е");
  const gen = S.filter((s) => [10, 11, 12, 13].some((n) => (s.by[n] || []).some(isGen)));
  assert.ok(gen.length >= 18, "новых наборов: " + gen.length);
  for (const s of gen) {
    const all = [10, 11, 12, 13].flatMap((n) => s.by[n] || []);
    assert.ok(all.every(isGen), `набор ${s.id}: новые задания не смешались со старыми`);
    for (const n of [10, 11, 12]) assert.ok((s.by[n] || []).length >= 1, `набор ${s.id}: есть №${n}`);
    assert.equal(new Set(all.map((it) => MK.splitSourceLines(it.text).src)).size, 1, `набор ${s.id}: один исходный текст`);
    const topics = new Set((s.by[13] || []).map((it) => (String(it.tyName).match(/13\.[123]/) || [""])[0]));
    assert.deepEqual([...topics].sort(), ["13.1", "13.2", "13.3"], `набор ${s.id}: все три сочинения`);
    for (const it of s.by[12] || []) assert.ok(low(MK.splitSourceLines(it.text).src).includes(low(it.answer)), `№12 ${it.id}: ответ есть в тексте`);
  }
  assert.ok(S.filter((s) => [10, 11, 12, 13].every((n) => (s.by[n] || []).length)).length >= 28, "наборов с №10–13 и сочинением по тому же тексту");
  for (const n of [2, 3, 4, 5, 6, 7, 8, 9]) assert.ok(bankAll("roge", n).length >= 120, `№${n}: не меньше 120 заданий`);
  for (const n of [10, 11, 12]) assert.ok(bankAll("roge", n).length >= 80, `№${n}: не меньше 80 заданий`);
  assert.ok(bankAll("roge", 13).length >= 60 && bankAll("roge", 1).length >= 40, "№13 — не меньше 60, изложений — не меньше 40");
  // №9 (2026): замена словосочетания — ответ «A B или B A»; на бланке пишут без пробелов, порядок слов любой
  const { sameRus } = await import("../src/exams.js");
  const t9 = bankAll("roge", 9).find((x) => x.answer === "кирпичный дом или дом кирпичный"); assert.ok(t9, "есть задание «дом из кирпича»");
  assert.ok(sameRus("КИРПИЧНЫЙДОМ", t9.answer) && sameRus("дом кирпичный", t9.answer) && !sameRus("дом из кирпича", t9.answer));
  // №7 (2026): цифры пропусков есть в тексте, ответ — только из них
  for (const it of bankAll("roge", 7).filter(isGen)) for (const d of it.answer) assert.ok(it.text.includes(`..(${d})`), `${it.id}: пропуск (${d})`);
  // старые коды на месте: первое задание каждого номера — из прежних файлов
  for (const n of [1, 2, 10, 13]) assert.ok(!isGen(bankById(`RO${String(n).padStart(2, "0")}-0001`)), `RO${n}-0001 — прежнее задание`);
});

// v141: ЕГЭ — собственные тексты Scorly (scripts/rege_gen/texts_*.mjs): каждый текст — отдельный набор с №1–3 и №22–27
test("v141: наборы ЕГЭ по собственным текстам — №1–3 и №22–27 из одного текста, объём банка", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const S = MK.rusTextSets("rege"), isOwn = (it) => /собственный текст Scorly/.test(it.src || ""), NUMS = [1, 2, 3, 22, 23, 24, 25, 26, 27];
  const own = S.filter((s) => NUMS.some((n) => (s.by[n] || []).some(isOwn)));
  assert.ok(own.length >= 58, "наборов по собственным текстам: " + own.length);
  for (const s of own) {
    for (const n of NUMS) assert.equal((s.by[n] || []).length, 1, `набор ${s.id}: ровно одно задание №${n}`);
    const all = NUMS.flatMap((n) => s.by[n]); assert.ok(all.every(isOwn), `набор ${s.id}: не смешан с другими текстами`);
    const first = new Set(all.map((it) => (MK.splitSource(it.text).src.match(/\(1\)([^(]*)/) || [])[1])); assert.equal(first.size, 1, `набор ${s.id}: один исходный текст`);
  }
  for (const n of NUMS) assert.ok(bankAll("rege", n).length >= 80, `№${n}: не меньше 80 заданий`);
  assert.ok(bankAll("rege", 21).length >= 200, "№21: не меньше 200 заданий");
  for (const n of [1, 21, 22, 27]) assert.ok(bankById(`RE${String(n).padStart(2, "0")}-0001`), `RE${n}-0001 на месте`);
});
