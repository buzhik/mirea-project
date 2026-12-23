// v88: данные рисунков ОГЭ 1–5 (см. public/js/ege/oge15fig.js). Геометрия снята по клеткам с планов ФИПИ;
// номера помещений/объектов можно переставлять — так получаются варианты с другим ответом на №1.

/** Квартира: план 33×18 клеток + условные обозначения справа. lab — какие цифры стоят в помещениях:
 *  ключи wc (санузел), hall (коридор), store (кладовая), bed (спальня), lb (лоджия у спальни), live (гостиная), kit (кухня), lk (лоджия у кухни) */
export function flatFig(lab, scaleText = "0,4 м") {
  const P = { lk: [4.5, 1.5], kit: [4.5, 7.5], live: [16.5, 6.5], lb: [27.5, 2], bed: [27.5, 8.5], wc: [2.5, 15], hall: [16.5, 15.5], store: [31, 15.5] };
  return { type: "plan", w: 39, h: 18, cell: 22, mr: 0.95, mfill: "#dfe2e6",
    walls: [[0, 0, 33, 0], [0, 0, 0, 18], [33, 0, 33, 18], [0, 18, 9, 18], [11, 18, 33, 18], [10, 0, 10, 6], [10, 8, 10, 13], [10, 13, 12, 13], [14, 13, 24, 13], [26, 13, 33, 13],
      [22, 0, 22, 13], [0, 3, 6, 3], [8, 3, 10, 3], [0, 12, 6, 12], [8, 12, 10, 12], [5, 12, 5, 14], [5, 16, 5, 18], [22, 4, 24, 4], [26, 4, 33, 4], [29, 13, 29, 15], [29, 17, 29, 18]],
    wins: [[0, 0, 10, 0], [13, 0, 19, 0], [22, 0, 33, 0], [2, 3, 5, 3], [28, 4, 31, 4]],
    doors: [[6, 3, 7.7, 2.4], [10, 6, 9.45, 6.95], [10, 8, 10.55, 7.1], [8, 12, 6.3, 11.45], [12, 13, 13.7, 12.43], [24, 13, 25.7, 12.43], [24, 4, 25.7, 3.43], [5, 14, 5.6, 15.8], [29, 17, 28.4, 15.3], [9, 18, 10.7, 17.45]],
    marks: Object.entries(P).map(([k, [x, y]]) => ({ x, y, t: String(lab[k]) })),
    legend: { x: 36, items: [{ k: "door", y: 7, t: "дверь" }, { k: "scale", y: 10, t: scaleText }, { k: "win", y: 13, t: "окно" }] } };
}
/** Площади помещений квартиры в клетках (по плану выше) */
export const FLAT_CELLS = { wc: 5 * 6, store: 4 * 5, kit: 10 * 9, lk: 10 * 3, live: 12 * 13, bed: 11 * 9, lb: 11 * 4 };

/** Участок: 15×10 клеток внутри сетки 19×14, справа — обозначения. lab: shed (сарай), gar (гараж), grill (мангал), bed (цветник), gaz (беседка), house (дом), firs (ели) */
export function plotFig(lab, scaleText = "2 м") {
  const tile = (x1, y1, x2, y2) => ({ k: "tile", p: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]] }), box = (x1, y1, x2, y2) => ({ k: "house", p: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]] });
  return { type: "plan", w: 23, h: 14, cell: 30, grid: [0, 0, 19, 14], mr: 0.78,
    areas: [tile(3, 4, 12, 4.5), tile(3, 4.5, 3.5, 8), tile(6.5, 4.5, 7, 8), tile(11.5, 4.5, 12, 8.5), tile(8, 8.5, 13.5, 9), tile(3, 8, 8, 10), tile(13.5, 8, 15.5, 10),
      box(3, 2, 6, 4), { k: "house", p: [[12, 3], [17, 3], [17, 7], [15.5, 7], [15.5, 8], [13.5, 8], [13.5, 7], [12, 7]] }, box(13, 10, 16, 12), box(3, 10, 8, 12), box(10.5, 11, 12, 11.6),
      { k: "none", p: [[8, 5], [11, 5], [11, 8], [9, 8], [9, 7], [8, 7]] }],
    lines: [[3, 2, 18, 2], [18, 2, 18, 12], [3, 12, 18, 12], [3, 2, 3, 8], [3, 10, 3, 12], [1.95, 8.55, 3, 8, 2], [1.95, 9.45, 3, 10, 2]],
    texts: [{ x: 1.4, y: 9, t: "ворота", rot: -90, size: 22 }],
    trees: [[8, 3], [11.1, 3]], flowers: [[8.45, 6.05]],
    marks: [{ x: 4.5, y: 3, t: lab.shed }, { x: 5.5, y: 11, t: lab.gar }, { x: 11.25, y: 10.15, t: lab.grill }, { x: 10, y: 6.05, t: lab.bed }, { x: 14.5, y: 11, t: lab.gaz }, { x: 14.5, y: 5, t: lab.house }, { x: 9.55, y: 3, t: lab.firs }].map((m) => ({ ...m, t: String(m.t) })),
    legend: { x: 21, items: [{ k: "tile", y: 1.3, t: "плитки" }, { k: "flower", y: 4.5, t: "цветник" }, { k: "trees", y: 7.7, t: "ели" }, { k: "cells", y: 11, t: scaleText }] } };
}

