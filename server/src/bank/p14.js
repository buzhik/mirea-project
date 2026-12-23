// ЕГЭ-2027 №14 — уравнения с отбором корней (тригонометрические, показательные, логарифмические, иррациональные).
// Типы повторяют структуру задач практикума «Школы Пифагора» (задание №13 по старой нумерации): каждый тип параметризован,
// поэтому из одного шаблона получаются десятки аналогов с другими числами, но с той же последовательностью решения.
// Все корни вычисляются программой; к каждому заданию прикладывается числовая проверка (_chk), которую гоняет check_p14.mjs.
import { int, pick, gcd, frac, task, fix } from "./util.js";

const cmpNum = (a, b) => a - b;
const PI = Math.PI, sin = Math.sin, cos = Math.cos, tan = Math.tan, sqrt = Math.sqrt;
const S2 = sqrt(2), S3 = sqrt(3);

// ---------- «сурды»: число c·√r, r∈{1,2,3,5,6} ----------
const sv = ([c, r]) => c * sqrt(r);
const sabs = ([c, r]) => { const a = Math.abs(c); if (r === 1) return String(a); return (a === 1 ? "" : a) + `\\sqrt${r}`; };
/** слагаемое coef·body со знаком; first — первое в выражении */
function tm([c, r], body, first) {
  if (c === 0) return "";
  const s = c < 0 ? "-" : first ? "" : "+";
  const a = Math.abs(c);
  if (!body) return s + sabs([c, r]);
  const mag = r === 1 ? (a === 1 ? "" : String(a)) : sabs([c, r]);
  return s + mag + (mag && /^\d/.test(body) ? "\\cdot" : "") + body;
}
const smul = ([c1, r1], [c2, r2]) => (r1 === r2 ? [c1 * c2 * r1, 1] : r1 === 1 ? [c1 * c2, r2] : r2 === 1 ? [c1 * c2, r1] : [c1 * c2, r1 * r2]);
const sadd = ([c1, r1], [c2, r2]) => { if (c1 === 0) return [c2, r2]; if (c2 === 0) return [c1, r1]; if (r1 !== r2) throw new Error("surd add"); return [c1 + c2, r1]; };
const sneg = ([c, r]) => [-c, r];
/** дробь coef/den со знаком: fr3([2,1], "\\sin x") → "\\dfrac{2}{\\sin x}" */
const fr3 = ([c, r], den, first = true) => (c === 0 ? "" : (c < 0 ? "-" : first ? "" : "+") + `\\dfrac{${sabs([c, r])}}{${den}}`);
/** выражение из слагаемых [[coef, body], ...] */
const expr = (terms) => { let out = ""; for (const [c, b] of terms) out += tm(c, b, out === ""); return out || "0"; };

// ---------- значения тригонометрических функций ----------
const VAL = { "0": "0", "1/2": "\\dfrac12", "-1/2": "-\\dfrac12", "√2/2": "\\dfrac{\\sqrt2}{2}", "-√2/2": "-\\dfrac{\\sqrt2}{2}", "√3/2": "\\dfrac{\\sqrt3}{2}", "-√3/2": "-\\dfrac{\\sqrt3}{2}",
  "1": "1", "-1": "-1", "√3": "\\sqrt3", "-√3": "-\\sqrt3", "√3/3": "\\dfrac{\\sqrt3}{3}", "-√3/3": "-\\dfrac{\\sqrt3}{3}" };
const ASIN = { "0": 0, "1/2": 2, "√2/2": 3, "√3/2": 4, "1": 6 };
const ACOS = { "1": 0, "√3/2": 2, "√2/2": 3, "1/2": 4, "0": 6, "-1/2": 8, "-√2/2": 9, "-√3/2": 10, "-1": 12 };
const ATG = { "0": 0, "√3/3": 2, "1": 3, "√3": 4 };
const m24 = (r) => ((r % 24) + 24) % 24;
const inTable = (f, k) => { const a = k.replace(/^-/, ""); return f === "tg" ? ATG[a] !== undefined : f === "sin" ? ASIN[a] !== undefined : ACOS[k] !== undefined; };
/** значение v = {s:[c,r], d} → ключ таблицы «√3/2» */
function keyOf(v) {
  let [c, r] = v.s, d = v.d; if (c === 0) return "0";
  const g = gcd(Math.abs(c), d); c /= g; d /= g;
  return (c < 0 ? "-" : "") + (r === 1 ? String(Math.abs(c)) : (Math.abs(c) === 1 ? "" : Math.abs(c)) + "√" + r) + (d > 1 ? "/" + d : "");
}
const vnum = (v) => sv(v.s) / v.d;
/** LaTeX значения */
function vtex(v) {
  let [c, r] = v.s, d = v.d; if (c === 0) return "0";
  const g = gcd(Math.abs(c), d); c /= g; d /= g;
  const s = c < 0 ? "-" : "";
  return d === 1 ? s + sabs([c, r]) : s + `\\dfrac{${sabs([c, r])}}{${d}}`;
}
const V = (c, r = 1, d = 1) => ({ s: [c, r], d });
function residues(f, key) {
  const neg = key.startsWith("-"), a = key.replace(/^-/, "");
  if (f === "sin") { const al = (neg ? -1 : 1) * ASIN[a]; return key === "0" ? [0, 12] : [...new Set([m24(al), m24(12 - al)])]; }
  if (f === "cos") { const b = ACOS[key]; return [...new Set([m24(b), m24(-b)])]; }
  const g = (neg ? -1 : 1) * ATG[a]; return [m24(g), m24(g + 12)];
}
// ---------- запись углов ----------
const pi12 = (k) => { if (k === 0) return "0"; const g = gcd(k, 12); let p = k / g; const q = 12 / g; const s = p < 0 ? "-" : ""; p = Math.abs(p);
  const num = (p === 1 ? "" : p) + "\\pi"; return q === 1 ? s + num : s + `\\dfrac{${num}}{${q}}`; };
/** период в единицах π/12 с буквой k: 6 → \dfrac{\pi k}{2}, 12 → \pi k, 24 → 2\pi k */
const perTex = (u) => { const g = gcd(u, 12); const p = u / g, q = 12 / g; const num = (p === 1 ? "" : p) + "\\pi k"; return q === 1 ? num : `\\dfrac{${num}}{${q}}`; };
/** разложение множества вычетов (π/12, mod 24) на серии {rep, per} без объединения ± */
function parts(R0) {
  const R = new Set(R0), used = new Set(), out = [];
  for (const r of [...R].sort(cmpNum)) { if (used.has(r)) continue;
    if ([6, 12, 18].every((d) => R.has(m24(r + d)))) { [0, 6, 12, 18].forEach((d) => used.add(m24(r + d))); out.push({ rep: r % 6, per: 6 }); } }
  for (const r of [...R].sort(cmpNum)) { if (used.has(r)) continue;
    if (R.has(m24(r + 12))) { used.add(r); used.add(m24(r + 12)); let rep = r % 12; if (rep > 6) rep -= 12; out.push({ rep, per: 12 }); } }
  for (const r of [...R].sort(cmpNum)) { if (used.has(r)) continue; used.add(r); out.push({ rep: r > 12 ? r - 24 : r, per: 24 }); }
  out.sort((a, b) => a.per - b.per || Math.abs(a.rep) - Math.abs(b.rep) || b.rep - a.rep);
  return out;
}
const serTex = (p, scale = 1) => (p.rep === 0 ? `x=${perTex(p.per * scale)}` : `x=${pi12(p.rep * scale)}+${perTex(p.per * scale)}`);
/** запись серий ответа с объединением симметричных (±), scale — множитель для x/2 */
function famTex(R0, scale = 1) {
  const ps = parts(R0), done = new Set(), out = [];
  ps.forEach((p, i) => { if (done.has(i)) return; done.add(i);
    const j = ps.findIndex((q, k) => !done.has(k) && q.per === p.per && q.rep === -p.rep && p.rep !== 0);
    if (j >= 0) { done.add(j); out.push(`x=\\pm${pi12(Math.abs(p.rep) * scale)}+${perTex(p.per * scale)}`); } else out.push(serTex(p, scale)); });
  return out.join(",\\ ");
}
// ---------- серии arctg ----------
const atgTex = (a) => { const t = `\\operatorname{arctg}${a.d === 1 ? (a.s[0] < 0 ? "" : "") : ""}`; const v = { s: [Math.abs(a.s[0]), a.s[1]], d: a.d }; return (a.s[0] < 0 ? "-" : "") + t + vtex(v); };
/** корень arctg a + mπ */
function atgRoot(a, m) {
  const base = atgTex(a); if (m === 0) return base;
  const sh = m === 1 ? "\\pi" : m === -1 ? "-\\pi" : (m > 0 ? "" : "-") + Math.abs(m) + "\\pi";
  if (base.startsWith("-") && m > 0) return sh + base;
  return base + (m > 0 ? "+" : "") + sh;
}

// ---------- сборка задания ----------
/**
 * eq — LaTeX уравнения; steps — шаги до элементарных уравнений; elems — [{f, v}] (v — значение {s,d}); rej — [{f, v, why}] отброшенные;
 * excl — {R: [вычеты], why} исключённые по ОДЗ; fnum — числовая функция; scale=2 для уравнений с x/2 (elems тогда для y=x/2)
 */
function build(eq, steps, elems, { rej = [], excl = null, fnum, scale = 1, segs = null } = {}) {
  const R0 = new Set(); const elemTex = []; const atg = [];
  const arg = scale === 2 ? "\\dfrac{x}{2}" : "x";
  const FN = { sin: `\\sin ${arg}`, cos: `\\cos ${arg}`, tg: `\\operatorname{tg}${scale === 2 ? "\\dfrac{x}{2}" : "x"}` };
  for (const e of elems) {
    const k = keyOf(e.v);
    if (inTable(e.f, k)) { const rs = residues(e.f, k); rs.forEach((r) => R0.add(r)); elemTex.push(`$${FN[e.f]}=${VAL[k]}$: $${famTex(rs, scale)},\\ k\\in\\mathbb Z$.`); }
    else if (e.f === "tg") { atg.push(e.v); elemTex.push(`$${FN.tg}=${vtex(e.v)}$: $x=${atgTex(e.v)}+\\pi k,\\ k\\in\\mathbb Z$.`); }
    else throw new Error("нетабличное значение " + e.f + " " + k);
  }
  for (const r of rej) elemTex.push(`Уравнение $${FN[r.f]}=${vtex(r.v)}$ ${r.why || "корней не имеет, так как " + (r.f === "tg" ? "" : `$\\left|${vtex(r.v)}\\right|>1$`)}.`);
  let R = [...R0];
  if (excl) { const E = new Set(excl.R.map(m24)); const dropped = R.filter((r) => E.has(r)); R = R.filter((r) => !E.has(r)); if (dropped.length) elemTex.push(`Исключаем $${famTex(dropped, scale)}$: ${excl.why}.`); }
  const ps = parts(R); const M = 24 * scale;
  // отрезок: концы кратны π/2, длина π или 3π/2 (как в ЕГЭ); нужно 1–5 корней
  let L, Rt, roots, guard = 0;
  do { L = 6 * int(-8, 7); Rt = L + pick([12, 18, 18]); roots = [];
    for (const p of ps) for (let k = -12; k <= 12; k++) { const x = (p.rep + p.per * k) * scale; if (x >= L && x <= Rt) roots.push({ x, tex: pi12(x), p, k }); }
    for (const a of atg) { const v = Math.atan(vnum(a)); for (let m = -12; m <= 12; m++) { const x = (v + m * PI) * 12 / PI; if (x >= L - 1e-9 && x <= Rt + 1e-9) roots.push({ x, tex: atgRoot(a, m), a, m }); } }
    roots.sort((u, w) => u.x - w.x); } while ((roots.length < 1 || roots.length > 5 || (roots.length < 2 && guard < 25)) && ++guard < 60);
  const seg = `\\left[${pi12(L)};\\ ${pi12(Rt)}\\right]`;
  const sel = [];
  for (const p of ps) { const rep = p.rep * scale, per = p.per * scale; const ks = roots.filter((r) => r.p === p).map((r) => r.k);
    const sTex = rep === 0 ? perTex(per) : `${pi12(rep)}+${perTex(per)}`;
    sel.push(`Серия $x=${sTex}$: $${pi12(L)}\\le ${sTex}\\le ${pi12(Rt)}$, $${frac(L - rep, per)}\\le k\\le ${frac(Rt - rep, per)}$, ${ks.length ? `$k=${ks.join(";\\ ")}$: $x=${roots.filter((r) => r.p === p).map((r) => r.tex).join(";\\ ")}$` : "целых $k$ нет"}.`); }
  for (const a of atg) { const av = vnum(a); const abs = Math.abs(av); const est = abs > 1 ? `\\dfrac{\\pi}{4}<\\operatorname{arctg}${vtex({ s: [Math.abs(a.s[0]), a.s[1]], d: a.d })}<\\dfrac{\\pi}{2}` : `0<\\operatorname{arctg}${vtex({ s: [Math.abs(a.s[0]), a.s[1]], d: a.d })}<\\dfrac{\\pi}{4}`;
    const rs = roots.filter((r) => r.a === a); sel.push(`Серия $x=${atgTex(a)}+\\pi k$: так как $${est}$, отрезку принадлежат ${rs.length ? "$" + rs.map((r) => r.tex).join(";\\ ") + "$" : "— ни один корень серии не принадлежит"}.`); }
  const famAll = [famTex(R, scale), ...atg.map((a) => `x=${atgTex(a)}+\\pi k`)].filter(Boolean).join(",\\ ");
  const ansB = roots.map((r) => r.tex).join(";\\ ");
  const ans = `а) $${famAll},\\ k\\in\\mathbb Z$; б) $${ansB}$`;
  const tk = task(14, `а) Решите уравнение $${eq}$.\nб) Найдите все корни этого уравнения, принадлежащие отрезку $${seg}$.`, ans,
    [...steps, ...elemTex, `а) $${famAll},\\ k\\in\\mathbb Z$.`, `б) Отберём корни на отрезке $${seg}$.`, ...sel, `На отрезке лежат корни $${ansB}$.`]);
  tk._chk = { f: fnum, roots: roots.map((r) => (r.x * PI) / 12), L: (L * PI) / 12, R: (Rt * PI) / 12 };
  return tk;
}

