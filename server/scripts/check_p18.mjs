// Проверка №18: ответ (val) сверяется с независимым координатным расчётом (calc); тексты и KaTeX. node scripts/check_p18.mjs [N]
const N = +(process.argv[2] || 30);
const { P18 } = await import("../src/bank/p18.js");
let katex = null; try { katex = (await import("/opt/npm-tools/node_modules/katex/dist/katex.mjs")).default; } catch (e) {}
let bad = 0, total = 0;
for (const [i, g] of P18.entries()) for (let k = 0; k < N; k++) {
  let tk; try { tk = g(); } catch (e) { console.log(`тип ${i}: ошибка ${e.stack.split("\n").slice(0, 2).join(" ")}`); bad++; break; }
  total++; const errs = []; const c = tk._chk;
  if (!c || !(Math.abs(c.val - c.calc) < 1e-6 * Math.max(1, Math.abs(c.val)))) errs.push(`ответ ${c && c.val} ≠ расчёт ${c && c.calc}`);
  if (c && c.extra !== undefined) { const ex = Array.isArray(c.extra) ? c.extra : [c.extra]; if (ex.some((v) => v === false)) errs.push("дополнительная проверка не прошла: " + JSON.stringify(ex)); }
  for (const s of [tk.text, tk.answer, tk.solution]) { if (/undefined|NaN|null|Infinity|\[object|\.\.\.|проще|уточним|противоречит|точнее|не то|вместо этого|иначе:/i.test(s)) errs.push("мусор/черновик: " + s.match(/.{0,30}(undefined|NaN|null|Infinity|\[object|\.\.\.|проще|уточним|противоречит|точнее|не то|вместо этого|иначе:).{0,30}/i)[0]); if (((s.match(/(?<!\\)\$/g) || []).length) % 2) errs.push("непарный $");
    const m = s.replace(/\\\\/g, "").match(/.{0,25}(\+\s*-|-\s*-|\+\s*\+|--|\^\{\}|\(\)|\d\{,\}\d{5,}|\d\.\d{3,}).{0,25}/); if (m) errs.push("формат: " + m[0]);
    if (katex) { const parts = s.split(/(?<!\\)\$/); for (let j = 1; j < parts.length; j += 2) { try { katex.renderToString(parts[j], { throwOnError: true, strict: false }); } catch (e) { errs.push("katex: " + e.message.slice(0, 60) + " || " + parts[j].slice(0, 60)); break; } } } }
  if (tk.fig && /NaN|null|undefined/.test(JSON.stringify(tk.fig))) errs.push("NaN в рисунке");
  if (errs.length) { bad++; console.log(`✗ тип ${i}: ${errs.slice(0, 2).join("; ")}\n   ${tk.text.slice(0, 120).replace(/\n/g, " ")}\n   ${tk.answer}`); if (bad > 30) process.exit(1); }
}
console.log(`проверено ${total} заданий по ${P18.length} типам, с ошибками: ${bad}`); process.exit(bad ? 1 : 0);
