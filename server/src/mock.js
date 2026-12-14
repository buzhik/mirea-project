// v63. Пробный ЕГЭ «как настоящий»: КИМ из 19 заданий банка (утверждённая структура ФИПИ 2027 = 2026), бланк ответов № 1 с клеточками
// и полями «Замена ошибочных ответов», бланк ответов № 2, таймер 3 ч 55 мин, который идёт на сервере
// (закрыл вкладку — время всё равно идёт, как на экзамене), автопроверка первой части и самопроверка второй по критериям.
// v130: кроме математики (ege) — ЕГЭ по русскому (rege: 27 заданий, сочинение, 3 ч 30 мин) и по информатике (iege, КЕГЭ:
// 27 заданий с кратким ответом, 3 ч 55 мин). Настройки каждого экзамена — в MOCK_EXAMS ниже; математика не изменилась.
import crypto from "node:crypto";
import { db, now } from "./db.js";
import { tierOf, isAdmin, usageOf, addUsage } from "./plans.js";
import { bankById, bankPick, bankAll } from "./bank/index.js";
import { fileLinks } from "./inf-file-route.js";
import { sameAnswer } from "./hw.js";
import { normRus, normInf, infTokEq } from "./exams.js";
import { ESSAY as ESSAY_CRIT, essaySet, RUS_OGE_YEAR } from "./essay-criteria.js";
import { reviewFromMock } from "./review.js"; // v146: ошибки пробника — в «Работу над ошибками»
import { LEGACY_SPEC, LEGACY_SHORT, LEGACY_SCALE, OLD2NEW, GONE, newNum } from "./bank/fipi19.js"; // v149: пробники старого формата (20 заданий)

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });

db.exec(`CREATE TABLE IF NOT EXISTS mocks(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam TEXT NOT NULL DEFAULT 'ege',
  kim TEXT NOT NULL,
  tasks TEXT NOT NULL,
  b1 TEXT NOT NULL DEFAULT '{}',
  repl TEXT NOT NULL DEFAULT '[]',
  b2 TEXT NOT NULL DEFAULT '["",""]',
  self TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  started_at INTEGER NOT NULL DEFAULT 0,
  finished_at INTEGER NOT NULL DEFAULT 0,
  p1 INTEGER NOT NULL DEFAULT 0,
  res TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS mocks_user ON mocks(user_id, created_at);`);

export const DURATION = 235 * 60e3; // 3 часа 55 минут
const GRACE = 90e3; // запас на сеть: сохранение, отправленное в последние секунды, всё равно примем
export const FREE_MOCKS = 2; // на бесплатном тарифе — 2 пробника в месяц
// v149: утверждённая ФИПИ структура КИМ 2027 (опубликована 13.11.2026, совпадает с 2026 годом): 19 заданий.
// №1–12 — краткий ответ (по 1 баллу); №13 уравнение (2), №14 стереометрия (3), №15 неравенство (2), №16 экономическая задача (2),
// №17 планиметрия (3), №18 параметр (4), №19 числа и их свойства (4). Всего 12 + 20 = 32 первичных балла.
export const SPEC = [[1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1], [10, 1], [11, 1], [12, 1], [13, 2], [14, 3], [15, 2], [16, 2], [17, 3], [18, 4], [19, 4]];
export const SHORT = 12, MAXP = SPEC.reduce((s, x) => s + x[1], 0); // 32
// Шкала перевода первичных баллов в тестовые — ЕГЭ по профильной математике 2026 года (рекомендации Рособрнадзора;
// таблица по t-j.ru/guide/shkala-ege/). Индекс — первичный балл 0…32. Шкалу 2027 года Рособрнадзор публикует ближе к экзамену.
export const SCALE = [0, 6, 11, 17, 22, 27, 34, 40, 46, 52, 58, 64, 70, 72, 74, 76, 78, 80, 82, 84, 86, 88, 90, 92, 94, 95, 96, 97, 98, 99, 100, 100, 100];
export const testScore = (p) => SCALE[Math.max(0, Math.min(MAXP, Math.round(p)))];
// Критерии оценивания второй части (по образцу критериев ФИПИ, в нашей формулировке)
export const CRIT = {
  13: [[2, "Обоснованно получены верные ответы в обоих пунктах"], [1, "Обоснованно получен верный ответ в пункте а) ИЛИ получены неверные ответы из-за вычислительной ошибки, но есть верная последовательность всех шагов решения обоих пунктов"], [0, "Решение не соответствует ни одному из критериев выше"]],
  14: [[3, "Есть верное доказательство пункта а) и обоснованно получен верный ответ в пункте б)"], [2, "Обоснованно получен верный ответ в пункте б) ИЛИ есть верное доказательство пункта а), а в обоснованном решении пункта б) ответ неверный из-за арифметической ошибки"], [1, "Есть верное доказательство пункта а) ИЛИ в обоснованном решении пункта б) ответ неверный из-за арифметической ошибки ИЛИ верный ответ в пункте б) получен с опорой на утверждение а), а пункт а) не выполнен"], [0, "Решение не соответствует ни одному из критериев выше"]],
  15: [[2, "Обоснованно получен верный ответ"], [1, "Ответ отличается от верного только включением или исключением граничных точек ИЛИ ответ неверный из-за вычислительной ошибки, но все шаги решения верные"], [0, "Решение не соответствует ни одному из критериев выше"]],
  16: [[2, "Обоснованно получен верный ответ"], [1, "Верно построена математическая модель"], [0, "Решение не соответствует ни одному из критериев выше"]],
  17: [[3, "Есть верное доказательство пункта а) и обоснованно получен верный ответ в пункте б)"], [2, "Обоснованно получен верный ответ в пункте б) ИЛИ есть верное доказательство пункта а), а в обоснованном решении пункта б) ответ неверный из-за арифметической ошибки"], [1, "Есть верное доказательство пункта а) ИЛИ в обоснованном решении пункта б) ответ неверный из-за арифметической ошибки ИЛИ верный ответ в пункте б) получен с опорой на утверждение а), а пункт а) не выполнен"], [0, "Решение не соответствует ни одному из критериев выше"]],
  18: [[4, "Обоснованно получен верный ответ"], [3, "С помощью верного рассуждения получено множество значений параметра, отличающееся от искомого конечным числом точек"], [2, "С помощью верного рассуждения получены все граничные точки искомого множества ИЛИ ответ неверный из-за вычислительной ошибки при верных шагах решения"], [1, "Задача верно сведена к исследованию (графически или аналитически), получена хотя бы одна граничная точка"], [0, "Решение не соответствует ни одному из критериев выше"]],
  19: [[4, "Верно получены все результаты: а), б), оценка в в) и пример, показывающий, что оценка точная"], [3, "Верно получены три из этих результатов"], [2, "Верно получены два результата"], [1, "Верно получен один результат"], [0, "Решение не соответствует ни одному из критериев выше"]],
};
// v149: критерии пробников старого формата (проект 2027, 20 заданий) — такие пробники остаются в истории как были
export const LEGACY_CRIT = {
  14: [[2, "Обоснованно получены верные ответы в обоих пунктах"], [1, "Обоснованно получен верный ответ в пункте а) ИЛИ получены неверные ответы из-за вычислительной ошибки, но есть верная последовательность всех шагов решения обоих пунктов"], [0, "Решение не соответствует ни одному из критериев выше"]],
  15: [[3, "Есть верное доказательство пункта а) и обоснованно получен верный ответ в пункте б)"], [2, "Обоснованно получен верный ответ в пункте б) ИЛИ есть верное доказательство пункта а), а в обоснованном решении пункта б) ответ неверный из-за арифметической ошибки"], [1, "Есть верное доказательство пункта а) ИЛИ в обоснованном решении пункта б) ответ неверный из-за арифметической ошибки ИЛИ верный ответ в пункте б) получен с опорой на утверждение а), а пункт а) не выполнен"], [0, "Решение не соответствует ни одному из критериев выше"]],
  16: [[2, "Обоснованно получен верный ответ"], [1, "Ответ отличается от верного только включением или исключением граничных точек ИЛИ ответ неверный из-за вычислительной ошибки, но все шаги решения верные"], [0, "Решение не соответствует ни одному из критериев выше"]],
  17: [[2, "Верно построена математическая модель и обоснованно получен верный ответ"], [1, "Верно построена математическая модель, но ответ неверный из-за вычислительной ошибки (или решение не доведено до конца)"], [0, "Решение не соответствует ни одному из критериев выше"]],
  18: [[3, "Есть верное доказательство пункта а) и обоснованно получен верный ответ в пункте б)"], [2, "Обоснованно получен верный ответ в пункте б) ИЛИ есть верное доказательство пункта а), а в обоснованном решении пункта б) ответ неверный из-за арифметической ошибки"], [1, "Есть верное доказательство пункта а) ИЛИ в обоснованном решении пункта б) ответ неверный из-за арифметической ошибки ИЛИ верный ответ в пункте б) получен с опорой на утверждение а), а пункт а) не выполнен"], [0, "Решение не соответствует ни одному из критериев выше"]],
  19: [[4, "Обоснованно получен верный ответ"], [3, "С помощью верного рассуждения получено множество значений параметра, отличающееся от искомого конечным числом точек"], [2, "С помощью верного рассуждения получены все граничные точки искомого множества ИЛИ ответ неверный из-за вычислительной ошибки при верных шагах решения"], [1, "Задача верно сведена к исследованию (графически или аналитически), получена хотя бы одна граничная точка"], [0, "Решение не соответствует ни одному из критериев выше"]],
  20: [[4, "Верно получены все результаты: а), б), оценка в в) и пример, показывающий, что оценка точная"], [3, "Верно получены три из этих результатов"], [2, "Верно получены два результата"], [1, "Верно получен один результат"], [0, "Решение не соответствует ни одному из критериев выше"]],
};