// ---------- формулы приведения: запись ±sin x / ±cos x через другой аргумент ----------
// каждая запись: [tex-функция от x, во что сворачивается: {f, sign}]
const RED = {
  sin: [["\\sin x", 1], ["\\cos\\left(\\dfrac{\\pi}{2}-x\\right)", 1], ["\\sin(\\pi-x)", 1], ["-\\sin(-x)", 1], ["-\\cos\\left(\\dfrac{\\pi}{2}+x\\right)", 1], ["-\\cos\\left(\\dfrac{3\\pi}{2}-x\\right)", 1],
    ["\\sin(-x)", -1], ["\\cos\\left(\\dfrac{\\pi}{2}+x\\right)", -1], ["\\cos\\left(\\dfrac{3\\pi}{2}-x\\right)", -1], ["\\sin(x+\\pi)", -1]],
  cos: [["\\cos x", 1], ["\\sin\\left(\\dfrac{\\pi}{2}+x\\right)", 1], ["\\cos(-x)", 1], ["\\sin\\left(\\dfrac{\\pi}{2}-x\\right)", 1],
    ["\\sin\\left(x-\\dfrac{\\pi}{2}\\right)", -1], ["\\cos(\\pi-x)", -1], ["\\sin\\left(\\dfrac{3\\pi}{2}+x\\right)", -1], ["\\sin\\left(\\dfrac{3\\pi}{2}-x\\right)", -1], ["\\cos(x+\\pi)", -1]],
};
/** выбрать запись функции f со «скрытым» аргументом: {tex, sign, note} */
function red(f, allowPlain = true) {
  const list = RED[f].filter(([tx]) => allowPlain || !/^\\(sin|cos) x$/.test(tx));
  const [tex, sign] = pick(list); const plain = /^\\(sin|cos) x$/.test(tex);
  const t0 = tex.replace(/^-/, "");
  const note = plain ? "" : `По формуле приведения $${t0}=${(sign * (tex.startsWith("-") ? -1 : 1)) < 0 ? "-" : ""}\\${f} x$.`;
  return { tex: t0, sign: tex.startsWith("-") ? -sign : sign, lead: tex.startsWith("-") ? -1 : 1, note, plain };
}
// запись f(x) в степени/квадрате
const F = { sin: "\\sin x", cos: "\\cos x", tg: "\\operatorname{tg}x" };
const F2 = { sin: "\\sin^2x", cos: "\\cos^2x", tg: "\\operatorname{tg}^2x" };
const F3 = { sin: "\\sin^3x", cos: "\\cos^3x" };
const CO = { sin: "cos", cos: "sin" };
const fnOf = { sin, cos, tg: tan };

// ---------- квадратное уравнение относительно t=f(x): (m t − u)(n t − v) = 0 ----------
/** возвращает {A, B, C} (B, C — сурды), корни t1=u/m, t2=v/n как значения */
function quadFrom(m, u, n, v) {
  const A = [m * n, 1], B = sneg(sadd(smul([m, 1], v), smul([n, 1], u))), C = smul(u, v);
  return { A, B, C, t1: { s: u, d: m }, t2: { s: v, d: n } };
}
/** шаги решения квадратного уравнения A t² + B t + C = 0 c корнями t1, t2 */
function quadSteps(q, f, name = "t") {
  const { A, B, C, t1, t2 } = q;
  const eqT = expr([[A, `${name}^2`], [B, name], [C, ""]]);
  const D = sadd(smul(B, B), sneg(smul([4, 1], smul(A, C)))); // число r=1
  const dv = D[0] * (D[1] === 1 ? 1 : D[1]);
  // √D = |m v − n u|
  const sq = sadd(smul([t1.d, 1], t2.s), sneg(smul([t2.d, 1], t1.s))); const sqa = [Math.abs(sq[0]), sq[1]];
  const out = [`Пусть $${name}=${F[f]}$${f === "tg" ? "" : ", $|t|\\le1$"}. Получаем $${eqT}=0$.`];
  if (C[0] === 0) out.push(`$${name}\\,(${expr([[A, name], [B, ""]])})=0$, откуда $${name}=0$ или $${name}=${vtex(t2)}$.`);
  else out.push(`$D=${B[1] === 1 ? sabs([Math.abs(B[0]), 1]) : "(" + sabs([Math.abs(B[0]), B[1]]) + ")"}^2-4\\cdot${A[0]}\\cdot${C[0] < 0 ? "(" + tm(C, "", true) + ")" : tm(C, "", true)}=${dv}$, $\\sqrt D=${sabs(sqa)}$, $${name}_1=${vtex(t1)}$, $${name}_2=${vtex(t2)}$.`);
  return out;
}
// допустимые пары корней (t1 — табличное, t2 — табличное или отбрасываемое |t2|>1)
const PAIRS = [
  [2, [1, 1], 1, [-1, 1]], [2, [1, 1], 1, [1, 1]], [2, [-1, 1], 1, [1, 1]], [2, [-1, 1], 1, [-1, 1]], [2, [1, 1], 2, [-3, 1]], [2, [1, 1], 2, [5, 1]], [2, [-1, 1], 2, [3, 1]], [2, [-1, 1], 2, [-5, 1]],
  [1, [1, 1], 2, [-3, 1]], [1, [-1, 1], 2, [3, 1]], [2, [1, 1], 1, [-2, 1]], [2, [-1, 1], 1, [3, 1]], [1, [1, 1], 1, [-3, 1]],
  [2, [1, 3], 2, [-3, 3]], [2, [-1, 3], 2, [3, 3]], [2, [1, 3], 3, [-4, 3]], [2, [-1, 3], 3, [2, 3]], [2, [1, 3], 1, [-2, 3]],
  [2, [1, 2], 2, [-3, 2]], [2, [-1, 2], 2, [3, 2]], [2, [1, 2], 1, [-2, 2]], [2, [-1, 2], 1, [2, 2]], [2, [1, 2], 2, [5, 2]], [2, [-1, 2], 1, [3, 2]],
];
const valid = (v, f) => (f === "tg" ? true : Math.abs(vnum(v)) <= 1 + 1e-12);
/** элементарные уравнения/отбросы из корней квадратного */
function elemsOf(f, ts) { const el = [], rej = []; for (const v of ts) (valid(v, f) ? el : rej).push({ f, v }); return { el, rej }; }

// =====================================================================
// Т И П Ы   У Р А В Н Е Н И Й
// =====================================================================
export const P14 = [];

// 1. cos2x + sin²x = c  (и зеркальный вариант)  → cos²x = c
P14.push(() => {
  const c = pick([[1, 4], [3, 4], [1, 2]]); const f = pick(["cos", "sin"]); // какая функция остаётся
  const sqTex = f === "cos" ? pick(["\\sin^2x", "\\cos^2\\left(x-\\dfrac{\\pi}{2}\\right)", "\\cos^2\\left(\\dfrac{\\pi}{2}+x\\right)", "\\sin^2(\\pi-x)", "\\sin^2(x+\\pi)"]) : pick(["\\cos^2x", "\\sin^2\\left(\\dfrac{\\pi}{2}+x\\right)", "\\cos^2(\\pi-x)", "\\sin^2\\left(x-\\dfrac{\\pi}{2}\\right)", "\\cos^2(x+\\pi)"]);
  const cT = c[1] === 4 ? `0{,}${c[0] * 25}` : "0{,}5";
  const eq = f === "cos" ? `\\cos 2x+${sqTex}=${cT}` : `\\cos 2x-${sqTex}=-${cT}`;
  const note = sqTex.includes("left") || sqTex.includes("pi") ? `По формуле приведения $${sqTex}=${f === "cos" ? "\\sin^2x" : "\\cos^2x"}$.` : "";
  const r = c[0] === 1 && c[1] === 4 ? V(1, 1, 2) : c[1] === 2 ? V(1, 2, 2) : V(1, 3, 2);
  const steps = [note, `$\\cos 2x=\\cos^2x-\\sin^2x$, поэтому уравнение принимает вид $${f === "cos" ? "\\cos^2x-\\sin^2x+\\sin^2x" : "\\cos^2x-\\sin^2x-\\cos^2x"}=${f === "cos" ? cT : "-" + cT}$, то есть $${F2[f]}=${cT}$.`,
    `$${F[f]}=\\pm${vtex(r)}$.`].filter(Boolean);
  const cv = c[0] / c[1];
  return build(eq, steps, [{ f, v: r }, { f, v: { s: [-r.s[0], r.s[1]], d: r.d } }], { fnum: (x) => (f === "cos" ? cos(2 * x) + sin(x) ** 2 - cv : cos(2 * x) - cos(x) ** 2 + cv) });
});

// 2. кубическое: A·f³(arg) + B·g(x) = 0 → g(Ag² − B) = 0
P14.push(() => {
  const g = pick(["sin", "cos"]); const [A, B] = pick([[2, 1], [4, 3], [4, 1]]);
  const r1 = red(g, false), r2 = red(g, true); // r1 — под кубом, r2 — линейный
  // A·(s1 g)³ + k·B·(s2 g) = 0, выбираем знак k так, чтобы получилось g(A g² − B)=0: A s1 g³ + k B s2 g = 0 → нужно k s2 = −s1
  const k = -r1.sign * r2.sign;
  const eq = `${A}${r1.tex.includes("sin") ? "\\sin^3" + r1.tex.slice(4) : "\\cos^3" + r1.tex.slice(4)}${k > 0 ? "+" : "-"}${B === 1 ? "" : B}${r2.tex}=0`;
  const cube = `${A}${F3[g]}`; // после приведения: s1·A g³ + k s2 B g = s1 (A g³ − B g)
  const v = B === 1 && A === 2 ? V(1, 2, 2) : B === 3 ? V(1, 3, 2) : V(1, 1, 2);
  const steps = [[r1.note, r2.note].filter(Boolean).join(" "), `Уравнение принимает вид $${r1.sign < 0 ? "-" : ""}${cube}${(k * r2.sign) > 0 ? "+" : "-"}${B === 1 ? "" : B}${F[g]}=0$, то есть $${F[g]}\\,(${A}${F2[g]}-${B})=0$.`,
    `$${F[g]}=0$ или $${F2[g]}=${frac(B, A)}$, $${F[g]}=\\pm${vtex(v)}$.`].filter(Boolean);
  const fg = fnOf[g];
  return build(eq, steps, [{ f: g, v: V(0) }, { f: g, v }, { f: g, v: { s: [-v.s[0], v.s[1]], d: v.d } }], { fnum: (x) => A * (r1.sign * fg(x)) ** 3 + k * B * (r2.sign * fg(x)) });
});

// 3–6. квадратное относительно sin x или cos x, «замаскированное» разными способами
function quadDisguised(mode) {
  return () => {
    const f = pick(["sin", "cos"]); const g = CO[f];
    let P, q; let guard = 0;
    do { P = pick(PAIRS); q = quadFrom(P[0], P[1], P[2], P[3]); } while ((mode === "cos2" && q.A[0] % 2) && ++guard < 50);
    if (mode === "cos2" && q.A[0] % 2) { P = [2, [1, 1], 1, [-1, 1]]; q = quadFrom(...P); }
    const { A, B, C } = q; const r = red(f, mode !== "red");
    const linTex = (coef) => [smul(coef, [r.lead, 1]), r.tex]; // B f = B·lead·tex
    let eq, steps = [r.note].filter(Boolean), tail;
    if (mode === "cos2") { // A f² = (A/2)(1 ∓ cos2x)
      const h = A[0] / 2; const c2 = f === "cos" ? [h, 1] : [-h, 1]; const cst = sadd(C, [h, 1]);
      eq = expr([[c2, "\\cos 2x"], linTex(B), [cst, ""]]) + "=0";
      steps.push(`$\\cos 2x=${f === "cos" ? "2\\cos^2x-1" : "1-2\\sin^2x"}$, поэтому уравнение принимает вид $${expr([[A, F2[f]], [B, F[f]], [C, ""]])}=0$.`);
    } else if (mode === "cosq") { // A f² = A − A g²
      const cst = sadd(C, A);
      eq = expr([[sneg(A), F2[g]], linTex(B), [cst, ""]]) + "=0";
      steps.push(`$${F2[g]}=1-${F2[f]}$, поэтому уравнение принимает вид $${expr([[A, F2[f]], [B, F[f]], [C, ""]])}=0$.`);
    } else if (mode === "log") { // log_p(... + p^k − C') = k
      const [p, k] = pick([[2, 0], [3, 0], [5, 0], [7, 0], [2, 1], [3, 1], [5, 1], [2, 2], [3, 2], [5, 2], [13, 0], [11, 0]]);
      const inner = sadd(C, [p ** k, 1]); const sq = pick([0, 1]);
      const body = sq ? expr([[sneg(A), F2[g]], linTex(B), [sadd(inner, A), ""]]) : expr([[A, F2[f]], linTex(B), [inner, ""]]);
      eq = `\\log_{${p}}\\left(${body}\\right)=${k}`;
      steps.push(`Уравнение равносильно $${body}=${p ** k}$ (выражение под логарифмом при этом положительно).`);
      if (sq) steps.push(`$${F2[g]}=1-${F2[f]}$, поэтому $${expr([[A, F2[f]], [B, F[f]], [C, ""]])}=0$.`);
      else steps.push(`$${expr([[A, F2[f]], [B, F[f]], [C, ""]])}=0$.`);
    } else { // red: линейный член через формулу приведения
      eq = expr([[A, F2[f]], linTex(B), [C, ""]]) + "=0";
      steps.push(`Уравнение принимает вид $${expr([[A, F2[f]], [B, F[f]], [C, ""]])}=0$.`);
    }
    steps.push(...quadSteps(q, f));
    const { el, rej } = elemsOf(f, [q.t1, q.t2]);
    const ff = fnOf[f]; const Av = A[0], Bv = sv(B), Cv = sv(C);
    return build(eq, steps, el, { rej, fnum: (x) => Av * ff(x) ** 2 + Bv * ff(x) + Cv });
  };
}
P14.push(quadDisguised("cos2"), quadDisguised("cosq"), quadDisguised("log"), quadDisguised("red"));

