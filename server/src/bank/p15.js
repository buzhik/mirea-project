// ЕГЭ-2027 №15 — стереометрия (доказательство + вычисление) с чертежами.
// Конфигурации повторяют практикум «Школы Пифагора» (задание №14 старой нумерации); у каждой — свои числа,
// подобранные так, чтобы ответ был «красивым». Чертежи — в формате {type:"space"} приложения.
// К каждому заданию прикладывается независимая координатная проверка ответа (_chk), которую гоняет check_p15.mjs.
import { int, pick, gcd, frac, task, fix } from "./util.js";

const sqrt = Math.sqrt;
/** c·√r / d в красивом виде (радикал упрощается, дробь сокращается) */
function sqf(c, r, d = 1) { let s = c, q = d, rr = r; for (let p = 2; p * p <= rr; p++) while (rr % (p * p) === 0) { rr /= p * p; s *= p; }
  const g = gcd(s, q); s /= g; q /= g; const num = rr === 1 ? String(s) : (s === 1 ? "" : s) + `\\sqrt{${rr}}`; return q === 1 ? num : `\\dfrac{${num}}{${q}}`; }
const sq = (n) => sqf(1, n);
const dec = (x) => String(fix(x)).replace(".", "{,}");
const mk = (text, ans, steps, fig, chk) => { const tk = task(15, text, ans, steps, fig); tk._chk = chk; return tk; };
// векторная алгебра для проверок
const sub = (u, v) => u.map((x, i) => x - v[i]), add = (u, v) => u.map((x, i) => x + v[i]), mul = (u, k) => u.map((x) => x * k);
const dot = (u, v) => u.reduce((s, x, i) => s + x * v[i], 0), cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const len = (u) => sqrt(dot(u, u)); const distPP = (p, a, b, c) => Math.abs(dot(sub(p, a), cross(sub(b, a), sub(c, a)))) / len(cross(sub(b, a), sub(c, a))); // точка — плоскость
const distLL = (p1, d1, p2, d2) => Math.abs(dot(sub(p2, p1), cross(d1, d2))) / len(cross(d1, d2)); // скрещивающиеся прямые
const vol = (a, b, c, d) => Math.abs(dot(sub(b, a), cross(sub(c, a), sub(d, a)))) / 6;
export const F = { // чертежи
  cube(extra = {}) { const P = { A: [0, 0, 0], B: [5, 0, 0], C: [5, 5, 0], D: [0, 5, 0], A1: [0, 0, 5], B1: [5, 0, 5], C1: [5, 5, 5], D1: [0, 5, 5], ...(extra.pts || {}) };
    return { type: "space", pts3: P, segs: [["A", "B"], ["B", "C"], ["A", "A1"], ["B", "B1"], ["C", "C1"], ["A1", "B1"], ["B1", "C1"], ["C1", "D1"], ["D1", "A1"], ...(extra.segs || [])], dashed: [["A", "D"], ["D", "C"], ["D", "D1"], ...(extra.dashed || [])], hide: extra.hide || [] }; },
  box(x, y, z, extra = {}) { const k = 5 / Math.max(x, y, z); const [a, b, c] = [x * k, y * k, z * k].map((v) => fix(Math.max(v, 1.8)));
    const P = { A: [0, 0, 0], B: [a, 0, 0], C: [a, b, 0], D: [0, b, 0], A1: [0, 0, c], B1: [a, 0, c], C1: [a, b, c], D1: [0, b, c], ...(extra.pts ? extra.pts(a, b, c) : {}) };
    return { type: "space", pts3: P, segs: [["A", "B"], ["B", "C"], ["A", "A1"], ["B", "B1"], ["C", "C1"], ["A1", "B1"], ["B1", "C1"], ["C1", "D1"], ["D1", "A1"], ...(extra.segs || [])], dashed: [["A", "D"], ["D", "C"], ["D", "D1"], ...(extra.dashed || [])], hide: extra.hide || [] }; },
  prism3(h = 5, extra = {}) { const P = { A: [0, 0, 0], B: [6, 0, 0], C: [3, 5.2, 0], A1: [0, 0, h], B1: [6, 0, h], C1: [3, 5.2, h], ...(extra.pts ? extra.pts(h) : {}) };
    return { type: "space", pts3: P, segs: [["A", "B"], ["B", "C"], ["A", "A1"], ["B", "B1"], ["C", "C1"], ["A1", "B1"], ["B1", "C1"], ["C1", "A1"], ...(extra.segs || [])], dashed: [["A", "C"], ...(extra.dashed || [])], hide: extra.hide || [] }; },
  prismR(h = 5, extra = {}) { const P = { C: [0, 0, 0], A: [5.5, 0, 0], B: [0, 4.5, 0], C1: [0, 0, h], A1: [5.5, 0, h], B1: [0, 4.5, h], ...(extra.pts ? extra.pts(h) : {}) };
    return { type: "space", pts3: P, segs: [["C", "A"], ["A", "A1"], ["C", "C1"], ["C1", "A1"], ["A1", "B1"], ["C1", "B1"], ["B", "B1"], ["A", "B"], ...(extra.segs || [])], dashed: [["C", "B"], ...(extra.dashed || [])], hide: extra.hide || [] }; },
  pyr4(h = 5.5, extra = {}) { const P = { A: [0, 0, 0], B: [5, 0, 0], C: [5, 5, 0], D: [0, 5, 0], O: [2.5, 2.5, 0], S: [2.5, 2.5, h], ...(extra.pts ? extra.pts(h) : {}) };
    return { type: "space", pts3: P, segs: [["A", "B"], ["B", "C"], ["S", "A"], ["S", "B"], ["S", "C"], ...(extra.segs || [])], dashed: [["A", "D"], ["D", "C"], ["S", "D"], ["S", "O"], ...(extra.dashed || [])], hide: extra.hide || [] }; },
  pyr3(h = 5.5, extra = {}) { const P = { A: [0, 0, 0], B: [6, 0, 0], C: [3, 5.2, 0], O: [3, 1.73, 0], S: [3, 1.73, h], ...(extra.pts ? extra.pts(h) : {}) };
    return { type: "space", pts3: P, segs: [["A", "B"], ["B", "C"], ["S", "A"], ["S", "B"], ["S", "C"], ...(extra.segs || [])], dashed: [["A", "C"], ["S", "O"], ...(extra.dashed || [])], hide: extra.hide || [] }; },
  tetra(P, extra = {}) { return { type: "space", pts3: P, segs: [["A", "B"], ["B", "C"], ["S", "A"], ["S", "B"], ["S", "C"], ...(extra.segs || [])], dashed: [["A", "C"], ...(extra.dashed || [])], hide: extra.hide || [] }; },
};

export const P15 = [];

// 1. Куб, M и N — середины AB и AD: B1N ⊥ CM; расстояние между прямыми
P15.push(() => {
  const a = pick([2, 4, 6, 8, 10, 12]); const give = pick([0, 1]); const b1n = frac(3 * a, 2); const ans = sqf(a, 5, 5);
  const text = `В кубе $ABCDA_1B_1C_1D_1$ отмечены середины $M$ и $N$ отрезков $AB$ и $AD$ соответственно.\nа) Докажите, что прямые $B_1N$ и $CM$ перпендикулярны.\nб) Найдите расстояние между этими прямыми, если ${give ? `$B_1N=${b1n}$` : `ребро куба равно $${a}$`}.`;
  const steps = ["а) Пусть ребро куба равно $a$. Прямая $BN$ — проекция прямой $B_1N$ на плоскость основания. В квадрате $ABCD$ прямоугольные треугольники $ABN$ и $BCM$ равны по двум катетам ($AB=BC$, $AN=BM=\\dfrac a2$), поэтому $\\angle ABN=\\angle BCM$, и $\\angle BCM+\\angle CBN=\\angle ABN+\\angle CBN=90^\\circ$, то есть $BN\\perp CM$.",
    "По теореме о трёх перпендикулярах наклонная $B_1N$ перпендикулярна $CM$, так как её проекция $BN\\perp CM$.",
    `б) ${give ? `Из прямоугольного треугольника $B_1BN$: $BN=\\sqrt{a^2+\\dfrac{a^2}{4}}=\\dfrac{a\\sqrt5}{2}$, $B_1N=\\sqrt{a^2+\\dfrac{5a^2}{4}}=\\dfrac{3a}{2}=${b1n}$, откуда $a=${a}$.` : `При $a=${a}$: $BN=\\dfrac{a\\sqrt5}{2}$, $B_1N=\\sqrt{a^2+BN^2}=\\dfrac{3a}{2}$.`}`,
    "$CM\\perp BN$ и $CM\\perp BB_1$, поэтому $CM\\perp(BB_1N)$. Пусть $P=BN\\cap CM$, $PH$ — перпендикуляр из $P$ на $B_1N$ в плоскости $BB_1N$. Тогда $PH\\perp B_1N$ и $PH\\perp CM$ (как прямая плоскости, перпендикулярной $CM$), то есть $PH$ — общий перпендикуляр прямых, и искомое расстояние равно $PH$.",
    "В прямоугольном треугольнике $BCM$ отрезок $BP$ — высота к гипотенузе: $BP=\\dfrac{BC\\cdot BM}{CM}=\\dfrac{a\\cdot\\frac a2}{\\frac{a\\sqrt5}{2}}=\\dfrac{a}{\\sqrt5}$, тогда $PN=BN-BP=\\dfrac{a\\sqrt5}{2}-\\dfrac{a}{\\sqrt5}=\\dfrac{3a}{2\\sqrt5}$.",
    `$PH=PN\\cdot\\sin\\angle BNB_1=PN\\cdot\\dfrac{BB_1}{B_1N}=\\dfrac{3a}{2\\sqrt5}\\cdot\\dfrac{a}{3a/2}=\\dfrac{a}{\\sqrt5}=\\dfrac{a\\sqrt5}{5}=${ans}$.`];
  const chk = distLL([a, 0, a], [-a, a / 2, -a], [a, a, 0], [-a / 2, -a, 0]);
  return mk(text, `$${ans}$`, steps, F.cube({ pts: { M: [2.5, 0, 0], N: [0, 2.5, 0], P: [3, 1, 0] }, segs: [["B1", "N"], ["C", "M"]], dashed: [["B", "N"]] }), { val: a * sqrt(5) / 5, calc: chk });
});

// 2. Куб, K на BB1, плоскость через K и C1 параллельно BD1: отношение A1P:PB1 и объём большей части
P15.push(() => {
  const [a, k] = pick([[7, 4], [5, 3], [6, 4], [8, 5], [9, 5], [10, 6], [11, 6], [12, 7], [9, 6], [4, 3]]);
  const p1 = 2 * k - a, p2 = a - k; const g = gcd(p1, p2); const r1 = p1 / g, r2 = p2 / g;
  const Vs = (a * a * (a - k) * (a - k)) / (6 * k); const Vb = a ** 3 - Vs; const PB1 = frac(a * (a - k), k), A1P = frac(a * (2 * k - a), k);
  const VsT = frac(a * a * (a - k) * (a - k), 6 * k), VbT = frac(6 * k * a ** 3 - a * a * (a - k) * (a - k), 6 * k);
  const text = `В кубе $ABCDA_1B_1C_1D_1$ все рёбра равны $${a}$. На его ребре $BB_1$ отмечена точка $K$ так, что $KB=${k}$. Через точки $K$ и $C_1$ проведена плоскость $\\alpha$, параллельная прямой $BD_1$.\nа) Докажите, что $A_1P:PB_1=${r1}:${r2}$, где $P$ — точка пересечения плоскости $\\alpha$ с ребром $A_1B_1$.\nб) Найдите объём большей из двух частей куба, на которые он делится плоскостью $\\alpha$.`;
  const steps = [`а) Проведём через точку $K$ прямую, параллельную $BD_1$; она лежит в плоскости $BB_1D_1D$ и в плоскости $\\alpha$ (так как $\\alpha\\parallel BD_1$ и $K\\in\\alpha$). Пусть $T$ — её точка пересечения с $B_1D_1$. Треугольники $B_1KT$ и $B_1BD_1$ подобны, поэтому $\\dfrac{B_1T}{B_1D_1}=\\dfrac{B_1K}{B_1B}=\\dfrac{${a - k}}{${a}}$ и $\\dfrac{B_1T}{TD_1}=\\dfrac{${a - k}}{${k}}$.`,
    `Плоскость $\\alpha$ содержит точки $C_1$ и $T$, значит, пересекает грань $A_1B_1C_1D_1$ по прямой $C_1T$, и $P=C_1T\\cap A_1B_1$. Треугольники $PB_1T$ и $C_1D_1T$ подобны ($PB_1\\parallel C_1D_1$): $\\dfrac{PB_1}{C_1D_1}=\\dfrac{B_1T}{TD_1}=\\dfrac{${a - k}}{${k}}$, откуда $PB_1=${PB1}$, $A_1P=${a}-${PB1}=${A1P}$.`,
    `$A_1P:PB_1=${a * (2 * k - a)}:${a * (a - k)}=${r1}:${r2}$, что и требовалось.`,
    `б) Плоскость $\\alpha$ отсекает от куба треугольную пирамиду $B_1PKC_1$ с прямым трёхгранным углом при вершине $B_1$ (других рёбер куба она не пересекает: прямая $C_1T$ выходит из верхней грани через точку $P$, прямая $KT$ — через точку $K$).`,
    `$V_{B_1PKC_1}=\\dfrac16\\cdot B_1P\\cdot B_1K\\cdot B_1C_1=\\dfrac16\\cdot${PB1}\\cdot${a - k}\\cdot${a}=${VsT}$.`,
    `Объём куба $${a}^3=${a ** 3}$; объём большей части равен $${a ** 3}-${VsT}=${VbT}$.`];
  // проверка: плоскость через K, C1 параллельно BD1; пересечение с A1B1; объём тетраэдра
  const K = [a, 0, k], C1 = [a, a, a], dir = [-a, a, a]; const n = cross(sub(C1, K), dir); const t = -dot(n, sub([0, 0, a], K)) / dot(n, [a, 0, 0]); const P = [a * t, 0, a];
  const chk = a ** 3 - vol([a, 0, a], P, K, C1);
  const kz = (5 * k) / a, px = (5 * (2 * k - a)) / a;
  return mk(text, `$${VbT}$`, steps, F.cube({ pts: { K: [5, 0, fix(kz)], P: [fix(px), 0, 5], T: [fix(5 * (a - k) / a), fix(5 * (a - k) / a), 5] }, segs: [["P", "K"], ["K", "C1"], ["P", "C1"]], dashed: [["B", "D1"], ["K", "T"], ["B1", "D1"], ["C1", "T"]] }), { val: Vb, calc: chk, extra: [A1P, frac(a * t, 1) ] });
});

