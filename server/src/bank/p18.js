// ЕГЭ-2027 №18 — планиметрия (доказательство + вычисление) с чертежами.
// Конфигурации повторяют практикум «Школы Пифагора» (задание №17 старой нумерации), у каждой — свои числа,
// подобранные так, чтобы ответ был «красивым». Чертежи строятся по реальным координатам конфигурации ({type:"plane"}).
// К каждому заданию прикладывается независимая координатная проверка ответа (_chk), которую гоняет check_p18.mjs.
import { int, pick, gcd, frac, task, fix, t as dec, cfq } from "./util.js";

const sqrt = Math.sqrt, PI = Math.PI, rad = (d) => (d * PI) / 180;
/** c·√r / d в красивом виде */
function sqf(c, r, d = 1) { let s = c, q = d, rr = r; for (let p = 2; p * p <= rr; p++) while (rr % (p * p) === 0) { rr /= p * p; s *= p; }
  const g = gcd(s, q); s /= g; q /= g; const num = rr === 1 ? String(s) : (s === 1 ? "" : s) + `\\sqrt{${rr}}`; return q === 1 ? num : `\\dfrac{${num}}{${q}}`; }
const sq = (n) => sqf(1, n);
const deg = (x) => `${dec(x)}^\\circ`;
const mk = (text, ans, steps, fig, chk) => { const tk = task(18, text, ans, steps, fig); tk._chk = chk; return tk; };
// --- векторная геометрия на плоскости (для чертежей и проверок) ---
const S = (u, v) => [u[0] - v[0], u[1] - v[1]], A = (u, v) => [u[0] + v[0], u[1] + v[1]], M = (u, k) => [u[0] * k, u[1] * k];
const D = (u, v) => u[0] * v[0] + u[1] * v[1], X = (u, v) => u[0] * v[1] - u[1] * v[0];
const L = (u) => Math.hypot(u[0], u[1]), dist = (p, q) => L(S(p, q)), mid = (p, q) => M(A(p, q), 0.5), unit = (u) => M(u, 1 / L(u)), perp = (u) => [-u[1], u[0]];
const polar = (r, a) => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
/** пересечение прямых p+t·d и q+s·e */
const ll = (p, d, q, e) => A(p, M(d, X(S(q, p), e) / X(d, e)));
const foot = (p, a, b) => { const d = S(b, a); return A(a, M(d, D(S(p, a), d) / D(d, d))); };
const distL = (p, a, b) => Math.abs(X(S(b, a), S(p, a))) / dist(a, b);
const area = (...P) => Math.abs(P.reduce((s, p, i) => s + X(p, P[(i + 1) % P.length]), 0)) / 2;
const angle = (a, v, b) => { const u = S(a, v), w = S(b, v); return (Math.acos(Math.max(-1, Math.min(1, D(u, w) / (L(u) * L(w))))) * 180) / PI; };
const circum = (a, b, c) => { const d = 2 * X(S(b, a), S(c, a)); const ux = (D(S(b, a), S(b, a)) * (c[1] - a[1]) - D(S(c, a), S(c, a)) * (b[1] - a[1])) / d, uy = (D(S(c, a), S(c, a)) * (b[0] - a[0]) - D(S(b, a), S(b, a)) * (c[0] - a[0])) / d; return [a[0] + ux, a[1] + uy]; };
const incenter = (a, b, c) => { const la = dist(b, c), lb = dist(a, c), lc = dist(a, b); return M(A(A(M(a, la), M(b, lb)), M(c, lc)), 1 / (la + lb + lc)); };
/** точки пересечения прямой p+t·d с окружностью (c, r), упорядочены по t */
const lineCircle = (p, d, c, r) => { const f = S(p, c); const a = D(d, d), b = 2 * D(f, d), cc = D(f, f) - r * r; const disc = b * b - 4 * a * cc; if (disc < 0) return []; const s = sqrt(disc); return [(-b - s) / (2 * a), (-b + s) / (2 * a)].map((t) => A(p, M(d, t))); };
/** вторая точка пересечения прямой через точку p окружности в направлении d с окружностью */
const second = (p, d, c, r) => { const q = lineCircle(p, d, c, r); return dist(q[0], p) < 1e-9 ? q[1] : q[0]; };
/** чертёж: координаты округляются */
const F = (pts, o = {}) => { const P = {}; for (const [k, v] of Object.entries(pts)) P[k] = [fix(v[0]), fix(v[1])]; return { type: "plane", pts: P, polys: o.polys || [], segs: o.segs || [], dashed: o.dashed || [], circles: o.circles || [], angles: o.angles || [], ticks: o.ticks || [], hide: o.hide || [] }; };
const rt = (at, from, to) => ({ at, from, to, right: true });
/** треугольник по углам A, B (градусы) при основании AB длиной c */
const triAB = (Ad, Bd, c = 8) => { const Cd = 180 - Ad - Bd; const b = (c * Math.sin(rad(Bd))) / Math.sin(rad(Cd)); return { A: [0, 0], B: [c, 0], C: polar(b, Ad) }; };
/** треугольник по сторонам: AB = c на оси, C сверху */
const triSides = (a, b, c) => { const x = (b * b + c * c - a * a) / (2 * c); return { A: [0, 0], B: [c, 0], C: [x, sqrt(Math.max(0, b * b - x * x))] }; };
const ratio = (p, q) => { const g = gcd(p, q); return `${p / g}:${q / g}`; };
const near = (x, y) => Math.abs(x - y) < 1e-7 * Math.max(1, Math.abs(x), Math.abs(y));

export const P18 = [];

// 1. Высоты BB1 и CC1 остроугольного треугольника: ∠AHB1 = ∠ACB; BC = AH·tg A
P18.push(() => {
  const [al, tg, tgT] = pick([[60, sqrt(3), "\\sqrt3"], [45, 1, "1"], [30, 1 / sqrt(3), "\\dfrac{\\sqrt3}{3}"]]); const h = pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
  const ans = al === 60 ? sqf(h, 3) : al === 45 ? String(h) : sqf(h, 3, 3);
  const text = `Высоты $BB_1$ и $CC_1$ остроугольного треугольника $ABC$ пересекаются в точке $H$.\nа) Докажите, что $\\angle AHB_1=\\angle ACB$.\nб) Найдите $BC$, если $AH=${h}$ и $\\angle BAC=${deg(al)}$.`;
  const steps = ["а) Проведём третью высоту $AA_1$; она проходит через точку $H$ (высоты треугольника пересекаются в одной точке). В прямоугольном треугольнике $AHB_1$ (угол $B_1$ прямой) $\\angle AHB_1=90^\\circ-\\angle HAB_1=90^\\circ-\\angle A_1AC$.",
    "В прямоугольном треугольнике $AA_1C$ выполнено $\\angle A_1AC=90^\\circ-\\angle ACB$. Получаем $\\angle AHB_1=90^\\circ-(90^\\circ-\\angle ACB)=\\angle ACB$, что и требовалось.",
    `б) Из прямоугольного треугольника $AB_1H$: $AB_1=AH\\cdot\\sin\\angle AHB_1=AH\\cdot\\sin\\angle ACB$. Из прямоугольного треугольника $ABB_1$: $AB_1=AB\\cdot\\cos\\angle BAC$. Значит, $AB\\cdot\\cos A=AH\\cdot\\sin C$.`,
    `По теореме синусов $AB=2R\\sin C$, $BC=2R\\sin A$, где $R$ — радиус описанной окружности. Тогда $2R\\sin C\\cos A=AH\\sin C$, откуда $2R=\\dfrac{AH}{\\cos A}$ и $BC=2R\\sin A=AH\\cdot\\operatorname{tg}A$.`,
    `$BC=${h}\\cdot\\operatorname{tg}${deg(al)}=${h}\\cdot${tgT}=${ans}$.`];
  // проверка по координатам: треугольник с углом A = al и AH = h
  const Bd = pick(al === 30 ? [65, 70, 75] : al === 45 ? [55, 60, 65, 70] : [50, 55, 65, 70]); const T = triAB(al, Bd); const Hh = ll(T.B, perp(S(T.C, T.A)), T.C, perp(S(T.B, T.A)));
  const k = h / dist(T.A, Hh); const calc = dist(T.B, T.C) * k;
  const B1 = foot(T.B, T.A, T.C), C1 = foot(T.C, T.A, T.B);
  return mk(text, `$${ans}$`, steps, F({ ...T, H: Hh, B1, C1 }, { polys: [["A", "B", "C"]], segs: [["B", "B1"], ["C", "C1"]], angles: [rt("B1", "B", "C"), rt("C1", "C", "A")] }), { val: h * tg, calc });
});

// 2. Тупой угол B, H — ортоцентр, ∠AHC = 60° ⇒ ∠B = 120°; BH = AC/√3
P18.push(() => {
  const [c, a] = pick([[3, 5], [5, 3], [7, 8], [8, 7], [5, 16], [16, 5], [6, 10], [10, 6], [9, 15], [15, 9], [11, 24], [24, 11]]);
  const ac2 = a * a + a * c + c * c, ac = Math.round(sqrt(ac2)); const ans = sqf(ac, 3, 3);
  const text = `В треугольнике $ABC$ угол $ABC$ тупой, $H$ — точка пересечения продолжений высот, угол $AHC$ равен $60^\\circ$.\nа) Докажите, что угол $ABC$ равен $120^\\circ$.\nб) Найдите $BH$, если $AB=${c}$, $BC=${a}$.`;
  const steps = ["а) Пусть $AA_1$ и $CC_1$ — высоты треугольника (точки $A_1$ и $C_1$ лежат на продолжениях сторон $BC$ и $AB$), $H=AA_1\\cap CC_1$. В четырёхугольнике $A_1BC_1H$ углы при вершинах $A_1$ и $C_1$ прямые, поэтому $\\angle A_1BC_1+\\angle A_1HC_1=180^\\circ$.",
    "Угол $A_1BC_1$ равен углу $ABC$ (вертикальные углы), а угол $A_1HC_1$ — это угол $AHC$, равный $60^\\circ$. Значит, $\\angle ABC=180^\\circ-60^\\circ=120^\\circ$, что и требовалось.",
    `б) По теореме косинусов $AC^2=AB^2+BC^2-2\\cdot AB\\cdot BC\\cos120^\\circ=${c * c}+${a * a}+${a * c}=${ac2}$, $AC=${ac}$.`,
    `Угол $CBC_1$ смежный с углом $ABC$, поэтому $\\angle CBC_1=\\angle ABA_1=60^\\circ$. Из прямоугольных треугольников $BC_1C$ и $BA_1A$: $BC_1=BC\\cos60^\\circ=\\dfrac{BC}{2}$, $BA_1=AB\\cos60^\\circ=\\dfrac{AB}{2}$.`,
    `Треугольники $BA_1C_1$ и $BAC$ подобны по двум сторонам и углу между ними ($\\dfrac{BA_1}{BA}=\\dfrac{BC_1}{BC}=\\dfrac12$, углы $A_1BC_1$ и $ABC$ вертикальные), поэтому $A_1C_1=\\dfrac{AC}{2}=${frac(ac, 2)}$.`,
    `Углы $BA_1H$ и $BC_1H$ прямые, значит, точки $A_1$ и $C_1$ лежат на окружности с диаметром $BH$. По теореме синусов для треугольника $A_1BC_1$: $A_1C_1=BH\\cdot\\sin\\angle A_1BC_1=BH\\sin120^\\circ=\\dfrac{BH\\sqrt3}{2}$.`,
    `$BH=\\dfrac{2A_1C_1}{\\sqrt3}=\\dfrac{${ac}}{\\sqrt3}=${ans}$.`];
  // проверка: координаты треугольника с углом B = 120°
  const Bp = [0, 0], Ap = [c, 0], Cp = polar(a, 120); const Hh = ll(Ap, perp(S(Cp, Bp)), Cp, perp(S(Ap, Bp)));
  const A1 = foot(Ap, Bp, Cp), C1 = foot(Cp, Bp, Ap);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, H: Hh, A1, C1 }, { polys: [["A", "B", "C"]], segs: [["A", "H"], ["C", "H"], ["B", "H"]], dashed: [["B", "A1"], ["B", "C1"]], angles: [rt("A1", "A", "B"), rt("C1", "C", "B")] }), { val: ac / sqrt(3), calc: dist(Bp, Hh) });
});

// 3. Четырёхугольник по сторонам и диагонали: BC = CD, вписанный; найти BD (Птолемей)
const QUADS = []; for (let s = 3; s <= 10; s++) for (let c1 = 2; c1 <= 12; c1++) for (let c2 = c1 + 1; c2 <= 14; c2++) { const d2 = s * s + c1 * c2, d = Math.round(sqrt(d2)); if (d * d !== d2) continue;
  if (c1 + s <= d || c2 + s <= d || c1 + d <= s || c2 + d <= s || s + d <= c1 || s + d <= c2) continue; if (s === 5 && c1 === 3 && c2 === 8) continue; QUADS.push([s, c1, c2, d]); }
P18.push(() => {
  const [s, c1, c2, d] = pick(QUADS); const ansF = frac(s * (c1 + c2), d);
  const cb = frac(c1 * c1 + s * s - d * d, 2 * c1 * s), cd = frac(c2 * c2 + s * s - d * d, 2 * c2 * s);
  const text = `В выпуклом четырёхугольнике $ABCD$ известны стороны и диагональ: $AB=${c1}$, $BC=CD=${s}$, $AD=${c2}$, $AC=${d}$.\nа) Докажите, что вокруг этого четырёхугольника можно описать окружность.\nб) Найдите $BD$.`;
  const steps = [`а) По теореме косинусов из треугольника $ABC$: $\\cos\\angle ABC=\\dfrac{AB^2+BC^2-AC^2}{2\\cdot AB\\cdot BC}=\\dfrac{${c1 * c1}+${s * s}-${d * d}}{${2 * c1 * s}}=${cb}$.`,
    `Из треугольника $ACD$: $\\cos\\angle ADC=\\dfrac{AD^2+CD^2-AC^2}{2\\cdot AD\\cdot CD}=\\dfrac{${c2 * c2}+${s * s}-${d * d}}{${2 * c2 * s}}=${cd}$.`,
    "Косинусы углов $ABC$ и $ADC$ противоположны, значит, $\\angle ABC+\\angle ADC=180^\\circ$. Сумма противоположных углов выпуклого четырёхугольника равна $180^\\circ$, поэтому около него можно описать окружность.",
    `б) Для вписанного четырёхугольника верна теорема Птолемея: $AC\\cdot BD=AB\\cdot CD+BC\\cdot AD$. Тогда $${d}\\cdot BD=${c1}\\cdot${s}+${s}\\cdot${c2}=${s * (c1 + c2)}$, откуда $BD=${ansF}$.`];
  // координаты: A, C на оси; B и D по разные стороны
  const Ap = [0, 0], Cp = [d, 0]; const xb = (c1 * c1 + d * d - s * s) / (2 * d), yb = sqrt(c1 * c1 - xb * xb); const xd = (c2 * c2 + d * d - s * s) / (2 * d), yd = sqrt(c2 * c2 - xd * xd);
  const Bp = [xb, yb], Dp = [xd, -yd]; const O = circum(Ap, Bp, Cp);
  return mk(text, `$${ansF}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, O }, { polys: [["A", "B", "C", "D"]], dashed: [["A", "C"], ["B", "D"]], circles: [{ c: "O", r: fix(dist(O, Ap)) }], hide: ["O"] }), { val: (s * (c1 + c2)) / d, calc: dist(Bp, Dp), extra: near(dist(O, Dp), dist(O, Ap)) });
});

// 4. Середины сторон K, L, M, N: S(ABLN) = S(NLCD) ⇒ BC ∥ AD; отношение BC:AD по отношению площадей
P18.push(() => {
  const [m, n] = pick([[1, 2], [1, 3], [2, 3], [3, 4], [3, 5], [1, 4], [2, 7], [1, 5], [4, 5], [2, 9], [3, 7]]);
  let p = 3 * m + n, q = 3 * n + m; const g = gcd(p, q); p /= g; q /= g;
  const text = `В выпуклом четырёхугольнике $ABCD$ точки $K$, $L$, $M$ и $N$ — середины сторон $AB$, $BC$, $CD$ и $AD$ соответственно. Площади четырёхугольников $ABLN$ и $NLCD$ равны, а площади четырёхугольников $KBCM$ и $AKMD$ относятся как $${p}:${q}$.\nа) Докажите, что прямые $BC$ и $AD$ параллельны.\nб) Найдите отношение $BC$ к $AD$.`;
  const steps = ["а) Отрезок $LN$ делит каждый из четырёхугольников: $S_{ABLN}=S_{ABN}+S_{BLN}$, $S_{NLCD}=S_{NLC}+S_{NCD}$. Треугольники $BLN$ и $NLC$ имеют равные основания $BL=LC$ и общую высоту из вершины $N$, поэтому $S_{BLN}=S_{NLC}$.",
    "Значит, из равенства $S_{ABLN}=S_{NLCD}$ следует $S_{ABN}=S_{NCD}$. У этих треугольников равны основания $AN=ND$, поэтому равны и высоты, опущенные из точек $B$ и $C$ на прямую $AD$. Точки $B$ и $C$ лежат по одну сторону от прямой $AD$ (четырёхугольник выпуклый) на одинаковом расстоянии от неё, значит, $BC\\parallel AD$.",
    "б) Итак, $ABCD$ — трапеция с основаниями $BC=b$, $AD=a$ и высотой $h$. Отрезок $KM$ — её средняя линия: $KM=\\dfrac{a+b}{2}$, $KM\\parallel AD$, и расстояние от $KM$ до каждого основания равно $\\dfrac h2$.",
    "Четырёхугольник $KBCM$ — трапеция с основаниями $BC$ и $KM$: $S_{KBCM}=\\dfrac{b+\\frac{a+b}{2}}{2}\\cdot\\dfrac h2=\\dfrac{(a+3b)h}{8}$. Аналогично $S_{AKMD}=\\dfrac{(3a+b)h}{8}$.",
    `По условию $\\dfrac{a+3b}{3a+b}=\\dfrac{${p}}{${q}}$, откуда $${q}a+${3 * q}b=${3 * p}a+${p}b$, то есть $${3 * q - p}b=${3 * p - q}a$ и $\\dfrac{b}{a}=\\dfrac{${3 * p - q}}{${3 * q - p}}${gcd(3 * p - q, 3 * q - p) === 1 ? "" : `=\\dfrac{${m}}{${n}}`}$.`,
    `$BC:AD=${m}:${n}$.`];
  const a = 8, b = (8 * m) / n, h = 4, off = pick([1.2, 1.8, 2.4]); const Ap = [0, 0], Dp = [a, 0], Bp = [off, h], Cp = [off + b, h];
  const K = mid(Ap, Bp), Lp = mid(Bp, Cp), Mp = mid(Cp, Dp), N = mid(Ap, Dp);
  const calc = area(K, Bp, Cp, Mp) / area(Ap, K, Mp, Dp);
  return mk(text, `$${m}:${n}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, K, L: Lp, M: Mp, N }, { polys: [["A", "B", "C", "D"]], segs: [["K", "M"], ["L", "N"]] }), { val: p / q, calc, extra: m / n });
});

