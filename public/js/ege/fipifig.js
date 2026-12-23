/* v100: рисунки к заданиям ФИПИ (свои): №1–5 plot, №7 numline, №10 euler/tree, №13 ineq */
(function(){
/* figx_1: дополнения к рисункам ОГЭ №1–5.
   plot — как plan (oge15fig.js), плюс: dash — пунктирные границы [[x1,y1,x2,y2]], veg — значки огорода (морковки) [[x,y]],
   элемент легенды {k:"veg", y, t}. Координаты — в клетках, ось y вниз (как у plan). */
(function () {
  "use strict";
  const INK = "#1d2b3a", r1 = (v) => Math.round(v * 10) / 10;
  const carrot = (x, y, s) => { const k = s / 30;
    const one = (dx) => { const cx = x + dx * k; return `<path d="M${r1(cx - 4 * k)} ${r1(y - 4 * k)} L${r1(cx + 4 * k)} ${r1(y - 4 * k)} L${r1(cx)} ${r1(y + 12 * k)}Z" fill="#e8822e" stroke="#7a3a0c" stroke-width="${r1(1 * k)}" stroke-linejoin="round"/>` +
      `<path d="M${r1(cx)} ${r1(y - 4 * k)} l${r1(-3 * k)} ${r1(-8 * k)} M${r1(cx)} ${r1(y - 4 * k)} l0 ${r1(-9 * k)} M${r1(cx)} ${r1(y - 4 * k)} l${r1(3 * k)} ${r1(-8 * k)}" stroke="#2f7d3a" stroke-width="${r1(1.6 * k)}" stroke-linecap="round" fill="none"/>`; };
    return one(-5) + one(5); };
  function plot(f) {
    const base = (window.FIGX && window.FIGX.plan) ? window.FIGX.plan(f) : "";
    if (!base) return "";
    const c = f.cell || 24, P = 6, X = (x) => P + x * c, Y = (y) => P + y * c; let g = "";
    (f.dash || []).forEach((s) => (g += `<line x1="${r1(X(s[0]))}" y1="${r1(Y(s[1]))}" x2="${r1(X(s[2]))}" y2="${r1(Y(s[3]))}" stroke="${INK}" stroke-width="2" stroke-dasharray="7 5"/>`));
    (f.veg || []).forEach((p) => (g += carrot(X(p[0]), Y(p[1]), c * 1.1)));
    const lg = f.legend; if (lg) (lg.items || []).forEach((it) => { if (it.k === "veg") g += carrot(X(lg.x), Y(it.y - 1.1), c * 1.1); });
    return base.replace(/<\/svg>\s*$/, g + "</svg>");
  }
  window.FIGX = Object.assign(window.FIGX || {}, { plot });
})();

})();
(function(){
// №7 ОГЭ: координатная прямая. fig = {type:"numline", from, to, ticks:[...], nums:[[x,"текст"],...], points:[{x,t,pos}], w, nsize}
//  from/to — видимый участок оси (в единицах), стрелка у правого конца; ticks — отметки (штрихи);
//  nums — подписи чисел под осью (обычный шрифт); points — отмеченные точки с буквой (Times курсив),
//  pos:"up" — буква над точкой, "down" (по умолчанию) — под точкой; w — ширина рисунка (px, по умолчанию 460);
//  nsize — размер шрифта чисел (по умолчанию 17; для десятичных подписей 0,1…0,9 удобно 14).
window.FIGX = Object.assign(window.FIGX || {}, {
  numline(f) {
    const ink = "#111", W = +f.w || 460, P = 14, a = +f.from, b = +f.to;
    if (!(b > a)) return "";
    const pts = Array.isArray(f.points) ? f.points : [], up = pts.some((p) => p && p.pos == "up");
    const nums = Array.isArray(f.nums) ? f.nums : [], down = nums.length || pts.some((p) => p && p.pos != "up");
    const Y = up ? 34 : 14, H = Y + (down ? 34 : 14), X = (v) => P + ((v - a) / (b - a)) * (W - 2 * P);
    const E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const ns = +f.nsize || 17;
    let g = `<line x1="${P - 4}" y1="${Y}" x2="${W - 4}" y2="${Y}" stroke="${ink}" stroke-width="1.6"/>`;
    g += `<path d="M${W - 2} ${Y} l-13 -4.5 l3.5 4.5 l-3.5 4.5 Z" fill="${ink}"/>`;
    (f.ticks || []).forEach((v) => { const x = X(+v).toFixed(1); g += `<line x1="${x}" y1="${Y - 5}" x2="${x}" y2="${Y + 5}" stroke="${ink}" stroke-width="1.4"/>`; });
    nums.forEach((n) => { if (!Array.isArray(n)) return; g += `<text x="${X(+n[0]).toFixed(1)}" y="${Y + 19}" font-family="Times New Roman,Times,serif" font-size="${ns}" fill="${ink}" text-anchor="middle" dominant-baseline="middle">${E(n[1])}</text>`; });
    pts.forEach((p) => {
      if (!p || p.x == null) return; const x = X(+p.x);
      g += `<circle cx="${x.toFixed(1)}" cy="${Y}" r="3.3" fill="${ink}"/>`;
      if (p.t != null && p.t !== "") g += `<text x="${x.toFixed(1)}" y="${p.pos == "up" ? Y - 16 : Y + 19}" font-family="Times New Roman,Times,serif" font-style="italic" font-size="17" fill="${ink}" text-anchor="middle" dominant-baseline="middle">${E(p.t)}</text>`;
    });
    return svgWrap(W, H, g);
  },
});

})();
(function(){
// №10 ОГЭ: диаграмма Эйлера и дерево случайного опыта.
// euler: {type:"euler", vals:{a,ab,b,o}, dots:{a:[...],ab:[...],b:[...],o:[...]}}
//   vals — подписи в областях (только A, пересечение, только B, вне A и B); dots — точки-исходы
//   по областям: элемент массива — подпись у точки ("" — без подписи). Точки расставляются по слотам.
// tree: {type:"tree", root:"S", l1:[["A","0,25"],["~A","0,75"]], l2:[[["B","0,4"],["~B","0,6"]],[["B","0,2"],["~B","0,8"]]]}
//   "~X" — X с чертой (противоположное событие).
window.FIGX = Object.assign(window.FIGX || {}, {
  euler(f) {
    const ink = "#111", E = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const W = 343, H = 170, ox = 4, oy = 6, rx = 85, ry = 65, cA = [128, 85], cB = [214, 85];
    const X = (x) => (ox + x).toFixed(1), Y = (y) => (oy + y).toFixed(1);
    const num = (x, y, t, anchor) => `<text x="${X(x)}" y="${Y(y)}" font-family="Times New Roman,Times,serif" font-size="16" fill="${ink}" text-anchor="${anchor || "middle"}" dominant-baseline="middle">${E(t)}</text>`;
    const it = (x, y, t) => `<text x="${X(x)}" y="${Y(y)}" font-family="Times New Roman,Times,serif" font-style="italic" font-size="17" fill="${ink}" text-anchor="middle" dominant-baseline="middle">${E(t)}</text>`;
    const id = "eu" + Math.random().toString(36).slice(2, 8);
    const el = (c, fill, extra) => `<ellipse cx="${X(c[0])}" cy="${Y(c[1])}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra || ""}/>`;
    let g = `<defs><clipPath id="${id}">${el(cA, "#000")}</clipPath></defs>`;
    g += `<rect x="${X(0)}" y="${Y(0)}" width="${W}" height="${H}" fill="#fff" stroke="${ink}" stroke-width="1.5"/>`;
    g += el(cA, "#6f6f6f") + el(cB, "#c8c8c8") + el(cB, "#a0a0a0", `clip-path="url(#${id})"`);
    g += el(cA, "none", `stroke="${ink}" stroke-width="1.4"`) + el(cB, "none", `stroke="${ink}" stroke-width="1.4"`);
    g += it(29, 85, f.A || "A") + it(cB[0] + rx + 15, 85, f.B || "B");
    const v = f.vals || {};
    if (v.a != null) g += num(86, 85, v.a); if (v.ab != null) g += num(171, 85, v.ab);
    if (v.b != null) g += num(257, 85, v.b); if (v.o != null) g += num(57, 20, v.o);
    // слоты для точек [x, y, сторона подписи: -1 вверх-вправо, 1 вниз-вправо]
    const S = {
      a: [[100, 44, -1], [71, 98, 1], [62, 66, 1], [110, 112, 1], [90, 72, -1], [130, 30, -1]],
      ab: [[157, 107, -1], [171, 50, 1], [190, 82, 1], [160, 78, -1], [175, 125, -1]],
      b: [[228, 62, 1], [242, 120, -1], [262, 40, 1], [272, 92, -1], [290, 65, 1], [225, 92, 1]],
      o: [[290, 14, 0], [250, 158, 0], [200, 160, 0], [20, 150, 0], [30, 20, 0], [120, 160, 0]],
    };
    const d = f.dots || {};
    ["a", "ab", "b", "o"].forEach((k) => (d[k] || []).forEach((t, i) => {
      const s = S[k][i % S[k].length]; g += `<circle cx="${X(s[0])}" cy="${Y(s[1])}" r="5.2" fill="${ink}"/>`;
      if (t != null && t !== "") g += num(s[0] + 7, s[1] + (s[2] ? s[2] * 10 : 0), t, "start");
    }));
    return svgWrap(W + ox + 4, H + oy * 2, g);
  },
  tree(f) {
    const ink = "#111", E = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const lab = (x, y, t) => { const bar = String(t).startsWith("~"), s = bar ? String(t).slice(1) : String(t), w = 11 * s.length;
      let r = `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman,Times,serif" font-style="italic" font-size="18" fill="${ink}" text-anchor="middle" dominant-baseline="middle">${E(s)}</text>`;
      if (bar) r += `<line x1="${(x - w / 2 + 1).toFixed(1)}" y1="${(y - 10).toFixed(1)}" x2="${(x + w / 2 + 1).toFixed(1)}" y2="${(y - 10).toFixed(1)}" stroke="${ink}" stroke-width="1.1"/>`;
      return r; };
    const num = (x, y, t, a) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman,Times,serif" font-size="17" fill="${ink}" text-anchor="${a}" dominant-baseline="middle">${E(t)}</text>`;
    const S = [200, 34], L1 = [[93, 143], [307, 143]], L2 = [[[39, 249], [147, 249]], [[254, 249], [362, 249]]];
    const edge = (p, q) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${ink}" stroke-width="1.5"/>`;
    const dot = (p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="${ink}"/>`;
    let g = "";
    const l1 = f.l1 || [], l2 = f.l2 || [];
    L1.forEach((p, i) => { g += edge(S, p); (L2[i] || []).forEach((q) => { g += edge(p, q); }); });
    g += dot(S) + lab(S[0], S[1] - 15, f.root || "S");
    L1.forEach((p, i) => {
      g += dot(p); const n = l1[i] || [];
      g += lab(p[0] + (i ? 13 : -13), p[1] - 12, n[0] || "");
      const m = [(S[0] + p[0]) / 2, (S[1] + p[1]) / 2];
      if (n[1] != null) g += num(m[0] + (i ? 16 : -16), m[1] - 12, n[1], i ? "start" : "end");
      (L2[i] || []).forEach((q, j) => {
        const c = (l2[i] || [])[j] || []; g += dot(q) + lab(q[0], q[1] + 17, c[0] || "");
        const mm = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (c[1] != null) g += num(mm[0] + (j ? 10 : -10), mm[1] - 6, c[1], j ? "start" : "end");
      });
    });
    return svgWrap(400, 280, g);
  },
});

})();
(function(){
// №13 ОГЭ: решение неравенства на числовой прямой (схематично, как у ФИПИ).
// fig = {type:"ineq", pts:[{t:"-5", open:true}, ...], hatch:[0,1,0], w, none}
//   pts — граничные точки слева направо (1 точка — в середине оси, 2 — на 1/4 и 3/4);
//     t — подпись: "-5", "-1,1", дробь "-6/7"; open:true — выколотая точка, иначе закрашенная;
//   hatch — для каждого из промежутков (слева от первой точки, между, справа) 1 — штриховка;
//   none:true — вместо оси текст «нет решений»; w — ширина (по умолчанию 270); x — подпись оси (по умолч. "x").
// Варианты ответа 1)–4): массив таких рисунков с label "1)" … "4)".
window.FIGX = Object.assign(window.FIGX || {}, {
  ineq(f) {
    const ink = "#111", W = +f.w || 270, E = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const Y = 22, H = 62, L = 6, R = W - 22;
    if (f.none) return svgWrap(W, H, `<text x="${L}" y="${Y}" font-family="Times New Roman,Times,serif" font-size="17" fill="${ink}" dominant-baseline="middle">нет решений</text>`);
    const pts = Array.isArray(f.pts) ? f.pts : [], n = pts.length;
    const pos = n == 1 ? [0.5] : n == 2 ? [0.25, 0.75] : pts.map((_, i) => (i + 1) / (n + 1));
    const X = (u) => L + u * (R - 12 - L);
    const xs = pos.map(X), bnd = [L, ...xs, R - 8];
    let g = "";
    // штриховка: короткие наклонные штрихи над осью
    (f.hatch || []).forEach((h, i) => {
      if (!h || bnd[i + 1] == null) return; const a = bnd[i] + (i ? 2 : 0), b = bnd[i + 1] - (i < n ? 2 : 0);
      for (let x = a; x + 5 <= b; x += 5) g += `<line x1="${x.toFixed(1)}" y1="${Y - 1}" x2="${(x + 5).toFixed(1)}" y2="${Y - 7}" stroke="${ink}" stroke-width="1"/>`;
    });
    g += `<line x1="${L}" y1="${Y}" x2="${R}" y2="${Y}" stroke="${ink}" stroke-width="1.4"/>`;
    g += `<path d="M${R + 2} ${Y} l-13 -4.5 l3.5 4.5 l-3.5 4.5 Z" fill="${ink}"/>`;
    g += `<text x="${R + 6}" y="${Y}" font-family="Times New Roman,Times,serif" font-style="italic" font-size="17" fill="${ink}" dominant-baseline="middle">${E(f.x || "x")}</text>`;
    const T = (x, y, t, sz) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman,Times,serif" font-size="${sz || 16}" fill="${ink}" text-anchor="middle" dominant-baseline="middle">${E(t)}</text>`;
    pts.forEach((p, i) => {
      const x = xs[i];
      g += `<circle cx="${x.toFixed(1)}" cy="${Y}" r="3.2" fill="${p.open ? "#fff" : ink}" stroke="${ink}" stroke-width="1.3"/>`;
      let t = String(p.t ?? "").replace(/-/g, "−").replace(/\./g, ",");
      const m = t.match(/^(−?)(\d+)\/(\d+)$/);
      if (m) {
        const cx = x + (m[1] ? 5 : 0);
        if (m[1]) g += T(cx - 13, Y + 25, "−");
        g += T(cx, Y + 17, m[2], 14) + `<line x1="${(cx - 6).toFixed(1)}" y1="${Y + 25}" x2="${(cx + 6).toFixed(1)}" y2="${Y + 25}" stroke="${ink}" stroke-width="1"/>` + T(cx, Y + 34, m[3], 14);
      } else g += T(x, Y + 20, t);
    });
    return svgWrap(W, H, g);
  },
});

})();