// 3. Куб, K, L, M — центры граней ABCD, AA1D1D, CC1D1D: B1KLM — правильная пирамида; объём a³/12
P15.push(() => {
  const a = pick([2, 3, 4, 6, 8, 12]); const V = frac(a ** 3, 12);
  const text = `Ребро куба $ABCDA_1B_1C_1D_1$ равно $${a}$. Точки $K$, $L$ и $M$ — центры граней $ABCD$, $AA_1D_1D$ и $CC_1D_1D$ соответственно.\nа) Докажите, что $B_1KLM$ — правильная пирамида.\nб) Найдите объём $B_1KLM$.`;
  const steps = ["а) $K$, $L$, $M$ — середины отрезков $DB$, $DA_1$, $DC_1$ соответственно, поэтому треугольник $KLM$ получается из треугольника $BA_1C_1$ гомотетией с центром $D$ и коэффициентом $\\dfrac12$. Треугольник $BA_1C_1$ правильный (его стороны — диагонали граней куба), значит, и треугольник $KLM$ правильный.",
    "$B_1K^2=B_1B^2+BK^2=a^2+\\dfrac{a^2}{2}$, $B_1L^2=B_1A_1^2+A_1L^2=a^2+\\dfrac{a^2}{2}$, $B_1M^2=B_1C_1^2+C_1M^2=a^2+\\dfrac{a^2}{2}$ ($BK$, $A_1L$, $C_1M$ — половины диагоналей граней). Боковые рёбра равны, основание — правильный треугольник, значит, $B_1KLM$ — правильная пирамида.",
    "б) Диагональ $B_1D$ перпендикулярна плоскости $BA_1C_1$: $BC_1\\perp B_1C$ (диагонали квадрата) и $BC_1\\perp A_1B_1$ (ребро перпендикулярно грани $BB_1C_1C$), значит, $BC_1\\perp(A_1B_1CD)$ и $BC_1\\perp B_1D$; точно так же $A_1B\\perp B_1D$. Плоскость $KLM$ параллельна плоскости $BA_1C_1$, поэтому $B_1D\\perp(KLM)$, и высота пирамиды лежит на диагонали $B_1D$.",
    "Плоскость $BA_1C_1$ отсекает от диагонали $B_1D=a\\sqrt3$ треть, считая от $B_1$ (пирамида $B_1BA_1C_1$ правильная с рёбрами $a$ и основанием со стороной $a\\sqrt2$, её высота $\\dfrac{a\\sqrt3}{3}$), поэтому $d(D,BA_1C_1)=\\dfrac{2a\\sqrt3}{3}$. При гомотетии с центром $D$ и коэффициентом $\\dfrac12$ расстояние уменьшается вдвое: $d(D,KLM)=\\dfrac{a\\sqrt3}{3}$, и высота пирамиды $h=B_1D-d(D,KLM)=a\\sqrt3-\\dfrac{a\\sqrt3}{3}=\\dfrac{2a\\sqrt3}{3}$.",
    "Сторона треугольника $KLM$ равна половине диагонали грани: $\\dfrac{a\\sqrt2}{2}$, $S_{KLM}=\\dfrac{\\sqrt3}{4}\\cdot\\dfrac{a^2}{2}=\\dfrac{a^2\\sqrt3}{8}$.",
    `$V=\\dfrac13\\cdot\\dfrac{a^2\\sqrt3}{8}\\cdot\\dfrac{2a\\sqrt3}{3}=\\dfrac{a^3}{12}$; при $a=${a}$: $V=${V}$.`];
  const chk = vol([a, 0, a], [a / 2, a / 2, 0], [0, a / 2, a / 2], [a / 2, a, a / 2]);
  return mk(text, `$${V}$`, steps, F.cube({ pts: { K: [2.5, 2.5, 0], L: [0, 2.5, 2.5], M: [2.5, 5, 2.5] }, segs: [["B1", "K"], ["B1", "L"], ["B1", "M"], ["L", "M"]], dashed: [["K", "L"], ["K", "M"], ["B1", "D"]] }), { val: a ** 3 / 12, calc: chk });
});

// 4. Куб, P на CD, Q на BB1, плоскость APQ пересекает CC1 в середине; расстояние от C до плоскости
P15.push(() => {
  const [a, p, q] = pick([[12, 4, 3], [12, 3, 4], [24, 8, 6], [24, 6, 8], [30, 12, 5], [30, 5, 12], [36, 12, 9], [36, 9, 12]]);
  const text = `На рёбрах $CD$ и $BB_1$ куба $ABCDA_1B_1C_1D_1$ с ребром $${a}$ отмечены точки $P$ и $Q$ соответственно, причём $DP=${p}$, а $B_1Q=${q}$. Плоскость $APQ$ пересекает ребро $CC_1$ в точке $M$.\nа) Докажите, что точка $M$ является серединой ребра $CC_1$.\nб) Найдите расстояние от точки $C$ до плоскости $APQ$.`;
  // геометрия: прямая AP и прямая BC пересекаются в точке T (продолжение BC за C): CT = ? треугольники ADP и TCP: CT/AD = CP/DP → CT = a(a−p)/p
  const CT = frac(a * (a - p), p); const BT = frac(a * a, p); // BT = a + CT = a²/p
  // M на CC1: в плоскости BB1T прямая QT пересекает CC1: CM/BQ = CT/BT = (a−p)/a → CM = (a−q)(a−p)/a = a/2
  const BQ = a - q; const AP2 = p * p + a * a; const APt = sq(AP2);
  const BH = sqf(a * a, AP2, AP2); // a²/√(p²+a²) = a²√(p²+a²)/(p²+a²)
  const CFt = sqf(a * (a - p), AP2, AP2);
  const tan2 = ((a - q) * (a - q) * AP2) / (a ** 4); // tan²φ = (a−q)²(p²+a²)/a⁴
  const sin2n = (a - q) * (a - q) * AP2, sin2d = (a - q) * (a - q) * AP2 + a ** 4; // sin²φ = tan²/(1+tan²)
  const dC = (a * (a - p) / sqrt(AP2)) * sqrt(sin2n / sin2d);
  // красивая запись: d = a(a−p)(a−q)/sqrt((a−q)²(p²+a²) + a⁴)
  const den = (a - q) * (a - q) * AP2 + a ** 4; const ansT = sqf(a * (a - p) * (a - q), den, den);
  const text2 = [`а) Прямые $AP$ и $BC$ лежат в плоскости основания и пересекаются в точке $T$ (на продолжении $BC$ за $C$). Из подобия треугольников $ADP$ и $TCP$: $\\dfrac{CT}{AD}=\\dfrac{CP}{DP}=${frac(a - p, p)}$, $CT=${CT}$, $BT=BC+CT=${BT}$.`,
    `Точка $T$ лежит в плоскости $APQ$, поэтому плоскость пересекает грань $BB_1C_1C$ по прямой $QT$, и $M=QT\\cap CC_1$. Из подобия треугольников $TCM$ и $TBQ$: $\\dfrac{CM}{BQ}=\\dfrac{CT}{BT}=${frac(a - p, a)}$, $CM=${BQ}\\cdot${frac(a - p, a)}=${frac(BQ * (a - p), a)}=\\dfrac{${a}}{2}$, то есть $M$ — середина $CC_1$.`,
    `б) Пусть $BH\\perp AP$ ($H\\in AP$). По теореме о трёх перпендикулярах $QH\\perp AP$, поэтому $\\angle QHB=\\varphi$ — линейный угол двугранного угла между плоскостью $APQ$ и плоскостью основания. $AP=\\sqrt{${p}^2+${a}^2}=${APt}$, $BH=\\dfrac{AB\\cdot AD}{AP}$ (из площади треугольника $ABP$: $\\dfrac12AB\\cdot AD=\\dfrac12AP\\cdot BH$) $=\\dfrac{${a * a}}{${APt}}$.`,
    `$\\operatorname{tg}\\varphi=\\dfrac{BQ}{BH}=\\dfrac{${BQ}\\cdot${APt}}{${a * a}}$, $\\operatorname{tg}^2\\varphi=${frac(sin2n, a ** 4)}$, $\\sin^2\\varphi=\\dfrac{\\operatorname{tg}^2\\varphi}{1+\\operatorname{tg}^2\\varphi}=${frac(sin2n, sin2d)}$.`,
    `Расстояние от $C$ до прямой $AP$: $CF=\\dfrac{2S_{ACP}}{AP}=\\dfrac{CP\\cdot AD}{AP}=\\dfrac{${(a - p) * a}}{${APt}}$. Точка $C$ лежит в плоскости основания, поэтому расстояние от $C$ до плоскости $APQ$ равно $CF\\sin\\varphi=\\dfrac{${(a - p) * a}}{${APt}}\\cdot\\sqrt{${frac(sin2n, sin2d)}}=${ansT}$.`];
  const n = cross([p, a, 0], [a, 0, a - q]); const chk = Math.abs(dot(n, [a, a, 0])) / len(n);
  const s = 5 / a;
  return mk(text, `$${ansT}$`, text2, F.cube({ pts: { P: [fix(p * s), 5, 0], Q: [5, 0, fix((a - q) * s)], M: [5, 5, 2.5] }, segs: [["A", "P"], ["P", "M"], ["M", "Q"], ["A", "Q"]], dashed: [] }), { val: dC, calc: chk });
});

// 5. Правильная треугольная призма, все рёбра a, M — середина AA1: MB ⊥ B1C; расстояние между ними
P15.push(() => {
  const a = pick([2, 4, 6, 8, 10]); const ans = sqf(a, 30, 10);
  const text = `В правильной треугольной призме $ABCA_1B_1C_1$ все рёбра равны $${a}$. Точка $M$ — середина ребра $AA_1$.\nа) Докажите, что прямые $MB$ и $B_1C$ перпендикулярны.\nб) Найдите расстояние между прямыми $MB$ и $B_1C$.`;
  const steps = ["а) Введём векторы $\\vec a=\\overrightarrow{AB}$, $\\vec b=\\overrightarrow{AC}$, $\\vec c=\\overrightarrow{AA_1}$: $|\\vec a|=|\\vec b|=|\\vec c|=a$, $\\vec a\\cdot\\vec b=a^2\\cos60^\\circ=\\dfrac{a^2}{2}$, $\\vec a\\cdot\\vec c=\\vec b\\cdot\\vec c=0$.",
    "$\\overrightarrow{MB}=\\vec a-\\dfrac12\\vec c$, $\\overrightarrow{B_1C}=\\vec b-\\vec a-\\vec c$. Скалярное произведение: $\\left(\\vec a-\\dfrac12\\vec c\\right)(\\vec b-\\vec a-\\vec c)=\\vec a\\vec b-a^2-0-0+\\dfrac12a^2+0=\\dfrac{a^2}{2}-a^2+\\dfrac{a^2}{2}=0$. Значит, $MB\\perp B_1C$.",
    "б) Для тетраэдра $MBB_1C$ с перпендикулярными скрещивающимися рёбрами $MB$ и $B_1C$: $V=\\dfrac16\\cdot MB\\cdot B_1C\\cdot d$, где $d$ — расстояние между прямыми (формула объёма через скрещивающиеся рёбра и угол между ними, равный $90^\\circ$).",
    `С другой стороны, $V_{MBB_1C}=\\dfrac13S_{BB_1C}\\cdot d(M,BB_1C_1C)=\\dfrac13\\cdot\\dfrac{a^2}{2}\\cdot\\dfrac{a\\sqrt3}{2}=\\dfrac{a^3\\sqrt3}{12}$ (расстояние от $M$ до грани $BB_1C_1C$ равно расстоянию от $A$ до прямой $BC$, то есть высоте правильного треугольника).`,
    `$MB=\\sqrt{a^2+\\dfrac{a^2}{4}}=\\dfrac{a\\sqrt5}{2}$, $B_1C=a\\sqrt2$. Тогда $d=\\dfrac{6V}{MB\\cdot B_1C}=\\dfrac{6\\cdot\\frac{a^3\\sqrt3}{12}}{\\frac{a\\sqrt5}{2}\\cdot a\\sqrt2}=\\dfrac{a\\sqrt3}{\\sqrt{10}}=\\dfrac{a\\sqrt{30}}{10}=${ans}$.`];
  const A = [0, 0, 0], B = [a, 0, 0], C = [a / 2, a * sqrt(3) / 2, 0], M = [0, 0, a / 2], B1 = [a, 0, a];
  const chk = distLL(M, sub(B, M), B1, sub(C, B1));
  return mk(text, `$${ans}$`, steps, F.prism3(5, { pts: () => ({ M: [0, 0, 2.5] }), segs: [["M", "B"], ["B1", "C"]] }), { val: a * sqrt(30) / 10, calc: chk });
});

