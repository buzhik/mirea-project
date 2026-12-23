// v120: единый список экзаменов и предметов. Математика: ege / oge / base; русский язык: rege (ЕГЭ) / roge (ОГЭ).
// Клиентская копия — public/js/exams.js (держать в согласии).
export const SUBJECTS = { math: "Математика", rus: "Русский язык", inf: "Информатика" };

export const EXAMS = {
  // v149: утверждённая ФИПИ структура 2027 (= 2026): 19 заданий, №1–12 — краткий ответ, №13–19 — развёрнутый
  ege: { subj: "math", name: "ЕГЭ профиль", short: "ЕГЭ", nums: 19, part1: (n) => n <= 12, idp: "E", grade: 11 },
  base: { subj: "math", name: "ЕГЭ база", short: "ЕГЭ база", nums: 21, part1: () => true, idp: "B", grade: 11 },
  oge: { subj: "math", name: "ОГЭ", short: "ОГЭ", nums: 25, part1: (n) => n <= 19, idp: "O", grade: 9 },
  // ЕГЭ по русскому: 27 заданий, №1–26 с кратким ответом, №27 — сочинение
  rege: { subj: "rus", name: "ЕГЭ русский", short: "ЕГЭ", nums: 27, part1: (n) => n <= 26, idp: "RE", grade: 11, essay: [27] },
  // ОГЭ по русскому: 13 заданий, №1 — сжатое изложение, №2–12 с кратким ответом, №13 — сочинение
  roge: { subj: "rus", name: "ОГЭ русский", short: "ОГЭ", nums: 13, part1: (n) => n >= 2 && n <= 12, idp: "RO", grade: 9, essay: [1, 13] },
  // v129: ЕГЭ по информатике (КЕГЭ): 27 заданий, все с кратким ответом (№26 и №27 — по два числа)
  iege: { subj: "inf", name: "ЕГЭ информатика", short: "ЕГЭ", nums: 27, part1: () => true, idp: "IE", grade: 11 },
  // v133: ОГЭ по информатике (2026): 16 заданий; №1–12 — краткий ответ, №13 (13.1/13.2), 14, 15, 16 — файл, проверяют эксперты
  ioge: { subj: "inf", name: "ОГЭ информатика", short: "ОГЭ", nums: 16, part1: (n) => n <= 12, idp: "IO", grade: 9 },
};
export const EXAM_IDS = Object.keys(EXAMS);
// v137: три отдельных кабинета — у связи «репетитор–ученик», доски, ДЗ и записей журнала свой предмет
export const SUBJ_IDS = Object.keys(SUBJECTS);
export const isSubj = (s) => Object.hasOwn(SUBJECTS, String(s));
/** Проверенный ключ предмета (по умолчанию — математика: так жили все данные до v137) */
export const subjId = (s, dflt = "math") => (isSubj(s) ? String(s) : dflt);
/** «math,rus» или ["rus","math"] → ["math","rus"] (порядок как в SUBJECTS, без повторов); пусто или мусор → ["math"] */
export const subjList = (s) => { const set = new Set((Array.isArray(s) ? s : String(s ?? "").split(",")).map((x) => String(x).trim())); const a = SUBJ_IDS.filter((k) => set.has(k)); return a.length ? a : ["math"]; };
export const subjStr = (s) => subjList(s).join(",");
export const isExam = (x) => Object.hasOwn(EXAMS, String(x));
/** Проверенный ключ экзамена (по умолчанию — ЕГЭ профиль) */
export const examId = (x, dflt = "ege") => (isExam(x) ? String(x) : dflt);
export const subjOf = (exam) => (EXAMS[exam] || EXAMS.ege).subj;
export const examsOf = (subj) => EXAM_IDS.filter((k) => EXAMS[k].subj === subj);
export const EXAM_RU = (exam) => (EXAMS[exam] || EXAMS.ege).short;
export const EXAM_NAME = (exam) => (EXAMS[exam] || EXAMS.ege).name;
/** Номер с кратким ответом (проверяется автоматически) */
export const PART1 = (exam, n) => (EXAMS[exam] || EXAMS.ege).part1(+n);
export const maxNum = (exam) => (EXAMS[exam] || EXAMS.ege).nums;
/** Код задания → экзамен: E01-0001 → ege, O06-F1.0 → oge, B12-F3.1 → base, RE04-0001 → rege, RO02-0001 → roge, IE05-0001 → iege, IO05-0001 → ioge */
export const examOfId = (id) => { const s = String(id || "").toUpperCase(); return s.startsWith("IO") ? "ioge" : s.startsWith("IE") ? "iege" : s.startsWith("RE") ? "rege" : s.startsWith("RO") ? "roge" : s[0] === "O" ? "oge" : s[0] === "B" ? "base" : "ege"; };
/** Регулярное выражение кода задания любого экзамена */
export const ID_RX = /^(E|O|B|RE|RO|IE|IO)\d\d-(\d{4}|F\d{1,3}\.\d{1,3})$/i;

