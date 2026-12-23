// Скорость sameAnswer: каждое автоматически проверяемое задание каталога сравнивается со своим ключом 5 раз; 7 прогонов, медиана.
// Запуск: cd server && node --disable-warning=ExperimentalWarning scripts/bench_same_answer.mjs
import os from "node:os"; import path from "node:path"; import fs from "node:fs";
const SRV = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "bench-"));
const { sameAnswer } = await import(SRV + "/src/hw.js"); const { PART1 } = await import(SRV + "/src/exams.js");
const read = (f) => JSON.parse(fs.readFileSync(SRV + "/src/bank/" + f, "utf8"));
const items = [];
for (const it of [...read("catalog.json"), ...read("rus-catalog.json"), ...read("inf-catalog.json")])
  for (const t of it.block ? it.block.tasks.map((t, j) => ({ ...t, exam: it.exam, n: t.n || it.n + j })) : [it]) {
    const a = String(t.answer || "").trim(); if (a && a !== "доказательство" && PART1(t.exam, t.n)) items.push([a.split(/\s+или\s+/)[0], a, { exam: t.exam, ordered: !!t.ordered }]); }
const runs = [];
for (let r = 0; r < 8; r++) { const t0 = process.hrtime.bigint(); let ok = 0;
  for (let k = 0; k < 5; k++) for (const [m, a, o] of items) if (sameAnswer(m, a, o)) ok++;
  const us = Number(process.hrtime.bigint() - t0) / 1e3 / (items.length * 5); if (r) runs.push(us); } // первый прогон — прогрев
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
runs.sort((a, b) => a - b); const f = (x) => x.toFixed(2).replace(".", ",");
console.log(`заданий: ${items.length}, вызовов за прогон: ${items.length * 5}, прогонов: ${runs.length}; мкс на вызов: медиана ${f(runs[3])}, мин ${f(runs[0])}, макс ${f(runs[6])}; ${os.cpus()[0].model}`);
