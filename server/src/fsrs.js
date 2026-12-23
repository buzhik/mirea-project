// v146. FSRS — планировщик интервальных повторений (Free Spaced Repetition Scheduler, версия FSRS-5 / 4.5) без зависимостей.
// Формулы и параметры по умолчанию — из открытой реализации ts-fsrs (MIT, © open-spaced-repetition, github.com/open-spaced-repetition/ts-fsrs)
// и описания алгоритма в вики FSRS (github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm). Код написан заново.
//
// Модель памяти: у карточки есть стабильность S (через сколько дней вероятность вспомнить упадёт до 90 %) и сложность D (1…10).
//   R(t, S) = (1 + FACTOR · t / S) ^ DECAY                                  — вероятность вспомнить через t дней (кривая забывания)
//   I(S)    = S / FACTOR · (r ^ (1 / DECAY) − 1)                            — интервал до следующего повтора при желаемой вероятности r
//   S0(G)   = w[G−1]                                                        — стабильность после первой оценки
//   D0(G)   = w4 − e^(w5·(G−1)) + 1                                         — сложность после первой оценки
//   D'      = w7·D0(4) + (1 − w7)·(D + ΔD·(10 − D)/9), ΔD = −w6·(G − 3)   — сложность после повтора (линейное затухание и возврат к среднему)
//   S'r     = S · (1 + e^w8 · (11 − D) · S^−w9 · (e^(w10·(1−R)) − 1) · [w15, если «Трудно»] · [w16, если «Легко»])  — вспомнил
//   S'f     = min(S, w11 · D^−w12 · ((S + 1)^w13 − 1) · e^(w14·(1−R)))                                         — забыл
//   S's     = S · e^(w17 · (G − 3 + w18))                                   — повтор в тот же день (FSRS-5, краткосрочная память)
// Оценки: 1 — «Снова» (ошибка), 2 — «Трудно», 3 — «Хорошо» (верно), 4 — «Легко». В Scorly — только 1 (неверно) и 3 (верно).
// Расписание «долгосрочное», как enable_short_term = false в ts-fsrs: интервал в днях, не меньше 1 дня, без случайного разброса.
// Ошибка («Снова») — сброс: стабильность пересчитывается по формуле «забыл», а следующий показ — через один день
// (один «шаг переучивания», как relearning_steps = ["1d"]); дальше интервалы снова растут от новой стабильности.

export const W = Object.freeze([0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621]);
export const DECAY = -0.5;
export const FACTOR = 19 / 81; // = 0.9 ^ (1 / DECAY) − 1: при R = 90 % интервал равен стабильности
export const RETENTION = 0.9;
export const MAX_INTERVAL = 36500;
export const DAY = 864e5;
export const RELEARN_DAYS = 1; // шаг после ошибки
export const Rating = Object.freeze({ Again: 1, Hard: 2, Good: 3, Easy: 4 });
export const State = Object.freeze({ New: 0, Learning: 1, Review: 2, Relearning: 3 });

const clampD = (d) => Math.min(10, Math.max(1, d));
/** вероятность вспомнить через t дней при стабильности s */
export const forgettingCurve = (t, s) => (s > 0 ? Math.pow(1 + (FACTOR * Math.max(0, t)) / s, DECAY) : 0);
export const initStability = (g, w = W) => Math.max(w[g - 1], 0.1);
export const initDifficulty = (g, w = W) => clampD(w[4] - Math.exp(w[5] * (g - 1)) + 1);
export function nextDifficulty(d, g, w = W) {
  const delta = -w[6] * (g - 3), damped = d + (delta * (10 - d)) / 9;
  return clampD(w[7] * initDifficulty(4, w) + (1 - w[7]) * damped);
}
export function nextRecallStability(d, s, r, g, w = W) {
  const hard = g === Rating.Hard ? w[15] : 1, easy = g === Rating.Easy ? w[16] : 1;
  return s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp((1 - r) * w[10]) - 1) * hard * easy);
}
export function nextForgetStability(d, s, r, w = W) {
  return Math.min(s, w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]));
}
export const nextShortTermStability = (s, g, w = W) => s * Math.exp(w[17] * (g - 3 + w[18]));
/** интервал в днях (целый, 1 … MAX_INTERVAL) для стабильности s */
export function nextInterval(s, retention = RETENTION) {
  const raw = (s / FACTOR) * (Math.pow(retention, 1 / DECAY) - 1);
  return Math.min(MAX_INTERVAL, Math.max(1, Math.round(raw)));
}

/** пустая карточка: ещё не повторялась, к показу — сразу (или с момента at) */
export const newCard = (at = Date.now()) => ({ state: State.New, s: 0, d: 0, due: at, last: 0, reps: 0, lapses: 0 });

/**
 * Повтор карточки: оценка g (1…4) в момент now (мс). Возвращает новую карточку и интервал (дни).
 * card: { state, s, d, due, last, reps, lapses } — как хранится в базе.
 */
export function review(card, g, now = Date.now(), w = W) {
  g = Math.min(4, Math.max(1, Math.round(+g || 1)));
  const c = { ...newCard(now), ...(card || {}) };
  let s, d, r = 1;
  if (c.state === State.New || !(c.s > 0)) { s = initStability(g, w); d = initDifficulty(g, w); }
  else {
    const t = Math.max(0, (now - (c.last || now)) / DAY);
    d = nextDifficulty(c.d || initDifficulty(3, w), g, w);
    if (t < 1) s = nextShortTermStability(c.s, g, w); // тот же день: память ещё «свежая»
    else { r = forgettingCurve(t, c.s); s = g === Rating.Again ? nextForgetStability(c.d, c.s, r, w) : nextRecallStability(c.d, c.s, r, g, w); }
  }
  s = Math.min(MAX_INTERVAL, Math.max(0.01, s));
  const interval = g === Rating.Again ? RELEARN_DAYS : nextInterval(s);
  const state = g === Rating.Again ? (c.state === State.Review ? State.Relearning : c.state === State.New ? State.Learning : c.state) : State.Review;
  return { card: { state, s: round(s), d: round(d), due: now + interval * DAY, last: now, reps: c.reps + 1, lapses: c.lapses + (g === Rating.Again && c.state === State.Review ? 1 : 0) }, interval, r };
}
const round = (x) => Math.round(x * 1e6) / 1e6;
/** вероятность вспомнить карточку сейчас (новая — 0) */
export const retrievability = (card, now = Date.now()) => (card && card.state !== State.New && card.s > 0 ? forgettingCurve((now - card.last) / DAY, card.s) : 0);
