// v152.3: все скрипты проверки одной командой; результаты — в отдельную папку server/checks/
//   cd server && node --disable-warning=ExperimentalWarning scripts/run_checks.mjs [имя …]
// Каждый скрипт запускается с OUT_DIR=server/checks (туда, например, check_wrong_answers.mjs пишет wrong_answers.json),
// его вывод сохраняется в checks/<имя>.txt, общий итог — в checks/summary.txt. Нейросеть не вызывается.
// Папку можно поменять: OUT_DIR=/путь node scripts/run_checks.mjs
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const SRV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), ROOT = path.resolve(SRV, "..");
const OUT = path.resolve(process.env.OUT_DIR || path.join(SRV, "checks")); fs.mkdirSync(OUT, { recursive: true });
// публичная версия: исходников content/rus в репозитории нет — проверка check_rus_tasks выполняется только там, где они есть
const rusDir = path.join(ROOT, "content/rus/tasks"), rusFiles = fs.existsSync(rusDir) ? fs.readdirSync(rusDir).filter((f) => f.endsWith(".json")).map((f) => path.join(rusDir, f)) : [];
const CHECKS = [
  ["check_bank", ["scripts/check_bank.mjs"], /замечаний нет/],
  ["check_answers", ["scripts/check_answers.mjs"], /замечаний нет/],
  ["check_wrong_answers", ["scripts/check_wrong_answers.mjs"], /засчитано по ошибке: 0 .*отказано по ошибке: 0 /],
  ["bench_same_answer", ["scripts/bench_same_answer.mjs"], /мкс на вызов/],
  ...(rusFiles.length ? [["check_rus_tasks", [path.join(ROOT, "scripts/check_rus_tasks.mjs"), ...rusFiles], /ошибок: 0/]] : []),
];
const only = process.argv.slice(2), sum = [`Проверки Scorly — ${new Date().toLocaleString("ru-RU")} · папка ${OUT}`];
let bad = 0;
for (const [name, args, okRx] of CHECKS) {
  if (only.length && !only.includes(name)) continue;
  const t0 = Date.now(); process.stdout.write(`${name} … `);
  const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", ...args], { cwd: SRV, env: { ...process.env, OUT_DIR: OUT }, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const out = (r.stdout || "") + (r.stderr ? "\n" + r.stderr : "");
  fs.writeFileSync(path.join(OUT, name + ".txt"), out);
  const ok = r.status === 0 && okRx.test(out), last = out.trim().split("\n").filter((l) => /\S/.test(l) && !/^\s{2}/.test(l)).slice(-1)[0] || "";
  const line = `${ok ? "OK      " : "ПРОБЛЕМА"} ${name} (${((Date.now() - t0) / 1000).toFixed(0)} с): ${name === "check_wrong_answers" || name === "bench_same_answer" ? out.split("\n")[0] : last}`;
  if (!ok) bad++; console.log(ok ? "OK" : "ПРОБЛЕМА — см. " + path.join(OUT, name + ".txt")); sum.push(line);
}
fs.writeFileSync(path.join(OUT, "summary.txt"), sum.join("\n") + "\n");
console.log(`\n${bad ? `Проблем: ${bad}` : "Все проверки пройдены"}. Отчёты — ${OUT}`);
process.exit(bad ? 1 : 0);
