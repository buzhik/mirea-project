// ЕГЭ-2027 №19 — задачи с параметром. Конфигурации повторяют практикум «Школы Пифагора» (задание №18 старой нумерации),
// у каждой — свои числа. Ответ (множество значений a) строится программой по критическим точкам, а check_p19.mjs
// независимо пересчитывает число решений при многих a (кандидаты + подстановка в исходное уравнение + сканирование).
import { int, pick, gcd, frac, task, fix } from "./util.js";

const INF = Infinity, sqrt = Math.sqrt, PI = Math.PI;
function fracOf(v) { for (let q = 1; q <= 2000; q++) { const p = Math.round(v * q); if (Math.abs(p / q - v) < 1e-9) return [p, q]; } return null; }
function numTex(v) { if (v === -INF) return "-\\infty"; if (v === INF) return "+\\infty"; if (Number.isInteger(v)) return String(v); const f = fracOf(v); return f ? frac(f[0], f[1]) : String(fix(v)).replace(".", "{,}"); }
const I = (a, b, ai, bi, at, bt) => ({ a, b, ai, bi, at: at ?? numTex(a), bt: bt ?? numTex(b) });
const ansTex = (L) => { if (!L.length) return "\\varnothing"; if (L.every((i) => i.a === i.b)) return `\\{${L.map((i) => i.at).join(";\\ ")}\\}`;
  const parts = []; for (const i of L) { if (i.a === i.b) { const last = parts[parts.length - 1]; if (last && last.pts) last.pts.push(i.at); else parts.push({ pts: [i.at] }); } else parts.push({ t: `${i.ai ? "[" : "("}${i.at};\\ ${i.bt}${i.bi ? "]" : ")"}` }); }
  return parts.map((o) => (o.pts ? `\\{${o.pts.join(";\\ ")}\\}` : o.t)).join("\\cup"); };
const ansStr = (L, v = "a") => (L.length === 1 && L[0].a === L[0].b ? `$${v}=${L[0].at}$` : `$${v}\\in${ansTex(L)}$`);
const inSet = (L, x) => L.some((i) => (x > i.a && x < i.b) || (x === i.a && i.ai) || (x === i.b && i.bi));
/** c·√r / d */
function sqf(c, r, d = 1) { let s = c, q = d, rr = r; for (let p = 2; p * p <= rr; p++) while (rr % (p * p) === 0) { rr /= p * p; s *= p; }
  const g = gcd(s, q); s /= g; q /= g; const num = rr === 1 ? String(s) : (s === 1 ? "" : s === -1 ? "-" : s) + `\\sqrt{${rr}}`; return q === 1 ? num : `\\dfrac{${num}}{${q}}`; }
const uniq = (arr, eps = 1e-7) => { const out = []; for (const v of arr) if (Number.isFinite(v) && !out.some((w) => Math.abs(w - v) < eps)) out.push(v); return out; };
/** множество {a : pred(a)} по критическим точкам crit (tex — подписи иррациональных точек) */
function build(pred, crit, tex = {}) { const pts = uniq(crit, 1e-9).sort((u, w) => u - w); const T = (v) => { for (const k of Object.keys(tex)) if (Math.abs(+k - v) < 1e-9) return tex[k]; return numTex(v); };
  // элементы: интервал (−∞;p0), точка p0, интервал (p0;p1), …, интервал (p_last;+∞)
  const el = []; const B = [-INF, ...pts, INF];
  for (let k = 0; k < B.length - 1; k++) { const a = B[k], b = B[k + 1]; const mid = a === -INF ? (b === INF ? 0 : b - 1) : b === INF ? a + 1 : (a + b) / 2;
    el.push({ a, b, pt: false, ok: pred(mid) }); if (b !== INF) el.push({ a: b, b, pt: true, ok: pred(b) }); }
  const out = []; let cur = null;
  for (const e of el) { if (e.ok) { if (!cur) cur = { a: e.a, ai: e.pt, at: e.a === -INF ? "-\\infty" : T(e.a) }; cur.b = e.b; cur.bi = e.pt; cur.bt = e.b === INF ? "+\\infty" : T(e.b); }
    else if (cur) { out.push(cur); cur = null; } }
  if (cur) out.push(cur);
  return out.map((i) => I(i.a, i.b, i.ai, i.bi, i.at, i.bt)); }
const mk = (text, steps, ans, chk) => { steps = steps.map((t) => t.replace(/^Ответ: /, "Итак, ").replace(/ Ответ: /g, " Итак, ")); text = text.replace(/\$\$([^$]+)\$\$/g, (m, f) => `$\\displaystyle ${f}$`); const tk = task(19, text, ansStr(ans, chk.v || "a"), steps); tk._chk = { ans, ...chk }; return tk; };
const quad = (A, B, C) => { if (Math.abs(A) < 1e-12) return Math.abs(B) < 1e-12 ? [] : [-C / B]; const D = B * B - 4 * A * C; if (D < -1e-12) return []; if (D < 1e-12) return [-B / (2 * A)]; const s = sqrt(D); return [(-B - s) / (2 * A), (-B + s) / (2 * A)]; };
const near0 = (v) => Math.abs(v) < 1e-7;
const sg = (v) => (v >= 0 ? `+${numTex(v)}` : `-${numTex(-v)}`); // знак и число
const cf = (k, v = "x") => (k === 1 ? v : k === -1 ? "-" + v : `${numTex(k)}${v}`);
const lin = (k, b, v = "x") => (k === 0 ? numTex(b) : cf(k, v) + (b === 0 ? "" : sg(b)));
const set = (L) => ansStr(L);

export const P19 = [];

// 1. Система (y−p)(y−x−q)·√(x+m)/√(n−y) = 0, a = x + y: единственное решение
P19.push(() => {
  let p, q, m, n; do { p = int(1, 6); q = int(1, 6); m = int(1, 6); n = p + int(1, 4); } while ((p === 5 && q === 4 && m === 5 && n === 7) || q - m >= n);
  // множество: отрезок x=−m (y<n), луч y=p (x≥−m), луч y=x+q (x≥−m, y<n)
  const pts = (a) => { const P = []; if (a + m < n) P.push([-m, a + m]); if (a - p >= -m) P.push([a - p, p]); const x3 = (a - q) / 2, y3 = (a + q) / 2; if (x3 >= -m && y3 < n) P.push([x3, y3]); return P; };
  const count = (a) => { const P = pts(a); const out = []; for (const u of P) if (!out.some((w) => near0(w[0] - u[0]) && near0(w[1] - u[1]))) out.push(u); return out.length; };
  const crit = [n - m, p - m, q - 2 * m, 2 * n - q, 2 * p - q]; const ans = build((a) => count(a) === 1, crit);
  const c1 = -p - q, c0 = p * q; // y² − xy − (p+q)y + qx... раскроем: (y−p)(y−x−q) = y² − xy − (p+q)y + px + pq
  const text = `Найдите все значения $a$, при каждом из которых система уравнений\n$$\\begin{cases}\\dfrac{(y^2-xy${sg(c1)}y+${p === 1 ? "" : p}x+${c0})\\sqrt{x+${m}}}{\\sqrt{${n}-y}}=0,\\\\ a=x+y\\end{cases}$$\nимеет единственное решение.`;
  const steps = [`Область определения: $x\\ge-${m}$, $y<${n}$. Разложим числитель на множители: $y^2-xy${sg(c1)}y+${p === 1 ? "" : p}x+${c0}=(y^2-${p + q}y+${c0})-x(y-${p})=(y-${p})(y-${q})-x(y-${p})=(y-${p})(y-x-${q})$.`,
    `Первое уравнение равносильно совокупности: $x=-${m}$ (при $y<${n}$), $y=${p}$ (при $x\\ge-${m}$), $y=x+${q}$ (при $x\\ge-${m}$, $y<${n}$). На плоскости это луч $x=-${m}$, $y<${n}$; луч $y=${p}$, $x\\ge-${m}$; отрезок прямой $y=x+${q}$ от точки $(-${m};${q - m})$ до точки $(${n - q};${n})$ (правый конец не включён).`,
    `Прямая $x+y=a$ пересекает: луч $x=-${m}$ в точке $(-${m};a+${m})$ при $a+${m}<${n}$, то есть $a<${n - m}$; луч $y=${p}$ в точке $(a-${p};${p})$ при $a-${p}\\ge-${m}$, то есть $a\\ge${p - m}$; прямую $y=x+${q}$ в точке $\\left(\\dfrac{a-${q}}{2};\\dfrac{a+${q}}{2}\\right)$ при $\\dfrac{a-${q}}{2}\\ge-${m}$ и $\\dfrac{a+${q}}{2}<${n}$, то есть $${q - 2 * m}\\le a<${2 * n - q}$.`,
    `Точки могут совпадать: первая и вторая — при $a=${p - m}$ (точка $(-${m};${p})$), первая и третья — при $a=${q - 2 * m}$ (точка $(-${m};${q - m})$), вторая и третья — при $a=${2 * p - q}$ (точка $(${p - q};${p})$). Считая число различных точек на каждом промежутке между значениями $${[...new Set(crit)].sort((u, w) => u - w).join("$, $")}$ и в самих этих точках, получаем ровно одно решение при ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === 1, crit });
});

// 2. (x² − 2px + a)/((kx − a)(x − a)) = 0: ровно два решения
P19.push(() => {
  let p, k; do { p = int(1, 4); k = int(2, 7); } while (p === k || k === 2 * p || (p === 2 && k === 5));
  const den = (x, a) => (k * x - a) * (x - a);
  const count = (a) => uniq(quad(1, -2 * p, a).filter((x) => Math.abs(x - a) > 1e-10 && Math.abs(k * x - a) > 1e-10), 1e-10).length; void den;
  const ex = [0, 2 * p - 1, 2 * p * k - k * k]; const crit = [p * p, ...ex]; const ans = build((a) => count(a) === 2, crit);
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\dfrac{x^2-${2 * p}x+a}{${k}x^2-${k + 1}ax+a^2}=0$$\nимеет ровно два различных решения.`;
  const steps = [`Уравнение равносильно системе: $x^2-${2 * p}x+a=0$ и $${k}x^2-${k + 1}ax+a^2\\ne0$. Знаменатель раскладывается: $${k}x^2-${k + 1}ax+a^2=(${k}x-a)(x-a)$, поэтому $x\\ne a$ и $x\\ne\\dfrac a{${k}}$.`,
    `Числитель имеет два различных корня при $D/4=${p * p}-a>0$, то есть при $a<${p * p}$: $x=${p}\\pm\\sqrt{${p * p}-a}$. При $a=${p * p}$ корень один, при $a>${p * p}$ корней нет.`,
    `Проверим, когда один из корней числителя обращает знаменатель в нуль. $x=a$: $a^2-${2 * p}a+a=0$, откуда $a=0$ или $a=${2 * p - 1}$. $x=\\dfrac a{${k}}$: $\\dfrac{a^2}{${k * k}}-\\dfrac{${2 * p}a}{${k}}+a=0$, откуда $a=0$ или $a=${2 * p * k - k * k}$. При каждом из этих значений уравнение теряет один корень и решений остаётся меньше двух.`,
    `Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === 2, crit });
});

// 3. Система (y−p)(xy−q)/√(x+m) = 0, y = x + a: ровно два решения
P19.push(() => {
  let p, q, m; do { p = pick([1, 2, 3]); q = pick([2, 3, 4, 6, 8, 9, 12]); m = pick([1, 2, 3]); } while (q % p || q % m || (p === 1 && q === 4 && m === 2));
  const sols = (a) => { const S = []; const x0 = p - a; if (x0 > -m) S.push([x0, p]); for (const x of quad(1, a, -q)) if (x > -m) S.push([x, x + a]); return S; };
  const count = (a) => { const out = []; for (const u of sols(a)) if (!out.some((w) => Math.abs(w[0] - u[0]) < 1e-11 && Math.abs(w[1] - u[1]) < 1e-11)) out.push(u); return out.length; };
  const a1 = m - q / m, a2 = p + m, ac = p - q / p; const crit = [a1, a2, ac]; const ans = build((a) => count(a) === 2, crit);
  const text = `Найдите все значения $a$, при каждом из которых система уравнений\n$$\\begin{cases}\\dfrac{xy^2-${p === 1 ? "" : p}xy-${q}y+${p * q}}{\\sqrt{x+${m}}}=0,\\\\ y=x+a\\end{cases}$$\nимеет ровно два различных решения.`;
  const steps = [`Область определения: $x>-${m}$. Числитель: $xy^2-${p === 1 ? "" : p}xy-${q}y+${p * q}=xy(y-${p})-${q}(y-${p})=(y-${p})(xy-${q})$. Первое уравнение задаёт прямую $y=${p}$ и гиперболу $xy=${q}$ (при $x>-${m}$).`,
    `Пересечение прямой $y=x+a$ с прямой $y=${p}$: точка $(${p}-a;${p})$, годится при $${p}-a>-${m}$, то есть при $a<${a2}$.`,
    `Пересечение с гиперболой: $x(x+a)=${q}$, $x^2+ax-${q}=0$. Корни разных знаков (произведение $-${q}<0$); положительный корень всегда удовлетворяет условию $x>-${m}$, отрицательный $x_1=\\dfrac{-a-\\sqrt{a^2+${4 * q}}}{2}>-${m}$ равносильно $\\sqrt{a^2+${4 * q}}<${2 * m}-a$, то есть $a<${2 * m}$ и $a^2+${4 * q}<${4 * m * m}-${4 * m}a+a^2$, откуда $a<${numTex(a1)}$.`,
    `Точка прямой $y=${p}$ и точка гиперболы совпадают, если $x=\\dfrac{${q}}{${p}}=${q / p}$ лежит на прямой $y=x+a$: $a=${p}-${q / p}=${numTex(ac)}$.`,
    `Итого: при $a<${numTex(a1)}$ гипербола даёт две точки, при $a\\ge${numTex(a1)}$ — одну; прямая $y=${p}$ даёт точку при $a<${a2}$; при $a=${numTex(ac)}$ одна из точек считается дважды. Ровно два решения получаем при ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === 2, crit });
});