// ---------- v130: ЕГЭ по русскому языку (rege) ----------
// Спецификация ФИПИ 2026: 27 заданий; №1–26 — краткий ответ (по 1 баллу, №8 и №22 — до 2 баллов), №27 — сочинение (до 22 баллов).
// Всего 28 + 22 = 50 первичных баллов, 210 минут.
// №8 и №22 (последовательность цифр по позициям): 2 балла — всё верно; 1 балл — неверны одна или две позиции; иначе 0
// (t-j.ru/8-ege-rus/ и t-j.ru/22-ege-rus/ по критериям ФИПИ; ответ другой длины — 0).
export const RUS_SPEC = Array.from({ length: 27 }, (_, i) => [i + 1, i + 1 === 8 || i + 1 === 22 ? 2 : i + 1 === 27 ? 22 : 1]);
// Шкала перевода первичных баллов в тестовые, ЕГЭ по русскому языку 2026 (рекомендации Рособрнадзора/ФИПИ;
// таблица сверена по двум источникам: synergy.ru/edu/poleznaya_informacziya/raspredelenie_ballov_ege_po_russkomu_yazyiku
// и t-j.ru/perevod-ballov-ege-russkii/). Индекс — первичный балл 0…50.
export const RUS_SCALE = [0, 3, 5, 8, 10, 12, 15, 17, 20, 22, 24, 27, 29, 32, 34, 36, 37, 39, 40, 42, 43, 45, 46, 48, 49, 51, 52, 54, 55, 57, 58, 60, 61, 63, 64, 66, 67, 69, 70, 72, 73, 75, 78, 81, 83, 86, 89, 91, 94, 97, 100];
// Критерии оценивания сочинения (№27) по материалам ФИПИ 2026, в нашей формулировке. Всего 22 балла.
// Своя копия, чтобы не зависеть от server/src/essay-criteria.js (его делает отдельная задача) — при слиянии можно объединить.
const LV4 = (gen) => [[3, `Нет ${gen}`], [2, `Не более двух ${gen}`], [1, `Три-четыре ${gen.replace(/([иы])х ошибок$/, "$1е ошибки")}`], [0, `Пять и более ${gen}`]];
export const ESSAY = [
  { k: "К1", name: "Позиция автора", max: 1, levels: [[1, "Верно сформулирована позиция автора исходного текста по одной из проблем"], [0, "Позиция автора не сформулирована или сформулирована неверно (тогда К2 и К3 — 0 баллов)"]] },
  { k: "К2", name: "Комментарий к позиции автора", max: 3, levels: [[3, "Два примера-иллюстрации из текста, пояснение к каждому, указана и проанализирована смысловая связь между ними"], [2, "Два примера с пояснениями, но связь между ними не указана или не проанализирована"], [1, "Один пример-иллюстрация с пояснением"], [0, "Примеров с пояснениями нет, они не связаны с позицией автора или текст просто пересказан"]] },
  { k: "К3", name: "Собственное отношение к позиции автора", max: 2, levels: [[2, "Отношение к позиции автора выражено и обосновано примером-аргументом (из жизни, литературы, истории) с пояснением"], [1, "Отношение выражено, но пример-аргумент не приведён, не пояснён или не подтверждает мысль"], [0, "Отношение к позиции автора не выражено"]] },
  { k: "К4", name: "Фактическая точность речи", max: 1, levels: [[1, "Фактических ошибок нет"], [0, "Есть фактические ошибки (имена, даты, содержание произведений)"]] },
  { k: "К5", name: "Логичность речи", max: 2, levels: [[2, "Логических ошибок и нарушений абзацного членения нет"], [1, "Не более двух логических ошибок и/или одно нарушение абзацного членения"], [0, "Три и более логические ошибки или два и более нарушения абзацного членения"]] },
  { k: "К6", name: "Этические нормы", max: 1, levels: [[1, "Этические нормы соблюдены"], [0, "Есть грубость, оскорбления, речевая агрессия"]] },
  { k: "К7", name: "Орфография", max: 3, levels: LV4("орфографических ошибок") },
  { k: "К8", name: "Пунктуация", max: 3, levels: LV4("пунктуационных ошибок") },
  { k: "К9", name: "Грамматика", max: 3, levels: LV4("грамматических ошибок") },
  { k: "К10", name: "Речевые нормы", max: 3, levels: LV4("речевых ошибок") },
];
/** баллы за сочинение по критериям: { К1: 1, К2: 3, … }; К1 = 0 обнуляет К2 и К3 (правило ФИПИ) */
export function essayPoints(v) {
  if (!v || typeof v !== "object") return 0; let s = 0;
  for (const c of ESSAY) { let p = Math.max(0, Math.min(c.max, +v[c.k] || 0)); if ((c.k === "К2" || c.k === "К3") && v["К1"] !== undefined && !(+v["К1"] > 0)) p = 0; s += p; }
  return s;
}

