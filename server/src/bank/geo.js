// Геометрия с чертежами: №1 и №3 ЕГЭ, №15–17 ОГЭ.
import { int, pick, fix, dec, t, frac, finite, task, TRIPLES, TRIPLES_FIN } from "./util.js";
import { tri, rightTri, circle, trapezoid, parallelogram, isoTrap, rhombus, rect, cylinder, cone, sphere, prism, box } from "./figs.js";

const deg = "^\\circ";

// ---------- треугольники ----------
const T = {
  extAngle: (n) => () => { const a = int(25, 75), b = int(25, 140 - a);
    return task(n, `В треугольнике $ABC$ угол $A$ равен $${a}${deg}$, угол $B$ равен $${b}${deg}$. Найдите внешний угол при вершине $C$. Ответ дайте в градусах.`, a + b,
      ["Внешний угол треугольника равен сумме двух внутренних углов, не смежных с ним.", `$${a}${deg}+${b}${deg}=${a + b}${deg}$.`], tri(a, b)); },
  third: (n) => () => { const a = int(25, 90), b = int(25, 150 - a);
    return task(n, `В треугольнике $ABC$ угол $A$ равен $${a}${deg}$, угол $B$ равен $${b}${deg}$. Найдите угол $C$. Ответ дайте в градусах.`, 180 - a - b, [`$\\angle C=180${deg}-${a}${deg}-${b}${deg}=${180 - a - b}${deg}$.`], tri(a, b)); },
  isoBase: (n) => () => { const c = 2 * int(10, 70); const A = (180 - c) / 2;
    return task(n, `В треугольнике $ABC$ $AC=BC$, угол $C$ равен $${c}${deg}$. Найдите угол $A$. Ответ дайте в градусах.`, A, [`$\\angle A=\\angle B=\\dfrac{180${deg}-${c}${deg}}{2}=${A}${deg}$.`], tri(A, A, { ticks: [["A", "C", 1], ["B", "C", 1]] })); },
  isoExt: (n) => () => { const A = int(20, 80);
    return task(n, `В треугольнике $ABC$ $AC=BC$, внешний угол при вершине $B$ равен $${180 - A}${deg}$. Найдите угол $C$. Ответ дайте в градусах.`, 180 - 2 * A,
      [`$\\angle B=180${deg}-${180 - A}${deg}=${A}${deg}$, $\\angle A=\\angle B=${A}${deg}$.`, `$\\angle C=180${deg}-2\\cdot${A}${deg}=${180 - 2 * A}${deg}$.`], tri(A, A, { ticks: [["A", "C", 1], ["B", "C", 1]] })); },
  bisector: (n) => () => { const a = 2 * int(15, 50), b = 2 * int(15, 80 - a / 2 > 15 ? 80 - a / 2 : 16); if (a + b >= 170) return T.third(n)();
    const x = 180 - a / 2 - b / 2;
    return task(n, `В треугольнике $ABC$ угол $A$ равен $${a}${deg}$, угол $B$ равен $${b}${deg}$. Биссектрисы $AD$ и $BE$ пересекаются в точке $O$. Найдите угол $AOB$. Ответ дайте в градусах.`, x,
      [`$\\angle OAB=${a / 2}${deg}$, $\\angle OBA=${b / 2}${deg}$.`, `$\\angle AOB=180${deg}-${a / 2}${deg}-${b / 2}${deg}=${x}${deg}$.`],
      (() => { const f = tri(a, b); const { A, B, C } = f.pts; const L = (P, Q) => Math.hypot(P[0] - Q[0], P[1] - Q[1]); const la = L(B, C), lb = L(A, C), lc = L(A, B);
        const mix = (P, Q, p, q) => [fix((p * P[0] + q * Q[0]) / (p + q)), fix((p * P[1] + q * Q[1]) / (p + q))];
        f.pts.D = mix(B, C, lb, lc); f.pts.E = mix(A, C, la, lc); f.pts.O = [fix((la * A[0] + lb * B[0] + lc * C[0]) / (la + lb + lc)), fix((la * A[1] + lb * B[1] + lc * C[1]) / (la + lb + lc))];
        f.segs.push(["A", "D"], ["B", "E"]); return f; })()); },
  height: (n) => () => { const A = int(20, 70);
    return task(n, `В треугольнике $ABC$ угол $C$ равен $90${deg}$, угол $A$ равен $${A}${deg}$, $CH$ — высота. Найдите угол $BCH$. Ответ дайте в градусах.`, A,
      [`$\\angle B=90${deg}-${A}${deg}=${90 - A}${deg}$.`, `В прямоугольном треугольнике $BCH$: $\\angle BCH=90${deg}-${90 - A}${deg}=${A}${deg}$.`],
      (() => { const f = tri(A, 90 - A); const C = f.pts.C; const H = [C[0], 0]; f.pts.H = H; f.segs.push(["C", "H"]); f.angles.push({ at: "C", from: "A", to: "B", right: true }, { at: "H", from: "C", to: "B", right: true }); return f; })()); },
  hyp: (n) => () => { const [a, b, c] = pick(TRIPLES); const k = pick([1, 1, 2]);
    return task(n, `В треугольнике $ABC$ угол $C$ равен $90${deg}$, $BC=${a * k}$, $AC=${b * k}$. Найдите $AB$.`, c * k, [`$AB=\\sqrt{${(a * k) ** 2}+${(b * k) ** 2}}=${c * k}$.`], rightTri(a, b)); },
  leg: (n) => () => { const [a, b, c] = pick(TRIPLES); const k = pick([1, 1, 2]);
    return task(n, `В треугольнике $ABC$ угол $C$ равен $90${deg}$, $AB=${c * k}$, $AC=${b * k}$. Найдите $BC$.`, a * k, [`$BC=\\sqrt{${(c * k) ** 2}-${(b * k) ** 2}}=${a * k}$.`], rightTri(a, b)); },
  sin: (n) => () => { const [a, b, c] = pick(TRIPLES_FIN); const w = pick(["sinA", "cosA", "tgA", "cosB"]); const v = { sinA: a / c, cosA: b / c, tgA: a / b, cosB: a / c }[w];
    if (!finite(...{ sinA: [a, c], cosA: [b, c], tgA: [a, b], cosB: [a, c] }[w])) return T.sin(n)();
    const nm = { sinA: "\\sin A", cosA: "\\cos A", tgA: "\\operatorname{tg} A", cosB: "\\cos B" }[w], fm = { sinA: "\\dfrac{BC}{AB}", cosA: "\\dfrac{AC}{AB}", tgA: "\\dfrac{BC}{AC}", cosB: "\\dfrac{BC}{AB}" }[w];
    const giv = w === "tgA" ? `$BC=${a}$, $AC=${b}$` : `$AB=${c}$, ${w === "cosA" ? `$AC=${b}$` : `$BC=${a}$`}`;
    return task(n, `В треугольнике $ABC$ угол $C$ равен $90${deg}$, ${giv}. Найдите $${nm}$.`, dec(v), [`$${nm}=${fm}=${t(v)}$.`], rightTri(a, b)); },
  sinFind: (n) => () => { const [a, b, c] = pick(TRIPLES_FIN); const k = pick([1, 2, 3]);
    return task(n, `В треугольнике $ABC$ угол $C$ равен $90${deg}$, $\\sin A=${t(a / c)}$, $AB=${c * k}$. Найдите $BC$.`, a * k, [`$BC=AB\\cdot\\sin A=${c * k}\\cdot${t(a / c)}=${a * k}$.`], rightTri(a, b)); },
  median: (n) => () => { const [a, b, c] = pick(TRIPLES); const k = pick([1, 2]);
    return task(n, `В прямоугольном треугольнике $ABC$ катеты $AC=${b * k}$ и $BC=${a * k}$, $CM$ — медиана. Найдите $CM$.`, dec((c * k) / 2),
      [`$AB=\\sqrt{${(b * k) ** 2}+${(a * k) ** 2}}=${c * k}$.`, `Медиана к гипотенузе равна её половине: $CM=${t((c * k) / 2)}$.`], rightTri(a, b, { pts: (s) => ({ M: [fix((b * s) / 2), fix((a * s) / 2)] }), segs: [["C", "M"]] })); },
  area30: (n) => () => { const a = int(3, 16), b = 2 * int(2, 10);
    return task(n, `В треугольнике $ABC$ $AB=${b}$, $AC=${a}$, угол $A$ равен $30${deg}$. Найдите площадь треугольника.`, dec((a * b) / 4), [`$S=\\dfrac12\\cdot AB\\cdot AC\\cdot\\sin30${deg}=\\dfrac12\\cdot${b}\\cdot${a}\\cdot\\dfrac12=${t((a * b) / 4)}$.`],
      (() => { const k = 8 / Math.max(b, a * 0.87); const f = { type: "plane", pts: { A: [0, 0], B: [fix(b * k), 0], C: [fix(a * k * Math.cos(Math.PI / 6)), fix(a * k * 0.5)] }, polys: [["A", "B", "C"]], angles: [{ at: "A", from: "B", to: "C", label: "30°" }] }; return f; })()); },
  areaH: (n) => () => { const a = 2 * int(2, 12), h = int(2, 14);
    return task(n, `В треугольнике $ABC$ сторона $AB=${a}$, высота $CH=${h}$. Найдите площадь треугольника.`, (a * h) / 2, [`$S=\\dfrac12\\cdot${a}\\cdot${h}=${(a * h) / 2}$.`],
      (() => { const f = tri(55, 65); f.pts.H = [f.pts.C[0], 0]; f.segs.push(["C", "H"]); f.angles.push({ at: "H", from: "C", to: "B", right: true }); return f; })()); },
  midline: (n) => () => { const a = 2 * int(2, 15);
    return task(n, `В треугольнике $ABC$ точки $M$ и $N$ — середины сторон $AC$ и $BC$, $AB=${a}$. Найдите $MN$.`, a / 2, ["$MN$ — средняя линия, она равна половине параллельной стороны.", `$MN=${a / 2}$.`],
      (() => { const f = tri(60, 55); const C = f.pts.C; f.pts.M = [fix(C[0] / 2), fix(C[1] / 2)]; f.pts.N = [fix((C[0] + 8) / 2), fix(C[1] / 2)]; f.segs.push(["M", "N"]); return f; })()); },
};

