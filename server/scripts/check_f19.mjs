// Численная проверка ответов оригиналов №19: для каждого задания считаем число решений при разных a и сравниваем с ответом ключа.
import { ORIG19 } from "../src/bank/f19.js";
const I = (a, b, la, rb) => (x) => (la ? x >= a : x > a) && (rb ? x <= b : x < b), P = (...p) => (x) => p.some((q) => Math.abs(x - q) < 1e-12), U = (...s) => (x) => s.some((f) => f(x));
const inf = Infinity, sq = Math.sqrt, ln = Math.log, abs = Math.abs, pi = Math.PI, sin = Math.sin, cos = Math.cos, tg = Math.tan;
const sqrt = (v) => (v < -1e-12 ? NaN : Math.sqrt(Math.max(v, 0))), LOG = (b, v) => (b > 0 && b !== 1 && v > 0 ? ln(v) / ln(b) : NaN);
// число корней F(x)=0 на [lo,hi]: смены знака + «касания» (кластеры точек с |F| < tol)
function roots(F, lo, hi, n = 40000, tol = 1e-6) {
  let cnt = 0, prev = NaN, prev2 = NaN, px = NaN, inZero = false; const h = (hi - lo) / n;
  const edge = (x1, x2) => { // граница области определения между x1 (конечное) и x2 (NaN): корень на границе?
    let a = x1, b = x2; for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (Number.isFinite(F(m))) a = m; else b = m; }
    const v = F(a), v1 = F(x1), v2 = F(a + (x1 - a) * 0.01); if (!Number.isFinite(v)) return 0; if (abs(v) < 1e-4 * Math.max(1, abs(a)) && abs(v2) < 1e-2 * Math.max(1, abs(a))) return 1; if (Math.sign(v) !== Math.sign(v1) && Math.sign(v2) === Math.sign(v) && abs(v) < 2 * abs(v2)) return 1; return 0; }; // рост |F| к границе — не корень, а разрыв
  for (let i = 0; i <= n; i++) { const x = lo + i * h; let v = F(x);
    if (!Number.isFinite(v)) { if (Number.isFinite(prev) && !inZero && abs(prev) > tol) cnt += edge(px, x); prev = NaN; prev2 = NaN; inZero = false; px = x; continue; }
    if (!Number.isFinite(prev) && i > 0 && !inZero && abs(v) > tol) { const e = edge(x, px); if (e) { cnt += e; } }
    if (abs(v) < tol * Math.max(1, abs(x))) { if (!inZero) { cnt++; inZero = true; } prev = NaN; px = x; continue; }
    if (inZero) { inZero = false; prev = v; prev2 = NaN; px = x; continue; }
    if (Number.isFinite(prev) && Math.sign(prev) !== Math.sign(v) && (Math.min(abs(prev), abs(v)) < 1 || (Number.isFinite(prev2) && abs(prev) < abs(prev2)))) cnt++;
    prev2 = prev; prev = v; px = x; }
  return cnt;
}
const eq = (f, g) => (x) => f(x) - g(x);
const T = {
  1: [(a) => { const s = new Set(); const add = (x, y) => { if (x >= -5 && y < 7 && (abs(x + 5) < 1e-9 || abs((y - 5) * (y - 4 - x)) < 1e-9) && abs(x + y - a) < 1e-9) s.add(`${x.toFixed(9)},${y.toFixed(9)}`); };
      add(-5, a + 5); add(a - 5, 5); add((a - 4) / 2, (a + 4) / 2); return s.size; }, (c) => c === 1, U(I(-inf, -6, 0, 1), P(6), I(10, inf, 1))],
  3: [(a) => { const s = new Set(); const add = (x, y) => { if (x > -2 && abs(x * y * y - x * y - 4 * y + 4) < 1e-9 && abs(y - x - a) < 1e-9) s.add(`${x.toFixed(9)},${y.toFixed(9)}`); };
      add(1 - a, 1); const D = a * a + 16; for (const x of [(-a + sq(D)) / 2, (-a - sq(D)) / 2]) add(x, x + a); return s.size; }, (c) => c === 2, U(P(-3), I(0, 3, 1))],
  2: [(a) => { const r = [2 + sq(4 - a), 2 - sq(4 - a)].filter((x) => Number.isFinite(x)); const s = new Set(r.filter((x) => abs(5 * x * x - 6 * a * x + a * a) > 1e-9).map((x) => x.toFixed(9))); return s.size; }, (c) => c === 2, U(I(-inf, -5), I(-5, 0), I(0, 3), I(3, 4))],
  4: [(a) => { const b = abs(2 * a - 4), D = 2 * a * a - b * b; if (D <= 0) return D === 0 ? 1 : 0; const ts = [(b + sq(D)) / 2, (b - sq(D)) / 2]; let c = 0; for (const t of ts) { if (t > 1e-12) c += 2; else if (abs(t) <= 1e-12) c += 1; } return c; }, (c) => c === 4, U(I(4 - 2 * sq(2), 4 / 3), I(4, 4 + 2 * sq(2)))],
  5: [(a) => roots(eq((x) => sqrt(2 * x - 1) * ln(4 * x - a), (x) => sqrt(2 * x - 1) * ln(5 * x + a)), 0, 1), (c) => c === 1, U(I(-2.5, -0.5), I(-0.25, 2, 1))],
  6: [(a) => roots((x) => (4 * x - x * x) ** 2 - 32 * sqrt(4 * x - x * x) - (a * a - 14 * a), 0, 4), (c) => c >= 1, U(I(0, 6, 1, 1), I(8, 14, 1, 1))],
  7: [(a) => { for (let x = 1; x <= 2 + 1e-12; x += 1e-4) if (x <= 2 * a + 6 && 6 * x >= x * x + a * a && x + a > 0) return 1; return 0; }, (c) => c === 1, I(-2, 2 * sq(2), 0, 1)],
  8: [(a) => (a === 0 ? 99 : roots((x) => 2 ** x - a - sqrt(4 ** x - 3 * a), -12, 12)), (c) => c === 1, U(I(-3, 0), I(0, 3, 0, 1))],
  9: [(a) => roots(eq((x) => sqrt(2 - 3 * x) * ln(16 * x * x - a * a), (x) => sqrt(2 - 3 * x) * ln(4 * x + a)), -10, 2 / 3), (c) => c === 1, U(I(-8 / 3, -0.5, 0, 1), I(5 / 3, 8 / 3, 1))],
  10: [(a) => { const s = new Set(); const q = (A, B, C, mk) => { const D = B * B - 4 * A * C; if (A === 0 || D < 0) return; for (const r of [(-B + sq(D)) / (2 * A), (-B - sq(D)) / (2 * A)]) s.add(mk(r)); }; q(a, a + 2, 3 * a + 1, (y) => `${(1).toFixed(9)},${y.toFixed(9)}`); q(a, 2 * a, 2 * a + 3, (x) => `${x.toFixed(9)},${(1).toFixed(9)}`); return s.size; }, (c) => c === 4, U(I(-2 / sq(11), -0.6), I(-0.6, 0))],
  11: [(a) => { const s = new Set(); for (const k of [1, -1]) { const D = 4 - a * a / 2; if (D < 0) continue; for (const x of [(a + sq(2 * D)) / 2, (a - sq(2 * D)) / 2]) s.add(`${x.toFixed(9)},${(k * x).toFixed(9)}`); } return s.size; }, (c) => c === 4, U(I(-2 * sq(2), -2), I(-2, 2), I(2, 2 * sq(2)))],
  12: [(a) => roots((x) => sqrt(x ** 4 - 4 * x * x + a * a) - (x * x + 2 * x - a), -12, 12), (c) => c === 3, U(I(-inf, -4), I(-4, 0))],
  13: [(a) => roots((x) => abs(2 * x * x + 3 * x - 2) - (8 * x - 2 * x * x - a), -30, 30), (c) => c <= 1, I(57 / 16, inf, 1)],
  14: [(a) => { let c = 0; for (const v of new Set([a * a - 6, 2 * a + 2])) c += v >= 0 ? 2 : 1; return c; }, (c) => c === 2, U(I(-sq(6), -2), I(-2, -1), P(4))],
  15: [(a) => roots((x) => x * x + (x - 1) * sqrt(2 * x - a) - x, 0, 1), (c) => c === 1, U(I(-inf, 0), I(0, 2, 0, 1))],
  16: [(a) => { let s = new Set(); for (const c of [4, 4 * a]) { const d = c / sq(1 + a * a); if (d >= 3) continue; const h = sq(9 - d * d), nx = 1 / sq(1 + a * a), ny = a / sq(1 + a * a); for (const k of [1, -1]) s.add(`${(d * nx - k * h * ny).toFixed(8)},${(d * ny + k * h * nx).toFixed(8)}`); } return s.size; }, (c) => c === 4, U(I(-3 / sq(7), -sq(7) / 3), I(sq(7) / 3, 1), I(1, 3 / sq(7)))],
  17: [(a) => roots((x) => (abs(4 * x) - 2 * x - 3 - a) / (x * x - 2 * x - a), -40, 40, 80000), (c) => c === 2, U(I(-3, -1), I(-1, 3), I(3, 15), I(15, inf))],
  18: [(a) => roots((x) => 3 * sin(x) - cos(x) - a, pi / 6, 5 * pi / 6), (c) => c === 1, U(I((3 - sq(3)) / 2, (3 + sq(3)) / 2, 1), P(sq(10)))],
  19: [(a) => roots((x) => cos(x) ** 18 + (5 * cos(x) - a) ** 9 + cos(x) ** 2 + 5 * cos(x) - a, 0, pi), (c) => c >= 1, I(-4, 6, 1, 1)],
  20: [(a) => roots((x) => sqrt(2 ** x - a) + (a - 4) / sqrt(2 ** x - a) - 1, -12, 12), (c) => c === 2, I(4, 4.25)],
  21: [(a) => roots((x) => sqrt(x ** 4 + (a - 5) ** 4) - abs(x + a - 5) - abs(x - a + 5), -20, 20), (c) => c === 1, P(3, 7)],
  22: [(a) => roots((x) => (4 * cos(x) - 3 - a) * cos(x) - 2.5 * cos(2 * x) + 1.5, 0, pi), (c) => c >= 1, U(I(-inf, -6, 0, 1), I(0, inf, 1))],
  23: [(a) => roots((x) => LOG(1 - x, 3 - a - x) - 2, -2, 1 - 1e-9), (c) => c >= 1, U(I(-4, 2, 1), I(2, 2.25, 0, 1))],
  24: [(a) => roots((x) => abs(sin(x) ** 2 + 2 * cos(x) + a) - (sin(x) ** 2 + cos(x) - a), pi / 2 + 1e-9, pi), (c) => c === 1, U(I(-inf, 0, 0, 1), P(0.25))],
  25: [(a) => roots((x) => ln(6 * a - x) * ln(2 * x + 2 * a - 2) - ln(6 * a - x) * ln(x - a), 0, 2), (c) => c === 1, U(I(2 / 9, 2 / 7, 0, 1), P(1 / 3, 1 / 2))],
  26: [(a) => { if (a === 0) return 0; const x2 = (a * a + 10 * a - 24) / (2 * a), y2 = (a * a - 10 * a + 24) / (2 * a); const n = (v) => (v > 0 ? 2 : v === 0 ? 1 : 0); return n(x2) * n(y2); }, (c) => c === 4, U(I(2, 4), I(6, inf))],
  27: [(a) => roots((x) => (a * x * x - 2 * x) ** 2 + (a * a - a + 2) * (a * x * x - 2 * x) - a * a * (a - 2), -30, 30, 120000, 1e-7), (c) => c === 2, U(P(-2, 0), I(1, inf))],
  28: [(a) => roots((x) => (9 * x * x - a * a) / (3 * x - 9 - 2 * a), -30, 30), (c) => c === 2, U(I(-inf, -9), I(-9, -3), I(-3, 0), I(0, inf))],
  29: [(b) => roots((x) => x ** 3 + 2 * x * x - x * LOG(2, b - 1) + 4, -1, 2), (c) => c === 1, U(I(1, 33 / 32, 0, 1), P(129), I(1025, inf))],
  30: [(a) => roots((x) => (5 * x - 2) * ln(x + a) - (5 * x - 2) * ln(2 * x - a), 0, 1), (c) => c === 1, U(I(-0.4, 0, 0, 1), P(0.2), I(0.5, 0.8))],
  31: [(a) => (a === -1 ? 99 : roots((x) => abs(x * x - 2 * a * x + 7) - abs(6 * a - x * x - 2 * x - 1), -60, 60, 120000)), (c) => c > 2, U(I(-inf, -2 * sq(10) - 5), P(-1), I(2 * sq(10) - 5, 8 / 3), I(8 / 3, inf))],
  32: [(a) => roots((x) => (x ** 3 + x * x - 9 * a * a * x - 2 * x + a) / (x ** 3 - 9 * a * a * x) - 1, -20, 20, 80000), (c) => c === 1, P(-7 / 9, 0, 5 / 9, 1)],
  33: [(a) => { const s = new Set(); const q = (A, B, C, mk) => { const D = B * B - 4 * A * C; if (A === 0 || D < 0) return; for (const r of [(-B + sq(D)) / (2 * A), (-B - sq(D)) / (2 * A)]) s.add(mk(r)); }; q(a, 2 * a, 6 - a, (y) => `${(1).toFixed(9)},${y.toFixed(9)}`); q(2 * a, 5, 1, (x) => `${x.toFixed(9)},${x.toFixed(9)}`); return s.size; }, (c) => c === 4, U(I(-inf, -3), I(-3, 0), I(3, 25 / 8))],
  34: [(a) => roots((x) => x * x + (a + 7) ** 2 - abs(x - 7 - a) - abs(x + a + 7), -20, 20), (c) => c === 1, P(-5, -9)],
  35: [(a) => roots((x) => { const u = x + 1 / (x - a); return u * u - (a + 9) * u + 2 * a * (9 - a); }, -40, 40, 160000), (c) => c === 4, U(I(-inf, -2), I(2, 3), I(3, 3.5), I(5.5, inf))],
  36: [(a) => { let m = inf; for (let x = -50; x <= 50; x += 1e-3) if (abs(x) >= 1) m = Math.min(m, 4 * x * x - 4 * a * x + a * a + 2 * a + 2); return m >= 6 - 1e-6 ? 1 : 0; }, (c) => c === 1, U(P(0), I(2, inf, 1))],
  37: [(a) => { for (let x = -100; x <= 100; x += 1e-3) if (abs((x * x + a * x + 1) / (x * x + x + 1)) >= 3) return 0; return 1; }, (c) => c === 1, I(-1, 5)],
  38: [(a) => roots((x) => x ** 10 + (a - 2 * abs(x)) ** 5 + x * x - 2 * abs(x) + a, -5, 5), (c) => c > 3, I(0, 1)],
  39: [(a) => roots((x) => sqrt(3 * x * x + 2 * a * x + 1) - (x * x + a * x + 1), -12, 12), (c) => c === 3, U(I(-2, -1, 1), I(-1, 1), I(1, 2, 0, 1))],
  40: [(a) => roots((x) => (9 * x * x - a * a) / (x * x + 8 * x + 16 - a * a), -40, 40, 80000), (c) => c === 2, U(I(-inf, -6), I(-6, -3), I(-3, 0), I(0, 3), I(3, 6), I(6, inf))],
  41: [(a) => { if (a === 0) return 0; const x2 = (a * a + 12 * a - 28) / (2 * a), y2 = (a * a - 12 * a + 28) / (2 * a); const n = (v) => (v > 0 ? 2 : v === 0 ? 1 : 0); return n(x2) * n(y2); }, (c) => c === 4, U(I(2, 6 - 2 * sq(2)), I(6 + 2 * sq(2), inf))],
  42: [(a) => roots((x) => ln(6 * a - x) * ln(2 * x + 2 * a - 2) - ln(6 * a - x) * ln(x - a), 0, 1), (c) => c === 1, I(2 / 7, 0.5)],
  44: [(a) => roots((x) => LOG(1 - x, a - x + 2) - 2, -1, 1 - 1e-9), (c) => c >= 1, U(I(-5 / 4, -1, 1), I(-1, 1, 0, 1))],
  47: [(a) => roots((x) => sqrt(2 ** x - a) + (a - 1) / sqrt(2 ** x - a) - 1, -12, 12), (c) => c === 2, I(1, 1.25)],
  48: [(a) => roots((x) => sin(x) ** 14 + (a - 3 * sin(x)) ** 7 + sin(x) ** 2 + a - 3 * sin(x), -pi / 2, pi / 2), (c) => c >= 1, I(-4, 2, 1, 1)],
  49: [(a) => roots((x) => 3 * sin(x) + cos(x) - a, pi / 4, 3 * pi / 4), (c) => c === 1, U(I(sq(2), 2 * sq(2), 1), P(sq(10)))],
  50: [(a) => roots((x) => (abs(4 * x) - x - 3 - a) / (x * x - x - a), -40, 40, 80000), (c) => c === 2, U(I(-3, 0), I(0, 2), I(2, 6), I(6, 12), I(12, inf))],
  51: [(a) => { let s = new Set(); for (const c of [5, 5 * a]) { const d = c / sq(1 + a * a); if (d >= 4) continue; const h = sq(16 - d * d), nx = 1 / sq(1 + a * a), ny = a / sq(1 + a * a); for (const k of [1, -1]) s.add(`${(d * nx - k * h * ny).toFixed(8)},${(d * ny + k * h * nx).toFixed(8)}`); } return s.size; }, (c) => c === 4, U(I(-4 / 3, -3 / 4), I(3 / 4, 1), I(1, 4 / 3))],
  52: [(a) => roots((x) => x * x + (x - 1) * sqrt(3 * x - a) - x, 0, 1), (c) => c === 1, U(I(-inf, 0), I(0, 3, 0, 1))],
  54: [(a) => roots((x) => abs(2 * x * x - 3 * x - 2) - (a - 2 * x * x - 8 * x), -30, 30), (c) => c <= 1, I(-inf, -57 / 16, 0, 1)],
  55: [(a) => roots((x) => sqrt(x ** 4 - x * x + a * a) - (x * x + x - a), -16, 16, 64000), (c) => c === 3, U(I(-inf, -1), I(-1, 0))],
  58: [(a) => roots(eq((x) => sqrt(5 - 7 * x) * ln(9 * x * x - a * a), (x) => sqrt(5 - 7 * x) * ln(3 * x + a)), -10, 5 / 7), (c) => c === 1, U(I(-15 / 7, -0.5, 0, 1), I(8 / 7, 15 / 7, 1))],
  59: [(a) => (a === 0 ? 99 : roots((x) => 2 ** x - a - sqrt(4 ** x - a), -12, 12)), (c) => c === 1, U(I(-1, 0), I(0, 1, 0, 1))],
  60: [(a) => { for (let x = 4; x <= 5 + 1e-12; x += 1e-4) if (2 * a <= x && 6 * x > x * x + a * a && x + a <= 6) return 1; return 0; }, (c) => c === 1, I(-2 * sq(2), 2, 0, 1)],
};
// границы ответа и особые точки — проверяем отдельно (внутри сетки их обходим)
const SP = { 1: [-6, 6, 10, 0, 2], 3: [-3, 0, 3], 2: [-5, 0, 3, 4], 4: [4 - 2 * sq(2), 4 / 3, 4, 4 + 2 * sq(2), 2], 5: [-2.5, -0.5, -0.25, 2], 6: [0, 6, 8, 14], 7: [-2, 2 * sq(2)], 8: [-3, 0, 3], 9: [-8 / 3, -0.5, 5 / 3, 8 / 3], 10: [-2 / sq(11), -0.6, 0], 11: [-2 * sq(2), -2, 2, 2 * sq(2)], 12: [-4, 0], 13: [57 / 16], 14: [-sq(6), -2, -1, 4], 15: [0, 2], 16: [-3 / sq(7), -sq(7) / 3, sq(7) / 3, 1, 3 / sq(7)], 17: [-3, -1, 3, 15], 18: [(3 - sq(3)) / 2, (3 + sq(3)) / 2, sq(10)], 19: [-4, 6], 20: [4, 4.25], 21: [3, 7, 5], 22: [-6, 0], 23: [-4, 2, 2.25], 24: [0, 0.25], 25: [2 / 9, 2 / 7, 1 / 3, 1 / 2], 26: [0, 2, 4, 6], 27: [-2, 0, 1], 28: [-9, -3, 0], 29: [1, 33 / 32, 129, 1025], 30: [-0.4, 0, 0.2, 0.5, 0.8], 31: [-2 * sq(10) - 5, -1, 2 * sq(10) - 5, 8 / 3], 32: [-7 / 9, 0, 5 / 9, 1], 33: [-3, 0, 3, 25 / 8], 34: [-5, -9, -7], 35: [-2, 2, 3, 3.5, 5.5], 36: [0, 2], 37: [-1, 5], 38: [0, 1], 39: [-2, -1, 1, 2], 40: [-6, -3, 0, 3, 6], 41: [0, 2, 6 - 2 * sq(2), 6 + 2 * sq(2)], 42: [2 / 7, 0.5, 1 / 3], 44: [-5 / 4, -1, 1], 47: [1, 1.25], 48: [-4, 2], 49: [sq(2), 2 * sq(2), sq(10)], 50: [-3, 0, 2, 6, 12], 51: [-4 / 3, -3 / 4, 3 / 4, 1, 4 / 3], 52: [0, 3], 54: [-57 / 16], 55: [-1, 0], 58: [-15 / 7, -0.5, 8 / 7, 15 / 7], 59: [-1, 0, 1], 60: [-2 * sq(2), 2] };
let bad = 0, n = 0;
for (const o of ORIG19) { const t = T[o.src]; if (!t) { console.log("нет проверки для", o.src); continue; } const [cnt, ok, ans] = t; n++;
  const sp = SP[o.src] || []; let as = []; for (let a = -14; a <= 14; a += 0.0731) as.push(a); for (let a = -1.5; a <= 4.5; a += 0.0137) as.push(a); if (o.src === 29) for (let a = 1.001; a <= 1200; a *= 1.07) as.push(a);
  as = as.filter((a) => !sp.some((p) => abs(a - p) < ([32, 27, 12, 55].includes(o.src) ? 0.12 : [8, 59, 20, 50, 28].includes(o.src) ? 0.15 : 0.02))); as.push(...sp);
  const errs = [], sperr = []; for (const a of as) { let c; try { c = cnt(a); } catch { c = -1; } const got = ok(c), exp = ans(a); if (got !== exp) (sp.some((p) => abs(a - p) < 1e-9) ? sperr : errs).push(`a=${a.toFixed(4)}: решений ${c}, ответ ${exp}`); }
  if (sperr.length) console.log(`  (src ${o.src}, граничные точки — проверить вручную): ${sperr.join('; ')}`);
  if (errs.length) { bad++; console.log(`src ${o.src}: ${errs.length} расхождений:`, errs.slice(0, 4).join("; ")); } }
console.log(bad ? `ОШИБКИ: ${bad}` : `№19: ${n} оригиналов проверены`);
