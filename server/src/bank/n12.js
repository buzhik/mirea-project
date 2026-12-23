// v149: ЕГЭ (профиль) №12 по утверждённой структуре ФИПИ 2027 (= 2026): «Исследование функций с помощью производной» —
// точки максимума и минимума, наибольшее и наименьшее значение функции на отрезке. Функция задана формулой, рисунка нет.
// Типы — как в открытом банке ФИПИ; числа и функции — свои.
// Каждый генератор: g(R) → { ty, tyName, text, answer, solution, _chk } | null. R — генератор случайных чисел
// ({ int, pick, chance }), в каталоге — с фиксированным зерном (scripts/fipi19_v149.mjs), на сайте — Math.random (N12 ниже).
// Ответ, найденный по формуле решения, перепроверяется численно прямо в генераторе (перебор по сетке с уточнением,
// независимо от производной): расхождение — ошибка генератора, задание не выдаётся. _chk — описание функции для второй,
// отдельной перепроверки (scripts/v149/check12.mjs); в каталог не попадает.

const fix = (x) => +(+x).toFixed(9);
const num = (x) => String(fix(x)).replace(".", ","); // ответ: 2,25
const tx = (x) => String(fix(x)).replace(".", "{,}"); // в формуле: 2{,}25
const isFin = (x) => Math.abs(x * 1e4 - Math.round(x * 1e4)) < 1e-7;
/** слагаемое с коэффициентом: (3,"x",true) → "+3x", (-1,"x^2") → "-x^2", (5,"") → "5" */
function term(c, v, notFirst) {
  if (!c) return "";
  const s = c < 0 ? "-" : notFirst ? "+" : "", a = Math.abs(c);
  return s + (v && a === 1 ? "" : tx(a)) + v;
}
/** многочлен по коэффициентам от старшей степени */
function poly(cs, v = "x") {
  const n = cs.length - 1; let out = "";
  cs.forEach((c, i) => { const p = n - i; out += term(c, p === 0 ? "" : p === 1 ? v : `${v}^${p > 9 ? "{" + p + "}" : p}`, out !== ""); });
  return out || "0";
}
const sgn = (c) => (c < 0 ? `-${tx(-c)}` : `+${tx(c)}`); // «+5» / «-3» для свободного члена
const plusC = (c) => (c ? sgn(c) : "");
const xa = (a) => (a === 0 ? "x" : a > 0 ? `x+${a}` : `x-${-a}`); // x+a
const px = (a) => (a === 0 ? "x" : "(" + xa(a) + ")"); // множитель (x+a), при a = 0 — просто x
const P = (x) => (x < 0 ? `(${tx(x)})` : tx(x)); // число в скобках, если отрицательное

// ---------- численная перепроверка ----------
const GRID = 6000;
/** наибольшее/наименьшее значение f на [a; b] перебором с уточнением */
export function numExt(f, a, b, max) {
  const g = max ? f : (x) => -f(x); let bx = a, bv = -Infinity;
  for (let i = 0; i <= GRID; i++) { const x = a + ((b - a) * i) / GRID, v = g(x); if (Number.isFinite(v) && v > bv) { bv = v; bx = x; } }
  let lo = Math.max(a, bx - (b - a) / GRID), hi = Math.min(b, bx + (b - a) / GRID); const r = (Math.sqrt(5) - 1) / 2;
  for (let k = 0; k < 200; k++) { const c = hi - r * (hi - lo), d = lo + r * (hi - lo); if (g(c) > g(d)) hi = d; else lo = c; }
  const x = (lo + hi) / 2, v = Math.max(g(x), g(a), g(b)); return { x: g(a) >= v ? a : g(b) >= v ? b : x, v: max ? v : -v };
}
/** все строгие локальные экстремумы f на (a; b): [{ x, kind: "max" | "min" }] */
export function localExt(f, a, b) {
  const N = 40000, h = (b - a) / N, ys = []; for (let i = 0; i <= N; i++) ys.push(f(a + i * h));
  const out = [];
  for (let i = 1; i < N; i++) {
    const y0 = ys[i - 1], y1 = ys[i], y2 = ys[i + 1]; if (![y0, y1, y2].every(Number.isFinite)) continue;
    if (y1 > y0 && y1 >= y2) out.push({ x: a + i * h, kind: "max" }); else if (y1 < y0 && y1 <= y2) out.push({ x: a + i * h, kind: "min" });
  }
  // соседние «плато» сливаем
  return out.filter((e, i) => !i || !(out[i - 1].kind === e.kind && e.x - out[i - 1].x < 5 * h));
}
function check(chk, ans) {
  const { f, lo, hi, kind } = chk;
  if (kind === "max" || kind === "min") {
    const o = numExt(f, lo, hi, kind === "max");
    if (Math.abs(o.v - ans) > 1e-6 * Math.max(1, Math.abs(ans))) throw new Error(`№12: значение ${ans}, численно ${o.v}`);
  } else {
    const want = kind === "argmax" ? "max" : "min", L = localExt(f, lo, hi).filter((e) => e.kind === want);
    if (L.length !== 1) throw new Error(`№12: точек ${want} на (${lo};${hi}) — ${L.length}, нужна одна`);
    if (Math.abs(L[0].x - ans) > 2e-3 * Math.max(1, Math.abs(ans))) throw new Error(`№12: точка ${ans}, численно ${L[0].x}`);
  }
}
const mk = (ty, tyName, text, answer, steps, chk) => {
  check(chk, answer);
  return { ty, tyName, text, answer: num(answer), solution: [...steps, "Ответ: " + num(answer)].join("\n"), _chk: chk };
};
const Q = { argmax: "Найдите точку максимума функции", argmin: "Найдите точку минимума функции", max: "Найдите наибольшее значение функции", min: "Найдите наименьшее значение функции" };
const seg = (a, b) => `на отрезке $[${a};${b}]$`;

