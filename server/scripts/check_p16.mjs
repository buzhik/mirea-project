// Числовая проверка №16: множество решений из ответа совпадает с истинным множеством (выборочно по точкам).
// Запуск: cd server && node scripts/check_p16.mjs [прогонов на тип]
const N = +(process.argv[2] || 60);
const { P16 } = await import("../src/bank/p16.js");
let bad = 0, total = 0;
const inSet = (L, x) => L.some((i) => (x > i.a && x < i.b) || (Math.abs(x - i.a) < 1e-12 && i.ai) || (Math.abs(x - i.b) < 1e-12 && i.bi));
for (const [i, g] of P16.entries()) {
  for (let k = 0; k < N; k++) {
    let tk; try { tk = g(); } catch (e) { console.log(`тип ${i}: ошибка ${e.message}`); bad++; break; }
    total++; const { f, ans } = tk._chk; const errs = [];
    const pts = []; for (let x = -12; x <= 12; x += 0.0137) pts.push(x);
    const ends = new Set(); for (const iv of ans) for (const e of [iv.a, iv.b]) if (isFinite(e)) { ends.add(e); pts.push(e, e - 1e-4, e + 1e-4, e - 1e-2, e + 1e-2); }
    for (const x of pts) { let r; try { r = f(x); } catch (e) { r = null; } const w = inSet(ans, x);
      if (r && r.d !== undefined && (r.d === Infinity || r.d === -Infinity)) continue; // переполнение при больших |x|
      if (r === null || r === undefined || r === false || (r.d !== undefined && !isFinite(r.d))) { if (w) errs.push(`x=${x.toFixed(5)}: вне области определения, но ответ включает`); continue; }
      const ns = r.rel === ">=" || r.rel === "<="; const exact = ends.has(x);
      let v; if (Math.abs(r.d) < 1e-9) { if (!exact) continue; v = ns; } else v = r.rel === ">=" || r.rel === ">" ? r.d > 0 : r.d < 0;
      if (v !== w) { errs.push(`x=${x.toFixed(5)}: неравенство ${v ? "верно" : "неверно"}, ответ ${w ? "включает" : "не включает"}`); if (errs.length > 2) break; } }
    for (const s of [tk.text, tk.answer, tk.solution]) { if (/undefined|NaN|null|Infinity(?!\b)|\[object/.test(s.replace(/\\infty/g, ""))) errs.push("мусор в тексте"); if (((s.match(/(?<!\\)\$/g) || []).length) % 2) errs.push("непарный $"); const m = s.replace(/\\\\/g, "").match(/.{0,25}(\+\s*-|-\s*-|\+\s*\+|--|\^\{\}|\(\)).{0,25}/); if (m) errs.push("два знака подряд: " + m[0]); }
    if (errs.length) { bad++; console.log(`✗ тип ${i}: ${errs.slice(0, 3).join("; ")}\n   ${tk.text}\n   ${tk.answer}`); if (bad > 40) process.exit(1); }
  }
}
console.log(`проверено ${total} заданий по ${P16.length} типам, с ошибками: ${bad}`);
process.exit(bad ? 1 : 0);
