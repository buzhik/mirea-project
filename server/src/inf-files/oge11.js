// ОГЭ №11: архив 11.zip — каталог «Тексты» с подкаталогами и десятками текстовых файлов; поиск средствами ОС и редактора.
import { pyStr, zip } from "./lib.js";
import { corpus, words } from "./corpus.js";
const REF = "по образцу демоверсии ОГЭ ФИПИ 2026, №11 (каталог с текстами)";
const TY = { 1: "Пропущенное слово в цитате (архив 11.zip)", 2: "Сколько файлов содержат слово (архив 11.zip)", 3: "В каком файле фраза (архив 11.zip)" };
const DIRS = [["Рассказы", "Воспоминания", "Школа"], ["Очерки", "Природа", "Город"], ["Заметки", "Дневники", "Письма"], ["Повествование", "Размышления", "Разное"]];

function make(r, k) {
  const kind = ((k - 1) % 3) + 1, C = corpus();
  const ids = r.shuffle(C.map((_, i) => i)).slice(0, r.int(40, 60));
  const set = r.pick(DIRS), fl = [];
  ids.forEach((id, i) => { const dir = set[i % set.length], sub = r.chance(0.3) ? `/${dir === set[0] ? "Архив" : "Черновики"}` : ""; fl.push({ id, path: `Тексты/${dir}${sub}/${(C[id].k === "n" ? "рассказ" : "очерк")}_${String(i + 1).padStart(2, "0")}.txt` }); });
  r.shuffle(fl);
  const d = { kind, fl };
  const txt = (f) => C[f.id].p.join("\n");
  if (kind === 1 || kind === 3) {
    // предложение из одного из файлов: 8–22 слова, встречается во всём каталоге один раз
    for (let t = 0; t < 200; t++) {
      const f = r.pick(fl), sents = txt(f).split(/(?<=[.!?…])\s+/).filter((s) => { const n = words(s).length; return n >= 8 && n <= 22 && !/["«»\n]/.test(s); });
      if (!sents.length) continue;
      const s = r.pick(sents), all = fl.map(txt).join("\n");
      if (all.split(s).length !== 2) continue;
      if (kind === 3) { d.s = s; d.f = f.path; return d; }
      const W = [...s.matchAll(/[A-Za-zА-Яа-яЁё]+/g)].filter((m, i) => i > 0 && m[0].length >= 4 && m[0] === m[0].toLowerCase());
      if (!W.length) continue;
      const m = r.pick(W); d.s = s; d.w = m[0]; d.gap = s.slice(0, m.index) + "…" + s.slice(m.index + m[0].length); return d;
    }
    return null;
  }
  const cnt = new Map(); for (const f of fl) for (const w of new Set(words(txt(f)).map((x) => x.toLowerCase()))) cnt.set(w, (cnt.get(w) || 0) + 1);
  const cand = [...cnt].filter(([w, c]) => w.length >= 5 && c >= 3 && c <= 12).map(([w]) => w).sort();
  d.w = r.pick(cand); return d;
}
function solve(d) {
  const C = corpus(), txt = (f) => C[f.id].p.join("\n");
  if (d.kind === 1) {
    const [a, b] = d.gap.split("…"); let hits = [];
    for (const f of d.fl) { const t = txt(f); let i = t.indexOf(a); while (i >= 0) { const rest = t.slice(i + a.length), m = rest.match(/^([A-Za-zА-Яа-яЁё]+)/); if (m && rest.slice(m[1].length).startsWith(b)) hits.push(m[1]); i = t.indexOf(a, i + 1); } }
    if (hits.length !== 1) throw new Error("неоднозначно");
    return hits[0];
  }
  if (d.kind === 2) { const n = d.fl.filter((f) => words(txt(f)).some((w) => w.toLowerCase() === d.w)).length; if (n < 2) throw new Error("мало"); return String(n); }
  const hit = d.fl.filter((f) => txt(f).includes(d.s)); if (hit.length !== 1) throw new Error("неоднозначно");
  return hit[0].path.split("/").pop().replace(/\.txt$/, "");
}
function files(d) {
  const C = corpus(), dirs = new Set(); for (const f of d.fl) { const p = f.path.split("/"); for (let i = 1; i < p.length; i++) dirs.add(p.slice(0, i).join("/") + "/"); }
  const sorted = d.fl.slice().sort((a, b) => (a.path < b.path ? -1 : 1));
  return [{ name: "11.zip", buf: zip([...[...dirs].sort().map((name) => ({ name })), ...sorted.map((f) => ({ name: f.path, data: C[f.id].p.join("\r\n") + "\r\n" }))]) }];
}
const q = (d) => ({ kind: d.kind, ...(d.gap ? { gap: d.gap } : {}), ...(d.kind === 2 ? { w: d.w } : {}), ...(d.kind === 3 ? { s: d.s } : {}) });
function render(d) {
  const head = "Распакуйте архив 11.zip: в нём каталог «Тексты» с подкаталогами и текстовыми файлами (кодировка UTF-8). ";
  const text = d.kind === 1 ? head + `В одном из текстов каталога «Тексты» есть предложение:\n\n> ${d.gap}\n\nС помощью поисковых средств операционной системы и текстового редактора найдите это предложение и выясните, какое слово в нём заменено многоточием. В ответе запишите только это слово (в той форме, в какой оно стоит в тексте).`
    : d.kind === 2 ? head + `Сколько файлов в каталоге «Тексты» (включая все подкаталоги) содержат слово «${d.w}» (в любом регистре, именно в этой форме, как отдельное слово)? В ответе укажите только число.`
      : head + `В одном из файлов каталога «Тексты» есть предложение:\n\n> ${d.s}\n\nС помощью поисковых средств операционной системы найдите этот файл. В ответе запишите имя файла без расширения (например, рассказ_07).`;
  const how = (d.kind === 1 ? `**Поиск на компьютере:** в проводнике откройте каталог «Тексты» и в строке поиска введите несколько слов из предложения до многоточия, например «${d.gap.split("…")[0].trim().split(" ").slice(-3).join(" ")}» (поиск по содержимому файлов). Откройте найденный файл в текстовом редакторе, Ctrl+F — то же сочетание — и прочитайте пропущенное слово.`
    : d.kind === 2 ? `**Поиск на компьютере:** в проводнике в каталоге «Тексты» ищем «${d.w}» по содержимому файлов — поиск идёт и по подкаталогам. Каждый найденный файл стоит открыть и проверить, что там именно отдельное слово «${d.w}», а не часть другого слова (поиск проводника находит и части слов).`
      : `**Поиск на компьютере:** в проводнике в каталоге «Тексты» вводим в поиск несколько слов из предложения (поиск по содержимому). Найденный файл открываем и убеждаемся, что предложение там есть целиком.`)
    + "\n\n**Программой:** распакуйте архив рядом с программой и обойдите все файлы через os.walk.";
  const loop = "import os, re\nfor root, dirs, files in os.walk('Тексты'):\n    for name in files:\n        text = open(os.path.join(root, name), encoding='utf-8').read()\n";
  // v141: длинные фразы из условия — отдельными переменными, строка разбита на части по ≤ 60 символов (pyStr)
  const [ga, gb] = String(d.gap || "…").split("…");
  const code = d.kind === 1 ? `left = ${pyStr(ga)}\nright = ${pyStr(gb)}\n${loop}        m = re.search(re.escape(left) + r'([А-Яа-яЁёA-Za-z]+)' + re.escape(right), text)\n        if m:\n            print(m.group(1))`
    : d.kind === 2 ? `cnt = 0\n${loop.replace(/^/gm, "").trimEnd()}\n        words = [w.lower() for w in re.findall(r'[А-Яа-яЁёA-Za-z]+', text)]\n        if '${d.w}' in words:\n            cnt += 1\nprint(cnt)`
      : `s = ${pyStr(d.s)}\n${loop}        if s in text.replace('\\r\\n', '\\n'):\n            print(name[:-4])`;
  return { text, how, code };
}
export default { exam: "oge", n: 11, count: 60, REF, TY, make, solve, files, q, render, kindOf: (d) => d.kind };
