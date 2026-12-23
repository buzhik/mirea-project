// v152: точная проверка ответов — без допуска 1e-6, с ведущими нулями в информатике и длинными числами
import test from "node:test"; import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-ans152-"));
const { sameAnswer } = await import("../src/hw.js");
const { sameInf, canonNum } = await import("../src/exams.js");
const { twoPoints } = await import("../src/mock.js");
const { bankAll, EXAMS } = await import("../src/bank/index.js");

test("лишняя или неверная последняя цифра не засчитывается (причина 1)", () => {
  assert.equal(sameAnswer("17,18751", "17,1875"), false); assert.equal(sameAnswer("3000001", "3000000"), false);
  assert.equal(sameAnswer("0,333334", "0,333333"), false); assert.equal(sameAnswer("1300001", "1300 тыс. рублей"), false);
});
test("верные ответы в другой записи по-прежнему засчитываются", () => {
  for (const [a, b] of [["17,1875", "17,1875"], ["17.18750", "17,1875"], ["0,25", "1/4"], ["−3", "-3"], ["+5", "5"], ["007", "7"], ["-0", "0"],
    ["1300", "1300 тыс. рублей"], ["1300000", "1300 тыс. рублей"], ["2550", "2,55 тыс. руб."], ["2,55", "2,55 тыс. руб."], ["7", "7 лет"], ["12,5", "12,5%"],
    ["Ответ: 2,5", "2.5"], ["-1;3", "3;-1"], ["$\\dfrac{1}{4}$", "0,25"], ["256", "256 или 13"]])
    assert.equal(sameAnswer(a, b), true, `${a} = ${b}`);
});
test("информатика: ведущие нули важны (причина 2), длинные числа — точно (причина 3)", () => {
  assert.equal(sameInf("0", "00"), false); assert.equal(sameInf("00", "00"), true); assert.equal(sameInf("110", "0110"), false); assert.equal(sameInf("0110", "0110"), true);
  assert.equal(sameInf("12345678901234567", "12345678901234568"), false); assert.equal(sameInf("12345678901234568", "12345678901234568"), true);
  assert.equal(sameInf("3,50", "3.5"), true); assert.equal(sameInf("12,34", "12 34"), true);
  assert.equal(twoPoints("100000000000000001 5", "100000000000000000 5"), 1); assert.equal(twoPoints("0 5", "00 5"), 1);
  assert.equal(canonNum("007,50"), "7.5"); assert.equal(canonNum("-0"), "0");
});
test("весь банк: свой ключ засчитывается, ключ с лишней цифрой — нет", () => {
  let n = 0, bad = [];
  const subjExam = { rege: "rege", roge: "roge", iege: "iege", ioge: "ioge" };
  for (const ex of Object.keys(EXAMS)) for (let k = 1; k <= EXAMS[ex]; k++) for (const t of bankAll(ex, k)) {
    const ans = String(t.answer ?? ""); if (!/^-?\d+(?:[.,]\d+)?$/.test(ans.trim())) continue; n++;
    const opts = subjExam[ex] ? { exam: ex } : undefined;
    if (!sameAnswer(ans, ans, opts)) bad.push(`${t.id}: свой ключ ${ans} не засчитан`);
    const wrong = /[.,]/.test(ans) ? ans + "1" : ans.slice(0, -1) + ((+ans.slice(-1) + 1) % 10);
    if (sameAnswer(wrong, ans, opts)) bad.push(`${t.id}: ${wrong} засчитан при ключе ${ans}`);
    if (/^0\d/.test(ans.trim()) && sameAnswer(String(+ans) , ans, opts)) bad.push(`${t.id}: ${+ans} засчитан при ключе ${ans}`);
  }
  assert.ok(n > 1000, `проверено ${n}`); assert.deepEqual(bad.slice(0, 10), []);
});