// ---------- окружность ----------
const C = {
  inscribed: (n) => () => { const x = int(15, 85), inv = Math.random() < 0.5;
    return task(n, inv ? `Точки $A$, $B$, $C$ лежат на окружности с центром $O$, угол $ACB$ равен $${x}${deg}$. Найдите угол $AOB$. Ответ дайте в градусах.` : `Точки $A$, $B$, $C$ лежат на окружности с центром $O$, угол $AOB$ равен $${2 * x}${deg}$. Найдите вписанный угол $ACB$. Ответ дайте в градусах.`,
      inv ? 2 * x : x, ["Вписанный угол равен половине центрального угла, опирающегося на ту же дугу.", inv ? `$\\angle AOB=2\\cdot${x}${deg}=${2 * x}${deg}$.` : `$\\angle ACB=${x}${deg}$.`],
      circle({ A: 90 + x, B: 90 - x, C: 270 }, { segs: [["O", "A"], ["O", "B"], ["C", "A"], ["C", "B"]] })); },
  diam: (n) => () => { const x = int(15, 75);
    return task(n, `$AB$ — диаметр окружности, точка $C$ лежит на окружности, угол $BAC$ равен $${x}${deg}$. Найдите угол $ABC$. Ответ дайте в градусах.`, 90 - x,
      ["Угол $ACB$ опирается на диаметр, поэтому он прямой.", `$\\angle ABC=90${deg}-${x}${deg}=${90 - x}${deg}$.`], circle({ A: 180, B: 0, C: 2 * x }, { polys: [["A", "B", "C"]] })); },
  tangent: (n) => () => { const x = int(15, 80);
    return task(n, `Хорда $AB$ стягивает дугу в $${2 * x}${deg}$. Через точку $B$ проведена касательная $BC$. Найдите угол $ABC$ между хордой и касательной. Ответ дайте в градусах.`, x,
      ["Угол между касательной и хордой равен половине дуги, заключённой внутри угла.", `$${2 * x}${deg}:2=${x}${deg}$.`],
      (() => { const f = circle({ B: 270, A: 270 + 2 * x }, { segs: [["B", "A"]] }); f.pts.C = [5, -4]; f.pts.K = [-5, -4]; f.hide = ["K"]; f.segs.push(["K", "C"]); return f; })()); },
  tanLen: (n) => () => { const [a, b, c] = pick(TRIPLES.slice(0, 7));
    return task(n, `Из точки $A$ к окружности с центром $O$ радиуса $${a}$ проведена касательная, $B$ — точка касания, $AO=${c}$. Найдите $AB$.`, b,
      ["Радиус в точку касания перпендикулярен касательной.", `$AB=\\sqrt{${c * c}-${a * a}}=${b}$.`],
      { type: "plane", pts: { O: [0, 0], A: [fix((4 * c) / a), 0], B: [fix((4 * a) / c), fix((4 * b) / c)] }, circles: [{ c: "O", r: 4 }], segs: [["O", "A"], ["O", "B"], ["A", "B"]], angles: [{ at: "B", from: "O", to: "A", right: true }] }); },
  quad: (n) => () => { const a = int(40, 140);
    return task(n, `Четырёхугольник $ABCD$ вписан в окружность, угол $ABC$ равен $${a}${deg}$. Найдите угол $ADC$. Ответ дайте в градусах.`, 180 - a,
      ["Сумма противоположных углов вписанного четырёхугольника равна $180" + deg + "$.", `$180${deg}-${a}${deg}=${180 - a}${deg}$.`], circle({ A: 200, D: 200 + a, C: 200 + 2 * a, B: 200 + a + 180 }, { polys: [["A", "B", "C", "D"]], hide: ["O"] })); },
  chord: (n) => () => { const [a, b, c] = pick(TRIPLES); const k = pick([1, 2]);
    return task(n, `Расстояние от центра $O$ окружности радиуса $${c * k}$ до хорды $AB$ равно $${a * k}$. Найдите длину хорды $AB$.`, 2 * b * k,
      ["Перпендикуляр $OH$ к хорде делит её пополам.", `$AH=\\sqrt{${(c * k) ** 2}-${(a * k) ** 2}}=${b * k}$, $AB=${2 * b * k}$.`],
      (() => { const ang = (Math.acos(a / c) * 180) / Math.PI; const f = circle({ A: -90 - ang, B: -90 + ang }, { segs: [["A", "B"], ["O", "A"]] }); f.pts.H = [0, fix((-4 * a) / c)]; f.segs.push(["O", "H"]); f.angles.push({ at: "H", from: "O", to: "B", right: true }); return f; })()); },
  rightCirc: (n) => () => { const [a, b, c] = pick(TRIPLES); const k = pick([1, 2]);
    return task(n, `Около прямоугольного треугольника с катетами $${a * k}$ и $${b * k}$ описана окружность. Найдите её радиус.`, dec((c * k) / 2),
      ["Центр описанной окружности — середина гипотенузы.", `Гипотенуза $${c * k}$, $R=${t((c * k) / 2)}$.`], circle({ A: 180, B: 0, C: 180 - 2 * ((Math.atan(a / b) * 180) / Math.PI) }, { polys: [["A", "B", "C"]] })); },
  inCircleSq: (n) => () => { const s = 2 * int(2, 15);
    return task(n, `Сторона квадрата $ABCD$ равна $${s}$. Найдите радиус окружности, вписанной в этот квадрат.`, s / 2, [`$r=\\dfrac{${s}}{2}=${s / 2}$.`],
      { type: "plane", pts: { A: [-4, -4], B: [-4, 4], C: [4, 4], D: [4, -4], O: [0, 0] }, polys: [["A", "B", "C", "D"]], circles: [{ c: "O", r: 4 }] }); },
  outSq: (n) => () => { const s = int(2, 15);
    return task(n, `Радиус окружности, описанной около квадрата, равен $${s}\\sqrt2$. Найдите сторону квадрата.`, 2 * s, ["Диагональ квадрата — диаметр: $d=" + 2 * s + "\\sqrt2$.", `Сторона $a=\\dfrac{d}{\\sqrt2}=${2 * s}$.`],
      { type: "plane", pts: { A: [-2.83, -2.83], B: [-2.83, 2.83], C: [2.83, 2.83], D: [2.83, -2.83], O: [0, 0] }, polys: [["A", "B", "C", "D"]], circles: [{ c: "O", r: 4 }], dashed: [["A", "C"]] }); },
};

