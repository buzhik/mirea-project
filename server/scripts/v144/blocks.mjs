// v144: ОГЭ №1–5 — только экзаменационные сюжеты открытого банка ФИПИ (Зонт, Квартира, Листы бумаги, ОСАГО, Печь для бани,
// План местности, Тарифы, Теплица, Террасы, Участок, Шины). Свои числа и рисунки, вопросы — в порядке и в духе КИМ.
// Каждый генератор возвращает блок { ty, tyName, block: { context, fig, tasks[5] } } или null (неудачный набор чисел).
// Каждый ответ пересчитывается вторым способом (same/ok бросают ошибку — это ошибка генератора, сборка падает).
import { fix, num, tx, pl, fin, same, ok } from "../v141/lib.mjs";
import { flat, plot, stoves, paperB, mobile, washer as W5, tariff as T5 } from "../../src/bank/oge15.js";
import { FLAT_CELLS } from "../../src/bank/oge15-figs.js";

const PI = 3.14;
const ceil = (x) => Math.ceil(x - 1e-9);
const plur = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return `${n} ${m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c}`; };
// округление с защитой от «почти половины»: такие наборы чисел отбрасываем (иначе ответ зависит от промежуточных округлений)
const roundTo = (x, k) => { const m = x * 10 ** k, f = m - Math.floor(m); if (Math.abs(f - 0.5) < 0.04) return null; return Math.round(m) / 10 ** k; };
const arc = (cx, cy, r, a0, a1, n = 36) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([+(cx + r * Math.cos(a)).toFixed(3), +(cy + r * Math.sin(a)).toFixed(3)]); } return p; };
const rect = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
const tbl = (rows, head = 1) => ({ type: "tbl", rows, head });
const note = (t) => ({ type: "note", t });
function block(ty, tyName, context, fig, tasks) {
  ok(tasks.length === 5, "пять заданий");
  return { ty, tyName, block: { context, fig, tasks: tasks.map((t, i) => { const a = String(t.answer); ok(/^-?\d+(,\d+)?$/.test(a), "ответ-число " + a + " в задании " + (i + 1) + " (" + tyName + ")"); return { n: i + 1, text: t.text, answer: a, solution: t.solution.endsWith("Ответ: " + a) ? t.solution : t.solution + "\nОтвет: " + a, ...(t.fig ? { fig: t.fig } : {}) }; }) } };
}
// блок из построителя oge15.js ({ ty, context, fig, tasks }) — в формат каталога
const wrapOld = (b, name) => ({ ty: b.ty, tyName: name, block: { context: b.context, fig: b.fig, tasks: b.tasks.map((t) => ({ n: t.n, text: t.text, answer: t.answer, solution: t.solution, ...(t.fig ? { fig: t.fig } : {}) })) } });
const ans = (b) => b.tasks.map((t) => t.answer);
const F = (x) => num(fix(x)); // ответ: 2,5
const NAMES_M = ["Павел", "Андрей", "Дмитрий", "Игорь", "Олег", "Константин", "Михаил", "Сергей", "Виктор", "Роман", "Егор", "Тимур"];
const NAMES_F = ["Марина", "Ольга", "Наталья", "Ирина", "Светлана", "Елена", "Анна", "Татьяна", "Вера", "Юлия"];
const pickName = (R) => (R.chance(0.6) ? { n: R.pick(NAMES_M), f: 0 } : { n: R.pick(NAMES_F), f: 1 });
const g = (who, m, f) => (who.f ? f : m); // род глагола

