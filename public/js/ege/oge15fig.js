/* v88: рисунки к заданиям ОГЭ 1–5 — свои, по точным числам из условия (никаких чужих картинок).
   Типы: plan (квартира / участок по клеткам), rmap (сложные дороги), tire (шины), stove (печь), paper (форматы А),
   tbl (таблица с объединёнными ячейками), note (абзац текста под рисунком). Подключаются в figOne через window.FIGX. */
(function () {
  "use strict";
  const INK = "#1d2b3a", GRID = "#c4c9d0", BLUE = "#a9d3f5", BLUE_D = "#3d78b8", HOUSE = "#cfd3d8", MARK = "#bfe0fb";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const r1 = (v) => Math.round(v * 10) / 10;
  let N = 0;
  const wrap = (w, h, inner, max) => `<svg viewBox="0 0 ${r1(w)} ${r1(h)}" width="${Math.round(max ? Math.min(w, max) : w)}" style="max-width:100%;height:auto;background:#fff;border-radius:6px;display:block;margin:8px auto" role="img" aria-label="Рисунок к заданию">${inner}</svg>`;
  const T = (x, y, s, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-size="${o.size || 16}" font-family="${o.serif ? "Times New Roman,Times,serif" : "Arial,Helvetica,sans-serif"}"${o.it ? ' font-style="italic"' : ""}${o.bold ? ' font-weight="700"' : ""} text-anchor="${o.a || "middle"}" dominant-baseline="middle" fill="${o.fill || INK}"${o.halo ? ' paint-order="stroke" stroke="#fff" stroke-width="5" stroke-linejoin="round"' : ""}${o.rot ? ` transform="rotate(${o.rot} ${r1(x)} ${r1(y)})"` : ""}>${E(s)}</text>`;
  const L = (x1, y1, x2, y2, w = 2, c = INK, dash) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
  const arrowDefs = (id) => `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${INK}"/></marker></defs>`;
  const dim = (x1, y1, x2, y2, id) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${INK}" stroke-width="1.2" marker-start="url(#${id})" marker-end="url(#${id})"/>`;

  // ---- значки ----
  const tree = (x, y, s) => { const k = s / 30; const P = (pts) => pts.map((p) => r1(x + p[0] * k) + "," + r1(y + p[1] * k)).join(" ");
    return `<polygon points="${P([[0, -16], [-8, -5], [-4, -5], [-11, 5], [-5, 5], [-13, 15], [13, 15], [5, 5], [11, 5], [4, -5], [8, -5]])}" fill="#2f9a4a" stroke="#14532d" stroke-width="1.3" stroke-linejoin="round"/>` + L(x, y + 15 * k, x, y + 21 * k, 2.6 * k, "#14532d"); };
  const flower = (x, y, s) => { const k = s / 30; let g = L(x, y + 2 * k, x, y + 15 * k, 2 * k, "#2f7d3a") + `<path d="M${r1(x)} ${r1(y + 11 * k)} q${r1(-6 * k)} ${r1(-2 * k)} ${r1(-8 * k)} ${r1(-7 * k)} q${r1(6 * k)} 0 ${r1(8 * k)} ${r1(5 * k)}" fill="#3f9a4a"/>`;
    [[-5, -6], [5, -7], [0, -1], [-6, 2], [6, 1]].forEach(([dx, dy]) => { const cx = x + dx * k, cy = y + dy * k; g += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(4.2 * k)}" fill="#e2504a" stroke="#8f1d1d" stroke-width="${r1(0.9 * k)}"/><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(1.4 * k)}" fill="#ffd36b"/>`; });
    return g; };
  const horse = (x, y, s) => { const k = s / 40; const d = "M8 11 C11 8 22 8 27 9 L31 3 L34 1 L36 3 L39 7 L38 9 L35 8 L32 11 C33 14 31 16 30 16 L32 22 L30 27 L28.5 27 L29.5 22 L27 17 C24 18 15 18 12 17 L12 22 L13 27 L11.5 27 L9.5 22 L8 17 C6 16 5.5 14 6.5 12.5 L2 19 L1 18 L5 11.5 Z";
    return `<path d="${d}" transform="translate(${r1(x - 20 * k)} ${r1(y - 14 * k)}) scale(${r1(k * 100) / 100})" fill="#d49a7a" stroke="#5b2c1a" stroke-width="${r1(1.4 / k * 10) / 10}" stroke-linejoin="round"/>`; };
  const pond = (x, y, rx, ry, rot) => `<g transform="rotate(${rot || 0} ${r1(x)} ${r1(y)})"><ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="#4a9ff0" stroke="#163f7a" stroke-width="1.5"/><ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx * 0.62)}" ry="${r1(ry * 0.5)}" fill="none" stroke="#163f7a" stroke-width="1.1" stroke-dasharray="4 3"/></g>` +
    `<path d="M${r1(x + rx * 0.55)} ${r1(y - ry * 0.9)} q2 -9 -1 -15 M${r1(x + rx * 0.55)} ${r1(y - ry * 0.9)} q4 -6 6 -10" fill="none" stroke="#163f7a" stroke-width="1.6" stroke-linecap="round"/>`;
  const pin = (x, y, t) => `<path d="M${r1(x)} ${r1(y)} C${r1(x - 6)} ${r1(y - 14)} ${r1(x - 15)} ${r1(y - 20)} ${r1(x - 15)} ${r1(y - 31)} A15 15 0 1 1 ${r1(x + 15)} ${r1(y - 31)} C${r1(x + 15)} ${r1(y - 20)} ${r1(x + 6)} ${r1(y - 14)} ${r1(x)} ${r1(y)}Z" fill="#e4e7eb" stroke="${INK}" stroke-width="1.8"/>` + T(x, y - 32, t, { size: 19, bold: 1 });

  // ---- plan: квартира или участок по клеткам. Координаты в клетках, ось y — ВНИЗ (как читается план) ----
  function plan(f) {
    const c = f.cell || 24, P = 6, w = f.w || 20, h = f.h || 12, X = (x) => P + x * c, Y = (y) => P + y * c, id = "pt" + (++N);
    const G = f.grid || [0, 0, w, h]; let g = `<defs><pattern id="${id}" width="${r1(c / 4)}" height="${r1(c / 4)}" patternUnits="userSpaceOnUse" x="${P}" y="${P}"><rect width="${r1(c / 4)}" height="${r1(c / 4)}" fill="#c9ced4"/><rect x="0.8" y="0.8" width="${r1(c / 4 - 1.6)}" height="${r1(c / 4 - 1.6)}" fill="#6f7a86"/></pattern></defs>`;
    for (let x = G[0]; x <= G[2]; x++) g += L(X(x), Y(G[1]), X(x), Y(G[3]), 1, GRID);
    for (let y = G[1]; y <= G[3]; y++) g += L(X(G[0]), Y(y), X(G[2]), Y(y), 1, GRID);
    const poly = (p) => p.map((q) => r1(X(q[0])) + "," + r1(Y(q[1]))).join(" ");
    (f.areas || []).forEach((a) => { const fill = a.k === "house" ? HOUSE : a.k === "tile" ? `url(#${id})` : a.k === "white" ? "#fff" : "none";
      g += `<polygon points="${poly(a.p)}" fill="${fill}"${a.k === "house" ? ' fill-opacity="0.82"' : ""} stroke="${a.k === "tile" ? "none" : INK}" stroke-width="${a.k === "tile" ? 0 : a.lw ?? 2.4}" stroke-linejoin="miter"/>`; }); // постройки полупрозрачные — клетки видны и под ними, как в ФИПИ
    (f.lines || []).forEach((s) => (g += L(X(s[0]), Y(s[1]), X(s[2]), Y(s[3]), s[4] || 2.4)));
    (f.walls || []).forEach((s) => (g += `<line x1="${r1(X(s[0]))}" y1="${r1(Y(s[1]))}" x2="${r1(X(s[2]))}" y2="${r1(Y(s[3]))}" stroke="${INK}" stroke-width="2.6" stroke-linecap="square"/>`));
    (f.wins || []).forEach((s) => { const hz = s[1] === s[3], t = c * 0.24; g += hz ? `<rect x="${r1(X(s[0]))}" y="${r1(Y(s[1]) - t / 2)}" width="${r1((s[2] - s[0]) * c)}" height="${r1(t)}" fill="${BLUE}" stroke="${BLUE_D}" stroke-width="1.2"/>` : `<rect x="${r1(X(s[0]) - t / 2)}" y="${r1(Y(s[1]))}" width="${r1(t)}" height="${r1((s[3] - s[1]) * c)}" fill="${BLUE}" stroke="${BLUE_D}" stroke-width="1.2"/>`; });
    (f.doors || []).forEach((s) => (g += L(X(s[0]), Y(s[1]), X(s[2]), Y(s[3]), 1.8)));
    (f.trees || []).forEach((p) => (g += tree(X(p[0]), Y(p[1]) - c * 0.15, c * 1.15)));
    (f.flowers || []).forEach((p) => (g += flower(X(p[0]), Y(p[1]) - c * 0.1, c * 0.95)));
    (f.texts || []).forEach((t) => (g += T(X(t.x), Y(t.y), t.t, { size: t.size || Math.round(c * 0.72), rot: t.rot, halo: 1 })));
    const mr = (f.mr || 0.8) * c; (f.marks || []).forEach((m) => (g += `<circle cx="${r1(X(m.x))}" cy="${r1(Y(m.y))}" r="${r1(mr)}" fill="${f.mfill || MARK}" stroke="${INK}" stroke-width="1.6"/>` + T(X(m.x), Y(m.y) + 1, m.t, { size: Math.round(mr * 1.15), bold: 1 })));
    // условные обозначения
    const lg = f.legend; if (lg) { const lx = lg.x; (lg.items || []).forEach((it) => { const y = it.y, cx = X(lx), lab = (yy) => T(cx, Y(yy), it.t, { size: Math.round(c * 0.72), halo: 1 });
      if (it.k === "door") g += L(X(lx - 2), Y(y), X(lx - 1), Y(y), 2.6) + L(X(lx + 1), Y(y), X(lx + 2), Y(y), 2.6) + L(X(lx + 1), Y(y), X(lx - 0.75), Y(y - 0.55), 1.8) + lab(y + 1.1);
      else if (it.k === "win") g += L(X(lx - 2), Y(y), X(lx + 2), Y(y), 2.6) + `<rect x="${r1(X(lx - 1))}" y="${r1(Y(y) - c * 0.12)}" width="${r1(2 * c)}" height="${r1(c * 0.24)}" fill="${BLUE}" stroke="${BLUE_D}" stroke-width="1.2"/>` + lab(y + 1.1);
      else if (it.k === "scale") g += L(X(lx - 0.5), Y(y), X(lx + 0.5), Y(y), 2.4) + L(X(lx - 0.5), Y(y) - 5, X(lx - 0.5), Y(y) + 5, 2.4) + L(X(lx + 0.5), Y(y) - 5, X(lx + 0.5), Y(y) + 5, 2.4) + lab(y + 1.15);
      else if (it.k === "cells") { for (let i = -1; i <= 1; i++) g += `<rect x="${r1(X(lx + i - 0.5))}" y="${r1(Y(y - 0.5))}" width="${c}" height="${c}" fill="#fff" stroke="${GRID}"/>`; g += L(X(lx - 0.5), Y(y + 0.3), X(lx + 0.5), Y(y + 0.3), 2.4) + L(X(lx - 0.5), Y(y + 0.3) - 5, X(lx - 0.5), Y(y + 0.3) + 5, 2.4) + L(X(lx + 0.5), Y(y + 0.3) - 5, X(lx + 0.5), Y(y + 0.3) + 5, 2.4) + lab(y + 1.4); }
      else if (it.k === "tile") { for (let i = -1; i <= 1; i++) g += `<rect x="${r1(X(lx + i - 0.5))}" y="${r1(Y(y - 0.5))}" width="${c}" height="${c}" fill="${i ? "#fff" : `url(#${id})`}" stroke="${GRID}"/>`; g += lab(y + 1.15); }
      else if (it.k === "flower") g += flower(cx, Y(y) - c * 0.2, c * 0.95) + lab(y + 1.15);
      else if (it.k === "trees") g += tree(cx - c * 0.85, Y(y) - c * 0.1, c * 0.95) + tree(cx, Y(y) - c * 0.25, c * 0.95) + tree(cx + c * 0.85, Y(y) - c * 0.1, c * 0.95) + lab(y + 1.25);
      else if (it.k === "house") g += `<rect x="${r1(cx - c * 0.9)}" y="${r1(Y(y) - c * 0.5)}" width="${r1(c * 1.8)}" height="${c}" fill="${HOUSE}" stroke="${INK}" stroke-width="2"/>` + lab(y + 1.15);
      else if (it.t) g += lab(y); }); }
    return wrap(X(w) + P, Y(h) + P, g);
  }

  // ---- rmap: «сложные дороги» без клеток. Координаты в км (ось y вниз), k — пикселей на км ----
  function rmap(f) {
    const k = f.k || 11, ox = f.ox || 30, oy = f.oy || 70, X = (x) => ox + x * k, Y = (y) => oy + y * k; let g = "";
    const river = (pts) => { let d = `M${r1(X(pts[0][0]))} ${r1(Y(pts[0][1]))}`; for (let i = 1; i < pts.length; i++) { const p0 = pts[i - 1], p1 = pts[i], m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]; d += ` Q${r1(X(p0[0]))} ${r1(Y(p0[1]))} ${r1(X(m[0]))} ${r1(Y(m[1]))}`; } const e = pts[pts.length - 1]; d += ` T${r1(X(e[0]))} ${r1(Y(e[1]))}`; return d; };
    if (f.river) { const d = river(f.river); g += `<path d="${d}" fill="none" stroke="#163f7a" stroke-width="8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#4a9ff0" stroke-width="5" stroke-linecap="round"/>`; }
    (f.ponds || []).forEach((p) => (g += pond(X(p.x), Y(p.y), p.rx * k, p.ry * k, p.rot)));
    (f.dirt || []).forEach((s) => (g += L(X(s[0]), Y(s[1]), X(s[2]), Y(s[3]), 1.8, INK, "8 6")));
    (f.roads || []).forEach((s) => { const x1 = X(s[0]), y1 = Y(s[1]), x2 = X(s[2]), y2 = Y(s[3]); g += L(x1, y1, x2, y2, 11, INK) + L(x1, y1, x2, y2, 8, "#8d98a3") + L(x1, y1, x2, y2, 1.4, INK, "9 6"); });
    (f.bridges || []).forEach((b) => { const x = X(b.x), y = Y(b.y), v = b.v; const a = (s) => v ? `<path d="M${r1(x + s * 11)} ${r1(y - 20)} Q${r1(x + s * 5)} ${r1(y)} ${r1(x + s * 11)} ${r1(y + 20)}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-dasharray="4 3"/>` : `<path d="M${r1(x - 20)} ${r1(y + s * 11)} Q${r1(x)} ${r1(y + s * 5)} ${r1(x + 20)} ${r1(y + s * 11)}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-dasharray="4 3"/>`; g += a(-1) + a(1); });
    (f.stables || []).forEach((s) => (g += horse(X(s.x), Y(s.y), s.s || 44)));
    (f.pins || []).forEach((p) => (g += pin(X(p.x), Y(p.y), p.t)));
    let W = Math.max(...(f.roads || [[0, 0, 0, 0]]).flatMap((s) => [X(s[0]), X(s[2])])) + 30, H = Math.max(...(f.roads || [[0, 0, 0, 0]]).flatMap((s) => [Y(s[1]), Y(s[3])])) + 14;
    if (f.legend) { const lx = X(f.legend.x), ly = Y(f.legend.y), rows = [["road", "шоссе"], ["dirt", "просёлочная дорога"], ["bridge", "мост"], ["river", "река"], ["pond", "пруд"], ["stable", "конюшня"]].filter((r) => !f.legend.skip || !f.legend.skip.includes(r[0])), rh = 34, lw = 236;
      g += `<rect x="${r1(lx)}" y="${r1(ly)}" width="${lw}" height="${rows.length * rh + 14}" fill="#fff" stroke="${INK}" stroke-width="1.6"/>`;
      rows.forEach(([key, t], i) => { const cy = ly + 24 + i * rh, sx = lx + 14;
        if (key === "road") g += L(sx, cy, sx + 40, cy, 11) + L(sx, cy, sx + 40, cy, 8, "#8d98a3") + L(sx + 4, cy, sx + 36, cy, 1.4, INK, "9 6");
        if (key === "dirt") g += L(sx, cy, sx + 40, cy, 1.8, INK, "8 6");
        if (key === "bridge") g += `<path d="M${sx} ${cy - 9} Q${sx + 20} ${cy - 3} ${sx + 40} ${cy - 9} M${sx} ${cy + 9} Q${sx + 20} ${cy + 3} ${sx + 40} ${cy + 9}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-dasharray="4 3"/>`;
        if (key === "river") g += `<path d="M${sx} ${cy} q10 -10 20 0 t20 0" fill="none" stroke="#163f7a" stroke-width="8" stroke-linecap="round"/><path d="M${sx} ${cy} q10 -10 20 0 t20 0" fill="none" stroke="#4a9ff0" stroke-width="5" stroke-linecap="round"/>`;
        if (key === "pond") g += pond(sx + 18, cy + 2, 18, 9, -10);
        if (key === "stable") g += horse(sx + 20, cy, 40);
        g += T(sx + 56, cy, t, { a: "start", size: 15 }); });
      W = Math.max(W, lx + lw + 8); H = Math.max(H, ly + rows.length * rh + 22); }
    return wrap(W, H, g);
  }

  // ---- tire: рис. 1 — маркировка на боковине, рис. 2 — колесо в разрезе с размерами B, H, d, D ----
  function tire(f) {
    const mk = f.mark || "195/65 R15", id = "ta" + (++N), tp = "tp" + N; let g = arrowDefs(id);
    // рис. 1: верхняя половина шины с протектором и надписью по дуге
    const cx = 150, cy = 210, R1 = 128, R2 = 96, R3 = 74; let tread = "";
    for (let i = 0; i < 24; i++) { const a = Math.PI + (i / 24) * Math.PI, a2 = a + Math.PI / 48; tread += `<path d="M${r1(cx + R1 * Math.cos(a))} ${r1(cy + R1 * Math.sin(a))} L${r1(cx + (R1 + 8) * Math.cos(a))} ${r1(cy + (R1 + 8) * Math.sin(a))} L${r1(cx + (R1 + 8) * Math.cos(a2))} ${r1(cy + (R1 + 8) * Math.sin(a2))} L${r1(cx + R1 * Math.cos(a2))} ${r1(cy + R1 * Math.sin(a2))}Z" fill="#45505b" stroke="#1d2b3a" stroke-width="1"/>`; }
    g += tread + `<path d="M${cx - R1} ${cy} A${R1} ${R1} 0 0 1 ${cx + R1} ${cy} L${cx + R3} ${cy} A${R3} ${R3} 0 0 0 ${cx - R3} ${cy}Z" fill="#45505b" stroke="${INK}" stroke-width="2"/>`;
    g += `<path d="M${cx - R3 - 8} ${cy} A${R3 + 8} ${R3 + 8} 0 0 1 ${cx + R3 + 8} ${cy} L${cx + R3} ${cy} A${R3} ${R3} 0 0 0 ${cx - R3} ${cy}Z" fill="#c9ced4" stroke="${INK}" stroke-width="1.4"/>`;
    g += `<defs><path id="${tp}" d="M${cx - R2 - 8} ${cy} A${R2 + 8} ${R2 + 8} 0 0 1 ${cx + R2 + 8} ${cy}"/></defs><text font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="22" fill="#fff" letter-spacing="1"><textPath href="#${tp}" startOffset="50%" text-anchor="middle">${E(mk)}</textPath></text>`;
    g += T(cx, 326, "Рис. 1", { serif: 1, it: 1, size: 17 });
    // рис. 2: шина (протектор слева, боковина с отверстием справа) и диск в перспективе
    const ox = 440, top = 40, bot = 262, mid = (top + bot) / 2, tw = 40, hole = 70, cp = "tc" + N; // tw — полуширина шины, hole — полудиаметр диска
    g += `<defs><clipPath id="${cp}"><rect x="${ox}" y="${top}" width="${tw * 2}" height="${bot - top}" rx="${tw}" ry="40"/></clipPath></defs>`;
    g += `<rect x="${ox}" y="${top}" width="${tw * 2}" height="${bot - top}" rx="${tw}" ry="40" fill="#3b4550"/>`;
    let tr = ""; for (let y = top - 10; y < bot + 10; y += 15) tr += `<path d="M${ox + 2} ${y} L${ox + tw * 0.62} ${y + 9} L${ox + tw * 1.25} ${y}" fill="none" stroke="#c9d0d6" stroke-width="2.4" stroke-linejoin="round"/>`;
    g += `<g clip-path="url(#${cp})">${tr}<rect x="${ox + tw * 1.25}" y="${top}" width="${tw}" height="${bot - top}" fill="#56616c"/><path d="M${ox + tw * 1.25} ${top} V${bot}" stroke="${INK}" stroke-width="1.5"/></g>`;
    g += `<rect x="${ox}" y="${top}" width="${tw * 2}" height="${bot - top}" rx="${tw}" ry="40" fill="none" stroke="${INK}" stroke-width="2.2"/>`;
    g += `<ellipse cx="${ox + tw * 1.62}" cy="${mid}" rx="12" ry="${hole}" fill="#0f1720" stroke="#e7eaed" stroke-width="2"/>`;
    // диск: задний обод, «бочка», передний обод, лицевая часть со ступицей и окнами
    const dx = ox + tw * 2 + 84, rx = 50, ry = hole + 12;
    g += `<ellipse cx="${dx + 18}" cy="${mid}" rx="${rx}" ry="${ry}" fill="#b9c1c8" stroke="${INK}" stroke-width="1.6"/><rect x="${dx}" y="${mid - ry}" width="18" height="${ry * 2}" fill="#b9c1c8"/>`;
    g += L(dx, mid - ry, dx + 18, mid - ry, 1.6) + L(dx, mid + ry, dx + 18, mid + ry, 1.6);
    g += `<ellipse cx="${dx}" cy="${mid}" rx="${rx}" ry="${ry}" fill="#f3f5f7" stroke="${INK}" stroke-width="2"/><ellipse cx="${dx + 3}" cy="${mid}" rx="${rx - 9}" ry="${ry - 11}" fill="#dfe4e9" stroke="${INK}" stroke-width="1.3"/>`;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * Math.PI - Math.PI / 2 + 0.63, sx = dx + 3 + 27 * Math.cos(a), sy = mid + 44 * Math.sin(a); g += `<ellipse cx="${r1(sx)}" cy="${r1(sy)}" rx="7" ry="12" transform="rotate(${r1((a * 180) / Math.PI + 90)} ${r1(sx)} ${r1(sy)})" fill="#7d8892" stroke="${INK}" stroke-width="1.2"/>`; }
    g += `<ellipse cx="${dx + 4}" cy="${mid}" rx="14" ry="20" fill="#c4cbd2" stroke="${INK}" stroke-width="1.5"/><ellipse cx="${dx + 5}" cy="${mid}" rx="5" ry="7" fill="#45505b"/>`;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * Math.PI; g += `<circle cx="${r1(dx + 4 + 9 * Math.cos(a))}" cy="${r1(mid + 13 * Math.sin(a))}" r="1.8" fill="${INK}"/>`; }
    g += L(ox + tw * 1.62, mid - hole, dx + 6, mid - hole, 1.2, INK, "6 4") + L(ox + tw * 1.62, mid + hole, dx + 6, mid + hole, 1.2, INK, "6 4");
    // размеры
    const xD = ox - 74, xd = ox - 20, xm = (xD + xd) / 2; g += L(xD - 8, top, ox + 4, top, 1) + L(xD - 8, bot, ox + 4, bot, 1) + L(xd - 6, mid - hole, ox + tw, mid - hole, 1) + L(xd - 6, mid + hole, ox + tw, mid + hole, 1);
    g += dim(xD, top, xD, bot, id) + dim(xd, top, xd, mid - hole, id) + dim(xd, mid - hole, xd, mid + hole, id) + dim(xd, mid + hole, xd, bot, id);
    g += T(xD - 14, mid, "D", { serif: 1, it: 1, size: 21 }) + T(xm, mid, "d", { serif: 1, it: 1, size: 21 }) + T(xm, (top + mid - hole) / 2, "H", { serif: 1, it: 1, size: 21 }) + T(xm, (bot + mid + hole) / 2, "H", { serif: 1, it: 1, size: 21 });
    g += L(ox, bot - 6, ox, bot + 22, 1) + L(ox + tw * 2, bot - 6, ox + tw * 2, bot + 22, 1) + dim(ox, bot + 16, ox + tw * 2, bot + 16, id) + T(ox + tw, bot + 34, "B", { serif: 1, it: 1, size: 21 });
    g += T(ox + 120, bot + 64, "Рис. 2", { serif: 1, it: 1, size: 17 });
    return wrap(dx + 84, bot + 80, g, 660);
  }

  // ---- stove: рис. 1 — печь, рис. 2 — чертёж передней панели: кожух с аркой (центр — середина основания) ----
  function stove(f) {
    const b = +f.b || 60, h = +f.h || 40, R = Math.sqrt((b / 2) ** 2 + h * h), id = "sa" + (++N), hid = "sh" + N; let g = arrowDefs(id) + `<defs><pattern id="${hid}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="${INK}" stroke-width="1.1"/></pattern></defs>`;
    // рис. 1 (иллюстрация, без размеров)
    const sx = 40, sy = 40; g += `<path d="M${sx + 14} ${sy + 18} L${sx + 120} ${sy + 18} L${sx + 134} ${sy + 4} L${sx + 28} ${sy + 4}Z" fill="#c4cbd2" stroke="${INK}" stroke-width="2"/><ellipse cx="${sx + 78}" cy="${sy + 11}" rx="12" ry="3.5" fill="#1d2b3a"/>`;
    g += `<rect x="${sx + 14}" y="${sy + 18}" width="106" height="186" fill="#56616c" stroke="${INK}" stroke-width="2"/><path d="M${sx + 120} ${sy + 18} L${sx + 134} ${sy + 4} L${sx + 134} ${sy + 190} L${sx + 120} ${sy + 204}Z" fill="#3c4650" stroke="${INK}" stroke-width="2"/>`;
    g += `<rect x="${sx + 36}" y="${sy + 18}" width="62" height="186" fill="#b8bfc6" stroke="${INK}" stroke-width="1.5"/><rect x="${sx + 40}" y="${sy + 132}" width="54" height="52" fill="#2b333b" stroke="${INK}" stroke-width="1.5"/><rect x="${sx + 40}" y="${sy + 186}" width="54" height="8" fill="#e7eaed" stroke="${INK}" stroke-width="1"/>`;
    g += `<path d="M${sx} ${sy + 214} L${sx} ${sy + 112} Q${sx + 67} ${sy + 72} ${sx + 134} ${sy + 112} L${sx + 134} ${sy + 214} L${sx + 124} ${sy + 222} L${sx + 124} ${sy + 120} Q${sx + 67} ${sy + 86} ${sx + 10} ${sy + 120} L${sx + 10} ${sy + 222}Z" fill="#8c96a0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
    g += T(sx + 67, sy + 252, "Рис. 1", { serif: 1, it: 1, size: 17 });
    // рис. 2 (чертёж в масштабе)
    const s = 140 / b, x0 = 260, base = 280, cx = x0 + (b * s) / 2, X = (u) => x0 + u * s, Yv = (v) => base - v * s, topY = Yv(Math.max(R + 34, h * 2.1));
    const half = b / 2, ang = Math.atan2(h, half), arc = `M${r1(X(0))} ${r1(Yv(h))} A${r1(R * s)} ${r1(R * s)} 0 0 1 ${r1(X(b))} ${r1(Yv(h))}`;
    const dw = b * 0.5, dh = h * 0.72; // дверца топки — без штриховки
    g += `<rect x="${r1(X(0))}" y="${r1(topY)}" width="${r1(b * s)}" height="${r1(base - topY)}" fill="#fff" stroke="${INK}" stroke-width="2"/>`;
    g += `<path d="M${r1(X(0))} ${base} L${r1(X(0))} ${r1(Yv(h))} A${r1(R * s)} ${r1(R * s)} 0 0 1 ${r1(X(b))} ${r1(Yv(h))} L${r1(X(b))} ${base}Z" fill="url(#${hid})" stroke="${INK}" stroke-width="2"/>`;
    g += `<rect x="${r1(cx - (dw * s) / 2)}" y="${r1(Yv(dh))}" width="${r1(dw * s)}" height="${r1(dh * s)}" fill="#fff" stroke="${INK}" stroke-width="2"/>`;
    // пламя
    const fx = cx, fy = (topY + Yv(R)) / 2; g += `<path d="M${fx} ${r1(fy - 16)} C${fx + 14} ${r1(fy - 4)} ${fx + 12} ${r1(fy + 13)} ${fx} ${r1(fy + 14)} C${fx - 12} ${r1(fy + 13)} ${fx - 13} ${r1(fy)} ${fx - 5} ${r1(fy - 7)} C${fx - 5} ${r1(fy)} ${fx - 2} ${r1(fy + 2)} ${fx} ${r1(fy + 1)} C${fx + 2} ${r1(fy - 5)} ${fx - 2} ${r1(fy - 10)} ${fx} ${r1(fy - 16)}Z" fill="#e2504a" stroke="${INK}" stroke-width="1.5"/>`;
    // выносные линии и размеры
    g += L(X(0) - 26, base, X(b) + 26, base, 1.6) + L(X(0) - 26, Yv(h), X(0), Yv(h), 1.6) + L(X(b), Yv(h), X(b) + 26, Yv(h), 1.6);
    g += dim(X(0) - 16, base, X(0) - 16, Yv(h), id) + T(X(0) - 34, (base + Yv(h)) / 2, String(h).replace(".", ","), { serif: 1, size: 17 });
    g += L(X(0), base, X(0), base + 26, 1) + L(X(b), base, X(b), base + 26, 1) + dim(X(0), base + 18, X(b), base + 18, id) + T(cx, base + 34, String(b).replace(".", ","), { serif: 1, size: 17 });
    const th = Math.PI / 2 + (Math.PI / 2 - ang) * 0.55, ex = cx + R * s * Math.cos(th), ey = base - R * s * Math.sin(th);
    g += `<line x1="${r1(cx)}" y1="${base}" x2="${r1(ex)}" y2="${r1(ey)}" stroke="${INK}" stroke-width="1.2" marker-end="url(#${id})"/>`;
    g += T(cx + (ex - cx) * 0.78 + 12, base + (ey - base) * 0.78, "R", { serif: 1, it: 1, size: 18, halo: 1 });
    // подписи-выноски
    const tx = X(b) + 30, ay = Yv(R) + 8, axp = cx + 22; g += L(axp, ay, tx, Yv(R) - 12, 1.1) + L(tx, Yv(R) - 12, tx + 104, Yv(R) - 12, 1.1) + T(tx + 52, Yv(R) - 24, "арка кожуха", { serif: 1, size: 16 });
    const dy = Yv(dh / 2); g += L(cx + 4, dy, tx, Yv(h * 0.6), 1.1) + L(tx, Yv(h * 0.6), tx + 104, Yv(h * 0.6), 1.1) + T(tx + 52, Yv(h * 0.6) - 12, "дверца топки", { serif: 1, size: 16 });
    g += T(cx, base + 62, "Рис. 2", { serif: 1, it: 1, size: 17 });
    return wrap(tx + 116, base + 78, g, 620);
  }

  // ---- paper: лист А0 и как он режется на А1 … А5 ----
  function paper(f) {
    const W = 336, H = Math.round(W / Math.SQRT2), x0 = 20, y0 = 34; let g = "";
    const box = (x, y, w, h) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="${INK}" stroke-width="1.2" stroke-dasharray="6 4"/>`;
    g += `<rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="#fbfbfe" stroke="${INK}" stroke-width="2.2"/>`;
    const hw = W / 2; g += L(x0 + hw, y0 - 14, x0 + hw, y0 + H, 1.4, INK, "7 5");
    // ножницы
    g += `<g transform="translate(${x0 + hw} ${y0 - 18})"><circle cx="-6" cy="-9" r="4" fill="none" stroke="${INK}" stroke-width="1.6"/><circle cx="6" cy="-9" r="4" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M-3 -6 L4 6 M3 -6 L-4 6" stroke="${INK}" stroke-width="1.6"/></g>`;
    g += T(x0 + hw + hw / 2, y0 + H / 2, "A1", { serif: 1, size: 44 });
    const hh = H / 2; g += L(x0, y0 + hh, x0 + hw, y0 + hh, 1.4, INK, "7 5") + T(x0 + hw / 2, y0 + hh + hh / 2, "A2", { serif: 1, size: 34 });
    const q = hw / 2; g += L(x0 + q, y0, x0 + q, y0 + hh, 1.4, INK, "7 5") + T(x0 + q + q / 2, y0 + hh / 2, "A3", { serif: 1, size: 26 });
    const e = hh / 2; g += L(x0, y0 + e, x0 + q, y0 + e, 1.4, INK, "7 5") + T(x0 + q / 2, y0 + e + e / 2, "A4", { serif: 1, size: 20 });
    const z = q / 2; g += L(x0 + z, y0, x0 + z, y0 + e, 1.4, INK, "7 5") + T(x0 + z / 2, y0 + e / 2, "A5", { serif: 1, size: 15 }) + T(x0 + z + z / 2, y0 + e / 2, "A5", { serif: 1, size: 15 });
    g += T(x0 + W - 8, y0 + H - 16, "A0", { serif: 1, size: 18, a: "end", bold: 1 });
    return wrap(W + x0 * 2, H + y0 + 16, g, 420);
  }

  // ---- tbl: таблица; ячейка — строка или { t, cs, rs }; head — сколько первых строк — шапка ----
  function tbl(f) {
    const R = (f.rows || []).filter(Array.isArray); if (!R.length) return ""; const hd = f.head ?? 1;
    return `<div style="overflow-x:auto;margin:10px 0"><table style="border-collapse:collapse;background:#fff;color:#111;font-family:'Times New Roman',Times,serif;font-size:17px;margin:0 auto">${R.map((r, i) => `<tr>${r.map((c) => { const o = c && typeof c === "object" ? c : { t: c };
      return `<td${o.cs ? ` colspan="${o.cs}"` : ""}${o.rs ? ` rowspan="${o.rs}"` : ""} style="border:1px solid #111;padding:5px 12px;height:30px;text-align:${o.l ? "left" : "center"};${i < hd ? "background:#f1f1f6;" : ""}">${E(o.t).replace(/\n/g, "<br>")}</td>`; }).join("")}</tr>`).join("")}</table></div>`;
  }
  const note = (f) => `<div class="gxt" style="margin:8px 0">${E(f.t || f.text || "").replace(/(\d) (км|кг|м|см|мм|руб|мин|SMS|ГБ|Мб)/g, "$1\u00a0$2")}</div>`;

  window.FIGX = Object.assign(window.FIGX || {}, { plan, rmap, tire, stove, paper, tbl, note });
})();