// ---------- четырёхугольники ----------
const Q = {
  parAngle: (n) => () => { const a = int(25, 85);
    return task(n, `В параллелограмме $ABCD$ угол $A$ равен $${a}${deg}$. Найдите угол $B$. Ответ дайте в градусах.`, 180 - a, [`$\\angle B=180${deg}-${a}${deg}=${180 - a}${deg}$.`], parallelogram(a)); },
  parSum: (n) => () => { const s = 2 * int(15, 85);
    return task(n, `Сумма двух углов параллелограмма равна $${s}${deg}$. Найдите один из оставшихся углов. Ответ дайте в градусах.`, 180 - s / 2,
      ["Сумма двух соседних углов $180" + deg + "$, поэтому заданные углы противоположные и равны: $" + s / 2 + deg + "$.", `Оставшиеся углы: $180${deg}-${s / 2}${deg}=${180 - s / 2}${deg}$.`], parallelogram(Math.min(s / 2, 180 - s / 2))); },
  parArea: (n) => () => { let a, b; do { a = int(3, 15); b = 2 * int(2, 9); } while (a === b);
    return task(n, `Стороны параллелограмма равны $${a}$ и $${b}$, а угол между ними равен $30${deg}$. Найдите площадь параллелограмма.`, (a * b) / 2, [`$S=${a}\\cdot${b}\\cdot\\sin30${deg}=${(a * b) / 2}$.`],
      (() => { const f = parallelogram(30, Math.max(a, b), Math.min(a, b)); f.angles = [{ at: "A", from: "D", to: "B", label: "30°" }]; return f; })()); },
  rhAngle: (n) => () => { const a = int(20, 80);
    return task(n, `Диагональ $AC$ ромба $ABCD$ образует со стороной $AB$ угол $${a}${deg}$. Найдите угол $ABC$. Ответ дайте в градусах.`, 180 - 2 * a,
      [`Диагональ ромба — биссектриса угла: $\\angle BAD=${2 * a}${deg}$.`, `$\\angle ABC=180${deg}-${2 * a}${deg}=${180 - 2 * a}${deg}$.`], rhombus(2 * a)); },
  rhArea: (n) => () => { const d1 = 2 * int(2, 12); let d2 = int(3, 16); if (d2 === d1) d2 += 3;
    return task(n, `Диагонали ромба $ABCD$ равны $${d1}$ и $${d2}$. Найдите площадь ромба.`, (d1 * d2) / 2, [`$S=\\dfrac{${d1}\\cdot${d2}}{2}=${(d1 * d2) / 2}$.`], rhombus(2 * ((Math.atan(Math.min(d1, d2) / Math.max(d1, d2)) * 180) / Math.PI))); },
  rhSide: (n) => () => { const [a, b, c] = pick(TRIPLES.slice(0, 6));
    return task(n, `Диагонали ромба $ABCD$ равны $${2 * a}$ и $${2 * b}$. Найдите сторону ромба.`, c, [`Диагонали перпендикулярны и делятся пополам: $\\sqrt{${a}^2+${b}^2}=${c}$.`], rhombus(2 * ((Math.atan(a / b) * 180) / Math.PI))); },
  trMid: (n) => () => { const a = int(2, 20), b = a + 2 * int(1, 8);
    return task(n, `Основания трапеции $ABCD$ равны $${a}$ и $${b}$. Найдите её среднюю линию.`, (a + b) / 2, [`$\\dfrac{${a}+${b}}{2}=${(a + b) / 2}$.`], trapezoid(b, a)); },
  trArea: (n) => () => { const a = int(2, 14), b = a + int(2, 12), h = int(2, 12);
    return task(n, `Основания трапеции равны $${a}$ и $${b}$, высота равна $${h}$. Найдите площадь трапеции.`, dec(((a + b) * h) / 2), [`$S=\\dfrac{${a}+${b}}{2}\\cdot${h}=${t(((a + b) * h) / 2)}$.`], trapezoid(b, a)); },
  trAngle: (n) => () => { const a = int(30, 80);
    return task(n, `В равнобедренной трапеции $ABCD$ угол $A$ при большем основании равен $${a}${deg}$. Найдите угол $B$. Ответ дайте в градусах.`, 180 - a, ["Углы, прилежащие к боковой стороне, в сумме дают $180" + deg + "$.", `$\\angle B=${180 - a}${deg}$.`], isoTrap(a)); },
  rectDiag: (n) => () => { const [a, b, c] = pick(TRIPLES); const k = pick([1, 2]);
    return task(n, `Стороны прямоугольника $ABCD$ равны $${a * k}$ и $${b * k}$. Найдите диагональ $AC$.`, c * k, [`$AC=\\sqrt{${(a * k) ** 2}+${(b * k) ** 2}}=${c * k}$.`], rect(b, a)); },
  rectArea: (n) => () => { const a = int(3, 20), b = int(3, 20);
    return task(n, `Периметр прямоугольника равен $${2 * (a + b)}$, одна из сторон равна $${a}$. Найдите площадь прямоугольника.`, a * b, [`Вторая сторона: $${a + b}-${a}=${b}$.`, `$S=${a}\\cdot${b}=${a * b}$.`], rect(Math.max(a, b), Math.min(a, b))); },
};

