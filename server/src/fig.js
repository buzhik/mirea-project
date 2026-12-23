// v77: что нарисовано у задачи. Нейросеть, которая читает фото, кроме условия называет вид рисунка
// и выписывает данные с него. Описание добавляется к условию отдельной строкой «[Рисунок — <вид>: …]»:
// так его видит ученик, им пользуется решение, а поиск в банке смотрит только на само условие
// (в банке координаты точек и длины не записаны в тексте — они на рисунке).

/** Виды рисунков: код → как пишем в условии */
export const FIG_LABEL = {
  graph: "график функции", deriv: "график производной", vectors: "векторы на координатной плоскости", cells: "фигура на клетчатой бумаге",
  plane: "чертёж", space: "объёмная фигура", table: "таблица", chart: "диаграмма", line: "числовая прямая",
};
/** В каких номерах бывает такой рисунок (по банку заданий; v102: base — ЕГЭ база) */
export const FIG_NUMS = {
  graph: { ege: [2, 8, 11], oge: [11, 22], base: [3, 7] },
  deriv: { ege: [8], oge: [], base: [7] },
  vectors: { ege: [2], oge: [], base: [] },
  cells: { ege: [2], oge: [1, 18], base: [9] },
  plane: { ege: [1, 3, 17], oge: [1, 7, 15, 16, 17, 23, 24, 25], base: [9, 10, 12] },
  space: { ege: [3, 14], oge: [], base: [11, 13] },
  table: { ege: [16], oge: [1], base: [3, 6] },
  chart: { ege: [], oge: [1], base: [3] },
  line: { ege: [], oge: [7], base: [7, 18] },
};
const BY_LABEL = Object.entries(FIG_LABEL).sort((a, b) => b[1].length - a[1].length);
const FIG_RE = /\n?\s*\[\s*Рисунок\s*[—–:-][^\]]*\]/gi;
const NUM_RE = /\n?\s*\[\s*Номер на фото\s*:?\s*(\d{1,2})\s*\]/i;
/** Номер, напечатанный рядом с задачей на фото («[Номер на фото: 12]»), или 0 */
export function printedNum(text) { const m = String(text || "").match(NUM_RE); return m ? +m[1] : 0; }

/** Условие без строки с описанием рисунка (и без других пометок в квадратных скобках в конце) */
export function coreText(text) {
  return String(text || "").replace(FIG_RE, "").replace(new RegExp(NUM_RE.source, "gi"), "").replace(/\s*\[(?=[^\]]*[а-яё]{3})[^\]]{3,}\]\s*$/gi, "").trim();
}
/** Описание рисунка из условия («[Рисунок — …]») или "" */
export function figNote(text) { const m = String(text || "").match(FIG_RE); return m ? m.map((s) => s.trim()).join("\n") : ""; }

/** Вид рисунка: из пометки «[Рисунок — …]», иначе — по словам условия. "" — не понять / рисунка нет */
export function figKind(text) {
  const s = String(text || ""), note = figNote(s).toLowerCase();
  if (note) { for (const [k, l] of BY_LABEL) if (note.includes(l)) return k; }
  const t = s.toLowerCase().replace(/ё/g, "е");
  if (/график\S*\s+(\S+\s+){0,2}производн|y\s*=\s*f['′’]\s*\(|f['′’]\(x\)\s*—\s*производн|график\S* производн/.test(t)) return "deriv";
  if (/клетчат/.test(t)) return "cells";
  if (/вектор/.test(t) && /изображ|на рисунке|координатн/.test(t)) return "vectors";
  if (/(изображ\S*|на рисунке)[^.]{0,40}график|график\S*[^.]{0,40}изображ/.test(t)) return "graph";
  if (/(закон\S* распределени|см\.\s*таблиц|в таблице)/.test(t)) return "table";
  if (/диаграмм/.test(t)) return "chart";
  if (/(координатн\S* прям|числов\S* прям)/.test(t)) return "line";
  if (/(куб|призм|пирамид|цилиндр|конус|шар|параллелепипед|тетраэдр)/.test(t) && /(изображ|на рисунке)/.test(t)) return "space";
  return "";
}
/** Номера, где бывает такой рисунок: Set("ege:12", …) или null */
export function figNums(kind) {
  const f = FIG_NUMS[kind]; if (!f) return null;
  return new Set([...f.ege.map((n) => "ege:" + n), ...f.oge.map((n) => "oge:" + n), ...(f.base || []).map((n) => "base:" + n)]);
}
/** Собирает условие с фото: текст + строка «[Рисунок — вид: данные]» + «[Номер на фото: N]» */
export function withFig(text, kind, data, num) {
  const t = String(text || "").trim(), d = String(data || "").replace(/[\[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, 900), l = FIG_LABEL[kind];
  if (!t) return t; const n = Math.round(+num || 0);
  return t + (l ? `\n[Рисунок — ${l}${d ? ": " + d : ""}]` : d ? `\n[Рисунок: ${d}]` : "") + (n >= 1 && n <= 25 ? `\n[Номер на фото: ${n}]` : "");
}