// 5. Высота CC1 и медиана AA1, точки A, A1, C, C1 на одной окружности ⇒ AB = AC; площадь по AA1:CC1 и A1C1
P18.push(() => {
  const [p, q] = pick([[5, 4], [2, 1], [5, 3], [4, 3], [5, 2], [7, 4], [5, 6], [13, 10], [17, 16], [3, 1]]); const mList = p === 5 && q === 6 ? [3, 6] : p === 13 ? [5, 10] : p === 17 ? [4, 8] : [1, 2, 3, 4, 5]; const m = pick(mList);
  const ab = frac(2 * m * p, q); const ans = sqf(m * m, 4 * p * p - q * q, q);
  const text = `В треугольнике $ABC$ провели высоту $CC_1$ и медиану $AA_1$. Оказалось, что точки $A$, $A_1$, $C$, $C_1$ лежат на одной окружности.\nа) Докажите, что треугольник $ABC$ равнобедренный.\nб) Найдите площадь треугольника $ABC$, если $AA_1:CC_1=${p}:${q}$ и $A_1C_1=${m}$.`;
  const steps = ["а) Угол $AC_1C$ прямой, значит, в окружности, проходящей через $A$, $C_1$, $C$, отрезок $AC$ — диаметр. Точка $A_1$ лежит на этой окружности, поэтому $\\angle AA_1C=90^\\circ$, то есть медиана $AA_1$ является и высотой. Тогда треугольник $ABC$ равнобедренный: $AB=AC$.",
    `б) В прямоугольном треугольнике $BCC_1$ отрезок $C_1A_1$ — медиана, проведённая к гипотенузе $BC$, поэтому $BC=2A_1C_1=${2 * m}$.`,
    `Высоты $AA_1$ и $CC_1$ связаны с площадью: $AA_1\\cdot BC=CC_1\\cdot AB$, откуда $\\dfrac{AA_1}{CC_1}=\\dfrac{AB}{BC}=${frac(p, q)}$ и $AB=AC=${frac(p, q)}\\cdot${2 * m}=${ab}$.`,
    `$AA_1=\\sqrt{AB^2-BA_1^2}=\\sqrt{${ab.includes("dfrac") ? `\\left(${ab}\\right)^2` : `${ab}^2`}-${m * m}}=${sqf(m, 4 * p * p - q * q, q)}$.`,
    `$S_{ABC}=\\dfrac12\\cdot BC\\cdot AA_1=\\dfrac12\\cdot${2 * m}\\cdot${sqf(m, 4 * p * p - q * q, q)}=${ans}$.`];
  const AB = (2 * m * p) / q, hh = sqrt(AB * AB - m * m); const Bp = [-m, 0], Cp = [m, 0], Ap = [0, hh]; const C1 = foot(Cp, Ap, Bp), A1 = [0, 0]; const O = mid(Ap, Cp);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, A1, C1, O }, { polys: [["A", "B", "C"]], segs: [["A", "A1"], ["C", "C1"]], circles: [{ c: "O", r: fix(dist(O, Ap)) }], hide: ["O"], angles: [rt("C1", "C", "B")] }), { val: (m * m * sqrt(4 * p * p - q * q)) / q, calc: area(Ap, Bp, Cp), extra: near(dist(O, C1), dist(O, Ap)) });
});