// ---------- стереометрия ЕГЭ №3 ----------
const S = [
  () => { const k = int(2, 9);
    return task(3, `Радиус основания цилиндра увеличили в $${k}$ раз${k < 5 ? "а" : ""}, а высоту оставили прежней. Во сколько раз увеличился объём цилиндра?`, k * k, ["$V=\\pi r^2h$, объём пропорционален квадрату радиуса.", `$${k}^2=${k * k}$.`], cylinder()); },
  () => { const V = 3 * int(2, 40);
    return task(3, `Цилиндр и конус имеют общее основание и общую высоту. Объём цилиндра равен $${V}$. Найдите объём конуса.`, V / 3, [`$V_{кон}=\\dfrac13V_{цил}=${V / 3}$.`], cone()); },
  () => { const k = pick([2, 3, 4, 5]); const h = k * k * int(1, 6);
    return task(3, `Жидкость в цилиндрическом сосуде находится на уровне $${h}$ см. На какой высоте будет уровень жидкости, если её перелить во второй цилиндрический сосуд, диаметр которого в $${k}$ раз${k >= 2 && k <= 4 ? "а" : ""} больше первого? Ответ дайте в сантиметрах.`, h / (k * k),
      ["Объём не меняется, а площадь основания увеличивается в $" + k * k + "$ раз.", `$\\dfrac{${h}}{${k * k}}=${h / (k * k)}$ см.`], cylinder(2, 6)); },
  () => { const k = int(2, 6);
    return task(3, `Радиус шара увеличили в $${k}$ раз${k < 5 ? "а" : ""}. Во сколько раз увеличился объём шара?`, k ** 3, ["$V=\\dfrac43\\pi R^3$.", `$${k}^3=${k ** 3}$.`], sphere()); },
  () => { const S0 = int(2, 30), k = pick([2, 3, 4]);
    return task(3, `Площадь поверхности шара равна $${S0}$. Радиус шара увеличили в $${k}$ раза. Найдите площадь поверхности нового шара.`, S0 * k * k, ["$S=4\\pi R^2$ пропорциональна квадрату радиуса.", `$${S0}\\cdot${k * k}=${S0 * k * k}$.`], sphere()); },
  () => { const V = 8 * int(2, 40);
    return task(3, `Объём конуса равен $${V}$. Через середину высоты параллельно основанию проведено сечение. Найдите объём отсечённого меньшего конуса с той же вершиной.`, V / 8, ["Коэффициент подобия $\\dfrac12$, объёмы относятся как $\\dfrac18$.", `$\\dfrac{${V}}{8}=${V / 8}$.`], cone(3, 6, true)); },
  () => { const a = int(2, 9), b = 2 * int(1, 5), h = int(2, 10);
    return task(3, `В основании прямой призмы $ABCA_1B_1C_1$ лежит прямоугольный треугольник с катетами $AC=${a}$ и $BC=${b}$. Боковое ребро равно $${h}$. Найдите объём призмы.`, (a * b * h) / 2,
      [`$S_{осн}=\\dfrac12\\cdot${a}\\cdot${b}=${(a * b) / 2}$.`, `$V=${(a * b) / 2}\\cdot${h}=${(a * b * h) / 2}$.`], prism(a, b, h)); },
  () => { const a = int(2, 9), b = int(2, 9), c = int(2, 9);
    return task(3, `Найдите объём прямоугольного параллелепипеда $ABCDA_1B_1C_1D_1$, если $AB=${a}$, $AD=${b}$, $AA_1=${c}$.`, a * b * c, [`$V=${a}\\cdot${b}\\cdot${c}=${a * b * c}$.`], box(a, b, c)); },
  () => { const a = int(2, 9), b = int(2, 9), c = int(2, 9);
    return task(3, `Найдите площадь поверхности прямоугольного параллелепипеда с рёбрами $${a}$, $${b}$ и $${c}$.`, 2 * (a * b + b * c + a * c), [`$S=2(${a}\\cdot${b}+${b}\\cdot${c}+${a}\\cdot${c})=${2 * (a * b + b * c + a * c)}$.`], box(a, b, c)); },
  () => { const a = 3 * int(1, 4); const V = a ** 3;
    return task(3, `Объём куба $ABCDA_1B_1C_1D_1$ равен $${V}$. Найдите объём пирамиды $ABDA_1$.`, dec(V / 6), [`Основание $ABD$ — половина грани, высота — ребро: $V=\\dfrac13\\cdot\\dfrac{a^2}{2}\\cdot a=\\dfrac{${V}}{6}=${t(V / 6)}$.`],
      (() => { const f = box(1, 1, 1); f.segs.push(["A1", "B"]); f.dashed.push(["A1", "D"], ["B", "D"]); return f; })()); },
];

