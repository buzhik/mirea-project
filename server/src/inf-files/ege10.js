// КЕГЭ №10: файл 10.odt — сборник текстов по главам (≈ 15–20 тысяч слов); поиск слова средствами текстового редактора.
import { odt, ROMAN } from "./lib.js";
import { corpus, words } from "./corpus.js";
const REF = "по образцу демоверсии КЕГЭ ФИПИ 2026, №10 (файл 10.odt)";
const TY = { 1: "Слово со строчной буквы в главах (файл 10.odt)", 2: "Слово в любом регистре во всём тексте (файл 10.odt)", 3: "Сочетание букв в составе других слов (файл 10.odt)" };
const TITLES = [["Тексты для чтения", "Сборник рассказов и очерков"], ["Страницы о главном", "Рассказы, очерки, заметки"], ["Дорога к дому", "Сборник коротких рассказов"], ["Записки наблюдателя", "Очерки и рассказы"]];

function make(r, k) {
  const kind = ((k - 1) % 3) + 1, C = corpus();
  const ids = r.shuffle(C.map((_, i) => i)).slice(0, r.int(95, 130)), ch = [];
  for (let i = 0; i < ids.length;) { const m = r.int(3, 6); ch.push(ids.slice(i, i + m)); i += m; }
  const d = { kind, ch, title: r.pick(TITLES) };
  const chText = (c) => c.map((i) => C[i].p.join("\n")).join("\n");
  const all = ch.map(chText).join("\n");
  const bad = new Set(words(d.title.join(" ") + " глава").map((w) => w.toLowerCase()));
  const hyph = new Set((all.match(/[A-Za-zА-Яа-яЁё]+(?=-[A-Za-zА-Яа-яЁё])|(?<=[A-Za-zА-Яа-яЁё]-)[A-Za-zА-Яа-яЁё]+/g) || []).map((w) => w.toLowerCase()));
  if (kind === 1) {
    const a = r.int(1, ch.length - 1), b = r.chance(0.4) ? a : Math.min(ch.length, a + r.int(1, 4));
    d.a = a; d.b = b;
    const W = words(ch.slice(a - 1, b).map(chText).join("\n")), cnt = new Map(); W.forEach((w) => cnt.set(w, (cnt.get(w) || 0) + 1));
    const cand = [...cnt].filter(([w, c]) => w === w.toLowerCase() && w.length >= 2 && c >= 3 && c <= 60 && !hyph.has(w)).map(([w]) => w).sort();
    const trap = cand.filter((w) => cnt.has(w[0].toUpperCase() + w.slice(1)));
    d.w = r.pick(trap.length && r.chance(0.7) ? trap : cand);
  } else if (kind === 2) {
    const W = words(all).map((w) => w.toLowerCase()), cnt = new Map(); W.forEach((w) => cnt.set(w, (cnt.get(w) || 0) + 1));
    const cand = [...cnt].filter(([w, c]) => w.length >= 3 && c >= 8 && c <= 150 && !hyph.has(w) && !bad.has(w)).map(([w]) => w).sort();
    d.w = r.pick(cand);
  } else {
    const W = words(all).map((w) => w.toLowerCase()), whole = new Set(W);
    const combos = new Map(); for (const w of W) for (let L = 3; L <= 4; L++) for (let i = 0; i + L <= w.length; i++) { const c = w.slice(i, i + L); combos.set(c, (combos.get(c) || 0) + 1); }
    const ok = (c) => whole.has(c) && !hyph.has(c) && !/(.).*\1/.test(c) && combos.get(c) >= 15 && combos.get(c) <= 400 && ![...hyph, ...bad].some((h) => h.includes(c));
    const cand = [...combos.keys()].filter(ok).sort();
    d.w = r.pick(cand); d.ex = [...whole].filter((w) => w !== d.w && w.includes(d.w)).sort()[0];
  }
  return d;
}
function plainText(d) { const C = corpus(); return d.ch.map((c, i) => ({ h: "Глава " + ROMAN(i + 1), t: c.map((j) => C[j].p.join("\n")).join("\n") })); }
function solve(d) {
  const P = plainText(d); let n = 0;
  if (d.kind === 1) { for (const c of P.slice(d.a - 1, d.b)) n += words(c.t).filter((w) => w === d.w).length; }
  else if (d.kind === 2) { for (const c of P) n += words(c.t).filter((w) => w.toLowerCase() === d.w).length; }
  else { for (const c of P) for (const w of words(c.t)) { const l = w.toLowerCase(); if (l !== d.w) n += l.split(d.w).length - 1; } }
  if (n < 2) throw new Error("мало вхождений");
  return String(n);
}
function files(d) {
  const C = corpus(), blocks = [];
  d.ch.forEach((c, i) => { blocks.push({ h: "Глава " + ROMAN(i + 1) }); for (const j of c) for (const p of C[j].p) blocks.push({ p }); });
  return [{ name: "10.odt", buf: odt({ title: d.title[0], subtitle: d.title[1], blocks }) }];
}
const q = (d) => ({ kind: d.kind, w: d.w, ...(d.a ? { a: d.a, b: d.b } : {}), chapters: d.ch.length });
function render(d) {
  const scope = d.kind === 1 ? (d.a === d.b ? `главы ${ROMAN(d.a)}` : `глав ${ROMAN(d.a)}–${ROMAN(d.b)} (с ${ROMAN(d.a)} по ${ROMAN(d.b)} включительно)`) : "всего документа";
  const head = `С помощью текстового редактора определите, сколько раз встречается `;
  const text = d.kind === 1 ? `${head}слово «${d.w}» со строчной буквы в тексте ${scope} файла 10.odt (сборник «${d.title[0]}»). Другие формы слова «${d.w}», а также слово, написанное с прописной буквы, учитывать не следует. Заголовки глав в поиск не входят.\n\nВ ответе укажите только число.`
    : d.kind === 2 ? `${head}слово «${d.w}» (со строчной или прописной буквы) в тексте файла 10.odt (сборник «${d.title[0]}»). Другие формы слова «${d.w}» учитывать не следует. Учитываются только отдельные слова: слово «${d.w}» внутри других слов не считается.\n\nВ ответе укажите только число.`
      : `${head}сочетание букв «${d.w}» (в любом регистре) в тексте файла 10.odt (сборник «${d.title[0]}») в составе других слов, но не как отдельное слово. Например, в слове «${d.ex}» сочетание учитывается, а отдельное слово «${d.w}» — нет. Если сочетание встречается в слове дважды, учитываются оба вхождения.\n\nВ ответе укажите только число.`;
  const how = (d.kind === 1 ? `**В текстовом редакторе** (LibreOffice Writer / Word): выделяем текст ${scope} (от заголовка «Глава ${ROMAN(d.a)}» до заголовка следующей главы), открываем «Найти и заменить» (Ctrl+H) и включаем «Только в выделенном», «Учитывать регистр» и «Только слово целиком»; «Найти все» показывает число совпадений. Без «Учитывать регистр» в счёт попадут и слова с прописной буквы — это ловушка.`
    : d.kind === 2 ? "**В текстовом редакторе:** «Найти и заменить» (Ctrl+H), включить «Только слово целиком», регистр не учитывать, «Найти все» — редактор покажет число совпадений."
      : `**В текстовом редакторе:** сначала ищем «${d.w}» без «Только слово целиком» (все вхождения), затем — с этой галочкой (отдельные слова) и вычитаем второе число из первого.`)
    + "\n\n**Программой:** сохраните документ как 10.txt («Файл → Сохранить как → Текст», кодировка UTF-8). Слова выделяем регулярным выражением — только буквы, поэтому знаки препинания и дефисы не прилипают к словам.";
  const code = d.kind === 1
    ? `import re\nlines = open('10.txt', encoding='utf-8').read().split('\\n')\nstart = lines.index('Глава ${ROMAN(d.a)}')\n${d.b < d.ch.length ? `end = lines.index('Глава ${ROMAN(d.b + 1)}')` : "end = len(lines)"}\ntext = '\\n'.join(lines[start + 1:end])\nwords = re.findall(r'[A-Za-zА-Яа-яЁё]+', text)\nprint(words.count('${d.w}'))`
    : d.kind === 2
      ? `import re\ntext = open('10.txt', encoding='utf-8').read()\nwords = re.findall(r'[A-Za-zА-Яа-яЁё]+', text)\nprint(sum(1 for w in words if w.lower() == '${d.w}'))`
      : `import re\ntext = open('10.txt', encoding='utf-8').read()\nwords = re.findall(r'[A-Za-zА-Яа-яЁё]+', text)\nprint(sum(w.lower().count('${d.w}') for w in words if w.lower() != '${d.w}'))`;
  return { text, how, code };
}
export default { exam: "ege", n: 10, count: 100, REF, TY, make, solve, files, q, render, kindOf: (d) => d.kind };