// 6. Правильная призма, все рёбра a; M на AA1, N на CC1, AM + CN = a/2: плоскость MNB1 делит призму пополам; объём MNBB1
P15.push(() => {
  const a = pick([4, 6, 8, 10, 12]); let m, n; do { m = int(1, a / 2 - 1); n = a / 2 - m; } while (n < 1); const V = sqf(a ** 3, 3, 12);
  const text = `В правильной треугольной призме $ABCA_1B_1C_1$ все рёбра равны $${a}$. На рёбрах $AA_1$ и $CC_1$ отмечены точки $M$ и $N$ соответственно, причём $AM=${m}$, $CN=${n}$.\nа) Докажите, что плоскость $MNB_1$ разбивает призму на два многогранника, объёмы которых равны.\nб) Найдите объём тетраэдра $MNBB_1$.`;
  const steps = [`а) Плоскость $MNB_1$ пересекает боковые рёбра в точках $M$, $B_1$ и $N$ и делит призму на многогранники $ABCMB_1N$ и $A_1B_1C_1MN$ (второй содержит верхнее основание). Разрежем первый из них плоскостью $B_1AC$ на пирамиду $B_1ABC$ и пирамиду $B_1ACNM$ с основанием-трапецией $ACNM$, лежащей в грани $ACC_1A_1$.`,
    `$V_{B_1ABC}=\\dfrac13S_{ABC}\\cdot BB_1=\\dfrac13\\cdot\\dfrac{a^2\\sqrt3}{4}\\cdot a=\\dfrac{a^3\\sqrt3}{12}$. Трапеция $ACNM$ имеет основания $AM=${m}$, $CN=${n}$ и высоту $AC=a$: $S_{ACNM}=\\dfrac{${m}+${n}}{2}\\cdot a=\\dfrac{a}{4}\\cdot a=\\dfrac{a^2}{4}$; расстояние от $B_1$ до грани $ACC_1A_1$ равно расстоянию от $B$ до прямой $AC$, то есть $\\dfrac{a\\sqrt3}{2}$. $V_{B_1ACNM}=\\dfrac13\\cdot\\dfrac{a^2}{4}\\cdot\\dfrac{a\\sqrt3}{2}=\\dfrac{a^3\\sqrt3}{24}$.`,
    `$V_{ABCMB_1N}=\\dfrac{a^3\\sqrt3}{12}+\\dfrac{a^3\\sqrt3}{24}=\\dfrac{a^3\\sqrt3}{8}$, а объём призмы $S_{ABC}\\cdot a=\\dfrac{a^3\\sqrt3}{4}$. Значит, объёмы двух частей равны $\\dfrac{a^3\\sqrt3}{8}$ каждый.`,
    `б) Основание $BB_1N$ тетраэдра лежит в грани $BB_1C_1C$: $S_{BB_1N}=\\dfrac12BB_1\\cdot BC=\\dfrac{a^2}{2}$ (расстояние от $N$ до $BB_1$ равно $BC=a$). Высота — расстояние от $M$ до плоскости $BB_1C_1C$, равное расстоянию от $A$ до прямой $BC$: $\\dfrac{a\\sqrt3}{2}$.`,
    `$V_{MNBB_1}=\\dfrac13\\cdot\\dfrac{a^2}{2}\\cdot\\dfrac{a\\sqrt3}{2}=\\dfrac{a^3\\sqrt3}{12}=${V}$.`];
  const A = [0, 0, 0], B = [a, 0, 0], C = [a / 2, a * sqrt(3) / 2, 0]; const M = [0, 0, m], N = add(C, [0, 0, n]), B1 = [a, 0, a];
  const chk = vol(M, N, B, B1);
  const hm = (5 * m) / a, hn = (5 * n) / a;
  return mk(text, `$${V}$`, steps, F.prism3(5, { pts: () => ({ M: [0, 0, fix(hm)], N: [3, 5.2, fix(hn)] }), segs: [["M", "B1"], ["N", "B1"], ["M", "N"], ["M", "B"], ["N", "B"]] }), { val: a ** 3 * sqrt(3) / 12, calc: chk });
});

// 7. Прямая призма с прямоугольным треугольником в основании: диагонали граней; BA1C1 прямоугольный; объём AA1C1B
P15.push(() => {
  const [bc, ac, ab, d1, d2] = pick([[5, 12, 13, 15, 9], [6, 8, 10, 17, 15], [8, 15, 17, 25, 20], [9, 12, 15, 20, 16], [5, 12, 13, 37, 35]]);
  const h2 = d1 * d1 - ab * ab; const hT = sq(h2); const V = sqf(bc * ac, h2, 6);
  const text = `Основанием прямой треугольной призмы $ABCA_1B_1C_1$ является прямоугольный треугольник $ABC$ с прямым углом $C$. Диагонали боковых граней $AA_1B_1B$ и $BB_1C_1C$ равны $${d1}$ и $${d2}$ соответственно, $AB=${ab}$.\nа) Докажите, что треугольник $BA_1C_1$ прямоугольный.\nб) Найдите объём пирамиды $AA_1C_1B$.`;
  const steps = ["а) $A_1C_1\\perp B_1C_1$ (угол $C_1$ верхнего основания прямой) и $A_1C_1\\perp CC_1$ (боковое ребро прямой призмы перпендикулярно основанию), поэтому $A_1C_1\\perp(BB_1C_1C)$ и $A_1C_1\\perp BC_1$. Значит, угол $A_1C_1B$ прямой, и треугольник $BA_1C_1$ прямоугольный.",
    `б) Из прямоугольного треугольника $ABA_1$: $AA_1^2=A_1B^2-AB^2=${d1 * d1}-${ab * ab}=${h2}$, $AA_1=${hT}$. Из треугольника $BCC_1$: $BC^2=BC_1^2-CC_1^2=${d2 * d2}-${h2}=${bc * bc}$, $BC=${bc}$; $AC=\\sqrt{AB^2-BC^2}=\\sqrt{${ab * ab}-${bc * bc}}=${ac}$.`,
    `Пирамида $AA_1C_1B$: основание $AA_1C_1$ лежит в грани $ACC_1A_1$, $S_{AA_1C_1}=\\dfrac12AA_1\\cdot A_1C_1=\\dfrac12\\cdot${hT}\\cdot${ac}$; высота — расстояние от $B$ до плоскости $ACC_1A_1$, равное $BC=${bc}$ (так как $BC\\perp AC$ и $BC\\perp CC_1$).`,
    `$V=\\dfrac13\\cdot\\dfrac12\\cdot${hT}\\cdot${ac}\\cdot${bc}=${V}$.`];
  const h = sqrt(h2); const chk = vol([ac, 0, 0], [ac, 0, h], [0, 0, h], [0, bc, 0]);
  return mk(text, `$${V}$`, steps, F.prismR(5, { segs: [["B", "C1"], ["B", "A1"], ["A", "C1"]] }), { val: bc * ac * h / 6, calc: chk });
});

// 8. Прямая призма, основание — равнобедренный треугольник; K — середина A1B1, M делит AC как 1:3: KM ⊥ AC; угол между KM и ABB1
P15.push(() => {
  const [s, c, h, t, sn, sd] = pick([[10, 6, 8, 3, 12, 25], [13, 5, 12, 8, 3, 13], [26, 10, 24, 9, 4, 13], [26, 10, 24, 5, 60, 169], [17, 8, 15, 10, 24, 85], [25, 7, 24, 9, 28, 125]]);
  const ac = 2 * c; const ans = `\\arcsin${frac(sn, sd)}`;
  const text = `В основании прямой треугольной призмы $ABCA_1B_1C_1$ лежит равнобедренный ($AB=BC$) треугольник $ABC$. Точка $K$ — середина ребра $A_1B_1$, а точка $M$ делит ребро $AC$ в отношении $AM:MC=1:3$.\nа) Докажите, что $KM\\perp AC$.\nб) Найдите угол между прямой $KM$ и плоскостью $ABB_1$, если $AB=${s}$, $AC=${ac}$ и $AA_1=${t}$.`;
  const steps = ["а) Пусть $K'$ — середина $AB$ (проекция точки $K$ на плоскость основания), $H$ — середина $AC$. В равнобедренном треугольнике медиана $BH$ является высотой: $BH\\perp AC$. Так как $AM=\\dfrac14AC=\\dfrac12AH$, точка $M$ — середина $AH$, и $K'M$ — средняя линия треугольника $ABH$: $K'M\\parallel BH$, значит, $K'M\\perp AC$.",
    "$K'M$ — проекция наклонной $KM$ на плоскость основания, и $K'M\\perp AC$; по теореме о трёх перпендикулярах $KM\\perp AC$.",
    `б) Угол между прямой $KM$ и плоскостью $ABB_1A_1$ — это угол $\\varphi$ между $KM$ и её проекцией на эту плоскость; $\\sin\\varphi=\\dfrac{d(M,ABB_1A_1)}{KM}$. Расстояние от $M$ до грани $ABB_1A_1$ равно расстоянию от $M$ до прямой $AB$ в плоскости основания: $MF=AM\\cdot\\sin\\angle BAC$.`,
    `$BH=\\sqrt{AB^2-AH^2}=\\sqrt{${s * s}-${c * c}}=${h}$, $\\sin\\angle BAC=\\dfrac{BH}{AB}=\\dfrac{${h}}{${s}}$, $AM=\\dfrac{${ac}}{4}=${frac(ac, 4)}$, $MF=${frac(ac, 4)}\\cdot\\dfrac{${h}}{${s}}=${frac(c * h, 2 * s)}$.`,
    `$K'M=\\dfrac12BH=${frac(h, 2)}$, $KM=\\sqrt{K'M^2+KK'^2}=\\sqrt{${frac(h * h, 4)}+${t * t}}=${frac(sqrt(h * h + 4 * t * t), 2)}$.`,
    `$\\sin\\varphi=\\dfrac{${frac(c * h, 2 * s)}}{${frac(sqrt(h * h + 4 * t * t), 2)}}=${frac(sn, sd)}$, $\\varphi=${ans}$.`];
  const A = [-c, 0, 0], B = [0, h, 0], Cc = [c, 0, 0]; const K = [-c / 2, h / 2, t], M = [-c / 2, 0, 0]; const nrm = cross(sub(B, A), [0, 0, 1]); const chk = Math.abs(dot(sub(K, M), nrm)) / (len(nrm) * len(sub(K, M)));
  return mk(text, `$${ans}$`, steps, { type: "space", pts3: { A: [0, 0, 0], C: [6, 0, 0], B: [3, 4.5, 0], A1: [0, 0, 4], C1: [6, 0, 4], B1: [3, 4.5, 4], K: [1.5, 2.25, 4], M: [1.5, 0, 0] }, segs: [["A", "C"], ["A", "A1"], ["C", "C1"], ["A1", "C1"], ["A1", "B1"], ["C1", "B1"], ["B", "B1"], ["C", "B"], ["K", "M"]], dashed: [["A", "B"]] }, { val: sn / sd, calc: chk });
});

// 9. Правильная треугольная пирамида, M, N — середины SA, SB; плоскость через MN ⊥ основанию делит медиану CE как 5:1; периметр сечения
P15.push(() => {
  const [a, b] = pick([[6, 4], [6, 6], [12, 8], [12, 10], [12, 12], [18, 12], [6, 8]]); const mp2 = b * b / 4 - a * a / 18; // MP²
  const mpT = sq(mp2 * 36).replace(/^(\d*)\\sqrt\{(\d+)\}$/, (m, c, r) => sqf(+c || 1, +r, 6)); // √(mp2) = √(36 mp2)/6
  const MP = sqf(1, mp2 * 36, 6); const per = `${frac(a, 2)}+${frac(5 * a, 6)}+2\\cdot${MP}`;
  const perT = `${frac(4 * a, 3)}+${sqf(2, mp2 * 36, 6)}`;
  const text = `В правильной треугольной пирамиде $SABC$ сторона основания $AB$ равна $${a}$, а боковое ребро $SA$ равно $${b}$. Точки $M$ и $N$ — середины рёбер $SA$ и $SB$ соответственно. Плоскость $\\alpha$ содержит прямую $MN$ и перпендикулярна плоскости основания пирамиды.\nа) Докажите, что плоскость $\\alpha$ делит медиану $CE$ основания в отношении $5:1$, считая от точки $C$.\nб) Найдите периметр многоугольника, являющегося сечением пирамиды $SABC$ плоскостью $\\alpha$.`;
  const steps = ["а) $MN$ — средняя линия треугольника $SAB$, $MN\\parallel AB$. Пусть $O$ — центр основания (основание высоты $SO$), $E$ — середина $AB$; $O$ лежит на медиане $CE$, $CO:OE=2:1$. Проекция точки $M$ на плоскость основания — середина $M'$ отрезка $AO$ (проекция середины отрезка $SA$ — середина проекции $AO$).",
    "Плоскость $\\alpha$ перпендикулярна основанию и содержит $MN\\parallel AB$, поэтому пересекает основание по прямой $\\ell$, проходящей через $M'$ параллельно $AB$. Пусть $T=\\ell\\cap CE$. Так как $M'T\\parallel AE$, $\\dfrac{ET}{EO}=\\dfrac{AM'}{AO}=\\dfrac12$ (теорема Фалеса в треугольнике $AOE$), то есть $ET=\\dfrac12EO=\\dfrac12\\cdot\\dfrac13CE=\\dfrac16CE$, и $CT:TE=5:1$.",
    `б) Прямая $\\ell$ пересекает $CA$ и $CB$ в точках $P$ и $Q$, причём $\\dfrac{CP}{CA}=\\dfrac{CT}{CE}=\\dfrac56$, $PQ=\\dfrac56AB=${frac(5 * a, 6)}$. Сечение — трапеция $MNQP$ с основаниями $MN=\\dfrac{AB}{2}=${frac(a, 2)}$ и $PQ=${frac(5 * a, 6)}$ и равными боковыми сторонами $MP=NQ$.`,
    `В треугольнике $SAC$: $AM=\\dfrac{${b}}{2}=${frac(b, 2)}$, $AP=\\dfrac16AC=${frac(a, 6)}$, $\\cos\\angle SAC=\\dfrac{AC/2}{SA}=\\dfrac{${a}}{2\\cdot${b}}=${frac(a, 2 * b)}$ (треугольник $SAC$ равнобедренный). По теореме косинусов $MP^2=AM^2+AP^2-2\\cdot AM\\cdot AP\\cos\\angle SAC=${frac(b * b, 4)}+${frac(a * a, 36)}-2\\cdot${frac(b, 2)}\\cdot${frac(a, 6)}\\cdot${frac(a, 2 * b)}=${frac(mp2 * 36, 36)}$, $MP=${MP}$.`,
    `Периметр сечения: $${per}=${perT}$.`];
  const R = a / sqrt(3), H = sqrt(b * b - R * R); const A = [-a / 2, -R / 2, 0], B = [a / 2, -R / 2, 0], Cc = [0, R, 0], S = [0, 0, H]; const M = mul(add(S, A), 0.5), N = mul(add(S, B), 0.5); const P = add(Cc, mul(sub(A, Cc), 5 / 6)), Q = add(Cc, mul(sub(B, Cc), 5 / 6));
  const chk = len(sub(M, N)) + len(sub(P, Q)) + len(sub(M, P)) + len(sub(N, Q));
  return mk(text, `$${perT}$`, steps, F.pyr3(5.5, { pts: () => ({ M: [1.5, 0.865, 2.75], N: [4.5, 0.865, 2.75], E: [3, 0, 0], P: [0.5, 0.87, 0], Q: [5.5, 0.87, 0], T: [3, 0.29, 0] }), segs: [["M", "N"], ["N", "Q"], ["M", "P"]], dashed: [["P", "Q"], ["C", "E"]], hide: ["O"] }), { val: 4 * a / 3 + 2 * sqrt(mp2), calc: chk });
});

