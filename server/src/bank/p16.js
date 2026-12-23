// ЕГЭ-2027 №16 — неравенства (показательные, логарифмические, метод рационализации).
// Типы повторяют структуру практикума «Школы Пифагора» (задание №15 старой нумерации); каждый тип параметризован.
// Все ответы вычисляются программой; к заданию прикладывается числовая проверка (_chk), которую гоняет check_p16.mjs.
import { int, pick, gcd, frac, task, fix, poly } from "./util.js";

const INF = Infinity;
const log = Math.log, sqrt = Math.sqrt;
const lg = (b, x) => log(x) / log(b);

// ---------- промежутки ----------
/** промежуток {a, b, ai, bi, at, bt}; at/bt — LaTeX концов */
const I = (a, b, ai, bi, at, bt) => ({ a, b, ai, bi, at: at ?? numTex(a), bt: bt ?? numTex(b) });
function numTex(v) { if (v === -INF) return "-\\infty"; if (v === INF) return "+\\infty"; if (Number.isInteger(v)) return String(v); const f = fracOf(v); return f ? frac(f[0], f[1]) : String(fix(v)).replace(".", "{,}"); }
function fracOf(v) { for (let q = 1; q <= 1000; q++) { const p = Math.round(v * q); if (Math.abs(p / q - v) < 1e-9) return [p, q]; } return null; }
const norm = (L) => { const out = []; for (const i of [...L].filter((i) => i.a < i.b || (i.a === i.b && i.ai && i.bi)).sort((u, w) => u.a - w.a || (w.ai ? 1 : 0) - (u.ai ? 1 : 0))) { const p = out[out.length - 1];
  if (p && (i.a < p.b || (i.a === p.b && (i.ai || p.bi)))) { if (i.b > p.b) { p.b = i.b; p.bi = i.bi; p.bt = i.bt; } else if (i.b === p.b) p.bi = p.bi || i.bi; if (i.a === p.a) p.ai = p.ai || i.ai; } else out.push({ ...i }); } return out; };
function intersect(L1, L2) { const out = []; for (const u of L1) for (const w of L2) { const a = Math.max(u.a, w.a), b = Math.min(u.b, w.b); if (a > b) continue;
  const ai = u.a === w.a ? u.ai && w.ai : u.a > w.a ? u.ai : w.ai, bi = u.b === w.b ? u.bi && w.bi : u.b < w.b ? u.bi : w.bi; const at = u.a >= w.a ? u.at : w.at, bt = u.b <= w.b ? u.bt : w.bt;
  if (a < b || (a === b && ai && bi)) out.push(I(a, b, ai, bi, at, bt)); } return norm(out); }
/** исключить точку */
const without = (L, v) => norm(L.flatMap((i) => (i.a < v && v < i.b ? [I(i.a, v, i.ai, false, i.at), I(v, i.b, false, i.bi, undefined, i.bt)] : i.a === v ? [I(v, i.b, false, i.bi, i.at, i.bt)] : i.b === v ? [I(i.a, v, i.ai, false, i.at, i.bt)] : [i])));
const ansTex = (L) => (L.length ? L.map((i) => (i.a === i.b ? `\\{${i.at}\\}` : `${i.ai ? "[" : "("}${i.at};\\ ${i.bt}${i.bi ? "]" : ")"}`)).join("\\cup") : "\\varnothing");
const inSet = (L, x) => L.some((i) => (x > i.a && x < i.b) || (x === i.a && i.ai) || (x === i.b && i.bi));
const setTex = (L, v = "x") => `$${v}\\in${ansTex(L)}$`;

// ---------- метод интервалов для рациональной функции ----------
/** factors: [{r: число, t: LaTeX корня, m: кратность, den: в знаменателе}], rel: ">=" | "<=" | ">" | "<", sign: знак старшего коэффициента (+1/−1) */
function solveRat(factors, rel, sign = 1, v = "t") {
  const pts = [...new Map(factors.map((f) => [f.r, f])).values()].sort((u, w) => u.r - w.r);
  const val = (x) => sign * factors.reduce((s, f) => s * Math.sign(x - f.r) ** f.m, 1);
  const want = (s) => (rel === ">=" || rel === ">" ? s > 0 : s < 0);
  const nonStrict = rel === ">=" || rel === "<=";
  const out = []; const bounds = [-INF, ...pts.map((p) => p.r), INF]; const signs = [];
  for (let k = 0; k + 1 < bounds.length; k++) { const a = bounds[k], b = bounds[k + 1]; const mid = a === -INF ? b - 1 : b === INF ? a + 1 : (a + b) / 2; const s = val(mid); signs.push(s);
    if (want(s)) out.push(I(a, b, false, false, k === 0 ? "-\\infty" : pts[k - 1].t, k + 1 === bounds.length - 1 ? "+\\infty" : pts[k].t)); }
  // включение точек
  const L = norm(out); const res = [];
  for (const i of L) res.push(i);
  for (const p of pts) { const f = factors.filter((g) => g.r === p.r); if (f.some((g) => g.den)) continue; if (!nonStrict) continue; res.push(I(p.r, p.r, true, true, p.t, p.t)); }
  const S = norm(res);
  // текст
  const txt = `Отмечаем на числовой прямой точки $${v}=${pts.map((p) => p.t).join("$, $" + v + "=")}$ и определяем знаки на промежутках: ${bounds.slice(0, -1).map((a, k) => `$(${k === 0 ? "-\\infty" : pts[k - 1].t};\\ ${k + 1 === bounds.length - 1 ? "+\\infty" : pts[k].t})$: «${signs[k] > 0 ? "+" : "−"}»`).join(", ")}. ${setTex(S, v)}.`;
  return { S, txt };
}
// ---------- переход от t к x ----------
/** log_b t для t>0: {v, tex} */
function logTex(b, t) {
  if (t <= 0) return null; const k = Math.round(lg(b, t)); if (Math.abs(b ** k - t) < 1e-9) return { v: k, tex: String(k) };
  const f = fracOf(t); const arg = f && f[1] > 1 ? `\\dfrac{${f[0]}}{${f[1]}}` : f ? String(f[0]) : String(fix(t)).replace(".", "{,}");
  return { v: lg(b, t), tex: `\\log_{${b}}${arg}` };
}
const bTex = (b) => (Number.isInteger(b) ? String(b) : b === 0.5 ? "0{,}5" : b === 0.2 ? "0{,}2" : `\\dfrac{1}{${Math.round(1 / b)}}`);
/** степень a^t: {v, tex} */
function powTex(a, t) { if (Number.isInteger(t)) return { v: a ** t, tex: t >= 0 ? String(a ** t) : `\\dfrac{1}{${a ** -t}}` }; const f = fracOf(t); return { v: a ** t, tex: `${a}^{${frac(f[0], f[1]).replace("dfrac", "frac")}}` }; }
/** t = b^x → x = log_b t (b>1) */
function mapExp(L, b) { const pos = intersect(L, [I(0, INF, false, false, "0", "+\\infty")]); return norm(pos.map((i) => { const A = i.a === 0 ? { v: -INF, tex: "-\\infty" } : logTex(b, i.a), B = i.b === INF ? { v: INF, tex: "+\\infty" } : logTex(b, i.b); return I(A.v, B.v, i.a === 0 ? false : i.ai, i.b === INF ? false : i.bi, A.tex, B.tex); })); }
/** t = log_a x → x = a^t (a>1) */
function mapLog(L, a) { return norm(L.map((i) => { const A = i.a === -INF ? { v: 0, tex: "0" } : powTex(a, i.a), B = i.b === INF ? { v: INF, tex: "+\\infty" } : powTex(a, i.b); return I(A.v, B.v, i.a === -INF ? false : i.ai, i.b === INF ? false : i.bi, A.tex, B.tex); })); }
/** √(B/A) красиво: sqrtFrac(1,4) → 1/2, sqrtFrac(1,2) → √2/2, sqrtFrac(2,1) → √2 */
function sqrtFrac(B, A) { const sb = sqrt(B), sa = sqrt(A); if (Number.isInteger(sb) && Number.isInteger(sa)) return frac(sb, sa); if (Number.isInteger(sa)) return sa === 1 ? `\\sqrt{${B}}` : `\\dfrac{\\sqrt{${B}}}{${sa}}`; if (Number.isInteger(sb)) return `\\dfrac{${sb}\\sqrt{${A}}}{${A}}`; return `\\sqrt{\\dfrac{${B}}{${A}}}`; }
const R = (r, t, m = 1, den = false) => ({ r, t: t ?? numTex(r), m, den });
const sg = (c) => (c < 0 ? "-" : "+");
const cf = (c, body) => (c === 0 ? "" : (c < 0 ? "-" : "+") + (Math.abs(c) === 1 && body ? "" : Math.abs(c)) + (body && Math.abs(c) !== 1 && /^\d/.test(body) ? "\\cdot" : "") + body);
const lead = (s) => s.replace(/^\+/, "");
/** множитель (x − r) с корнем r: fx(0) → "x", fx(2) → "(x-2)", fx(-1.5) → "\\left(x+\\dfrac{3}{2}\\right)" */
const fx = (r, v = "x") => (r === 0 ? v : Number.isInteger(r) ? `(${v}${cf(-r, "")})` : `\\left(${v}${r > 0 ? "-" : "+"}${numTex(Math.abs(r))}\\right)`);
/** сборка задания */
function mk(text, steps, ans, chk) { const tk = task(16, `Решите неравенство $${text}$.`, `$${ansTex(ans)}$`, steps); tk._chk = { f: chk, ans }; return tk; }
const REL = { ">=": "\\ge ", "<=": "\\le ", ">": ">", "<": "<" };
const flip = (rel) => ({ ">=": "<=", "<=": ">=", ">": "<", "<": ">" }[rel]);
const pw = (b, e) => `${bTex(b)}^{${e}}`; // b^{e}
const pow2 = (b) => (Number.isInteger(b) ? String(b * b) : null);

export const P16 = [];

// =====================================================================
// Показательные неравенства — замена t = b^x
// =====================================================================
const EXP_ODZ = (b) => `Пусть $t=${b}^x$, $t>0$.`;
const backExp = (b, S) => { const X = mapExp(S, b); return { X, txt: `Возвращаемся к $x$: функция $y=${b}^x$ возрастает, поэтому ${setTex(X)}.` }; };

// 1. b^x − C/(b^x − d) ≥ 0  → (t − r1)(t + r2)/(t − d)
P16.push(() => {
  const b = pick([2, 3, 5]); const k = pick([2, 3]); const m = pick([0, 1]); const r1 = b ** k, d = b ** m; const r2 = r1 - d; const C = r1 * r2; const rel = pick([">=", "<=", ">", "<"]);
  const text = `${b}^x-\\dfrac{${C}}{${b}^x-${d}}${REL[rel]}0`;
  const fac = [R(r1, String(r1)), R(-r2, `-${r2}`), R(d, String(d), 1, true)];
  const { S, txt } = solveRat(fac, rel);
  const steps = [EXP_ODZ(b), `$t-\\dfrac{${C}}{t-${d}}${REL[rel]}0$, приводим к общему знаменателю: $\\dfrac{t^2${cf(-d, "t")}-${C}}{t-${d}}${REL[rel]}0$.`,
    `$t^2${cf(-d, "t")}-${C}=(t-${r1})(t+${r2})$ (по теореме Виета: корни $${r1}$ и $-${r2}$).`, txt, `С учётом $t>0$: ${setTex(intersect(S, [I(0, INF, false, false, "0")]), "t")}.`];
  const { X, txt: back } = backExp(b, S); steps.push(back);
  return mk(text, steps, X, (x) => { const t = b ** x; if (Math.abs(t - d) < 1e-12) return null; const v = t - C / (t - d); return cmp(v, 0, rel); });
});
const cmp = (v, w, rel) => ({ d: v - w, rel });

