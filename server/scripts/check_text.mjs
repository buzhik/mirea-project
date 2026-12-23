// Текстовая проверка генераторов одного файла: мусор, непарные $, два знака подряд, KaTeX. node scripts/check_text.mjs p13 P13 [N]
const [file, name, N = 40] = process.argv.slice(2);
const mod = await import(`../src/bank/${file}.js`); const G = mod[name];
let katex = null; try { katex = (await import("/opt/npm-tools/node_modules/katex/dist/katex.mjs")).default; } catch (e) {}
let bad = 0, total = 0;
for (const [i, g] of G.entries()) for (let k = 0; k < +N; k++) {
  let tk; try { tk = g(); } catch (e) { console.log(`тип ${i}: ошибка ${e.stack.split("\n").slice(0, 2).join(" ")}`); bad++; break; }
  total++; const errs = [];
  for (const s of [tk.text, tk.answer, tk.solution]) { if (/undefined|NaN|null|Infinity|\[object/.test(s)) errs.push("мусор"); if (((s.match(/(?<!\\)\$/g) || []).length) % 2) errs.push("непарный $");
    const m = s.replace(/\\\\/g, "").match(/.{0,25}(\+\s*-|-\s*-|\+\s*\+|--|\^\{\}|\(\)|\d\{,\}\d{5,}|\d\.\d{3,}).{0,25}/); if (m) errs.push("формат: " + m[0]);
    if (katex) { const parts = s.split(/(?<!\\)\$/); for (let j = 1; j < parts.length; j += 2) { try { katex.renderToString(parts[j], { throwOnError: true, strict: false }); } catch (e) { errs.push("katex: " + e.message.slice(0, 60) + " || " + parts[j].slice(0, 60)); break; } } } }
  if (errs.length) { bad++; console.log(`✗ тип ${i}: ${errs.slice(0, 2).join("; ")}\n   ${tk.text.slice(0, 160).replace(/\n/g, " ")}\n   ${tk.answer}`); if (bad > 30) process.exit(1); }
}
console.log(`проверено ${total} заданий по ${G.length} типам, с ошибками: ${bad}`); process.exit(bad ? 1 : 0);