// ---------- v130: ЕГЭ по информатике (iege, КЕГЭ) ----------
// Спецификация ФИПИ 2026: 27 заданий с кратким ответом на компьютере; №1–25 — по 1 баллу, №26 и №27 — до 2 баллов
// (ответ — два числа в одной строке; 1 балл за одно верное или за перестановку — см. INF_TWO_PARTIAL). Всего 29 первичных баллов, 235 минут.
export const INF_SPEC = Array.from({ length: 27 }, (_, i) => [i + 1, i + 1 >= 26 ? 2 : 1]);
// Шкала перевода ЕГЭ по информатике 2026 (рекомендации Рособрнадзора; таблица по t-j.ru/perevod-ege-it/). Индекс — первичный балл 0…29.
export const INF_SCALE = [0, 7, 14, 20, 27, 34, 40, 43, 46, 48, 51, 54, 56, 59, 62, 64, 67, 70, 72, 75, 78, 80, 83, 85, 88, 90, 93, 95, 98, 100];

// ---------- v135: ОГЭ по русскому языку (roge) ----------
// Структура КИМ ОГЭ-2026 (ФИПИ): 13 заданий, 3 ч 55 мин (235 минут).
//   №1 — сжатое изложение: ИК1–ИК3 по 2 балла (6); №2–12 — краткий ответ по 1 баллу (11);
//   №13 — сочинение-рассуждение 13.1/13.2/13.3: СК1–СК4 (7); грамотность ГК1–ГК4 по 3 балла и ФК1 — 1 балл (13)
//   ставятся по изложению и сочинению вместе — в пробнике они в самопроверке №13. Всего 6 + 11 + 7 + 13 = 37.
// Шкала перевода в отметку — письмо Рособрнадзора от 25.02.2026 № 02-20 (doc.fipi.ru/oge/normativno-pravovye-dokumenty/02-20_25.02.2026.pdf;
// текст письма: rulaws.ru/acts/Pismo-Rosobrnadzora-ot-25.02.2026-N-02-20/): «2» — 0–14, «3» — 15–25,
// «4» — 26–32, из них не менее 6 баллов за грамотность (ГК1–ГК4), иначе «3»; «5» — 33–37, из них не менее 9 баллов
// за грамотность (ГК1–ГК4), иначе «4». Разбивка по критериям — rg.ru/post/izlozhenie-oge-po-russkomu-iazyku-kak-napisat-na-maksimum-9-j-klass.html.
// v146: формат по году критериев (RUS_OGE_YEAR, essay-criteria.js). 2027 (проект ФИПИ от 26.08.2026): сочинение — 8 баллов
// (СК2 «примеры и пояснения» — 4), №13 вместе с грамотностью — 21, всего 38. Шкалы 2027 года ещё нет (её дают письмом
// Рособрнадзора к экзамену) — пороги отметок пока как в 2026 году: «3» с 15, «4» с 26, «5» с 33 (условия о грамотности те же).
export const rogeSpecFor = (year) => { const S = essaySet("roge", year); return [[1, 6], ...Array.from({ length: 11 }, (_, i) => [i + 2, 1]), [13, S.max + S.jointMax]]; };
export const ROGE_YEAR = RUS_OGE_YEAR;
export const ROGE_SPEC = rogeSpecFor(ROGE_YEAR);
// v154: шкала по ГОДУ экзамена, а не одна на все. 2026 — письмо Рособрнадзора от 25.02.2026 № 02-20, прил. 1, табл. 2
// (проверено по doc.fipi.ru/oge/normativno-pravovye-dokumenty/02-20_25.02.2026.pdf: «3» 15–25, «4» 26–32, «5» 33–37; ГК ≥ 6 и ≥ 9).
// 2027 — максимум 38 (СК2 до 4, сочинение до 8); шкалы отметок на 2027 год в открытых источниках нет.
// TODO(verify-source): до письма Рособрнадзора по 2027 году пороги отметок взяты как в 2026 (доля максимума не пересчитывается).
export const ROGE_SCALES = {
  2026: { max: 37, marks: [[0, 2], [15, 3], [26, 4], [33, 5]], gk: { 4: 6, 5: 9 } },
  2027: { max: 38, marks: [[0, 2], [15, 3], [26, 4], [33, 5]], gk: { 4: 6, 5: 9 }, provisional: true },
};
export const rogeScale = (year) => ROGE_SCALES[year] || ROGE_SCALES[ROGE_YEAR];
export const ROGE_MARKS = rogeScale(ROGE_YEAR).marks; // [с какого первичного балла, отметка]
export const ROGE_GK = rogeScale(ROGE_YEAR).gk; // минимум баллов за грамотность ГК1–ГК4 для отметки
/** Отметка ОГЭ по русскому: первичный балл и сумма ГК1–ГК4 (gk = null — только по первичному баллу); year — год экзамена */
export function rogeMark(primary, gk = null, year = ROGE_YEAR) {
  const X = rogeScale(year);
  let m = 2; for (const [from, mk] of X.marks) if (primary >= from) m = mk;
  if (gk !== null && gk !== undefined) { if (m === 5 && gk < X.gk[5]) m = 4; if (m === 4 && gk < X.gk[4]) m = 3; }
  return m;
}
const lv = (arr) => arr.map((s) => { const m = String(s).match(/^(\d+)\s*—\s*(.*)$/); return m ? [+m[1], m[2]] : [0, String(s)]; });
export const ROGE_IK = [
  { k: "ИК1", name: "Содержание изложения", max: 2, levels: [[2, "Переданы все основные микротемы (обычно их три), ничего не пропущено и не добавлено"], [1, "Пропущена или искажена одна микротема"], [0, "Пропущены или искажены две микротемы и больше"]] },
  { k: "ИК2", name: "Сжатие исходного текста", max: 2, levels: [[2, "Приёмы сжатия (исключение, обобщение, упрощение) применены во всех микротемах"], [1, "Приёмы сжатия применены не во всех микротемах"], [0, "Приёмы сжатия не применены — текст пересказан подробно"]] },
  { k: "ИК3", name: "Смысловая цельность, связность, последовательность", max: 2, levels: [[2, "Логических ошибок нет, абзацное членение верное"], [1, "Одна логическая ошибка и/или одно нарушение абзацного членения"], [0, "Две логические ошибки и больше или два нарушения абзацного членения"]] },
];
// сочинение и грамотность — из общего файла критериев (essay-criteria.js), в формате пробника
export const rogeSkFor = (year) => essaySet("roge", year).crit.map((c) => ({ k: c.code, name: c.name, max: c.max, levels: lv(c.levels), ...(c.joint ? { group: "Грамотность — за изложение и сочинение вместе" } : {}) }));
export const ROGE_SK = rogeSkFor(ROGE_YEAR);
export const ROGE_GK_KEYS = ["ГК1", "ГК2", "ГК3", "ГК4"];

/** Настройки пробника по экзаменам. short — последний номер с автопроверкой; two — номера с двумя числами в ответе (iege);
 *  pos2 — номера «последовательность по позициям» с частичным баллом (rege); repl — есть ли поля замены на бланке № 1;
 *  essay — номер сочинения (самопроверка по критериям К1–К10); marks — пороги на шкале результата. */