// 2. (b^{2x} + p·b^x − q)/(b^x − c) ≤ 1
P16.push(() => {
  const b = pick([2, 3, 5]); let k, m; do { k = int(1, 3); m = int(0, 3); } while (k === m); const r1 = b ** k, c = b ** m; const r2 = pick([2, 3, 4, 5, 6, 10]);
  const p = r2 - r1 + 1, q = r1 * r2 + c; const rel = pick(["<=", ">=", "<", ">"]);
  const text = `\\dfrac{${pow2(b)}^x${cf(p, `${b}^x`)}${cf(-q, "")}}{${b}^x-${c}}${REL[rel]}1`;
  const fac = [R(r1), R(-r2, `-${r2}`), R(c, undefined, 1, true)];
  const { S, txt } = solveRat(fac, rel);
  const steps = [EXP_ODZ(b), `$\\dfrac{t^2${cf(p, "t")}${cf(-q, "")}}{t-${c}}${REL[rel]}1$, переносим $1$ влево: $\\dfrac{t^2${cf(p, "t")}${cf(-q, "")}-(t-${c})}{t-${c}}${REL[rel]}0$, $\\dfrac{t^2${cf(p - 1, "t")}${cf(-q + c, "")}}{t-${c}}${REL[rel]}0$.`,
    `$t^2${cf(p - 1, "t")}${cf(-q + c, "")}=(t-${r1})(t+${r2})$.`, txt, `С учётом $t>0$: ${setTex(intersect(S, [I(0, INF, false, false, "0")]), "t")}.`];
  const { X, txt: back } = backExp(b, S); steps.push(back);
  return mk(text, steps, X, (x) => { const t = b ** x; if (Math.abs(t - c) < 1e-12) return null; return cmp((t * t + p * t - q) / (t - c), 1, rel); });
});

// 3. 1/(b^x + A) + 1/(b^x − B) ≥ 0
P16.push(() => {
  const b = pick([2, 3, 5]); const k = int(0, 2); let m; do m = int(k + 1, 4); while (b ** m <= 2 * b ** k); const r = b ** k, B = b ** m; const A = B - 2 * r; const rel = pick([">=", "<=", ">", "<"]);
  const text = `\\dfrac{1}{${b}^x+${A}}+\\dfrac{1}{${b}^x-${B}}${REL[rel]}0`;
  const fac = [R(r), R(-A, `-${A}`, 1, true), R(B, undefined, 1, true)];
  const { S, txt } = solveRat(fac, rel);
  const steps = [EXP_ODZ(b), `$\\dfrac{1}{t+${A}}+\\dfrac{1}{t-${B}}${REL[rel]}0$, $\\dfrac{t-${B}+t+${A}}{(t+${A})(t-${B})}${REL[rel]}0$, $\\dfrac{2t-${B - A}}{(t+${A})(t-${B})}${REL[rel]}0$, $\\dfrac{2(t-${r})}{(t+${A})(t-${B})}${REL[rel]}0$.`,
    txt, `При $t>0$ множитель $t+${A}$ положителен, поэтому с учётом $t>0$: ${setTex(intersect(S, [I(0, INF, false, false, "0")]), "t")}.`];
  const { X, txt: back } = backExp(b, S); steps.push(back);
  return mk(text, steps, X, (x) => { const t = b ** x; if (Math.abs(t - B) < 1e-12) return null; return cmp(1 / (t + A) + 1 / (t - B), 0, rel); });
});

// 4. p/(b^x − A) ≥ q/(b^x − B)
P16.push(() => {
  let b, p, q, A, B, t0, guard = 0;
  do { b = pick([2, 3, 5, 7]); p = pick([1, 2, 3]); q = pick([2, 3, 4, 5]); A = b ** int(0, 2); t0 = b ** int(0, 2); B = (q * A - (q - p) * t0) / p; } while ((q <= p || !Number.isInteger(B) || B <= 0 || B === A || B === t0 || A === t0) && ++guard < 200);
  if (guard >= 200) return P16[0]();
  const rel = pick([">=", "<=", ">", "<"]);
  const text = `\\dfrac{${p}}{${b}^x-${A}}${REL[rel]}\\dfrac{${q}}{${b}^x-${B}}`;
  // p(t − B) − q(t − A) = (p − q)t + (qA − pB) = −(q−p)(t − t0)
  const fac = [R(t0), R(A, undefined, 1, true), R(B, undefined, 1, true)];
  const { S, txt } = solveRat(fac, flip(rel));
  const steps = [EXP_ODZ(b), `$\\dfrac{${p}}{t-${A}}-\\dfrac{${q}}{t-${B}}${REL[rel]}0$, $\\dfrac{${p === 1 ? "" : p}(t-${B})-${q}(t-${A})}{(t-${A})(t-${B})}${REL[rel]}0$, $\\dfrac{${lead(cf(p - q, "t"))}${cf(q * A - p * B, "")}}{(t-${A})(t-${B})}${REL[rel]}0$.`,
    `Числитель равен $-${q - p === 1 ? "" : q - p}(t-${t0})$; делим на $-${q - p}$ и меняем знак: $\\dfrac{t-${t0}}{(t-${A})(t-${B})}${REL[flip(rel)]}0$.`, txt, `С учётом $t>0$: ${setTex(intersect(S, [I(0, INF, false, false, "0")]), "t")}.`];
  const { X, txt: back } = backExp(b, S); steps.push(back);
  return mk(text, steps, X, (x) => { const t = b ** x; if (Math.abs(t - A) < 1e-12 || Math.abs(t - B) < 1e-12) return null; return cmp(p / (t - A), q / (t - B), rel); });
});

// 5. (P·b^x + Q)/(b^{2x} − (c1+c2)b^x + c1c2) ≥ 1/k → −(t − r)²/(k(t−c1)(t−c2))
P16.push(() => {
  let b, r, c1, c2, k, P, Q, guard = 0;
  do { b = pick([2, 3]); const e = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5); r = b ** e[0]; c1 = b ** Math.min(e[1], e[2]); c2 = b ** Math.max(e[1], e[2]); k = pick([2, 4, 5, 10, 3]); P = (2 * r - c1 - c2) / k; Q = (c1 * c2 - r * r) / k; }
  while ((!Number.isInteger(P) || !Number.isInteger(Q) || P === 0 || Math.abs(Q) > 400) && ++guard < 300);
  if (guard >= 300) return P16[0]();
  const rel = pick([">=", "<=", ">", "<"]); const sum = c1 + c2, prod = c1 * c2;
  const text = `\\dfrac{${lead(cf(P, `${b}^x`))}${cf(Q, "")}}{${pow2(b)}^x-${sum}\\cdot${b}^x+${prod}}${REL[rel]}\\dfrac{1}{${k}}`;
  const fac = [R(r, undefined, 2), R(c1, undefined, 1, true), R(c2, undefined, 1, true)];
  const { S, txt } = solveRat(fac, flip(rel));
  const num = `${lead(cf(k * P, "t"))}${cf(k * Q, "")}-(t^2-${sum}t+${prod})`;
  const steps = [EXP_ODZ(b), `$\\dfrac{${lead(cf(P, "t"))}${cf(Q, "")}}{t^2-${sum}t+${prod}}-\\dfrac{1}{${k}}${REL[rel]}0$, $\\dfrac{${num}}{${k}(t^2-${sum}t+${prod})}${REL[rel]}0$.`,
    `Числитель: $-t^2${cf(k * P + sum, "t")}${cf(k * Q - prod, "")}=-(t-${r})^2$; знаменатель: $t^2-${sum}t+${prod}=(t-${c1})(t-${c2})$. Получаем $\\dfrac{-(t-${r})^2}{${k}(t-${c1})(t-${c2})}${REL[rel]}0$, то есть $\\dfrac{(t-${r})^2}{(t-${c1})(t-${c2})}${REL[flip(rel)]}0$.`,
    txt, `С учётом $t>0$: ${setTex(intersect(S, [I(0, INF, false, false, "0")]), "t")}.`];
  const { X, txt: back } = backExp(b, S); steps.push(back);
  return mk(text, steps, X, (x) => { const t = b ** x; const den = t * t - sum * t + prod; if (Math.abs(den) < 1e-12) return null; return cmp((P * t + Q) / den, 1 / k, rel); });
});

// 6. 1 + p/(b^x − c) + q/(b^{2x} − 2c·b^x + c²) ≥ 0 → (u + u1)(u + u2)/u², u = t − c
P16.push(() => {
  const b = pick([2, 3, 5]); const m = int(2, 3); const c = b ** m; const [i, j] = pick([[0, 1], [1, 0], [0, m - 1], [m - 1, 0], [1, m - 1]]); if (i === j) return P16[5]();
  const t1 = b ** Math.max(i, j), t2 = b ** Math.min(i, j); const p = 2 * c - t1 - t2, q = (c - t1) * (c - t2); const rel = pick([">=", "<=", ">", "<"]);
  const text = `1+\\dfrac{${p}}{${b}^x-${c}}+\\dfrac{${q}}{${pow2(b)}^x-2\\cdot${b}^{x+${m}}+${c * c}}${REL[rel]}0`;
  const fac = [R(t1), R(t2), R(c, undefined, 2, true)];
  const { S, txt } = solveRat(fac, rel);
  const steps = [EXP_ODZ(b) + ` Заметим, что $${pow2(b)}^x-2\\cdot${b}^{x+${m}}+${c * c}=t^2-${2 * c}t+${c * c}=(t-${c})^2$.`, `$1+\\dfrac{${p}}{t-${c}}+\\dfrac{${q}}{(t-${c})^2}${REL[rel]}0$. Пусть $u=t-${c}$: $\\dfrac{u^2+${p}u+${q}}{u^2}${REL[rel]}0$.`,
    `$u^2+${p}u+${q}=(u+${c - t1})(u+${c - t2})$, то есть $(t-${t1})(t-${t2})$; получаем $\\dfrac{(t-${t1})(t-${t2})}{(t-${c})^2}${REL[rel]}0$.`, txt, `С учётом $t>0$: ${setTex(intersect(S, [I(0, INF, false, false, "0")]), "t")}.`];
  const { X, txt: back } = backExp(b, S); steps.push(back);
  return mk(text, steps, X, (x) => { const t = b ** x; if (Math.abs(t - c) < 1e-12) return null; return cmp(1 + p / (t - c) + q / (t - c) ** 2, 0, rel); });
});

