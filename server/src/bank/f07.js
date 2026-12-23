// v56. ЕГЭ №7 (простейшие уравнения) и №8 (вычисления и преобразования) по практикумам (файлы 6 и 7):
// задания открытого банка ФИПИ как в файле + новые типы-генераторы для аналогов.
import { int, pick, task, fix, dec, t, nz, gcd } from "./util.js";

const O = (n, src, text, answer, steps, ty) => ({ src, ...task(n, text, answer, steps), ty });
const EQ = (s) => `Найдите корень уравнения $${s}$.`;
const VAL = (s) => `Найдите значение выражения $${s}$.`;
const fr = (p, q) => `\\dfrac{${p}}{${q}}`;
const mixed = (w, p, q) => `${w}\\dfrac{${p}}{${q}}`;

// ---------- оригиналы №7 (файл 6; дубли 28–35, 37–44, 46, 48, 50, 54, 55, 58, 59 убраны) ----------
export const ORIG7 = [
  O(7, 1, EQ(`\\log_7(1-x)=\\log_75`), -4, ["Логарифмы с одинаковым основанием равны, когда равны их аргументы: $1-x=5$.", "$x=-4$; проверка: $1-(-4)=5>0$."], 12),
  O(7, 2, EQ(`7^{-6-x}=343`), -9, ["$343=7^3$, поэтому $-6-x=3$.", "$x=-9$."], "exp_num"),
  O(7, 3, EQ(`\\dfrac29x=-3\\dfrac79`), -17, ["$-3\\dfrac79=-\\dfrac{34}{9}$.", "$x=-\\dfrac{34}{9}:\\dfrac29=-\\dfrac{34}{9}\\cdot\\dfrac92=-17$."], "lin_frac"),
  O(7, 4, EQ(`\\sqrt{28-2x}=2`), 12, ["Возводим в квадрат: $28-2x=4$.", "$x=12$; проверка: $28-24=4\\ge0$."], 2),
  O(7, 5, EQ(`\\log_2(7-x)=5`), -25, ["По определению логарифма $7-x=2^5=32$.", "$x=-25$."], 0),
  O(7, 6, EQ(`3^{2x-16}=\\dfrac{1}{81}`), 6, ["$\\dfrac{1}{81}=3^{-4}$, поэтому $2x-16=-4$.", "$x=6$."], "exp_num"),
  O(7, 7, EQ(`(x+9)^2=36x`), 9, ["$x^2+18x+81-36x=0$, то есть $x^2-18x+81=0$, или $(x-9)^2=0$.", "$x=9$."], "sq_full"),
  O(7, 8, EQ(`\\sqrt[3]{x+3}=5`), 122, ["Возводим в куб: $x+3=125$.", "$x=122$."], 18),
  O(7, 9, EQ(`\\lg(x+11)=1`), -1, ["$x+11=10^1=10$.", "$x=-1$."], 16),
  O(7, 10, EQ(`36^{x-5}=\\dfrac16`), "4,5", ["$36^{x-5}=6^{2(x-5)}$, $\\dfrac16=6^{-1}$: $2(x-5)=-1$.", "$x=4{,}5$."], 17),
  O(7, 11, EQ(`(6x-13)^2=(6x-11)^2`), 2, ["Квадраты равны, когда $6x-13=6x-11$ (нет решений) или $6x-13=-(6x-11)$.", "$12x=24$, $x=2$."], "sq_eq"),
  O(7, 12, EQ(`(x+3)^9=512`), -1, ["$512=2^9$, показатель нечётный, поэтому $x+3=2$.", "$x=-1$."], "pow_odd"),
  O(7, 13, EQ(`\\log_5(5-x)=2\\log_53`), -4, ["$2\\log_53=\\log_59$, значит $5-x=9$.", "$x=-4$."], 13),
  O(7, 14, EQ(`\\left(\\dfrac12\\right)^{x-6}=8^x`), "1,5", ["$\\left(\\dfrac12\\right)^{x-6}=2^{6-x}$, $8^x=2^{3x}$: $6-x=3x$.", "$x=1{,}5$."], 14),
  O(7, 15, `Решите уравнение $\\sqrt{40+3x}=x$. Если уравнение имеет более одного корня, укажите меньший из них.`, 8, ["Возводим в квадрат при $x\\ge0$: $40+3x=x^2$, $x^2-3x-40=0$, $x=8$ или $x=-5$.", "Корень $-5$ не подходит ($x\\ge0$), остаётся $x=8$."], "sqrt_x"),
  O(7, 16, EQ(`\\dfrac{1}{3x-1}=5`), "0,4", ["$3x-1=\\dfrac15=0{,}2$.", "$3x=1{,}2$, $x=0{,}4$."], 15),
  O(7, 17, EQ(`\\log_{27}3^{5x+5}=2`), "0,2", ["$\\log_{27}3^{5x+5}=\\dfrac{5x+5}{3}$, значит $5x+5=6$.", "$x=0{,}2$."], "log_pow"),
  O(7, 18, EQ(`3^{\\log_9(4x+1)}=9`), 20, ["$9=3^2$, поэтому $\\log_9(4x+1)=2$, то есть $4x+1=81$.", "$x=20$."], "exp_log"),
  O(7, 19, EQ(`\\log_3(x+4)=\\log_316`), 12, ["$x+4=16$.", "$x=12$."], 12),
  O(7, 20, EQ(`6^{1+3x}=36^{2x}`), 1, ["$36^{2x}=6^{4x}$, поэтому $1+3x=4x$.", "$x=1$."], "exp_bases"),
  O(7, 21, EQ(`\\dfrac27x=-5\\dfrac17`), -18, ["$-5\\dfrac17=-\\dfrac{36}{7}$.", "$x=-\\dfrac{36}{7}\\cdot\\dfrac72=-18$."], "lin_frac"),
  O(7, 22, EQ(`\\sqrt{2x+31}=9`), 25, ["$2x+31=81$.", "$x=25$."], 2),
  O(7, 23, EQ(`\\log_3(-10x-14)=4`), "-9,5", ["$-10x-14=3^4=81$.", "$-10x=95$, $x=-9{,}5$."], 0),
  O(7, 24, EQ(`2^{x-3}=\\dfrac{1}{16}`), -1, ["$\\dfrac1{16}=2^{-4}$: $x-3=-4$.", "$x=-1$."], 3),
  O(7, 25, EQ(`(x+12)^2=48x`), 12, ["$x^2+24x+144-48x=0$, $x^2-24x+144=0$, $(x-12)^2=0$.", "$x=12$."], "sq_full"),
  O(7, 26, EQ(`\\sqrt[3]{x-3}=4`), 67, ["$x-3=64$.", "$x=67$."], 18),
  O(7, 27, EQ(`3^{\\log_9(5x-5)}=5`), 6, ["$5=3^{\\log_35}$, поэтому $\\log_9(5x-5)=\\log_35=\\log_925$, то есть $5x-5=25$.", "$x=6$."], "exp_log"),
  O(7, 36, `Решите уравнение $\\log_{x-1}81=2$. Если уравнение имеет более одного корня, в ответе укажите меньший из них.`, 10, ["По определению логарифма $(x-1)^2=81$ при $x-1>0$, $x-1\\ne1$.", "$x-1=9$ (значение $-9$ не подходит), $x=10$ — единственный корень."], "log_base_x"),
  O(7, 45, `Решите уравнение $\\log_x32=5$.`, 2, ["$x^5=32$ при $x>0$, $x\\ne1$.", "$x=2$."], "log_base_x"),
  O(7, 47, EQ(`5^{\\log_{25}(2x-1)}=3`), 5, ["$3=5^{\\log_53}$, поэтому $\\log_{25}(2x-1)=\\log_53=\\log_{25}9$, то есть $2x-1=9$.", "$x=5$."], "exp_log"),
  O(7, 49, EQ(`\\dfrac{1}{2x-5}=\\dfrac{1}{4x+13}`), -9, ["Дроби с числителем 1 равны, когда равны знаменатели: $2x-5=4x+13$.", "$x=-9$; знаменатели не равны нулю."], 5),
  O(7, 51, EQ(`\\log_{81}3^{2x-6}=2`), 7, ["$\\log_{81}3^{2x-6}=\\dfrac{2x-6}{4}$, значит $2x-6=8$.", "$x=7$."], "log_pow"),
  O(7, 52, EQ(`49^{x-2}=\\dfrac17`), "1,5", ["$7^{2(x-2)}=7^{-1}$: $2x-4=-1$.", "$x=1{,}5$."], 17),
  O(7, 53, EQ(`(5x-8)^2=(5x-2)^2`), 1, ["$5x-8=5x-2$ невозможно, поэтому $5x-8=-(5x-2)$.", "$10x=10$, $x=1$."], "sq_eq"),
  O(7, 56, `Решите уравнение $\\log_{x-2}16=2$. Если уравнение имеет более одного корня, в ответе укажите меньший из них.`, 6, ["$(x-2)^2=16$ при $x-2>0$, $x-2\\ne1$.", "$x-2=4$, $x=6$ — единственный корень."], "log_base_x"),
  O(7, 57, EQ(`\\left(\\dfrac13\\right)^{5x-6}=81`), "0,4", ["$\\left(\\dfrac13\\right)^{5x-6}=3^{6-5x}$, $81=3^4$: $6-5x=4$.", "$x=0{,}4$."], 1),
  O(7, 60, EQ(`\\lg(4-x)=2`), -96, ["$4-x=10^2=100$.", "$x=-96$."], 16),
];