export const MOCK_EXAMS = {
  ege: { title: "Математика. Профильный уровень", spec: SPEC, short: SHORT, duration: DURATION, scale: SCALE, crit: CRIT, repl: true, marks: [[27, "аттестат"], [40, "вуз"]] },
  // v149: пробники, начатые до перехода на 19 заданий (проект 2027: 20 заданий, 33 балла). Новые так не создаются; клиенту отдаются как ege с legacy: true
  ege20: { title: "Математика. Профильный уровень", spec: LEGACY_SPEC, short: LEGACY_SHORT, duration: DURATION, scale: LEGACY_SCALE, crit: LEGACY_CRIT, repl: true, marks: [[27, "аттестат"], [40, "вуз"]], legacy: true },
  rege: { title: "Русский язык", spec: RUS_SPEC, short: 26, duration: 210 * 60e3, scale: RUS_SCALE, crit: { 27: { multi: ESSAY } }, repl: true, pos2: [8, 22], essay: 27, marks: [[24, "аттестат"], [36, "вуз"]] },
  iege: { title: "Информатика (КЕГЭ)", spec: INF_SPEC, short: 27, duration: 235 * 60e3, scale: INF_SCALE, crit: {}, repl: false, two: [26, 27], four: [], // v152.3: КЕГЭ-2027 — №27 из одного файла, ответ два числа (раньше four: [27] — по два числа для файлов А и Б)
    marks: [[40, "минимум"], [46, "вузы"]] },
  // v135: auto — номера с автопроверкой (у ОГЭ это №2–12: №1 — изложение, №13 — сочинение); multi — самопроверка по критериям;
  // grade — результат — отметка «2»–«5», а не тестовый балл
  roge: { title: "Русский язык. ОГЭ", year: ROGE_YEAR, spec: ROGE_SPEC, short: 12, auto: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], duration: 235 * 60e3, scale: null, grade: true,
    crit: { 1: { multi: ROGE_IK }, 13: { multi: ROGE_SK } }, repl: true, essay: 13, izl: 1, marks: ROGE_MARKS.slice(1).map(([p, m]) => [p, "«" + m + "»"]) },
};
// v154: ключ «oge» в данных (14 пробников за 90 дней в боевой выгрузке: у 2 из них exam='oge'): создать его нынешний код не может (/api/mock/new
// отвечает 400 — oge нет в MOCK_IDS), записи остались от прежних версий, когда exam принимался без проверки. Раньше такие строки молча
// читались как «ege». Теперь это явный устаревший формат: настройки как у ege (структура вариантов та же), legacy: true — не создаётся заново,
// не попадает в сводки и прогноз; записи не переписываются и не удаляются.
MOCK_EXAMS.oge = { ...MOCK_EXAMS.ege, title: "Пробник (устаревший ключ oge)", legacy: true, legacyKey: true };
MOCK_EXAMS.rege.multi = { 27: ESSAY };
MOCK_EXAMS.roge.multi = { 1: ROGE_IK, 13: ROGE_SK };
for (const X of Object.values(MOCK_EXAMS)) X.max = X.spec.reduce((s, x) => s + x[1], 0);
export const MOCK_IDS = Object.keys(MOCK_EXAMS).filter((k) => !MOCK_EXAMS[k].legacy);
/** экзамен пробника для клиента: старый формат математики — тоже «ege» (с пометкой legacy) */
const pubExam = (e) => (e === "ege20" ? "ege" : e);
const cfg = (exam) => MOCK_EXAMS[exam] || MOCK_EXAMS.ege;
/** номер проверяется автоматически (краткий ответ) */
export const isAuto = (X, n) => (X.auto ? X.auto.includes(+n) : +n <= X.short);
/** тестовый балл (ЕГЭ) или отметка (ОГЭ по русскому — здесь без условия о грамотности) */
export const testScoreOf = (exam, p) => { const X = cfg(exam), q = Math.max(0, Math.min(X.max, Math.round(p))); return X.grade ? rogeMark(q) : X.scale[q]; };

const J = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
const isNum = (a) => /^-?\d+(\.\d+)?$/.test(String(a || "").replace(/\$/g, "").replace(/\\[,; ]/g, "").replace(/[−–]/g, "-").replace(/\s/g, "").replace(/,/g, ".").replace(/\.$/, ""));
/** что было в прошлых пробниках — чтобы новый вариант не повторял задания */
function usedIds(uid) { const s = new Set(); for (const r of db.prepare("SELECT tasks FROM mocks WHERE user_id=? ORDER BY created_at DESC LIMIT 30").all(uid)) for (const t of J(r.tasks, [])) s.add(t.id); return s; }

const NCELL = 17;
/** ответ из банка помещается в клеточки бланка (хотя бы один из вариантов «A или B») */
function fits(exam, n, ans) {
  const alts = String(ans || "").split(/\s+или\s+/);
  if (exam === "rege" || exam === "roge") return alts.some((a) => { const v = a.replace(/[\s\-–—.,]/g, ""); return v.length > 0 && v.length <= NCELL; });
  if (exam === "iege") return alts.some((a) => { const parts = normInf(a).split(" ").filter(Boolean); return parts.length > 0 && (cfg("iege").two.includes(n) ? parts.length <= ((cfg("iege").four || []).includes(n) ? 4 : 2) && parts.every((x) => x.length <= NCELL) : parts.join(" ").length <= (INF_LONG.includes(+n) ? 200 : NCELL)); });
  return true;
}

// --- русский: №1–3 и №22–27 одного варианта — по одному исходному тексту ---
/** Разбор условия: вступление («Прочитайте текст…»), исходный текст с нумерованными предложениями и сам вопрос */
/** ОГЭ: исходный текст — строка из предложений (1)…(N) без пустых строк вокруг: «Прочитайте текст.\n(1)…(15)…\nВопрос» */
export function splitSourceLines(text) {
  const L = String(text || "").split("\n"); const i = L.findIndex((x) => /^\s*\(1\)/.test(x)); if (i < 0) return null;
  let j = i; while (j < L.length && /^\s*\(\d+\)/.test(L[j])) j++;
  return { intro: L.slice(0, i).join("\n").trim(), src: L.slice(i, j).join("\n").trim(), q: L.slice(j).join("\n").trim() };
}
export const splitFor = (exam) => (exam === "roge" ? splitSourceLines : splitSource);
export function splitSource(text) {
  const P = String(text || "").split(/\n\s*\n/); const i = P.findIndex((x) => /^\s*\(1\)/.test(x)); if (i < 0) return null;
  let j = i; while (j < P.length && /^\s*\(\d+\)/.test(P[j])) j++;
  return { intro: P.slice(0, i).join("\n\n").trim(), src: P.slice(i, j).join("\n\n").trim(), q: P.slice(j).join("\n\n").trim() };
}
const sentKey = (s) => String(s).toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]/g, "").slice(0, 80);
/** Ключи текста: предложения (1)–(3) без пропуска <…> — по ним задания одного текста узнают друг друга */
function textKeys(text, split = splitSource) {
  const sp = split(text); if (!sp) return [];
  const out = [];
  for (const m of sp.src.matchAll(/\((\d+)\)([^]*?)(?=\(\d+\)|$)/g)) { const k = +m[1]; if (k > 3) break; if (/<[^>]*>/.test(m[2])) continue; const v = sentKey(m[2]); if (v.length >= 8) out.push(k + ":" + v); }
  return out;
}
export const RUS_TEXT_NUMS = [1, 2, 3, 22, 23, 24, 25, 26, 27];
// v135: ОГЭ — №10–12 и сочинение №13 по одному тексту
export const ROGE_TEXT_NUMS = [10, 11, 12, 13];
const RUS_SETS = {};
/** Наборы заданий по текстам: [{ id: "t0", by: { 1: [items], 2: […], … } }] — объединяем задания с общими предложениями.
 *  exam: "rege" (по умолчанию: №1–3 и №22–27) или "roge" (№10–13, id наборов «o0», «o1»…) */
