// v154.1: №26 и №27 ЕГЭ по информатике — два верных числа в другом порядке дают 1 балл
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-a154-1-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log" });
const { twoPoints, INF_TWO_PARTIAL } = await import("../src/mock.js");

test("перестановка: оба числа верны, порядок другой — 1 балл", () => {
  assert.equal(twoPoints("34 12", "12 34"), 1);
  assert.equal(twoPoints("34;12", "12 34"), 1);
  assert.equal(twoPoints("-7 5", "5 -7"), 1);
  assert.equal(twoPoints("12,5 7", "7 12,5"), 1);
});
test("перестановка не перебивает остальные случаи", () => {
  assert.equal(twoPoints("12 34", "12 34"), 2, "на своих местах — 2");
  assert.equal(twoPoints("12 99", "12 34"), 1, "одно верное — 1");
  assert.equal(twoPoints("34 99", "12 34"), 0, "верное число не на своём месте и второе неверно — 0");
  assert.equal(twoPoints("34 12 5", "12 34"), 0, "лишнее число — 0");
  assert.equal(twoPoints("12 12", "12 12"), 2);
  assert.equal(twoPoints("34 34", "12 34"), 1, "число дважды: на своём месте только второе");
});
test("формат из четырёх чисел (старый №27): перестановка пар не засчитывается", () => {
  assert.equal(twoPoints("3 4 1 2", "1 2 3 4"), 0);
  assert.equal(twoPoints("1 2 3 4", "1 2 3 4"), 2);
});
test("флаги INF_TWO_PARTIAL", () => { assert.equal(INF_TWO_PARTIAL.swap, 1); assert.equal(INF_TWO_PARTIAL.one, 1); assert.equal(INF_TWO_PARTIAL.max, 2); });
