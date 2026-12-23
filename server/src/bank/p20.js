// ЕГЭ-2027 №20 — числа и их свойства. Сюжеты практикума «Школы Пифагора» (задание №19 старой нумерации), свои числа.
// Все ответы считает программа (перебором или точным критерием), в решении — пример для «да», обоснование для «нет»
// и оценка + пример для пункта в). check_p20.mjs независимо проверяет ответы перебором/динамикой.
import { int, pick, gcd, task } from "./util.js";

const yn = (b) => (b ? "да" : "нет");
const mk = (text, ans, steps, chk) => { const tk = task(20, text, `а) ${ans[0]}; б) ${ans[1]}; в) ${ans[2]}`, steps); tk._chk = chk; return tk; };
/** запись списка a, a+s, …, a+s(n−1) */
const seq = (a, s, n) => (n <= 0 ? "" : n === 1 ? `${a}` : n === 2 ? `${a},\\ ${a + s}` : n === 3 ? `${a},\\ ${a + s},\\ ${a + 2 * s}` : `${a},\\ ${a + s},\\ \\ldots,\\ ${a + s * (n - 1)}`);
function retry(gen, tries = 200) { for (let k = 0; k < tries; k++) { const r = gen(); if (r) return r; } throw new Error("не удалось подобрать параметры"); }
const word = (n, f1, f2, f5) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f5 : b === 1 ? f1 : b >= 2 && b <= 4 ? f2 : f5; };
const chisel = (n) => `${n} ${word(n, "число", "числа", "чисел")}`; const chiselG = (n) => `${n} ${word(n, "числа", "чисел", "чисел")}`;

export const P20 = [];

// 1. N различных чисел, каждое оканчивается на d1 или d2; сумма S
P20.push(() => retry(() => {
  const [d1, d2] = pick([[2, 6], [4, 8], [2, 8], [1, 7], [3, 9], [1, 9], [3, 7], [4, 6]]); const N = int(12, 36);
  const minA = (k) => k * d1 + 5 * k * (k - 1), minB = (m) => m * d2 + 5 * m * (m - 1); const f = (m) => minA(N - m) + minB(m);
  const fmin = Math.min(...Array.from({ length: N + 1 }, (_, m) => f(m))); const S = fmin + int(1, 30) * 2 + int(0, 1) * (d1 % 2 ? 1 : 0);
  const ok = (m) => m >= 0 && m <= N && f(m) <= S && (((S - (N - m) * d1 - m * d2) % 10) + 10) % 10 === 0; const F = []; for (let m = 0; m <= N; m++) if (ok(m)) F.push(m);
  if (F.length < 1) return null; const m0 = F[0]; if (m0 < 1 || m0 > N / 2) return null;
  const t = 10 / gcd(d2 - d1, 10); const r = ((m0 % t) + t) % t; // m ≡ r (mod t)
  const below = []; for (let m = r; m < m0; m += t) below.push(m); if (below.some((m) => f(m) <= S)) return null;
  // а) поровну или K чисел на d1; б) ровно J чисел на d2
  const qa = N % 2 === 0 && pick([true, false]) ? { m: N / 2, t: `поровну чисел, оканчивающихся на ${d1} и на ${d2}` } : (() => { const k = pick([...F.map((m) => N - m), int(1, N - 1)]); return { m: N - k, t: `ровно ${chisel(k)}, оканчивающихся на ${d1}` }; })();
  const jb = pick([...F.slice(0, 3), m0 - 1 > 0 ? m0 - 1 : m0 + 1, int(1, N - 1)]); const qb = { m: jb, t: `ровно ${chisel(jb)} на доске оканчиваться на ${d2}` };
  const A = [yn(ok(qa.m)), yn(ok(qb.m)), String(m0)]; if (A[0] === A[1] && Math.random() < 0.5) return null;
  const why = (m) => { const res = (((S - (N - m) * d1 - m * d2) % 10) + 10) % 10; if (res) return `сумма ${chiselG(N - m)}, оканчивающихся на ${d1}, и ${chiselG(m)}, оканчивающихся на ${d2}, оканчивается на цифру ${(((N - m) * d1 + m * d2) % 10 + 10) % 10}, а число $${S}$ — на ${S % 10}`; return `наименьшая возможная сумма таких чисел равна $${minA(N - m)}+${minB(m)}=${f(m)}>${S}$`; };
  const example = (m) => { const k = N - m, E = (S - f(m)) / 10; const la = k ? d1 + 10 * (k - 1) : 0, lb = m ? d2 + 10 * (m - 1) : 0;
    const A_ = k ? (m === 0 || la > lb ? (k === 1 ? `$${la + 10 * E}$` : `$${seq(d1, 10, k - 1)}$ и $${la + 10 * E}$`) : `$${seq(d1, 10, k)}$`) : "";
    const B_ = m ? (k === 0 || lb > la ? (m === 1 ? `$${lb + 10 * E}$` : `$${seq(d2, 10, m - 1)}$ и $${lb + 10 * E}$`) : `$${seq(d2, 10, m)}$`) : "";
    return `${k ? `числа ${A_}` : ""}${k && m ? "; " : ""}${m ? `числа ${B_}` : ""}`; };
  const text = `На доске написано ${chisel(N)}, все различные натуральные, каждое из которых оканчивается или на цифру ${d1}, или на цифру ${d2}. Сумма написанных чисел равна $${S}$.\nа) Может ли на доске быть ${qa.t}?\nб) Может ли ${qb.t}?\nв) Какое наименьшее количество чисел, оканчивающихся на ${d2}, может быть на доске?`;
  const steps = [`Пусть на доске $k$ чисел, оканчивающихся на ${d1}, и $m=${N}-k$ чисел, оканчивающихся на ${d2}. Различные числа, оканчивающиеся на ${d1}, не меньше чисел $${seq(d1, 10, 3)},\\ \\ldots$, поэтому их сумма не меньше $${d1}k+10\\cdot\\dfrac{k(k-1)}{2}$; аналогично сумма остальных не меньше $${d2}m+10\\cdot\\dfrac{m(m-1)}{2}$.`,
    `Последняя цифра суммы совпадает с последней цифрой числа $${d1}k+${d2}m$. Обратно, если сумма $S$ не меньше наименьшей и последние цифры совпадают, то набор существует: берём наименьшие числа и увеличиваем наибольшее из них на нужное кратное 10 (числа остаются различными и оканчиваются на те же цифры).`,
    ok(qa.m) ? `а) Да. Например, ${example(qa.m)}.` : `а) Нет: при $m=${qa.m}$ ${why(qa.m)}.`,
    ok(qb.m) ? `б) Да. Например, ${example(qb.m)}.` : `б) Нет: при $m=${qb.m}$ ${why(qb.m)}.`,
    `в) Последняя цифра суммы: $${d1}(${N}-m)+${d2}m\\equiv${S}\\pmod{10}$, то есть $${d2 - d1}m\\equiv${(((S - N * d1) % 10) + 10) % 10}\\pmod{10}$, откуда $m\\equiv${r}\\pmod{${t}}$.${below.length ? ` При $m=${below.join("$, $m=")}$ наименьшая сумма уже больше $${S}$: ${below.map((m) => `$${f(m)}$`).join(", ")} соответственно (при уменьшении $m$ наименьшая сумма только растёт).` : ""}`,
    `При $m=${m0}$ пример: ${example(m0)}. Наименьшее количество — $${m0}$.`];
  return mk(text, A, steps, { kind: "digits", N, d1, d2, S, qa: qa.m, qb: qb.m, m0 });
}));

