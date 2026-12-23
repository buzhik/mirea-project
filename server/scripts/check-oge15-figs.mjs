// v88: проверка рисунков ОГЭ 1–5 по тому, что реально рисует сайт (клетки комнат, плитка, дороги, река, точки графиков). Запуск: node scripts/check-oge15-figs.mjs
// Проверка рисунков ОГЭ 1–5 по НАРИСОВАННОМУ: берём SVG, который реально строит сайт, и данные рисунка.
import fs from "node:fs";
import { buildOge15 } from "../src/bank/oge15.js";
const ROOT = new URL("../../", import.meta.url).pathname;
const html = fs.readFileSync(ROOT + "src/tutor.html", "utf8");
const grab = (name) => { const i = html.indexOf("function " + name + "("), j = html.indexOf("\nfunction ", i + 10); return html.slice(i, j); };
const FG = { ink: "#111", grid: "#c9c9c9" }, esc = (s) => String(s), svgWrap = (w, h, g) => `<svg w="${w}" h="${h}">${g}</svg>`;
const figDual = eval("(" + grab("figDual").replace(/^function figDual/, "function") + ")");
const figMap = eval("(" + grab("figMap").replace(/^function figMap/, "function") + ")");
globalThis.window = {}; eval(fs.readFileSync(ROOT + "public/js/ege/oge15fig.js", "utf8"));
const FIGX = window.FIGX;
let errs = 0, oks = 0; const say = (ok, msg) => { if (ok) oks++; else { errs++; console.log("  ✗ " + msg); } };
const B = buildOge15();

// ---------- 1. Мобильный интернет: снимаем координаты точек с готового SVG и переводим обратно в значения ----------
for (const b of B.filter((x) => x.ty === 6)) {
  const f = b.block.fig[0], svg = figDual(f);
  const pl = [...svg.matchAll(/<polyline points="([^"]+)"/g)].map((m) => m[1].split(" ").map((p) => p.split(",").map(Number)));
  const T = 46, H = 330, YA = (y) => ((T + H - y) / H) * 400, YB = (y) => ((T + H - y) / H) * 4, X = (x) => (x - 66) / 46;
  const mins = pl[0].map((p) => YA(p[1])), gbs = pl[1].map((p) => YB(p[1])), xs = pl[0].map((p) => X(p[0]));
  say(xs.every((x, i) => Math.abs(x - (i + 1)) < 1e-6), `${b.id}: месяцы не на своих вертикалях`);
  say(mins.every((v, i) => Math.abs(v - f.left.values[i]) < 1e-6), `${b.id}: минуты на графике ≠ данным`);
  say(gbs.every((v, i) => Math.abs(v - f.right.values[i]) < 1e-6), `${b.id}: гигабайты на графике ≠ данным`);
  // каждая точка — на линии сетки (шаг 25 мин / 0,25 ГБ), чтобы её можно было однозначно прочитать
  say(f.left.values.every((v) => v % 25 === 0) && f.right.values.every((v) => Math.abs(v * 4 - Math.round(v * 4)) < 1e-9), `${b.id}: точка не на линии сетки`);
  const dots = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="3\.6"/g)].length; say(dots === 24, `${b.id}: точек ${dots}, ожидали 24`);
  const bold = [...svg.matchAll(/stroke-width="2\.6"/g)].length; say(bold === 1, `${b.id}: жирная линия лимита`);
  // наложения точек минут и ГБ (одинаковая высота в одном месяце) — читать трудно
  const over = f.left.values.map((v, i) => Math.abs(v / 100 - f.right.values[i]) < 0.13 ? i + 1 : 0).filter(Boolean);
  console.log(`${b.id} мобильный: минуты ${mins.join(",")} | ГБ ${gbs.join(",")}${over.length ? " | точки почти совпадают в месяцах " + over.join(",") : ""}`);
}