// 4. √(px − q)·ln(ux − a) = √(px − q)·ln(vx + a): ровно один корень на [0;1]
P19.push(() => {
  let p, q, u, v; do { q = int(1, 4); p = q * int(2, 5); u = int(2, 7); v = int(2, 7); } while (u === v || (p === 2 && q === 1 && u === 4 && v === 5) || Math.abs(2 / (u - v)) > 1);
  const x0 = q / p; const roots = (a) => { const R = []; if (u * x0 - a > 0 && v * x0 + a > 0) R.push(x0); const x1 = (2 * a) / (u - v); if (x1 > x0 && x1 <= 1 && v * x1 + a > 0 && u * x1 - a > 0 && near0(Math.log(u * x1 - a) - Math.log(v * x1 + a))) R.push(x1); return uniq(R); };
  const count = (a) => roots(a).filter((x) => x >= 0 && x <= 1).length;
  // x1 = 2a/(u−v) ∈ (x0; 1]  ⇔  a между x0(u−v)/2 и (u−v)/2 ; v x1 + a > 0 ⇔ a(u+v)/(u−v) > 0
  const d = u - v; const b1 = (x0 * d) / 2, b2 = d / 2; const fa = (num, den) => { const f = frac(num, den); return f === "1" ? "a" : f === "-1" ? "-a" : f + "a"; }; const crit = [-v * x0, u * x0, b1, b2, 0]; const ans = build((a) => count(a) === 1, crit);
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\sqrt{${p}x-${q}}\\cdot\\ln(${u}x-a)=\\sqrt{${p}x-${q}}\\cdot\\ln(${v}x+a)$$\nимеет ровно один корень на отрезке $[0;1]$.`;
  const steps = [`Уравнение равносильно совокупности $\\sqrt{${p}x-${q}}=0$ или $\\ln(${u}x-a)=\\ln(${v}x+a)$ при условиях $${p}x-${q}\\ge0$, $${u}x-a>0$, $${v}x+a>0$.`,
    `Первый случай: $x=${numTex(x0)}$ — корень, если $${u}\\cdot${numTex(x0)}-a>0$ и $${v}\\cdot${numTex(x0)}+a>0$, то есть при $${numTex(-v * x0)}<a<${numTex(u * x0)}$.`,
    `Второй случай: $${u}x-a=${v}x+a$, $x=${fa(2, d)}$; нужно $x>${numTex(x0)}$ (при $x=${numTex(x0)}$ корень тот же), $x\\le1$ и $${v}x+a>0$. Условие $${v}x+a=${fa(2 * v, d)}+a=${fa(u + v, d)}>0$ даёт $${d > 0 ? "a>0" : "a<0"}$; условие $${numTex(x0)}<${fa(2, d)}\\le1$ даёт $${d > 0 ? `${numTex(b1)}<a\\le${numTex(b2)}` : `${numTex(b2)}\\le a<${numTex(b1)}`}$.`,
    `Ровно один корень на $[0;1]$ получается, когда выполнено ровно одно из двух условий. Ответ: ${set(ans)}.`];
  const scan = (x, a) => (p * x - q < 0 || u * x - a <= 0 || v * x + a <= 0 ? NaN : sqrt(p * x - q) * (Math.log(u * x - a) - Math.log(v * x + a)));
  return mk(text, steps, ans, { count, target: (n_) => n_ === 1, crit, scan, xr: [0, 1] });
});

// 5. (2px − x²)² − c√(2px − x²) = a² − s·a: хотя бы один корень
P19.push(() => {
  const [pp, r1, r2] = pick([[2, 4, 12], [2, 5, 10], [2, 6, 10], [2, 4, 14], [2, 7, 8], [2, 6, 9], [2, 3, 16], [2, 8, 10], [1, 1, 3], [1, 1, 5], [1, 2, 3], [1, 1, 6], [1, 2, 4], [1, 3, 4], [1, 2, 5], [3, 9, 27], [3, 12, 24], [3, 10, 30]]);
  const M = r1 * r2, s = r1 + r2, c = (M + pp ** 4) / pp;
  const f = (t) => t ** 4 - c * t; const count = (a) => { const R = a * a - s * a; return R <= 0 && R >= f(pp) ? 1 : 0; }; // корень есть ⇔ значение в диапазоне
  const crit = [0, s, r1, r2]; const ans = build((a) => count(a) === 1, crit);
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$(${2 * pp}x-x^2)^2-${c}\\sqrt{${2 * pp}x-x^2}=a^2-${s}a$$\nимеет хотя бы один корень.`;
  const steps = [`Пусть $t=\\sqrt{${2 * pp}x-x^2}$. Так как $${2 * pp}x-x^2=${pp * pp}-(x-${pp})^2\\in[0;${pp * pp}]$, то $t\\in[0;${pp}]$, причём каждое значение $t$ из этого отрезка достигается (при $x=${pp}\\pm\\sqrt{${pp * pp}-t^2}$). Уравнение принимает вид $t^4-${c}t=a^2-${s}a$.`,
    `Функция $f(t)=t^4-${c}t$ на $[0;${pp}]$ убывает: $f'(t)=4t^3-${c}\\le4\\cdot${pp ** 3}-${c}<0$ при $t<${pp}$${4 * pp ** 3 === c ? " (и $f'(" + pp + ")=0$)" : ""}. Значит, её множество значений — отрезок $[f(${pp});f(0)]=[${pp ** 4 - c * pp};0]$.`,
    `Уравнение имеет корень тогда и только тогда, когда $${pp ** 4 - c * pp}\\le a^2-${s}a\\le0$. Неравенство $a^2-${s}a\\le0$ даёт $0\\le a\\le${s}$; неравенство $a^2-${s}a+${M}\\ge0$, то есть $(a-${r1})(a-${r2})\\ge0$, даёт $a\\le${r1}$ или $a\\ge${r2}$.`,
    `Ответ: ${set(ans)}.`];
  const scan = (x, a) => (2 * pp * x - x * x < 0 ? NaN : (2 * pp * x - x * x) ** 2 - c * sqrt(2 * pp * x - x * x) - (a * a - s * a));
  return mk(text, steps, ans, { count, target: (n_) => n_ >= 1, crit, scan, xr: [-1, 2 * pp + 1], scanMode: "exists" });
});