// 6. Трапеция: BD делит на два равнобедренных треугольника с основаниями AD и CD ⇒ AC — биссектриса; CD по диагоналям
P18.push(() => {
  const [a, b, c] = pick([[5, 12, 13], [8, 15, 17], [7, 24, 25], [9, 40, 41], [12, 35, 37], [10, 24, 26], [16, 30, 34], [14, 48, 50], [15, 36, 39], [20, 48, 52]]); const k = pick([1, 2, 1, 1]);
  if (a === 5 && b === 12 && k === 1) return P18[5]();
  const AC = k * b, BD = (k * c) / 2, CD = k * a; const cosA = frac(k * b, k * c), sinA = frac(k * a, k * c);
  const text = `Дана трапеция $ABCD$ с основаниями $AD$ и $BC$. Диагональ $BD$ разбивает её на два равнобедренных треугольника с основаниями $AD$ и $CD$.\nа) Докажите, что луч $AC$ — биссектриса угла $BAD$.\nб) Найдите $CD$, если известны диагонали трапеции: $AC=${dec(AC)}$ и $BD=${dec(BD)}$.`;
  const steps = ["а) Треугольник $ABD$ равнобедренный с основанием $AD$: $AB=BD$. Треугольник $BCD$ равнобедренный с основанием $CD$: $BC=BD$. Значит, $AB=BC$, и треугольник $ABC$ равнобедренный: $\\angle BAC=\\angle BCA$.",
    "Углы $BCA$ и $CAD$ — накрест лежащие при параллельных прямых $BC$ и $AD$ и секущей $AC$, поэтому $\\angle BCA=\\angle CAD$. Получаем $\\angle BAC=\\angle CAD$, то есть $AC$ — биссектриса угла $BAD$.",
    `б) Обозначим $\\angle BAC=\\angle CAD=\\alpha$. В равнобедренном треугольнике $ABC$ ($AB=BC=BD=${dec(BD)}$) основание $AC=2\\cdot AB\\cos\\alpha$, откуда $\\cos\\alpha=\\dfrac{AC}{2BD}=\\dfrac{${dec(AC)}}{${dec(2 * BD)}}=${cosA}$ и $\\sin\\alpha=${sinA}$.`,
    "В равнобедренном треугольнике $BCD$ ($BC=BD$) угол при вершине $\\angle CBD=\\angle BDA$ (накрест лежащие), а $\\angle BDA=\\angle BAD=2\\alpha$ (углы при основании треугольника $ABD$). Тогда углы при основании $CD$ равны $\\dfrac{180^\\circ-2\\alpha}{2}=90^\\circ-\\alpha$.",
    `$CD=2\\cdot BD\\cos(90^\\circ-\\alpha)=2\\cdot BD\\sin\\alpha=2\\cdot${dec(BD)}\\cdot${sinA}=${dec(CD)}$.`];
  // координаты: A в начале, AD по оси; AB = BD = BC = d, cos α = b/c
  const d = BD, ca = b / c, sa = a / c; const al = Math.acos(ca); const Ap = [0, 0], Bp = [d * Math.cos(2 * al), d * Math.sin(2 * al)]; const Cp = A(Bp, [d, 0]); const Dp = [2 * d * Math.cos(2 * al), 0];
  const calc = dist(Cp, Dp);
  return mk(text, `$${dec(CD)}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp }, { polys: [["A", "B", "C", "D"]], dashed: [["A", "C"], ["B", "D"]], ticks: [["A", "B", 1], ["B", "D", 1], ["B", "C", 1]] }), { val: CD, calc, extra: [near(dist(Ap, Cp), AC), sa] });
});

// 7. Прямоугольный треугольник, M, N — середины катетов, CH — высота: MH ⊥ NH; площадь PQM
P18.push(() => {
  const [p, q] = pick([[3, 1], [6, 2], [12, 3], [8, 2], [4, 1], [9, 3], [16, 4], [12, 4], [8, 4]]); // AH = p > BH = q
  const c = p + q; const b2 = p * c, a2 = q * c; const cos2 = frac(p - q, c);
  // S = c² p √(pq) / (4 (p−q)²)
  const ans = sqf(c * c * p, p * q, 4 * (p - q) * (p - q)); const bT = sq(b2), aT = sq(a2);
  const text = `В прямоугольном треугольнике $ABC$ с прямым углом $C$ точки $M$ и $N$ — середины катетов $AC$ и $BC$ соответственно, $CH$ — высота.\nа) Докажите, что прямые $MH$ и $NH$ перпендикулярны.\nб) Пусть $P$ — точка пересечения прямых $AC$ и $NH$, а $Q$ — точка пересечения прямых $BC$ и $MH$. Найдите площадь треугольника $PQM$, если $AH=${p}$ и $BH=${q}$.`;
  const steps = ["а) В прямоугольном треугольнике $AHC$ отрезок $HM$ — медиана к гипотенузе $AC$, поэтому $MH=MC=MA$ и $\\angle MHC=\\angle MCH$. Аналогично в треугольнике $BHC$: $NH=NC$ и $\\angle NHC=\\angle NCH$.",
    "Тогда $\\angle MHN=\\angle MHC+\\angle CHN=\\angle MCH+\\angle HCN=\\angle ACB=90^\\circ$, то есть $MH\\perp NH$.",
    `б) $AB=AH+BH=${c}$. Катет $AC$ — среднее пропорциональное: $AC^2=AH\\cdot AB=${b2}$, $AC=${bT}$; $BC^2=BH\\cdot AB=${a2}$, $BC=${aT}$. Так как $AH>BH$, то $AC>BC$ и $\\angle A<45^\\circ$.`,
    `Треугольник $AMH$ равнобедренный ($MA=MH$), поэтому $\\angle MHA=\\angle A$ и внешний угол $\\angle HMC=2\\angle A$. Аналогично $\\angle HNC=2\\angle B=180^\\circ-2\\angle A$, то есть $\\angle BNH=2\\angle A$.`,
    `$\\cos2A=\\cos^2A-\\sin^2A=\\dfrac{AC^2-BC^2}{AB^2}=\\dfrac{${b2}-${a2}}{${c * c}}=${cos2}>0$, значит, точка $P$ лежит на продолжении $AC$ за точку $C$, а $Q$ — на продолжении $CB$ за точку $B$ (углы $HMC$ и $HNB$ острые).`,
    `В прямоугольном треугольнике $PHM$ ($\\angle PHM=90^\\circ$ по пункту а) $PM=\\dfrac{MH}{\\cos\\angle PMH}=\\dfrac{AC/2}{\\cos2A}$, в треугольнике $QHN$: $QN=\\dfrac{NH}{\\cos2A}=\\dfrac{BC/2}{\\cos2A}$.`,
    `$CQ=CN+NQ=\\dfrac{BC}{2}\\left(1+\\dfrac{1}{\\cos2A}\\right)=\\dfrac{BC}{2}\\cdot\\dfrac{${p - q}+${c}}{${p - q}}=${cfq(p, p - q, "BC")}$. Так как $CQ\\perp AC$, площадь $S_{PQM}=\\dfrac12\\cdot PM\\cdot CQ=\\dfrac12\\cdot ${cfq(c, 2 * (p - q), "AC")}\\cdot ${cfq(p, p - q, "BC")}=${cfq(c * p, 4 * (p - q) * (p - q), "AC")}\\cdot BC$.`,
    `$AC\\cdot BC=\\sqrt{${b2}\\cdot${a2}}=${sqf(c, p * q)}$, поэтому $S_{PQM}=${ans}$.`];
  const bb = sqrt(b2), aa = sqrt(a2); const Cp = [0, 0], Ap = [bb, 0], Bp = [0, aa]; const Hh = foot(Cp, Ap, Bp); const Mp = [bb / 2, 0], Np = [0, aa / 2];
  const Pp = ll(Np, S(Hh, Np), Cp, [1, 0]), Qp = ll(Mp, S(Hh, Mp), Cp, [0, 1]);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, H: Hh, M: Mp, N: Np, P: Pp, Q: Qp }, { polys: [["A", "B", "C"]], segs: [["C", "H"], ["P", "H"], ["Q", "H"], ["P", "C"], ["Q", "B"]], angles: [rt("C", "A", "B"), rt("H", "M", "N")] }), { val: (c * c * p * sqrt(p * q)) / (4 * (p - q) * (p - q)), calc: area(Pp, Qp, Mp), extra: near(D(S(Mp, Hh), S(Np, Hh)), 0) });
});

// 8. ∠A = 60°, H — ортоцентр, O — центр описанной окружности: AH = AO; площадь AHO
P18.push(() => {
  const k = pick([2, 3, 4, 5, 8, 10, 12, 7, 9]); const Bd = pick([45, 75]); const a = sqf(k, 3); const ans = frac(k * k, 4);
  if (k === 6 && Bd === 45) return P18[7]();
  const text = `В остроугольном треугольнике $ABC$ угол $A$ равен $60^\\circ$. Высоты $BN$ и $CM$ треугольника $ABC$ пересекаются в точке $H$. Точка $O$ — центр окружности, описанной около треугольника $ABC$.\nа) Докажите, что $AH=AO$.\nб) Найдите площадь треугольника $AHO$, если $BC=${a}$, $\\angle ABC=${deg(Bd)}$.`;
  const steps = ["а) Пусть $R$ — радиус описанной окружности ($AO=R$), $A_1$ — точка окружности, диаметрально противоположная $A$. Углы $ABA_1$ и $ACA_1$ опираются на диаметр, поэтому они прямые: $BA_1\\perp AB$ и $CA_1\\perp AC$. Но $CH\\perp AB$ и $BH\\perp AC$, значит, $BA_1\\parallel CH$ и $CA_1\\parallel BH$, и $BHCA_1$ — параллелограмм.",
    "Диагонали параллелограмма делятся точкой пересечения пополам, поэтому середина $K$ стороны $BC$ — середина отрезка $HA_1$. В треугольнике $AHA_1$ отрезок $OK$ — средняя линия ($O$ — середина $AA_1$), откуда $AH=2OK$.",
    "$OK$ — расстояние от центра до хорды $BC$; в равнобедренном треугольнике $BOC$ угол при вершине $\\angle BOC=2\\angle A=120^\\circ$, поэтому $OK=R\\cos\\angle A=R\\cos60^\\circ=\\dfrac R2$. Значит, $AH=2\\cdot\\dfrac R2=R=AO$, что и требовалось.",
    `б) $\\angle ACB=180^\\circ-60^\\circ-${deg(Bd)}=${deg(120 - Bd)}$. $R=\\dfrac{BC}{2\\sin A}=\\dfrac{${a}}{2\\cdot\\frac{\\sqrt3}{2}}=${k}$, значит, $AH=AO=${k}$.`,
    `Пусть $AA_2$ — высота из вершины $A$ (она проходит через $H$). Из прямоугольного треугольника $ABA_2$: $\\angle BAH=90^\\circ-\\angle B$. В равнобедренном треугольнике $AOB$ угол при вершине $\\angle AOB=2\\angle C$, поэтому $\\angle BAO=90^\\circ-\\angle C$. Лучи $AH$ и $AO$ лежат по одну сторону от $AB$, значит, $\\angle HAO=|\\angle BAH-\\angle BAO|=|\\angle C-\\angle B|=|${deg(120 - Bd)}-${deg(Bd)}|=30^\\circ$.`,
    `$S_{AHO}=\\dfrac12\\cdot AH\\cdot AO\\cdot\\sin30^\\circ=\\dfrac12\\cdot${k}\\cdot${k}\\cdot\\dfrac12=${ans}$.`];
  const T = triAB(60, Bd); const Hh = ll(T.B, perp(S(T.C, T.A)), T.C, perp(S(T.B, T.A))); const O = circum(T.A, T.B, T.C); const N = foot(T.B, T.A, T.C), Mm = foot(T.C, T.A, T.B);
  const sc = k * sqrt(3) / dist(T.B, T.C); const calc = area(T.A, Hh, O) * sc * sc;
  return mk(text, `$${ans}$`, steps, F({ ...T, H: Hh, O, N, M: Mm }, { polys: [["A", "B", "C"]], segs: [["B", "N"], ["C", "M"], ["A", "O"], ["A", "H"]], circles: [{ c: "O", r: fix(dist(O, T.A)) }] }), { val: (k * k) / 4, calc, extra: near(dist(T.A, Hh), dist(T.A, O)) });
});

// 9. Окружность с диаметром CM касается гипотенузы в N: MN ∥ BO; площадь BOMN
P18.push(() => {
  const [m, k] = pick([[1, 8], [1, 15], [4, 5], [9, 7], [9, 16], [16, 9], [1, 24], [2, 16], [1, 3]]); const s = Math.round(sqrt(m * (m + k))), n = 2 * m + k;
  const t = pick([2, 3, 4, 5, 6, 8, 9, 10, 12]); if (m === 1 && k === 3 && t === 4) return P18[8]();
  // x² = t²·n/(k²(m+k)); S = t²·(n/(8s) + s/(4(m+k)))
  const Sn = t * t * (n * (m + k) + 2 * s * s), Sd = 8 * s * (m + k); const g = gcd(Sn, Sd); const ans = frac(Sn / g, Sd / g);
  const sinA = frac(k, n), cosA = frac(2 * s, n), tgA = frac(k, 2 * s); const X2 = frac(t * t * n, k * k * (m + k));
  const text = `Дан прямоугольный треугольник $ABC$ с прямым углом $C$. На катете $AC$ взята точка $M$. Окружность с центром $O$ и диаметром $CM$ касается гипотенузы в точке $N$.\nа) Докажите, что прямые $MN$ и $BO$ параллельны.\nб) Найдите площадь четырёхугольника $BOMN$, если $CN=${t}$ и $AM:MC=${m}:${k}$.`;
  const steps = ["а) Прямая $BC$ перпендикулярна диаметру $CM$ в его конце $C$, поэтому $BC$ — касательная к окружности. Отрезки касательных $BC$ и $BN$, проведённых из точки $B$, равны, а центр $O$ лежит на биссектрисе угла $CBN$; значит, $BO$ — серединный перпендикуляр к хорде $CN$: $BO\\perp CN$.",
    "Угол $CNM$ опирается на диаметр $CM$, поэтому $\\angle CNM=90^\\circ$, то есть $MN\\perp CN$. Две прямые, перпендикулярные одной прямой $CN$, параллельны: $MN\\parallel BO$.",
    `б) Пусть $AM=${cfq(m, 1)}$, $MC=${k}x$; тогда $AC=${m + k}x$, радиус $r=ON=OC=${cfq(k, 2)}$, $AO=AM+MO=${cfq(n, 2)}$. Радиус $ON$ перпендикулярен касательной $AB$, и из прямоугольного треугольника $AON$: $\\sin A=\\dfrac{ON}{AO}=${sinA}$, $\\cos A=${cosA}$, $\\operatorname{tg}A=${tgA}$, $AN=AO\\cos A=${s}x$, $\\angle AON=90^\\circ-A$.`,
    `Угол $CON$ смежный с углом $AON$: $\\angle CON=90^\\circ+A$. По теореме косинусов из треугольника $CON$: $CN^2=2r^2-2r^2\\cos(90^\\circ+A)=2r^2(1+\\sin A)=2\\cdot${frac(k * k, 4)}x^2\\cdot${frac(n + k, n)}=${frac(k * k * (m + k), n)}x^2$, откуда $x^2=${t * t}\\cdot${frac(n, k * k * (m + k))}=${X2}$.`,
    `$BN=BC=AC\\operatorname{tg}A=${m + k}x\\cdot${tgA}=${cfq((m + k) * k, 2 * s)}$, и $S_{BON}=\\dfrac12\\cdot BN\\cdot ON=\\dfrac12\\cdot${cfq((m + k) * k, 2 * s)}\\cdot${cfq(k, 2)}=${frac((m + k) * k * k, 8 * s)}x^2$.`,
    `Расстояние от $N$ до прямой $AC$ равно $AN\\sin A=${s}x\\cdot${sinA}=${cfq(s * k, n)}$, поэтому $S_{OMN}=\\dfrac12\\cdot OM\\cdot${cfq(s * k, n)}=\\dfrac12\\cdot${cfq(k, 2)}\\cdot${cfq(s * k, n)}=${frac(s * k * k, 4 * n)}x^2$.`,
    `Четырёхугольник $BOMN$ составлен из треугольников $BON$ и $OMN$ (диагональ $ON$): $S_{BOMN}=\\left(${frac((m + k) * k * k, 8 * s)}+${frac(s * k * k, 4 * n)}\\right)x^2=${frac(k * k * (n * (m + k) + 2 * s * s), 8 * s * n)}\\cdot${X2}=${ans}$.`];
  const x = sqrt((t * t * n) / (k * k * (m + k))); const Cp = [0, 0], Ap = [(m + k) * x, 0], Mp = [k * x, 0], O = [(k * x) / 2, 0]; const BC = ((m + k) * x * k) / (2 * s); const Bp = [0, BC]; const N = foot(O, Ap, Bp);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, M: Mp, O, N }, { polys: [["A", "B", "C"]], segs: [["B", "O"], ["M", "N"], ["O", "N"], ["C", "N"]], circles: [{ c: "O", r: fix((k * x) / 2) }], angles: [rt("C", "A", "B")] }), { val: Sn / Sd, calc: area(Bp, O, Mp, N), extra: [near(dist(O, N), (k * x) / 2), near(dist(Cp, N), t)] });
});

// 10. CP и CQ — биссектрисы равных треугольников ACB и NCM: CP ⊥ CQ; PQ = 2ab/(a+b)
P18.push(() => {
  let a, b; do { a = int(2, 12); b = int(2, 12); } while (a === b || (a === 3 && b === 5) || Math.max(a, b) > 2.5 * Math.min(a, b)); const ans = frac(2 * a * b, a + b); const cp = sqf(a * b, 2, a + b);
  const text = `В прямоугольном треугольнике $ABC$ точка $M$ лежит на катете $AC$, а точка $N$ лежит на продолжении катета $BC$ за точку $C$, причём $CM=BC$ и $CN=AC$. Отрезки $CP$ и $CQ$ — биссектрисы треугольников $ACB$ и $NCM$ соответственно.\nа) Докажите, что $CP$ и $CQ$ перпендикулярны.\nб) Найдите $PQ$, если $BC=${a}$, а $AC=${b}$.`;
  const steps = ["а) Угол $MCN$ смежный с прямым углом $ACB$, поэтому $\\angle MCN=90^\\circ$. Биссектрисы $CP$ и $CQ$ делят углы $ACB$ и $MCN$ пополам: $\\angle PCM=\\angle MCQ=45^\\circ$, значит, $\\angle PCQ=\\angle PCM+\\angle MCQ=90^\\circ$, то есть $CP\\perp CQ$.",
    "б) Треугольники $ACB$ и $NCM$ равны по двум катетам: $CM=BC$, $CN=AC$, углы при вершине $C$ прямые. В равных треугольниках соответствующие биссектрисы равны: $CQ=CP$.",
    `Длина биссектрисы прямого угла: $S_{ACB}=S_{ACP}+S_{PCB}$, то есть $\\dfrac12\\cdot AC\\cdot BC=\\dfrac12\\cdot AC\\cdot CP\\sin45^\\circ+\\dfrac12\\cdot BC\\cdot CP\\sin45^\\circ$, откуда $CP=\\dfrac{AC\\cdot BC\\sqrt2}{AC+BC}=\\dfrac{${a * b}\\sqrt2}{${a + b}}=${cp}$.`,
    `Треугольник $PCQ$ прямоугольный и равнобедренный, поэтому $PQ=CP\\sqrt2=\\dfrac{${a * b}\\cdot2}{${a + b}}=${ans}$.`];
  const Cp = [0, 0], Ap = [b, 0], Bp = [0, a], Mp = [a, 0], Np = [0, -b]; const Pp = ll(Cp, [1, 1], Ap, S(Bp, Ap)), Qp = ll(Cp, [1, -1], Mp, S(Np, Mp));
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, M: Mp, N: Np, P: Pp, Q: Qp }, { polys: [["A", "B", "C"], ["M", "N", "C"]], segs: [["C", "P"], ["C", "Q"], ["P", "Q"]], angles: [rt("C", "A", "B"), rt("C", "P", "Q")] }), { val: (2 * a * b) / (a + b), calc: dist(Pp, Qp) });
});

// 11. Параллелограмм, ∠BAC = 2∠CAD, биссектриса AL, E на продолжении CD: AE = CE; AL·BC = AB·AC; EL
P18.push(() => {
  const [p, q] = pick([[1, 3], [2, 3], [1, 4], [3, 4], [1, 2], [2, 5], [3, 5]]); const d = pick([2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
  if (p === 1 && q === 2 && d === 8) return P18[10]();
  // EL = d·p·(3q²−p²)/(2q(q²−p²))
  const ans = frac(d * p * (3 * q * q - p * p), 2 * q * (q * q - p * p)); const tg2 = frac(2 * p * q, q * q - p * p); const lo = frac(d * p, 2 * q), oe = frac(d * 2 * p * q, 2 * (q * q - p * p));
  const text = `В параллелограмме $ABCD$ угол $BAC$ вдвое больше угла $CAD$. Биссектриса угла $BAC$ пересекает отрезок $BC$ в точке $L$. На продолжении стороны $CD$ за точку $D$ выбрана такая точка $E$, что $AE=CE$.\nа) Докажите, что $AL\\cdot BC=AB\\cdot AC$.\nб) Найдите $EL$, если $AC=${d}$, $\\operatorname{tg}\\angle BCA=\\dfrac{${p}}{${q}}$.`;
  const steps = ["а) Пусть $\\angle CAD=\\alpha$, тогда $\\angle BAC=2\\alpha$ и $\\angle BAL=\\angle LAC=\\alpha$. Углы $CAD$ и $ACB$ накрест лежащие при $AD\\parallel BC$, поэтому $\\angle ACB=\\alpha$.",
    "Треугольники $ABL$ и $CBA$ подобны по двум углам: угол $B$ общий, $\\angle BAL=\\angle BCA=\\alpha$. Из подобия $\\dfrac{AL}{CA}=\\dfrac{AB}{CB}$, то есть $AL\\cdot BC=AB\\cdot AC$.",
    `б) $\\angle LAC=\\angle LCA=\\alpha$, значит, треугольник $ALC$ равнобедренный: $LA=LC$, и $L$ лежит на серединном перпендикуляре к $AC$. Точка $E$ тоже равноудалена от $A$ и $C$, поэтому прямая $EL$ — серединный перпендикуляр к $AC$; пусть $O$ — середина $AC$, тогда $EL=LO+OE$.`,
    `$\\operatorname{tg}\\alpha=\\operatorname{tg}\\angle BCA=\\dfrac{${p}}{${q}}$. Из прямоугольного треугольника $LOC$: $LO=OC\\operatorname{tg}\\alpha=\\dfrac{${d}}{2}\\cdot\\dfrac{${p}}{${q}}=${lo}$.`,
    `$\\angle ACD=\\angle BAC=2\\alpha$ (накрест лежащие при $AB\\parallel CD$), $\\operatorname{tg}2\\alpha=\\dfrac{2\\operatorname{tg}\\alpha}{1-\\operatorname{tg}^2\\alpha}=${tg2}$. Из прямоугольного треугольника $EOC$: $OE=OC\\operatorname{tg}2\\alpha=\\dfrac{${d}}{2}\\cdot${tg2}=${oe}$.`,
    `$EL=${lo}+${oe}=${ans}$.`];
  const al = Math.atan2(p, q); const Ap = [0, 0], Cp = [d, 0]; const Bp = polar(d / (2 * Math.cos(al)) * Math.cos(al) * 2 * Math.sin(al) / Math.sin(PI - 3 * al) * Math.sin(al), 0); // placeholder, пересчитаем ниже
  // AB из теоремы синусов: AB/sin α = AC/sin(180−3α)
  const AB = (d * Math.sin(al)) / Math.sin(3 * al); const B2 = polar(AB, 2 * al * 180 / PI); const Dp = S(Cp, B2); const O = mid(Ap, Cp);
  const Lp = ll(Ap, polar(1, al * 180 / PI), B2, S(Cp, B2)); const E = ll(O, perp(S(Cp, Ap)), Cp, S(Dp, Cp));
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: B2, C: Cp, D: Dp, L: Lp, E, O }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["A", "L"], ["E", "L"], ["D", "E"], ["A", "E"], ["C", "E"]], hide: ["O"] }), { val: (d * p * (3 * q * q - p * p)) / (2 * q * (q * q - p * p)), calc: dist(E, Lp), extra: [near(dist(Ap, E), dist(Cp, E)), Bp.length === 2] });
});

// 12. Угол 120°, равносторонний треугольник BDC: ABDC вписанный; расстояние от точки пересечения диагоналей до центра
P18.push(() => {
  const [c, b] = pick([[3, 5], [5, 3], [7, 8], [8, 7], [6, 10], [10, 6], [5, 16], [16, 5], [9, 15], [15, 9], [2, 3], [3, 2], [4, 5], [5, 4], [5, 6], [6, 5], [3, 7], [7, 3], [2, 5], [5, 2]]);
  const a2 = b * b + c * c + b * c; const aI = Math.round(sqrt(a2)); const aT = aI * aI === a2 ? String(aI) : sq(a2);
  const w = b * b - b * c + c * c; const ans = sqf(1, 3 * a2 * w, 3 * (b + c)); // OP = √(3·a²·w)/(3(b+c))
  const text = `Дан треугольник $ABC$. Известно, что $BC=${aT}$, $AB=${c}$, $AC=${b}$. На стороне $BC$ построен равносторонний треугольник $BDC$, при этом точки $A$ и $D$ лежат по разные стороны от прямой $BC$.\nа) Докажите, что вокруг полученного четырёхугольника $ABDC$ можно описать окружность.\nб) Найдите расстояние от точки пересечения диагоналей четырёхугольника $ABDC$ до центра его описанной окружности.`;
  const steps = [`а) По теореме косинусов $\\cos\\angle BAC=\\dfrac{AB^2+AC^2-BC^2}{2\\cdot AB\\cdot AC}=\\dfrac{${c * c}+${b * b}-${a2}}{${2 * b * c}}=-\\dfrac12$, поэтому $\\angle BAC=120^\\circ$. Угол $BDC$ равностороннего треугольника равен $60^\\circ$.`,
    "Сумма противоположных углов четырёхугольника $ABDC$: $\\angle BAC+\\angle BDC=120^\\circ+60^\\circ=180^\\circ$, значит, около него можно описать окружность.",
    `б) Пусть $O$ — центр описанной окружности, $P=AD\\cap BC$, $K$ — середина $BC$. Радиус: $R=\\dfrac{BC}{2\\sin\\angle BAC}=\\dfrac{${aT}}{2\\sin120^\\circ}=\\dfrac{${aT}}{\\sqrt3}$. Центр $O$ лежит на серединном перпендикуляре к $BC$ со стороны точки $D$ (хорда $BC$ стягивает тупой вписанный угол $A$), и $OK=R\\cos60^\\circ=\\dfrac{R}{2}=\\dfrac{${aT}}{2\\sqrt3}$.`,
    `Вписанные углы $BAD$ и $BCD$ опираются на одну дугу $BD$, поэтому $\\angle BAD=\\angle BCD=60^\\circ$; аналогично $\\angle DAC=\\angle DBC=60^\\circ$. Значит, $AD$ — биссектриса угла $BAC$, и по свойству биссектрисы $\\dfrac{BP}{PC}=\\dfrac{AB}{AC}=\\dfrac{${c}}{${b}}$, откуда $BP=\\dfrac{${c}}{${b + c}}\\cdot BC$.`,
    `$PK=|BP-BK|=BC\\cdot\\left|\\dfrac{${c}}{${b + c}}-\\dfrac12\\right|=${frac(Math.abs(c - b), 2 * (b + c))}BC$.`,
    `Отрезок $OK$ перпендикулярен $BC$, поэтому $OP^2=OK^2+PK^2=BC^2\\left(\\dfrac{1}{12}+${frac((c - b) * (c - b), 4 * (b + c) * (b + c))}\\right)=${a2}\\cdot${frac((b + c) * (b + c) + 3 * (c - b) * (c - b), 12 * (b + c) * (b + c))}$, $OP=${ans}$.`];
  const T = triSides(sqrt(a2), b, c); // A=(0,0), B=(c,0)
  const K = mid(T.B, T.C); const dirBC = unit(S(T.C, T.B)); const nrm = perp(dirBC); const sideA = X(S(T.C, T.B), S(T.A, T.B)) > 0 ? -1 : 1; const Dp = A(K, M(nrm, (sideA * sqrt(3) * sqrt(a2)) / 2));
  const O = circum(T.A, T.B, T.C); const Pp = ll(T.A, S(Dp, T.A), T.B, S(T.C, T.B));
  return mk(text, `$${ans}$`, steps, F({ ...T, D: Dp, O, P: Pp }, { polys: [["A", "B", "D", "C"]], segs: [["A", "D"], ["B", "C"], ["O", "P"]], circles: [{ c: "O", r: fix(dist(O, T.A)) }] }), { val: sqrt(3 * a2 * w) / (3 * (b + c)), calc: dist(O, Pp), extra: near(dist(O, Dp), dist(O, T.A)) });
});

// 13. Прямоугольный треугольник, M, N — середины AB и BC, биссектриса угла A пересекает MN в L: △AML ∼ △BLC; отношение площадей
P18.push(() => {
  const [p, q] = pick([[3, 5], [4, 5], [5, 13], [12, 13], [8, 17], [15, 17], [24, 25], [20, 29], [21, 29], [9, 41], [40, 41]]); // cos A = p/q
  const ans = frac(q, 2 * (q - p)); const sinA = frac(Math.round(sqrt(q * q - p * p)), q);
  const text = `В прямоугольном треугольнике $ABC$ точки $M$ и $N$ — середины гипотенузы $AB$ и катета $BC$ соответственно. Биссектриса угла $BAC$ пересекает прямую $MN$ в точке $L$.\nа) Докажите, что треугольники $AML$ и $BLC$ подобны.\nб) Найдите отношение площадей этих треугольников, если $\\cos\\angle BAC=\\dfrac{${p}}{${q}}$.`;
  const steps = ["а) $MN$ — средняя линия треугольника $ABC$, $MN\\parallel AC$, поэтому $\\angle MLA=\\angle LAC=\\angle LAM$ (накрест лежащие углы), и треугольник $AML$ равнобедренный: $ML=MA=MB$. Значит, $L$ лежит на окружности с диаметром $AB$ и $\\angle ALB=90^\\circ$.",
    "Прямая $MN$ параллельна $AC$ и $AC\\perp BC$, поэтому $MN$ — серединный перпендикуляр к $BC$ и $LB=LC$: треугольник $BLC$ равнобедренный. Обозначим $\\angle BAC=\\alpha$. $\\angle ABL=90^\\circ-\\dfrac{\\alpha}{2}$, $\\angle ABC=90^\\circ-\\alpha$, поэтому $\\angle LBC=\\angle ABL-\\angle ABC=\\dfrac{\\alpha}{2}$.",
    "Оба треугольника равнобедренные с углами $\\dfrac{\\alpha}{2}$ при основании ($AL$ — основание треугольника $AML$, $BC$ — основание треугольника $BLC$), значит, они подобны.",
    `б) Отношение площадей подобных треугольников равно квадрату отношения оснований: $\\dfrac{S_{AML}}{S_{BLC}}=\\left(\\dfrac{AL}{BC}\\right)^2$. Из прямоугольного треугольника $ALB$: $AL=AB\\cos\\dfrac{\\alpha}{2}$; $BC=AB\\sin\\alpha$.`,
    `$\\dfrac{AL^2}{BC^2}=\\dfrac{\\cos^2\\frac{\\alpha}{2}}{\\sin^2\\alpha}=\\dfrac{\\frac{1+\\cos\\alpha}{2}}{1-\\cos^2\\alpha}=\\dfrac{1}{2(1-\\cos\\alpha)}=\\dfrac{1}{2\\left(1-\\frac{${p}}{${q}}\\right)}=${ans}$.`];
  const build = (al) => { const c = 10; const Ap = [0, 0], Bp = [c, 0]; const Cp = [c * Math.cos(al) * Math.cos(al), c * Math.cos(al) * Math.sin(al)]; // прямой угол в C: C на окружности с диаметром AB
    const Mp = mid(Ap, Bp), Np = mid(Bp, Cp); const Lp = ll(Ap, polar(1, (al * 90) / PI), Mp, S(Np, Mp)); return { A: Ap, B: Bp, C: Cp, M: Mp, N: Np, L: Lp }; };
  const al = Math.acos(p / q); const G = build(al); const Fg = build(Math.min(Math.max(al, rad(32)), rad(58))); // чертёж не в масштабе: угол A берём средним, чтобы фигура не была плоской
  return mk(text, `$${ans}$`, steps, F(Fg, { polys: [["A", "B", "C"]], segs: [["M", "L"], ["N", "L"], ["A", "L"], ["B", "L"], ["L", "C"], ["M", "N"]], angles: [rt("C", "A", "B")] }), { val: q / (2 * (q - p)), calc: area(G.A, G.M, G.L) / area(G.B, G.L, G.C), extra: near(angle(G.A, G.C, G.B), 90) });
});

// 14. M, N на AB, BC с AM:MB = CN:NB = m:n, вписанная окружность касается MN в L: AB + BC = λ·AC; радиус
const T14 = []; { const RAT = [[1, 1], [1, 2], [1, 3], [2, 3], [1, 4], [2, 5]];
  for (const [m, n] of RAT) { const lam = (m + 2 * n) / m; for (let b = 2; b <= 40; b++) { const sum = lam * b; if (!Number.isInteger(sum)) continue;
    for (let a = 2; a < sum; a++) { const c = sum - a; if (c < 2 || a + b <= c || a + c <= b || b + c <= a) continue; const p = (a + b + c) / 2; const S2 = p * (p - a) * (p - b) * (p - c); const S = sqrt(S2);
      if (!Number.isInteger(Math.round(S * 1e6) / 1e6) || !Number.isInteger(S / p)) continue; const mn = Math.min(a, b, c), mx = Math.max(a, b, c); if (mx > 2.2 * mn) continue; // без слишком плоских треугольников if (a === 15 && b === 8 && c === 17 && m === 2 && n === 3) continue; if (a === 17 && b === 8 && c === 15 && m === 2 && n === 3) continue;
      T14.push([m, n, a, b, c, S / p]); } } } }
P18.push(() => {
  const [m, n, a, b, c, r] = pick(T14); const k = n / (m + n); const p = (a + b + c) / 2; const lam = (m + 2 * n) / m; const u = p - c, v = p - a; // ML = k·u, LN = k·v
  const ML = frac(n * u, m + n), LN = frac(n * v, m + n);
  const text = `В треугольнике $ABC$ точки $M$ и $N$ лежат на сторонах $AB$ и $BC$ соответственно так, что $AM:MB=CN:NB=${m}:${n}$. Окружность, вписанная в треугольник $ABC$, касается отрезка $MN$ в точке $L$.\nа) Докажите, что $AB+BC=${lam}AC$.\nб) Найдите радиус окружности, вписанной в треугольник $ABC$, если $ML=${ML}$, $LN=${LN}$.`;
  const steps = [`а) Из $\\dfrac{BM}{BA}=\\dfrac{BN}{BC}=${frac(n, m + n)}$ следует, что треугольник $MBN$ подобен треугольнику $ABC$ с коэффициентом $${frac(n, m + n)}$, и $MN\\parallel AC$. Пусть окружность касается $AB$ в точке $K$, $BC$ — в точке $T$, $p$ — полупериметр треугольника $ABC$; тогда $BK=BT=p-AC$.`,
    `Окружность касается всех трёх прямых $BM$, $BN$, $MN$ и лежит по другую сторону от $MN$, чем вершина $B$, то есть является вневписанной окружностью треугольника $MBN$. Расстояние от вершины $B$ до точки касания вневписанной окружности с продолжением стороны равно полупериметру треугольника $MBN$: $BK=p_{MBN}=${frac(n, m + n)}p$.`,
    `Получаем $p-AC=${frac(n, m + n)}p$, то есть $AC=${frac(m, m + n)}p=${frac(m, 2 * (m + n))}(AB+BC+AC)$, откуда $${2 * (m + n)}AC=${m === 1 ? "" : m}(AB+BC)+${m === 1 ? "" : m}AC$ и $AB+BC=${lam}AC$.`,
    `б) Отрезки касательных из одной точки равны: $ML=MK$, $NL=NT$. $MK=BK-BM=${frac(n, m + n)}p-${frac(n, m + n)}AB=${frac(n, m + n)}(p-AB)$, аналогично $NT=${frac(n, m + n)}(p-BC)$.`,
    `Значит, $p-AB=${frac(m + n, n)}\\cdot${ML}=${u}$, $p-BC=${frac(m + n, n)}\\cdot${LN}=${v}$. Тогда $AC=(p-AB)+(p-BC)=${u + v}$, а из пункта а) $AB+BC=${lam}\\cdot${u + v}=${lam * (u + v)}$, $p=${p}$, $AB=${c}$, $BC=${a}$.`,
    `По формуле Герона $S=\\sqrt{${p}\\cdot${p - a}\\cdot${p - b}\\cdot${p - c}}=${sqrt(p * (p - a) * (p - b) * (p - c))}$, и $r=\\dfrac{S}{p}=${r}$.`];
  const T = triSides(a, b, c); const Mp = A(T.A, M(S(T.B, T.A), m / (m + n))), Np = A(T.C, M(S(T.B, T.C), m / (m + n))); const I = incenter(T.A, T.B, T.C); const Lp = foot(I, Mp, Np);
  const rr = distL(I, T.A, T.B);
  return mk(text, `$${r}$`, steps, F({ ...T, M: Mp, N: Np, L: Lp, O: I }, { polys: [["A", "B", "C"]], segs: [["M", "N"]], circles: [{ c: "O", r: fix(rr) }], hide: ["O"] }), { val: r, calc: rr, extra: [near(dist(Mp, Lp), (n * u) / (m + n)), near(distL(I, Mp, Np), rr)] });
});

// 15. Квадрат вписан в окружность, хорда CE пересекает BD в K: CK·CE = S; отношение CK:KE
P18.push(() => {
  const [phi, ansT, val] = pick([[30, "\\dfrac{2\\sqrt3}{3}", 2 / sqrt(3)], [60, "\\dfrac{2\\sqrt3}{3}", 2 / sqrt(3)], [75, "2", 2], [22.5, "\\sqrt2", sqrt(2)], [67.5, "\\sqrt2", sqrt(2)]]);
  const rev = pick([0, 1]); const ans = rev ? (phi === 75 ? "\\dfrac12" : phi === 30 || phi === 60 ? "\\dfrac{\\sqrt3}{2}" : "\\dfrac{\\sqrt2}{2}") : ansT;
  const s2 = phi === 75 ? "\\dfrac12" : phi === 30 || phi === 60 ? "\\dfrac{\\sqrt3}{2}" : "\\dfrac{\\sqrt2}{2}";
  const text = `Квадрат $ABCD$ вписан в окружность. Хорда $CE$ пересекает диагональ $BD$ в точке $K$.\nа) Докажите, что произведение $CK\\cdot CE$ равно площади квадрата.\nб) Найдите отношение ${rev ? "$KE:CK$" : "$CK:KE$"}, если $\\angle ECD=${deg(phi)}$.`;
  const steps = ["а) Вписанные углы $CED$ и $CBD$ опираются на одну дугу $CD$, поэтому $\\angle CED=\\angle CBD=45^\\circ$. Угол $CDK=\\angle CDB=45^\\circ$ (диагональ квадрата — биссектриса угла).",
    "Треугольники $CKD$ и $CDE$ подобны по двум углам: угол при вершине $C$ общий, $\\angle CDK=\\angle CED=45^\\circ$. Из подобия $\\dfrac{CK}{CD}=\\dfrac{CD}{CE}$, то есть $CK\\cdot CE=CD^2=S_{ABCD}$.",
    `б) Обозначим $\\angle ECD=\\varphi=${deg(phi)}$, $CD=a$. В треугольнике $CKD$: $\\angle CKD=180^\\circ-45^\\circ-\\varphi=${deg(135 - phi)}$, по теореме синусов $CK=\\dfrac{a\\sin45^\\circ}{\\sin(135^\\circ-\\varphi)}$.`,
    `Из пункта а) $CE=\\dfrac{a^2}{CK}=\\dfrac{a\\sin(135^\\circ-\\varphi)}{\\sin45^\\circ}$, и $KE=CE-CK$, поэтому $\\dfrac{KE}{CK}=\\dfrac{CE}{CK}-1=\\dfrac{\\sin^2(135^\\circ-\\varphi)}{\\sin^245^\\circ}-1=2\\sin^2(135^\\circ-\\varphi)-1=-\\cos(270^\\circ-2\\varphi)=\\sin2\\varphi$.`,
    `$\\sin2\\varphi=\\sin${deg(2 * phi)}=${s2}$, значит, $KE:CK=${s2}$${rev ? "" : `, а $CK:KE=${ansT}$`}.`];
  const Rr = 4; const Cp = polar(Rr, -45), Dp = polar(Rr, 45), Ap = polar(Rr, 135), Bp = polar(Rr, 225); const O = [0, 0];
  const dirCD = unit(S(Dp, Cp)); const ang0 = (Math.atan2(dirCD[1], dirCD[0]) * 180) / PI; const dirE = polar(1, ang0 + phi); const E = second(Cp, dirE, O, Rr); const K = ll(Cp, S(E, Cp), Bp, S(Dp, Bp));
  const calc = rev ? dist(K, E) / dist(Cp, K) : dist(Cp, K) / dist(K, E);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, E, K, O }, { polys: [["A", "B", "C", "D"]], segs: [["B", "D"], ["C", "E"]], circles: [{ c: "O", r: Rr }], hide: ["O"] }), { val: rev ? 1 / val : val, calc, extra: near(dist(Cp, K) * dist(Cp, E), dist(Cp, Dp) ** 2) });
});

// 16. Прямоугольная трапеция с вписанной окружностью, DO ∩ AB = M, CO ∩ AD = K: ∠AMO = ∠DKO; площадь AOM
P18.push(() => {
  const [a, b] = pick([[6, 3], [12, 4], [12, 6], [20, 5], [30, 6], [20, 12], [10, 5], [18, 9], [24, 8], [30, 15], [36, 12], [28, 21], [24, 12], [8, 4], [16, 8], [40, 10]]);
  const r = frac(a * b, a + b); const ans = frac(a * b * b, 2 * (a + b));
  const text = `В прямоугольную трапецию $ABCD$ с прямым углом при вершине $A$ и острым углом при вершине $D$ вписана окружность с центром $O$. Прямая $DO$ пересекает сторону $AB$ в точке $M$, а прямая $CO$ пересекает сторону $AD$ в точке $K$.\nа) Докажите, что $\\angle AMO=\\angle DKO$.\nб) Найдите площадь треугольника $AOM$, если $BC=${b}$ и $AD=${a}$.`;
  const steps = ["а) Центр вписанной окружности лежит на биссектрисах углов трапеции: $DO$ — биссектриса угла $D$, $CO$ — биссектриса угла $C$. Из прямоугольного треугольника $AMD$: $\\angle AMO=\\angle AMD=90^\\circ-\\dfrac{\\angle D}{2}$.",
    "В трапеции $\\angle C+\\angle D=180^\\circ$ (углы при боковой стороне $CD$), поэтому $\\dfrac{\\angle C}{2}=90^\\circ-\\dfrac{\\angle D}{2}$. В треугольнике $KCD$: $\\angle DKO=\\angle DKC=180^\\circ-\\angle D-\\dfrac{\\angle C}{2}=180^\\circ-\\angle D-90^\\circ+\\dfrac{\\angle D}{2}=90^\\circ-\\dfrac{\\angle D}{2}=\\angle AMO$.",
    `б) Пусть $r$ — радиус окружности; $AB=2r$ (сторона $AB$ перпендикулярна основаниям, то есть равна высоте трапеции, а высота описанной около окружности трапеции равна диаметру). Отрезки касательных: из точки $D$ они равны $AD-r=${a}-r$, из точки $C$: $BC-r=${b}-r$, поэтому $CD=${a + b}-2r$.`,
    `С другой стороны, проведя высоту $CH$, получим $CD^2=CH^2+DH^2=4r^2+(AD-BC)^2=4r^2+${(a - b) * (a - b)}$. Приравняем: $(${a + b}-2r)^2=4r^2+${(a - b) * (a - b)}$, откуда $${4 * (a + b)}r=${(a + b) * (a + b) - (a - b) * (a - b)}$ и $r=${r}$.`,
    `Пусть $P$ — точка касания с $AD$; $OP\\perp AD$, $OP=AP=r$, $PD=${a}-r$. Треугольники $AMD$ и $POD$ подобны (общий угол $D$, прямые углы при $A$ и $P$): $\\dfrac{AM}{OP}=\\dfrac{AD}{PD}$, $AM=\\dfrac{r\\cdot AD}{AD-r}=\\dfrac{${r}\\cdot${a}}{${a}-${r}}=${b}$.`,
    `Расстояние от точки $O$ до прямой $AB$ равно $r$ (касание), поэтому $S_{AOM}=\\dfrac12\\cdot AM\\cdot r=\\dfrac12\\cdot${b}\\cdot${r}=${ans}$.`];
  const rr = (a * b) / (a + b); const Ap = [0, 0], Dp = [a, 0], Bp = [0, 2 * rr], Cp = [b, 2 * rr], O = [rr, rr]; const Mp = ll(Dp, S(O, Dp), Ap, [0, 1]), K = ll(Cp, S(O, Cp), Ap, [1, 0]);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, O, M: Mp, K }, { polys: [["A", "B", "C", "D"]], segs: [["D", "M"], ["C", "K"]], circles: [{ c: "O", r: fix(rr) }], angles: [rt("A", "B", "D")] }), { val: (a * b * b) / (2 * (a + b)), calc: area(Ap, O, Mp), extra: [near(distL(O, Cp, Dp), rr)] });
});

// 17. Описанная окружность с диаметром BN, высота BH пересекает её в K: AN = CK; KN по углам и радиусу
P18.push(() => {
  const dif = pick([30, 45, 60]); let Ad, Cd; if (dif === 30) { Ad = pick([32, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58]); } else if (dif === 45) Ad = pick([24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44]); else Ad = pick([16, 18, 20, 22, 24, 25, 26, 28, 29]);
  const swap = pick([0, 1]); Cd = Ad + dif; if (swap) [Ad, Cd] = [Cd, Ad]; const Bd = 180 - Ad - Cd; const R = pick([2, 3, 4, 5, 6, 8, 9, 10, 12, 15]);
  if (Ad === 35 && Cd === 65 && R === 12) return P18[16]();
  const ans = dif === 30 ? String(R) : dif === 45 ? sqf(R, 2) : sqf(R, 3); const sT = dif === 30 ? "\\dfrac12" : dif === 45 ? "\\dfrac{\\sqrt2}{2}" : "\\dfrac{\\sqrt3}{2}";
  const text = `Около остроугольного треугольника $ABC$ с различными сторонами описали окружность с диаметром $BN$. Высота $BH$ пересекает эту окружность в точке $K$.\nа) Докажите, что $AN=CK$.\nб) Найдите $KN$, если $\\angle BAC=${deg(Ad)}$, $\\angle ACB=${deg(Cd)}$, а радиус окружности равен $${R}$.`;
  const steps = ["а) Угол $BAN$ опирается на диаметр $BN$, поэтому $\\angle BAN=90^\\circ$ и $\\angle ABN=90^\\circ-\\angle ANB$. Вписанные углы $ANB$ и $ACB$ опираются на одну дугу $AB$: $\\angle ANB=\\angle ACB$, значит, $\\angle ABN=90^\\circ-\\angle C$.",
    "Из прямоугольного треугольника $BHC$: $\\angle CBK=\\angle CBH=90^\\circ-\\angle C$. Итак, $\\angle ABN=\\angle CBK$ — равные вписанные углы, а на равные вписанные углы опираются равные хорды: $AN=CK$.",
    `б) $\\angle ABC=180^\\circ-${deg(Ad)}-${deg(Cd)}=${deg(Bd)}$. Хорда $KN$ стягивает вписанный угол $KBN$. Лучи $BN$ и $BK$ образуют с лучами $BA$ и $BC$ соответственно равные углы $90^\\circ-\\angle C$ (пункт а), поэтому $\\angle KBN=|\\angle ABC-2(90^\\circ-\\angle C)|=|\\angle C-\\angle A|=${deg(dif)}$.`,
    `По теореме синусов $KN=2R\\sin\\angle KBN=2\\cdot${R}\\cdot\\sin${deg(dif)}=2\\cdot${R}\\cdot${sT}=${ans}$.`];
  const T = triAB(Ad, Bd); const O = circum(T.A, T.B, T.C); const Rr = dist(O, T.A); const N = S(M(O, 2), T.B); const Hh = foot(T.B, T.A, T.C); const K = second(T.B, S(Hh, T.B), O, Rr);
  const calc = (dist(K, N) * R) / Rr;
  return mk(text, `$${ans}$`, steps, F({ ...T, N, K, H: Hh, O }, { polys: [["A", "B", "C"]], segs: [["B", "N"], ["B", "K"], ["A", "N"], ["C", "K"], ["K", "N"]], circles: [{ c: "O", r: fix(Rr) }], hide: ["O"], angles: [rt("H", "B", "C")] }), { val: 2 * R * Math.sin(rad(dif)), calc, extra: near(dist(T.A, N), dist(T.C, K)) });
});

// 18. Равнобедренный тупоугольный треугольник, высота AH на продолжение BC, HK ⊥ AB, HM ⊥ AC: AM = MK; MK
P18.push(() => {
  const [l, b] = pick([[5, 9], [3, 5], [4, 7], [6, 10], [10, 15], [10, 16], [10, 18], [4, 6], [6, 9], [8, 12], [10, 17], [13, 20], [7, 12], [9, 16], [12, 20]]);
  const cosC = frac(b, 2 * l), sin2 = frac(4 * l * l - b * b, 4 * l * l); const ans = frac(b * (4 * l * l - b * b), 4 * l * l);
  const text = `В равнобедренном тупоугольном треугольнике $ABC$ на продолжение боковой стороны $BC$ опущена высота $AH$. Из точки $H$ на сторону $AB$ и основание $AC$ опущены перпендикуляры $HK$ и $HM$ соответственно.\nа) Докажите, что отрезки $AM$ и $MK$ равны.\nб) Найдите $MK$, если $AB=${l}$, $AC=${b}$.`;
  const steps = ["а) Углы $AKH$ и $AMH$ прямые, поэтому точки $K$ и $M$ лежат на окружности с диаметром $AH$. Из прямоугольного треугольника $AHM$: $\\angle AHM=90^\\circ-\\angle HAC$, а из прямоугольного треугольника $AHC$: $\\angle HAC=90^\\circ-\\angle ACH$. Значит, $\\angle AHM=\\angle ACH=\\angle ACB$.",
    "Вписанные углы $MHK$ и $MAK$ опираются на одну дугу $MK$: $\\angle MHK=\\angle MAK=\\angle BAC$. Треугольник $ABC$ равнобедренный с основанием $AC$, поэтому $\\angle BAC=\\angle ACB$, и $\\angle AHM=\\angle MHK$. Равные вписанные углы опираются на равные хорды: $AM=MK$.",
    `б) Проведём высоту $BD$ равнобедренного треугольника; $D$ — середина $AC$, $AD=${frac(b, 2)}$. $\\cos\\angle C=\\dfrac{CD}{BC}=\\dfrac{AC}{2BC}=${cosC}$, $\\sin^2\\angle C=1-\\cos^2\\angle C=${sin2}$.`,
    `Из прямоугольного треугольника $AHC$: $AH=AC\\sin\\angle C$. Из прямоугольного треугольника $AMH$ ($\\angle AHM=\\angle C$): $AM=AH\\sin\\angle AHM=AC\\sin^2\\angle C=${b}\\cdot${sin2}=${ans}$.`,
    `$MK=AM=${ans}$.`];
  const cC = b / (2 * l), sC = sqrt(1 - cC * cC); const Ap = [0, 0], Cp = [b, 0], Bp = [b / 2, l * sC]; const Hh = foot(Ap, Bp, Cp); const K = foot(Hh, Ap, Bp), Mm = foot(Hh, Ap, Cp);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, H: Hh, K, M: Mm }, { polys: [["A", "B", "C"]], segs: [["A", "H"], ["H", "K"], ["H", "M"], ["B", "H"], ["M", "K"]], angles: [rt("H", "A", "C"), rt("K", "H", "A"), rt("M", "H", "C")] }), { val: (b * (4 * l * l - b * b)) / (4 * l * l), calc: dist(Mm, K), extra: [near(dist(Ap, Mm), dist(Mm, K)), angle(Ap, Bp, Cp) > 90] });
});

// 19. Параллелограмм, N на продолжении AD: CN = CD, M на продолжении CD: AM = AD: BM = BN; MN
P18.push(() => {
  const [s, c] = pick([[3, 4], [4, 3], [5, 12], [12, 5], [8, 15], [15, 8], [24, 7], [20, 21], [21, 20], [9, 40], [7, 24]]); const q = Math.round(sqrt(s * s + c * c)); const d = pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15]);
  if (s === 7 && c === 24 && d === 7) return P18[18]();
  const giveCos = pick([0, 1]); const ans = frac(2 * d * c, q);
  const text = `Дан параллелограмм $ABCD$ с острым углом $A$. На продолжении стороны $AD$ за точку $D$ взята точка $N$ такая, что $CN=CD$, а на продолжении стороны $CD$ за точку $D$ взята такая точка $M$, что $AD=AM$.\nа) Докажите, что $BM=BN$.\nб) Найдите $MN$, если $AC=${d}$, $${giveCos ? "\\cos" : "\\sin"}\\angle BAD=\\dfrac{${giveCos ? c : s}}{${q}}$.`;
  const steps = ["а) Обозначим $\\angle BAD=\\alpha$. Угол $CDN$ смежный с углом $ADC=180^\\circ-\\alpha$, поэтому $\\angle CDN=\\alpha$; треугольник $CDN$ равнобедренный ($CN=CD$), значит, $\\angle CND=\\alpha$ и $\\angle DCN=180^\\circ-2\\alpha$. Тогда $\\angle BCN=\\angle BCD+\\angle DCN=\\alpha+180^\\circ-2\\alpha=180^\\circ-\\alpha$.",
    "Аналогично $\\angle ADM=180^\\circ-\\angle ADC=\\alpha$, треугольник $ADM$ равнобедренный ($AM=AD$), $\\angle DAM=180^\\circ-2\\alpha$ и $\\angle BAM=\\angle BAD+\\angle DAM=180^\\circ-\\alpha$.",
    "Треугольники $BCN$ и $MAB$ равны по двум сторонам и углу между ними: $BC=AD=AM$, $CN=CD=AB$, $\\angle BCN=\\angle MAB=180^\\circ-\\alpha$. Следовательно, $BN=BM$.",
    "б) Из равенства треугольников $\\angle CBN=\\angle AMB$ и $\\angle CNB=\\angle ABM$. В треугольнике $MAB$ сумма углов при вершинах $M$ и $B$ равна $\\alpha$, поэтому $\\angle ABM+\\angle CBN=\\alpha$ и $\\angle MBN=\\angle ABC-\\angle ABM-\\angle CBN=(180^\\circ-\\alpha)-\\alpha=180^\\circ-2\\alpha$.",
    `По теореме косинусов из треугольника $ABM$: $BM^2=AB^2+AM^2-2\\cdot AB\\cdot AM\\cos(180^\\circ-\\alpha)=AB^2+AD^2+2\\cdot AB\\cdot AD\\cos\\alpha$. Из треугольника $ABC$ ($\\angle ABC=180^\\circ-\\alpha$): $AC^2=AB^2+BC^2+2\\cdot AB\\cdot BC\\cos\\alpha$ — то же самое выражение, значит, $BM=AC=${d}$.`,
    `Треугольник $MBN$ равнобедренный с углом $180^\\circ-2\\alpha$ при вершине, углы при основании равны $\\alpha$, поэтому $MN=2\\cdot BM\\cos\\alpha=2\\cdot${d}\\cdot\\dfrac{${c}}{${q}}=${ans}$.`];
  const build = (al) => { const ad = 5, ab = 3.2; const Ap = [0, 0], Dp = [ad, 0], Bp = polar(ab, (al * 180) / PI), Cp = A(Bp, Dp); const N = S(M(foot(Cp, Ap, Dp), 2), Dp); const Mm = S(M(foot(Ap, Cp, Dp), 2), Dp); return { A: Ap, B: Bp, C: Cp, D: Dp, N, M: Mm }; };
  const al = Math.atan2(s, c); const G = build(al); const Fg = build(Math.min(Math.max(al, rad(50)), rad(70))); // чертёж не в масштабе
  const sc = d / dist(G.A, G.C); const calc = dist(G.M, G.N) * sc; const [Bp, Mm, N] = [G.B, G.M, G.N];
  return mk(text, `$${ans}$`, steps, F(Fg, { polys: [["A", "B", "C", "D"]], segs: [["D", "N"], ["C", "N"], ["D", "M"], ["A", "M"], ["B", "M"], ["B", "N"], ["M", "N"]], dashed: [["A", "C"]] }), { val: (2 * d * c) / q, calc, extra: near(dist(Bp, Mm), dist(Bp, N)) });
});

// 20. Ромб, прямая ⊥ AD пересекает AC в M и BD в N: cos∠BAD; площадь по MN
P18.push(() => {
  const [ua, ub, va, vb] = pick([[1, 3, 1, 5], [2, 5, 1, 4], [2, 5, 1, 3], [2, 5, 1, 5], [1, 3, 1, 6], [3, 7, 1, 4], [1, 4, 1, 5], [3, 8, 1, 4], [2, 5, 1, 6], [1, 3, 1, 7], [3, 7, 1, 5]]); // AM:AC = ua/ub, BN:BD = va/vb
  const mn = pick([2, 3, 4, 5, 6, 8, 10]);
  const Num = ua * vb - ub * va, Den = ub * vb - ua * vb - ub * va; const cosT = frac(Num, Den); // cos α
  const u1 = [ub - 2 * ua, ub], v1 = [vb - 2 * va, vb]; // 1−2U, 1−2V
  const cs2 = frac(v1[0] * ub, 2 * Den), sn2 = frac(u1[0] * vb, 2 * Den); // cos²(α/2), sin²(α/2)
  const a2 = frac(mn * mn * ub * vb, u1[0] * v1[0]); const sinT = sqf(1, Den * Den - Num * Num, Den);
  const ans = sqf(mn * mn * ub * vb, Den * Den - Num * Num, u1[0] * v1[0] * Den);
  const text = `Прямая, перпендикулярная стороне $AD$ ромба $ABCD$, пересекает его диагональ $AC$ в точке $M$, диагональ $BD$ — в точке $N$, причём $AM:MC=${ua}:${ub - ua}$, $BN:ND=${va}:${vb - va}$.\nа) Докажите, что $\\cos\\angle BAD=${cosT}$.\nб) Найдите площадь ромба, если $MN=${mn}$.`;
  const steps = [`а) Пусть $O$ — центр ромба, $a$ — его сторона, $\\angle BAD=\\alpha$. Диагонали ромба — биссектрисы его углов и перпендикулярны: $AO=a\\cos\\dfrac{\\alpha}{2}$, $BO=a\\sin\\dfrac{\\alpha}{2}$. По условию $AM=\\dfrac{${ua}}{${ub}}AC$, $BN=\\dfrac{${va}}{${vb}}BD$, поэтому $OM=AO-AM=${frac(u1[0], u1[1])}AO$, $ON=BO-BN=${frac(v1[0], v1[1])}BO$.`,
    `Пусть прямая $MN$ пересекает $AD$ в точке $P$. Из прямоугольного треугольника $AMP$: $\\angle AMP=90^\\circ-\\angle CAD=90^\\circ-\\dfrac{\\alpha}{2}$, и $\\angle OMN=\\angle AMP$ (вертикальные). В прямоугольном треугольнике $OMN$: $\\dfrac{ON}{OM}=\\operatorname{tg}\\angle OMN=\\operatorname{ctg}\\dfrac{\\alpha}{2}$.`,
    `Подставим: $${frac(v1[0], v1[1])}a\\sin\\dfrac{\\alpha}{2}=${frac(u1[0], u1[1])}a\\cos\\dfrac{\\alpha}{2}\\cdot\\dfrac{\\cos\\frac{\\alpha}{2}}{\\sin\\frac{\\alpha}{2}}$, откуда $\\operatorname{tg}^2\\dfrac{\\alpha}{2}=\\dfrac{${u1[0]}\\cdot${v1[1]}}{${u1[1]}\\cdot${v1[0]}}=${frac(u1[0] * v1[1], u1[1] * v1[0])}$.`,
    `$\\cos\\alpha=\\dfrac{1-\\operatorname{tg}^2\\frac{\\alpha}{2}}{1+\\operatorname{tg}^2\\frac{\\alpha}{2}}=${cosT}$, что и требовалось.`,
    `б) $\\cos^2\\dfrac{\\alpha}{2}=\\dfrac{1+\\cos\\alpha}{2}=${cs2}$, $\\sin^2\\dfrac{\\alpha}{2}=\\dfrac{1-\\cos\\alpha}{2}=${sn2}$. По теореме Пифагора $MN^2=OM^2+ON^2=a^2\\left(\\left(${frac(u1[0], u1[1])}\\right)^2\\cos^2\\dfrac{\\alpha}{2}+\\left(${frac(v1[0], v1[1])}\\right)^2\\sin^2\\dfrac{\\alpha}{2}\\right)=a^2\\cdot${frac(u1[0] * v1[0], u1[1] * v1[1])}$.`,
    `Отсюда $a^2=${mn * mn}\\cdot${frac(u1[1] * v1[1], u1[0] * v1[0])}=${a2}$. $\\sin\\alpha=\\sqrt{1-\\cos^2\\alpha}=${sinT}$, и $S_{ABCD}=a^2\\sin\\alpha=${a2}\\cdot${sinT}=${ans}$.`];
  const al = Math.acos(Num / Den); const a = 5, p = a * Math.cos(al / 2), q = a * Math.sin(al / 2); const Ap = [-p, 0], Cp = [p, 0], Bp = [0, q], Dp = [0, -q], O = [0, 0];
  const Mm = [-p + 2 * p * (ua / ub), 0], N = [0, q - 2 * q * (va / vb)]; const Pp = foot(Mm, Ap, Dp);
  const sc = mn / dist(Mm, N); const calc = area(Ap, Bp, Cp, Dp) * sc * sc;
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, M: Mm, N, P: Pp, O }, { polys: [["A", "B", "C", "D"]], dashed: [["A", "C"], ["B", "D"]], segs: [["P", "N"]], hide: ["O"], angles: [rt("P", "N", "D")] }), { val: (mn * mn * ub * vb * sqrt(Den * Den - Num * Num)) / (u1[0] * v1[0] * Den), calc, extra: near(D(S(N, Mm), S(Dp, Ap)), 0) });
});

// 21. Равнобедренная трапеция AD = 2BC: высота CH делит AD в отношении 3:1; расстояние от C до середины OD
P18.push(() => {
  const [mm, l, h] = pick([[3, 5, 4], [6, 10, 8], [5, 13, 12], [12, 13, 5], [9, 15, 12], [12, 15, 9], [15, 17, 8], [8, 17, 15], [4, 5, 3], [12, 20, 16], [7, 25, 24], [24, 25, 7], [20, 25, 15], [15, 25, 20], [10, 26, 24]]);
  const b = 2 * mm; const ans = frac(2 * h, 3);
  const text = `В равнобедренной трапеции $ABCD$ основание $AD$ в два раза больше основания $BC$.\nа) Докажите, что высота $CH$ трапеции разбивает основание $AD$ на отрезки, один из которых втрое больше другого.\nб) Пусть $O$ — точка пересечения диагоналей трапеции $ABCD$. Найдите расстояние от вершины $C$ до середины отрезка $OD$, если $BC=${b}$ и $AB=${l}$.`;
  const steps = ["а) Пусть $BC=b$, $AD=2b$. Проведём высоты $BB_1$ и $CH$; $BB_1HC$ — прямоугольник, $B_1H=BC=b$. Прямоугольные треугольники $ABB_1$ и $DCH$ равны по гипотенузе и катету ($AB=CD$, $BB_1=CH$), поэтому $AB_1=DH=\\dfrac{AD-B_1H}{2}=\\dfrac{2b-b}{2}=\\dfrac b2$.",
    "Тогда $AH=AD-DH=2b-\\dfrac b2=\\dfrac{3b}{2}=3DH$, то есть высота $CH$ делит $AD$ на отрезки $AH$ и $HD$, и $AH=3HD$.",
    `б) Треугольники $BOC$ и $DOA$ подобны ($BC\\parallel AD$) с коэффициентом $\\dfrac{BC}{AD}=\\dfrac12$, поэтому $BO:OD=1:2$ и $OD=\\dfrac23BD$. Пусть $K$ — середина $OD$; тогда $DK=\\dfrac12OD=\\dfrac13BD$.`,
    `В треугольнике $DBB_1$ проведём через точку $K$ прямую, параллельную $BB_1$; она пересекает $AD$ в точке $H'$, причём $\\dfrac{DH'}{DB_1}=\\dfrac{DK}{DB}=\\dfrac13$. Так как $DB_1=AD-AB_1=\\dfrac{3b}{2}$, получаем $DH'=\\dfrac b2=DH$, то есть $H'=H$: точка $K$ лежит на высоте $CH$, и $KH=\\dfrac13BB_1=\\dfrac13CH$.`,
    `$DH=\\dfrac{BC}{2}=${mm}$, $CH=\\sqrt{CD^2-DH^2}=\\sqrt{${l * l}-${mm * mm}}=${h}$. Искомое расстояние $CK=CH-KH=\\dfrac23CH=${ans}$.`];
  const Ap = [0, 0], Dp = [2 * b, 0], Bp = [mm, h], Cp = [3 * mm, h]; const Hh = [3 * mm, 0]; const O = ll(Ap, S(Cp, Ap), Bp, S(Dp, Bp)); const K = mid(O, Dp);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, H: Hh, O, K }, { polys: [["A", "B", "C", "D"]], segs: [["C", "H"], ["A", "C"], ["B", "D"], ["C", "K"]], angles: [rt("H", "C", "D")] }), { val: (2 * h) / 3, calc: dist(Cp, K) });
});

// 22. Трапеция с вписанной окружностью: sin∠AOD = sin∠BOC; площадь прямоугольной трапеции по основаниям
P18.push(() => {
  let a, b; do { a = int(3, 16); b = int(2, 12); } while (a <= b || (a === 7 && b === 5)); const r = frac(a * b, a + b); const ans = a * b;
  const text = `В трапецию $ABCD$ с основаниями $AD$ и $BC$ вписана окружность с центром $O$.\nа) Докажите, что $\\sin\\angle AOD=\\sin\\angle BOC$.\nб) Найдите площадь трапеции, если $\\angle BAD=90^\\circ$, а основания равны $${b}$ и $${a}$.`;
  const steps = ["а) Центр вписанной окружности лежит на биссектрисах углов трапеции: $AO$ и $DO$ — биссектрисы углов $A$ и $D$. В треугольнике $AOD$: $\\angle AOD=180^\\circ-\\dfrac{\\angle A+\\angle D}{2}$; аналогично $\\angle BOC=180^\\circ-\\dfrac{\\angle B+\\angle C}{2}$.",
    "Сумма углов трапеции равна $360^\\circ$, поэтому $\\dfrac{\\angle A+\\angle D}{2}+\\dfrac{\\angle B+\\angle C}{2}=180^\\circ$ и $\\angle AOD+\\angle BOC=180^\\circ$. Синусы смежных (в сумме дающих $180^\\circ$) углов равны: $\\sin\\angle AOD=\\sin\\angle BOC$.",
    `б) Пусть $BC=${b}$, $AD=${a}$, $r$ — радиус окружности. Так как $\\angle A=\\angle B=90^\\circ$, высота трапеции $AB=2r$. Отрезки касательных из вершин $C$ и $D$ равны $${b}-r$ и $${a}-r$, поэтому $CD=${a + b}-2r$.`,
    `Проведём высоту $CH$: $DH=AD-BC=${a - b}$, и $CD^2=CH^2+DH^2=4r^2+${(a - b) * (a - b)}$. Приравняем: $(${a + b}-2r)^2=4r^2+${(a - b) * (a - b)}$, откуда $${4 * (a + b)}r=${4 * a * b}$ и $r=${r}$.`,
    `$S=\\dfrac{AD+BC}{2}\\cdot AB=\\dfrac{${a}+${b}}{2}\\cdot2r=${a + b}\\cdot${r}=${ans}$.`];
  const rr = (a * b) / (a + b); const Ap = [0, 0], Dp = [a, 0], Bp = [0, 2 * rr], Cp = [b, 2 * rr], O = [rr, rr];
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, O }, { polys: [["A", "B", "C", "D"]], segs: [["A", "O"], ["D", "O"], ["B", "O"], ["C", "O"]], circles: [{ c: "O", r: fix(rr) }], angles: [rt("A", "B", "D")] }), { val: ans, calc: area(Ap, Bp, Cp, Dp), extra: near(distL(O, Cp, Dp), rr) });
});

// 23. Вписанный четырёхугольник, BC = CD: AB:BC = AP:PD; площадь COD, O — центр вписанной в ABD окружности, BD — диаметр
P18.push(() => {
  const [c, k, adT, adV, Sv, ansT] = pick([[6, 5, "8", 8, 20, "20"], [8, 5, "6", 6, 15, "15"], [9, 7.5, "12", 12, 45, "45"], [12, 10, "16", 16, 80, "80"], [16, 10, "12", 12, 60, "60"], [15, 12.5, "20", 20, 125, "125"], [10, 13, "24", 24, 156, "156"], [24, 13, "10", 10, 65, "65"], [20, 12.5, "15", 15, 93.75, "93{,}75"],
    [4, 4, "4\\sqrt3", 4 * sqrt(3), 8 * sqrt(3), "8\\sqrt3"], [8, 8, "8\\sqrt3", 8 * sqrt(3), 32 * sqrt(3), "32\\sqrt3"], [10, 10, "10\\sqrt3", 10 * sqrt(3), 50 * sqrt(3), "50\\sqrt3"], [3, 3, "3\\sqrt3", 3 * sqrt(3), 4.5 * sqrt(3), "\\dfrac{9\\sqrt3}{2}"]]);
  // AB = c, BC = CD = k√2, BD = 2k, AD = adV; S(COD) = ½·BC²·sin∠ABD = k·AD/2
  const bc = k === Math.floor(k) ? sqf(k, 2) : `${dec(k)}\\sqrt2`; const sinT = adT.includes("sqrt") ? "\\dfrac{\\sqrt3}{2}" : frac(adV, 2 * k);
  const text = `Диагонали $AC$ и $BD$ четырёхугольника $ABCD$, вписанного в окружность, пересекаются в точке $P$, причём $BC=CD$.\nа) Докажите, что $AB:BC=AP:PD$.\nб) Найдите площадь треугольника $COD$, где $O$ — центр окружности, вписанной в треугольник $ABD$, если дополнительно известно, что $BD$ — диаметр описанной около четырёхугольника $ABCD$ окружности, $AB=${c}$, а $BC=${bc}$.`;
  const steps = ["а) Вписанные углы $BAP$ и $BDC$ опираются на одну дугу $BC$, а углы $ABP$ и $DCP$ — на одну дугу $AD$, поэтому треугольники $ABP$ и $DCP$ подобны по двум углам. Из подобия $\\dfrac{AB}{DC}=\\dfrac{AP}{DP}$, и так как $DC=BC$, получаем $AB:BC=AP:PD$.",
    `б) $BD$ — диаметр, поэтому $\\angle BCD=\\angle BAD=90^\\circ$. Треугольник $BCD$ прямоугольный равнобедренный: $BD=BC\\sqrt2=${2 * k}$, $AD=\\sqrt{BD^2-AB^2}=\\sqrt{${4 * k * k}-${c * c}}=${adT}$.`,
    "Равные хорды $BC=CD$ стягивают равные дуги, поэтому $AC$ — биссектриса угла $BAD$, и центр $O$ вписанной окружности треугольника $ABD$ лежит на $AC$. Тогда $\\angle OCD=\\angle ACD=\\angle ABD$ (вписанные углы, опирающиеся на дугу $AD$).",
    "Покажем, что $CO=CD$: $\\angle COD=\\angle CAD+\\angle ADO=\\dfrac{\\angle A}{2}+\\dfrac{\\angle D}{2}$ (внешний угол треугольника $AOD$), а $\\angle CDO=\\angle CDB+\\angle BDO=\\angle CAB+\\dfrac{\\angle D}{2}=\\dfrac{\\angle A}{2}+\\dfrac{\\angle D}{2}$. Значит, треугольник $COD$ равнобедренный, $CO=CD=BC$.",
    `$\\sin\\angle ABD=\\dfrac{AD}{BD}=\\dfrac{${adT}}{${2 * k}}=${sinT}$, и $S_{COD}=\\dfrac12\\cdot CO\\cdot CD\\sin\\angle OCD=\\dfrac12\\cdot BC^2\\cdot\\sin\\angle ABD=\\dfrac12\\cdot${2 * k * k}\\cdot${sinT}=${ansT}$.`];
  const Oc = [0, 0], R = k; const Bp = [-R, 0], Dp = [R, 0]; const Cp = [0, -R]; const cosB = c / (2 * k); const Ap = A(Bp, polar(c, (Math.acos(cosB) * 180) / PI)); const I = incenter(Ap, Bp, Dp); const Pp = ll(Ap, S(Cp, Ap), Bp, [1, 0]);
  return mk(text, `$${ansT}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, P: Pp, O: I, Q: Oc }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"], ["O", "D"], ["O", "B"], ["C", "D"]], circles: [{ c: "Q", r: R }], hide: ["Q"] }), { val: Sv, calc: area(Cp, I, Dp), extra: [near(dist(Ap, Dp), adV)] });
});