// 7. a·b^{x+1} + (1/b)^{x−m} ≥ K  → a t + b^m/t ≥ K
P16.push(() => {
  const b = pick([2, 3, 5]); const a = pick([1, 2, 3]); const i = pick([-2, -1, 0]), j = pick([1, 2, 3]); const t1 = b ** i, t2 = b ** j; // a t² − K t + a t1 t2
  const c = a * t1 * t2; if (!Number.isInteger(c)) return P16[6](); const K = a * (t1 + t2); if (!Number.isInteger(K)) return P16[6]();
  const m = Math.round(lg(b, c / a)); const rel = pick([">=", "<=", ">", "<"]);
  const left = a === 1 ? `${b}^x` : a === b ? `${b}^{x+1}` : `${a}\\cdot${b}^x`;
  const right = c === 1 ? `\\left(\\dfrac{1}{${b}}\\right)^{x}` : `\\left(\\dfrac{1}{${b}}\\right)^{x-${Math.round(lg(b, c))}}`;
  const text = `${left}+${right}${REL[rel]}${K}`;
  const fac = [R(t1), R(t2)];
  const { S, txt } = solveRat(fac, rel);
  const steps = [EXP_ODZ(b) + ` Тогда $${right}=\\dfrac{${c}}{t}$.`, `$${a === 1 ? "" : a}t+\\dfrac{${c}}{t}${REL[rel]}${K}$; умножаем на $t>0$: $${a === 1 ? "" : a}t^2-${K}t+${c}${REL[rel]}0$.`,
    `$${a === 1 ? "" : a}t^2-${K}t+${c}=${a === 1 ? "" : a}(t-${numTex(t1)})(t-${t2})$.`, txt, `С учётом $t>0$: ${setTex(intersect(S, [I(0, INF, false, false, "0")]), "t")}.`];
  const { X, txt: back } = backExp(b, S); steps.push(back);
  return mk(text, steps, X, (x) => { const t = b ** x; return cmp(a * t + c / t, K, rel); });
});

// 8. группировка: (a^x − b^x)(b^{x+i} − 1)(b^{x+j} − 1) ≤ 0, записано суммой шести слагаемых
P16.push(() => {
  const [a, b] = pick([[5, 3], [3, 2], [5, 2], [7, 3], [7, 2]]); const i = pick([1, 2]), j = i + pick([1, 2]); const rel = pick(["<=", ">=", "<", ">"]);
  const bi = b ** i, bj = b ** j; // (b^i t − 1)(b^j t − 1) = b^{i+j} t² − (b^i + b^j) t + 1, t=b^x; умножаем на (a^x − b^x)
  const T = (coef, base, e) => cf(coef, e === 0 ? "" : `${base}^{${e === 1 ? "x" : e}}`);
  const text = lead(`${cf(bi * bj, `${a * b * b}^x`)}${cf(-bi * bj, `${b ** 3}^x`)}${cf(-(bi + bj), `${a * b}^x`)}${cf(bi + bj, `${b * b}^x`)}+${a}^x-${b}^x`) + `${REL[rel]}0`;
  const fac = [R(0, "0"), R(-i, `-${i}`), R(-j, `-${j}`)];
  const { S, txt } = solveRat(fac, rel, 1, "x");
  const steps = [`Группируем: $${bi * bj}\\cdot${b * b}^x\\,(${a}^x-${b}^x)-${bi + bj}\\cdot${b}^x\\,(${a}^x-${b}^x)+(${a}^x-${b}^x)${REL[rel]}0$, $(${a}^x-${b}^x)(${bi * bj}\\cdot${b * b}^x-${bi + bj}\\cdot${b}^x+1)${REL[rel]}0$.`,
    `$${bi * bj}\\cdot${b * b}^x-${bi + bj}\\cdot${b}^x+1=(${b}^{x+${i}}-1)(${b}^{x+${j}}-1)$, поэтому $(${a}^x-${b}^x)(${b}^{x+${i}}-1)(${b}^{x+${j}}-1)${REL[rel]}0$.`,
    `Метод рационализации: $${a}^x-${b}^x=${b}^x\\left(\\left(\\dfrac{${a}}{${b}}\\right)^x-1\\right)$ имеет знак $x$; $${b}^{x+${i}}-1$ — знак $x+${i}$; $${b}^{x+${j}}-1$ — знак $x+${j}$. Получаем $x(x+${i})(x+${j})${REL[rel]}0$.`, txt];
  return mk(text, steps, S, (x) => cmp((a ** x - b ** x) * (b ** (x + i) - 1) * (b ** (x + j) - 1), 0, rel));
});

// 9. квадратное относительно t = b^{g(x)}, g(x) = −x² + 2vx + (M − v²)
P16.push(() => {
  const b = pick([2, 3, 5]); const v = int(1, 4); const M = int(3, 5); const j = pick([M, M - 1]); const i = int(0, j - 1); if (i >= j) return P16[8]();
  const bi = b ** i, bj = b ** j; const c0 = M - v * v; const g = `${v === 0 ? "" : `${2 * v}x`}-x^2${cf(c0, "")}`; // 2vx − x² + c0
  const gT = `${2 * v}x-x^2${cf(c0, "")}`; const rel = pick([">=", "<=", ">", "<"]);
  const text = `${pow2(b)}^{${gT}}-${bi + bj}\\cdot${b}^{${gT}}+${bi * bj}${REL[rel]}0`;
  // t ≤ bi или t ≥ bj (для ≥); g ≤ i: x² − 2vx + (i − c0) ≥ 0, корни v ± sqrt(v² − i + c0) = v ± sqrt(M − i)
  const D1 = M - i, D2 = M - j; const d1 = sqrt(D1), d2 = sqrt(D2); const sq = (d, s) => { const DD = d === d1 ? D1 : D2; return Number.isInteger(d) ? String(v + s * d) : `${v}${s > 0 ? "+" : "-"}\\sqrt{${DD}}`; };
  const ge = rel === ">=" || rel === ">"; const st = rel === ">" || rel === "<";
  const strictIn = st; // t ≤ bi: g ≤ i: (x − (v−d1))(x − (v+d1)) ≥ 0
  let X;
  const out1 = norm([I(-INF, v - d1, false, !strictIn, "-\\infty", sq(d1, -1)), I(v + d1, INF, !strictIn, false, sq(d1, 1), "+\\infty")]);
  const in2 = M - j === 0 ? (strictIn ? [] : [I(v, v, true, true, String(v), String(v))]) : [I(v - d2, v + d2, !strictIn, !strictIn, sq(d2, -1), sq(d2, 1))];
  const mid1 = [I(v - d1, v + d1, strictIn ? false : false, false, sq(d1, -1), sq(d1, 1))]; // bi < t < bj  ⇔ i < g < j
  const mid = intersect([I(v - d1, v + d1, !st && false, !st && false, sq(d1, -1), sq(d1, 1))], M - j === 0 ? without([I(-INF, INF, false, false)], v) : norm([I(-INF, v - d2, false, !st, "-\\infty", sq(d2, -1)), I(v + d2, INF, !st, false, sq(d2, 1), "+\\infty")]));
  X = ge ? norm([...out1, ...in2]) : mid;
  if (!ge) { // i ≤ g ≤ j: первое — отрезок [v−d1; v+d1]; второе — g ≤ j: при j = M выполнено всегда (строгое исключает x = v)
    X = intersect(norm([I(v - d1, v + d1, !st, !st, sq(d1, -1), sq(d1, 1))]), M - j === 0 ? (st ? without([I(-INF, INF, false, false)], v) : [I(-INF, INF, false, false)]) : norm([I(-INF, v - d2, false, !st, "-\\infty", sq(d2, -1)), I(v + d2, INF, !st, false, sq(d2, 1), "+\\infty")])); }
  const steps = [`Пусть $t=${b}^{${gT}}$, $t>0$. Тогда $${pow2(b)}^{${gT}}=t^2$ и $t^2-${bi + bj}t+${bi * bj}${REL[rel]}0$, $(t-${bi})(t-${bj})${REL[rel]}0$.`,
    ge ? `$t${REL[rel === ">" ? "<" : "<="]}${bi}$ или $t${REL[rel]}${bj}$. Так как $${b}^{${gT}}=t$ и функция $${b}^u$ возрастает: $${gT}${REL[rel === ">" ? "<" : "<="]}${i}$ или $${gT}${REL[rel]}${j}$.`
      : `$${bi}${REL[rel]}t${REL[rel]}${bj}$, то есть $${i}${REL[rel]}${gT}${REL[rel]}${j}$.`,
    `Первое: $x^2-${2 * v}x${cf(i - c0, "")}${REL[ge ? (rel === ">" ? ">" : ">=") : rel]}0$, корни $x=${sq(d1, -1)}$ и $x=${sq(d1, 1)}$. Второе: $x^2-${2 * v}x${cf(j - c0, "")}${REL[ge ? (rel === ">" ? "<" : "<=") : flip(rel)]}0$${M - j === 0 ? `, то есть $(x-${v})^2${REL[ge ? (rel === ">" ? "<" : "<=") : flip(rel)]}0$` : `, корни $x=${sq(d2, -1)}$ и $x=${sq(d2, 1)}$`}.`,
    `Объединяя, получаем ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { const t = b ** (2 * v * x - x * x + c0); return cmp(t * t - (bi + bj) * t + bi * bj, 0, rel); });
});

// 10. рационализация показательных: (b^{P(x)} − b^{Q(x)})/(c^{x−d} − 1) ≤ 0
P16.push(() => {
  const b = pick([2, 3, 5]), c = pick([2, 3, 5, 7]); const r1 = int(-3, 0), r2 = int(r1 + 1, 3); const kq = pick([1, 1, 2]); // P − Q = kq(x − r1)(x − r2) = kq x² − kq(r1+r2) x + kq r1 r2
  const Q = [pick([1, -1, 2]), int(-3, 3), int(-5, 5)]; const D = [kq, -kq * (r1 + r2), kq * r1 * r2]; if (Q[0] + D[0] === 0) Q[0] = 2; const Pc = Q.map((q, i) => q + D[i]);
  let d; do d = int(-2, 3); while (d === r1 || d === r2); const rel = pick(["<=", ">=", "<", ">"]);
  const text = `\\dfrac{${b}^{${poly(Pc)}}-${b}^{${poly(Q)}}}{${c}^{x${cf(-d, "")}}-1}${REL[rel]}0`;
  const fac = [R(r1), R(r2), R(d, undefined, 1, true)];
  const { S, txt } = solveRat(fac, rel, 1, "x");
  const steps = [`Метод рационализации: знак разности $${b}^{u}-${b}^{w}$ совпадает со знаком $u-w$, знак $${c}^{u}-1$ — со знаком $u$ (основания больше $1$).`,
    `$(${poly(Pc)})-(${poly(Q)})=${poly(D)}=${kq === 1 ? "" : kq}${fx(r1)}${fx(r2)}$, поэтому неравенство равносильно $\\dfrac{${fx(r1)}${fx(r2)}}{x${cf(-d, "")}}${REL[rel]}0$.`, txt];
  return mk(text, steps, S, (x) => { const den = c ** (x - d) - 1; if (Math.abs(den) < 1e-12) return null; const P = Pc[0] * x * x + Pc[1] * x + Pc[2], Qv = Q[0] * x * x + Q[1] * x + Q[2]; return cmp((b ** P - b ** Qv) / den, 0, rel); });
});

// 11. (b^{g(x)} − 1)·log_c((x−m)² + 1) ≥ 0
P16.push(() => {
  const b = pick([2, 3, 5]); const r1 = int(-2, 2), r2 = int(r1 + 1, 4); const m = pick([r1, r2, int(r1 + 1, r2 - 1 < r1 + 1 ? r1 + 1 : r2 - 1), int(-3, 5)]);
  const c = pick([2, 3, 0.5]); const rel = pick([">=", "<=", ">", "<"]);
  const g = poly([-1, r1 + r2, -r1 * r2]); // −(x − r1)(x − r2)
  const h = poly([1, -2 * m, m * m + 1]);
  const text = `\\left(${b}^{${g}}-1\\right)\\cdot\\log_{${bTex(c)}}\\left(${h}\\right)${REL[rel]}0`;
  const fac = [R(r1), R(r2), R(m, undefined, 2)]; const sign = c > 1 ? -1 : 1; // g = −(x−r1)(x−r2), log ~ (c−1)(x−m)²
  const { S, txt } = solveRat(fac, rel, sign, "x");
  const steps = [`Область определения: $${h}=${m === 0 ? "x^2" : `(x${cf(-m, "")})^2`}+1>0$ при всех $x$.`, `Метод рационализации: знак $${b}^{u}-1$ совпадает со знаком $u$, знак $\\log_{${bTex(c)}}w$ — со знаком $(${bTex(c)}-1)(w-1)$.`,
    `$${g}=-${fx(r1)}${fx(r2)}$, $${h}-1=${m === 0 ? "x^2" : `(x${cf(-m, "")})^2`}$${c < 1 ? `, $${bTex(c)}-1<0$` : ""}. Неравенство равносильно $${c > 1 ? "-" : ""}${fx(r1)}${fx(r2)}${m === 0 ? "x^2" : `(x${cf(-m, "")})^2`}${REL[rel]}0$${sign < 0 ? `, то есть $${fx(r1)}${fx(r2)}${m === 0 ? "x^2" : `(x${cf(-m, "")})^2`}${REL[flip(rel)]}0$` : ""}.`,
    sign < 0 ? solveRat(fac, flip(rel), 1, "x").txt : txt];
  const S2 = sign < 0 ? solveRat(fac, flip(rel), 1, "x").S : S;
  return mk(text, steps, S2, (x) => cmp((b ** (-(x - r1) * (x - r2)) - 1) * lg(c, (x - m) ** 2 + 1), 0, rel));
});

// 12. (px − q)·log_{k(x−r)+1}((x − r)² + 1) ≥ 0  и  (q − px)·log_{−(x−r1)(x−r2)}(x − r1) ≥ 0
P16.push(() => {
  const rel = pick([">=", "<=", ">", "<"]); const strict = rel === ">" || rel === "<";
  if (pick([0, 1])) {
    const r = int(2, 6), k = pick([2, 4, 5]); const p = 2 * k, q = p * r - 1; const s = q / p; // s = r − 1/(2k)
    const base = poly([k, 1 - k * r]); const arg = poly([1, -2 * r, r * r + 1]);
    const text = `(${p}x-${q})\\cdot\\log_{${base}}\\left(${arg}\\right)${REL[rel]}0`;
    const odz = [I(r - 1 / k, INF, false, false, frac(k * r - 1, k), "+\\infty")]; const ODZ = without(odz, r);
    const fac = [R(s, frac(q, p)), R(r, undefined, 3)]; const { S, txt } = solveRat(fac, rel, 1, "x");
    const X = intersect(S, ODZ);
    const steps = [`Область определения: основание $${base}>0$ и $${base}\\ne1$, то есть $x>${frac(k * r - 1, k)}$ и $x\\ne${r}$; аргумент $${arg}=(x-${r})^2+1>0$.`,
      `Метод рационализации: $\\log_{a}w$ имеет знак $(a-1)(w-1)$. $${base}-1=${k}(x-${r})$, $${arg}-1=(x-${r})^2$. Неравенство равносильно $(${p}x-${q})\\cdot${k}(x-${r})(x-${r})^2${REL[rel]}0$, то есть $(${p}x-${q})(x-${r})^3${REL[rel]}0$.`, txt,
      `С учётом области определения: ${setTex(X)}.`];
    return mk(text, steps, X, (x) => { const bs = k * (x - r) + 1; if (bs <= 1e-9 || Math.abs(bs - 1) < 1e-12) return null; return cmp((p * x - q) * lg(bs, (x - r) ** 2 + 1), 0, rel); });
  }
  const r1 = int(0, 3), r2 = r1 + 2; const mid = r1 + 1; const s = mid + 0.5; // корень линейного множителя
  const base = poly([-1, r1 + r2, -r1 * r2]); const text = `(${2 * s}-2x)\\cdot\\log_{${base}}${r1 === 0 ? "x" : `(x-${r1})`}${REL[rel]}0`;
  const ODZ = without([I(r1, r2, false, false)], mid);
  const fac = [R(s, frac(2 * s, 2)), R(mid, undefined, 3)]; const { S, txt } = solveRat(fac, rel, 1, "x"); const X = intersect(S, ODZ);
  const steps = [`Область определения: $${base}>0$, то есть $-(x-${r1})(x-${r2})>0$, $${r1}<x<${r2}$; $${base}\\ne1$, то есть $x\\ne${mid}$ (так как $${base}-1=-(x-${mid})^2$); $${r1 === 0 ? "x" : `x-${r1}`}>0$.`,
    `Метод рационализации: $(${2 * s}-2x)\\cdot(${base}-1)(${r1 === 0 ? "x" : `x-${r1}`}-1)${REL[rel]}0$, $(${2 * s}-2x)\\cdot(-(x-${mid})^2)(x-${mid})${REL[rel]}0$, $(2x-${2 * s})(x-${mid})^3${REL[rel]}0$.`, txt,
    `С учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { const bs = -(x - r1) * (x - r2); if (bs <= 1e-9 || Math.abs(bs - 1) < 1e-12 || x - r1 <= 1e-9) return null; return cmp((2 * s - 2 * x) * lg(bs, x - r1), 0, rel); });
});