// ---------- сравнение ответов по русскому языку ----------
/** Нормализация ответа по русскому: регистр, ё→е, пробелы, знаки, «Ответ:» */
export const normRus = (s) => String(s || "").toLowerCase().replace(/ответ\s*:?/g, "").replace(/ё/g, "е").replace(/[\s.,;:!?«»"'()\-–—]/g, "");
/**
 * true — ответ ученика по русскому языку засчитывается.
 * Последовательность цифр (выбор нескольких вариантов) — в любом порядке, если ordered не задан.
 * Несколько слов без пробелов (например, «потомучто») сравниваются как есть; «1 или 2» в ключе — любой из вариантов.
 */
export function sameRus(mine, right, { ordered = false } = {}) {
  const R = String(right || "");
  if (/\sили\s/.test(R)) return R.split(/\s+или\s+/).some((r) => sameRus(mine, r, { ordered }));
  const a = normRus(mine), b = normRus(right); if (!a || !b) return false; if (a === b) return true;
  if (/^\d+$/.test(a) && /^\d+$/.test(b) && !ordered) return a.split("").sort().join("") === b.split("").sort().join("");
  return false;
}

// ---------- v129: сравнение ответов по информатике ----------
/** Нормализация: регистр, «Ответ:», запятые и точки с запятой как разделители, десятичная запятая → точка */
export const normInf = (s) => String(s || "").toLowerCase().replace(/ответ\s*:?/g, "").replace(/ё/g, "е").replace(/[;|]/g, " ").replace(/(\d),(\d)/g, "$1.$2").replace(/,/g, " ").replace(/\s+/g, " ").trim();
// ---------- v152: точное сравнение чисел в ответах ----------
// Раньше числа сравнивались с допуском (1e-6 от величины), и засчитывались неверные ответы: «17,18751» при ключе
// «17,1875», «3000001» при «3000000»; длинные целые (больше 15–16 цифр) теряли точность. Теперь — как десятичные строки.
/** Каноническая запись десятичного числа: «007,50» → «7.5», «-0» → «0»; не число — null */
export function canonNum(t) {
  const m = String(t ?? "").trim().replace(",", ".").match(/^([+-]?)(\d*)(?:\.(\d*))?$/); if (!m || (!m[2] && !m[3])) return null;
  const i = m[2].replace(/^0+(?=\d)/, "") || "0", f = (m[3] || "").replace(/0+$/, "");
  return (m[1] === "-" && (i !== "0" || f) ? "-" : "") + i + (f ? "." + f : "");
}
/** true — два числа равны точно (как десятичные дроби); запись вроде «1e-7» — по точному значению */
export function numEq(a, b) {
  const x = canonNum(a), y = canonNum(b); if (x !== null && y !== null) return x === y;
  const na = Number(a), nb = Number(b); return String(a).trim() !== "" && String(b).trim() !== "" && Number.isFinite(na) && Number.isFinite(nb) && na === nb;
}
/** Часть ответа по информатике: двоичный код или запись с ведущими нулями («00», «0110») сравнивается как текст */
export function infTokEq(t, k) { if (t === k) return true; if (/^-?0\d/.test(k) || /^-?0\d/.test(t)) return false; return numEq(t, k); }
/** true — ответ засчитывается: совпадают все части по порядку (числа — как числа), «A или B» — любой */
export function sameInf(mine, right) {
  const R = String(right || ""); if (/\sили\s/.test(R)) return R.split(/\s+или\s+/).some((r) => sameInf(mine, r));
  const b = normInf(right).split(" ").filter(Boolean);
  const eq = (a) => a.length > 0 && a.length === b.length && a.every((t, i) => infTokEq(t, b[i]));
  // запятая между цифрами — либо десятичная («3,5»), либо разделитель («12,34» при двух числах в ответе)
  return eq(normInf(mine).split(" ").filter(Boolean)) || eq(normInf(String(mine || "").replace(/,/g, " ")).split(" ").filter(Boolean));
}