// ---------- 2. Квартиры: стены из рисунка → заливка клеток от каждой цифры ----------
for (const b of B.filter((x) => x.ty === 3)) {
  const f = b.block.fig[0], W = 33, Hh = 18;
  // барьеры между клетками: hz[y][x] — горизонтальный отрезок (x..x+1, y); vt[y][x] — вертикальный (x, y..y+1)
  const hz = Array.from({ length: Hh + 1 }, () => Array(W).fill(0)), vt = Array.from({ length: Hh }, () => Array(W + 1).fill(0));
  const seg = (x1, y1, x2, y2) => { if (y1 === y2) for (let x = Math.min(x1, x2); x < Math.max(x1, x2); x++) hz[y1][x] = 1; else for (let y = Math.min(y1, y2); y < Math.max(y1, y2); y++) vt[y][x1] = 1; };
  [...f.walls, ...f.wins].forEach((s) => seg(...s));
  // проёмы дверей: створка от петли; закрываем проём, чтобы найти помещения
  const gaps = f.doors.map(([hx, hy, ex, ey]) => { const dx = ex - hx, dy = ey - hy, n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) * 1.2)); const onH = hz[hy] && (hz[hy][hx] || hz[hy][hx - 1]) && Math.abs(dx) > Math.abs(dy); return onH || Math.abs(dx) > Math.abs(dy) ? [hx, hy, hx + Math.sign(dx) * n, hy] : [hx, hy, hx, hy + Math.sign(dy) * n]; });
  gaps.forEach((g) => seg(...g));
  const id = Array.from({ length: Hh }, () => Array(W).fill(-1)); let rooms = [];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (id[y][x] < 0) { const k = rooms.length, st = [[x, y]]; id[y][x] = k; let n = 0;
    while (st.length) { const [cx, cy] = st.pop(); n++; const go = (nx, ny, blk) => { if (nx < 0 || ny < 0 || nx >= W || ny >= Hh || blk || id[ny][nx] >= 0) return; id[ny][nx] = k; st.push([nx, ny]); };
      go(cx + 1, cy, vt[cy][cx + 1]); go(cx - 1, cy, vt[cy][cx]); go(cx, cy + 1, hz[cy + 1][cx]); go(cx, cy - 1, hz[cy][cx]); }
    rooms.push(n); }
  const lab = Object.fromEntries(f.marks.map((m) => [m.t, rooms[id[Math.floor(m.y)][Math.floor(m.x)]]]));
  const roomOf = (m) => id[Math.floor(m.y)][Math.floor(m.x)];
  say(new Set(f.marks.map(roomOf)).size === 8 && rooms.length === 8, `${b.id}: помещений ${rooms.length}, цифры в разных помещениях — ${new Set(f.marks.map(roomOf)).size}`);
  // какие помещения соединяет каждая дверь
  const rid = Object.fromEntries(f.marks.map((m) => [roomOf(m), m.t]));
  const links = gaps.map(([x1, y1, x2, y2]) => { if (y1 === y2) { const x = Math.min(x1, x2); return [y1 > 0 ? rid[id[y1 - 1][x]] : "улица", y1 < Hh ? rid[id[y1][x]] : "улица"]; } const y = Math.min(y1, y2); return [x1 > 0 ? rid[id[y][x1 - 1]] : "улица", x1 < W ? rid[id[y][x1]] : "улица"]; });
  console.log(`${b.id} квартира: клеток по цифрам ${JSON.stringify(lab)} | двери: ${links.map((l) => l.join("–")).join(", ")}`);
  b._flat = { lab, links };
}

