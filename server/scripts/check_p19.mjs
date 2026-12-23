// Проверка №19: при многих значениях a число решений (count) сверяется с ответом; где задано scan — сканирование исходного
// уравнения не должно находить больше корней, чем заявлено. node scripts/check_p19.mjs [N]
const N = +(process.argv[2] || 30);
const { P19 } = await import("../src/bank/p19.js");
let katex = null; try { katex = (await import("/opt/npm-tools/node_modules/katex/dist/katex.mjs")).default; } catch (e) {}
const inSet = (L, x) => L.some((i) => (x > i.a && x < i.b) || (Math.abs(x - i.a) < 1e-12 && i.ai) || (Math.abs(x - i.b) < 1e-12 && i.bi));
function scanCount(g, a, xr) { // число корней: смены знака и касания на сетке, близкие точки объединяются
  const [x0, x1] = xr; const n = 6000; const vals = [];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; let v; try { v = g(x, a); } catch (e) { v = NaN; } vals.push([x, v]); }
  const P = [];
  for (let i = 1; i < vals.length; i++) { const p = vals[i - 1][1], v = vals[i][1]; if (Number.isFinite(p) && Number.isFinite(v) && ((v > 0 && p < 0) || (v < 0 && p > 0))) P.push(vals[i][0]); }
  for (let i = 1; i < vals.length - 1; i++) { const v = vals[i][1], l = vals[i - 1][1], r = vals[i + 1][1]; if (Number.isFinite(v) && Number.isFinite(l) && Number.isFinite(r) && Math.abs(v) < 1e-9 && Math.abs(v) <= Math.abs(l) && Math.abs(v) <= Math.abs(r)) P.push(vals[i][0]); }
  P.sort((u, w) => u - w); let cnt = 0, last = -Infinity; const win = 2e-3 * (x1 - x0); for (const x of P) { if (x - last > win) cnt++; last = x; } return cnt; }
let bad = 0, total = 0;
for (const [i, g] of P19.entries()) for (let k = 0; k < N; k++) {
  let tk; try { tk = g(); } catch (e) { console.log(`тип ${i}: ошибка ${e.stack.split("\n").slice(0, 2).join(" ")}`); bad++; break; }
  total++; const errs = []; const c = tk._chk;
  const pts = []; for (let a = -20; a <= 20; a += 0.0173) pts.push(a); for (const v of c.crit) if (Number.isFinite(v)) pts.push(v, v - 1e-6, v + 1e-6, v - 1e-3, v + 1e-3, v - 0.1, v + 0.1);
  for (const iv of c.ans) for (const e of [iv.a, iv.b]) if (Number.isFinite(e)) pts.push(e, e - 1e-6, e + 1e-6);
  for (const a of pts) { let n_; try { n_ = c.count(a); } catch (e) { errs.push("count: " + e.message); break; }
    const want = c.target(n_), have = inSet(c.ans, a); if (want !== have) { errs.push(`a=${a.toFixed(6)}: решений ${n_}, ответ ${have ? "включает" : "не включает"}`); if (errs.length > 2) break; }
    if (c.scan && !errs.length && n_ >= 0 && n_ < 99 && Math.abs(a) < 12 && Math.random() < 0.15) { const sc = scanCount(c.scan, a, c.xr); if (c.scanMode === "exists" ? (sc > 0 && n_ === 0) : sc > n_) { errs.push(`a=${a.toFixed(4)}: сканирование нашло ${sc} корней, заявлено ${n_}`); break; } } }
  for (const s of [tk.text, tk.answer, tk.solution]) { if (/undefined|NaN|null|Infinity|\[object|\.\.\.|проще|уточним|противоречит|точнее|удобнее/i.test(s.replace(/\\infty/g, ""))) errs.push("мусор/черновик: " + s.match(/.{0,30}(undefined|NaN|null|Infinity|\[object|\.\.\.|проще|уточним|противоречит|точнее|удобнее).{0,30}/i)[0]); if (((s.match(/(?<!\\)\$/g) || []).length) % 2) errs.push("непарный $");
    const m = s.replace(/\\\\/g, "").match(/.{0,25}(\+\s*-|-\s*-|\+\s*\+|--|\^\{\}|\(\)|\d\{,\}\d{5,}|\d\.\d{3,}|[=+\-(]1[xyat]\b).{0,25}/); if (m) errs.push("формат: " + m[0]);
    if (katex) { const parts = s.split(/(?<!\\)\$/); for (let j = 1; j < parts.length; j += 2) { try { katex.renderToString(parts[j], { throwOnError: true, strict: false, displayMode: true }); } catch (e) { errs.push("katex: " + e.message.slice(0, 60) + " || " + parts[j].slice(0, 60)); break; } } } }
  if (errs.length) { bad++; console.log(`✗ тип ${i}: ${errs.slice(0, 2).join("; ")}\n   ${tk.text.slice(0, 140).replace(/\n/g, " ")}\n   ${tk.answer}`); if (bad > 30) process.exit(1); }
}
console.log(`проверено ${total} заданий по ${P19.length} типам, с ошибками: ${bad}`); process.exit(bad ? 1 : 0);