/** «Дороги»: шоссе P(4)–V(1)–R(3) горизонтально, R–K(2) вертикально. Клетки: a — от R до V, b — от V до P, c — от R до K */
export function roadsFig({ a, b, c, lab, scale }) {
  const W = a + b + 4, H = c + 4, ry = H - 2, rx = 2, P = { R: [rx, ry], V: [rx + a, ry], P: [rx + a + b, ry], K: [rx, ry - c] };
  const pond = { x: rx + a * 0.4, y: ry - c * 0.35, rx: 1.25, ry: 0.68, rot: Math.round((Math.atan2(c, a) * 180) / Math.PI) };
  return { type: "map", w: W, h: H, pins: Object.entries(P).map(([k, [x, y]]) => ({ x, y, label: String(lab[k]) })), roads: [[rx, ry, rx + a + b, ry], [rx, ry, rx, ry - c]],
    dirt: [[P.P[0], P.P[1], P.K[0], P.K[1]], [P.V[0], P.V[1], P.K[0], P.K[1]]], ponds: [pond], scale: { x: W - 4, y: ry - c + 1, len: 1, text: scale } };
}

// пруд у просёлочной дороги A–G, чуть в сторону Ванютино
// пруд у просёлочной A–G: перебираем места вдоль дороги (с обеих сторон) и берём то, где другие дороги дальше всего
const pondOn = (A, G, others) => { const L = Math.hypot(A, G), nx = G / L, ny = A / L, dist = (x, y, s) => { const [x1, y1, x2, y2] = s, l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2, t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / l2)); return Math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1)); };
  let best = null; for (let t = 0.3; t <= 0.72; t += 0.03) for (const side of [-1, 1]) { const x = A * (1 - t) + side * nx * 1.75, y = G * t + side * ny * 1.75, m = Math.min(...others.map((s) => dist(x, y, s))); if (x > 2 && y > 2 && (!best || m > best.m)) best = { x, y, m }; }
  return { x: best.x, y: best.y, rx: 1.5, ry: 0.75, rot: -Math.round((Math.atan2(G, A) * 180) / Math.PI) }; };
// конюшня — у перекрёстка двух просёлочных дорог D–G и E–Zh, чуть ближе к Ванютино
const stableAt = (D, G, E, Zh) => { const x = (1 - G / Zh) / (1 / E - G / (D * Zh)), y = G * (1 - x / D); return { x: x * 0.55, y: y * 0.55, s: 46 }; };
// река идёт вдоль просёлочной A–B с внешней стороны и нигде её не пересекает; шоссе пересекает за A и ниже B (там мосты)
function riverAlong(A, B) { const L = Math.hypot(A, B), nx = B / L, ny = A / L, T = [-0.22, -0.05, 0.2, 0.42, 0.6, 0.74, 0.86, 1.0, 1.14], O = [1.2, 1.6, 2.1, 1.7, 2.6, 1.3, 1.9, 1.5, 1.0];
  return T.map((t, i) => [Math.round((A * (1 - t) + nx * O[i]) * 100) / 100, Math.round((B * t + ny * O[i]) * 100) / 100]); }
// где сглаженная река пересекает шоссе (y = 0 и x = 0): точки на ломаной через середины, как рисует rmap
function crossings(r) { const pts = [r[0]]; for (let i = 1; i < r.length; i++) pts.push([(r[i - 1][0] + r[i][0]) / 2, (r[i - 1][1] + r[i][1]) / 2]); pts.push(r[r.length - 1]); const out = [];
  for (let i = 1; i < pts.length; i++) { const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
    if ((y1 < 0) !== (y2 < 0)) out.push({ x: Math.round((x1 + ((0 - y1) * (x2 - x1)) / (y2 - y1)) * 100) / 100, y: 0, v: 1 });
    if ((x1 < 0) !== (x2 < 0)) out.push({ x: 0, y: Math.round((y1 + ((0 - x1) * (y2 - y1)) / (x2 - x1)) * 100) / 100 }); }
  return out; }
/** «Сложные дороги»: Ванютино (V) в углу, шоссе вправо (D, E, A) и вниз (Zh, G, B). Координаты — километры */
export function crFig({ D, E, A, Zh, G, B, lab }) {
  // схема в масштабе: по горизонтали и по вертикали своё приведение к рамке прототипа (20 × 21 км), у всех сюжетов A : B = 20 : 21
  { const sx = 20 / A, sy = 21 / B; D *= sx; E *= sx; A = 20; Zh *= sy; G *= sy; B = 21; }
  const k = 300 / Math.max(A + 8, B + 6), top = 0, river = riverAlong(A, B);
  return { type: "rmap", k, ox: 36, oy: 66, roads: [[-0.8, top, A + 8, top], [0, -0.8, 0, B + 4]], dirt: [[A, 0, 0, B], [A, 0, 0, G], [D, 0, 0, G], [E, 0, 0, Zh]],
    river, bridges: crossings(river), ponds: [pondOn(A, G, [[A, 0, 0, B], [D, 0, 0, G], [E, 0, 0, Zh], ...river.slice(0, -1).map((p, k) => [p[0], p[1], river[k + 1][0], river[k + 1][1]])])], stables: [stableAt(D, G, E, Zh)],
    pins: [{ x: 0, y: 0, t: lab.V }, { x: D, y: 0, t: lab.D }, { x: E, y: 0, t: lab.E }, { x: A, y: 0, t: lab.A }, { x: 0, y: Zh, t: lab.Zh }, { x: 0, y: G, t: lab.G }, { x: 0, y: B, t: lab.B }].map((p) => ({ ...p, t: String(p.t) })),
    legend: { x: A * 0.64, y: B * 0.62 } };
}