// 24. Биссектриса прямого угла C пересекает описанную окружность в L; LN (N — середина AB) пересекает BC в M: ∠BML = ∠BAC; площадь
P18.push(() => {
  const [p, q, k] = pick([[1, 2, 2], [1, 2, 6], [1, 2, 8], [1, 2, 10], [1, 3, 3], [1, 3, 6], [3, 4, 8], [3, 4, 16], [1, 2, 12], [1, 3, 9]]); // катеты b = p t, a = q t, t = k√(p²+q²)
  const pq = p * p + q * q; const sI = Math.round(sqrt(pq)); const isInt = sI * sI === pq; // гипотенуза c = k·pq
  const c = k * pq; const cmT = isInt ? frac((q * q - p * p) * k * sI, 2 * q) : sqf((q * q - p * p) * k, pq, 2 * q); const Sv = (p * q * k * k * pq) / 2; const ans = frac(p * q * k * k * pq, 2);
  const xT = isInt ? frac(k * pq * sI, 2 * q) : sqf(k * pq, pq, 2 * q); // x = MB = c²/(2a), a = q k √pq ⇒ x = k pq √pq/(2q)... упростим численно
  const text = `Биссектриса прямого угла прямоугольного треугольника $ABC$ вторично пересекает окружность, описанную около этого треугольника, в точке $L$. Прямая, проходящая через точку $L$ и середину $N$ гипотенузы $AB$, пересекает катет $BC$ в точке $M$.\nа) Докажите, что $\\angle BML=\\angle BAC$.\nб) Найдите площадь треугольника $ABC$, если $AB=${c}$ и $CM=${cmT}$.`;
  const steps = ["а) Биссектриса угла $ACB$ делит дугу $AB$ (не содержащую $C$) пополам: $\\angle ACL=\\angle BCL=45^\\circ$, поэтому $LA=LB$ и точка $L$ лежит на серединном перпендикуляре к $AB$. Середина $N$ гипотенузы — центр описанной окружности — тоже лежит на нём, значит, прямая $LN$ — серединный перпендикуляр к $AB$ и $LN\\perp AB$.",
    "Точка $M$ лежит на серединном перпендикуляре к $AB$, поэтому $MA=MB$ и $\\angle MAB=\\angle MBA=\\angle ABC$. Из прямоугольного треугольника $BNM$: $\\angle BML=\\angle BMN=90^\\circ-\\angle ABC=\\angle BAC$.",
    `б) Обозначим $MA=MB=x$, $BC=a$, $AC=b$; тогда $CM=a-x$. Из прямоугольного треугольника $ACM$: $x^2=b^2+(a-x)^2$, откуда $2ax=a^2+b^2=AB^2=${c * c}$ и $x=\\dfrac{${c * c}}{2a}$.`,
    `Тогда $CM=a-\\dfrac{${c * c}}{2a}=${cmT}$, то есть $2a^2-${c * c}=${isInt ? frac((q * q - p * p) * k * sI, q) : sqf((q * q - p * p) * k, pq, q)}\\,a$ — квадратное уравнение относительно $a$. Его положительный корень $a=\\dfrac{CM+\\sqrt{CM^2+2AB^2}}{2}=\\dfrac{${cmT}+${isInt ? frac(k * (3 * q * q + p * p) * sI, 2 * q) : sqf(k * (3 * q * q + p * p), pq, 2 * q)}}{2}=${isInt ? frac(q * k * sI, 1) : sqf(q * k, pq)}$, тогда $b=\\sqrt{${c * c}-a^2}=${isInt ? String(p * k * sI) : sqf(p * k, pq)}$.`,
    `$S_{ABC}=\\dfrac12ab=\\dfrac12\\cdot${isInt ? String(q * k * sI) : sqf(q * k, pq)}\\cdot${isInt ? String(p * k * sI) : sqf(p * k, pq)}=${ans}$.`];
  const tt = k * sqrt(pq); const a = q * tt, b = p * tt; const Cp = [0, 0], Ap = [b, 0], Bp = [0, a]; const N = mid(Ap, Bp); const Lp = second(Cp, [1, 1], N, dist(N, Ap)); const Mm = ll(Lp, S(N, Lp), Cp, [0, 1]);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, N, L: Lp, M: Mm }, { polys: [["A", "B", "C"]], segs: [["C", "L"], ["L", "M"], ["A", "M"]], circles: [{ c: "N", r: fix(dist(N, Ap)) }], angles: [rt("C", "A", "B"), rt("N", "B", "L")] }), { val: Sv, calc: area(Ap, Bp, Cp), extra: [near(dist(Cp, Mm), a - (c * c) / (2 * a)), near(angle(Bp, Mm, Lp), angle(Bp, Ap, Cp)), xT.length > 0] });
});

