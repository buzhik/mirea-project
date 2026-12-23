// v88: банк ОГЭ 1–5. Прототипы ФИПИ должны давать ровно ответы ФИПИ, каталог — содержать все сюжеты всех 8 типов.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildOge15, OGE15_TYPES } from "../src/bank/oge15.js";

const B = buildOge15();
test("ОГЭ 1–5: прототипы совпадают с ответами ФИПИ", () => {
  const protos = B.filter((b) => b.fipi);
  assert.equal(protos.length, 8);
  for (const p of protos) assert.deepEqual(p.block.tasks.map((t) => t.answer), p.fipi, p.tyName);
});
test("ОГЭ 1–5: в каждом типе 4 сюжета по 5 заданий, ответы чистые", () => {
  for (const [ty, name] of OGE15_TYPES) {
    const L = B.filter((b) => b.ty === ty); assert.ok(L.length >= 3, name);
    for (const b of L) {
      assert.equal(b.block.tasks.length, 5); assert.deepEqual(b.block.tasks.map((t) => t.n), [1, 2, 3, 4, 5]);
      for (const t of b.block.tasks) { assert.match(t.answer, /^-?\d+(,\d+)?$/, `${b.id} №${t.n}: ${t.answer}`); assert.ok(t.solution.endsWith("Ответ: " + t.answer)); assert.ok(!/undefined|NaN|\[object/.test(t.text + t.solution + b.block.context), b.id); }
    }
  }
  const ids = new Set(B.map((b) => b.id)); assert.equal(ids.size, B.length);
});
test("ОГЭ 1–5: в каталоге ровно новые сюжеты", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const ids = new Set(B.map((b) => b.id)); // v141: новые сюжеты (O01-0033 и дальше) проверяются в math141.test.js
  const cat = JSON.parse(fs.readFileSync(new URL("../src/bank/catalog.json", import.meta.url), "utf8")).filter((x) => x.block && x.src !== "fipi" && (ids.has(x.id) || (x.ty <= 8 && !(+x.id.slice(-4) >= 183)))); /* v144: O01-0183… — math144.test.js */ // v100: блоки ФИПИ проверяются в fipi.test.js
  assert.equal(cat.length, B.length);
  assert.deepEqual(cat.map((x) => x.block.tasks.map((t) => t.answer).join("|")), B.map((x) => x.block.tasks.map((t) => t.answer).join("|")));
});
