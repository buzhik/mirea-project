// v61. ЕГЭ №18 (планиметрия): оригиналы практикума «Задание №17» (ege100ballov / Школа Пифагора, задания открытого банка ФИПИ).
// Тексты — f18text.js (буква в букву), ответы — из ключа файла; все ответы проверены координатным расчётом (scripts/check_f18.mjs, поле _v).
// Чертёж каждого задания строится по реальной конфигурации с числами условия (масштаб подобран для экрана).
import { task, fix } from "./util.js";
import { T18 } from "./f18text.js";
import { PA } from "./f18proofs.js";

const R = String.raw, sqrt = Math.sqrt, PI = Math.PI, rad = (d) => (d * PI) / 180;
const S = (u, v) => [u[0] - v[0], u[1] - v[1]], A = (u, v) => [u[0] + v[0], u[1] + v[1]], M = (u, k) => [u[0] * k, u[1] * k];
const D = (u, v) => u[0] * v[0] + u[1] * v[1], X = (u, v) => u[0] * v[1] - u[1] * v[0];
const L = (u) => Math.hypot(u[0], u[1]), dist = (p, q) => L(S(p, q)), mid = (p, q) => M(A(p, q), 0.5), unit = (u) => M(u, 1 / L(u)), perp = (u) => [-u[1], u[0]];
const polar = (r, a) => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
const ll = (p, d, q, e) => A(p, M(d, X(S(q, p), e) / X(d, e)));
const LL = (a, b, c, d) => ll(a, S(b, a), c, S(d, c));
const foot = (p, a, b) => { const d = S(b, a); return A(a, M(d, D(S(p, a), d) / D(d, d))); };
const distL = (p, a, b) => Math.abs(X(S(b, a), S(p, a))) / dist(a, b);
const area = (...P) => Math.abs(P.reduce((s, p, i) => s + X(p, P[(i + 1) % P.length]), 0)) / 2;
const angle = (a, v, b) => { const u = S(a, v), w = S(b, v); return (Math.acos(Math.max(-1, Math.min(1, D(u, w) / (L(u) * L(w))))) * 180) / PI; };
const circum = (a, b, c) => { const d = 2 * X(S(b, a), S(c, a)); const ux = (D(S(b, a), S(b, a)) * (c[1] - a[1]) - D(S(c, a), S(c, a)) * (b[1] - a[1])) / d, uy = (D(S(c, a), S(c, a)) * (b[0] - a[0]) - D(S(b, a), S(b, a)) * (c[0] - a[0])) / d; return [a[0] + ux, a[1] + uy]; };
const incenter = (a, b, c) => { const la = dist(b, c), lb = dist(a, c), lc = dist(a, b); return M(A(A(M(a, la), M(b, lb)), M(c, lc)), 1 / (la + lb + lc)); };
const lineCircle = (p, d, c, r) => { const f = S(p, c); const a = D(d, d), b = 2 * D(f, d), cc = D(f, f) - r * r; const disc = b * b - 4 * a * cc; if (disc < 0) return []; const s = sqrt(disc); return [(-b - s) / (2 * a), (-b + s) / (2 * a)].map((t) => A(p, M(d, t))); };
const second = (p, d, c, r) => { const q = lineCircle(p, d, c, r); return dist(q[0], p) < 1e-7 ? q[1] : q[0]; };
const ortho = (a, b, c) => ll(a, perp(S(c, b)), c, perp(S(b, a)));
const bisDir = (v, a, b) => A(unit(S(a, v)), unit(S(b, v)));
const triAB = (Ad, Bd, c = 8) => { const Cd = 180 - Ad - Bd; const b = (c * Math.sin(rad(Bd))) / Math.sin(rad(Cd)); return { A: [0, 0], B: [c, 0], C: polar(b, Ad) }; };
const triSides = (a, b, c) => { const x = (b * b + c * c - a * a) / (2 * c); return { A: [0, 0], B: [c, 0], C: [x, sqrt(Math.max(0, b * b - x * x))] }; };
/** чертёж: все точки масштабируются на k, окружности {c, r} — тоже */
const F = (pts, o = {}, k = 1) => { const P = {}; for (const [n, v] of Object.entries(pts)) P[n] = [fix(v[0] * k), fix(v[1] * k)];
  return { type: "plane", pts: P, polys: o.polys || [], segs: o.segs || [], dashed: o.dashed || [], circles: (o.circles || []).map((c) => ({ c: c.c, r: fix(c.r * k) })), angles: o.angles || [], ticks: o.ticks || [], hide: o.hide || [] }; };
const rt = (at, from, to) => ({ at, from, to, right: true });

const TX = Object.fromEntries(T18.map(([s, t, a]) => [s, [t, a]]));
/** src, тип, шаги (пункт а — свой или общий из PA, затем пункт б), чертёж, числовая проверка [расчёт по координатам, значение ответа] */
const O = (src, ty, a, b, fig, v) => { const [text, ans] = TX[src]; return { src, ...task(18, text, `$${ans}$`, [...(a || PA[src]), ...b], fig), ty, _v: v }; };

