// v56. ЕГЭ №2 (векторы) по практикуму: 30 заданий как в открытом банке ФИПИ (текст один в один; векторы на рисунках —
// с теми же координатами, что в файле) + новые типы-генераторы для аналогов конфигураций, которых в банке не было.
import { int, pick, task, fix, dec, t, frac } from "./util.js";

const T = (text, answer, steps, fig) => task(2, text, answer, steps, fig);
const nz = (a, b) => { let x; do x = int(a, b); while (x === 0); return x; };
const V = (v) => `(${t(v[0])};${t(v[1])})`;                       // (3;-4)
const VV = (v) => `(${t(v[0])};\\ ${t(v[1])})`;                   // в тексте условия, как в банке: (3; -4)
const len2 = (v) => v[0] * v[0] + v[1] * v[1];
const sq = (n) => { const r = Math.sqrt(n); return Number.isInteger(r) ? String(r) : `\\sqrt{${n}}`; };
const add = (u, v) => [u[0] + v[0], u[1] + v[1]], sub = (u, v) => [u[0] - v[0], u[1] - v[1]], mul = (k, v) => [fix(k * v[0]), fix(k * v[1])];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
const sgn = (x) => (x < 0 ? `(${t(x)})` : t(x));

/** координатная плоскость с векторами: arrows = [{a:[x,y], b:[x,y], label}] */
function plane(arrows) {
  const xs = arrows.flatMap((r) => [r.a[0], r.b[0]]), ys = arrows.flatMap((r) => [r.a[1], r.b[1]]);
  const x0 = Math.min(-1, Math.min(...xs) - 1), x1 = Math.max(2, Math.max(...xs) + 1), y0 = Math.min(-1, Math.min(...ys) - 1), y1 = Math.max(2, Math.max(...ys) + 1);
  return { type: "graph", x: [x0, x1], y: [y0, y1], arrows };
}
/** случайная расстановка 2–3 векторов на плоскости без пересечений (хвосты в разных зонах) */
function layout(vecs) {
  for (let tries = 0; tries < 200; tries++) {
    const boxes = [], arrows = [];
    for (let i = 0; i < vecs.length; i++) { const v = vecs[i]; const tail = [int(-6, 6), int(-4, 5)]; const head = add(tail, v);
      if (head[0] < -7 || head[0] > 8 || head[1] < -5 || head[1] > 7) { arrows.length = 0; break; }
      const bx = [Math.min(tail[0], head[0]) - 0.6, Math.max(tail[0], head[0]) + 0.6, Math.min(tail[1], head[1]) - 0.6, Math.max(tail[1], head[1]) + 0.6];
      if (boxes.some((o) => bx[0] < o[1] && o[0] < bx[1] && bx[2] < o[3] && o[2] < bx[3])) { arrows.length = 0; break; }
      boxes.push(bx); arrows.push({ a: tail, b: head, label: ["a", "b", "c"][i] }); }
    if (arrows.length === vecs.length) return plane(arrows);
  }
  return null;
}
const rv = (m = 7) => { let v; do v = [int(-m, m), int(-m, m)]; while (v[0] === 0 && v[1] === 0); return v; };

