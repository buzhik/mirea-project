// v154 (блок A1, Д3, Д4): ОГЭ по русскому — правило «менее 70 слов — 0 по всем критериям», правило «изложение + сочинение ≤ 139 слов —
// ГК1–ГК4 и ФК1 = 0», шкала по году (2026: 37, 2027: 38); ЕГЭ №27 (22 = 6+4+12, порог 150 слов, К1 = 0 → К2 = К3 = 0, максимум 50);
// №8 и №22 (2 балла / 1 балл при ошибке на одной-двух позициях); итоговое собеседование по годам.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-a154rus-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log" });
delete process.env.RUS_OGE_YEAR;
const EC = await import("../src/essay-criteria.js");
const MK = await import("../src/mock.js");
const OC = await import("../src/oral-criteria.js");
const { rusEssayPrompt } = await import("../src/solve-rus.js");
process.on("exit", () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });

const SK = { SK1: 1, SK2: 3, SK3: 2, SK4: 1 }, GK = { GK1: 3, GK2: 3, GK3: 3, GK4: 3, FK1: 1 };
const FULL = { ...SK, ...GK };
// ФИПИ, МР ОГЭ-2026: «по всем критериям оценивается нулём баллов» (сочинение < 70 слов)

for (const year of [2026, 2027]) {
  const sk2 = year === 2027 ? 4 : 3, max = year === 2027 ? 8 : 7;
  test(`ОГЭ ${year}: границы 69/70 слов — менее 70 слов обнуляет и СК, и ГК/ФК`, () => {
    const raw = { ...FULL, SK2: sk2 };
    const lo = EC.applyRules("roge", raw, { words: 69, year, izlWords: 100 });
    assert.equal(lo.total, 0); assert.equal(lo.joint, 0, "ГК1–ГК4 и ФК1 тоже 0 (раньше сохранялись)");
    assert.ok(Object.values(lo.scores).every((v) => v === 0)); assert.match(lo.notes[0], /всем критериям/);
    const ok = EC.applyRules("roge", raw, { words: 70, year, izlWords: 100 });
    assert.equal(ok.total, max); assert.equal(ok.joint, 13);
    // без изложения (число слов неизвестно) правило 139 не применяется, а 70 слов работает
    assert.equal(EC.applyRules("roge", raw, { words: 70, year }).joint, 13);
    assert.equal(EC.applyRules("roge", raw, { words: 0, year }).joint, 0);
  });
  test(`ОГЭ ${year}: граница 139/140 слов в изложении и сочинении вместе; изложение пустое и непустое`, () => {
    const raw = { ...FULL, SK2: sk2 };
    // изложение пустое (0 слов): сочинение 139 слов — ГК/ФК = 0, СК остаются
    let r = EC.applyRules("roge", raw, { words: 139, year, izlWords: 0 });
    assert.equal(r.total, max, "СК не страдают"); assert.equal(r.joint, 0); assert.match(r.notes.join(" "), /меньше 70/);
    // v154.1: изложение короче 70 слов не засчитывается — ГК/ФК = 0, даже если вместе набирается 140 слов и больше
    r = EC.applyRules("roge", raw, { words: 140, year, izlWords: 0 }); assert.equal(r.joint, 0); assert.equal(r.total, max); assert.match(r.notes.join(" "), /меньше 70/);
    // изложение непустое: 70 + 69... → 139 (сочинение ровно 70 — не ноль по СК) и 140
    r = EC.applyRules("roge", raw, { words: 70, year, izlWords: 69 }); assert.equal(r.total, max); assert.equal(r.joint, 0);
    r = EC.applyRules("roge", raw, { words: 70, year, izlWords: 70 }); assert.equal(r.joint, 13);
    r = EC.applyRules("roge", raw, { words: 100, year, izlWords: 39 }); assert.equal(r.joint, 0, "изложение 39 слов");
    r = EC.applyRules("roge", raw, { words: 100, year, izlWords: 40 }); assert.equal(r.joint, 0, "v154.1: 100 + 40 = 140, но изложение короче 70");
    r = EC.applyRules("roge", raw, { words: 100, year, izlWords: 69 }); assert.equal(r.joint, 0, "изложение 69 слов");
    r = EC.applyRules("roge", raw, { words: 100, year, izlWords: 70 }); assert.equal(r.joint, 13, "изложение ровно 70 слов");
    // ГК не ставили вовсе — суммы нет
    assert.equal(EC.applyRules("roge", SK, { words: 100, year, izlWords: 10 }).joint, null);
  });
}