// 10. Пирамида SABC, основание высоты — середина высоты CH: AC² − BC² = AS² − BS²; объём
P15.push(() => {
  const [w, ah, bh, so, scN] = pick([[6, 8, 17, 9, 90], [6, 8, 5, 4, 25], [8, 6, 10, 15, 241], [8, 15, 7, 6, 52], [12, 5, 16, 8, 100], [12, 9, 20, 9, 117], [6, 8, 3, 12, 153]]);
  const ab = ah + bh; const ac = sqrt(ah * ah + w * w), bc2 = bh * bh + w * w, sc2 = scN; const acT = sq(ah * ah + w * w), bcT = sq(bc2), scT = sq(sc2); const V = (ab * w * so) / 6;
  const text = `Дана треугольная пирамида $SABC$. Основание высоты $SO$ этой пирамиды является серединой отрезка $CH$ — высоты треугольника $ABC$.\nа) Докажите, что $AC^2-BC^2=AS^2-BS^2$.\nб) Найдите объём пирамиды $SABC$, если $AB=${ab}$, $AC=${acT}$, $BC=${bcT}$, $SC=${scT}$.`;
  const steps = ["а) $SO\\perp(ABC)$, поэтому $AS^2=AO^2+SO^2$ и $BS^2=BO^2+SO^2$, откуда $AS^2-BS^2=AO^2-BO^2$. Точка $O$ лежит на высоте $CH$, значит, $OH\\perp AB$: $AO^2=AH^2+OH^2$, $BO^2=BH^2+OH^2$ и $AO^2-BO^2=AH^2-BH^2$.",
    "Аналогично $AC^2=AH^2+CH^2$, $BC^2=BH^2+CH^2$, то есть $AC^2-BC^2=AH^2-BH^2$. Значит, $AC^2-BC^2=AS^2-BS^2$.",
    `б) Пусть $AH=x$, тогда $BH=${ab}-x$. $AC^2-AH^2=BC^2-BH^2$: $${ah * ah + w * w}-x^2=${bc2}-(${ab}-x)^2$, $${ah * ah + w * w}-x^2=${bc2}-${ab * ab}+${2 * ab}x-x^2$, $x=${ah}$. Тогда $CH^2=AC^2-AH^2=${ah * ah + w * w}-${ah * ah}=${w * w}$, $CH=${w}$, $CO=${frac(w, 2)}$.`,
    `$SO=\\sqrt{SC^2-CO^2}=\\sqrt{${sc2}-${frac(w * w, 4)}}=${so}$. $S_{ABC}=\\dfrac12AB\\cdot CH=\\dfrac12\\cdot${ab}\\cdot${w}=${(ab * w) / 2}$, $V=\\dfrac13\\cdot${(ab * w) / 2}\\cdot${so}=${dec(V)}$.`];
  const chk = vol([0, 0, 0], [ab, 0, 0], [ah, w, 0], [ah, w / 2, so]);
  if (Math.abs(so * so + w * w / 4 - sc2) > 1e-9) throw new Error("p15-10 данные");
  return mk(text, dec(V), steps, F.tetra({ A: [0, 0, 0], B: [7, 0, 0], C: [2.5, 4.5, 0], H: [2.5, 0, 0], O: [2.5, 2.25, 0], S: [2.5, 2.25, 5] }, { dashed: [["C", "H"], ["S", "O"]] }), { val: V, calc: chk });
});

// 11. PABC, PC — высота, PA ⊥ BC: ABC прямоугольный; объём
P15.push(() => {
  const [x, y, h, pb, cN, cD] = pick([[5, 12, 9, 15, 48, 65], [5, 12, 16, 20, 36, 65], [12, 5, 12, 13, 25, 169], [3, 4, 3, 5, 16, 25], [8, 15, 20, 25, 9, 17], [8, 15, 8, 17, 225, 289], [6, 8, 6, 10, 16, 25], [15, 8, 15, 17, 64, 289]]);
  const ab = sqrt(x * x + y * y); const V = (x * y * h) / 6; const pa2 = x * x + h * h;
  const text = `В треугольной пирамиде $PABC$ с основанием $ABC$ известно, что $AB=${ab}$, $PB=${pb}$, $\\cos\\angle PBA=${frac(cN, cD)}$. Основанием высоты этой пирамиды является точка $C$. Прямые $PA$ и $BC$ перпендикулярны.\nа) Докажите, что треугольник $ABC$ прямоугольный.\nб) Найдите объём пирамиды $PABC$.`;
  const steps = ["а) $PC\\perp(ABC)$, поэтому $CA$ — проекция наклонной $PA$ на плоскость основания. По теореме о трёх перпендикулярах, если $PA\\perp BC$, то и проекция $CA\\perp BC$. Значит, угол $ACB$ прямой.",
    `б) По теореме косинусов в треугольнике $PBA$: $PA^2=PB^2+AB^2-2\\cdot PB\\cdot AB\\cos\\angle PBA=${pb * pb}+${ab * ab}-2\\cdot${pb}\\cdot${ab}\\cdot${frac(cN, cD)}=${pa2}$.`,
    `Пусть $PC=h$, $AC=a$, $BC=b$. Тогда $a^2+b^2=${ab * ab}$, $a^2+h^2=PA^2=${pa2}$, $b^2+h^2=PB^2=${pb * pb}$. Складывая два последних и вычитая первое: $2h^2=${pa2}+${pb * pb}-${ab * ab}=${2 * h * h}$, $h=${h}$; $a^2=${pa2}-${h * h}=${x * x}$, $a=${x}$; $b^2=${pb * pb}-${h * h}=${y * y}$, $b=${y}$.`,
    `$V=\\dfrac13\\cdot\\dfrac12\\cdot AC\\cdot BC\\cdot PC=\\dfrac13\\cdot\\dfrac12\\cdot${x}\\cdot${y}\\cdot${h}=${V}$.`];
  const chk = vol([x, 0, 0], [0, y, 0], [0, 0, 0], [0, 0, h]); const cosChk = (pb * pb + ab * ab - pa2) / (2 * pb * ab);
  if (Math.abs(cosChk - cN / cD) > 1e-9) throw new Error("p15-11 данные");
  return mk(text, String(V), steps, { type: "space", pts3: { C: [0, 0, 0], A: [5.5, 0, 0], B: [0, 4.5, 0], P: [0, 0, 5] }, segs: [["C", "A"], ["A", "B"], ["P", "A"], ["P", "B"], ["P", "C"]], dashed: [["C", "B"]] }, { val: V, calc: chk });
});

// 12. Куб с диагональю d, P на луче A1C, A1P = 4d/3: PBDC1 — правильный тетраэдр; AP
P15.push(() => {
  const d = pick([3, 6, 9, 12, 15]); const ap = `${frac(d, 3)}\\sqrt{11}`.replace(/^1\\/, "\\"); const apT = sqf(d, 11, 3);
  const text = `Длина диагонали куба $ABCDA_1B_1C_1D_1$ равна $${d}$. На луче $A_1C$ отмечена точка $P$ так, что $A_1P=${frac(4 * d, 3)}$.\nа) Докажите, что $PBDC_1$ — правильный тетраэдр.\nб) Найдите длину отрезка $AP$.`;
  const steps = ["а) Треугольник $BDC_1$ правильный: его стороны — диагонали граней куба, равные $a\\sqrt2$, где $a$ — ребро. Диагональ $A_1C$ перпендикулярна плоскости $BDC_1$ (как в типовой задаче: $BD\\perp AC$ и $BD\\perp AA_1$, значит, $BD\\perp(ACC_1A_1)\\ni A_1C$; аналогично $BC_1\\perp A_1C$) и проходит через центр $Q$ треугольника $BDC_1$, причём $A_1Q=\\dfrac23A_1C$.",
    `$A_1C=${d}$, $A_1Q=${frac(2 * d, 3)}$, $A_1P=${frac(4 * d, 3)}=2A_1Q$, поэтому $Q$ — середина $A_1P$, и точка $P$ симметрична $A_1$ относительно плоскости $BDC_1$. Тетраэдр $A_1BDC_1$ правильный (все рёбра — диагонали граней), а $P$ — отражение его вершины $A_1$, значит, $PB=A_1B$, $PD=A_1D$, $PC_1=A_1C_1$, и $PBDC_1$ — тоже правильный тетраэдр.`,
    `б) Ребро куба $a=\\dfrac{${d}}{\\sqrt3}$. В треугольнике $AA_1P$: $AA_1=a$, $A_1P=${frac(4 * d, 3)}$, $\\cos\\angle AA_1P=\\cos\\angle AA_1C=\\dfrac{AA_1}{A_1C}=\\dfrac{a}{${d}}=\\dfrac{1}{\\sqrt3}$.`,
    `$AP^2=AA_1^2+A_1P^2-2\\cdot AA_1\\cdot A_1P\\cos\\angle AA_1P=\\dfrac{${d * d}}{3}+\\dfrac{${16 * d * d}}{9}-2\\cdot\\dfrac{${d}}{\\sqrt3}\\cdot\\dfrac{${4 * d}}{3}\\cdot\\dfrac{1}{\\sqrt3}=\\dfrac{${3 * d * d}+${16 * d * d}-${8 * d * d}}{9}=\\dfrac{${11 * d * d}}{9}$, $AP=${apT}$.`];
  const a = d / sqrt(3); const A1 = [0, 0, a], Cc = [a, a, 0]; const P = add(A1, mul(sub(Cc, A1), (4 * d / 3) / d)); const chk = len(P);
  void ap;
  return mk(text, `$${apT}$`, steps, F.cube({ pts: { P: [6.67, 6.67, -1.67] }, segs: [["P", "B"], ["P", "C1"]], dashed: [["A1", "C"], ["C", "P"], ["P", "D"], ["B", "D"], ["B", "C1"], ["D", "C1"], ["A", "P"]] }), { val: d * sqrt(11) / 3, calc: chk });
});

// 13. Прямая призма с ромбом в основании, AB = AA1: A1C ⊥ BD; объём
P15.push(() => {
  const [p, q] = pick([[2, 2], [3, 4], [6, 8], [9, 12], [5, 5], [2, 1]]); const s2n = p * p + q * q; // s² = (p²+q²)/5
  const ac2n = 4 * p * p - q * q; // AC² = (4p²−q²)/5
  const Vn = q * q * ac2n * s2n; // V² = (q²/4)·AC²·s² = q²(4p²−q²)(p²+q²)/100 → V = q·sqrt((4p²−q²)(p²+q²))/10
  const V = sqf(q, ac2n * s2n, 10);
  const text = `Основанием прямой четырёхугольной призмы $ABCDA_1B_1C_1D_1$ является ромб $ABCD$, $AB=AA_1$.\nа) Докажите, что прямые $A_1C$ и $BD$ перпендикулярны.\nб) Найдите объём призмы, если $A_1C=${p}$, $BD=${q}$.`;
  const steps = ["а) $BD\\perp AC$ (диагонали ромба) и $BD\\perp AA_1$ (боковое ребро прямой призмы перпендикулярно основанию), поэтому $BD\\perp(ACC_1A_1)$. Прямая $A_1C$ лежит в этой плоскости, значит, $BD\\perp A_1C$.",
    `б) Пусть $AB=AA_1=s$, $AC=x$. В ромбе $AC^2+BD^2=4AB^2$: $x^2+${q * q}=4s^2$. Из прямоугольного треугольника $A_1AC$: $A_1C^2=AC^2+AA_1^2$: $x^2+s^2=${p * p}$.`,
    `Вычитая, получаем $${q * q}-s^2=4s^2-${p * p}$, $s^2=${frac(s2n, 5)}$, $x^2=${p * p}-${frac(s2n, 5)}=${frac(ac2n, 5)}$.`,
    `$S_{ABCD}=\\dfrac12AC\\cdot BD=\\dfrac{${q}}{2}\\cdot\\sqrt{${frac(ac2n, 5)}}$, $V=S_{ABCD}\\cdot AA_1=\\dfrac{${q}}{2}\\cdot\\sqrt{${frac(ac2n, 5)}}\\cdot\\sqrt{${frac(s2n, 5)}}=\\dfrac{${q}}{2}\\cdot\\dfrac{\\sqrt{${ac2n * s2n}}}{5}=${V}$.`];
  const s = sqrt(s2n / 5), x = sqrt(ac2n / 5); const chk = (x * q / 2) * s;
  return mk(text, `$${V}$`, steps, { type: "space", pts3: { A: [0, 0, 0], B: [4, 0, 0], C: [6.4, 3.2, 0], D: [2.4, 3.2, 0], A1: [0, 0, 4], B1: [4, 0, 4], C1: [6.4, 3.2, 4], D1: [2.4, 3.2, 4] }, segs: [["A", "B"], ["B", "C"], ["A", "A1"], ["B", "B1"], ["C", "C1"], ["A1", "B1"], ["B1", "C1"], ["C1", "D1"], ["D1", "A1"], ["A1", "C"]], dashed: [["A", "D"], ["D", "C"], ["D", "D1"], ["B", "D"], ["A", "C"]] }, { val: q * sqrt(ac2n * s2n) / 10, calc: chk });
});

// 14. Правильная четырёхугольная пирамида, AB = SA, M — точка пересечения медиан SBC: AM = AD; SN для середины N отрезка AM
P15.push(() => {
  const a = pick([3, 6, 9, 12, 4, 8]); const ans = sqf(a, 15, 6);
  const text = `В правильной четырёхугольной пирамиде $SABCD$ сторона основания $AB$ равна боковому ребру $SA$. Медианы треугольника $SBC$ пересекаются в точке $M$.\nа) Докажите, что $AM=AD$.\nб) Точка $N$ — середина $AM$. Найдите $SN$, если $AD=${a}$.`;
  const steps = ["а) Пусть $AB=a$, $K$ — середина $BC$. Точка $M$ лежит на медиане $SK$ треугольника $SBC$, $SM:MK=2:1$. Грань $SBC$ — правильный треугольник, $SK=\\dfrac{a\\sqrt3}{2}$, $KM=\\dfrac13SK=\\dfrac{a\\sqrt3}{6}$. В прямоугольном треугольнике $ABK$: $AK=\\sqrt{a^2+\\dfrac{a^2}{4}}=\\dfrac{a\\sqrt5}{2}$.",
    "В треугольнике $SAK$: $\\cos\\angle SKA=\\dfrac{SK^2+AK^2-SA^2}{2\\cdot SK\\cdot AK}=\\dfrac{\\frac{3a^2}{4}+\\frac{5a^2}{4}-a^2}{2\\cdot\\frac{a\\sqrt3}{2}\\cdot\\frac{a\\sqrt5}{2}}=\\dfrac{a^2}{\\frac{a^2\\sqrt{15}}{2}}=\\dfrac{2}{\\sqrt{15}}$.",
    "По теореме косинусов в треугольнике $AKM$: $AM^2=AK^2+KM^2-2\\cdot AK\\cdot KM\\cos\\angle SKA=\\dfrac{5a^2}{4}+\\dfrac{a^2}{12}-2\\cdot\\dfrac{a\\sqrt5}{2}\\cdot\\dfrac{a\\sqrt3}{6}\\cdot\\dfrac{2}{\\sqrt{15}}=\\dfrac{5a^2}{4}+\\dfrac{a^2}{12}-\\dfrac{a^2}{3}=a^2$. Значит, $AM=a=AD$.",
    `б) В треугольнике $SAM$: $SA=a$, $AM=a$, $SM=\\dfrac23SK=\\dfrac{a\\sqrt3}{3}$. $SN$ — медиана: $SN^2=\\dfrac{2SA^2+2SM^2-AM^2}{4}=\\dfrac{2a^2+\\frac{2a^2}{3}-a^2}{4}=\\dfrac{5a^2}{12}$, $SN=\\dfrac{a\\sqrt{15}}{6}$; при $a=${a}$: $SN=${ans}$.`];
  const h = a / sqrt(2); const S = [0, 0, h], A = [-a / 2, -a / 2, 0], B = [a / 2, -a / 2, 0], Cc = [a / 2, a / 2, 0]; const M = mul(add(add(S, B), Cc), 1 / 3); const N = mul(add(A, M), 0.5); const chk = len(sub(S, N));
  return mk(text, `$${ans}$`, steps, F.pyr4(5.5, { pts: () => ({ M: [4.17, 2.5, 1.83], K: [5, 2.5, 0], N: [2.08, 1.25, 0.92] }), segs: [["A", "M"], ["S", "N"]], dashed: [["S", "K"]], hide: ["O"] }), { val: a * sqrt(15) / 6, calc: chk });
});

