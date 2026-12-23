/* Рисунки к заданиям по геометрии (уроки «Материалов» и практика под справочником).
   Ключ — «класс-урок» и номер генератора; значение — чертёж справочника (имя в EGEFIG),
   описание рисунка для figSVG или функция от текста задания. */
(function () {
  "use strict";
  if (!window.MAT2) return;
  const P = (pts, o = {}) => ({ type: "plane", pts, ...o });
  // ---------- свои чертежи (подписи совпадают с буквами в условиях) ----------
  const reg = (n, r = 3, rot = 90) => { const pts = {}; for (let i = 0; i < n; i++) { const a = ((rot + (360 * i) / n) * Math.PI) / 180; pts["ABCDEFGHIJKLMN"[i]] = [+(r * Math.cos(a)).toFixed(3), +(r * Math.sin(a)).toFixed(3)]; } return pts; };
  const G = {
    segMK: P({ A: [0, 0], K: [2, 0], M: [4, 0], B: [8, 0] }, { segs: [["A", "B"]] }),
    seg3: P({ A: [0, 0], B: [5, 0], C: [8, 0] }, { segs: [["A", "C"]] }),
    segC: P({ A: [0, 0], C: [5.3, 0], B: [8, 0] }, { segs: [["A", "B"]] }),
    segAB: P({ A: [0, 0], B: [7, 0] }, { segs: [["A", "B"]] }),
    lineSeg: P({ A: [0, 1.6], B: [4, 1.6], a_: [-1, 0], b_: [7, 0] }, { segs: [["A", "B"], ["a_", "b_"]], hide: ["a_", "b_"] }),
    pts2: P({ A: [1, 0], B: [5, 0], l: [-0.8, 0], r: [7, 0] }, { segs: [["l", "r"]], hide: ["l", "r"] }),
    pts3: P({ A: [1, 0], B: [3.5, 0], C: [6, 0], l: [-0.8, 0], r: [7.6, 0] }, { segs: [["l", "r"]], hide: ["l", "r"] }),
    pts4: P({ A: [0.5, 0], B: [2.5, 0], C: [4.5, 0], D: [6.5, 0], l: [-0.8, 0], r: [7.8, 0] }, { segs: [["l", "r"]], hide: ["l", "r"] }),
    line2pt: P({ A: [1, 0.5], B: [5, 2.5], l: [-1, -0.5], r: [7, 3.5] }, { segs: [["l", "r"]], hide: ["l", "r"] }),
    pencil: P({ O: [0, 0], a1: [-4, -1], a2: [4, 1], b1: [-3, 2], b2: [3, -2], c1: [-1, -3], c2: [1, 3] }, { segs: [["a1", "a2"], ["b1", "b2"], ["c1", "c2"]], hide: ["a1", "a2", "b1", "b2", "c1", "c2"] }),
    broken: P({ A: [0, 0], B: [2, 3], C: [4.5, 1], D: [8, 3.5] }, { segs: [["A", "B"], ["B", "C"], ["C", "D"]] }),
    angOC: P({ O: [0, 0], A: [6, 0], C: [3.4, 3.4], B: [-3.5, 4] }, { segs: [["O", "A"], ["O", "B"], ["O", "C"]], angles: [{ at: "O", from: "A", to: "C" }, { at: "O", from: "C", to: "B", marks: 2 }] }),
    angBis: P({ O: [0, 0], A: [5, 0], B: [0, 5], M: [3.6, 3.6] }, { segs: [["O", "A"], ["O", "B"], ["O", "M"]], angles: [{ at: "O", from: "A", to: "B", right: true }] }),
    pent: P(reg(5), { polys: [["A", "B", "C", "D", "E"]], hide: ["A", "B", "C", "D", "E"] }),
    hept: P(reg(7), { polys: [["A", "B", "C", "D", "E", "F", "G"]], hide: ["A", "B", "C", "D", "E", "F", "G"] }),
    oct: P(reg(8, 3, 22.5), { polys: [["A", "B", "C", "D", "E", "F", "G", "H"]], hide: ["A", "B", "C", "D", "E", "F", "G", "H"] }),
    pentAx: P({ ...reg(5), O: [0, 0], M: [0, -3.4], T: [0, 3.4] }, { polys: [["A", "B", "C", "D", "E"]], dashed: [["M", "T"]], hide: ["A", "B", "C", "D", "E", "M", "T", "O"] }),
    sqIn: P({ A: [0, 0], B: [0, 6], C: [6, 6], D: [6, 0], O: [3, 3] }, { polys: [["A", "B", "C", "D"]], circles: [{ c: "O", r: 3 }] }),
    cut: { type: "cells", w: 14, h: 8, polys: [[[1, 1], [13, 1], [13, 7], [3, 7], [3, 5], [1, 5]]], fills: [[[1, 5], [3, 5], [3, 7], [1, 7]]] },
    two: { type: "cells", w: 12, h: 12, polys: [[[1, 1], [5, 1], [5, 3], [8, 3], [8, 11], [1, 11]]], dashed: [], segs: [[[5, 3], [1, 3]]] },
    grid30: { type: "cells", w: 8, h: 7, fills: [[[1, 1], [7, 1], [7, 6], [1, 6]]] },
    triABC: P({ A: [0, 0], B: [8, 0], C: [2.6, 4.6] }, { polys: [["A", "B", "C"]] }),
    parO: P({ A: [0, 0], B: [2, 3.6], C: [9, 3.6], D: [7, 0], O: [4.5, 1.8] }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"]] }),
    perp2: P({ a1: [0, 0], a2: [8, 0], b1: [2, -1], b2: [2, 4], c1: [6, -1], c2: [6, 4] }, { segs: [["a1", "a2"], ["b1", "b2"], ["c1", "c2"]], angles: [{ at: [2, 0], from: "a2", to: "b2", right: true }, { at: [6, 0], from: "a2", to: "c2", right: true }], hide: ["a1", "a2", "b1", "b2", "c1", "c2"], labels: [{ at: "a2", t: "a", dx: 10, dy: 12 }, { at: "b2", t: "b", dx: 10 }, { at: "c2", t: "c", dx: 10 }] }),
    perp1: P({ A: [3, 3], H: [3, 0], l1: [-1, 0], l2: [8, 0] }, { segs: [["l1", "l2"]], dashed: [["A", "H"]], angles: [{ at: "H", from: "l2", to: "A", right: true }], hide: ["l1", "l2"], labels: [{ at: "l2", t: "l", dx: 6, dy: -12 }] }),
    symL: P({ A: [3, 3], H: [3, 0], "A'": [3, -3], l1: [-1, 0], l2: [8, 0] }, { segs: [["l1", "l2"]], dashed: [["A", "A'"]], angles: [{ at: "H", from: "l2", to: "A", right: true }], ticks: [["A", "H", 1], ["H", "A'", 1]], hide: ["l1", "l2"], labels: [{ at: "l2", t: "l", dx: 6, dy: -12 }] }),
    slant: { type: "space", pts3: { P1: [0, 0, 0], P2: [8, 0, 0], P3: [8, 6, 0], P4: [0, 6, 0], A: [3, 3, 5], H: [3, 3, 0], B: [7, 1.5, 0] }, segs: [["P1", "P2"], ["P2", "P3"], ["P3", "P4"], ["P4", "P1"], ["A", "B"], ["H", "B"]], dashed: [["A", "H"]], hide: ["P1", "P2", "P3", "P4"] },
    tetMid: { type: "space", pts3: { A: [0, 0, 0], B: [6, 0, 0], C: [2.5, 4.5, 0], D: [2.8, 1.6, 5.5], K: [1.4, 0.8, 2.75], L: [4.4, 0.8, 2.75], M: [2.65, 3.05, 2.75] }, segs: [["A", "B"], ["B", "C"], ["D", "A"], ["D", "B"], ["D", "C"], ["K", "L"], ["L", "M"]], dashed: [["A", "C"], ["K", "M"]] },
    tanGraph: { type: "graph", x: [-1, 6], y: [-2, 6], fns: [{ f: "0.35*(x-1)^2+0.5" }, { f: "1.4*(x-3)+1.9" }], points: [{ x: 3, y: 1.9, label: "x₀" }] },
    coneMid: P({ O: [0, 0], S: [0, 6], A: [-3, 0], B: [3, 0], O1: [0, 3], B1: [1.5, 3], b_: [0, -1.2] }, { hide: ["A", "b_"], ellipses: [{ c: "O", rx: 3, ry: 0.96 }, { c: "O1", rx: 1.5, ry: 0.48, dashed: true }], segs: [["S", "A"], ["S", "B"]], dashed: [["S", "O"], ["O", "B"], ["O1", "B1"]] }),
    ballSec: P({ O: [0, 0], O1: [0, 2], A: [3.46, 2], R: [4, 0] }, { hide: ["R"], circles: [{ c: "O", r: 4 }], ellipses: [{ c: "O1", rx: 3.46, ry: 0.9 }, { c: "O", rx: 4, ry: 1.1, dashed: true }], segs: [["O", "A"], ["O1", "A"]], dashed: [["O", "O1"]], angles: [{ at: "O1", from: "A", to: "O", right: true }] }),
    vAng: { type: "cells", w: 9, h: 6, arrows: [{ a: [1, 1], b: [7, 1], label: "b" }, { a: [1, 1], b: [5, 4], label: "a" }] },
    simABC: P({ A: [0, 0], B: [1.6, 3.4], C: [5, 0], A1: [6.5, 0], B1: [7.3, 1.7], C1: [9, 0] }, { polys: [["A", "B", "C"], ["A1", "B1", "C1"]], angles: [{ at: "A", from: "C", to: "B" }, { at: "A1", from: "C1", to: "B1" }, { at: "C", from: "B", to: "A", marks: 2 }, { at: "C1", from: "B1", to: "A1", marks: 2 }] }),
    eqDEF: P({ A: [0, 0], B: [1.8, 3.2], C: [4.6, 0], D: [6, 0], E: [7.8, 3.2], F: [10.6, 0] }, { polys: [["A", "B", "C"], ["D", "E", "F"]], ticks: [["A", "B", 1], ["D", "E", 1], ["B", "C", 2], ["E", "F", 2]], angles: [{ at: "B", from: "A", to: "C" }, { at: "E", from: "D", to: "F" }] }),
    eqMNK: P({ M: [0, 0], N: [1.8, 3.2], K: [4.6, 0], P: [6, 0], Q: [7.8, 3.2], R: [10.6, 0] }, { polys: [["M", "N", "K"], ["P", "Q", "R"]], ticks: [["M", "N", 1], ["P", "Q", 1], ["N", "K", 2], ["Q", "R", 2], ["M", "K", 3], ["P", "R", 3]] }),
    isoBM: P({ A: [0, 0], B: [3, 4.5], C: [6, 0], M: [3, 0] }, { polys: [["A", "B", "C"]], segs: [["B", "M"]], ticks: [["A", "B", 1], ["B", "C", 1], ["A", "M", 2], ["M", "C", 2]] }),
    rectO: P({ A: [0, 0], B: [0, 4], C: [7, 4], D: [7, 0], O: [3.5, 2] }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"]] }),
    circAOB: P({ O: [0, 0], A: [-3.46, -2], B: [3.46, -2], C: [0, 4] }, { circles: [{ c: "O", r: 4 }], segs: [["O", "A"], ["O", "B"], ["C", "A"], ["C", "B"]] }),
    tanAB: P({ O: [0, 0], B: [0, 3], A: [5, 3] }, { circles: [{ c: "O", r: 3 }], segs: [["O", "B"], ["B", "A"], ["O", "A"]], angles: [{ at: "B", from: "O", to: "A", right: true }] }),
    cubeCyl: { type: "space", pts3: { A: [0, 0, 0], B: [5, 0, 0], C: [5, 5, 0], D: [0, 5, 0], A1: [0, 0, 5], B1: [5, 0, 5], C1: [5, 5, 5], D1: [0, 5, 5] }, segs: [["A", "B"], ["B", "C"], ["A", "A1"], ["B", "B1"], ["C", "C1"], ["A1", "B1"], ["B1", "C1"], ["C1", "D1"], ["D1", "A1"]], dashed: [["A", "D"], ["D", "C"], ["D", "D1"]] },
  };
  // векторы и точки из условия: a(6; −3), A(2; −4) …
  const num = (s) => +String(s).replace("−", "-").replace(",", ".");
  function coordFig(q) {
    const s = String(q).replace(/\$/g, ""); const vs = [], ps = [];
    for (const m of s.matchAll(/(?:^|[^A-Za-zА-Яа-я])([a-z])\s*\((−?-?\d+(?:,\d+)?)\s*;\s*(−?-?\d+(?:,\d+)?)\)/g)) vs.push([m[1], num(m[2]), num(m[3])]);
    for (const m of s.matchAll(/\b([A-Z])\s*\((−?-?\d+(?:,\d+)?)\s*;\s*(−?-?\d+(?:,\d+)?)\)/g)) ps.push([m[1], num(m[2]), num(m[3])]);
    if (ps.length) { const xs = ps.map((p) => p[1]).concat(0), ys = ps.map((p) => p[2]).concat(0);
      return { type: "graph", x: [Math.min(...xs) - 1, Math.max(...xs) + 1], y: [Math.min(...ys) - 1, Math.max(...ys) + 1], points: ps.map(([l, x, y]) => ({ x, y, label: l })) }; }
    if (vs.length) { let x = 1; const H = Math.max(...vs.map((v) => Math.abs(v[2]))) + 2, arrows = [];
      for (const [l, dx, dy] of vs) { const x0 = x + (dx < 0 ? -dx : 0), y0 = 1 + (dy < 0 ? -dy : 0); arrows.push({ a: [x0, y0], b: [x0 + dx, y0 + dy], label: l }); x += Math.abs(dx) + 2; }
      return { type: "cells", w: Math.max(6, x), h: Math.max(5, H), arrows }; }
    return null;
  }
  // площадь под графиком из условия: ∫_a^b f dx или «под графиком y = … на отрезке [a; b]»
  function areaFig(q) {
    const s = String(q); let f, a, b, m = s.match(/\\int_\{?(-?[\d.]+|0)\}?\^\{?([^}\s]+)\}?\s*([^$]*?)\\,dx/);
    if (m) { a = m[1]; b = m[2]; f = m[3]; } else { m = s.match(/y = ([^$]+)\$ на отрезке \[(-?\d+); (-?\d+)\]/); if (!m) return null; f = m[1]; a = m[2]; b = m[3]; }
    a = a === "\\pi" ? Math.PI : +a; b = b === "\\pi" ? Math.PI : +b; if (!isFinite(a) || !isFinite(b)) return null;
    f = f.replace(/\\sin/g, "sin").replace(/\\cos/g, "cos").replace(/\\pi/g, "pi").replace(/sin x/g, "sin(x)").replace(/cos x/g, "cos(x)").replace(/[{}]/g, "").replace(/−/g, "-");
    let fn; try { fn = typeof mkFn === "function" ? mkFn(f) : null; } catch (e) { return null; } if (!fn) return null;
    let top = 1; for (let i = 0; i <= 40; i++) top = Math.max(top, fn(a + ((b - a) * i) / 40));
    if (top > 14) return null; // слишком высоко для клетчатого рисунка без искажения масштаба
    return { type: "graph", x: [Math.min(-1, Math.floor(a) - 1), Math.ceil(b) + 1], y: [-1, Math.ceil(top) + 1], fns: [{ f, from: Math.min(-1, a - 1), to: b + 1 }], areas: [{ f, from: a, to: b }] };
  }
  // ---------- v35: рисунок по тексту задания, когда у урока нет своего ----------
  const NUM = "(−?-?\\d+(?:[.,]\\d+)?)";
  const PT = new RegExp("(?:\\b([A-Z])\\s*)?\\(\\s*" + NUM + "\\s*;\\s*" + NUM + "\\s*\\)", "g"); // (x; y) или A(x; y)
  const fns = (expr) => { try { return typeof mkFn === "function" ? mkFn(expr) : null; } catch (e) { return null; } };
  /** формула из $y = …$ в выражение для mkFn: \frac{a}{b} → (a)/(b), \sqrt{x} → sqrt(x), x^2 */
  function texFn(q) {
    const m = String(q).match(/\$y\s*=\s*([^$]+)\$/); if (!m) return null;
    let f = m[1].replace(/−/g, "-").replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, "(($1)/($2))").replace(/\\sqrt\{([^{}]*)\}/g, "sqrt($1)").replace(/\\cdot/g, "*").replace(/\^\{([^{}]*)\}/g, "^($1)").replace(/[{}\\]/g, "").replace(/\s+/g, "");
    if (/[a-wyz]/i.test(f.replace(/sqrt|sin|cos|abs/g, ""))) return null; // есть буквенные параметры (k, b, a) — рисовать нечего
    const fn = fns(f); if (!fn || !isFinite(fn(1.37)) && !isFinite(fn(2.2))) return null; return { f, fn };
  }
  function pointsOf(q) { const s = String(q).replace(/\$/g, ""); const P = []; for (const m of s.matchAll(PT)) P.push({ label: m[1] || "", x: num(m[2]), y: num(m[3]) }); return P; }
  const rng2 = (vals, pad = 1) => [Math.min(...vals) - pad, Math.max(...vals) + pad];
  function numberLine(q) {
    const s = String(q); if (!/координат|единичн[а-яё]+ отрез|правее|левее|луч/i.test(s)) return null;
    const P = []; for (const m of s.matchAll(/\b([A-Z])\((−?-?\d+(?:,\d+)?)\)/g)) P.push([m[1], num(m[2])]); if (!P.length) return null;
    const vals = P.map((p) => p[1]).concat(0), ray = /луч/i.test(s) || Math.min(...vals) >= 0;
    let a = Math.min(...vals), b = Math.max(...vals); const span = Math.max(4, b - a); const step = span > 40 ? 10 : span > 16 ? 5 : span > 8 ? 2 : 1;
    a = Math.floor((ray ? 0 : a - step) / step) * step; b = Math.ceil((b + step) / step) * step; const u = Math.min(40, 360 / ((b - a) / step)), X = (v) => 24 + ((v - a) / step) * u, W = X(b) + 30, H = 58;
    let g = `<line x1="${X(a) - 10}" y1="30" x2="${W - 6}" y2="30" stroke="${FG.ink}" stroke-width="1.4"/><path d="M${W - 6} 30 l-8 -4 v8z" fill="${FG.ink}"/>`;
    for (let v = a; v <= b; v += step) g += `<line x1="${X(v)}" y1="25" x2="${X(v)}" y2="35" stroke="${FG.ink}" stroke-width="1.2"/>` + (v === a || v === b || v % (step * 2) === 0 || step === 1 ? `<text x="${X(v)}" y="50" font-size="12" font-family="Arial,sans-serif" text-anchor="middle" fill="${FG.ink}">${v}</text>` : "");
    P.forEach(([l, v]) => { g += `<circle cx="${X(v)}" cy="30" r="3.6" fill="${FG.ink}"/>` + lab(X(v), 13, l); });
    return svgWrap(W, H, g);
  }
  function gridDist(q) {
    const m = String(q).match(/(\d+)\s+клет[а-яё]*\s+(?:вправо|по горизонтали)\s+и\s+(\d+)\s+клет[а-яё]*\s+(?:вверх|по вертикали)/i); if (!m) return null;
    const a = +m[1], b = +m[2]; if (!a || !b || a > 20 || b > 16) return null;
    return { type: "cells", w: a + 2, h: b + 2, segs: [[[1, 1], [1 + a, 1 + b]]], dashed: [], points: [{ x: 1, y: 1, label: "A" }, { x: 1 + a, y: 1 + b, label: "B" }], polys: [[[1, 1], [1 + a, 1], [1 + a, 1 + b]]] };
  }
  function autoFig(q) {
    const s = String(q); let h = null;
    if ((h = gridDist(s))) return h;
    if ((h = numberLine(s))) return h;
    const cm = s.replace(/\$/g, "").match(new RegExp("окружност[а-яё]* с центром (?:в точке )?[A-Z]?\\s*\\(\\s*" + NUM + "\\s*;\\s*" + NUM + "\\s*\\) и радиусом " + NUM, "i"));
    if (cm) { const a = num(cm[1]), b = num(cm[2]), r = num(cm[3]); if (r > 0 && r <= 12) return { type: "graph", x: [Math.min(0, a - r) - 1, Math.max(0, a + r) + 1], y: [Math.min(0, b - r) - 1, Math.max(0, b + r) + 1], fns: [{ f: `${b}+sqrt(${r * r}-(x-(${a}))^2)`, from: a - r, to: a + r }, { f: `${b}-sqrt(${r * r}-(x-(${a}))^2)`, from: a - r, to: a + r }], points: [{ x: a, y: b, label: "O" }] }; }
    const P = pointsOf(s), F = texFn(s), isVec = /вектор/i.test(s);
    if (isVec) { if (/\(\s*−?-?\d+\s*;\s*−?-?\d+\s*;\s*−?-?\d+/.test(s.replace(/\$/g, ""))) return null; // пространство — не рисуем
      const vs = P.filter((p) => isFinite(p.x) && isFinite(p.y)); if (!vs.length) return null; const xs = vs.map((v) => v.x).concat(0), ys = vs.map((v) => v.y).concat(0);
      if (Math.max(...xs) - Math.min(...xs) > 20 || Math.max(...ys) - Math.min(...ys) > 20) return null;
      return { type: "graph", x: rng2(xs), y: rng2(ys), arrows: vs.map((v, i) => ({ a: [0, 0], b: [v.x, v.y], label: v.label || "" })) }; }
    if (!P.length && !F) return null;
    if (!/прям|график|точк|парабол|гипербол|симметр|поверн|перенес|координат/i.test(s)) return null;
    const xs = P.map((p) => p.x).concat(0), ys = P.map((p) => p.y).concat(0);
    const wide = F && /sqrt/.test(F.f); if (Math.max(...xs) - Math.min(...xs) > (wide ? 150 : 40) || Math.max(...ys) - Math.min(...ys) > 24) return null;
    const fig = { type: "graph", x: rng2(xs, 2), y: rng2(ys, 2), points: P.map((p) => ({ x: p.x, y: p.y, label: p.label })) };
    if (/прям[а-яё]+\s+(?:y\s*=\s*kx\s*\+\s*b\s+)?проход[а-яё]+ через точки/i.test(s) && P.length === 2 && P[0].x !== P[1].x) { const k = (P[1].y - P[0].y) / (P[1].x - P[0].x), b = P[0].y - k * P[0].x; fig.fns = [{ f: `${k}*x+(${b})` }]; const y0 = k * fig.x[0] + b, y1 = k * fig.x[1] + b; fig.y = [Math.min(fig.y[0], Math.max(-12, Math.min(y0, y1) - 1)), Math.max(fig.y[1], Math.min(12, Math.max(y0, y1) + 1))]; }
    if (F) { // парабола / гипербола / корень: диапазон по форме графика
      const vals = []; for (let i = 0; i <= 40; i++) { const x = fig.x[0] + ((fig.x[1] - fig.x[0]) * i) / 40, y = F.fn(x); if (isFinite(y) && Math.abs(y) < 60) vals.push(y); }
      if (/x\^2|x\^\(2\)|\*x\*x/.test(F.f) || /парабол/i.test(s)) { const m2 = F.f.match(/^(-?[\d.]*)\*?x\^2(?:([+-][\d.]*)\*?x)?(?:([+-][\d.]+))?$/); let vx = 0; if (m2) { const a = m2[1] === "" || m2[1] === "+" ? 1 : m2[1] === "-" ? -1 : +m2[1], b = m2[2] === undefined ? 0 : m2[2] === "+" ? 1 : m2[2] === "-" ? -1 : +m2[2]; vx = a ? -b / (2 * a) : 0; }
        const vy = F.fn(vx); if (isFinite(vy)) { fig.x = rng2(xs.concat(vx - 3, vx + 3), 1); const up = F.fn(vx + 1) > vy; fig.y = up ? rng2(ys.concat(vy, vy + 6), 1) : rng2(ys.concat(vy, vy - 6), 1); } }
      else if (/sqrt/.test(F.f)) { fig.x = [-1, Math.max(5, ...xs) + 2]; fig.y = [-1, Math.max(3, ...ys, F.fn(fig.x[1])) + 1]; }
      else if (/\/\(x\)|\/x/.test(F.f)) { if (/в каких четвертях/i.test(s)) return null; fig.x = rng2(xs.concat(-5, 5), 1); fig.y = rng2(ys.concat(-5, 5), 1); }
      else if (vals.length) fig.y = rng2(ys.concat(Math.max(fig.y[0], Math.min(...vals)), Math.min(fig.y[1], Math.max(...vals))), 1);
      if (fig.x[1] - fig.x[0] > (wide ? 160 : 44) || fig.y[1] - fig.y[0] > 30) return null; if (fig.x[1] - fig.x[0] > 30) fig._small = true;
      fig.fns = [{ f: F.f }];
    }
    return fig;
  }
  const A = (...xs) => xs; // по номерам генераторов
  const MAP = {
    "1-6": A("segAB", "lineSeg", "kAcute", "sqDef", "pts2", "pts3", "line2pt", "pencil"), "1-21": A("kAcute", "sqDef", "rectDef", "cArea", "sqDef", null),
    "2-14": A("rectDef", "sqDef", "angRt", null, "kAcute", "kRight"), "2-15": A("rectDef", "sqDef", "pent"),
    "3-12": A("grid30", null, null, null), "3-13": A("rectS", "sqS", "rectS", "rectS"), "3-24": A("triABC", "sqDef", "hept", "rectDef"),
    "4-21": A("cut", "sqS", null, "two"), "4-22": A("circElems", "circElems", "circElems", "circElems", "sqIn"), "4-23": A("cube", "cube", "cube", "pyr", "pyr", "ball", "ball", "cyl", "cube"), "4-24": A("sqDef", "rectDef", "cArea", "eqDef", null),
    "5-12": A("segC", "pts4", "broken", "vert"), "5-13": A("angOC", "angBis", "angOb", "adj"), "5-14": A("triABC", "isoDef", "eqDef", "kRight"), "5-15": A("rectS", "sqS", "rectS", null, null), "5-30": A("cuboid", "cube", "cuboid", "cuboid"),
    "6-14": A("cLen", "cArea", "cLen", "cArea"), "6-21": A(coordFig, coordFig, coordFig, coordFig), "6-26": A(coordFig, "perp1", "perp2", "symL"), "6-27": A("prism", "pyr", "pyr", "cyl", "cone"),
    "7-4": A("segMK", "seg3", "segC"), "7-5": A("adj", "vert", "adj", "vert"), "7-12": A("eqDEF", "eqMNK", "sim1", "eq1"), "7-14": A("isoDef", "isoDef", "isoDef", "isoBM"),
    "7-21": A("alt", "one", "cor"), "7-22": A("alt", "one", "one"), "7-23": A("triABC", "extAng", "extAng"), "7-29": A("r30", "ineq", "rtAcute", "ineq"),
    "8-5": A("parProp", "parDef", "parO", "parProp"), "8-6": A("rectO", "rhAng", "rhDef", "rectDiag", "rhD"), "8-7": A("trapMid", "trapMid", "trapIso2", "trapProp"),
    "8-11": A("parH", "rtArea", "triH", "parH"), "8-12": A("trapS", "rhD", "trapMid", "trapS"), "8-13": A("pyth", "pyth", "pyth", "rectDiag", "pyth"), "8-14": A("midline", "midline", "midline"),
    "8-21": A("simABC", "simArea", "simABC", "midline"), "8-22": A("rtNames", "r30", "kIsoRt", "rtNames", "rtNames"), "8-27": A("circAOB", "centr", "tanAB", "inscr", "inscr"),
    "9-5": A("sines", "sines", "rtR", "sines"), "9-6": A("cosines", "cosines", "cosines", "cosines"), "9-7": A(coordFig, coordFig, coordFig, coordFig), "9-12": A(coordFig, coordFig, coordFig),
    "9-14": A(coordFig, "vAng", coordFig), "9-18": A("oct", "oct", "hexR", "sqIn", "oct"), "9-19": A("sector", "cLen", "sector", "cArea"), "9-20": A(coordFig, coordFig, coordFig, "pentAx"),
    "9-26": A("triABC", "triAng", "pyth", "isoDef"), "9-27": A("cycQuad", "tangQuad", "centr", "trapS", "rhD"),
    "10-6": A(null, null, "cube", "cube", "cube", null, "cube", "cube", "cube", null, null, "cube"), "10-7": A("tetMid", "cube", null, null), "10-14": A("slant", "slant", "slant", null),
    "10-20": A("cuboid", "cuboid", "cuboid", "cube"), "10-21": A("pyr", "pyr", "pyr"), "11-2": A("tanGraph", "tanGraph", "tanGraph"), "11-7": A(areaFig, areaFig, areaFig, areaFig),
    "11-12": A("cyl", "cyl", "cyl", "cyl"), "11-13": A("cone", "cone", "cone", "coneMid"), "11-14": A("ball", "ball", "ballSec", "ball"), "11-15": A("pyr", "prism", "prism", "pyr"), "11-16": A("cube", "cube", "cyl", "cubeCyl"),
    // свои генераторы справочника
    "x:triPr": "triIn", "x:triR": "triOut", "x:heron": "heron", "x:triAng": "triAng", "x:quadD": "quad", "x:bisRatio": "bisThm", "x:bisLen": "bisLen", "x:medLen": "medLen", "x:centroid": "medians", "x:medHyp": "medHyp",
    "x:eqTri": "eqH", "x:rtProps": "rtH", "x:acuteRt": "rtAcute", "x:obtTrig": "obtuse", "x:sideAng": "sides", "x:hex": "hexS", "x:rhomb": "rhH", "x:trapH": "trapIso", "x:tanSec": "tanSec", "x:secants": "secants",
    "x:chords": "chords", "x:tanChord": "tanChord", "x:tanSeg": "tan2", "x:polyAng": "pent", "x:solids": "cube", "x:box": "cuboid", "x:perp": "perpProp", "x:incAng": "incenter", "x:medArea": "medArea", "x:derTan": "tanGraph",
  };
  // уроки знают свой адрес «класс-номер»
  for (const g of Object.keys(MAT2.CUR)) MAT2.CUR[g].forEach((L, i) => { if (!L.id) L.id = g + "-" + i; });
  function draw(v, q) {
    if (!v) return "";
    if (typeof v === "function") v = v(q);
    if (!v) return "";
    if (typeof v === "string") { if (v.startsWith("<svg")) return v; if (G[v]) v = G[v]; else { try { return window.EGEFIG && EGEFIG[v] ? EGEFIG[v]() : ""; } catch (e) { return ""; } } }
    try { return typeof figSVG === "function" ? figSVG(v) : ""; } catch (e) { return ""; }
  }
  /** html рисунка к заданию t = [условие, ответ, решение, номер генератора, урок, рисунок?] */
  MAT2.figOf = function (t, fallback) {
    const [q, , , gi, les, own] = t; let h = own ? draw(own, q) : "";
    if (!h && les) { const m = MAT2.FIGMAP[les.id]; const k = les.gk != null ? les.gk : gi; h = draw(Array.isArray(m) ? m[k] : m, q); }
    if (!h && fallback) h = draw(fallback, q);
    if (!h && own !== false) h = draw(autoFig, q); // v35: координаты, прямые, графики, клетки — рисуем по тексту
    return h ? `<div class="mt-fg">${h}</div>` : "";
  };
  MAT2.FIGMAP = MAP; MAT2.FIGS = G; MAT2.autoFig = autoFig;
})();