// 13. 2·log_{((x−m)²+1)²}(A) ≤ log_{(x−m)²+1}(B), A − B = x(x − n)
P16.push(() => {
  const m = int(1, 5), n = int(m + 1, 9); const c = pick([2, 3, 5]); const d = pick([1, 2, 3, 5]); const rel = pick(["<=", "<"]);
  const base = poly([1, -2 * m, m * m + 1]); const A = `${c}x^2+${d}`, B = poly([c - 1, n, d]).replace(/^\+/, "");
  const text = `2\\log_{\\left(${base}\\right)^2}\\left(${A}\\right)${REL[rel]}\\log_{${base}}\\left(${B}\\right)`;
  const fac = [R(0, "0"), R(n), R(m, undefined, 2)]; const { S, txt } = solveRat(fac, rel, 1, "x");
  const X = without(S, m);
  const steps = [`Область определения: $${base}=(x-${m})^2+1>0$, основание не равно $1$ при $x\\ne${m}$; $${A}>0$; $${B}>0$ (на найденном множестве это выполнено: при $x\\ge0$ все слагаемые неотрицательны).`,
    `$2\\log_{a^2}w=\\log_{a}w$, поэтому $\\log_{${base}}(${A})${REL[rel]}\\log_{${base}}(${B})$.`,
    `Метод рационализации: $(${base}-1)\\left((${A})-(${B})\\right)${REL[rel]}0$, $(x-${m})^2(x^2-${n}x)${REL[rel]}0$, $x(x-${n})(x-${m})^2${REL[rel]}0$.`, txt, `Исключаем $x=${m}$: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { const bs = (x - m) ** 2 + 1; if (Math.abs(bs - 1) < 1e-12) return null; const Bv = (c - 1) * x * x + n * x + d; if (Bv <= 0) return null; return cmp(2 * lg(bs * bs, c * x * x + d), lg(bs, Bv), rel); });
});

// 14. (x − a)·log_{x+m}(x + m − 1)·log_c(x + m)² ≤ 0
P16.push(() => {
  const m = int(2, 6); const a = int(3 - m, 4); const c = pick([2, 3, 5]); const rel = pick(["<=", ">=", "<", ">"]);
  const text = `${fx(a)}\\cdot\\log_{x+${m}}(x+${m - 1})\\cdot\\log_{${c}}(x+${m})^2${REL[rel]}0`;
  const ODZ = [I(1 - m, INF, false, false)];
  const fac = [R(a), R(2 - m)]; const { S, txt } = solveRat(fac, rel, 1, "x"); const X = intersect(S, ODZ);
  const steps = [`Область определения: $x+${m - 1}>0$, $x+${m}>0$, $x+${m}\\ne1$, то есть $x>${1 - m}$.`,
    `Метод рационализации: $${fx(a)}\\cdot(x+${m}-1)(x+${m - 1}-1)\\cdot\\left((x+${m})^2-1\\right)${REL[rel]}0$, $${fx(a)}(x+${m - 1})${fx(2 - m)}(x+${m - 1})(x+${m + 1})${REL[rel]}0$.`,
    `При $x>${1 - m}$ множители $(x+${m - 1})^2$ и $x+${m + 1}$ положительны, поэтому $${fx(a)}${fx(2 - m)}${REL[rel]}0$.`, txt, `С учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { if (x + m - 1 <= 0 || Math.abs(x + m - 1) < 1e-12) return null; return cmp((x - a) * lg(x + m, x + m - 1) * lg(c, (x + m) ** 2), 0, rel); });
});