export function rusTextSets(exam = "rege") {
  if (RUS_SETS[exam]) return RUS_SETS[exam];
  const nums = exam === "roge" ? ROGE_TEXT_NUMS : RUS_TEXT_NUMS, split = splitFor(exam);
  const items = nums.flatMap((n) => bankAll(exam, n)), par = items.map((_, i) => i);
  const find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  const seen = new Map(); items.forEach((it, i) => { for (const k of textKeys(it.text, split)) { if (seen.has(k)) par[find(i)] = find(seen.get(k)); else seen.set(k, i); } });
  const G = new Map(); items.forEach((it, i) => { const r = find(i); if (!G.has(r)) G.set(r, {}); const by = G.get(r); (by[it.n] = by[it.n] || []).push(it); });
  RUS_SETS[exam] = [...G.values()].map((by, i) => ({ id: (exam === "roge" ? "o" : "t") + i, by }));
  return RUS_SETS[exam];
}
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
/** Набор, где есть все номера nums; по возможности — с заданиями, которых ученик ещё не решал */
function pickSet(nums, used, ok, exam = "rege") {
  const full = rusTextSets(exam).filter((s) => nums.every((n) => (s.by[n] || []).some(ok)));
  if (!full.length) return null;
  const fresh = full.filter((s) => nums.every((n) => (s.by[n] || []).some((x) => ok(x) && !used.has(x.id))));
  return rnd(fresh.length ? fresh : full);
}

function pickVariant(uid, exam = "ege") {
  const used = usedIds(uid), out = [];
  if (exam === "ege") {
    for (const [n] of SPEC) {
      let it = null;
      for (let k = 0; k < 30 && !it; k++) { const c = bankPick("ege", n, 1, used)[0]; if (c && (n > SHORT || isNum(c.answer))) it = c; }
      if (!it) throw Err(500, "bank_empty", "В банке не хватает заданий для варианта");
      used.add(it.id); out.push({ n, id: it.id });
    }
    return out;
  }
  const X = cfg(exam), okIt = (x) => !isAuto(X, x.n) || fits(exam, x.n, x.answer), fixed = {};
  const take = (n, list, g) => { const L = list.filter(okIt); if (!L.length) return; const f = L.filter((x) => !used.has(x.id)); const it = rnd(f.length ? f : L); used.add(it.id); fixed[n] = { n, id: it.id, ...(g ? { g } : {}) }; };
  if (exam === "rege") {
    const s1 = pickSet([1, 2, 3], used, okIt); if (s1) for (const n of [1, 2, 3]) take(n, s1.by[n], s1.id);
    const s2 = pickSet([22, 23, 24, 25, 26], used, okIt);
    if (s2) { for (const n of [22, 23, 24, 25, 26]) take(n, s2.by[n], s2.id); if ((s2.by[27] || []).length) take(27, s2.by[27], s2.id); } // сочинение — по тому же тексту, если оно есть в банке
  }
  if (exam === "roge") { // №10–12 — всегда по одному тексту; сочинение №13 — по нему же (сначала ищем наборы, где оно есть)
    const s = pickSet([10, 11, 12, 13], used, okIt, "roge") || pickSet([10, 11, 12], used, okIt, "roge");
    if (s) { for (const n of [10, 11, 12]) take(n, s.by[n], s.id); if ((s.by[13] || []).length) take(13, s.by[13], s.id); }
  }
  for (const [n] of X.spec) {
    if (!fixed[n]) take(n, bankAll(exam, n));
    if (!fixed[n]) throw Err(500, "bank_empty", `В банке не хватает заданий для варианта (№${n})`);
    out.push(fixed[n]);
  }
  return out;
}
const taskPub = (t, fin, exam, mid) => {
  const it = bankById(t.id) || {}; const o = { n: t.n, text: it.text || "", fig: it.fig || null };
  if (it.files && mid) o.files = fileLinks(it, { id: mid, n: t.n }); // v139: файлы КЕГЭ — по адресу пробника (код задания не раскрываем)
  if (exam === "rege" || exam === "roge") { const sp = splitFor(exam)(o.text); if (sp) { o.src = sp.src; o.q = sp.q; o.g = t.g || ""; } }
  if (exam === "roge" && t.n === 1) { const m = o.text.match(/^([^]*?)\n\s*Текст для прослушивания:\s*\n([^]*)$/); if (m) { o.q = m[1].trim(); o.listen = m[2].trim(); } } // изложение: текст «звучит», а не печатается
  if (exam === "roge" && t.n === 13) { const m = String(it.tyName || "").match(/13\.[123]/); o.topic = m ? m[0] : ""; }
  if (fin) { o.answer = it.answer || ""; o.solution = it.solution || ""; }
  return o;
};
const clip = (s, n) => String(s ?? "").slice(0, n);
const cellStr = (s) => clip(String(s ?? "").toUpperCase().replace(/[^0-9,\-A-ZА-ЯЁ]/g, ""), 17);
// информатика: пустая клеточка между символами — пробел (так в одно поле пишут несколько чисел)
// №25 КЕГЭ — ответ-таблица (несколько строк чисел): своё широкое поле до 200 символов
export const INF_LONG = [25];
const cellInf = (s, n) => clip(String(s ?? "").toUpperCase().replace(/[^0-9,\-A-ZА-ЯЁ ]/g, "").replace(/\s+/g, " ").trim(), INF_LONG.includes(+n) ? 200 : 17);

/** окончательный ответ задания: последняя замена с этим номером, иначе основное поле бланка № 1.
 *  Информатика: в №26 и №27 два поля (b1[26] и b1["26b"]) — ответ «первое второе» через пробел; замен на КЕГЭ нет. */
