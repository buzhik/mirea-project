// v145: «Математика: вторая часть» — ЕГЭ №14 (полный отбор корней у оригиналов), новые задания ЕГЭ №17–20 и базы №3, 18, 19, 20;
// таблица КБМ ОСАГО (ОГЭ №1–5) сверена с заданиями ФИПИ.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-m145-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", TASKS_SOURCE: "bank" });
const B = await import("../src/bank/index.js");
const { ORIG14 } = await import("../src/bank/f14.js");
const { KBM, KBM_NEXT } = await import("../scripts/v144/blocks.mjs");
const CAT = JSON.parse(fs.readFileSync(new URL("../src/bank/catalog.json", import.meta.url), "utf8"));
const vis = (e, n) => CAT.filter((x) => x.exam === e && x.n === n && !x.hidden);
// v149: номера ЕГЭ — по структуре ФИПИ 2027 (19 заданий): бывшие №18–20 — теперь №17–19 (коды E17-…, E18-…, E19-…); бывший №17 в экзамен не входит
const PLAN = [["ege", 17, 201, 150, 350], ["ege", 18, 251, 100, 350], ["ege", 19, 201, 150, 350], ["base", 3, 1, 75, 300], ["base", 18, 1, 77, 300], ["base", 19, 1, 63, 300], ["base", 20, 21, 123, 300]];

test("v145: объёмы номеров и новые коды", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  for (const [e, n, start, count, min] of PLAN) {
    const L = vis(e, n); assert.ok(L.length >= min, `${e} №${n}: ${L.length}`);
    const pre = `${e === "base" ? "B" : "E"}${String(n).padStart(2, "0")}-`;
    for (let i = 0; i < count; i++) { const id = pre + String(start + i).padStart(4, "0"), x = CAT.find((y) => y.id === id); assert.ok(x && x.exam === e && x.n === n, id); }
    assert.equal(new Set(L.map((x) => x.id)).size, L.length);
    assert.equal(B.bankList(e, n, { per: 1 }).total, L.length, `${e} №${n} в банке`);
  }
});

test("v145: новые задания — условие, ответ, полное решение, рисунки", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  for (const [e, n, start, count] of PLAN) {
    const pre = `${e === "base" ? "B" : "E"}${String(n).padStart(2, "0")}-`, L = CAT.filter((x) => x.id.startsWith(pre) && /^\d{4}$/.test(x.id.slice(4)) && +x.id.slice(4) >= start && +x.id.slice(4) < start + count);
    assert.equal(L.length, count, `${e} №${n}`);
    const keys = new Set(L.map((x) => x.text + JSON.stringify(x.fig || ""))); assert.equal(keys.size, L.length, `${e} №${n}: повторы`);
    for (const x of L) {
      assert.ok(x.solution.endsWith("Ответ: " + x.answer), x.id);
      assert.ok(!/undefined|NaN|\[object|Infinity|null/.test(x.text + x.solution + x.answer + JSON.stringify(x.fig || "")), x.id);
      if (e === "ege") { assert.ok(x.solution.split("\n").length >= 3 && x.solution.length > 250, `${x.id}: решение`); assert.match(x.text, n === 18 ? /Найдите все значения \$a\$/ : /а\)[\s\S]*б\)/, x.id); }
      if (e === "base") assert.match(x.answer, n === 19 ? /^\d+( или \d+)*$/ : n === 18 ? /^[1-4]{4}$/ : /^-?\d+(,\d+)?$/, x.id);
    }
    if ((e === "ege" && n === 17) || (e === "base" && n === 3)) assert.ok(L.every((x) => x.fig && x.fig.type === (n === 17 ? "plane" : x.fig.type)), `${e} №${n}: рисунки`);
    if (e === "ege" && n === 19) assert.ok(L.every((x) => /^а\) (да|нет); б\) (да|нет); в\) \d+$/.test(x.answer)), "формат ответа №19");
  }
});

test("v145: ЕГЭ №13 (бывший №14) — у всех заданий отбор корней расписан", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const L = vis("ege", 13); assert.equal(L.filter((x) => /по каждой серии через неравенство/.test(x.solution)).length, 0);
  const byText = new Map(L.map((x) => [x.text, x])); let n = 0;
  for (const o of ORIG14) { const x = byText.get(o.text); if (!x || !/Отберём корни/.test(o.solution)) continue; n++; assert.equal(x.solution, o.solution, x.id); assert.match(x.solution, /Серия \$x=/, x.id); }
  assert.equal(n, 42);
});

test("v145: вторая часть ЕГЭ (№13–19) — у каждого задания полное решение, у стереометрии и планиметрии — чертёж", () => {
  for (let n = 13; n <= 19; n++) for (const x of vis("ege", n)) {
    assert.ok(x.solution.length >= 120 && /Ответ/.test(x.solution), x.id);
    if (/(^|\n)\s*б\)/.test(x.text)) assert.ok(/б\)/.test(x.solution), x.id);
    if (n === 14 || n === 17) assert.ok(x.fig, x.id);
  }
});

test("v145: ОСАГО — таблица КБМ и переходы между классами как в заданиях ФИПИ", () => {
  const want = { М: [2.45, "0", "М", "М", "М", "М"], 0: [2.3, "1", "М", "М", "М", "М"], 1: [1.55, "2", "М", "М", "М", "М"], 2: [1.4, "3", "1", "М", "М", "М"], 3: [1, "4", "1", "М", "М", "М"],
    4: [0.95, "5", "2", "1", "М", "М"], 5: [0.9, "6", "3", "1", "М", "М"], 6: [0.85, "7", "4", "2", "М", "М"], 7: [0.8, "8", "4", "2", "М", "М"], 8: [0.75, "9", "5", "2", "М", "М"],
    9: [0.7, "10", "5", "2", "1", "М"], 10: [0.65, "11", "6", "3", "1", "М"], 11: [0.6, "12", "6", "3", "1", "М"], 12: [0.55, "13", "6", "3", "1", "М"], 13: [0.5, "13", "7", "3", "1", "М"] };
  for (const [c, [k, ...next]] of Object.entries(want)) { assert.equal(KBM[c], k, c); assert.deepEqual(KBM_NEXT[c], next, c); }
});