// 2. N различных чисел: чётные или оканчивающиеся на 3; сумма S
P20.push(() => retry(() => {
  const d = pick([3, 1, 7, 9]); const N = int(15, 40);
  const minE = (k) => k * (k + 1), minO = (m) => m * d + 5 * m * (m - 1); const f = (m) => minE(N - m) + minO(m);
  const S = Math.min(...Array.from({ length: N + 1 }, (_, m) => f(m))) + int(1, 40);
  const ok = (m) => m >= 0 && m <= N && f(m) <= S && (S - m) % 2 === 0; const F = []; for (let m = 0; m <= N; m++) if (ok(m)) F.push(m);
  if (!F.length) return null; const m0 = F[0]; if (m0 < 1 || m0 > N / 2) return null; const below = []; for (let m = m0 % 2; m < m0; m += 2) below.push(m);
  const ke = pick([N - m0, N - F[F.length - 1], N - m0 + 1, N - m0 - 2, int(Math.ceil(N / 2), N)]); const jb = pick([m0 - 1, m0 + 1, 2, F[1] ?? m0, int(1, 6)]);
  if (jb < 1 || ke < 1 || ke > N || jb > N) return null;
  const A = [yn(ok(N - ke)), yn(ok(jb)), String(m0)];
  const why = (m) => ((S - m) % 2 ? `сумма ${chiselG(m)}, оканчивающихся на ${d}, имеет ту же чётность, что и $${m}$, а остальные числа чётные, поэтому вся сумма ${m % 2 ? "нечётна" : "чётна"}, а $${S}$ — ${S % 2 ? "нечётное" : "чётное"} число` : `наименьшая возможная сумма равна $${minE(N - m)}+${minO(m)}=${f(m)}>${S}$`);
  const example = (m) => { const k = N - m, E = S - f(m); // E чётно: прибавим к наибольшему чётному (или к числу на d, кратно 10)
    if (k) return `чётные числа $${k === 1 ? 2 + E : seq(2, 2, k - 1) + "\\ \\text{и}\\ " + (2 * k + E)}$${m ? `; числа $${seq(d, 10, m)}$` : ""}`;
    return `числа $${seq(d, 10, m - 1)}$ и $${d + 10 * (m - 1) + E}$`; };
  if (N - m0 === 0 && (S - f(m0)) % 10) return null;
  const text = `На доске написано ${chisel(N)}, все различные натуральные, каждое из которых либо чётное, либо его десятичная запись оканчивается на цифру ${d}. Сумма написанных чисел равна $${S}$.\nа) Может ли на доске быть ровно ${ke} ${word(ke, "чётное число", "чётных числа", "чётных чисел")}?\nб) Может ли ровно ${chisel(jb)} на доске оканчиваться на ${d}?\nв) Какое наименьшее количество чисел, оканчивающихся на ${d}, может быть на доске?`;
  const steps = [`Пусть на доске $m$ чисел, оканчивающихся на ${d}, и $k=${N}-m$ чётных. Сумма $k$ различных чётных чисел не меньше $2+4+\\ldots+2k=k(k+1)$ и может быть любым чётным числом не меньше этого (увеличиваем наибольшее чётное число на 2, 4, …). Сумма $m$ различных чисел, оканчивающихся на ${d}, не меньше $${d === 1 ? "" : d}m+10\\cdot\\dfrac{m(m-1)}{2}$ и имеет ту же чётность, что и $m$.`,
    `Значит, набор существует тогда и только тогда, когда $${S}-m$ чётно и $${S}\\ge k(k+1)+${d === 1 ? "" : d}m+5m(m-1)$.`,
    ok(N - ke) ? `а) Да. Например, ${example(N - ke)}.` : `а) Нет: при $m=${N - ke}$ ${why(N - ke)}.`,
    ok(jb) ? `б) Да. Например, ${example(jb)}.` : `б) Нет: при $m=${jb}$ ${why(jb)}.`,
    `в) Число $m$ должно быть ${S % 2 ? "нечётным" : "чётным"}.${below.length ? ` При $m=${below.join("$, $m=")}$ наименьшая сумма равна ${below.map((m) => `$${f(m)}$`).join(", ")} — больше $${S}$.` : ""} При $m=${m0}$ пример: ${example(m0)}. Ответ: $${m0}$.`];
  return mk(text, A, steps, { kind: "evenodd", N, d, S, qa: N - ke, qb: jb, m0 });
}));

