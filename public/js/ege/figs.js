/* Чертежи справочника ЕГЭ: векторные, рисуются кодом, цвет берут из темы (currentColor и --ac). */
(function () {
  "use strict";
  // ---------- геометрия ----------
  const P = (x, y) => ({ x, y });
  const add = (a, b) => P(a.x + b.x, a.y + b.y), sub = (a, b) => P(a.x - b.x, a.y - b.y), mul = (a, k) => P(a.x * k, a.y * k);
  const len = (a) => Math.hypot(a.x, a.y), unit = (a) => mul(a, 1 / (len(a) || 1)), dist = (a, b) => len(sub(a, b));
  const mid = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2), lerp = (a, b, t) => add(a, mul(sub(b, a), t));
  const perp = (a) => P(-a.y, a.x);
  const foot = (p, a, b) => { const d = sub(b, a), t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (d.x * d.x + d.y * d.y); return add(a, mul(d, t)); };
  const cen = (...ps) => P(ps.reduce((s, p) => s + p.x, 0) / ps.length, ps.reduce((s, p) => s + p.y, 0) / ps.length);
  function circ(a, b, c) { const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    const ux = ((a.x ** 2 + a.y ** 2) * (b.y - c.y) + (b.x ** 2 + b.y ** 2) * (c.y - a.y) + (c.x ** 2 + c.y ** 2) * (a.y - b.y)) / d;
    const uy = ((a.x ** 2 + a.y ** 2) * (c.x - b.x) + (b.x ** 2 + b.y ** 2) * (a.x - c.x) + (c.x ** 2 + c.y ** 2) * (b.x - a.x)) / d; const o = P(ux, uy); return { o, r: dist(o, a) }; }
  function inc(a, b, c) { const la = dist(b, c), lb = dist(a, c), lc = dist(a, b), s = la + lb + lc; const o = P((la * a.x + lb * b.x + lc * c.x) / s, (la * a.y + lb * b.y + lc * c.y) / s); return { o, r: dist(o, foot(o, a, b)) }; }
  const onC = (o, r, deg) => P(o.x + r * Math.cos(deg * Math.PI / 180), o.y - r * Math.sin(deg * Math.PI / 180));
  const bis = (v, a, b, t = 1) => add(v, mul(unit(add(unit(sub(a, v)), unit(sub(b, v)))), t)); // точка на биссектрисе
  // пересечение прямых ab и cd
  const X = (a, b, c, d) => { const r = sub(b, a), s = sub(d, c), q = r.x * s.y - r.y * s.x, t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / q; return add(a, mul(r, t)); };
  const f = (n) => Math.round(n * 10) / 10;

  // ---------- примитивы SVG ----------
  const ln = (a, b, c = "") => `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}"${c ? ` class="${c}"` : ""}/>`;
  const pg = (ps, c = "") => `<polygon points="${ps.map((p) => f(p.x) + "," + f(p.y)).join(" ")}"${c ? ` class="${c}"` : ""}/>`;
  const pl = (ps, c = "") => `<polyline points="${ps.map((p) => f(p.x) + "," + f(p.y)).join(" ")}"${c ? ` class="${c}"` : ""}/>`;
  const ci = (o, r, c = "") => `<circle cx="${f(o.x)}" cy="${f(o.y)}" r="${f(r)}"${c ? ` class="${c}"` : ""}/>`;
  const dt = (p, c = "") => `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="2.6" class="dot ${c}"/>`;
  const E = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  // подпись: «_x» — индекс, «^x» — степень; буквы курсивом
  function tx(p, s, o = {}) { const a = o.a || "middle", c = o.c || "", sz = o.s ? ` font-size="${o.s}"` : "";
    const body = E(s).replace(/_\{([^}]*)\}|_(\S)/g, (m, g1, g2) => `<tspan baseline-shift="sub" font-size="70%">${g1 || g2}</tspan>`).replace(/\^\{([^}]*)\}|\^(\S)/g, (m, g1, g2) => `<tspan baseline-shift="super" font-size="70%">${g1 || g2}</tspan>`);
    return `<text x="${f(p.x)}" y="${f(p.y)}" text-anchor="${a}" dominant-baseline="central" class="${o.r ? "rm" : "it"} ${c}"${sz}>${body}</text>`; }
  // подпись вершины — снаружи от центра фигуры
  const vl = (p, s, c0, k = 11) => tx(add(p, mul(unit(sub(p, c0)), k)), s);
  // подпись стороны — у середины, снаружи
  const sl = (a, b, s, c0, k = 10, o = {}) => { const m = mid(a, b); let n = unit(perp(sub(b, a))); if ((m.x - c0.x) * n.x + (m.y - c0.y) * n.y < 0) n = mul(n, -1); return tx(add(m, mul(n, k)), s, o); };
  // дуга угла (k дуг)
  function an(v, a, b, r = 14, k = 1, c = "h") { const a1 = Math.atan2(a.y - v.y, a.x - v.x); let d = Math.atan2(b.y - v.y, b.x - v.x) - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI;
    let s = ""; for (let i = 0; i < k; i++) { const R = r + i * 3.5, p1 = P(v.x + R * Math.cos(a1), v.y + R * Math.sin(a1)), p2 = P(v.x + R * Math.cos(a1 + d), v.y + R * Math.sin(a1 + d)); s += `<path d="M${f(p1.x)} ${f(p1.y)} A${R} ${R} 0 0 ${d > 0 ? 1 : 0} ${f(p2.x)} ${f(p2.y)}" class="arc ${c}"/>`; } return s; }
  const anT = (v, a, b, r, s) => tx(add(v, mul(unit(add(unit(sub(a, v)), unit(sub(b, v)))), r)), s); // подпись угла
  // прямой угол
  const ra = (v, a, b, s = 7) => { const u = mul(unit(sub(a, v)), s), w = mul(unit(sub(b, v)), s); return pl([add(v, u), add(add(v, u), w), add(v, w)], "thin"); };
  // штрихи равенства на отрезке
  function tk(a, b, k = 1, c = "") { const m = mid(a, b), d = unit(sub(b, a)), n = mul(perp(d), 4.5); let s = ""; for (let i = 0; i < k; i++) { const q = add(m, mul(d, (i - (k - 1) / 2) * 3.4)); s += ln(sub(q, n), add(q, n), "thin " + c); } return s; }
  const svg = (w, h, body, cls = "") => `<svg viewBox="0 0 ${w} ${h}" class="efig ${cls}" role="img" aria-hidden="true">${body}</svg>`;
  // дробь в чертеже
  const fr = (p, n, d, c = "") => `<g class="${c}">${tx(P(p.x, p.y - 6.5), n, { r: 1, s: 10.5 })}${ln(P(p.x - 6.5, p.y), P(p.x + 6.5, p.y), "thin")}${tx(P(p.x, p.y + 7), d, { r: 1, s: 10.5 })}</g>`;

  const F = {};
  // ===== тригонометрическая окружность =====
  F.unit = () => { const o = P(200, 182), R = 122; let s = ""; const sm = { r: 1, s: 10.5, c: "mut" };
    [30, 45, 60].forEach((d) => [d, 180 - d, 180 + d, 360 - d].forEach((a) => { const p = onC(o, R, a); s += ln(p, P(p.x, o.y), "grid") + ln(p, P(o.x, p.y), "grid"); }));
    s += ci(o, R, "main");
    s += ln(P(o.x - R - 26, o.y), P(o.x + R + 34, o.y), "ax") + ln(P(o.x, o.y + R + 26), P(o.x, o.y - R - 34), "ax");
    s += pg([P(o.x + R + 34, o.y), P(o.x + R + 26, o.y - 3.5), P(o.x + R + 26, o.y + 3.5)], "arw") + pg([P(o.x, o.y - R - 34), P(o.x - 3.5, o.y - R - 26), P(o.x + 3.5, o.y - R - 26)], "arw");
    s += tx(P(o.x + R + 38, o.y), "cos x", { s: 13, a: "start" }) + tx(P(o.x - 8, o.y - R - 32), "sin x", { s: 13, a: "end" });
    // значения на осях: ½ и √3/2 — под осью / слева, √2/2 — над осью / справа (чтобы не слипались)
    [[0.5, "½", 0], [Math.SQRT1_2, "√2/2", 1], [Math.sqrt(3) / 2, "√3/2", 0]].forEach(([v, l, up]) => [1, -1].forEach((sg) => { const x = o.x + sg * v * R, y = o.y - sg * v * R, L = (sg < 0 ? "−" : "") + l;
      s += ln(P(x, o.y - 3), P(x, o.y + 3), "thin") + ln(P(o.x - 3, y), P(o.x + 3, y), "thin");
      s += tx(P(x, o.y + (up ? -10 : 11)), L, sm) + tx(P(o.x + (up ? 6 : -6), y), L, { ...sm, a: up ? "start" : "end" }); }));
    s += tx(P(o.x - 7, o.y + 11), "0", sm) + tx(P(o.x + R + 6, o.y + 11), "1", { ...sm, a: "start" }) + tx(P(o.x - R - 6, o.y + 11), "−1", { ...sm, a: "end" }) + tx(P(o.x - 6, o.y - R - 9), "1", { ...sm, a: "end" }) + tx(P(o.x - 6, o.y + R + 10), "−1", { ...sm, a: "end" });
    [["I", 45], ["II", 135], ["III", 225], ["IV", 315]].forEach(([q, d]) => { s += tx(onC(o, R * 0.62, d), q, { r: 1, s: 22, c: "quad" }); });
    const RAD = { 30: ["π", "6"], 45: ["π", "4"], 60: ["π", "3"], 120: ["2π", "3"], 135: ["3π", "4"], 150: ["5π", "6"], 210: ["7π", "6"], 225: ["5π", "4"], 240: ["4π", "3"], 300: ["5π", "3"], 315: ["7π", "4"], 330: ["11π", "6"] };
    Object.keys(RAD).forEach((k) => { const d = +k, r = RAD[k]; s += dt(onC(o, R, d), "h") + fr(onC(o, R + 20, d), r[0], r[1], "h") + tx(onC(o, R + 47, d), d + "°", { r: 1, s: 10, c: "mut" }); });
    // точки на осях
    [[0, P(8, -12), "0", "0°", "start"], [90, P(8, -12), "π/2", "90°", "start"], [180, P(-8, -12), "π", "180°", "end"], [270, P(8, 14), "3π/2", "270°", "start"]].forEach(([d, off, l, g, a]) => { const p = onC(o, R, d); s += dt(p, "h");
      const q = add(p, off); s += `<text x="${f(q.x)}" y="${f(q.y)}" text-anchor="${a}" dominant-baseline="central" class="rm"><tspan class="hl" font-size="12.5">${l}</tspan><tspan font-size="10" class="mutt" dx="4">${g}</tspan></text>`; });
    return svg(410, 364, s, "big"); };
  // ===== углы =====
  F.adj = () => { const o = P(100, 110), A = P(14, 110), B = P(186, 110), C = P(150, 22); return svg(200, 130, ln(A, B, "main") + ln(o, C, "main") + an(o, B, C, 16, 1) + an(o, C, A, 13, 2, "h2") + dt(o)); };
  F.vert = () => { const o = P(100, 68), a = P(18, 26), b = P(182, 110), c = P(18, 110), d = P(182, 26); return svg(200, 136, ln(a, b, "main") + ln(c, d, "main") + an(o, a, c, 18, 1) + an(o, d, b, 18, 1) + dt(o)); };
  const par = (k) => { const L1 = [P(10, 34), P(190, 34)], L2 = [P(10, 106), P(190, 106)], t0 = P(28, 128), t1 = P(170, 12); const U = X(t0, t1, ...L1), D = X(t0, t1, ...L2);
    let s = ln(...L1, "main") + ln(...L2, "main") + ln(t0, t1, "main");
    if (k === "alt") s += an(U, L1[0], t0, 18, 1) + an(D, L2[1], t1, 18, 1);
    if (k === "cor") s += an(U, L1[1], t1, 18, 1) + an(D, L2[1], t1, 18, 1);
    if (k === "one") s += an(U, L1[1], t0, 18, 1) + an(D, L2[1], t1, 16, 2, "h2");
    return svg(200, 140, s); };
  F.alt = () => par("alt"); F.cor = () => par("cor"); F.one = () => par("one");
  F.rtAcute = () => { const C = P(28, 118), A = P(28, 18), B = P(178, 118), c0 = cen(A, B, C); return svg(200, 136, pg([A, B, C], "main") + ra(C, A, B) + an(A, C, B, 16, 1) + an(B, A, C, 20, 2, "h2") + vl(A, "A", c0) + vl(B, "B", c0) + vl(C, "C", c0)); };
  F.obtuse = () => { const o = P(118, 108), L = P(12, 108), Rr = P(192, 108), T = P(58, 18), H = P(58, 108);
    return svg(200, 126, ln(L, Rr, "main") + ln(o, T, "main") + ln(T, H, "dash") + ra(H, T, Rr) + an(o, Rr, T, 13, 1) + an(o, T, L, 20, 2, "h2") + anT(o, Rr, T, 26, "α") + anT(o, T, L, 33, "β")); };

  // ===== треугольник =====
  const T3 = (A, B, C) => ({ A, B, C, c0: cen(A, B, C) });
  F.triH = () => { const { A, B, C, c0 } = T3(P(14, 118), P(110, 20), P(186, 118)), H = foot(B, A, C);
    return svg(200, 136, pg([A, B, C], "main") + ln(B, H, "h") + ra(H, B, C) + tx(add(mid(B, H), P(-10, 4)), "h_a") + sl(A, C, "a", c0, 11)); };
  F.triAng = () => { const { A, B, C, c0 } = T3(P(24, 118), P(128, 16), P(172, 118));
    return svg(200, 136, pg([A, B, C], "main") + an(B, A, C, 16, 1) + anT(B, A, C, 27, "α") + sl(A, B, "a", c0) + sl(B, C, "c", c0)); };
  F.triIn = () => { const { A, B, C, c0 } = T3(P(16, 122), P(84, 14), P(184, 122)), I = inc(A, B, C), K = foot(I.o, A, C);
    return svg(200, 140, ci(I.o, I.r, "soft") + pg([A, B, C], "main") + ln(I.o, K, "h") + dt(I.o, "h") + ra(K, I.o, C, 6) + tx(add(mid(I.o, K), P(8, 0)), "r") + sl(A, C, "a", c0, 11) + sl(A, B, "b", c0) + sl(B, C, "c", c0)); };
  F.triOut = () => { const A = P(42, 104), B = P(92, 22), C = P(162, 104), O = circ(A, B, C), c0 = cen(A, B, C);
    return svg(200, 140, ci(O.o, O.r, "soft") + pg([A, B, C], "main") + ln(O.o, B, "h") + dt(O.o, "h") + tx(add(mid(O.o, B), P(9, 0)), "R") + sl(A, B, "a", c0, 9) + sl(B, C, "b", c0, 9) + sl(A, C, "c", c0, 10)); };
  F.sines = () => { const A = P(150, 104), B = P(56, 20), C = P(40, 104), O = circ(A, B, C), c0 = cen(A, B, C);
    return svg(200, 150, ci(O.o, O.r, "soft") + pg([A, B, C], "main") + ln(O.o, B, "h") + dt(O.o, "h") + tx(add(mid(O.o, B), P(8, 2)), "R") +
      an(A, B, C, 15) + an(C, A, B, 13) + an(B, C, A, 14) + anT(A, B, C, 25, "α") + anT(C, A, B, 23, "β") + anT(B, C, A, 25, "γ") + sl(B, C, "a", c0, 9) + sl(A, B, "b", c0, 9) + sl(A, C, "c", c0, 10)); };
  F.cosines = () => { const { A, B, C, c0 } = T3(P(24, 118), P(102, 16), P(178, 118));
    return svg(200, 136, pg([A, B, C], "main") + an(B, A, C, 15) + anT(B, A, C, 26, "α") + sl(A, B, "b", c0) + sl(B, C, "c", c0) + sl(A, C, "a", c0, 11, { c: "hl" }) + ln(A, C, "h")); };
  F.heron = () => { const { A, B, C, c0 } = T3(P(24, 118), P(102, 16), P(178, 118)); return svg(200, 136, pg([A, B, C], "main") + sl(A, B, "b", c0) + sl(B, C, "c", c0) + sl(A, C, "a", c0, 11)); };
  F.midline = () => { const { A, B, C, c0 } = T3(P(22, 120), P(104, 16), P(180, 120)), M = mid(A, B), N = mid(B, C);
    return svg(200, 138, pg([A, B, C], "main") + ln(M, N, "h") + tk(A, M) + tk(M, B) + tk(B, N, 2) + tk(N, C, 2) + vl(M, "M", P(M.x + 20, M.y)) + vl(N, "N", P(N.x - 20, N.y)) + dt(M, "h") + dt(N, "h") + sl(A, C, "a", c0, 11)); };
  F.sides = () => { const A = P(14, 118), B = P(186, 14), C = P(140, 118), c0 = cen(A, B, C);
    return svg(200, 136, pg([A, B, C], "main") + ln(A, B, "h") + an(C, A, B, 12, 1) + an(A, C, B, 26, 3, "h2") + an(B, A, C, 22, 2, "mutd") + tx(add(mid(A, B), P(-14, -12)), "большая сторона", { r: 1, s: 10.5, c: "hl" })); };
  F.ineq = () => { const A = P(40, 24), B = P(40, 112), C = P(166, 112), c0 = cen(A, B, C); return svg(200, 132, pg([A, B, C], "main") + ra(B, A, C) + sl(A, B, "3", c0, 9, { r: 1 }) + sl(B, C, "4", c0, 10, { r: 1 }) + sl(A, C, "5", c0, 10, { r: 1 })); };

  // ===== биссектриса, медиана, серединный перпендикуляр =====
  F.bisThm = () => { const A = P(20, 118), B = P(66, 18), C = P(184, 118), c0 = cen(A, B, C), D = add(B, mul(sub(C, B), dist(A, B) / (dist(A, B) + dist(A, C))));
    return svg(200, 136, pg([A, B, C], "main") + ln(A, D, "h") + an(A, D, B, 16) + an(A, C, D, 19) + sl(A, B, "a", c0) + sl(A, C, "b", c0, 11) + sl(B, D, "a_l", c0, 10) + sl(D, C, "b_l", c0, 10) + tx(add(mid(A, D), P(-2, -9)), "l") + dt(D, "h")); };
  F.bisProp = () => { const V = P(16, 120), a = P(190, 120), b = P(150, 8), Q = bis(V, a, b, 120), H1 = foot(Q, V, a), H2 = foot(Q, V, b);
    return svg(200, 136, ln(V, a, "main") + ln(V, b, "main") + ln(V, bis(V, a, b, 170), "dash") + ln(Q, H1, "h") + ln(Q, H2, "h") + ra(H1, Q, V) + ra(H2, Q, V) + tk(Q, H1, 1, "hs") + tk(Q, H2, 1, "hs") + dt(Q, "h") + an(V, a, Q, 22) + an(V, Q, b, 25)); };
  F.incenter = () => { const A = P(16, 122), B = P(92, 14), C = P(184, 122), I = inc(A, B, C);
    const bl = (v, p, q) => ln(v, X(v, I.o, p, q), "thin mutd");
    return svg(200, 140, bl(A, B, C) + bl(B, A, C) + bl(C, A, B) + ci(I.o, I.r, "h") + pg([A, B, C], "main") + dt(I.o, "h") + an(A, I.o, C, 16) + an(A, B, I.o, 19) + an(B, A, I.o, 14, 2, "h2") + an(B, I.o, C, 14, 2, "h2") + an(C, I.o, A, 16, 3, "mutd") + an(C, B, I.o, 16, 3, "mutd")); };
  F.medArea = () => { const { A, B, C, c0 } = T3(P(16, 120), P(70, 16), P(184, 120)), M = mid(B, C);
    return svg(200, 136, pg([A, B, M], "fill") + pg([A, B, C], "main") + ln(A, M, "h") + tk(B, M) + tk(M, C) + tx(cen(A, B, M), "S", { s: 15 }) + tx(cen(A, M, C), "S", { s: 15 })); };
  F.medHyp = () => { const C = P(30, 120), A = P(30, 16), B = P(184, 120), M = mid(A, B);
    return svg(200, 136, pg([A, B, C], "main") + ra(C, A, B) + ln(C, M, "h") + tk(A, M) + tk(M, B) + tk(C, M, 1, "hs") + dt(M, "h")); };
  F.medians = () => { const A = P(16, 122), B = P(94, 12), C = P(184, 122), G = cen(A, B, C), ma = mid(B, C), mb = mid(A, C), mc = mid(A, B);
    return svg(200, 140, pg([A, B, C], "main") + ln(A, ma, "h") + ln(B, mb, "h") + ln(C, mc, "h") + tk(A, mc) + tk(mc, B) + tk(B, ma, 2) + tk(ma, C, 2) + tk(A, mb, 3) + tk(mb, C, 3) + `<circle cx="${f(G.x)}" cy="${f(G.y)}" r="3.6" class="dot h"/>`); };
  F.perpBis = () => { const { A, B, C } = T3(P(16, 120), P(70, 14), P(184, 120)), M = mid(A, C), Q = X(M, P(M.x, 0), B, C);
    return svg(200, 136, pg([A, B, C], "main") + ln(M, Q, "h") + ra(M, Q, C) + tk(A, M) + tk(M, C) + dt(M, "h")); };
  F.circum = () => { const A = P(34, 106), B = P(84, 22), C = P(164, 106), O = circ(A, B, C);
    let s = ci(O.o, O.r, "soft") + pg([A, B, C], "main"); [[A, B, 1], [B, C, 2], [A, C, 3]].forEach(([p, q, k]) => { const m = mid(p, q); s += ln(m, O.o, "h") + ra(m, O.o, q, 5) + tk(p, m, k) + tk(m, q, k); }); return svg(200, 140, s + dt(O.o, "h")); };
  F.perpProp = () => { const A = P(20, 120), B = P(180, 120), M = mid(A, B), Q = P(M.x, 14), K = P(M.x, 50);
    return svg(200, 136, ln(A, B, "main") + ln(M, Q, "h") + ra(M, Q, B) + tk(A, M) + tk(M, B) + ln(K, A, "main") + ln(K, B, "main") + tk(K, A, 2, "hs") + tk(K, B, 2, "hs") + dt(K, "h") + dt(A) + dt(B)); };

  // ===== признаки равенства и подобия =====
  const pair = (body1, body2, h = 110) => svg(232, h, `<g>${body1}</g><g transform="translate(124 0)">${body2}</g>`, "wide");
  const eqT = (k, L) => { const A = P(8, 96), B = P(58, 14), C = P(100, 96), c0 = cen(A, B, C);
    let s = pg([A, B, C], "main") + vl(A, L[0], c0, 9) + vl(B, L[1], c0, 9) + vl(C, L[2], c0, 9);
    if (k === 1) s += tk(A, B) + tk(B, C, 2) + an(B, A, C, 13);
    if (k === 2) s += tk(A, C, 1) + an(A, C, B, 13) + an(C, B, A, 13, 2, "h2");
    if (k === 3) s += tk(A, B) + tk(B, C, 2) + tk(A, C, 3); return s; };
  F.eq1 = () => pair(eqT(1, "ABC"), eqT(1, "EOD")); F.eq2 = () => pair(eqT(2, "ABC"), eqT(2, "EOD")); F.eq3 = () => pair(eqT(3, "ABC"), eqT(3, "EOD"));
  const simT = (k, sc, lab) => { const A = P(8, 100), B = P(8 + 48 * sc, 100 - 84 * sc), C = P(8 + 98 * sc, 100), c0 = cen(A, B, C);
    let s = pg([A, B, C], "main");
    if (k === 1) s += an(B, A, C, 11) + an(C, B, A, 11, 2, "h2");
    if (k === 2) s += an(B, A, C, 10) + sl(A, B, lab[0], c0, 8, { r: 1 }) + sl(B, C, lab[1], c0, 8, { r: 1 });
    if (k === 3) s += sl(A, B, lab[0], c0, 8, { r: 1 }) + sl(B, C, lab[1], c0, 8, { r: 1 }) + sl(A, C, lab[2], c0, 9, { r: 1 }); return s; };
  F.sim1 = () => pair(simT(1, 1), `<g transform="translate(20 0)">${simT(1, 0.55)}</g>`); F.sim2 = () => pair(simT(2, 1, ["6", "8"]), `<g transform="translate(20 0)">${simT(2, 0.55, ["3", "4"])}</g>`);
  F.sim3 = () => pair(simT(3, 1, ["6", "8", "12"]), `<g transform="translate(20 0)">${simT(3, 0.55, ["3", "4", "6"])}</g>`);
  F.simArea = () => pair(simT(0, 1) + `<polygon points="${[P(8, 100), P(56, 16), P(106, 100)].map((p) => p.x + "," + p.y).join(" ")}" class="fill"/>` + tx(P(56, 72), "S₁", { s: 13 }), `<g transform="translate(20 0)">${simT(0, 0.55)}<polygon points="8,100 34.4,53.8 61.9,100" class="fill2"/></g>` + tx(P(144 - 124 + 36, 88), "S₂", { s: 12 }), 110);
  F.simVol = () => { const cone = (x, b, w, h, l) => { const ap = P(x, b - h); return `<ellipse cx="${x}" cy="${b}" rx="${w}" ry="${w * 0.22}" class="fill"/>` + ln(P(x - w, b), ap, "main") + ln(P(x + w, b), ap, "main") + `<path d="M${x - w} ${b} A${w} ${w * 0.22} 0 0 0 ${x + w} ${b}" class="main nf"/><path d="M${x - w} ${b} A${w} ${w * 0.22} 0 0 1 ${x + w} ${b}" class="dash nf"/>` + ln(ap, P(x, b), "dash") + tx(P(x, b + w * 0.22 + 11), l, { s: 12 }); };
    return svg(220, 128, cone(62, 96, 52, 80, "V₁") + cone(170, 96, 26, 40, "V₂"), "wide"); };
  F.hbk = () => { const A = P(18, 124), B = P(70, 14), C = P(186, 124), K = foot(A, B, C), H = foot(C, A, B), c0 = cen(A, B, C);
    return svg(200, 140, pg([A, B, C], "main") + ln(A, K, "thin") + ln(C, H, "thin") + ra(K, A, C, 6) + ra(H, C, A, 6) + ln(H, K, "h") + pg([H, B, K], "fill") + vl(A, "A", c0) + vl(B, "B", c0) + vl(C, "C", c0) + tx(add(K, P(9, -5)), "K") + tx(add(H, P(-10, 0)), "H")); };

  // ===== прямоугольный треугольник =====
  const RT = () => { const C = P(26, 112), A = P(26, 22), B = P(176, 112); return { A, B, C, c0: cen(A, B, C) }; };
  F.pyth = () => { const { A, B, C, c0 } = RT(); return svg(200, 130, pg([A, B, C], "main") + ra(C, A, B) + sl(A, C, "a", c0) + sl(C, B, "b", c0) + sl(A, B, "c", c0, 9, { c: "hl" }) + ln(A, B, "h")); };
  F.rtArea = () => { const { A, B, C, c0 } = RT(); return svg(200, 130, pg([A, B, C], "fill") + pg([A, B, C], "main") + ra(C, A, B) + sl(A, C, "a", c0) + sl(C, B, "b", c0) + sl(A, B, "c", c0, 9)); };
  F.r30 = () => { const C = P(26, 112), A = P(26, 44), B = P(26 + 68 * Math.sqrt(3), 112), c0 = cen(A, B, C);
    return svg(200, 130, pg([A, B, C], "main") + ra(C, A, B) + an(B, A, C, 22) + anT(B, A, C, 36, "30°") + sl(A, C, "a", c0, 10, { c: "hl" }) + ln(A, C, "h") + sl(A, B, "2a", c0, 10)); };
  F.rtR = () => { const O = P(100, 70), R = 56, A = onC(O, R, 180), B = onC(O, R, 0), C = onC(O, R, 118);
    return svg(200, 140, ci(O, R, "soft") + pg([A, B, C], "main") + ra(C, A, B, 6) + ln(O, C, "h") + tx(add(mid(O, C), P(-10, -2)), "R") + dt(O, "h") + tx(P(O.x, O.y + 10), "c", { c: "hl" })); };
  F.rtH = () => { const { A, B, C, c0 } = RT(), H = foot(C, A, B); return svg(200, 130, pg([A, B, C], "main") + ra(C, A, B) + ln(C, H, "h") + ra(H, C, B, 6) + tx(add(mid(C, H), P(6, 7)), "h") + sl(A, C, "a", c0) + sl(C, B, "b", c0) + sl(A, B, "c", c0, 9)); };
  F.rtH2 = () => { const { A, B, C, c0 } = RT(), H = foot(C, A, B); return svg(200, 130, pg([A, B, C], "main") + ra(C, A, B) + ln(C, H, "h") + ra(H, C, B, 6) + tx(add(mid(C, H), P(6, 7)), "h") + sl(A, H, "d", c0, 9) + sl(H, B, "e", c0, 9) + dt(H, "h")); };

  // ===== равнобедренный и равносторонний =====
  F.isoDef = () => { const A = P(18, 116), B = P(100, 18), C = P(182, 116);
    return svg(200, 138, pg([A, B, C], "main") + tk(A, B) + tk(B, C) + an(A, C, B, 16) + an(C, B, A, 16) + tx(P(38, 54), "боковая", { r: 1, s: 10, c: "mut" }) + tx(P(162, 54), "боковая", { r: 1, s: 10, c: "mut" }) + tx(P(100, 128), "основание", { r: 1, s: 10, c: "mut" })); };
  F.isoProp = () => { const A = P(18, 116), B = P(100, 18), C = P(182, 116), H = mid(A, C);
    return svg(200, 132, pg([A, B, C], "main") + ln(B, H, "h") + ra(H, B, C) + tk(A, H, 2, "hs") + tk(H, C, 2, "hs") + an(B, A, H, 18) + an(B, H, C, 21) + tk(A, B) + tk(B, C) + an(A, C, B, 14, 1, "mutd") + an(C, B, A, 14, 1, "mutd")); };
  const EQ = () => { const A = P(30, 120), C = P(170, 120), B = P(100, 120 - 70 * Math.sqrt(3)); return { A, B, C, c0: cen(A, B, C) }; };
  const eqBase = (A, B, C, c0) => pg([A, B, C], "main") + tk(A, B) + tk(B, C) + tk(A, C) + [[A, C, B], [C, B, A], [B, A, C]].map(([v, p, q]) => anT(v, p, q, 22, "60°")).join("") + sl(A, C, "a", c0, 11);
  F.eqS = () => { const { A, B, C, c0 } = EQ(); return svg(200, 136, pg([A, B, C], "fill") + eqBase(A, B, C, c0)); };
  F.eqH = () => { const { A, B, C, c0 } = EQ(), H = mid(A, C); return svg(200, 136, eqBase(A, B, C, c0) + ln(B, H, "h") + ra(H, B, C) + tx(add(mid(B, H), P(7, 8)), "h")); };
  F.eqr = () => { const { A, B, C, c0 } = EQ(), H = mid(A, C), r = dist(c0, H); return svg(200, 136, ci(c0, r, "soft") + eqBase(A, B, C, c0) + ln(c0, H, "h") + dt(c0, "h") + tx(add(mid(c0, H), P(7, 0)), "r")); };
  F.eqR = () => { const { A, B, C, c0 } = EQ(), R = dist(c0, B); return svg(200, 136, ci(c0, R, "soft") + eqBase(A, B, C, c0) + ln(c0, B, "h") + dt(c0, "h") + tx(add(mid(c0, B), P(8, 0)), "R")); };

  // ===== параллелограмм, ромб =====
  const PAR = () => { const A = P(18, 112), B = P(64, 22), C = P(186, 22), D = P(140, 112); return { A, B, C, D, c0: cen(A, B, C, D) }; };
  F.parH = () => { const { A, B, C, D, c0 } = PAR(), H = P(B.x, A.y); return svg(200, 130, pg([A, B, C, D], "main") + ln(B, H, "h") + ra(H, B, D) + tx(add(mid(B, H), P(-11, 0)), "h_a") + sl(A, D, "a", c0, 11)); };
  F.parAng = () => { const { A, B, C, D, c0 } = PAR(); return svg(200, 130, pg([A, B, C, D], "main") + an(A, D, B, 18) + anT(A, D, B, 30, "α") + sl(A, D, "a", c0, 11) + sl(A, B, "c", c0, 10)); };
  F.parProp = () => { const { A, B, C, D, c0 } = PAR(); return svg(200, 130, pg([A, B, C, D], "main") + an(A, D, B, 16) + an(B, A, C, 14, 2, "h2") + vl(A, "A", c0) + vl(B, "B", c0) + vl(C, "C", c0) + vl(D, "D", c0)); };
  F.rhD = () => { const O = P(100, 68), A = P(100, 12), B = P(150, 68), C = P(100, 124), D = P(50, 68);
    return svg(200, 136, pg([A, B, C, D], "fill") + pg([A, B, C, D], "main") + ln(A, C, "h") + ln(B, D, "h2l") + ra(O, A, B, 6) + tx(P(110, 40), "d₁") + tx(P(76, 60), "d₂")); };
  F.rhR = () => { const O = P(100, 68), A = P(100, 12), B = P(150, 68), C = P(100, 124), D = P(50, 68), K = foot(O, A, B), r = dist(O, K);
    return svg(200, 136, ci(O, r, "soft") + pg([A, B, C, D], "main") + ln(O, K, "h") + dt(O, "h") + tx(add(mid(O, K), P(-5, -7)), "r") + [[A, B], [B, C], [C, D], [D, A]].map(([p, q]) => sl(p, q, "a", O, 9)).join("")); };

  // ===== трапеция, четырёхугольник =====
  const TR = () => { const A = P(14, 116), B = P(54, 24), C = P(122, 24), D = P(186, 116); return { A, B, C, D, c0: cen(A, B, C, D) }; };
  F.trapS = () => { const { A, B, C, D, c0 } = TR(), H = P(B.x, A.y); return svg(200, 134, pg([A, B, C, D], "main") + ln(B, H, "h") + ra(H, B, D) + tx(add(mid(B, H), P(-9, 0)), "h") + sl(B, C, "a", c0, 10) + sl(A, D, "b", c0, 11)); };
  F.trapMid = () => { const { A, B, C, D, c0 } = TR(), M = mid(A, B), N = mid(C, D);
    return svg(200, 134, pg([A, B, C, D], "main") + ln(M, N, "h") + dt(M, "h") + dt(N, "h") + tk(A, M) + tk(M, B) + tk(C, N, 2) + tk(N, D, 2) + tx(add(M, P(-11, 0)), "M") + tx(add(N, P(11, 0)), "N") + sl(B, C, "a", c0, 10) + sl(A, D, "b", c0, 11)); };
  F.trapProp = () => { const { A, B, C, D, c0 } = TR(); return svg(200, 134, pg([A, B, C, D], "main") + an(A, D, B, 16) + an(B, A, C, 14, 2, "h2") + vl(A, "A", c0) + vl(B, "B", c0) + vl(C, "C", c0) + vl(D, "D", c0)); };
  F.trapIso = () => { const A = P(14, 112), B = P(56, 24), C = P(144, 24), D = P(186, 112), H = P(B.x, A.y), K = P(C.x, A.y), c0 = cen(A, B, C, D);
    return svg(200, 130, pg([A, B, C, D], "main") + ln(B, H, "thin") + ln(C, K, "thin") + ra(H, B, D, 6) + ra(K, C, A, 6) + ln(A, H, "h") + ln(K, D, "h") + tk(A, B) + tk(C, D) + vl(A, "A", c0) + vl(B, "B", c0) + vl(C, "C", c0) + vl(D, "D", c0) + tx(add(H, P(0, 11)), "H") + tx(add(K, P(0, 11)), "K")); };
  F.trapCirc = () => { const O = P(100, 70), R = 56, A = onC(O, R, 205), B = onC(O, R, 128), C = onC(O, R, 52), D = onC(O, R, 335);
    return svg(200, 140, ci(O, R, "soft") + pg([A, B, C, D], "main") + tk(A, B) + tk(C, D)); };
  F.quad = () => { const A = P(18, 30), B = P(176, 44), C = P(150, 120), D = P(28, 112), O = X(A, C, B, D);
    return svg(200, 136, pg([A, B, C, D], "main") + ln(A, C, "h") + ln(B, D, "h2l") + an(O, C, B, 13) + anT(O, C, B, 23, "α") + tx(add(mid(A, O), P(-4, -9)), "d₁") + tx(add(mid(D, O), P(-8, -8)), "d₂")); };

  // ===== шестиугольник =====
  const HX = (o = P(100, 70), R = 56) => [0, 60, 120, 180, 240, 300].map((d) => onC(o, R, d));
  F.hexS = () => { const H = HX(); return svg(200, 140, pg(H, "fill") + pg(H, "main") + sl(H[1], H[2], "a", P(100, 70), 9)); };
  F.hexR = () => { const H = HX(), o = P(100, 70); return svg(200, 140, ci(o, 56, "soft") + pg(H, "main") + ln(o, H[0], "h") + dt(o, "h") + tx(P(128, 62), "R") + sl(H[1], H[2], "a", o, 9)); };
  F.hexr = () => { const H = HX(), o = P(100, 70), m = mid(H[1], H[2]); return svg(200, 140, ci(o, 56 * Math.sqrt(3) / 2, "soft") + pg(H, "main") + ln(o, m, "h") + dt(o, "h") + tx(P(107, 46), "r") + sl(H[2], H[3], "a", o, 9)); };
  F.hexD = () => { const H = HX(); return svg(200, 140, pg(H, "main") + ln(H[2], H[5], "h") + ln(H[1], H[3], "h2l") + tx(P(116, 66), "2a", { c: "hl" }) + tx(P(64, 36), "a√3", { c: "hl2" }) + sl(H[1], H[2], "a", P(100, 70), 9)); };
  F.hexParts = () => { const o = P(100, 70), R = 60, V = {}; [["E", 90], ["F", 150], ["A", 210], ["B", 270], ["C", 330], ["D", 30]].forEach(([k, d]) => (V[k] = onC(o, R, d)));
    const H = ["A", "B", "C", "D", "E", "F"].map((k) => V[k]);
    return svg(200, 140, pg([V.A, V.B, V.C], "fill") + pg([V.F, V.E, V.D], "fill") + pg(H, "main") + ln(V.A, V.C, "h") + ln(V.F, V.D, "h") + Object.keys(V).map((k) => vl(V[k], k, o, 10)).join("")); };

  // ===== теоремы =====
  F.ptol = () => { const O = P(100, 70), R = 58, A = onC(O, R, 160), B = onC(O, R, 70), C = onC(O, R, 345), D = onC(O, R, 230);
    return svg(200, 140, ci(O, R, "soft") + pg([A, B, C, D], "main") + ln(A, C, "h") + ln(B, D, "h2l") + vl(A, "A", O) + vl(B, "B", O) + vl(C, "C", O) + vl(D, "D", O)); };
  F.menel = () => { const A = P(18, 120), B = P(48, 14), C = P(120, 120), D = lerp(A, B, 0.55), K = P(186, 120), E = X(D, K, B, C);
    return svg(200, 136, pg([A, B, C], "main") + ln(C, K, "dash") + ln(D, K, "h") + [D, E, K].map((p) => dt(p, "h")).join("") + tx(add(A, P(-8, 4)), "A") + tx(add(B, P(-8, -4)), "B") + tx(add(C, P(0, 11)), "C") + tx(add(D, P(-9, -2)), "D") + tx(add(E, P(6, -9)), "E") + tx(add(K, P(4, 10)), "K")); };
  F.ceva = () => { const A = P(14, 122), B = P(96, 12), C = P(186, 122), Q = P(104, 92), E = X(A, Q, B, C), K = X(B, Q, A, C), D = X(C, Q, A, B);
    return svg(200, 138, pg([A, B, C], "main") + ln(A, E, "h") + ln(B, K, "h") + ln(C, D, "h") + dt(Q, "h") + [D, E, K].map((p) => dt(p)).join("") + tx(add(A, P(-8, 4)), "A") + tx(add(B, P(0, -9)), "B") + tx(add(C, P(8, 4)), "C") + tx(add(D, P(-10, -2)), "D") + tx(add(E, P(9, -2)), "E") + tx(add(K, P(0, 11)), "K")); };

  // ===== окружность =====
  const O0 = P(100, 70), R0 = 56;
  F.cArea = () => svg(200, 140, ci(O0, R0, "fill") + ci(O0, R0, "main") + ln(O0, onC(O0, R0, 30), "h") + dt(O0, "h") + tx(add(onC(O0, R0 / 2, 30), P(-2, -9)), "R"));
  F.cLen = () => svg(200, 140, ci(O0, R0, "main hw") + ln(O0, onC(O0, R0, 30), "thin") + dt(O0) + tx(add(onC(O0, R0 / 2, 30), P(-2, -9)), "R"));
  const arc = (o, r, d1, d2, c = "h hw") => { const p1 = onC(o, r, d1), p2 = onC(o, r, d2); return `<path d="M${f(p1.x)} ${f(p1.y)} A${r} ${r} 0 ${(d2 - d1 + 360) % 360 > 180 ? 1 : 0} 0 ${f(p2.x)} ${f(p2.y)}" class="${c} nf"/>`; };
  F.inscr = () => { const V = onC(O0, R0, 200), A = onC(O0, R0, 70), B = onC(O0, R0, -40);
    return svg(200, 140, ci(O0, R0, "main") + arc(O0, R0, -40, 70) + ln(V, A, "main") + ln(V, B, "main") + an(V, A, B, 16) + anT(V, A, B, 27, "α") + tx(onC(O0, R0 + 13, 15), "2α", { c: "hl" }) + dt(V)); };
  F.centr = () => { const A = onC(O0, R0, 100), B = onC(O0, R0, 10);
    return svg(200, 140, ci(O0, R0, "main") + arc(O0, R0, 10, 100) + ln(O0, A, "main") + ln(O0, B, "main") + an(O0, B, A, 14) + anT(O0, B, A, 24, "α") + tx(onC(O0, R0 + 13, 55), "α", { c: "hl" }) + dt(O0)); };
  F.tangQuad = () => { const o = P(84, 72), r = 38; const tg = (d) => { const p = onC(o, r, d); return [p, perp(sub(p, o))]; };
    const ds = [118, 30, -72, 205], Ls = ds.map(tg), V = Ls.map((L, i) => { const M = Ls[(i + 1) % 4]; return X(L[0], add(L[0], L[1]), M[0], add(M[0], M[1])); }), c0 = cen(...V);
    return svg(200, 140, ci(o, r, "soft") + pg(V, "main") + sl(V[3], V[0], "a", c0, 9) + sl(V[0], V[1], "b", c0, 9) + sl(V[1], V[2], "c", c0, 9) + sl(V[2], V[3], "d", c0, 9)); };
  F.cycQuad = () => { const A = onC(O0, R0, 150), B = onC(O0, R0, 60), C = onC(O0, R0, -25), D = onC(O0, R0, 240);
    return svg(200, 140, ci(O0, R0, "soft") + pg([A, B, C, D], "main") + an(A, D, B, 13) + an(C, B, D, 13) + an(B, A, C, 11, 2, "h2") + an(D, C, A, 11, 2, "h2") + vl(A, "A", O0) + vl(B, "B", O0) + vl(C, "C", O0) + vl(D, "D", O0)); };
  F.cycQuad2 = () => { const A = onC(O0, R0, 150), B = onC(O0, R0, 60), C = onC(O0, R0, -25), D = onC(O0, R0, 235);
    return svg(200, 140, ci(O0, R0, "soft") + pg([A, B, C, D], "main") + ln(A, C, "thin") + ln(B, D, "thin") + ln(A, D, "h") + an(B, A, D, 18) + an(C, A, D, 18) + vl(A, "A", O0) + vl(B, "B", O0) + vl(C, "C", O0) + vl(D, "D", O0)); };
  F.tan1 = () => { const o = P(110, 60), r = 46, K = onC(o, r, 235), d = unit(perp(sub(K, o)));
    return svg(200, 136, ci(o, r, "main") + ln(add(K, mul(d, -60)), add(K, mul(d, 70)), "h") + ln(o, K, "main") + ra(K, o, add(K, d), 7) + dt(o) + tx(add(mid(o, K), P(-9, -4)), "R")); };
  F.tan2 = () => { const o = P(56, 70), r = 40, Q = P(186, 70), dd = dist(o, Q), t = Math.acos(r / dd) * 180 / Math.PI, T1 = onC(o, r, t), T2 = onC(o, r, -t);
    return svg(200, 140, ci(o, r, "main") + ln(Q, add(Q, mul(sub(T1, Q), 1.35)), "main") + ln(Q, add(Q, mul(sub(T2, Q), 1.35)), "main") + ln(o, Q, "dash") + tk(Q, T1, 1, "hs") + tk(Q, T2, 1, "hs") + an(Q, T1, o, 22) + an(Q, o, T2, 22) + dt(o) + dt(T1) + dt(T2) + dt(Q)); };
  F.tanSec = () => { const o = P(122, 62), r = 44, D = onC(o, r, 270), A = P(18, D.y), C = onC(o, r, 60), B = X(A, C, o, add(o, perp(sub(C, A))));
    const Bp = add(mul(sub(B, o), 2), o), B2 = foot(o, A, C), Bq = add(B2, sub(B2, C));
    return svg(200, 128, ci(o, r, "main") + ln(A, add(D, P(40, 0)), "h") + ln(A, C, "main") + ln(A, D, "h") + dt(A) + dt(Bq) + dt(C) + dt(D) + tx(add(A, P(-2, 10)), "A") + tx(add(Bq, P(-8, -8)), "B") + tx(add(C, P(6, -6)), "C") + tx(add(D, P(0, 11)), "D")); };
  F.tanChord = () => { const o = P(110, 58), r = 48, A = onC(o, r, 250), B = onC(o, r, 60), d = unit(perp(sub(A, o)));
    return svg(200, 132, ci(o, r, "main") + arc(o, r, 60, 250, "soft2 nf") + arc(o, r, 250, 60) + ln(add(A, mul(d, -80)), add(A, mul(d, 60)), "main") + ln(A, B, "main") + an(A, add(A, d), B, 16) + anT(A, add(A, d), B, 27, "α") + dt(A) + dt(B) + tx(add(A, P(-8, 9)), "A") + tx(add(B, P(7, -6)), "B")); };
  F.secants = () => { const o = P(120, 64), r = 44, A = P(16, 124), C = onC(o, r, 120), E = onC(o, r, -40);
    const second = (P1) => { const f0 = foot(o, A, P1); return add(f0, sub(f0, P1)); }, B = second(C), D = second(E);
    return svg(200, 136, ci(o, r, "main") + ln(A, add(C, mul(unit(sub(C, A)), 14)), "main") + ln(A, add(E, mul(unit(sub(E, A)), 14)), "main") + ln(A, B, "h") + ln(A, D, "h2l") + [A, B, C, D, E].map((p) => dt(p)).join("") + tx(add(A, P(-6, 6)), "A") + tx(add(B, P(-8, -6)), "B") + tx(add(C, P(4, -8)), "C") + tx(add(D, P(-2, 10)), "D") + tx(add(E, P(8, 4)), "E")); };
  F.chords = () => { const A = onC(O0, R0, 120), B = onC(O0, R0, -35), C = onC(O0, R0, 70), D = onC(O0, R0, 255), Q = X(A, B, C, D);
    return svg(200, 140, ci(O0, R0, "main") + ln(A, Q, "h") + ln(Q, B, "h2l") + ln(C, Q, "h") + ln(Q, D, "h2l") + dt(Q) + tx(add(mid(A, Q), P(-6, -8)), "a") + tx(add(mid(Q, B), P(8, -6)), "b") + tx(add(mid(C, Q), P(9, 0)), "d") + tx(add(mid(Q, D), P(-9, 0)), "c")); };
  F.eqChords = () => { const V = onC(O0, R0, 100), A = onC(O0, R0, 222), B = onC(O0, R0, 318), C = onC(O0, R0, 30);
    return svg(200, 140, ci(O0, R0, "main") + arc(O0, R0, 222, 318) + arc(O0, R0, 318, 30, "h2 hw") + ln(V, A, "thin") + ln(V, B, "thin") + ln(V, C, "thin") + ln(A, B, "main") + ln(B, C, "main") + tk(A, B) + tk(B, C) + an(V, A, B, 18) + an(V, B, C, 22, 1, "h2") + tx(add(A, P(-8, 6)), "A") + tx(add(B, P(6, 8)), "B") + tx(add(C, P(9, 0)), "C")); };
  F.polyR = () => { const o = P(96, 72), r = 36; const ds = [100, 30, -40, -110, 200], Ls = ds.map((d) => { const p = onC(o, r, d); return [p, add(p, perp(sub(p, o)))]; }), V = Ls.map((L, i) => X(...L, ...Ls[(i + 1) % 5]));
    return svg(200, 140, ci(o, r, "soft") + pg(V, "main") + ln(o, onC(o, r, -110), "h") + dt(o, "h") + tx(add(onC(o, r / 2, -110), P(-7, 0)), "r")); };
  F.touch = () => { const o1 = P(120, 60), r1 = 50, d = unit(P(-1, 0.75)), T = add(o1, mul(d, r1)), r2 = 18, o2 = add(T, mul(d, r2));
    return svg(200, 136, ci(o1, r1, "main") + ci(o2, r2, "main") + ln(o1, o2, "h") + dt(o1) + dt(o2) + dt(T, "h")); };
  F.excir = () => { const A = P(14, 124), B = P(64, 50), C = P(96, 124); // вневписанная против A: касается BC и продолжений AB, AC
    const la = dist(B, C), lb = dist(A, C), lc = dist(A, B), s = -la + lb + lc, o = P((-la * A.x + lb * B.x + lc * C.x) / s, (-la * A.y + lb * B.y + lc * C.y) / s), r = dist(o, foot(o, A, C));
    const T1 = foot(o, A, C), T2 = foot(o, A, B), T3 = foot(o, B, C);
    const x0 = Math.min(A.x, o.x - r) - 8, y0 = Math.min(B.y, o.y - r) - 8, x1 = o.x + r + 8, y1 = Math.max(A.y, o.y + r) + 8;
    return `<svg viewBox="${f(x0)} ${f(y0)} ${f(x1 - x0)} ${f(y1 - y0)}" class="efig" aria-hidden="true">` + ci(o, r, "soft") + pg([A, B, C], "main") + ln(C, add(T1, P(16, 0)), "dash") + ln(B, add(T2, mul(unit(sub(T2, A)), 16)), "dash") + dt(o, "h") + [T1, T2, T3].map((p) => dt(p, "h")).join("") + "</svg>"; };


  // ======================= ЕГЭ база и ОГЭ: дополнительные чертежи =======================
  // --- углы ---
  F.angAc = () => { const V = P(30, 112), a = P(186, 112), b = P(140, 18); return svg(200, 128, ln(V, a, "main") + ln(V, b, "main") + an(V, a, b, 20)); };
  F.angRt = () => { const V = P(40, 112), a = P(186, 112), b = P(40, 14); return svg(200, 128, ln(V, a, "main") + ln(V, b, "main") + ra(V, a, b, 12)); };
  F.angOb = () => { const V = P(112, 112), a = P(190, 112), b = P(40, 16); return svg(200, 128, ln(V, a, "main") + ln(V, b, "main") + an(V, a, b, 18)); };
  F.extAng = () => { const A = P(18, 112), B = P(72, 18), C = P(140, 112), X2 = P(192, 112), c0 = cen(A, B, C);
    return svg(200, 128, pg([A, B, C], "main") + ln(C, X2, "main") + an(C, X2, B, 16, 2) + an(A, C, B, 16, 1, "h2") + an(B, A, C, 16, 1, "h2") + vl(A, "A", c0) + vl(B, "B", c0) + tx(add(C, P(-4, 12)), "C")); };

  // --- графики ---
  const plane = (o = P(100, 72), w = 200, h = 144) => ln(P(8, o.y), P(w - 8, o.y), "ax") + ln(P(o.x, h - 6), P(o.x, 6), "ax") + pg([P(w - 8, o.y), P(w - 15, o.y - 3), P(w - 15, o.y + 3)], "arw") + pg([P(o.x, 6), P(o.x - 3, 13), P(o.x + 3, 13)], "arw") + tx(P(w - 12, o.y + 11), "x", { s: 12 }) + tx(P(o.x - 9, 12), "y", { s: 12 });
  function curve(fn, x0, x1, o, s, lim = 66, c = "h hw") { let d = "", pen = false; for (let i = 0; i <= 240; i++) { const x = x0 + (x1 - x0) * i / 240, y = fn(x); if (!isFinite(y) || Math.abs(y * s) > lim) { pen = false; continue; } const X = o.x + x * s, Y = o.y - y * s; d += (pen ? "L" : "M") + f(X) + " " + f(Y); pen = true; } return `<path d="${d}" class="${c} nf"/>`; }
  const G0 = P(100, 72), S0 = 20;
  const gl = (k, b, lab) => () => svg(200, 144, plane() + curve((x) => k * x + b, -5, 5, G0, S0) + (lab ? lab : ""));
  F.lineUp = gl(0.9, 0.4); F.lineDown = gl(-1, 0.2); F.lineH = gl(0, 1.5);
  const bLab = (b) => dt(P(G0.x, G0.y - b * S0), "h") + tx(P(G0.x - 10, G0.y - b * S0 - 6), "b");
  F.lineBp = gl(1, 1.5, bLab(1.5)); F.lineBm = gl(1, -1.5, bLab(-1.5)); F.lineB0 = gl(1, 0, bLab(0));
  F.lineK = () => svg(200, 144, plane() + [[4, "k=4"], [1, "k=1"], [0.25, "k=0,25"]].map(([k, l], i) => curve((x) => k * x, -5, 5, G0, S0, 66, i ? "h2" : "h hw") + tx(k > 1 ? P(G0.x + 16, 12) : k === 1 ? P(G0.x + 58, G0.y - 56) : P(194, G0.y - 30), l, { r: 1, s: 10.5, a: k < 1 ? "end" : "start", c: "hl" })).join(""));
  const pb = (a, b, c, lab) => () => svg(200, 144, plane() + curve((x) => a * x * x + b * x + c, -5, 5, G0, S0) + (lab || ""));
  const cLab = (c) => dt(P(G0.x, G0.y - c * S0), "h") + tx(P(G0.x - 10, G0.y - c * S0 - 6), "c");
  F.parUp = pb(0.6, 0.6, -1.8); F.parDown = pb(-0.6, -0.6, 1.8); F.parCp = pb(0.35, -1.4, 1.6, cLab(1.6)); F.parCm = pb(0.6, -0.9, -1.4, cLab(-1.4)); F.parC0 = pb(0.7, -1.6, 0, cLab(0));
  F.parV = () => { const a = -0.45, b = 1.35, c = 1.2, x0 = -b / (2 * a), y0 = a * x0 * x0 + b * x0 + c, X0 = G0.x + x0 * S0, Y0 = G0.y - y0 * S0;
    return svg(200, 144, plane() + curve((x) => a * x * x + b * x + c, -5, 7, G0, S0) + ln(P(X0, Y0), P(X0, G0.y), "dash") + dt(P(X0, Y0), "h") + tx(P(X0 + 8, G0.y + 11), "x₀")); };
  const hy = (k) => () => svg(200, 144, plane() + curve((x) => k / x, 0.08, 5, G0, S0) + curve((x) => k / x, -5, -0.08, G0, S0) + [[1, 1], [-1, 1], [-1, -1], [1, -1]].filter(([sx, sy]) => sx * sy * k > 0).map(([sx, sy]) => tx(P(G0.x + sx * 52, G0.y - sy * 44), sx > 0 ? (sy > 0 ? "I" : "IV") : (sy > 0 ? "II" : "III"), { r: 1, s: 20, c: "quad" })).join(""));
  F.hyp13 = hy(2); F.hyp24 = hy(-2);
  F.hypA = () => svg(200, 144, plane() + curve((x) => 3 / x, 0.05, 5, G0, S0) + curve((x) => 3 / x, -5, -0.05, G0, S0));
  F.hypB = () => svg(200, 144, plane() + curve((x) => 1 / (3 * x), 0.005, 5, G0, S0) + curve((x) => 1 / (3 * x), -5, -0.005, G0, S0));
  F.sqrtG = () => svg(200, 144, plane(P(40, 100)).replace(/x="188" y="111"/, 'x="188" y="111"') + curve((x) => Math.sqrt(x), 0, 7.5, P(40, 100), 20, 90));

  // --- биссектриса, медиана ---
  const BT = () => { const A = P(20, 118), B = P(66, 18), C = P(184, 118); const D = add(B, mul(sub(C, B), dist(A, B) / (dist(A, B) + dist(A, C)))); return { A, B, C, D, c0: cen(A, B, C) }; };
  F.bisDef = () => { const { A, B, C, D } = BT(); return svg(200, 136, pg([A, B, C], "main") + ln(A, D, "h") + an(A, D, B, 18) + an(A, C, D, 21)); };
  F.bisLen = () => { const { A, B, C, D, c0 } = BT(); return svg(200, 136, pg([A, B, C], "main") + ln(A, D, "h") + an(A, D, B, 18) + an(A, C, D, 22) + anT(A, D, B, 32, "α") + anT(A, C, D, 38, "α") + sl(A, B, "a", c0) + sl(A, C, "b", c0, 11) + tx(add(mid(A, D), P(-2, -9)), "l")); };
  F.medDef = () => { const A = P(16, 120), B = P(70, 16), C = P(184, 120), M = mid(B, C); return svg(200, 136, pg([A, B, C], "main") + ln(A, M, "h") + tk(B, M) + tk(M, C) + dt(M, "h")); };
  F.medLen = () => { const A = P(16, 120), B = P(78, 16), C = P(184, 120), M = mid(B, C), c0 = cen(A, B, C); return svg(200, 136, pg([A, B, C], "main") + ln(A, M, "h") + tk(B, M) + tk(M, C) + sl(A, B, "a", c0) + sl(A, C, "b", c0, 11) + sl(B, C, "c", c0) + tx(add(mid(A, M), P(-2, -9)), "m")); };

  // --- виды треугольников ---
  const tri = (A, B, C, extra = "") => svg(200, 130, pg([A, B, C], "main") + extra);
  F.kAcute = () => { const A = P(20, 116), B = P(118, 14), C = P(180, 116); return tri(A, B, C, an(A, C, B, 14, 1, "mutd") + an(B, A, C, 14, 1, "mutd") + an(C, B, A, 14, 1, "mutd")); };
  F.kRight = () => { const A = P(40, 14), C = P(40, 116), B = P(180, 116); return tri(A, B, C, ra(C, A, B, 9)); };
  F.kObtuse = () => { const A = P(12, 116), B = P(186, 14), C = P(110, 116); return tri(A, B, C, an(C, A, B, 14)); };
  F.kIsoAc = () => { const A = P(66, 116), B = P(100, 14), C = P(134, 116); return tri(A, B, C, tk(A, B) + tk(B, C) + an(A, C, B, 12, 1, "mutd") + an(C, B, A, 12, 1, "mutd")); };
  F.kIsoRt = () => { const A = P(40, 14), C = P(40, 116), B = P(142, 116); return tri(A, B, C, ra(C, A, B, 9) + tk(A, C) + tk(C, B) + anT(A, C, B, 26, "45°") + anT(B, A, C, 30, "45°")); };
  F.kIsoOb = () => { const A = P(16, 104), B = P(100, 62), C = P(184, 104); return tri(A, B, C, tk(A, B) + tk(B, C) + an(B, A, C, 12)); };
  F.kEqui = () => { const { A, B, C, c0 } = EQ(); return svg(200, 136, pg([A, B, C], "main") + tk(A, B) + tk(B, C) + tk(A, C) + [[A, C, B], [C, B, A], [B, A, C]].map(([v, p, q]) => anT(v, p, q, 22, "60°")).join("")); };
  F.eqDef = F.kEqui;

  // --- прямоугольный: названия сторон ---
  F.rtNames = () => { const C = P(26, 112), A = P(26, 22), B = P(176, 112); return svg(200, 130, pg([A, B, C], "main") + ra(C, A, B) + tx(P(14, 67), "катет", { r: 1, s: 11, c: "mut" }).replace("<text ", '<text transform="rotate(-90 14 67)" ') + tx(P(101, 124), "катет", { r: 1, s: 11, c: "mut" }) + tx(P(112, 56), "гипотенуза", { r: 1, s: 11, c: "hl" }).replace("<text ", '<text transform="rotate(31 112 56)" ')); };

  // --- шестиугольник ---
  F.hex120 = () => { const H = HX(), o = P(100, 70); return svg(200, 140, pg(H, "main") + H.map((p, i) => sl(p, H[(i + 1) % 6], "a", o, 9)).join("") + H.map((p) => tx(add(p, mul(unit(sub(o, p)), 21)), "120°", { r: 1, s: 9, c: "mut" })).join("")); };
  F.hexRect = () => { const o = P(100, 70), R = 60, V = {}; [["E", 90], ["F", 150], ["A", 210], ["B", 270], ["C", 330], ["D", 30]].forEach(([k, d]) => (V[k] = onC(o, R, d)));
    return svg(200, 140, pg([V.A, V.C, V.D, V.F], "fill") + pg(["A", "B", "C", "D", "E", "F"].map((k) => V[k]), "main") + pg([V.A, V.C, V.D, V.F], "h") + Object.keys(V).map((k) => vl(V[k], k, o, 10)).join("")); };

  // --- параллелограмм, ромб, квадрат, прямоугольник ---
  F.parDef = () => { const { A, B, C, D } = PAR(); return svg(200, 130, pg([A, B, C, D], "main") + tk(A, B) + tk(C, D) + tk(B, C, 2) + tk(A, D, 2) + an(A, D, B, 14) + an(C, B, D, 14) + an(B, A, C, 12, 2, "h2") + an(D, C, A, 12, 2, "h2")); };
  F.parDiag = () => { const { A, B, C, D, c0 } = PAR(); return svg(200, 130, pg([A, B, D], "fill") + pg([A, B, C, D], "main") + ln(B, D, "h") + vl(A, "A", c0) + vl(B, "B", c0) + vl(C, "C", c0) + vl(D, "D", c0)); };
  const RH = () => ({ O: P(100, 68), A: P(100, 10), B: P(146, 68), C: P(100, 126), D: P(54, 68) });
  F.rhDef = () => { const { O, A, B, C, D } = RH(); return svg(200, 136, pg([A, B, C, D], "main") + ln(A, C, "thin") + ln(B, D, "thin") + ra(O, A, B, 6) + tk(A, B) + tk(B, C) + tk(C, D) + tk(D, A)); };
  F.rhH = () => { const A = P(20, 112), B = P(50, 30), C = P(150, 30), D = P(120, 112), H = P(B.x, A.y), c0 = cen(A, B, C, D);
    return svg(200, 130, pg([A, B, C, D], "main") + ln(B, H, "h") + ra(H, B, D) + tx(add(mid(B, H), P(8, 0)), "h") + [[A, B], [B, C], [C, D], [A, D]].map(([p, q]) => sl(p, q, "a", c0, 9)).join("")); };
  F.rhAng = () => { const { O, A, B, C, D } = RH(); return svg(200, 136, pg([A, B, C, D], "main") + an(C, B, D, 16) + anT(C, B, D, 26, "α") + [[A, B], [B, C], [C, D], [D, A]].map(([p, q]) => sl(p, q, "a", O, 9)).join("")); };
  const SQ = () => ({ A: P(50, 118), B: P(50, 18), C: P(150, 18), D: P(150, 118), c0: P(100, 68) });
  F.sqDef = () => { const { A, B, C, D } = SQ(); return svg(200, 136, pg([A, B, C, D], "main") + ra(A, B, D) + ra(B, A, C) + ra(C, B, D) + ra(D, A, C) + tk(A, B) + tk(B, C) + tk(C, D) + tk(D, A)); };
  F.sqS = () => { const { A, B, C, D, c0 } = SQ(); return svg(200, 136, pg([A, B, C, D], "fill") + pg([A, B, C, D], "main") + [[A, B], [B, C], [C, D], [D, A]].map(([p, q]) => sl(p, q, "a", c0, 9)).join("")); };
  F.sqDiag = () => { const { A, B, C, D, c0 } = SQ(); return svg(200, 136, pg([A, B, C, D], "main") + ln(A, C, "h") + ln(B, D, "h") + ra(c0, C, D, 7) + tk(A, c0, 1, "hs") + tk(c0, C, 1, "hs") + tk(B, c0, 1, "hs") + tk(c0, D, 1, "hs")); };
  const RC = () => ({ A: P(24, 110), B: P(24, 28), C: P(176, 28), D: P(176, 110), c0: P(100, 69) });
  F.rectDef = () => { const { A, B, C, D } = RC(); return svg(200, 136, pg([A, B, C, D], "main") + ra(A, B, D) + ra(B, A, C) + ra(C, B, D) + ra(D, A, C)); };
  F.rectS = () => { const { A, B, C, D, c0 } = RC(); return svg(200, 136, pg([A, B, C, D], "fill") + pg([A, B, C, D], "main") + sl(A, B, "a", c0, 9) + sl(B, C, "b", c0, 9)); };
  F.rectDiag = () => { const { A, B, C, D, c0 } = RC(); return svg(200, 136, pg([A, B, C, D], "main") + ln(A, C, "h") + ln(B, D, "h") + tk(A, c0, 1, "hs") + tk(c0, C, 1, "hs") + tk(B, c0, 2, "hs") + tk(c0, D, 2, "hs")); };

  // --- трапеция ---
  F.trapDef = () => { const { A, B, C, D } = TR(); return svg(200, 134, pg([A, B, C, D], "main") + tx(add(mid(B, C), P(0, -9)), "основание", { r: 1, s: 10, c: "mut" }) + tx(add(mid(A, D), P(0, 11)), "основание", { r: 1, s: 10, c: "mut" }) + tx(add(mid(A, B), P(-30, 0)), "боковая", { r: 1, s: 10, c: "hl" }) + tx(add(mid(C, D), P(30, 0)), "боковая", { r: 1, s: 10, c: "hl" })); };
  F.trapMidF = F.trapMid;
  F.trapIso2 = () => F.trapIso().replace(/>K<\/text>/, ">M</text>");
  F.trapDiag = () => { const A = P(14, 112), B = P(56, 28), C = P(144, 28), D = P(186, 112), O = X(A, C, B, D);
    return svg(200, 130, pg([A, B, C, D], "main") + ln(A, C, "h") + ln(B, D, "h") + tk(A, B) + tk(C, D) + tk(A, O, 2, "hs") + tk(O, C, 1, "hs") + tk(B, O, 1, "hs") + tk(O, D, 2, "hs")); };

  // --- окружность ---
  F.circElems = () => { const o = O0, R = R0, a1 = onC(o, R, 160), a2 = onC(o, R, 340), c1 = onC(o, R, 120), c2 = onC(o, R, 30), k1 = onC(o, R, 215), k2 = onC(o, R, 305), r1 = onC(o, R, 0);
    return svg(200, 140, ci(o, R, "main") + ln(a1, a2, "h") + ln(c1, c2, "main") + ln(k1, k2, "main") + ln(o, r1, "h2") + dt(o) + tx(add(mid(c1, c2), P(-2, -9)), "хорда", { r: 1, s: 10, c: "mut" }) + tx(add(mid(k1, k2), P(0, 10)), "хорда", { r: 1, s: 10, c: "mut" }) + tx(P(64, 70), "диаметр", { r: 1, s: 10, c: "hl" }) + tx(add(mid(o, r1), P(4, -8)), "радиус", { r: 1, s: 10, c: "hl2" })); };
  F.sector = () => { const A = onC(O0, R0, 72), B = onC(O0, R0, -10); return svg(200, 140, `<path d="M${O0.x} ${O0.y} L${f(B.x)} ${f(B.y)} A${R0} ${R0} 0 0 0 ${f(A.x)} ${f(A.y)} Z" class="fill"/>` + ci(O0, R0, "main") + arc(O0, R0, -10, 72) + ln(O0, A, "main") + ln(O0, B, "main") + an(O0, B, A, 14) + anT(O0, B, A, 24, "α") + tx(onC(O0, R0 + 11, 31), "l", { c: "hl" }) + tx(add(mid(O0, A), P(-8, -2)), "R") + dt(O0)); };

  // --- стереометрия ---
  const box = (x, y, w, h, dx, dy, lab = {}) => { const A = P(x, y + h), B = P(x + w, y + h), C = P(x + w, y), D = P(x, y), A2 = add(A, P(dx, -dy)), B2 = add(B, P(dx, -dy)), C2 = add(C, P(dx, -dy)), D2 = add(D, P(dx, -dy));
    return pg([A, B, C, D], "main") + pl([D, D2, C2, C], "main") + ln(B, B2, "main") + ln(B2, C2, "main") + ln(A, A2, "dash") + ln(A2, B2, "dash") + ln(A2, D2, "dash") + (lab.w ? tx(add(mid(A, B), P(0, 11)), lab.w) : "") + (lab.h ? tx(add(mid(A, D), P(-9, 0)), lab.h) : "") + (lab.d ? tx(add(mid(B, B2), P(9, 5)), lab.d) : ""); };
  F.cube = () => svg(200, 140, box(46, 40, 80, 80, 34, 28, { w: "a", h: "a", d: "a" }));
  F.cuboid = () => svg(200, 140, box(24, 50, 120, 70, 34, 30, { w: "a", h: "h", d: "b" }));
  F.prism = () => { const base = [P(30, 112), P(100, 124), P(160, 104), P(150, 80), P(70, 84)], top = base.map((p) => add(p, P(0, -70)));
    return svg(200, 140, pg(top, "main") + ln(base[0], base[1], "main") + ln(base[1], base[2], "main") + ln(base[2], base[3], "dash") + ln(base[3], base[4], "dash") + ln(base[4], base[0], "dash") + base.map((p, i) => ln(p, top[i], i >= 3 ? "dash" : "main")).join("") + ln(base[0], top[0], "h") + tx(add(mid(base[0], top[0]), P(-9, 0)), "h")); };
  F.cyl = () => { const cx = 100, rx = 62, ry = 15, yt = 28, yb = 112; return svg(200, 140, `<ellipse cx="${cx}" cy="${yt}" rx="${rx}" ry="${ry}" class="main"/>` + `<path d="M${cx - rx} ${yb} A${rx} ${ry} 0 0 0 ${cx + rx} ${yb}" class="main nf"/><path d="M${cx - rx} ${yb} A${rx} ${ry} 0 0 1 ${cx + rx} ${yb}" class="dash nf"/>` + ln(P(cx - rx, yt), P(cx - rx, yb), "main") + ln(P(cx + rx, yt), P(cx + rx, yb), "main") + ln(P(cx, yt), P(cx, yb), "h") + ln(P(cx, yb), P(cx + rx, yb), "h2") + dt(P(cx, yb)) + tx(P(cx - 8, 70), "h") + tx(P(cx + 30, yb - 8), "R")); };
  F.cone = () => { const cx = 100, rx = 66, ry = 15, yb = 112, ap = P(cx, 16); return svg(200, 140, `<path d="M${cx - rx} ${yb} A${rx} ${ry} 0 0 0 ${cx + rx} ${yb}" class="main nf"/><path d="M${cx - rx} ${yb} A${rx} ${ry} 0 0 1 ${cx + rx} ${yb}" class="dash nf"/>` + ln(P(cx - rx, yb), ap, "main") + ln(P(cx + rx, yb), ap, "h2") + ln(ap, P(cx, yb), "h") + ln(P(cx, yb), P(cx + rx, yb), "dash") + ra(P(cx, yb), ap, P(cx + rx, yb), 7) + tx(P(cx - 8, 66), "h") + tx(P(cx + 32, yb + 9), "R") + tx(P(cx + 44, 58), "l", { c: "hl2" })); };
  F.pyr = () => { const A = P(30, 118), B = P(122, 124), C = P(170, 96), D = P(78, 92), S = P(98, 14), O = X(A, C, B, D);
    return svg(200, 140, ln(A, B, "main") + ln(B, C, "main") + ln(C, D, "dash") + ln(D, A, "dash") + ln(A, C, "thin dash") + ln(B, D, "thin dash") + [A, B, C].map((p) => ln(S, p, "main")).join("") + ln(S, D, "dash") + ln(S, O, "h") + dt(O, "h") + tx(add(mid(S, O), P(8, 0)), "h")); };
  F.ball = () => svg(200, 140, ci(O0, 58, "main") + `<path d="M${O0.x - 58} ${O0.y} A58 15 0 0 0 ${O0.x + 58} ${O0.y}" class="main nf"/><path d="M${O0.x - 58} ${O0.y} A58 15 0 0 1 ${O0.x + 58} ${O0.y}" class="dash nf"/>` + ln(O0, P(O0.x + 58, O0.y), "h") + dt(O0) + tx(P(O0.x + 28, O0.y - 9), "R"));

  window.EGEFIG = F;
})();