// =====================================================================================
// Теплица (ФИПИ): дуги-полуокружности заданной длины, вход ABCD в передней стенке, три грядки и дорожки из плитки
export function greenhouse(R) {
  const who = pickName(R), L = R.pick([4, 5, 6, 7, 8, 9, 10, 12]), ell = R.pick([4.4, 4.6, 4.8, 5, 5.2, 5.4, 5.5, 5.8, 6, 6.2, 6.4]);
  const rEx = ell / PI, dEx = 2 * rEx, d = roundTo(dEx, 1); if (d == null) return null;
  const s = R.pick([50, 60, 65, 70, 75, 80, 90, 100]), n = ceil((L * 100) / s) + 1;
  { let c = 1, x = 0; while (x < L * 100 - 1e-9) { x += s; c++; } same(c, n, "число дуг"); } // второй способ: ставим дуги по одной
  const p = R.pick([40, 50, 60]), t = R.pick([20, 25, 50].filter((q) => p % q === 0 && (L * 100) % q === 0)); if (!t) return null;
  const k = R.pick([6, 8, 10, 12, 15, 20]), tiles = 2 * ((L * 100) / t) * (p / t), packs = ceil(tiles / k);
  same(tiles, (2 * L * p * 100) / (t * t), "плиток"); // площадь дорожек : площадь плитки
  // вход: A и D на MN, B и C на дуге
  const door = R.chance(0.5) ? { thirds: true, half: dEx / 6 } : { w: R.pick([80, 90, 100, 110, 120]) }; if (door.w) door.half = door.w / 200;
  if (door.half * 2 > d * 0.6) return null;
  const hEx = Math.sqrt(rEx * rEx - door.half * door.half), h = roundTo(hEx, 1); if (h == null) return null;
  // ответ не должен зависеть от того, взят радиус точно или по округлённой ширине из задания 3
  { const r2 = d / 2, half2 = door.thirds ? d / 6 : door.half; if (roundTo(Math.sqrt(r2 * r2 - half2 * half2), 1) !== h) return null; }
  const T = [];
  T.push({ text: `Какое наименьшее количество дуг нужно заказать, если расстояние между соседними дугами должно быть не более ${s} см?`, answer: n,
    solution: `Длина теплицы ${pl(L)} м $=${L * 100}$ см. Промежутков между дугами не меньше чем $${L * 100}:${s}${fin((L * 100) / s, 6) && Number.isInteger((L * 100) / s) ? "=" + (L * 100) / s : "\\approx" + tx(+((L * 100) / s).toFixed(2))}$, то есть ${n - 1}.\nДуг на одну больше, чем промежутков (первая и последняя стоят на торцах): $${n - 1}+1=${n}$.` });
  T.push({ text: `Сколько упаковок плитки нужно купить для дорожек между грядками, если плитка продаётся в упаковках по ${k} штук?`, answer: packs,
    solution: `Каждая дорожка имеет длину ${pl(L)} м $=${L * 100}$ см и ширину ${p} см. Вдоль дорожки укладывается $${L * 100}:${t}=${(L * 100) / t}$ плиток, поперёк — $${p}:${t}=${p / t}$.\nНа две дорожки: $2\\cdot${(L * 100) / t}\\cdot${p / t}=${tiles}$ плиток. $${tiles}:${k}${Number.isInteger(tiles / k) ? "=" + tiles / k : "\\approx" + tx(+(tiles / k).toFixed(2))}$ — нужно ${plur(packs, "упаковка", "упаковки", "упаковок")}.` });
  T.push({ text: "Найдите ширину теплицы. Ответ дайте в метрах с точностью до десятых.", answer: num(d),
    solution: `Дуга — полуокружность, диаметр которой равен ширине теплицы $MN$. Длина полуокружности $\\dfrac{\\pi\\cdot MN}{2}=${tx(ell)}$ м.\n$MN=\\dfrac{2\\cdot${tx(ell)}}{3{,}14}\\approx${tx(+dEx.toFixed(3))}\\approx${tx(d)}$ м.` });
  same(roundTo((2 * ell) / 3.14, 1), d, "ширина");
  T.push({ text: "Найдите высоту входа в теплицу (длину отрезка $AB$). Ответ дайте в метрах с точностью до десятых.", answer: num(h),
    solution: `Центр $O$ полуокружности — середина $MN$, радиус $OB=\\dfrac{MN}{2}\\approx${tx(+(d / 2).toFixed(2))}$ м.\n${door.thirds ? `Точки $A$ и $D$ делят $MN$ на три равные части, поэтому $OA=\\dfrac{MN}{6}\\approx${tx(+(d / 6).toFixed(3))}$ м.` : `Вход расположен посередине, $AD=${door.w}$ см, поэтому $OA=${tx(door.half)}$ м.`}\nИз прямоугольного треугольника $OAB$: $AB=\\sqrt{OB^2-OA^2}\\approx${tx(+hEx.toFixed(3))}\\approx${tx(h)}$ м.` });
  // 5 — центральная грядка или стоимость покрытия
  if (R.chance(0.5)) {
    const kk = R.pick([2, 3]), side = (d * 100 - 2 * p) / (kk + 2), cen = side * kk; if (!fin(side, 1) || side < 25) return null;
    same(cen + 2 * side + 2 * p, d * 100, "ширина грядок");
    T.push({ text: `Центральная грядка в ${kk === 2 ? "два" : "три"} раза шире каждой из боковых грядок, боковые грядки одинаковой ширины. Найдите ширину центральной грядки, если ширина теплицы равна найденной в задании 3. Ответ дайте в сантиметрах.`, answer: num(fix(cen)),
      solution: `Ширина теплицы ${pl(d)} м $=${tx(d * 100)}$ см, из них две дорожки занимают $2\\cdot${p}=${2 * p}$ см, на грядки остаётся $${tx(d * 100 - 2 * p)}$ см.\nПусть боковая грядка $x$ см, центральная — $${kk}x$ см: $x+x+${kk}x=${tx(d * 100 - 2 * p)}$, $x=${tx(fix(side))}$.\nЦентральная грядка: $${kk}\\cdot${tx(fix(side))}=${tx(fix(cen))}$ см.` });
  } else {
    const pr = R.pick([45, 55, 60, 70, 75, 80, 90, 120]), S = fix(ell * L), cost = fix(S * pr); if (!fin(cost, 2)) return null;
    same(cost, fix(pr * L * ell), "покрытие");
    T.push({ text: `Покрытие для обтяжки каркаса (без передней и задней стенок) стоит ${pr} руб. за 1 м². Сколько рублей стоит покрытие для всей теплицы, если его покупают без запаса?`, answer: num(cost),
      solution: `Покрытие — прямоугольник: одна сторона равна длине дуги ${pl(ell)} м, другая — длине теплицы ${pl(L)} м.\n$S=${tx(ell)}\\cdot${L}=${tx(S)}$ м², стоимость $${tx(S)}\\cdot${pr}=${tx(cost)}$ руб.` });
  }
  if (new Set(T.map((q) => String(q.answer))).size < 5) return null;
  const ctx = `${who.n} ${g(who, "решил", "решила")} построить на дачном участке теплицу длиной $NP=${tx(L)}$ м. Для этого ${g(who, "он", "она")} ${g(who, "сделал", "сделала")} прямоугольный фундамент. Для каркаса теплицы ${who.n} ${g(who, "заказал", "заказала")} металлические дуги в форме полуокружностей длиной ${pl(ell)} м каждая и покрытие для обтяжки. Отдельно требуется купить плёнку для передней и задней стенок теплицы.\nВ передней стенке планируется вход, показанный на рисунке прямоугольником $ABCD$. ${door.thirds ? "Точки $A$ и $D$ делят отрезок $MN$ на три равные части." : `Вход расположен посередине передней стенки, его ширина $AD=${door.w}$ см.`}\nВнутри теплицы ${who.n} ${g(who, "планирует", "планирует")} сделать три грядки по длине теплицы — одну центральную широкую и две узкие боковые, между которыми будут дорожки шириной ${p} см. Для дорожек нужно купить тротуарную плитку размером ${t} × ${t} см.\nЧисло $\\pi$ примите равным $3{,}14$.`;
  // рисунки: передняя стенка и план грядок (масштаб — по точным размерам)
  const r = d / 2, ax = door.thirds ? d / 6 : door.half, els = [{ k: "poly", p: [...arc(0, 0, r, 0, Math.PI, 48)], fill: "#e8f3fb", w: 2.2 }, { k: "hatch", a: [-r - 0.4, 0], b: [r + 0.4, 0], side: -1 },
    { k: "poly", p: rect(-ax, 0, ax, h), fill: "#ffffff", w: 1.8 }, { k: "l", p: [[0, 0], [ax, h]], dash: true, w: 1.1 }, { k: "dot", c: [0, 0], r: 3 },
    { k: "t", at: [-r, 0], t: "M", dx: -12, dy: -12, it: true, size: 17 }, { k: "t", at: [r, 0], t: "N", dx: 12, dy: -12, it: true, size: 17 }, { k: "t", at: [0, 0], t: "O", dy: 13, it: true, size: 16 },
    { k: "t", at: [-ax, 0], t: "A", dx: -10, dy: 12, it: true, size: 17 }, { k: "t", at: [-ax, h], t: "B", dx: -12, dy: -8, it: true, size: 17 }, { k: "t", at: [ax, h], t: "C", dx: 12, dy: -8, it: true, size: 17 }, { k: "t", at: [ax, 0], t: "D", dx: 10, dy: 12, it: true, size: 17 },
    { k: "t", at: [0, 0], t: "передняя стенка", dy: 34, it: true, size: 14 }];
  const sideW = (d * 100 - 2 * p) / 4 / 100, cw = d - 2 * sideW * 1 - (2 * p) / 100; // для рисунка: боковые и центральная — пропорционально
  const y0 = -r, yP1 = y0 + sideW, yP2 = yP1 + p / 100, yC2 = yP2 + cw, yQ2 = yC2 + p / 100;
  const plan = [{ k: "poly", p: rect(0, y0, L, r), fill: "#ffffff", w: 2.2 }, { k: "poly", p: rect(0, y0, L, yP1), fill: "#bfe3b0", w: 1 }, { k: "poly", p: rect(0, yP2, L, yC2), fill: "#bfe3b0", w: 1 }, { k: "poly", p: rect(0, yQ2, L, r), fill: "#bfe3b0", w: 1 },
    { k: "poly", p: rect(0, yP1, L, yP2), fill: "#d5d8dc", w: 1 }, { k: "poly", p: rect(0, yC2, L, yQ2), fill: "#d5d8dc", w: 1 }];
  for (let i = 0; i < n; i++) { const x = (L * i) / (n - 1); plan.push({ k: "l", p: [[x, y0], [x, r]], w: 1.1, dash: "3 3" }); }
  plan.push({ k: "t", at: [0, y0], t: "N", dx: -10, dy: 12, it: true, size: 17 }, { k: "t", at: [L, y0], t: "P", dx: 10, dy: 12, it: true, size: 17 }, { k: "t", at: [0, r], t: "M", dx: -10, dy: -10, it: true, size: 17 },
    { k: "t", at: [L / 2, r], t: "план теплицы (вид сверху)", dy: -14, it: true, size: 14 });
  return block(9, "Теплицы", ctx, [{ type: "scene", W: 300, H: 170, els }, { type: "scene", W: 400, H: 150, pad: 40, els: plan }], T);
}

