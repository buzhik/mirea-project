// v154.1: ОГЭ, русский язык — изложение короче 70 слов не засчитывается (МР ФИПИ ОГЭ-2026, с. 7 и 16)
import { test } from "node:test";
import assert from "node:assert/strict";
const EC = await import("../src/essay-criteria.js");
const FULL = { SK1: 1, SK2: 3, SK3: 2, SK4: 1, GK1: 3, GK2: 3, GK3: 3, GK4: 3, FK1: 1 };
test("изложение 69 слов: ГК1–ГК4 и ФК1 = 0 при любом объёме сочинения", () => {
  for (const w of [70, 140, 300]) {
    const r = EC.applyRules("roge", FULL, { words: w, year: 2026, izlWords: 69 });
    assert.equal(r.joint, 0, `сочинение ${w} слов`); assert.equal(r.total, 7, "СК1–СК4 считаются"); assert.match(r.notes.join(" "), /изложении меньше 70/);
  }
});
test("изложение 70 слов и сочинение 70 слов — оценивается всё", () => {
  const r = EC.applyRules("roge", FULL, { words: 70, year: 2026, izlWords: 70 }); assert.equal(r.joint, 13); assert.equal(r.total, 7); assert.deepEqual(r.notes, []);
});
test("число слов изложения не указано: правило про изложение не применяется", () => {
  assert.equal(EC.applyRules("roge", FULL, { words: 100, year: 2026 }).joint, 13);
  assert.equal(EC.applyRules("roge", FULL, { words: 100, year: 2026, izlWords: "" }).joint, 13);
});
test("сочинение короче 70 слов по-прежнему обнуляет всё, и для 2027 года тоже", () => {
  for (const year of [2026, 2027]) { const r = EC.applyRules("roge", FULL, { words: 69, year, izlWords: 200 }); assert.equal(r.total, 0); assert.equal(r.joint, 0); }
  const r = EC.applyRules("roge", { ...FULL, SK2: 4 }, { words: 100, year: 2027, izlWords: 69 }); assert.equal(r.joint, 0); assert.equal(r.total, 8);
});
test("ЕГЭ: правило про изложение не затрагивает сочинение ЕГЭ", () => {
  const raw = { K1: 1, K2: 1, K3: 1, K4: 1, K5: 1, K6: 1, K7: 1, K8: 1, K9: 1, K10: 1 };
  const r = EC.applyRules("rege", raw, { words: 200, izlWords: 10 }); assert.ok(r.total > 0);
});