// ---------- оригиналы практикума ----------
const O = (src, text, answer, steps, fig, ty) => ({ src, ...T(text, answer, steps, fig), ty });
const AR = (a, b, label) => ({ a, b, label });
export const ORIG2 = [
  O(1, `На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите скалярное произведение $\\vec a\\cdot\\vec b$.`, 12,
    ["По рисунку: $\\vec a(4;6)$ (от точки $(1;2)$ к $(5;8)$), $\\vec b(6;-2)$.", "$\\vec a\\cdot\\vec b=4\\cdot6+6\\cdot(-2)=24-12=12$."], plane([AR([1, 2], [5, 8], "a"), AR([5, 5], [11, 3], "b")]), "pic_dot"),
  O(2, `Даны векторы $\\vec a\\,(1;\\ 2)$, $\\vec b\\,(-3;\\ 6)$ и $\\vec c\\,(4;\\ -2)$. Найдите длину вектора $\\vec a-\\vec b+\\vec c$.`, 10,
    ["$\\vec a-\\vec b+\\vec c=(1+3+4;\\ 2-6-2)=(8;-6)$.", "$|\\vec a-\\vec b+\\vec c|=\\sqrt{64+36}=10$."], null, "sum3_len"),
  O(3, `На плоскости отмечены точки $A(1;\\ 1)$, $B(3;\\ 2)$ и $C(2;\\ 4)$. Найдите длину вектора $\\overrightarrow{AB}+\\overrightarrow{AC}$.`, 5,
    ["$\\overrightarrow{AB}=(2;1)$, $\\overrightarrow{AC}=(1;3)$, сумма $(3;4)$.", "$|\\overrightarrow{AB}+\\overrightarrow{AC}|=\\sqrt{9+16}=5$."], { type: "graph", x: [-1, 5], y: [-1, 5], points: [{ x: 1, y: 1, label: "A" }, { x: 3, y: 2, label: "B" }, { x: 2, y: 4, label: "C" }] }, 13),
  O(4, `Найдите длину суммы векторов $\\vec a$ и $\\vec b$, изображённых на клетчатой бумаге с размером клетки $1\\times1$.`, 3,
    ["По клеткам: $\\vec a(2;1)$, $\\vec b(-2;2)$.", "$\\vec a+\\vec b=(0;3)$, длина $3$."], { type: "cells", w: 9, h: 8, arrows: [AR([2, 2], [4, 3], "a"), AR([6, 4], [4, 6], "b")] }, 9),
  O(5, `Длина вектора $\\overrightarrow{AB}$ равна 7, длина вектора $\\overrightarrow{AC}$ равна 4. Косинус угла между этими векторами равен $-\\dfrac{1}{56}$. Найдите длину вектора $\\overrightarrow{AB}+\\overrightarrow{AC}$.`, 8,
    ["$|\\vec u+\\vec v|^2=|\\vec u|^2+|\\vec v|^2+2|\\vec u||\\vec v|\\cos\\alpha$.", "$|\\overrightarrow{AB}+\\overrightarrow{AC}|^2=49+16+2\\cdot7\\cdot4\\cdot\\left(-\\dfrac{1}{56}\\right)=65-1=64$, длина $8$."], null, "len_sum_cos"),
  O(6, `Длина вектора $\\overrightarrow{AB}$ равна 3, длина вектора $\\overrightarrow{AB}+\\overrightarrow{AC}$ равна 6. Косинус угла $BAC$ равен $-\\dfrac{11}{21}$. Найдите длину вектора $\\overrightarrow{AC}$.`, 7,
    ["Пусть $|\\overrightarrow{AC}|=x$. Тогда $|\\overrightarrow{AB}+\\overrightarrow{AC}|^2=9+x^2+2\\cdot3\\cdot x\\cdot\\left(-\\dfrac{11}{21}\\right)=36$.", "$x^2-\\dfrac{22}{7}x-27=0$, то есть $7x^2-22x-189=0$; $D=484+5292=5776=76^2$, $x=\\dfrac{22+76}{14}=7$ (второй корень отрицателен)."], null, "len_from_sum"),
  O(7, `На плоскости отмечены точки $A(-2;\\ 5)$, $B(4;\\ 3)$ и $C(4;\\ 7)$. Найдите длину вектора $\\overrightarrow{AB}-\\overrightarrow{AC}$.`, 4,
    ["$\\overrightarrow{AB}-\\overrightarrow{AC}=\\overrightarrow{CB}=(4-4;\\ 3-7)=(0;-4)$.", "Длина равна $4$."], { type: "graph", x: [-3, 5], y: [-1, 8], points: [{ x: -2, y: 5, label: "A" }, { x: 4, y: 3, label: "B" }, { x: 4, y: 7, label: "C" }] }, "pts_diff"),
  O(8, `Найдите длину разности векторов $\\vec a$ и $\\vec b$, изображённых на клетчатой бумаге с размером клетки $1\\times1$.`, 4,
    ["По клеткам: $\\vec a(3;2)$, $\\vec b(-1;2)$.", "$\\vec a-\\vec b=(4;0)$, длина $4$."], { type: "cells", w: 10, h: 8, arrows: [AR([3, 4], [6, 6], "a"), AR([6, 2], [5, 4], "b")] }, 10),
  O(9, `Длина вектора $\\overrightarrow{AB}$ равна 6, длина вектора $\\overrightarrow{AC}$ равна 7. Косинус угла между этими векторами равен $\\dfrac57$. Найдите длину вектора $\\overrightarrow{AB}-\\overrightarrow{AC}$.`, 5,
    ["$|\\vec u-\\vec v|^2=|\\vec u|^2+|\\vec v|^2-2|\\vec u||\\vec v|\\cos\\alpha$.", "$|\\overrightarrow{AB}-\\overrightarrow{AC}|^2=36+49-2\\cdot6\\cdot7\\cdot\\dfrac57=85-60=25$, длина $5$."], null, "len_sum_cos"),
  O(10, `Длина вектора $\\overrightarrow{AB}$ равна 6, длина вектора $\\overrightarrow{AB}-\\overrightarrow{AC}$ равна 7. Косинус угла $BAC$ равен $\\dfrac{23}{72}$. Найдите длину вектора $\\overrightarrow{AC}$.`, 6,
    ["Пусть $|\\overrightarrow{AC}|=x$. Тогда $|\\overrightarrow{AB}-\\overrightarrow{AC}|^2=36+x^2-2\\cdot6\\cdot x\\cdot\\dfrac{23}{72}=49$.", "$x^2-\\dfrac{23}{6}x-13=0$, то есть $6x^2-23x-78=0$; $D=529+1872=2401=49^2$, $x=\\dfrac{23+49}{12}=6$."], null, "len_from_sum"),
  O(11, `На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите скалярное произведение векторов $\\vec a$ и $2\\vec b$.`, 112,
    ["По рисунку: $\\vec a(-4;-9)$, $\\vec b(-5;-4)$, значит $2\\vec b(-10;-8)$.", "$\\vec a\\cdot2\\vec b=(-4)(-10)+(-9)(-8)=40+72=112$."], plane([AR([-2, 5], [-6, -4], "a"), AR([6, 2], [1, -2], "b")]), "pic_dot"),
  O(12, `Даны векторы $\\vec a\\,(2;\\ 3)$ и $\\vec b\\,(-3;\\ b_0)$. Найдите $b_0$, если $|\\vec b|=1{,}5|\\vec a|$. Если таких значений несколько, в ответ запишите меньшее из них.`, "-4,5",
    ["$|\\vec a|^2=4+9=13$, значит $|\\vec b|^2=1{,}5^2\\cdot13=29{,}25$.", "$9+b_0^2=29{,}25$, $b_0^2=20{,}25$, $b_0=\\pm4{,}5$; меньшее значение $-4{,}5$."], null, 14),
  O(13, `На координатной плоскости изображены векторы $\\vec a$, $\\vec b$ и $\\vec c$. Найдите длину вектора $\\vec a+\\vec b+\\vec c$.`, 5,
    ["По рисунку: $\\vec a(4;-3)$, $\\vec b(0;4)$, $\\vec c(-8;2)$.", "$\\vec a+\\vec b+\\vec c=(-4;3)$, длина $\\sqrt{16+9}=5$."], plane([AR([-7, 6], [-3, 3], "a"), AR([2, 1], [2, 5], "b"), AR([4, -4], [-4, -2], "c")]), "pic_sum3"),
  O(14, `Даны векторы $\\vec a\\,(2;\\ -5)$ и $\\vec b\\,(5;\\ 7)$. Найдите скалярное произведение векторов $0{,}6\\vec a$ и $1{,}4\\vec b$.`, -21,
    ["$0{,}6\\vec a\\cdot1{,}4\\vec b=0{,}84\\,(\\vec a\\cdot\\vec b)$.", "$\\vec a\\cdot\\vec b=10-35=-25$, ответ $0{,}84\\cdot(-25)=-21$."], null, "dot_scaled"),
  O(15, `На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите $\\cos\\alpha$, где $\\alpha$ — угол между векторами $\\vec a$ и $\\vec b$.`, "-0,8",
    ["По рисунку: $\\vec a(-3;6)$, $\\vec b(8;-4)$.", "$\\cos\\alpha=\\dfrac{\\vec a\\cdot\\vec b}{|\\vec a||\\vec b|}=\\dfrac{-24-24}{\\sqrt{45}\\cdot\\sqrt{80}}=\\dfrac{-48}{60}=-0{,}8$."], plane([AR([-1, -4], [-4, 2], "a"), AR([-3, 5], [5, 1], "b")]), "pic_cos"),
  O(16, `Даны векторы $\\vec a\\,(6;\\ -1)$, $\\vec b\\,(-5;\\ -2)$ и $\\vec c\\,(-3;\\ 5)$. Найдите длину вектора $\\vec a-\\vec b+\\vec c$.`, 10,
    ["$\\vec a-\\vec b+\\vec c=(6+5-3;\\ -1+2+5)=(8;6)$.", "$|\\vec a-\\vec b+\\vec c|=\\sqrt{64+36}=10$."], null, "sum3_len"),
  O(17, `На координатной плоскости изображены векторы $\\vec a$, $\\vec b$ и $\\vec c$. Найдите скалярное произведение $\\vec a\\cdot(\\vec b+\\vec c)$.`, 42,
    ["По рисунку: $\\vec a(-6;5)$, $\\vec b(0;5)$, $\\vec c(-7;-5)$.", "$\\vec b+\\vec c=(-7;0)$, $\\vec a\\cdot(\\vec b+\\vec c)=(-6)(-7)+5\\cdot0=42$."], plane([AR([-1, -2], [-7, 3], "a"), AR([5, -4], [5, 1], "b"), AR([1, 4], [-6, -1], "c")]), "pic_dot3"),
  O(18, `Даны векторы $\\vec a\\,(-1;\\ 3)$, $\\vec b\\,(4;\\ 1)$ и $\\vec c\\,(2;\\ c_0)$. Найдите $c_0$, если $(\\vec a+\\vec b)\\cdot\\vec c=0$.`, "-1,5",
    ["$\\vec a+\\vec b=(3;4)$.", "$(3;4)\\cdot(2;c_0)=6+4c_0=0$, откуда $c_0=-1{,}5$."], null, "dot_zero"),
  O(19, `На координатной плоскости изображены векторы $\\vec a$, $\\vec b$ и $\\vec c$. Найдите длину вектора $\\vec a+\\vec b-\\vec c$.`, 17,
    ["По рисунку: $\\vec a(-4;-5)$, $\\vec b(9;0)$, $\\vec c(-3;10)$.", "$\\vec a+\\vec b-\\vec c=(-4+9+3;\\ -5+0-10)=(8;-15)$, длина $\\sqrt{64+225}=17$."], plane([AR([-3, 4], [-7, -1], "a"), AR([-4, 5], [5, 5], "b"), AR([4, -4], [1, 6], "c")]), "pic_sum3"),
  O(20, `Даны векторы $\\vec a\\,(-2;\\ 4)$ и $\\vec b\\,(2;\\ -1)$. Известно, что векторы $\\vec c\\,(x_c;\\ y_c)$ и $\\vec b$ сонаправленные, а $|\\vec c|=|\\vec a|$. Найдите $x_c+y_c$.`, 2,
    ["$|\\vec a|=\\sqrt{4+16}=\\sqrt{20}=2\\sqrt5$, $|\\vec b|=\\sqrt5$.", "Сонаправленный вектор нужной длины: $\\vec c=2\\vec b=(4;-2)$.", "$x_c+y_c=4-2=2$."], null, "codir"),
  O(21, `На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите скалярное произведение $\\vec a\\cdot\\vec b$.`, 66,
    ["По рисунку: $\\vec a(-6;3)$, $\\vec b(-10;2)$.", "$\\vec a\\cdot\\vec b=(-6)(-10)+3\\cdot2=60+6=66$."], plane([AR([-1, 2], [-7, 5], "a"), AR([5, -4], [-5, -2], "b")]), "pic_dot"),
  O(22, `Даны векторы $\\vec a\\,(3;\\ 7)$, $\\vec b\\,(8;\\ 9)$. Найдите длину вектора $1{,}2\\vec a-0{,}7\\vec b$.`, "2,9",
    ["$1{,}2\\vec a=(3{,}6;\\ 8{,}4)$, $0{,}7\\vec b=(5{,}6;\\ 6{,}3)$, разность $(-2;\\ 2{,}1)$.", "Длина $\\sqrt{4+4{,}41}=\\sqrt{8{,}41}=2{,}9$."], null, "lin_len"),
  O(23, `На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите координаты вектора $\\vec c$, если $\\vec c=0{,}5\\vec b-\\vec a$. В ответ запишите сумму координат вектора $\\vec c$.`, "4,5",
    ["По рисунку: $\\vec a(-6;4)$, $\\vec b(-3;8)$.", "$\\vec c=0{,}5\\vec b-\\vec a=(-1{,}5+6;\\ 4-4)=(4{,}5;\\ 0)$, сумма координат $4{,}5$."], plane([AR([1, 2], [-5, 6], "a"), AR([5, -4], [2, 4], "b")]), "pic_lin"),
  O(24, `Даны векторы $\\vec a\\,(4;\\ y_a)$ и $\\vec b\\,(x_b;\\ 0)$, косинус угла между которыми равен $\\dfrac{2}{\\sqrt5}$. Найдите $y_a$. Если таких значений несколько, в ответ запишите большее из них.`, 2,
    ["$\\cos\\alpha=\\dfrac{4x_b}{\\sqrt{16+y_a^2}\\cdot|x_b|}=\\pm\\dfrac{4}{\\sqrt{16+y_a^2}}$; косинус положителен, значит $x_b>0$ и $\\dfrac{4}{\\sqrt{16+y_a^2}}=\\dfrac{2}{\\sqrt5}$.", "$16+y_a^2=20$, $y_a=\\pm2$; большее значение $2$."], null, "cos_find"),
  O(25, `На координатной плоскости изображены векторы $\\vec a$, $\\vec b$ и $\\vec c$. Найдите скалярное произведение $\\vec a\\cdot(\\vec b-\\vec c)$.`, 31,
    ["По рисунку: $\\vec a(8;-5)$, $\\vec b(-7;-3)$, $\\vec c(-9;0)$.", "$\\vec b-\\vec c=(2;-3)$, $\\vec a\\cdot(\\vec b-\\vec c)=16+15=31$."], plane([AR([-3, 6], [5, 1], "a"), AR([1, 5], [-6, 2], "b"), AR([3, -4], [-6, -4], "c")]), "pic_dot3"),
  O(26, `Даны векторы $\\vec a\\,(14;\\ -2)$ и $\\vec b\\,(-7;\\ -1)$. Найдите $\\cos\\alpha$, где $\\alpha$ — угол между векторами $\\vec a$ и $\\vec b$.`, "-0,96",
    ["$\\vec a\\cdot\\vec b=-98+2=-96$, $|\\vec a|=\\sqrt{200}$, $|\\vec b|=\\sqrt{50}$.", "$\\cos\\alpha=\\dfrac{-96}{\\sqrt{200\\cdot50}}=\\dfrac{-96}{100}=-0{,}96$."], null, "cos_coords"),
  O(27, `На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите длину вектора $2\\vec b-\\vec a$.`, 26,
    ["По рисунку: $\\vec a(6;10)$, $\\vec b(-2;-7)$.", "$2\\vec b-\\vec a=(-4-6;\\ -14-10)=(-10;-24)$, длина $\\sqrt{100+576}=26$."], plane([AR([-5, -4], [1, 6], "a"), AR([5, 5], [3, -2], "b")]), "pic_lin_len"),
  O(28, `Даны векторы $\\vec a\\,(3;\\ -1)$, $\\vec b\\,(2;\\ 0)$ и $\\vec c\\,(4;\\ c_0)$. Найдите $c_0$, если $(\\vec a-\\vec b)\\cdot\\vec c=0$.`, 4,
    ["$\\vec a-\\vec b=(1;-1)$.", "$(1;-1)\\cdot(4;c_0)=4-c_0=0$, откуда $c_0=4$."], null, "dot_zero"),
  O(29, `На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите скалярное произведение векторов $2\\vec a$ и $\\vec b$.`, -60,
    ["По рисунку: $\\vec a(4;-6)$, $\\vec b(3;7)$, значит $2\\vec a(8;-12)$.", "$2\\vec a\\cdot\\vec b=24-84=-60$."], plane([AR([-6, 4], [-2, -2], "a"), AR([-1, -4], [2, 3], "b")]), "pic_dot"),
  O(30, `Даны векторы $\\vec a\\,(4;\\ -1)$ и $\\vec b\\,(b_0;\\ 8)$. Найдите $b_0$, если $|\\vec b|=2{,}5|\\vec a|$. Если таких значений несколько, в ответ запишите большее из них.`, "6,5",
    ["$|\\vec a|^2=17$, значит $|\\vec b|^2=6{,}25\\cdot17=106{,}25$.", "$b_0^2+64=106{,}25$, $b_0^2=42{,}25$, $b_0=\\pm6{,}5$; большее значение $6{,}5$."], null, 14),
];