// =====================================================================================
// Зонт (ФИПИ): купол — сферический сегмент из восьми (десяти) клиньев; спица, треугольники, радиус сферы, площадь купола, ткань
const TRIPLES = [[5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [12, 35, 37], [9, 40, 41], [28, 45, 53], [11, 60, 61], [33, 56, 65], [16, 63, 65], [36, 77, 85], [39, 80, 89], [65, 72, 97], [3, 4, 5]];
export function umbrella(R) {
  // r — половина d (расстояние от оси до конца спицы), m = R − h — от центра сферы до плоскости концов спиц
  const cand = []; for (const [a, b, c] of TRIPLES) for (const [x, y] of [[a, b], [b, a]]) for (let s = 1; s <= 12; s++) { const r = x * s, m = y * s, Rr = c * s, h = Rr - m; if (r >= 40 && r <= 70 && h >= 14 && h <= 36 && Rr <= 140 && h / (2 * r) >= 0.18) cand.push([r, m, Rr, h]); }
  const [r, m, Rs, h] = R.pick(cand); if (r === 55 && Rs === 73) return null; // пример ФИПИ не повторяем
  same(Rs, (r * r + h * h) / (2 * h), "радиус сферы");
  const N = R.chance(0.75) ? 8 : 10, NW = N === 8 ? "восьми" : "десяти";
  const a = Math.round(2 * r * Math.sin(Math.PI / N)), hT = roundTo(Math.hypot(h, r * Math.cos(Math.PI / N)), 1); if (hT == null) return null;
  const tri = fix((N * a * hT) / 2); same(tri, fix(N * ((a * hT) / 2)), "треугольники");
  const Sx = 2 * PI * Rs * h, S = roundTo(Sx, 0); if (S == null) return null; same(S, Math.round(PI * (r * r + h * h)), "площадь купола (через r и h)");
  ok(tri < S, "треугольники меньше купола");
  const arcLen = Rs * Math.asin(r / Rs), kf = R.pick([2, 3, 3, 4]), part = roundTo(arcLen / kf, 1); if (part == null) return null;
  const hl = R.pick([5.5, 6, 6.4, 6.8, 7.2, 7.5, 8]), Lf = fix(part + hl), spoke = fix(kf * part); same(spoke, fix(kf * (Lf - hl)), "спица");
  const who = R.pick([["Федя и Вова", "решили"], ["Аня и Маша", "решили"], ["Петя и Коля", "решили"], ["Лена и Оля", "решили"], ["Саша и Дима", "решили"], ["Ира и Света", "решили"]]);
  const KW = { 2: "вдвое", 3: "втрое", 4: "вчетверо" }[kf], KN = { 2: "двух", 3: "трёх", 4: "четырёх" }[kf];
  const ctx = `${who[0]} ${who[1]} узнать площадь купола раскрытого зонта. Купол зонта состоит из ${NW} одинаковых клиньев, натянутых на спицы, и похож на часть сферы — сферический сегмент. Сверху купол зонта выглядит как правильный ${N === 8 ? "восьми" : "десяти"}угольник.\nРасстояние между концами соседних спиц $a=${a}$ см, высота купола $h=${h}$ см, расстояние $d$ между концами спиц, противоположных друг другу, равно ${2 * r} см (рис. 1 и 2).\nЗонт складной: в сложенном виде каждая спица складывается ${KW} (зонт «в ${KN} сложениях»). Длина сложенного зонта ${pl(Lf)} см, из них на ручку приходится ${pl(hl)} см.\nЧисло $\\pi$ примите равным $3{,}14$.`;
  const T = [];
  T.push({ text: "Найдите длину спицы зонта. Ответ дайте в сантиметрах.", answer: num(spoke), solution: `Без ручки длина сложенного зонта $${tx(Lf)}-${tx(hl)}=${tx(part)}$ см — это длина одной части спицы.\nСпица складывается ${KW}: $${kf}\\cdot${tx(part)}=${tx(spoke)}$ см.` });
  T.push({ text: `Поскольку зонт сшит из треугольных клиньев, ребята предположили, что площадь купола можно найти как сумму площадей ${N} треугольников с основанием $a$ и высотой ${pl(hT)} см. Найдите площадь, которая получится при таком вычислении. Ответ дайте в квадратных сантиметрах.`, answer: num(tri),
    solution: `Площадь одного треугольника: $\\dfrac12\\cdot${a}\\cdot${tx(hT)}=${tx(fix((a * hT) / 2))}$ см².\nВсего ${N} треугольников: $${N}\\cdot${tx(fix((a * hT) / 2))}=${tx(tri)}$ см².` });
  T.push({ text: "Найдите радиус $R$ сферы купола зонта. Ответ дайте в сантиметрах.", answer: Rs,
    solution: `Центр сферы $O$ лежит на оси зонта. Расстояние от $O$ до плоскости концов спиц равно $R-${h}$, половина отрезка $d$ равна ${r} см.\nПо теореме Пифагора $R^2=(R-${h})^2+${r}^2$, откуда $${2 * h}R=${h * h}+${r * r}=${h * h + r * r}$, $R=${Rs}$ см.` });
  T.push({ text: "Ребята решили вычислить площадь купола зонта по формуле площади поверхности сферического сегмента $S=2\\pi Rh$, где $R$ — радиус сферы, $h$ — высота сегмента. Найдите площадь купола этим способом. Ответ дайте в квадратных сантиметрах и округлите до целого.", answer: S,
    solution: `$S=2\\cdot3{,}14\\cdot${Rs}\\cdot${h}=${tx(fix(Sx))}\\approx${S}$ см².` });
  // 5 — ткань: доля обрезков или число зонтов
  if (R.chance(0.6)) {
    let done = false; for (let tr = 0; tr < 60 && !done; tr++) {
      const len = R.pick([12, 14, 15, 16, 18, 20, 24, 25]), wid = R.pick([120, 140, 150, 160]), roll = len * 100 * wid, per = R.pick([Math.ceil(S / N / 50) * 50 + 50, Math.ceil(S / N / 100) * 100 + 100]);
      const zon = Math.floor((roll * R.pick([0.82, 0.85, 0.88, 0.9, 0.92])) / (N * per)), used = zon * N * per, w = ((roll - used) / roll) * 100, wr = roundTo(w, 0); if (wr == null || wr <= 0 || zon < 5) continue;
      same(wr, Math.round(100 - (zon * N * per * 100) / roll), "обрезки");
      T.push({ text: `Ткань для зонтов продаётся в рулонах длиной ${len} м и шириной ${wid} см. На один клин с учётом припусков на швы уходит ${per} см² ткани. Из одного рулона выкроили клинья для ${zon} таких зонтов. Сколько процентов ткани рулона ушло в обрезки? Ответ округлите до целого.`, answer: wr,
        solution: `Площадь ткани в рулоне: $${len * 100}\\cdot${wid}=${tx(roll)}$ см². На ${zon} зонтов по ${N} клиньев ушло $${zon}\\cdot${N}\\cdot${per}=${tx(used)}$ см².\nОбрезки: $${tx(roll)}-${tx(used)}=${tx(roll - used)}$ см², это $\\dfrac{${tx(roll - used)}}{${tx(roll)}}\\cdot100\\approx${tx(+w.toFixed(2))}\\approx${wr}$ %.` });
      done = true; }
    if (!done) return null;
  } else {
    const len = R.pick([15, 16, 18, 20, 24, 25, 30]), wid = R.pick([140, 150, 160]), roll = len * 100 * wid, per = Math.ceil(S / N / 100) * 100 + R.pick([0, 100, 200]), zon = Math.floor(roll / (N * per));
    let c = 0, rest = roll; while (rest >= N * per) { rest -= N * per; c++; } same(c, zon, "число зонтов");
    T.push({ text: `Ткань для зонтов продаётся в рулонах длиной ${len} м и шириной ${wid} см. На один клин с учётом припусков на швы уходит ${per} см² ткани. Какое наибольшее число таких зонтов можно сшить из одного рулона, если ткани хватит на любой раскрой (учитывайте только площадь)?`, answer: zon,
      solution: `Площадь ткани в рулоне: $${len * 100}\\cdot${wid}=${tx(roll)}$ см². На один зонт нужно $${N}\\cdot${per}=${N * per}$ см².\n$${tx(roll)}:${N * per}\\approx${tx(+(roll / (N * per)).toFixed(2))}$ — можно сшить ${zon} зонтов.` });
  }
  if (new Set(T.map((q) => String(q.answer))).size < 5) return null;
  // рис. 1 — вид сбоку: купол, ось, ручка; рис. 2 — вид сверху
  const th = Math.asin(r / Rs), c0 = -m; // центр сферы в (0, −m), концы спиц на y = 0
  const els = [{ k: "poly", p: arc(0, c0, Rs, Math.PI / 2 - th, Math.PI / 2 + th, 40), fill: "#cfe6f7", w: 2.2 }];
  for (const f of [-0.6, -0.25, 0.25, 0.6]) { const aa = Math.PI / 2 + f * th; els.push({ k: "l", p: arc(0, c0, Rs, Math.PI / 2, aa, 12).map((q) => [q[0] * 0.98, q[1]]), w: 1, col: "#5d7890" }); }
  els.push({ k: "l", p: [[0, h], [0, -h * 1.9]], w: 2.4 }, { k: "l", p: arc(-h * 0.22, -h * 1.9, h * 0.22, 0, -Math.PI, 12), w: 2.4 },
    { k: "dim", a: [-r, 0], b: [r, 0], t: "d", off: -18, tl: -12, dx: 30, it: true }, { k: "dim", a: [r * 0.55, 0], b: [r * 0.55, h], t: "h", off: 0, tl: 0, dx: 10, it: true }, { k: "l", p: [[-r, 0], [r, 0]], dash: true, w: 1 },
    { k: "t", at: [0, -h * 1.9], t: "Рис. 1", dy: 18, dx: 60, it: true, size: 14 });
  const top = []; const poly = []; for (let i = 0; i < N; i++) { const aa = Math.PI / 2 + (2 * Math.PI * i) / N; poly.push([r * Math.cos(aa), r * Math.sin(aa)]); }
  top.push({ k: "poly", p: poly, fill: "#cfe6f7", w: 2 }); for (const q of poly) top.push({ k: "l", p: [[0, 0], q], w: 1, col: "#5d7890" });
  top.push({ k: "dot", c: [0, 0], r: 3 }, { k: "dim", a: poly[0], b: poly[1], t: "a", off: 12, tl: 10, it: true }, { k: "t", at: [0, -r], t: "Рис. 2", dy: 18, it: true, size: 14 });
  return block(19, "Зонт", ctx, [{ type: "scene", W: 300, H: 190, els }, { type: "scene", W: 180, H: 180, pad: 30, els: top }], T);
}

// =====================================================================================
// ОСАГО (ФИПИ): реальная таблица КБМ (классы М, 0…13) и фрагмент таблицы КВС; класс, КБМ, КВС, стоимость полиса, камеры средней скорости
export const KBM_CLASSES = ["М", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13"];
export const KBM = { М: 2.45, 0: 2.3, 1: 1.55, 2: 1.4, 3: 1, 4: 0.95, 5: 0.9, 6: 0.85, 7: 0.8, 8: 0.75, 9: 0.7, 10: 0.65, 11: 0.6, 12: 0.55, 13: 0.5 };
// класс по окончании года при 0, 1, 2, 3, 4 и более страховых выплатах
export const KBM_NEXT = { М: ["0", "М", "М", "М", "М"], 0: ["1", "М", "М", "М", "М"], 1: ["2", "М", "М", "М", "М"], 2: ["3", "1", "М", "М", "М"], 3: ["4", "1", "М", "М", "М"], 4: ["5", "2", "1", "М", "М"], 5: ["6", "3", "1", "М", "М"],
  6: ["7", "4", "2", "М", "М"], 7: ["8", "4", "2", "М", "М"], 8: ["9", "5", "2", "М", "М"], 9: ["10", "5", "2", "1", "М"], 10: ["11", "6", "3", "1", "М"], 11: ["12", "6", "3", "1", "М"], 12: ["13", "6", "3", "1", "М"], 13: ["13", "7", "3", "1", "М"] };
const KVS_AGE = [[16, 21, "16–21"], [22, 24, "22–24"], [25, 29, "25–29"], [30, 34, "30–34"], [35, 39, "35–39"], [40, 49, "40–49"], [50, 59, "50–59"], [60, 200, "старше 59"]];
const KVS_EXP = [[0, 0, "0"], [1, 1, "1"], [2, 2, "2"], [3, 4, "3–4"], [5, 6, "5–6"], [7, 9, "7–9"], [10, 14, "10–14"], [15, 99, "более 14"]];
const KVS = [[1.87, 1.87, 1.87, 1.66, 1.66, null, null, null], [1.77, 1.77, 1.77, 1.04, 1.04, 1.04, null, null], [1.77, 1.69, 1.63, 1.04, 1.04, 1.04, 1.01, null], [1.63, 1.63, 1.63, 1.04, 1.04, 1.01, 0.96, 0.96],
  [1.63, 1.63, 1.63, 0.99, 0.96, 0.96, 0.96, 0.96], [1.63, 1.63, 1.63, 0.96, 0.96, 0.96, 0.96, 0.96], [1.63, 1.63, 1.63, 0.96, 0.96, 0.96, 0.96, 0.96], [1.6, 1.6, 1.6, 0.93, 0.93, 0.93, 0.93, 0.93]];
const grp = (G, v) => G.findIndex(([a, b]) => v >= a && v <= b);
const kvs = (age, exp) => { const i = grp(KVS_AGE, age), j = grp(KVS_EXP, exp); return i < 0 || j < 0 ? null : KVS[i][j]; };
const nextCls = (c, n) => KBM_NEXT[c][Math.min(4, n)];
const ORD = ["первый", "второй", "третий", "четвёртый", "пятый", "шестой"], ORDG = ["первого", "второго", "третьего", "четвёртого", "пятого", "шестого"];
const lt = (n) => { const m = n % 100, k = n % 10; return `${n} ${m > 10 && m < 20 ? "лет" : k === 1 ? "год" : k >= 2 && k <= 4 ? "года" : "лет"}`; };
const PAY = (n) => (n === 0 ? "ни одной страховой выплаты" : n === 1 ? "одна страховая выплата" : `${n} страховые выплаты`);
export function osago(R) {
  const who = pickName(R), K = R.pick([4, 4, 5]); // спрашиваем про начало K-го года
  const hist = []; for (let i = 0; i < K - 1; i++) hist.push(R.pick([0, 0, 0, 1, 1, 2])); if (!hist.some(Boolean)) return null;
  const cls = ["3"]; for (let i = 0; i < K - 1; i++) cls.push(nextCls(cls[i], hist[i])); // cls[i] — класс на начало (i+1)-го года
  // второй способ: класс по правилу «−3 и т. д.» не годится, поэтому пересчитываем по строкам таблицы, записанной другим способом (столбцами)
  { const COL = [0, 1, 2, 3, 4].map((n) => KBM_CLASSES.map((c) => KBM_NEXT[c][n])); let c = "3"; for (let i = 0; i < K - 1; i++) c = COL[Math.min(4, hist[i])][KBM_CLASSES.indexOf(c)]; same(c, cls[K - 1], "класс"); }
  const cK = cls[K - 1], cP = cls[K - 2]; if (cK === "М") return null;
  const age0 = R.int(18, 45), exp0 = R.pick([0, 0, 1, 2, 3]); if (age0 - exp0 < 18) return null;
  const vK = kvs(age0 + K - 1, exp0 + K - 1), vP = kvs(age0 + K - 2, exp0 + K - 2); if (vK == null || vP == null) return null;
  const kK = KBM[cK], kP = KBM[cP]; if (fix(kK * vK) === fix(kP * vP)) return null;
  const base = R.pick([3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000]); const pP = fix(base * kP * vP), pK = fix(base * kK * vK); if (!fin(pP, 2) || !fin(pK, 2)) return null;
  same(pK, fix((pP * kK * vK) / (kP * vP)), "стоимость полиса");
  // 5 — камеры средней скорости
  let cam = null; for (let t = 0; t < 80 && !cam; t++) { const lim = R.pick([60, 70, 90]), v = lim + R.pick([-8, -5, 6, 8, 10, 12, 14, 15, 18, 20]), sec = R.int(80, 300), S = (v * sec) / 3600; if (fin(S, 2) && S >= 1.5 && S <= 6) cam = { lim, v, sec, S: fix(S) }; }
  if (!cam) return null; same(fix(cam.S / (cam.sec / 3600)), cam.v, "средняя скорость");
  const mm = Math.floor(cam.sec / 60), ss = cam.sec % 60, over = cam.v > cam.lim;
  const ctx = `Каждый водитель в Российской Федерации должен быть застрахован по программе обязательного страхования гражданской ответственности (ОСАГО). Стоимость полиса получается умножением базового тарифа на несколько коэффициентов. Коэффициенты зависят от характеристик автомобиля, возраста и стажа водителя, а также от того, были ли страховые выплаты по вине водителя в прошлые годы.\nКоэффициент бонус-малус (КБМ) зависит от класса, присваиваемого водителю. Класс определяется каждый год по таблице 1: в начале первого года страхования водителю присваивается класс 3, а класс на следующий год зависит от класса на начало прошедшего года и от числа страховых выплат за этот год.\nКоэффициент возраста и стажа (КВС) определяется по таблице 2 (фрагмент) в начале каждого года страхования.\n${who.n} впервые ${g(who, "получил", "получила")} полис ОСАГО в возрасте ${age0} ${age0 % 10 === 1 && age0 !== 11 ? "года" : "лет"}${exp0 ? `, имея стаж вождения ${exp0} ${exp0 === 1 ? "год" : exp0 < 5 ? "года" : "лет"}` : ", сразу после получения водительских прав"}. За ${ORD[0]} год страхования — ${PAY(hist[0])}${hist.slice(1).map((n, i) => `; за ${ORD[i + 1]} — ${PAY(n)}`).join("")}.`;
  const t1 = tbl([[{ t: "Класс", rs: 2 }, { t: "КБМ", rs: 2 }, { t: "Класс через год при числе страховых выплат", cs: 5 }], ["0", "1", "2", "3", "4+"],
    ...KBM_CLASSES.map((c) => [c, pl(KBM[c]), ...KBM_NEXT[c]])], 2);
  const t2 = tbl([[{ t: "Возраст, лет", rs: 2 }, { t: "Стаж, лет", cs: 8 }], KVS_EXP.map((x) => x[2]), ...KVS_AGE.map((a, i) => [a[2], ...KVS[i].map((v) => (v == null ? "—" : pl(v)))])], 2);
  const T = [];
  T.push({ text: `Какой класс будет присвоен водителю в начале ${ORDG[K - 1]} года страхования?`, answer: cK,
    solution: `В начале первого года — класс 3. По таблице 1:\n${hist.map((n, i) => `${ORD[i]} год: класс ${cls[i]}, ${n} выпл. → в начале ${ORDG[i + 1]} года класс ${cls[i + 1]}`).join(";\n")}.` });
  T.push({ text: `Чему будет равен КБМ в начале ${ORDG[K - 1]} года страхования?`, answer: num(kK), solution: `В начале ${ORDG[K - 1]} года класс ${cK} (задание 1). По таблице 1 КБМ $=${tx(kK)}$.` });
  const aK = age0 + K - 1, eK = exp0 + K - 1;
  T.push({ text: `Чему будет равен КВС в начале ${ORDG[K - 1]} года страхования?`, answer: num(vK), solution: `Каждый год возраст и стаж увеличиваются на 1. В начале ${ORDG[K - 1]} года водителю ${lt(aK)}, стаж — ${lt(eK)}.\nПо таблице 2 (строка «${KVS_AGE[grp(KVS_AGE, aK)][2]}», столбец «${KVS_EXP[grp(KVS_EXP, eK)][2]}») КВС $=${tx(vK)}$.` });
  T.push({ text: `В начале ${ORDG[K - 2]} года страхования полис стоил ${pl(pP)} руб. Сколько рублей будет стоить полис в начале ${ORDG[K - 1]} года, если другие коэффициенты, а также базовый тариф не изменятся?`, answer: num(pK),
    solution: `В начале ${ORDG[K - 2]} года класс ${cP}, КБМ $=${tx(kP)}$, водителю ${lt(aK - 1)}, стаж — ${lt(eK - 1)}, КВС $=${tx(vP)}$. В начале ${ORDG[K - 1]} года КБМ $=${tx(kK)}$, КВС $=${tx(vK)}$.\nСтоимость меняется пропорционально произведению КБМ·КВС: $${tx(pP)}\\cdot\\dfrac{${tx(kK)}\\cdot${tx(vK)}}{${tx(kP)}\\cdot${tx(vP)}}=${tx(pK)}$ руб.` });
  const ask = R.chance(0.5) && over;
  T.push({ text: `На дороге установлены камеры, фиксирующие среднюю скорость автомобиля на участке между ними. Расстояние между камерами ${pl(cam.S)} км, разрешённая скорость на участке ${cam.lim} км/ч. Автомобиль, которым управлял${who.f ? "а" : ""} ${who.n}, проехал этот участок за ${mm} мин ${ss ? ss + " с" : ""}`.trim() + `. ${ask ? `На сколько километров в час средняя скорость автомобиля превысила разрешённую?` : `Найдите среднюю скорость автомобиля на этом участке. Ответ дайте в километрах в час.`}`, answer: ask ? cam.v - cam.lim : cam.v,
    solution: `Время в пути: ${mm} мин${ss ? " " + ss + " с" : ""} $=${cam.sec}$ с $=\\dfrac{${cam.sec}}{3600}$ ч.\nСредняя скорость: $${tx(cam.S)}:\\dfrac{${cam.sec}}{3600}=\\dfrac{${tx(cam.S)}\\cdot3600}{${cam.sec}}=${cam.v}$ км/ч.${ask ? `\nПревышение: $${cam.v}-${cam.lim}=${cam.v - cam.lim}$ км/ч.` : over ? ` Это больше разрешённых ${cam.lim} км/ч.` : ` Это меньше разрешённых ${cam.lim} км/ч.`}` });
  if (new Set(T.map((q) => String(q.answer))).size < 4) return null;
  return block(20, "ОСАГО", ctx, [note("Таблица 1. Коэффициент бонус-малус (КБМ). Класс на начало года страхования, КБМ и класс на начало следующего года в зависимости от числа страховых выплат за год (4+ — четыре и более выплаты)"), t1, note("Таблица 2. Коэффициент возраста и стажа (КВС), фрагмент"), t2], T);
}

// =====================================================================================
// Террасы (ФИПИ): склон холма, площадь склона, уклон, уменьшение площади, урожай риса, наибольший урожай за год
const SLOPE = [[16, 63, 65], [11, 60, 61], [9, 40, 41], [12, 35, 37], [7, 24, 25], [13, 84, 85], [36, 77, 85], [39, 80, 89], [5, 12, 13], [20, 99, 101], [15, 112, 113], [24, 143, 145], [60, 91, 109], [33, 56, 65], [28, 45, 53], [8, 15, 17]];
export function terraces(R) {
  const cand = []; for (const [a, b, c] of SLOPE) for (let s = 1; s <= 8; s++) if (a * s >= 6 && a * s <= 48 && b * s >= 20 && b * s <= 160 && a / b <= 0.62) cand.push([a * s, b * s, c * s]);
  const [H, P, AB] = R.pick(cand); if (H === 16 && P === 63) return null; // числа примера не повторяем
  same(Math.hypot(H, P), AB, "длина склона");
  const W = R.pick([10, 12, 15, 18, 20, 24, 25, 30, 40]), who = pickName(R);
  const Sslope = AB * W, Splant = P * W, slope = (H / P) * 100, slopeR = roundTo(slope, 1); if (slopeR == null) return null;
  const red = ((AB - P) / AB) * 100, redR = roundTo(red, 1); if (redR == null) return null;
  same(roundTo(((Sslope - Splant) / Sslope) * 100, 1), redR, "уменьшение площади");
  const nT = R.pick([0.5, 0.75, 1, 1.2, 1.25, 1.5, 2, 2.5].map((hs) => H / hs).filter((q) => Number.isInteger(q) && q >= 4 && q <= 24 && fin(P / q, 3))); if (!nT) return null;
  const T = [];
  T.push({ text: "Найдите площадь расчищенного склона $ABCD$. Ответ дайте в квадратных метрах.", answer: Sslope,
    solution: `Длина склона $AB$ — гипотенуза прямоугольного треугольника $AHB$: $AB=\\sqrt{${H}^2+${P}^2}=\\sqrt{${H * H + P * P}}=${AB}$ м.\n$S_{ABCD}=AB\\cdot BC=${AB}\\cdot${W}=${Sslope}$ м².` });
  if (R.chance(0.55)) T.push({ text: "Уклоном склона называют тангенс угла наклона склона к горизонтали, выраженный в процентах. Террасы на склоне можно строить, если уклон не превышает 50 %. Найдите уклон склона $AB$. Ответ округлите до десятых.", answer: num(slopeR),
    solution: `$\\operatorname{tg}\\alpha=\\dfrac{AH}{HB}=\\dfrac{${H}}{${P}}\\approx${tx(+(H / P).toFixed(4))}$, уклон $\\approx${tx(+slope.toFixed(2))}\\%\\approx${tx(slopeR)}\\%$ — это меньше 50 %, террасы строить можно.` });
  else T.push({ text: `Склон разбили на ${nT % 10 >= 2 && nT % 10 <= 4 && (nT < 12 || nT > 14) ? nT + " одинаковые террасы-ступени" : nT + " одинаковых террас-ступеней"} (рис. 1). Найдите высоту одной ступени. Ответ дайте в метрах.`, answer: num(fix(H / nT)),
    solution: `Все ступени вместе поднимаются на высоту $AH=${H}$ м, ступени одинаковые.\n$${H}:${nT}=${tx(fix(H / nT))}$ м.` });
  T.push({ text: "На сколько процентов площадь, отведённая под посадки ($HBCF$), меньше площади расчищенного склона? Ответ округлите до десятых.", answer: num(redR),
    solution: `Площадь под посадки: $HB\\cdot BC=${P}\\cdot${W}=${Splant}$ м², площадь склона ${Sslope} м².\n$\\dfrac{${Sslope}-${Splant}}{${Sslope}}\\cdot100\\%\\approx${tx(+red.toFixed(3))}\\%\\approx${tx(redR)}\\%$.` });
  const y = R.pick([400, 450, 500, 550, 600, 650, 700, 750, 800]), loss = R.pick([10, 12, 15, 18, 20, 25]), white = fix((Splant * y * (100 - loss)) / 100 / 1000); if (!fin(white, 3)) return null;
  same(white, fix((Splant * y) / 1000 - (Splant * y * loss) / 100000), "белый рис");
  T.push({ text: `С каждого квадратного метра террас собирают в среднем ${y} г неочищенного (бурого) риса. При шлифовке бурого риса, в результате которой получается белый рис, теряется ${loss} % массы. Сколько килограммов белого риса получится с участка $HBCF$?`, answer: num(white),
    solution: `Бурого риса: $${Splant}\\cdot${y}=${tx(Splant * y)}$ г $=${tx(fix((Splant * y) / 1000))}$ кг.\nПосле шлифовки остаётся $${100 - loss}\\%$: $${tx(fix((Splant * y) / 1000))}\\cdot${tx(fix((100 - loss) / 100))}=${tx(white)}$ кг.` });
  // 5 — два урожая в год, три культуры
  const crops = R.pick([["рис", "кукуруза", "просо"], ["рис", "соя", "гречиха"], ["рис", "кукуруза", "соя"], ["рис", "просо", "фасоль"]]);
  const m1 = R.pick(["июнь", "май"]), m2 = R.pick(["сентябрь", "октябрь"]);
  let tab = null; for (let t = 0; t < 50 && !tab; t++) { const r1 = crops.map(() => R.int(30, 75) * 10), r2 = crops.map(() => R.int(30, 75) * 10); const b1 = Math.max(...r1), b2 = Math.max(...r2); if (r1.filter((v) => v === b1).length === 1 && r2.filter((v) => v === b2).length === 1 && r1.indexOf(b1) !== r2.indexOf(b2)) tab = [r1, r2]; }
  if (!tab) return null;
  const [r1, r2] = tab, b1 = Math.max(...r1), b2 = Math.max(...r2), best = fix(((b1 + b2) * Splant) / 1000);
  { let mx = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) mx = Math.max(mx, (r1[i] + r2[j]) * Splant); same(fix(mx / 1000), best, "наибольший урожай"); }
  T.push({ text: `На террасах можно собирать два урожая в год: в ${m1 === "июнь" ? "июне" : "мае"} и в ${m2 === "сентябрь" ? "сентябре" : "октябре"}. В таблице указана средняя урожайность культур (в граммах с 1 м²) для каждого из урожаев. Какую наибольшую массу урожая (в килограммах) можно собрать за год с участка $HBCF$, если для каждого урожая выбрать одну культуру?`, answer: num(best),
    fig: tbl([["Урожай", ...crops.map((c) => c[0].toUpperCase() + c.slice(1))], [m1 === "июнь" ? "Июньский" : "Майский", ...r1.map(String)], [m2 === "сентябрь" ? "Сентябрьский" : "Октябрьский", ...r2.map(String)]]),
    solution: `Для первого урожая выгоднее всего ${crops[r1.indexOf(b1)]} (${b1} г/м²), для второго — ${crops[r2.indexOf(b2)]} (${b2} г/м²).\nЗа год с 1 м²: $${b1}+${b2}=${b1 + b2}$ г; с участка: $${b1 + b2}\\cdot${Splant}=${tx((b1 + b2) * Splant)}$ г $=${tx(best)}$ кг.` });
  if (new Set(T.map((q) => String(q.answer))).size < 5) return null;
  const ctx = `${who.n} ${g(who, "владеет", "владеет")} участком на склоне холма. Склон ${g(who, "он", "она")} ${g(who, "расчистил", "расчистила")}: получился прямоугольник $ABCD$ шириной $BC=${W}$ м (рис. 2). Высота склона $AH=${H}$ м, а его горизонтальная проекция $HB=${P}$ м (рис. 1).\nЧтобы выращивать рис, склон превратили в террасы — горизонтальные ступени, на которых удерживается вода. Площадь, которую можно засадить на террасах, равна площади горизонтальной проекции склона — прямоугольника $HBCF$.`;
  // рис. 1 — разрез склона со ступенями; рис. 2 — склон и его проекция (наклонная проекция по ширине)
  const st = [[0, H]]; for (let i = 0; i < nT; i++) { const x0 = (P * i) / nT, y1 = H - (H * (i + 1)) / nT; st.push([x0 + P / nT, H - (H * i) / nT], [x0 + P / nT, y1]); }
  const sc = 1; const f1 = [{ k: "poly", p: [[0, 0], ...st, [P, 0]], fill: "#d8c7a4", w: 1.4 }, { k: "l", p: [[0, H], [P, 0]], dash: true, w: 1.3 }, { k: "l", p: [[0, 0], [0, H]], w: 1.6 },
    { k: "l", p: [[0, Math.min(H, P) * 0.12 * sc], [Math.min(H, P) * 0.12 * sc, Math.min(H, P) * 0.12 * sc], [Math.min(H, P) * 0.12 * sc, 0]], w: 1 },
    { k: "t", at: [0, H], t: "A", dx: -12, dy: -6, it: true, size: 17 }, { k: "t", at: [0, 0], t: "H", dx: -12, dy: 10, it: true, size: 17 }, { k: "t", at: [P, 0], t: "B", dx: 12, dy: 10, it: true, size: 17 },
    { k: "hatch", a: [-P * 0.04, 0], b: [P * 1.04, 0], side: -1 }, { k: "t", at: [P / 2, 0], t: "Рис. 1", dy: 28, it: true, size: 14 }];
  const vx = W * 0.55, vy = W * 0.4, k2 = Math.max(1, P / 60), sP = P / k2, sH = H / k2, sv = [vx / k2 * 1.2, vy / k2 * 1.2];
  const A2 = [0, sH], H2 = [0, 0], B2 = [sP, 0], C2 = [sP + sv[0], sv[1]], D2 = [sv[0], sH + sv[1]], F2 = [sv[0], sv[1]];
  const f2 = [{ k: "poly", p: [H2, B2, C2, F2], fill: "#bfe3b0", w: 1.4, dash: "5 4" }, { k: "poly", p: [A2, B2, C2, D2], fill: "rgba(205,175,120,0.55)", w: 2 }, { k: "l", p: [A2, H2], dash: true, w: 1.2 }, { k: "l", p: [D2, F2], dash: true, w: 1.2 },
    ...[["A", A2, -12, -6], ["H", H2, -12, 10], ["B", B2, 6, 12], ["C", C2, 12, -4], ["D", D2, -4, -12], ["F", F2, -12, -8]].map(([t, at, dx, dy]) => ({ k: "t", at, t, dx, dy, it: true, size: 17 })),
    { k: "t", at: [sP / 2, 0], t: "Рис. 2", dy: 28, it: true, size: 14 }];
  return block(21, "Террасы", ctx, [{ type: "scene", W: 360, H: 150, pad: 36, els: f1 }, { type: "scene", W: 340, H: 170, pad: 36, els: f2 }], T);
}

// =====================================================================================
// Квартира, Участок, Печь для бани, Листы бумаги, Тарифы (мобильная связь и интернет) — построители oge15.js с новыми числами.
// Второй способ: ответы пересчитываются здесь же прямо по параметрам.
const KEYS = ["wc", "hall", "store", "bed", "lb", "live", "kit", "lk"];
const HALL = 33 * 18 - Object.values(FLAT_CELLS).reduce((a, b) => a + b, 0);
const CELLS = { ...FLAT_CELLS, hall: HALL };
const FLOORS = [["Паркетная доска", "доска", 20, 80], ["Паркетная доска", "доска", 16, 100], ["Ламинат", "доска", 20, 125], ["Ламинат", "доска", 25, 100], ["Керамическая плитка", "плитка", 20, 20], ["Керамическая плитка", "плитка", 40, 40], ["Керамическая плитка", "плитка", 20, 40], ["Керамогранит", "плитка", 50, 50]];
const WHERE = { live: "в гостиной", kit: "на кухне", bed: "в спальне", hall: "в коридоре", wc: "в санузле", store: "в кладовой" };
const LETTERS = ["А", "Б", "В", "Г", "Д", "Е", "Ж", "З", "И", "К"];
function washerRand(R) {
  const type = R.pick(["верт.", "фронт."]), min = R.pick([5, 6, 6.5, 7]), n = R.int(7, 10), rows = [];
  for (let i = 0; i < n; i++) { const ty = R.chance(0.5) ? "верт." : "фронт.", cap = R.pick([5, 5.5, 6, 6.5, 7, 8]), price = R.int(180, 330) * 100, con = R.int(12, 60) * 100, del = R.pick([0, 0, 5, 10, 15]);
    rows.push([LETTERS[i], cap, ty, price, con, del, ty === "верт." ? `${R.pick([85, 89, 90])} × 40 × 60` : `85 × 60 × ${R.pick([40, 42, 44, 45, 47, 50, 55])}`]); }
  const okR = rows.filter((r) => r[2] === type && r[1] >= min); if (okR.length < 2) return null;
  const cost = (r) => r[3] + r[4] + (r[3] * r[5]) / 100, best = Math.min(...okR.map(cost)); if (okR.filter((r) => Math.abs(cost(r) - best) < 1e-9).length > 1) return null;
  // второй способ: перебор всех моделей с отсевом по условию внутри
  let b2 = Infinity; for (const r of rows) if (r[2] === type && !(r[1] < min)) b2 = Math.min(b2, r[3] * (1 + r[5] / 100) + r[4]); same(b2, best, "стиральная машина");
  return { type, min, rows, best };
}
function tariffRand(R) {
  const mb = R.int(5, 13) * 50, plans = [["0", 0, 0, R.pick([1, 1.1, 1.2, 1.3])], [String(R.pick([300, 400, 500])), 0, 0, 0], [String(R.pick([700, 800, 1000])), 0, 0, 0]];
  plans[1][2] = +plans[1][0]; plans[1][1] = R.int(25, 50) * 10; plans[1][3] = R.pick([1.2, 1.4, 1.5]); plans[2][2] = +plans[2][0]; plans[2][1] = R.int(55, 95) * 10; plans[2][3] = R.pick([0.8, 1, 1.2]);
  if (R.chance(0.35)) plans[2] = ["Безлимитный", R.int(80, 120) * 10, Infinity, 0];
  const cost = (p) => p[1] + Math.max(0, mb - p[2]) * p[3], all = plans.map(cost), best = Math.min(...all); if (all.filter((v) => Math.abs(v - best) < 1e-9).length > 1 || !fin(best, 2)) return null;
  let b2 = Infinity; for (const [, fee, inc, pr] of plans) b2 = Math.min(b2, mb <= inc ? fee : fee + (mb - inc) * pr); same(fix(b2), fix(best), "тариф");
  return { intro: "В квартире планируется подключить интернет.", mb, plans, best };
}
export function apartment(R) {
  const lab = Object.fromEntries(R.shuffle([1, 2, 3, 4, 5, 6, 7, 8]).map((v, i) => [KEYS[i], v])), cell = R.pick([0.4, 0.4, 0.5]);
  const ask1 = R.shuffle(["wc", "hall", "store", "bed", "live", "kit"]).slice(0, 4);
  const fl = R.pick(FLOORS), room = R.pick(fl[1] === "плитка" ? ["kit", "wc", "hall", "store"] : ["live", "bed", "kit", "hall"]), pack = R.pick([6, 8, 10, 12, 14, 16, 20, 25]);
  const per = (cell * 100) ** 2 / (fl[2] * fl[3]); if (!fin(per * CELLS[room], 6)) return null; if (!Number.isInteger(fix(per * CELLS[room]))) return null;
  const area = R.pick(["store", "bed", "kit", "live", "wc", "hall", "lk"]);
  const RM = ["kit", "wc", "store", "bed", "live", "hall"], pairs = []; for (const a of RM) for (const b of RM) if (a !== b) pairs.push([a, b, CELLS[a] > CELLS[b] ? 1 : 0]);
  const pct = R.pick(pairs); const v4 = pct[2] ? ((CELLS[pct[0]] - CELLS[pct[1]]) / CELLS[pct[1]]) * 100 : ((CELLS[pct[1]] - CELLS[pct[0]]) / CELLS[pct[1]]) * 100; if (roundTo(v4, 1) == null) return null;
  const w = R.chance(0.5) ? washerRand(R) : null, tf = w ? null : tariffRand(R); if (!w && !tf) return null;
  const o = { lab, cell, ask1, floor: { what: fl[0], one: fl[1], w: fl[2], h: fl[3], pack, room, where: WHERE[room] }, area, pct, t5: null };
  const { washer, tariff } = APT_T5; o.t5 = w ? washer(w) : tariff(tf);
  const b = flat(o), A = ans(b);
  // второй способ
  same(A[0], ask1.map((k) => lab[k]).join(""), "квартира №1");
  same(+A[1], Math.ceil((CELLS[room] * (cell * 100) ** 2) / (fl[2] * fl[3]) / pack - 1e-9), "квартира №2");
  same(+A[2].replace(",", "."), fix(CELLS[area] * cell * cell), "квартира №3");
  same(+A[3].replace(",", "."), roundTo(v4, 1), "квартира №4");
  same(+A[4].replace(",", "."), fix(w ? w.best : tf.best), "квартира №5");
  return wrapOld(b, "Квартиры");
}
const APT_T5 = { washer: W5, tariff: T5 };

const ADDR = [["СНТ «Луч»", "ул. Полевая"], ["СНТ «Сосновый бор»", "3-я Линия"], ["СНТ «Яблонька»", "ул. Вишнёвая"], ["СНТ «Заря»", "ул. Цветочная"], ["СНТ «Ручеёк»", "1-я Линия"], ["СНТ «Колос»", "ул. Луговая"], ["СНТ «Дружба»", "4-я Линия"], ["СНТ «Восход»", "ул. Речная"]];
export function homestead(R) {
  const keys = ["shed", "gar", "grill", "bed", "gaz", "house", "firs"], lab = Object.fromEntries(R.shuffle([1, 2, 3, 4, 5, 6, 7]).map((v, i) => [keys[i], v]));
  const [snt, st] = R.pick(ADDR), addr = `${snt}, ${st}, д. ${R.int(2, 48)}`, ask1 = R.shuffle(["bed", "gar", "grill", "gaz", "shed", "house"]).slice(0, 4);
  const q2 = R.pick(["bed", "house", "gar"]), q3 = R.chance(0.5) ? { pack: R.pick([2.5, 3, 3.5, 4, 4.5, 5, 6]) } : { pcs: R.pick([10, 15, 20, 25, 30, 40, 50]) }, q4 = R.pick(["shed", "fence", "dist"]);
  const gr = R.pick([1, 1.1, 1.2, 1.3, 1.4]), gp = R.pick([4.5, 4.8, 5, 5.2, 5.5, 6]), er = R.pick([5, 5.5, 5.8, 6, 6.2, 6.5]), ep = R.pick([4, 4.2, 4.4, 4.5, 5, 5.5]), dH = fix(er * ep - gr * gp); if (dH < 12) return null;
  const hours = R.int(4, 30) * 50, dI = fix(hours * dH); if (!Number.isInteger(dI)) return null;
  const eb = R.int(18, 26) * 1000, eo = R.int(110, 160) * 100, gb = R.int(26, 34) * 1000, go = eb + eo + dI - gb; if (go < 9000 || go > 30000) return null;
  const heat = [gb, go, gr, gp, eb, eo, er, ep];
  const b = plot({ lab, addr, ask1, q2, q3, q4, heat }), A = ans(b);
  same(A[0], ask1.map((k) => lab[k]).join(""), "участок №1");
  same(+A[1], { bed: (1 * 2 + 3 * 2) * 4, house: (5 * 4 + 2 * 1) * 4, gar: 5 * 2 * 4 }[q2], "участок №2");
  same(+A[2], q3.pack ? Math.ceil((25.5 * 2 + 40 + 16) / q3.pack - 1e-9) : Math.ceil(((25.5 * 2 + 56) / 0.25) / q3.pcs - 1e-9), "участок №3");
  same(+A[3], { shed: (24 / 600) * 100, fence: 2 * (30 + 20) - 4, dist: 10 }[q4], "участок №4");
  same(+A[4].replace(",", "."), hours, "участок №5");
  return wrapOld(b, "Участки");
}

const ARCH = [[30, 40], [24, 32], [18, 24], [40, 30], [20, 21], [24, 10], [36, 15], [15, 20], [21, 20], [27, 36], [35, 12], [32, 24], [45, 24], [28, 21], [16, 30], [40, 42]];
export function bathStove(R) {
  const room = [R.int(24, 36) / 10, R.int(20, 26) / 10, R.pick([2, 2, 2.1, 2.2])], V = fix(room[0] * room[1] * room[2]); if (!fin(V, 2)) return null;
  const door = [R.pick([60, 65, 70]), R.pick([1.8, 1.85, 1.9])], lo = Math.floor(V) - R.int(1, 4), hi = Math.ceil(V) + R.int(1, 5);
  const wOk = [lo, hi], wBad = R.chance(0.5) ? [Math.max(4, lo - 8), Math.max(5, lo - 1)] : [hi + 1, hi + 7], eR = [Math.max(4, lo - R.int(0, 2)), hi + R.int(0, 3)];
  if (V >= wBad[0] && V <= wBad[1]) return null;
  const masses = R.shuffle([R.int(36, 46), R.int(47, 60), R.int(12, 22)]); if (new Set(masses).size < 3) return null;
  const costs = [R.int(150, 230) * 100, R.int(160, 240) * 100, R.int(120, 200) * 100]; if (new Set(costs).size < 3) return null;
  const raw = [["дровяная", ...wOk, masses[0], costs[0]], ["дровяная", ...wBad, masses[1], costs[1]], ["электрическая", ...eR, masses[2], costs[2]]], st = R.shuffle(raw);
  const cable = R.int(8, 16) * 500, q1 = R.pick(["cost", "mass"]), q1vals = R.shuffle(st.map((s) => s[q1 === "cost" ? 4 : 3])), q2 = R.pick(["V", "S"]), q3 = R.pick(["noinst", "inst"]);
  const wd = raw[0], el = raw[2]; if (wd[4] === el[4] || wd[4] === el[4] + cable) return null;
  const pick4 = R.pick(st), q4 = { mass: pick4[3], pct: R.pick([5, 10, 12, 15, 20, 25]) }, arch = R.pick(ARCH).map((v, i) => (i === 0 ? v * 2 : v));
  let b; try { b = stoves({ room, door, st, cable, q1, q1vals, q2, q3, q4, arch }); } catch { return null; }
  const A = ans(b);
  same(A[0], q1vals.map((v) => st.findIndex((s) => s[q1 === "cost" ? 4 : 3] === v) + 1).join(""), "печь №1");
  same(+A[1].replace(",", "."), q2 === "V" ? V : fix(room[0] * room[1]), "печь №2");
  same(+A[2], Math.abs(q3 === "noinst" ? wd[4] - el[4] : el[4] + cable - wd[4]), "печь №3");
  same(+A[3].replace(",", "."), fix((pick4[4] * (100 - q4.pct)) / 100), "печь №4");
  same(+A[4].replace(",", "."), Math.sqrt((arch[0] / 2) ** 2 + arch[1] ** 2), "печь №5");
  if (!Number.isInteger(+A[4].replace(",", "."))) return null;
  return wrapOld(b, "Печи");
}

const AS = [[1189, 841], [841, 594], [594, 420], [420, 297], [297, 210], [210, 148], [148, 105]];
export function paperSheets(R) {
  const sheets = R.shuffle([1, 2, 3, 4, 5, 6]).slice(0, 4), has = (f) => sheets.includes(f);
  const from = R.int(0, 4), to = R.int(from + 2, 6), q2 = [from, to];
  const q3opts = []; for (let f = 0; f <= 5; f++) if (has(f + 1) && !has(f)) q3opts.push({ k: "len", f }); for (let f = 0; f <= 4; f++) if (has(f + 2) && !has(f) && !has(f + 1)) q3opts.push({ k: "wid", f }); for (const f of sheets) q3opts.push({ k: "area", f });
  const q3 = R.pick(q3opts);
  const q4o = sheets.map((f) => ({ ratio: f, big: R.chance(0.5) ? 1 : 0 })); for (const f1 of sheets) for (const f2 of sheets) if (f1 !== f2) q4o.push({ font: [f1, f2, R.pick([8, 10, 11, 12, 14, 16, 18])] });
  const q4 = R.pick(q4o); if (q4.font) { const x = (q4.font[2] * AS[q4.font[1]][0]) / AS[q4.font[0]][0]; if (roundTo(x, 0) == null || Math.round(x) < 5) return null; }
  if (q4.ratio != null) { const [l, w] = AS[q4.ratio]; if (roundTo(q4.big ? l / w : w / l, 1) == null) return null; }
  const q5 = [R.int(2, 5), R.pick([100, 250, 500]), R.pick([70, 80, 90, 100, 120, 160])]; if (!fin((q5[2] / 2 ** q5[0]) * q5[1], 4)) return null;
  const b = paperB({ sheets, q2, q3, q4, q5 }), A = ans(b), fm = sheets.slice().sort((a, c) => a - c);
  same(A[0], fm.map((k) => sheets.indexOf(k) + 1).join(""), "бумага №1");
  { let c = 1; for (let f = from; f < to; f++) c *= 2; same(+A[1], c, "бумага №2"); }
  { const v = q3.k === "len" ? Math.round((2 * AS[q3.f + 1][1]) / 10) * 10 : q3.k === "wid" ? Math.round((4 * AS[q3.f + 2][1]) / 2 / 10) * 10 : fix((AS[q3.f][0] * AS[q3.f][1]) / 100); same(+A[2].replace(",", "."), v, "бумага №3"); }
  same(+A[4].replace(",", "."), fix((q5[1] * q5[2]) / 2 ** q5[0]), "бумага №5");
  return wrapOld(b, "Бумага");
}

export function mobilePlan(R) {
  const year = R.int(2019, 2025), pm = R.pick([250, 300]), pg = R.pick([2.5, 3]), min = [], gb = [];
  for (let i = 0; i < 12; i++) { let a, b, t = 0; do { a = R.int(4, 16) * 25; b = R.int(2, 16) * 0.25; } while (Math.abs(a / 100 - b) < 0.3 && t++ < 50); min.push(a); gb.push(b); }
  if (!min.some((v) => v > pm) || !gb.some((v) => v > pg)) return null;
  const fee = R.int(6, 10) * 50, pmin = R.pick([2, 3, 4]), ppack = R.int(8, 16) * 10, sms = R.int(70, 119);
  const uniq = (arr) => arr.filter((v) => arr.indexOf(v) === arr.lastIndexOf(v));
  const q1 = R.chance(0.5) ? { gb: R.shuffle(uniq(gb)).slice(0, 4) } : { min: R.shuffle(uniq(min)).slice(0, 4) }; if ((q1.gb || q1.min).length < 4) return null;
  const q2 = R.int(0, 11), q3 = R.pick(["gb", "min", "both"]);
  let q4; const c4 = R.int(0, 2);
  if (c4 === 0) { const a = R.int(0, 10), b2 = R.int(a + 1, 11), v = ((gb[b2] - gb[a]) / gb[a]) * 100; if (!v || !fin(v, 1)) return null; q4 = { pct: [a, b2] }; }
  else if (c4 === 1) { if (gb.filter((v) => v === Math.min(...gb)).length > 1) return null; q4 = { minGb: 1 }; }
  else { const n = fee + R.int(1, 4) * (fee / 10); if (!fin(((n - fee) / fee) * 100, 1)) return null; q4 = { fee: [n] }; }
  let q5; if (R.chance(0.5)) q5 = { newFee: fee + R.int(1, 4) * 25, mins: Math.ceil(Math.max(...min) / 50) * 50, gbs: Math.ceil(Math.max(...gb)), pmin: R.pick([3, 4]), ppack: R.int(12, 18) * 10 };
  else { const t = tariffRand(R); if (!t) return null; q5 = { prov: R.pick(["Сигма", "Омега", "Вектор", "Линк", "Сеть+"]), mb: t.mb, plans: t.plans }; }
  let b; try { b = mobile({ year, min, gb, fee, pm, pg, pmin, ppack, sms, q1, q2, q3, q4, q5 }); } catch { return null; }
  const A = ans(b), over = (i) => fee + Math.max(0, min[i] - pm) * pmin + Math.ceil(Math.max(0, gb[i] - pg) / 0.5 - 1e-9) * ppack;
  same(A[0], (q1.gb ? q1.gb.map((v) => gb.indexOf(v) + 1) : q1.min.map((v) => min.indexOf(v) + 1)).join(""), "тариф №1");
  same(+A[1].replace(",", "."), over(q2), "тариф №2");
  same(+A[2], q3 === "gb" ? gb.filter((v) => v > pg).length : q3 === "min" ? min.filter((v) => v > pm).length : min.filter((v, i) => v <= pm && gb[i] <= pg).length, "тариф №3");
  if (q5.newFee) { const extra = min.reduce((s, _, i) => s + over(i) - fee, 0); same(+A[4], 12 * (q5.newFee - fee) < extra ? q5.newFee : fee, "тариф №5"); }
  return wrapOld(b, "Мобильный интернет");
}

// план выпуска: сюжет → число блоков (порядок в банке — по кругу)
export const PLAN = [[greenhouse, 20], [umbrella, 20], [osago, 20], [terraces, 20], [apartment, 10], [homestead, 9], [bathStove, 14], [paperSheets, 12], [mobilePlan, 12]];