// ---------- графики ----------
const dMax = () => { let r1, r2; do { r1 = int(-5, 3); r2 = r1 + int(2, 6); } while (r2 > 6); const c = pick([1, -1]) * pick([0.3, 0.4, 0.5]);
  const mx = c > 0 ? r1 : r2; const mn = c > 0 ? r2 : r1; const askMax = Math.random() < 0.5;
  return task(9, `На рисунке изображён график $y=f'(x)$ — производной функции $f(x)$, определённой на интервале $(-7;7)$. Найдите точку ${askMax ? "максимума" : "минимума"} функции $f(x)$.`, askMax ? mx : mn,
    [`Производная обращается в ноль в точках $${r1}$ и $${r2}$.`, `В точке ${askMax ? "максимума" : "минимума"} производная меняет знак с ${askMax ? "«+» на «−»" : "«−» на «+»"}: это $x=${askMax ? mx : mn}$.`],
    { type: "graph", x: [-7, 7], y: [-6, 6], fns: [{ f: `(${c})*(x-(${r1}))*(x-(${r2}))`, from: -7, to: 7 }], points: [{ x: r1, y: 0 }, { x: r2, y: 0 }] }); };
const dSign = () => { let zs; do { zs = [int(-6, -2), int(-1, 2), int(3, 6)]; } while (zs[1] - zs[0] < 2 || zs[2] - zs[1] < 2); const c = pick([1, -1]) * 0.08;
  const f = `(${c})*(x-(${zs[0]}))*(x-(${zs[1]}))*(x-(${zs[2]}))`; const sgn = (x) => Math.sign(c * (x - zs[0]) * (x - zs[1]) * (x - zs[2]));
  const ints = []; let cnt = 0; for (let x = -6; x <= 6; x++) if (sgn(x) < 0) cnt++;
  return task(9, `На рисунке изображён график производной $y=f'(x)$ функции $f(x)$, определённой на интервале $(-7;7)$. Найдите количество целых точек этого интервала, в которых производная функции отрицательна.`, cnt,
    ["Производная отрицательна там, где её график лежит ниже оси $Ox$.", `Целые точки от $-6$ до $6$ с $f'(x)<0$: ${[...Array(13).keys()].map((i) => i - 6).filter((x) => sgn(x) < 0).map((x) => `$${x}$`).join(", ")} — всего $${cnt}$.`],
    { type: "graph", x: [-7, 7], y: [-6, 6], fns: [{ f, from: -7, to: 7 }], points: zs.map((z) => ({ x: z, y: 0 })) }); };