// 15. (log_a Q(x) − k)/log_c(x + m) ≤ 0  (Q — квадратный трёхчлен)
P16.push(() => {
  let a, k, u, v, w, Q, r1, r2, guard = 0;
  do { a = pick([2, 3, 5]); k = pick([1, 2]); v = int(2, 6); u = 2 * v + pick([3, 5, 7]); w = 2; // Q − a^k = (2x − u)(x − v)
    Q = [2, -(u + 2 * v), u * v + a ** k]; const D = Q[1] * Q[1] - 4 * Q[0] * Q[2]; if (D <= 0 || !Number.isInteger(sqrt(D))) continue; r1 = (-Q[1] - sqrt(D)) / 4; r2 = (-Q[1] + sqrt(D)) / 4; break; } while (++guard < 300);
  if (guard >= 300) return P16[0]();
  const mm = int(1, 6); // x + mm > 0 ⇒ x > −mm; полюс x = 1 − mm левее r1
  const c = pick([2, 3, 7]); const rel = pick(["<=", ">=", "<", ">"]);
  const text = `\\dfrac{\\log_{${a}}(${poly(Q)})-${k}}{\\log_{${c}}(x+${mm})}${REL[rel]}0`;
  const ODZ = without(norm([I(-mm, r1, false, false, String(-mm), numTex(r1)), I(r2, INF, false, false, numTex(r2))]), 1 - mm);
  const fac = [R(u / 2, frac(u, 2)), R(v), R(1 - mm, undefined, 1, true)]; const { S, txt } = solveRat(fac, rel, 1, "x"); const X = intersect(S, ODZ);
  const steps = [`Область определения: $${poly(Q)}>0$, то есть $2${fx(r1)}${fx(r2)}>0$, $x<${numTex(r1)}$ или $x>${numTex(r2)}$; $x+${mm}>0$ и $x+${mm}\\ne1$, то есть $x>${-mm}$, $x\\ne${1 - mm}$.`,
    `$\\log_{${a}}(${poly(Q)})-${k}=\\log_{${a}}(${poly(Q)})-\\log_{${a}}${a ** k}$. Метод рационализации (основания больше $1$): $\\dfrac{${poly(Q)}-${a ** k}}{x+${mm}-1}${REL[rel]}0$, $\\dfrac{(2x-${u})(x-${v})}{x${cf(mm - 1, "")}}${REL[rel]}0$.`, txt,
    `С учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { const q = 2 * x * x + Q[1] * x + Q[2]; if (q <= 0 || x + mm <= 0 || Math.abs(x + mm - 1) < 1e-12) return null; return cmp((lg(a, q) - k) / lg(c, x + mm), 0, rel); });
});

// 16. log_a(px − q)/log_a(x − m) ≥ 1
P16.push(() => {
  const a = pick([2, 3, 5]); const m = int(2, 7); const p = pick([3, 4, 5]); const q = p * m + pick([1, 2]); // px − q > 0 ⇔ x > q/p > m
  const rel = pick([">=", "<=", ">", "<"]);
  const text = `\\dfrac{\\log_{${a}}(${p}x-${q})}{\\log_{${a}}(x-${m})}${REL[rel]}1`;
  const x0 = q / p; const ODZ = without([I(x0, INF, false, false, frac(q, p))], m + 1);
  // (px − q) − (x − m) = (p−1)x − (q − m); корень (q − m)/(p − 1)
  const s = (q - m) / (p - 1); const fac = [R(s, frac(q - m, p - 1)), R(m + 1, undefined, 1, true)]; const { S, txt } = solveRat(fac, rel, 1, "x"); const X = intersect(S, ODZ);
  const steps = [`Область определения: $${p}x-${q}>0$, $x-${m}>0$, $x-${m}\\ne1$, то есть $x>${frac(q, p)}$, $x\\ne${m + 1}$.`,
    `Переносим $1$: $\\dfrac{\\log_{${a}}(${p}x-${q})-\\log_{${a}}(x-${m})}{\\log_{${a}}(x-${m})}${REL[rel]}0$. Метод рационализации: $\\dfrac{(${p}x-${q})-(x-${m})}{(x-${m})-1}${REL[rel]}0$, $\\dfrac{${p - 1}x-${q - m}}{x-${m + 1}}${REL[rel]}0$.`, txt,
    `С учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { if (p * x - q <= 0 || x - m <= 0 || Math.abs(x - m - 1) < 1e-12) return null; return cmp(lg(a, p * x - q) / lg(a, x - m), 1, rel); });
});

// 17. log_{1 − 1/(x−c)²}(R(x)) ≤ 0, R = (x² + px + q)/((x − c)(x − d))
P16.push(() => {
  const c = int(1, 3), d = c + pick([1, 2]); let p, q; do { p = int(1, 7); q = int(2, 9); } while (p * p >= 4 * q);
  // R − 1 = ((p + c + d)x + q − cd)/((x−c)(x−d)); корень s = −(q − cd)/(p + c + d)
  const num1 = p + c + d, num0 = q - c * d; const s = -num0 / num1; const rel = pick(["<=", ">=", "<", ">"]);
  const base = `1-\\dfrac{1}{(x${cf(-c, "")})^2}`; const Rn = poly([1, p, q]), Rd = poly([1, -(c + d), c * d]);
  const text = `\\log_{${base}}\\left(\\dfrac{${Rn}}{${Rd}}\\right)${REL[rel]}0`;
  // ОДЗ: (x−c)² > 1 → x < c−1 или x > c+1; R > 0 ⇔ (x−c)(x−d) > 0 (числитель > 0 всегда)
  const ODZ = intersect(norm([I(-INF, c - 1, false, false), I(c + 1, INF, false, false)]), norm([I(-INF, c, false, false), I(d, INF, false, false)]));
  // (base − 1)(R − 1) rel 0 ⇔ −(R − 1)/(x−c)² rel 0 ⇔ (R−1) flip(rel) 0 ⇔ (num1 x + num0)/((x−c)(x−d)) flip(rel) 0
  const fac = [R(s, frac(-num0, num1)), R(c, undefined, 1, true), R(d, undefined, 1, true)]; const { S, txt } = solveRat(fac, flip(rel), 1, "x"); const X = intersect(S, ODZ);
  const steps = [`Область определения: основание $${base}>0$ и $\\ne1$, то есть $(x${cf(-c, "")})^2>1$: $x<${c - 1}$ или $x>${c + 1}$; аргумент положителен: $${Rn}>0$ при всех $x$ (дискриминант отрицателен), значит, $(x${cf(-c, "")})(x${cf(-d, "")})>0$.`,
    `Метод рационализации: $\\left(${base}-1\\right)\\left(\\dfrac{${Rn}}{${Rd}}-1\\right)${REL[rel]}0$, $-\\dfrac{1}{(x${cf(-c, "")})^2}\\cdot\\dfrac{${lead(cf(num1, "x"))}${cf(num0, "")}}{(x${cf(-c, "")})(x${cf(-d, "")})}${REL[rel]}0$, откуда $\\dfrac{${lead(cf(num1, "x"))}${cf(num0, "")}}{(x${cf(-c, "")})(x${cf(-d, "")})}${REL[flip(rel)]}0$.`, txt,
    `С учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { const bs = 1 - 1 / (x - c) ** 2; if (!(bs > 0) || Math.abs(bs - 1) < 1e-12) return null; const Rv = (x * x + p * x + q) / ((x - c) * (x - d)); if (!(Rv > 0)) return null; return cmp(lg(bs, Rv), 0, rel); });
});

// 18. log_a(a^i x)·log_b(b^j x)/(k x² − |x|) ≤ 0
P16.push(() => {
  const [a, b] = pick([[3, 4], [2, 3], [2, 5], [3, 2], [5, 2]]); const i = pick([1, 2]), j = pick([1, 2, 3]); const k = pick([2, 3, 5, 6, 7]); const rel = pick(["<=", ">=", "<", ">"]);
  const text = `\\dfrac{\\log_{${a}}(${a ** i}x)\\cdot\\log_{${b}}(${b ** j}x)}{${k}x^2-|x|}${REL[rel]}0`;
  const r1 = 1 / a ** i, r2 = 1 / b ** j, r3 = 1 / k; if (r1 === r2 || r1 === r3 || r2 === r3) return P16[17]();
  const fac = [R(r1, `\\dfrac{1}{${a ** i}}`), R(r2, `\\dfrac{1}{${b ** j}}`), R(r3, `\\dfrac{1}{${k}}`, 1, true), R(0, "0", 1, true)]; const { S, txt } = solveRat(fac, rel, 1, "x"); const X = intersect(S, [I(0, INF, false, false, "0")]);
  const steps = [`Область определения: $x>0$ (аргументы логарифмов), $${k}x^2-|x|\\ne0$. При $x>0$ имеем $|x|=x$ и $${k}x^2-|x|=x(${k}x-1)$.`,
    `Метод рационализации: $\\log_{${a}}(${a ** i}x)$ имеет знак $${a ** i}x-1$, $\\log_{${b}}(${b ** j}x)$ — знак $${b ** j}x-1$. Неравенство равносильно $\\dfrac{(${a ** i}x-1)(${b ** j}x-1)}{x(${k}x-1)}${REL[rel]}0$ при $x>0$.`, txt,
    `С учётом $x>0$: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { if (x <= 0) return null; const den = k * x * x - Math.abs(x); if (Math.abs(den) < 1e-12) return null; return cmp(lg(a, a ** i * x) * lg(b, b ** j * x) / den, 0, rel); });
});

// 19. (ab)^x − b·a^x ... : (a^x − b)(b^x − a) над x(c − x)
P16.push(() => {
  const [a, b] = pick([[3, 5], [2, 3], [2, 5], [3, 7], [2, 7]]); const c = pick([2, 3]); const rel = pick([">=", "<=", ">", "<"]); // a<b
  // (a^x − b)(b^x − a) = (ab)^x − a·a^x − b·b^x + ab
  const text = `\\dfrac{${a * b}^x-${a}^{x+1}-${b}^{x+1}+${a * b}}{-x^2+${c}x}${REL[rel]}0`;
  const l1 = logTex(a, b), l2 = logTex(b, a); // l1 = log_a b > 1, l2 = log_b a < 1
  const fac = [R(l1.v, l1.tex), R(l2.v, l2.tex), R(0, "0", 1, true), R(c, undefined, 1, true)]; const { S, txt } = solveRat(fac, flip(rel), 1, "x");
  const steps = [`Группируем числитель: $${a}^x\\cdot${b}^x-${a}\\cdot${a}^x-${b}\\cdot${b}^x+${a * b}=${a}^x(${b}^x-${a})-${b}(${b}^x-${a})=(${a}^x-${b})(${b}^x-${a})$; знаменатель $-x^2+${c}x=-x(x-${c})$.`,
    `Метод рационализации: $${a}^x-${b}=${a}^x-${a}^{\\log_{${a}}${b}}$ имеет знак $x-\\log_{${a}}${b}$, $${b}^x-${a}$ — знак $x-\\log_{${b}}${a}$. Получаем $\\dfrac{(x-\\log_{${a}}${b})(x-\\log_{${b}}${a})}{-x(x-${c})}${REL[rel]}0$, то есть $\\dfrac{(x-\\log_{${a}}${b})(x-\\log_{${b}}${a})}{x(x-${c})}${REL[flip(rel)]}0$.`,
    `Расположим точки: $0<\\log_{${b}}${a}<1<\\log_{${a}}${b}<${c}$ (так как $${b}^0<${a}<${b}$ и $${a}^1<${b}<${a}^{${c}}$).`, txt];
  if (!(a ** c > b)) return P16[18]();
  return mk(text, steps, S, (x) => { const den = -x * x + c * x; if (Math.abs(den) < 1e-12) return null; return cmp((a ** x - b) * (b ** x - a) / den, 0, rel); });
});

// 20. log_{(√p+√q)/r} c ≥ log_{...}(d − b^x)
P16.push(() => {
  const [p, q, r] = pick([[2, 13, 5], [5, 11, 5], [3, 13, 5], [6, 10, 5], [2, 7, 4], [3, 11, 5], [2, 11, 5]]); // основание > 1
  const b = pick([2, 3, 5]); const k = int(0, 2); const c = b ** k; const d = c + pick([1, 2, 3, 4]); const rel = pick([">=", ">"]); const strict = rel === ">";
  const base = `\\frac{\\sqrt{${p}}+\\sqrt{${q}}}{${r}}`;
  const text = `\\log_{${base}}${c}${REL[rel]}\\log_{${base}}(${d}-${b}^x)`;
  const ld = logTex(b, d); const X = [I(k, ld.v, !strict, false, String(k), ld.tex)];
  const steps = [`Сравним основание с $1$: $\\sqrt{${p}}+\\sqrt{${q}}>${r}$, так как $(\\sqrt{${p}}+\\sqrt{${q}})^2=${p + q}+2\\sqrt{${p * q}}>${r * r}$ (достаточно $2\\sqrt{${p * q}}>${r * r - p - q}$, то есть $${4 * p * q}>${(r * r - p - q) ** 2}$). Значит, основание больше $1$ и логарифм возрастает.`,
    `Неравенство равносильно системе $0<${d}-${b}^x${REL[rel === ">=" ? "<=" : "<"]}${c}$: $${b}^x<${d}$ и $${b}^x${REL[rel === ">=" ? ">=" : ">"]}${d - c}$.`,
    `$${b}^x${REL[rel === ">=" ? ">=" : ">"]}${d - c}=${b}^{${k}}$ даёт $x${REL[rel === ">=" ? ">=" : ">"]}${k}$; $${b}^x<${d}$ даёт $x<${ld.tex}$. ${setTex(X)}.`];
  if (!(d - c === b ** k)) return P16[19]();
  return mk(text, steps, X, (x) => { const w = d - b ** x; if (w <= 0) return null; return cmp(lg(1.5, c), lg(1.5, w), rel); });
});