// 3. Арифметическая прогрессия из n ≥ 3 различных натуральных чисел и её сумма
function apSum(Z) { const out = []; for (let n = 3; (n * (n + 1)) / 2 <= Z; n++) { let ex = null; for (let d = 1; !ex && n * 1 + (d * n * (n - 1)) / 2 <= Z; d++) { const r = Z - (d * n * (n - 1)) / 2; if (r >= n && r % n === 0) ex = { a: r / n, d }; } out.push({ n, ex }); } return out; }
function apLine(Z, o) { const n = o.n, q = (2 * Z) / n;
  if (o.ex) return `$n=${n}$: подходит, например $${seq(o.ex.a, o.ex.d, n)}$`;
  if ((2 * Z) % n) return `$n=${n}$: $2S=${2 * Z}$ не делится на ${n}`;
  if (q < n + 1) return `$n=${n}$: $2a+${n - 1}d=${q}<${n + 1}$`;
  if (n % 2) return `$n=${n}$: $2a+${n - 1}d=${q}$ — левая часть чётна, правая нечётна`;
  return `$n=${n}$: $2a+${n - 1}d=${q}$ — число $${q}$ чётное, поэтому $d$ чётно, $d\\ge2$, и $2a\\le${q}-${2 * (n - 1)}=${q - 2 * (n - 1)}\\le0$`; }
P20.push(() => retry(() => {
  const X = int(8, 40), Y = int(150, 1200), Z = int(40, 260); const LX = apSum(X), LZ = apSum(Z); const good = LZ.filter((o) => o.ex).map((o) => o.n);
  if (good.length < 2 || good.length > 4) return null; if (X === 18 && Z === 111) return null; let nY = 1; while (((nY + 1) * (nY + 2)) / 2 < Y) nY++;
  const okX = LX.some((o) => o.ex); const A = [yn(okX), String(nY), good.join(", ")];
  const text = `Даны $n$ различных натуральных чисел, составляющих арифметическую прогрессию ($n\\ge3$).\nа) Может ли сумма всех данных чисел быть равной $${X}$?\nб) Каково наибольшее значение $n$, если сумма всех данных чисел меньше $${Y}$?\nв) Найдите все возможные значения $n$, если сумма всех данных чисел равна $${Z}$.`;
  const steps = [`Можно считать прогрессию возрастающей: первый член $a\\ge1$, разность $d\\ge1$ (числа различны). Её сумма $S=\\dfrac{n(2a+(n-1)d)}{2}$, то есть $2S=n(2a+(n-1)d)$. Наименьшая сумма $n$ членов — у прогрессии $1,2,\\ldots,n$: $S\\ge\\dfrac{n(n+1)}{2}$.`,
    okX ? `а) Да: ${LX.find((o) => o.ex) ? `$${seq(LX.find((o) => o.ex).ex.a, LX.find((o) => o.ex).ex.d, LX.find((o) => o.ex).n)}$` : ""} — сумма равна $${X}$.` : `а) Нет. Из $\\dfrac{n(n+1)}{2}\\le${X}$ получаем $n\\le${LX[LX.length - 1]?.n ?? 2}$. Переберём: ${LX.map((o) => apLine(X, o)).join("; ")}.`,
    `б) Сумма не меньше $\\dfrac{n(n+1)}{2}$, а при $n=${nY + 1}$ это $${((nY + 1) * (nY + 2)) / 2}\\ge${Y}$. При $n=${nY}$ подходит $1,2,\\ldots,${nY}$ с суммой $${(nY * (nY + 1)) / 2}<${Y}$. Ответ: $${nY}$.`,
    `в) Из $\\dfrac{n(n+1)}{2}\\le${Z}$ получаем $n\\le${LZ[LZ.length - 1].n}$. Переберём: ${LZ.map((o) => apLine(Z, o)).join("; ")}. Ответ: $n\\in\\{${good.join(";\\ ")}\\}$.`];
  return mk(text, A, steps, { kind: "ap", X, Y, Z, okX, nY, good });
}));