// ---------- новые типы №7 ----------
const T7 = (text, answer, steps) => task(7, text, answer, steps);
const POW = { 2: [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024], 3: [3, 9, 27, 81, 243, 729], 5: [5, 25, 125, 625], 7: [7, 49, 343], 6: [6, 36, 216], 4: [4, 16, 64, 256] };
export const NEW7 = {
  exp_num: () => { const b = pick([2, 3, 5, 7, 6]), P = POW[b], j = int(1, P.length - 1), inv = pick([true, false]); const k = pick([1, 1, 2, 3, -1]), m = int(-16, 16); // b^{kx+m} = b^{±j}
    const e = inv ? -j : j; const x = fix((e - m) / k); if (x === 0 || String(x).replace("-", "").replace(".", "").length > 3) return NEW7.exp_num();
    const lin = `${k === 1 ? "" : k === -1 ? "-" : k}x${m < 0 ? "-" + (-m) : m > 0 ? "+" + m : ""}`; const rhs = inv ? fr(1, P[j - 1]) : String(P[j - 1]);
    return T7(EQ(`${b}^{${lin}}=${rhs}`), dec(x), [`$${rhs}=${b}^{${e}}$, поэтому $${lin}=${e}$.`, `$x=${t(x)}$.`]); },
  lin_frac: () => { const q = pick([3, 5, 7, 9, 11]), p = int(1, q - 1), w = int(1, 7), r = int(1, q - 1); const s = pick([1, -1]); // (p/q)x = ±w r/q
    const num = w * q + r; if (num % p || gcd(p, q) !== 1 || gcd(r, q) !== 1) return NEW7.lin_frac(); const x = (s * num) / p;
    return T7(EQ(`\\dfrac${p < 10 && q < 10 ? p + "" + q : `{${p}}{${q}}`}x=${s < 0 ? "-" : ""}${mixed(w, r, q)}`), x, [`$${s < 0 ? "-" : ""}${mixed(w, r, q)}=${s < 0 ? "-" : ""}\\dfrac{${num}}{${q}}$.`, `$x=${s < 0 ? "-" : ""}\\dfrac{${num}}{${q}}\\cdot\\dfrac{${q}}{${p}}=${x}$.`]); },
  sq_full: () => { const a = int(2, 15), m = pick([a, a, 3 * a, 5 * a]); // (x+a)^2 = 4a x  ⇒ (x−a)^2=0 ; вариант (x−a)^2 = −4a x ⇒ x = −a
    const neg = pick([false, true]); const k = 4 * a; const x = neg ? -a : a;
    return T7(EQ(neg ? `(x-${a})^2=-${k}x` : `(x+${a})^2=${k}x`), x, [neg ? `$x^2-${2 * a}x+${a * a}+${k}x=0$, то есть $x^2+${2 * a}x+${a * a}=0$, или $(x+${a})^2=0$.` : `$x^2+${2 * a}x+${a * a}-${k}x=0$, то есть $x^2-${2 * a}x+${a * a}=0$, или $(x-${a})^2=0$.`, `$x=${x}$.`]); },
  sq_eq: () => { const k = int(2, 9), a = int(1, 15), b = int(1, 15); if (a === b || (a + b) % (2 * k)) return NEW7.sq_eq(); const x = (a + b) / (2 * k); // (kx−a)^2=(kx−b)^2 ⇒ kx−a = −(kx−b)
    return T7(EQ(`(${k}x-${a})^2=(${k}x-${b})^2`), x, [`Равенство $${k}x-${a}=${k}x-${b}$ невозможно, поэтому $${k}x-${a}=-(${k}x-${b})$.`, `$${2 * k}x=${a + b}$, $x=${x}$.`]); },
  pow_odd: () => { const n = pick([3, 5, 7, 9]), r = pick([-3, -2, -1, 1, 2, 3]), a = nz(-12, 12); if (Math.abs(r) === 1 && n > 5) return NEW7.pow_odd(); const v = r ** n;
    if (Math.abs(v) > 20000) return NEW7.pow_odd(); const x = r - a;
    return T7(EQ(`(x${a < 0 ? "-" + (-a) : "+" + a})^{${n}}=${v}`), x, [`$${v}=${r < 0 ? `(${r})` : r}^{${n}}$, показатель нечётный, поэтому $x${a < 0 ? "-" + (-a) : "+" + a}=${r}$.`, `$x=${x}$.`]); },
  log_pow: () => { const b = pick([2, 3, 5]), m = pick([2, 3, 4]), base = b ** m, k = int(2, 9), c = int(-9, 9), e = int(1, 4); // log_{b^m} b^{kx+c} = e ⇒ kx+c = m e
    const x = fix((m * e - c) / k); if (String(x).replace("-", "").replace(".", "").length > 3) return NEW7.log_pow();
    const lin = `${k}x${c < 0 ? "-" + (-c) : c > 0 ? "+" + c : ""}`;
    return T7(EQ(`\\log_{${base}}${b}^{${lin}}=${e}`), dec(x), [`$\\log_{${base}}${b}^{${lin}}=\\dfrac{${lin}}{${m}}$, значит $${lin}=${m * e}$.`, `$x=${t(x)}$.`]); },
  exp_log: () => { const b = pick([2, 3, 5]), base = b * b, k = int(2, 6), c = nz(-9, 9); const v = pick([b, b * b, b ** 3, 5, 7, 3, 2, 11]);
    // b^{log_{b^2}(kx+c)} = v ⇒ log_{b^2}(kx+c) = log_b v = log_{b^2} v^2 ⇒ kx+c = v^2
    const x = fix((v * v - c) / k); if (String(x).replace("-", "").replace(".", "").length > 3) return NEW7.exp_log();
    const lin = `${k}x${c < 0 ? "-" + (-c) : "+" + c}`; const isPow = Math.log(v) / Math.log(b); const pw = Number.isInteger(fix(isPow)) ? Math.round(isPow) : null;
    return T7(EQ(`${b}^{\\log_{${base}}(${lin})}=${v}`), dec(x), [pw ? `$${v}=${b}^{${pw}}$, поэтому $\\log_{${base}}(${lin})=${pw}$, то есть $${lin}=${base}^{${pw}}=${v * v}$.` : `$${v}=${b}^{\\log_${b}${v}}$, поэтому $\\log_{${base}}(${lin})=\\log_${b}${v}=\\log_{${base}}${v * v}$, то есть $${lin}=${v * v}$.`, `$x=${t(x)}$.`]); },
  sqrt_x: () => { const r1 = int(2, 12), r2 = int(1, 9); // x^2 - (r1-r2)x - r1 r2 = 0, корни r1, -r2 ; sqrt(c + b x) = x с b=r1-r2, c=r1 r2
    const b = r1 - r2, c = r1 * r2; if (b === 0) return NEW7.sqrt_x(); const cb = (k) => (Math.abs(k) === 1 ? "" : String(Math.abs(k))); const inner = `${c}${b < 0 ? "-" : "+"}${cb(b)}x`;
    return T7(`Решите уравнение $\\sqrt{${inner}}=x$. Если уравнение имеет более одного корня, укажите меньший из них.`, r1, [`При $x\\ge0$ возводим в квадрат: $${inner}=x^2$, $x^2${b > 0 ? "-" : "+"}${cb(b)}x-${c}=0$, корни $${r1}$ и $${-r2}$.`, `Корень $${-r2}$ не подходит ($x\\ge0$), остаётся $x=${r1}$.`]); },
  exp_bases: () => { const b = pick([2, 3, 5, 6, 7]), p = pick([2, 3]), big = b ** p; const k1 = int(1, 4), c1 = int(-6, 6), k2 = int(1, 3), c2 = int(-4, 4); // b^{k1 x + c1} = big^{k2 x + c2} ⇒ k1 x + c1 = p(k2 x + c2)
    const K = k1 - p * k2, Cc = p * c2 - c1; if (K === 0) return NEW7.exp_bases(); const x = fix(Cc / K); if (String(x).replace("-", "").replace(".", "").length > 3) return NEW7.exp_bases();
    const L = (k, c) => `${k === 1 ? "" : k}x${c < 0 ? "-" + (-c) : c > 0 ? "+" + c : ""}`; const l1 = L(k1, c1), l2 = L(k2, c2); const br = (s) => (/[+-]/.test(s) ? `(${s})` : s);
    return T7(EQ(`${b}^{${l1}}=${big}^{${l2}}`), dec(x), [`$${big}^{${l2}}=${b}^{${p}${br(l2)}}$, поэтому $${l1}=${p}${br(l2)}$.`, `$${l1}=${L(p * k2, p * c2)}$, $x=${t(x)}$.`]); },
  log_base_x: () => { const r = int(2, 9), e = pick([2, 2, 3, 4]), v = r ** e; const a = pick([0, 0, int(1, 5)]);
    if (a === 0) return T7(`Решите уравнение $\\log_x${v}=${e}$.`, r, [`По определению логарифма $x^{${e}}=${v}$ при $x>0$, $x\\ne1$.`, `$x=${r}$.`]);
    return T7(`Решите уравнение $\\log_{x-${a}}${v}=${e}$. Если уравнение имеет более одного корня, в ответе укажите меньший из них.`, r + a, [`По определению логарифма $(x-${a})^{${e}}=${v}$ при $x-${a}>0$, $x-${a}\\ne1$.`, `$x-${a}=${r}$${e % 2 === 0 ? ` (значение $${-r}$ не подходит)` : ""}, $x=${r + a}$ — единственный корень.`]); },
};