export function finalAnswers(b1, repl, exam = "ege") {
  const X = cfg(exam), a = {};
  // v139: №27 КЕГЭ — как на экзамене, два файла: четыре клеточки (А: 1-е, 2-е число; Б: 1-е, 2-е число) — ключи n, nb, nc, nd
  for (const [n] of X.spec) if (isAuto(X, n)) a[n] = (X.four && X.four.includes(n) ? [b1[n], b1[n + "b"], b1[n + "c"], b1[n + "d"]].filter(Boolean).join(" ") : X.two && X.two.includes(n) ? [b1[n], b1[n + "b"]].filter(Boolean).join(" ") : b1[n]) || "";
  if (X.repl) for (const r of repl) { const n = +r.n; if (n >= 1 && isAuto(X, n) && r.a) a[n] = r.a; }
  return a;
}
const toAns = (s) => String(s || "").replace(/,/g, ".");
const alts = (r) => String(r || "").split(/\s+или\s+/);
/** русский №8, №22: 2 — всё верно, 1 — неверны одна-две позиции, 0 — иначе */
export function posPoints(mine, right) {
  let best = 0;
  for (const r of alts(right)) {
    const a = normRus(mine), b = normRus(r); if (!a || !b) continue;
    if (a === b) return 2;
    if (a.length === b.length) { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; if (d <= 2) best = Math.max(best, 1); }
  }
  return best;
}
// v154, v154.1: КЕГЭ №26/№27 — что подтверждено, а что нет.
// Подтверждено (спецификация и демонстрационный вариант КИМ ЕГЭ-2027 по информатике, [7, с. 7, 14]): за №26 и №27 — по 2 первичных балла;
// в №27 ответ — «одна строка из двух чисел»; 1 балл ставится, если верные числа переставлены местами или на верном месте стоит
// только одно верное число; в остальных случаях 0. Перестановка = 1 балл — правка v154.1 (в v154 было 0).
export const INF_TWO_PARTIAL = { confirmed: true, max: 2, one: 1, swap: 1, note: "1 балл — верные числа переставлены или на своём месте одно верное число (спецификация КИМ ЕГЭ 2027, [7, с. 7, 14])" };
// v154: типографский минус и тире перед цифрой → обычный минус (на бланке такого символа нет, но в поле ответа его может вставить телефон)
const kegNorm = (s) => normInf(String(s || "").replace(/[\u2212\u2013\u2014\u2012]\s*(?=\d)/g, "-"));
/** информатика №26, №27: два числа в одной строке; 2 — оба верны и на своих местах, 1 — оба верны, но переставлены, либо верно одно на своём месте */
export function twoPoints(mine, right) {
  const eq = (x, y) => x !== undefined && y !== undefined && x !== "" && y !== "" && infTokEq(x, y); // v152: точно, без допуска
  const M = kegNorm(mine).split(" ").filter(Boolean); let best = 0;
  for (const r of alts(right)) {
    const R = kegNorm(r).split(" ").filter(Boolean);
    if (R.length === 4) { // v139: старый формат №27 с файлами А и Б (в 2027 его нет, но ключи могли остаться) — балл за каждую верную пару на своём месте
      if (M.length > 4) continue;
      best = Math.max(best, (eq(M[0], R[0]) && eq(M[1], R[1]) ? 1 : 0) + (eq(M[2], R[2]) && eq(M[3], R[3]) ? 1 : 0)); continue; }
    if (R.length !== 2) { if (sameAnswer(mine, r, { exam: "iege" })) return 2; continue; }
    if (M.length > 2) continue; // лишние числа — ответ не засчитывается
    best = Math.max(best, (eq(M[0], R[0]) ? 1 : 0) + (eq(M[1], R[1]) ? 1 : 0));
    if (M.length === 2 && best < 2 && eq(M[0], R[1]) && eq(M[1], R[0])) best = Math.max(best, INF_TWO_PARTIAL.swap); // v154.1: оба числа верны, порядок другой — 1 балл
  }
  return best;
}
/** баллы за задание с кратким ответом */
export function autoPoints(exam, n, mine, it) {
  if (!mine || !it) return 0;
  if (exam === "rege") return cfg(exam).pos2.includes(n) ? posPoints(mine, it.answer) : sameAnswer(mine, it.answer, { exam, ordered: !!it.ordered }) ? 1 : 0;
  if (exam === "roge") return sameAnswer(mine, it.answer, { exam, ordered: !!it.ordered }) ? 1 : 0;
  if (exam === "iege") return cfg(exam).two.includes(n) ? twoPoints(mine, it.answer) : sameAnswer(mine, it.answer, { exam }) ? 1 : 0;
  return sameAnswer(toAns(mine), it.answer) ? 1 : 0;
}

/** критерии самопроверки номера (сочинение, изложение) или null — у номера один общий балл */
const multiOf = (X, n) => (X.multi && X.multi[n]) || null;
/** баллы по критериям: rege — с правилом К1 (essayPoints), остальные — сумма в пределах максимума каждого критерия */
export function multiPoints(exam, n, v) {
  const X = cfg(exam), L = multiOf(X, n); if (!L || !v || typeof v !== "object") return 0;
  if (exam === "rege") return essayPoints(v);
  return L.reduce((s, c) => s + Math.max(0, Math.min(c.max, Math.round(+v[c.k] || 0))), 0);
}
const multiDone = (L, v) => !!v && typeof v === "object" && L.every((c) => v[c.k] !== undefined && v[c.k] !== null && v[c.k] !== "");
/** сумма ГК1–ГК4 (ОГЭ по русскому — условие для «4» и «5») */
export const rogeGK = (self) => { const v = (self || {})[13] || {}; return ROGE_GK_KEYS.reduce((s, k) => s + Math.max(0, Math.min(3, Math.round(+v[k] || 0))), 0); };

export function score(row) {
  const exam = Object.hasOwn(MOCK_EXAMS, row.exam) ? row.exam : "ege", X = cfg(exam);
  const tasks = J(row.tasks, []), fa = finalAnswers(J(row.b1, {}), J(row.repl, []), exam), self = J(row.self, {});
  const auto = {}, selfP = {}; let p1 = 0;
  for (const t of tasks) if (isAuto(X, t.n)) { auto[t.n] = autoPoints(exam, t.n, fa[t.n], bankById(t.id)); p1 += auto[t.n]; }
  let p2 = 0; for (const [n, max] of X.spec) if (!isAuto(X, n)) { const v = multiOf(X, n) ? multiPoints(exam, n, self[n]) : Math.max(0, Math.min(max, +self[n] || 0)); selfP[n] = v; p2 += v; }
  const selfDone = X.spec.filter(([n]) => !isAuto(X, n)).every(([n]) => (multiOf(X, n) ? multiDone(multiOf(X, n), self[n]) : self[n] !== undefined && self[n] !== null && self[n] !== ""));
  const o = { auto, self: selfP, p1, p2, primary: p1 + p2, test: testScoreOf(exam, p1 + p2), testP1: testScoreOf(exam, p1), final: fa, selfDone };
  if (X.grade) { o.gk = rogeGK(self); o.mark = o.test = rogeMark(p1 + p2, o.gk); }
  return o;
}

function view(row) {
  const t = now(), started = row.started_at, fin = row.finished_at > 0, X = cfg(row.exam), D = X.duration;
  const o = { id: row.id, exam: pubExam(row.exam), ...(X.legacy ? { legacy: true } : {}), title: X.title, kim: row.kim, createdAt: row.created_at, started, finished: row.finished_at, now: t,
    deadline: started ? started + D : 0, duration: D, b1: J(row.b1, {}), repl: J(row.repl, []), b2: J(row.b2, ["", ""]),
    spec: X.spec, short: X.short, auto: X.spec.map(([n]) => n).filter((n) => isAuto(X, n)), max: X.max, two: X.two || [], four: X.four || [], pos2: X.pos2 || [], essay: X.essay || 0, izl: X.izl || 0, grade: !!X.grade, hasRepl: X.repl, marks: X.marks, year: X.year || 0,
    tasks: started || fin ? J(row.tasks, []).map((x) => taskPub(x, fin, row.exam, row.id)) : [] };
  if (fin) { o.self = J(row.self, {}); o.result = score(row); o.crit = X.crit; o.scale = X.scale; }
  return o;
}
/** «K1» → «К1», «IK2» → «ИК2», «sk1» → «СК1», «GK3» → «ГК3», «FK1» → «ФК1» (латиница и регистр не важны) */
export const critKey = (s) => { const t = String(s || "").trim().toUpperCase().replace(/\s+/g, ""), m = t.match(/^(IK|ИК|SK|СК|CK|GK|ГК|FK|ФК|K|К)(\d{1,2})$/); if (!m) return t;
  return { IK: "ИК", ИК: "ИК", SK: "СК", СК: "СК", CK: "СК", GK: "ГК", ГК: "ГК", FK: "ФК", ФК: "ФК", K: "К", К: "К" }[m[1]] + m[2]; };
