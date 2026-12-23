/* v102: рисунки к заданиям ФИПИ ЕГЭ база (свои): chart (№3), tables (№6), chart7/fgraph7 (№7), cmap (№9), scene (№10) */
(function(){
// №3 базы: диаграммы/графики в стиле ФИПИ.
// fig = {type:"chart", x:{min,max,step,minor,cat:[подписи категорий] | labels:[[x,"текст"],...], sub:[[x,"текст"],...], sep:[x,...]},
//        y:{min,max,step,minor,dec}, line:{pts:[[x,y],...], dots:true, smooth:false}, bars:[[x,v],...], bw, w, h}
//  cat — категориальная ось (точки/столбцы в позициях 0..n-1, подписи под осью); labels — подписи на числовой оси;
//  sub — вторая строка подписей (дни недели); sep — сплошные вертикальные разделители; minor — пунктирная сетка;
//  smooth — сглаженная кривая (без точек); dec — число знаков у подписей оси y.
window.FIGX = Object.assign(window.FIGX || {}, {
  chart(f) {
    const ink = "#111", grid = "#8a8a8a", E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const X = f.x || {}, Y = f.y || {}, cat = Array.isArray(X.cat) ? X.cat : null;
    const x0 = cat ? (f.bars ? -0.5 : 0) : +X.min, x1 = cat ? (f.bars ? cat.length - 0.5 : cat.length - 1) : +X.max;
    const y0 = +Y.min, y1 = +Y.max;
    const nf = (v, d) => { let s = (+v).toFixed(d ?? (Y.dec || 0)); let [a, b] = s.split("."); const neg = a[0] == "-"; if (neg) a = a.slice(1); if (a.length > 4) a = a.replace(/\B(?=(\d{3})+(?!\d))/g, " "); return (neg ? "-" : "") + a + (b ? "," + b : ""); };
    const ylab = []; for (let v = y0; v <= y1 + 1e-9; v += +Y.step) ylab.push(nf(Math.round(v * 1e6) / 1e6));
    const lw = Math.max(...ylab.map((s) => s.length)) * 9 + 14;
    const W = +f.w || 520, H = +f.h || 280, L = lw, R = 16, T = 14, B = X.sub ? 52 : 30;
    const PX = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R), PY = (y) => T + ((y1 - y) / (y1 - y0)) * (H - T - B);
    let g = "";
    const txt = (x, y, s, a = "middle", sz = 15) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman,Times,serif" font-size="${sz}" fill="${ink}" text-anchor="${a}" dominant-baseline="middle">${E(s)}</text>`;
    // сетка
    if (Y.minor) for (let v = y0; v <= y1 + 1e-9; v += +Y.minor) { const isMajor = Math.abs((v - y0) / Y.step - Math.round((v - y0) / Y.step)) < 1e-6; if (!isMajor) g += `<line x1="${L}" y1="${PY(v).toFixed(1)}" x2="${W - R}" y2="${PY(v).toFixed(1)}" stroke="${grid}" stroke-width="0.8" stroke-dasharray="5 4"/>`; }
    for (let v = y0; v <= y1 + 1e-9; v += +Y.step) g += `<line x1="${L}" y1="${PY(v).toFixed(1)}" x2="${W - R}" y2="${PY(v).toFixed(1)}" stroke="${grid}" stroke-width="1"/>`;
    const vx = [];
    if (cat && !f.bars) cat.forEach((_, i) => vx.push(i));
    else if (!cat && X.step) for (let v = x0; v <= x1 + 1e-9; v += +X.step) vx.push(v);
    vx.forEach((v) => (g += `<line x1="${PX(v).toFixed(1)}" y1="${T}" x2="${PX(v).toFixed(1)}" y2="${PY(y0).toFixed(1)}" stroke="${grid}" stroke-width="1"/>`));
    if (!cat && X.minor) for (let v = x0; v <= x1 + 1e-9; v += +X.minor) if (!vx.some((u) => Math.abs(u - v) < 1e-9)) g += `<line x1="${PX(v).toFixed(1)}" y1="${T}" x2="${PX(v).toFixed(1)}" y2="${PY(y0).toFixed(1)}" stroke="${grid}" stroke-width="0.8" stroke-dasharray="5 4"/>`;
    (X.sep || []).forEach((v) => (g += `<line x1="${PX(v).toFixed(1)}" y1="${T}" x2="${PX(v).toFixed(1)}" y2="${PY(y0) + (X.sub ? 40 : 0)}" stroke="${ink}" stroke-width="1.3"/>`));
    // столбцы
    const zy = PY(Math.max(y0, Math.min(y1, 0)));
    if (f.bars) { const bw = (W - L - R) / (cat ? cat.length : 1) * (f.bw || 0.74); f.bars.forEach(([x, v]) => { const a = PY(v), top = Math.min(a, zy), hh = Math.abs(a - zy); g += `<rect x="${(PX(x) - bw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" fill="#e6e6e6" stroke="${ink}" stroke-width="1.2"/>`; }); }
    // оси
    g += `<line x1="${L}" y1="${T - 4}" x2="${L}" y2="${PY(y0).toFixed(1)}" stroke="${ink}" stroke-width="1.6"/>`;
    g += `<line x1="${L}" y1="${PY(y0).toFixed(1)}" x2="${W - R}" y2="${PY(y0).toFixed(1)}" stroke="${ink}" stroke-width="1.6"/>`;
    if (f.bars && y0 < 0) g += `<line x1="${L}" y1="${zy.toFixed(1)}" x2="${W - R}" y2="${zy.toFixed(1)}" stroke="${ink}" stroke-width="1.3"/>`;
    ylab.forEach((s, i) => (g += txt(L - 6, PY(y0 + i * Y.step), s, "end")));
    if (cat) cat.forEach((s, i) => (g += txt(PX(i), PY(y0) + 15, s, "middle", cat.length > 20 ? 12.5 : 15)));
    (X.labels || []).forEach(([v, s]) => (g += txt(PX(v), PY(y0) + 15, s)));
    (X.sub || []).forEach(([v, s]) => (g += txt(PX(v), PY(y0) + 36, s)));
    // линия
    if (f.line) {
      const P = f.line.pts.map(([x, y]) => [PX(x), PY(y)]);
      let d = "M" + P[0][0].toFixed(1) + " " + P[0][1].toFixed(1);
      if (f.line.smooth) for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2; const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]; d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`; }
      else P.slice(1).forEach((p) => (d += ` L${p[0].toFixed(1)} ${p[1].toFixed(1)}`));
      g += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`;
      if (f.line.dots !== false && !f.line.smooth) P.forEach((p) => (g += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4" fill="${ink}"/>`));
    }
    return svgWrap(W, H, g);
  },
});

})();
(function(){
// №6 базы: несколько таблиц одна под другой (с необязательной подписью над каждой)
window.FIGX = Object.assign(window.FIGX || {}, {
  tables(f) {
    const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    return (f.tabs || []).map((t) => {
      const R = (t.rows || []).filter(Array.isArray); if (!R.length) return "";
      return `<div style="overflow-x:auto;margin:10px 0">${t.caption ? `<div style="font-family:'Times New Roman',Times,serif;font-size:17px;color:#111;margin:0 0 4px">${E(t.caption)}</div>` : ""}<table style="border-collapse:collapse;background:#fff;color:#111;font-family:'Times New Roman',Times,serif;font-size:18px">${R.map((r) => `<tr>${r.map((c, j) => `<td style="border:1px solid #111;padding:6px 14px;text-align:center;min-width:44px;${j == 0 ? "background:#f1f1f1;" : ""}">${E(c)}</td>`).join("")}</tr>`).join("")}</table></div>`;
    }).join("");
  },
});

})();
(function(){
/* figx_7: рисунки к №7 ЕГЭ (база).
   chart7 — график/диаграмма с осями в своих единицах:
     {type:"chart7", x:[x0,x1], y:[y0,y1], w, h,
      xt:[[x,"подпись"],...]   подписи под осью x,  xs:[[x,"подпись"],...] второй ряд подписей (даты, сезоны),
      yt:[[y,"подпись"],...]   подписи слева,
      vg:[x...], hg:[y...]     сплошные линии сетки,  vd:[x...], hd:[y...] штриховые линии сетки,
      bd:[x...]                жирные штриховые границы периодов,
      ser:[{p:[[x,y],...], dash:false, dots:true}],  leg:[{dash:false,t:"мальчики"}]}
   fgraph7 — график функции:
     {type:"fgraph7", x:[x0,x1], y:[y0,y1], grid:true, one:true (подписи 1 на осях), zero:true,
      cur:[[[x,y],...],...] кривые (ломаные по точкам), ln:[[x1,y1,x2,y2,dash]] отрезки (касательные, пунктиры),
      dot:[[x,y,open]] точки,  mk:[[x,"a",dy]] точки-метки на оси Ox с подписью под (dy<0) или над (dy>0) осью,
      tx:[[x,y,"текст",anchor]] подписи (Times курсив),  u: размер клетки в px (по умолчанию 26; в ряду — 18)} */
(function () {
  "use strict";
  const ink = "#111", grid = "#b9b9b9", r1 = (v) => Math.round(v * 10) / 10;
  const E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wrap = (w, h, g) => `<svg viewBox="0 0 ${r1(w)} ${r1(h)}" width="${r1(w)}" style="max-width:100%;height:auto;background:#fff;border-radius:6px;display:block;margin:8px 0" role="img" aria-label="Рисунок к заданию">${g}</svg>`;
  const T = (x, y, t, a, sz, it) => {
    const m = String(t).match(/^([A-Za-z])_?(\d+)$/);
    const body = m ? `${E(m[1])}<tspan baseline-shift="sub" font-size="${Math.round((sz || 15) * 0.7)}">${m[2]}</tspan>` : E(t);
    return `<text x="${r1(x)}" y="${r1(y)}" font-family="Times New Roman,Times,serif"${it ? ' font-style="italic"' : ""} font-size="${sz || 15}" fill="${ink}" text-anchor="${a || "middle"}" dominant-baseline="middle">${body}</text>`;
  };
  function chart7(f) {
    const [x0, x1] = f.x, [y0, y1] = f.y, W = +f.w || 560;
    const yl = Math.max(...(f.yt || []).map((t) => String(t[1]).length), 2);
    const L = 10 + yl * 8, R = 16, TP = 12, B = 26 + ((f.xs && f.xs.length) ? 20 : 0) + ((f.leg && f.leg.length) ? 22 * f.leg.length : 0);
    const H = (+f.h || 220) + B;
    const X = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R), Y = (y) => TP + ((y1 - y) / (y1 - y0)) * (H - TP - B);
    const yb = Y(y0); let g = "";
    const vl = (x, d, sw, c) => `<line x1="${r1(X(x))}" y1="${r1(Y(y1))}" x2="${r1(X(x))}" y2="${r1(yb)}" stroke="${c || grid}" stroke-width="${sw || 1}"${d ? ` stroke-dasharray="${d}"` : ""}/>`;
    const hl = (y, d) => `<line x1="${r1(X(x0))}" y1="${r1(Y(y))}" x2="${r1(X(x1))}" y2="${r1(Y(y))}" stroke="${grid}" stroke-width="1"${d ? ` stroke-dasharray="${d}"` : ""}/>`;
    (f.vd || []).forEach((x) => (g += vl(x, "5 4")));
    (f.hd || []).forEach((y) => (g += hl(y, "5 4")));
    (f.vg || []).forEach((x) => (g += vl(x)));
    (f.hg || []).forEach((y) => (g += hl(y)));
    (f.bd || []).forEach((x) => (g += vl(x, "9 6", 2, ink)));
    g += `<line x1="${r1(X(x0))}" y1="${r1(yb)}" x2="${r1(X(x1))}" y2="${r1(yb)}" stroke="${ink}" stroke-width="1.5"/>`;
    g += `<line x1="${r1(X(x0))}" y1="${r1(yb)}" x2="${r1(X(x0))}" y2="${r1(Y(y1))}" stroke="${ink}" stroke-width="1.5"/>`;
    (f.xt || []).forEach((t) => { g += `<line x1="${r1(X(t[0]))}" y1="${r1(yb)}" x2="${r1(X(t[0]))}" y2="${r1(yb + 4)}" stroke="${ink}"/>` + T(X(t[0]), yb + 15, t[1], "middle", 14); });
    (f.xs || []).forEach((t) => (g += T(X(t[0]), yb + 34, t[1], "middle", 14)));
    (f.yt || []).forEach((t) => { g += `<line x1="${r1(X(x0) - 4)}" y1="${r1(Y(t[0]))}" x2="${r1(X(x0))}" y2="${r1(Y(t[0]))}" stroke="${ink}"/>` + T(X(x0) - 7, Y(t[0]), t[1], "end", 14); });
    (f.ser || []).forEach((s) => {
      g += `<polyline points="${s.p.map((p) => r1(X(p[0])) + "," + r1(Y(p[1]))).join(" ")}" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"${s.dash ? ' stroke-dasharray="5 4"' : ""}/>`;
      if (s.dots) s.p.forEach((p) => (g += `<circle cx="${r1(X(p[0]))}" cy="${r1(Y(p[1]))}" r="2.8" fill="${ink}"/>`));
    });
    (f.leg || []).forEach((l, i) => { const yy = H - 12 - 22 * (f.leg.length - 1 - i); g += `<line x1="${L}" y1="${yy}" x2="${L + 40}" y2="${yy}" stroke="${ink}" stroke-width="1.8"${l.dash ? ' stroke-dasharray="5 4"' : ""}/>` + T(L + 48, yy, l.t, "start", 14); });
    return wrap(W, H, g);
  }
  function fgraph7(f) {
    const [x0, x1] = f.x, [y0, y1] = f.y, u = +f.u || (f._small ? 19 : 30), P = 18;
    const W = (x1 - x0) * u + 2 * P, H = (y1 - y0) * u + 2 * P, X = (x) => P + (x - x0) * u, Y = (y) => P + (y1 - y) * u;
    let g = "";
    if (f.grid !== false) {
      for (let x = Math.ceil(x0); x <= x1; x++) g += `<line x1="${X(x)}" y1="${Y(y0)}" x2="${X(x)}" y2="${Y(y1)}" stroke="${grid}" stroke-width="1"/>`;
      for (let y = Math.ceil(y0); y <= y1; y++) g += `<line x1="${X(x0)}" y1="${Y(y)}" x2="${X(x1)}" y2="${Y(y)}" stroke="${grid}" stroke-width="1"/>`;
    }
    const ax = 0 >= y0 && 0 <= y1, ay = 0 >= x0 && 0 <= x1, ext = f.grid === false ? 6 : 10;
    if (ax) g += `<line x1="${X(x0)}" y1="${Y(0)}" x2="${X(x1) + ext}" y2="${Y(0)}" stroke="${ink}" stroke-width="1.5"/><path d="M${X(x1) + ext + 2} ${Y(0)} l-10 -4 l2.5 4 l-2.5 4z" fill="${ink}"/>` + T(X(x1) + 4, Y(0) + 13, "x", "middle", 15, 1);
    if (ay) g += `<line x1="${X(0)}" y1="${Y(y0)}" x2="${X(0)}" y2="${Y(y1) - ext}" stroke="${ink}" stroke-width="1.5"/><path d="M${X(0)} ${Y(y1) - ext - 2} l-4 10 l4 -2.5 l4 2.5z" fill="${ink}"/>` + T(X(0) + 11, Y(y1) - 2, "y", "middle", 15, 1);
    if (ax && ay && f.zero !== false) g += T(X(0) - 8, Y(0) + 12, "0", "middle", 14);
    if (ax && ay && f.one) { g += T(X(1), Y(0) + 12, "1", "middle", 14) + T(X(0) - 8, Y(1), "1", "middle", 14); }
    const cid = "c7" + Math.random().toString(36).slice(2, 8);
    g += `<defs><clipPath id="${cid}"><rect x="${X(x0) - 1}" y="${Y(y1) - 1}" width="${(x1 - x0) * u + 2}" height="${(y1 - y0) * u + 2}"/></clipPath></defs><g clip-path="url(#${cid})">`;
    (f.ln || []).forEach((l) => (g += `<line x1="${r1(X(l[0]))}" y1="${r1(Y(l[1]))}" x2="${r1(X(l[2]))}" y2="${r1(Y(l[3]))}" stroke="${ink}" stroke-width="${l[4] ? 1 : 1.2}"${l[4] ? ' stroke-dasharray="4 3"' : ""}/>`));
    (f.cur || []).forEach((c) => (g += `<polyline points="${c.map((p) => r1(X(p[0])) + "," + r1(Y(p[1]))).join(" ")}" fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`));
    g += "</g>";
    (f.mk || []).forEach((m) => { g += `<circle cx="${r1(X(m[0]))}" cy="${r1(Y(0))}" r="2.6" fill="${ink}"/>` + T(X(m[0]), Y(0) + (m[2] > 0 ? -13 : 14), m[1], "middle", 16, 1); });
    (f.dot || []).forEach((d) => (g += `<circle cx="${r1(X(d[0]))}" cy="${r1(Y(d[1]))}" r="${d[2] ? 3 : 2.8}" fill="${d[2] ? "#fff" : ink}" stroke="${ink}" stroke-width="1.2"/>`));
    (f.tx || []).forEach((t) => (g += T(X(t[0]), Y(t[1]), t[2], t[3] || "middle", 16, 1)));
    return wrap(W, H, g);
  }
  window.FIGX = Object.assign(window.FIGX || {}, { chart7, fgraph7 });
})();

})();
(function(){
/* figx_9: ЕГЭ база №9 — клетчатая бумага / план местности с заливками.
   cmap: {type:"cmap", w, h, cell?:26,
     shapes:[{p:[[x,y],...], fill:"#9a9a9a"|"none", stroke:"#111"|"none", sw:2, holes:[[[x,y],...]]}],  // holes — вырезы (острова)
     lines:[{p:[[x,y],...], stroke:"#bbb", sw:3}],
     ellipses:[{c:[x,y], rx, ry, fill, stroke, sw}],
     rings:[{c:[x,y], r1, r2, fill}],           // кольцо между окружностями r1<r2 (заштрихованная фигура)
     circles:[{c:[x,y], r}],
     texts:[{x, y, t, size:13, it:true, bold:false}],
     scale:{x, y, len:1, t:"1 км"} }
   Координаты — в клетках, y вверх, (0,0) — левый нижний угол сетки. */
window.FIGX = Object.assign(window.FIGX || {}, {
  cmap(f) {
    const w = f.w || 10, h = f.h || 8, c = f.cell || (Math.max(w, h) > 11 ? 22 : 26), P = 8, ink = "#111";
    const X = (x) => +(P + x * c).toFixed(1), Y = (y) => +(P + (h - y) * c).toFixed(1);
    const E = (s) => String(s ?? "").replace(/[&<>"]/g, (q) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[q]));
    const path = (pl) => "M" + pl.map((p) => X(p[0]) + " " + Y(p[1])).join("L") + "Z";
    const id = "cm" + Math.random().toString(36).slice(2, 8);
    let g = `<defs><clipPath id="${id}"><rect x="${X(0)}" y="${Y(h)}" width="${w * c}" height="${h * c}"/></clipPath></defs><g clip-path="url(#${id})">`;
    for (let x = 0; x <= w; x++) g += `<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(h)}" stroke="#c9c9c9" stroke-width="1"/>`;
    for (let y = 0; y <= h; y++) g += `<line x1="${X(0)}" y1="${Y(y)}" x2="${X(w)}" y2="${Y(y)}" stroke="#c9c9c9" stroke-width="1"/>`;
    (f.lines || []).forEach((l) => { g += `<polyline points="${l.p.map((p) => X(p[0]) + "," + Y(p[1])).join(" ")}" fill="none" stroke="${l.stroke || "#bbb"}" stroke-width="${l.sw || 3}" stroke-linejoin="round" stroke-linecap="round"/>`; });
    (f.shapes || []).forEach((s) => { const d = path(s.p) + (s.holes || []).map(path).join("");
      g += `<path d="${d}" fill="${s.fill || "none"}" fill-rule="evenodd" fill-opacity="${s.op ?? 1}" stroke="${s.stroke || "none"}" stroke-width="${s.sw || 2}" stroke-linejoin="round"/>`; });
    (f.ellipses || []).forEach((e) => { g += `<ellipse cx="${X(e.c[0])}" cy="${Y(e.c[1])}" rx="${e.rx * c}" ry="${e.ry * c}" fill="${e.fill || "none"}" stroke="${e.stroke || "none"}" stroke-width="${e.sw || 2}"/>`; });
    (f.rings || []).forEach((r) => { const cx = X(r.c[0]), cy = Y(r.c[1]), a = r.r1 * c, b = r.r2 * c;
      g += `<path d="M${cx - b} ${cy}a${b} ${b} 0 1 0 ${2 * b} 0a${b} ${b} 0 1 0 ${-2 * b} 0ZM${cx - a} ${cy}a${a} ${a} 0 1 0 ${2 * a} 0a${a} ${a} 0 1 0 ${-2 * a} 0Z" fill="${r.fill || "#d9d9d9"}" fill-rule="evenodd" stroke="none"/>`; });
    // сетка видна сквозь заливку кольца (как на рисунке ФИПИ)
    if ((f.rings || []).length) { for (let x = 0; x <= w; x++) g += `<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(h)}" stroke="#aaa" stroke-width="1"/>`;
      for (let y = 0; y <= h; y++) g += `<line x1="${X(0)}" y1="${Y(y)}" x2="${X(w)}" y2="${Y(y)}" stroke="#aaa" stroke-width="1"/>`; }
    (f.circles || []).forEach((q) => { g += `<circle cx="${X(q.c[0])}" cy="${Y(q.c[1])}" r="${q.r * c}" fill="none" stroke="${ink}" stroke-width="2"/>`; });
    g += "</g>";
    (f.texts || []).forEach((t) => { g += `<text x="${X(t.x)}" y="${Y(t.y)}" font-size="${t.size || 13}" font-family="${t.it ? "Times New Roman,Times,serif" : "Arial,Helvetica,sans-serif"}"${t.it ? ' font-style="italic"' : ""}${t.bold ? ' font-weight="700"' : ""} text-anchor="middle" dominant-baseline="middle" fill="${ink}" paint-order="stroke" stroke="#fff" stroke-width="${t.halo ?? 3}">${E(t.t)}</text>`; });
    if (f.scale) { const s = f.scale, x1 = X(s.x), x2 = X(s.x + (s.len || 1)), y = Y(s.y);
      g += `<rect x="${x1 - 3}" y="${y - 9}" width="${x2 - x1 + 6}" height="18" fill="#fff"/><line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${ink}" stroke-width="1.5"/><line x1="${x1}" y1="${y - 4}" x2="${x1}" y2="${y + 4}" stroke="${ink}" stroke-width="1.5"/><line x1="${x2}" y1="${y - 4}" x2="${x2}" y2="${y + 4}" stroke="${ink}" stroke-width="1.5"/><text x="${(x1 + x2) / 2}" y="${y - 5}" font-size="11" font-family="Arial,Helvetica,sans-serif" text-anchor="middle" dominant-baseline="auto" fill="${ink}" paint-order="stroke" stroke="#fff" stroke-width="3">${E(s.t)}</text>`; }
    return svgWrap(w * c + 2 * P, h * c + 2 * P, g);
  },
});

})();
(function(){
/* figx_10: ЕГЭ база №10 (практическая планиметрия) — схематичные сцены в масштабе.
   scene: {type:"scene", W:340, H:230, els:[...]}  (не items — это ключ составных рисунков в lib.js)  — мировые координаты, y вверх, единый масштаб по x и y.
   els (поле k):
     l     {p:[[x,y],...], w:1.7, dash, col}                 — ломаная
     poly  {p:[...], fill:"none", stroke:"#111", w:1.7, dash}  — многоугольник
     c     {c:[x,y], r, fill, stroke, w, dash}                 — окружность (r в мировых единицах)
     dot   {c:[x,y], r:4}                                      — точка (r в px)
     t     {at:[x,y], t, dx, dy, size:15, it, a:"middle", rot, bold}  — подпись (dx, dy в px, dy вниз)
     dim   {a:[x,y], b:[x,y], t, off:14, it}                   — размер со стрелками, вынесен на off px влево от направления a→b
     arr   {a, b, w}                                           — стрелка a→b
     hatch {a, b, side:1, n}                                    — штриховка стены/земли (side: с какой стороны от a→b штрихи, 1 — слева)
     man   {at:[x,y], h}                                        — человечек ростом h
   Подписи — Times New Roman 15–16px. */
window.FIGX = Object.assign(window.FIGX || {}, {
  scene(f) {
    const ink = "#111", IT = (s) => `font-family="Times New Roman,Times,serif"`;
    const E = (s) => String(s ?? "").replace(/[&<>"]/g, (q) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[q]));
    const sub = (t) => { const m = String(t).match(/^([A-Za-z])_?(\d)$/); return m ? `${E(m[1])}<tspan baseline-shift="sub" font-size="11">${m[2]}</tspan>` : E(t); };
    const items = f.els || [], pts = [];
    items.forEach((o) => {
      if (o.p) pts.push(...o.p); if (Array.isArray(o.a)) pts.push(o.a); if (Array.isArray(o.b)) pts.push(o.b); if (o.at && o.k !== "t") pts.push(o.at);
      if (o.k === "c") pts.push([o.c[0] - o.r, o.c[1] - o.r], [o.c[0] + o.r, o.c[1] + o.r]); else if (o.c) pts.push(o.c);
      if (o.k === "man") pts.push([o.at[0], o.at[1] + o.h]);
    });
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const MW = f.W || 340, MH = f.H || 230, PL = f.pad ?? 50;
    const k = Math.min(MW / Math.max(x1 - x0, 1e-6), MH / Math.max(y1 - y0, 1e-6));
    const X = (x) => PL + (x - x0) * k, Y = (y) => PL + (y1 - y) * k, r1 = (v) => Math.round(v * 10) / 10;
    const P = (p) => r1(X(p[0])) + "," + r1(Y(p[1]));
    const head = (xa, ya, xb, yb, s = 8) => { const d = Math.hypot(xb - xa, yb - ya) || 1, ex = (xb - xa) / d, ey = (yb - ya) / d;
      return `<path d="M${r1(xb)} ${r1(yb)}L${r1(xb - ex * s - ey * s * 0.38)} ${r1(yb - ey * s + ex * s * 0.38)}L${r1(xb - ex * s + ey * s * 0.38)} ${r1(yb - ey * s - ex * s * 0.38)}Z" fill="${ink}"/>`; };
    const txt = (x, y, t, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" ${IT()}${o.it ? ' font-style="italic"' : ""}${o.bold ? ' font-weight="700"' : ""} font-size="${o.size || 15}" text-anchor="${o.anchor || (typeof o.a === "string" ? o.a : "middle")}" dominant-baseline="middle" fill="${ink}"${o.rot ? ` transform="rotate(${o.rot} ${r1(x)} ${r1(y)})"` : ""}>${sub(t)}</text>`;
    let g = "";
    items.forEach((o) => {
      const sw = o.w || 1.7, dash = o.dash ? ` stroke-dasharray="${o.dash === true ? "5 4" : o.dash}"` : "";
      if (o.k === "l") g += `<polyline points="${o.p.map(P).join(" ")}" fill="none" stroke="${o.col || ink}" stroke-width="${sw}"${dash} stroke-linejoin="round" stroke-linecap="round"/>`;
      else if (o.k === "poly") g += `<polygon points="${o.p.map(P).join(" ")}" fill="${o.fill || "none"}" stroke="${o.stroke || ink}" stroke-width="${sw}"${dash} stroke-linejoin="round"/>`;
      else if (o.k === "c") g += `<circle cx="${r1(X(o.c[0]))}" cy="${r1(Y(o.c[1]))}" r="${r1(o.r * k)}" fill="${o.fill || "none"}" stroke="${o.stroke || ink}" stroke-width="${sw}"${dash}/>`;
      else if (o.k === "dot") g += `<circle cx="${r1(X(o.c[0]))}" cy="${r1(Y(o.c[1]))}" r="${o.r || 4}" fill="${ink}"/>`;
      else if (o.k === "t") g += txt(X(o.at[0]) + (o.dx || 0), Y(o.at[1]) + (o.dy || 0), o.t, o);
      else if (o.k === "arr") { const a = [X(o.a[0]), Y(o.a[1])], b = [X(o.b[0]), Y(o.b[1])]; g += `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" stroke="${ink}" stroke-width="${o.w || 1.3}"/>` + head(...a, ...b); }
      else if (o.k === "dim") {
        const a = [X(o.a[0]), Y(o.a[1])], b = [X(o.b[0]), Y(o.b[1])], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[0] - a[0]) / d, ey = (b[1] - a[1]) / d;
        const nx = ey, ny = -ex, off = o.off ?? 14; // экранная нормаль «слева» от a→b (y вниз)
        const A = [a[0] + nx * off, a[1] + ny * off], B = [b[0] + nx * off, b[1] + ny * off];
        if (off) g += `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(A[0] + nx * 4)}" y2="${r1(A[1] + ny * 4)}" stroke="${ink}" stroke-width="0.9"/><line x1="${r1(b[0])}" y1="${r1(b[1])}" x2="${r1(B[0] + nx * 4)}" y2="${r1(B[1] + ny * 4)}" stroke="${ink}" stroke-width="0.9"/>`;
        g += `<line x1="${r1(A[0])}" y1="${r1(A[1])}" x2="${r1(B[0])}" y2="${r1(B[1])}" stroke="${ink}" stroke-width="1"/>` + head(...B, ...A, 7) + head(...A, ...B, 7);
        if (o.t != null) { const tl = o.tl ?? 12, rot = o.rot ? Math.atan2(ey, ex) * 180 / Math.PI : 0;
          const rr = rot > 90 ? rot - 180 : rot < -90 ? rot + 180 : rot;
          g += txt((A[0] + B[0]) / 2 + nx * tl + (o.dx || 0), (A[1] + B[1]) / 2 + ny * tl + (o.dy || 0), o.t, { ...o, rot: rr }); }
      }
      else if (o.k === "hatch") {
        const a = [X(o.a[0]), Y(o.a[1])], b = [X(o.b[0]), Y(o.b[1])], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[0] - a[0]) / d, ey = (b[1] - a[1]) / d, s = o.side ?? 1;
        const nx = ey * s, ny = -ex * s, n = o.n || Math.max(3, Math.round(d / 6));
        g += `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" stroke="${ink}" stroke-width="${o.w || 1.7}"/>`;
        for (let i = 0; i <= n; i++) { const t = i / n, px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t;
          g += `<line x1="${r1(px)}" y1="${r1(py)}" x2="${r1(px + nx * 6 - ex * 4)}" y2="${r1(py + ny * 6 - ey * 4)}" stroke="${ink}" stroke-width="0.9"/>`; }
      }
      else if (o.k === "man") {
        const bx = X(o.at[0]), by = Y(o.at[1]), H = o.h * k, hr = H * 0.09;
        g += `<g stroke="${ink}" stroke-width="1.6" fill="none" stroke-linecap="round"><circle cx="${r1(bx)}" cy="${r1(by - H + hr)}" r="${r1(hr)}" fill="${ink}"/>` +
          `<line x1="${r1(bx)}" y1="${r1(by - H + 2 * hr)}" x2="${r1(bx)}" y2="${r1(by - H * 0.45)}"/>` +
          `<line x1="${r1(bx)}" y1="${r1(by - H * 0.45)}" x2="${r1(bx - H * 0.13)}" y2="${r1(by)}"/><line x1="${r1(bx)}" y1="${r1(by - H * 0.45)}" x2="${r1(bx + H * 0.13)}" y2="${r1(by)}"/>` +
          `<line x1="${r1(bx - H * 0.14)}" y1="${r1(by - H * 0.55)}" x2="${r1(bx)}" y2="${r1(by - H * 0.75)}"/><line x1="${r1(bx + H * 0.14)}" y1="${r1(by - H * 0.55)}" x2="${r1(bx)}" y2="${r1(by - H * 0.75)}"/></g>`;
      }
    });
    const W = (x1 - x0) * k + 2 * PL, H = (y1 - y0) * k + 2 * PL;
    return svgWrap(Math.round(W), Math.round(H), g);
  },
});

})();
