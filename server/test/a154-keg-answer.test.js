// v154: КЕГЭ №26/№27 — формы записи ответа «два числа в одной строке» и честные частичные баллы.
// Подтверждено (спецификация и демонстрационный вариант КИМ ЕГЭ-2027, [7, с. 7, 14]): №26 и №27 — по 2 первичных балла; в №27 «одна строка из двух чисел».
// v154.1: там же подтверждены 1 балл за одно верное число на своём месте и 1 балл за перестановку двух верных чисел (в v154 перестановка давала 0).
// Поэтому: оба верно и на местах = 2; перестановка = 1; одно верное на своём месте = 1.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "tutor-keg154-")), "t.db");
const { twoPoints, finalAnswers, INF_TWO_PARTIAL } = await import("../src/mock.js");

test("запись «двух чисел в одной строке»: разделители, пробелы, переносы, регистр «Ответ:»", () => {
  for (const s of ["12 34", "  12   34  ", "12\n34", "12\r\n34", "12\t34", "12;34", "12; 34", "12 ; 34", "12, 34", "12 ,34", "12 | 34", "Ответ: 12 34", "ОТВЕТ:12 34", "12 34.", "012 34"]) {
    const exp = s === "012 34" ? 1 : 2; // ведущий ноль — не то же число, как в КЕГЭ: первое число неверно, второе верно → 1 (оценка по месту)
    assert.equal(twoPoints(s, "12 34"), exp, JSON.stringify(s));
  }
});
test("отрицательные числа и разные знаки минуса", () => {
  assert.equal(twoPoints("-5 7", "-5 7"), 2);
  assert.equal(twoPoints("−5 7", "-5 7"), 2, "типографский минус U+2212");
  assert.equal(twoPoints("–5 7", "-5 7"), 2, "короткое тире U+2013");
  assert.equal(twoPoints("5 7", "-5 7"), 1, "минус потерян — первое число неверно, второе верно");
  assert.equal(twoPoints("-5;-7", "-5 -7"), 2);
});
test("запятая без пробела — десятичная запятая, а не разделитель (как на КЕГЭ)", () => {
  assert.equal(twoPoints("12,34", "12 34"), 0);
  assert.equal(twoPoints("12,5 7", "12,5 7"), 2, "десятичная запятая в ответе-ключе");
});
test("перестановка двух верных чисел — 1 балл (v154.1: спецификация и демоверсия ЕГЭ-2027 по информатике)", () => {
  assert.equal(twoPoints("34 12", "12 34"), 1);
  assert.equal(twoPoints("34;12", "12 34"), 1);
});
test("частичный балл: одно верное число на своём месте; лишнее и пустое", () => {
  assert.equal(twoPoints("12 99", "12 34"), 1); assert.equal(twoPoints("99 34", "12 34"), 1); assert.equal(twoPoints("12", "12 34"), 1);
  assert.equal(twoPoints("99 98", "12 34"), 0); assert.equal(twoPoints("12 34 56", "12 34"), 0); assert.equal(twoPoints("", "12 34"), 0);
  assert.equal(twoPoints("12 34 12 34", "12 34"), 0);
  assert.equal(twoPoints("12 12", "12 34"), 1, "одно и то же число дважды — только первое на месте");
});
test("флаг: частичные баллы подтверждены спецификацией 2027 (v154.1)", () => {
  assert.equal(INF_TWO_PARTIAL.confirmed, true); assert.equal(INF_TWO_PARTIAL.swap, 1); assert.equal(INF_TWO_PARTIAL.one, 1);
});
test("два поля бланка и одна строка дают один и тот же ответ", () => {
  const a = finalAnswers({ 27: "12", "27b": "34" }, [], "iege"), b = finalAnswers({ 27: "12 34" }, [], "iege");
  assert.equal(twoPoints(a[27], "12 34"), 2); assert.equal(twoPoints(b[27], "12 34"), 2);
});
test("старый формат с двумя файлами (4 числа в ключе): пары по строкам, без бонуса за перестановку", () => {
  assert.equal(twoPoints("1 2 3 4", "1 2 3 4"), 2); assert.equal(twoPoints("1 2 9 9", "1 2 3 4"), 1);
  assert.equal(twoPoints("3 4 1 2", "1 2 3 4"), 0, "пары в чужих строках не засчитываются");
});