// 25. Биссектриса AM, BN ⊥ AM (N на AC): биссектриса угла C делит MN пополам; AP:PN
P18.push(() => {
  const [b, c] = pick([[4, 2], [9, 3], [16, 4], [16, 8], [16, 12], [18, 6], [18, 12], [25, 15], [12, 6], [25, 20], [20, 10], [25, 10], [8, 4], [27, 9]]); const a = (b * b - c * c) / b;
  const bm = frac(a * c, b + c), mc = frac(a * b, b + c); const ans = frac(b, b - c); const cosA = frac(b * b + c * c - a * a, 2 * b * c), cosB = frac(a * a + c * c - b * b, 2 * a * c);
  const oneA = frac(2 * b * c - (b * b + c * c - a * a), 2 * b * c), oneB = frac(2 * a * c - (a * a + c * c - b * b), 2 * a * c);
  const text = `В треугольнике $ABC$ проведена биссектриса $AM$. Прямая, проходящая через вершину $B$ перпендикулярно $AM$, пересекает сторону $AC$ в точке $N$; $AB=${c}$, $BC=${a}$, $AC=${b}$.\nа) Докажите, что биссектриса угла $C$ делит отрезок $MN$ пополам.\nб) Пусть $P$ — точка пересечения биссектрис треугольника $ABC$. Найдите отношение $AP:PN$.`;
  const steps = [`а) В треугольнике $ABN$ биссектриса $AM$ является высотой, поэтому треугольник равнобедренный: $AN=AB=${c}$, и $NC=AC-AN=${b - c}$. По свойству биссектрисы $\\dfrac{BM}{MC}=\\dfrac{AB}{AC}=${frac(c, b)}$, откуда $MC=${frac(b, b + c)}\\cdot BC=${mc}$.`,
    `Итак, $CN=CM=${b - c}$: треугольник $MCN$ равнобедренный, и его биссектриса из вершины $C$ является медианой, то есть делит $MN$ пополам.`,
    `б) Прямая $AM$ — серединный перпендикуляр к $BN$ (пункт а), а $P\\in AM$, поэтому $PN=PB$ и $\\angle PNA=\\angle PBA=\\dfrac{\\angle B}{2}$. В треугольнике $APN$ по теореме синусов $\\dfrac{AP}{PN}=\\dfrac{\\sin\\angle PNA}{\\sin\\angle PAN}=\\dfrac{\\sin\\frac{\\angle B}{2}}{\\sin\\frac{\\angle A}{2}}$.`,
    `По теореме косинусов $\\cos A=\\dfrac{${b * b}+${c * c}-${a * a}}{${2 * b * c}}=${cosA}$, $\\cos B=\\dfrac{${a * a}+${c * c}-${b * b}}{${2 * a * c}}=${cosB}$. Тогда $\\sin^2\\dfrac{A}{2}=\\dfrac{1-\\cos A}{2}$, $\\sin^2\\dfrac{B}{2}=\\dfrac{1-\\cos B}{2}$ и $\\dfrac{AP^2}{PN^2}=\\dfrac{1-\\cos B}{1-\\cos A}=\\dfrac{${oneB.replace(/dfrac/g, "frac")}}{${oneA.replace(/dfrac/g, "frac")}}=${frac(b * b, (b - c) * (b - c))}$.`,
    `$\\dfrac{AP}{PN}=${ans}$, то есть $AP:PN=${ratio(b, b - c)}$.`];
  const T = triSides(a, b, c); const Mm = A(T.B, M(S(T.C, T.B), c / (b + c))); const N = A(T.A, M(unit(S(T.C, T.A)), c)); const Pp = incenter(T.A, T.B, T.C); const K = mid(Mm, N);
  return mk(text, `$${ratio(b, b - c)}$`, steps, F({ ...T, M: Mm, N, P: Pp, K }, { polys: [["A", "B", "C"]], segs: [["A", "M"], ["B", "N"], ["C", "K"], ["M", "N"], ["P", "N"]], angles: [] }), { val: b / (b - c), calc: dist(T.A, Pp) / dist(Pp, N), extra: [near(D(S(N, T.B), S(Mm, T.A)), 0), near(dist(T.C, N), dist(T.C, Mm))] });
});

