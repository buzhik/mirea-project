// КЕГЭ №24: файл 24.txt — одна строка из ≈10⁶ символов.
const REF = "по образцу демоверсии КЕГЭ ФИПИ 2026, №24 (файл 24.txt)";
// v148.5: согласование с числительным — 1 буква, 2–4 буквы, 5+ букв
const bukv = (k) => { const a = k % 10, b = k % 100; return a === 1 && b !== 11 ? "буква" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "буквы" : "букв"; };
const TY = { 1: "Без двух одинаковых соседних символов (файл 24.txt)", 2: "Ровно k заданных букв (файл 24.txt)", 3: "Без заданной пары символов (файл 24.txt)" };
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function make(r, k) {
  const kind = ((k - 1) % 3) + 1, N = r.int(950000, 1000000);
  const d = { kind };
  if (kind === 1) {
    d.al = r.sample(LETTERS.split(""), r.int(3, 4)).sort().join("");
    const al = d.al, s = new Array(N);
    for (let i = 0; i < N; i++) s[i] = al[r.int(0, al.length - 1)];
    // одна длинная «правильная» цепочка (без одинаковых соседей), как в файлах экзамена — ответ заметно больше случайных
    const L = r.int(60, 220), p = r.int(1000, N - L - 1000);
    for (let i = p; i < p + L; i++) { let c; do c = al[r.int(0, al.length - 1)]; while (c === s[i - 1]); s[i] = c; }
    d.s = s.join("");
  } else if (kind === 2) {
    d.al = r.sample(LETTERS.split(""), r.int(4, 7)).sort().join(""); d.c = r.pick(d.al.split("")); d.k = r.int(20, 150);
    const other = d.al.replace(d.c, ""), pc = r.int(5, 12) / 100, s = new Array(N);
    for (let i = 0; i < N; i++) s[i] = r() < pc ? d.c : other[r.int(0, other.length - 1)];
    d.s = s.join("");
  } else {
    d.al = r.sample(LETTERS.split(""), r.int(3, 5)).sort().join("");
    const [x, y] = r.sample(d.al.split(""), 2); d.p = x + y;
    const s = new Array(N); for (let i = 0; i < N; i++) s[i] = d.al[r.int(0, d.al.length - 1)];
    // длинный участок без пары p
    const L = r.int(150, 400), q = r.int(1000, N - L - 1000);
    for (let i = q; i < q + L; i++) { let c; do c = d.al[r.int(0, d.al.length - 1)]; while (s[i - 1] + c === d.p); s[i] = c; }
    d.s = s.join("");
  }
  return d;
}
function solve(d) {
  const s = d.s, n = s.length;
  if (d.kind === 1) { let best = 1, cur = 1; for (let i = 1; i < n; i++) { cur = s[i] !== s[i - 1] ? cur + 1 : 1; if (cur > best) best = cur; } return String(best); }
  if (d.kind === 2) {
    const pos = [-1]; for (let i = 0; i < n; i++) if (s[i] === d.c) pos.push(i); pos.push(n);
    if (pos.length - 2 < d.k) throw new Error("мало букв");
    let best = 0; for (let i = 0; i + d.k + 1 < pos.length; i++) best = Math.max(best, pos[i + d.k + 1] - pos[i] - 1);
    return String(best);
  }
  // самая длинная подстрока без пары p: между соседними вхождениями пары (начало i, следующее j) — s[i+1 .. j]
  const st = [-1]; for (let i = 0; i + 1 < n; i++) if (s[i] === d.p[0] && s[i + 1] === d.p[1]) st.push(i); st.push(n - 1);
  let best = 0; for (let i = 0; i + 1 < st.length; i++) best = Math.max(best, st[i + 1] - st[i]);
  return String(best);
}
const files = (d) => [{ name: "24.txt", buf: Buffer.from(d.s) }];
const q = (d) => ({ kind: d.kind, al: d.al, ...(d.c ? { c: d.c, k: d.k } : {}), ...(d.p ? { p: d.p } : {}) });
function render(d) {
  const head = `Текстовый файл 24.txt состоит не более чем из 10⁶ символов и содержит только заглавные латинские буквы ${d.al.split("").join(", ")}. `;
  if (d.kind === 1) return { text: head + "Определите максимальное количество идущих подряд символов, среди которых нет двух одинаковых символов, стоящих рядом.\n\nДля выполнения этого задания следует написать программу.",
    how: "1. Идём по строке один раз и храним длину текущей цепочки: если символ отличается от предыдущего — цепочка продолжается (+1), иначе начинается заново с длины 1.\n2. Ответ — максимум длины за весь проход. Программа работает за один проход — для 10⁶ символов это доли секунды.",
    code: "s = open('24.txt').readline().strip()\nbest = cur = 1\nfor i in range(1, len(s)):\n    if s[i] != s[i - 1]:\n        cur += 1\n    else:\n        cur = 1\n    best = max(best, cur)\nprint(best)" };
  if (d.kind === 2) return { text: head + `Определите максимальное количество идущих подряд символов, среди которых ровно ${d.k} ${bukv(d.k)} ${d.c}.\n\nДля выполнения этого задания следует написать программу.`,
    how: `1. Запоминаем позиции всех букв ${d.c} и добавляем «фиктивные» позиции −1 и len(s).\n2. Самая длинная подходящая цепочка начинается сразу после какой-то буквы ${d.c} и заканчивается прямо перед буквой ${d.c}, которая стоит через ${d.k} букв от неё: длина = pos[i + ${d.k + 1}] − pos[i] − 1.`,
    code: `s = open('24.txt').readline().strip()\npos = [-1] + [i for i, c in enumerate(s) if c == '${d.c}'] + [len(s)]\nk = ${d.k}\nprint(max(pos[i + k + 1] - pos[i] - 1 for i in range(len(pos) - k - 1)))` };
  return { text: head + `Определите максимальное количество идущих подряд символов, среди которых нет ни одной пары символов ${d.p[0]}${d.p[1]}, стоящих рядом (буква ${d.p[0]}, сразу за ней — ${d.p[1]}).\n\nДля выполнения этого задания следует написать программу.`,
    how: `1. Цепочка без пары «${d.p}» может содержать букву ${d.p[0]} последней и букву ${d.p[1]} первой — поэтому строку «режем» между буквами каждой пары.\n2. Заменяем каждую пару «${d.p}» на «${d.p[0]} ${d.p[1]}» и ищем самый длинный кусок без пробела.`,
    code: `s = open('24.txt').readline().strip()\nparts = s.replace('${d.p}', '${d.p[0]} ${d.p[1]}').split()\nprint(max(len(p) for p in parts))` };
}
export default { exam: "ege", n: 24, count: 100, REF, TY, make, solve, files, q, render, kindOf: (d) => d.kind };