// 15. Правильная четырёхугольная пирамида, E на SO (SE:EO=2:1), F на SC (SF:FC=2:1): плоскость BEF делит SD пополам; площадь сечения
P15.push(() => {
  const [a, h, bk] = pick([[8, 14, 11], [8, 6, 9], [16, 28, 22], [16, 12, 18], [8, 34, 19], [4, 7, 5.5]]); const S = sqf(bk * 2 * a, 2, 6); // BK·a√2/3
  const SA = `\\dfrac{${a}\\sqrt2}{3}\\cdot${bk}`;
  const text = `Точка $E$ лежит на высоте $SO$, а точка $F$ — на боковом ребре $SC$ правильной четырёхугольной пирамиды $SABCD$, причём $SE:EO=SF:FC=2:1$.\nа) Докажите, что плоскость $BEF$ пересекает ребро $SD$ в его середине.\nб) Найдите площадь сечения пирамиды плоскостью $BEF$, если $AB=${a}$, $SO=${h}$.`;
  const steps = ["а) Точки $B$, $E$, $D$, $S$ лежат в плоскости $SBD$, и $SO$ — медиана треугольника $SBD$. Точка $E$ делит медиану $SO$ в отношении $2:1$, считая от вершины, то есть $E$ — точка пересечения медиан треугольника $SBD$. Тогда прямая $BE$ — медиана, и она пересекает $SD$ в его середине $K$. Так как $K\\in BE\\subset(BEF)$, плоскость $BEF$ проходит через середину $SD$.",
    "б) Аналогично прямая $FE$ лежит в плоскости $SAC$; $F$ делит $SC$ как $2:1$, $E$ делит $SO$ как $2:1$, поэтому $FE\\parallel CO$, то есть $FE\\parallel AC$, и прямая $FE$ пересекает $SA$ в точке $L$ с $SL:LA=2:1$. Сечение — четырёхугольник $BFKL$, его диагонали $BK$ и $FL$. Так как $FL\\parallel AC$ и $AC\\perp(SBD)$ ($AC\\perp BD$, $AC\\perp SO$), диагонали сечения перпендикулярны: $S=\\dfrac12BK\\cdot FL$.",
    `$FL=\\dfrac23AC=\\dfrac23\\cdot${a}\\sqrt2=${sqf(2 * a, 2, 3)}$. Пусть $P$ — проекция $K$ на основание (середина $OD$): $KP=\\dfrac{SO}{2}=${frac(h, 2)}$, $BP=BO+OP=\\dfrac{BD}{2}+\\dfrac{BD}{4}=\\dfrac34BD=\\dfrac34\\cdot${a}\\sqrt2=${sqf(3 * a, 2, 4)}$.`,
    `$BK=\\sqrt{BP^2+KP^2}=\\sqrt{${frac(9 * a * a, 8)}+${frac(h * h, 4)}}=${bk}$.`,
    `$S=\\dfrac12\\cdot${bk}\\cdot${sqf(2 * a, 2, 3)}=${S}$.`];
  const Sv = [0, 0, h], B = [a / 2, -a / 2, 0], Cc = [a / 2, a / 2, 0], D = [-a / 2, a / 2, 0], A = [-a / 2, -a / 2, 0]; const K = mul(add(Sv, D), 0.5), Fp = add(Sv, mul(sub(Cc, Sv), 2 / 3)), L = add(Sv, mul(sub(A, Sv), 2 / 3)); const chk = 0.5 * len(sub(B, K)) * len(sub(Fp, L));
  return mk(text, `$${S}$`, steps, F.pyr4(5.5, { pts: (hh) => ({ E: [2.5, 2.5, fix(hh / 3)], F: [4.17, 4.17, fix(hh / 3)], K: [1.25, 3.75, fix(hh / 2)], L: [0.83, 0.83, fix(hh / 3)] }), segs: [["B", "F"], ["B", "L"], ["L", "K"], ["F", "K"]], dashed: [["B", "K"], ["F", "L"]] }), { val: bk * a * sqrt(2) / 3, calc: chk });
});

// 16. Пирамида с основанием-трапецией, плоскости PAB и PCD ⊥ основанию, ∠A + ∠D = 90°: PAB ⊥ PCD; объём PKBC
P15.push(() => {
  const [b, h] = pick([[3, 8], [6, 5], [4, 9], [6, 8], [2, 9], [4, 6], [8, 3]]); const c = pick([2, 3, 4, 5]); const V = frac(b * b * h, 12);
  const text = `Основание пирамиды $PABCD$ — трапеция $ABCD$ с основаниями $AD$ и $BC$, причём $\\angle BAD+\\angle ADC=90^\\circ$. Плоскости $PAB$ и $PCD$ перпендикулярны плоскости основания, прямые $AB$ и $CD$ пересекаются в точке $K$.\nа) Докажите, что плоскости $PAB$ и $PCD$ перпендикулярны.\nб) Найдите объём пирамиды $PKBC$, если $AB=CD=${c}$, $BC=${b}$, а высота пирамиды равна $${h}$.`;
  const steps = ["а) Плоскости $PAB$ и $PCD$ пересекаются по прямой $PK$. Обе плоскости перпендикулярны основанию, значит, их общая прямая $PK$ перпендикулярна плоскости основания, и $PK\\perp AK$, $PK\\perp DK$. Тогда $\\angle AKD$ — линейный угол двугранного угла между плоскостями $PAB$ и $PCD$.",
    "В треугольнике $AKD$: $\\angle AKD=180^\\circ-\\angle KAD-\\angle KDA=180^\\circ-90^\\circ=90^\\circ$. Значит, плоскости $PAB$ и $PCD$ перпендикулярны.",
    `б) Трапеция с равными боковыми сторонами $AB=CD$ равнобедренная, поэтому $\\angle A=\\angle D=45^\\circ$. Треугольник $KBC$ подобен треугольнику $KAD$ ($BC\\parallel AD$): $\\angle KBC=\\angle KCB=45^\\circ$, $\\angle BKC=90^\\circ$, $KB=KC=\\dfrac{BC}{\\sqrt2}=\\dfrac{${b}}{\\sqrt2}$, $S_{KBC}=\\dfrac12KB\\cdot KC=\\dfrac{${b * b}}{4}$.`,
    `Высота пирамиды $PKBC$ — это $PK$, высота всей пирамиды ($PK\\perp(ABCD)$), $PK=${h}$. $V=\\dfrac13\\cdot\\dfrac{${b * b}}{4}\\cdot${h}=${V}$.`];
  const chk = (b * b / 4) * h / 3;
  return mk(text, `$${V}$`, steps, { type: "space", pts3: { A: [0, 0, 0], D: [8, 0, 0], B: [2.5, 2.5, 0], C: [5.5, 2.5, 0], K: [4, 4, 0], P: [4, 4, 5] }, segs: [["A", "D"], ["D", "C"], ["B", "C"], ["A", "B"], ["P", "A"], ["P", "D"], ["P", "B"], ["P", "C"]], dashed: [["B", "K"], ["C", "K"], ["P", "K"]] }, { val: b * b * h / 12, calc: chk });
});

// 17. Конус: A, B, C на окружности основания, AB — диаметр, угол образующей с основанием φ: cos∠ASC + cos∠BSC = const; объём SABC
P15.push(() => {
  const [phi, sum, cosList] = pick([[60, "1{,}5", [[2, 3], [3, 4], [5, 8], [3, 5], [7, 8]]], [45, "1", [[1, 2], [4, 5], [1, 5], [3, 4]]], [30, "0{,}5", [[1, 2], [1, 4], [7, 8]]]]);
  const [cn, cd] = pick(cosList); const l = pick([1, 2, 3, 4, 6]); const c = cn / cd;
  const cos2 = { 60: [1, 4], 45: [1, 2], 30: [3, 4] }[phi]; // cos²φ
  // AC² = 2l²(1−c); BC² = 4r² − AC² = l²(4cos²φ − 2(1−c)); SO = l sinφ
  const ac2n = 2 * (cd - cn), ac2d = cd; // AC²/l² = 2(cd−cn)/cd
  const bc2 = (4 * cos2[0]) / cos2[1] - ac2n / ac2d; // BC²/l²
  const bc2f = [4 * cos2[0] * ac2d - ac2n * cos2[1], cos2[1] * ac2d]; const g = gcd(bc2f[0], bc2f[1]); const bcN = bc2f[0] / g, bcD = bc2f[1] / g;
  const sinT = { 60: "\\dfrac{\\sqrt3}{2}", 45: "\\dfrac{\\sqrt2}{2}", 30: "\\dfrac12" }[phi]; const sinV = Math.sin((phi * Math.PI) / 180);
  // V = (1/3)·(1/2)·AC·BC·SO = l³/6·sqrt(AC²/l² · BC²/l²)·sinφ
  const prodN = ac2n * bcN, prodD = ac2d * bcD; // (AC·BC)²/l⁴
  // V = l³ · sqrt(prodN/prodD) · sinφ / 6; sinφ = √s / 2 где s = 3,2,1
  const sRad = { 60: 3, 45: 2, 30: 1 }[phi];
  const Vn = l ** 3, radicand = prodN * prodD * sRad, Vd = 12 * prodD; // V = l³·√(prodN·prodD·s)/(12·prodD)
  const V = sqf(Vn, radicand, Vd);
  const text = `Различные точки $A$, $B$ и $C$ лежат на окружности основания конуса с вершиной $S$ так, что отрезок $AB$ является её диаметром. Угол между образующей конуса и плоскостью основания равен $${phi}^\\circ$.\nа) Докажите, что $\\cos\\angle ASC+\\cos\\angle BSC=${sum}$.\nб) Найдите объём тетраэдра $SABC$, если $SC=${l}$, $\\cos\\angle ASC=${frac(cn, cd)}$.`;
  const steps = [`а) Пусть $l$ — образующая, $r$ — радиус основания, $O$ — центр. Угол между образующей и основанием — это $\\angle SAO$, поэтому $r=l\\cos${phi}^\\circ$, $r^2=${frac(cos2[0], cos2[1])}l^2$. Угол $ACB$ опирается на диаметр, значит, $AC^2+BC^2=AB^2=4r^2$.`,
    `По теореме косинусов в треугольниках $ASC$ и $BSC$ (все их боковые стороны равны $l$): $\\cos\\angle ASC=\\dfrac{2l^2-AC^2}{2l^2}=1-\\dfrac{AC^2}{2l^2}$, $\\cos\\angle BSC=1-\\dfrac{BC^2}{2l^2}$. Сумма: $2-\\dfrac{AC^2+BC^2}{2l^2}=2-\\dfrac{4r^2}{2l^2}=2-2\\cdot${frac(cos2[0], cos2[1])}=${sum}$.`,
    `б) $AC^2=2l^2(1-\\cos\\angle ASC)=2\\cdot${l * l}\\cdot${frac(cd - cn, cd)}=${frac(ac2n * l * l, ac2d)}$, $BC^2=4r^2-AC^2=${frac(4 * cos2[0] * l * l, cos2[1])}-${frac(ac2n * l * l, ac2d)}=${frac(bcN * l * l, bcD)}$.`,
    `$S_{ABC}=\\dfrac12AC\\cdot BC=\\dfrac12\\sqrt{${frac(ac2n * l * l, ac2d)}\\cdot${frac(bcN * l * l, bcD)}}$, высота $SO=l\\sin${phi}^\\circ=${l}\\cdot${sinT}$.`,
    `$V=\\dfrac13S_{ABC}\\cdot SO=${V}$.`];
  const r = l * Math.cos((phi * Math.PI) / 180), H = l * sinV; const ac = sqrt(2 * l * l * (1 - c)), bc = sqrt(4 * r * r - ac * ac); const chk = (ac * bc / 2) * H / 3;
  const ry = 0.32 * 3; const fig = { type: "plane", pts: { O: [0, 0], S: [0, 5.5], A: [-3, 0], B: [3, 0], C: [-1.2, -0.88], b_: [0, -ry - 0.2] }, hide: ["b_"], ellipses: [{ c: "O", rx: 3, ry }], segs: [["S", "A"], ["S", "B"], ["S", "C"], ["A", "C"], ["C", "B"]], dashed: [["S", "O"], ["A", "B"]] };
  return mk(text, `$${V}$`, steps, fig, { val: l ** 3 * sqrt(radicand) / Vd, calc: chk });
});

