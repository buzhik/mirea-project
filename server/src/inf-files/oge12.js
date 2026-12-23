// ОГЭ №12: архив 12.zip — дерево каталогов «Задание 12» с десятками настоящих файлов разных типов (txt, odt, ods, png, csv, py, html…).
import { zip, odt, ods, canvas } from "./lib.js";
import { corpus } from "./corpus.js";
const REF = "по образцу демоверсии ОГЭ ФИПИ 2026, №12 (каталог с файлами)";
const TY = { 1: "Файлы с расширением во всех подкаталогах (архив 12.zip)", 2: "Файлы двух расширений (архив 12.zip)", 3: "Файлы только в подкаталогах (архив 12.zip)", 4: "Файлы больше заданного размера (архив 12.zip)" };
const EXT = ["txt", "odt", "ods", "png", "csv", "py", "html", "md", "json", "svg"];
const DIRN = ["Документы", "Фото", "Учёба", "Проекты", "Архив", "Отчёты", "Черновики", "Задачи", "Картинки", "Таблицы", "Код", "Сайт", "Конспекты", "Разное", "Старое", "2025", "2026"];
const BASE = ["отчёт", "план", "список", "заметки", "схема", "доклад", "итоги", "расписание", "конспект", "задача", "опрос", "таблица", "проект", "рисунок", "черновик", "справка", "анкета", "обложка", "страница", "данные"];