// ---------- 3. Участки: плитка, постройки, расстояния — по нарисованным многоугольникам ----------
const area = (p) => Math.abs(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) / 2;
for (const b of B.filter((x) => x.ty === 4)) {
  const f = b.block.fig[0], q = 8, grid = new Set(); // плитку растрируем на 1/8 клетки, чтобы поймать наложения
  let raw = 0; f.areas.filter((a) => a.k === "tile").forEach((a) => { const xs = a.p.map((p) => p[0]), ys = a.p.map((p) => p[1]); raw += area(a.p);
    for (let x = Math.min(...xs) * q; x < Math.max(...xs) * q; x++) for (let y = Math.min(...ys) * q; y < Math.max(...ys) * q; y++) grid.add(x + ":" + y); });
  const tileCells = grid.size / q / q, overlap = raw - tileCells;
  // плитка не должна залезать на постройки
  const houses = f.areas.filter((a) => a.k === "house"); let under = 0;
  for (const k of grid) { const [x, y] = k.split(":").map(Number), px = (x + 0.5) / q, py = (y + 0.5) / q; if (houses.some((h) => { const xs = h.p.map((p) => p[0]), ys = h.p.map((p) => p[1]); return h.p.length === 4 && px > Math.min(...xs) && px < Math.max(...xs) && py > Math.min(...ys) && py < Math.max(...ys); })) under++; }
  const markAt = (t) => f.marks.find((m) => m.t === t);
  const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const objOf = (m) => f.areas.find((a) => (a.k === "house" || a.k === "none") && inPoly(a.p, m.x, m.y));
  const objs = Object.fromEntries(f.marks.map((m) => { const o = objOf(m); return [m.t, o ? area(o.p) : "—"]; }));
  // мангал: цифра стоит рядом с маленьким прямоугольником
  const grill = f.areas.find((a) => a.k === "house" && area(a.p) < 1.5);
  // кратчайшее расстояние гараж–дом (в клетках): по вершинам и сторонам
  const lab = b.see; const gar = f.areas.find((a) => a.k === "house" && area(a.p) === 10), house = f.areas.find((a) => a.k === "house" && a.p.length === 8);
  const dPS = (p, a, c) => { const [x, y] = p, [x1, y1] = a, [x2, y2] = c, L = (x2 - x1) ** 2 + (y2 - y1) ** 2, t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / L)); return Math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1)); };
  let md = 1e9; for (const p of gar.p) for (let i = 0; i < house.p.length; i++) md = Math.min(md, dPS(p, house.p[i], house.p[(i + 1) % house.p.length])); for (const p of house.p) for (let i = 0; i < 4; i++) md = Math.min(md, dPS(p, gar.p[i], gar.p[(i + 1) % 4]));
  // ворота: разрыв левой стены
  const left = f.lines.filter((l) => l[0] === 3 && l[2] === 3 && (l[4] == null)); const gate = 10 - 8;
  say(Math.abs(tileCells * 4 - 107) < 1e-9 && overlap < 1e-9 && under === 0, `${b.id}: плитка ${tileCells * 4} м² (наложения ${overlap}, под постройками ${under})`);
  say(Math.abs(md * 2 - 10) < 1e-9, `${b.id}: гараж–дом ${md * 2} м`);
  console.log(`${b.id} участок: плитка ${tileCells} клеток = ${tileCells * 4} м², наложений ${overlap}; площади по цифрам (клеток): ${JSON.stringify(objs)}; гараж–дом ${md} кл = ${md * 2} м; мангал ${grill ? area(grill.p) + " кл" : "нет"}`);
  b._plot = { objs };
}

