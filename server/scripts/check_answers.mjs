// Целостность каталогов (математика, русский, информатика): у каждого задания есть текст и ответ,
// коды не повторяются, формулы $…$ разбираются KaTeX, а собственный ответ задания засчитывается
// проверкой его экзамена (ДЗ / пробник / «Решение с ИИ» — sameAnswer, баллы пробника — autoPoints).
// Запуск: cd server && node --disable-warning=ExperimentalWarning scripts/check_answers.mjs
import os from "node:os"; import path from "node:path"; import fs from "node:fs"; import { createRequire } from "node:module";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "anscheck-"));
const { sameAnswer } = await import("../src/hw.js");
const { PART1, isExam } = await import("../src/exams.js");
const { autoPoints: pointsFor } = await import("../src/mock.js");
let katex = null; for (const p of [process.env.KATEX, "katex", "/opt/npm-tools/node_modules/katex"]) { if (!p) continue; try { katex = createRequire(import.meta.url)(p); break; } catch {} }
const read = (f) => { try { return JSON.parse(fs.readFileSync(new URL("../src/bank/" + f, import.meta.url), "utf8")); } catch { return []; } };
const CAT = [...read("catalog.json"), ...read("rus-catalog.json"), ...read("inf-catalog.json")];
const bad = []; const flag = (id, msg, s = "") => bad.push(`${id}: ${msg}${s ? " — " + String(s).replace(/\n/g, " ⏎ ").slice(0, 160) : ""}`);
const ids = new Set(); let tex = 0;
const noCode = (s) => String(s || "").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
function texCheck(id, field, s) {
  if (!katex) return; const src = noCode(s);
  for (const m of src.matchAll(/\$\$([\s\S]+?)\$\$|(?<!\\)\$((?:\\\$|[^$])+?)\$/g)) { tex++;
    try { katex.renderToString(m[1] ?? m[2], { throwOnError: true, displayMode: !!m[1], strict: "ignore", output: "mathml" }); } catch (e) { flag(id, `KaTeX (${field}): ${String(e.message).slice(0, 90)}`, m[0]); } }
}
function one(id, exam, n, t, ordered) {
  if (typeof t.text !== "string" || !t.text.trim()) flag(id, "пустой текст");
  const open = !PART1(exam, n) || t.answer === "доказательство";
  if (!open && (typeof t.answer !== "string" || !t.answer.trim())) flag(id, "нет ответа");
  for (const f of ["text", "answer", "solution"]) texCheck(id, f, t[f]);
  if (open || !t.answer) return;
  for (const a of String(t.answer).split(/\s+или\s+/)) { // ученик пишет один из вариантов «A или B»
    if (!sameAnswer(a, t.answer, { exam, ordered })) flag(id, "собственный ответ не засчитывается sameAnswer", a + " ← " + t.answer);
    if (["ege", "rege", "iege"].includes(exam)) { const p = pointsFor(exam, n, a, { ...t, ordered }); if (!(p > 0)) flag(id, "пробник: собственный ответ даёт 0 баллов", a + " ← " + t.answer); }
  }
}
for (const it of CAT) {
  if (!it.id) { flag("?", "нет кода"); continue; } if (ids.has(it.id)) flag(it.id, "повтор кода"); ids.add(it.id);
  if (!isExam(it.exam)) flag(it.id, "неизвестный экзамен " + it.exam);
  if (it.block) it.block.tasks.forEach((tk, j) => one(`${it.id}#${j + 1}`, it.exam, tk.n || it.n + j, tk, false));
  else one(it.id, it.exam, it.n, it, !!it.ordered);
}
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
console.log(`Каталог: ${CAT.length} заданий, формул проверено: ${tex}${katex ? "" : " (KaTeX не найден — формулы не проверялись)"}`);
if (bad.length) { console.log(bad.slice(0, 300).join("\n")); console.log(`замечаний: ${bad.length}`); process.exit(1); }
console.log("замечаний нет");
