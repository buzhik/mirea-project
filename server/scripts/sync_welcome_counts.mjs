// v154: числа заданий на public/welcome.html берутся из каталога, а не вписываются руками («23 000+» устарело: видимых заданий 43 611).
//   node --disable-warning=ExperimentalWarning scripts/sync_welcome_counts.mjs           — обновить числа в welcome.html (меняет только цифры)
//   node --disable-warning=ExperimentalWarning scripts/sync_welcome_counts.mjs --check   — только проверить (код 1, если не совпало); то же делает тест a154-catalog.test.js
// Единица — ЗАДАНИЕ, как его видит ученик (блок ОГЭ №1–5 = 5 заданий; скрытые и старые мини-задания не считаются), округление ВНИЗ до тысяч.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { bankUnits, fmtK } from "../src/bank/units.js";

const FILE = fileURLToPath(new URL("../../public/welcome.html", import.meta.url));
export function counts() {
  const U = bankUnits();
  return { all: fmtK(U.total.tasksVisible), math: fmtK(U.by.math.tasksVisible), rus: fmtK(U.by.rus.tasksVisible), fig: fmtK(U.total.withFigTasks),
    allN: U.total.tasksVisible, mathN: U.by.math.tasksVisible, rusN: U.by.rus.tasksVisible, figN: U.total.withFigTasks };
}
const numAttr = (s) => String(s).replace(/\D/g, ""); // «43 000+» → 43000
// каждое правило: [регулярка с номерованными группами вокруг числа, функция(c) → текст числа, ожидаемое число совпадений]
export const RULES = [
  [/(<meta name="description"[^>]*?)\d[\d ]*\+( заданий с решениями)/g, (c) => c.all, 1, "meta description"],
  [/([Бб]ольше )\d[\d ]*\+?( заданий по всем номерам)/g, (c) => c.all.replace("+", ""), 2, "лид и описание"],
  [/(ЕГЭ профиль, база и ОГЭ: больше )\d[\d ]*( задач)/g, (c) => c.math.replace("+", ""), 1, "карточка «Математика»"],
  [/(t\("∑","Банк задач",")\d[\d ]*\+(")/g, (c) => c.math, 1, "предпросмотр «Математика»"],
  [/(<div class="aistats"><span><b>)\d[\d ]*\+(<\/b> заданий с решениями)/g, (c) => c.all, 1, "строка под лидом (aistats)"],
  [/(data-count=")\d+(" data-suf="\+">)\d[\d ]*\+(<\/b><span>заданий в банке)/g, (c) => c.all, 1, "счётчик «заданий в банке»", true],
  [/(весь банк — больше )\d[\d ]*( заданий)/g, (c) => c.all.replace("+", ""), 1, "тариф Pro"],
  [/(data-count=")\d+(" data-suf="\+">)\d[\d ]*\+(<\/b><span>заданий с рисунками)/g, (c) => c.fig, 1, "счётчик «с рисунками»", true],
  [/(ЕГЭ и ОГЭ: )\d[\d ]*\+( заданий в формате КИМ)/g, (c) => c.rus, 1, "карточка «Русский язык»"],
  [/(t\("Аа","Банк заданий",")\d[\d ]*\+? заданий(")/g, (c) => c.rus + " заданий", 1, "предпросмотр «Русский язык»", false, true],
];
export function apply(html, c) {
  let out = html; const log = [];
  for (const [re, fn, want, name, withAttr, whole] of RULES) {
    let n = 0;
    out = out.replace(re, (m, g1, g2, g3) => { n++; const v = fn(c);
      if (whole) return g1 + v + g2;
      if (withAttr) return g1 + numAttr(v) + g2 + v + g3;
      return g1 + v + (g2 ?? ""); });
    log.push({ name, n, want });
  }
  return { html: out, log };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const c = counts(), src = fs.readFileSync(FILE, "utf8"), { html, log } = apply(src, c);
  const bad = log.filter((l) => l.n !== l.want); if (bad.length) { console.error("✗ шаблоны не нашли своих мест в welcome.html:", bad); process.exit(1); }
  console.log("числа из каталога:", c);
  if (process.argv.includes("--check")) { if (html !== src) { console.error("✗ welcome.html расходится с каталогом; запустите без --check"); process.exit(1); } console.log("✓ welcome.html согласован с каталогом"); }
  else if (html !== src) { fs.writeFileSync(FILE, html); console.log("✓ welcome.html обновлён"); } else console.log("без изменений");
}