const parab = () => { const pool = [[1, 0], [-1, 0], [1, 2], [1, -2], [-1, 2], [-1, -2], [2, 0], [0.5, 0], [-0.5, 1], [-2, 3], [0.5, -3]];
  const ch = []; for (const p of pick([0]) === 0 ? [...pool].sort(() => Math.random() - 0.5) : pool) { if (ch.length < 3 && !ch.some((q) => q[0] === p[0] && q[1] === p[1])) ch.push(p); }
  const order = [0, 1, 2].sort(() => Math.random() - 0.5); const ft = ([a, c]) => `y=${a === 1 ? "" : a === -1 ? "-" : t(a)}x^2${c > 0 ? "+" + c : c < 0 ? c : ""}`;
  return task(11, `Установите соответствие между графиками функций и формулами, которые их задают.\n${order.map((g, i) => `${i + 1}) $${ft(ch[g])}$`).join("\n")}\nВ ответ запишите цифры, соответствующие А, Б, В.`, [0, 1, 2].map((g) => order.indexOf(g) + 1).join(""),
    ch.map(([a, c], i) => `${"АБВ"[i]}) ветви ${a > 0 ? "вверх" : "вниз"}, вершина $(0;${c})$${Math.abs(a) !== 1 ? (Math.abs(a) > 1 ? ", парабола «уже» обычной" : ", парабола «шире» обычной") : ""} — формула ${order.indexOf(i) + 1}.`),
    ch.map(([a, c], i) => ({ label: "АБВ"[i] + ")", type: "graph", x: [-5, 5], y: [-5, 5], fns: [{ f: `(${a})*x^2+(${c})` }] }))); };