// 4. Числа, делящиеся на k и оканчивающиеся на e; их сумма
P20.push(() => retry(() => {
  const k = pick([3, 7, 9, 11, 13]), e = int(1, 9); let r = e; while (r % k) r += 10; const st = 10 * k;
  const f = (m) => m * r + (st * m * (m - 1)) / 2; const ok = (S, m) => S >= f(m) && (S - m * r) % st === 0; const can = (S) => { for (let m = 1; f(m) <= S; m++) if (ok(S, m)) return m; return 0; };
  const X = int(r + 1, 12 * st), Y = int(r + 1, 15 * st), Z = int(20 * st, 120 * st); let mz = 0; for (let m = 1; f(m) <= Z; m++) if (ok(Z, m)) mz = m; if (!mz || mz < 3) return null;
  if (k === 3 && e === 4) return null; const cx = can(X), cy = can(Y); if (cx && cy && Math.random() < 0.7) return null;
  let mMax = mz; while (f(mMax + 1) <= Z) mMax++;
  const A = [yn(cx > 0), yn(cy > 0), String(mz)];
  const ex = (S, m) => { const T = (S - m * r) / st; const base = (m * (m - 1)) / 2; const extra = T - base; const nums = Array.from({ length: m }, (_, i) => r + st * i); nums[m - 1] += st * extra; return m <= 4 ? nums.join(",\\ ") : `${nums.slice(0, 2).join(",\\ ")},\\ \\ldots,\\ ${nums[m - 2]},\\ ${nums[m - 1]}`; };
  const no = (S) => { const lines = []; for (let m = 1; f(m) <= S; m++) lines.push(`$m=${m}$: $${S}-${m * r}=${S - m * r}$ не делится на $${st}$`); return lines.length ? lines.join("; ") : `даже одно такое число больше $${S}$`; };
  const text = `На доске написано несколько различных натуральных чисел, которые делятся на ${k} и оканчиваются на ${e}.\nа) Может ли их сумма составлять $${X}$?\nб) Может ли их сумма составлять $${Y}$?\nв) Какое наибольшее количество чисел могло быть на доске, если их сумма равна $${Z}$?`;
  const steps = [`Число делится на ${k} и оканчивается на ${e} тогда и только тогда, когда оно даёт остаток $${r}$ при делении на $${st}$ (числа $${r},\\ ${r + st},\\ ${r + 2 * st},\\ \\ldots$). Сумма $m$ таких различных чисел равна $${r}m+${st}T$, где $T$ — сумма различных неотрицательных целых чисел, $T\\ge0+1+\\ldots+(m-1)=\\dfrac{m(m-1)}{2}$; и любое такое $T$ достигается (увеличиваем наибольшее число).`,
    `Итак, сумма $S$ возможна при $m$ числах тогда и только тогда, когда $S-${r}m$ делится на $${st}$ и $S\\ge${r}m+${st / 2}m(m-1)$.`,
    cx ? `а) Да: $${ex(X, cx)}$.` : `а) Нет: ${no(X)}.`,
    cy ? `б) Да: $${ex(Y, cy)}$.` : `б) Нет: ${no(Y)}.`,
    `в) Из $${r}m+${st / 2}m(m-1)\\le${Z}$ получаем $m\\le${mMax}$.${mMax > mz ? ` При $m=${Array.from({ length: mMax - mz }, (_, i) => mz + 1 + i).join("$, $m=")}$ разность $${Z}-${r}m$ не делится на $${st}$.` : ""} При $m=${mz}$ пример: $${ex(Z, mz)}$. Ответ: $${mz}$.`];
  return mk(text, A, steps, { kind: "classsum", r, st, X, Y, Z, cx: cx > 0, cy: cy > 0, mz });
}));

// 5. Бочки и переливания
function minPours(v) { const n = v.length, s = v.reduce((x, y) => x + y, 0); if (s % n) return null; const av = s / n; // n − (наибольшее число частей с нужной средней)
  const good = []; for (let mask = 1; mask < 1 << n; mask++) { let sm = 0, c = 0; for (let i = 0; i < n; i++) if (mask >> i & 1) { sm += v[i]; c++; } if (sm === av * c) good.push(mask); }
  const best = new Int8Array(1 << n).fill(-1); best[0] = 0; for (let mask = 1; mask < 1 << n; mask++) for (const g of good) if ((g & mask) === g && best[mask ^ g] >= 0) best[mask] = Math.max(best[mask], best[mask ^ g] + 1);
  return { pours: n - best[(1 << n) - 1], parts: best[(1 << n) - 1], good, av }; }
P20.push(() => retry(() => {
  const n = pick([4, 5, 5, 6]); const av = int(20, 60); const v = Array.from({ length: n }, () => int(5, 2 * av)); const s = v.reduce((x, y) => x + y, 0); v[n - 1] += av * n - s; if (v[n - 1] < 1 || new Set(v).size < n) return null;
  const mp = minPours(v); const lim = n - 2; const okA = mp.pours <= lim; if (Math.random() < 0.5 && !okA) return null; if (v.includes(av)) return null;
  const n2 = int(6, 12), N3 = int(15, 40);
  // план для «да»: разбиение на две группы с нужной суммой
  let plan = ""; if (okA) { const g = mp.good.find((m) => m !== (1 << n) - 1 && (() => { const rest = ((1 << n) - 1) ^ m; return mp.good.includes(rest); })()); const G1 = v.filter((_, i) => g >> i & 1), G2 = v.filter((_, i) => !(g >> i & 1));
    plan = `бочки разбиваются на группы $${G1.join(",\\ ")}$ и $${G2.join(",\\ ")}$ со средним $${av}$ в каждой; в группе из $s$ бочек достаточно $s-1$ переливаний (каждым переливанием доводим одну бочку до $${av}$ литров, переливая излишек или недостаток в следующую), всего $${G1.length - 1}+${G2.length - 1}=${n - 2}$ переливания`; }
  const A = [yn(okA), "нет", String(N3 - 1)];
  const text = `В нескольких одинаковых бочках налито некоторое количество литров воды (необязательно одинаковое). За один раз можно перелить любое количество воды из одной бочки в другую.\nа) Пусть есть ${n} бочек, в которых $${v.join(",\\ ")}$ литров. Можно ли не более чем за ${lim} переливания уравнять количество воды в бочках?\nб) Пусть есть ${n2} бочек. Всегда ли можно уравнять количество воды во всех бочках не более чем за ${n2 - 2} переливаний?\nв) За какое наименьшее количество переливаний можно заведомо уравнять количество воды в ${N3} бочках?`;
  const steps = [`Соединим отрезком две бочки, если между ними было переливание. Бочки распадаются на группы, связанные переливаниями; вода не переходит из группы в группу, поэтому если в конце во всех бочках поровну (по $c$ литров), то в каждой группе исходная сумма равна $c$, умноженному на число бочек группы. Чтобы связать $s$ бочек, нужно не менее $s-1$ переливаний, поэтому при $g$ группах переливаний не меньше $(\\text{число бочек})-g$.`,
    okA ? `а) Да. Всего $${v.reduce((x, y) => x + y, 0)}$ литров, в каждой бочке должно стать $${av}$; ${plan}.` : `а) Нет. В каждой бочке должно стать $${av}$ литров. Не более ${lim} переливаний означает хотя бы две группы, и в каждой сумма должна делиться на число бочек с частным $${av}$. Перебор: ни одна собственная часть набора $${v.join(",\\ ")}$ не имеет среднего $${av}$ (ни одна бочка не содержит $${av}$ л, суммы пар, троек и т. д. не равны $${av}$, умноженному на их количество). Значит, нужно не менее ${n - 1} переливаний.`,
    `б) Нет. Пусть в одной бочке $${n2}$ литров, а остальные пусты; в конце должно быть по 1 литру. Любая группа, не содержащая полной бочки, имеет сумму 0, а должна иметь сумму, равную числу её бочек, — значит, группа одна и переливаний не меньше $${n2 - 1}$.`,
    `в) Из пункта б) (пример с одной полной бочкой) следует, что меньше $${N3 - 1}$ переливаний может не хватить. А $${N3 - 1}$ хватит всегда: выстроим бочки в ряд и каждым переливанием доводим очередную бочку до среднего, перенося разницу в следующую; последняя бочка получится сама. Ответ: $${N3 - 1}$.`];
  return mk(text, A, steps, { kind: "barrels", v, lim, okA });
}));