// ---------- новые типы-генераторы ----------
const COSB = [[[3, 4], [4, 3]], [[1, 2], [2, 1]], [[1, 3], [3, 1]], [[1, 1], [7, 1]], [[3, 4], [0, 1]], [[3, 4], [1, 0]], [[1, 2], [-1, 2]], [[1, 1], [-1, 7]], [[3, 4], [3, -4]], [[1, 2], [1, -2]], [[1, 3], [1, -3]], [[1, 1], [7, -1]], [[2, 1], [2, -1]], [[3, 4], [-3, 4]], [[1, 7], [7, 1]], [[1, 7], [1, -7]]];
const again = (f) => f();
export const NEW2 = {
  pic_dot: () => { const a = rv(8), b = rv(8); const k = pick([[1, 1], [1, 1], [1, 2], [2, 1], [1, 3], [3, 1]]); const fig = layout([a, b]); if (!fig) return NEW2.pic_dot();
    const q = k[0] === 1 && k[1] === 1 ? `скалярное произведение $\\vec a\\cdot\\vec b$` : `скалярное произведение векторов $${k[0] === 1 ? "" : k[0]}\\vec a$ и $${k[1] === 1 ? "" : k[1]}\\vec b$`;
    const ans = k[0] * k[1] * dot(a, b);
    return T(`На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите ${q}.`, ans,
      [`По рисунку: $\\vec a${V(a)}$, $\\vec b${V(b)}$.`, k[0] * k[1] === 1 ? `$\\vec a\\cdot\\vec b=${sgn(a[0])}\\cdot${sgn(b[0])}+${sgn(a[1])}\\cdot${sgn(b[1])}=${a[0] * b[0]}${a[1] * b[1] < 0 ? "" : "+"}${a[1] * b[1]}=${ans}$.` : `$${k[0] === 1 ? "" : k[0]}\\vec a\\cdot${k[1] === 1 ? "" : k[1]}\\vec b=${k[0] * k[1]}\\,(\\vec a\\cdot\\vec b)=${k[0] * k[1]}\\cdot(${a[0] * b[0]}${a[1] * b[1] < 0 ? "" : "+"}${a[1] * b[1]})=${ans}$.`], fig); },
  sum3_len: () => { const a = rv(7), b = rv(7), c = rv(7); const s = pick([[1, -1, 1], [1, 1, 1], [1, 1, -1], [1, -1, -1]]); const r = [s[0] * a[0] + s[1] * b[0] + s[2] * c[0], s[0] * a[1] + s[1] * b[1] + s[2] * c[1]]; const L = Math.sqrt(len2(r)); if (!Number.isInteger(L) || L === 0) return NEW2.sum3_len();
    const e = `\\vec a${s[1] < 0 ? "-" : "+"}\\vec b${s[2] < 0 ? "-" : "+"}\\vec c`;
    return T(`Даны векторы $\\vec a\\,${VV(a)}$, $\\vec b\\,${VV(b)}$ и $\\vec c\\,${VV(c)}$. Найдите длину вектора $${e}$.`, L,
      [`$${e}=(${a[0]}${s[1] < 0 ? "-" : "+"}${sgn(b[0])}${s[2] < 0 ? "-" : "+"}${sgn(c[0])};\\ ${a[1]}${s[1] < 0 ? "-" : "+"}${sgn(b[1])}${s[2] < 0 ? "-" : "+"}${sgn(c[1])})=${V(r)}$.`, `$|${e}|=\\sqrt{${r[0] * r[0]}+${r[1] * r[1]}}=${L}$.`]); },
  len_sum_cos: () => { const p = int(2, 9), q = int(2, 9), s = int(Math.abs(p - q) + 1, p + q - 1), m = pick([1, -1]); const num = s * s - p * p - q * q; // 2pq·cos·m = num
    if (num === 0) return NEW2.len_sum_cos(); const g = (a, b) => (b ? g(b, a % b) : Math.abs(a)); let n = num * m, d = 2 * p * q; const G = g(n, d); n /= G; d /= G; if (d > 99) return NEW2.len_sum_cos();
    const cosT = d === 1 ? String(n) : `${n < 0 ? "-" : ""}\\dfrac{${Math.abs(n)}}{${d}}`;
    const op = m === 1 ? "+" : "-";
    return T(`Длина вектора $\\overrightarrow{AB}$ равна ${p}, длина вектора $\\overrightarrow{AC}$ равна ${q}. Косинус угла между этими векторами равен $${cosT}$. Найдите длину вектора $\\overrightarrow{AB}${op}\\overrightarrow{AC}$.`, s,
      [`$|\\vec u${op}\\vec v|^2=|\\vec u|^2+|\\vec v|^2${op}2|\\vec u||\\vec v|\\cos\\alpha$.`, `$|\\overrightarrow{AB}${op}\\overrightarrow{AC}|^2=${p * p}+${q * q}${op}2\\cdot${p}\\cdot${q}\\cdot\\left(${cosT}\\right)=${p * p + q * q}${num * 1 < 0 ? "-" : "+"}${Math.abs(num)}=${s * s}$, длина $${s}$.`]); },
  len_from_sum: () => { const p = int(2, 9), x = int(2, 9), s = int(Math.abs(p - x) + 1, p + x - 1), m = pick([1, -1]); const num = s * s - p * p - x * x; if (num === 0 || s === p) return NEW2.len_from_sum();
    const g = (a, b) => (b ? g(b, a % b) : Math.abs(a)); let n = num * m, d = 2 * p * x; const G = g(n, d); n /= G; d /= G; if (d > 99) return NEW2.len_from_sum();
    const cosT = d === 1 ? String(n) : `${n < 0 ? "-" : ""}\\dfrac{${Math.abs(n)}}{${d}}`; const op = m === 1 ? "+" : "-";
    // уравнение: x^2 + (op)2p·cos·x + p^2 - s^2 = 0  → d x^2 ± 2p n x + d(p^2-s^2) = 0, корни x и -(2pn/d)... второй корень = -(p^2-s^2)/x
    let k = m * 2 * p * n, c0 = d * (p * p - s * s), d2 = d; const G2 = g(g(Math.abs(k), d2), Math.abs(c0)); k /= G2; c0 /= G2; d2 /= G2; const x2 = frac(c0, d2 * x); const D = k * k - 4 * d2 * c0; if (!Number.isInteger(Math.sqrt(D))) return NEW2.len_from_sum();
    return T(`Длина вектора $\\overrightarrow{AB}$ равна ${p}, длина вектора $\\overrightarrow{AB}${op}\\overrightarrow{AC}$ равна ${s}. Косинус угла $BAC$ равен $${cosT}$. Найдите длину вектора $\\overrightarrow{AC}$.`, x,
      [`Пусть $|\\overrightarrow{AC}|=x$. Тогда $|\\overrightarrow{AB}${op}\\overrightarrow{AC}|^2=${p * p}+x^2${op}2\\cdot${p}\\cdot x\\cdot\\left(${cosT}\\right)=${s * s}$.`, `Получаем уравнение $${d2 === 1 ? "" : d2}x^2${k < 0 ? "-" : "+"}${Math.abs(k) === 1 ? "" : Math.abs(k)}x${c0 < 0 ? "-" : "+"}${Math.abs(c0)}=0$; $D=${k * k}${-4 * d2 * c0 < 0 ? "-" : "+"}${Math.abs(4 * d2 * c0)}=${D}=${Math.sqrt(D)}^2$.`, `Корни $x=${x}$ и $x=${x2}$; длина положительна, значит $|\\overrightarrow{AC}|=${x}$.`]); },
  pts_diff: () => { const A = [int(-5, 5), int(-5, 5)], d = rv(6); const B = add(A, rv(6)), C = sub(B, d); const L = Math.sqrt(len2(d)); if (!Number.isInteger(L) || L === 0 || Math.abs(C[0]) > 8 || Math.abs(C[1]) > 8 || (B[0] === C[0] && B[1] === C[1])) return NEW2.pts_diff();
    return T(`На плоскости отмечены точки $A${VV(A)}$, $B${VV(B)}$ и $C${VV(C)}$. Найдите длину вектора $\\overrightarrow{AB}-\\overrightarrow{AC}$.`, L,
      [`$\\overrightarrow{AB}-\\overrightarrow{AC}=\\overrightarrow{CB}=(${B[0]}-${sgn(C[0])};\\ ${B[1]}-${sgn(C[1])})=${V(d)}$.`, `Длина равна $\\sqrt{${d[0] * d[0]}+${d[1] * d[1]}}=${L}$.`],
      { type: "graph", x: [Math.min(A[0], B[0], C[0], 0) - 1, Math.max(A[0], B[0], C[0], 1) + 1], y: [Math.min(A[1], B[1], C[1], 0) - 1, Math.max(A[1], B[1], C[1], 1) + 1], points: [{ x: A[0], y: A[1], label: "A" }, { x: B[0], y: B[1], label: "B" }, { x: C[0], y: C[1], label: "C" }] }); },
  pic_sum3: () => { const a = rv(7), b = rv(7), c = rv(7); const s = pick([[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1]]); const r = [s[0] * a[0] + s[1] * b[0] + s[2] * c[0], s[0] * a[1] + s[1] * b[1] + s[2] * c[1]]; const L = Math.sqrt(len2(r)); if (!Number.isInteger(L) || L === 0) return NEW2.pic_sum3();
    const fig = layout([a, b, c]); if (!fig) return NEW2.pic_sum3(); const e = `\\vec a${s[1] < 0 ? "-" : "+"}\\vec b${s[2] < 0 ? "-" : "+"}\\vec c`;
    return T(`На координатной плоскости изображены векторы $\\vec a$, $\\vec b$ и $\\vec c$. Найдите длину вектора $${e}$.`, L,
      [`По рисунку: $\\vec a${V(a)}$, $\\vec b${V(b)}$, $\\vec c${V(c)}$.`, `$${e}=${V(r)}$, длина $\\sqrt{${r[0] * r[0]}+${r[1] * r[1]}}=${L}$.`], fig); },
  dot_scaled: () => { const a = rv(8), b = rv(8), k1 = pick([0.5, 0.6, 1.5, 2, 0.4, 2.5, 0.8]), k2 = pick([1.2, 1.4, 2, 0.5, 3, 1.5, 0.25]); const ans = fix(k1 * k2 * dot(a, b)); if (dot(a, b) === 0 || String(ans).replace("-", "").replace(".", "").length > 5) return NEW2.dot_scaled();
    return T(`Даны векторы $\\vec a\\,${VV(a)}$ и $\\vec b\\,${VV(b)}$. Найдите скалярное произведение векторов $${t(k1)}\\vec a$ и $${t(k2)}\\vec b$.`, dec(ans),
      [`$${t(k1)}\\vec a\\cdot${t(k2)}\\vec b=${t(fix(k1 * k2))}\\,(\\vec a\\cdot\\vec b)$.`, `$\\vec a\\cdot\\vec b=${a[0] * b[0]}${a[1] * b[1] < 0 ? "" : "+"}${a[1] * b[1]}=${dot(a, b)}$, ответ $${t(fix(k1 * k2))}\\cdot${sgn(dot(a, b))}=${t(ans)}$.`]); },
  pic_cos: () => { const base = pick(COSB);
    const k1 = int(1, 2), k2 = int(1, 3); const a = mul(k1 * pick([1, -1]), base[0]), b = mul(k2 * pick([1, -1]), base[1]); const c = fix(dot(a, b) / Math.sqrt(len2(a) * len2(b))); if (String(c).replace("-", "").replace(".", "").length > 4) return NEW2.pic_cos();
    const fig = layout([a, b]); if (!fig) return NEW2.pic_cos();
    return T(`На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите $\\cos\\alpha$, где $\\alpha$ — угол между векторами $\\vec a$ и $\\vec b$.`, dec(c),
      [`По рисунку: $\\vec a${V(a)}$, $\\vec b${V(b)}$.`, `$\\cos\\alpha=\\dfrac{\\vec a\\cdot\\vec b}{|\\vec a||\\vec b|}=\\dfrac{${dot(a, b)}}{\\sqrt{${len2(a)}}\\cdot\\sqrt{${len2(b)}}}=\\dfrac{${dot(a, b)}}{${Math.sqrt(len2(a) * len2(b))}}=${t(c)}$.`], fig); },
  pic_dot3: () => { const a = rv(8), b = rv(7), c = rv(7); const m = pick([1, -1]); const bc = m === 1 ? add(b, c) : sub(b, c); const ans = dot(a, bc); const fig = layout([a, b, c]); if (!fig) return NEW2.pic_dot3();
    return T(`На координатной плоскости изображены векторы $\\vec a$, $\\vec b$ и $\\vec c$. Найдите скалярное произведение $\\vec a\\cdot(\\vec b${m === 1 ? "+" : "-"}\\vec c)$.`, ans,
      [`По рисунку: $\\vec a${V(a)}$, $\\vec b${V(b)}$, $\\vec c${V(c)}$.`, `$\\vec b${m === 1 ? "+" : "-"}\\vec c=${V(bc)}$, $\\vec a\\cdot(\\vec b${m === 1 ? "+" : "-"}\\vec c)=${sgn(a[0])}\\cdot${sgn(bc[0])}+${sgn(a[1])}\\cdot${sgn(bc[1])}=${ans}$.`], fig); },
  dot_zero: () => { const a = rv(6), b = rv(6), m = pick([1, -1]); const s = m === 1 ? add(a, b) : sub(a, b); if (s[1] === 0) return NEW2.dot_zero(); const cx = nz(-6, 6), k = pick([0, 0, 0, int(-12, 12)]); const c0 = fix((k - s[0] * cx) / s[1]); if (String(c0).replace("-", "").replace(".", "").length > 4) return NEW2.dot_zero();
    return T(`Даны векторы $\\vec a\\,${VV(a)}$, $\\vec b\\,${VV(b)}$ и $\\vec c\\,(${cx};\\ c_0)$. Найдите $c_0$, если $(\\vec a${m === 1 ? "+" : "-"}\\vec b)\\cdot\\vec c=${k}$.`, dec(c0),
      [`$\\vec a${m === 1 ? "+" : "-"}\\vec b=${V(s)}$.`, `$${V(s)}\\cdot(${cx};c_0)=${s[0] * cx}${s[1] < 0 ? "-" : "+"}${Math.abs(s[1]) === 1 ? "" : Math.abs(s[1])}c_0=${k}$, откуда $c_0=${t(c0)}$.`]); },
  codir: () => { const b = rv(4), k = int(2, 4); const c = mul(k, b); const a0 = [int(-6, 6), int(-6, 6)]; if (len2(a0) !== len2(c) || (a0[0] === c[0] && a0[1] === c[1])) return NEW2.codir();
    const w = pick(["сонаправленные", "противоположно направленные"]); const cc = w === "сонаправленные" ? c : mul(-1, c);
    return T(`Даны векторы $\\vec a\\,${VV(a0)}$ и $\\vec b\\,${VV(b)}$. Известно, что векторы $\\vec c\\,(x_c;\\ y_c)$ и $\\vec b$ ${w}, а $|\\vec c|=|\\vec a|$. Найдите $x_c+y_c$.`, cc[0] + cc[1],
      [`$|\\vec a|=\\sqrt{${len2(a0)}}$, $|\\vec b|=\\sqrt{${len2(b)}}$, отношение длин $\\sqrt{${len2(a0) / len2(b)}}=${k}$.`, `${w === "сонаправленные" ? `Сонаправленный вектор: $\\vec c=${k}\\vec b=${V(cc)}$.` : `Противоположно направленный вектор: $\\vec c=-${k}\\vec b=${V(cc)}$.`}`, `$x_c+y_c=${cc[0] + cc[1]}$.`]); },
  lin_len: () => { const a = rv(9), b = rv(9), k1 = pick([1.2, 0.5, 1.5, 2, 0.8, 3, 0.4]), k2 = pick([0.7, 0.5, 1.5, 2, 0.6, 1, 0.2]); const m = pick([1, -1]); const r = m === 1 ? add(mul(k1, a), mul(k2, b)) : sub(mul(k1, a), mul(k2, b)); const L = fix(Math.sqrt(len2(r))); if (L === 0 || String(L).replace(".", "").length > 3 || String(fix(len2(r))).length > 6) return NEW2.lin_len();
    return T(`Даны векторы $\\vec a\\,${VV(a)}$, $\\vec b\\,${VV(b)}$. Найдите длину вектора $${t(k1)}\\vec a${m === 1 ? "+" : "-"}${t(k2)}\\vec b$.`, dec(L),
      [`$${t(k1)}\\vec a=${V(mul(k1, a))}$, $${t(k2)}\\vec b=${V(mul(k2, b))}$, ${m === 1 ? "сумма" : "разность"} $${V(r)}$.`, `Длина $\\sqrt{${t(fix(r[0] * r[0]))}+${t(fix(r[1] * r[1]))}}=\\sqrt{${t(fix(len2(r)))}}=${t(L)}$.`]); },
  pic_lin: () => { const a = rv(7), b = rv(7); const k1 = pick([1, 2, 0.5, -1, 3]), k2 = pick([1, 2, 0.5, -1, -2]); if (k1 === 1 && k2 === 1) return NEW2.pic_lin(); const fig = layout([a, b]); if (!fig) return NEW2.pic_lin();
    const c = add(mul(k1, a), mul(k2, b)); const ans = fix(c[0] + c[1]);
    const term = (k, v) => (k === 1 ? `\\vec ${v}` : k === -1 ? `-\\vec ${v}` : `${t(k)}\\vec ${v}`); const e = term(k1, "a") + (k2 < 0 ? term(k2, "b") : "+" + term(k2, "b"));
    return T(`На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите координаты вектора $\\vec c$, если $\\vec c=${e}$. В ответ запишите сумму координат вектора $\\vec c$.`, dec(ans),
      [`По рисунку: $\\vec a${V(a)}$, $\\vec b${V(b)}$.`, `$\\vec c=${e}=${V(c)}$, сумма координат $${t(c[0])}${c[1] < 0 ? "" : "+"}${t(c[1])}=${t(ans)}$.`], fig); },
  pic_lin_len: () => { const a = rv(7), b = rv(7); const k1 = pick([1, 2, 3, 1, 2]), k2 = pick([1, 2, 3, 1, 2]); const m = pick([1, -1]); const r = m === 1 ? add(mul(k1, a), mul(k2, b)) : sub(mul(k2, b), mul(k1, a)); const L = Math.sqrt(len2(r)); if (!Number.isInteger(L) || L === 0 || (k1 === 1 && k2 === 1)) return NEW2.pic_lin_len();
    const fig = layout([a, b]); if (!fig) return NEW2.pic_lin_len(); const e = m === 1 ? `${k1 === 1 ? "" : k1}\\vec a+${k2 === 1 ? "" : k2}\\vec b` : `${k2 === 1 ? "" : k2}\\vec b-${k1 === 1 ? "" : k1}\\vec a`;
    return T(`На координатной плоскости изображены векторы $\\vec a$ и $\\vec b$. Найдите длину вектора $${e}$.`, L,
      [`По рисунку: $\\vec a${V(a)}$, $\\vec b${V(b)}$.`, `$${e}=${V(r)}$, длина $\\sqrt{${r[0] * r[0]}+${r[1] * r[1]}}=${L}$.`], fig); },
  cos_find: () => { const x = int(1, 9), y = int(1, 9); const g = (a, b) => (b ? g(b, a % b) : a); const G = g(x, y); if (G !== 1 && Math.random() < 0.7) return NEW2.cos_find();
    // a(x; y_a), b(x_b; 0): cos = x/sqrt(x^2+y_a^2) = x/sqrt(x^2+y^2) → записываем как дробь k/sqrt(n)
    const n = x * x + y * y; let k = x, nn = n; const sqf = (m) => { let f = 1; for (let p = 2; p * p <= m; p++) while (m % (p * p) === 0) { m /= p * p; f *= p; } return [f, m]; }; const [f, rest] = sqf(nn); k = x; // cos = x/(f·sqrt(rest))
    const gg = g(k, f); const num = k / gg, den = f / gg; const cosT = rest === 1 ? (den === 1 ? String(num) : `\\dfrac{${num}}{${den}}`) : `\\dfrac{${num}}{${den === 1 ? "" : den}\\sqrt{${rest}}}`;
    const big = pick([true, false]); const sgnT = pick([1, 1, -1]); const cosS = sgnT === 1 ? cosT : `-${cosT}`;
    return T(`Даны векторы $\\vec a\\,(${x};\\ y_a)$ и $\\vec b\\,(x_b;\\ 0)$, косинус угла между которыми равен $${cosS}$. Найдите $y_a$. Если таких значений несколько, в ответ запишите ${big ? "большее" : "меньшее"} из них.`, big ? y : -y,
      [`$\\cos\\alpha=\\dfrac{${x}x_b}{\\sqrt{${x * x}+y_a^2}\\cdot|x_b|}=\\pm\\dfrac{${x}}{\\sqrt{${x * x}+y_a^2}}$, поэтому $\\dfrac{${x}}{\\sqrt{${x * x}+y_a^2}}=${cosT}$.`, `$${x * x}+y_a^2=${n}$, $y_a^2=${y * y}$, $y_a=\\pm${y}$; ${big ? "большее" : "меньшее"} значение $${big ? y : -y}$.`]); },
  cos_coords: () => { const base = pick(COSB);
    const a = mul(int(1, 3) * pick([1, -1]), base[0]), b = mul(int(1, 3) * pick([1, -1]), base[1]); const c = fix(dot(a, b) / Math.sqrt(len2(a) * len2(b))); if (String(c).replace("-", "").replace(".", "").length > 4) return NEW2.cos_coords();
    return T(`Даны векторы $\\vec a\\,${VV(a)}$ и $\\vec b\\,${VV(b)}$. Найдите $\\cos\\alpha$, где $\\alpha$ — угол между векторами $\\vec a$ и $\\vec b$.`, dec(c),
      [`$\\vec a\\cdot\\vec b=${a[0] * b[0]}${a[1] * b[1] < 0 ? "" : "+"}${a[1] * b[1]}=${dot(a, b)}$, $|\\vec a|=\\sqrt{${len2(a)}}$, $|\\vec b|=\\sqrt{${len2(b)}}$.`, `$\\cos\\alpha=\\dfrac{${dot(a, b)}}{\\sqrt{${len2(a)}\\cdot${len2(b)}}}=\\dfrac{${dot(a, b)}}{${Math.sqrt(len2(a) * len2(b))}}=${t(c)}$.`]); },
};