// 26. Трапеция, AB ⊥ основаниям, AH ⊥ CD, CE ⊥ CD: BH ∥ ED; отношение BH:ED
P18.push(() => {
  const v = pick([["\\angle BCD=150^\\circ", 30, 1, 4, "\\sin\\angle ADC=\\sin30^\\circ=\\dfrac12"], ["\\angle BCD=120^\\circ", 60, 3, 4, "\\sin\\angle ADC=\\sin60^\\circ=\\dfrac{\\sqrt3}{2}"],
    ["\\sin\\angle ADC=\\dfrac35", null, 9, 25, "\\sin\\angle ADC=\\dfrac35"], ["\\sin\\angle ADC=\\dfrac45", null, 16, 25, "\\sin\\angle ADC=\\dfrac45"], ["\\sin\\angle ADC=\\dfrac{5}{13}", null, 25, 169, "\\sin\\angle ADC=\\dfrac{5}{13}"],
    ["\\sin\\angle ADC=\\dfrac{12}{13}", null, 144, 169, "\\sin\\angle ADC=\\dfrac{12}{13}"], ["\\cos\\angle ADC=\\dfrac35", null, 16, 25, "\\sin\\angle ADC=\\sqrt{1-\\cos^2\\angle ADC}=\\dfrac45"], ["\\cos\\angle ADC=\\dfrac{8}{17}", null, 225, 289, "\\sin\\angle ADC=\\sqrt{1-\\cos^2\\angle ADC}=\\dfrac{15}{17}"],
    ["\\operatorname{tg}\\angle ADC=\\dfrac34", null, 9, 25, "\\sin\\angle ADC=\\dfrac{\\operatorname{tg}\\angle ADC}{\\sqrt{1+\\operatorname{tg}^2\\angle ADC}}=\\dfrac35"], ["\\operatorname{tg}\\angle ADC=\\dfrac{5}{12}", null, 25, 169, "\\sin\\angle ADC=\\dfrac{\\operatorname{tg}\\angle ADC}{\\sqrt{1+\\operatorname{tg}^2\\angle ADC}}=\\dfrac{5}{13}"]]);
  const [cond, Dd, pn, pd, sinLine] = v; const rev = pick([0, 1]); const val = pn / pd; const sinD = sqrt(val); const direct = frac(pn, pd), inv = frac(pd, pn); const ans = rev ? inv : direct;
  const text = `В трапеции $ABCD$ боковая сторона $AB$ перпендикулярна основаниям. Из точки $A$ на сторону $CD$ опустили перпендикуляр $AH$. На стороне $AB$ отмечена точка $E$ так, что прямые $CD$ и $CE$ перпендикулярны.\nа) Докажите, что прямые $BH$ и $ED$ параллельны.\nб) Найдите отношение ${rev ? "$ED$ к $BH$" : "$BH$ к $ED$"}, если $${cond}$.`;
  const steps = ["а) Углы $ABC$ и $AHC$ прямые, поэтому точки $A$, $B$, $C$, $H$ лежат на окружности с диаметром $AC$, и $\\angle BHC=\\angle BAC$ (вписанные углы, опирающиеся на дугу $BC$).",
    "Углы $EAD$ и $ECD$ прямые, поэтому точки $E$, $A$, $C$, $D$ лежат на окружности с диаметром $ED$, и $\\angle EDC=\\angle EAC=\\angle BAC$ (опираются на дугу $EC$).",
    "Итак, $\\angle BHC=\\angle EDC$ — соответственные углы при прямых $BH$, $ED$ и секущей $CD$, значит, $BH\\parallel ED$.",
    "б) В окружности с диаметром $AC$ хорда $BH$ стягивает вписанный угол $BCH$, и $\\angle BCH=180^\\circ-\\angle BCD=\\angle ADC$ (углы при боковой стороне трапеции). По теореме синусов $BH=AC\\sin\\angle BCH=AC\\sin\\angle ADC$.",
    "В окружности с диаметром $ED$ хорда $AC$ стягивает вписанный угол $ADC$: $AC=ED\\sin\\angle ADC$, откуда $ED=\\dfrac{AC}{\\sin\\angle ADC}$.",
    `$\\dfrac{BH}{ED}=\\sin^2\\angle ADC$. Здесь $${sinLine}$, поэтому $\\dfrac{BH}{ED}=${direct}$${rev ? `, а $\\dfrac{ED}{BH}=${inv}$` : ""}.`];
  const dA = (Math.asin(sinD) * 180) / PI; const bb = Math.min(6, Math.max(1.2, 0.55 * 4 * Math.tan(rad(dA)))); // BC подбираем так, чтобы точка E попала на отрезок AB
  const Ap = [0, 0], Bp = [0, 4], Cp = [bb, 4], Dp = [bb + 4 / Math.tan(rad(dA)), 0]; const Hh = foot(Ap, Cp, Dp); const E = ll(Cp, perp(S(Dp, Cp)), Ap, [0, 1]);
  const calc = rev ? dist(E, Dp) / dist(Bp, Hh) : dist(Bp, Hh) / dist(E, Dp);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, H: Hh, E }, { polys: [["A", "B", "C", "D"]], segs: [["A", "H"], ["C", "E"], ["B", "H"], ["E", "D"]], angles: [rt("H", "A", "D"), rt("C", "E", "D"), rt("A", "B", "D")] }), { val: rev ? 1 / val : val, calc, extra: [Dd === null || near(angle(Bp, Cp, Dp), 180 - Dd)] });
});

// 27. Трапеция с прямыми углами ABD и ACD: AB = CD; AD по AB и BC
const T27 = []; for (let l = 1; l <= 12; l++) for (let b = 1; b <= 30; b++) { const disc = b * b + 8 * l * l, r = Math.round(sqrt(disc)); if (r * r !== disc) continue; const d = (b + r) / 2; if (!Number.isInteger(d) || d <= b) continue; if (l === 2 && b === 7) continue; if (l * l < ((d - b) * (d - b)) / 4 + 1e-9) continue; T27.push([l, b, d]); }
P18.push(() => {
  const [l, b, d] = pick(T27); const disc = b * b + 8 * l * l; const r = Math.round(sqrt(disc));
  const text = `В трапеции $ABCD$ с основаниями $BC$ и $AD$ углы $ABD$ и $ACD$ прямые.\nа) Докажите, что $AB=CD$.\nб) Найдите $AD$, если $AB=${l}$, $BC=${b}$.`;
  const steps = ["а) Углы $ABD$ и $ACD$ прямые и опираются на отрезок $AD$, поэтому точки $B$ и $C$ лежат на окружности с диаметром $AD$: четырёхугольник $ABCD$ вписанный. Трапеция, вписанная в окружность, равнобедренная (сумма противоположных углов $180^\\circ$, а углы при основании в сумме с соседними тоже дают $180^\\circ$, откуда углы при основании равны). Значит, $AB=CD$.",
    `б) Пусть $AD=x$. Проведём высоту $BH$ ($H\\in AD$). В равнобедренной трапеции $AH=\\dfrac{AD-BC}{2}=\\dfrac{x-${b}}{2}$. В прямоугольном треугольнике $ABD$ катет $AB$ — среднее пропорциональное между гипотенузой и своей проекцией: $AB^2=AD\\cdot AH$.`,
    `$${l * l}=x\\cdot\\dfrac{x-${b}}{2}$, то есть $x^2-${b === 1 ? "" : b}x-${2 * l * l}=0$. Дискриминант $D=${b * b}+${8 * l * l}=${disc}=${r}^2$, положительный корень $x=\\dfrac{${b}+${r}}{2}=${d}$.`,
    `$AD=${d}$.`];
  const hh = sqrt(l * l - ((d - b) * (d - b)) / 4); const Ap = [0, 0], Dp = [d, 0], Bp = [(d - b) / 2, hh], Cp = [(d + b) / 2, hh]; const O = mid(Ap, Dp);
  return mk(text, `$${d}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, O }, { polys: [["A", "B", "C", "D"]], segs: [["B", "D"], ["A", "C"]], circles: [{ c: "O", r: d / 2 }], hide: ["O"], angles: [rt("B", "A", "D"), rt("C", "A", "D")] }), { val: d, calc: (b + sqrt(b * b + 8 * l * l)) / 2, extra: [near(angle(Ap, Bp, Dp), 90), near(angle(Ap, Cp, Dp), 90)] });
});

// 28. Прямоугольник, BM ⊥ AC, M ∈ AD, MB = MD: ∠ABM = ∠DBC = 30°; расстояние от центра до прямой CM (или BM)
P18.push(() => {
  const a = pick([3, 6, 12, 15, 18, 21, 24, 27, 30, 4, 5, 7, 8, 10]); const toBM = pick([0, 1]); const ans = toBM ? sqf(a, 3, 6) : sqf(a, 21, 42);
  if (a === 9 && !toBM) return P18[27]();
  const text = `Прямая, проходящая через вершину $B$ прямоугольника $ABCD$ перпендикулярно диагонали $AC$, пересекает сторону $AD$ в точке $M$, равноудалённой от вершин $B$ и $D$.\nа) Докажите, что $\\angle ABM=\\angle DBC=30^\\circ$.\nб) Найдите расстояние от центра прямоугольника до прямой $${toBM ? "BM" : "CM"}$, если $BC=${a}$.`;
  const steps = ["а) Пусть $O$ — центр прямоугольника, $\\angle BAC=\\varphi$. Диагонали прямоугольника равны и делятся точкой пересечения пополам, поэтому $OA=OB$ и $\\angle ABO=\\angle ABD=\\varphi$; тогда $\\angle ADB=90^\\circ-\\varphi$ и $\\angle DBC=\\angle ADB=90^\\circ-\\varphi$ (накрест лежащие при $AD\\parallel BC$).",
    "Так как $BM\\perp AC$, из прямоугольного треугольника с острым углом $\\varphi$ получаем $\\angle ABM=90^\\circ-\\varphi$. Треугольник $MBD$ равнобедренный ($MB=MD$), поэтому $\\angle MBD=\\angle MDB=90^\\circ-\\varphi$.",
    "Угол $ABC$ складывается из трёх углов: $\\angle ABM+\\angle MBD+\\angle DBC=(90^\\circ-\\varphi)+(90^\\circ-\\varphi)+(90^\\circ-\\varphi)=90^\\circ$, откуда $90^\\circ-\\varphi=30^\\circ$. Значит, $\\angle ABM=\\angle DBC=30^\\circ$.",
    `б) $\\angle DBC=30^\\circ$, поэтому $CD=BC\\operatorname{tg}30^\\circ=\\dfrac{${a}}{\\sqrt3}=${sqf(a, 3, 3)}$, $AB=CD$. В треугольнике $ABM$: $AM=AB\\operatorname{tg}30^\\circ=\\dfrac{AB}{\\sqrt3}=\\dfrac{${a}}{3}=${frac(a, 3)}$, $MD=AD-AM=${frac(2 * a, 3)}$, $BM=MD=${frac(2 * a, 3)}$.`,
    toBM ? `Точка $O$ — середина $BD$, поэтому $S_{OBM}=\\dfrac12S_{DBM}=\\dfrac12\\cdot\\dfrac12\\cdot MD\\cdot AB=\\dfrac14\\cdot${frac(2 * a, 3)}\\cdot${sqf(a, 3, 3)}=${sqf(a * a, 3, 18)}$. Расстояние от $O$ до прямой $BM$ равно $\\dfrac{2S_{OBM}}{BM}=\\dfrac{2\\cdot${sqf(a * a, 3, 18)}}{${frac(2 * a, 3)}}=${ans}$.`
      : `$CM=\\sqrt{MD^2+CD^2}=\\sqrt{${frac(4 * a * a, 9)}+${frac(a * a, 3)}}=\\sqrt{${frac(7 * a * a, 9)}}=${sqf(a, 7, 3)}$. Точка $O$ — середина $AC$, поэтому $S_{OCM}=\\dfrac12S_{ACM}=\\dfrac12\\cdot\\dfrac12\\cdot AM\\cdot CD=\\dfrac14\\cdot${frac(a, 3)}\\cdot${sqf(a, 3, 3)}=${sqf(a * a, 3, 36)}$.`,
    ];
  if (!toBM) steps.push(`Расстояние от $O$ до прямой $CM$ равно $\\dfrac{2S_{OCM}}{CM}=\\dfrac{${sqf(a * a, 3, 18)}}{${sqf(a, 7, 3)}}=\\dfrac{${sqf(a, 3, 6)}}{\\sqrt7}=${ans}$.`);
  const w = a / sqrt(3); const Ap = [0, 0], Bp = [0, w], Cp = [a, w], Dp = [a, 0]; const O = mid(Ap, Cp); const Mm = [a / 3, 0];
  const calc = toBM ? distL(O, Bp, Mm) : distL(O, Cp, Mm);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, M: Mm, O }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"], ["B", "M"], ["M", "D"], ["C", "M"]], angles: [rt("A", "B", "D")] }), { val: toBM ? a / (2 * sqrt(3)) : a / (2 * sqrt(21)), calc, extra: [near(dist(Mm, Bp), dist(Mm, Dp)), near(D(S(Mm, Bp), S(Cp, Ap)), 0)] });
});

// 29. Трапеция AD = BC/2, M внутри: ∠BAM = ∠CDM = 90°: BM = CM; угол ABC
P18.push(() => {
  const g = pick([50, 52, 55, 56, 58, 60, 62, 65, 66, 68, 70, 72, 75, 76, 78, 80, 54, 57, 63, 67]); const rev = pick([0, 1]); const given = rev ? 135 - g : g; const ans = rev ? g : 135 - g; // rev: дан ∠ABC, найти ∠BCD
  const text = `В трапеции $ABCD$ основание $AD$ в два раза меньше основания $BC$. Внутри трапеции взяли точку $M$ так, что углы $BAM$ и $CDM$ прямые.\nа) Докажите, что $BM=CM$.\nб) Найдите угол $${rev ? "BCD" : "ABC"}$, если угол $${rev ? "ABC" : "BCD"}$ равен $${given}^\\circ$, а расстояние от точки $M$ до прямой $BC$ равно стороне $AD$.`;
  const steps = ["а) Пусть $N$ — середина $BC$; тогда $BN=NC=AD$ и $BN\\parallel AD$, поэтому $ABND$ и $ANCD$ — параллелограммы: $DN\\parallel AB$ и $AN\\parallel DC$.",
    "Так как $AM\\perp AB$, то $AM\\perp DN$; так как $DM\\perp DC$, то $DM\\perp AN$. Значит, $M$ — точка пересечения высот треугольника $AND$, и третья высота $NM$ перпендикулярна $AD$, а значит, и $BC$. Прямая $NM$ — серединный перпендикуляр к $BC$, поэтому $BM=CM$.",
    "б) Расстояние от $M$ до $BC$ — это длина отрезка $MN$ (по пункту а $MN\\perp BC$). Обозначим углы треугольника $AND$: $\\angle NAD=\\alpha$, $\\angle NDA=\\delta$, $\\angle AND=\\nu$. Пусть $R$ — радиус описанной около него окружности; тогда $AD=2R\\sin\\nu$, а расстояние от вершины $N$ до ортоцентра $M$ равно $2R\\cos\\nu$.",
    "По условию $MN=AD$: $2R\\cos\\nu=2R\\sin\\nu$, откуда $\\nu=45^\\circ$ (угол $\\nu$ острый, так как ортоцентр лежит внутри треугольника).",
    `Так как $AN\\parallel DC$, углы $ANB$ и $DCB$ равны как соответственные; так как $DN\\parallel AB$, равны углы $DNC$ и $ABC$. Развёрнутый угол при точке $N$: $\\angle ANB+\\angle AND+\\angle DNC=180^\\circ$, то есть $\\angle BCD+45^\\circ+\\angle ABC=180^\\circ$.`,
    `$\\angle ${rev ? "BCD" : "ABC"}=135^\\circ-${given}^\\circ=${ans}^\\circ$.`];
  // построение: BC = 8, N = (4, 0)... строим треугольник AND с углами ∠NAD = g (=∠ANB), ∠NDA = 135−g, ∠AND = 45, AD = 4
  const Ad = g, Dd = 135 - g; const Tn = triAB(Ad, Dd, 4); // A=(0,0), D=(4,0), N сверху
  const Ap = Tn.A, Dp = Tn.B, N = Tn.C; const Bp = S(N, [4, 0]), Cp = A(N, [4, 0]); const Mm = ll(Ap, perp(S(Bp, Ap)), Dp, perp(S(Cp, Dp)));
  const calc = rev ? angle(Bp, Cp, Dp) : angle(Ap, Bp, Cp);
  return mk(text, `$${ans}^\\circ$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, M: Mm, N }, { polys: [["A", "B", "C", "D"]], segs: [["A", "M"], ["D", "M"], ["B", "M"], ["C", "M"], ["M", "N"]], dashed: [["A", "N"], ["D", "N"]], angles: [rt("A", "B", "M"), rt("D", "C", "M"), rt("N", "M", "C")] }), { val: ans, calc, extra: [near(dist(Bp, Mm), dist(Cp, Mm)), near(distL(Mm, Bp, Cp), dist(Ap, Dp))] });
});

