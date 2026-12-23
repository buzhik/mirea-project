// v133: «Узнай свой балл» — тест на уровень без регистрации (страница /level.html). 10 заданий первой части из банка
// (по разным номерам, без рисунков), ответы не уходят в браузер до проверки; проверка — один раз на набор.
// Наборы хранятся в памяти 2 часа (без базы: ничего о посетителе не сохраняем).
import crypto from "node:crypto";
import { bankPick, bankById } from "./bank/index.js";
import { sameAnswer } from "./hw.js";
import { SCALE as EGE_SCALE, RUS_SCALE, INF_SCALE } from "./mock.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
export const LEVEL_EXAMS = {
  ege: { name: "ЕГЭ профиль (математика)", nums: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], part1: 12 },
  oge: { name: "ОГЭ (математика)", nums: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], part1: 19 },
  rege: { name: "ЕГЭ русский язык", nums: [4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], part1: 26 },
  iege: { name: "ЕГЭ информатика (КЕГЭ)", nums: [1, 2, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 19, 23], part1: 27 },
  // v150: и ОГЭ по русскому и информатике — тест на 5 минут по всем трём предметам
  roge: { name: "ОГЭ русский язык", nums: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], part1: 11 },
  ioge: { name: "ОГЭ информатика", nums: [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12], part1: 12 },
};
const SUBJ = { ege: "math", oge: "math", rege: "rus", roge: "rus", iege: "inf", ioge: "inf" };
// v150: отметка ОГЭ по первичному баллу (шкалы ФИПИ; по первой части — нижняя граница, вторая часть добавит)
const OGE_MARKS = { oge: [[0, 2], [8, 3], [15, 4], [22, 5]], ioge: [[0, 2], [5, 3], [11, 4], [17, 5]] };
const markOf = (exam, p) => { let m = 2; for (const [from, mk] of OGE_MARKS[exam] || []) if (p >= from) m = mk; return m; };
/** v150: ориентир балла по доле верных в первой части (для всех экзаменов теста) */
export function levelEstimate(exam, share) {
  const X = LEVEL_EXAMS[exam]; if (!X) return null; const p = Math.round(Math.max(0, Math.min(1, share)) * X.part1);
  const base = { primary: p, max: X.part1 };
  if (exam === "ege") return { ...base, test: EGE_SCALE[Math.min(EGE_SCALE.length - 1, p)], note: "ориентир только по первой части (№1–12), без второй" };
  if (exam === "rege") return { ...base, test: RUS_SCALE[Math.min(RUS_SCALE.length - 1, p)], note: "ориентир по заданиям 1–26, без сочинения (до 22 первичных баллов сверху)" };
  if (exam === "iege") return { ...base, test: INF_SCALE[Math.min(INF_SCALE.length - 1, p)], note: "ориентир по всем 27 заданиям КЕГЭ, если решать их так же, как в тесте" };
  if (exam === "oge" || exam === "ioge") return { ...base, mark: markOf(exam, p), note: exam === "oge" ? "ориентир по первой части (№1–19); вторая часть добавит баллы" : "ориентир по заданиям 1–12; задания с файлом (13–16) добавят баллы" };
  return { ...base, note: "ориентир по заданиям 2–12; изложение и сочинение (до 26 баллов) — сверху" };
}
const SETS = new Map(); const TTL = 2 * 3600e3, MAXSETS = 5000;
const sweep = () => { const t = Date.now(); for (const [k, v] of SETS) if (t - v.at > TTL) SETS.delete(k); while (SETS.size > MAXSETS) SETS.delete(SETS.keys().next().value); };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plain = (t) => !t.fig && !t.block && String(t.answer || "").trim() && String(t.text || "").length < 2500;

export function levelStart(exam, size = 10) {
  const K = Math.max(5, Math.min(10, Math.round(+size) || 10)); // v150: быстрый тест на 5 минут — 6 заданий
  const X = Object.hasOwn(LEVEL_EXAMS, exam) ? LEVEL_EXAMS[exam] : null; if (!X) throw Err(400, "bad_exam", "Выберите экзамен");
  sweep();
  // по одному заданию с разных номеров, пока не наберём 10; номера без подходящих (только с рисунками) пропускаем
  const picked = [];
  for (const n of shuffle(X.nums.slice())) { if (picked.length >= K) break; const c = bankPick(exam, n, 60).filter(plain)[0]; if (c) picked.push(c); }
  if (picked.length < K) for (const n of shuffle(X.nums.slice())) { if (picked.length >= K) break; const c = bankPick(exam, n, 60).filter(plain).find((x) => !picked.some((p) => p.id === x.id)); if (c) picked.push(c); }
  const ids = picked.sort((a, b) => a.n - b.n).map((x) => x.id);
  if (ids.length < Math.min(5, K)) throw Err(503, "bank_empty", "Тест сейчас недоступен — попробуйте позже");
  const sid = crypto.randomBytes(12).toString("base64url");
  SETS.set(sid, { exam, ids, at: Date.now(), done: false });
  return { sid, exam, subj: SUBJ[exam], name: X.name, minutes: Math.max(5, Math.round(ids.length * 0.9)), tasks: ids.map((id, i) => { const t = bankById(id); return { i, n: t.n, text: t.text }; }) };
}

export function levelCheck(sid, answers) {
  const S = SETS.get(String(sid || "")); if (!S) throw Err(404, "expired", "Тест устарел — начните заново");
  if (S.done) throw Err(409, "done", "Этот тест уже проверен — начните новый");
  S.done = true;
  const A = Array.isArray(answers) ? answers.map((x) => String(x ?? "").slice(0, 200)) : [];
  const items = S.ids.map((id, i) => { const t = bankById(id), mine = A[i] || ""; const ok = !!mine.trim() && sameAnswer(mine, t.answer, { exam: S.exam, ordered: !!t.ordered });
    return { i, n: t.n, ok, mine, answer: t.answer, solution: String(t.solution || "").slice(0, 3000) }; });
  const right = items.filter((x) => x.ok).length, total = items.length, share = right / total;
  const level = share >= 0.8 ? { k: "high", t: "Сильный уровень", d: "Первая часть почти без ошибок. Дальше — задания второй части и скорость." }
    : share >= 0.5 ? { k: "mid", t: "Хорошая база", d: "Основа есть, но часть номеров проседает. Закрыть пробелы — реально за 1–2 месяца системной подготовки." }
    : { k: "low", t: "Есть пробелы в базе", d: "Не страшно: с этого начинают многие. Нужна понятная система по номерам — от простого к сложному." };
  const estimate = levelEstimate(S.exam, share);
  const weak = [...new Set(items.filter((x) => !x.ok).map((x) => x.n))], strong = [...new Set(items.filter((x) => x.ok).map((x) => x.n))].filter((n) => !weak.includes(n));
  return { exam: S.exam, subj: SUBJ[S.exam], name: LEVEL_EXAMS[S.exam].name, right, total, level, estimate, strong, weak, items };
}