function make(r, k) {
  const kind = ((k - 1) % 4) + 1, root = "Задание 12", dirs = [root];
  const top = r.sample(DIRN, r.int(3, 5));
  for (const t of top) { const p = `${root}/${t}`; dirs.push(p); for (const s of r.sample(DIRN.filter((x) => x !== t), r.int(0, 3))) { const q = `${p}/${s}`; dirs.push(q); if (r.chance(0.3)) dirs.push(`${q}/${r.pick(DIRN.filter((x) => x !== s && x !== t))}`); } }
  const n = r.int(50, 110), fl = [], used = new Set();
  const exts = r.sample(EXT, r.int(5, 8));
  if (kind === 4 && !exts.includes("txt")) exts[0] = "txt";
  for (let i = 0; i < n; i++) {
    const dir = r.pick(dirs), ext = r.pick(exts); let name;
    do name = `${r.pick(BASE)}${r.chance(0.5) ? r.int(1, 30) : ""}.${ext}`; while (used.has(dir + "/" + name));
    used.add(dir + "/" + name);
    fl.push({ path: `${dir}/${name}`, ext, seed: r.int(1, 1e9), sz: ext === "txt" ? r.pick([r.int(200, 2700), r.int(3500, 9000)]) : 0 });
  }
  const d = { kind, dirs, fl, root };
  const present = [...new Set(fl.map((f) => f.ext))].sort();
  d.e = r.pick(present);
  if (kind === 2) d.e2 = r.pick(present.filter((x) => x !== d.e));
  if (kind === 4) { d.e = "txt"; d.kb = 3; }
  return d;
}
function solve(d) {
  const inSub = (f) => f.path.split("/").length > 2;
  let n;
  if (d.kind === 1) n = d.fl.filter((f) => f.ext === d.e).length;
  else if (d.kind === 2) n = d.fl.filter((f) => f.ext === d.e || f.ext === d.e2).length;
  else if (d.kind === 3) { n = d.fl.filter((f) => f.ext === d.e && inSub(f)).length; if (n === d.fl.filter((f) => f.ext === d.e).length) throw new Error("нет файлов в корне"); }
  else n = d.fl.filter((f) => f.ext === "txt" && f.sz > d.kb * 1024).length;
  if (n < 2) throw new Error("мало");
  return String(n);
}
// содержимое файлов: настоящие файлы своего типа (картинка открывается, таблица открывается и т. д.)
function body(f) {
  const seed = f.seed, rr = (m) => ((seed * 9301 + m * 49297) % 233280) / 233280;
  const C = corpus(), para = (i) => C[(seed + i * 7) % C.length].p.join("\n");
  const nm = f.path.split("/").pop().replace(/\.\w+$/, "");
  switch (f.ext) {
    case "txt": { let s = ""; for (let i = 0; s.length < f.sz * 2; i++) s += para(i) + "\n"; const b = Buffer.from(s.replace(/\n/g, "\r\n")); return b.subarray(0, f.sz).toString("utf8").replace(/�$/, "") ; }
    case "csv": return "№;Значение;Дата\r\n" + Array.from({ length: 5 + (seed % 20) }, (_, i) => `${i + 1};${Math.round(rr(i) * 1000)};${String(1 + (i % 28)).padStart(2, "0")}.0${1 + (seed % 9)}.2026`).join("\r\n") + "\r\n";
    case "py": return `# ${nm}\nn = int(input())\ns = 0\nfor i in range(n):\n    s += int(input())\nprint(s, ${seed % 100})\n`;
    case "html": return `<!DOCTYPE html>\n<html lang="ru"><head><meta charset="utf-8"><title>${nm}</title></head><body><h1>${nm}</h1><p>${para(0).slice(0, 300)}</p></body></html>\n`;
    case "md": return `# ${nm}\n\n${para(1).slice(0, 400)}\n`;
    case "json": return JSON.stringify({ name: nm, id: seed % 1000, items: Array.from({ length: 3 + (seed % 5) }, (_, i) => Math.round(rr(i) * 100)) }, null, 2) + "\n";
    case "svg": return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" fill="#eef"/><circle cx="${20 + (seed % 80)}" cy="40" r="${10 + (seed % 20)}" fill="#36c"/></svg>\n`;
    case "png": { const c = canvas(64, 48, [230, 236, 245]); c.circle(10 + (seed % 44), 24, 8 + (seed % 10), [40 + (seed % 200), 90, 160]); c.rect(0, 40, 64, 48, [90, 140, 90]); return c.toPng(); }
    case "odt": return odt({ title: nm, blocks: [{ p: para(2).slice(0, 500) }] });
    case "ods": return ods([{ name: "Лист1", rows: [["Показатель", "Значение"], ...Array.from({ length: 4 + (seed % 8) }, (_, i) => ["п" + (i + 1), Math.round(rr(i + 3) * 500)])] }], nm);
  }
  return "";
}
function files(d) {
  const dirs = d.dirs.map((x) => ({ name: x + "/" })), fl = d.fl.slice().sort((a, b) => (a.path < b.path ? -1 : 1)).map((f) => ({ name: f.path, data: body(f) }));
  for (const f of fl) if (Buffer.isBuffer(f.data) ? false : true) f.data = Buffer.from(f.data);
  // размер txt-файлов — ровно sz байт (обрезка по границе символа может дать на 1–2 байта меньше — пересчитаем при проверке)
  return [{ name: "12.zip", buf: zip([...dirs, ...fl]) }];
}
const q = (d) => ({ kind: d.kind, e: d.e, ...(d.e2 ? { e2: d.e2 } : {}), ...(d.kb ? { kb: d.kb } : {}), root: d.root });
function render(d) {
  const head = "Распакуйте архив 12.zip: в нём каталог «Задание 12» с подкаталогами и файлами. ";
  const text = d.kind === 1 ? head + `Сколько файлов с расширением .${d.e} содержится в каталоге «Задание 12» и во всех его подкаталогах? В ответе укажите только число.`
    : d.kind === 2 ? head + `Сколько файлов с расширениями .${d.e} и .${d.e2} (вместе) содержится в каталоге «Задание 12» и во всех его подкаталогах? В ответе укажите только число.`
      : d.kind === 3 ? head + `Сколько файлов с расширением .${d.e} содержится в подкаталогах каталога «Задание 12»? Файлы, лежащие непосредственно в каталоге «Задание 12», не учитывайте. В ответе укажите только число.`
        : head + `Сколько файлов с расширением .txt, размер которых больше ${d.kb} Кбайт (${d.kb * 1024} байт), содержится в каталоге «Задание 12» и во всех его подкаталогах? В ответе укажите только число.`;
  const how = (d.kind === 4 ? "**В проводнике:** в каталоге «Задание 12» ищем `*.txt` (поиск идёт по всем подкаталогам), включаем вид «Таблица» и сортируем по столбцу «Размер»; считаем файлы больше 3 Кбайт. Размер в проводнике округляется, поэтому для файлов «около 3 КБ» смотрим «Свойства» (размер в байтах)."
    : `**В проводнике:** откройте каталог «Задание 12» и введите в строку поиска маску \`*.${d.e}\`${d.kind === 2 ? `, затем \`*.${d.e2}\` — и сложите` : ""}: поиск идёт и по всем подкаталогам, проводник покажет число найденных элементов.${d.kind === 3 ? " Затем вычитаем файлы, которые лежат прямо в «Задание 12» (их видно без поиска)." : ""}`)
    + "\n\n**Программой:** распакуйте архив рядом с программой и обойдите дерево через os.walk.";
  const cond = d.kind === 1 ? `name.endswith('.${d.e}')` : d.kind === 2 ? `name.endswith(('.${d.e}', '.${d.e2}'))` : d.kind === 3 ? `name.endswith('.${d.e}') and root != 'Задание 12'` : `name.endswith('.txt') and os.path.getsize(os.path.join(root, name)) > ${d.kb * 1024}`;
  const code = `import os\ncnt = 0\nfor root, dirs, files in os.walk('Задание 12'):\n    for name in files:\n        if ${cond}:\n            cnt += 1\nprint(cnt)`;
  return { text, how, code };
}
export default { exam: "oge", n: 12, count: 60, REF, TY, make, solve, files, q, render, kindOf: (d) => d.kind };
