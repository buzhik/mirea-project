// Проверка №20: ответы пересчитываются независимым перебором/динамикой; тексты и KaTeX. node scripts/check_p20.mjs [N]
const N = +(process.argv[2] || 10);
const { P20 } = await import("../src/bank/p20.js");
let katex = null; try { katex = (await import("/opt/npm-tools/node_modules/katex/dist/katex.mjs")).default; } catch (e) {}
const yn = (b) => (b ? "да" : "нет");
/** reach[c] — битовая маска (Uint8Array) сумм, достижимых c различными числами из списка nums (суммы ≤ S) */
function knap(nums, cmax, S) { const R = Array.from({ length: cmax + 1 }, () => new Uint8Array(S + 1)); R[0][0] = 1;
  for (const x of nums) for (let c = Math.min(cmax, nums.length) - 1; c >= 0; c--) { const A = R[c], B = R[c + 1]; for (let s = S - x; s >= 0; s--) if (A[s]) B[s + x] = 1; } return R; }
function feasTwo(clsA, clsB, Ntot, S, m) { const k = Ntot - m; const A = knap(clsA.filter((x) => x <= S), k, S)[k], B = knap(clsB.filter((x) => x <= S), m, S)[m]; for (let s = 0; s <= S; s++) if (A[s] && B[S - s]) return true; return false; }
const range = (a, st, max) => { const r = []; for (let x = a; x <= max; x += st) r.push(x); return r; };
function verify(c) { const E = [];
  if (c.kind === "digits") { const A = range(c.d1, 10, c.S), B = range(c.d2, 10, c.S); const f = (m) => feasTwo(A, B, c.N, c.S, m);
    if (f(c.qa) !== c.ans[0]) E.push("а"); if (f(c.qb) !== c.ans[1]) E.push("б"); for (let m = 0; m < c.m0; m++) if (f(m)) { E.push("в: меньше"); break; } if (!f(c.m0)) E.push("в: m0"); }
  if (c.kind === "evenodd") { const A = range(2, 2, c.S), B = range(c.d, 10, c.S); const f = (m) => feasTwo(A, B, c.N, c.S, m);
    if (f(c.qa) !== c.ans[0]) E.push("а"); if (f(c.qb) !== c.ans[1]) E.push("б"); for (let m = 0; m < c.m0; m++) if (f(m)) { E.push("в: меньше"); break; } if (!f(c.m0)) E.push("в: m0"); }
  if (c.kind === "ap") { const can = (Z) => { const ns = []; for (let n = 3; n <= 60; n++) for (let a = 1; a <= Z; a++) { let ok = false; for (let d = 1; n * a + (d * n * (n - 1)) / 2 <= Z; d++) if (n * a + (d * n * (n - 1)) / 2 === Z) ok = true; if (ok) { ns.push(n); break; } } return ns; };
    if ((can(c.X).length > 0) !== c.okX) E.push("а"); let best = 0; for (let n = 3; n < 80; n++) if ((n * (n + 1)) / 2 < c.Y) best = n; if (best !== c.nY) E.push("б"); if (can(c.Z).join() !== c.good.join()) E.push("в"); }
  if (c.kind === "classsum") { const nums = range(c.r, c.st, c.Z); const R = knap(nums, 60, c.Z); const any = (S) => R.some((row, m) => m > 0 && row[S]);
    if (any(c.X) !== c.cx) E.push("а"); if (any(c.Y) !== c.cy) E.push("б"); let mm = 0; R.forEach((row, m) => { if (m > 0 && row[c.Z]) mm = m; }); if (mm !== c.mz) E.push("в"); }
  if (c.kind === "ones") { const set = new Set(); for (let a = 0; a <= c.S; a++) for (let b = 0; a + 11 * b <= c.S; b++) { const r = c.S - a - 11 * b; if (r % 111 === 0) set.add(a + 2 * b + (3 * r) / 111); } if (set.has(c.n1) !== c.ans[0] || set.has(c.n2) !== c.ans[1] || set.size !== c.count) E.push("ones"); }
  if (c.kind === "abcd") { let cnt = new Set(), ok2 = false; for (let a = 4; a < c.s3; a++) for (let d = 1; d < c.s3; d++) { const bc = c.s3 - a - d; // b + c = bc, перебор b
      for (let b = Math.max(a - 1, 0); b >= 2 && b < a; b--) { const cc = bc - b; if (cc <= d || cc >= b) continue; if (a * a - b * b + cc * cc - d * d === c.s3) cnt.add(a); } } 
    for (let a = 4; a < c.s2; a++) for (let b = 3; b < a; b++) for (let cc = 2; cc < b; cc++) { const d = c.s2 - a - b - cc; if (d >= 1 && d < cc && a * a - b * b + cc * cc - d * d === c.s2) ok2 = true; }
    if (cnt.size !== c.cnt) E.push("в " + cnt.size); if (ok2 !== c.ok2) E.push("б"); }
  if (c.kind === "quot") { const COND = [() => true, (N) => N % 2 === 1, (N) => new Set(String(N)).size === 3, (N) => N % 5 === 0, (N) => !String(N).includes("9")]; const qset = (f) => { const s = new Set(); for (let N = 100; N < 1000; N++) { const d = [...String(N)].reduce((x, y) => x + +y, 0); if (N % d === 0 && f(N)) s.add(N / d); } return s; };
    const all = qset(COND[0]); if (all.has(c.q1) !== c.ans[0] || all.has(c.q2) !== c.ans[1]) E.push("а/б"); if (Math.min(...qset(COND[c.cond])) !== c.qmin) E.push("в"); }
  if (c.kind === "prods") { let best = 0, minS = Infinity; const cur = []; const go = (st) => { if (cur.length > best) best = cur.length; if (cur.length === c.K) minS = Math.min(minS, cur.reduce((x, y) => x + y, 0)); for (let x = st; x < c.U; x++) { if (cur.every((y) => y * x > c.L && y * x < c.U)) { cur.push(x); go(x + 1); cur.pop(); } } }; go(1); if (best !== c.K || minS !== c.minS) E.push("prods"); }
  return E; }