// 7. sin²x·(линейный) = 0:  c f³ − c f + d g² = 0  и  a f³ + d g² = d
P14.push(() => {
  const f = pick(["sin", "cos"]), g = CO[f]; const form = pick([0, 1]);
  const [c, d] = pick([[[2, 1], [1, 1]], [[2, 1], [1, 3]], [[2, 1], [1, 2]], [[1, 2], [1, 1]], [[2, 1], [-1, 1]], [[2, 1], [-1, 3]], [[2, 1], [-1, 2]]]);
  const v = { s: d, d: c[0] * (c[1] === 2 ? 2 : 1) }; // f = d/c; при c=√2: 1/√2 = √2/2
  const vv = c[1] === 2 ? { s: [d[0], 2], d: 2 } : v;
  const ff = fnOf[f], gg = fnOf[g];
  if (form === 0) { // c f³ − c f + d g² = 0 → g²(d − c f) = 0
    const eq = expr([[c, F3[f]], [sneg(c), F[f]], [d, F2[g]]]) + "=0";
    const steps = [`$${tm(c, F[f], true)}\\,(${F2[f]}-1)${tm(d, F2[g], false)}=0$, а $${F2[f]}-1=-${F2[g]}$.`,
      `$${F2[g]}\\,(${expr([[d, ""], [sneg(c), F[f]]])})=0$.`, `$${F[g]}=0$ или $${F[f]}=${vtex(vv)}$.`];
    return build(eq, steps, [{ f: g, v: V(0) }, { f, v: vv }], { fnum: (x) => sv(c) * ff(x) ** 3 - sv(c) * ff(x) + sv(d) * gg(x) ** 2 });
  }
  const eq = expr([[c, F3[f]], [d, F2[g]]]) + "=" + tm(d, "", true);
  const steps = [`$${F2[g]}=1-${F2[f]}$: $${expr([[c, F3[f]], [d, ""], [sneg(d), F2[f]]])}=${tm(d, "", true)}$, то есть $${expr([[c, F3[f]], [sneg(d), F2[f]]])}=0$.`,
    `$${F2[f]}\\,(${expr([[c, F[f]], [sneg(d), ""]])})=0$.`, `$${F[f]}=0$ или $${F[f]}=${vtex(vv)}$.`];
  return build(eq, steps, [{ f, v: V(0) }, { f, v: vv }], { fnum: (x) => sv(c) * ff(x) ** 3 + sv(d) * gg(x) ** 2 - sv(d) });
});

// 8. f·cos2x = d·g² ± f → g²(2f ∓ d) = 0
P14.push(() => {
  const f = pick(["cos", "sin"]), g = CO[f]; const d = pick([[1, 1], [1, 2], [1, 3], [-1, 1], [-1, 2], [-1, 3]]);
  const ff = fnOf[f], gg = fnOf[g];
  if (f === "cos") { // cos x cos2x = d sin²x + cos x → cos x(cos2x − 1) = d sin²x → −2cos x sin²x − d sin²x = 0
    const eq = `\\cos x\\cos 2x=${expr([[d, "\\sin^2x"], [[1, 1], "\\cos x"]])}`;
    const v = { s: [-d[0], d[1]], d: 2 };
    const steps = [`$\\cos x\\,(\\cos 2x-1)=${tm(d, "\\sin^2x", true)}$, а $\\cos 2x-1=-2\\sin^2x$.`, `$-2\\sin^2x\\cos x${tm(sneg(d), "\\sin^2x", false)}=0$, $\\sin^2x\\,(2\\cos x${tm(d, "", false)})=0$.`, `$\\sin x=0$ или $\\cos x=${vtex(v)}$.`];
    return build(eq, steps, [{ f: "sin", v: V(0) }, { f: "cos", v }], { fnum: (x) => cos(x) * cos(2 * x) - sv(d) * sin(x) ** 2 - cos(x) });
  }
  const eq = `\\sin x\\cos 2x=${expr([[d, "\\cos^2x"], [[-1, 1], "\\sin x"]])}`; // sin x(cos2x + 1) = d cos²x → 2 sin x cos²x − d cos²x = 0
  const v = { s: d, d: 2 };
  const steps = [`$\\sin x\\,(\\cos 2x+1)=${tm(d, "\\cos^2x", true)}$, а $\\cos 2x+1=2\\cos^2x$.`, `$2\\sin x\\cos^2x${tm(sneg(d), "\\cos^2x", false)}=0$, $\\cos^2x\\,(2\\sin x${tm(sneg(d), "", false)})=0$.`, `$\\cos x=0$ или $\\sin x=${vtex(v)}$.`];
  return build(eq, steps, [{ f: "cos", v: V(0) }, { f: "sin", v }], { fnum: (x) => sin(x) * cos(2 * x) - sv(d) * cos(x) ** 2 + sin(x) });
});

// 9–10. формула сложения: K·S(x±φ) раскрывается, одно слагаемое сокращается
const SUMS = [ // [K-tex, S, φ-tex, sign, p (коэф. при sin x), q (коэф. при cos x), формула]
  ["\\sqrt2", "sin", "\\dfrac{\\pi}{4}", 1, [1, 1], [1, 1], "\\sqrt2\\sin\\left(x+\\dfrac{\\pi}{4}\\right)=\\sqrt2\\left(\\sin x\\cos\\dfrac{\\pi}{4}+\\cos x\\sin\\dfrac{\\pi}{4}\\right)=\\sin x+\\cos x"],
  ["\\sqrt2", "sin", "\\dfrac{\\pi}{4}", -1, [1, 1], [-1, 1], "\\sqrt2\\sin\\left(x-\\dfrac{\\pi}{4}\\right)=\\sqrt2\\left(\\sin x\\cos\\dfrac{\\pi}{4}-\\cos x\\sin\\dfrac{\\pi}{4}\\right)=\\sin x-\\cos x"],
  ["2", "sin", "\\dfrac{\\pi}{3}", 1, [1, 1], [1, 3], "2\\sin\\left(x+\\dfrac{\\pi}{3}\\right)=2\\left(\\sin x\\cos\\dfrac{\\pi}{3}+\\cos x\\sin\\dfrac{\\pi}{3}\\right)=\\sin x+\\sqrt3\\cos x"],
  ["2", "sin", "\\dfrac{\\pi}{6}", 1, [1, 3], [1, 1], "2\\sin\\left(x+\\dfrac{\\pi}{6}\\right)=2\\left(\\sin x\\cos\\dfrac{\\pi}{6}+\\cos x\\sin\\dfrac{\\pi}{6}\\right)=\\sqrt3\\sin x+\\cos x"],
  ["2", "sin", "\\dfrac{\\pi}{6}", -1, [1, 3], [-1, 1], "2\\sin\\left(x-\\dfrac{\\pi}{6}\\right)=2\\left(\\sin x\\cos\\dfrac{\\pi}{6}-\\cos x\\sin\\dfrac{\\pi}{6}\\right)=\\sqrt3\\sin x-\\cos x"],
  ["\\sqrt2", "cos", "\\dfrac{\\pi}{4}", -1, [1, 1], [1, 1], "\\sqrt2\\cos\\left(x-\\dfrac{\\pi}{4}\\right)=\\sqrt2\\left(\\cos x\\cos\\dfrac{\\pi}{4}+\\sin x\\sin\\dfrac{\\pi}{4}\\right)=\\cos x+\\sin x"],
  ["2", "cos", "\\dfrac{\\pi}{3}", -1, [1, 3], [1, 1], "2\\cos\\left(x-\\dfrac{\\pi}{3}\\right)=2\\left(\\cos x\\cos\\dfrac{\\pi}{3}+\\sin x\\sin\\dfrac{\\pi}{3}\\right)=\\cos x+\\sqrt3\\sin x"],
  ["2", "cos", "\\dfrac{\\pi}{6}", 1, [-1, 1], [1, 3], "2\\cos\\left(x+\\dfrac{\\pi}{6}\\right)=2\\left(\\cos x\\cos\\dfrac{\\pi}{6}-\\sin x\\sin\\dfrac{\\pi}{6}\\right)=\\sqrt3\\cos x-\\sin x"],
  ["2\\sqrt2", "sin", "\\dfrac{\\pi}{3}", 1, [1, 2], [1, 6], "2\\sqrt2\\sin\\left(x+\\dfrac{\\pi}{3}\\right)=2\\sqrt2\\left(\\sin x\\cos\\dfrac{\\pi}{3}+\\cos x\\sin\\dfrac{\\pi}{3}\\right)=\\sqrt2\\sin x+\\sqrt6\\cos x"],
];
function sumGen(viaCos2) {
  return () => {
    const s = pick(SUMS); const [K, S, phi, sg, p, q, formula] = s;
    const f = q[1] === 6 ? "sin" : pick(["sin", "cos"]); const g = CO[f]; const pf = f === "sin" ? p : q, pg = f === "sin" ? q : p; // pf — коэффициент при f (остаётся), pg — при g (сокращается)
    const St = `${K}\\${S}\\left(x${sg > 0 ? "+" : "-"}${phi}\\right)`;
    const ff = fnOf[f], gg = fnOf[g]; const Sv = (x) => sv(pf) * ff(x) + sv(pg) * gg(x);
    const v = { s: [-pf[0], pf[1]], d: 2 }; // 2f² + pf f = 0 → f = −pf/2
    if (!viaCos2) { // 2 f² + K S(x±φ) = pg g
      const eq = `2${F2[f]}+${St}=${tm(pg, F[g], true)}`;
      const steps = [`$${formula}$.`, `Уравнение принимает вид $2${F2[f]}${tm(pf, F[f], false)}${tm(pg, F[g], false)}=${tm(pg, F[g], true)}$, то есть $2${F2[f]}${tm(pf, F[f], false)}=0$.`,
        `$${F[f]}\\,(2${F[f]}${tm(pf, "", false)})=0$: $${F[f]}=0$ или $${F[f]}=${vtex(v)}$.`];
      return build(eq, steps, [{ f, v: V(0) }, { f, v }], { fnum: (x) => 2 * ff(x) ** 2 + Sv(x) - sv(pg) * gg(x) });
    }
    // K S(x±φ) + cos2x = pg g ± 1: для f=sin: cos2x = 1 − 2sin²x → pf sin x − 2 sin²x = 0; для f=cos: cos2x = 2cos²x − 1
    const c1 = f === "sin" ? 1 : -1; const eq = `${St}+\\cos 2x=${tm(pg, F[g], true)}${c1 > 0 ? "+1" : "-1"}`;
    const w = f === "sin" ? { s: pf, d: 2 } : { s: [-pf[0], pf[1]], d: 2 };
    const steps = [`$${formula}$, $\\cos 2x=${f === "sin" ? "1-2\\sin^2x" : "2\\cos^2x-1"}$.`,
      `Уравнение принимает вид $${tm(pf, F[f], true)}${tm(pg, F[g], false)}${f === "sin" ? "+1-2\\sin^2x" : "+2\\cos^2x-1"}=${tm(pg, F[g], true)}${c1 > 0 ? "+1" : "-1"}$, то есть $${f === "sin" ? tm(pf, "\\sin x", true) + "-2\\sin^2x" : "2\\cos^2x" + tm(pf, "\\cos x", false)}=0$.`,
      `$${F[f]}\\,(${f === "sin" ? tm(pf, "", true) + "-2\\sin x" : "2\\cos x" + tm(pf, "", false)})=0$: $${F[f]}=0$ или $${F[f]}=${vtex(w)}$.`];
    return build(eq, steps, [{ f, v: V(0) }, { f, v: w }], { fnum: (x) => Sv(x) + cos(2 * x) - sv(pg) * gg(x) - c1 });
  };
}
P14.push(sumGen(false), sumGen(true));

// 11. показательное относительно тригонометрической функции: a·B^{2f} − b·B^{f} + c = 0, t = B^f
P14.push(() => {
  const f = pick(["sin", "cos"]); const b = pick([2, 3, 5, 7]); const B = b * b;
  // корни t = b^m: m∈{-2,-1,0,1,2} → f = m/2; отбрасываемые: t<0 или m=±3,4
  const M = pick([[-2, 1], [1, -2], [0, 2], [2, 0], [-1, 1], [1, -1], [0, 1], [-1, 0], [1, 4], [2, -2], [0, -2]]);
  const sw = pick([0, 1]); let m1 = M[sw], m2 = M[1 - sw];
  const neg = pick([0, 0, 1]); // второй корень отрицательный вместо b^m2
  if (neg && Math.abs(m1) > 2) [m1, m2] = [m2, m1];
  const tv = (m) => (m >= 0 ? [b ** m, 1] : [1, b ** -m]); // [num, den]
  const [n1, d1] = tv(m1), [n2, d2] = tv(m2);
  const N2 = neg ? -pick([1, 2, 3]) : n2, D2 = neg ? 1 : d2;
  const q = quadFrom(d1, [n1, 1], D2, [N2, 1]);
  const form = pick([0, 1]);
  const ff = fnOf[f];
  if (form === 0) {
    const eq = expr([[q.A, `${B * B}^{${F[f]}}`], [q.B, `${B}^{${F[f]}}`], [q.C, ""]]) + "=0";
    const steps = [`Пусть $t=${B}^{${F[f]}}$, $t>0$. Так как $${B * B}^{${F[f]}}=t^2$, получаем $${expr([[q.A, "t^2"], [q.B, "t"], [q.C, ""]])}=0$.`, ...quadSteps(q, f).slice(1)];
    const el = [], rej = [];
    const consider = (m, tval, isNeg) => { if (isNeg) { steps.push(`Корень $t=${tval}$ не подходит, так как $t>0$.`); return; }
      const v = V(m, 1, 2); const tt = m >= 0 ? String(b ** m) : `\\dfrac{1}{${b ** -m}}`;
      if (Math.abs(m) <= 2) { el.push({ f, v }); steps.push(`$${B}^{${F[f]}}=${tt}${m === 2 ? "" : `=${B}^{${vtex(v)}}`}$, откуда $${F[f]}=${vtex(v)}$.`); }
      else { steps.push(`$${B}^{${F[f]}}=${tt}$ даёт $${F[f]}=${vtex(v)}$, что невозможно, так как $|${F[f]}|\\le1$.`); } };
    consider(m1, vtex(q.t1), false); consider(m2, vtex(q.t2), !!neg);
    return build(eq, steps, el, { fnum: (x) => q.A[0] * B ** (2 * ff(x)) + sv(q.B) * B ** ff(x) + sv(q.C) });
  }
  // t + 1/t = c, корни t = b^m и b^{-m} (m = ±1, ±2)
  const m = pick([1, 2]); const c = b ** m + 1 / b ** m; const cT = frac(b ** (2 * m) + 1, b ** m);
  const eq = `${B}^{${F[f]}}+${B}^{-${F[f]}}=${cT}`;
  const v = V(m, 1, 2), v2 = V(-m, 1, 2);
  const steps = [`Пусть $t=${B}^{${F[f]}}$, $t>0$. Тогда $${B}^{-${F[f]}}=\\dfrac1t$ и $t+\\dfrac1t=${cT}$, то есть $${b ** m}t^2-${b ** (2 * m) + 1}t+${b ** m}=0$.`,
    `$t=${b ** m}$ или $t=\\dfrac{1}{${b ** m}}$.`, `$${B}^{${F[f]}}=${b ** m}${m === 2 ? "" : `=${B}^{${vtex(v)}}`}$, откуда $${F[f]}=${vtex(v)}$; $${B}^{${F[f]}}=\\dfrac{1}{${b ** m}}$, откуда $${F[f]}=${vtex(v2)}$.`];
  return build(eq, steps, [{ f, v }, { f, v: v2 }], { fnum: (x) => B ** ff(x) + B ** -ff(x) - c });
});