// 18. SABC, SA = SB, основание высоты — середина медианы CM: ABC равнобедренный; объём
P15.push(() => {
  const [h, m, s, t] = pick([[4, 3, 5, 7], [4, 3, 5, 13], [3, 4, 5, 13], [6, 8, 10, 14], [8, 6, 10, 26], [4, 3, 5, 6]]);
  const am2 = t * t - h * h - m * m; const amT = sq(am2); const V = sqf(2 * m * h, am2, 3); // (2/3)·m·h·√am2
  const text = `В треугольной пирамиде $SABC$ известны боковые рёбра: $SA=SB=${t}$, $SC=${s}$. Основанием высоты этой пирамиды является середина медианы $CM$ треугольника $ABC$. Эта высота равна $${h}$.\nа) Докажите, что треугольник $ABC$ равнобедренный.\nб) Найдите объём пирамиды $SABC$.`;
  const steps = ["а) Пусть $O$ — основание высоты, середина $CM$. Наклонные $SA$ и $SB$ равны, значит, равны и их проекции: $OA=OB$. Точка $O$ равноудалена от $A$ и $B$, и точка $M$ (середина $AB$) тоже; значит, прямая $OM$ — серединный перпендикуляр к $AB$: $CM\\perp AB$. Медиана $CM$ является высотой, поэтому треугольник $ABC$ равнобедренный: $CA=CB$.",
    `б) $CO=\\sqrt{SC^2-SO^2}=\\sqrt{${s * s}-${h * h}}=${m}$, $CM=2CO=${2 * m}$, $OM=${m}$. $AO=\\sqrt{SA^2-SO^2}=\\sqrt{${t * t}-${h * h}}=\\sqrt{${t * t - h * h}}$, $AM=\\sqrt{AO^2-OM^2}=\\sqrt{${t * t - h * h}-${m * m}}=${amT}$, $AB=2AM=${sqf(2, am2)}$.`,
    `$S_{ABC}=\\dfrac12AB\\cdot CM=\\dfrac12\\cdot${sqf(2, am2)}\\cdot${2 * m}=${sqf(2 * m, am2)}$, $V=\\dfrac13\\cdot${sqf(2 * m, am2)}\\cdot${h}=${V}$.`];
  const am = sqrt(am2); const chk = vol([-am, 0, 0], [am, 0, 0], [0, 2 * m, 0], [0, m, h]);
  if (am2 <= 0) throw new Error("p15-18 данные");
  return mk(text, `$${V}$`, steps, F.tetra({ A: [0, 0, 0], B: [6, 0, 0], C: [2, 5, 0], M: [3, 0, 0], O: [2.5, 2.5, 0], S: [2.5, 2.5, 5] }, { dashed: [["C", "M"], ["S", "O"]] }), { val: 2 * m * h * am / 3, calc: chk });
});

// 19. Правильная треугольная пирамида, K — середина SA, плоскость через K ∥ основанию: S(BCPQ) = 3/4 S(SBC); объём KBCPQ
P15.push(() => {
  const [a, H] = pick([[16, 10], [8, 6], [8, 12], [4, 3], [12, 8], [12, 4], [16, 6]]); const V = sqf(a * a * H, 3, 32);
  const text = `В правильной треугольной пирамиде $SABC$ сторона основания $AB$ равна $${a}$, высота $SH$ равна $${H}$. Точка $K$ — середина бокового ребра $SA$. Плоскость, параллельная плоскости $ABC$, проходит через точку $K$ и пересекает рёбра $SB$ и $SC$ в точках $Q$ и $P$ соответственно.\nа) Докажите, что площадь четырёхугольника $BCPQ$ составляет $\\dfrac34$ площади треугольника $SBC$.\nб) Найдите объём пирамиды $KBCPQ$.`;
  const steps = ["а) Плоскость $KQP$ параллельна основанию, поэтому пересекает грань $SBC$ по прямой $QP\\parallel BC$. Так как $K$ — середина $SA$, по теореме Фалеса $Q$ и $P$ — середины $SB$ и $SC$, и $QP$ — средняя линия треугольника $SBC$. Треугольник $SQP$ подобен $SBC$ с коэффициентом $\\dfrac12$, $S_{SQP}=\\dfrac14S_{SBC}$, значит, $S_{BCPQ}=S_{SBC}-S_{SQP}=\\dfrac34S_{SBC}$.",
    "б) Основание пирамиды $KBCPQ$ — трапеция $BCPQ$, лежащая в плоскости $SBC$; высота — расстояние от $K$ до плоскости $SBC$. Так как $K$ — середина $SA$, $d(K,SBC)=\\dfrac12d(A,SBC)$.",
    `$V_{KBCPQ}=\\dfrac13\\cdot\\dfrac34S_{SBC}\\cdot\\dfrac12d(A,SBC)=\\dfrac38\\cdot\\dfrac13S_{SBC}\\cdot d(A,SBC)=\\dfrac38V_{SABC}$.`,
    `$V_{SABC}=\\dfrac13S_{ABC}\\cdot SH=\\dfrac13\\cdot\\dfrac{\\sqrt3}{4}\\cdot${a}^2\\cdot${H}=${sqf(a * a * H, 3, 12)}$, $V_{KBCPQ}=\\dfrac38\\cdot${sqf(a * a * H, 3, 12)}=${V}$.`];
  const R = a / sqrt(3); const A = [-a / 2, -R / 2, 0], B = [a / 2, -R / 2, 0], Cc = [0, R, 0], S = [0, 0, H]; const K = mul(add(S, A), 0.5), Q = mul(add(S, B), 0.5), P = mul(add(S, Cc), 0.5);
  const chk = vol(K, B, Cc, Q) + vol(K, Cc, P, Q);
  return mk(text, `$${V}$`, steps, F.pyr3(5.5, { pts: () => ({ K: [1.5, 0.865, 2.75], Q: [4.5, 0.865, 2.75], P: [3, 3.47, 2.75], H: [3, 1.73, 0] }), segs: [["K", "Q"], ["Q", "P"], ["P", "K"], ["K", "B"], ["K", "C"]], dashed: [["S", "H"]], hide: ["O"] }), { val: a * a * H * sqrt(3) / 32, calc: chk });
});

// 20. Правильная четырёхугольная пирамида, N на CD, K на SC (1:3): плоскость через KN ∥ BC параллельна SA; угол между α и SBC
P15.push(() => {
  const [a, sa, cN, cD] = pick([[4, 6, 3, 4], [6, 9, 3, 4], [2, 3, 3, 4], [6, 6, 1, 3], [8, 10, 13, 21], [4, 5, 13, 21], [4, 7, 37, 45], [6, 8, 37, 55], [2, 4, 13, 15], [10, 15, 3, 4]]);
  const ans = `\\arccos${frac(cN, cD)}`; const h2 = sa * sa - a * a / 2;
  const text = `В правильной четырёхугольной пирамиде $SABCD$ сторона основания $AB$ равна $${a}$, а боковое ребро $SA$ равно $${sa}$. На рёбрах $CD$ и $SC$ отмечены точки $N$ и $K$ соответственно, причём $DN:NC=SK:KC=1:3$. Плоскость $\\alpha$ содержит прямую $KN$ и параллельна прямой $BC$.\nа) Докажите, что плоскость $\\alpha$ параллельна прямой $SA$.\nб) Найдите угол между плоскостями $\\alpha$ и $SBC$.`;
  const steps = ["а) В треугольнике $SDC$: $\\dfrac{CN}{CD}=\\dfrac{CK}{CS}=\\dfrac34$, поэтому $KN\\parallel SD$ (обратная теорема Фалеса). Значит, $\\alpha\\parallel SD$. Кроме того, $\\alpha\\parallel BC$, а $BC\\parallel AD$, поэтому $\\alpha\\parallel AD$. Плоскость $\\alpha$ параллельна двум пересекающимся прямым $SD$ и $AD$ плоскости $SAD$, значит, $\\alpha\\parallel(SAD)$, и в частности $\\alpha\\parallel SA$.",
    "б) Угол между $\\alpha$ и $(SBC)$ равен углу между плоскостями $SAD$ и $SBC$ (параллельные плоскости образуют с третьей равные углы). Пусть $M$ и $L$ — середины $BC$ и $AD$; $SM\\perp BC$, $SL\\perp AD$ (апофемы), $ML\\perp BC$, поэтому угол между плоскостями $SBC$ и $SAD$ равен углу $MSL$ (линейный угол, обе плоскости параллельны $BC$, и перпендикуляры $SM$, $SL$ к $BC$ лежат в них).",
    `$SO^2=SA^2-AO^2=${sa * sa}-${frac(a * a, 2)}=${frac(2 * h2, 2)}$, апофема $SM^2=SO^2+OM^2=${frac(2 * h2, 2)}+${frac(a * a, 4)}=${frac(4 * h2 + a * a, 4)}$, $ML=${a}$.`,
    `По теореме косинусов в треугольнике $MSL$: $\\cos\\angle MSL=\\dfrac{SM^2+SL^2-ML^2}{2SM^2}=\\dfrac{2\\cdot${frac(4 * h2 + a * a, 4)}-${a * a}}{2\\cdot${frac(4 * h2 + a * a, 4)}}=${frac(cN, cD)}$, угол равен $${ans}$.`];
  const h = sqrt(h2); const n1 = cross([0, a, 0], [-a / 2, -a / 2, h]), n2 = cross([0, a, 0], [a / 2, -a / 2, h]); const chk = Math.abs(dot(n1, n2)) / (len(n1) * len(n2));
  if (Math.abs((h2 - a * a / 4) / (h2 + a * a / 4) - cN / cD) > 1e-9) throw new Error("p15-20 данные");
  return mk(text, `$${ans}$`, steps, F.pyr4(5.5, { pts: () => ({ N: [3.75, 5, 0], K: [4.375, 4.375, 1.375], M: [5, 2.5, 0], L: [0, 2.5, 0] }), segs: [["K", "N"]], dashed: [["S", "M"], ["S", "L"], ["M", "L"]], hide: ["O"] }), { val: cN / cD, calc: chk });
});

// 21. Пирамида SABCD, основание — прямоугольник, AB = SA = a, BD = d; E на BD, F на AS: CEF ∥ SB; расстояние от Q = CEF ∩ SD до основания
P15.push(() => {
  const [a, d, hn, hd, hr] = pick([[5, 8, 3, 1, 1], [5, 9, 1, 2, 19], [13, 24, 5, 1, 1], [10, 12, 8, 1, 1], [5, 6, 4, 1, 1], [25, 48, 7, 1, 1], [17, 30, 8, 1, 1]]); // SO = hn·√hr/hd
  const e = d - a; const ans = sqf(a * hn, hr, d * hd);
  const text = `В основании пирамиды $SABCD$ лежит прямоугольник $ABCD$ со стороной $AB=${a}$ и диагональю $BD=${d}$. Все боковые рёбра пирамиды равны $${a}$. На диагонали $BD$ основания отмечена точка $E$, а на ребре $AS$ — точка $F$ так, что $SF=BE=${e}$.\nа) Докажите, что плоскость $CEF$ параллельна ребру $SB$.\nб) Плоскость $CEF$ пересекает ребро $SD$ в точке $Q$. Найдите расстояние от точки $Q$ до плоскости $ABC$.`;
  const steps = [`а) Пусть прямая $CE$ пересекает $AB$ в точке $T$. Треугольники $DEC$ и $BET$ подобны ($DC\\parallel AB$): $\\dfrac{BT}{DC}=\\dfrac{BE}{ED}=${frac(e, a)}$, откуда $BT=${e}$ и $AT=AB-BT=${a - e}$. В треугольнике $SAB$: $AF=SA-SF=${a - e}=AT$, $AS=AB$, поэтому $\\dfrac{AF}{AS}=\\dfrac{AT}{AB}$ и $FT\\parallel SB$.`,
    "Прямая $FT$ лежит в плоскости $CEF$ ($T\\in CE$), значит, $SB\\parallel(CEF)$.",
    `б) Плоскости $CEF$ и $SBD$ содержат точку $E$; их линия пересечения проходит через $E$ параллельно $SB$ (так как $SB\\parallel(CEF)$ и $SB\\subset(SBD)$). Эта прямая пересекает $SD$ в точке $Q$, причём $\\dfrac{DQ}{DS}=\\dfrac{DE}{DB}=${frac(a, d)}$.`,
    `Все боковые рёбра равны, поэтому вершина $S$ проецируется в центр $O$ прямоугольника: $SO=\\sqrt{SA^2-AO^2}=\\sqrt{${a * a}-${frac(d * d, 4)}}=${sqf(hn, hr, hd)}$. Расстояние от $Q$ до плоскости основания равно $\\dfrac{DQ}{DS}\\cdot SO=${frac(a, d)}\\cdot${sqf(hn, hr, hd)}=${ans}$.`];
  const H = sqrt(a * a - d * d / 4); if (Math.abs(H - hn * sqrt(hr) / hd) > 1e-9) throw new Error("p15-21 данные");
  const chk = (a / d) * H;
  return mk(text, `$${ans}$`, steps, F.pyr4(5.5, { pts: () => ({ E: [3.3, 1.7, 0], F: [1.25, 1.25, 2.75], Q: [1.25, 3.75, 2.75], T: [2.3, 0, 0] }), segs: [["C", "E"], ["E", "T"], ["F", "T"], ["C", "Q"], ["F", "Q"]], dashed: [["B", "D"], ["E", "Q"]], hide: ["O"] }), { val: a * H / d, calc: chk });
});

// 22. SABC, AB = AC, SB = SC: SA ⊥ BC; угол между SA и плоскостью SBC
P15.push(() => {
  const [t, q, p] = pick([[5, 4, 3], [6, 5, 4], [4, 3, 2], [5, 3, 4], [7, 5, 6], [8, 5, 5], [6, 4, 5]]); const m = pick([1, 2, 3]);
  const ab2 = m * m + p * p, sb2 = m * m + q * q; const cosN = t * t + q * q - p * p, cosD = 2 * t * q; const g = gcd(cosN, cosD); const ans = `\\arccos${frac(cosN, cosD)}`;
  const text = `В пирамиде $SABC$ известны длины рёбер: $AB=AC=${sq(ab2)}$, $BC=${2 * m}$, $SB=SC=${sq(sb2)}$, $SA=${t}$.\nа) Докажите, что прямая $SA$ перпендикулярна прямой $BC$.\nб) Найдите угол между прямой $SA$ и плоскостью $SBC$.`;
  const steps = ["а) Пусть $M$ — середина $BC$. В равнобедренных треугольниках $ABC$ и $SBC$ медианы $AM$ и $SM$ являются высотами: $AM\\perp BC$, $SM\\perp BC$. Прямая $BC$ перпендикулярна двум пересекающимся прямым плоскости $SAM$, значит, $BC\\perp(SAM)$, и в частности $BC\\perp SA$.",
    "б) Так как $BC\\perp(SAM)$, плоскость $SBC$ перпендикулярна плоскости $SAM$, и проекция прямой $SA$ на плоскость $SBC$ лежит на прямой $SM$. Искомый угол — это угол $ASM$.",
    `$AM=\\sqrt{AB^2-BM^2}=\\sqrt{${ab2}-${m * m}}=${p}$, $SM=\\sqrt{SB^2-BM^2}=\\sqrt{${sb2}-${m * m}}=${q}$, $SA=${t}$.`,
    `По теореме косинусов в треугольнике $SAM$: $\\cos\\angle ASM=\\dfrac{SA^2+SM^2-AM^2}{2\\cdot SA\\cdot SM}=\\dfrac{${t * t}+${q * q}-${p * p}}{2\\cdot${t}\\cdot${q}}=${frac(cosN, cosD)}$, угол равен $${ans}$.`];
  // координаты: M=0, B=(−m,0,0), C=(m,0,0), A=(0,p,0), S в плоскости x=0 с SM=q, SA=t
  const cosA = (t * t + q * q - p * p) / (2 * t * q); const Sy = (q * q + p * p - t * t) / (2 * p), Sz = sqrt(Math.max(0, q * q - Sy * Sy)); const S = [0, Sy, Sz], A = [0, p, 0], B = [-m, 0, 0], Cc = [m, 0, 0];
  const n = cross(sub(B, S), sub(Cc, S)); const sinAng = Math.abs(dot(sub(A, S), n)) / (len(sub(A, S)) * len(n)); const chk = sqrt(1 - sinAng * sinAng);
  void g;
  return mk(text, `$${ans}$`, steps, F.tetra({ A: [0, 0, 0], B: [6, 0, 0], C: [3, 5.2, 0], M: [4.5, 2.6, 0], S: [1.5, 3, 5] }, { dashed: [["S", "M"], ["A", "M"]] }), { val: cosA, calc: chk });
});