// =====================================================================
// Логарифмические — замена t = log_a x
// =====================================================================
const backLog = (a, S) => { const X = mapLog(S, a); return { X, txt: `Возвращаемся к $x$: $t=${lgN(a)}x$, функция возрастает, поэтому ${setTex(X)}.` }; };
const lgN = (a) => (a === 10 ? "\\lg " : `\\log_{${a}}`);
const LOG_ODZ = (a) => `Область определения: $x>0$. Пусть $t=${lgN(a)}x$.`;

// 21. (t + p)²/(t² − q²) ≥ 0   и   (c t² − d)/(t² − q²) ≥ k с d = k q²
P16.push(() => {
  const a = pick([2, 3, 4, 10]); const q = pick([1, 2, 3]); const rel = pick([">=", "<=", ">", "<"]); const L = lgN(a);
  if (pick([0, 1])) {
    let p; do p = pick([-3, -2, -1, 1, 2, 3]); while (Math.abs(p) === q);
    const text = `\\dfrac{(${L}x${cf(p, "")})^2}{${L}^2x-${q * q}}${REL[rel]}0`;
    const fac = [R(-p, undefined, 2), R(q, undefined, 1, true), R(-q, undefined, 1, true)]; const { S, txt } = solveRat(fac, rel);
    const steps = [LOG_ODZ(a), `$\\dfrac{(t${cf(p, "")})^2}{t^2-${q * q}}${REL[rel]}0$, $\\dfrac{(t${cf(p, "")})^2}{(t-${q})(t+${q})}${REL[rel]}0$.`, txt]; const { X, txt: back } = backLog(a, S); steps.push(back);
    return mk(text, steps, X, (x) => { if (x <= 0) return null; const t = lg(a, x); const den = t * t - q * q; if (Math.abs(den) < 1e-12) return null; return cmp((t + p) ** 2 / den, 0, rel); });
  }
  const k = pick([1, 2, 3]), c = k + pick([1, 2]); const d = k * q * q;
  const text = `\\dfrac{${c}${L}^2x-${d}}{${L}^2x-${q * q}}${REL[rel]}${k}`;
  const fac = [R(0, "0", 2), R(q, undefined, 1, true), R(-q, undefined, 1, true)]; const { S, txt } = solveRat(fac, rel);
  const steps = [LOG_ODZ(a), `$\\dfrac{${c}t^2-${d}}{t^2-${q * q}}-${k}${REL[rel]}0$, $\\dfrac{${c}t^2-${d}${cf(-k, "t^2")}+${d}}{t^2-${q * q}}${REL[rel]}0$, $\\dfrac{${c - k === 1 ? "" : c - k}t^2}{(t-${q})(t+${q})}${REL[rel]}0$.`, txt]; const { X, txt: back } = backLog(a, S); steps.push(back);
  return mk(text, steps, X, (x) => { if (x <= 0) return null; const t = lg(a, x); const den = t * t - q * q; if (Math.abs(den) < 1e-12) return null; return cmp((c * t * t - d) / den, k, rel); });
});

// 22. многочлен от t: t(t − p)²(t − q) ≥ 0
P16.push(() => {
  const a = pick([2, 3, 10]); const p = pick([1, 2]), q = p + pick([1, 2]); const rel = pick([">=", "<=", ">", "<"]); const L = lgN(a);
  const cs = [1, -(2 * p + q), p * p + 2 * p * q, -p * p * q, 0]; // t⁴ ... t
  const T = (c, e) => cf(c, e === 1 ? `${L}x` : `${L}^${e}x`);
  const text = lead(`${T(cs[0], 4)}${T(cs[1], 3)}${T(cs[2], 2)}${T(cs[3], 1)}`) + `${REL[rel]}0`;
  const fac = [R(0, "0"), R(p, undefined, 2), R(q)]; const { S, txt } = solveRat(fac, rel);
  const steps = [LOG_ODZ(a), `$${poly(cs, "t")}${REL[rel]}0$, $t\\,(t^3${cf(cs[1], "t^2")}${cf(cs[2], "t")}${cf(cs[3], "")})${REL[rel]}0$.`,
    `$t^3${cf(cs[1], "t^2")}${cf(cs[2], "t")}${cf(cs[3], "")}=(t-${p})^2(t-${q})$ (проверяется раскрытием скобок), поэтому $t(t-${p})^2(t-${q})${REL[rel]}0$.`, txt]; const { X, txt: back } = backLog(a, S); steps.push(back);
  return mk(text, steps, X, (x) => { if (x <= 0) return null; const t = lg(a, x); return cmp(t * (t - p) ** 2 * (t - q), 0, rel); });
});

// 23. (log_a(a^k x) − 1)/(log_a²x − log_a x^n) ≥ 0
P16.push(() => {
  const a = pick([2, 3, 6, 5]); const k = pick([1, 2, 3]), n = pick([2, 3, 4]); const rel = pick([">=", "<=", ">", "<"]); const L = lgN(a); const m = k - 1;
  const text = `\\dfrac{${L}(${a ** k}x)-1}{${L}^2x-${L}x^{${n}}}${REL[rel]}0`;
  const fac = [R(-m, undefined), R(0, "0", 1, true), R(n, undefined, 1, true)]; const { S, txt } = solveRat(fac, rel);
  const steps = [LOG_ODZ(a) + ` Тогда $${L}(${a ** k}x)=${k}+t$, $${L}x^{${n}}=${n}t$.`, `$\\dfrac{t${cf(m, "")}}{t^2-${n}t}${REL[rel]}0$, $\\dfrac{t${cf(m, "")}}{t(t-${n})}${REL[rel]}0$.`, txt]; const { X, txt: back } = backLog(a, S); steps.push(back);
  return mk(text, steps, X, (x) => { if (x <= 0) return null; const t = lg(a, x); const den = t * t - n * t; if (Math.abs(den) < 1e-12) return null; return cmp((k + t - 1) / den, 0, rel); });
});

// 24. t/(t − n) ≥ p/t + q/(t² − n t) → (t − r)²/(t(t − n))
P16.push(() => {
  const a = pick([2, 3, 5]); const n = pick([2, 3, 4]); let r; do r = pick([1, 2, 3]); while (r === n); const p = 2 * r, q = 2 * r * n - r * r; const rel = pick([">=", "<=", ">", "<"]); const L = lgN(a);
  const text = `\\dfrac{${L}x}{${L}\\left(\\dfrac{x}{${a ** n}}\\right)}${REL[rel]}\\dfrac{${p}}{${L}x}+\\dfrac{${q}}{${L}^2x-${L}x^{${n}}}`;
  const fac = [R(r, undefined, 2), R(0, "0", 1, true), R(n, undefined, 1, true)]; const { S, txt } = solveRat(fac, rel);
  const steps = [LOG_ODZ(a) + ` Тогда $${L}\\dfrac{x}{${a ** n}}=t-${n}$, $${L}x^{${n}}=${n}t$.`, `$\\dfrac{t}{t-${n}}-\\dfrac{${p}}{t}-\\dfrac{${q}}{t(t-${n})}${REL[rel]}0$, $\\dfrac{t^2-${p}(t-${n})-${q}}{t(t-${n})}${REL[rel]}0$, $\\dfrac{t^2-${p}t+${p * n - q}}{t(t-${n})}${REL[rel]}0$, $\\dfrac{(t-${r})^2}{t(t-${n})}${REL[rel]}0$.`, txt];
  const { X, txt: back } = backLog(a, S); steps.push(back);
  return mk(text, steps, X, (x) => { if (x <= 0) return null; const t = lg(a, x); if (Math.abs(t) < 1e-12 || Math.abs(t - n) < 1e-12) return null; return cmp(t / (t - n), p / t + q / (t * t - n * t), rel); });
});

// 25. (t+k)/(t−k) + (t−k)/(t+k) ≥ (c − d t)/(t² − k²) → 2(t − r)²/((t−k)(t+k))
P16.push(() => {
  const a = pick([2, 3, 5]); const k = pick([1, 2]); let r; do r = pick([-2, -1, 1, 3]); while (Math.abs(r) === k); const d = -4 * r, c = 2 * k * k - 2 * r * r; const rel = pick([">=", "<=", ">", "<"]); const L = lgN(a);
  const text = `\\dfrac{${L}(${a ** k}x)}{${L}x-${k}}+\\dfrac{${L}x-${k}}{${L}(${a ** k}x)}${REL[rel]}\\dfrac{${c}${cf(-d, `${L}x`)}}{${L}^2x-${k * k}}`;
  const fac = [R(r, undefined, 2), R(k, undefined, 1, true), R(-k, undefined, 1, true)]; const { S, txt } = solveRat(fac, rel);
  const steps = [LOG_ODZ(a) + ` Тогда $${L}(${a ** k}x)=t+${k}$.`, `$\\dfrac{t+${k}}{t-${k}}+\\dfrac{t-${k}}{t+${k}}-\\dfrac{${c}${cf(-d, "t")}}{(t-${k})(t+${k})}${REL[rel]}0$, $\\dfrac{(t+${k})^2+(t-${k})^2${cf(-c, "")}${cf(d, "t")}}{(t-${k})(t+${k})}${REL[rel]}0$, $\\dfrac{2t^2${cf(d, "t")}+${2 * k * k - c}}{(t-${k})(t+${k})}${REL[rel]}0$, $\\dfrac{2(t${cf(-r, "")})^2}{(t-${k})(t+${k})}${REL[rel]}0$.`, txt];
  const { X, txt: back } = backLog(a, S); steps.push(back);
  return mk(text, steps, X, (x) => { if (x <= 0) return null; const t = lg(a, x); if (Math.abs(t - k) < 1e-12 || Math.abs(t + k) < 1e-12) return null; return cmp((t + k) / (t - k) + (t - k) / (t + k), (c - d * t) / (t * t - k * k), rel); });
});