const rowOf = (u, id) => { const r = db.prepare("SELECT * FROM mocks WHERE id=? AND user_id=?").get(String(id || ""), u.id); if (!r) throw Err(404, "not_found", "Пробник не найден"); return r; };
const durOf = (r) => cfg(r.exam).duration;
/** время вышло — работа сдаётся сама (как на экзамене: «Время вышло, сдаём бланки») */
function autoFinish(r) { const D = durOf(r); if (r.started_at && !r.finished_at && now() > r.started_at + D + GRACE) { db.prepare("UPDATE mocks SET finished_at=? WHERE id=?").run(r.started_at + D, r.id); r.finished_at = r.started_at + D; const s = score(r); db.prepare("UPDATE mocks SET p1=? WHERE id=?").run(s.p1, r.id); toReview(r, s); } return r; }
/** v146: задания с кратким ответом, где ответ дан, но баллов меньше максимума, — в очередь «Работа над ошибками» */
function toReview(r, s) { if (cfg(r.exam).legacy) return; try { reviewFromMock(r.user_id, r.exam, J(r.tasks, []), s.auto, s.final, cfg(r.exam).spec, r.finished_at || now()); } catch (e) { console.error("review", e.message); } }

function limitInfo(u) {
  const unl = isAdmin(u) || tierOf(u) !== "free", used = usageOf(u.id).mocks || 0;
  return { unlimited: unl, used, limit: unl ? 0 : FREE_MOCKS, left: unl ? 99 : Math.max(0, FREE_MOCKS - used) };
}
const examsMeta = () => Object.fromEntries(MOCK_IDS.map((k) => { const X = MOCK_EXAMS[k]; return [k, { title: X.title, max: X.max, short: X.short, nums: X.spec.length, duration: X.duration, marks: X.marks, grade: !!X.grade }]; }));

export function mockRoute(m, p, b, u) {
  if (p === "/api/mock" && m === "GET") {
    const rows = db.prepare("SELECT * FROM mocks WHERE user_id=? ORDER BY created_at DESC LIMIT 50").all(u.id).map(autoFinish);
    return { items: rows.map((r) => { const s = r.finished_at ? score(r) : null; return { id: r.id, exam: pubExam(r.exam), ...(cfg(r.exam).legacy ? { legacy: true } : {}), kim: r.kim, createdAt: r.created_at, started: r.started_at, finished: r.finished_at, deadline: r.started_at ? r.started_at + durOf(r) : 0,
      max: cfg(r.exam).max, grade: !!cfg(r.exam).grade, p1: s ? s.p1 : null, primary: s ? s.primary : null, test: s ? s.test : null, selfDone: s ? s.selfDone : false }; }), ...limitInfo(u), max: MAXP, short: SHORT, exams: examsMeta(), now: now() };
  }
  if (p === "/api/mock/new" && m === "POST") {
    const exam = b && b.exam !== undefined && b.exam !== null && b.exam !== "" ? String(b.exam) : "ege";
    if (!MOCK_IDS.includes(exam)) throw Err(400, "bad_exam", "Пробник есть для ЕГЭ по математике, русскому языку и информатике и для ОГЭ по русскому языку");
    const open = db.prepare("SELECT * FROM mocks WHERE user_id=? AND exam=? AND finished_at=0 ORDER BY created_at DESC LIMIT 1").get(u.id, exam);
    if (open && !autoFinish(open).finished_at) return view(open); // незаконченный пробник этого экзамена — продолжаем его, а не создаём второй
    const L = limitInfo(u); if (!L.unlimited && L.left <= 0) throw Err(402, "limit", `На тарифе «Старт» — ${FREE_MOCKS} пробных ЕГЭ в месяц. С тарифом Pro — без ограничений.`);
    const id = crypto.randomBytes(8).toString("hex"), kim = String(crypto.randomInt(100000, 999999));
    db.prepare("INSERT INTO mocks(id,user_id,exam,kim,tasks,created_at) VALUES(?,?,?,?,?,?)").run(id, u.id, exam, kim, JSON.stringify(pickVariant(u.id, exam)), now());
    addUsage(u.id, "mocks", 1);
    return view(rowOf(u, id));
  }
  const mp = p.match(/^\/api\/mock\/([a-f0-9]{16})\/progress$/); if (mp && m === "GET") return mockProgress(u, mp[1]); // v151: динамика между попытками
  const mm = p.match(/^\/api\/mock\/([a-f0-9]{16})(?:\/(start|save|finish|self))?$/); if (!mm) return undefined;
  const r = autoFinish(rowOf(u, mm[1])), act = mm[2] || "", X = cfg(r.exam);
  if (!act && m === "GET") return view(r);
  if (!act && m === "DELETE") { db.prepare("DELETE FROM mocks WHERE id=?").run(r.id); return { ok: true }; }
  if (m !== "POST") return undefined;
  if (act === "start") { if (!r.started_at) { db.prepare("UPDATE mocks SET started_at=? WHERE id=?").run(now(), r.id); } return view(rowOf(u, r.id)); }
  if (act === "save") {
    if (!r.started_at) throw Err(400, "not_started", "Экзамен ещё не начат");
    if (r.finished_at) throw Err(409, "finished", "Работа уже сдана — изменить ответы нельзя");
    const sets = [], vals = [], cs = r.exam === "iege" ? cellInf : cellStr;
    if (b.b1 && typeof b.b1 === "object") { const o = {}; for (let n = 1; n <= 40; n++) { const v = cs(b.b1[n], n); if (v) o[n] = v; } for (const n of X.two || []) { const v = cs(b.b1[n + "b"]); if (v) o[n + "b"] = v; } for (const n of X.four || []) for (const k of ["c", "d"]) { const v = cs(b.b1[n + k]); if (v) o[n + k] = v; } sets.push("b1=?"); vals.push(JSON.stringify(o)); }
    if (Array.isArray(b.repl)) { const a = b.repl.slice(0, 6).map((x) => ({ n: clip(String(x && x.n || "").replace(/\D/g, ""), 2), a: cs(x && x.a) })); sets.push("repl=?"); vals.push(JSON.stringify(a)); }
    if (Array.isArray(b.b2)) { sets.push("b2=?"); vals.push(JSON.stringify(b.b2.slice(0, 6).map((x) => clip(x, 20000)))); }
    if (sets.length) db.prepare(`UPDATE mocks SET ${sets.join(",")} WHERE id=?`).run(...vals, r.id);
    return { ok: true, now: now() };
  }
  if (act === "finish") {
    if (!r.started_at) throw Err(400, "not_started", "Экзамен ещё не начат");
    const first = !r.finished_at;
    if (!r.finished_at) { const t = Math.min(now(), r.started_at + X.duration); db.prepare("UPDATE mocks SET finished_at=? WHERE id=?").run(t, r.id); }
    const r2 = rowOf(u, r.id), s2 = score(r2); db.prepare("UPDATE mocks SET p1=? WHERE id=?").run(s2.p1, r.id); if (first) toReview(r2, s2);
    return view(r2);
  }
  if (act === "self") {
    if (!r.finished_at) throw Err(400, "not_finished", "Самопроверка — после сдачи работы");
    const self = J(r.self, {}), n = +b.n, max = (X.spec.find((x) => x[0] === n) || [])[1];
    if (isAuto(X, n) || !max) throw Err(400, "bad_n", "Неверный номер задания");
    const ML = multiOf(X, n);
    if (ML) { // сочинение / изложение: балл по одному критерию (b.k — «К1» / «K1», «ИК2» / «IK2», «СК1», «ГК3», «ФК1»…)
      const c = ML.find((x) => x.k === critKey(b.k)); if (!c) throw Err(400, "bad_k", "Неверный критерий");
      const v = self[n] && typeof self[n] === "object" ? self[n] : {};
      if (b.points === null || b.points === "") delete v[c.k]; else v[c.k] = Math.max(0, Math.min(c.max, Math.round(+b.points || 0)));
      self[n] = v;
    } else if (b.points === null || b.points === "") delete self[n]; else self[n] = Math.max(0, Math.min(max, Math.round(+b.points || 0)));
    db.prepare("UPDATE mocks SET self=? WHERE id=?").run(JSON.stringify(self), r.id);
    return view(rowOf(u, r.id));
  }
  return undefined;
}
/** лучший и последний результат — для главной ученика (по умолчанию — математика, как раньше: шкалы у экзаменов разные) */
export function mockSummary(uid, exam = "ege") {
  // v149: у математики в истории остаются и пробники старого формата (20 заданий) — их тестовый балл посчитан по своей шкале
  const rows = exam === "ege" ? db.prepare("SELECT * FROM mocks WHERE user_id=? AND exam IN ('ege','ege20') AND finished_at>0 ORDER BY finished_at DESC LIMIT 20").all(uid)
    : db.prepare("SELECT * FROM mocks WHERE user_id=? AND exam=? AND finished_at>0 ORDER BY finished_at DESC LIMIT 20").all(uid, exam);
  if (!rows.length) return null; const s = rows.map(score);
  return { count: rows.length, last: s[0].test, lastPrimary: s[0].primary, best: Math.max(...s.map((x) => x.test)) };
}
/** v149: баллы пробника старого формата (20 заданий) по номерам новой структуры — для «Прогноза балла».
 *  Номера, которых в экзамене больше нет (старые №6 и №17), не учитываются; старый №9 делится на №8 и №12 по тексту задания. */