// 12. дробь: sin2x / S(arg) = c
P14.push(() => {
  const g = pick(["sin", "cos"]); const r = red(g, false); // знаменатель — ±g(x) под приведением
  const f = CO[g]; const c = pick([[1, 2], [1, 3], [-1, 2], [-1, 3], [1, 1], [-1, 1]]);
  const eq = `\\dfrac{\\sin 2x}{${r.tex}}=${tm(c, "", true)}`;
  const v = { s: [c[0] * r.sign, c[1]], d: 2 }; // sin2x/(s g) = 2 f / s = c → f = s c/2
  const ff = fnOf[f], gg = fnOf[g];
  const steps = [r.note, `Область определения: $${F[g]}\\ne0$. $\\dfrac{2\\sin x\\cos x}{${r.sign < 0 ? "-" : ""}${F[g]}}=${tm(c, "", true)}$, откуда $${tm([2 * r.sign, 1], F[f], true)}=${tm(c, "", true)}$, $${F[f]}=${vtex(v)}$.`,
    `При этом $${F[g]}\\ne0$, так как $|${F[f]}|<1$.`].filter(Boolean);
  return build(eq, steps, [{ f, v }], { fnum: (x) => sin(2 * x) / (r.sign * gg(x)) - sv(c) });
});

// 13. sin x/(cos x + 1) = 1 − cos x  и аналоги
P14.push(() => {
  const f = pick(["sin", "cos"]), g = CO[f]; const s = pick([1, -1]); // знаменатель g + s, правая часть (1 − s g)... : f/(g+s) = s(1 − s g)?  проверим: f = (g+s)(1−s g)·? → возьмём f/(g+s)=1−s·g → f = 1 − g² = f² при s=±1
  const eq = `\\dfrac{${F[f]}}{${F[g]}${s > 0 ? "+1" : "-1"}}=${s > 0 ? "1-" + F[g] : "-1-" + F[g]}`; // при s=−1: f/(g−1) = −(1+g) → f = −(g²−1) = f²
  const ff = fnOf[f], gg = fnOf[g];
  const bad = residues(g, s > 0 ? "-1" : "1"); // g = −s
  const steps = [`Область определения: $${F[g]}\\ne${-s}$.`, `Умножим на знаменатель: $${F[f]}=${s > 0 ? "(1-" + F[g] + ")(1+" + F[g] + ")" : "-(1+" + F[g] + ")(" + F[g] + "-1)"}=1-${F2[g]}=${F2[f]}$.`,
    `$${F[f]}\\,(${F[f]}-1)=0$: $${F[f]}=0$ или $${F[f]}=1$.`];
  return build(eq, steps, [{ f, v: V(0) }, { f, v: V(1) }], { excl: { R: bad, why: `при этих $x$ получаем $${F[g]}=${-s}$, знаменатель обращается в ноль` }, fnum: (x) => (Math.abs(gg(x) + s) < 1e-9 ? NaN : ff(x) / (gg(x) + s) - (s > 0 ? 1 - gg(x) : -1 - gg(x))) });
});

// 14. 1/f² − c/f + d = 0  (t = 1/f)
P14.push(() => {
  const f = pick(["sin", "cos"]);
  const T = pick([[1, 2], [-1, -2], [1, -2], [-1, 2], [2, 1 / 2], [-2, 1 / 2], [1, 1 / 2], [-1, -1 / 2], [2, -1 / 2], [-2, -1 / 2]]); // t1, t2; t = 1/2 → f = 2 отброс
  const [t1, t2] = T; const d1 = Number.isInteger(t1) ? 1 : 2, d2 = Number.isInteger(t2) ? 1 : 2;
  const q = quadFrom(d1, [t1 * d1, 1], d2, [t2 * d2, 1]);
  const eq = fr3(q.A, F2[f]) + fr3(q.B, F[f], false) + tm(q.C, "", false) + "=0";
  const steps = [`Область определения: $${F[f]}\\ne0$. Пусть $t=\\dfrac{1}{${F[f]}}$: $${expr([[q.A, "t^2"], [q.B, "t"], [q.C, ""]])}=0$.`, ...quadSteps(q, f).slice(1)];
  const el = [], rej = [];
  for (const t of [t1, t2]) { const v = Number.isInteger(t) ? V(Math.sign(t), 1, Math.abs(t)) : V(1 / t, 1); if (Math.abs(1 / t) <= 1) { el.push({ f, v }); steps.push(`$\\dfrac{1}{${F[f]}}=${frac(t * 2, 2)}$, $${F[f]}=${vtex(v)}$.`); } else steps.push(`$\\dfrac{1}{${F[f]}}=${frac(t * 2, 2)}$ даёт $${F[f]}=${vtex(v)}$ — невозможно, так как $|${F[f]}|\\le1$.`); }
  const ff = fnOf[f];
  return build(eq, steps, el, { fnum: (x) => q.A[0] / ff(x) ** 2 + sv(q.B) / ff(x) + sv(q.C) });
});

// 15. a tg²x − c/cos x + d = 0  (tg² = 1/cos² − 1)
P14.push(() => {
  // (p t − q)(r t − s) = 0, t = 1/cos x: a = pr, c = ps + qr, d = qs + a
  const [p, qq, r, s] = pick([[1, 2, 3, 1], [1, 2, 1, 1], [1, 2, 1, -1], [1, -2, 1, 1], [1, -1, 1, 2], [1, -2, 3, 1], [1, 2, 2, 1], [1, -2, 2, -1], [1, 1, 2, 1]]);
  const q = quadFrom(p, [qq, 1], r, [s, 1]); const a = q.A[0], c = -q.B[0], d = q.C[0] + a;
  const eq = tm([a, 1], "\\operatorname{tg}^2x", true) + fr3([-c, 1], "\\cos x", false) + tm([d, 1], "", false) + "=0";
  const steps = [`Область определения: $\\cos x\\ne0$. Так как $\\operatorname{tg}^2x=\\dfrac{1}{\\cos^2x}-1$, уравнение принимает вид $${fr3([a, 1], "\\cos^2x") + fr3([-c, 1], "\\cos x", false) + tm([d - a, 1], "", false)}=0$.`,
    `Пусть $t=\\dfrac{1}{\\cos x}$: $${expr([[q.A, "t^2"], [q.B, "t"], [q.C, ""]])}=0$.`, ...quadSteps(q, "cos").slice(1)];
  const el = [];
  for (const t of [q.t1, q.t2]) { const tv = vnum(t); const v = V(Math.sign(t.s[0]) * t.d, 1, Math.abs(t.s[0])); // cos = 1/t
    if (Math.abs(1 / tv) <= 1) { el.push({ f: "cos", v }); steps.push(`$\\dfrac{1}{\\cos x}=${vtex(t)}$, $\\cos x=${vtex(v)}$.`); } else steps.push(`$\\dfrac{1}{\\cos x}=${vtex(t)}$ даёт $\\cos x=${vtex(v)}$ — невозможно, так как $|\\cos x|\\le1$.`); }
  return build(eq, steps, el, { fnum: (x) => a * tan(x) ** 2 - c / cos(x) + d });
});

// 16. однородное второй степени: A cos²x + B sin2x = C → квадратное относительно tg
const TGV = [[1, 1, 1], [-1, 1, 1], [2, 1, 1], [-2, 1, 1], [3, 1, 1], [-3, 1, 1], [1, 1, 2], [-1, 1, 2], [1, 1, 3], [-1, 1, 3]]; // [c, r, d] значение tg
P14.push(() => {
  let r1, r2, guard = 0; do { r1 = pick(TGV); r2 = pick(TGV); } while ((r1[0] / r1[2] === r2[0] / r2[2] || r1[0] * r2[0] < 0 && false) && ++guard < 20);
  const t1 = V(...r1), t2 = V(...r2); const q = quadFrom(t1.d, t1.s, t2.d, t2.s); // C tg² − 2B tg + (C − A) = 0 ⇒ C = A_q, −2B = B_q, C − A = C_q
  const C = q.A[0], B2 = -q.B[0], CA = q.C[0]; const A = C - CA; // A cos² + B2 sin x cos x = C; B2 = 2B
  const sw = pick([0, 1]); // sw=1: A sin²x + B sin2x = C → C cos² − ... симметрично: запишем через ctg? проще оставить cos²
  if (B2 % 2 || A === 0) { // B должно быть целым
    return P14[0]();
  }
  const B = B2 / 2;
  const eq = expr([[[A, 1], "\\cos^2x"], [[B, 1], "\\sin 2x"]]) + `=${C}`;
  const steps = [`$\\sin 2x=2\\sin x\\cos x$, $${C}=${C}(\\sin^2x+\\cos^2x)$. Переносим всё влево: $${expr([[[C, 1], "\\sin^2x"], [[-B2, 1], "\\sin x\\cos x"], [[CA, 1], "\\cos^2x"]])}=0$ — однородное уравнение.`,
    `$\\cos x\\ne0$ (иначе из уравнения $\\sin x=0$, что невозможно одновременно). Делим на $\\cos^2x$: $${expr([[[C, 1], "\\operatorname{tg}^2x"], [[-B2, 1], "\\operatorname{tg}x"], [[CA, 1], ""]])}=0$.`,
    ...quadSteps(q, "tg").slice(1)];
  return build(eq, steps, [{ f: "tg", v: t1 }, { f: "tg", v: t2 }], { fnum: (x) => A * cos(x) ** 2 + B * sin(2 * x) - C });
});

// 17. A f² ± B sin2x = 0 → f(A f ± 2B g) = 0 → f = 0 или tg/ctg табличный
P14.push(() => {
  const f = pick(["sin", "cos"]), g = CO[f];
  const [A, B] = pick([[2, 1], [2, -1], [2, [1, 3]], [2, [-1, 3]], [6, [1, 3]], [6, [-1, 3]]]);
  const Bs = Array.isArray(B) ? B : [B, 1];
  const eq = expr([[[A, 1], F2[f]], [Bs, "\\sin 2x"]]) + "=0";
  // A f² + B·2 f g = 0 → f (A f + 2B g) = 0 → f = 0 или A f = −2B g → tg x = −2B/A (f=sin) или ctg x = −2B/A → tg = −A/(2B)
  const two = smul([2, 1], Bs);
  // f=sin: tg = −2B/A; f=cos: tg = −A/(2B) = −A√r/(2|b|·r)·sign(b)
  const tgv = f === "sin" ? { s: [-two[0], two[1]], d: A } : { s: [-Math.sign(two[0]) * A, two[1]], d: Math.abs(two[0]) * two[1] };
  const ff = fnOf[f], gg = fnOf[g];
  const steps = [`$\\sin 2x=2\\sin x\\cos x$: $${expr([[[A, 1], F2[f]], [two, `\\sin x\\cos x`]])}=0$, $${F[f]}\\,(${expr([[[A, 1], F[f]], [two, F[g]]])})=0$.`,
    `Если $${expr([[[A, 1], F[f]], [two, F[g]]])}=0$, то $${F[g]}\\ne0$ (иначе и $${F[f]}=0$, что невозможно), поэтому $\\operatorname{tg}x=${vtex(tgv)}$.`].concat(f === "cos" ? [] : []);
  return build(eq, steps, [{ f, v: V(0) }, { f: "tg", v: tgv }], { fnum: (x) => A * ff(x) ** 2 + sv(Bs) * sin(2 * x) });
});

