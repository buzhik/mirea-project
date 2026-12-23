// Проверка банка заданий: тексты, ответы, решения и рисунки всех шаблонов.
// Запуск: cd server && node --disable-warning=ExperimentalWarning scripts/check_bank.mjs [число прогонов на шаблон, по умолчанию 200]
import os from "node:os"; import path from "node:path"; import fs from "node:fs";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "bankcheck-")); // чтобы проверка не трогала рабочую базу
const N = +(process.argv[2] || 200);
await import("../src/bank/index.js");
const { EGE } = await import("../src/bank/ege.js"); const { OGE, OGE_BLOCK } = await import("../src/bank/oge.js");
const bad = new Map(); const flag = (k, msg, s = "") => { const kk = `${k}: ${msg}`; if (!bad.has(kk)) bad.set(kk, String(s).replace(/\n/g, " ⏎ ").slice(0, 200)); };
const RX = [
  [/undefined|NaN|Infinity|\bnull\b|\[object/, "мусор в строке"], [/\d\{,\}\d{7,}|\d,\d{7,}/, "длинная десятичная дробь"], // v102: точные значения вроде 0,000324 (6 знаков) — допустимы,
  [/[+\-]0(?![{,.\d])/, "«+0» в условии", "text"], [/(?<![\d{,._\\a-zA-Z}])-?1(x|y|t|q|v)(?![a-zA-Z])/, "коэффициент 1 перед переменной"],
  [/\+\s*-|-\s*-|-\s*\+|\+\s*\+/, "два знака подряд"], [/\\cdot\s*-/, "умножение на отрицательное без скобок"],
  [/(?<![a-zA-Z'])\(x\)|x\+0\b(?!\{)/, "лишние скобки (x)"], [/(?<!\\)\$\$/, "пустая формула"], [/ {2,}/, "двойной пробел"], [/ [.,;:]/, "пробел перед знаком"],
];
const SHORT = { ege: (n) => n <= 12, oge: (n) => n <= 19, base: () => true, hidden: () => false }; // v102: в ЕГЭ базе все 21 номер — краткий ответ
const ECON = /^\d[\d ]*(,\d{1,4})?( тыс\. рублей| млн рублей| рублей| лет|%)?$/; // №13: число, при необходимости с единицами
const toJS = (s) => s.replace(/\^/g, "**").replace(/log\(([^,]+),/g, "LOG($1,").replace(/sqrt/g, "Math.sqrt").replace(/\b(sin|cos)\(/g, "Math.$1(").replace(/\bpi\b/g, "Math.PI");
const LOG = (a, x) => Math.log(x) / Math.log(a);
// v99: функции графиков разбираем тем же парсером, что и сайт (mkFn из tutor.html), — иначе «-x^2» ломает new Function
const MK = (() => { try { const src = fs.readFileSync(new URL("../../src/tutor.html", import.meta.url), "utf8"); const a = src.indexOf("function mkFn("); let d = 0, i = src.indexOf("{", a); for (; i < src.length; i++) { if (src[i] === "{") d++; else if (src[i] === "}" && --d === 0) break; } return new Function(src.slice(a, i + 1) + "\nreturn mkFn;")(); } catch (e) { return null; } })();
const fn = (s) => { if (MK) { try { return MK(s); } catch (e) {} } const f = new Function("x", "LOG", "return " + toJS(s)); return (x) => f(x, LOG); };
function check(k, tk, ex, n) {
  const fipi = false; // v91: у всех задач ФИПИ есть решения — проверяются как все
  for (const [field, s] of [["text", tk.text], ["solution", tk.solution], ["answer", tk.answer]]) {
    if (fipi && field === "solution") continue;
    if (typeof s !== "string" || !s.length) { flag(k, "пустое поле " + field); continue; }
    for (const [re, msg, only] of RX) if ((!only || only === field) && re.test(s)) flag(k, `${msg} (${field})`, s.slice(Math.max(0, s.search(re) - 50), s.search(re) + 50));
    if (((s.match(/(?<!\\)\$/g) || []).length) % 2) flag(k, `непарный $ (${field})`, s);
  }
  if (SHORT[ex](n)) { const digitsOk = ex === "oge" && ([11, 19].includes(n) || n <= 5);
    const one = (a) => /^-?\d+(,\d{1,4})?$/.test(a) || ((digitsOk || ex === "base") && /^\d+$/.test(a));
    if (!String(tk.answer).split(/ или /).every(one)) flag(k, "ответ части 1 не число (или больше 4 знаков после запятой)", tk.answer); }
  if (ex === "ege" && n === 16 && !ECON.test(tk.answer)) flag(k, "ответ №16 не число с единицами", tk.answer); // v149: экономическая задача — №16
  if (!fipi && !tk.solution.trim().endsWith("Ответ: " + tk.answer)) flag(k, "решение не заканчивается ответом", tk.solution.slice(-80));
  for (const f of Array.isArray(tk.fig) ? tk.fig : tk.fig ? [tk.fig] : []) {
    if (/NaN|null|Infinity/.test(JSON.stringify(f))) flag(k, "NaN в рисунке");
    if (f.type === "graph") { const fs2 = (f.fns || []).map((q) => fn(q.f));
      for (const p of f.points || []) { if (!(p.x >= f.x[0] && p.x <= f.x[1] && p.y >= f.y[0] && p.y <= f.y[1])) flag(k, `точка (${p.x};${p.y}) вне окна рисунка`, tk.text);
        if (fs2.length && !(p.y === 0 && /^x/.test(p.label || "")) && !fs2.some((g) => Math.abs(g(p.x) - p.y) < 1e-6)) flag(k, `точка (${p.x};${p.y}) не лежит на графике`, tk.text); }
      const m = tk.text.match(/Найдите \$f\((-?\d+)\)\$/);
      if (m && fs2.length) { const x = +m[1]; const i = f.fns.findIndex((q) => (q.from ?? -1e9) <= x && x <= (q.to ?? 1e9)); const y = fs2[i < 0 ? 0 : i](x); if (Math.abs(y - Number(tk.answer.replace(",", "."))) > 1e-6) flag(k, `ответ не совпадает с графиком: f(${x})=${y}`, tk.text); } }
    if (f.type === "cells") for (const pl of f.polys || []) for (const p of pl) if (p[0] < 0 || p[0] > f.w || p[1] < 0 || p[1] > f.h) flag(k, "вершина вне клетчатого поля");
  }
  if (ex === "ege" && n === 11 && (!tk.fig || /производн|максимума|минимума/.test(tk.text))) flag(k, "№11 должен быть задачей по графику без производной", tk.text);
  if (ex === "ege" && n === 12 && (tk.fig || !/наибольшее значение|наименьшее значение|точку максимума|точку минимума/.test(tk.text))) flag(k, "№12 — наибольшее/наименьшее значение или точка экстремума по формуле", tk.text);
  if (ex === "ege" && n === 8 && !tk.fig) flag(k, "№8 — только задания по графику", tk.text);
  if (((ex === "ege" && [1, 3].includes(n)) || (ex === "oge" && [15, 16, 17, 18].includes(n))) && !tk.fig) flag(k, "нет рисунка", tk.text);
}
let total = 0, tplChecks = 0, tplCount = 0;
for (const [ex, B] of [["ege", EGE], ["oge", OGE]]) for (const n in B) B[n].forEach((g, gi) => { const k = `${ex.toUpperCase()} №${n} тип ${gi}`; tplCount++;
  for (let i = 0; i < N; i++) { let tk; try { tk = g(); } catch (e) { flag(k, "ошибка " + e.message); break; } total++; check(k, tk, ex, +n); } });
for (let i = 0; i < N; i++) { const b = OGE_BLOCK(); b.tasks.forEach((tk, j) => { total++; check("ОГЭ блок №" + (j + 1), { ...tk, fig: b.fig }, "oge", j + 1); }); }
// каталог (то, что видят пользователи в «Банке заданий»): каждое задание по тем же правилам
tplChecks = total; // v154: дальше считаются проверки заданий каталога
// v154: BANK_CATALOG_DIR — проверить каталог из другого каталога (так конвейер build_catalog_all.mjs проверяет сборку из временной папки)
const CAT = JSON.parse(fs.readFileSync(process.env.BANK_CATALOG_DIR ? path.join(process.env.BANK_CATALOG_DIR, "catalog.json") : new URL("../src/bank/catalog.json", import.meta.url), "utf8")); const ids = new Set();
for (const it of CAT) { if (ids.has(it.id)) flag("каталог " + it.id, "повтор кода задания"); ids.add(it.id);
  if (it.block) it.block.tasks.forEach((tk, j) => { total++; check(`каталог ${it.id}`, { ...tk, fig: it.block.fig }, "oge", j + 1); });
  else if (it.hidden && it.exam === "ege") { total++; check(`каталог скрытое ${it.id}`, it, "hidden", it.n); } // v149: бывшие №6 и №17 — вне экзамена, проверяем только оформление
  else { total++; check(`каталог ${it.exam.toUpperCase()} №${it.n} (${it.id})`, it, it.exam, it.n); } }
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
// v154: две единицы счёта, обе подписаны (определения — src/bank/units.js): ЗАПИСЬ — строка каталога (блок ОГЭ №1–5 = 1 запись), ЗАДАНИЕ — то, что решает ученик (блок = 5 заданий).
const { unitsOf, bankUnits, unitsReport, fmtN } = await import("../src/bank/units.js");
const UM = unitsOf(CAT), UA = bankUnits(process.env.BANK_CATALOG_DIR ? process.env.BANK_CATALOG_DIR : undefined);
const units = `Единицы счёта (проверяется математика — catalog.json; подписи: запись ≠ задание):
  записей каталога:        ${fmtN(UM.records)} (видимых ${fmtN(UM.recordsVisible)}, скрытых ${UM.hidden}; блок ОГЭ №1–5 = 1 запись, блоков ${UM.blocks})
  заданий с учётом блоков: ${fmtN(UM.tasksAll)} (видимых ${fmtN(UM.tasksVisible)}; блок = 5 заданий)
  проверок за этот прогон: ${fmtN(total)} = шаблонных ${fmtN(tplChecks)} (${tplCount} шаблонов × ${N} + ${N} блоков ОГЭ №1–5 × 5 заданий) + заданий каталога ${fmtN(total - tplChecks)} (скрытые проверяются тоже)
Весь каталог (три предмета):
${unitsReport(UA)}`;
if (bad.size) { console.log([...bad].map(([k, v]) => `✗ ${k}\n    ${v}`).join("\n")); console.log(`\nПроверено ${total} заданий, замечаний: ${bad.size}`); console.log(units); process.exit(1); }
console.log(`Проверено ${total} заданий — замечаний нет`);
console.log(units);