// 6. Глыбы на грузовиках
function packDP(m, c, C) { const pats = []; for (let a = 0; a <= c[0]; a++) for (let b = 0; b <= c[1]; b++) for (let d = 0; d <= c[2]; d++) if ((a || b || d) && a * m[0] + b * m[1] + d * m[2] <= C) pats.push([a, b, d]);
  const W1 = c[1] + 1, W2 = c[2] + 1, idx = (a, b, d) => (a * W1 + b) * W2 + d; const DP = new Int16Array((c[0] + 1) * W1 * W2).fill(32000), CH = new Int32Array(DP.length).fill(-1); DP[0] = 0;
  for (let a = 0; a <= c[0]; a++) for (let b = 0; b <= c[1]; b++) for (let d = 0; d <= c[2]; d++) { const i = idx(a, b, d); if (!i) continue; for (let p = 0; p < pats.length; p++) { const [x, y, z] = pats[p]; if (x > a || y > b || z > d) continue; const v = DP[idx(a - x, b - y, d - z)] + 1; if (v < DP[i]) { DP[i] = v; CH[i] = p; } } }
  const plan = new Map(); let a = c[0], b = c[1], d = c[2]; while (a || b || d) { const p = CH[idx(a, b, d)]; const k = pats[p].join(","); plan.set(k, (plan.get(k) || 0) + 1); a -= pats[p][0]; b -= pats[p][1]; d -= pats[p][2]; }
  return { min: DP[idx(c[0], c[1], c[2])], plan }; }
P20.push(() => retry(() => {
  const C = pick([3000, 4000, 5000, 6000]); const m = [int(3, 9) * 100, int(10, 16) * 100, int(17, 25) * 100].filter((x) => x <= C); if (m.length < 3) return null;
  const c = [int(10, 50), int(10, 50), int(10, 40)]; if (C === 5000 && m[0] === 800 && m[1] === 1000 && m[2] === 1500) return null;
  const tot = c[0] * m[0] + c[1] * m[1] + c[2] * m[2]; const lb = Math.ceil(tot / C); const R = packDP(m, c, C); if (R.min !== lb) return null;
  const T1 = R.min + int(0, 6), T2 = R.min - int(1, 4); const order = pick([0, 1]); const [Ta, Tb] = order ? [T2, T1] : [T1, T2];
  const t = (x) => (x % 1000 ? `${x} кг` : `${x / 1000} т`); const plan = [...R.plan.entries()].map(([k, n]) => { const [a, b, d] = k.split(",").map(Number); const parts = []; if (a) parts.push(`${a}×${m[0]}`); if (b) parts.push(`${b}×${m[1]}`); if (d) parts.push(`${d}×${m[2]}`); return `${n} ${word(n, "грузовик", "грузовика", "грузовиков")} по ${parts.join(" + ")} кг`; }).join("; ");
  const yes = (T) => `Да: ${plan}${T > R.min ? ` (остальные грузовики не нужны)` : ""}.`; const no = (T) => `Нет: общая масса глыб $${tot}$ кг, а ${T} ${word(T, "грузовик", "грузовика", "грузовиков")} увезут не более $${T * C}$ кг $<${tot}$.`;
  const A = [yn(Ta >= R.min), yn(Tb >= R.min), String(R.min)];
  const text = `Имеются каменные глыбы: ${c[0]} ${word(c[0], "штука", "штуки", "штук")} по ${m[0]} кг, ${c[1]} ${word(c[1], "штука", "штуки", "штук")} по ${m[1]} кг и ${c[2]} ${word(c[2], "штука", "штуки", "штук")} по ${m[2]} кг (раскалывать глыбы нельзя).\nа) Можно ли увезти все эти глыбы одновременно на ${Ta} ${word(Ta, "грузовике", "грузовиках", "грузовиках")} грузоподъёмностью ${t(C)} каждый, предполагая, что в грузовик выбранные глыбы поместятся?\nб) Можно ли увезти все эти глыбы одновременно на ${Tb} ${word(Tb, "грузовике", "грузовиках", "грузовиках")} грузоподъёмностью ${t(C)} каждый?\nв) Какое наименьшее количество грузовиков грузоподъёмностью ${t(C)} каждый понадобится, чтобы вывезти все эти глыбы одновременно?`;
  const steps = [`Общая масса глыб: $${c[0]}\\cdot${m[0]}+${c[1]}\\cdot${m[1]}+${c[2]}\\cdot${m[2]}=${tot}$ кг. Грузовиков нужно не меньше $\\dfrac{${tot}}{${C}}$, то есть не меньше $${lb}$.`,
    `а) ${Ta >= R.min ? yes(Ta) : no(Ta)}`, `б) ${Tb >= R.min ? yes(Tb) : no(Tb)}`,
    `в) Оценка из массы даёт не меньше $${lb}$ грузовиков, а погрузка ${plan} использует ровно $${R.min}$ грузовиков, ни один из них не перегружен. Ответ: $${R.min}$.`];
  return mk(text, A, steps, { kind: "trucks", m, c, C, Ta, Tb, min: R.min });
}));