// 26. 1/(t + m) + p/(t + n)·(p/(t + m) − 1) ≤ 0
P16.push(() => {
  const a = pick([2, 3, 5]); const m = pick([2, 3, 4]), n = pick([1, 2]); if (m === n) return P16[25](); const p = pick([2, 3]); const t0 = (n + p * p - p * m) / (p - 1); if (!Number.isInteger(t0) || t0 === -m || t0 === -n) return P16[25]();
  const rel = pick(["<=", ">=", "<", ">"]); const L = lgN(a);
  const text = `\\dfrac{1}{${L}x+${m}}+\\dfrac{${p}}{${L}(${a ** n}x)}\\cdot\\left(\\dfrac{${p}}{${L}x+${m}}-1\\right)${REL[rel]}0`;
  const fac = [R(t0), R(-m, undefined, 1, true), R(-n, undefined, 1, true)]; const { S, txt } = solveRat(fac, flip(rel));
  const steps = [LOG_ODZ(a) + ` Тогда $${L}(${a ** n}x)=t+${n}$.`, `$\\dfrac{1}{t+${m}}+\\dfrac{${p}}{t+${n}}\\cdot\\dfrac{-t${cf(p - m, "")}}{t+${m}}${REL[rel]}0$, $\\dfrac{t+${n}+${p}(-t${cf(p - m, "")})}{(t+${n})(t+${m})}${REL[rel]}0$, $\\dfrac{${cf(-(p - 1), "t")}${cf(n + p * (p - m), "")}}{(t+${n})(t+${m})}${REL[rel]}0$.`,
    `Числитель равен $-${p - 1 === 1 ? "" : p - 1}(t${cf(-t0, "")})$; делим на $-${p - 1}$: $\\dfrac{t${cf(-t0, "")}}{(t+${n})(t+${m})}${REL[flip(rel)]}0$.`, txt];
  const { X, txt: back } = backLog(a, S); steps.push(back);
  return mk(text, steps, X, (x) => { if (x <= 0) return null; const t = lg(a, x); if (Math.abs(t + m) < 1e-12 || Math.abs(t + n) < 1e-12) return null; return cmp(1 / (t + m) + p / (t + n) * (p / (t + m) - 1), 0, rel); });
});

// 27. (t² − 2pt)² < 11(t² − 2pt) − 24  (u = t² − 2pt)
P16.push(() => {
  const a = pick([2, 3]); const p = pick([1, 2]); const s1 = p + 1, s2 = s1 + pick([1, 2]); const al = s1 * s1 - p * p, be = s2 * s2 - p * p; const rel = pick(["<", "<="]); const L = lgN(a);
  const text = `\\left(${L}^2x-${2 * p}${L}x\\right)^2${REL[rel]}${al + be}${L}^2x-${2 * p * (al + be)}${L}x-${al * be}`;
  const strict = rel === "<";
  const Sx = norm([I(p - s2, p - s1, !strict, !strict), I(p + s1, p + s2, !strict, !strict)]);
  const steps = [LOG_ODZ(a) + ` Пусть $u=t^2-${2 * p}t$; правая часть равна $${al + be}u-${al * be}$.`, `$u^2-${al + be}u+${al * be}${REL[rel]}0$, $(u-${al})(u-${be})${REL[rel]}0$, $${al}${REL[rel]}u${REL[rel]}${be}$.`,
    `$t^2-${2 * p}t-${al}${REL[rel === "<" ? ">" : ">="]}0$: $(t${cf(-(p - s1), "")})(t-${p + s1})${REL[rel === "<" ? ">" : ">="]}0$, $t${REL[rel === "<" ? "<" : "<="]}${p - s1}$ или $t${REL[rel === "<" ? ">" : ">="]}${p + s1}$. $t^2-${2 * p}t-${be}${REL[rel]}0$: $${p - s2}${REL[rel]}t${REL[rel]}${p + s2}$.`,
    `Пересечение: ${setTex(Sx, "t")}.`]; const { X, txt: back } = backLog(a, Sx); steps.push(back);
  return mk(text, steps, X, (x) => { if (x <= 0) return null; const t = lg(a, x); const u = t * t - 2 * p * t; return cmp(u * u, (al + be) * u - al * be, rel); });
});

// 28. квадратное относительно log_a(P(x)), P = x² − m²  или  P = −(x − v)² + M
P16.push(() => {
  const rel = pick([">=", "<=", ">", "<"]); const strict = rel === ">" || rel === "<"; const ge = rel === ">=" || rel === ">";
  if (pick([0, 1])) {
    const [m, a, t1] = pick([[4, 3, 2], [2, 5, 1], [3, 2, 4], [3, 4, 2], [6, 2, 6], [6, 4, 3], [6, 8, 2], [1, 2, 3], [1, 3, 1], [8, 6, 2]]); const t2 = t1 + pick([1, 2]); const L = lgN(a);
    const text = `${L}^2(x^2-${m * m})-${t1 + t2}${L}(x^2-${m * m})+${t1 * t2}${REL[rel]}0`;
    const S1 = m * m + a ** t1, S2 = m * m + a ** t2; const s1 = sqrt(S1), s2 = sqrt(S2); const st = (v) => (Number.isInteger(v) ? String(v) : `\\sqrt{${v === s1 ? S1 : S2}}`);
    // ОДЗ: x² > m². ge: t ≤ t1 или t ≥ t2 → m² < x² ≤ m² + a^{t1} или x² ≥ m² + a^{t2}
    let X;
    if (ge) X = norm([I(-s1, -m, !strict, false, "-" + st(s1), String(-m)), I(m, s1, false, !strict, String(m), st(s1)), I(-INF, -s2, false, !strict, "-\\infty", "-" + st(s2)), I(s2, INF, !strict, false, st(s2))]);
    else X = norm([I(-s2, -s1, !strict, !strict, "-" + st(s2), "-" + st(s1)), I(s1, s2, !strict, !strict, st(s1), st(s2))]);
    const steps = [`Область определения: $x^2-${m * m}>0$. Пусть $t=${L}(x^2-${m * m})$: $t^2-${t1 + t2}t+${t1 * t2}${REL[rel]}0$, $(t-${t1})(t-${t2})${REL[rel]}0$.`,
      ge ? `$t${REL[strict ? "<" : "<="]}${t1}$ или $t${REL[rel]}${t2}$, то есть $0<x^2-${m * m}${REL[strict ? "<" : "<="]}${a ** t1}$ или $x^2-${m * m}${REL[rel]}${a ** t2}$.` : `$${t1}${REL[rel]}t${REL[rel]}${t2}$, то есть $${a ** t1}${REL[rel]}x^2-${m * m}${REL[rel]}${a ** t2}$.`,
      ge ? `Первое: $${m * m}<x^2${REL[strict ? "<" : "<="]}${m * m + a ** t1}$, то есть $${m}<|x|${REL[strict ? "<" : "<="]}${st(s1)}$. Второе: $x^2${REL[rel]}${m * m + a ** t2}$, $|x|${REL[rel]}${st(s2)}$.` : `$${m * m + a ** t1}${REL[rel]}x^2${REL[rel]}${m * m + a ** t2}$, то есть $${st(s1)}${REL[rel]}|x|${REL[rel]}${st(s2)}$.`,
      setTex(X) + "."];
    return mk(text, steps, X, (x) => { const P = x * x - m * m; if (P <= 0) return null; const t = lg(a, P); return cmp(t * t - (t1 + t2) * t + t1 * t2, 0, rel); });
  }
  const [M, a, t1, w] = pick([[25, 2, 4, 3], [25, 3, 2, 4], [100, 2, 6, 6], [100, 4, 3, 6], [169, 5, 2, 12], [100, 6, 2, 8], [289, 2, 6, 15], [289, 4, 3, 15]]); // M − a^{t1} = w²
  const v = int(1, 5); const t2 = t1 + pick([1, 2]); if (a ** t2 <= M) return P16[27](); const L = lgN(a); const r = Math.round(sqrt(M));
  const Pc = [-1, 2 * v, M - v * v]; const Pt = poly(Pc);
  const text = `${L}^2(${Pt})+${t1 + t2}\\log_{${bTex(1 / a)}}(${Pt})+${t1 * t2}${REL[rel]}0`;
  let X;
  if (ge) X = norm([I(v - r, v - w, false, !strict, String(v - r), String(v - w)), I(v + w, v + r, !strict, false, String(v + w), String(v + r))]);
  else X = norm([I(v - w, v + w, !strict, !strict, String(v - w), String(v + w))]);
  const steps = [`Область определения: $${Pt}>0$, то есть $(x-${v})^2<${M}$, $${v - r}<x<${v + r}$. $\\log_{${bTex(1 / a)}}w=-${L}w$, поэтому, положив $t=${L}(${Pt})$, получаем $t^2-${t1 + t2}t+${t1 * t2}${REL[rel]}0$, $(t-${t1})(t-${t2})${REL[rel]}0$.`,
    ge ? `$t${REL[strict ? "<" : "<="]}${t1}$ или $t${REL[rel]}${t2}$, то есть $${Pt}${REL[strict ? "<" : "<="]}${a ** t1}$ или $${Pt}${REL[rel]}${a ** t2}$. Второе невозможно: $${Pt}=${M}-(x-${v})^2\\le${M}<${a ** t2}$.` : `$${t1}${REL[rel]}t${REL[rel]}${t2}$, то есть $${a ** t1}${REL[rel]}${Pt}${REL[rel]}${a ** t2}$; правое неравенство выполнено всегда, так как $${Pt}\\le${M}<${a ** t2}$.`,
    ge ? `$${M}-(x-${v})^2${REL[strict ? "<" : "<="]}${a ** t1}$, $(x-${v})^2${REL[strict ? ">" : ">="]}${w * w}$, $|x-${v}|${REL[strict ? ">" : ">="]}${w}$; вместе с областью определения $${v - r}<x<${v + r}$ получаем ${setTex(X)}.` : `$${M}-(x-${v})^2${REL[rel]}${a ** t1}$, $(x-${v})^2${REL[flip(rel)]}${w * w}$, $|x-${v}|${REL[flip(rel)]}${w}$: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { const P = M - (x - v) ** 2; if (P <= 0) return null; const t = lg(a, P); return cmp(t * t + (t1 + t2) * lg(1 / a, P) + t1 * t2, 0, rel); });
});

// 29. log_a²(x − m) − log_a²(x − n) ≤ 0
P16.push(() => {
  const a = pick([2, 3, 5]); const m = int(1, 4); const e = pick([2, 4, 6, 8]); const n = m + e; const rel = pick(["<=", "<"]); const strict = rel === "<"; const L = lgN(a);
  const text = `${L}^2(x-${m})-${L}^2(x-${n})${REL[rel]}0`;
  const h = (m + n) / 2, D = e * e / 4 + 1; // корни h ± √D
  const sD = Number.isInteger(sqrt(D)) ? String(sqrt(D)) : `\\sqrt{${D}}`; const X = [I(n, h + sqrt(D), false, !strict, String(n), `${h}+${sD}`)];
  const steps = [`Область определения: $x>${n}$.`, `Разность квадратов: $\\left(${L}(x-${m})-${L}(x-${n})\\right)\\left(${L}(x-${m})+${L}(x-${n})\\right)${REL[rel]}0$.`,
    `При $x>${n}$ имеем $x-${m}>x-${n}>0$, поэтому первый множитель положителен. Значит, $${L}(x-${m})+${L}(x-${n})${REL[rel]}0$, $${L}\\left((x-${m})(x-${n})\\right)${REL[rel]}0$, $(x-${m})(x-${n})${REL[rel]}1$.`,
    `$x^2-${m + n}x+${m * n - 1}${REL[rel]}0$, корни $x=${h}\\pm${sD}$: $${h}-${sD}${REL[rel]}x${REL[rel]}${h}+${sD}$.`, `С учётом $x>${n}$ (заметим, что $${h}-${sD}<${n}<${h}+${sD}$): ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { if (x <= n) return null; return cmp(lg(a, x - m) ** 2 - lg(a, x - n) ** 2, 0, rel); });
});

