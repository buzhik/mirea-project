// v154: правки по итогам проверки — повтор распознавания не теряет годный ответ; урок из двух частей разворачивает {"lesson":…}; fixPrinted не меняет экзамен ЕГЭ
import test from "node:test"; import assert from "node:assert/strict";
import { fixPrinted } from "../src/solve.js";
test("fixPrinted не трогает ЕГЭ (старый номер из проекта на 20 заданий)", () => {
  const M = { nums: [{ exam: "oge", n: 16, score: 0.3 }, { exam: "ege", n: 15, score: 0.9 }] };
  const d = { math: true, level: "ege", n: 15, grade: 11 };
  assert.deepEqual(fixPrinted(d, 16, M), d);
});
test("fixPrinted: ОГЭ №25, модель сказала №16 — берём номер с фото", () => {
  const M = { nums: [{ exam: "oge", n: 16, score: 0.77 }, { exam: "oge", n: 25, score: 0.77 }] };
  const r = fixPrinted({ math: true, level: "oge", n: 16, grade: 9 }, 25, M);
  assert.equal(r.n, 25); assert.equal(r.level, "oge");
});