// ---------- 4. Дороги: координаты меток и дорог на рисунке ----------
for (const b of B.filter((x) => x.ty === 1)) {
  const f = b.block.fig[0], P = Object.fromEntries(f.pins.map((p) => [p.label, [p.x, p.y]]));
  const hw = f.roads, dirt = f.dirt; const eq = (a, c) => a[0] === c[0] && a[1] === c[1];
  const ends = (s) => [[s[0], s[1]], [s[2], s[3]]], pinAt = (pt) => Object.keys(P).find((k) => eq(P[k], pt)) || "?";
  const hwT = hw.map((s) => ends(s).map(pinAt).join("–") + ` (${Math.hypot(s[2] - s[0], s[3] - s[1])} кл)`), dT = dirt.map((s) => ends(s).map(pinAt).join("–") + ` (${Math.hypot(s[2] - s[0], s[3] - s[1])} кл)`);
  // пруд ближе к какой грунтовой дороге
  const pd = f.ponds[0], dist = (s) => Math.abs((s[3] - s[1]) * pd.x - (s[2] - s[0]) * pd.y + s[2] * s[1] - s[3] * s[0]) / Math.hypot(s[3] - s[1], s[2] - s[0]);
  const near = dirt.map((s) => [ends(s).map(pinAt).join("–"), dist(s).toFixed(2)]);
  // какие метки на шоссе-горизонтали
  const onH = f.pins.filter((p) => p.y === hw[0][1]).sort((a, c) => a.x - c.x).map((p) => `${p.label}@${p.x}`);
  console.log(`${b.id} дороги: шоссе ${hwT.join("; ")} | на горизонтальном шоссе: ${onH.join(" ")} | грунтовые ${dT.join("; ")} | пруд от дорог: ${near.map((x) => x.join(" ")).join(", ")}`);
  const sc = f.scale, box = [sc.x - 0.4, sc.y - 0.8, sc.x + sc.len + 0.4, sc.y + 0.3]; // подпись масштаба (y вверх)
  const hit = [...dirt, ...hw].some((s) => Array.from({ length: 81 }, (_, i) => [s[0] + (s[2] - s[0]) * i / 80, s[1] + (s[3] - s[1]) * i / 80]).some(([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3]));
  say(!hit, `${b.id}: масштаб лежит на дороге`);
  const pd2 = Math.min(...f.pins.flatMap((p, i) => f.pins.slice(i + 1).filter((q) => q.y === p.y).map((q) => Math.abs(q.x - p.x)))); say(pd2 >= 2, `${b.id}: метки слишком близко (${pd2} кл)`);
  // пруд не лежит на дороге: расстояние от центра больше полуосей
  say(near.every(([, d]) => +d > 0.75), `${b.id}: пруд лежит на дороге`);
  b._roads = { near };
}

// ---------- 5. Сложные дороги: какие метки соединяет каждая просёлочная, рядом с чем пруд, конюшня, река ----------
for (const b of B.filter((x) => x.ty === 2)) {
  const f = b.block.fig[0], P = f.pins, at = (x, y) => (P.find((p) => Math.abs(p.x - x) < 1e-9 && Math.abs(p.y - y) < 1e-9) || {}).t || "?";
  const segD = (p, s) => { const [x1, y1, x2, y2] = s, L = (x2 - x1) ** 2 + (y2 - y1) ** 2, t = Math.max(0, Math.min(1, ((p.x - x1) * (x2 - x1) + (p.y - y1) * (y2 - y1)) / L)); return Math.hypot(p.x - x1 - t * (x2 - x1), p.y - y1 - t * (y2 - y1)); };
  const names = f.dirt.map((s) => at(s[0], s[1]) + "–" + at(s[2], s[3]));
  const pond = f.ponds[0], st = f.stables[0];
  const pd = f.dirt.map((s, i) => [names[i], segD(pond, s).toFixed(1)]), sd = f.dirt.map((s, i) => [names[i], segD(st, s).toFixed(1)]);
  // река: средняя удалённость от каждой просёлочной (по точкам реки внутри угла)
  const rv = f.river.filter((p) => p[0] > 0 && p[1] > 0), rd = f.dirt.map((s, i) => [names[i], (rv.reduce((a, p) => a + segD({ x: p[0], y: p[1] }, s), 0) / rv.length).toFixed(1)]);
  // река по точкам сглаженной кривой (квадратичные Безье через середины): не пересекает ни одну просёлочную, шоссе — только у мостов
  const R = f.river, cur = []; let prev = R[0]; for (let i = 1; i < R.length; i++) { const m = i < R.length - 1 ? [(R[i][0] + R[i + 1][0]) / 2, (R[i][1] + R[i + 1][1]) / 2] : R[i]; const c = R[i];
    for (let k = 0; k <= 20; k++) { const t = k / 20; cur.push([(1 - t) ** 2 * prev[0] + 2 * (1 - t) * t * c[0] + t * t * m[0], (1 - t) ** 2 * prev[1] + 2 * (1 - t) * t * c[1] + t * t * m[1]]); } prev = m; }
  const cross = (s) => { let n = 0; for (let i = 1; i < cur.length; i++) { const [ax, ay] = cur[i - 1], [bx, by] = cur[i], [x1, y1, x2, y2] = s, d = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (d([x1, y1], [x2, y2], [ax, ay]) * d([x1, y1], [x2, y2], [bx, by]) < 0 && d([ax, ay], [bx, by], [x1, y1]) * d([ax, ay], [bx, by], [x2, y2]) < 0) n++; } return n; };
  f.dirt.forEach((s, i) => say(cross(s) === 0, `${b.id}: река пересекает просёлочную ${names[i]}`));
  const rc = f.roads.map(cross); say(rc.join() === "1,1" && f.bridges.length === 2, `${b.id}: река пересекает шоссе ${rc} раз, мостов ${f.bridges.length}`);
  const lg = f.legend, lx0 = lg.x, ly0 = lg.y, lx1 = lx0 + 236 / f.k, ly1 = ly0 + (6 * 34 + 14) / f.k, inL = (p) => p[0] > lx0 - 0.4 && p[0] < lx1 && p[1] > ly0 - 0.4 && p[1] < ly1;
  say(!cur.some(inL), `${b.id}: условные обозначения закрывают реку`);
  const segPts = (s) => Array.from({ length: 41 }, (_, i) => [s[0] + (s[2] - s[0]) * i / 40, s[1] + (s[3] - s[1]) * i / 40]);
  say(![...f.dirt, ...f.roads].some((s) => segPts(s).some(inL)) && !f.pins.some((p) => inL([p.x, p.y])) && !inL([f.ponds[0].x, f.ponds[0].y]), `${b.id}: условные обозначения закрывают дорогу/метку`);
  const brOk = f.bridges.every((br) => cur.some((p) => Math.hypot(p[0] - br.x, p[1] - br.y) < 0.35)); say(brOk, `${b.id}: мост не на реке`);
  { const sp = pd.map((x) => +x[1]).slice().sort((a, c) => a - c), ss = sd.map((x) => +x[1]).slice().sort((a, c) => a - c);
    say(+pd[1][1] === sp[0] && sp[1] - sp[0] >= 1, `${b.id}: пруд не у своей дороги`);
    say(Math.max(+sd[2][1], +sd[3][1]) < ss[2] - 2, `${b.id}: конюшня не у своих дорог`);
    say(+rd[0][1] === Math.min(...rd.map((x) => +x[1])), `${b.id}: река не вдоль своей дороги`); }
  { const sx = 20 / Math.max(...P.map((p) => p.x)), top = P.filter((p) => p.y === 0).map((p) => p.x).sort((a, c) => a - c), side = P.filter((p) => p.x === 0).map((p) => p.y).sort((a, c) => a - c);
    const gap = (L) => Math.min(...L.slice(1).map((v, i) => v - L[i])); say(gap(top) >= 3.5 && gap(side) >= 3.5, `${b.id}: метки слишком близко (${gap(top).toFixed(1)} / ${gap(side).toFixed(1)} км схемы)`);
    say(st.x >= 2 && st.y >= 2, `${b.id}: конюшня прижата к шоссе`); }
  console.log(`${b.id} сложные дороги: просёлочные ${names.join(", ")} | пруд от дорог ${pd.map((x) => x.join(" ")).join(", ")} | конюшня ${sd.map((x) => x.join(" ")).join(", ")} | река в среднем ${rd.map((x) => x.join(" ")).join(", ")}`);
}
// шины: заводская маркировка есть в таблице разрешённых размеров
for (const b of B.filter((x) => x.ty === 5)) { const fac = b.block.context.match(/(\d+\/\d+) R(\d+)\.\s*$/); const t = b.block.tasks[0].fig.rows; const col = t[1].indexOf(fac[2]) + 1, row = t.find((r) => r[0] === fac[1].split("/")[0]);
  say(row && String(row[col]).split("; ").includes(fac[1]), `${b.id}: заводской шины ${fac[0]} нет в таблице`); }
console.log(`\nАвтоматических проверок: ${oks} прошло, ${errs} с ошибкой`);