// 23. Цилиндр: A, B на нижней окружности, B1, C1 на верхней, BB1 — образующая, AC1 пересекает ось: ∠ABC1 прямой; угол между BB1 и AC1
P15.push(() => {
  const [ab, bc, ac] = pick([[6, 8, 10], [5, 12, 13], [3, 4, 5], [8, 15, 17], [9, 12, 15]]); const h = pick([ac, 2 * ac, ac / 2, (3 * ac) / 2].filter((v) => Number.isInteger(v)));
  const ans = h === ac ? "45^\\circ" : `\\operatorname{arctg}${frac(ac, h)}`;
  const text = `В цилиндре образующая перпендикулярна плоскости основания. На окружности одного из оснований цилиндра выбраны точки $A$ и $B$, а на окружности другого основания — точки $B_1$ и $C_1$, причём $BB_1$ — образующая цилиндра, а отрезок $AC_1$ пересекает ось цилиндра.\nа) Докажите, что угол $ABC_1$ прямой.\nб) Найдите угол между прямыми $BB_1$ и $AC_1$, если $AB=${ab}$, $BB_1=${h}$, $B_1C_1=${bc}$.`;
  const steps = ["а) Пусть $C$ — проекция точки $C_1$ на плоскость нижнего основания ($CC_1$ — образующая). Отрезок $AC_1$ пересекает ось цилиндра, поэтому его проекция $AC$ проходит через центр нижнего основания, то есть $AC$ — диаметр. Угол $ABC$ опирается на диаметр, значит, $AB\\perp BC$.",
    "Кроме того, $AB\\perp BB_1$ (образующая перпендикулярна основанию). Прямая $AB$ перпендикулярна двум пересекающимся прямым плоскости $BB_1C_1C$, поэтому $AB\\perp(BB_1C_1C)$ и $AB\\perp BC_1$. Угол $ABC_1$ прямой.",
    `б) $BB_1\\parallel CC_1$, поэтому угол между $BB_1$ и $AC_1$ равен углу $AC_1C$. $BC=B_1C_1=${bc}$ ($BCC_1B_1$ — прямоугольник), $AC=\\sqrt{AB^2+BC^2}=\\sqrt{${ab * ab}+${bc * bc}}=${ac}$, $CC_1=BB_1=${h}$.`,
    `$\\operatorname{tg}\\angle AC_1C=\\dfrac{AC}{CC_1}=\\dfrac{${ac}}{${h}}=${frac(ac, h)}$, угол равен $${ans}$.`];
  const chk = Math.atan(ac / h); const r = 3, ry = r * 0.32; const fig = { type: "plane", pts: { O: [0, 0], O1: [0, 5], A: [-3, 0], B: [1.8, -0.77], C: [3, 0], B1: [1.8, 4.23], C1: [3, 5], b_: [0, -ry - 0.2], t_: [0, 5 + ry + 0.2] }, hide: ["b_", "t_"], ellipses: [{ c: "O", rx: r, ry }, { c: "O1", rx: r, ry }], segs: [["B", "B1"], ["C", "C1"], ["A", "C1"], ["A", "B"], ["B", "C1"], ["B1", "C1"]], dashed: [["O", "O1"], ["A", "C"], ["B", "C"]] };
  return mk(text, `$${ans}$`, steps, fig, { val: h === ac ? Math.PI / 4 : Math.atan(ac / h), calc: chk });
});

// 24. Прямая призма с квадратным основанием, K — середина BB1, плоскость через K и C1 ∥ BD1: сечение — равнобедренный треугольник; периметр
P15.push(() => {
  const [n, m] = pick([[5, 8], [2, 3], [3, 5], [4, 6], [6, 9], [1, 2], [7, 10]]); const a2 = 2 * n * n; const h2 = 4 * (m * m - 2 * n * n); const aT = sqf(n, 2), hT = sq(h2); const per = 2 * n + 2 * m;
  const text = `Основанием прямой четырёхугольной призмы $ABCDA_1B_1C_1D_1$ является квадрат $ABCD$ со стороной $${aT}$, высота призмы равна $${hT}$. Точка $K$ — середина ребра $BB_1$. Через точки $K$ и $C_1$ проведена плоскость $\\alpha$, параллельная прямой $BD_1$.\nа) Докажите, что сечение призмы плоскостью $\\alpha$ является равнобедренным треугольником.\nб) Найдите периметр треугольника, являющегося сечением призмы плоскостью $\\alpha$.`;
  const steps = ["а) Проведём через $K$ прямую, параллельную $BD_1$; она лежит в плоскости $BB_1D_1D$ и в плоскости $\\alpha$. Пусть она пересекает $B_1D_1$ в точке $T$. Треугольники $B_1KT$ и $B_1BD_1$ подобны с коэффициентом $\\dfrac{B_1K}{B_1B}=\\dfrac12$, поэтому $T$ — середина $B_1D_1$, то есть центр верхнего основания.",
    "Плоскость $\\alpha$ содержит $C_1$ и $T$, значит, пересекает верхнее основание по прямой $C_1T$ — диагонали $C_1A_1$. Сечение — треугольник $KA_1C_1$. Точка $K$ лежит на ребре $BB_1$, равноудалённом от $A_1$ и $C_1$: $KA_1=\\sqrt{KB_1^2+B_1A_1^2}=\\sqrt{KB_1^2+B_1C_1^2}=KC_1$. Треугольник равнобедренный.",
    `б) $A_1C_1=AB\\sqrt2=${aT}\\cdot\\sqrt2=${2 * n}$, $KC_1=\\sqrt{KB_1^2+B_1C_1^2}=\\sqrt{${frac(h2, 4)}+${a2}}=${m}$.`,
    `Периметр: $${2 * n}+2\\cdot${m}=${per}$.`];
  const a = sqrt(a2), h = sqrt(h2); const chk = a * sqrt(2) + 2 * sqrt(h * h / 4 + a * a);
  return mk(text, String(per), steps, F.box(5, 5, 4, { pts: (x, y, z) => ({ K: [x, 0, fix(z / 2)], T: [fix(x / 2), fix(y / 2), z] }), segs: [["K", "A1"], ["K", "C1"]], dashed: [["B", "D1"], ["A1", "C1"], ["K", "T"]] }), { val: per, calc: chk });
});

// 25. Правильная треугольная пирамида, M, N на AB, AC, K на AS (одно отношение): MNK ∥ SBC; расстояние от M до SBC
P15.push(() => {
  const [a, H, SA, apN, apR, apD] = pick([[12, 1, 7, 1, 13, 1], [12, 4, 8, 2, 7, 1], [6, 2, 4, 1, 7, 1], [9, 3, 6, 3, 7, 2], [15, 5, 10, 5, 7, 2], [3, 1, 2, 1, 7, 2]]); const k = pick([4, 3, 2]); // AM = a/k
  const am = frac(a, k), ak = frac(SA, k); const apT = sqf(apN, apR, apD);
  // d(A,SBC) = √3·a·H/(2·ap); ap = apN√apR/apD → d = √3 a H apD/(2 apN √apR) = √(3 apR)·a·H·apD/(2 apN apR)
  const dA = sqf(a * H * apD, 3 * apR, 2 * apN * apR); const dM = sqf(a * H * apD * (k - 1), 3 * apR, 2 * apN * apR * k);
  const text = `В правильной треугольной пирамиде $SABC$ сторона основания $AB$ равна $${a}$, а высота пирамиды равна $${H}$. На рёбрах $AB$, $AC$ и $AS$ отмечены точки $M$, $N$ и $K$ соответственно, причём $AM=AN=${am}$ и $AK=${ak}$.\nа) Докажите, что плоскости $MNK$ и $SBC$ параллельны.\nб) Найдите расстояние от точки $M$ до плоскости $SBC$.`;
  const steps = [`а) Радиус описанной окружности основания $R=\\dfrac{AB}{\\sqrt3}=\\dfrac{${a}}{\\sqrt3}$, боковое ребро $SA=\\sqrt{H^2+R^2}=\\sqrt{${H * H}+${frac(a * a, 3)}}=${SA}$. Тогда $\\dfrac{AM}{AB}=\\dfrac{AN}{AC}=\\dfrac{AK}{AS}=\\dfrac1{${k}}$, поэтому $MN\\parallel BC$ и $MK\\parallel BS$ (обратная теорема Фалеса). Две пересекающиеся прямые плоскости $MNK$ параллельны плоскости $SBC$, значит, $(MNK)\\parallel(SBC)$.`,
    `б) Точка $M$ делит $AB$ так, что $MB=\\dfrac{${k - 1}}{${k}}AB$, поэтому $d(M,SBC)=\\dfrac{${k - 1}}{${k}}d(A,SBC)$ (расстояния от точек отрезка $AB$ до плоскости $SBC$, проходящей через $B$, пропорциональны их расстояниям до $B$).`,
    `$d(A,SBC)=\\dfrac{3V_{SABC}}{S_{SBC}}$. $V_{SABC}=\\dfrac13\\cdot\\dfrac{\\sqrt3}{4}\\cdot${a}^2\\cdot${H}=${sqf(a * a * H, 3, 12)}$. Апофема $SL=\\sqrt{H^2+r^2}$, где $r=\\dfrac{AB\\sqrt3}{6}$: $SL=\\sqrt{${H * H}+${frac(a * a, 12)}}=${apT}$, $S_{SBC}=\\dfrac12\\cdot${a}\\cdot${apT}=${sqf(a * apN, apR, 2 * apD)}$.`,
    `$d(A,SBC)=\\dfrac{3\\cdot${sqf(a * a * H, 3, 12)}}{${sqf(a * apN, apR, 2 * apD)}}=${dA}$, $d(M,SBC)=\\dfrac{${k - 1}}{${k}}\\cdot${dA}=${dM}$.`];
  const R = a / sqrt(3); const A = [-a / 2, -R / 2, 0], B = [a / 2, -R / 2, 0], Cc = [0, R, 0], S = [0, 0, H]; const M = add(A, mul(sub(B, A), 1 / k)); const chk = distPP(M, S, B, Cc);
  if (Math.abs(sqrt(H * H + a * a / 12) - apN * sqrt(apR) / apD) > 1e-9 || Math.abs(sqrt(H * H + a * a / 3) - SA) > 1e-9) throw new Error("p15-25 данные");
  const kk = 1 / k;
  return mk(text, `$${dM}$`, steps, F.pyr3(5.5, { pts: () => ({ M: [fix(6 * kk), 0, 0], N: [fix(3 * kk), fix(5.2 * kk), 0], K: [fix(3 * kk), fix(1.73 * kk), fix(5.5 * kk)] }), segs: [["M", "N"], ["N", "K"], ["K", "M"]], dashed: [], hide: ["O"] }), { val: (k - 1) / k * sqrt(3) * a * H / (2 * sqrt(H * H + a * a / 12)), calc: chk });
});