test("ОГЭ: «пересказ / не на тот вопрос» — по-прежнему 0 по СК1–СК4, грамотность остаётся", () => {
  const r = EC.applyRules("roge", FULL, { words: 120, offText: true, izlWords: 100 });
  assert.equal(r.total, 0); assert.equal(r.joint, 13);
});

test("ОГЭ: правила в наборах критериев и в подсказке ИИ", () => {
  for (const y of [2026, 2027]) {
    const S = EC.essaySet("roge", y); assert.equal(S.min, 70); assert.equal(S.jointMin, 140);
    assert.ok(S.rules.some((r) => /по всем критериям 0/.test(r)) && S.rules.some((r) => /139 слов/.test(r)));
    const p = rusEssayPrompt(S, { source: "", body: "x", words: 50, izlWords: null });
    assert.match(p, /поставь 0 везде/);
    assert.match(rusEssayPrompt(S, { source: "", body: "x", words: 100, izlWords: 30 }), /139 слов и меньше, поэтому/);
    assert.match(rusEssayPrompt(S, { source: "", body: "x", words: 100, izlWords: 40 }), /грамотность оценивается/);
    assert.match(rusEssayPrompt(S, { source: "", body: "x", words: 100 }), /неизвестно/);
  }
  assert.doesNotMatch(rusEssayPrompt(EC.ESSAY.rege, { source: "", body: "x", words: 10 }), /ГК1–ГК4, ФК1/, "ЕГЭ без ОГЭ-правил");
});

test("шкала ОГЭ по русскому выбирается по году: 2026 — 37, 2027 — 38; пороги отметок и условие по ГК1–ГК4", () => {
  assert.equal(MK.ROGE_SCALES[2026].max, 37); assert.equal(MK.ROGE_SCALES[2027].max, 38);
  for (const [y, m] of [[2026, 37], [2027, 38]]) {
    assert.equal(MK.rogeSpecFor(y).reduce((s, x) => s + x[1], 0), m, `спецификация ${y}`);
    assert.equal(EC.essaySet("roge", y).max + EC.essaySet("roge", y).jointMax + 6 + 11, m, `критерии ${y}`);
    for (const [p, mk] of [[14, 2], [15, 3], [25, 3], [26, 4], [32, 4], [33, 5], [m, 5]]) assert.equal(MK.rogeMark(p, null, y), mk, `${y}: ${p} → «${mk}»`);
    assert.equal(MK.rogeMark(30, 6, y), 4); assert.equal(MK.rogeMark(30, 5, y), 3);
    assert.equal(MK.rogeMark(35, 9, y), 5); assert.equal(MK.rogeMark(35, 8, y), 4); assert.equal(MK.rogeMark(35, 5, y), 3);
  }
  assert.equal(MK.rogeMark(33), 5, "по умолчанию — действующий год");
});