// 6. kx − a = √(2kx − m·a): единственный корень
P19.push(() => {
  let k, m; do { k = int(2, 4); m = pick([1, 3, 4, 5, 6]); } while (k === 2 && (m === 3 || m === 1));
  const c = m - 2; const mA = m === 1 ? "a" : m + "a"; // t² − 2t + c·a = 0
  const roots = (a) => { const R = []; for (const t of quad(1, -2, c * a)) if (t >= -1e-12) { const x = (t * t + m * a) / (2 * k); if (near0(k * x - a - sqrt(Math.max(0, 2 * k * x - m * a)))) R.push(x); } return uniq(R); };
  const count = (a) => roots(a).length; const crit = [0, 1 / c]; const ans = build((a) => count(a) === 1, crit);
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$${k}x-a=\\sqrt{${2 * k}x-${m === 1 ? "" : m}a}$$\nимеет единственный корень.`;
  const steps = [`Пусть $t=\\sqrt{${2 * k}x-${m === 1 ? "" : m}a}\\ge0$; тогда $${2 * k}x=t^2+${m === 1 ? "" : m}a$ и $${k}x-a=\\dfrac{t^2+${mA}}{2}-a=\\dfrac{t^2${c === 1 ? "+a" : c === -1 ? "-a" : sg(c) + "a"}}{2}$. Уравнение принимает вид $t^2-2t${c === 1 ? "+a" : c === -1 ? "-a" : sg(c) + "a"}=0$.`,
    `Каждому значению $t\\ge0$ соответствует ровно один $x$, поэтому исходное уравнение имеет единственный корень тогда и только тогда, когда квадратное уравнение относительно $t$ имеет ровно один неотрицательный корень.`,
    `$D/4=1-${c === 1 ? "a" : c === -1 ? "(-a)" : numTex(c) + "a"}$. Единственный корень при $D=0$: $a=${numTex(1 / c)}$ (тогда $t=1\\ge0$). При $D>0$ корни $t_1<t_2$; ровно один из них неотрицателен, когда $t_1<0\\le t_2$, то есть по теореме Виета произведение $${c === 1 ? "a" : c === -1 ? "-a" : numTex(c) + "a"}<0$ (при произведении, равном нулю, корни $0$ и $2$ — два корня).`,
    `Ответ: ${set(ans)}.`];
  const scan = (x, a) => (2 * k * x - m * a < 0 ? NaN : k * x - a - sqrt(2 * k * x - m * a));
  return mk(text, steps, ans, { count, target: (n_) => n_ === 1, crit, scan, xr: [-30, 30] });
});

// 7. √(q − px)·ln(u²x² − a²) = √(q − px)·ln(ux + a): ровно один корень
P19.push(() => {
  const [p, q, u] = pick([[7, 5, 3], [2, 3, 2], [5, 4, 5], [3, 1, 6], [4, 3, 4], [5, 3, 5], [2, 1, 8], [3, 4, 3], [7, 3, 7], [4, 5, 4], [3, 2, 5], [5, 2, 6], [6, 5, 4]]);
  const x0 = q / p, w = u * x0; // условия x0: −w < a < w; x1 = (a+1)/u: a < w − 1, a > −1/2
  const roots = (a) => { const R = []; const ok = (x) => q - p * x >= 0 && u * u * x * x - a * a > 0 && u * x + a > 0; if (ok(x0)) R.push(x0); const x1 = (a + 1) / u; if (x1 < x0 && ok(x1) && near0(Math.log(u * u * x1 * x1 - a * a) - Math.log(u * x1 + a))) R.push(x1); return uniq(R); };
  const count = (a) => roots(a).length; const crit = [-w, w, w - 1, -0.5]; const ans = build((a) => count(a) === 1, crit);
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\sqrt{${q}-${p}x}\\cdot\\ln(${u * u}x^2-a^2)=\\sqrt{${q}-${p}x}\\cdot\\ln(${u}x+a)$$\nимеет ровно один корень.`;
  const steps = [`Уравнение равносильно совокупности $\\sqrt{${q}-${p}x}=0$ или $\\ln(${u * u}x^2-a^2)=\\ln(${u}x+a)$ при условиях $x\\le${numTex(x0)}$, $${u * u}x^2-a^2>0$, $${u}x+a>0$.`,
    `Первый случай: $x=${numTex(x0)}$ — корень, если $${numTex(w * w)}-a^2>0$ и $${numTex(w)}+a>0$, то есть при $${numTex(-w)}<a<${numTex(w)}$.`,
    `Второй случай: $(${u}x-a)(${u}x+a)=${u}x+a$ и $${u}x+a>0$, откуда $${u}x-a=1$, $x=\\dfrac{a+1}{${u}}$. Условие $${u}x+a=2a+1>0$ даёт $a>-\\dfrac12$; условие $x<${numTex(x0)}$ (при $x=${numTex(x0)}$ корень совпадает с первым) даёт $a<${numTex(w - 1)}$; тогда $${u * u}x^2-a^2=2a+1>0$ выполнено.`,
    `Ровно один корень — когда выполнено ровно одно из условий $${numTex(-w)}<a<${numTex(w)}$ и $-\\dfrac12<a<${numTex(w - 1)}$. Ответ: ${set(ans)}.`];
  const scan = (x, a) => (q - p * x < 0 || u * u * x * x - a * a <= 0 || u * x + a <= 0 ? NaN : sqrt(q - p * x) * (Math.log(u * u * x * x - a * a) - Math.log(u * x + a)));
  return mk(text, steps, ans, { count, target: (n_) => n_ === 1, crit, scan, xr: [-30, x0] });
});

// ---------- вспомогательное: корни квадратного уравнения A·t² + B·t + C = 0 (целые коэффициенты) с записью в TeX ----------
function surd(P, S, r, Q) { // (P + S√r)/Q, r — свободный от квадратов
  if (Q < 0) { P = -P; S = -S; Q = -Q; } const g = gcd(gcd(Math.abs(P), Math.abs(S)), Q) || 1; P /= g; S /= g; Q /= g;
  const rad = (Math.abs(S) === 1 ? "" : Math.abs(S)) + `\\sqrt{${r}}`; const num = P === 0 ? (S < 0 ? "-" : "") + rad : `${P}${S < 0 ? "-" : "+"}${rad}`;
  return Q === 1 ? num : P === 0 && S < 0 ? `-\\dfrac{${rad}}{${Q}}` : `\\dfrac{${num}}{${Q}}`; }
function qr(A, B, C) { // [{v, t}] по возрастанию
  if (A === 0) return B === 0 ? [] : [{ v: -C / B, t: numTex(-C / B) }]; const D = B * B - 4 * A * C; if (D < 0) return []; const s = Math.round(sqrt(D));
  if (s * s === D) return uniq([(-B - s) / (2 * A), (-B + s) / (2 * A)], 1e-12).sort((u, w) => u - w).map((v) => ({ v, t: numTex(v) }));
  let k = 1, r = D; for (let p = 2; p * p <= r; p++) while (r % (p * p) === 0) { r /= p * p; k *= p; }
  const R = [{ v: (-B - sqrt(D)) / (2 * A), t: surd(-B, -k, r, 2 * A) }, { v: (-B + sqrt(D)) / (2 * A), t: surd(-B, k, r, 2 * A) }]; return R.sort((u, w) => u.v - w.v); }
const texOf = (list) => Object.fromEntries(list.map((o) => [o.v, o.t]));
/** все концы ответа записаны «красиво» */
const nice = (ans) => ans.every((i) => [i.at, i.bt].every((t) => !/\d\{,\}\d{4,}|NaN|undefined/.test(t)));
function retry(gen, tries = 60) { for (let k = 0; k < tries; k++) { const r = gen(); if (r) return r; } throw new Error("не удалось подобрать параметры"); }
const piTex = (deg) => { if (Math.abs(deg) < 1e-9) return "0"; const f = fracOf(deg / 180); let [p, q] = f; const sgn = p < 0 ? "-" : ""; p = Math.abs(p);
  return q === 1 ? `${sgn}${p === 1 ? "" : p}\\pi` : `${sgn}\\dfrac{${p === 1 ? "" : p}\\pi}{${q}}`; };
const segTex = (L) => `\\left[${L[0]};\\ ${L[1]}\\right]`;
const targetWord = { 1: "единственное решение", 2: "ровно два различных решения", 3: "ровно три различных решения", 4: "ровно четыре различных решения" };

// 8. Система неравенств x ≤ 2a + c, 2r·x ≥ x² + a², x + a > 0: хотя бы одно решение на [L; L+1]
P19.push(() => retry(() => {
  const r = int(2, 5), c = int(r, 2 * r + 1), L = int(1, 2 * r - 2); if (r === 3 && c === 6 && L === 1) return null; const R2 = L + 1;
  const pred = (a) => { if (Math.abs(a) > r + 1e-12) return false; const sq = sqrt(Math.max(0, r * r - a * a)); const lo = Math.max(L, r - sq), hi = Math.min(R2, r + sq, 2 * a + c); return lo <= hi + 1e-12 && -a < hi - 1e-12; };
  const e1 = 2 * r * L - L * L, e2 = 2 * r * R2 - R2 * R2; const extra = [];
  for (const e of [e1, e2]) if (e > 0) { const t = sqf(1, e); extra.push({ v: sqrt(e), t }, { v: -sqrt(e), t: "-" + t }); }
  const lc = qr(5, 4 * c - 4 * r, c * c - 2 * r * c);
  const crit = [r, -r, 0, (L - c) / 2, (R2 - c) / 2, -R2, -c / 3, ...extra.map((o) => o.v), ...lc.map((o) => o.v)];
  const ans = build(pred, crit, { ...texOf(extra), ...texOf(lc) }); if (!ans.length || !nice(ans)) return null;
  const text = `Найдите все значения $a$, при каждом из которых система неравенств\n$$\\begin{cases}x\\le2a+${c},\\\\ ${2 * r}x\\ge x^2+a^2,\\\\ x+a>0\\end{cases}$$\nимеет хотя бы одно решение на отрезке $[${L};${R2}]$.`;
  const steps = [`Будем рассматривать $x$ и $a$ как координаты точки на плоскости $xOa$ и изобразим множество точек, удовлетворяющих системе, при $x\\in[${L};${R2}]$.`,
    `Неравенство $${2 * r}x\\ge x^2+a^2$ равносильно $(x-${r})^2+a^2\\le${r * r}$ — это круг с центром $(${r};0)$ радиуса $${r}$. Неравенство $x\\le2a+${c}$ задаёт полуплоскость $a\\ge\\dfrac{x-${c}}{2}$ (выше прямой), неравенство $x+a>0$ — полуплоскость $a>-x$ (выше прямой $a=-x$, сама прямая не входит). Добавляем полосу $${L}\\le x\\le${R2}$.`,
    `Система имеет решение на отрезке при данном $a$ тогда и только тогда, когда горизонтальная прямая с этим $a$ пересекает построенную фигуру. Найдём «критические» значения $a$, где меняется картина: точки пересечения окружности с прямыми $x=${L}$ и $x=${R2}$ ($a^2=${e1}$${e2 > 0 ? ` и $a^2=${e2}$` : ""}), ординаты точек пересечения прямых $a=\\dfrac{x-${c}}{2}$ и $a=-x$ с границами полосы ($a=${numTex((L - c) / 2)}$, $a=${numTex((R2 - c) / 2)}$, $a=-${R2}$), точки пересечения прямой $a=\\dfrac{x-${c}}{2}$ с окружностью (уравнение $5a^2${sg(4 * c - 4 * r)}a${sg(c * c - 2 * r * c)}=0$), точка $a=-x$ на окружности ($a=0$ или $a=-${r}$).`,
    `Сравнивая для $a$ между критическими значениями наибольшую из нижних границ для $x$ с наименьшей из верхних (и учитывая строгость $x>-a$), получаем, что фигура пересекается горизонтальной прямой при ${set(ans)}.`];
  return mk(text, steps, ans, { count: (a) => (pred(a) ? 1 : 0), target: (n_) => n_ >= 1, crit });
}));

