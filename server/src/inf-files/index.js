// v139: задания информатики с файлами «как на экзамене» (КЕГЭ №3, 9, 10, 17, 18, 22, 24, 26, 27; ОГЭ №11, 12, 13.1, 14).
// Каждый генератор gens/*.js описывает номер: make(r, k) → данные задания (r — детерминированный ГПСЧ), files(d) → [{ name, buf }],
// solve(d) → ответ (бросает исключение, если вариант неудачный: тривиальный ответ, неоднозначность), render(d) → { text, how, code },
// q(d) — параметры вопроса для независимой проверки на Python (content/inf/verify/files.py читает сами файлы).
// Ключ файла задания fg = "<exam>/<n>/<k>/<попытка>": по нему сервер в любой момент заново строит те же байты
// (GET /api/inf/file/:taskId/:name), а сборка (scripts/build_inf.mjs) — ещё и условие, ответ и разбор.
import { rng, kb, sheetsOf, xlsx } from "./lib.js";
import E03 from "./ege03.js";
import E09 from "./ege09.js";
import E10 from "./ege10.js";
import E17 from "./ege17.js";
import E18 from "./ege18.js";
import E22 from "./ege22.js";
import E24 from "./ege24.js";
import E26 from "./ege26.js";
import E27 from "./ege27.js";
import O11 from "./oge11.js";
import O12 from "./oge12.js";
import O13 from "./oge13.js";
import O14 from "./oge14.js";

export const GEN_VERSION = 2; // v152.3: КЕГЭ №27 — один файл 27.txt (формат 2027)
// GEN_VERSION 1: // меняется, если меняются байты файлов (кэш на диске — DATA_DIR/inf-files/v<версия>)
export const GENS = [E03, E09, E10, E17, E18, E22, E24, E26, E27, O11, O12, O13, O14];
const BY = new Map(GENS.map((g) => [g.exam + "/" + g.n, g]));
export const genOf = (exam, n) => BY.get(exam + "/" + n) || null;
/** Номера, у которых старые мини-задания (без файла) скрыты: { ege: [3, 9, …], oge: [11, 12, 14] } + ОГЭ №13 — только 13.1 (ty 1) */
export const FILE_NUMS = { ege: GENS.filter((g) => g.exam === "ege").map((g) => g.n), oge: GENS.filter((g) => g.exam === "oge").map((g) => g.n) };
export const legacyHidden = (exam, n, ty) => (exam === "oge" && n === 13 ? +ty === 1 : (FILE_NUMS[exam] || []).includes(+n));

const seed = (g, k, a) => `inf-file-${g.exam}-${g.n}-${k}-${a}`;
/** Данные задания по ключу (без проверки ответа) */
function dataOf(g, k, a) { return g.make(rng(seed(g, k, a)), k); }
/** Файлы задания по ключу fg ("ege/17/5/0") → [{ name, buf }] или null */
export function filesOf(fg) {
  const m = String(fg || "").match(/^(ege|oge)\/(\d+)\/(\d+)\/(\d+)$/); if (!m) return null;
  const g = genOf(m[1], +m[2]); if (!g || +m[3] < 1 || +m[3] > g.count) return null;
  return g.files(dataOf(g, +m[3], +m[4]));
}
/** v141: копия для Excel рядом с таблицей экзамена: «3.ods» → «3.xlsx» (те же данные). Имя копии или null */
export const altName = (name) => (/\.ods$/i.test(String(name)) ? String(name).replace(/\.ods$/i, ".xlsx") : null);
/** Файлы задания вместе с копиями *.xlsx: [{ name, buf, alt?: имя исходного *.ods }] или null */
export function filesWithAlts(fg) {
  const all = filesOf(fg); if (!all) return null;
  const out = [];
  for (const f of all) {
    out.push(f);
    const S = altName(f.name) && sheetsOf(f.buf);
    if (S) out.push({ name: altName(f.name), buf: xlsx(S.sheets, S.title), alt: f.name });
  }
  return out;
}
/** Полное задание для сборки: первая удачная попытка (solve не бросил исключение). Возвращает { fg, ty, tyName, ref, text, answer, solution, files, q, open } */
export function buildTask(g, k) {
  let lastErr;
  for (let a = 0; a < 400; a++) {
    const d = dataOf(g, k, a); if (!d) continue;
    let answer = "";
    try { if (!g.open) answer = String(g.solve(d)); else g.check(d); } catch (e) { lastErr = e; continue; }
    const fl = g.files(d), R = g.render(d), ty = g.kindOf(d);
    const solution = g.open ? R.solution : `${R.how.trim()}\n\n\`\`\`python\n${R.code.trim()}\n\`\`\`\n\nОтвет: ${answer}`;
    return { fg: `${g.exam}/${g.n}/${k}/${a}`, ty, tyName: g.TY[ty], ref: g.REF, text: R.text.trim(), answer, solution: solution.trim(), files: fl.map((f) => ({ name: f.name, size: f.buf.length })), q: g.q(d), ...(g.open ? { open: 1 } : {}), bufs: fl };
  }
  throw new Error(`${g.exam} №${g.n} задание ${k}: нет удачного варианта (${lastErr && lastErr.message})`);
}
export const MIME = { ".txt": "text/plain; charset=utf-8", ".ods": "application/vnd.oasis.opendocument.spreadsheet", ".odt": "application/vnd.oasis.opendocument.text", ".zip": "application/zip", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
export const sizeText = kb;