export const ORIG18 = [
  // 1
  (() => { const T = triAB(55, 40); const Oc = circum(T.A, T.B, T.C), Rr = dist(Oc, T.A); const C1 = foot(T.C, T.A, T.B), N = second(T.C, S(C1, T.C), Oc, Rr);
    const B1 = LL(T.B, A(T.B, bisDir(T.B, T.A, T.C)), T.A, T.C), Mm = second(T.B, S(B1, T.B), Oc, Rr), Dd = LL(T.B, T.C, Mm, N), H = foot(T.B, Dd, N); const k = 7 / dist(T.B, H);
    return O(1, 35, [R`а) $\angle BAC=180^\circ-40^\circ-85^\circ=55^\circ$. Хорда $BM$ стягивает вписанный угол $BAM=\angle BAC+\angle CAM$, где $\angle CAM=\angle CBM=\dfrac{\angle B}{2}=20^\circ$ (вписанные углы, опирающиеся на дугу $CM$). Значит, $\angle BAM=55^\circ+20^\circ=75^\circ$.`,
        R`Хорда $CN$ стягивает вписанный угол $CBN=\angle CBA+\angle ABN$, где $\angle ABN=\angle ACN$ (опираются на дугу $AN$), а из прямоугольного треугольника $ACC_1$: $\angle ACN=\angle ACC_1=90^\circ-\angle A=35^\circ$. Значит, $\angle CBN=40^\circ+35^\circ=75^\circ$.`,
        R`Хорды $BM$ и $CN$ стягивают равные вписанные углы, поэтому $BM=CN$.`],
      [R`б) В треугольнике $BDN$: $\angle NBD=\angle NBC=75^\circ$ (пункт а), а $\angle BND=\angle BNM=\angle BAM=75^\circ$ (вписанные углы, опирающиеся на дугу $BM$). Значит, $\angle BDN=180^\circ-2\cdot75^\circ=30^\circ$ и треугольник $BDN$ равнобедренный: $DN=DB$.`,
        R`Из прямоугольного треугольника $BHD$: $DB=\dfrac{BH}{\sin30^\circ}=14$, поэтому $DN=14$ и $S_{BDN}=\dfrac12\cdot DN\cdot BH=\dfrac12\cdot14\cdot7=49$.`],
      F({ ...T, C1, B1, M: Mm, N, D: Dd, H, O: Oc }, { polys: [["A", "B", "C"]], segs: [["C", "N"], ["B", "M"], ["M", "D"], ["C", "D"], ["B", "N"], ["B", "H"]], circles: [{ c: "O", r: Rr }], angles: [rt("C1", "C", "B"), rt("H", "B", "D")], hide: ["O"] }), [area(T.B, Dd, N) * k * k, 49]); })(),
  // 2
  (() => { const T = triSides(5, 9, 6); const bis = bisDir(T.A, T.B, T.C); const Mm = LL(T.A, A(T.A, bis), T.B, T.C), N = LL(T.B, A(T.B, perp(bis)), T.A, T.C), P = incenter(T.A, T.B, T.C), Lc = LL(T.C, P, T.A, T.B);
    return O(2, 24, [R`а) В треугольнике $ABN$ биссектриса $AM$ является высотой, поэтому треугольник равнобедренный: $AN=AB=6$, и $NC=AC-AN=3$. По свойству биссектрисы $\dfrac{BM}{MC}=\dfrac{AB}{AC}=\dfrac{6}{9}=\dfrac23$, откуда $MC=\dfrac35\cdot BC=3$.`,
        R`Итак, $CN=CM=3$: треугольник $MCN$ равнобедренный, и его биссектриса из вершины $C$ является медианой, то есть делит $MN$ пополам.`],
      [R`б) Точка $P$ лежит на биссектрисе угла $C$, которая по пункту а) является серединным перпендикуляром к $MN$, поэтому $PN=PM$.`,
        R`$BM=BC-MC=2$. В треугольнике $ABM$ отрезок $BP$ — биссектриса угла $B$, поэтому $\dfrac{AP}{PM}=\dfrac{AB}{BM}=\dfrac62=3$. Значит, $AP:PN=AP:PM=3:1$.`],
      F({ ...T, M: Mm, N, P, L: Lc }, { polys: [["A", "B", "C"]], segs: [["A", "M"], ["B", "N"], ["M", "N"], ["C", "L"]], hide: ["L"] }, 1), [dist(T.A, P) / dist(P, N), 3]); })(),
  // 3
  (() => { const a = 4, h = (a * sqrt(15)) / 2; const P0 = { A: [0, h], B: [-a / 2, 0], C: [a / 2, 0] }; const P = A(P0.A, M(S(P0.B, P0.A), 0.25)), Q = A(P0.C, M(S(P0.A, P0.C), 0.25)), K = mid(P0.A, P0.B), Lm = mid(P0.A, P0.C), I = [0, h / 5];
    const ch = lineCircle(P, S(Q, P), I, h / 5), Xx = LL(P, Q, K, Lm); const k0 = (4 * sqrt(19)) / a;
    return O(3, 13, [R`а) Пусть $BC=a$, тогда $AB=AC=2a$; $K$ и $L$ — середины $AB$ и $AC$, $KL$ — средняя линия, $AK=AL=a$. Так как $AP=\dfrac a2$, точка $P$ — середина $AK$. Так как $CQ=\dfrac a2$, то $AQ=\dfrac{3a}{2}$ и $LQ=\dfrac a2$.`,
        R`Пусть прямая $PQ$ пересекает $KL$ в точке $X$. По теореме Менелая для треугольника $AKL$ и прямой $PQ$: $\dfrac{AP}{PK}\cdot\dfrac{KX}{XL}\cdot\dfrac{LQ}{QA}=1$, то есть $1\cdot\dfrac{KX}{XL}\cdot\dfrac{a/2}{3a/2}=1$, откуда $KX:XL=3:1$ — средняя линия делится в отношении $1:3$.`],
      [R`б) Введём координаты: $B\left(-\dfrac a2;0\right)$, $C\left(\dfrac a2;0\right)$, $A(0;h)$, где $h=\sqrt{4a^2-\dfrac{a^2}{4}}=\dfrac{a\sqrt{15}}{2}$. Радиус вписанной окружности $r=\dfrac{S}{p}=\dfrac{ah/2}{5a/2}=\dfrac h5$, её центр $I\left(0;\dfrac h5\right)$.`,
        R`$P=A+\dfrac14\overrightarrow{AB}=\left(-\dfrac a8;\dfrac{3h}{4}\right)$, $Q=C+\dfrac14\overrightarrow{CA}=\left(\dfrac{3a}{8};\dfrac h4\right)$; $\overrightarrow{PQ}=\left(\dfrac a2;-\dfrac h2\right)$. Уравнение прямой $PQ$: $h\left(x+\dfrac a8\right)+a\left(y-\dfrac{3h}{4}\right)=0$.`,
        R`Расстояние от $I$ до $PQ$: $d=\dfrac{\left|\frac{ah}{8}+a\left(\frac h5-\frac{3h}{4}\right)\right|}{\sqrt{h^2+a^2}}=\dfrac{\frac{17}{40}ah}{\sqrt{\frac{19}{4}a^2}}=\dfrac{17h}{20\sqrt{19}}$, а $r=\dfrac h5=\dfrac{4h}{20}$.`,
        R`Длина хорды: $2\sqrt{r^2-d^2}=2\cdot\dfrac{h}{20}\sqrt{16-\dfrac{289}{19}}=\dfrac{h}{10}\cdot\dfrac{\sqrt{15}}{\sqrt{19}}=\dfrac{a\sqrt{15}}{20}\cdot\dfrac{\sqrt{15}}{\sqrt{19}}=\dfrac{3a}{4\sqrt{19}}$. При $BC=a=4\sqrt{19}$ получаем $3$.`],
      F({ ...P0, P, Q, K, L: Lm, I, X1: ch[0], X2: ch[1], X: Xx }, { polys: [["A", "B", "C"]], segs: [["K", "L"], ["P", "Q"], ["X1", "X2"]], circles: [{ c: "I", r: h / 5 }], hide: ["I", "X1", "X2"] }, 1.4), [dist(ch[0], ch[1]) * k0, 3]); })(),
  // 4
  (() => { const C = [0, 0], Aa = [4 * sqrt(5), 0], B = [0, 8 * sqrt(5)], N = mid(Aa, B), Lp = second(C, [1, 1], N, 10), Mm = LL(Lp, N, C, B);
    return O(4, 23, null, [R`б) По пункту а) прямая $LN$ — серединный перпендикуляр к $AB$, поэтому треугольник $BNM$ прямоугольный: $BN=10$, $BM=\dfrac{BN}{\cos B}$. Из треугольника $ABC$: $\cos B=\dfrac{BC}{AB}=\dfrac{BC}{20}$, поэтому $BM=\dfrac{200}{BC}$.`,
        R`С другой стороны, $BM=BC-CM=BC-3\sqrt5$. Получаем $BC\left(BC-3\sqrt5\right)=200$, $BC^2-3\sqrt5\,BC-200=0$, $BC=\dfrac{3\sqrt5+\sqrt{45+800}}{2}=\dfrac{3\sqrt5+13\sqrt5}{2}=8\sqrt5$.`,
        R`$AC=\sqrt{400-320}=4\sqrt5$, $S_{ABC}=\dfrac12\cdot8\sqrt5\cdot4\sqrt5=80$.`],
      F({ A: Aa, B, C, N, L: Lp, M: Mm, O: N }, { polys: [["A", "B", "C"]], segs: [["C", "L"], ["L", "M"]], circles: [{ c: "N", r: 10 }], angles: [rt("C", "A", "B")], hide: ["O"] }, 0.42), [area(Aa, B, C), 80]); })(),
  // 5
  (() => { const B = [0, 0], C = [8, 0], Aa = polar(7, 120), H = ortho(Aa, B, C), A1 = foot(Aa, B, C), C1 = foot(C, Aa, B);
    return O(5, 1, null, [R`б) Точки $A_1$ и $C_1$ лежат на окружности с диаметром $AC$ (углы $AA_1C$ и $AC_1C$ прямые), поэтому $A_1C_1=AC\sin\angle A_1AC_1$. Угол $A_1AC_1=\angle BAA_1=90^\circ-\angle ABA_1=90^\circ-60^\circ=30^\circ$.`,
        R`По теореме косинусов $AC^2=7^2+8^2-2\cdot7\cdot8\cos120^\circ=169$, $AC=13$, и $A_1C_1=\dfrac{13}{2}$.`,
        R`Точки $A_1$ и $C_1$ лежат и на окружности с диаметром $BH$ (углы $BA_1H$ и $BC_1H$ прямые), поэтому $A_1C_1=BH\sin\angle A_1HC_1=BH\sin60^\circ$. Отсюда $BH=\dfrac{13/2}{\sqrt3/2}=\dfrac{13\sqrt3}{3}$.`],
      F({ A: Aa, B, C, H, A1, C1 }, { polys: [["A", "B", "C"]], segs: [["A", "H"], ["C", "H"]], dashed: [["B", "A1"], ["B", "C1"], ["B", "H"]], angles: [rt("A1", "A", "C"), rt("C1", "C", "A")] }, 0.7), [dist(B, H), (13 * sqrt(3)) / 3]); })(),
  // 6
  (() => { const Aa = [0, 0], C = [7, 0], xB = (9 - 25 + 49) / 14, B = [xB, -sqrt(9 - xB * xB)], xD = (64 - 25 + 49) / 14, Dd = [xD, sqrt(64 - xD * xD)], Oc = circum(Aa, B, C);
    return O(6, 2, [R`а) По теореме косинусов в треугольнике $ABC$: $\cos\angle ABC=\dfrac{AB^2+BC^2-AC^2}{2\cdot AB\cdot BC}=\dfrac{9+25-49}{30}=-\dfrac12$, то есть $\angle ABC=120^\circ$.`,
        R`В треугольнике $ADC$: $\cos\angle ADC=\dfrac{AD^2+CD^2-AC^2}{2\cdot AD\cdot CD}=\dfrac{64+25-49}{80}=\dfrac12$, то есть $\angle ADC=60^\circ$.`,
        R`Сумма противоположных углов $B$ и $D$ выпуклого четырёхугольника равна $180^\circ$, значит, около него можно описать окружность.`],
      [R`б) Для вписанного четырёхугольника верна теорема Птолемея: $AC\cdot BD=AB\cdot CD+BC\cdot AD$, то есть $7\cdot BD=3\cdot5+5\cdot8=55$, откуда $BD=\dfrac{55}{7}$.`],
      F({ A: Aa, B, C, D: Dd, O: Oc }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"]], circles: [{ c: "O", r: dist(Oc, Aa) }], hide: ["O"] }, 0.8), [dist(B, Dd), 55 / 7]); })(),
  // 7
  (() => { const yb = 6 * sqrt(3), y2 = -2 * sqrt(3), hx = sqrt(144 - y2 * y2); const B = [-6, yb], C = [6, yb], Aa = [-hx, y2], Dd = [hx, y2], H = [-6, y2], K = [-6, -yb], N = LL(C, K, Aa, Dd);
    return O(7, 16, [R`а) Высота $BH$ перпендикулярна основаниям, поэтому $BK\perp BC$ и $\angle CBK=90^\circ$. Вписанный прямой угол опирается на диаметр, значит, $CK$ — диаметр окружности.`,
        R`Угол $CAK$ опирается на диаметр $CK$, поэтому $\angle CAK=90^\circ$, то есть $AC\perp AK$.`],
      [R`б) $BC=2R\sin\angle BAC=24\sin30^\circ=12$. Так как $HN\parallel BC$, треугольники $KHN$ и $KBC$ подобны, и $S_{KBC}=S_{BHNC}+S_{KHN}=9S_{KHN}$, откуда $\dfrac{KH}{KB}=\dfrac13$.`,
        R`Из прямоугольного треугольника $KBC$ с гипотенузой $CK=24$: $BK=\sqrt{24^2-12^2}=12\sqrt3$, поэтому $KH=4\sqrt3$, $BH=8\sqrt3$.`,
        R`Прямая, проходящая через центр $O$ параллельно $BC$, — средняя линия треугольника $CBK$ ($O$ — середина $CK$), она делит $BK$ пополам: до неё от $B$ и от $K$ по $6\sqrt3$. Значит, основание $AD$ находится на расстоянии $BH-6\sqrt3=2\sqrt3$ от центра.`,
        R`$AD=2\sqrt{R^2-(2\sqrt3)^2}=2\sqrt{144-12}=2\sqrt{132}=4\sqrt{33}$.`],
      F({ A: Aa, B, C, D: Dd, H, K, N, O: [0, 0] }, { polys: [["A", "B", "C", "D"]], segs: [["B", "K"], ["C", "K"], ["A", "K"], ["A", "C"]], circles: [{ c: "O", r: 12 }], angles: [rt("H", "B", "D")], hide: ["O"] }, 0.33), [dist(Aa, Dd), 4 * sqrt(33)]); })(),
  // 8
  (() => { const T = triAB(60, 65); const H = ortho(T.A, T.B, T.C), B1 = foot(T.B, T.A, T.C), C1 = foot(T.C, T.A, T.B); const k = 4 / dist(T.A, H);
    return O(8, 0, null, [R`б) Из прямоугольного треугольника $AB_1H$: $AB_1=AH\cdot\sin\angle AHB_1=AH\cdot\sin\angle ACB$. Из прямоугольного треугольника $ABB_1$: $AB_1=AB\cdot\cos\angle BAC$. Значит, $AB\cdot\cos A=AH\cdot\sin C$.`,
        R`По теореме синусов $AB=2R\sin C$, $BC=2R\sin A$, где $R$ — радиус описанной окружности. Тогда $2R\sin C\cos A=AH\sin C$, откуда $2R=\dfrac{AH}{\cos A}$ и $BC=2R\sin A=AH\cdot\operatorname{tg}A$.`,
        R`$BC=4\cdot\operatorname{tg}60^\circ=4\sqrt3$.`],
      F({ ...T, H, B1, C1 }, { polys: [["A", "B", "C"]], segs: [["B", "B1"], ["C", "C1"], ["A", "H"]], angles: [rt("B1", "B", "C"), rt("C1", "C", "A")] }), [dist(T.B, T.C) * k, 4 * sqrt(3)]); })(),
  // 9
  (() => { const P = { A: [0, 0], D: [10, 0], B: [2, 4], C: [6, 4] }; const K = mid(P.A, P.B), Lm = mid(P.B, P.C), Mm = mid(P.C, P.D), N = mid(P.A, P.D);
    return O(9, 3, null, [R`б) По пункту а) $ABCD$ — трапеция с основаниями $BC=b$ и $AD=a$ и высотой $h$. Отрезок $KM$ — её средняя линия, $KM=\dfrac{a+b}{2}$, он делит высоту пополам.`,
        R`$S_{KBCM}=\dfrac{b+\frac{a+b}{2}}{2}\cdot\dfrac h2=\dfrac{(3b+a)h}{8}$, $S_{AKMD}=\dfrac{a+\frac{a+b}{2}}{2}\cdot\dfrac h2=\dfrac{(3a+b)h}{8}$.`,
        R`$\dfrac{3b+a}{3a+b}=\dfrac{11}{17}$, $51b+17a=33a+11b$, $40b=16a$, $\dfrac ba=\dfrac25$. Ответ: $BC:AD=2:5$.`],
      F({ ...P, K, L: Lm, M: Mm, N }, { polys: [["A", "B", "C", "D"]], segs: [["K", "M"], ["L", "N"]] }, 0.8), [(area(K, P.B, P.C, Mm) / area(P.A, K, Mm, P.D)) * 17 / 11 + dist(P.B, P.C) / dist(P.A, P.D), 1 + 0.4]); })(),
  // 10
  (() => { const B = [0, 0], C = [4, 0], Aa = [2, 4 * sqrt(2)], A1 = mid(B, C), C1 = foot(C, Aa, B);
    return O(10, 4, null, [R`б) По пункту а) $AB=AC$ и $AA_1\perp BC$. В прямоугольном треугольнике $BC_1C$ отрезок $C_1A_1$ — медиана к гипотенузе, поэтому $BC=2A_1C_1=4$.`,
        R`Площадь треугольника: $S=\dfrac12\cdot BC\cdot AA_1=\dfrac12\cdot AB\cdot CC_1$, откуда $AB=\dfrac{BC\cdot AA_1}{CC_1}=4\cdot\dfrac32=6$.`,
        R`$AA_1=\sqrt{AB^2-BA_1^2}=\sqrt{36-4}=4\sqrt2$, $S=\dfrac12\cdot4\cdot4\sqrt2=8\sqrt2$.`],
      F({ A: Aa, B, C, A1, C1, Q: mid(Aa, C) }, { polys: [["A", "B", "C"]], segs: [["A", "A1"], ["C", "C1"], ["A1", "C1"]], circles: [{ c: "Q", r: 3 }], angles: [rt("A1", "A", "C"), rt("C1", "C", "A")], hide: ["Q"] }, 0.9), [area(Aa, B, C) * (2 / dist(A1, C1)) ** 2, 8 * sqrt(2)]); })(),
  // 11
  (() => { const d = 119 / 13, h = sqrt(42.25 - (d / 2) ** 2); const Aa = [0, 0], Dd = [d, 0], B = [d / 2, h], C = [d / 2 + 6.5, h];
    return O(11, 5, null, [R`б) Треугольник $ABD$ равнобедренный с основанием $AD$, поэтому $BA=BD$; треугольник $BCD$ — с основанием $CD$, поэтому $BC=BD$. Значит, $BA=BC=BD=6{,}5$, и точки $A$, $C$, $D$ лежат на окружности с центром $B$ и радиусом $6{,}5$.`,
        R`Пусть $K$ — середина $AC$; в равнобедренном треугольнике $ABC$ $BK\perp AC$, $AK=6$, поэтому $\cos\angle BAC=\dfrac{6}{6{,}5}=\dfrac{12}{13}$, $\sin\angle BAC=\dfrac{5}{13}$.`,
        R`По пункту а) $\angle CAD=\angle BAC$. Вписанный в окружность радиуса $6{,}5$ угол $CAD$ опирается на хорду $CD$: $CD=2\cdot6{,}5\cdot\sin\angle CAD=13\cdot\dfrac{5}{13}=5$.`],
      F({ A: Aa, B, C, D: Dd }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"]], circles: [{ c: "B", r: 6.5 }] }, 0.75), [dist(C, Dd), 5]); })(),
  // 12
  (() => { const Aa = [0, 0], B = [6, 0], H = [4, 0], C = [4, 2 * sqrt(2)], Mm = mid(Aa, C), N = mid(B, C), P = LL(Aa, C, N, H), Q = LL(B, C, Mm, H);
    return O(12, 6, null, [R`б) $AB=6$, $AC^2=AH\cdot AB=24$, $AC=2\sqrt6$; $BC^2=BH\cdot AB=12$, $BC=2\sqrt3$.`,
        R`Треугольник $AMH$ равнобедренный ($MA=MH$), поэтому внешний угол $\angle HMC=2\angle A$; аналогично $\angle HNB=2\angle A$. $\cos2A=\dfrac{AC^2-BC^2}{AB^2}=\dfrac{24-12}{36}=\dfrac13>0$, поэтому $P$ лежит на продолжении $AC$ за точку $C$, а $Q$ — на продолжении $CB$ за точку $B$.`,
        R`В прямоугольном треугольнике $PHM$ ($\angle PHM=90^\circ$ по пункту а): $PM=\dfrac{MH}{\cos2A}=\dfrac{AC/2}{1/3}=3\sqrt6$. В треугольнике $QHN$: $QN=\dfrac{NH}{\cos2A}=3\cdot\dfrac{BC}{2}=3\sqrt3$, $CQ=CN+NQ=\sqrt3+3\sqrt3=4\sqrt3$.`,
        R`$CQ\perp PM$, поэтому $S_{PQM}=\dfrac12\cdot PM\cdot CQ=\dfrac12\cdot3\sqrt6\cdot4\sqrt3=18\sqrt2$.`],
      F({ A: Aa, B, C, H, M: Mm, N, P, Q }, { polys: [["A", "B", "C"], ["P", "Q", "M"]], segs: [["C", "H"], ["H", "P"], ["H", "Q"]], dashed: [["C", "P"], ["B", "Q"]], angles: [rt("C", "A", "B")] }, 0.75), [area(P, Q, Mm), 18 * sqrt(2)]); })(),
  // 13
  (() => { const T = triAB(60, 45, 12 * Math.sin(rad(75))); const H = ortho(T.A, T.B, T.C), Oc = circum(T.A, T.B, T.C), N = foot(T.B, T.A, T.C), Mm = foot(T.C, T.A, T.B);
    return O(13, 7, null, [R`б) $R=\dfrac{BC}{2\sin A}=\dfrac{6\sqrt3}{\sqrt3}=6$, и по пункту а) $AH=AO=6$.`,
        R`$AH\perp BC$, поэтому $\angle BAH=90^\circ-\angle B=45^\circ$. Треугольник $AOC$ равнобедренный с углом $\angle AOC=2\angle B=90^\circ$, поэтому $\angle OAC=45^\circ$. $\angle C=75^\circ$, и $\angle BAH+\angle OAC=90^\circ>60^\circ=\angle A$, значит, лучи $AH$ и $AO$ «перекрываются»: $\angle HAO=90^\circ-60^\circ=30^\circ$.`,
        R`$S_{AHO}=\dfrac12\cdot AH\cdot AO\cdot\sin30^\circ=\dfrac12\cdot6\cdot6\cdot\dfrac12=9$.`],
      F({ ...T, H, O: Oc, N, M: Mm }, { polys: [["A", "B", "C"], ["A", "H", "O"]], segs: [["B", "N"], ["C", "M"]], angles: [rt("N", "B", "C"), rt("M", "C", "A")] }, 0.7), [area(T.A, H, Oc), 9]); })(),
  // 14
  (() => { const t = 3, C = [0, 0], Aa = [4, 0], B = [0, t], Mm = [3, 0], Oc = [1.5, 0], N = foot(Oc, Aa, B); const k = 4 / dist(C, N);
    return O(14, 8, null, [R`б) Пусть $AM=x$, $MC=3x$; тогда радиус $r=ON=OC=\dfrac{3x}{2}$, $AO=AM+MO=\dfrac{5x}{2}$. Радиус $ON\perp AB$, и из прямоугольного треугольника $AON$: $\sin A=\dfrac{ON}{AO}=\dfrac35$, $\cos A=\dfrac45$, $\operatorname{tg}A=\dfrac34$, $AN=AO\cos A=2x$.`,
        R`$\angle CON=180^\circ-\angle AON=90^\circ+\angle A$. По теореме косинусов в треугольнике $CON$: $CN^2=2r^2(1+\sin A)=2\cdot\dfrac{9x^2}{4}\cdot\dfrac85=\dfrac{36}{5}x^2=16$, откуда $x^2=\dfrac{20}{9}$.`,
        R`$BN=BC=AC\operatorname{tg}A=4x\cdot\dfrac34=3x$, $S_{BON}=\dfrac12\cdot BN\cdot ON=\dfrac12\cdot3x\cdot\dfrac{3x}{2}=\dfrac94x^2$. Расстояние от $N$ до $AC$ равно $AN\sin A=\dfrac{6x}{5}$, $S_{OMN}=\dfrac12\cdot OM\cdot\dfrac{6x}{5}=\dfrac{9}{10}x^2$.`,
        R`$S_{BOMN}=S_{BON}+S_{OMN}=\left(\dfrac94+\dfrac9{10}\right)x^2=\dfrac{63}{20}\cdot\dfrac{20}{9}=7$.`],
      F({ A: Aa, B, C, M: Mm, O: Oc, N }, { polys: [["A", "B", "C"]], segs: [["C", "N"], ["M", "N"], ["B", "O"]], circles: [{ c: "O", r: 1.5 }], angles: [rt("C", "A", "B")] }, 1.6), [area(B, Oc, Mm, N) * k * k, 7]); })(),
  // 15
  (() => { const C = [0, 0], Aa = [0, 5], B = [3, 0], Mm = [0, 3], N = [-5, 0], P = LL(C, [1, 1], Aa, B), Q = LL(C, [-1, 1], N, Mm);
    return O(15, 9, null, [R`б) Длина биссектрисы прямого угла в прямоугольном треугольнике с катетами $p$ и $q$: $\ell=\dfrac{pq\sqrt2}{p+q}$ (площадь треугольника равна сумме площадей двух частей: $\dfrac12pq=\dfrac12\ell(p+q)\sin45^\circ$).`,
        R`В треугольнике $ACB$ катеты $5$ и $3$: $CP=\dfrac{15\sqrt2}{8}$. В треугольнике $NCM$ катеты $CN=AC=5$ и $CM=BC=3$: $CQ=\dfrac{15\sqrt2}{8}$.`,
        R`По пункту а) $\angle PCQ=90^\circ$, поэтому $PQ=\sqrt{CP^2+CQ^2}=CP\sqrt2=\dfrac{15}{4}=3{,}75$.`],
      F({ A: Aa, B, C, M: Mm, N, P, Q }, { polys: [["A", "B", "C"], ["N", "C", "M"]], segs: [["C", "P"], ["C", "Q"], ["P", "Q"]], angles: [rt("C", "B", "A")] }, 0.9), [dist(P, Q), 3.75]); })(),
  // 16
  (() => { const phi = Math.atan(0.5), Aa = [0, 0], C = [8, 0]; const B = ll(Aa, [Math.cos(2 * phi), Math.sin(2 * phi)], C, [Math.cos(-phi), Math.sin(-phi)]), Dd = A(Aa, S(C, B)), Lp = ll(Aa, [Math.cos(phi), Math.sin(phi)], B, S(C, B)), E = ll(C, S(Dd, C), mid(Aa, C), perp(S(C, Aa)));
    return O(16, 10, null, [R`б) $\angle LAC=\angle LCA=\alpha$, значит, $LA=LC$, и $L$ лежит на серединном перпендикуляре к $AC$. Точка $E$ ($EA=EC$) тоже лежит на нём, поэтому прямая $EL$ — серединный перпендикуляр к $AC$; пусть $K$ — середина $AC$, тогда $EL=LK+KE$.`,
        R`$\operatorname{tg}\alpha=\operatorname{tg}\angle BCA=\dfrac12$. Из прямоугольного треугольника $LKC$: $LK=KC\operatorname{tg}\alpha=4\cdot\dfrac12=2$.`,
        R`$\angle ACD=\angle BAC=2\alpha$ (накрест лежащие при $AB\parallel CD$), $\operatorname{tg}2\alpha=\dfrac{2\cdot\frac12}{1-\frac14}=\dfrac43$. Из прямоугольного треугольника $EKC$: $KE=KC\operatorname{tg}2\alpha=4\cdot\dfrac43=\dfrac{16}{3}$.`,
        R`$EL=2+\dfrac{16}{3}=\dfrac{22}{3}$.`],
      F({ A: Aa, B, C, D: Dd, L: Lp, E }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["A", "L"], ["A", "E"], ["C", "E"], ["E", "L"]], dashed: [["D", "E"]] }, 0.8), [dist(E, Lp), 22 / 3]); })(),
  // 17
  (() => { const T = triSides(sqrt(37), 3, 4); const mBC = mid(T.B, T.C), n = unit(perp(S(T.C, T.B))), s = (sqrt(37) * sqrt(3)) / 2; const c1 = A(mBC, M(n, s)), c2 = A(mBC, M(n, -s)); const Dd = X(S(T.C, T.B), S(T.A, T.B)) * X(S(T.C, T.B), S(c1, T.B)) < 0 ? c1 : c2;
    const Oc = circum(T.A, T.B, T.C), P = LL(T.A, Dd, T.B, T.C);
    return O(17, 11, [R`а) По теореме косинусов $\cos\angle BAC=\dfrac{AB^2+AC^2-BC^2}{2\cdot AB\cdot AC}=\dfrac{16+9-37}{24}=-\dfrac12$, то есть $\angle BAC=120^\circ$.`,
        R`В равностороннем треугольнике $\angle BDC=60^\circ$. Точки $A$ и $D$ лежат по разные стороны от $BC$, четырёхугольник $ABDC$ выпуклый, и $\angle BAC+\angle BDC=180^\circ$ — около него можно описать окружность.`],
      [R`б) Пусть $O$ — центр окружности, $P=AD\cap BC$, $K$ — середина $BC$. $R=\dfrac{BC}{2\sin\angle BDC}=\dfrac{\sqrt{37}}{\sqrt3}$. Центр $O$ лежит на серединном перпендикуляре к $BC$, и $OK=R\cos60^\circ=\dfrac{\sqrt{37}}{2\sqrt3}$.`,
        R`Вписанные углы $BAD$ и $BCD$ опираются на дугу $BD$: $\angle BAD=60^\circ$; аналогично $\angle DAC=\angle DBC=60^\circ$. Значит, $AP$ — биссектриса угла $BAC$ и $\dfrac{BP}{PC}=\dfrac{AB}{AC}=\dfrac43$, $BP=\dfrac47\sqrt{37}$.`,
        R`$PK=BP-BK=\sqrt{37}\left(\dfrac47-\dfrac12\right)=\dfrac{\sqrt{37}}{14}$. Так как $OK\perp BC$: $OP^2=OK^2+PK^2=\dfrac{37}{12}+\dfrac{37}{196}=\dfrac{37\cdot208}{2352}=\dfrac{481}{147}$, $OP=\dfrac{\sqrt{481}}{7\sqrt3}$.`],
      F({ ...T, D: Dd, O: Oc, P }, { polys: [["A", "B", "D", "C"]], segs: [["A", "D"], ["B", "C"], ["P", "O"]], circles: [{ c: "O", r: dist(Oc, T.A) }] }, 0.9), [dist(P, Oc), sqrt(481) / (7 * sqrt(3))]); })(),
  // 18
  (() => { const C = [0, 0], Aa = [7, 0], B = [0, 24], Mm = mid(Aa, B), N = mid(B, C), Lp = ll(Aa, bisDir(Aa, B, C), Mm, S(N, Mm));
    return O(18, 12, null, [R`б) Отношение площадей подобных треугольников равно квадрату коэффициента подобия: $\dfrac{S_{BLC}}{S_{AML}}=\left(\dfrac{BC}{AL}\right)^2$. Обозначим $\angle BAC=\alpha$. Из прямоугольного треугольника $ALB$: $AL=AB\cos\dfrac{\alpha}{2}$; $BC=AB\sin\alpha$.`,
        R`$\dfrac{BC^2}{AL^2}=\dfrac{\sin^2\alpha}{\cos^2\frac{\alpha}{2}}=\dfrac{1-\cos^2\alpha}{\frac{1+\cos\alpha}{2}}=2(1-\cos\alpha)=2\left(1-\dfrac{7}{25}\right)=\dfrac{36}{25}$.`,
        R`Итак, $S_{BLC}:S_{AML}=36:25$ (если делить площадь $AML$ на площадь $BLC$, получится $\dfrac{25}{36}$).`],
      F({ A: Aa, B, C, M: Mm, N, L: Lp }, { polys: [["A", "B", "C"], ["A", "M", "L"], ["B", "L", "C"]], segs: [["M", "L"]], angles: [rt("C", "A", "B")] }, 0.3), [area(B, Lp, C) / area(Aa, Mm, Lp), 36 / 25]); })(),
  // 19
  (() => { const C = [0, 0], Aa = [8, 0], B = [0, 15], Mm = A(Aa, M(S(B, Aa), 0.4)), N = M(B, 0.4), I = [3, 3], Lp = foot(I, Mm, N);
    return O(19, 13, null, [R`б) $MN=ML+LN=\dfrac95+3=\dfrac{24}{5}$, а по пункту а) $MN=\dfrac35AC$, поэтому $AC=8$, $AB+BC=32$, полупериметр $p=20$.`,
        R`Пусть окружность касается $AB$ в точке $K$; тогда $BK=p-AC=12$ и $MK=ML=\dfrac95$ (отрезки касательных). Точка $M$ лежит между $B$ и $K$, поэтому $BM=BK-MK=\dfrac{51}{5}$, $AB=\dfrac53BM=17$, $BC=32-17=15$.`,
        R`$8^2+15^2=17^2$, треугольник $ABC$ прямоугольный с прямым углом $C$, и $r=\dfrac{AC+BC-AB}{2}=\dfrac{8+15-17}{2}=3$.`],
      F({ A: Aa, B, C, M: Mm, N, L: Lp, I }, { polys: [["A", "B", "C"]], segs: [["M", "N"]], circles: [{ c: "I", r: 3 }], hide: ["I"] }, 0.5), [I[1] + Math.abs(dist(Mm, Lp) - 1.8) + Math.abs(dist(Lp, N) - 3) + Math.abs(distL(I, Mm, N) - 3), 3]); })(),
  // 20
  (() => { const Aa = [-3, -3], B = [3, -3], C = [3, 3], Dd = [-3, 3], E = second(C, polar(1, 195), [0, 0], 3 * sqrt(2)), K = LL(C, E, B, Dd);
    return O(20, 14, null, [R`б) Пусть $\angle ECD=\varphi=15^\circ$, $CD=a$. В треугольнике $CKD$: $\angle CDK=45^\circ$, $\angle CKD=180^\circ-45^\circ-\varphi=120^\circ$, по теореме синусов $CK=\dfrac{a\sin45^\circ}{\sin120^\circ}$.`,
        R`Из пункта а) $CE=\dfrac{a^2}{CK}$, поэтому $\dfrac{CE}{CK}=\dfrac{a^2}{CK^2}=\dfrac{\sin^2120^\circ}{\sin^245^\circ}=\dfrac{3/4}{1/2}=\dfrac32$.`,
        R`$KE=CE-CK=\dfrac12CK$, то есть $CK:KE=2$.`],
      F({ A: Aa, B, C, D: Dd, E, K, O: [0, 0] }, { polys: [["A", "B", "C", "D"]], segs: [["B", "D"], ["C", "E"]], circles: [{ c: "O", r: 3 * sqrt(2) }], hide: ["O"] }, 0.9), [dist(C, K) / dist(K, E), 2]); })(),
  // 21
  (() => { const Aa = [0, 0], Dd = [15, 0], B = [0, 12], C = [10, 12], Oc = [6, 6], Mm = LL(Dd, Oc, Aa, B), K = LL(C, Oc, Aa, Dd);
    return O(21, 15, null, [R`б) Пусть $r$ — радиус окружности; $AB=2r$ (высота трапеции, описанной около окружности, равна диаметру). Отрезки касательных из $D$ равны $AD-r=15-r$, из $C$: $BC-r=10-r$, поэтому $CD=25-2r$.`,
        R`Проведя высоту $CH$, получим $CD^2=CH^2+DH^2=4r^2+(AD-BC)^2=4r^2+25$. Приравняем: $(25-2r)^2=4r^2+25$, откуда $100r=600$ и $r=6$.`,
        R`Пусть $T$ — точка касания с $AD$; $OT\perp AD$, $OT=AT=6$, $TD=9$. Треугольники $AMD$ и $TOD$ подобны: $\dfrac{AM}{OT}=\dfrac{AD}{TD}$, $AM=\dfrac{6\cdot15}{9}=10$.`,
        R`Расстояние от $O$ до прямой $AB$ равно $r=6$, поэтому $S_{AOM}=\dfrac12\cdot AM\cdot r=\dfrac12\cdot10\cdot6=30$.`],
      F({ A: Aa, B, C, D: Dd, O: Oc, M: Mm, K }, { polys: [["A", "B", "C", "D"], ["A", "O", "M"]], segs: [["D", "M"], ["C", "K"]], circles: [{ c: "O", r: 6 }], angles: [rt("A", "D", "B")] }, 0.5), [area(Aa, Oc, Mm), 30]); })(),
  // 22
  (() => { const a = 5.8, b = 4.8, h = sqrt(99); const Aa = [-a, 0], Dd = [a, 0], B = [-b, h], C = [b, h], Fp = A(Aa, M(S(B, Aa), 0.8)), E = LL(Fp, A(Fp, S(Dd, C)), Aa, Dd);
    return O(22, 20, [R`а) Пусть $\angle ADC=\delta$; в равнобедренной трапеции $\angle BAD=\delta$, $\angle BCD=180^\circ-\delta$. Четырёхугольник $FCDE$ — трапеция ($FE\parallel CD$) с равными боковыми сторонами $FC=ED$; она не параллелограмм (иначе $FC\parallel AD$, и $F$ совпала бы с $B$), значит, она равнобедренная: $\angle FCD=\angle EDC=\delta$.`,
        R`Тогда $\angle BCF=\angle BCD-\angle FCD=180^\circ-2\delta$. В треугольнике $AFE$: $\angle FAE=\delta$, $\angle AEF=\angle ADC=\delta$ (соответственные углы при $FE\parallel CD$), поэтому $\angle AFE=180^\circ-2\delta=\angle BCF$.`],
      [R`б) Треугольник $AFE$ равнобедренный: $AF=FE=8$. Пусть $BF=x$, $ED=FC=5x$, $c=\cos\delta$. Тогда $AB=8+x$, $AE=16c$, $AD=16c+5x$, $BC=AD-2AB\cdot c=5x-2xc$.`,
        R`Из треугольника $BCF$ ($\angle B=180^\circ-\delta$): $FC^2=BF^2+BC^2+2\cdot BF\cdot BC\cdot c$, то есть $25x^2=x^2+x^2(5-2c)^2+2x^2(5-2c)c$, откуда $26-10c=25$ и $c=\dfrac1{10}$, $\sin\delta=\dfrac{3\sqrt{11}}{10}$.`,
        R`$S_{FCDE}=S_{ABCD}-S_{AFE}-S_{FBC}$: $S_{ABCD}=\dfrac{AD+BC}{2}\cdot AB\sin\delta=\dfrac{1{,}6+9{,}8x}{2}(8+x)\cdot\dfrac{3\sqrt{11}}{10}$, $S_{AFE}=\dfrac12\cdot64\sin2\delta=1{,}92\sqrt{11}$, $S_{FBC}=\dfrac12\cdot x\cdot4{,}8x\sin\delta=0{,}72\sqrt{11}x^2$.`,
        R`Уравнение $S_{FCDE}=27\sqrt{11}$ после упрощения: $0{,}75x^2+12x-27=0$, $x^2+16x-36=0$, $x=2$. Тогда $AD=11{,}6$, $BC=9{,}6$, $AB=10$, высота $10\cdot\dfrac{3\sqrt{11}}{10}=3\sqrt{11}$.`,
        R`$S_{ABCD}=\dfrac{11{,}6+9{,}6}{2}\cdot3\sqrt{11}=31{,}8\sqrt{11}=\dfrac{159\sqrt{11}}{5}$.`],
      F({ A: Aa, B, C, D: Dd, F: Fp, E }, { polys: [["A", "B", "C", "D"]], segs: [["F", "E"], ["F", "C"]] }, 0.55), [area(Aa, B, C, Dd), (159 * sqrt(11)) / 5]); })(),
  // 23
  (() => { const T = triAB(35, 80); const Oc = circum(T.A, T.B, T.C), Rr = dist(Oc, T.A), N = A(Oc, S(Oc, T.B)), H = foot(T.B, T.A, T.C), K = second(T.B, S(H, T.B), Oc, Rr);
    return O(23, 16, null, [R`б) $\angle B=180^\circ-35^\circ-65^\circ=80^\circ$. Угол $BKN$ опирается на диаметр, поэтому $NK\perp BK$. По пункту а) $\angle ABN=90^\circ-\angle C=25^\circ$, а $\angle CBK=\angle CBH=90^\circ-\angle C=25^\circ$; $\angle ABK=90^\circ-\angle A=55^\circ$.`,
        R`Угол между хордами $BK$ и $BN$: $\angle KBN=\angle ABK-\angle ABN=55^\circ-25^\circ=30^\circ$. Хорда $KN=2R\sin\angle KBN=2\cdot12\cdot\sin30^\circ=12$.`],
      F({ ...T, O: Oc, N, H, K }, { polys: [["A", "B", "C"]], segs: [["B", "N"], ["B", "K"], ["K", "N"], ["A", "N"], ["C", "K"]], circles: [{ c: "O", r: Rr }], angles: [rt("H", "B", "C")], hide: ["O"] }, 0.9), [(dist(K, N) * 12) / Rr, 12]); })(),
  // 24
  (() => { const Aa = [0, 0], C = [8, 0], B = [4, 3], H = foot(Aa, B, C), K = foot(H, Aa, B), Mm = foot(H, Aa, C);
    return O(24, 17, null, [R`б) $AB=BC=5$, $AC=8$; высота из $B$ делит основание пополам, поэтому $\cos\angle C=\dfrac45$, $\sin\angle C=\dfrac35$.`,
        R`Из прямоугольного треугольника $AHC$: $AH=AC\sin\angle C=\dfrac{24}{5}$. В прямоугольном треугольнике $AMH$ угол $AHM$ равен $\angle C$ (пункт а), поэтому $AM=AH\sin\angle C=\dfrac{24}{5}\cdot\dfrac35=\dfrac{72}{25}=2{,}88$.`,
        R`По пункту а) $MK=AM=2{,}88$.`],
      F({ A: Aa, B, C, H, K, M: Mm }, { polys: [["A", "B", "C"]], segs: [["A", "H"], ["H", "K"], ["H", "M"], ["M", "K"]], dashed: [["B", "H"]], angles: [rt("H", "A", "B"), rt("M", "H", "C"), rt("K", "H", "B")] }), [dist(Mm, K), 2.88]); })(),
  // 25
  (() => { const al = Math.asin(7 / 25), c = Math.cos(al), a = 3, d = (-2 * a * c + sqrt((2 * a * c) ** 2 - 4 * (a * a - 49))) / 2; const Aa = [0, 0], Dd = [d, 0], B = polar(a, (al * 180) / PI), C = A(B, Dd), N = [2 * C[0] - Dd[0], 0], dir = unit(S(Dd, C)), Mm = A(Dd, M(dir, -2 * D(S(Dd, Aa), dir)));
    return O(25, 18, null, [R`б) Из равенства треугольников $BCN$ и $MAB$: $\angle CBN=\angle AMB$ и $\angle CNB=\angle ABM$. В треугольнике $MAB$ сумма углов при $M$ и $B$ равна $\alpha=\angle BAD$, поэтому $\angle ABM+\angle CBN=\alpha$ и $\angle MBN=\angle ABC-\alpha=180^\circ-2\alpha$.`,
        R`По теореме косинусов $BM^2=AB^2+AM^2+2\cdot AB\cdot AM\cos\alpha=AB^2+AD^2+2\cdot AB\cdot AD\cos\alpha=AC^2$, то есть $BM=BN=AC=7$.`,
        R`В равнобедренном треугольнике $MBN$ углы при основании равны $\alpha$, $MN=2\cdot BM\cos\alpha$. $\cos\alpha=\sqrt{1-\dfrac{49}{625}}=\dfrac{24}{25}$ (угол острый), $MN=2\cdot7\cdot\dfrac{24}{25}=\dfrac{336}{25}=13{,}44$.`],
      F({ A: Aa, B, C, D: Dd, N, M: Mm }, { polys: [["A", "B", "C", "D"]], segs: [["D", "N"], ["D", "M"], ["B", "M"], ["B", "N"], ["M", "N"], ["C", "N"], ["A", "M"]] }, 1.1), [dist(Mm, N), 13.44]); })(),
  // 26
  (() => { const al = Math.acos(0.2), Aa = [0, 0], Dd = [6, 0], B = polar(6, (al * 180) / PI), C = A(B, Dd), Mm = A(Aa, M(S(C, Aa), 1 / 3)), N = A(B, M(S(Dd, B), 1 / 4)), Xp = [Mm[0], 0]; const k = 5 / dist(Mm, N);
    return O(26, 19, [R`а) Пусть сторона ромба $a$, $\angle BAD=\alpha$. Введём координаты: $A(0;0)$, $D(a;0)$, $B(a\cos\alpha;a\sin\alpha)$, $C(a+a\cos\alpha;a\sin\alpha)$.`,
        R`$M=A+\dfrac13\overrightarrow{AC}$, $x_M=\dfrac{a(1+\cos\alpha)}{3}$; $N=B+\dfrac14\overrightarrow{BD}$, $x_N=a\cos\alpha+\dfrac{a(1-\cos\alpha)}{4}$. Прямая $MN$ перпендикулярна $AD$, поэтому $x_M=x_N$.`,
        R`$4(1+\cos\alpha)=12\cos\alpha+3(1-\cos\alpha)$, откуда $5\cos\alpha=1$, $\cos\angle BAD=\dfrac15$.`],
      [R`б) $MN=y_N-y_M=a\sin\alpha\left(\dfrac34-\dfrac13\right)=\dfrac{5}{12}a\sin\alpha=5$, откуда $a\sin\alpha=12$ — это высота ромба.`,
        R`$\sin\alpha=\sqrt{1-\dfrac1{25}}=\dfrac{2\sqrt6}{5}$, $a=\dfrac{12}{\sin\alpha}=5\sqrt6$, $S=a\cdot a\sin\alpha=5\sqrt6\cdot12=60\sqrt6$.`],
      F({ A: Aa, B, C, D: Dd, M: Mm, N, X: Xp }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"], ["X", "N"]], angles: [rt("X", "N", "D")], hide: ["X"] }, 0.8), [area(Aa, B, C, Dd) * k * k, 60 * sqrt(6)]); })(),
  // 29
  (() => { const Aa = [0, 0], B = [0, 6], C = [12, 6], Dd = [15, 0], Mm = [3, 6], Oc = LL(Aa, C, B, Dd);
    return O(29, 34, null, [R`б) Пусть $BM=x$, $BC=4x$, $MC=3x$. Пусть $Q$ — центр окружности (середина $AD$), $QH$ — перпендикуляр к хорде $MC$, $H$ — её середина: $BH=x+\dfrac32x=\dfrac52x$. $ABHQ$ — прямоугольник, поэтому радиус $R=AQ=BH=\dfrac52x$, $AD=5x$, $QH=AB=6$.`,
        R`Из прямоугольного треугольника $QHC$: $R^2=QH^2+HC^2$, $\dfrac{25}{4}x^2=36+\dfrac94x^2$, $x=3$. Тогда $BC=12$, $AD=15$.`,
        R`Треугольники $BOC$ и $DOA$ подобны с коэффициентом $\dfrac{BC}{AD}=\dfrac45$, поэтому $BO:OD=4:5$. $S_{ABD}=\dfrac12\cdot AD\cdot AB=45$, $S_{AOB}=S_{ABD}\cdot\dfrac{BO}{BD}=45\cdot\dfrac49=20$.`],
      F({ A: Aa, B, C, D: Dd, M: Mm, O: Oc, Q: [7.5, 0] }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"], ["A", "M"]], circles: [{ c: "Q", r: 7.5 }], angles: [rt("A", "D", "B")], hide: ["Q"] }, 0.5), [area(Aa, Oc, B), 20]); })(),
  // 33
  (() => { const h = 35 / 6, r = h / 2, Aa = [0, 0], Dd = [7, 0], B = [0, h], C = [5, h], Oc = [r, r];
    return O(33, 21, null, [R`б) Пусть $AD=7$, $BC=5$ (большее основание — $AD$). Трапеция описана около окружности, поэтому $AB+CD=AD+BC=12$. $AB\perp AD$ — высота, $AB=h$; проведя высоту $CH$, получим $CD=\sqrt{h^2+(7-5)^2}=\sqrt{h^2+4}$.`,
        R`$h+\sqrt{h^2+4}=12$, $h^2+4=144-24h+h^2$, $h=\dfrac{140}{24}=\dfrac{35}{6}$.`,
        R`$S=\dfrac{AD+BC}{2}\cdot h=6\cdot\dfrac{35}{6}=35$.`],
      F({ A: Aa, B, C, D: Dd, O: Oc }, { polys: [["A", "B", "C", "D"]], segs: [["A", "O"], ["D", "O"], ["B", "O"], ["C", "O"]], circles: [{ c: "O", r }], angles: [rt("A", "D", "B")] }, 0.9), [area(Aa, B, C, Dd), 35]); })(),
  // 34
  (() => { const B = [-6, 0], Dd = [6, 0], C = [0, -6], Aa = second(B, polar(1, 60), [0, 0], 6), I = incenter(Aa, B, Dd);
    return O(34, 22, null, [R`б) $BD$ — диаметр, поэтому $\angle BCD=\angle BAD=90^\circ$. Треугольник $BCD$ прямоугольный равнобедренный: $BD=BC\sqrt2=12$, $AD=\sqrt{BD^2-AB^2}=\sqrt{144-36}=6\sqrt3$.`,
        R`Равные хорды $BC=CD$ стягивают равные дуги, поэтому $AC$ — биссектриса угла $BAD$, и центр $O$ вписанной окружности треугольника $ABD$ лежит на $AC$. $\angle OCD=\angle ACD=\angle ABD$ (опираются на дугу $AD$).`,
        R`$\angle COD=\angle CAD+\angle ADO=\dfrac{\angle A}{2}+\dfrac{\angle D}{2}$ (внешний угол треугольника $AOD$), $\angle CDO=\angle CDB+\angle BDO=\angle CAB+\dfrac{\angle D}{2}=\dfrac{\angle A}{2}+\dfrac{\angle D}{2}$. Значит, $CO=CD=6\sqrt2$.`,
        R`$\sin\angle ABD=\dfrac{AD}{BD}=\dfrac{\sqrt3}{2}$, $S_{COD}=\dfrac12\cdot CO\cdot CD\cdot\sin\angle OCD=\dfrac12\cdot72\cdot\dfrac{\sqrt3}{2}=18\sqrt3$.`],
      F({ A: Aa, B, C, D: Dd, O: I, Q: [0, 0] }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"], ["C", "O"], ["D", "O"]], circles: [{ c: "Q", r: 6 }], hide: ["Q"] }, 0.75), [area(C, I, Dd), 18 * sqrt(3)]); })(),
  // 40
  (() => { const Aa = [0, 0], Dd = [32, 0], B = [8, 6], C = [24, 6], Oc = LL(Aa, C, B, Dd), H = [24, 0], K = mid(Oc, Dd);
    return O(40, 20, null, [R`б) Треугольники $BOC$ и $DOA$ подобны с коэффициентом $\dfrac12$, поэтому $OD=\dfrac23BD$. Пусть $K$ — середина $OD$; тогда $DK=\dfrac13BD$. Пусть $BB_1$ — высота; прямая через $K$, параллельная $BB_1$, отсекает $\dfrac{DK}{DB}=\dfrac13$ от отрезка $DB_1=\dfrac32BC$, то есть попадает в точку $H$ ($DH=\dfrac{BC}{2}$): точка $K$ лежит на высоте $CH$, и $KH=\dfrac13CH$.`,
        R`$DH=\dfrac{BC}{2}=8$, $CH=\sqrt{CD^2-DH^2}=\sqrt{100-64}=6$. Искомое расстояние $CK=CH-KH=\dfrac23CH=4$.`],
      F({ A: Aa, B, C, D: Dd, O: Oc, H, K }, { polys: [["A", "B", "C", "D"]], segs: [["A", "C"], ["B", "D"], ["C", "H"]], angles: [rt("H", "C", "D")] }, 0.3), [dist(C, K), 4]); })(),
  // 42
  (() => { const Aa = [0, 0], B = [4, 0], C = [4, 4], Dd = [0, 4], Oc = [2, 2], Mm = [1, 0], N = [0, 4 / 3], P = [-2, 4], Q = [4, 1];
    return O(42, 33, null, [R`б) Пусть сторона квадрата $4$; тогда $AM=1$, $MB=3$. Точки касания $K$ и $T$ со сторонами $AB$ и $AD$ — их середины: $AK=AT=2$, $MK=1$. Пусть $AN=n$; тогда $NT=2-n$ и $MN=MK+NT=3-n$. По теореме Пифагора $(3-n)^2=1+n^2$, $n=\dfrac43$.`,
        R`Координаты: $A(0;0)$, $B(4;0)$, $C(4;4)$, $D(0;4)$, центр $O(2;2)$, $M(1;0)$, $N\left(0;\dfrac43\right)$. Прямая $MN$: $x+\dfrac{3y}{4}=1$; при $y=4$ получаем $x=-2$: $P(-2;4)$.`,
        R`Прямая $PO$: $\overrightarrow{PO}=(4;-2)$. Точка $Q=P+t\cdot\overrightarrow{PO}$ на $BC$ ($x=4$): $t=\dfrac32$, $y_Q=4-3=1$. $BQ=1$, $QC=3$, прямая делит $BC$ в отношении $1:3$, считая от $B$.`],
      F({ A: Aa, B, C, D: Dd, O: Oc, M: Mm, N, P, Q }, { polys: [["A", "B", "C", "D"]], segs: [["P", "M"], ["P", "Q"]], dashed: [["P", "D"]], circles: [{ c: "O", r: 2 }] }, 1.2), [dist(B, Q) / dist(Q, C), 1 / 3]); })(),
  // 44
  (() => { const B = [0, 0], C = [4 * sqrt(3), 0], Aa = [2 * sqrt(3), 2], Dd = LL(B, polar(1, 15), Aa, C), H = [Dd[0], 0], E = [Dd[1] / Math.tan(rad(30)), Dd[1]], Fp = [E[0], 0];
    return O(44, 30, null, [R`б) $AB=4$; в треугольнике $ABD$: $\angle A=120^\circ$, $\angle ABD=15^\circ$, $\angle ADB=45^\circ$. По теореме синусов $BD=\dfrac{AB\sin120^\circ}{\sin45^\circ}=4\cdot\dfrac{\sqrt3}{\sqrt2}=2\sqrt6$.`,
        R`$\sin15^\circ=\dfrac{\sqrt6-\sqrt2}{4}$, $DH=BD\sin15^\circ=2\sqrt6\cdot\dfrac{\sqrt6-\sqrt2}{4}=3-\sqrt3$.`,
        R`$S_{DEFH}=FH\cdot DH=2DH^2=2(12-6\sqrt3)=24-12\sqrt3$.`],
      F({ A: Aa, B, C, D: Dd, E, F: Fp, H }, { polys: [["A", "B", "C"], ["D", "E", "F", "H"]], segs: [["B", "D"]] }, 1.1), [area(Dd, E, Fp, H), 24 - 12 * sqrt(3)]); })(),
  // 45
  (() => { const B = [0, 0], C = [9, 0], Aa = polar(7, 60), I = incenter(Aa, B, C), Mm = foot(I, Aa, C);
    return O(45, 13, [R`а) Пусть $I$ — центр вписанной окружности, $r$ — её радиус. $BI$ — биссектриса угла $B$, расстояние от $I$ до $BC$ равно $r$, поэтому $BI=\dfrac{r}{\sin30^\circ}=2r$.`,
        R`По неравенству треугольника для точек $B$, $I$, $M$: $BM\le BI+IM=2r+r=3r$.`],
      [R`б) В треугольнике $BIM$: $BI=2r$, $IM=r$, $BM=2{,}5r$. Радиус $IM$ перпендикулярен касательной $AC$, поэтому угол $BMC$ отличается от угла $BMI$ на $90^\circ$, и $\sin\angle BMC=\cos\angle BMI$.`,
        R`По теореме косинусов: $\cos\angle BMI=\dfrac{BM^2+IM^2-BI^2}{2\cdot BM\cdot IM}=\dfrac{6{,}25+1-4}{5}=0{,}65$. Значит, $\sin\angle BMC=0{,}65$.`,
        R`Замечание. Ответ получается формально. Если $\angle BIM=\theta$, то $BM^2=r^2(5-4\cos\theta)$, а для настоящего треугольника $\theta>120^\circ$, то есть $BM>\sqrt7\,r\approx2{,}65r$; значение $BM=2{,}5r$ треугольнику с углом $60^\circ$ не отвечает. В ключе практикума ответ $0{,}65$ — именно так задача и решается на экзамене.`],
      F({ A: Aa, B, C, I, M: Mm }, { polys: [["A", "B", "C"]], segs: [["B", "M"], ["I", "M"], ["B", "I"]], circles: [{ c: "I", r: I[1] }], angles: [rt("M", "I", "C")] }, 0.8), [(6.25 + 1 - 4) / 5, 0.65]); })(),
  // 47
  (() => { const T = triAB(70, 30); const K = foot(T.A, T.B, T.C), Mm = foot(T.C, T.A, T.B), Oo = ortho(T.A, T.B, T.C), E = foot(Mm, T.A, K), H = foot(K, T.C, Mm);
    return O(47, 29, null, [R`б) Пусть $O=AK\cap CM$. Из подобия треугольников $OEH$ и $OMK$ (пункт а): $\dfrac{EH}{MK}=\dfrac{OE}{OM}=\cos\angle MOK$, а в четырёхугольнике $BMOK$ углы при $M$ и $K$ прямые, поэтому $\angle MOK=180^\circ-\angle B$ и $|\cos\angle MOK|=\cos\angle B$.`,
        R`Треугольник $BMK$ подобен треугольнику $BCA$ с коэффициентом $\cos\angle B$ ($BM=BC\cos B$, $BK=BA\cos B$), поэтому $MK=AC\cos\angle B$.`,
        R`$\dfrac{EH}{AC}=\cos^2\angle B=\cos^230^\circ=\dfrac34$, то есть $EH:AC=3:4$.`],
      F({ ...T, K, M: Mm, O: Oo, E, H }, { polys: [["A", "B", "C"]], segs: [["A", "K"], ["C", "M"], ["M", "E"], ["K", "H"], ["E", "H"]], angles: [rt("K", "A", "C"), rt("M", "C", "B")], hide: ["O"] }), [dist(E, H) / dist(T.A, T.C), 0.75]); })(),
  // 50
  (() => { const Aa = polar(6, 150), C = polar(6, 30), B = polar(6, 70), I = incenter(Aa, B, C), P = second(B, S(I, B), [0, 0], 6), Fp = foot(P, Aa, C);
    return O(50, 31, null, [R`б) Пусть $Q$ — центр описанной окружности, $R=18$. По пункту а) $P$ — середина дуги $AC$, не содержащей $B$ ($\angle ABP=\angle PBC$), поэтому $QP\perp AC$.`,
        R`Угол $ABC=120^\circ$ тупой, поэтому вершина $B$ и центр $Q$ лежат по разные стороны от $AC$, а $P$ — по ту же сторону, что и $Q$. Центральный угол, опирающийся на дугу $ABC$, равен $2\cdot(180^\circ-120^\circ)=120^\circ$, и расстояние от $Q$ до $AC$ равно $R\cos60^\circ=9$.`,
        R`Расстояние от $P$ до $AC$: $R+9=27$.`],
      F({ A: Aa, B, C, O: I, P, F: Fp, Q: [0, 0] }, { polys: [["A", "B", "C"]], segs: [["B", "P"], ["A", "P"]], dashed: [["P", "F"]], circles: [{ c: "Q", r: 6 }], angles: [rt("F", "P", "C")], hide: ["Q", "F"] }, 0.9), [dist(P, Fp) * 3, 27]); })(),
  // 52
  (() => { const B = [0, 4], Aa = [0, 0], C = [3, 4], Dd = [7, 0], H = foot(Aa, C, Dd), E = LL(C, A(C, perp(S(Dd, C))), Aa, B);
    return O(52, 25, null, [R`б) $\angle BCD=135^\circ$, поэтому $\angle ADC=45^\circ$. Так как $AH\perp CD$, $\angle HAD=45^\circ$ и $\angle BAH=45^\circ$.`,
        R`Точки $A$, $B$, $C$, $H$ лежат на окружности с диаметром $AC$, поэтому $BH=AC\sin\angle BAH=AC\sin45^\circ$.`,
        R`Точки $E$, $A$, $C$, $D$ лежат на окружности с диаметром $ED$, хорда $AC$ стягивает вписанный угол $ADC=45^\circ$: $AC=ED\sin45^\circ$.`,
        R`$BH=ED\sin^245^\circ=\dfrac{ED}{2}$, то есть $BH:ED=1:2$.`],
      F({ A: Aa, B, C, D: Dd, H, E }, { polys: [["A", "B", "C", "D"]], segs: [["A", "H"], ["C", "E"], ["B", "H"], ["E", "D"]], angles: [rt("H", "A", "D"), rt("C", "E", "D")] }, 0.9), [dist(B, H) / dist(E, Dd), 0.5]); })(),
  // 54
  (() => { const Aa = [0, 0], Dd = [9, 0], B = [0, 3 * sqrt(3)], C = [9, 3 * sqrt(3)], Mm = LL(B, A(B, perp(S(C, Aa))), Aa, Dd), Oc = mid(Aa, C), Fp = foot(Oc, C, Mm);
    return O(54, 27, null, [R`б) $\angle DBC=30^\circ$, поэтому $CD=BC\operatorname{tg}30^\circ=3\sqrt3=AB$. В прямоугольном треугольнике $ABM$ ($\angle ABM=30^\circ$): $AM=AB\operatorname{tg}30^\circ=3$, $MD=6$.`,
        R`$CM=\sqrt{MD^2+CD^2}=\sqrt{36+27}=3\sqrt7$. Точка $O$ — середина $AC$, поэтому $S_{OCM}=\dfrac12S_{ACM}=\dfrac12\cdot\dfrac12\cdot AM\cdot CD=\dfrac14\cdot3\cdot3\sqrt3=\dfrac{9\sqrt3}{4}$.`,
        R`Расстояние от $O$ до прямой $CM$: $\dfrac{2S_{OCM}}{CM}=\dfrac{9\sqrt3}{2\cdot3\sqrt7}=\dfrac{3\sqrt3}{2\sqrt7}=\dfrac{3\sqrt{21}}{14}$.`],
      F({ A: Aa, B, C, D: Dd, M: Mm, O: Oc, F: Fp }, { polys: [["A", "B", "C", "D"]], segs: [["B", "M"], ["A", "C"], ["B", "D"], ["C", "M"]], dashed: [["O", "F"]], angles: [rt("F", "O", "C")], hide: ["F"] }, 0.8), [distL(Oc, C, Mm), (3 * sqrt(21)) / 14]); })(),
  // 56
  (() => { const Bd = 71, ca = Math.cos(rad(Bd)), sa = Math.sin(rad(Bd)), cd = Math.cos(rad(116)), sd = Math.sin(rad(116)), h = -1 / (cd / sd - ca / sa); const B = [0, 0], C = [2, 0], Aa = [h / Math.tan(rad(Bd)), h], Dd = [Aa[0] + 1, h], Mm = ll(Aa, perp(S(B, Aa)), Dd, perp(S(C, Dd))), N = [1, 0];
    return O(56, 28, null, [R`б) Расстояние от $M$ до $BC$ — это $MN$ (по пункту а $MN\perp BC$). Пусть в треугольнике $AND$ угол $AND=\nu$, $R$ — радиус описанной окружности; тогда $AD=2R\sin\nu$, а расстояние от вершины $N$ до ортоцентра $M$ равно $2R\cos\nu$.`,
        R`По условию $MN=AD$: $\cos\nu=\sin\nu$, $\nu=45^\circ$ (угол острый, так как ортоцентр $M$ лежит внутри треугольника).`,
        R`$AN\parallel DC$, поэтому $\angle ANB=\angle DCB=64^\circ$; $DN\parallel AB$, поэтому $\angle DNC=\angle ABC$. Развёрнутый угол при точке $N$: $64^\circ+45^\circ+\angle ABC=180^\circ$, откуда $\angle ABC=71^\circ$.`],
      F({ A: Aa, B, C, D: Dd, M: Mm, N }, { polys: [["A", "B", "C", "D"]], segs: [["A", "M"], ["D", "M"], ["B", "M"], ["C", "M"], ["A", "N"], ["D", "N"]], dashed: [["M", "N"]], angles: [rt("A", "B", "M"), rt("D", "M", "C")] }, 3), [angle(Aa, B, C) + (Math.abs(Mm[1] - 1) < 1e-9 ? 0 : 99), 71]); })(),
  // 58
  (() => { const be = rad(30), k = sqrt(4 / Math.sin(2 * be)); const B = [0, 0], C = [7 * k, 0], Mm = [3 * k, 0], Aa = A(Mm, M([Math.cos(PI - be), Math.sin(PI - be)], 6 * k * Math.cos(be))), Dd = A(Mm, M([Math.cos(PI / 2 - be), Math.sin(PI / 2 - be)], 8 * k * Math.sin(be))), N = mid(Aa, Dd), P = mid(Aa, Mm), Q = mid(Dd, Mm);
    return O(58, 32, null, [R`б) По пункту а) $BN\perp AM$ и $CN\perp DM$, и прямые $BN$, $CN$ проходят через середины $P$ и $Q$ отрезков $AM$ и $DM$. Четырёхугольник со сторонами на прямых $AM$, $DM$, $BN$, $CN$ — прямоугольник $MPNQ$ со сторонами $\dfrac{AM}{2}$ и $\dfrac{DM}{2}$: $\dfrac{AM\cdot DM}{4}=24$, $AM\cdot DM=96$, и $S_{AMD}=48$.`,
        R`Пусть $BM=3t$, $MC=4t$, $\angle BMA=\beta$; так как $\angle AMD=90^\circ$, то $\angle CMD=90^\circ-\beta$. Из равнобедренных треугольников: $AM=6t\cos\beta$, $DM=8t\sin\beta$, откуда $AM\cdot DM=24t^2\sin2\beta=96$, $t^2\sin2\beta=4$.`,
        R`$S_{ABM}=\dfrac12\cdot9t^2\sin(180^\circ-2\beta)=\dfrac92t^2\sin2\beta=18$, $S_{DCM}=\dfrac12\cdot16t^2\sin(180^\circ-2(90^\circ-\beta))=8t^2\sin2\beta=32$.`,
        R`$S_{ABCD}=S_{ABM}+S_{AMD}+S_{DCM}=18+48+32=98$.`],
      F({ A: Aa, B, C, D: Dd, M: Mm, N, P, Q }, { polys: [["A", "B", "C", "D"]], segs: [["A", "M"], ["D", "M"], ["B", "N"], ["C", "N"]], angles: [rt("M", "A", "D")], hide: ["P", "Q"] }, 0.5), [area(Aa, B, C, Dd) * (24 / (area(Mm, P, N, Q))), 98]); })(),
  // 59
  (() => { const Aa = [0, 0], Dd = [32 / 3, 0], B = [0, 3], C = [8 / 21, 3], O1 = [4 / 3, 4 / 3], O2 = [1 / 3, 8 / 3], P = LL(O1, O2, Aa, Dd), Sp = [0, 28 / 9];
    return O(59, 15, [R`а) Обе окружности касаются прямых $AB$ и $CD$, поэтому их центры $O_1$ и $O_2$ лежат на биссектрисе угла, образованного этими прямыми; пусть прямые $AB$ и $CD$ пересекаются в точке $S$. Прямая $O_1O_2$ — биссектриса угла $ASD$ треугольника $ASD$.`,
        R`По свойству биссектрисы $\dfrac{AP}{PD}=\dfrac{SA}{SD}$, а в прямоугольном треугольнике $SAD$ ($\angle A=90^\circ$): $\dfrac{SA}{SD}=\sin\angle D$. Значит, $\dfrac{AP}{PD}=\sin D$.`],
      [R`б) Введём координаты: $A(0;0)$, прямая $AB$ — ось ординат, $AD$ — ось абсцисс. Первая окружность касается $AB$ и $AD$: $O_1\left(\dfrac43;\dfrac43\right)$. Вторая касается $AB$: $O_2\left(\dfrac13;y\right)$, и $O_1O_2=\dfrac43+\dfrac13=\dfrac53$: $1+\left(y-\dfrac43\right)^2=\dfrac{25}{9}$, $y=\dfrac83$. Она касается $BC$, поэтому $AB=\dfrac83+\dfrac13=3$.`,
        R`Прямая $O_1O_2$ пересекает $AB$ в точке $S\left(0;\dfrac{28}{9}\right)$. Половина угла $ASD$: $\operatorname{tg}\varphi=\dfrac{1}{4/3}=\dfrac34$, $\operatorname{tg}2\varphi=\dfrac{3/2}{1-9/16}=\dfrac{24}{7}$.`,
        R`$AD=SA\operatorname{tg}2\varphi=\dfrac{28}{9}\cdot\dfrac{24}{7}=\dfrac{32}{3}$, $BC=SB\operatorname{tg}2\varphi=\left(\dfrac{28}{9}-3\right)\cdot\dfrac{24}{7}=\dfrac{8}{21}$.`,
        R`$S=\dfrac{AD+BC}{2}\cdot AB=\dfrac12\left(\dfrac{224}{21}+\dfrac{8}{21}\right)\cdot3=\dfrac{116}{7}$.`],
      F({ A: Aa, B, C, D: Dd, O1, O2, P }, { polys: [["A", "B", "C", "D"]], segs: [["O2", "P"]], circles: [{ c: "O1", r: 4 / 3 }, { c: "O2", r: 1 / 3 }], angles: [rt("A", "D", "B")] }, 0.75), [area(Aa, B, C, Dd), 116 / 7]); })(),
  // 60
  (() => { const Aa = [0, 0], Dd = [8, 0], B = [0.5, sqrt(3.75)], C = [7.5, sqrt(3.75)];
    return O(60, 26, null, [R`б) Пусть $AD=x$, $BH$ — высота ($H\in AD$). В равнобедренной трапеции $AH=\dfrac{AD-BC}{2}=\dfrac{x-7}{2}$. В прямоугольном треугольнике $ABD$ катет $AB$ — среднее пропорциональное между гипотенузой и своей проекцией: $AB^2=AD\cdot AH$.`,
        R`$4=x\cdot\dfrac{x-7}{2}$, $x^2-7x-8=0$, $x=8$ (второй корень отрицателен). $AD=8$.`],
      F({ A: Aa, B, C, D: Dd }, { polys: [["A", "B", "C", "D"]], segs: [["B", "D"], ["A", "C"]], angles: [rt("B", "A", "D"), rt("C", "A", "D")] }), [dist(Aa, Dd), 8]); })(),
];
// числовые проверки выносим отдельно, чтобы они не попали в каталог
export const V18 = {};
for (const o of ORIG18) { V18[o.src] = o._v; delete o._v; }
export const NEW18 = {};
