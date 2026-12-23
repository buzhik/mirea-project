// v90: банк ФИПИ ОГЭ в каталоге — задачи ФИПИ на месте, с ответами, без мусора разбора PDF.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const CAT = JSON.parse(fs.readFileSync(new URL("../src/bank/catalog.json", import.meta.url), "utf8"));
// v100: блоки №1–5 разворачиваем в задания (у блока ответы и решения — внутри tasks)
const flat = (L) => L.flatMap((x) => (x.block ? x.block.tasks.map((t, i) => ({ ...t, id: x.id + "#" + i, ty: x.ty, tyName: x.tyName, src: x.src })) : [x]));
const F = flat(CAT.filter((x) => x.src === "fipi"));
test("ФИПИ ОГЭ: задачи загружены по номерам, у каждой ответ и тип", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  assert.ok(F.length >= 2000, "задач ФИПИ: " + F.length);
  for (const n of [6, 8, 9, 10, 12, 13, 14, 19, 20, 21, 22, 23, 25]) assert.ok(F.some((x) => x.n === n), "нет №" + n);
  for (const x of F) {
    assert.ok(x.answer && x.answer.trim(), x.id + ": нет ответа");
    assert.ok(Number.isInteger(x.ty) && x.ty > 0 && x.tyName, x.id + ": нет типа");
    for (const s of [x.text, x.answer]) assert.ok(!/[\u0001\u0002\ufe00-\ufe0f⎧⎨⎩⃒]|\$\$/.test(s), x.id + ": мусор разбора: " + s.slice(0, 80));
    assert.equal((x.text.match(/(?<!\\)\$/g) || []).length % 2, 0, x.id + ": непарный $");
    if (x.exam === "oge" && x.n === 19) assert.match(x.answer, /^\d+$/, x.id);
  }
});
test("ФИПИ ОГЭ: в номере задачи ФИПИ идут первыми", () => {
  for (const n of [6, 20, 25]) { const L = CAT.filter((x) => x.exam === "oge" && x.n === n); assert.equal(L[0].src, "fipi", "№" + n); }
});
test("ФИПИ ОГЭ (v91): у каждой задачи пошаговое решение, оно заканчивается ответом", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  for (const x of F) {
    assert.ok(x.solution && x.solution.split("\n").length >= 2, x.id + ": нет решения");
    assert.ok(x.solution.trim().endsWith("Ответ: " + x.answer), x.id + ": решение не заканчивается ответом");
  }
  // ответы, сверенные вручную с PDF: ключ ФИПИ 20.19.6/20.19.8 перепутан, 25.3.4 = 66
  const A = Object.fromEntries(CAT.map((x) => [x.id, x.answer]));
  assert.equal(A["O25-F3.4"], "66"); assert.match(A["O20-F19.6"], /-5; -4/); assert.match(A["O20-F19.8"], /-4; -3/);
});
test("v92: банк отдаёт тип задания (для аналогов на доске) и ищет по номеру ФИПИ", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const { bankList } = await import("../src/bank/index.js");
  const r = bankList("oge", 20, { ty: "1", per: 50 });
  assert.ok(r.items.length >= 5 && r.items.every((x) => String(x.ty) === "1"), "аналоги одного типа");
  assert.equal(bankList("oge", 20, { q: "O20-F19.6" }).items[0].id, "O20-F19.6");
  assert.ok(bankList("oge", 20, { q: "o20-f19" }).items.every((x) => x.id.startsWith("O20-F19")));
});