export function geoEGE(EGE) {
  EGE[9].push(dMax, dSign);
  const one = ["extAngle", "third", "isoBase", "isoExt", "bisector", "height", "hyp", "leg", "sin", "sinFind", "median", "area30", "areaH", "midline"].map((k) => T[k](1))
    .concat(["inscribed", "diam", "tangent", "tanLen", "quad", "chord", "rightCirc", "inCircleSq", "outSq"].map((k) => C[k](1)))
    .concat(["parAngle", "parSum", "parArea", "rhAngle", "rhArea", "rhSide", "trMid", "trArea", "trAngle", "rectDiag"].map((k) => Q[k](1)));
  EGE[1].push(...one); EGE[3].push(...S);
}
export function geoOGE(OGE) {
  OGE[11].push(parab);
  OGE[15].push(...["extAngle", "third", "isoBase", "isoExt", "bisector", "height", "hyp", "leg", "sin", "sinFind", "median", "area30", "areaH", "midline"].map((k) => T[k](15)));
  OGE[16].push(...["inscribed", "diam", "tangent", "tanLen", "quad", "chord", "rightCirc", "inCircleSq", "outSq"].map((k) => C[k](16)));
  OGE[17].push(...["parAngle", "parSum", "parArea", "rhAngle", "rhArea", "rhSide", "trMid", "trArea", "trAngle", "rectDiag", "rectArea"].map((k) => Q[k](17)));
}