// =====================================================================
// Логарифмические с ОДЗ (суммы логарифмов)
// =====================================================================
// 30. log_a(Ax² − B) − log_a x ≤ log_a(px + c/x − d)  → квадратное
P16.push(() => {
  const a = pick([2, 3, 5]); const [A, B] = pick([[4, 1], [1, 2], [9, 1], [1, 3], [4, 9], [1, 5], [2, 1]]); const x0 = sqrt(B / A); // ОДЗ x > x0
  let r1, r2, p, guard = 0; do { r1 = pick([1, 2, 3]); r2 = pick([4, 5, 6, 8, 10]); p = A + pick([1, 2, 3]); } while (r1 <= x0 && ++guard < 20);
  const d = (p - A) * (r1 + r2), c = (p - A) * r1 * r2 - B; if (c <= 0) return P16[29](); const rel = pick(["<=", "<"]); const strict = rel === "<" || rel === ">"; const L = lgN(a);
  const text = `${L}(${A === 1 ? "" : A}x^2-${B})-${L}x${REL[rel]}${L}\\left(${p}x+\\dfrac{${c}}{x}-${d}\\right)`;
  const x0t = sqrtFrac(B, A);
  const ODZ = [I(x0, INF, false, false, x0t)];
  const fac = [R(r1), R(r2)]; const { S, txt } = solveRat(fac, rel === "<=" || rel === "<" ? (rel === "<" ? ">" : ">=") : rel === ">" ? "<" : "<=", 1, "x");
  const X = intersect(S, ODZ);
  const le = rel === "<=" || rel === "<";
  const steps = [`Область определения: $x>0$ и $${A === 1 ? "" : A}x^2-${B}>0$, то есть $x>${x0t}$ (правая часть при этом положительна автоматически, так как ${le ? "она больше положительной левой" : "неравенство требует её положительности — проверим ниже"}).`,
    `$${L}\\dfrac{${A === 1 ? "" : A}x^2-${B}}{x}${REL[rel]}${L}\\left(${p}x+\\dfrac{${c}}{x}-${d}\\right)$, логарифм возрастает: $\\dfrac{${A === 1 ? "" : A}x^2-${B}}{x}${REL[rel]}${p}x+\\dfrac{${c}}{x}-${d}$. Умножаем на $x>0$: $${A === 1 ? "" : A}x^2-${B}${REL[rel]}${p}x^2+${c}-${d}x$.`,
    `$${p - A === 1 ? "" : p - A}x^2-${d}x+${c + B}${REL[le ? (strict ? ">" : ">=") : strict ? "<" : "<="]}0$, $${p - A === 1 ? "" : p - A}(x-${r1})(x-${r2})${REL[le ? (strict ? ">" : ">=") : strict ? "<" : "<="]}0$.`, txt,
    `С учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { if (x <= 0 || A * x * x - B <= 1e-9) return null; const Rv = p * x + c / x - d; if (Rv <= 0) return null; return cmp(lg(a, A * x * x - B) - lg(a, x), lg(a, Rv), rel); });
});

// 31. log_a(k(r − x)) ≥ log_a((x − r)(x − s)) + log_a(x + m)
P16.push(() => {
  const a = pick([2, 3, 5]); const r = pick([1, 2, 3]); const s = r + pick([2, 3, 4]); const m = pick([3, 4, 5, 6]); const u = -pick([1, 2, 3]); const v = s - m - u; const k = u * v + s * m; if (k <= 0 || u <= -m || v === u || v === 0) return P16[30]();
  const rel = pick([">=", "<=", ">", "<"]); const L = lgN(a);
  const Q = poly([1, -(r + s), r * s]);
  const text = `${L}(${k * r}-${k}x)${REL[rel]}${L}(${Q})+${L}(x+${m})`;
  const ODZ = [I(-m, r, false, false)];
  const fac = [R(u), R(v)]; const { S, txt } = solveRat(fac, rel, 1, "x"); const X = intersect(S, ODZ);
  const steps = [`Область определения: $${k * r}-${k}x>0$, $${Q}>0$, $x+${m}>0$, то есть $x<${r}$, $(x-${r})(x-${s})>0$, $x>-${m}$; итого $-${m}<x<${r}$.`,
    `$${L}(${k}(${r}-x))${REL[rel]}${L}\\left((x-${r})(x-${s})(x+${m})\\right)$, логарифм возрастает: $${k}(${r}-x)${REL[rel]}(x-${r})(x-${s})(x+${m})$. Делим на $${r}-x>0$: $${k}${REL[rel]}-(x-${s})(x+${m})$.`,
    `$(x-${s})(x+${m})+${k}${REL[rel]}0$, $x^2${cf(m - s, "x")}${cf(k - s * m, "")}${REL[rel]}0$, $(x${cf(-u, "")})(x${cf(-v, "")})${REL[rel]}0$.`, txt, `С учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { if (k * (r - x) <= 0 || (x - r) * (x - s) <= 0 || x + m <= 0) return null; return cmp(lg(a, k * (r - x)), lg(a, (x - r) * (x - s)) + lg(a, x + m), rel); });
});

// 32. log_a((x − r)(x² + c)) ≤ k + log_a((x − r)(x + m)) − log_a x,  c = a^k, a^k m = u³
P16.push(() => {
  const [a, k, m, u] = pick([[2, 1, 4, 2], [2, 2, 2, 2], [3, 1, 9, 3], [2, 3, 1, 2], [2, 1, 32, 4], [5, 1, 25, 5], [2, 2, 16, 4]]); const r = pick([1, 2, 3]); if (u <= r) return P16[31](); const rel = pick(["<=", ">=", "<", ">"]); const strict = rel === "<" || rel === ">"; const L = lgN(a);
  const c = a ** k;
  const text = `${L}\\left((x-${r})(x^2+${c})\\right)${REL[rel]}${k}+${L}(x^2${cf(m - r, "x")}-${r * m})-${L}x`;
  const le = rel === "<=" || rel === "<";
  const X = le ? [I(r, u, false, !strict)] : [I(u, INF, !strict, false)];
  const steps = [`Область определения: $(x-${r})(x^2+${c})>0$, $x^2${cf(m - r, "x")}-${r * m}=(x-${r})(x+${m})>0$, $x>0$; итого $x>${r}$.`,
    `$${L}\\left((x-${r})(x^2+${c})\\right)${REL[rel]}${L}\\dfrac{${c}(x-${r})(x+${m})}{x}$, логарифм возрастает: $(x-${r})(x^2+${c})${REL[rel]}\\dfrac{${c}(x-${r})(x+${m})}{x}$. Делим на $x-${r}>0$ и умножаем на $x>0$: $x^3+${c}x${REL[rel]}${c}x+${c * m}$, $x^3${REL[rel]}${c * m}$, $x${REL[rel]}${u}$.`,
    `С учётом $x>${r}$: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { if (x <= r) return null; return cmp(lg(a, (x - r) * (x * x + c)), k + lg(a, (x - r) * (x + m)) - lg(a, x), rel); });
});

// 33. log_{1/a}((x − r)²(x + s)) ≤ log_{1/a²}(x − r)⁴
P16.push(() => {
  const a = pick([2, 3, 5]); const r = pick([1, 2, 3]), s = pick([1, 2, 3, 4]); const rel = pick(["<=", ">=", "<", ">"]); const strict = rel === "<" || rel === ">";
  const cubic = poly([1, s - 2 * r, r * r - 2 * r * s, r * r * s]);
  const text = `\\log_{${bTex(1 / a)}}(${cubic})${REL[rel]}\\log_{${bTex(1 / (a * a))}}(x-${r})^4`;
  const le = rel === "<=" || rel === "<";
  // база <1: le ⇒ cubic ≥ (x−r)² ⇒ (x−r)²(x + s − 1) ≥ 0 ⇒ x ≥ 1 − s или x = r
  const ODZ = without([I(-s, INF, false, false)], r);
  const X = le ? intersect(norm([I(1 - s, INF, !strict, false), ...(strict ? [] : [I(r, r, true, true)])]), ODZ) : intersect([I(-INF, 1 - s, false, !strict)], ODZ);
  const steps = [`Разложим на множители: $${cubic}=(x-${r})^2(x+${s})$ (проверяется раскрытием скобок). Область определения: $(x-${r})^2(x+${s})>0$, то есть $x>-${s}$, $x\\ne${r}$.`,
    `$\\log_{${bTex(1 / (a * a))}}(x-${r})^4=\\log_{${bTex(1 / a)}}(x-${r})^2$. Основание меньше $1$, логарифм убывает: $(x-${r})^2(x+${s})${REL[flip(rel)]}(x-${r})^2$, $(x-${r})^2(x+${s}-1)${REL[flip(rel)]}0$.`,
    le ? `$(x-${r})^2\\ge0$, поэтому $${fx(1 - s)}${REL[strict ? ">" : ">="]}0$${strict ? "" : ` или $x=${r}$`}; с учётом области определения ($x\\ne${r}$): ${setTex(X)}.` : `$(x-${r})^2>0$ при $x\\ne${r}$, поэтому $${fx(1 - s)}${REL[strict ? "<" : "<="]}0$; с учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { const w = (x - r) ** 2 * (x + s); if (w <= 0 || x === r) return null; return cmp(lg(1 / a, w), lg(1 / (a * a), (x - r) ** 4), rel); });
});

// 34. log_{a²}((x − r)²(x + s)) + 1 ≥ 0,5·log_a(x − r)²
P16.push(() => {
  const a = pick([2, 3, 5]); const r = pick([2, 3, 4]), s = pick([1, 2, 3]); const rel = pick([">=", "<=", ">", "<"]); const strict = rel === "<" || rel === ">"; const L = lgN(a);
  const Q = poly([1, s - r, -r * s]); const text = `\\log_{${a * a}}\\left((x-${r})(${Q})\\right)+1${REL[rel]}0{,}5${L}(x-${r})^2`;
  const ge = rel === ">=" || rel === ">"; const x0 = 1 / (a * a) - s; const x0t = `${frac(1, a * a)}-${s}=${frac(1 - s * a * a, a * a)}`.split("=")[1];
  const ODZ = without([I(-s, INF, false, false)], r);
  const X = ge ? intersect([I(x0, INF, !strict, false, x0t)], ODZ) : intersect([I(-INF, x0, false, !strict, "-\\infty", x0t)], ODZ);
  const steps = [`$${Q}=(x-${r})(x+${s})$, поэтому под логарифмом $(x-${r})^2(x+${s})$. Область определения: $x>-${s}$, $x\\ne${r}$.`,
    `$\\log_{${a * a}}\\left((x-${r})^2(x+${s})\\right)=\\dfrac12${L}\\left((x-${r})^2(x+${s})\\right)$, $0{,}5${L}(x-${r})^2=\\dfrac12${L}(x-${r})^2$. Умножаем на $2$: $${L}\\left((x-${r})^2(x+${s})\\right)-${L}(x-${r})^2+2${REL[rel]}0$, $${L}(x+${s})${REL[rel]}-2$.`,
    `$x+${s}${REL[rel]}${frac(1, a * a)}$, $x${REL[rel]}${x0t}$. С учётом области определения: ${setTex(X)}.`];
  return mk(text, steps, X, (x) => { const w = (x - r) ** 2 * (x + s); if (w <= 0 || x === r) return null; return cmp(lg(a * a, w) + 1, 0.5 * lg(a, (x - r) ** 2), rel); });
});