// ---------- оригиналы №8 (файл 7; дубли 36–38, 40, 41, 46, 47, 49, 50, 53, 54, 56, 58, 60 убраны) ----------
const D = "^\\circ";
export const ORIG8 = [
  O(8, 1, VAL(`\\sqrt{108}\\cos^2\\dfrac{\\pi}{12}-\\sqrt{27}`), "4,5", ["$\\cos^2\\dfrac{\\pi}{12}=\\dfrac{1+\\cos\\frac{\\pi}{6}}{2}=\\dfrac{2+\\sqrt3}{4}$, $\\sqrt{108}=6\\sqrt3$, $\\sqrt{27}=3\\sqrt3$.", "$6\\sqrt3\\cdot\\dfrac{2+\\sqrt3}{4}-3\\sqrt3=3\\sqrt3+4{,}5-3\\sqrt3=4{,}5$."], "cos2half"),
  O(8, 2, VAL(`\\log_712{,}25+\\log_74`), 2, ["$\\log_712{,}25+\\log_74=\\log_7(12{,}25\\cdot4)=\\log_749$.", "$\\log_749=2$."], 0),
  O(8, 3, `Найдите $16\\cos2\\alpha$, если $\\cos\\alpha=0{,}5$.`, -8, ["$\\cos2\\alpha=2\\cos^2\\alpha-1=2\\cdot0{,}25-1=-0{,}5$.", "$16\\cdot(-0{,}5)=-8$."], 25),
  O(8, 4, VAL(`\\log_2240-\\log_23{,}75`), 6, ["$\\log_2240-\\log_23{,}75=\\log_2\\dfrac{240}{3{,}75}=\\log_264$.", "$\\log_264=6$."], 14),
  O(8, 5, VAL(`\\sqrt2-2\\sqrt2\\sin^2\\dfrac{15\\pi}{8}`), 1, ["$\\sqrt2-2\\sqrt2\\sin^2\\dfrac{15\\pi}{8}=\\sqrt2\\left(1-2\\sin^2\\dfrac{15\\pi}{8}\\right)=\\sqrt2\\cos\\dfrac{15\\pi}{4}$.", "$\\cos\\dfrac{15\\pi}{4}=\\cos\\left(4\\pi-\\dfrac{\\pi}{4}\\right)=\\dfrac{\\sqrt2}{2}$, ответ $\\sqrt2\\cdot\\dfrac{\\sqrt2}{2}=1$."], "sin2_cos"),
  O(8, 6, VAL(`\\dfrac{\\log_2729}{\\log_29}`), 3, ["$\\dfrac{\\log_2729}{\\log_29}=\\log_9729$.", "$9^3=729$, ответ $3$."], 3),
  O(8, 7, VAL(`(5^4)^6:5^{22}`), 25, ["$(5^4)^6=5^{24}$.", "$5^{24}:5^{22}=5^2=25$."], 28),
  O(8, 8, VAL(`\\left(\\sqrt{12}-\\sqrt{75}\\right)\\cdot\\sqrt{12}`), -18, ["$\\sqrt{12}\\cdot\\sqrt{12}-\\sqrt{75}\\cdot\\sqrt{12}=12-\\sqrt{900}$.", "$12-30=-18$."], 26),
  O(8, 9, VAL(`7\\sqrt2\\sin\\dfrac{15\\pi}{8}\\cdot\\cos\\dfrac{15\\pi}{8}`), "-3,5", ["$2\\sin x\\cos x=\\sin2x$: выражение равно $\\dfrac{7\\sqrt2}{2}\\sin\\dfrac{15\\pi}{4}$.", "$\\sin\\dfrac{15\\pi}{4}=\\sin\\left(4\\pi-\\dfrac{\\pi}{4}\\right)=-\\dfrac{\\sqrt2}{2}$, ответ $\\dfrac{7\\sqrt2}{2}\\cdot\\left(-\\dfrac{\\sqrt2}{2}\\right)=-3{,}5$."], 23),
  O(8, 10, VAL(`\\dfrac{\\log_814}{\\log_{64}14}`), 2, ["$\\log_{64}14=\\dfrac{\\log_814}{\\log_864}=\\dfrac{\\log_814}{2}$.", "Частное равно $2$."], 49),
  O(8, 11, VAL(`4^{\\frac15}\\cdot16^{\\frac{9}{10}}`), 16, ["$16^{\\frac{9}{10}}=4^{\\frac{9}{5}}$.", "$4^{\\frac15+\\frac95}=4^2=16$."], 51),
  O(8, 12, VAL(`\\dfrac{\\left(2\\sqrt7\\right)^2}{14}`), 2, ["$\\left(2\\sqrt7\\right)^2=4\\cdot7=28$.", "$28:14=2$."], 8),
  O(8, 13, VAL(`\\dfrac{-6\\sin374${D}}{\\sin14${D}}`), -6, ["$\\sin374^\\circ=\\sin(360^\\circ+14^\\circ)=\\sin14^\\circ$.", "Дробь равна $-6$."], 27),
  O(8, 14, VAL(`\\dfrac{\\log_52}{\\log_513}+\\log_{13}0{,}5`), 0, ["$\\dfrac{\\log_52}{\\log_513}=\\log_{13}2$.", "$\\log_{13}2+\\log_{13}0{,}5=\\log_{13}1=0$."], 29),
  O(8, 15, VAL(`(64^9)^3:(16^5)^8`), 4, ["$64^{27}=2^{162}$, $16^{40}=2^{160}$.", "$2^{162}:2^{160}=2^2=4$."], 30),
  O(8, 16, VAL(`\\dfrac{\\sqrt{1{,}2}\\cdot\\sqrt{1{,}4}}{\\sqrt{0{,}42}}`), 2, ["$\\sqrt{\\dfrac{1{,}2\\cdot1{,}4}{0{,}42}}=\\sqrt{\\dfrac{1{,}68}{0{,}42}}=\\sqrt4$.", "Ответ $2$."], 31),
  O(8, 17, VAL(`\\dfrac{51\\cos4${D}}{\\sin86${D}}+8`), 59, ["$\\sin86^\\circ=\\cos4^\\circ$, дробь равна $51$.", "$51+8=59$."], 33),
  O(8, 18, VAL(`\\log_{\\sqrt[6]{13}}13`), 6, ["$13=\\left(\\sqrt[6]{13}\\right)^6$.", "Логарифм равен $6$."], 35),
  O(8, 19, VAL(`\\dfrac{\\left(5^{\\frac35}\\cdot7^{\\frac23}\\right)^{15}}{35^9}`), 7, ["Числитель: $5^9\\cdot7^{10}$; знаменатель: $35^9=5^9\\cdot7^9$.", "Частное равно $7$."], "pow_frac_prod"),
  O(8, 20, VAL(`\\dfrac{\\left(\\sqrt7+\\sqrt5\\right)^2}{60+10\\sqrt{35}}`), "0,2", ["$\\left(\\sqrt7+\\sqrt5\\right)^2=12+2\\sqrt{35}$.", "$\\dfrac{12+2\\sqrt{35}}{60+10\\sqrt{35}}=\\dfrac{12+2\\sqrt{35}}{5(12+2\\sqrt{35})}=0{,}2$."], 37),
  O(8, 21, VAL(`30\\operatorname{tg}3${D}\\cdot\\operatorname{tg}87${D}-43`), -13, ["$\\operatorname{tg}87^\\circ=\\operatorname{ctg}3^\\circ$, произведение тангенсов равно $1$.", "$30-43=-13$."], 39),
  O(8, 22, VAL(`\\log_27\\cdot\\log_74`), 2, ["$\\log_27\\cdot\\log_74=\\log_24$.", "$\\log_24=2$."], 7),
  O(8, 23, VAL(`\\dfrac{2^{3{,}2}\\cdot6^{6{,}2}}{12^{5{,}2}}`), "1,5", ["$6^{6{,}2}=2^{6{,}2}\\cdot3^{6{,}2}$, $12^{5{,}2}=2^{10{,}4}\\cdot3^{5{,}2}$.", "$2^{3{,}2+6{,}2-10{,}4}\\cdot3^{6{,}2-5{,}2}=2^{-1}\\cdot3=1{,}5$."], 32),
  O(8, 24, VAL(`\\sqrt{754^2-304^2}`), 690, ["$754^2-304^2=(754-304)(754+304)=450\\cdot1058=476100$.", "$\\sqrt{476100}=690$."], 34),
  O(8, 25, VAL(`\\dfrac{7\\sin154${D}}{\\cos77${D}\\cdot\\cos13${D}}`), 14, ["$\\cos13^\\circ=\\sin77^\\circ$, поэтому $\\cos77^\\circ\\cos13^\\circ=\\sin77^\\circ\\cos77^\\circ=\\dfrac12\\sin154^\\circ$.", "Дробь равна $7:\\dfrac12=14$."], 36),
  O(8, 26, VAL(`6\\log_7\\sqrt[3]{7}`), 2, ["$\\log_7\\sqrt[3]7=\\dfrac13$.", "$6\\cdot\\dfrac13=2$."], 50),
  O(8, 27, VAL(`\\dfrac{\\sqrt[3]{36}\\cdot\\sqrt[5]{36}}{\\sqrt[30]{36}}`), 6, ["$36^{\\frac13+\\frac15-\\frac1{30}}=36^{\\frac{10+6-1}{30}}=36^{\\frac12}$.", "$\\sqrt{36}=6$."], 48),
  O(8, 28, `Найдите $\\operatorname{tg}\\alpha$, если $\\cos\\alpha=\\dfrac{5\\sqrt{29}}{29}$ и $\\alpha\\in\\left(\\dfrac{3\\pi}{2};2\\pi\\right)$.`, "-0,4", ["$\\cos\\alpha=\\dfrac{5}{\\sqrt{29}}$, $\\sin^2\\alpha=1-\\dfrac{25}{29}=\\dfrac{4}{29}$; в IV четверти $\\sin\\alpha=-\\dfrac{2}{\\sqrt{29}}$.", "$\\operatorname{tg}\\alpha=\\dfrac{\\sin\\alpha}{\\cos\\alpha}=-\\dfrac25=-0{,}4$."], "tg_from_cos"),
  O(8, 29, `Найдите $\\sin2\\alpha$, если $\\cos\\alpha=0{,}8$ и $\\pi<\\alpha<2\\pi$.`, "-0,96", ["$\\sin\\alpha=-\\sqrt{1-0{,}64}=-0{,}6$ (в III и IV четвертях синус отрицателен).", "$\\sin2\\alpha=2\\sin\\alpha\\cos\\alpha=2\\cdot(-0{,}6)\\cdot0{,}8=-0{,}96$."], 40),
  O(8, 30, VAL(`5\\sqrt2\\sin\\dfrac{7\\pi}{8}\\cdot\\cos\\dfrac{7\\pi}{8}`), "-2,5", ["$\\dfrac{5\\sqrt2}{2}\\sin\\dfrac{7\\pi}{4}$.", "$\\sin\\dfrac{7\\pi}{4}=-\\dfrac{\\sqrt2}{2}$, ответ $-2{,}5$."], 23),
  O(8, 31, VAL(`\\dfrac{81^{2{,}6}}{9^{3{,}7}}`), 27, ["$81^{2{,}6}=3^{10{,}4}$, $9^{3{,}7}=3^{7{,}4}$.", "$3^{10{,}4-7{,}4}=3^3=27$."], "pow_dec_same"),
  O(8, 32, VAL(`0{,}75^{\\frac18}\\cdot4^{\\frac14}\\cdot12^{\\frac78}`), 12, ["$0{,}75=\\dfrac34$, $12=3\\cdot4$: выражение равно $3^{\\frac18+\\frac78}\\cdot4^{-\\frac18+\\frac28+\\frac78}$.", "$3^1\\cdot4^1=12$."], "pow_frac_mix"),
  O(8, 33, VAL(`\\dfrac{\\sqrt[15]{5}\\cdot5\\cdot\\sqrt[10]{5}}{\\sqrt[6]{5}}`), 5, ["$5^{\\frac1{15}+1+\\frac1{10}-\\frac16}=5^{\\frac{2+30+3-5}{30}}=5^1$.", "Ответ $5$."], 48),
  O(8, 34, `Найдите $\\operatorname{tg}\\alpha$, если $\\sin\\alpha=-\\dfrac{4\\sqrt{41}}{41}$ и $\\alpha\\in\\left(\\pi;\\dfrac{3\\pi}{2}\\right)$.`, "0,8", ["$\\sin\\alpha=-\\dfrac{4}{\\sqrt{41}}$, $\\cos^2\\alpha=1-\\dfrac{16}{41}=\\dfrac{25}{41}$; в III четверти $\\cos\\alpha=-\\dfrac{5}{\\sqrt{41}}$.", "$\\operatorname{tg}\\alpha=\\dfrac{-4}{-5}=0{,}8$."], 38),
  O(8, 35, `Найдите $\\sin2\\alpha$, если $\\cos\\alpha=0{,}6$ и $\\pi<\\alpha<2\\pi$.`, "-0,96", ["$\\sin\\alpha=-\\sqrt{1-0{,}36}=-0{,}8$.", "$\\sin2\\alpha=2\\cdot(-0{,}8)\\cdot0{,}6=-0{,}96$."], 40),
  O(8, 39, VAL(`\\log_{\\frac1{13}}\\sqrt{13}`), "-0,5", ["$\\sqrt{13}=13^{\\frac12}=\\left(\\dfrac1{13}\\right)^{-\\frac12}$.", "Логарифм равен $-0{,}5$."], 41),
  O(8, 42, VAL(`\\dfrac{\\sqrt[4]{8}\\cdot\\sqrt[4]{48}}{\\sqrt[4]{24}}`), 2, ["$\\sqrt[4]{\\dfrac{8\\cdot48}{24}}=\\sqrt[4]{16}$.", "Ответ $2$."], 42),
  O(8, 43, VAL(`\\dfrac{16\\sin98${D}\\cdot\\cos98${D}}{\\sin196${D}}`), 8, ["$2\\sin98^\\circ\\cos98^\\circ=\\sin196^\\circ$, числитель равен $8\\sin196^\\circ$.", "Ответ $8$."], 43),
  O(8, 44, VAL(`3\\sqrt2\\cos^2\\dfrac{9\\pi}{8}-3\\sqrt2\\sin^2\\dfrac{9\\pi}{8}`), 3, ["$3\\sqrt2\\left(\\cos^2\\dfrac{9\\pi}{8}-\\sin^2\\dfrac{9\\pi}{8}\\right)=3\\sqrt2\\cos\\dfrac{9\\pi}{4}$.", "$\\cos\\dfrac{9\\pi}{4}=\\cos\\dfrac{\\pi}{4}=\\dfrac{\\sqrt2}{2}$, ответ $3$."], "cos2_diff"),
  O(8, 45, VAL(`\\sqrt2\\sin\\dfrac{7\\pi}{8}\\cdot\\cos\\dfrac{7\\pi}{8}`), "-0,5", ["$\\dfrac{\\sqrt2}{2}\\sin\\dfrac{7\\pi}{4}=\\dfrac{\\sqrt2}{2}\\cdot\\left(-\\dfrac{\\sqrt2}{2}\\right)$.", "Ответ $-0{,}5$."], 23),
  O(8, 48, VAL(`4\\log_{1{,}25}5\\cdot\\log_50{,}8`), -4, ["$\\log_{1{,}25}5\\cdot\\log_50{,}8=\\log_{1{,}25}0{,}8=\\log_{1{,}25}1{,}25^{-1}=-1$.", "$4\\cdot(-1)=-4$."], 46),
  O(8, 51, VAL(`12\\sqrt2\\cos(-225${D})`), -12, ["$\\cos(-225^\\circ)=\\cos225^\\circ=-\\cos45^\\circ=-\\dfrac{\\sqrt2}{2}$.", "$12\\sqrt2\\cdot\\left(-\\dfrac{\\sqrt2}{2}\\right)=-12$."], 45),
  O(8, 52, VAL(`\\dfrac{21(\\sin^266${D}-\\cos^266${D})}{\\cos132${D}}`), -21, ["$\\sin^266^\\circ-\\cos^266^\\circ=-\\cos132^\\circ$.", "Дробь равна $-21$."], 44),
  O(8, 55, VAL(`\\dfrac{24}{\\sin^2127${D}+4+\\sin^2217${D}}`), "4,8", ["$\\sin217^\\circ=-\\sin37^\\circ=-\\cos53^\\circ$, $\\sin127^\\circ=\\sin53^\\circ$: $\\sin^2127^\\circ+\\sin^2217^\\circ=\\sin^253^\\circ+\\cos^253^\\circ=1$.", "$\\dfrac{24}{1+4}=4{,}8$."], "sin2_sum_plus"),
  O(8, 57, VAL(`20^{-3{,}9}\\cdot5^{2{,}9}:4^{-4{,}9}`), "0,8", ["$20^{-3{,}9}=2^{-7{,}8}\\cdot5^{-3{,}9}$, $4^{-4{,}9}=2^{-9{,}8}$.", "$2^{-7{,}8+9{,}8}\\cdot5^{-3{,}9+2{,}9}=4\\cdot5^{-1}=0{,}8$."], 47),
  O(8, 59, `Найдите $\\cos\\alpha$, если $\\sin\\alpha=-\\dfrac{\\sqrt{51}}{10}$ и $\\alpha\\in\\left(\\pi;\\dfrac{3\\pi}{2}\\right)$.`, "-0,7", ["$\\cos^2\\alpha=1-\\dfrac{51}{100}=\\dfrac{49}{100}$.", "В III четверти косинус отрицателен: $\\cos\\alpha=-0{,}7$."], "cos_from_sin_root"),
];

