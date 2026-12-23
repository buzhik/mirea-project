// КЕГЭ №27 (формат 2027): один файл 27.txt, в нём 3 или 4 кластера; ответ — два числа в одной строке.
// v152.3: по спецификации КИМ ЕГЭ 2027 по информатике (п. 11) «количество файлов, необходимых для выполнения задания 27,
// сокращено с двух до одного; изменена структура записи ответа» — раньше были файлы А и Б и ответ в две строки по два числа.
import { comma } from "./lib.js";
const REF = "по образцу демоверсии КЕГЭ ФИПИ 2027, №27 (один файл, ответ — два числа)";
const TY = { 1: "Кластеры: среднее центров (файл 27.txt)", 2: "Кластеры: центр самого большого кластера (файл 27.txt)" };
const H = 1; // порог «соседства» в определении кластера

function cloud(r, nCl, lo, hi) {
  // центры кластеров на расстоянии не меньше 2R + 2 друг от друга, всё в положительной четверти
  for (let t = 0; t < 1000; t++) {
    const R = r.int(15, 30) / 10, C = [];
    for (let i = 0; i < nCl; i++) C.push([r.int(Math.ceil(R * 10) + 10, 160) / 10, r.int(Math.ceil(R * 10) + 10, 160) / 10]);
    let ok = true; for (let i = 0; i < nCl; i++) for (let j = i + 1; j < nCl; j++) if (Math.hypot(C[i][0] - C[j][0], C[i][1] - C[j][1]) < 2 * R + 2.5) ok = false;
    if (!ok) continue;
    const pts = [], lab = [];
    C.forEach(([cx, cy], ci) => { const m = r.int(lo, hi); for (let k = 0; k < m; k++) { const ang = r() * 2 * Math.PI, rad = R * Math.sqrt(r()); pts.push([+(cx + rad * Math.cos(ang)).toFixed(6), +(cy + rad * Math.sin(ang)).toFixed(6)]); lab.push(ci); } });
    const ord = r.shuffle(pts.map((_, i) => i));
    return { R, C, pts: ord.map((i) => pts[i]), lab: ord.map((i) => lab[i]) };
  }
  throw new Error("не разместились кластеры");
}
function make(r, k) {
  const kind = ((k - 1) % 2) + 1, K = Math.floor((k - 1) / 2) % 2 ? 4 : 3; // чередуем: 3 и 4 кластера (в демоверсии 2027 — 4)
  return { kind, K, S: cloud(r, K, 400, 1500) }; // до 6000 строк — в файле экзамена не больше 10 000
}
/** Проверка разбиения (компоненты связности с порогом H совпадают с метками) и центр каждого кластера */
function centers(set) {
  const { pts, lab, C } = set, n = pts.length, cell = new Map(), key = (x, y) => Math.floor(x / H) * 100000 + Math.floor(y / H);
  pts.forEach(([x, y], i) => { const kk = key(x, y); if (!cell.has(kk)) cell.set(kk, []); cell.get(kk).push(i); });
  const comp = new Array(n).fill(-1); let nc = 0;
  for (let s = 0; s < n; s++) { if (comp[s] >= 0) continue; comp[s] = nc; const st = [s];
    while (st.length) { const i = st.pop(), [x, y] = pts[i], gx = Math.floor(x / H), gy = Math.floor(y / H);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of cell.get((gx + dx) * 100000 + gy + dy) || []) if (comp[j] < 0 && Math.hypot(pts[j][0] - x, pts[j][1] - y) <= H) { comp[j] = nc; st.push(j); } }
    nc++; }
  if (nc !== C.length) throw new Error("кластеры не разделяются порогом");
  for (let i = 0; i < n; i++) if (comp[i] !== comp[lab.indexOf(lab[i])] || lab[i] !== lab[comp.indexOf(comp[i])]) throw new Error("разбиение не совпало");
  // правило из разбора: ближайший «примерный центр» (округлён до 0,5 — так его читают с диаграммы)
  const approx = C.map(([x, y]) => [Math.round(x * 2) / 2, Math.round(y * 2) / 2]);
  pts.forEach(([x, y], i) => { let b = 0; approx.forEach(([ax, ay], j) => { if (Math.hypot(x - ax, y - ay) < Math.hypot(x - approx[b][0], y - approx[b][1])) b = j; }); if (b !== lab[i]) throw new Error("ближайший центр не тот"); });
  set.approx = approx;
  return C.map((_, ci) => {
    const P = pts.filter((_, i) => lab[i] === ci); let best = null, bs = Infinity, second = Infinity;
    for (const p of P) { let s = 0; for (const q of P) s += Math.hypot(p[0] - q[0], p[1] - q[1]); if (s < bs) { second = bs; bs = s; best = p; } else if (s < second) second = s; }
    if (second - bs < 1e-6) throw new Error("центр неоднозначен");
    return { c: best, m: P.length };
  });
}
const fr = (v) => { const t = v * 10000, f = t - Math.floor(t); if (f < 1e-3 || f > 1 - 1e-3) throw new Error("граница целой части"); return Math.floor(t); };
function solve(d) {
  const cs = centers(d.S); let x, y;
  if (d.kind === 1) { x = cs.reduce((s, c) => s + c.c[0], 0) / cs.length; y = cs.reduce((s, c) => s + c.c[1], 0) / cs.length; }
  else { const ms = cs.map((c) => c.m), mx = Math.max(...ms); if (ms.filter((m) => m === mx).length > 1) throw new Error("два больших"); [x, y] = cs[ms.indexOf(mx)].c; }
  return `${fr(x)} ${fr(y)}`;
}
const txt = (set) => Buffer.from("X Y\n" + set.pts.map(([x, y]) => comma(x, 6) + " " + comma(y, 6)).join("\n") + "\n");
const files = (d) => [{ name: "27.txt", buf: txt(d.S) }];
const q = (d) => ({ kind: d.kind, h: H, k: d.K });
function render(d) {
  // в разборе — примерные центры, прочитанные с диаграммы (их пересчитывает solve → centers)
  centers(d.S);
  const kw = d.K === 4 ? "четырёх" : "трёх";
  const ask = d.kind === 1
    ? "Определите координаты центра каждого кластера, затем вычислите два числа: Px — среднее арифметическое абсцисс центров кластеров, и Py — среднее арифметическое ординат центров кластеров.\n\nВ ответе запишите два числа: сначала целую часть произведения Px × 10 000, затем целую часть произведения Py × 10 000."
    : "Найдите кластер, в котором больше всего звёзд, и определите координаты его центра (Qx; Qy).\n\nВ ответе запишите два числа: сначала целую часть произведения Qx × 10 000, затем целую часть произведения Qy × 10 000.";
  const text = `Учёный решил провести кластеризацию некоторого множества звёзд по их расположению на карте звёздного неба. Кластер звёзд — это набор звёзд (точек) на графике, в котором любые две звёзды можно соединить цепочкой звёзд этого же кластера так, что расстояние между соседними звёздами цепочки не больше ${H}, а расстояние от любой звезды кластера до любой звезды другого кластера больше ${H}. Каждая звезда обязательно принадлежит только одному из кластеров.\n\nИстинный центр кластера (центроид) определяется как одна из звёзд кластера, сумма расстояний от которой до всех остальных звёзд кластера минимальна. Расстояние между точками A(x₁, y₁) и B(x₂, y₂) вычисляется по формуле d = √((x₂ − x₁)² + (y₂ − y₁)²).\n\nВ файле 27.txt хранятся данные о звёздах ${kw} кластеров. В первой строке файла — заголовок «X Y», в каждой следующей строке записаны координаты одной звезды: сначала X, затем Y (через пробел, дробная часть отделяется запятой). Значения даны в условных единицах; все координаты положительны. Количество строк в файле не превышает 10 000.\n\n${ask}\n\nКластеры хорошо видны, если построить по данным файла точечную диаграмму в электронной таблице.`;
  const ap = (set) => "[" + set.approx.map(([x, y]) => `(${x}, ${y})`).join(", ") + "]";
  const how = `1. Строим точечную диаграмму (или смотрим на числа): кластеры — ${d.K} отдельных «облака». Примерные середины облаков, прочитанные с диаграммы: ${ap(d.S).slice(1, -1)}. Каждую звезду относим к ближайшей такой середине (облака далеко друг от друга, поэтому ошибиться нельзя).\n2. В каждом кластере перебираем все звёзды и для каждой считаем сумму расстояний до остальных; звезда с минимальной суммой — центр.\n3. ${d.kind === 1 ? "Px и Py — средние координат центров" : "Берём центр кластера с наибольшим числом звёзд"}; умножаем на 10 000 и берём целую часть (int). Ответ — два числа в одной строке.`;
  const code = `from math import dist\n\nrows = open('27.txt').read().split('\\n')[1:]\npts = [tuple(float(v.replace(',', '.')) for v in s.split()) for s in rows if s.strip()]\n\ndef center(cl):\n    return min(cl, key=lambda p: sum(dist(p, q) for q in cl))\n\nmid = ${ap(d.S)}\ncls = [[] for _ in mid]\nfor p in pts:\n    k = min(range(len(mid)), key=lambda i: dist(p, mid[i]))\n    cls[k].append(p)\ncs = [center(cl) for cl in cls]\n${d.kind === 1 ? "px = sum(c[0] for c in cs) / len(cs)\npy = sum(c[1] for c in cs) / len(cs)\nprint(int(px * 10000), int(py * 10000))" : "big = max(range(len(cls)), key=lambda i: len(cls[i]))\nprint(int(cs[big][0] * 10000), int(cs[big][1] * 10000))"}`;
  return { text, how, code };
}
export default { exam: "ege", n: 27, count: 100, REF, TY, make, solve, files, q, render, kindOf: (d) => d.kind };