let bad = 0, total = 0;
for (const [i, g] of P20.entries()) for (let k = 0; k < N; k++) {
  let tk; try { tk = g(); } catch (e) { console.log(`тип ${i}: ошибка ${e.stack.split("\n").slice(0, 2).join(" ")}`); bad++; break; }
  total++; const errs = []; const parts = tk.answer.match(/а\) (.*); б\) (.*); в\) (.*)/); const c = { ...tk._chk, ans: [parts[1] === "да", parts[2] === "да"] };
  try { errs.push(...verify(c)); } catch (e) { errs.push("verify: " + e.message); }
  for (const s of [tk.text, tk.answer, tk.solution]) { if (/undefined|NaN|null|Infinity|\[object/.test(s)) errs.push("мусор"); if (((s.match(/(?<!\\)\$/g) || []).length) % 2) errs.push("непарный $");
    const m = s.replace(/\\\\/g, "").match(/.{0,25}(\+\s*-|-\s*-|\+\s*\+|--|\^\{\}|\(\)).{0,25}/); if (m) errs.push("формат: " + m[0]);
    if (katex) { const ps = s.split(/(?<!\\)\$/); for (let j = 1; j < ps.length; j += 2) { try { katex.renderToString(ps[j], { throwOnError: true, strict: false }); } catch (e) { errs.push("katex: " + e.message.slice(0, 60) + " || " + ps[j].slice(0, 60)); break; } } } }
  if (errs.length) { bad++; console.log(`✗ тип ${i}: ${errs.slice(0, 3).join("; ")}\n   ${tk.text.slice(0, 140).replace(/\n/g, " ")}\n   ${tk.answer}`); if (bad > 30) process.exit(1); }
}
console.log(`проверено ${total} заданий по ${P20.length} типам, с ошибками: ${bad}`); process.exit(bad ? 1 : 0);