// 26. Параллелепипед, P, Q — середины A1B1 и CC1, плоскость APQ пересекает B1C1 в U: B1U:UC1 = 2:1; площадь сечения
P15.push(() => {
  const [a, b, c, nT, nV] = pick([[4, 3, 2, "6\\sqrt3", 6 * sqrt(3)], [8, 6, 4, "24\\sqrt3", 24 * sqrt(3)], [4, 6, 2, "18", 18], [8, 3, 4, "12\\sqrt6", 12 * sqrt(6)], [4, 3, 4, "18", 18], [4, 6, 4, "12\\sqrt6", 12 * sqrt(6)], [2, 3, 2, "3\\sqrt6", 3 * sqrt(6)]]);
  // |n| = sqrt(b²c² + 9a²c²/16 + a²b²/4); cos = (ab/2)/|n|; S = (11ab/24)/cos = (11/12)|n|
  const S = (11 / 12) * nV; const ST = nT.replace(/^(\d+)(\\sqrt\d)?$/, (m, k, r) => frac(11 * +k, 12) + (r || "")).replace(/^(\d+)\\sqrt(\d)$/, "$1\\sqrt$2");
  const SText = (() => { const m = nT.match(/^(\d+)(?:\\sqrt(\d))?$/); const num = 11 * +m[1]; return m[2] ? sqf(num, +m[2], 12) : frac(num, 12); })();
  const text = `В прямоугольном параллелепипеде $ABCDA_1B_1C_1D_1$ известны длины рёбер: $AB=${a}$, $BC=${b}$, $AA_1=${c}$. Точки $P$ и $Q$ — середины рёбер $A_1B_1$ и $CC_1$ соответственно. Плоскость $APQ$ пересекает ребро $B_1C_1$ в точке $U$.\nа) Докажите, что $B_1U:UC_1=2:1$.\nб) Найдите площадь сечения параллелепипеда $ABCDA_1B_1C_1D_1$ плоскостью $APQ$.`;
  const stepsOK = ["а) Прямые $AP$ и $BB_1$ лежат в плоскости грани $ABB_1A_1$ и пересекаются в точке $T$ на продолжении $BB_1$ за $B_1$: треугольники $AA_1P$ и $TB_1P$ равны по катету ($A_1P=PB_1$) и прилежащему острому углу (вертикальные углы при $P$), поэтому $TB_1=AA_1$.",
    "Точка $T$ принадлежит плоскости $APQ$, значит, эта плоскость пересекает грань $BB_1C_1C$ по прямой $TQ$, и $U=TQ\\cap B_1C_1$. Пусть $Q'$ — проекция $Q$ на прямую $BB_1$ (середина $BB_1$). Прямые $B_1U$ и $Q'Q$ параллельны, поэтому треугольники $TB_1U$ и $TQ'Q$ подобны: $\\dfrac{B_1U}{Q'Q}=\\dfrac{TB_1}{TQ'}=\\dfrac{AA_1}{AA_1+\\frac12AA_1}=\\dfrac23$.",
    `$Q'Q=BC$, значит, $B_1U=\\dfrac23BC$ и $UC_1=\\dfrac13BC$, то есть $B_1U:UC_1=2:1$.`,
    `б) Прямая $TQ$ пересекает прямую $BC$ в точке $R'$ за точкой $C$: из подобия треугольников $R'CQ$ и $R'BT$ ($CQ\\parallel BT$) $\\dfrac{R'C}{R'B}=\\dfrac{CQ}{BT}=\\dfrac{${frac(c, 2)}}{${2 * c}}=\\dfrac14$, откуда $CR'=\\dfrac13BC$. Точки $A$ и $R'$ лежат в плоскости сечения и в плоскости основания, поэтому сечение пересекает основание по прямой $AR'$, которая пересекает ребро $CD$ в точке $R$; из подобия треугольников $R'CR$ и $R'BA$: $\\dfrac{CR}{BA}=\\dfrac{R'C}{R'B}=\\dfrac14$, $CR=\\dfrac14AB$. Сечение — пятиугольник $APUQR$.`,
    `Площадь сечения найдём через проекцию на плоскость основания: $S=\\dfrac{S_{\\text{пр}}}{\\cos\\varphi}$, где $\\varphi$ — угол между плоскостью сечения и основанием. Проекция — пятиугольник $AP'U'C R$ ($P'$, $U'$ — проекции $P$, $U$): $S_{\\text{пр}}=S_{ABCD}-S_{P'BU'}-S_{ADR}=${a * b}-\\dfrac12\\cdot\\dfrac{${a}}{2}\\cdot\\dfrac{2\\cdot${b}}{3}-\\dfrac12\\cdot${b}\\cdot\\dfrac{3\\cdot${a}}{4}=${frac(11 * a * b, 24)}$.`,
    `Угол $\\varphi$ между плоскостью сечения и плоскостью основания равен углу между их нормалями; для нормали $\\vec n$ к плоскости сечения $\\cos\\varphi=\\dfrac{|n_z|}{|\\vec n|}$ (нормаль к основанию — $(0;0;1)$). Нормаль к плоскости $APQ$: $\\vec n=\\overrightarrow{AP}\\times\\overrightarrow{AQ}=\\left(-${b * c};\\ ${frac(3 * a * c, 4)};\\ ${frac(a * b, 2)}\\right)$ (в системе координат с осями вдоль $AB$, $AD$, $AA_1$), $|\\vec n|=${nT}$, $\\cos\\varphi=\\dfrac{${frac(a * b, 2)}}{${nT}}$.`,
    `$S=\\dfrac{${frac(11 * a * b, 24)}}{\\cos\\varphi}=${frac(11 * a * b, 24)}\\cdot\\dfrac{${nT}}{${frac(a * b, 2)}}=${SText}$.`];
  void ST;
  const n = cross([a / 2, 0, c], [a, b, c / 2]); const chk = (11 * a * b / 24) / ((a * b / 2) / len(n));
  return mk(text, `$${SText}$`, stepsOK, F.box(a, b, c, { pts: (x, y, z) => ({ P: [fix(x / 2), 0, z], Q: [x, y, fix(z / 2)], U: [x, fix(2 * y / 3), z], R: [fix(3 * x / 4), y, 0] }), segs: [["A", "P"], ["P", "U"], ["U", "Q"], ["Q", "R"], ["A", "R"]], dashed: [] }), { val: S, calc: chk });
});

// 27. Параллелепипед, E на AA1, F на BB1 (A1E = 2·B1F), T — середина B1C1: плоскость EFT проходит через D1; угол между EFT и AA1B1
P15.push(() => {
  const [a, b, f, cN, cD] = pick([[2, 6, 1, 2, 7], [4, 12, 2, 2, 7], [4, 6, 1, 4, 13], [8, 12, 2, 4, 13]]); const e = 2 * f; const h = pick([e + 2, e + 4, 3 * e, 2 * e + 1].filter((v) => v > e));
  const ans = `\\arccos${frac(cN, cD)}`;
  const text = `На ребре $AA_1$ прямоугольного параллелепипеда $ABCDA_1B_1C_1D_1$ взята точка $E$ так, что $A_1E:EA=${e / gcd(e, h - e)}:${(h - e) / gcd(e, h - e)}$, на ребре $BB_1$ — точка $F$ так, что $B_1F:FB=${f / gcd(f, h - f)}:${(h - f) / gcd(f, h - f)}$, а точка $T$ — середина ребра $B_1C_1$. Известно, что $AB=${a}$, $AD=${b}$, $AA_1=${h}$.\nа) Докажите, что плоскость $EFT$ проходит через вершину $D_1$.\nб) Найдите угол между плоскостью $EFT$ и плоскостью $AA_1B_1$.`;
  const steps = [`а) $A_1E=${e}$, $B_1F=${f}$. Прямые $EF$ и $A_1B_1$ лежат в грани $AA_1B_1B$ и пересекаются в точке $G$ на продолжении $A_1B_1$ за $B_1$: из подобия треугольников $GB_1F$ и $GA_1E$ $\\dfrac{GB_1}{GA_1}=\\dfrac{B_1F}{A_1E}=\\dfrac12$, то есть $B_1$ — середина $GA_1$ и $GB_1=A_1B_1=${a}$.`,
    `Точка $G$ лежит в плоскости $EFT$ и в плоскости верхней грани, значит, плоскость $EFT$ пересекает верхнюю грань по прямой $GT$. Пусть прямая $GT$ пересекает прямую $A_1D_1$ в точке $X$. Треугольники $GB_1T$ и $GA_1X$ подобны ($B_1T\\parallel A_1X$) с коэффициентом $\\dfrac{GA_1}{GB_1}=2$, поэтому $A_1X=2B_1T=B_1C_1=A_1D_1$, то есть $X=D_1$. Значит, $D_1\\in GT\\subset(EFT)$.`,
    `б) Плоскость $EFT$ пересекает грань $AA_1B_1B$ по прямой $EF$. Введём координаты с началом $A$ и осями вдоль $AB$, $AD$, $AA_1$: $E(0;0;${h - e})$, $F(${a};0;${h - f})$, $T(${a};${frac(b, 2)};${h})$. Нормаль к плоскости $EFT$: $\\vec n=\\overrightarrow{EF}\\times\\overrightarrow{ET}=(${a};0;${f})\\times(${a};${frac(b, 2)};${e})=\\left(-${frac(b * f, 2)};\\ -${a * f};\\ ${frac(a * b, 2)}\\right)$, нормаль к грани $AA_1B_1B$ — $\\vec m=(0;1;0)$.`,
    `$\\cos\\varphi=\\dfrac{|\\vec n\\cdot\\vec m|}{|\\vec n||\\vec m|}=\\dfrac{${a * f}}{\\sqrt{${frac(b * b * f * f, 4)}+${a * a * f * f}+${frac(a * a * b * b, 4)}}}=\\dfrac{${2 * a * f}}{\\sqrt{${b * b * f * f + 4 * a * a * f * f + a * a * b * b}}}=${frac(cN, cD)}$, угол равен $${ans}$.`];
  const n = cross([a, 0, f], [a, b / 2, e]); const chk = Math.abs(n[1]) / len(n);
  if (Math.abs(chk - cN / cD) > 1e-9) throw new Error("p15-27 данные");
  const k = 5 / Math.max(a, b, h);
  return mk(text, `$${ans}$`, steps, F.box(a, b, h, { pts: (x, y, z) => ({ E: [0, 0, fix(z * (h - e) / h)], F: [x, 0, fix(z * (h - f) / h)], T: [x, fix(y / 2), z], G: [fix(2 * x), 0, z] }), segs: [["E", "F"], ["F", "T"], ["T", "D1"], ["E", "D1"]], dashed: [["F", "G"], ["G", "T"], ["B1", "G"]] }), { val: cN / cD, calc: chk });
});

// 28. Параллелепипед с прямоугольником в основании, O — центр грани CC1D1D: V(OABB1A1) = 2 V(OABCD); объём
P15.push(() => {
  const [a, b, c] = pick([[2, 3, 7], [4, 3, 13], [3, 4, 13], [1, 2, 3], [4, 4, 9], [6, 8, 26], [2, 5, 6]]); const V = frac(a * b * c, 3);
  const text = `Точка $O$ — точка пересечения диагоналей $DC_1$ и $CD_1$ грани $CC_1D_1D$ наклонного параллелепипеда $ABCDA_1B_1C_1D_1$.\nа) Докажите, что объём многогранника $OABB_1A_1$ вдвое больше объёма многогранника $OABCD$.\nб) Найдите объём многогранника $OABB_1A_1$, если $ABCD$ является прямоугольником, $AB=${a}$, $BC=${b}$, $CC_1=${c}$, а прямая $CA_1$ перпендикулярна плоскости $ABC$.`;
  const steps = ["а) Пусть $H$ — высота параллелепипеда (расстояние между плоскостями $ABCD$ и $A_1B_1C_1D_1$), $h$ — расстояние между плоскостями граней $ABB_1A_1$ и $DCC_1D_1$. Точка $O$ — центр грани $CC_1D_1D$, поэтому она удалена от плоскости $ABCD$ на $\\dfrac H2$, а от плоскости $ABB_1A_1$ — на $h$ (точка лежит в параллельной грани).",
    "$V_{OABCD}=\\dfrac13S_{ABCD}\\cdot\\dfrac H2$, $V_{OABB_1A_1}=\\dfrac13S_{ABB_1A_1}\\cdot h$. Объём параллелепипеда можно считать с любой гранью в роли основания: $S_{ABCD}\\cdot H=S_{ABB_1A_1}\\cdot h$. Значит, $V_{OABB_1A_1}=\\dfrac13S_{ABCD}\\cdot H=2\\cdot\\dfrac13S_{ABCD}\\cdot\\dfrac H2=2V_{OABCD}$.",
    `б) Прямая $CA_1$ перпендикулярна основанию, значит, $A_1$ проецируется в точку $C$ и высота параллелепипеда $H=A_1C$. $AA_1=CC_1=${c}$ (как противоположные рёбра), $AC=\\sqrt{AB^2+BC^2}=\\sqrt{${a * a}+${b * b}}=${sq(a * a + b * b)}$, $H=A_1C=\\sqrt{AA_1^2-AC^2}=\\sqrt{${c * c}-${a * a + b * b}}=${sq(c * c - a * a - b * b)}$.`,
    `$V_{OABB_1A_1}=\\dfrac13S_{ABCD}\\cdot H=\\dfrac13\\cdot${a}\\cdot${b}\\cdot${sq(c * c - a * a - b * b)}=${sqf(a * b, c * c - a * a - b * b, 3)}$.`];
  const H2 = c * c - a * a - b * b; if (H2 <= 0) throw new Error("p15-28 данные");
  const H = sqrt(H2); const A = [0, 0, 0], B = [a, 0, 0], Cc = [a, b, 0], D = [0, b, 0]; const A1 = [a, b, H]; const sh = sub(A1, A); const B1 = add(B, sh), C1 = add(Cc, sh), D1 = add(D, sh); const O = mul(add(D, C1), 0.5);
  const chk = vol(O, A, B, B1) + vol(O, A, B1, A1);
  void V;
  return mk(text, `$${sqf(a * b, H2, 3)}$`, steps, { type: "space", pts3: { A: [0, 0, 0], B: [4, 0, 0], C: [4, 2, 0], D: [0, 2, 0], A1: [4, 2, 5], B1: [8, 2, 5], C1: [8, 4, 5], D1: [4, 4, 5], O: [6, 3, 2.5] }, segs: [["A", "B"], ["B", "C"], ["A", "A1"], ["B", "B1"], ["C", "C1"], ["A1", "B1"], ["B1", "C1"], ["C1", "D1"], ["D1", "A1"], ["O", "A"], ["O", "B"], ["O", "B1"], ["O", "A1"]], dashed: [["A", "D"], ["D", "C"], ["D", "D1"], ["C", "A1"], ["D", "C1"], ["C", "D1"]] }, { val: a * b * H / 3, calc: chk });
});

// 29. Куб: угол между AC и BC1 равен 60°; расстояние между AC и BC1
P15.push(() => {
  const a = pick([2, 3, 4, 6, 9, 12]); const ans = sqf(a, 3, 3);
  const text = `В кубе $ABCDA_1B_1C_1D_1$ все рёбра равны $${a}$.\nа) Докажите, что угол между прямыми $AC$ и $BC_1$ равен $60^\\circ$.\nб) Найдите расстояние между прямыми $AC$ и $BC_1$.`;
  const steps = ["а) $AC\\parallel A_1C_1$, поэтому угол между прямыми $AC$ и $BC_1$ равен углу между $A_1C_1$ и $BC_1$, то есть углу $A_1C_1B$. Треугольник $A_1C_1B$ правильный: все его стороны — диагонали граней куба, равные $a\\sqrt2$. Значит, $\\angle A_1C_1B=60^\\circ$.",
    "б) Для тетраэдра $ABCC_1$: $V=\\dfrac16\\cdot AC\\cdot BC_1\\cdot d\\cdot\\sin\\varphi$, где $d$ — расстояние между скрещивающимися прямыми $AC$ и $BC_1$, $\\varphi=60^\\circ$ — угол между ними (формула объёма тетраэдра через скрещивающиеся рёбра).",
    `С другой стороны, $V_{ABCC_1}=\\dfrac13S_{ABC}\\cdot CC_1=\\dfrac13\\cdot\\dfrac{a^2}{2}\\cdot a=\\dfrac{a^3}{6}$.`,
    `$d=\\dfrac{6V}{AC\\cdot BC_1\\sin60^\\circ}=\\dfrac{a^3}{a\\sqrt2\\cdot a\\sqrt2\\cdot\\frac{\\sqrt3}{2}}=\\dfrac{a}{\\sqrt3}=\\dfrac{a\\sqrt3}{3}=${ans}$.`];
  const chk = distLL([0, 0, 0], [a, a, 0], [a, 0, 0], [0, a, a]);
  return mk(text, `$${ans}$`, steps, F.cube({ segs: [["A", "C"], ["B", "C1"], ["A1", "C1"], ["A1", "B"]] }), { val: a / sqrt(3), calc: chk });
});