function legacyPer(r, X) {
  const s = score(r), self = J(r.self, {}), per = {}, tasks = new Map(J(r.tasks, []).map((t) => [t.n, t.id]));
  for (const [n, max] of X.spec) {
    if (GONE.has(n)) continue;
    let p;
    if (isAuto(X, n)) { if (s.auto[n] === undefined) continue; p = s.auto[n]; }
    else { if (self[n] === undefined || self[n] === null || self[n] === "") continue; p = s.self[n] || 0; }
    const it = bankById(tasks.get(n)) || {}, nn = it.n && !it.hidden ? it.n : newNum(n, it.text, !!it.fig);
    const nmax = (SPEC.find((x) => x[0] === nn) || [0, max])[1];
    per[nn] = { p: Math.min(p, nmax), max: nmax }; // старый №13 (1 балл, краткий ответ) → №16 (2 балла): доля сохраняется ниже
    if (n === 13) per[nn] = { p: p ? nmax : 0, max: nmax };
  }
  return { ...per };
}
/** v135: сданные пробники ученика по экзамену с баллами по номерам — для «Прогноза балла».
 *  Номера с самопроверкой берутся, только если ученик их оценил (иначе балл неизвестен). */
export function mockScores(uid, exam, limit = 20) {
  if (!MOCK_IDS.includes(exam)) return [];
  const rows = exam === "ege" ? db.prepare("SELECT * FROM mocks WHERE user_id=? AND exam IN ('ege','ege20') AND finished_at>0 ORDER BY finished_at DESC LIMIT ?").all(uid, limit)
    : db.prepare("SELECT * FROM mocks WHERE user_id=? AND exam=? AND finished_at>0 ORDER BY finished_at DESC LIMIT ?").all(uid, exam, limit);
  return rows.map((r) => ({ at: r.finished_at, per: perOf(r) }));
}
/** v151: баллы сданного пробника по номерам { n: { p, max } } (номера второй части — только оценённые самопроверкой) */
export function perOf(r) {
  const X = cfg(r.exam);
  if (X.legacy && !X.legacyKey) return legacyPer(r, X);
  const s = score(r), self = J(r.self, {}), per = {};
  for (const [n, max] of X.spec) {
    if (isAuto(X, n)) { if (s.auto[n] !== undefined) per[n] = { p: s.auto[n], max }; continue; }
    const L = multiOf(X, n), done = L ? multiDone(L, self[n]) : self[n] !== undefined && self[n] !== null && self[n] !== "";
    if (done) per[n] = { p: s.self[n] || 0, max };
  }
  return per;
}
/** v151: прогресс между попытками — все сданные пробники этого экзамена (до 12 последних) и сравнение по номерам
 *  этой попытки с предыдущей. Чужой пробник — 404, несданный — 400. */
export function mockProgress(u, id) {
  const r = autoFinish(rowOf(u, id)); if (!r.finished_at) throw Err(400, "not_finished", "Прогресс — после сдачи работы");
  const fam = r.exam === "ege" || r.exam === "ege20" ? ["ege", "ege20"] : [r.exam];
  const rows = db.prepare(`SELECT * FROM mocks WHERE user_id=? AND exam IN (${fam.map(() => "?").join(",")}) AND finished_at>0 ORDER BY finished_at DESC LIMIT 12`).all(u.id, ...fam).reverse();
  if (!rows.some((x) => x.id === r.id)) rows.push(r); // очень старая попытка — тоже показываем рядом с последними
  const X = cfg(pubExam(r.exam));
  const attempts = rows.map((x) => { const s = score(x); return { id: x.id, at: x.finished_at, test: s.test, primary: s.primary, max: cfg(x.exam).max, cur: x.id === r.id, legacy: !!cfg(x.exam).legacy }; });
  const i = rows.findIndex((x) => x.id === r.id), prev = i > 0 ? rows[i - 1] : null;
  const out = { exam: pubExam(r.exam), grade: !!X.grade, attempts, cur: attempts[i], prev: prev ? attempts[i - 1] : null, nums: [], better: [], worse: [], same: 0 };
  if (!prev) return out;
  const A = perOf(r), B = perOf(prev);
  for (const [n, max] of X.spec) {
    const a = A[n], b = B[n]; if (!a && !b) continue;
    const it = { n, max, cur: a ? a.p : null, prev: b ? b.p : null, delta: a && b ? a.p - b.p : null };
    out.nums.push(it); if (it.delta > 0) out.better.push(n); else if (it.delta < 0) out.worse.push(n); else if (it.delta === 0) out.same++;
  }
  out.deltaTest = out.cur.test - out.prev.test; out.deltaPrimary = out.cur.primary - out.prev.primary;
  return out;
}

/** v154: записи пробников с устаревшим ключом oge. Ничего не удаляет и не переименовывает по смыслу: только приводит написание
 *  («OGE», « oge ») к «oge» — чтобы они не потерялись из выборок. Идемпотентна; возвращает { legacy_oge, changed }. d — подключение (по умолчанию основное). */
export function migrateMockOge(d = db) {
  const changed = d.prepare("UPDATE mocks SET exam='oge' WHERE exam<>'oge' AND lower(trim(exam))='oge'").run().changes;
  return { legacy_oge: d.prepare("SELECT COUNT(*) n FROM mocks WHERE exam='oge'").get().n, changed };
}
try { migrateMockOge(); } catch {}
