// КЕГЭ №18: файл 18.ods — квадратное поле N×N с монетами, стены — жирные линии границ клеток (как в файлах экзамена).
import { ods, wrapItems } from "./lib.js";
const REF = "по образцу демоверсии КЕГЭ ФИПИ 2026, №18 (файл 18.ods)";
const TY = { 1: "Робот: вправо или вниз, стены (файл 18.ods)", 2: "Робот: вправо или вверх, стены (файл 18.ods)" };
const COLS = (i) => String.fromCharCode(65 + i);

function make(r, k) {
  const kind = ((k - 1) % 2) + 1, N = r.int(10, 20);
  const g = Array.from({ length: N }, () => Array.from({ length: N }, () => r.int(1, 100)));
  // стены: V[i][j] — стена справа от клетки (i, j); Hh[i][j] — стена снизу от клетки (i, j)
  const V = Array.from({ length: N }, () => new Array(N).fill(false)), Hh = Array.from({ length: N }, () => new Array(N).fill(false));
  const nw = r.int(3, 6);
  for (let w = 0; w < nw; w++) {
    const len = r.int(2, Math.max(2, Math.floor(N / 2)));
    if (r.chance(0.5)) { const j = r.int(0, N - 2), i0 = r.int(0, N - len); for (let i = i0; i < i0 + len; i++) V[i][j] = true; }
    else { const i = r.int(0, N - 2), j0 = r.int(0, N - len); for (let j = j0; j < j0 + len; j++) Hh[i][j] = true; }
  }
  return { kind, N, g, V, Hh };
}
/** DP: kind 1 — из левой верхней в правую нижнюю (вправо/вниз), kind 2 — из левой нижней в правую верхнюю (вправо/вверх) */
function dp(d, f) {
  const { N, g, V, Hh } = d, D = Array.from({ length: N }, () => new Array(N).fill(null));
  const rowsOrder = d.kind === 1 ? [...Array(N).keys()] : [...Array(N).keys()].reverse();
  for (const i of rowsOrder) for (let j = 0; j < N; j++) {
    const start = d.kind === 1 ? i === 0 && j === 0 : i === N - 1 && j === 0;
    if (start) { D[i][j] = g[i][j]; continue; }
    const c = [];
    if (j > 0 && !V[i][j - 1] && D[i][j - 1] !== null) c.push(D[i][j - 1]);
    if (d.kind === 1 && i > 0 && !Hh[i - 1][j] && D[i - 1][j] !== null) c.push(D[i - 1][j]);
    if (d.kind === 2 && i < N - 1 && !Hh[i][j] && D[i + 1][j] !== null) c.push(D[i + 1][j]);
    D[i][j] = c.length ? f(...c) + g[i][j] : null;
  }
  return d.kind === 1 ? D[N - 1][N - 1] : D[0][N - 1];
}
function solve(d) {
  const mx = dp(d, Math.max), mn = dp(d, Math.min);
  if (mx === null) throw new Error("финиш недостижим");
  // каждая стена должна влиять: хотя бы одна клетка, куда без стен попасть можно, стала бы иначе — проверять не будем; но стен не меньше 3
  return `${mx} ${mn}`;
}
function files(d) {
  const { N, g, V, Hh } = d;
  const rows = g.map((row, i) => row.map((v, j) => {
    let b = "";
    if (j === 0) b += "l"; if (j === N - 1 || V[i][j]) b += "r"; if (j > 0 && V[i][j - 1]) b += "l";
    if (i === 0) b += "t"; if (i === N - 1 || Hh[i][j]) b += "b"; if (i > 0 && Hh[i - 1][j]) b += "t";
    return { v, b: b || "-" };
  }));
  return [{ name: "18.ods", buf: ods([{ name: "Лист1", rows, widths: [1.1], rowHeight: 0.75 }], "Задание 18") }];
}
const q = (d) => ({ kind: d.kind, n: d.N });
function wallsText(d) {
  const L = [];
  for (let j = 0; j < d.N - 1; j++) for (let i = 0; i < d.N; i++) if (d.V[i][j] && (i === 0 || !d.V[i - 1][j])) { let e = i; while (e + 1 < d.N && d.V[e + 1][j]) e++; L.push(`между столбцами ${COLS(j)} и ${COLS(j + 1)} в строках ${i + 1}–${e + 1}`); }
  for (let i = 0; i < d.N - 1; i++) for (let j = 0; j < d.N; j++) if (d.Hh[i][j] && (j === 0 || !d.Hh[i][j - 1])) { let e = j; while (e + 1 < d.N && d.Hh[i][e + 1]) e++; L.push(`между строками ${i + 1} и ${i + 2} в столбцах ${COLS(j)}–${COLS(e)}`); }
  return L;
}
/** Достижимые клетки (из старта по разрешённым ходам, сквозь стены нельзя) */
function reach(d) {
  const { N, V, Hh } = d, R = Array.from({ length: N }, () => new Array(N).fill(false));
  const rows = d.kind === 1 ? [...Array(N).keys()] : [...Array(N).keys()].reverse();
  for (const i of rows) for (let j = 0; j < N; j++) {
    if (d.kind === 1 ? i === 0 && j === 0 : i === N - 1 && j === 0) { R[i][j] = true; continue; }
    R[i][j] = preds(d, i, j).some(([a, b]) => R[a][b]);
  }
  return R;
}
/** Откуда можно прийти в (i, j): сосед слева и сосед сверху (kind 1) / снизу (kind 2), если между ними нет стены */
function preds(d, i, j, walls = true) {
  const { N, V, Hh } = d, P = [];
  if (j > 0 && !(walls && V[i][j - 1])) P.push([i, j - 1]);
  if (d.kind === 1 && i > 0 && !(walls && Hh[i - 1][j])) P.push([i - 1, j]);
  if (d.kind === 2 && i < N - 1 && !(walls && Hh[i][j])) P.push([i + 1, j]);
  return P;
}
/** Разбиение множества клеток на прямоугольники (жадно: вправо, затем вниз) → [[i0, j0, i1, j1]…] */
function rects(N, on) {
  const used = Array.from({ length: N }, () => new Array(N).fill(false)), out = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (!on(i, j) || used[i][j]) continue;
    let e = j; while (e + 1 < N && on(i, e + 1) && !used[i][e + 1]) e++;
    let f = i; while (f + 1 < N && [...Array(e - j + 1).keys()].every((k) => on(f + 1, j + k) && !used[f + 1][j + k])) f++;
    for (let a = i; a <= f; a++) for (let b = j; b <= e; b++) used[a][b] = true;
    out.push([i, j, f, e]);
  }
  return out;
}
/** Решение в электронной таблице (как на экзамене): область формул под полем, через пустую строку.
 *  Клетка поля (i, j) ↔ клетка области в той же колонке на N + 1 строк ниже. Возвращает текст по шагам. */