// ---------- 1–2. кубический многочлен: y' = 3(x-p)(x-q) ----------
function cubicCoef(p, q, c) { return [1, (-3 * (p + q)) / 2, 3 * p * q, c]; } // y = x³ − 1,5(p+q)x² + 3pq·x + c
const ev = (cs, x) => cs.reduce((s, k) => s * x + k, 0);
function cubPoint(R) {
  const p = R.int(-9, 7), q = p + 2 * R.int(1, 5); if (p === 0 && q === 0) return null; const c = R.int(-15, 15), cs = cubicCoef(p, q, c);
  if (!cs.every(Number.isInteger)) return null; const ask = R.pick(["argmax", "argmin"]), ans = ask === "argmax" ? p : q;
  return mk(1, "Точка экстремума: кубический многочлен", `${Q[ask]} $y=${poly(cs)}$.`, ans, [
    `$y'=${poly([3, 2 * cs[1], cs[2]])}=3${p ? `${px(-p)}` : "x"}${q ? `${px(-q)}` : "x"}$.`,
    `$y'=0$ при $x=${p}$ и $x=${q}$. Производная положительна при $x<${p}$, отрицательна на $(${p};${q})$ и положительна при $x>${q}$.`,
    ask === "argmax" ? `В точке $x=${p}$ производная меняет знак с «+» на «−», значит, это точка максимума.` : `В точке $x=${q}$ производная меняет знак с «−» на «+», значит, это точка минимума.`],
  { f: (x) => ev(cs, x), lo: p - 20, hi: q + 20, kind: ask });
}
function cubSeg(R) {
  const p = R.int(-6, 4), q = p + 2 * R.int(1, 4), c = R.int(-20, 20), cs = cubicCoef(p, q, c); if (!cs.every(Number.isInteger)) return null;
  const ask = R.pick(["max", "min"]), crit = ask === "max" ? p : q, a = crit - R.int(1, 3), b = crit + R.int(1, 3);
  const other = ask === "max" ? q : p, inSeg = other > a && other < b; if (inSeg) return null;
  const vals = [[a, ev(cs, a)], [crit, ev(cs, crit)], [b, ev(cs, b)]], best = vals.reduce((m, v) => ((ask === "max" ? v[1] > m[1] : v[1] < m[1]) ? v : m));
  if (best[0] !== crit || Math.abs(best[1]) > 999) return null; // типичный случай ФИПИ: экстремум внутри отрезка
  if (vals.filter((v) => v[1] === best[1]).length > 1) return null;
  return mk(2, `${ask === "max" ? "Наибольшее" : "Наименьшее"} значение на отрезке: кубический многочлен`, `${Q[ask]} $y=${poly(cs)}$ ${seg(a, b)}.`, best[1], [
    `$y'=${poly([3, 2 * cs[1], cs[2]])}=3${p ? `${px(-p)}` : "x"}${q ? `${px(-q)}` : "x"}$, нули производной: $x=${p}$ и $x=${q}$.`,
    `На отрезке $[${a};${b}]$ лежит только точка $x=${crit}$ — точка ${ask === "max" ? "максимума" : "минимума"}.`,
    `$y(${a})=${tx(vals[0][1])}$, $y(${crit})=${tx(vals[1][1])}$, $y(${b})=${tx(vals[2][1])}$.`,
    `${ask === "max" ? "Наибольшее" : "Наименьшее"} из этих чисел: $${tx(best[1])}$.`],
  { f: (x) => ev(cs, x), lo: a, hi: b, kind: ask });
}
// ---------- 3. y = (x+a)²(x+b)+c ----------
function sqLin(R) {
  const a = R.int(-9, 9), d = R.pick([1, 2, 3, 4, 5, 6]) * (R.chance(0.5) ? 1 : -1), b = a + (3 * d) / 2; if (!Number.isInteger(b) || b === a || !a || !b) return null;
  // y' = (x+a)(3x+a+2b): нули x = −a и x = −(a+2b)/3
  const r1 = -a, r2 = -(a + 2 * b) / 3; if (!Number.isInteger(r2) || r1 === r2) return null;
  const lo = Math.min(r1, r2), hi = Math.max(r1, r2), c = R.int(-12, 12), ask = R.pick(["argmax", "argmin"]), ans = ask === "argmax" ? lo : hi;
  const f = (x) => (x + a) ** 2 * (x + b) + c;
  return mk(3, "Точка экстремума: $(x+a)^2(x+b)+c$", `${Q[ask]} $y=${px(a)}^2${px(b)}${plusC(c)}$.`, ans, [
    `$y'=2${px(a)}${px(b)}+${px(a)}^2=${px(a)}(${poly([3, a + 2 * b])})$.`,
    `$y'=0$ при $x=${r1}$ и $x=${tx(r2)}$. Слева от $x=${lo}$ производная положительна, между корнями — отрицательна, справа от $x=${hi}$ — положительна.`,
    ask === "argmax" ? `Точка максимума — $x=${lo}$.` : `Точка минимума — $x=${hi}$.`],
  { f, lo: lo - 20, hi: hi + 20, kind: ask });
}
// ---------- 4–5. дробные: x + k/x ----------
function fracSeg(R) {
  const m = R.int(2, 15), k = m * m, c = R.int(-10, 10), form = R.int(0, 1), a = R.int(1, m - 1), b = m + R.int(1, 2 * m);
  const f = (x) => x + k / x + c, ans = 2 * m + c;
  const text = form ? `${Q.min} $y=\\dfrac{x^2${k ? "+" + k : ""}}{x}${plusC(c)}$ ${seg(a, b)}.` : `${Q.min} $y=x+\\dfrac{${k}}{x}${plusC(c)}$ ${seg(a, b)}.`;
  return mk(4, "Наименьшее значение: $x+\\dfrac{k}{x}$ на отрезке", text, ans, [
    ...(form ? [`$y=x+\\dfrac{${k}}{x}${plusC(c)}$ при $x\\ne0$.`] : []),
    `$y'=1-\\dfrac{${k}}{x^2}=\\dfrac{(x-${m})(x+${m})}{x^2}$; на отрезке $[${a};${b}]$ производная обращается в ноль только при $x=${m}$.`,
    `При $x<${m}$ производная отрицательна, при $x>${m}$ — положительна, значит, $x=${m}$ — точка минимума и наименьшее значение достигается в ней.`,
    `$y(${m})=${m}+\\dfrac{${k}}{${m}}${plusC(c)}=${tx(ans)}$.`],
  { f, lo: a, hi: b, kind: "min" });
}
function fracPoint(R) {
  const m = R.int(2, 20), k = m * m, ask = R.pick(["argmax", "argmin"]), neg = R.chance(0.5);
  // y = x + k/x: максимум в −m, минимум в m;  y = −(x² + k)/x = −x − k/x: максимум в m, минимум в −m
  const ans = neg ? (ask === "argmax" ? m : -m) : ask === "argmax" ? -m : m;
  const f = neg ? (x) => -(x * x + k) / x : (x) => x + k / x;
  const text = neg ? `${Q[ask]} $y=-\\dfrac{x^2+${k}}{x}$.` : `${Q[ask]} $y=\\dfrac{x^2+${k}}{x}$.`;
  return mk(5, "Точка экстремума: $\\pm\\dfrac{x^2+k}{x}$", text, ans, [
    `Функция определена при $x\\ne0$: $y=${neg ? "-x-" : "x+"}\\dfrac{${k}}{x}$.`,
    `$y'=${neg ? "-1+" : "1-"}\\dfrac{${k}}{x^2}=${neg ? "-" : ""}\\dfrac{(x-${m})(x+${m})}{x^2}$, $y'=0$ при $x=\\pm${m}$.`,
    neg ? `Производная отрицательна при $|x|>${m}$ и положительна при $0<|x|<${m}$: в точке $x=${m}$ знак меняется с «+» на «−» (максимум), в точке $x=-${m}$ — с «−» на «+» (минимум).`
      : `Производная положительна при $|x|>${m}$ и отрицательна при $0<|x|<${m}$: в точке $x=-${m}$ знак меняется с «+» на «−» (максимум), в точке $x=${m}$ — с «−» на «+» (минимум).`,
    `${ask === "argmax" ? "Точка максимума" : "Точка минимума"} — $x=${ans}$.`],
  { f, lo: ans > 0 ? 0.05 : -m * 4, hi: ans > 0 ? m * 4 : -0.05, kind: ask, open: true });
}
// ---------- 6–7. корень: (2/3)x√x − ax + c ----------
function rootFun(R) {
  const a = R.int(2, 12), c = R.int(-15, 15), ask = R.pick(["argmin", "min"]), m = a * a;
  const f = (x) => (2 / 3) * x * Math.sqrt(x) - a * x + c, val = (2 / 3) * a ** 3 - a ** 3 + c; // = c − a³/3
  if (ask === "min" && !isFin(val)) return null; const A = R.int(1, m - 1), B = m + R.int(1, 3 * m);
  if (ask === "min" && Math.abs(val) > 999) return null;
  if (ask === "argmin") return mk(6, "Точка минимума: $\\dfrac23x\\sqrt x-ax+c$", `${Q.argmin} $y=\\dfrac23x\\sqrt{x}-${a}x${plusC(c)}$.`, m, [
    `Функция определена при $x\\ge0$. $y'=\\sqrt{x}-${a}$.`,
    `$y'=0$ при $\\sqrt x=${a}$, то есть $x=${m}$. При $0<x<${m}$ производная отрицательна, при $x>${m}$ — положительна.`,
    `Значит, $x=${m}$ — точка минимума.`], { f, lo: 0, hi: 4 * m, kind: "argmin" });
  return mk(7, "Наименьшее значение: $\\dfrac23x\\sqrt x-ax+c$ на отрезке", `${Q.min} $y=\\dfrac23x\\sqrt{x}-${a}x${plusC(c)}$ ${seg(A, B)}.`, val, [
    `$y'=\\sqrt{x}-${a}$, $y'=0$ при $x=${m}$ — эта точка лежит на отрезке.`,
    `При $x<${m}$ функция убывает, при $x>${m}$ — возрастает, поэтому наименьшее значение — в точке $x=${m}$.`,
    `$y(${m})=\\dfrac23\\cdot${m}\\cdot${a}-${a}\\cdot${m}${plusC(c)}=${tx((2 / 3) * a ** 3)}-${a ** 3}${plusC(c)}=${tx(val)}$.`],
  { f, lo: A, hi: B, kind: "min" });
}
// ---------- 8–9. корень из квадратного трёхчлена ----------
function sqrtQuad(R) {
  const h = R.int(-9, 9), m = R.int(1, 12), k = m * m, bq = -2 * h, cq = h * h + k, ask = R.pick(["argmin", "min"]); if (h === 0) return null;
  const f = (x) => Math.sqrt(x * x + bq * x + cq), d = R.int(0, 3);
  const text = `${Q[ask]} $y=\\sqrt{${poly([1, bq, cq])}}$${ask === "min" && d ? "" : ""}.`;
  if (ask === "argmin") return mk(8, "Точка минимума: $\\sqrt{x^2+bx+c}$", text, h, [
    `$x^2${bq < 0 ? "-" : "+"}${Math.abs(bq)}x+${cq}=${px(-h)}^2+${k}>0$ при всех $x$.`,
    `$y'=\\dfrac{2x${sgn(bq)}}{2\\sqrt{${poly([1, bq, cq])}}}$, $y'=0$ при $x=${h}$; слева от этой точки производная отрицательна, справа — положительна.`,
    `Точка минимума — $x=${h}$.`], { f, lo: h - 30, hi: h + 30, kind: "argmin" });
  return mk(9, "Наименьшее значение: $\\sqrt{x^2+bx+c}$", text, m, [
    `Под корнем $${px(-h)}^2+${k}$: наименьшее значение подкоренного выражения равно $${k}$ при $x=${h}$.`,
    `Корень — возрастающая функция, поэтому наименьшее значение $y$ равно $\\sqrt{${k}}=${m}$.`],
  { f, lo: h - 30, hi: h + 30, kind: "min" });
}
// ---------- 10–11. показательные: k^(x²+bx+c), (x−a)e^(x−a+1) ----------
function powQuad(R) {
  const k = R.pick([2, 3, 5, 7]), m = R.int(0, k === 2 ? 6 : k === 3 ? 4 : 2), h = R.int(-7, 7); if (h === 0) return null;
  const bq = -2 * h, cq = h * h + m, ans = k ** m, f = (x) => k ** (x * x + bq * x + cq);
  return mk(10, "Наименьшее значение: $k^{x^2+bx+c}$", `${Q.min} $y=${k}^{${poly([1, bq, cq])}}$.`, ans, [
    `$x^2${bq < 0 ? "-" : "+"}${Math.abs(bq)}x+${cq}=${px(-h)}^2+${m}$, наименьшее значение показателя — $${m}$ при $x=${h}$.`,
    `Функция $${k}^t$ возрастает, поэтому наименьшее значение $y$ равно $${m === 1 ? k : `${k}^{${m}}=${ans}`}$.`],
  { f, lo: h - 3, hi: h + 3, kind: "min" });
}
function expLin(R) {
  const a = R.int(-9, 12), c = R.int(-6, 9), ask = R.pick(["argmin", "min", "min"]);
  if (ask === "argmin") {
    const b = R.int(-9, 9), f = (x) => (x - a) * Math.exp(x - b);
    return mk(11, "Точка минимума: $(x-a)e^{x-b}$", `${Q.argmin} $y=${px(-a)}e^{${xa(-b)}}$.`, a - 1, [
      `$y'=e^{${xa(-b)}}+${px(-a)}e^{${xa(-b)}}=${px(1 - a)}e^{${xa(-b)}}$.`,
      `$e^{${xa(-b)}}>0$, поэтому знак производной совпадает со знаком $${xa(1 - a)}$: «−» при $x<${a - 1}$, «+» при $x>${a - 1}$.`,
      `Точка минимума — $x=${a - 1}$.`], { f, lo: a - 30, hi: a + 4, kind: "argmin" });
  }
  // y = (x − a)e^{x − a + 1} + c: минимум при x = a − 1, значение −1 + c
  const s = a - 1, A = s - R.int(1, 3), B = s + R.int(1, 2), f = (x) => (x - a) * Math.exp(x - s) + c;
  return mk(12, "Наименьшее значение: $(x-a)e^{x-b}$ на отрезке", `${Q.min} $y=${px(-a)}e^{${xa(-s)}}${plusC(c)}$ ${seg(A, B)}.`, c - 1, [
    `$y'=${px(1 - a)}e^{${xa(-s)}}$, $y'=0$ при $x=${s}$ — эта точка лежит на отрезке.`,
    `При $x<${s}$ производная отрицательна, при $x>${s}$ — положительна: в точке $x=${s}$ функция принимает наименьшее значение.`,
    `$y(${s})=(${s}${sgn(-a)})\\cdot e^0${plusC(c)}=-1${plusC(c)}=${c - 1}$.`],
  { f, lo: A, hi: B, kind: "min" });
}
// ---------- 12. (x² + bx + c)e^(x+d): точки экстремума ----------
function quadExp(R) {
  const p = R.int(-8, 6), q = p + R.int(1, 6), d = R.int(-6, 6);
  // (x² + Bx + C)e^{x+d}: y' = (x² + (B+2)x + B + C)e^{x+d} = (x − p)(x − q)e^{x+d}
  const B = -(p + q) - 2, C = p * q - B; const ask = R.pick(["argmax", "argmin"]), ans = ask === "argmax" ? p : q;
  const f = (x) => (x * x + B * x + C) * Math.exp(x + d);
  return mk(13, "Точка экстремума: $(x^2+bx+c)e^{x+d}$", `${Q[ask]} $y=(${poly([1, B, C])})e^{${xa(d)}}$.`, ans, [
    `$y'=(2x${plusC(B)})e^{${xa(d)}}+(${poly([1, B, C])})e^{${xa(d)}}=(${poly([1, B + 2, B + C])})e^{${xa(d)}}$.`,
    `$${poly([1, B + 2, B + C])}=${px(-p)}${px(-q)}$; множитель $e^{${xa(d)}}>0$. Производная положительна при $x<${p}$, отрицательна на $(${p};${q})$, положительна при $x>${q}$.`,
    ask === "argmax" ? `Точка максимума — $x=${p}$.` : `Точка минимума — $x=${q}$.`],
  { f, lo: p - 25, hi: q + 6, kind: ask });
}
// ---------- 14. (x + a)e^(b − x): точка максимума ----------
function expDec(R) {
  const a = R.int(-10, 10), b = R.int(-8, 8), f = (x) => (x + a) * Math.exp(b - x), ans = 1 - a;
  return mk(14, "Точка максимума: $(x+a)e^{b-x}$", `${Q.argmax} $y=${px(a)}e^{${b ? b + "-x" : "-x"}}$.`, ans, [
    `$y'=e^{${b ? b + "-x" : "-x"}}-${px(a)}e^{${b ? b + "-x" : "-x"}}=(${poly([-1, 1 - a])})e^{${b ? b + "-x" : "-x"}}$.`,
    `$y'=0$ при $x=${ans}$; левее производная положительна, правее — отрицательна.`, `Точка максимума — $x=${ans}$.`],
  { f, lo: ans - 6, hi: ans + 30, kind: "argmax" });
}
// ---------- 15–16. логарифмы: k·ln(x+a) − kx + c ----------
function lnLin(R) {
  const a = R.int(-6, 12), k = R.int(2, 12), c = R.int(-15, 15), s = 1 - a, ask = R.pick(["argmax", "max", "min"]);
  const lnTxt = R.chance(0.5) ? `\\ln${px(a)}^{${k}}` : `${k}\\ln${px(a)}`;
  if (ask === "argmax") return mk(15, "Точка максимума: $\\ln(x+a)^k-kx$", `${Q.argmax} $y=${lnTxt}-${k}x${plusC(c)}$.`, s, [
    `Функция определена при $x>${-a}$; $y=${k}\\ln${px(a)}-${k}x${plusC(c)}$.`,
    `$y'=\\dfrac{${k}}{${xa(a)}}-${k}=\\dfrac{${k}(${poly([-1, 1 - a])})}{${xa(a)}}$, $y'=0$ при $x=${s}$.`,
    `При $${-a}<x<${s}$ производная положительна, при $x>${s}$ — отрицательна. Точка максимума — $x=${s}$.`],
  { f: (x) => k * Math.log(x + a) - k * x + c, lo: -a + 1e-3, hi: s + 25, kind: "argmax" });
  if (ask === "max") {
    const A = R.pick([-a + 0.5, -a + 0.2, -a + 0.1, s - 0.5]), B = s + R.int(0, 3) + (R.chance(0.3) ? 0.5 : 0); if (!(A < s && s < B)) return null;
    const val = k * (a - 1) + c; // y(1 − a) = k·ln1 − k(1 − a) + c
    return mk(16, "Наибольшее значение: $k\\ln(x+a)-kx$ на отрезке", `${Q.max} $y=${lnTxt}-${k}x${plusC(c)}$ на отрезке $[${tx(A)};${tx(B)}]$.`, val, [
      `$y'=\\dfrac{${k}}{${xa(a)}}-${k}$, $y'=0$ при $x=${s}$ — точка лежит на отрезке.`,
      `Левее $x=${s}$ функция возрастает, правее — убывает, поэтому наибольшее значение — в точке $x=${s}$.`,
      `$y(${s})=${k}\\ln1-${k}\\cdot${P(s)}${plusC(c)}=${tx(val)}$.`],
    { f: (x) => k * Math.log(x + a) - k * x + c, lo: A, hi: B, kind: "max" });
  }
  // наименьшее: y = kx − k·ln(x + a) + c
  const A = R.pick([-a + 0.5, -a + 0.2, s - 0.5]), B = s + R.int(1, 4); if (!(A < s && s < B)) return null; const val = k * s + c;
  return mk(17, "Наименьшее значение: $kx-k\\ln(x+a)$ на отрезке", `${Q.min} $y=${k}x-${k}\\ln${px(a)}${plusC(c)}$ на отрезке $[${tx(A)};${B}]$.`, val, [
    `$y'=${k}-\\dfrac{${k}}{${xa(a)}}=\\dfrac{${k}${px(a - 1)}}{${xa(a)}}$, $y'=0$ при $x=${s}$ — точка лежит на отрезке.`,
    `Левее $x=${s}$ функция убывает, правее — возрастает: наименьшее значение — в точке $x=${s}$.`,
    `$y(${s})=${k}\\cdot${P(s)}-${k}\\ln1${plusC(c)}=${tx(val)}$.`],
  { f: (x) => k * x - k * Math.log(x + a) + c, lo: A, hi: B, kind: "min" });
}
// ---------- 18. Ax² + Bx + C·ln x + D: точки экстремума ----------
function quadLn(R) {
  const A = R.pick([1, 2, 3]), r1 = R.pick([1, 2, 3, 4, 5]), den = R.pick([1, 2, 4]), num2 = R.int(1, 12 * den), r2 = num2 / den;
  if (r2 === r1 || !(2 * A * r1 * r2 > 0) || !Number.isInteger(2 * A * (r1 + r2)) || !Number.isInteger(2 * A * r1 * r2)) return null;
  const B = -A * (r1 + r2), C = A * r1 * r2; if (!Number.isInteger(B) || !Number.isInteger(C)) return null; // y' = (2A x² + 2B x + 2C)/x … берём y = Ax² + 2Bx + 2C·ln x
  const b2 = 2 * B, c2 = 2 * C, D = R.int(-12, 12), lo = Math.min(r1, r2), hi = Math.max(r1, r2), ask = R.pick(["argmax", "argmin"]), ans = ask === "argmax" ? lo : hi;
  // y' = 2Ax + 2B + 2C/x = 2A(x − r1)(x − r2)/x
  const f = (x) => A * x * x + b2 * x + c2 * Math.log(x) + D;
  return mk(18, "Точка экстремума: $ax^2+bx+c\\ln x$", `${Q[ask]} $y=${poly([A, b2, 0]).replace(/x$/, "x")}+${c2}\\ln x${plusC(D)}$.`, ans, [
    `Функция определена при $x>0$. $y'=${tx(2 * A)}x${sgn(b2)}+\\dfrac{${c2}}{x}=\\dfrac{${poly([2 * A, b2, c2])}}{x}=\\dfrac{${2 * A === 1 ? "" : tx(2 * A)}(x-${tx(lo)})(x-${tx(hi)})}{x}$.`,
    `При $0<x<${tx(lo)}$ производная положительна, на $(${tx(lo)};${tx(hi)})$ — отрицательна, при $x>${tx(hi)}$ — положительна.`,
    ask === "argmax" ? `Точка максимума — $x=${tx(lo)}$.` : `Точка минимума — $x=${tx(hi)}$.`],
  { f, lo: 1e-3, hi: hi + 20, kind: ask });
}
// ---------- 19–21. тригонометрия: монотонные функции, π сокращается ----------
function trigCos(R) {
  const k = R.int(2, 12), a = k + R.int(1, 15), b = R.int(-15, 15), ask = R.pick(["max", "min"]); // y = k cos x + a x + b, a > k → возрастает
  const [A, B] = ask === "max" ? [["-\\dfrac{3\\pi}{2}", -1.5 * Math.PI], ["0", 0]] : [["0", 0], ["\\dfrac{3\\pi}{2}", 1.5 * Math.PI]];
  const val = k + b, f = (x) => k * Math.cos(x) + a * x + b;
  return mk(19, `${ask === "max" ? "Наибольшее" : "Наименьшее"} значение: $k\\cos x+ax+b$ (функция монотонна)`, `${Q[ask]} $y=${k}\\cos x+${a}x${plusC(b)}$ на отрезке $\\left[${A[0]};${B[0]}\\right]$.`, val, [
    `$y'=-${k}\\sin x+${a}$. Так как $|${k}\\sin x|\\le${k}<${a}$, производная положительна при всех $x$: функция возрастает.`,
    `${ask === "max" ? "Наибольшее значение — на правом конце отрезка" : "Наименьшее значение — на левом конце отрезка"}, при $x=0$.`,
    `$y(0)=${k}\\cos0+0${plusC(b)}=${tx(val)}$.`],
  { f, lo: A[1], hi: B[1], kind: ask });
}
function trigSin(R) {
  const k = R.int(2, 12), a = k + R.int(1, 15), b = R.int(-15, 15), ask = R.pick(["max", "min"]); // y = k sin x − a x + b, убывает
  const [A, B] = ask === "max" ? [["0", 0], ["\\dfrac{3\\pi}{2}", 1.5 * Math.PI]] : [["-\\dfrac{3\\pi}{2}", -1.5 * Math.PI], ["0", 0]];
  const f = (x) => k * Math.sin(x) - a * x + b;
  return mk(20, `${ask === "max" ? "Наибольшее" : "Наименьшее"} значение: $k\\sin x-ax+b$ (функция монотонна)`, `${Q[ask]} $y=${k}\\sin x-${a}x${plusC(b)}$ на отрезке $\\left[${A[0]};${B[0]}\\right]$.`, b, [
    `$y'=${k}\\cos x-${a}<0$ при всех $x$, так как $${k}\\cos x\\le${k}<${a}$: функция убывает.`,
    `${ask === "max" ? "Наибольшее значение — на левом конце отрезка" : "Наименьшее значение — на правом конце отрезка"}, при $x=0$.`,
    `$y(0)=${k}\\sin0-0${plusC(b)}=${tx(b)}$.`],
  { f, lo: A[1], hi: B[1], kind: ask });
}
function trigTg(R) {
  const k = R.int(2, 15), c = R.int(-15, 15), v = R.int(0, 2), f0 = (x) => k * Math.tan(x) - k * x;
  if (v === 0) { // y = k·tg x − kx + c возрастает; наибольшее на [−π/4; 0] или наименьшее на [0; π/4] — в нуле
    const ask = R.pick(["max", "min"]), [lo, hi, L] = ask === "max" ? [-Math.PI / 4, 0, "\\left[-\\dfrac{\\pi}{4};0\\right]"] : [0, Math.PI / 4, "\\left[0;\\dfrac{\\pi}{4}\\right]"];
    return mk(21, `${ask === "max" ? "Наибольшее" : "Наименьшее"} значение: $k\\operatorname{tg}x-kx+c$`, `${Q[ask]} $y=${k}\\operatorname{tg}x-${k}x${plusC(c)}$ на отрезке $${L}$.`, c, [
      `$y'=\\dfrac{${k}}{\\cos^2x}-${k}=${k}\\operatorname{tg}^2x\\ge0$: функция возрастает на отрезке.`,
      `${ask === "max" ? "Наибольшее значение — на правом конце" : "Наименьшее значение — на левом конце"}, при $x=0$: $y(0)=${tx(c)}$.`],
    { f: (x) => f0(x) + c, lo, hi, kind: ask });
  }
  if (v === 1) { // y = kx − k·tg x + c убывает; наибольшее на [0; π/4] — в нуле
    return mk(22, "Наибольшее значение: $kx-k\\operatorname{tg}x+c$", `${Q.max} $y=${k}x-${k}\\operatorname{tg}x${plusC(c)}$ на отрезке $\\left[0;\\dfrac{\\pi}{4}\\right]$.`, c, [
      `$y'=${k}-\\dfrac{${k}}{\\cos^2x}=-${k}\\operatorname{tg}^2x\\le0$: функция убывает.`, `Наибольшее значение — на левом конце, при $x=0$: $y(0)=${tx(c)}$.`],
    { f: (x) => -f0(x) + c, lo: 0, hi: Math.PI / 4, kind: "max" });
  }
  // y = k·tg x − kx + kπ/4 + c на [−π/4; π/4]: наибольшее при x = π/4 — k + c
  const val = k + c;
  return mk(23, "Наибольшее значение: $k\\operatorname{tg}x-kx+\\dfrac{k\\pi}{4}+c$", `${Q.max} $y=${k}\\operatorname{tg}x-${k}x+\\dfrac{${k}\\pi}{4}${plusC(c)}$ на отрезке $\\left[-\\dfrac{\\pi}{4};\\dfrac{\\pi}{4}\\right]$.`, val, [
    `$y'=\\dfrac{${k}}{\\cos^2x}-${k}=${k}\\operatorname{tg}^2x\\ge0$: функция возрастает, наибольшее значение — при $x=\\dfrac{\\pi}{4}$.`,
    `$y\\left(\\dfrac{\\pi}{4}\\right)=${k}\\cdot1-\\dfrac{${k}\\pi}{4}+\\dfrac{${k}\\pi}{4}${plusC(c)}=${tx(val)}$.`],
  { f: (x) => f0(x) + (k * Math.PI) / 4 + c, lo: -Math.PI / 4, hi: Math.PI / 4, kind: "max" });
}
// ---------- 24. логарифм трёхчлена ----------
function logQuad(R) {
  const k = R.pick([2, 3, 5]), m = R.int(0, k === 2 ? 5 : 3), h = R.int(-8, 8), d = R.int(-8, 8); if (h === 0) return null;
  const mn = k ** m, bq = -2 * h, cq = h * h + mn, ans = m + d, f = (x) => Math.log(x * x + bq * x + cq) / Math.log(k) + d;
  return mk(24, "Наименьшее значение: $\\log_k(x^2+bx+c)$", `${Q.min} $y=\\log_{${k}}(${poly([1, bq, cq])})${plusC(d)}$.`, ans, [
    `$${poly([1, bq, cq])}=${px(-h)}^2+${mn}$ — наименьшее значение $${mn}$ при $x=${h}$.`,
    `Логарифм по основанию $${k}>1$ возрастает, поэтому наименьшее значение $y=\\log_{${k}}${mn}${plusC(d)}=${m}${plusC(d)}=${ans}$.`],
  { f, lo: h - 20, hi: h + 20, kind: "min" });
}
// ---------- 25. x³ − 3m²x + c на отрезке ----------
function cubOdd(R) {
  const m = R.int(1, 6), c = R.int(-20, 20), ask = R.pick(["max", "min"]), cs = [1, 0, -3 * m * m, c];
  const crit = ask === "max" ? -m : m, a = crit - R.int(1, 3), b = crit + R.int(1, m === 1 ? 1 : 2); if (ask === "max" ? b >= m : a <= -m) return null;
  const vals = [[a, ev(cs, a)], [crit, ev(cs, crit)], [b, ev(cs, b)]], best = vals.reduce((x, v) => ((ask === "max" ? v[1] > x[1] : v[1] < x[1]) ? v : x));
  if (best[0] !== crit || vals.filter((v) => v[1] === best[1]).length > 1) return null;
  return mk(25, `${ask === "max" ? "Наибольшее" : "Наименьшее"} значение: $x^3-3m^2x+c$ на отрезке`, `${Q[ask]} $y=${poly(cs)}$ ${seg(a, b)}.`, best[1], [
    `$y'=3x^2-${3 * m * m}=3(x-${m})(x+${m})$, нули: $x=\\pm${m}$; на отрезке лежит только $x=${crit}$.`,
    `$y(${a})=${vals[0][1]}$, $y(${crit})=${vals[1][1]}$, $y(${b})=${vals[2][1]}$.`, `${ask === "max" ? "Наибольшее" : "Наименьшее"} значение: $${best[1]}$.`],
  { f: (x) => ev(cs, x), lo: a, hi: b, kind: ask });
}

export const G12 = [cubPoint, cubSeg, sqLin, fracSeg, fracPoint, rootFun, sqrtQuad, powQuad, expLin, quadExp, expDec, lnLin, quadLn, trigCos, trigSin, trigTg, logQuad, cubOdd];

// на сайте (генератор без каталога): то же, со случайными числами
const RND = { int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick: (a) => a[Math.floor(Math.random() * a.length)], chance: (p) => Math.random() < p };
export const N12 = G12.map((g) => () => { for (let i = 0; i < 200; i++) { let t = null; try { t = g(RND); } catch { t = null; } if (t) { const { _chk, ...tk } = t; return { n: 12, ...tk }; } } throw new Error("№12: нет подходящих чисел"); });