// 7. Различные натуральные числа, произведение любых двух из которых больше L и меньше U
function prodSets(L, U) { // все максимальные по размеру наборы (перебор), и наименьшая сумма по размерам
  let best = 0; const minSum = {}; const cur = [];
  const go = (start) => { const k = cur.length; if (k > best) best = k; if (k >= 2) { const s = cur.reduce((x, y) => x + y, 0); if (!(k in minSum) || s < minSum[k].s) minSum[k] = { s, set: [...cur] }; }
    for (let x = start; x < U; x++) { if (cur.some((y) => y * x <= L || y * x >= U)) { if (cur.length && cur[0] * x >= U) break; continue; } cur.push(x); go(x + 1); cur.pop(); } };
  go(1); return { best, minSum }; }
P20.push(() => retry(() => {
  const L = int(20, 120), U = L + int(30, 120); if (L === 60 && U === 140) return null; const R = prodSets(L, U); const K = R.best; if (K < 4 || K > 7) return null;
  const lo = Math.floor(Math.sqrt(L)) + 1, hi = Math.ceil(Math.sqrt(U)) - 1; // x2 ≥ lo, x_{K−1} ≤ hi
  if (hi - lo + 1 + 2 !== K) return null; // оценка точна
  const ms = R.minSum[K]; const mid = []; for (let x = lo; x <= hi; x++) mid.push(x); if (ms.set.slice(1, -1).join() !== mid.join()) return null;
  const x1 = Math.floor(L / lo) + 1, xk = hi + 1; if (ms.set[0] !== x1 || ms.set[K - 1] !== xk) return null;
  const A = ["да", "нет", String(ms.s)];
  const text = `На доске написано несколько различных натуральных чисел, произведение любых двух из которых больше $${L}$ и меньше $${U}$.\nа) Может ли на доске быть ${K} ${word(K, "число", "числа", "чисел")}?\nб) Может ли на доске быть ${K + 1} ${word(K + 1, "число", "числа", "чисел")}?\nв) Какое наименьшее значение может принимать сумма чисел на доске, если их ${K}?`;
  const steps = [`Пусть числа $x_1<x_2<\\ldots<x_k$. Тогда $x_2^2>x_1x_2>${L}$, откуда $x_2\\ge${lo}$, и $x_{k-1}^2<x_{k-1}x_k<${U}$, откуда $x_{k-1}\\le${hi}$. Числа $x_2,\\ldots,x_{k-1}$ — различные натуральные из отрезка $[${lo};${hi}]$, поэтому $k-2\\le${hi - lo + 1}$, $k\\le${K}$.`,
    `а) Да: например, $${ms.set.join(",\\ ")}$ — наименьшее произведение $${ms.set[0]}\\cdot${ms.set[1]}=${ms.set[0] * ms.set[1]}>${L}$, наибольшее $${ms.set[K - 2]}\\cdot${ms.set[K - 1]}=${ms.set[K - 2] * ms.set[K - 1]}<${U}$.`,
    `б) Нет — по доказанной оценке $k\\le${K}$.`,
    `в) При $k=${K}$ оценка достигается, поэтому $x_2,\\ldots,x_{${K - 1}}$ — это ровно $${mid.join(",\\ ")}$. Далее $x_1x_2>${L}$, то есть $${lo}x_1>${L}$, $x_1\\ge${x1}$, и $x_${K}\\ge${xk}$. Сумма не меньше $${x1}+${mid.join("+")}+${xk}=${ms.s}$, и набор $${ms.set.join(",\\ ")}$ подходит (см. пункт а). Ответ: $${ms.s}$.`];
  return mk(text, A, steps, { kind: "prods", L, U, K, minS: ms.s });
}));

