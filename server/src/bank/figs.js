// Готовые чертежи для заданий банка (формат рисунков приложения).
import { fix } from "./util.js";
const rad = (d) => (d * Math.PI) / 180;
const pt = (r, a) => [fix(r * Math.cos(rad(a))), fix(r * Math.sin(rad(a)))];

/** Треугольник по углам A и B (градусы), основание AB длиной 8 */
export function tri(A, B, opt = {}) {
  const C = 180 - A - B; const b = (8 * Math.sin(rad(B))) / Math.sin(rad(C));
  const pts = { A: [0, 0], B: [8, 0], C: [fix(b * Math.cos(rad(A))), fix(b * Math.sin(rad(A)))], ...(opt.pts || {}) };
  return { type: "plane", pts, polys: [["A", "B", "C"]], segs: opt.segs || [], angles: opt.angles || [], ticks: opt.ticks || [], dashed: opt.dashed || [] };
}
/** Прямоугольный треугольник с прямым углом C и катетами a (BC), b (AC) */
export function rightTri(a, b, opt = {}) {
  const k = 7 / Math.max(a, b); const pts = { C: [0, 0], A: [fix(b * k), 0], B: [0, fix(a * k)], ...(opt.pts ? opt.pts(k) : {}) };
  return { type: "plane", pts, polys: [["A", "B", "C"]], segs: opt.segs || [], circles: opt.circles ? opt.circles(k, pts) : [], angles: [{ at: "C", from: "A", to: "B", right: true }, ...(opt.angles || [])] };
}
/** Окружность радиуса 4 с центром O и точками на ней по углам */
export function circle(points, opt = {}) {
  const pts = { O: [0, 0] }; for (const [n, a] of Object.entries(points)) pts[n] = pt(4, a);
  Object.assign(pts, opt.pts || {});
  return { type: "plane", pts, circles: [{ c: "O", r: 4 }], segs: opt.segs || [], polys: opt.polys || [], angles: opt.angles || [], hide: opt.hide || [] };
}
export function trapezoid(a, b) { const k = 8 / Math.max(a, b); const A = a * k, B = b * k; const off = (A - B) / 2 + 0.6;
  return { type: "plane", pts: { A: [0, 0], D: [fix(A), 0], B: [fix(off), 4], C: [fix(off + B), 4] }, polys: [["A", "B", "C", "D"]] }; }
/** Параллелограмм с углом al при вершине A, AD — основание, AB — боковая сторона (пропорции AD:AB = p:q) */
export function parallelogram(al = 60, p = 2, q = 1) { const k = 8 / Math.max(p + q * Math.abs(Math.cos(rad(al))), q * 1.6); const P = p * k, c = pt(q * k, al);
  return { type: "plane", pts: { A: [0, 0], B: [c[0], c[1]], C: [fix(c[0] + P), c[1]], D: [fix(P), 0] }, polys: [["A", "B", "C", "D"]] }; }
/** Равнобедренная трапеция с углом al при большем основании AD (AD = 8) */
export function isoTrap(al = 60) { const tg = Math.tan(rad(al)); const off = 2.5 * tg <= 4.5 ? 2.5 : 4.5 / tg; const h = fix(off * tg);
  return { type: "plane", pts: { A: [0, 0], D: [8, 0], B: [fix(off), h], C: [fix(8 - off), h] }, polys: [["A", "B", "C", "D"]] }; }
export function rhombus(al = 60) { const c = pt(5, al); return { type: "plane", pts: { A: [0, 0], B: [c[0], c[1]], C: [fix(c[0] + 5), c[1]], D: [5, 0] }, polys: [["A", "B", "C", "D"]], dashed: [["A", "C"], ["B", "D"]] }; }
export function rect(w, h) { const k = 8 / Math.max(w, h); return { type: "plane", pts: { A: [0, 0], B: [0, fix(h * k)], C: [fix(w * k), fix(h * k)], D: [fix(w * k), 0] }, polys: [["A", "B", "C", "D"]], dashed: [["A", "C"]] }; }
/** Цилиндр */
export function cylinder(r = 3, h = 6) { const ry = r * 0.32;
  return { type: "plane", pts: { O: [0, 0], O1: [0, h], A: [-r, 0], B: [r, 0], C: [-r, h], D: [r, h], b_: [0, -ry - 0.2], t_: [0, h + ry + 0.2] }, hide: ["A", "B", "C", "D", "b_", "t_"], ellipses: [{ c: "O", rx: r, ry }, { c: "O1", rx: r, ry }], segs: [["A", "C"], ["B", "D"]], dashed: [["O", "O1"], ["O", "B"]] }; }
/** Конус */
export function cone(r = 3, h = 6, mid = false) { const ry = r * 0.32;
  const f = { type: "plane", pts: { O: [0, 0], S: [0, h], A: [-r, 0], B: [r, 0], b_: [0, -ry - 0.2] }, hide: ["A", "b_"], ellipses: [{ c: "O", rx: r, ry }], segs: [["S", "A"], ["S", "B"]], dashed: [["S", "O"], ["O", "B"]] };
  if (mid) { f.pts.O1 = [0, h / 2]; f.pts.B1 = [r / 2, h / 2]; f.ellipses.push({ c: "O1", rx: r / 2, ry: ry / 2, dashed: true }); f.dashed.push(["O1", "B1"]); }
  return f; }
/** Шар */
export function sphere(r = 4) { return { type: "plane", pts: { O: [0, 0], A: [r, 0] }, hide: ["A"], circles: [{ c: "O", r }], ellipses: [{ c: "O", rx: r, ry: r * 0.3, dashed: true }], segs: [["O", "A"]] }; }
/** Прямая призма с треугольным основанием (прямой угол в C) */
export function prism(a = 4, b = 3, h = 5) { const k = 4.5 / Math.max(a, b); // основание в масштабе, высота — в разумных пределах
  const [x, y, z] = [a * k, b * k, Math.min(5.5, Math.max(3, h * k))].map((v) => fix(Math.max(v, 1.5)));
  // грань ABB1A1 видна, только если она «смотрит» на зрителя (проекция x+0,45y; z+0,32y)
  const hyp = 0.45 * y > x; const vis = [["C", "A"], ["A", "A1"], ["C", "C1"], ["C1", "A1"], ["A1", "B1"], ["C1", "B1"]], hid = [["C", "B"]];
  (hyp ? vis : hid).push(["B", "B1"], ["A", "B"]);
  return { type: "space", pts3: { C: [0, 0, 0], A: [x, 0, 0], B: [0, y, 0], C1: [0, 0, z], A1: [x, 0, z], B1: [0, y, z] }, segs: vis, dashed: hid }; }
export function box(a, b, c) { const k = 5 / Math.max(a, b, c); const [x, y, z] = [a * k, b * k, c * k].map((v) => fix(Math.max(v, 1.8)));
  return { type: "space", pts3: { A: [0, 0, 0], B: [x, 0, 0], C: [x, y, 0], D: [0, y, 0], A1: [0, 0, z], B1: [x, 0, z], C1: [x, y, z], D1: [0, y, z] },
    segs: [["A", "B"], ["B", "C"], ["A", "A1"], ["B", "B1"], ["C", "C1"], ["A1", "B1"], ["B1", "C1"], ["C1", "D1"], ["D1", "A1"]], dashed: [["A", "D"], ["D", "C"], ["D", "D1"]] }; }
