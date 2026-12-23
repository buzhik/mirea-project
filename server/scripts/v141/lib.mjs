// v141: общие помощники генераторов (свои зёрна у каждой части — правка одной части не меняет другие).
export function RNG(seed0) {
  let seed = seed0;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const chance = (p) => rnd() < p;
  return { rnd, int, pick, shuffle, chance };
}
export const fix = (x) => +(+x).toFixed(10);
export const num = (x) => String(fix(x)).replace(".", ","); // ответ: 2,5
// в формуле: 2{,}5; большие числа — с тонким пробелом
export const tx = (x) => { const s = String(fix(x)); const neg = s.startsWith("-"); const [i, d] = s.replace("-", "").split("."); const ii = i.length > 4 ? i.replace(/\B(?=(\d{3})+(?!\d))/g, "\\,") : i; return (neg ? "-" : "") + ii + (d ? "{,}" + d : ""); };
// в обычном тексте: 2,5; 12 500
export const pl = (x) => { const s = String(fix(x)); const neg = s.startsWith("-"); const [i, d] = s.replace("-", "").split("."); const ii = i.length > 4 ? i.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : i; return (neg ? "−" : "") + ii + (d ? "," + d : ""); };
export const fin = (x, k = 4) => Math.abs(x * 10 ** k - Math.round(x * 10 ** k)) < 1e-6;
export const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
export const close = (a, b, e = 1e-7) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
export const LET = ["А", "Б", "В", "Г", "Д"];
export class Fail extends Error {}
// независимая перепроверка: при расхождении задание не попадает в банк, а сборка падает (это ошибка генератора)
export function same(a, b, what) { if (typeof a === "number" || typeof b === "number") { if (!close(+a, +b, 1e-6)) throw new Error(`перепроверка «${what}»: ${a} ≠ ${b}`); } else if (String(a) !== String(b)) throw new Error(`перепроверка «${what}»: ${a} ≠ ${b}`); }
export function ok(c, what) { if (!c) throw new Error("перепроверка: " + what); }

// ---------- почти-дубликаты: множество слов (с числами) и коэффициент Жаккара ----------
export const toks = (s) => new Set(String(s || "").toLowerCase().replace(/\\[a-z]+/g, " ").replace(/[{}$^_\\]/g, " ").replace(/(\d),(\d)/g, "$1.$2").split(/[^a-zа-яё0-9.]+/).filter((w) => w.length > 0));
export const jac = (A, B) => { let i = 0; for (const x of A) if (B.has(x)) i++; return i / Math.max(1, A.size + B.size - i); };
export function DupFilter(existing, thr = 0.9) {
  const L = existing.map((s) => toks(s));
  return { test(s) { const T = toks(s); for (const E of L) if (jac(T, E) >= thr) return false; return true; }, add(s) { L.push(toks(s)); } };
}

// ---------- плоская геометрия ----------
export const P = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]], mul: (a, k) => [a[0] * k, a[1] * k],
  mid: (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
  len: (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), dot: (u, v) => u[0] * v[0] + u[1] * v[1], cross: (u, v) => u[0] * v[1] - u[1] * v[0],
  rot: (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)],
  unit: (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; },
  // пересечение прямых ab и cd
  inter: (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den; return [a[0] + r[0] * t, a[1] + r[1] * t]; },
  // проекция точки p на прямую ab
  foot: (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2); return [a[0] + d[0] * t, a[1] + d[1] * t]; },
  dist: (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]),
  angle: (a, v, b) => { const u = [a[0] - v[0], a[1] - v[1]], w = [b[0] - v[0], b[1] - v[1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / Math.hypot(...u) / Math.hypot(...w)))) * 180 / Math.PI; },
  area: (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; s += x1 * y2 - x2 * y1; } return Math.abs(s) / 2; },
  // точка на биссектрисе угла при вершине v (единичное направление)
  bis: (a, v, b) => { const u = P.unit(P.sub(a, v)), w = P.unit(P.sub(b, v)); return P.unit(P.add(u, w)); },
  // центр и радиус описанной окружности
  circum: (a, b, c) => { const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); const ux = ((a[0] ** 2 + a[1] ** 2) * (b[1] - c[1]) + (b[0] ** 2 + b[1] ** 2) * (c[1] - a[1]) + (c[0] ** 2 + c[1] ** 2) * (a[1] - b[1])) / d; const uy = ((a[0] ** 2 + a[1] ** 2) * (c[0] - b[0]) + (b[0] ** 2 + b[1] ** 2) * (a[0] - c[0]) + (c[0] ** 2 + c[1] ** 2) * (b[0] - a[0])) / d; return { c: [ux, uy], r: Math.hypot(a[0] - ux, a[1] - uy) }; },
  incircle: (a, b, c) => { const la = P.len(b, c), lb = P.len(a, c), lc = P.len(a, b), s = la + lb + lc; const I = [(la * a[0] + lb * b[0] + lc * c[0]) / s, (la * a[1] + lb * b[1] + lc * c[1]) / s]; return { c: I, r: P.dist(I, a, b) }; },
  r4: (p) => [+p[0].toFixed(4), +p[1].toFixed(4)],
};
// рисунок планиметрии (формат plane) из словаря точек: координаты округляются
export function plane(pts, o = {}) { const q = {}; for (const k in pts) q[k] = P.r4(pts[k]); return { type: "plane", pts: q, ...o }; }

// подписи точек не слипаются: попарные расстояния между отмеченными точками — не меньше доли размера чертежа
export function spread(fig, k = 0.07) {
  const hide = new Set(fig.hide || []), pts = Object.entries(fig.pts || {}).filter(([n]) => !hide.has(n)).map(([, p]) => p); if (pts.length < 2) return true;
  const all = [...pts]; for (const c of fig.circles || []) { const cc = typeof c.c === "string" ? fig.pts[c.c] : c.c; if (cc) all.push([cc[0] - c.r, cc[1] - c.r], [cc[0] + c.r, cc[1] + c.r]); }
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < k * diag) return false;
  return true;
}
