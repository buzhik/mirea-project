// Запуск: cd server && node --disable-warning=ExperimentalWarning scripts/check_wrong_answers.mjs
// Набор неверных и пограничных ответов из ключей каталога: доля ложных засчитываний и ложных отказов sameAnswer.
import os from "node:os"; import path from "node:path"; import fs from "node:fs";
const SRV = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "negcheck-"));
const { sameAnswer } = await import(SRV + "/src/hw.js");
const { PART1, subjOf } = await import(SRV + "/src/exams.js");
const read = (f) => JSON.parse(fs.readFileSync(SRV + "/src/bank/" + f, "utf8"));
const CAT = [...read("catalog.json"), ...read("rus-catalog.json"), ...read("inf-catalog.json")];
let seed = 20261124; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const isNumX = 1; const isNum = (s) => /^-?\d+([.,]\d+)?$/.test(s);
const items = [];
for (const it of CAT) {
  const list = it.block ? it.block.tasks.map((t, j) => ({ ...t, exam: it.exam, n: t.n || it.n + j, id: `${it.id}#${j + 1}`, ordered: false })) : [it];
  for (const t of list) { const a = String(t.answer || "").trim();
    if (!a || a === "доказательство" || !PART1(t.exam, t.n) || /\sили\s/.test(a)) continue;
    items.push({ id: t.id, exam: t.exam, n: t.n, a, ordered: !!t.ordered, subj: subjOf(t.exam) }); }
}
// --- искажения (заведомо неверные ответы) ---
function wrong(x) { const a = x.a, out = [];
  if (isNum(a)) { const s = a.replace(",", ".");
    const d = s.replace(/\d(?!.*\d)/, (c) => String((+c + 1) % 10)); out.push(["последняя цифра ±1", d.replace(".", ",")]);
    if (+s !== 0 && x.subj !== "rus") out.push(["смена знака", s.startsWith("-") ? s.slice(1) : "-" + s]);
    out.push(["лишняя цифра", s + "1"]);
    if (/\d\d/.test(s)) out.push(["пропуск цифры", s.slice(0, -1)]);
    if (s.includes(".")) out.push(["сдвиг запятой", String(+s * 10).replace(".", ",")]);
  } else if (/^\d+$/.test(a.replace(/\s/g, "")) === false && /^[\d ;|,.-]+$/.test(a)) { // наборы чисел
    const parts = a.split(/[\s;|,]+/).filter(Boolean);
    if (parts.length >= 2) { const p = [...parts]; p[0] = String((+p[0] || 0) + 1); out.push(["одно число набора ±1", p.join(x.subj === "math" ? ";" : " ")]);
      if (x.subj === "inf" && parts[0] !== parts[1]) out.push(["перестановка частей (порядок важен)", [parts[1], parts[0], ...parts.slice(2)].join(" ")]); }
  }
  if (x.subj === "rus") {
    if (/^\d+$/.test(a)) { const free = "123456789".split("").filter((c) => !a.includes(c));
      if (free.length) out.push(["одна цифра заменена", free[0] + a.slice(1)]);
      out.push(["лишняя цифра", a + (free[0] || "9")]);
      if (a.length > 1) out.push(["пропущена цифра", a.slice(1)]);
      if (x.ordered && a.length > 1 && a[0] !== a[1]) out.push(["перестановка при важном порядке", a[1] + a[0] + a.slice(2)]); }
    else if (/^[а-яё]+$/i.test(a) && a.length > 2) { const i = Math.min(2, a.length - 1);
      const c = a[i].toLowerCase() === "о" ? "а" : "о"; out.push(["замена буквы", a.slice(0, i) + c + a.slice(i + 1)]);
      out.push(["приставка «не»", a.startsWith("не") ? a.slice(2) : "не" + a]); out.push(["лишняя буква", a + "ы"]); }
  }
  return out.filter(([, w]) => w && w.replace(/\s/g, "") !== a.replace(/\s/g, ""));
}
// --- пограничные верные записи ---
function right(x) { const a = x.a, out = [];
  out.push(["пробелы вокруг", "  " + a + " "]); out.push(["«Ответ:» перед ответом", "Ответ: " + a]);
  if (isNum(a) && a.includes(",")) out.push(["точка вместо запятой", a.replace(",", ".")]);
  if (isNum(a) && /^-?0?[.,](5|25|75|2|4|6|8|125)$/.test(a)) { const v = Math.abs(+a.replace(",", ".")); const den = [2, 4, 5, 8].find((d) => Number.isInteger(v * d)); if (den) out.push(["обыкновенная дробь", (a.startsWith("-") ? "-" : "") + (v * den) + "/" + den]); }
  if (x.subj === "rus") { out.push(["верхний регистр", a.toUpperCase()]); if (/е/.test(a) || /ё/.test(a)) out.push(["ё/е", a.replace(/ё/g, "е")]);
    if (/^\d+$/.test(a) && !x.ordered && a.length > 1) out.push(["другой порядок цифр (порядок не важен)", a.split("").reverse().join("")]); }
  if (x.subj === "inf" && /^\d+ \d+$/.test(a)) out.push(["разделитель запятая", a.replace(" ", ", ")]);
  return out;
}
const W = {}, R = {}, exW = [], exR = []; let nW = 0, fA = 0, nR = 0, fR = 0;
const add = (T, k, subj, ok) => { const key = subj + " | " + k; T[key] ??= [0, 0]; T[key][0]++; if (ok) T[key][1]++; };
for (const x of items) {
  for (const [k, w] of wrong(x)) { const acc = sameAnswer(w, x.a, { exam: x.exam, ordered: x.ordered }); nW++; if (acc) { fA++; if (exW.length < 400) exW.push(`${x.id} ключ «${x.a}» ← «${w}» (${k})`); } add(W, k, x.subj, acc); }
  for (const [k, r] of right(x)) { const acc = sameAnswer(r, x.a, { exam: x.exam, ordered: x.ordered }); nR++; if (!acc) { fR++; if (exR.length < 25) exR.push(`${x.id} ключ «${x.a}» ← «${r}» (${k})`); } add(R, k, x.subj, !acc); }
}
fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
const pct = (a, b) => (100 * a / b).toFixed(2).replace(".", ",") + " %";
const res = { items: items.length, wrong_total: nW, false_accept: fA, false_accept_pct: pct(fA, nW), right_total: nR, false_reject: fR, false_reject_pct: pct(fR, nR), wrong_by: W, right_by: R, examples_false_accept: exW, examples_false_reject: exR };
fs.writeFileSync(path.join(process.env.OUT_DIR || ".", "wrong_answers.json"), JSON.stringify(res, null, 1));
console.log(`заданий: ${items.length}; неверных: ${nW}, засчитано по ошибке: ${fA} (${res.false_accept_pct}); пограничных верных: ${nR}, отказано по ошибке: ${fR} (${res.false_reject_pct})`);
for (const [k, [n, b]] of Object.entries(W)) console.log("  неверн.", k, n, "ложн.засч.", b);
for (const [k, [n, b]] of Object.entries(R)) console.log("  верн.", k, n, "ложн.отказ", b);
console.log(exW.slice(0, 12).join("\n")); console.log("--"); console.log(exR.slice(0, 12).join("\n"));