// 8. n единиц подряд, между ними ставят плюсы; сумма S
function onesN(S) { const set = new Set(); for (let c = 0; 111 * c <= S; c++) for (let b = 0; 111 * c + 11 * b <= S; b++) { const a = S - 111 * c - 11 * b; set.add(a + 2 * b + 3 * c); } return set; }
P20.push(() => retry(() => {
  const S = int(120, 480); if (S === 150) return null; const Ns = onesN(S); const arr = [...Ns].sort((x, y) => x - y);
  const n1 = pick([pick(arr), S - 9 * int(1, Math.floor(S / 9)) , int(arr[0], S)]), n2 = pick([pick(arr), int(arr[0], S), S - 9 * int(1, 40)]); if (n1 === n2 || n1 <= 0 || n2 <= 0) return null;
  const A = [yn(Ns.has(n1)), yn(Ns.has(n2)), String(Ns.size)];
  const rep = (n) => { for (let c = 0; 111 * c <= S; c++) for (let b = 0; 111 * c + 11 * b <= S; b++) { const a = S - 111 * c - 11 * b; if (a + 2 * b + 3 * c === n) return { a, b, c }; } return null; };
  const ex = (n) => { const r = rep(n); const parts = []; if (r.c) parts.push(`${r.c} ${word(r.c, "слагаемое", "слагаемых", "слагаемых")} 111`); if (r.b) parts.push(`${r.b} ${word(r.b, "слагаемое", "слагаемых", "слагаемых")} 11`); if (r.a) parts.push(`${r.a} ${word(r.a, "слагаемое", "слагаемых", "слагаемых")} 1`); return `${parts.join(", ")}: $${r.c ? `111\\cdot${r.c}+` : ""}${r.b ? `11\\cdot${r.b}+` : ""}${r.a}=${S}$, единиц $${r.a}+2\\cdot${r.b}+3\\cdot${r.c}=${n}$`.replace("+0=", "="); };
  const ints = []; for (let c = 0; 111 * c <= S; c++) ints.push([12 * c, 12 * c + Math.floor((S - 111 * c) / 11)]);
  const why = (n) => ((S - n) % 9 ? `$${S}-n=${S - n}$ не делится на 9` : n > S ? `$n>${S}$` : `$t=\\dfrac{${S}-n}{9}=${(S - n) / 9}$ не попадает ни в один из промежутков`);
  const text = `На доске написано $n$ единиц подряд. Между некоторыми из них расставляют знаки «+» и считают получившуюся сумму. Например, если было написано 12 единиц, то можно получить сумму $147$: $1+11+11+111+11+1+1=147$.\nа) Можно ли получить сумму $${S}$, если $n=${n1}$?\nб) Можно ли получить сумму $${S}$, если $n=${n2}$?\nв) Для скольких значений $n$ можно получить сумму $${S}$?`;
  const steps = [`Слагаемые имеют вид $1$, $11$, $111$ (число $1111>${S}$ не может участвовать). Пусть их соответственно $a$, $b$, $c$: $a+11b+111c=${S}$ и $n=a+2b+3c$. Вычитая, получаем $${S}-n=9b+108c=9(b+12c)$, то есть $n=${S}-9t$, где $t=b+12c$.`,
    `При фиксированном $c$ число $b$ меняется от $0$ до $\\left[\\dfrac{${S}-111c}{11}\\right]$ (тогда $a\\ge0$), поэтому $t$ пробегает промежутки ${ints.map(([p, q]) => `$[${p};${q}]$`).join(", ")}.`,
    Ns.has(n1) ? `а) Да: ${ex(n1)}.` : `а) Нет: ${why(n1)}.`,
    Ns.has(n2) ? `б) Да: ${ex(n2)}.` : `б) Нет: ${why(n2)}.`,
    `в) Каждому значению $t$ соответствует своё $n=${S}-9t$; объединение промежутков содержит $${Ns.size}$ целых чисел. Ответ: $${Ns.size}$.`];
  return mk(text, A, steps, { kind: "ones", S, n1, n2, count: Ns.size });
}));

// 9. a > b > c > d: сумма и выражение a² − b² + c² − d²
P20.push(() => retry(() => {
  let d = int(1, 6), c = d + int(1, 3), b = c + int(1, 4), a = b + int(1, 4); const s1 = a + b + c + d, v1 = a * a - b * b + c * c - d * d; if (v1 === s1) return null;
  const sols = []; for (let A_ = 4; A_ < s1; A_++) for (let B = 3; B < A_; B++) for (let C_ = 2; C_ < B; C_++) { const D_ = s1 - A_ - B - C_; if (D_ >= 1 && D_ < C_ && A_ * A_ - B * B + C_ * C_ - D_ * D_ === v1) sols.push([A_, B, C_, D_]); } if (sols.length !== 1) return null;
  const s2 = pick([int(10, 60) * 2 + 1, int(10, 60) * 2, int(1, 3) * 2 + 2]); const s3 = int(100, 1500) * 2; if (s3 === 1400) return null;
  const ok2 = s2 % 2 === 0 && s2 >= 10; const h = (s3 - 2) / 2; const cnt = Math.max(0, h - 1 - Math.ceil((h + 2) / 2) + 1);
  const A = [`${a}, ${b}, ${c}, ${d}`, yn(ok2), String(cnt)];
  const text = `Натуральные числа $a$, $b$, $c$ и $d$ удовлетворяют условию $a>b>c>d$.\nа) Найдите числа $a$, $b$, $c$ и $d$, если $a+b+c+d=${s1}$ и $a^2-b^2+c^2-d^2=${v1}$.\nб) Может ли быть $a+b+c+d=${s2}$ и $a^2-b^2+c^2-d^2=${s2}$?\nв) Пусть $a+b+c+d=${s3}$ и $a^2-b^2+c^2-d^2=${s3}$. Найдите количество возможных значений числа $a$.`;
  const p = a - b, q = c - d; void p; void q; const cand = [];
  for (let x = Math.floor(s1 / 2) + 1; x <= s1 - 3; x++) { const y = s1 - x; for (let u = 1; u <= x; u++) for (let w = 1; w <= y; w++) { if (u * x + w * y !== v1) continue; if ((u + x) % 2 || (w + y) % 2) { continue; } const A_ = (x + u) / 2, B = (x - u) / 2, C_ = (y + w) / 2, D_ = (y - w) / 2;
    cand.push(D_ >= 1 && B > C_ ? `$x=${x}$, $u=${u}$, $y=${y}$, $w=${w}$ — подходит: $a=${A_}$, $b=${B}$, $c=${C_}$, $d=${D_}$` : `$x=${x}$, $u=${u}$, $y=${y}$, $w=${w}$ — не подходит (${D_ < 1 ? "$d<1$" : "$b\\le c$"})`); } }
  if (cand.length > 6) return null;
  const steps = [`Запишем $a^2-b^2+c^2-d^2=(a-b)(a+b)+(c-d)(c+d)$, где $a-b\\ge1$, $c-d\\ge1$.`,
    `а) Пусть $x=a+b$, $y=c+d$, $u=a-b\\ge1$, $w=c-d\\ge1$; тогда $x+y=${s1}$, $x>y$ (так как $a>c$, $b>d$), $ux+wy=${v1}$, причём $u$ и $x$ одной чётности, $w$ и $y$ одной чётности, и $b=\\dfrac{x-u}{2}>c=\\dfrac{y+w}{2}$. Так как $${v1}=ux+wy\\ge x+y=${s1}$ и $${v1}-${s1}=(u-1)x+(w-1)y$, а $x>\\dfrac{${s1}}{2}$, $y\\ge3$, перебор даёт: ${cand.join("; ")}.`,
    `б) Если $a^2-b^2+c^2-d^2=a+b+c+d$, то $(a-b-1)(a+b)+(c-d-1)(c+d)=0$, а оба слагаемых неотрицательны, значит, $a=b+1$, $c=d+1$. Тогда сумма $2b+2d+2$ чётна и (так как $b\\ge c+1=d+2$) не меньше $2(d+2)+2d+2=4d+6\\ge10$. ${ok2 ? `Число $${s2}$ чётно и не меньше 10: например, $d=1$, $c=2$, $b=${(s2 - 2) / 2 - 1}$, $a=${(s2 - 2) / 2}$.` : s2 % 2 ? `Число $${s2}$ нечётно — нельзя.` : `Число $${s2}<10$ — нельзя.`}`,
    `в) По пункту б) $a=b+1$, $c=d+1$, $b+d=\\dfrac{${s3}-2}{2}=${h}$, $d\\ge1$ и $b\\ge d+2$. Из $b\\ge${h}-b+2$ получаем $b\\ge${Math.ceil((h + 2) / 2)}$, из $d\\ge1$ — $b\\le${h - 1}$. Каждому $b$ соответствует своё $a=b+1$, количество значений: $${h - 1}-${Math.ceil((h + 2) / 2)}+1=${cnt}$.`];
  return mk(text, A, steps, { kind: "abcd", s1, v1, sol: [a, b, c, d], s2, ok2, s3, cnt });
}));