// (тип «BM ≤ 3r при ∠B = 60°» исключён: при BM < √7·r конфигурация геометрически невозможна, а при допустимых значениях треугольник вырождается)

// 31. Высоты AK и CM, перпендикуляры ME ⊥ AK и KH ⊥ CM: EH ∥ AC; EH:AC = cos²B
P18.push(() => {
  const v = pick([["\\angle ABC=45^\\circ", 45, 1, 2, "\\cos45^\\circ=\\dfrac{\\sqrt2}{2}"], ["\\angle ABC=60^\\circ", 60, 1, 4, "\\cos60^\\circ=\\dfrac12"], ["\\cos\\angle ABC=\\dfrac35", null, 9, 25, "\\cos\\angle ABC=\\dfrac35"], ["\\cos\\angle ABC=\\dfrac45", null, 16, 25, "\\cos\\angle ABC=\\dfrac45"],
    ["\\cos\\angle ABC=\\dfrac{5}{13}", null, 25, 169, "\\cos\\angle ABC=\\dfrac{5}{13}"], ["\\cos\\angle ABC=\\dfrac{12}{13}", null, 144, 169, "\\cos\\angle ABC=\\dfrac{12}{13}"], ["\\sin\\angle ABC=\\dfrac35", null, 16, 25, "\\cos\\angle ABC=\\sqrt{1-\\sin^2\\angle ABC}=\\dfrac45"], ["\\sin\\angle ABC=\\dfrac{8}{17}", null, 225, 289, "\\cos\\angle ABC=\\sqrt{1-\\sin^2\\angle ABC}=\\dfrac{15}{17}"],
    ["\\cos\\angle ABC=\\dfrac{7}{25}", null, 49, 625, "\\cos\\angle ABC=\\dfrac{7}{25}"], ["\\cos\\angle ABC=\\dfrac{24}{25}", null, 576, 625, "\\cos\\angle ABC=\\dfrac{24}{25}"]]);
  const [cond, Bd, pn, pd, cosLine] = v; const rev = pick([0, 1]); const val = pn / pd; const direct = frac(pn, pd), inv = frac(pd, pn); const ans = rev ? inv : direct;
  const text = `В остроугольном треугольнике $ABC$ проведены высоты $AK$ и $CM$. На них из точек $M$ и $K$ опущены перпендикуляры $ME$ и $KH$ соответственно.\nа) Докажите, что прямые $EH$ и $AC$ параллельны.\nб) Найдите отношение ${rev ? "$AC$ к $EH$" : "$EH$ к $AC$"}, если $${cond}$.`;
  const steps = ["а) Пусть $O=AK\\cap CM$ — точка пересечения высот. Углы $AMC$ и $AKC$ прямые, поэтому точки $A$, $M$, $K$, $C$ лежат на окружности с диаметром $AC$, и $\\angle OMK=\\angle CMK=\\angle CAK$ (вписанные углы, опирающиеся на дугу $CK$).",
    "Точка $E$ — проекция $M$ на прямую $OK$, точка $H$ — проекция $K$ на прямую $OM$, поэтому $OE=OM\\cos\\angle MOK$ и $OH=OK\\cos\\angle MOK$ (углы $MOE$ и $KOH$ равны как вертикальные или совпадают). Значит, $\\dfrac{OE}{OM}=\\dfrac{OH}{OK}$, и треугольники $OEH$ и $OMK$ подобны по двум сторонам и углу между ними: $\\angle OEH=\\angle OMK$.",
    "Итак, $\\angle OEH=\\angle OMK=\\angle CAK$, а это соответственные углы при прямых $EH$, $AC$ и секущей $AK$. Следовательно, $EH\\parallel AC$.",
    "б) Из подобия треугольников $OEH$ и $OMK$: $\\dfrac{EH}{MK}=\\dfrac{OE}{OM}=|\\cos\\angle MOK|$. В четырёхугольнике $BMOK$ углы при $M$ и $K$ прямые, поэтому $\\angle MOK=180^\\circ-\\angle B$ и $|\\cos\\angle MOK|=\\cos\\angle B$.",
    "Треугольник $BMK$ подобен треугольнику $BCA$ ($\\dfrac{BM}{BC}=\\dfrac{BK}{BA}=\\cos\\angle B$ из прямоугольных треугольников $BMC$ и $BKA$, угол $B$ общий), поэтому $MK=AC\\cos\\angle B$.",
    `$\\dfrac{EH}{AC}=\\dfrac{EH}{MK}\\cdot\\dfrac{MK}{AC}=\\cos^2\\angle B$. Здесь $${cosLine}$, поэтому $\\dfrac{EH}{AC}=${direct}$${rev ? `, а $\\dfrac{AC}{EH}=${inv}$` : ""}.`];
  const build = (Bdeg) => { const Ad = (180 - Bdeg) / 2 + 6; const T = triAB(Ad, Bdeg); const K = foot(T.A, T.B, T.C), Mm = foot(T.C, T.A, T.B); const E = foot(Mm, T.A, K), Hh = foot(K, T.C, Mm); return { ...T, K, M: Mm, E, H: Hh }; };
  const Bdeg = Bd !== null ? Bd : (Math.acos(sqrt(val)) * 180) / PI; const G = build(Bdeg); const Fg = build(Math.min(Math.max(Bdeg, 42), 70)); // чертёж не в масштабе
  const T = G, E = G.E, Hh = G.H; const calc = rev ? dist(T.A, T.C) / dist(E, Hh) : dist(E, Hh) / dist(T.A, T.C);
  return mk(text, `$${ans}$`, steps, F(Fg, { polys: [["A", "B", "C"]], segs: [["A", "K"], ["C", "M"], ["M", "E"], ["K", "H"], ["E", "H"]], angles: [rt("K", "A", "C"), rt("M", "C", "B")] }), { val: rev ? 1 / val : val, calc, extra: [near(X(S(Hh, E), S(T.C, T.A)), 0), angle(T.B, T.A, T.C) < 90 && angle(T.A, T.C, T.B) < 90] });
});

// 32. Равнобедренный треугольник с углом 120°, биссектриса BD, вписанный прямоугольник DEFH: FH = 2DH; площадь
P18.push(() => {
  const giveAB = pick([0, 1]); const l = pick([2, 6, 8, 10, 12]); const a = pick([6, 8, 10, 12, 2, 4, 14]); // AB = l или BC = a
  // S = 3(2−√3)l²/4 = (2−√3)a²/4
  const coef = giveAB ? (3 * l * l) / 4 : (a * a) / 4; const cT = (x) => (Number.isInteger(x) ? String(x) : frac(Math.round(x * 4), 4));
  const ans = `${cT(2 * coef)}-${cT(coef) === "1" ? "" : cT(coef)}\\sqrt3`; const val = coef * (2 - sqrt(3));
  const text = `В равнобедренном треугольнике $ABC$ с углом $120^\\circ$ при вершине $A$ проведена биссектриса $BD$. В треугольник $ABC$ вписан прямоугольник $DEFH$ так, что сторона $HF$ лежит на отрезке $BC$, а вершина $E$ — на отрезке $AB$.\nа) Докажите, что $FH=2DH$.\nб) Найдите площадь прямоугольника $DEFH$, если $${giveAB ? `AB=${l}` : `BC=${a}`}$.`;
  const steps = ["а) Углы при основании равны $\\dfrac{180^\\circ-120^\\circ}{2}=30^\\circ$, биссектриса $BD$ делит угол $B$ пополам: $\\angle ABD=\\angle DBC=15^\\circ$. Сторона $DE$ прямоугольника параллельна $BC$, поэтому $\\angle EDB=\\angle DBC=15^\\circ=\\angle EBD$, и треугольник $EBD$ равнобедренный: $ED=EB$.",
    "В треугольнике $BED$ с углами $15^\\circ$, $15^\\circ$, $150^\\circ$: $BD=2\\cdot ED\\cos15^\\circ$, то есть $ED=\\dfrac{BD}{2\\cos15^\\circ}$. Из прямоугольного треугольника $BHD$: $DH=BD\\sin15^\\circ$.",
    "$\\dfrac{FH}{DH}=\\dfrac{ED}{DH}=\\dfrac{BD}{2\\cos15^\\circ\\cdot BD\\sin15^\\circ}=\\dfrac{1}{\\sin30^\\circ}=2$, значит, $FH=2DH$.",
    `б) ${giveAB ? `$AB=${l}$.` : `$BC=${a}$, и из равнобедренного треугольника $AB=\\dfrac{BC}{2\\cos30^\\circ}=\\dfrac{${a}}{\\sqrt3}=${sqf(a, 3, 3)}$.`} В треугольнике $ABD$: $\\angle A=120^\\circ$, $\\angle ABD=15^\\circ$, $\\angle ADB=45^\\circ$. По теореме синусов $BD=\\dfrac{AB\\sin120^\\circ}{\\sin45^\\circ}=AB\\cdot\\dfrac{\\sqrt3}{\\sqrt2}=${giveAB ? sqf(l, 6, 2) : sqf(a, 2, 2)}$.`,
    `$\\sin15^\\circ=\\sin(45^\\circ-30^\\circ)=\\dfrac{\\sqrt6-\\sqrt2}{4}$, поэтому $DH=BD\\sin15^\\circ=${giveAB ? sqf(l, 6, 2) : sqf(a, 2, 2)}\\cdot\\dfrac{\\sqrt6-\\sqrt2}{4}=${giveAB ? `${frac(l, 4) === "1" ? "" : frac(l, 4)}(3-\\sqrt3)` : `${frac(a, 4) === "1" ? "" : frac(a, 4)}(\\sqrt3-1)`}$.`,
    `$S_{DEFH}=FH\\cdot DH=2DH^2=${giveAB ? `2\\cdot${frac(l * l, 16)}(12-6\\sqrt3)=${frac(3 * l * l, 4)}(2-\\sqrt3)` : `2\\cdot${frac(a * a, 16)}(4-2\\sqrt3)=${frac(a * a, 4)}(2-\\sqrt3)`}=${ans}$.`];
  const AB = giveAB ? l : a / sqrt(3); const Ap = polar(AB, 90).map((v, i) => (i ? v : 0)); const Bp = polar(AB, 210), Cp = polar(AB, -30); const Ad = [0, 0]; const Ac = Ad; // A в начале
  const Dp = ll(Bp, polar(1, (Math.atan2(Cp[1] - Bp[1], Cp[0] - Bp[0]) * 180) / PI + 15), Ac, S(Cp, Ac)); const Hh = foot(Dp, Bp, Cp); const E = ll(Dp, S(Bp, Cp), Ac, S(Bp, Ac)); const Fp = foot(E, Bp, Cp);
  return mk(text, `$${ans}$`, steps, F({ A: Ac, B: Bp, C: Cp, D: Dp, E, F: Fp, H: Hh }, { polys: [["A", "B", "C"], ["D", "E", "F", "H"]], segs: [["B", "D"]], angles: [rt("H", "D", "B")] }), { val, calc: area(Dp, E, Fp, Hh), extra: [near(dist(Fp, Hh), 2 * dist(Dp, Hh)), Ap.length === 2] });
});

// 33. Прямая BO (O — центр вписанной окружности) пересекает описанную в P: OP = AP; расстояние от P до AC
P18.push(() => {
  const [Bd, kT, kv] = pick([[60, "\\dfrac R2", 0.5], [90, "R", 1], [30, "\\dfrac{(2-\\sqrt3)R}{2}", (2 - sqrt(3)) / 2], [150, "\\dfrac{(2+\\sqrt3)R}{2}", (2 + sqrt(3)) / 2], [45, "\\dfrac{(2-\\sqrt2)R}{2}", (2 - sqrt(2)) / 2], [135, "\\dfrac{(2+\\sqrt2)R}{2}", (2 + sqrt(2)) / 2], [120, "\\dfrac{3R}{2}", 1.5]]);
  const R = pick([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 5, 7, 9]); if (Bd === 120 && R === 18) return P18[32]();
  const val = kv * R; const ans = Bd === 60 ? String(R / 2).replace(".5", "{,}5") : Bd === 90 ? String(R) : Bd === 120 ? dec(1.5 * R) : Bd === 30 ? `${R}-${sqf(R, 3, 2)}` : Bd === 150 ? `${R}+${sqf(R, 3, 2)}` : Bd === 45 ? `${R}-${sqf(R, 2, 2)}` : `${R}+${sqf(R, 2, 2)}`;
  const sin2 = Bd === 60 ? "\\dfrac14" : Bd === 90 ? "\\dfrac12" : Bd === 120 ? "\\dfrac34" : Bd === 30 ? "\\dfrac{2-\\sqrt3}{4}" : Bd === 150 ? "\\dfrac{2+\\sqrt3}{4}" : Bd === 45 ? "\\dfrac{2-\\sqrt2}{4}" : "\\dfrac{2+\\sqrt2}{4}";
  const text = `Около треугольника $ABC$ описана окружность. Прямая $BO$, где $O$ — центр вписанной окружности, вторично пересекает описанную окружность в точке $P$.\nа) Докажите, что $OP=AP$.\nб) Найдите расстояние от точки $P$ до прямой $AC$, если $\\angle ABC=${deg(Bd)}$, а радиус описанной окружности равен $${R}$.`;
  const steps = ["а) $BO$ — биссектриса угла $B$, поэтому $\\angle ABP=\\angle PBC=\\dfrac{\\angle B}{2}$. Вписанные углы $PAC$ и $PBC$ опираются на одну дугу $PC$: $\\angle PAC=\\dfrac{\\angle B}{2}$. $AO$ — биссектриса угла $A$: $\\angle OAC=\\dfrac{\\angle A}{2}$.",
    "Угол $AOP$ — внешний угол треугольника $AOB$: $\\angle AOP=\\angle OAB+\\angle OBA=\\dfrac{\\angle A}{2}+\\dfrac{\\angle B}{2}$. Угол $OAP=\\angle OAC+\\angle CAP=\\dfrac{\\angle A}{2}+\\dfrac{\\angle B}{2}$. Значит, треугольник $AOP$ равнобедренный: $OP=AP$.",
    `б) Пусть $R=${R}$ — радиус описанной окружности. Хорда $AP$ стягивает вписанный угол $ABP=\\dfrac{\\angle B}{2}$, поэтому $AP=2R\\sin\\dfrac{\\angle B}{2}$. Расстояние от $P$ до прямой $AC$ равно $AP\\sin\\angle PAC=2R\\sin^2\\dfrac{\\angle B}{2}=R(1-\\cos\\angle B)$.`,
    `$\\sin^2\\dfrac{${deg(Bd)}}{2}=\\dfrac{1-\\cos${deg(Bd)}}{2}=${sin2}$, и искомое расстояние равно $2\\cdot${R}\\cdot${sin2}=${ans}$.`];
  const Ad = pick([35, 40, 45, 50, 55, 60]).valueOf(); const A2 = Math.min(Ad, (180 - Bd) - 15); const T = triAB(A2, Bd); const Oc = circum(T.A, T.B, T.C); const Rr = dist(Oc, T.A); const I = incenter(T.A, T.B, T.C); const Pp = second(T.B, S(I, T.B), Oc, Rr);
  return mk(text, `$${ans}$`, steps, F({ ...T, O: I, P: Pp, Q: Oc }, { polys: [["A", "B", "C"]], segs: [["B", "P"], ["A", "P"], ["C", "P"]], circles: [{ c: "Q", r: fix(Rr) }], hide: ["Q"] }), { val, calc: (distL(Pp, T.A, T.C) * R) / Rr, extra: near(dist(I, Pp), dist(T.A, Pp)) });
});