// 9. Система x² + y² = r² + 2ax − a², x² = y²: ровно 2 / 3 / 4 решения
P19.push(() => {
  const r = pick([1, 2, 3, 4, 5, 6]); const N = pick([4, 4, 3, 2]); if (r === 2 && N === 4) return P19[8]();
  const count = (a) => { let n_ = 0; for (const x of uniq(quad(2, -2 * a, a * a - r * r), 1e-12)) n_ += Math.abs(x) < 1e-12 ? 1 : 2; return n_; };
  const crit = [r, -r, r * sqrt(2), -r * sqrt(2)]; const tex = { [r * sqrt(2)]: sqf(r, 2), [-r * sqrt(2)]: "-" + sqf(r, 2) };
  const ans = build((a) => count(a) === N, crit, tex);
  const text = `Найдите все значения $a$, при каждом из которых система\n$$\\begin{cases}x^2+y^2=${r * r}+2ax-a^2,\\\\ x^2=y^2\\end{cases}$$\nимеет ровно ${N} ${N === 2 ? "решения" : N === 3 ? "решения" : "решения"}.`;
  const steps = [`Первое уравнение: $(x-a)^2+y^2=${r * r}$ — окружность с центром $(a;0)$ радиуса $${r}$. Второе: $y=x$ или $y=-x$ — пара прямых, симметричных относительно оси $Ox$; окружность тоже симметрична относительно $Ox$.`,
    `Подставим $y=\\pm x$: $(x-a)^2+x^2=${r * r}$, то есть $2x^2-2ax+a^2-${r * r}=0$. Каждому корню $x\\ne0$ соответствуют две точки $(x;x)$ и $(x;-x)$, корню $x=0$ — одна точка $(0;0)$.`,
    `$D/4=a^2-2(a^2-${r * r})=${2 * r * r}-a^2$. При $|a|>${sqf(r, 2)}$ корней нет (0 решений), при $|a|=${sqf(r, 2)}$ один корень $x=\\dfrac a2\\ne0$ (2 решения), при $|a|<${sqf(r, 2)}$ два корня. Корень $x=0$ появляется при $a^2=${r * r}$, то есть $a=\\pm${r}$: тогда второй корень $x=a\\ne0$ и решений 3; при остальных $|a|<${sqf(r, 2)}$ решений 4.`,
    `Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === N, crit });
});

// 10. |Ax² + Bx + C| = Dx − Ax² − a: число решений
P19.push(() => retry(() => {
  const al = pick([1, 2, 3]), be = int(1, 3) * pick([1, -1]), ga = int(1, 3) * pick([1, -1]); if (gcd(Math.abs(be), al) !== 1) return null; // (αx − β)(x + γ)
  const A = al, B = al * ga - be, C = -be * ga; const r1 = Math.min(be / al, -ga), r2 = Math.max(be / al, -ga); if (r1 === r2) return null;
  const Dd = int(2, 9) * pick([1, -1]); if (A === 2 && B === 3 && C === -2 && Math.abs(Dd) === 8) return null;
  const out = (x) => x <= r1 || x >= r2; const g = (x) => (out(x) ? -2 * A * x * x + (Dd - B) * x - C : (Dd + B) * x + C);
  const roots = (a) => { const R = []; for (const x of quad(-2 * A, Dd - B, -C - a)) if (out(x)) R.push(x); const k = Dd + B; if (k !== 0) { const x = (a - C) / k; if (x > r1 && x < r2) R.push(x); } else if (Math.abs(C - a) < 1e-12) R.push(NaN, NaN, NaN); return R; };
  const count = (a) => { const R = roots(a); return R.some((x) => Number.isNaN(x)) ? 99 : uniq(R, 1e-10).length; };
  const xv = (Dd - B) / (4 * A); const crit = [g(r1), g(r2)]; if (out(xv)) crit.push(g(xv));
  const T = pick([[1, "либо не имеет решений, либо имеет единственное решение", (n_) => n_ <= 1], [2, "имеет ровно два различных решения", (n_) => n_ === 2], [3, "имеет ровно три различных решения", (n_) => n_ === 3], [1, "имеет единственное решение", (n_) => n_ === 1]]);
  const ans = build((a) => T[2](count(a)), crit); if (!ans.length || !nice(ans)) return null; if (ans.length === 1 && ans[0].a === -INF && ans[0].b === INF) return null;
  const poly = `${A === 1 ? "" : A}x^2${B === 0 ? "" : B === 1 ? "+x" : B === -1 ? "-x" : sg(B) + "x"}${C === 0 ? "" : sg(C)}`;
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\left|${poly}\\right|=${Dd === 1 ? "" : Dd === -1 ? "-" : Dd}x-${A === 1 ? "" : A}x^2-a$$\n${T[1]}.`;
  const outT = `${-2 * A}x^2${Dd - B === 0 ? "" : (Dd - B === 1 ? "+" : Dd - B === -1 ? "-" : sg(Dd - B)) + "x"}${-C === 0 ? "" : sg(-C)}`.replace(/(^|[+-])1x/, "$1x");
  const steps = [`Запишем уравнение в виде $a=${Dd === 1 ? "" : Dd === -1 ? "-" : Dd}x-${A === 1 ? "" : A}x^2-\\left|${poly}\\right|$ и исследуем, сколько раз горизонтальная прямая $y=a$ пересекает график функции $g(x)$ в правой части. Корни выражения под модулем: $x=${numTex(r1)}$ и $x=${numTex(r2)}$.`,
    `При $x\\le${numTex(r1)}$ и $x\\ge${numTex(r2)}$ модуль раскрывается со знаком «плюс»: $g(x)=${outT}$ — парабола ветвями вниз с вершиной в точке $x_0=${numTex(xv)}$${out(xv) ? `, лежащей в этой области, $g(x_0)=${numTex(g(xv))}$` : `, не лежащей в этой области`}. При $${numTex(r1)}<x<${numTex(r2)}$: $g(x)=${lin(Dd + B, C)}$ — ${Dd + B === 0 ? "константа" : "линейная функция"}.`,
    `Значения в точках стыка: $g(${numTex(r1)})=${numTex(g(r1))}$, $g(${numTex(r2)})=${numTex(g(r2))}$. Подсчитав число точек пересечения прямой $y=a$ с графиком на каждом промежутке между значениями $${uniq(crit, 1e-9).sort((u, w) => u - w).map(numTex).join("$, $")}$ и в самих этих значениях, получаем, что уравнение ${T[1]} при ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: T[2], crit, scan: (x, a) => Math.abs(A * x * x + B * x + C) - (Dd * x - A * x * x - a), xr: [-25, 25] });
}));

// 11. (tg x + k)² − (a² + 2a + m)(tg x + k) + a²(2a + m) = 0: ровно N решений на отрезке
P19.push(() => retry(() => {
  const k = int(2, 9), m = int(2, 10); if (k === 6 && m === 8) return null; const segV = pick([0, 1]);
  const segT = segV === 0 ? "\\left[0;\\dfrac{3\\pi}{2}\\right)" : "\\left(-\\dfrac{\\pi}{2};\\pi\\right]";
  const Nc = (c) => (segV === 0 ? (c >= 0 ? 2 : 1) : c <= 0 ? 2 : 1);
  const count = (a) => { const c1 = a * a - k, c2 = 2 * a + m - k; return Math.abs(c1 - c2) < 1e-12 ? Nc(c1) : Nc(c1) + Nc(c2); };
  const sk = sqf(1, k); const r1 = { v: sqrt(k), t: sk }, r2 = { v: -sqrt(k), t: "-" + sk }; const eq = qr(1, -2, -m);
  const crit = [r1.v, r2.v, (k - m) / 2, ...eq.map((o) => o.v)]; const N = pick([2, 3]);
  const ans = build((a) => count(a) === N, crit, { ...texOf([r1, r2]), ...texOf(eq) }); if (!ans.length || !nice(ans)) return null;
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$(\\operatorname{tg}x+${k})^2-(a^2+2a+${m})(\\operatorname{tg}x+${k})+a^2(2a+${m})=0$$\nимеет на промежутке $${segT}$ ровно ${N === 2 ? "два" : "три"} решения.`;
  const steps = [`Пусть $t=\\operatorname{tg}x+${k}$. Уравнение $t^2-(a^2+2a+${m})t+a^2(2a+${m})=0$ по теореме Виета имеет корни $t=a^2$ и $t=2a+${m}$. Значит, $\\operatorname{tg}x=a^2-${k}$ или $\\operatorname{tg}x=2a${sg(m - k)}$.`,
    segV === 0 ? `На промежутке $\\left[0;\\dfrac{3\\pi}{2}\\right)$ уравнение $\\operatorname{tg}x=c$ имеет одно решение на интервале $\\left(\\dfrac{\\pi}{2};\\dfrac{3\\pi}{2}\\right)$ при любом $c$ и ещё одно на $\\left[0;\\dfrac{\\pi}{2}\\right)$ при $c\\ge0$. Итак, два решения при $c\\ge0$ и одно при $c<0$.`
      : `На промежутке $\\left(-\\dfrac{\\pi}{2};\\pi\\right]$ уравнение $\\operatorname{tg}x=c$ имеет одно решение на $\\left(-\\dfrac{\\pi}{2};\\dfrac{\\pi}{2}\\right)$ при любом $c$ и ещё одно на $\\left(\\dfrac{\\pi}{2};\\pi\\right]$ при $c\\le0$. Итак, два решения при $c\\le0$ и одно при $c>0$.`,
    `Значения $c_1=a^2-${k}$ и $c_2=2a${sg(m - k)}$ совпадают при $a^2-2a-${m}=0$, то есть $a=${eq.map((o) => o.t).join("$ или $a=")}$; тогда решений столько же, сколько у одного уравнения. Иначе решения двух уравнений различны и их количества складываются. Знак $c_1$ меняется при $a=\\pm${sk}$, знак $c_2$ — при $a=${numTex((k - m) / 2)}$.`,
    `Перебирая промежутки между этими значениями, получаем ровно ${N === 2 ? "два" : "три"} решения при ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === N, crit });
}));

// 12. A·sin x + B·cos x = a: единственное решение / ровно два решения на отрезке
P19.push(() => retry(() => {
  const V = pick([{ A: "\\sqrt3", B: 1, R: 2, phi: 30, st: 30 }, { A: "\\sqrt3", B: -1, R: 2, phi: -30, st: 30 }, { A: 1, B: "\\sqrt3", R: 2, phi: 60, st: 30 }, { A: 1, B: 1, R: sqrt(2), phi: 45, st: 45 }, { A: 1, B: -1, R: sqrt(2), phi: -45, st: 45 }]);
  const n1 = int(-4, 6), len = pick(V.st === 30 ? [4, 5, 6, 7, 8] : [3, 4, 5, 6]); const x1 = n1 * V.st, x2 = x1 + len * V.st; const u1 = x1 + V.phi, u2 = x2 + V.phi;
  const vals = (u) => V.R * Math.sin((u * PI) / 180); const TB = V.R === 2 ? { 0: "0", 1: "1", 2: "2", [sqrt(3)]: "\\sqrt3" } : { 0: "0", 1: "1", [sqrt(2)]: "\\sqrt2" };
  const tv = (v) => { for (const [k, t] of Object.entries(TB)) { if (Math.abs(+k - v) < 1e-9) return t; if (Math.abs(+k + v) < 1e-9) return "-" + t; } return numTex(v); };
  const count = (a) => { const s = a / V.R; if (Math.abs(s) > 1 + 1e-12) return 0; const b = (Math.asin(Math.max(-1, Math.min(1, s))) * 180) / PI; const U = [];
    for (let kk = -3; kk <= 3; kk++) for (const u of [b + 360 * kk, 180 - b + 360 * kk]) if (u >= u1 - 1e-9 && u <= u2 + 1e-9) U.push(u); return uniq(U, 1e-7).length; };
  const crit = [vals(u1), vals(u2)]; for (let kk = -3; kk <= 3; kk++) for (const u of [90 + 360 * kk, 270 + 360 * kk]) if (u > u1 && u < u2) crit.push(vals(u));
  const N = pick([1, 2]); const tex = {}; for (const v of crit) tex[v] = tv(v); const ans = build((a) => count(a) === N, crit, tex); if (!ans.length || !nice(ans)) return null;
  const At = V.A === 1 ? "" : V.A, Bt = V.B === 1 ? "+" : V.B === -1 ? "-" : "+" + V.B; const Rt = V.R === 2 ? "2" : "\\sqrt2";
  const phT = V.phi > 0 ? `+${piTex(V.phi)}` : `-${piTex(-V.phi)}`;
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$${At}\\sin x${Bt}\\cos x=a$$\nимеет ${N === 1 ? "единственное решение" : "ровно два решения"} на отрезке $\\left[${piTex(x1)};\\ ${piTex(x2)}\\right]$.`;
  const steps = [`Преобразуем левую часть (метод вспомогательного угла): $${At}\\sin x${Bt}\\cos x=${Rt}\\sin\\left(x${phT}\\right)$. Пусть $u=x${phT}$; при $x\\in\\left[${piTex(x1)};${piTex(x2)}\\right]$ получаем $u\\in\\left[${piTex(u1)};${piTex(u2)}\\right]$, и каждому $u$ соответствует ровно один $x$.`,
    `Уравнение принимает вид $${Rt}\\sin u=a$. Рассмотрим функцию $h(u)=${Rt}\\sin u$ на отрезке $\\left[${piTex(u1)};${piTex(u2)}\\right]$: $h\\left(${piTex(u1)}\\right)=${tv(vals(u1))}$, $h\\left(${piTex(u2)}\\right)=${tv(vals(u2))}$${crit.length > 2 ? `, во внутренних точках экстремума значения $${crit.slice(2).map(tv).join("$, $")}$` : ""}.`,
    `Число решений равно числу точек пересечения горизонтальной прямой $y=a$ с графиком $h$ на этом отрезке. Подсчитывая его для значений $a$ между найденными и в них самих, получаем ${N === 1 ? "единственное решение" : "ровно два решения"} при ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === N, crit });
}));

// 13. √(kx − a) + (a − m)/√(kx − a) = n: ровно один / ровно два корня
P19.push(() => {
  let k, m, n; do { k = int(1, 4); m = int(1, 9); n = int(1, 4); } while (k === 2 && m === 4 && n === 1); const N = pick([1, 2]);
  const count = (a) => quad(1, -n, a - m).filter((t) => t > 1e-12).length; const crit = [m, m + (n * n) / 4]; const ans = build((a) => count(a) === N, crit);
  const kx = k === 1 ? "x" : k + "x";
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\sqrt{${kx}-a}+\\dfrac{a-${m}}{\\sqrt{${kx}-a}}=${n}$$\nимеет ${N === 1 ? "единственный корень" : "ровно два различных корня"}.`;
  const steps = [`Пусть $t=\\sqrt{${kx}-a}$; тогда $t>0$ (выражение стоит в знаменателе), и каждому $t>0$ соответствует ровно один $x=\\dfrac{t^2+a}{${k}}$. Уравнение принимает вид $t+\\dfrac{a-${m}}{t}=${n}$, то есть $t^2-${n === 1 ? "" : n}t+a-${m}=0$ при $t>0$.`,
    `Нужно, чтобы это квадратное уравнение имело ${N === 1 ? "ровно один положительный корень" : "два различных положительных корня"}. Дискриминант $D=${n * n}-4(a-${m})$, сумма корней $${n}>0$, произведение $a-${m}$.`,
    N === 2 ? `Два различных положительных корня: $D>0$ и произведение $a-${m}>0$, то есть $${m}<a<${numTex(m + (n * n) / 4)}$.`
      : `Ровно один положительный корень получается, если корни разных знаков ($a-${m}<0$), если один корень равен нулю, а другой ($t=${n}$) положителен ($a=${m}$), или если $D=0$ и корень $t=${numTex(n / 2)}>0$ ($a=${numTex(m + (n * n) / 4)}$).`,
    `Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === N, crit, scan: (x, a) => (k * x - a <= 0 ? NaN : sqrt(k * x - a) + (a - m) / sqrt(k * x - a) - n), xr: [-30, 40] });
});

// 14. √(x⁴ + (a − c)⁴) = k|x + a − c| + k|x − a + c|: единственное решение
P19.push(() => {
  let c, k; do { c = int(-6, 9); k = int(1, 3); } while (c === 5 && k === 1);
  const count = (a) => { const b = a - c, B = Math.abs(b); if (B < 1e-12) return 3; const R = []; const rhs = 4 * k * k * b * b - b ** 4;
    if (rhs >= -1e-12) { const x = Math.pow(Math.max(0, rhs), 0.25); if (x <= B + 1e-12) R.push(x, -x); }
    for (const s of quad(1, -4 * k * k, b ** 4)) if (s > b * b + 1e-12) R.push(sqrt(s), -sqrt(s)); return uniq(R, 1e-9).length; };
  const crit = [c, c - 2 * k, c + 2 * k]; const ans = build((a) => count(a) === 1, crit); const bT = c === 0 ? "a" : `a${sg(-c)}`; const kk = k === 1 ? "" : k;
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\sqrt{x^4+(${bT})^4}=${kk}|x+${bT}|+${kk}|x-${c === 0 ? "a" : `a${sg(c)}`.replace("x-a", "x-a")}|$$\nимеет единственное решение.`.replace(`|x-a${sg(c)}|`, `|x-a${sg(c)}|`);
  const steps = [`Обозначим $b=${bT}$. Уравнение $\\sqrt{x^4+b^4}=${kk}(|x+b|+|x-b|)$ не меняется при замене $x$ на $-x$, поэтому вместе с корнем $x_0$ оно имеет корень $-x_0$. Единственным решением может быть только $x=0$.`,
    `Подставим $x=0$: $b^2=${2 * k}|b|$, откуда $b=0$ или $|b|=${2 * k}$.`,
    `При $b=0$: $x^2=${2 * k}|x|$, корни $x=0$ и $x=\\pm${2 * k}$ — три решения, не подходит.`,
    `При $|b|=${2 * k}$ воспользуемся равенством $|x+b|+|x-b|=2\\max(|x|,|b|)$. Если $|x|\\le${2 * k}$: $x^4+b^4=${4 * k * k}b^2=b^4$, откуда $x=0$. Если $|x|>${2 * k}$: $x^4+b^4=${4 * k * k}x^2=b^2x^2$, то есть $x^4-b^2x^2+b^4=0$ — дискриминант $b^4-4b^4<0$, решений нет. Значит, решение единственно.`,
    `$${bT}=\\pm${2 * k}$, откуда ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === 1, crit, scan: (x, a) => sqrt(x ** 4 + (a - c) ** 4) - k * Math.abs(x + a - c) - k * Math.abs(x - a + c), xr: [-15, 15] });
});

// 15. (p·cos x − q − a)·cos x − r·cos 2x + s = 0: хотя бы один корень
P19.push(() => {
  let r, q, s; do { r = pick([1.5, 2, 2.5, 3, 3.5, 4]); q = int(1, 6); s = pick([0.5, 1, 1.5, 2, 2.5, 3]); } while (r + s <= 1 || (r === 2.5 && q === 3 && s === 1.5) || !Number.isInteger(r + s));
  const p = 2 * r - 1, m = r + s; const lo = 1 - q - m, hi = m - 1 - q;
  const count = (a) => (quad(1, q + a, -m).some((c) => Math.abs(c) <= 1 + 1e-12) ? 1 : 0); const crit = [lo, hi]; const ans = build((a) => count(a) === 1, crit);
  const D = (v) => numTex(v).replace("{,}", "{,}");
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$(${D(p)}\\cos x-${q}-a)\\cos x-${D(r)}\\cos2x+${D(s)}=0$$\nимеет хотя бы один корень.`;
  const steps = [`Пусть $c=\\cos x\\in[-1;1]$; $\\cos2x=2c^2-1$. Уравнение: $${D(p)}c^2-(${q}+a)c-${D(2 * r)}c^2+${D(r)}+${D(s)}=0$, то есть $-c^2-(${q}+a)c+${m}=0$, или $f(c)=c^2+(a+${q})c-${m}=0$.`,
    `Исходное уравнение имеет корень тогда и только тогда, когда $f(c)=0$ имеет корень на отрезке $[-1;1]$. Произведение корней равно $-${m}<0$, поэтому корни разных знаков, и $f(0)=-${m}<0$.`,
    `Положительный корень лежит в $(0;1]$ тогда и только тогда, когда $f(1)\\ge0$: $1+a+${q}-${m}\\ge0$, $a\\ge${hi}$. Отрицательный корень лежит в $[-1;0)$ тогда и только тогда, когда $f(-1)\\ge0$: $1-a-${q}-${m}\\ge0$, $a\\le${lo}$.`,
    `Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ >= 1, crit });
});

// 16. log_{1−x}(c − a − x) = 2: хотя бы один корень на [L; 1)
P19.push(() => {
  let c, L, sgA; do { c = int(-3, 6); L = -int(1, 4); sgA = pick([1, -1]); } while (c === 3 && L === -2 && sgA === -1);
  // sgA = −1: аргумент c − a − x, иначе a − x + c; a = ∓(… )
  const h = (x) => (sgA === -1 ? c - x - (1 - x) ** 2 : (1 - x) ** 2 + x - c); // значение a, при котором x — корень
  const count = (a) => { // корни: x² − x + (1 − c ± a)… решаем численно-аналитически
    const R = sgA === -1 ? quad(-1, 1, c - 1 - a) : quad(1, -1, 1 - c - a); return R.filter((x) => x >= L - 1e-12 && x < 1 - 1e-12 && Math.abs(x) > 1e-12).length; };
  const crit = [h(L), h(0.5), h(0), h(1)]; const ans = build((a) => count(a) >= 1, crit);
  const arg = sgA === -1 ? `${c}-a-x` : `a-x${sg(c)}`.replace("+0", "");
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\log_{1-x}(${arg})=2$$\nимеет хотя бы один корень, принадлежащий промежутку $[${L};1)$.`;
  const expr = sgA === -1 ? `-x^2+x${sg(c - 1)}` : `x^2-x${sg(1 - c)}`;
  const steps = [`Основание логарифма: $1-x>0$ и $1-x\\ne1$, то есть $x<1$, $x\\ne0$. При этих условиях уравнение равносильно $${arg}=(1-x)^2$ (аргумент тогда автоматически положителен).`,
    `Выразим параметр: $a=${expr.replace(/([+-])0$/, "")}$. Значит, нужно найти множество значений функции $h(x)=${expr.replace(/([+-])0$/, "")}$ на множестве $[${L};0)\\cup(0;1)$.`,
    `$h$ — квадратичная функция с вершиной в точке $x=\\dfrac12$: $h\\left(\\dfrac12\\right)=${numTex(h(0.5))}$. Значения на концах: $h(${L})=${numTex(h(L))}$, $h(1)=${numTex(h(1))}$ (не достигается), $h(0)=${numTex(h(0))}$ — достигается ещё только при $x=1$, то есть тоже не достигается.`,
    `Множество значений: ${set(ans).replace("$a", "$h")}. Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ >= 1, crit });
});

// 17. ln(pa − x)·ln(ux + v·a + w) = ln(pa − x)·ln(x − a): ровно один корень на [0; R]
P19.push(() => retry(() => {
  const p = int(2, 7), u = 2, v = pick([1, 2, 3]), w = -int(1, 4), Rr = pick([1, 2, 3]); // ux + va + w = x − a ⇒ x = −(v+1)a − w
  if (p === 6 && v === 2 && w === -2) return null;
  const A1 = { x: (a) => p * a - 1 }, A2 = { x: (a) => -(v + 1) * a - w };
  const ok = (x, a) => p * a - x > 1e-12 && u * x + v * a + w > 1e-12 && x - a > 1e-12;
  const roots = (a) => uniq([A1.x(a), A2.x(a)].filter((x) => ok(x, a) && x >= -1e-12 && x <= Rr + 1e-12), 1e-11);
  const count = (a) => roots(a).length;
  // критические значения: концы отрезка и обращение условий в равенство для каждого корня, совпадение корней
  const crit = [1 / p, (Rr + 1) / p, 1 / (p - 1), (1 - w) / (u + v * p) * 1, -w / (v + 1), (Rr + w) / -(v + 1), (1 - w) / (p + v + 1), -w / (v + 2), -w / (v + 1 + p) * 1, (-w + 0) / (u + v), 0];
  // точные: x1 = pa − 1: x1 ≥ 0 ⇔ a ≥ 1/p; x1 ≤ R ⇔ a ≤ (R+1)/p; x1 − a > 0 ⇔ a > 1/(p−1); u x1 + v a + w > 0 ⇔ a > (u − w)/(u p + v)
  crit.push((u - w) / (u * p + v)); // x2 = −(v+1)a − w: x2 ≥ 0, ≤ R, x2 − a > 0 ⇔ a < −w/(v+2); p a − x2 > 0 ⇔ a > −w/(p + v + 1); совпадение x1 = x2 ⇔ a = (1 − w)/(p + v + 1)
  const ans = build((a) => count(a) === 1, crit); if (!ans.length || !nice(ans)) return null;
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\ln(${p}a-x)\\cdot\\ln(2x+${v === 1 ? "" : v}a${sg(w)})=\\ln(${p}a-x)\\cdot\\ln(x-a)$$\nимеет ровно один корень на отрезке $[0;${Rr}]$.`;
  const steps = [`Область определения: $${p}a-x>0$, $2x+${v === 1 ? "" : v}a${sg(w)}>0$, $x-a>0$. Уравнение равносильно совокупности $\\ln(${p}a-x)=0$ или $\\ln(2x+${v === 1 ? "" : v}a${sg(w)})=\\ln(x-a)$.`,
    `Первый случай: $${p}a-x=1$, $x_1=${p}a-1$. Условия: $x_1-a=${cf(p - 1, "a")}-1>0$, $2x_1+${v === 1 ? "" : v}a${sg(w)}=${2 * p + v}a${sg(w - 2)}>0$ и $0\\le x_1\\le${Rr}$, то есть $a>${numTex(1 / (p - 1))}$, $a>${numTex((2 - w) / (2 * p + v))}$, $${numTex(1 / p)}\\le a\\le${numTex((Rr + 1) / p)}$.`,
    `Второй случай: $2x+${v === 1 ? "" : v}a${sg(w)}=x-a$, $x_2=-${v + 1}a${sg(-w)}$. Условия: $x_2-a=-${v + 2}a${sg(-w)}>0$, $${p}a-x_2=${p + v + 1}a${sg(w)}>0$ и $0\\le x_2\\le${Rr}$, то есть $a<${numTex(-w / (v + 2))}$, $a>${numTex(-w / (p + v + 1))}$, $${numTex((-w - Rr) / (v + 1))}\\le a\\le${numTex(-w / (v + 1))}$ (условие $2x_2+${v === 1 ? "" : v}a${sg(w)}>0$ совпадает с $x_2-a>0$).`,
    `Корни совпадают при $${p}a-1=-${v + 1}a${sg(-w)}$, то есть $a=${numTex((1 - w) / (p + v + 1))}$. Ровно один корень на отрезке — когда выполнены условия ровно для одного из случаев или корни совпадают. Ответ: ${set(ans)}.`];
  const scan = (x, a) => (p * a - x <= 0 || 2 * x + v * a + w <= 0 || x - a <= 0 ? NaN : Math.log(p * a - x) * (Math.log(2 * x + v * a + w) - Math.log(x - a)));
  return mk(text, steps, ans, { count, target: (n_) => n_ === 1, crit, scan, xr: [0, Rr] });
}));

// 18. x³ + px² − x·log₂(b − d) + q = 0: единственное решение на [−1; 2] (параметр b)
P19.push(() => {
  let p, d; do { p = pick([0, 2, 4]); d = int(1, 5); } while (p === 2 && d === 1); const q = p + 2;
  const g = (x) => x * x + p * x + q / x; const gm1 = g(-1), g1 = g(1), g2 = g(2);
  const cnt = (c) => (c <= gm1 ? 1 : 0) + (c < g1 ? 0 : c === g1 ? 1 : c <= g2 ? 2 : 1);
  const count = (b) => (b <= d ? -1 : cnt(Math.round(Math.log2(b - d) * 1e12) / 1e12));
  const B = (c) => d + 2 ** c; const crit = [d, B(gm1), B(g1), B(g2)]; const ans = build((b) => count(b) === 1, crit);
  const pw = (c) => (c >= 0 ? String(2 ** c) : `\\dfrac{1}{${2 ** -c}}`);
  const poly = `x^3${p ? `+${p}x^2` : ""}`;
  const text = `Найдите все значения параметра $b$, при каждом из которых уравнение\n$$${poly}-x\\log_2(b-${d})+${q}=0$$\nимеет единственное решение на отрезке $[-1;2]$.`;
  const steps = [`Обозначим $c=\\log_2(b-${d})$ (определено при $b>${d}$; каждому $c$ соответствует ровно одно $b=${d}+2^c$). Число $x=0$ корнем не является, поэтому уравнение равносильно $c=g(x)$, где $g(x)=x^2${p ? `+${p}x` : ""}+\\dfrac{${q}}{x}$, $x\\in[-1;0)\\cup(0;2]$.`,
    `$g'(x)=2x${p ? `+${p}` : ""}-\\dfrac{${q}}{x^2}=\\dfrac{2x^3${p ? `+${p}x^2` : ""}-${q}}{x^2}=\\dfrac{(x-1)(2x^2+${p + 2}x+${q})}{x^2}$; квадратный трёхчлен в скобках положителен при $x>0$. На $[-1;0)$ числитель отрицателен, $g$ убывает от $g(-1)=${gm1}$ до $-\\infty$. На $(0;1]$ $g$ убывает от $+\\infty$ до $g(1)=${g1}$, на $[1;2]$ возрастает до $g(2)=${g2}$.`,
    `Значит, уравнение $c=g(x)$ имеет: одно решение на $[-1;0)$ при $c\\le${gm1}$; на $(0;2]$ — одно решение при $c=${g1}$, два при $${g1}<c\\le${g2}$, одно при $c>${g2}$. Единственное решение на всём отрезке: $c\\le${gm1}$, $c=${g1}$ или $c>${g2}$.`,
    `Переходим к $b=${d}+2^c$ (функция возрастающая): $${d}<b\\le${d}+${pw(gm1)}$, $b=${d}+${pw(g1)}$, $b>${d}+${pw(g2)}$. Ответ: ${ansStr(ans, "b")}.`];
  return mk(text, steps, ans, { v: "b", count, target: (n_) => n_ === 1, crit, scan: (x, b) => (b <= d ? NaN : x ** 3 + p * x * x - x * Math.log2(b - d) + q), xr: [-1, 2] });
});

// 19. |x² − 2ax + p| = |qa − x² − 2x − r|: более двух различных корней
P19.push(() => retry(() => {
  const q = pick([2, 4, 6, 8]), r = int(1, 5), p = q + r; if (q === 6 && r === 1) return null;
  const count = (a) => { if (Math.abs(a + 1) < 1e-12) return 99; return uniq([q / 2, ...quad(2, 2 * (1 - a), p + r - q * a)], 1e-10).length; };
  const D = qr(1, 2 * q - 2, 1 - 2 * p - 2 * r); const ac = (q * q / 2 + q + p + r) / (2 * q); const crit = [-1, ac, ...D.map((o) => o.v)];
  const ans = build((a) => count(a) > 2, crit, texOf(D)); if (!nice(ans)) return null;
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$|x^2-2ax+${p}|=|${q}a-x^2-2x-${r}|$$\nимеет более двух различных корней.`;
  const steps = [`$|A|=|B|$ равносильно $A=B$ или $A=-B$, то есть $(A-B)(A+B)=0$. Здесь $A+B=-2ax-2x+${p - r}+${q}a=(a+1)(${q}-2x)$, $A-B=2x^2-2ax+2x+${p + r}-${q}a$.`,
    `При $a=-1$ равенство $A+B=0$ выполнено при всех $x$ — корней бесконечно много, это значение подходит. При $a\\ne-1$ из $A+B=0$ получаем корень $x=${q / 2}$, а из $A-B=0$ — уравнение $x^2+(1-a)x+${numTex((p + r) / 2)}-${q === 2 ? "" : numTex(q / 2)}a=0$.`,
    `Корней больше двух только если квадратное уравнение имеет два различных корня, отличных от $${q / 2}$. $D=(1-a)^2-4\\left(${numTex((p + r) / 2)}-${q === 2 ? "" : numTex(q / 2)}a\\right)=a^2${sg(2 * q - 2)}a${sg(1 - 2 * p - 2 * r)}>0$, откуда $a<${D[0].t}$ или $a>${D[1].t}$. Число $x=${q / 2}$ является его корнем при $${numTex(q * q / 4)}+${q / 2}(1-a)+${numTex((p + r) / 2)}-${q === 2 ? "" : numTex(q / 2)}a=0$, то есть при $a=${numTex(ac)}$ — это значение исключаем${ac > D[0].v && ac < D[1].v ? " (оно и так не входит в найденное множество)" : ""}.`,
    `Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ > 2, crit, scan: (x, a) => Math.abs(x * x - 2 * a * x + p) - Math.abs(q * a - x * x - 2 * x - r), xr: [-30, 30] });
}));

// 20. x⁴ − y⁴ = s·a − t, x² + y² = a: ровно четыре (два) решения
const T20 = []; for (let m = 1; m <= 9; m++) for (let n = m + 1; n <= 12; n++) { const s = m + n, t = m * n, D = s * s + 4 * t, k = Math.round(sqrt(D)); if (k * k === D && (k - s) % 2 === 0 && !(m === 4 && n === 6)) T20.push([m, n, (k - s) / 2]); }
P19.push(() => {
  const [m, n, r0] = pick(T20); const s = m + n, t = m * n; const N = pick([4, 4, 2]);
  const count = (a) => { if (a <= 0) return 0; const u = (a * a + s * a - t) / (2 * a), v = (a * a - s * a + t) / (2 * a); const c = (w) => (w > 1e-12 ? 2 : Math.abs(w) <= 1e-12 ? 1 : 0); return c(u) * c(v); };
  const crit = [0, m, n, r0]; const ans = build((a) => count(a) === N, crit);
  const text = `Найдите все значения $a$, при каждом из которых система уравнений\n$$\\begin{cases}x^4-y^4=${s}a-${t},\\\\ x^2+y^2=a\\end{cases}$$\nимеет ровно ${N === 4 ? "четыре" : "два"} различных решения.`;
  const steps = [`Пусть $u=x^2\\ge0$, $v=y^2\\ge0$. Система: $u+v=a$, $(u-v)(u+v)=${s}a-${t}$. При $a\\le0$ решений нет (при $a=0$ получаем $u=v=0$, но тогда $0=-${t}$). При $a>0$: $u-v=\\dfrac{${s}a-${t}}{a}$, откуда $u=\\dfrac{a^2+${s}a-${t}}{2a}$, $v=\\dfrac{a^2-${s}a+${t}}{2a}$.`,
    `Каждому $u>0$ соответствуют два значения $x$, значению $u=0$ — одно; так же для $v$ и $y$. Число решений системы равно произведению этих количеств.`,
    `$a^2+${s}a-${t}=(a-${r0})(a+${s + r0})$ положительно при $a>${r0}$ и равно нулю при $a=${r0}$; $a^2-${s}a+${t}=(a-${m})(a-${n})$ положительно при $a<${m}$ или $a>${n}$ и равно нулю при $a=${m}$ и $a=${n}$.`,
    N === 4 ? `Четыре решения — когда $u>0$ и $v>0$: ${set(ans)}.` : `Два решения — когда одно из чисел $u$, $v$ положительно, а другое равно нулю: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === N, crit });
});

// 21. a x² + a y² + p·a·x + (a + k) y + 1 = 0, xy + 1 = x + y: ровно четыре решения
P19.push(() => retry(() => {
  const p = pick([1, 2, 3, 4]), k = int(1, 4); if (p === 2 && k === 2) return null;
  const pts = (a) => { const P = []; for (const y of quad(a, a + k, a + p * a + 1)) P.push([1, y]); for (const x of quad(a, p * a, 2 * a + k + 1)) P.push([x, 1]); const out = []; for (const u of P) if (!out.some((w) => Math.abs(w[0] - u[0]) < 1e-10 && Math.abs(w[1] - u[1]) < 1e-10)) out.push(u); return out; };
  const count = (a) => pts(a).length;
  const D1 = qr(-3 - 4 * p, 2 * k - 4, k * k), D2 = qr(p * p - 8, -4 * (k + 1), 0); const a11 = -(k + 1) / (3 + p);
  const crit = [0, a11, ...D1.map((o) => o.v), ...D2.map((o) => o.v)]; const ans = build((a) => count(a) === 4, crit, { ...texOf(D1), ...texOf(D2) }); if (!ans.length || !nice(ans)) return null;
  const text = `Найдите все значения $a$, при каждом из которых система уравнений\n$$\\begin{cases}ax^2+ay^2+${p === 1 ? "" : p}ax+(a+${k})y+1=0,\\\\ xy+1=x+y\\end{cases}$$\nимеет ровно четыре различных решения.`;
  const steps = [`Второе уравнение: $xy-x-y+1=0$, то есть $(x-1)(y-1)=0$: $x=1$ или $y=1$.`,
    `При $x=1$ первое уравнение: $ay^2+(a+${k})y+${p + 1 === 1 ? "" : p + 1}a+1=0$. При $y=1$: $ax^2+${p === 1 ? "" : p}ax+2a+${k + 1}=0$. При $a=0$ оба уравнения линейные и дают не более двух решений, поэтому $a\\ne0$.`,
    `Четыре решения — когда каждое квадратное уравнение имеет два различных корня и среди полученных точек нет точки $(1;1)$, общей для обеих прямых. Дискриминанты: $D_1=(a+${k})^2-4a(${p + 1}a+1)=${cf(-3 - 4 * p, "a^2")}${2 * k - 4 === 0 ? "" : (2 * k - 4 === 1 ? "+" : 2 * k - 4 === -1 ? "-" : sg(2 * k - 4)) + "a"}+${k * k}$, $D_2=${cf(p * p, "a^2")}-4a(2a+${k + 1})=a(${cf(p * p - 8, "a")}-${4 * (k + 1)})$.`,
    `$D_1>0$ при $${D1[0].t}<a<${D1[1].t}$; $D_2>0$ при ${p * p - 8 > 0 ? `$a<0$ или $a>${D2[1].t}$` : `$${D2[0].t}<a<0$`}. Точка $(1;1)$ лежит на кривой первого уравнения при $${3 + p}a+${k + 1}=0$, $a=${numTex(a11)}$ — это значение исключаем.`,
    `Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === 4, crit });
}));

// 22. Наименьшее значение f(x) = (kx − a)² + pa + q на множестве |x| ≥ 1 не меньше M
P19.push(() => retry(() => {
  const k = pick([1, 2, 3]), p = int(1, 4) * pick([1, -1]), q = int(-3, 5), M = int(2, 9); if (k === 2 && p === 2 && q === 2 && M === 6) return null;
  const minF = (a) => (Math.abs(a) >= k ? p * a + q : (k - Math.abs(a)) ** 2 + p * a + q); const pred = (a) => minF(a) >= M - 1e-12;
  const R1 = qr(1, p - 2 * k, k * k + q - M), R2 = qr(1, 2 * k + p, k * k + q - M); const crit = [k, -k, (M - q) / p, ...R1.map((o) => o.v), ...R2.map((o) => o.v)];
  const ans = build(pred, crit, { ...texOf(R1), ...texOf(R2) }); if (!ans.length || !nice(ans) || ans.length === 1 && ans[0].a === -INF && ans[0].b === INF) return null;
  const fx = `${k * k === 1 ? "" : k * k}x^2-${2 * k === 1 ? "" : 2 * k}ax+a^2${p === 1 ? "+a" : p === -1 ? "-a" : sg(p) + "a"}${q === 0 ? "" : sg(q)}`;
  const text = `Найдите все значения $a$, при каждом из которых наименьшее значение функции\n$$f(x)=${fx}$$\nна множестве $|x|\\ge1$ не меньше $${M}$.`;
  const ka = k === 1 ? "x" : k + "x";
  const steps = [`$f(x)=(${ka}-a)^2${p === 1 ? "+a" : p === -1 ? "-a" : sg(p) + "a"}${q === 0 ? "" : sg(q)}$ — парабола с вершиной в точке $x_0=\\dfrac{a}{${k}}$.`,
    `Если $|x_0|\\ge1$, то есть $|a|\\ge${k}$, вершина принадлежит множеству и наименьшее значение равно $${lin(p, q, "a")}$. Условие $${lin(p, q, "a")}\\ge${M}$ даёт $a${p > 0 ? "\\ge" : "\\le"}${numTex((M - q) / p)}$.`,
    `Если $|a|<${k}$, вершина лежит в интервале $(-1;1)$, и наименьшее значение достигается в ближайшей к вершине точке множества: при $0\\le a<${k}$ в точке $x=1$, при $-${k}<a<0$ в точке $x=-1$. Тогда $\\min f=(${k}-|a|)^2${p === 1 ? "+a" : p === -1 ? "-a" : sg(p) + "a"}${q === 0 ? "" : sg(q)}$.`,
    `При $0\\le a<${k}$: $a^2${sg(p - 2 * k)}a${sg(k * k + q - M)}\\ge0$; при $-${k}<a<0$: $a^2${sg(2 * k + p)}a${sg(k * k + q - M)}\\ge0$. Решая эти неравенства на своих промежутках и объединяя с результатом предыдущего пункта, получаем ${set(ans)}.`.replace(/([+-])1a/g, "$1a").replace(/[+-]0a/g, "").replace(/[+-]0\\ge/g, "\\ge")];
  return mk(text, steps, ans, { count: (a) => (pred(a) ? 1 : 0), target: (n_) => n_ === 1, crit });
}));

// 23. |(x² + ax + 1)/(x² + x + 1)| < k при всех x
P19.push(() => {
  let k, e; do { k = int(2, 6); e = pick([1, -1]); } while (k === 3 && e === 1);
  // −k(x² + ex + 1) < x² + ax + 1 < k(x² + ex + 1) ⇔ (k+1)x² + (a + ke)x + (k+1) > 0 и (k−1)x² + (ke − a)x + (k−1) > 0
  const pred = (a) => Math.abs(a + k * e) < 2 * (k + 1) && Math.abs(k * e - a) < 2 * (k - 1);
  const crit = [-k * e - 2 * (k + 1), -k * e + 2 * (k + 1), k * e - 2 * (k - 1), k * e + 2 * (k - 1)]; const ans = build(pred, crit);
  const den = `x^2${e > 0 ? "+" : "-"}x+1`, ke = k * e;
  const text = `Найдите все значения $a$, при каждом из которых неравенство\n$$\\left|\\dfrac{x^2+ax+1}{${den}}\\right|<${k}$$\nвыполняется при всех $x$.`;
  const steps = [`Знаменатель $${den}>0$ при всех $x$ (его дискриминант $1-4<0$), поэтому неравенство равносильно двойному: $-${k}(${den})<x^2+ax+1<${k}(${den})$.`,
    `Левое неравенство: $${k + 1}x^2+(a${sg(ke)})x+${k + 1}>0$ при всех $x$ $\\iff$ $(a${sg(ke)})^2-4\\cdot${(k + 1) ** 2}<0$ $\\iff$ $|a${sg(ke)}|<${2 * (k + 1)}$ $\\iff$ $${-ke - 2 * (k + 1)}<a<${-ke + 2 * (k + 1)}$.`,
    `Правое неравенство: $${k - 1 === 1 ? "" : k - 1}x^2-(a${sg(-ke)})x+${k - 1}>0$ при всех $x$ $\\iff$ $(a${sg(-ke)})^2-4\\cdot${(k - 1) ** 2}<0$ $\\iff$ $${ke - 2 * (k - 1)}<a<${ke + 2 * (k - 1)}$.`,
    `Пересекая, получаем ${set(ans)}.`];
  return mk(text, steps, ans, { count: (a) => (pred(a) ? 1 : 0), target: (n_) => n_ === 1, crit });
});

// 24. Монотонная функция: f(u) = u^n + u, f(x²) = f(k|x| − a) (или с cos x / sin x)
P19.push(() => {
  const V = pick(["abs", "abs", "cos", "sin"]); const n = pick([3, 5, 7]); const k = int(2, 6);
  if (V === "abs") {
    const top = (k * k) / 4; const count = (a) => { const R = []; for (const t of quad(1, -k, a)) if (t > 1e-12) R.push(t, -t); else if (Math.abs(t) <= 1e-12) R.push(0); return uniq(R, 1e-10).length; };
    const crit = [0, top]; const ans = build((a) => count(a) > 3, crit);
    const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$x^{${2 * n}}+(a-${k}|x|)^{${n}}+x^2-${k}|x|+a=0$$\nимеет более трёх различных решений.`;
    const steps = [`Перепишем уравнение: $(x^2)^{${n}}+x^2=(${k}|x|-a)^{${n}}+(${k}|x|-a)$. Функция $f(u)=u^{${n}}+u$ строго возрастает на всей прямой (сумма возрастающих), поэтому $f(x^2)=f(${k}|x|-a)$ равносильно $x^2=${k}|x|-a$.`,
      `Получаем $a=${k}|x|-x^2$. Функция $h(x)=${k}|x|-x^2$ чётная; при $x\\ge0$ это парабола $${k}x-x^2$ с вершиной $x=${numTex(k / 2)}$, $h=${numTex(top)}$, и $h(0)=0$.`,
      `Прямая $y=a$ пересекает график $h$ в четырёх точках при $0<a<${numTex(top)}$, в трёх — при $a=0$, в двух — при $a=${numTex(top)}$ и при $a<0$.`,
      `Ответ: ${set(ans)}.`];
    return mk(text, steps, ans, { count, target: (n_) => n_ > 3, crit, scan: (x, a) => x ** (2 * n) + (a - k * Math.abs(x)) ** n + x * x - k * Math.abs(x) + a, xr: [-k - 1, k + 1] });
  }
  const fn = V === "cos" ? "\\cos" : "\\sin"; const lo = 1 - k, hi = 1 + k; // c² + kc на [−1; 1] возрастает (вершина −k/2 ≤ −1)
  const count = (a) => (a >= lo - 1e-12 && a <= hi + 1e-12 ? 1 : 0); const crit = [lo, hi]; const ans = build((a) => count(a) === 1, crit);
  const text = `Найдите все значения $a$, при каждом из которых имеет хотя бы один корень уравнение\n$$${fn}^{${2 * n}}x+(${k}${fn} x-a)^{${n}}+${fn}^2x+${k}${fn} x=a.$$`;
  const steps = [`Перепишем: $(${fn}^2x)^{${n}}+${fn}^2x=(a-${k}${fn} x)^{${n}}+(a-${k}${fn} x)$. Функция $f(u)=u^{${n}}+u$ строго возрастает, поэтому уравнение равносильно $${fn}^2x=a-${k}${fn} x$, то есть $a=${fn}^2x+${k}${fn} x$.`,
    `Пусть $c=${fn} x\\in[-1;1]$. Функция $g(c)=c^2+${k}c$ — парабола с вершиной $c=-${numTex(k / 2)}\\le-1$, поэтому на $[-1;1]$ она возрастает от $g(-1)=${lo}$ до $g(1)=${hi}$ и принимает все промежуточные значения.`,
    `Уравнение имеет корень тогда и только тогда, когда $${lo}\\le a\\le${hi}$. Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ >= 1, crit });
});

// 25. (|px| − qx − r − a)/(x² − sx − a) = 0: ровно два различных решения
P19.push(() => retry(() => {
  const p = int(2, 6), q = int(1, p - 1) * pick([1, -1]), r = int(1, 5), s = int(1, 4) * pick([1, -1]); if (p === 4 && q === 2 && r === 3 && s === 2) return null; if ((s + p - q) ** 2 === 4 * r || (s - p - q) ** 2 === 4 * r) return null; // без касания
  const g = (x) => Math.abs(p * x) - q * x - r; // a = g(x)
  const roots = (a) => { const R = []; const x1 = (a + r) / (p - q); if (x1 >= 0) R.push(x1); const x2 = -(a + r) / (p + q); if (x2 < 0) R.push(x2); return uniq(R, 1e-12).filter((x) => Math.abs(x * x - s * x - a) > 1e-10); };
  const count = (a) => roots(a).length;
  const ex = [...quad(1, -(s + p - q), r).filter((x) => x >= 0), ...quad(1, -(s - p - q), r).filter((x) => x < 0)].map((x) => g(x)); // a, при которых корень числителя обнуляет знаменатель
  const crit = [-r, ...ex]; const ans = build((a) => count(a) === 2, crit); if (!ex.length || !nice(ans) || ex.some((v) => !fracOf(v))) return null;
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\dfrac{|${p}x|${q > 0 ? "-" : "+"}${Math.abs(q) === 1 ? "" : Math.abs(q)}x-${r}-a}{x^2${s > 0 ? "-" : "+"}${Math.abs(s) === 1 ? "" : Math.abs(s)}x-a}=0$$\nимеет ровно два различных решения.`;
  const steps = [`Уравнение равносильно системе: $a=|${p}x|${q > 0 ? "-" : "+"}${Math.abs(q) === 1 ? "" : Math.abs(q)}x-${r}$ и $a\\ne x^2${s > 0 ? "-" : "+"}${Math.abs(s) === 1 ? "" : Math.abs(s)}x$. Рассмотрим на плоскости $xOa$ график $g(x)=|${p}x|${q > 0 ? "-" : "+"}${Math.abs(q) === 1 ? "" : Math.abs(q)}x-${r}$ и выколем точки, лежащие на параболе $a=x^2${s > 0 ? "-" : "+"}${Math.abs(s) === 1 ? "" : Math.abs(s)}x$.`,
    `При $x\\ge0$: $g(x)=${cf(p - q)}-${r}$ — возрастающая; при $x<0$: $g(x)=${cf(-p - q)}-${r}$ — убывающая. Наименьшее значение $g(0)=-${r}$; каждая горизонтальная прямая $a>-${r}$ пересекает график в двух точках, $a=-${r}$ — в одной.`,
    `Точки пересечения графика $g$ с параболой: при $x\\ge0$ из $${cf(p - q)}-${r}=x^2${s > 0 ? "-" : "+"}${Math.abs(s) === 1 ? "" : Math.abs(s)}x$, при $x<0$ из $${cf(-p - q)}-${r}=x^2${s > 0 ? "-" : "+"}${Math.abs(s) === 1 ? "" : Math.abs(s)}x$. Они дают значения $a=${uniq(ex, 1e-9).sort((u, w) => u - w).map(numTex).join("$, $a=")}$, при которых одно (или оба) из решений выколото.`,
    `Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === 2, crit });
}, 600));