// 18. многочлен от tg: квадратное или кубическое (группировка)
P14.push(() => {
  const cubic = pick([0, 1]);
  if (!cubic) {
    let r1, r2; do { r1 = pick([[1, 1, 1], [-1, 1, 1], [1, 3, 1], [-1, 3, 1], [1, 3, 3], [-1, 3, 3], [2, 1, 1], [-2, 1, 1], [3, 1, 1], [-3, 1, 1], [1, 1, 2]]); r2 = pick([[1, 1, 1], [-1, 1, 1], [1, 3, 1], [-1, 3, 1], [2, 1, 1], [-2, 1, 1], [3, 1, 1], [-3, 1, 1], [1, 1, 3]]); } while (r1[1] !== r2[1] && r1[1] !== 1 && r2[1] !== 1 || r1.join() === r2.join() || (r1[0] === -r2[0] && r1[1] === r2[1] && r1[2] === r2[2]) || (r1[1] !== r2[1] && (r1[2] !== 1 || r2[2] !== 1)));
    const t1 = V(...r1), t2 = V(...r2);
    // коэффициенты: (d1 t − s1)(d2 t − s2): B = −(d1 s2 + d2 s1) — при разных радикалах не складывается, тогда пишем сумму явно
    const sameR = r1[1] === r2[1] || r1[1] === 1 || r2[1] === 1;
    let eq, steps;
    if (sameR && r1[1] === r2[1]) { const q = quadFrom(t1.d, t1.s, t2.d, t2.s); eq = expr([[q.A, "\\operatorname{tg}^2x"], [q.B, "\\operatorname{tg}x"], [q.C, ""]]) + "=0"; steps = ["Область определения: $\\cos x\\ne0$.", ...quadSteps(q, "tg")]; }
    else { // один корень с √3, другой рациональный: (t − a)(t − b√3) = t² − (a + b√3) t + ab√3
      const a = t1.s[1] === 1 ? t1 : t2, b = t1.s[1] === 1 ? t2 : t1; // a рациональное, b с радикалом
      // коэффициент при t: −(a + b√r). Если a и b одного знака — выносим знак за скобку
      const sa = Math.sign(a.s[0]), sb = Math.sign(b.s[0]);
      const Bt = sa === sb ? `${sa > 0 ? "-" : "+"}(${expr([[[Math.abs(a.s[0]), 1], ""], [[Math.abs(b.s[0]), b.s[1]], ""]])})` : `+(${expr([[sneg([a.s[0], 1]), ""], [sneg(b.s), ""]])})`;
      const Ct = smul([a.s[0], 1], b.s);
      eq = `\\operatorname{tg}^2x${Bt}\\operatorname{tg}x${tm(Ct, "", false)}=0`;
      steps = ["Область определения: $\\cos x\\ne0$.", `Пусть $t=\\operatorname{tg}x$: $t^2${Bt}t${tm(Ct, "", false)}=0$. По теореме Виета (или разложением на множители) $(t${tm(sneg([a.s[0], 1]), "", false)})(t${tm(sneg(b.s), "", false)})=0$: $t=${vtex(a)}$ или $t=${vtex(b)}$.`]; }
    return build(eq, steps, [{ f: "tg", v: t1 }, { f: "tg", v: t2 }], { fnum: (x) => (tan(x) - vnum(t1)) * (tan(x) - vnum(t2)) });
  }
  // (tg x + a)(tg²x − b) = 0, b ∈ {1, 3}; или (tg − a)(3tg² − 1)
  const a = pick([1, -1, 2, -2, 3, -3]); const b = pick([1, 3, 1 / 3]);
  const k = b === 1 / 3 ? 3 : 1; // k tg³ + a k tg² − k b tg − a k b: при b=1/3,k=3: 3tg³ + 3a tg² − tg − a
  const cs = [[k, 1], [a * k, 1], [-k * b, 1], [-a * k * b, 1]];
  const eq = expr([[cs[0], "\\operatorname{tg}^3x"], [cs[1], "\\operatorname{tg}^2x"], [cs[2], "\\operatorname{tg}x"], [cs[3], ""]]) + "=0";
  const bT = k === 3 ? "3\\operatorname{tg}^2x-1" : `\\operatorname{tg}^2x-${b}`;
  const cfp = ([c]) => (c === 1 ? "+" : c === -1 ? "-" : tm([c, 1], "", false));
  const steps = ["Область определения: $\\cos x\\ne0$.", `Группируем: $${tm(cs[0], "\\operatorname{tg}^2x", true)}(\\operatorname{tg}x${tm([a, 1], "", false)})${cfp(cs[2])}(\\operatorname{tg}x${tm([a, 1], "", false)})=0$, $(\\operatorname{tg}x${tm([a, 1], "", false)})(${bT})=0$.`,
    `$\\operatorname{tg}x=${-a}$ или $\\operatorname{tg}^2x=${frac(k === 3 ? 1 : b, k === 3 ? 3 : 1)}$, $\\operatorname{tg}x=\\pm${b === 1 ? "1" : b === 3 ? "\\sqrt3" : "\\dfrac{\\sqrt3}{3}"}$.`];
  const vb = b === 1 ? V(1) : b === 3 ? V(1, 3) : V(1, 3, 3);
  return build(eq, steps, [{ f: "tg", v: V(-a) }, { f: "tg", v: vb }, { f: "tg", v: { s: [-vb.s[0], vb.s[1]], d: vb.d } }], { fnum: (x) => (tan(x) + a) * (tan(x) ** 2 - b) });
});

// 19. полный квадрат: c·g(arg) + K sin x cos x = A g³ → g(p f + q)² = 0
P14.push(() => {
  const g = pick(["cos", "sin"]), f = CO[g]; const [p, q] = pick([[2, [1, 1]], [2, [-1, 1]], [2, [1, 3]], [2, [-1, 3]], [2, [1, 2]], [2, [-1, 2]], [1, [1, 1]], [1, [-1, 1]]]);
  const A = p * p, K = smul([2 * p, 1], q), c = p * p + q[0] * q[0] * q[1];
  const r = red(g, false);
  // c·(s g) + K f g = A g³  → s c g + K f g − A g³ = 0 → g (s c + K f − A g²) = 0; нужно s=+1 для полного квадрата: умножим обе части на s: c g + s K f g = s A g³
  const s = r.sign;
  const eq = `${c}${r.tex}${tm(smul(K, [s, 1]), "\\sin x\\cos x", false)}=${tm([s * A, 1], F3[g], true)}`;
  const ff = fnOf[f], gg = fnOf[g];
  const steps = [r.note, `Уравнение принимает вид $${c}${F[g]}${tm(K, "\\sin x\\cos x", false)}-${A === 1 ? "" : A}${F3[g]}=0$, $${F[g]}\\,(${c}${tm(K, F[f], false)}-${A === 1 ? "" : A}${F2[g]})=0$.`,
    `$${F2[g]}=1-${F2[f]}$: $${F[g]}\\,(${A === 1 ? "" : A}${F2[f]}${tm(K, F[f], false)}+${c - A})=0$, а $${A === 1 ? "" : A}${F2[f]}${tm(K, F[f], false)}+${c - A}=(${p === 1 ? "" : p}${F[f]}${tm(q, "", false)})^2$.`,
    `$${F[g]}=0$ или $${F[f]}=${vtex({ s: [-q[0], q[1]], d: p })}$.`].filter(Boolean);
  return build(eq, steps, [{ f: g, v: V(0) }, { f, v: { s: [-q[0], q[1]], d: p } }], { fnum: (x) => c * s * gg(x) + s * sv(K) * ff(x) * gg(x) - s * A * gg(x) ** 3 });
});

// 20. квадратное относительно log_b(2f): корни t → 2f = b^t
P14.push(() => {
  const f = pick(["cos", "sin"]); const b = pick([2, 3, 4]);
  const OK = { 2: [[1, 2, V(1, 2, 2)], [0, 1, V(1, 1, 2)], [1, 1, V(1)]], 3: [[1, 2, V(1, 3, 2)], [0, 1, V(1, 1, 2)]], 4: [[1, 2, V(1)], [0, 1, V(1, 1, 2)]] }; // [num, den of t, значение f]
  const good = pick(OK[b]); const badT = pick(b === 2 ? [[2, 1], [3, 1], [3, 2]] : [[2, 1], [3, 1], [3, 2], [1, 1]]); // отброс: 2f = b^t >2 или ... проверим численно
  const q = quadFrom(good[1], [good[0], 1], badT[1], [badT[0], 1]);
  const inner = `${b === 4 && good[0] === 1 && good[1] === 2 ? 2 : 2}${F[f]}`;
  const eq = expr([[q.A, `\\log_{${b}}^2(${inner})`], [q.B, `\\log_{${b}}(${inner})`], [q.C, ""]]) + "=0";
  const steps = [`Область определения: $${inner}>0$. Пусть $t=\\log_{${b}}(${inner})$: $${expr([[q.A, "t^2"], [q.B, "t"], [q.C, ""]])}=0$.`, ...quadSteps(q, f).slice(1)];
  const el = [];
  for (const t of [q.t1, q.t2]) { const tv = vnum(t); const val = b ** tv / 2; const ok = Math.abs(val) <= 1;
    const sqb = Number.isInteger(sqrt(b)); const pw = tv === 0.5 ? (sqb ? String(sqrt(b)) : `\\sqrt${b}`) : tv === 1.5 ? (sqb ? String(b ** 1.5) : `${b}\\sqrt${b}`) : Number.isInteger(tv) ? (tv >= 0 ? String(b ** tv) : `\\dfrac{1}{${b ** -tv}}`) : `${b}^{${vtex(t)}}`;
    if (ok) { el.push({ f, v: good[2] }); steps.push(`$${inner}=${b}^{${vtex(t).replace("dfrac", "frac")}}=${pw}$, $${F[f]}=${vtex(good[2])}$.`); }
    else { const half = Number.isInteger(tv) ? frac(b ** tv, 2) : `\\dfrac{${pw}}{2}`; steps.push(`$${inner}=${b}^{${vtex(t).replace("dfrac", "frac")}}=${pw}$ даёт $${F[f]}=${half}$ — невозможно, так как $|${F[f]}|\\le1$.`); } }
  const ff = fnOf[f];
  return build(eq, steps, el, { fnum: (x) => { const u = 2 * ff(x); if (u <= 0) return NaN; const t = Math.log(u) / Math.log(b); return q.A[0] * t * t + sv(q.B) * t + sv(q.C); } });
});

// 21. равенство степеней: (B^{f})^{g} = b^{c f}  и  (1/B)^{S(arg)} = b^{c S'(arg)}
P14.push(() => {
  const b = pick([2, 3, 5, 7]); const B = b * b; const form = pick([0, 1]);
  if (form === 0) {
    const f = pick(["sin", "cos"]), g = CO[f]; const c = pick([[1, 1], [1, 2], [1, 3], [-1, 1], [-1, 2], [-1, 3]]);
    const eq = `\\left(${B}^{${F[f]}}\\right)^{${F[g]}}=${b}^{${tm(c, F[f], true)}}`;
    const ff = fnOf[f], gg = fnOf[g];
    const steps = [`$\\left(${B}^{${F[f]}}\\right)^{${F[g]}}=${b}^{2${F[f]}${F[g]}}$. Степени с основанием $${b}$ равны, когда равны показатели: $2${F[f]}${F[g]}=${tm(c, F[f], true)}$.`,
      `$${F[f]}\\,(2${F[g]}${tm(sneg(c), "", false)})=0$: $${F[f]}=0$ или $${F[g]}=${vtex({ s: c, d: 2 })}$.`];
    return build(eq, steps, [{ f, v: V(0) }, { f: g, v: { s: c, d: 2 } }], { fnum: (x) => 2 * ff(x) * gg(x) - sv(c) * ff(x) });
  }
  const rs = red("sin", false), rc = red("cos", false); const c = pick([[2, 1], [2, 3], [-2, 1], [-2, 3], [2, 3], [2, 3]]);
  const useInv = pick([0, 1]); // (1/B)^{S} = b^{c S'}: −2 sS sin x = c sC cos x → tg x = −c sC/(2 sS)
  const left = useInv ? `\\left(\\dfrac{1}{${B}}\\right)^{${rs.tex}}` : `${B}^{${rs.tex}}`;
  const eq = `${left}=${b}^{${tm(c, rc.tex, true)}}`;
  const num = (useInv ? -1 : 1) * c[0] * rc.sign * rs.sign; // tg = num·√r / 2
  const tgv = { s: [num, c[1]], d: 2 };
  const steps = [[rs.note, rc.note].filter(Boolean).join(" "), `${useInv ? `$\\left(\\dfrac{1}{${B}}\\right)^{${rs.tex}}=${b}^{-2${rs.tex}}$. ` : `$${B}^{${rs.tex}}=${b}^{2${rs.tex}}$. `}Приравниваем показатели: $${tm([(useInv ? -2 : 2) * rs.sign, 1], "\\sin x", true)}=${tm(smul(c, [rc.sign, 1]), "\\cos x", true)}$.`,
    `$\\cos x\\ne0$ (иначе и $\\sin x=0$), делим на $\\cos x$: $\\operatorname{tg}x=${vtex(tgv)}$.`].filter(Boolean);
  if (!inTable("tg", keyOf(tgv))) return P14[0]();
  return build(eq, steps, [{ f: "tg", v: tgv }], { fnum: (x) => (useInv ? -2 : 2) * rs.sign * sin(x) - sv(c) * rc.sign * cos(x) });
});

// 22. половинный аргумент: cos x ± c·S(x/2) ± 1 = 0 → уравнение относительно cos(x/2) или sin(x/2)
P14.push(() => {
  const h = pick(["cos", "sin"]); const c = pick([[1, 1], [1, 2], [1, 3], [-1, 1], [-1, 2], [-1, 3]]);
  // h=cos: cos x = 2cos²(x/2) − 1: 2cos²(x/2) − 1 + K cos(x/2) + 1 = 0 → cos(x/2)(2cos(x/2) + K) = 0 → cos(x/2) = −K/2
  // h=sin: cos x = 1 − 2sin²(x/2): 1 − 2sin²(x/2) + K sin(x/2) − 1 = 0 → sin(x/2)(K − 2 sin(x/2)) = 0 → sin(x/2) = K/2
  const argT = "\\dfrac{x}{2}";
  const dis = pick(h === "cos" ? [["\\cos\\dfrac{x}{2}", 1, ""], ["\\sin\\left(\\dfrac{3\\pi}{2}-\\dfrac{x}{2}\\right)", -1, "По формуле приведения $\\sin\\left(\\dfrac{3\\pi}{2}-\\dfrac{x}{2}\\right)=-\\cos\\dfrac{x}{2}$."], ["\\sin\\left(\\dfrac{\\pi}{2}+\\dfrac{x}{2}\\right)", 1, "По формуле приведения $\\sin\\left(\\dfrac{\\pi}{2}+\\dfrac{x}{2}\\right)=\\cos\\dfrac{x}{2}$."], ["\\cos\\left(\\pi-\\dfrac{x}{2}\\right)", -1, "По формуле приведения $\\cos\\left(\\pi-\\dfrac{x}{2}\\right)=-\\cos\\dfrac{x}{2}$."]]
    : [["\\sin\\dfrac{x}{2}", 1, ""], ["\\cos\\left(\\dfrac{\\pi}{2}-\\dfrac{x}{2}\\right)", 1, "По формуле приведения $\\cos\\left(\\dfrac{\\pi}{2}-\\dfrac{x}{2}\\right)=\\sin\\dfrac{x}{2}$."], ["\\sin\\left(\\pi-\\dfrac{x}{2}\\right)", 1, "По формуле приведения $\\sin\\left(\\pi-\\dfrac{x}{2}\\right)=\\sin\\dfrac{x}{2}$."], ["\\cos\\left(\\dfrac{\\pi}{2}+\\dfrac{x}{2}\\right)", -1, "По формуле приведения $\\cos\\left(\\dfrac{\\pi}{2}+\\dfrac{x}{2}\\right)=-\\sin\\dfrac{x}{2}$."]]);
  const K = smul(c, [dis[1], 1]); // коэффициент при h(x/2) после приведения
  const eq = `\\cos x${tm(c, dis[0], false)}${h === "cos" ? "+1" : "-1"}=0`;
  const v = h === "cos" ? { s: [-K[0], K[1]], d: 2 } : { s: K, d: 2 };
  const H = `\\${h}${argT}`;
  const steps = [dis[2], `$\\cos x=${h === "cos" ? "2\\cos^2\\dfrac{x}{2}-1" : "1-2\\sin^2\\dfrac{x}{2}"}$, поэтому $${h === "cos" ? "2\\cos^2\\dfrac{x}{2}-1" : "1-2\\sin^2\\dfrac{x}{2}"}${tm(K, H, false)}${h === "cos" ? "+1" : "-1"}=0$, $${H}\\,(${h === "cos" ? "2" + H + tm(K, "", false) : expr([[K, ""], [[-2, 1], H]])})=0$.`,
    `$${H}=0$ или $${H}=${vtex(v)}$.`].filter(Boolean);
  const hf = fnOf[h];
  return build(eq, steps, [{ f: h, v: V(0) }, { f: h, v }], { scale: 2, fnum: (x) => cos(x) + sv(K) * hf(x / 2) + (h === "cos" ? 1 : -1) });
});