// 34. M на BC, B и C — вершины равнобедренных треугольников с основаниями AM и DM, AM ⊥ MD: биссектрисы пересекаются на AD; площадь
P18.push(() => {
  const [p, q, Sr] = pick([[1, 2, 10], [1, 2, 20], [2, 3, 12], [2, 3, 30], [1, 3, 15], [1, 3, 30], [3, 5, 30], [1, 1, 20], [1, 1, 32], [2, 5, 20], [4, 5, 40], [1, 4, 16], [3, 4, 12], [3, 4, 36], [2, 3, 18]]);
  const ans = (Sr * (p + q) * (p + q)) / (p * q); const ansT = Number.isInteger(ans) ? String(ans) : frac(Sr * (p + q) * (p + q), p * q);
  const text = `Точка $M$ лежит на стороне $BC$ выпуклого четырёхугольника $ABCD$, причём $B$ и $C$ — вершины равнобедренных треугольников с основаниями $AM$ и $DM$ соответственно, а прямые $AM$ и $MD$ перпендикулярны.\nа) Докажите, что биссектрисы углов при вершинах $B$ и $C$ четырёхугольника $ABCD$ пересекаются на стороне $AD$.\nб) Пусть $N$ — точка пересечения этих биссектрис. Найдите площадь четырёхугольника $ABCD$, если известно, что $BM:MC=${p}:${q}$, а площадь четырёхугольника, стороны которого лежат на прямых $AM$, $DM$, $BN$ и $CN$, равна $${Sr}$.`;
  const steps = ["а) В равнобедренном треугольнике $ABM$ биссектриса угла $B$ является серединным перпендикуляром к основанию $AM$; в треугольнике $DCM$ биссектриса угла $C$ — серединный перпендикуляр к $DM$. Серединные перпендикуляры к сторонам $AM$ и $DM$ треугольника $AMD$ пересекаются в центре его описанной окружности.",
    "Угол $AMD$ прямой, поэтому центр описанной окружности треугольника $AMD$ — середина гипотенузы $AD$. Значит, биссектрисы пересекаются в середине $N$ стороны $AD$.",
    `б) Пусть $BN$ пересекает $AM$ в точке $P$, $CN$ пересекает $DM$ в точке $Q$; $P$ и $Q$ — середины $AM$ и $MD$, а углы четырёхугольника $MPNQ$ при вершинах $P$, $M$, $Q$ прямые, то есть $MPNQ$ — прямоугольник со сторонами $\\dfrac{AM}{2}$ и $\\dfrac{MD}{2}$. По условию $\\dfrac{AM\\cdot MD}{4}=${Sr}$, откуда $AM\\cdot MD=${4 * Sr}$ и $S_{AMD}=\\dfrac{AM\\cdot MD}{2}=${2 * Sr}$.`,
    `Пусть $\\angle BMA=\\alpha$ (угол при основании треугольника $ABM$); тогда $\\angle CMD=180^\\circ-90^\\circ-\\alpha=90^\\circ-\\alpha$. Из прямоугольных треугольников $BPM$ и $CQM$: $BM=\\dfrac{AM}{2\\cos\\alpha}$, $CM=\\dfrac{MD}{2\\sin\\alpha}$, поэтому $\\dfrac{BM}{CM}=\\dfrac{AM}{MD}\\operatorname{tg}\\alpha=${frac(p, q)}$.`,
    `$S_{ABM}=\\dfrac12\\cdot AM\\cdot BP=\\dfrac12\\cdot AM\\cdot\\dfrac{AM}{2}\\operatorname{tg}\\alpha=\\dfrac{AM^2\\operatorname{tg}\\alpha}{4}=\\dfrac{AM\\cdot MD}{4}\\cdot\\dfrac{AM\\operatorname{tg}\\alpha}{MD}=${Sr}\\cdot${frac(p, q)}=${frac(Sr * p, q)}$; аналогично $S_{DCM}=\\dfrac{MD^2}{4\\operatorname{tg}\\alpha}=${Sr}\\cdot${frac(q, p)}=${frac(Sr * q, p)}$.`,
    `$S_{ABCD}=S_{AMD}+S_{ABM}+S_{DCM}=${2 * Sr}+${frac(Sr * p, q)}+${frac(Sr * q, p)}=${ansT}$.`];
  // построение: M в начале, AM по оси x длины x, MD по оси y длины y; tg α = p·y/(q·x); выберем x = 4, y = 3
  const x = 4, y = 3; const tga = (p * y) / (q * x); const Mm = [0, 0], Ap = [x, 0], Dp = [0, y]; const Bp = [x / 2, -(x / 2) * tga]; // B по другую сторону от AM, чем D; ∠CMD = 90°−α, CQ = (MD/2)·ctg α
  const Cc = [-((y / 2) / tga), y / 2]; const N = mid(Ap, Dp); const sc = sqrt((4 * Sr) / (x * y)); const calc = area(Ap, Bp, Cc, Dp) * sc * sc;
  const Pp = mid(Ap, Mm), Qp = mid(Mm, Dp);
  return mk(text, `$${ansT}$`, steps, F({ A: Ap, B: Bp, C: Cc, D: Dp, M: Mm, N, P: Pp, Q: Qp }, { polys: [["A", "B", "C", "D"]], segs: [["A", "M"], ["D", "M"], ["B", "N"], ["C", "N"]], angles: [rt("M", "A", "D"), rt("P", "N", "M"), rt("Q", "N", "M")] }), { val: ans, calc, extra: [near(dist(Bp, Ap), dist(Bp, Mm)), near(dist(Cc, Dp), dist(Cc, Mm)), near(dist(Bp, Mm) / dist(Mm, Cc), p / q), near(X(S(Cc, Bp), S(Mm, Bp)), 0)] });
});

// 35. Касательная к вписанной в квадрат окружности пересекает AB и AD в M и N: периметр AMN равен стороне; отношение на BC
P18.push(() => {
  const [p, q] = pick([[1, 2], [1, 4], [1, 5], [2, 3], [2, 5], [3, 4], [3, 5], [1, 6], [2, 7], [3, 7], [4, 5]]); // AM:MB = p:q, p < q
  const a = p + q; const n = frac(q * q - p * p, 2 * q); const nv = (q * q - p * p) / (2 * q); const xP = frac(-p * a, q - p); const t = frac(2 * q, a);
  const text = `К окружности, вписанной в квадрат $ABCD$, проведена касательная, пересекающая стороны $AB$ и $AD$ в точках $M$ и $N$ соответственно.\nа) Докажите, что периметр треугольника $AMN$ равен стороне квадрата.\nб) Прямая $MN$ пересекает прямую $CD$ в точке $P$. В каком отношении делит сторону $BC$ прямая, проходящая через точку $P$ и центр окружности, если $AM:MB=${p}:${q}$?`;
  const steps = ["а) Пусть окружность касается $AB$ в точке $K$, $AD$ — в точке $T$, $MN$ — в точке $L$; $K$ и $T$ — середины сторон. Отрезки касательных из одной точки равны: $MK=ML$, $NT=NL$. Тогда $P_{AMN}=AM+MN+NA=AM+ML+LN+NA=AM+MK+NT+NA=AK+AT=\\dfrac a2+\\dfrac a2=a$, где $a$ — сторона квадрата.",
    `б) Пусть $a=${a}$, тогда $AM=${p}$, $MB=${q}$, $AK=AT=${frac(a, 2)}$, $MK=${frac(a, 2)}-${p}=${frac(q - p, 2)}$. Обозначим $AN=n$; тогда $NT=${frac(a, 2)}-n$ и $MN=MK+NT=${q}-n$. По теореме Пифагора $MN^2=AM^2+AN^2$: $(${q}-n)^2=${p * p}+n^2$, откуда $${q * q - p * p}=${2 * q}n$ и $n=${n}$.`,
    `Введём координаты: $A(0;0)$, $B(${a};0)$, $C(${a};${a})$, $D(0;${a})$, центр окружности $O\\left(${frac(a, 2)};${frac(a, 2)}\\right)$, $M(${p};0)$, $N(0;${n})$. Уравнение прямой $MN$ в отрезках: $\\dfrac{x}{${p}}+\\dfrac{y}{AN}=1$, то есть $y=${n}\\left(1-\\dfrac{x}{${p}}\\right)$. Прямая $CD$ задаётся уравнением $y=${a}$; подставляя, получаем $x_P=${p}\\left(1-\\dfrac{${a}}{AN}\\right)=${p}\\left(1-${frac(2 * a * q, q * q - p * p)}\\right)=${xP}$, то есть $P\\left(${xP};${a}\\right)$.`,
    `Точка $Q$ прямой $PO$ на стороне $BC$ имеет абсциссу $${a}$. Запишем $Q=P+t\\cdot\\overrightarrow{PO}$, где $\\overrightarrow{PO}=\\left(${frac(a, 2)}-\\left(${xP}\\right);\\,-${frac(a, 2)}\\right)=\\left(${frac(a * a, 2 * (q - p))};-${frac(a, 2)}\\right)$. Из условия $x_Q=${a}$: $t=\\dfrac{${a}-\\left(${xP}\\right)}{${frac(a * a, 2 * (q - p))}}=${t}$, и $y_Q=${a}-${t}\\cdot${frac(a, 2)}=${p}$.`,
    `Итак, $Q(${a};${p})$: $BQ=${p}$, $QC=${a}-${p}=${q}$, и прямая делит сторону $BC$ в отношении $BQ:QC=${p}:${q}$ (считая от вершины $B$).`];
  const build = (p, q) => { const a = p + q; const Ap = [0, 0], Bp = [a, 0], Cp = [a, a], Dp = [0, a], O = [a / 2, a / 2]; const Mm = [p, 0], N = [0, (q * q - p * p) / (2 * q)]; const Pp = ll(Mm, S(N, Mm), Dp, [1, 0]); const Q = ll(Pp, S(O, Pp), Bp, [0, 1]); return { A: Ap, B: Bp, C: Cp, D: Dp, O, M: Mm, N, P: Pp, Q }; };
  const G = build(p, q); const Fg = q >= 2.5 * p ? G : build(1, 3); // чертёж не в масштабе, если точка P уходит далеко
  const [Ap, Bp, Cp, Mm, N, O, Q] = [G.A, G.B, G.C, G.M, G.N, G.O, G.Q];
  return mk(text, `$${p}:${q}$`, steps, F(Fg, { polys: [["A", "B", "C", "D"]], segs: [["P", "N"], ["P", "Q"], ["M", "N"]], circles: [{ c: "O", r: fix(Fg.A[0] + dist(Fg.A, Fg.B) / 2) }], dashed: [["D", "P"]] }), { val: p / q, calc: dist(Bp, Q) / dist(Q, Cp), extra: [near(distL(O, Mm, N), a / 2), near(Q[1], p)] });
});

// 36. Прямоугольная трапеция, окружность на AD как на диаметре пересекает BC в C и M: ∠BAM = ∠CAD; площадь треугольника по диагоналям
P18.push(() => {
  const [k, xn, xd, hT] = pick([[4, 3, 2, "3"], [4, 9, 2, "9"], [4, 6, 1, "12"], [4, 15, 2, "15"], [4, 3, 1, "6"], [2, 5, 1, "5\\sqrt2"], [2, 10, 1, "10\\sqrt2"], [3, 7, 1, "7\\sqrt3"], [3, 14, 1, "14\\sqrt3"], [12, 5, 1, "10\\sqrt3"]]);
  const which = pick(["AOB", "BOC", "AOD"]); if (k === 4 && xn === 3 && xd === 1 && which === "AOB") return P18[35]();
  const x = xn / xd, h = x * sqrt(k); const num = which === "AOB" ? k * (k + 1) : which === "BOC" ? k * k : (k + 1) * (k + 1); const ans = sqf(num * xn * xn, k, 2 * (2 * k + 1) * xd * xd); const val = (num * x * x * sqrt(k)) / (2 * (2 * k + 1));
  const xT = xd === 1 ? String(xn) : dec(x);
  const text = `В трапеции $ABCD$ угол $BAD$ прямой. Окружность, построенная на большем основании $AD$ как на диаметре, пересекает меньшее основание $BC$ в точках $C$ и $M$.\nа) Докажите, что $\\angle BAM=\\angle CAD$.\nб) Диагонали трапеции $ABCD$ пересекаются в точке $O$. Найдите площадь треугольника $${which}$, если $AB=${hT}$, а $BC=${k}BM$.`;
  const steps = ["а) Угол $AMD$ опирается на диаметр $AD$, поэтому $\\angle AMD=90^\\circ$. Вписанные углы $CAD$ и $CMD$ опираются на одну дугу $CD$: $\\angle CAD=\\angle CMD$. Точки $B$, $M$, $C$ лежат на одной прямой, поэтому $\\angle CMD=180^\\circ-\\angle AMD-\\angle AMB=90^\\circ-\\angle AMB$.",
    "Из прямоугольного треугольника $ABM$ ($\\angle ABM=90^\\circ$, так как $AB\\perp BC$): $\\angle BAM=90^\\circ-\\angle AMB$. Итак, $\\angle BAM=\\angle CMD=\\angle CAD$.",
    `б) Пусть $BM=x$, тогда $BC=${k}x$, $MC=${k - 1 === 1 ? "" : k - 1}x$. Пусть $Q$ — центр окружности (середина $AD$), $QH$ — перпендикуляр к хорде $MC$; он делит хорду пополам, поэтому $BH=x+${cfq(k - 1, 2)}=${cfq(k + 1, 2)}$. Так как $ABHQ$ — прямоугольник, $AQ=BH$, то есть радиус $R=${cfq(k + 1, 2)}$, $AD=${k + 1}x$, $QH=AB$.`,
    `Из прямоугольного треугольника $QHC$: $R^2=QH^2+HC^2$, то есть $${cfq((k + 1) * (k + 1), 4)}^2=AB^2+${cfq((k - 1) * (k - 1), 4)}^2$, откуда $AB^2=${k}x^2$ и $x=\\dfrac{AB}{\\sqrt{${k}}}=${xT}$. Тогда $BC=${k}x=${dec(k * x)}$, $AD=${k + 1}x=${dec((k + 1) * x)}$.`,
    `Треугольники $BOC$ и $DOA$ подобны ($BC\\parallel AD$) с коэффициентом $\\dfrac{BC}{AD}=\\dfrac{${k}}{${k + 1}}$, поэтому $BO:OD=CO:OA=${k}:${k + 1}$.`,
    which === "AOB" ? `$S_{ABC}=\\dfrac12\\cdot BC\\cdot AB=\\dfrac12\\cdot${dec(k * x)}\\cdot${hT}=${sqf(k * xn * xn, k, 2 * xd * xd)}$, и $S_{AOB}=S_{ABC}\\cdot\\dfrac{AO}{AC}=S_{ABC}\\cdot\\dfrac{${k + 1}}{${2 * k + 1}}=${ans}$.`
      : which === "BOC" ? `$S_{ABC}=\\dfrac12\\cdot BC\\cdot AB=\\dfrac12\\cdot${dec(k * x)}\\cdot${hT}=${sqf(k * xn * xn, k, 2 * xd * xd)}$, и $S_{BOC}=S_{ABC}\\cdot\\dfrac{CO}{CA}=S_{ABC}\\cdot\\dfrac{${k}}{${2 * k + 1}}=${ans}$.`
      : `$S_{ACD}=\\dfrac12\\cdot AD\\cdot AB=\\dfrac12\\cdot${dec((k + 1) * x)}\\cdot${hT}=${sqf((k + 1) * xn * xn, k, 2 * xd * xd)}$, и $S_{AOD}=S_{ACD}\\cdot\\dfrac{AO}{AC}=S_{ACD}\\cdot\\dfrac{${k + 1}}{${2 * k + 1}}=${ans}$.`];
  const Ap = [0, 0], Dp = [(k + 1) * x, 0], Bp = [0, h], Cp = [k * x, h], Mm = [x, h]; const Q = mid(Ap, Dp); const O = ll(Ap, S(Cp, Ap), Bp, S(Dp, Bp));
  const calc = which === "AOB" ? area(Ap, O, Bp) : which === "BOC" ? area(Bp, O, Cp) : area(Ap, O, Dp);
  return mk(text, `$${ans}$`, steps, F({ A: Ap, B: Bp, C: Cp, D: Dp, M: Mm, O, Q }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"], ["A", "M"], ["M", "D"]], circles: [{ c: "Q", r: fix(((k + 1) * x) / 2) }], hide: ["Q"], angles: [rt("A", "B", "D"), rt("M", "A", "D")] }), { val, calc, extra: [near(dist(Q, Mm), dist(Q, Ap)), near(dist(Q, Cp), dist(Q, Ap))] });
});

// 37. Высота CC1 и биссектриса BB1 пересекают описанную окружность в N и M: BM = CN; площадь BDN, D = BC ∩ MN
P18.push(() => {
  const [Ad, Bd, Cd, phi, coef, cT] = pick([[55, 40, 85, 75, 1, ""], [50, 20, 110, 60, sqrt(3) / 3, "3"], [52.5, 30, 97.5, 67.5, sqrt(2) / 2, "2"]]); const hB = pick([2, 3, 4, 5, 6, 8, 9, 10, 12]); if (Ad === 55 && hB === 7) return P18[36]();
  const ans = cT === "" ? String(hB * hB) : sqf(hB * hB, +cT, +cT); const val = hB * hB * coef; const sin2 = phi === 75 ? "\\dfrac12" : phi === 60 ? "\\dfrac{\\sqrt3}{2}" : "\\dfrac{\\sqrt2}{2}"; const DNt = phi === 75 ? String(2 * hB) : phi === 60 ? sqf(2 * hB, 3, 3) : sqf(hB, 2);
  const text = `В треугольнике $ABC$ продолжения высоты $CC_1$ и биссектрисы $BB_1$ пересекают описанную окружность в точках $N$ и $M$ соответственно, $\\angle ABC=${deg(Bd)}$, $\\angle ACB=${deg(Cd)}$.\nа) Докажите, что $BM=CN$.\nб) Прямые $BC$ и $MN$ пересекаются в точке $D$. Найдите площадь треугольника $BDN$, если его высота $BH$ равна $${hB}$.`;
  const steps = [`а) $\\angle BAC=180^\\circ-${deg(Bd)}-${deg(Cd)}=${deg(Ad)}$. Хорда $BM$ стягивает вписанный угол $BAM=\\angle BAC+\\angle CAM$, где $\\angle CAM=\\angle CBM=\\dfrac{\\angle B}{2}=${deg(Bd / 2)}$ (вписанные углы, опирающиеся на дугу $CM$). Значит, $\\angle BAM=${deg(Ad)}+${deg(Bd / 2)}=${deg(phi)}$.`,
    `Хорда $CN$ стягивает вписанный угол $CBN=\\angle CBA+\\angle ABN$, где $\\angle ABN=\\angle ACN$ (опираются на дугу $AN$), а из прямоугольного треугольника $ACC_1$: $\\angle ACN=\\angle ACC_1=90^\\circ-\\angle A=${deg(90 - Ad)}$. Значит, $\\angle CBN=${deg(Bd)}+${deg(90 - Ad)}=${deg(phi)}$.`,
    "Хорды $BM$ и $CN$ стягивают равные вписанные углы, поэтому $BM=CN$.",
    `б) В треугольнике $BDN$: $\\angle NBD=\\angle NBC=${deg(phi)}$ (пункт а), а $\\angle BND=\\angle BNM=\\angle BAM=${deg(phi)}$ (вписанные углы, опирающиеся на дугу $BM$). Треугольник $BDN$ равнобедренный, $\\angle BDN=180^\\circ-2\\cdot${deg(phi)}=${deg(180 - 2 * phi)}$.`,
    `Высота $BH$ опущена на сторону $DN$: $DH=BH\\operatorname{ctg}\\angle D$, $HN=BH\\operatorname{ctg}\\angle N$ (точка $H$ лежит на отрезке $DN$, так как оба угла острые), поэтому $DN=BH(\\operatorname{ctg}${deg(180 - 2 * phi)}+\\operatorname{ctg}${deg(phi)})=BH\\cdot\\dfrac{\\sin(${deg(180 - 2 * phi)}+${deg(phi)})}{\\sin${deg(180 - 2 * phi)}\\sin${deg(phi)}}=\\dfrac{BH}{\\sin${deg(2 * phi)}}=\\dfrac{${hB}}{${sin2.replace("dfrac", "frac")}}=${DNt}$.`,
    `$S_{BDN}=\\dfrac12\\cdot DN\\cdot BH=\\dfrac12\\cdot${DNt}\\cdot${hB}=${ans}$.`];
  // построение на единичной окружности: центральные углы 2A, 2B, 2C
  // на единичной окружности: дуга BC (не содержащая A) равна 2A, дуга CA равна 2B
  const O = [0, 0]; const Bp = polar(1, -90 - Ad), Cp = polar(1, -90 + Ad), Aq = polar(1, -90 + Ad + 2 * Bd); const I = incenter(Aq, Bp, Cp); const Mm = second(Bp, S(I, Bp), O, 1); const C1 = foot(Cp, Aq, Bp); const N = second(Cp, S(C1, Cp), O, 1); const Dp = ll(Bp, S(Cp, Bp), Mm, S(N, Mm)); const Hh = foot(Bp, Dp, N);
  const sc = hB / dist(Bp, Hh); const calc = area(Bp, Dp, N) * sc * sc;
  return mk(text, `$${ans}$`, steps, F({ A: Aq, B: Bp, C: Cp, M: Mm, N, D: Dp, H: Hh, C1, O }, { polys: [["A", "B", "C"]], segs: [["B", "M"], ["C", "N"], ["M", "D"], ["N", "D"], ["B", "D"], ["B", "H"]], circles: [{ c: "O", r: 1 }], hide: ["O"], angles: [rt("C1", "C", "B"), rt("H", "B", "N")] }), { val, calc, extra: [near(angle(Cp, Aq, Bp), Ad), near(angle(Aq, Bp, Cp), Bd), near(dist(Bp, Mm), dist(Cp, N))] });
});