// 10. Частное трёхзначного числа и суммы его цифр
const COND = [{ t: "", f: () => true }, { t: ", если число нечётное", f: (N) => N % 2 === 1 }, { t: ", если все цифры числа различны", f: (N) => new Set(String(N)).size === 3 }, { t: ", если число делится на 5", f: (N) => N % 5 === 0 }, { t: ", если в записи числа нет цифры 9", f: (N) => !String(N).includes("9") }];
function quotLine(q, cond) { const amax = Math.min(9, Math.floor((9 * (2 * q - 11)) / (100 - q))); const lines = [];
  for (let a = 1; a <= amax; a++) { const L = (100 - q) * a; const sol = []; for (let b = 0; b <= 9; b++) for (let c = 0; c <= 9; c++) if ((q - 10) * b + (q - 1) * c === L) sol.push(100 * a + 10 * b + c);
    lines.push(`$a=${a}$: $${L}=${q - 10 === 1 ? "" : q - 10}b+${q - 1}c$ — ${sol.length ? sol.map((N) => `${N}${cond.f(N) ? "" : " (не подходит)"}`).join(", ") : "нет решений в цифрах"}`); }
  return { lines, amax, ok: (() => { for (let N = 100; N < 1000; N++) { const s = Math.floor(N / 100) + Math.floor(N / 10) % 10 + N % 10; if (N === q * s && cond.f(N)) return N; } return 0; })() }; }
P20.push(() => retry(() => {
  const cond = pick(COND); const qs = []; for (let q = 11; q < 100; q++) { const r = quotLine(q, cond); if (r.ok) qs.push(q); } const qmin = qs[0]; if (qmin - 11 > 4) return null;
  const q1 = pick([pick(qs), int(12, 60)]), q2 = pick([int(60, 99), pick(qs)]); if (q1 === q2 || (q1 === 12 && q2 === 87)) return null; const any = (q) => quotLine(q, COND[0]).ok;
  const A = [yn(any(q1) > 0), yn(any(q2) > 0), String(qmin)];
  const expl = (q, cond) => { const r = quotLine(q, cond); return r.ok ? `да, например $${r.ok}=${q}\\cdot${String(r.ok).split("").reduce((x, y) => x + +y, 0)}$` : `нет: $a\\le\\dfrac{9(2\\cdot${q}-11)}{${100 - q}}$, то есть $a\\le${r.amax}$${r.lines.length ? "; " + r.lines.join("; ") : ""}`; };
  const text = `Дано трёхзначное натуральное число (число не может начинаться с нуля).\nа) Может ли частное этого числа и суммы его цифр быть равным $${q1}$?\nб) Может ли частное этого числа и суммы его цифр быть равным $${q2}$?\nв) Какое наименьшее натуральное значение может иметь частное данного числа и суммы его цифр${cond.t}?`;
  const steps = [`Пусть число $\\overline{abc}=100a+10b+c$, $a\\ge1$. Равенство $100a+10b+c=q(a+b+c)$ равносильно $(100-q)a=(q-10)b+(q-1)c$. Правая часть не больше $9(q-10)+9(q-1)=9(2q-11)$, поэтому при $q<100$ получаем $a\\le\\dfrac{9(2q-11)}{100-q}$.`,
    `а) При $q=${q1}$ — ${expl(q1, COND[0])}.`, `б) При $q=${q2}$ — ${expl(q2, COND[0])}.`,
    `в) При $q\\le10$ левая часть $(100-q)a\\ge90$, а правая $(q-10)b+(q-1)c\\le9\\cdot9=81$ — равенство невозможно.${qmin > 11 ? " " + Array.from({ length: qmin - 11 }, (_, i) => 11 + i).map((q) => `При $q=${q}$: ${quotLine(q, cond).lines.join("; ")}`).join(". ") + "." : ""} При $q=${qmin}$: ${quotLine(qmin, cond).lines.join("; ")}. Пример: $${quotLine(qmin, cond).ok}$. Ответ: $${qmin}$.`];
  return mk(text, A, steps, { kind: "quot", q1, q2, cond: COND.indexOf(cond), qmin });
}));
