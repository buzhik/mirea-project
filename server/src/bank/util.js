// Общие помощники для банка заданий: случайные числа, форматирование чисел и формул.
export const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
export const nz = (a, b) => { let x; do x = int(a, b); while (x === 0); return x; };
export const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
export const fix = (x) => Math.round(x * 1e9) / 1e9;

/** Число для ответа: 0,25 / -3 */
export const dec = (x) => String(fix(x)).replace(".", ",");
/** Число внутри формулы LaTeX: 0{,}25 */
export const t = (x) => String(fix(x)).replace(".", "{,}");
/** Число с пробелами-разделителями тысяч внутри формулы: 1\,210\,000 */
export const tb = (x) => String(fix(x)).replace(/\B(?=(\d{3})+(?!\d))/g, "\\,").replace(".", "{,}");
/** Число с пробелами-разделителями тысяч в тексте ответа */
export const big = (x) => String(fix(x));
/** a·x со знаком для записи многочлена: term(3,"x",true) → "+3x" */
export function term(c, v, notFirst) {
  if (c === 0) return "";
  const s = c < 0 ? "-" : notFirst ? "+" : "";
  const a = Math.abs(c);
  if (!v) return s + t(a);
  return s + (a === 1 ? "" : t(a)) + v;
}
/** Многочлен по коэффициентам от старшей степени: poly([1,-3,0,2]) → x^3-3x^2+2 */
export function poly(cs, v = "x") {
  const n = cs.length - 1; let out = "";
  cs.forEach((c, i) => { const p = n - i; out += term(c, p === 0 ? "" : p === 1 ? v : `${v}^{${p}}`, out !== ""); });
  return out || "0";
}
/** Тот же многочлен для построения графика: 1*x^3+(-3)*x^2+2 */
export function polyF(cs) {
  const n = cs.length - 1;
  return cs.map((c, i) => `(${fix(c)})*x^${n - i}`).join("+");
}
/** Дробь LaTeX */
export const fr = (p, q) => `\\dfrac{${p}}{${q}}`;
/** Несократимая дробь p/q в LaTeX (q>0) */
export function frac(p, q) {
  const g = gcd(p, q); p /= g; q /= g; if (q < 0) { p = -p; q = -q; }
  if (q === 1) return String(p);
  return (p < 0 ? "-" : "") + fr(Math.abs(p), q);
}
/** Конечная ли десятичная дробь p/q */
export function finite(p, q) { q /= gcd(p, q); while (q % 2 === 0) q /= 2; while (q % 5 === 0) q /= 5; return q === 1; }

/** Кратное π/6: k → «\dfrac{5\pi}{6}» */
export function piT(k6) {
  if (k6 === 0) return "0";
  const g = gcd(k6, 6); let p = k6 / g, q = 6 / g;
  const s = p < 0 ? "-" : ""; p = Math.abs(p);
  const num = (p === 1 ? "" : p) + "\\pi";
  return q === 1 ? s + num : s + `\\dfrac{${num}}{${q}}`;
}

/** Собирает объект задания в формате приложения */
export function task(n, text, answer, steps, fig) {
  const a = String(answer);
  const o = { n, text, answer: a, solution: [...steps, "Ответ: " + a].join("\n") };
  if (fig) o.fig = fig;
  return o;
}

export const TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [7, 24, 25], [12, 16, 20], [20, 21, 29], [15, 20, 25], [10, 24, 26],
  [9, 40, 41], [12, 35, 37], [18, 24, 30], [16, 30, 34], [21, 28, 35], [24, 32, 40], [14, 48, 50], [30, 40, 50], [27, 36, 45], [20, 48, 52]];
/** Тройки с гипотенузой из 2 и 5 — синусы и косинусы получаются конечными дробями */
export const TRIPLES_FIN = [[3, 4, 5], [6, 8, 10], [9, 12, 15], [12, 16, 20], [15, 20, 25], [7, 24, 25], [18, 24, 30], [21, 28, 35], [24, 32, 40], [14, 48, 50], [27, 36, 45]];
/** Знаменатели, дающие конечную десятичную дробь */
export const FIN_DEN = [2, 4, 5, 8, 10, 20, 25, 40, 50, 100];

/** Коэффициент перед переменной: cf(1,"x") → "x", cf(-1,"x") → "-x", cf(2.5,"x") → "2{,}5x" */
export const cf = (k, v = "x") => (k === 1 ? v : k === -1 ? "-" + v : t(k) + v);
/** Слагаемое-константа со знаком: sg(3) → "+3", sg(-2) → "-2", sg(0) → "" */
export const sg = (b) => (b > 0 ? "+" + t(b) : b < 0 ? "-" + t(-b) : "");
/** Линейное выражение kx+b без «1x» и «+0» */
export const lin = (k, b, v = "x") => (k === 0 ? t(b) : cf(k, v) + sg(b));
/** Множитель (x−r): fct(0) → "x", fct(3) → "(x-3)", fct(-2) → "(x+2)" */
export const fct = (r, v = "x") => (r === 0 ? v : r > 0 ? `(${v}-${t(r)})` : `(${v}+${t(-r)})`);
/** Выражение x−r без скобок: sh(0) → "x", sh(3) → "x-3", sh(-2) → "x+2" */
export const sh = (r, v = "x") => (r === 0 ? v : r > 0 ? `${v}-${t(r)}` : `${v}+${t(-r)}`);
/** Число p/q в LaTeX: целое или несократимая дробь со знаком */
export const pq = (p, q) => { const g = gcd(p, q) || 1; p /= g; q /= g; if (q < 0) { p = -p; q = -q; } return q === 1 ? String(p) : (p < 0 ? "-" : "") + `\\dfrac{${Math.abs(p)}}{${q}}`; };
/** Коэффициент p/q перед переменной: "x", "-x", "3x", "\dfrac{2}{3}x" */
export const cfq = (p, q, v = "x") => { const s = pq(p, q); return s === "1" ? v : s === "-1" ? "-" + v : s + v; };
/** Число в скобках, если отрицательное */
export const P = (x) => (x < 0 ? `(${t(x)})` : t(x));
/** Количество знаков после запятой */
export const decs = (x) => (String(fix(x)).split(".")[1] || "").length;
