// Числовая проверка №14: все заявленные корни на отрезке обращают уравнение в ноль, и других корней на отрезке нет.
// Запуск: cd server && node scripts/check_p14.mjs [прогонов на тип]
const N = +(process.argv[2] || 60);
const { P14 } = await import("../src/bank/p14.js");
let bad = 0, total = 0;
const near = (x, xs) => xs.some((r) => Math.abs(r - x) < 1e-5);
for (const [i, g] of P14.entries()) {
  for (let k = 0; k < N; k++) {
    let tk; try { tk = g(); } catch (e) { console.log(`тип ${i}: ошибка ${e.message}`); bad++; break; }
    total++; const { f, roots, L, R } = tk._chk;
    const errs = [];
    for (const r of roots) { const v = f(r); if (!(Math.abs(v) < 1e-6)) errs.push(`корень ${r.toFixed(4)} не обращает уравнение в ноль (f=${v})`); }
    // поиск нулей сканированием
    const M = 6000; let prev = null, prevX = null;
    for (let j = 0; j <= M; j++) { const x = L + ((R - L) * j) / M; const v = f(x); if (!isFinite(v)) { prev = null; continue; }
      if (Math.abs(v) < 1e-9 && !roots.some((r) => Math.abs(r - x) < 0.05)) errs.push(`пропущен корень около ${x.toFixed(4)}`);
      if (prev !== null && Math.sign(v) !== Math.sign(prev) && Math.abs(v) < 1e3 && Math.abs(prev) < 1e3) { // уточним бисекцией
        let a = prevX, b = x, fa = prev; for (let s = 0; s < 60; s++) { const m = (a + b) / 2, fm = f(m); if (!isFinite(fm)) break; if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m; }
        const z = (a + b) / 2; if (Math.abs(f(z)) < 1e-6 && !roots.some((r) => Math.abs(r - z) < 0.05)) errs.push(`пропущен корень около ${z.toFixed(4)}`); }
      prev = v; prevX = x; }
    // текстовые проверки
    for (const s of [tk.text, tk.answer, tk.solution]) { if (/undefined|NaN|null|Infinity/.test(s)) errs.push("мусор в тексте"); if (((s.match(/(?<!\\)\$/g) || []).length) % 2) errs.push("непарный $"); if (/\+\s*-|-\s*-|\+\s*\+|--/.test(s.replace(/\\\\/g, ""))) errs.push("два знака подряд: " + s.match(/.{0,30}(\+\s*-|-\s*-|\+\s*\+).{0,30}/)[0]); }
    if (tk.answer.includes("б) $$")) errs.push("пустой ответ б)");
    if (errs.length) { bad++; console.log(`✗ тип ${i}: ${errs.slice(0, 3).join("; ")}\n   ${tk.text.replace(/\n/g, " ")}\n   ${tk.answer}`); if (bad > 40) process.exit(1); }
  }
}
console.log(`проверено ${total} заданий по ${P14.length} типам, с ошибками: ${bad}`);
process.exit(bad ? 1 : 0);