// 23. sin x / sin²(x/2) = 4cos²(x/2) и аналог
P14.push(() => {
  const d = pick(["sin", "cos"]); const o = CO[d]; // знаменатель d²(x/2), правая часть 4 o²(x/2)
  const eq = `\\dfrac{\\sin x}{\\${d}^2\\dfrac{x}{2}}=4\\${o}^2\\dfrac{x}{2}`;
  const badKey = d === "sin" ? "1" : "-1"; // sin(x/2)=0 ⇔ cos x = 1; cos(x/2)=0 ⇔ cos x = −1
  const steps = [`Область определения: $\\${d}\\dfrac{x}{2}\\ne0$, то есть $\\cos x\\ne${badKey === "1" ? "1" : "-1"}$.`,
    `Умножим на знаменатель: $\\sin x=4\\sin^2\\dfrac{x}{2}\\cos^2\\dfrac{x}{2}=\\left(2\\sin\\dfrac{x}{2}\\cos\\dfrac{x}{2}\\right)^2=\\sin^2x$.`, `$\\sin x\\,(\\sin x-1)=0$: $\\sin x=0$ или $\\sin x=1$.`];
  const df = fnOf[d], of = fnOf[o];
  return build(eq, steps, [{ f: "sin", v: V(0) }, { f: "sin", v: V(1) }], { excl: { R: residues("cos", badKey), why: `при этих $x$ знаменатель $\\${d}^2\\dfrac{x}{2}$ обращается в ноль` }, fnum: (x) => (Math.abs(df(x / 2)) < 1e-9 ? NaN : sin(x) / df(x / 2) ** 2 - 4 * of(x / 2) ** 2) });
});

// 24. группировка: sin2x = a·f − 2s·g + a·s  → (2g − a)(f + s) = 0
P14.push(() => {
  const g = pick(["cos", "sin"]), f = CO[g]; const a = pick([[1, 1], [1, 2], [1, 3], [-1, 1], [-1, 2], [-1, 3]]); const s = pick([1, -1]);
  // (2g − a)(f + s) = 2fg + 2s g − a f − a s = sin2x + 2s g − a f − as = 0 → sin2x = a f − 2s g + a s
  const eq = `\\sin 2x=${expr([[a, F[f]], [[-2 * s, 1], F[g]], [smul(a, [s, 1]), ""]])}`;
  const steps = [`$\\sin 2x=2\\sin x\\cos x$. Переносим всё влево: $2\\sin x\\cos x${tm(sneg(a), F[f], false)}${tm([2 * s, 1], F[g], false)}${tm(smul(a, [-s, 1]), "", false)}=0$.`,
    `Группируем: $${F[f]}\\,(2${F[g]}${tm(sneg(a), "", false)})${s > 0 ? "+" : "-"}(2${F[g]}${tm(sneg(a), "", false)})=0$, $(2${F[g]}${tm(sneg(a), "", false)})(${F[f]}${s > 0 ? "+1" : "-1"})=0$.`,
    `$${F[g]}=${vtex({ s: a, d: 2 })}$ или $${F[f]}=${-s}$.`];
  const ff = fnOf[f], gg = fnOf[g];
  return build(eq, steps, [{ f: g, v: { s: a, d: 2 } }, { f, v: V(-s) }], { fnum: (x) => (2 * gg(x) - sv(a)) * (ff(x) + s) });
});

// 25. смешанное: (x − p)(A f + a) = 0 → корень x = p сравнивается с кратными π
P14.push(() => {
  const f = pick(["cos", "sin"]); const [A, a] = pick([[2, 1], [2, -1], [1, 1], [1, -1], [2, [1, 3]], [2, [-1, 3]], [2, [1, 2]], [2, [-1, 2]]]);
  const as = Array.isArray(a) ? a : [a, 1]; const p = pick([1, 2, 3, 4, 5, 6, 7]);
  // A x f − A p f + a x − a p = 0
  const eq = expr([[[A, 1], `x${F[f]}`], [[-A * p, 1], F[f]], [as, "x"], [smul(as, [-p, 1]), ""]]) + "=0";
  const v = { s: [-as[0], as[1]], d: A };
  const cfp = ([c, r]) => (c === 1 && r === 1 ? "+" : c === -1 && r === 1 ? "-" : tm([c, r], "", false));
  const steps = [`Группируем: $${tm([A, 1], F[f], true)}\\,(x-${p})${cfp(as)}(x-${p})=0$, $(x-${p})(${expr([[[A, 1], F[f]], [as, ""]])})=0$.`, `$x=${p}$ или $${F[f]}=${vtex(v)}$.`];
  const ff = fnOf[f];
  const tk = build(eq, steps, [{ f, v }], { fnum: (x) => (x - p) * (A * ff(x) + sv(as)) });
  // добавляем корень x = p вручную: в а) и б)
  const { L, R } = tk._chk; const inside = p >= L - 1e-9 && p <= R + 1e-9;
  const nearPi = (y) => { const k = Math.round(y / (PI / 2) * 2) / 2; return k; };
  const lo = Math.floor(p / (PI / 2)), hi = lo + 1; // lo·π/2 < p < hi·π/2
  const bnd = `${pi12(lo * 6)}<${p}<${pi12(hi * 6)}`;
  tk.solution = tk.solution.split("\n").slice(0, -1).join("\n");
  const famLine = tk.answer.replace("а) $", "").split(";\\ k\\in")[0];
  tk.answer = tk.answer.replace(/^а\) \$/, `а) $x=${p},\\ `);
  const sel = `Корень $x=${p}$: так как $${bnd}$, он ${inside ? "принадлежит" : "не принадлежит"} отрезку.`;
  tk.solution = tk.solution.replace(`а) $${famLine}`, `а) $x=${p},\\ ${famLine}`).replace("На отрезке лежат корни $", `${sel}\nНа отрезке лежат корни $`);
  if (inside) { const list = [...tk._chk.roots, p].sort(cmpNum); const texs = tk.solution.match(/На отрезке лежат корни \$(.*)\$\.$/m)[1].split(";\\ "); const all = tk._chk.roots.map((x, i) => ({ x, t: texs[i] })).concat([{ x: p, t: String(p) }]).sort((u, w) => u.x - w.x).map((o) => o.t).join(";\\ ");
    tk.solution = tk.solution.replace(/На отрезке лежат корни \$.*\$\.$/m, `На отрезке лежат корни $${all}$.`); tk.answer = tk.answer.replace(/б\) \$.*\$$/, `б) $${all}$`); tk._chk.roots = list; }
  tk.solution += "\nОтвет: " + tk.answer;
  return tk;
});

// 26. log_{b²}(b^{2x} + Q(x)) = x → Q(x) = 0 (квадратное относительно f через 1 − g²)
P14.push(() => {
  const f = pick(["cos", "sin"]), g = CO[f]; const b = pick([2, 3, 5]); const B = b * b;
  const P = pick(PAIRS.filter((p) => p[3][0] * p[1][0] < 0 || true)); const q = quadFrom(P[0], P[1], P[2], P[3]); const { A, Bq, C } = { A: q.A, Bq: q.B, C: q.C };
  // A f² + B f + C = 0 ⇔ −A g² + B f + (C + A) = 0;  внутри логарифма: b^{2x} − A g² + B f + (C + A) должно быть... равно b^{2x} ⇒ Q = 0. Запишем Q в виде −A g² + B f + (C+A), но тогда const слагаемое; допустимо
  const cst = sadd(C, A);
  const Q = expr([[sneg(A), F2[g]], [Bq, F[f]], [cst, ""]]);
  const eq = `\\log_{${B}}\\left(${b}^{2x}${Q.startsWith("-") ? Q : "+" + Q}\\right)=x`;
  const steps = [`По определению логарифма $${b}^{2x}${Q.startsWith("-") ? Q : "+" + Q}=${B}^x=${b}^{2x}$ (выражение под логарифмом при этом положительно).`, `$${Q}=0$. Так как $${F2[g]}=1-${F2[f]}$, получаем $${expr([[A, F2[f]], [Bq, F[f]], [C, ""]])}=0$.`, ...quadSteps(q, f)];
  const { el, rej } = elemsOf(f, [q.t1, q.t2]);
  const ff = fnOf[f];
  return build(eq, steps, el, { rej, fnum: (x) => A[0] * ff(x) ** 2 + sv(Bq) * ff(x) + sv(C) });
});

// 27. S(аргумент с 2x) = c·g(arg): ±sin2x = c·(±f) → f(2g ∓ c) = 0
P14.push(() => {
  const f = pick(["cos", "sin"]), g = CO[f]; const c = pick([[1, 1], [1, 2], [1, 3], [-1, 1], [-1, 2], [-1, 3]]);
  const L2 = pick([["\\sin 2x", 1], ["\\cos\\left(\\dfrac{3\\pi}{2}+2x\\right)", 1, "\\cos\\left(\\dfrac{3\\pi}{2}+2x\\right)=\\sin 2x"], ["\\cos\\left(\\dfrac{\\pi}{2}-2x\\right)", 1, "\\cos\\left(\\dfrac{\\pi}{2}-2x\\right)=\\sin 2x"], ["\\sin(\\pi-2x)", 1, "\\sin(\\pi-2x)=\\sin 2x"], ["\\sin(-2x)", -1, "\\sin(-2x)=-\\sin 2x"], ["\\cos\\left(\\dfrac{\\pi}{2}+2x\\right)", -1, "\\cos\\left(\\dfrac{\\pi}{2}+2x\\right)=-\\sin 2x"]]);
  const r = red(f, true);
  const eq = `${L2[0]}=${tm(c, r.tex, true)}`;
  // s2 sin2x = c·sf·f → 2 f g s2 − c sf f = 0 → f (2 s2 g − c sf) = 0 → g = c sf/(2 s2)
  const v = { s: [c[0] * r.sign * L2[1], c[1]], d: 2 };
  const ff = fnOf[f], gg = fnOf[g];
  const steps = [[L2[2] ? `$${L2[2]}$.` : "", r.note].filter(Boolean).join(" "), `$${L2[1] < 0 ? "-" : ""}2\\sin x\\cos x=${tm(smul(c, [r.sign, 1]), F[f], true)}$, $${F[f]}\\,(${expr([[[2 * L2[1], 1], F[g]], [smul(c, [-r.sign, 1]), ""]])})=0$.`, `$${F[f]}=0$ или $${F[g]}=${vtex(v)}$.`].filter(Boolean);
  return build(eq, steps, [{ f, v: V(0) }, { f: g, v }], { fnum: (x) => L2[1] * sin(2 * x) - sv(c) * r.sign * ff(x) });
});

// 28. дробь с ОДЗ: (2f² − a f)/(2g − b) = 0 — числитель равен нулю, знаменатель не равен
P14.push(() => {
  const f = pick(["sin", "cos"]), g = CO[f]; const a = pick([[1, 1], [1, 2], [1, 3], [-1, 1], [-1, 2], [-1, 3]]); const b = pick([[1, 1], [1, 2], [1, 3], [-1, 1], [-1, 2], [-1, 3]]);
  const eq = `\\dfrac{2${F2[f]}${tm(sneg(a), F[f], false)}}{2${F[g]}${tm(sneg(b), "", false)}}=0`;
  const bv = { s: b, d: 2 };
  const steps = [`Область определения: $${F[g]}\\ne${vtex(bv)}$.`, `Дробь равна нулю, когда числитель равен нулю: $${F[f]}\\,(2${F[f]}${tm(sneg(a), "", false)})=0$, $${F[f]}=0$ или $${F[f]}=${vtex({ s: a, d: 2 })}$.`];
  const ff = fnOf[f], gg = fnOf[g];
  return build(eq, steps, [{ f, v: V(0) }, { f, v: { s: a, d: 2 } }], { excl: { R: residues(g, keyOf(bv)), why: `при этих $x$ $${F[g]}=${vtex(bv)}$, знаменатель обращается в ноль` }, fnum: (x) => (Math.abs(2 * gg(x) - sv(b)) < 1e-9 ? NaN : (2 * ff(x) ** 2 - sv(a) * ff(x)) / (2 * gg(x) - sv(b))) });
});