// 26. (x + ay − c)(x + ay − ca) = 0, x² + y² = R²: ровно четыре решения
const T26 = []; for (let R = 2; R <= 6; R++) for (let c = R + 1; c * c < 2 * R * R; c++) T26.push([R, c]);
P19.push(() => {
  let [R, c] = pick(T26); if (R === 3 && c === 4) [R, c] = [5, 6]; const e = c * c - R * R; // a² > e/R², a² < R²/e
  const count = (a) => { if (Math.abs(a - 1) < 1e-12) { const d = c * c - R * R * 2; return d < 0 ? 2 : d === 0 ? 1 : 0; } let n_ = 0; for (const C of [c, c * a]) { const d = C * C - R * R * (1 + a * a); n_ += d < -1e-12 ? 2 : Math.abs(d) <= 1e-12 ? 1 : 0; } return n_; };
  const lo = sqrt(e) / R, hi = R / sqrt(e); const tl = sqf(1, e, R), th = sqf(R, e, e);
  const crit = [-hi, -lo, lo, 1, hi]; const ans = build((a) => count(a) === 4, crit, { [lo]: tl, [-lo]: "-" + tl, [hi]: th, [-hi]: "-" + th });
  const text = `Найдите все значения $a$, при каждом из которых система уравнений\n$$\\begin{cases}(x+ay-${c})(x+ay-${c}a)=0,\\\\ x^2+y^2=${R * R}\\end{cases}$$\nимеет ровно четыре различных решения.`;
  const steps = [`Первое уравнение задаёт две параллельные прямые $x+ay=${c}$ и $x+ay=${c}a$ (при $a=1$ они совпадают), второе — окружность с центром $O(0;0)$ радиуса $${R}$. Параллельные прямые общих точек не имеют, поэтому при $a\\ne1$ число решений равно сумме чисел точек пересечения каждой прямой с окружностью.`,
    `Расстояние от $O$ до прямой $x+ay=C$ равно $\\dfrac{|C|}{\\sqrt{1+a^2}}$. Прямая пересекает окружность в двух точках, если это расстояние меньше $${R}$.`,
    `Для прямой $x+ay=${c}$: $${c * c}<${R * R}(1+a^2)$, $a^2>${frac(e, R * R)}$, $|a|>${tl}$. Для прямой $x+ay=${c}a$: $${c * c}a^2<${R * R}(1+a^2)$, $a^2<${frac(R * R, e)}$, $|a|<${th}$.`,
    `Обе прямые дают по две точки при $${tl}<|a|<${th}$; при этом нужно исключить $a=1$, когда прямые совпадают (тогда решений два). Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === 4, crit });
});

// 27. Дробь с «исключёнными» корнями: (k²x² − a²)/(x² + 2mx + m² − a²) = 0 или (k²x² − a²)/(kx − m − ja) = 0: ровно два корня
P19.push(() => retry(() => {
  const k = int(2, 5), m = int(1, 6); const V = pick([0, 1]); const j = int(2, 3);
  if (V === 0 && k === 3 && m === 4) return null; if (V === 1 && k === 3 && m === 9 && j === 2) return null;
  const bad = (x, a) => (V === 0 ? Math.abs((x + m) ** 2 - a * a) < 1e-10 : Math.abs(k * x - m - j * a) < 1e-10);
  const count = (a) => uniq([a / k, -a / k], 1e-12).filter((x) => !bad(x, a)).length;
  const crit = V === 0 ? [0, (-m * k) / (k - 1), (-m * k) / (k + 1), (m * k) / (k - 1), (m * k) / (k + 1)] : [0, m / (1 - j), -m / (1 + j)];
  const ans = build((a) => count(a) === 2, crit); if (!nice(ans)) return null;
  const denT = V === 0 ? `x^2+${2 * m}x+${m * m}-a^2` : `${k}x-${m}-${j === 1 ? "" : j}a`;
  const text = `Найдите все значения $a$, при каждом из которых уравнение\n$$\\dfrac{${k * k}x^2-a^2}{${denT}}=0$$\nимеет ровно два различных корня.`;
  const steps = [`Числитель равен нулю при $x=\\pm\\dfrac a{${k}}$; эти числа различны при $a\\ne0$ (при $a=0$ корень не более чем один).`,
    V === 0 ? `Знаменатель $(x+${m})^2-a^2=(x+${m}-a)(x+${m}+a)$ обращается в нуль при $x=a-${m}$ и $x=-a-${m}$.` : `Знаменатель обращается в нуль при $x=\\dfrac{${m}+${j === 1 ? "" : j}a}{${k}}$.`,
    V === 0 ? `Найдём $a$, при которых корень числителя совпадает с нулём знаменателя: $\\dfrac a{${k}}=a-${m}$ $\\Rightarrow$ $a=${numTex((m * k) / (k - 1))}$; $\\dfrac a{${k}}=-a-${m}$ $\\Rightarrow$ $a=${numTex((-m * k) / (k + 1))}$; $-\\dfrac a{${k}}=a-${m}$ $\\Rightarrow$ $a=${numTex((m * k) / (k + 1))}$; $-\\dfrac a{${k}}=-a-${m}$ $\\Rightarrow$ $a=${numTex((-m * k) / (k - 1))}$. При этих значениях остаётся лишь один корень.`
      : `Совпадения: $\\dfrac a{${k}}=\\dfrac{${m}+${j === 1 ? "" : j}a}{${k}}$ $\\Rightarrow$ $a=${numTex(m / (1 - j))}$; $-\\dfrac a{${k}}=\\dfrac{${m}+${j === 1 ? "" : j}a}{${k}}$ $\\Rightarrow$ $a=${numTex(-m / (1 + j))}$. При этих значениях остаётся лишь один корень.`,
    `Ответ: ${set(ans)}.`];
  return mk(text, steps, ans, { count, target: (n_) => n_ === 2, crit });
}));