test("ЕГЭ №27: К1–К10 = 22 (6+4+12), порог 150 слов, К1 = 0 → К2 = К3 = 0, максимум по экзамену 50", () => {
  const S = EC.ESSAY.rege, sum = (g) => S.crit.filter((c) => c.group === g).reduce((a, c) => a + c.max, 0);
  assert.equal(S.crit.reduce((a, c) => a + c.max, 0), 22); assert.deepEqual([sum("Содержание"), sum("Речь"), sum("Грамотность")], [6, 4, 12]);
  assert.equal(S.min, 150); assert.equal(MK.MOCK_EXAMS.rege.max, 50);
  const full = { K1: 1, K2: 3, K3: 2, K4: 1, K5: 2, K6: 1, K7: 3, K8: 3, K9: 3, K10: 3 };
  assert.equal(EC.applyRules("rege", full, { words: 149 }).total, 0, "149 слов — 0 по всем критериям");
  assert.equal(EC.applyRules("rege", full, { words: 150 }).total, 22);
  const k0 = EC.applyRules("rege", { ...full, K1: 0 }, { words: 150 });
  assert.equal(k0.scores.K2, 0); assert.equal(k0.scores.K3, 0); assert.equal(k0.total, 22 - 1 - 3 - 2);
  assert.equal(MK.essayPoints({ "К1": 0, "К2": 3, "К3": 2, "К4": 1 }), 1, "в пробнике К1 = 0 тоже обнуляет К2–К3");
  const spec = MK.MOCK_EXAMS.rege.spec; assert.equal(spec.find((x) => x[0] === 27)[1], 22);
  assert.equal(spec.reduce((s, x) => s + x[1], 0), 50);
});

test("ЕГЭ №8 и №22: 2 балла за полное совпадение, 1 балл при ошибке на одной или двух позициях, иначе 0", () => {
  for (const n of [8, 22]) assert.equal(MK.MOCK_EXAMS.rege.spec.find((x) => x[0] === n)[1], 2);
  assert.deepEqual(MK.MOCK_EXAMS.rege.pos2, [8, 22]);
  const it = { answer: "35142" };
  for (const n of [8, 22]) {
    assert.equal(MK.autoPoints("rege", n, "35142", it), 2); assert.equal(MK.autoPoints("rege", n, "35 142", it), 2, "пробелы не мешают");
    assert.equal(MK.autoPoints("rege", n, "35172", it), 1, "одна позиция"); assert.equal(MK.autoPoints("rege", n, "31152", it), 1, "две позиции");
    assert.equal(MK.autoPoints("rege", n, "31524", it), 0, "три и больше"); assert.equal(MK.autoPoints("rege", n, "351", it), 0, "короче");
    assert.equal(MK.autoPoints("rege", n, "351423", it), 0, "длиннее"); assert.equal(MK.autoPoints("rege", n, "", it), 0);
  }
  // другой номер с краткого ответа — только 0/1
  assert.equal(MK.autoPoints("rege", 5, "35172", it), 0);
  assert.equal(MK.posPoints("35172", "35142 или 12345"), 1, "ответ с вариантами «или»");
  assert.equal(MK.posPoints("12345", "35142 или 12345"), 2);
});

test("итоговое собеседование по году: 2026 — 4 задания, 20 баллов; 2027 — 3 задания, 17 баллов; зачёт с 10", () => {
  assert.equal(OC.ORAL[2026].tasks.length, 4); assert.equal(OC.ORAL[2026].total, 20);
  assert.equal(OC.ORAL[2027].tasks.length, 3); assert.equal(OC.ORAL[2027].total, 17);
  for (const y of [2026, 2027]) {
    const crit = OC.oralCrit(y), full = Object.fromEntries(crit.map((c) => [c.id, c.max]));
    assert.equal(crit.reduce((a, c) => a + c.max, 0), OC.ORAL[y].total);
    assert.equal(OC.oralTotal(y, full).total, OC.ORAL[y].total); assert.equal(OC.oralTotal(y, full).max, OC.ORAL[y].total);
    // граница зачёта 9 / 10
    const take = (n) => { const r = {}; let left = n; for (const c of crit) { const v = Math.min(c.max, left); r[c.id] = v; left -= v; } return r; };
    assert.equal(OC.oralTotal(y, take(9)).passed, false, `${y}: 9 — незачёт`); assert.equal(OC.oralTotal(y, take(10)).passed, true, `${y}: 10 — зачёт`);
    // баллы сверх максимума обрезаются
    assert.equal(OC.oralTotal(y, Object.fromEntries(crit.map((c) => [c.id, 99]))).total, OC.ORAL[y].total);
  }
  assert.equal(OC.oralSet(2025), null); assert.equal(OC.oralTotal(2027, { R4: 1 }).scores.R4, undefined, "в 2027 нет Р4");
  assert.equal(OC.oralTotal(2026, { R4: 1 }).scores.R4, 1);
});