// 29. произведение с корнем: (2f − a)·√(±g) = 0
P14.push(() => {
  const f = pick(["sin", "cos"]), g = CO[f]; const a = pick([[1, 1], [1, 2], [1, 3], [-1, 1], [-1, 2], [-1, 3]]); const sgn = pick([1, -1]);
  const eq = `(2${F[f]}${tm(sneg(a), "", false)})\\sqrt{${sgn < 0 ? "-" : ""}${F[g]}}=0`;
  const steps = [`Область определения: $${sgn < 0 ? "-" : ""}${F[g]}\\ge0$, то есть $${F[g]}${sgn < 0 ? "\\le" : "\\ge"}0$.`, `Произведение равно нулю, если $${F[g]}=0$ или $${F[f]}=${vtex({ s: a, d: 2 })}$.`];
  const ff = fnOf[f], gg = fnOf[g];
  const R1 = residues(g, "0"), R2 = residues(f, keyOf({ s: a, d: 2 }));
  const badR = R2.filter((r) => sgn * gg((r * PI) / 12) < -1e-9);
  return build(eq, steps, [{ f: g, v: V(0) }, { f, v: { s: a, d: 2 } }], { excl: badR.length ? { R: badR, why: `при этих $x$ не выполняется условие $${F[g]}${sgn < 0 ? "\\le" : "\\ge"}0$` } : null, fnum: (x) => (sgn * gg(x) < -1e-12 ? NaN : (2 * ff(x) - sv(a)) * sqrt(Math.max(0, sgn * gg(x)))) });
});

// =====================================================================
// алгебраические уравнения с отбором корней на отрезке
// =====================================================================
/** именованные числа для концов отрезка: {tex, v} */
function named(b) {
  const L = [];
  for (const s of [2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 15, 17, 18, 20, 21, 24, 26, 30, 35, 40, 50]) L.push({ tex: `\\sqrt{${s}}`, v: sqrt(s) }, { tex: `-\\sqrt{${s}}`, v: -sqrt(s) });
  if (b) for (const m of [2, 3, 5, 6, 7, 8, 10, 11, 12, 15, 20, 30, 50, 100]) if (m !== b) L.push({ tex: `\\log_{${b}}${m}`, v: Math.log(m) / Math.log(b) });
  for (const x of [-3, -2, -1, 0, 1, 2, 3, 4, 5]) L.push({ tex: String(x), v: x });
  return L;
}
/** выбрать отрезок [L;R] из именованных чисел так, чтобы внутри было 1..2 из корней и ни один корень не совпадал с концом */
function pickSeg(roots, cand, wantAll = false) {
  for (let i = 0; i < 400; i++) { const a = pick(cand), b = pick(cand); if (b.v - a.v < 0.6 || b.v - a.v > 7) continue;
    if (roots.some((r) => Math.abs(r.v - a.v) < 0.08 || Math.abs(r.v - b.v) < 0.08)) continue;
    const inside = roots.filter((r) => r.v > a.v && r.v < b.v); if (!inside.length || (!wantAll && inside.length === roots.length && roots.length > 1 && Math.random() < 0.7)) continue;
    if (roots.some((r) => cmpTex(r, a, b) === null)) continue; return { a, b, inside }; }
  return null;
}
/** сравнение корня с концами отрезка — пояснение */
/** разбор именованного числа: {kind, ...} */
function parseNamed(tex) {
  let m;
  if ((m = tex.match(/^(-?)\\sqrt\{(\d+)\}$/))) return { kind: "sqrt", neg: !!m[1], n: +m[2] };
  if ((m = tex.match(/^(-?\d+)$/))) return { kind: "int", v: +m[1] };
  if ((m = tex.match(/^\\log_\{(\d+)\}(\d+)$/))) return { kind: "log", b: +m[1], bt: m[1], n: +m[2], nt: m[2] };
  if ((m = tex.match(/^\\log_\{(\d+)\}\\dfrac\{(\d+)\}\{(\d+)\}$/))) return { kind: "log", b: +m[1], bt: m[1], n: +m[2] / +m[3], nt: `\\dfrac{${m[2]}}{${m[3]}}` };
  if ((m = tex.match(/^\\log_\{\\frac\{(\d+)\}\{(\d+)\}\}(\d+)$/))) return { kind: "log", b: +m[1] / +m[2], bt: `\\frac{${m[1]}}{${m[2]}}`, n: +m[3], nt: m[3], fa: +m[1], fb: +m[2] };
  if ((m = tex.match(/^(-?)\\dfrac\{(\d+)\}\{(\d+)\}$/))) return { kind: "frac", v: (m[1] ? -1 : 1) * +m[2] / +m[3] };
  if ((m = tex.match(/^(-?)\\dfrac\{\\sqrt\{(\d+)\}\}\{(\d+)\}$/))) return { kind: "sqrtfrac", neg: !!m[1], n: +m[2], d: +m[3] };
  return { kind: "other" };
}
const powTex = (P, n) => (P.fa ? (n >= 0 ? `\\left(\\frac{${P.fa}}{${P.fb}}\\right)^{${n}}=\\frac{${P.fa ** n}}{${P.fb ** n}}` : `\\left(\\frac{${P.fa}}{${P.fb}}\\right)^{${n}}=\\frac{${P.fb ** -n}}{${P.fa ** -n}}`) : n >= 0 ? `${P.bt}^{${n}}=${P.b ** n}` : `${P.bt}^{${n}}=\\dfrac{1}{${P.b ** -n}}`);
/** обоснование x sign y (sign — "<" или ">") */
function just(x, y, sign) {
  const X = parseNamed(x.tex), Y = parseNamed(y.tex); const base = `${x.tex}${sign}${y.tex}`;
  const flip = sign === "<" ? ">" : "<";
  if ((X.kind === "int" || X.kind === "frac") && (Y.kind === "int" || Y.kind === "frac")) return base;
  if (x.v < 0 && y.v >= 0) return y.v === 0 ? base : `${base}$, так как $${x.tex}<0\\le${y.tex}`;
  if (x.v >= 0 && y.v < 0) return x.v === 0 ? base : `${base}$, так как $${y.tex}<0\\le${x.tex}`;
  if (x.v < 0 && y.v < 0) { // сравниваем модули
    const ax = { tex: x.tex.replace(/^-/, ""), v: -x.v }, ay = { tex: y.tex.replace(/^-/, ""), v: -y.v };
    const inner = just(ax, ay, flip); if (!inner) return null; return `${base}$, так как $${inner.replace(/\$, так как \$/, "$, а $")}`; }
  if (X.kind === "sqrt" && Y.kind === "int") return `${base}$, так как $${X.n}${sign}${Y.v ** 2}`;
  if (X.kind === "int" && Y.kind === "sqrt") return `${base}$, так как $${X.v ** 2}${sign}${Y.n}`;
  if (X.kind === "sqrt" && Y.kind === "sqrt") return `${base}$, так как $${X.n}${sign}${Y.n}`;
  const sqf = (t) => { const m = t.match(/\\dfrac\{(\d+)\}\{(\d+)\}/); return `\\left(${t}\\right)^2=\\dfrac{${(+m[1]) ** 2}}{${(+m[2]) ** 2}}`; };
  if (X.kind === "sqrt" && Y.kind === "frac") return `${base}$, так как $${X.n}${sign}${sqf(y.tex)}`;
  if (X.kind === "frac" && Y.kind === "sqrt") return `${base}$, так как $${sqf(x.tex)}${sign}${Y.n}`;
  if (X.kind === "sqrt" && Y.kind === "sqrtfrac") return `${base}$, так как $${X.n}${sign}\\dfrac{${Y.n}}{${Y.d * Y.d}}`;
  if (X.kind === "sqrtfrac" && Y.kind === "sqrt") return `${base}$, так как $\\dfrac{${X.n}}{${X.d * X.d}}${sign}${Y.n}`;
  if (X.kind === "sqrtfrac" && Y.kind === "int") return `${base}$, так как $\\dfrac{${X.n}}{${X.d * X.d}}${sign}${Y.v ** 2}`;
  if (X.kind === "int" && Y.kind === "sqrtfrac") return `${base}$, так как $${X.v ** 2}${sign}\\dfrac{${Y.n}}{${Y.d * Y.d}}`;
  if (X.kind === "log" && (Y.kind === "int" || Y.kind === "frac")) { const n = Y.kind === "int" ? Y.v : null; if (n === null) return null; return `${base}$, так как $${X.nt}${sign}${powTex(X, n)}`; }
  if ((X.kind === "int") && Y.kind === "log") return `${base}$, так как $${powTex(Y, X.v)}${sign}${Y.nt}`;
  if (X.kind === "log" && Y.kind === "log" && X.bt === Y.bt) return `${base}$, так как $${X.nt}${sign}${Y.nt}`;
  if ((X.kind === "log" && Y.kind === "sqrt") || (X.kind === "sqrt" && Y.kind === "log")) { // через целое n между ними
    for (let n = -5; n <= 6; n++) { const lo = sign === "<" ? x : y, hi = sign === "<" ? y : x; if (!(lo.v < n && n < hi.v)) continue;
      const Lp = parseNamed(lo.tex), Hp = parseNamed(hi.tex);
      const j1 = Lp.kind === "log" ? `${Lp.nt}<${powTex(Lp, n)}` : `${Lp.n}<${n * n}`, j2 = Hp.kind === "log" ? `${powTex(Hp, n)}<${Hp.nt}` : `${n * n}<${Hp.n}`;
      return `${lo.tex}<${n}<${hi.tex}$, так как $${j1}$ и $${j2}`; } return null; }
  return null;
}
function cmpTex(r, a, b) {
  const inA = r.v > a.v, inB = r.v < b.v;
  if (inA && inB) { const j1 = just(a, r, "<"), j2 = just(r, b, "<"); if (!j1 || !j2) return null; return `$${j1}$ и $${j2}$ — корень $${r.tex}$ принадлежит отрезку.`; }
  const j = inA ? just(r, b, ">") : just(r, a, "<"); if (!j) return null;
  return `$${j}$ — корень $${r.tex}$ не принадлежит отрезку.`;
}
function buildAlg(eq, steps, roots, cand, fnum) {
  const sorted = [...roots].sort((u, w) => u.v - w.v);
  const seg = pickSeg(sorted, cand); if (!seg) return null;
  const segT = `\\left[${seg.a.tex};\\ ${seg.b.tex}\\right]`;
  const ansA = sorted.map((r) => r.tex).join(";\\ "), ansB = seg.inside.map((r) => r.tex).join(";\\ ");
  const sel = sorted.map((r) => cmpTex(r, seg.a, seg.b));
  const tk = task(14, `а) Решите уравнение $${eq}$.\nб) Найдите все корни этого уравнения, принадлежащие отрезку $${segT}$.`, `а) $${ansA}$; б) $${ansB}$`,
    [...steps, `а) $x=${ansA.replace(/;\\ /g, "$, $x=")}$.`, `б) Сравним корни с концами отрезка $${segT}$.`, ...sel, `На отрезке лежат корни $${ansB}$.`]);
  tk._chk = { f: fnum, roots: seg.inside.map((r) => r.v), L: seg.a.v, R: seg.b.v, alg: true };
  return tk;
}
// v154: попыток 300 (было 30): шаблон 30 (√кубический) в ~0,1% вызовов не успевал подобрать отрезок, и check_bank.mjs падал случайно
const retry = (g) => () => { for (let i = 0; i < 300; i++) { const t = g(); if (t) return t; } throw new Error("не удалось подобрать отрезок"); };

// 30. √(кубический) = a − x
P14.push(retry(() => {
  const p = pick([4, 5, 6, 7]), q = pick([1, 2, 3]), a = pick([3, 4, 5]); if (p <= a || q > a) return null;
  // C(x) = (x − p)(x² − q²) + (a − x)² = x³ + (1 − p)x² − (q² + 2a)x + (p q² + a²)
  const cs = [1, 1 - p, -(q * q + 2 * a), p * q * q + a * a];
  const polyT = (c) => { let s = ""; const pw = ["x^3", "x^2", "x", ""]; c.forEach((v, i) => { s += tm([v, 1], pw[i], s === ""); }); return s; };
  const eq = `\\sqrt{${polyT(cs)}}=${a}-x`;
  const rhs = [1, 0, -2 * a, a * a]; // (a−x)² = x² − 2a x + a²
  const diff = [1, -p, -q * q, p * q * q];
  const steps = [`Уравнение равносильно системе: $${a}-x\\ge0$ и $${polyT(cs)}=(${a}-x)^2$.`, `$(${a}-x)^2=${polyT([0, 1, -2 * a, a * a]).replace(/^\+/, "")}$, переносим: $${polyT(diff)}=0$.`,
    `Группируем: $x^2(x-${p})-${q * q === 1 ? "" : q * q}(x-${p})=0$, $(x-${p})(x^2-${q * q})=0$, $(x-${p})(x-${q})(x+${q})=0$.`,
    `$x=${p}$ не удовлетворяет условию $x\\le${a}$. Корни $x=${q}$ и $x=-${q}$ подходят (при них $${a}-x>0$).`];
  const roots = [{ tex: String(-q), v: -q }, { tex: String(q), v: q }];
  const fnum = (x) => { const u = cs[0] * x ** 3 + cs[1] * x * x + cs[2] * x + cs[3]; return u < 0 ? NaN : sqrt(u) - (a - x); };
  return buildAlg(eq, steps, roots, named(), fnum);
}));

// 31. x − k√(x − m) + n = 0, t = √(x − m)
P14.push(retry(() => {
  const t1 = int(1, 4), t2 = int(t1 + 1, 6); const m = int(1, 7), n = t1 * t2 - m; const k = t1 + t2;
  const eq = `x-${k}\\sqrt{x-${m}}${tm([n, 1], "", false)}=0`;
  const steps = [`Область определения: $x\\ge${m}$. Пусть $t=\\sqrt{x-${m}}$, $t\\ge0$, тогда $x=t^2+${m}$.`, `$t^2+${m}-${k}t${tm([n, 1], "", false)}=0$, $t^2-${k}t+${t1 * t2}=0$, $t=${t1}$ или $t=${t2}$.`,
    `$\\sqrt{x-${m}}=${t1}$, $x=${t1 * t1 + m}$; $\\sqrt{x-${m}}=${t2}$, $x=${t2 * t2 + m}$.`];
  const roots = [{ tex: String(t1 * t1 + m), v: t1 * t1 + m }, { tex: String(t2 * t2 + m), v: t2 * t2 + m }];
  return buildAlg(eq, steps, roots, named(), (x) => (x < m ? NaN : x - k * sqrt(x - m) + n));
}));