function sheetHow(d) {
  const N = d.N, off = N + 1, L = COLS(N - 1), R = reach(d);
  const F = (i, j) => COLS(j) + (i + 1), A = (i, j) => COLS(j) + (i + 1 + off); // клетка поля / клетка области
  const rng = (i0, j0, i1, j1) => (i0 === i1 && j0 === j1 ? A(i0, j0) : `${A(i0, j0)}:${A(i1, j1)}`);
  const top = d.kind === 1 ? 0 : N - 1, step = d.kind === 1 ? 1 : -1, vside = d.kind === 1 ? "сверху" : "снизу";
  const fm = (i, j, P) => (P.length === 1 ? `=${A(...P[0])}+${F(i, j)}` : `=МАКС(${P.map((p) => A(...p)).join(";")})+${F(i, j)}`);
  const finish = d.kind === 1 ? [N - 1, N - 1] : [0, N - 1];
  const L1 = [];
  L1.push(`**В электронной таблице (основной способ на экзамене).** Поле занимает A1:${L}${N}. Ниже, через одну пустую строку, строим область такого же размера из формул — ${rng(0, 0, N - 1, N - 1)}: каждая её клетка стоит на ${off} строк ниже «своей» клетки поля (${A(0, 0)} ↔ A1, ${A(N - 1, N - 1)} ↔ ${L}${N}). В клетке области будет наибольшая сумма, которую Робот может собрать, придя в эту клетку.`);
  const S = [];
  S.push(`Старт (${d.kind === 1 ? "левая верхняя" : "левая нижняя"} клетка): в ${A(top, 0)} — \`=${F(top, 0)}\`.`);
  S.push(`${d.kind === 1 ? "Верхняя" : "Нижняя"} строка: прийти можно только слева — в ${A(top, 1)} — \`${fm(top, 1, [[top, 0]])}\`, копируем на ${rng(top, 1, top, N - 1)}.`);
  const c0 = top + step, cEnd = d.kind === 1 ? N - 1 : 0;
  S.push(`Левый столбец: прийти можно только ${vside} — в ${A(c0, 0)} — \`${fm(c0, 0, [[top, 0]])}\`, копируем на ${rng(Math.min(c0, cEnd), 0, Math.max(c0, cEnd), 0)}.`);
  S.push(`Остальные клетки: в ${A(c0, 1)} — \`${fm(c0, 1, [[c0, 0], [top, 1]])}\` (лучшая из сумм слева и ${vside} плюс монета этой клетки), копируем на ${rng(Math.min(c0, cEnd), 1, Math.max(c0, cEnd), N - 1)}. Все ссылки относительные, без знака $: при копировании формула сдвигается вместе с клеткой и всегда берёт соседей слева и ${vside} в области и монету из клетки поля на ${off} строк выше. Закреплять ($) здесь нечего — ни одна ссылка не должна оставаться на месте.`);
  // стены: у клеток за стеной убираем ссылку на соседа за стеной
  const W = [];
  const run = (cells, what) => { // cells — подряд идущие клетки за одной стеной; пропускаем недостижимые (их очистим)
    let k = 0;
    if (!cells.some(([i, j]) => R[i][j])) { W.push(`${what}: в клетки за ней (${rng(Math.min(...cells.map((c) => c[0])), Math.min(...cells.map((c) => c[1])), Math.max(...cells.map((c) => c[0])), Math.max(...cells.map((c) => c[1])))}) Робот попасть не может — их оставим пустыми (следующий шаг)`); return; }
    while (k < cells.length) {
      if (!R[cells[k][0]][cells[k][1]]) { k++; continue; }
      let e = k; while (e + 1 < cells.length && R[cells[e + 1][0]][cells[e + 1][1]]) e++;
      const [i, j] = cells[k], P = preds(d, i, j);
      const one = P.length === 1 ? (P[0][1] < j ? "только слева" : `только ${vside}`) : "";
      const [ie, je] = cells[e];
      W.push(`${what}: в ${A(i, j)} — \`${fm(i, j, P)}\`${one ? ` (${one})` : ""}${e > k ? `, копируем на ${rng(Math.min(i, ie), Math.min(j, je), Math.max(i, ie), Math.max(j, je))}` : ""}`);
      k = e + 1;
    }
  };
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N; i++) if (d.V[i][j] && (i === 0 || !d.V[i - 1][j])) {
    let e = i; while (e + 1 < N && d.V[e + 1][j]) e++;
    const cells = []; for (let r = i; r <= e; r++) cells.push([r, j + 1]);
    if (d.kind === 2) cells.reverse();
    run(cells, `стена между столбцами ${COLS(j)} и ${COLS(j + 1)} в строках ${i + 1}–${e + 1}`);
  }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < N; j++) if (d.Hh[i][j] && (j === 0 || !d.Hh[i][j - 1])) {
    let e = j; while (e + 1 < N && d.Hh[i][e + 1]) e++;
    const r = d.kind === 1 ? i + 1 : i, cells = []; for (let c = j; c <= e; c++) cells.push([r, c]);
    run(cells, `стена между строками ${i + 1} и ${i + 2} в столбцах ${COLS(j)}–${COLS(e)}`);
  }
  S.push(`Стены. Сквозь стену прийти нельзя, поэтому у клеток за стеной убираем ссылку на соседа по ту сторону стены — пишем формулу в первую клетку и копируем вдоль стены:\n${W.map((x) => "   - " + x + ";").join("\n").replace(/;$/, ".")}`);
  const E = rects(N, (i, j) => !R[i][j]);
  if (E.length) S.push(`Клетки, в которые Робот попасть не может (вход в них закрыт стенами), оставляем пустыми — выделяем и очищаем клавишей Delete: ${E.map((x) => rng(...x)).join(", ")}. Пустые клетки функции МАКС и МИН пропускают, поэтому соседние формулы считают верно.`);
  S.push(`Максимальная сумма — в ${A(...finish)} (${d.kind === 1 ? "правая нижняя" : "правая верхняя"} клетка области). Записываем её, затем выделяем область ${rng(0, 0, N - 1, N - 1)} и заменяем МАКС на МИН («Найти и заменить», Ctrl+H) — в ${A(...finish)} получится минимальная сумма. Область не копируем в другое место: относительные ссылки на монеты при этом тоже сдвинутся.`);
  L1.push(S.map((x, i) => `${i + 1}. ${x}`).join("\n"));
  L1.push("В Excel всё так же (в английской версии — MAX и MIN); 18.xlsx — тот же файл в формате Excel, кнопка рядом с 18.ods.");
  return L1.join("\n\n");
}
function render(d) {
  const from = d.kind === 1 ? "левой верхней" : "левой нижней", to = d.kind === 1 ? "правую нижнюю" : "правую верхнюю";
  const text = `Квадрат разлинован на N×N клеток (1 < N < 30). Исполнитель Робот может перемещаться по клеткам, выполняя за одно перемещение одну из двух команд: ${d.kind === 1 ? "вправо или вниз" : "вправо или вверх"}. По команде вправо Робот перемещается в соседнюю правую клетку, по команде ${d.kind === 1 ? "вниз — в соседнюю нижнюю" : "вверх — в соседнюю верхнюю"}. Квадрат ограничен внешними стенами. Между соседними клетками квадрата также могут быть внутренние стены. Сквозь стену Робот пройти не может.\n\nПеред каждым запуском Робота в каждой клетке квадрата лежит монета достоинством от 1 до 100. Посетив клетку, Робот забирает монету с собой; это также относится к начальной и конечной клеткам маршрута Робота.\n\nВ файле 18.ods поле задано электронной таблицей: каждая клетка таблицы соответствует клетке квадрата, число в ней — достоинство монеты, стены показаны жирными линиями. Определите максимальную и минимальную денежные суммы, которые может собрать Робот, пройдя из ${from} клетки в ${to}.\n\nВ ответ запишите два числа друг за другом без разделительных знаков — сначала максимальную сумму, затем минимальную (в банке ответ вводится через пробел).`;
  const W = wallsText(d);
  const how = `${sheetHow(d)}\n\n**Программой (для проверки):** числа поля сохраняем как 18.csv (разделитель «;»), стены переписываем с поля в программу. Стены на этом поле (жирные линии): ${W.length ? W.join("; ") : "внутренних стен нет"}.`;
  const vs = [], hs = [];
  for (let i = 0; i < d.N; i++) for (let j = 0; j < d.N; j++) { if (d.V[i][j]) vs.push(`(${i}, ${j})`); if (d.Hh[i][j]) hs.push(`(${i}, ${j})`); }
  const code = `g = [list(map(int, s.split(';'))) for s in open('18.csv')]\nn = len(g)\n# стены: справа от клетки (строка, столбец) и снизу от клетки; нумерация с нуля\nright = ${vs.length ? `{${wrapItems(vs)}}` : "set()"}\ndown = ${hs.length ? `{${wrapItems(hs)}}` : "set()"}\n\ndef best(f):\n    D = [[None] * n for _ in range(n)]\n    rows = ${d.kind === 1 ? "range(n)" : "range(n - 1, -1, -1)"}\n    for i in rows:\n        for j in range(n):\n            if (i, j) == ${d.kind === 1 ? "(0, 0)" : "(n - 1, 0)"}:\n                D[i][j] = g[i][j]\n                continue\n            c = []\n            if j > 0 and (i, j - 1) not in right and D[i][j - 1] is not None:\n                c.append(D[i][j - 1])\n${d.kind === 1 ? "            if i > 0 and (i - 1, j) not in down and D[i - 1][j] is not None:\n                c.append(D[i - 1][j])" : "            if i < n - 1 and (i, j) not in down and D[i + 1][j] is not None:\n                c.append(D[i + 1][j])"}\n            D[i][j] = f(c) + g[i][j] if c else None\n    return ${d.kind === 1 ? "D[n - 1][n - 1]" : "D[0][n - 1]"}\n\nprint(best(max), best(min))`;
  return { text, how, code };
}
export default { exam: "ege", n: 18, count: 100, REF, TY, make, solve, files, q, render, kindOf: (d) => d.kind, sheetHow, reach };