// ---------- новые типы №8 ----------
const T8 = (text, answer, steps) => task(8, text, answer, steps);
const SQ3 = [[12, 2], [27, 3], [48, 4], [75, 5], [108, 6], [147, 7], [192, 8], [243, 9], [300, 10]]; // √(3k²)=k√3
export const NEW8 = {
  cos2half: () => { const [a, ka] = pick(SQ3), [b, kb] = pick(SQ3); // √a cos²(π/12) − √b = ka√3(2+√3)/4 − kb√3 = ka√3/2 + 3ka/4 − kb√3; нужно kb = ka/2
    if (ka !== 2 * kb) return NEW8.cos2half(); const ans = fix((3 * ka) / 4); const ang = pick(["\\dfrac{\\pi}{12}", "\\dfrac{11\\pi}{12}", "\\dfrac{13\\pi}{12}"]);
    return T8(VAL(`\\sqrt{${a}}\\cos^2${ang}-\\sqrt{${b}}`), dec(ans), [`$\\cos^2${ang}=\\dfrac{1+\\cos${ang.replace("12", "6")}}{2}=\\dfrac{2+\\sqrt3}{4}$ (косинус удвоенного угла равен $\\dfrac{\\sqrt3}{2}$), $\\sqrt{${a}}=${ka}\\sqrt3$, $\\sqrt{${b}}=${kb}\\sqrt3$.`, `$${ka}\\sqrt3\\cdot\\dfrac{2+\\sqrt3}{4}-${kb}\\sqrt3=${kb}\\sqrt3+${t(ans)}-${kb}\\sqrt3=${t(ans)}$.`]); },
  sin2_cos: () => { const k = int(1, 9), s = pick(["\\sqrt2", "\\sqrt2", "\\sqrt3", "1"]); const angs = s === "\\sqrt3" ? [["\\dfrac{\\pi}{12}", "\\dfrac{\\pi}{6}", "\\dfrac{\\sqrt3}{2}", 1.5], ["\\dfrac{5\\pi}{12}", "\\dfrac{5\\pi}{6}", "-\\dfrac{\\sqrt3}{2}", -1.5], ["\\dfrac{13\\pi}{12}", "\\dfrac{13\\pi}{6}", "\\dfrac{\\sqrt3}{2}", 1.5]]
      : s === "1" ? [["\\dfrac{\\pi}{6}", "\\dfrac{\\pi}{3}", "\\dfrac12", 0.5], ["\\dfrac{\\pi}{3}", "\\dfrac{2\\pi}{3}", "-\\dfrac12", -0.5], ["\\dfrac{7\\pi}{6}", "\\dfrac{7\\pi}{3}", "\\dfrac12", 0.5]]
      : [["\\dfrac{15\\pi}{8}", "\\dfrac{15\\pi}{4}", "\\dfrac{\\sqrt2}{2}", 1], ["\\dfrac{\\pi}{8}", "\\dfrac{\\pi}{4}", "\\dfrac{\\sqrt2}{2}", 1], ["\\dfrac{3\\pi}{8}", "\\dfrac{3\\pi}{4}", "-\\dfrac{\\sqrt2}{2}", -1], ["\\dfrac{9\\pi}{8}", "\\dfrac{9\\pi}{4}", "\\dfrac{\\sqrt2}{2}", 1], ["\\dfrac{5\\pi}{8}", "\\dfrac{5\\pi}{4}", "-\\dfrac{\\sqrt2}{2}", -1]];
    const [x, x2, cv, m] = pick(angs); const ks = k === 1 ? "" : String(k); const coef = s === "1" ? ks || "1" : ks + s; const two = s === "1" ? String(2 * k) : `${2 * k}${s}`; const ans = fix(k * m);
    return T8(VAL(`${coef}-${two}\\sin^2${x}`), dec(ans), [`$${coef}-${two}\\sin^2${x}=${coef}\\left(1-2\\sin^2${x}\\right)=${coef}\\cos${x2}$.`, `$\\cos${x2}=${cv}$, ответ $${t(ans)}$.`]); },
  pow_frac_prod: () => { const [p, q] = pick([[5, 7], [2, 3], [3, 5], [2, 7], [3, 7], [2, 5]]); const n = pick([6, 10, 12, 15, 20]); const a = int(1, n - 1), b = int(1, n - 1); const g1 = gcd(a, n), g2 = gcd(b, n); if (g1 === n || g2 === n) return NEW8.pow_frac_prod();
    const e1 = Math.min(a, b) ; const ans = p ** (a - e1) * q ** (b - e1); if (a === b || ans > 400) return NEW8.pow_frac_prod(); const pq = p * q;
    const F = (x, d) => { const g = gcd(x, d); return `\\frac{${x / g}}{${d / g}}`; };
    return T8(VAL(`\\dfrac{\\left(${p}^{${F(a, n)}}\\cdot${q}^{${F(b, n)}}\\right)^{${n}}}{${pq}^{${e1}}}`), ans, [`Числитель: $${p}^{${a}}\\cdot${q}^{${b}}$; знаменатель: $${pq}^{${e1}}=${p}^{${e1}}\\cdot${q}^{${e1}}$.`, `Частное равно $${p}^{${a - e1}}\\cdot${q}^{${b - e1}}=${ans}$.`]); },
  tg_from_cos: () => { const [a, b, c] = pick([[3, 4, 25], [5, 12, 169], [8, 15, 289], [7, 24, 625], [2, 5, 29], [1, 2, 5], [1, 3, 10], [2, 3, 13], [3, 5, 34], [1, 5, 26], [4, 5, 41]]); const h = Math.sqrt(c), sqr = Number.isInteger(h); // c = квадрат гипотенузы
    const given = pick(["cos", "sin"]); const q = pick([[1, "\\dfrac{\\pi}{2};\\pi", "II"], [2, "\\pi;\\dfrac{3\\pi}{2}", "III"], [3, "\\dfrac{3\\pi}{2};2\\pi", "IV"], [0, "0;\\dfrac{\\pi}{2}", "I"]]);
    const sg = { 0: [1, 1], 1: [-1, 1], 2: [-1, -1], 3: [1, -1] }[q[0]]; // [знак cos, знак sin]
    const cosV = sg[0] * (given === "cos" ? a : b), sinV = sg[1] * (given === "cos" ? b : a); const gV = given === "cos" ? cosV : sinV, oV = given === "cos" ? sinV : cosV;
    const show = (v) => (v < 0 ? "-" : "") + (sqr ? `\\dfrac{${Math.abs(v)}}{${h}}` : `\\dfrac{${Math.abs(v) === 1 ? "" : Math.abs(v)}\\sqrt{${c}}}{${c}}`); const tg = fix(sinV / cosV); if (String(tg).replace("-", "").replace(".", "").length > 4) return NEW8.tg_from_cos();
    const oName = given === "cos" ? "\\sin" : "\\cos", hT = sqr ? String(h) : `\\sqrt{${c}}`;
    return T8(`Найдите $\\operatorname{tg}\\alpha$, если $\\${given}\\alpha=${show(gV)}$ и $\\alpha\\in\\left(${q[1]}\\right)$.`, dec(tg),
      [`$\\${given}\\alpha=${gV < 0 ? "-" : ""}\\dfrac{${Math.abs(gV)}}{${hT}}$, значит $${oName}^2\\alpha=1-\\dfrac{${gV * gV}}{${c}}=\\dfrac{${oV * oV}}{${c}}$; в ${q[2]} четверти ${given === "cos" ? "синус" : "косинус"} ${oV < 0 ? "отрицателен" : "положителен"}: $${oName}\\alpha=${oV < 0 ? "-" : ""}\\dfrac{${Math.abs(oV)}}{${hT}}$.`, `$\\operatorname{tg}\\alpha=\\dfrac{\\sin\\alpha}{\\cos\\alpha}=\\dfrac{${sinV}}{${cosV}}=${t(tg)}$.`]); },
  pow_dec_same: () => { const b = pick([2, 3, 5, 7]), p = pick([2, 3, 4]), q = pick([1, 2, 3]); if (p === q) return NEW8.pow_dec_same(); const e = int(1, 4); // (b^p)^x / (b^q)^y = b^e: p x − q y = e, x,y с одним знаком после запятой
    let x, y; for (let tries = 0; tries < 50; tries++) { x = int(10, 40) / 10; const yy = fix((p * x - e) / q); if (yy > 0 && Number.isInteger(fix(yy * 10))) { y = yy; break; } } if (!y || b ** e > 800) return NEW8.pow_dec_same();
    return T8(VAL(`\\dfrac{${b ** p}^{${t(x)}}}{${b ** q}^{${t(y)}}}`), b ** e, [`$${b ** p}^{${t(x)}}=${b}^{${t(fix(p * x))}}$, $${b ** q}^{${t(y)}}=${b}^{${t(fix(q * y))}}$.`, `$${b}^{${t(fix(p * x))}-${t(fix(q * y))}}=${b}^{${e}}=${b ** e}$.`]); },
  pow_frac_mix: () => { const [p, q] = pick([[3, 4], [2, 3], [3, 5], [2, 5], [5, 7]]); const n = pick([4, 6, 8, 10]); const a = int(1, n - 1); // (p/q)^{a/n} · q^{b/n} · (pq)^{c/n}: p: a+c = n ; q: −a + b + c = n  ⇒ c = n − a, b = 2a
    const c = n - a, bq = 2 * a; const F = (x) => { const g = gcd(x, n); return n / g === 1 ? String(x / g) : `\\frac{${x / g}}{${n / g}}`; }; const dec0 = fix(p / q); if (!Number.isInteger(fix(dec0 * 100))) return NEW8.pow_frac_mix();
    return T8(VAL(`${t(dec0)}^{${F(a)}}\\cdot${q}^{${F(bq)}}\\cdot${p * q}^{${F(c)}}`), p * q, [`$${t(dec0)}=\\dfrac{${p}}{${q}}$, $${p * q}=${p}\\cdot${q}$: выражение равно $${p}^{${F(a)}+${F(c)}}\\cdot${q}^{-${F(a)}+${F(bq)}+${F(c)}}$.`, `$${p}^1\\cdot${q}^1=${p * q}$.`]); },
  cos2_diff: () => { const k = int(2, 9); const [x, x2, cv, m] = pick([["\\dfrac{9\\pi}{8}", "\\dfrac{9\\pi}{4}", "\\dfrac{\\sqrt2}{2}", 1], ["\\dfrac{\\pi}{8}", "\\dfrac{\\pi}{4}", "\\dfrac{\\sqrt2}{2}", 1], ["\\dfrac{5\\pi}{8}", "\\dfrac{5\\pi}{4}", "-\\dfrac{\\sqrt2}{2}", -1], ["\\dfrac{3\\pi}{8}", "\\dfrac{3\\pi}{4}", "-\\dfrac{\\sqrt2}{2}", -1], ["\\dfrac{7\\pi}{8}", "\\dfrac{7\\pi}{4}", "\\dfrac{\\sqrt2}{2}", 1]]);
    const ans = k * m;
    return T8(VAL(`${k}\\sqrt2\\cos^2${x}-${k}\\sqrt2\\sin^2${x}`), ans, [`$${k}\\sqrt2\\left(\\cos^2${x}-\\sin^2${x}\\right)=${k}\\sqrt2\\cos${x2}$.`, `$\\cos${x2}=${cv}$, ответ $${ans}$.`]); },
  sin2_sum_plus: () => { const a = int(5, 85), add = int(1, 9), k = int(1, 9) * (1 + add); const same = pick([true, false]); const f1 = pick(["\\sin", "\\cos"]);
    const f2 = same ? f1 : (f1 === "\\sin" ? "\\cos" : "\\sin"); const b = same ? pick([90 + a, 90 - a, 270 - a]) : pick([180 - a, 180 + a, 360 - a]); if (b === a || b <= 0) return NEW8.sin2_sum_plus();
    const co = f1 === "\\sin" ? "\\cos" : "\\sin"; const why = same ? `$${f2}${b}^\\circ=\\pm${co}${a}^\\circ$ (формулы приведения), поэтому $${f1}^2${a}^\\circ+${f2}^2${b}^\\circ=\\sin^2${a}^\\circ+\\cos^2${a}^\\circ=1$.` : `$${f2}${b}^\\circ=\\pm${f2}${a}^\\circ$ (формулы приведения), поэтому $${f1}^2${a}^\\circ+${f2}^2${b}^\\circ=\\sin^2${a}^\\circ+\\cos^2${a}^\\circ=1$.`;
    return T8(VAL(`\\dfrac{${k}}{${f1}^2${a}${D}+${add}+${f2}^2${b}${D}}`), k / (1 + add), [why, `$\\dfrac{${k}}{1+${add}}=${k / (1 + add)}$.`]); },
  cos_from_sin_root: () => { const c = int(1, 9), n = 100 - c * c; const given = pick(["sin", "cos"]), neg = pick([true, false]); const q = pick([[1, "\\dfrac{\\pi}{2};\\pi"], [2, "\\pi;\\dfrac{3\\pi}{2}"], [3, "\\dfrac{3\\pi}{2};2\\pi"], [0, "0;\\dfrac{\\pi}{2}"]]);
    const sg = { 0: [1, 1], 1: [-1, 1], 2: [-1, -1], 3: [1, -1] }[q[0]]; const gSign = given === "cos" ? sg[0] : sg[1], oSign = given === "cos" ? sg[1] : sg[0]; const o = given === "cos" ? "\\sin" : "\\cos"; const ans = fix(oSign * c / 10);
    const quarter = ["I", "II", "III", "IV"][q[0]];
    return T8(`Найдите $${o}\\alpha$, если $\\${given}\\alpha=${gSign < 0 ? "-" : ""}\\dfrac{\\sqrt{${n}}}{10}$ и $\\alpha\\in\\left(${q[1]}\\right)$.`, dec(ans), [`$${o}^2\\alpha=1-\\dfrac{${n}}{100}=\\dfrac{${c * c}}{100}$.`, `В ${quarter} четверти ${o === "\\sin" ? "синус" : "косинус"} ${oSign < 0 ? "отрицателен" : "положителен"}: $${o}\\alpha=${t(ans)}$.`]); },
};