// 32. квадратное относительно b^x со сдвигами показателей: (b²)^{x+1} − c·b^{x+j} + d = 0
P14.push(retry(() => {
  const b = pick([2, 3, 5]); const e1 = pick([-1, 0, 1]); const pNum = pick([2, 3, 5, 6, 7, 10].filter((p) => p !== b && p % b !== 0 || p === 6 && b === 5)); const j = pick([0, 1]);
  const t1 = { n: b ** Math.max(0, e1), d: b ** Math.max(0, -e1) }, t2 = { n: pNum, d: b ** j };
  // (d1 t − n1)(d2 t − n2) = d1 d2 t² − (d1 n2 + d2 n1) t + n1 n2
  const A = t1.d * t2.d, Bc = -(t1.d * t2.n + t2.d * t1.n), C = t1.n * t2.n;
  const powTex = (coef, base, deg) => { // coef·base^{deg x} с переносом степени base в показатель
    let k = 0, c = Math.abs(coef); while (c % base === 0 && k < 3) { c /= base; k++; }
    const body = `${base}^{${deg === 2 ? "2x" : "x"}${k ? "+" + k : ""}}`; return tm([Math.sign(coef) * c, 1], body, false); };
  const eq = (powTex(A, b, 2).replace(/^\+/, "") + powTex(Bc, b, 1) + tm([C, 1], "", false)) + "=0";
  const steps = [`Пусть $t=${b}^x$, $t>0$. Тогда $${b}^{2x}=t^2$ и уравнение принимает вид $${expr([[[A, 1], "t^2"], [[Bc, 1], "t"], [[C, 1], ""]])}=0$.`];
  const D = Bc * Bc - 4 * A * C; steps.push(`$D=${Bc * Bc}-${4 * A * C}=${D}$, $\\sqrt D=${sqrt(D)}$, $t_1=${frac(t1.n, t1.d)}$, $t_2=${frac(t2.n, t2.d)}$.`);
  const x2tex = j === 0 ? `\\log_{${b}}${pNum}` : `\\log_{${b}}\\dfrac{${pNum}}{${b ** j}}`;
  steps.push(`$${b}^x=${frac(t1.n, t1.d)}$, $x=${e1}$; $${b}^x=${frac(t2.n, t2.d)}$, $x=${x2tex}$.`);
  const roots = [{ tex: String(e1), v: e1 }, { tex: x2tex, v: Math.log(pNum) / Math.log(b) - j }];
  const cand = named(b).filter((c) => !(c.tex.includes("log") && c.tex.includes("dfrac")));
  const tk = buildAlg(eq, steps, roots, cand, (x) => A * b ** (2 * x) + Bc * b ** x + C);
  return tk;
}));

// 33. однородное показательное: α·a^{2x} − β·(ab)^x + γ·b^{2x} = 0
P14.push(retry(() => {
  const [a, b] = pick([[4, 3], [3, 2], [5, 2], [5, 3], [5, 4]]); const r = a / b;
  const e1 = pick([-2, -1, 1, 2]); const t1 = { n: e1 > 0 ? a ** e1 : b ** -e1, d: e1 > 0 ? b ** e1 : a ** -e1 };
  const other = pick([0, 1]); const e2 = pick([-2, -1, 1, 2].filter((e) => e !== e1)); const p2 = pick([2, 3, 5, 6, 7].filter((p) => p !== a && p !== b));
  const t2 = other ? { n: e2 > 0 ? a ** e2 : b ** -e2, d: e2 > 0 ? b ** e2 : a ** -e2 } : { n: p2, d: 1 };
  const A = t1.d * t2.d, Bc = -(t1.d * t2.n + t2.d * t1.n), C = t1.n * t2.n; if (A > 400 || Math.abs(Bc) > 400) return null;
  const sh = pick([0, 1]); // сдвинуть показатели: α a^{2x} = (α/a²) a^{2(x+1)} если делится
  let shifted = false;
  const part = (coef, base, deg) => { if (sh && Math.abs(coef) % (base ** deg) === 0 && Math.abs(coef) !== 1) { shifted = true; return tm([coef / base ** deg, 1], `${base}^{${deg === 2 ? "2x+2" : "x+1"}}`, false); } return tm([coef, 1], `${base}^{${deg === 2 ? "2x" : "x"}}`, false); };
  const eq = (part(A, a, 2).replace(/^\+/, "") + part(Bc, a * b, 1) + part(C, b, 2)) + "=0";
  const steps = [`${shifted ? `Так как $a^{x+1}=a\\cdot a^x$, уравнение можно записать в виде $${expr([[[A, 1], `${a}^{2x}`], [[Bc, 1], `${a * b}^{x}`], [[C, 1], `${b}^{2x}`]])}=0$. ` : ""}Разделим обе части на $${b}^{2x}>0$: $${expr([[[A, 1], `\\left(\\dfrac{${a}}{${b}}\\right)^{2x}`], [[Bc, 1], `\\left(\\dfrac{${a}}{${b}}\\right)^{x}`], [[C, 1], ""]])}=0$.`,
    `Пусть $t=\\left(\\dfrac{${a}}{${b}}\\right)^x$, $t>0$: $${expr([[[A, 1], "t^2"], [[Bc, 1], "t"], [[C, 1], ""]])}=0$, $D=${Bc * Bc - 4 * A * C}$, $t_1=${frac(t1.n, t1.d)}$, $t_2=${frac(t2.n, t2.d)}$.`];
  const lg = (t) => `\\log_{\\frac{${a}}{${b}}}${frac(t.n, t.d)}`;
  const x2 = other ? e2 : Math.log(p2) / Math.log(r);
  steps.push(`$\\left(\\dfrac{${a}}{${b}}\\right)^x=${frac(t1.n, t1.d)}$, $x=${e1}$; $\\left(\\dfrac{${a}}{${b}}\\right)^x=${frac(t2.n, t2.d)}$, $x=${other ? e2 : lg(t2)}$.`);
  const roots = [{ tex: String(e1), v: e1 }, { tex: other ? String(e2) : lg(t2), v: x2 }];
  const cand = named().concat(other ? [] : [{ tex: `\\log_{\\frac{${a}}{${b}}}${p2 + 1}`, v: Math.log(p2 + 1) / Math.log(r) }, { tex: `\\log_{\\frac{${a}}{${b}}}${p2 - 1 > 1 ? p2 - 1 : 2}`, v: Math.log(p2 - 1 > 1 ? p2 - 1 : 2) / Math.log(r) }]).filter((c) => Math.abs(c.v) < 12);
  return buildAlg(eq, steps, roots, cand, (x) => A * a ** (2 * x) + Bc * (a * b) ** x + C * b ** (2 * x));
}));

// 34. кубическое относительно b^x с группировкой: b^{3x} − p·b^{2x} − q·b^x + pq = 0, q = r²
P14.push(retry(() => {
  const b = pick([2, 3]); const p = pick(b === 2 ? [3, 5, 6, 7, 10] : [2, 5, 6, 7, 10]); const r = b ** pick([1, 2, 3]); const q = r * r;
  const qT = (k) => { let c = k, e = 0; while (c % b === 0) { c /= b; e++; } return [c, e]; };
  const [qc, qe] = qT(q); const [pqc, pqe] = qT(p * q);
  const eq = `${b ** 3}^x-${p}\\cdot${b * b}^x-${qc === 1 ? "" : qc + "\\cdot"}${b}^{x${qe ? "+" + qe : ""}}+${p * q}=0`;
  const steps = [`Пусть $t=${b}^x$, $t>0$. Тогда $${b ** 3}^x=t^3$, $${b * b}^x=t^2$, $${b}^{x${qe ? "+" + qe : ""}}=${q}t$: $t^3-${p}t^2-${q}t+${p * q}=0$.`,
    `Группируем: $t^2(t-${p})-${q}(t-${p})=0$, $(t-${p})(t^2-${q})=0$, $(t-${p})(t-${r})(t+${r})=0$.`, `$t=-${r}$ не подходит ($t>0$). $${b}^x=${p}$, $x=\\log_{${b}}${p}$; $${b}^x=${r}$, $x=${Math.round(Math.log(r) / Math.log(b))}$.`];
  const roots = [{ tex: `\\log_{${b}}${p}`, v: Math.log(p) / Math.log(b) }, { tex: String(Math.round(Math.log(r) / Math.log(b))), v: Math.round(Math.log(r) / Math.log(b)) }];
  return buildAlg(eq, steps, roots, named(b).filter((c) => !c.tex.includes("dfrac")), (x) => b ** (3 * x) - p * b ** (2 * x) - q * b ** x + p * q);
}));

// 35. b^{3x} − c·b^{x+j} + b^{m−x} = 0 → биквадратное относительно b^x
P14.push(retry(() => {
  const b = pick([2, 3]); const e1 = pick([2, 4]), e2 = pick([1, 3]); // t² = b^{e1}, b^{e2} → x = e1/2, e2/2
  const u = b ** e1, v = b ** e2; const s = u + v; let c = s, j = 0; while (c % b === 0) { c /= b; j++; }
  const eq = `${b ** 3}^x-${c === 1 ? "" : c + "\\cdot"}${b}^{x${j ? "+" + j : ""}}+${b}^{${e1 + e2}-x}=0`;
  const steps = [`Пусть $t=${b}^x>0$. Тогда $${b ** 3}^x=t^3$, $${b}^{x${j ? "+" + j : ""}}=${b ** j === 1 ? "" : b ** j}t$, $${b}^{${e1 + e2}-x}=\\dfrac{${u * v}}{t}$: $t^3-${s}t+\\dfrac{${u * v}}{t}=0$.`,
    `Умножим на $t$: $t^4-${s}t^2+${u * v}=0$ — биквадратное; $t^2=${u}$ или $t^2=${v}$.`, `$t>0$: $t=${Number.isInteger(sqrt(u)) ? sqrt(u) : `\\sqrt{${u}}`}$ или $t=${Number.isInteger(sqrt(v)) ? sqrt(v) : `\\sqrt{${v}}`}$, то есть $${b}^x=${b}^{${frac(e1, 2).replace("dfrac", "frac")}}$, $x=${frac(e1, 2)}$; $${b}^x=${b}^{${frac(e2, 2).replace("dfrac", "frac")}}$, $x=${frac(e2, 2)}$.`];
  const roots = [{ tex: frac(e2, 2), v: e2 / 2 }, { tex: frac(e1, 2), v: e1 / 2 }];
  return buildAlg(eq, steps, roots, named(pick([5, 7, 10])).filter((c) => !c.tex.includes("dfrac")), (x) => b ** (3 * x) - s * b ** x + b ** (e1 + e2 - x));
}));

// 36. log_b(c ± x) = log_{b²} x⁴
P14.push(retry(() => {
  const b = pick([2, 3, 5, 7]); const r = int(1, 5); const sg = pick([1, -1]); const c = r * (r + 1);
  // sg=+1: log_b(c − x) = log_b x² → x² + x − c = 0 → x = r, −(r+1); sg=−1: log_b(c + x): x² − x − c = 0 → x = r+1, −r
  const roots = sg > 0 ? [r, -(r + 1)] : [r + 1, -r];
  const eq = `\\log_{${b}}(${c}${sg > 0 ? "-x" : "+x"})=\\log_{${b * b}}x^4`;
  const steps = [`Область определения: $${c}${sg > 0 ? "-x" : "+x"}>0$ и $x\\ne0$. $\\log_{${b * b}}x^4=\\dfrac12\\log_{${b}}x^4=\\log_{${b}}x^2$.`,
    `$${c}${sg > 0 ? "-x" : "+x"}=x^2$, $x^2${sg > 0 ? "+x" : "-x"}-${c}=0$, $x=${roots[0]}$ или $x=${roots[1]}$. Оба корня удовлетворяют условиям ($${c}${sg > 0 ? "-x" : "+x"}>0$).`];
  const rr = roots.map((x) => ({ tex: String(x), v: x }));
  return buildAlg(eq, steps, rr, named(pick([2, 3, 5])), (x) => (x === 0 || c + sg * -x <= 0 ? NaN : Math.log(c - sg * x) - Math.log(x * x)));
}));

// 37. k + log_b(αx² + β) = log_{√b}√(γx⁴ + δ) → биквадратное
P14.push(retry(() => {
  const b = 2; const [u, v] = pick([[2, 1 / 4], [1 / 4, 3], [1 / 2, 4], [1 / 4, 9], [2, 9], [3, 1 / 4], [1 / 9, 4]]); // x² = u, v
  const g = pick([4, 8, 12, 16]); const Su = g * (u + v), Pu = g * u * v; if (!Number.isInteger(Su) || !Number.isInteger(Pu) || Su % 2) return null;
  const alpha = Su / 2, beta = int(1, 9), delta = Pu + 2 * beta;
  const eq = `1+\\log_2(${alpha}x^2+${beta})=\\log_{\\sqrt2}\\sqrt{${g}x^4+${delta}}`;
  const steps = [`$\\log_{\\sqrt2}\\sqrt{${g}x^4+${delta}}=\\log_2(${g}x^4+${delta})$, $1+\\log_2(${alpha}x^2+${beta})=\\log_2(2(${alpha}x^2+${beta}))$ (все выражения под логарифмами положительны).`,
    `$2(${alpha}x^2+${beta})=${g}x^4+${delta}$, $${g}x^4-${Su}x^2+${Pu}=0$.`, `Пусть $y=x^2\\ge0$: $${g}y^2-${Su}y+${Pu}=0$, $y=${frac(u * 36, 36)}$ или $y=${frac(v * 36, 36)}$.`,
    `$x^2=${frac(u * 36, 36)}$, $x=\\pm${sqT(u)}$; $x^2=${frac(v * 36, 36)}$, $x=\\pm${sqT(v)}$.`];
  const roots = [u, v].flatMap((w) => [{ tex: sqT(w), v: sqrt(w) }, { tex: "-" + sqT(w), v: -sqrt(w) }]);
  return buildAlg(eq, steps, roots, named().filter((c) => Math.abs(c.v) < 4), (x) => 1 + Math.log2(alpha * x * x + beta) - Math.log2(g * x ** 4 + delta));
}));
function sqT(w) { // √w в красивом виде для w ∈ {2, 1/4, 3, 1/2, 4, 9, 1/9}
  if (Number.isInteger(w)) return Number.isInteger(sqrt(w)) ? String(sqrt(w)) : `\\sqrt{${w}}`;
  const d = Math.round(1 / w); if (Number.isInteger(sqrt(d))) return `\\dfrac{1}{${sqrt(d)}}`; return `\\dfrac{\\sqrt{${d}}}{${d}}`;
}
