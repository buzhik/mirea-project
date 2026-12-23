// v135. «Прогноз балла»: ожидаемый результат экзамена по истории ученика — без нового сбора данных.
// Источники (то, что уже лежит в базе):
//   • ДЗ — hw_items: отметка репетитора или автопроверка сданной работы (ok / bad), «не получилось» (hard), пустой ответ в сданной работе;
//   • пробники — mocks: баллы по номерам (вторая часть — только если ученик её оценил);
//   • сочинения — essays: баллы репетитора по критериям (ЕГЭ №27, ОГЭ №13);
//   • банк — help_sessions: задачи банка, разобранные с «Помощником» (слабый сигнал: задача далась не сразу).
//     Сами ответы в банке и тренажёрах проверяются в браузере и на сервер не попадают — их прогноз не видит.
// Модель — по каждому номеру отдельно: доля набранных баллов с бета-априорным распределением (сила 2 наблюдения),
// среднее которого — общий уровень ученика G (для развёрнутых ответов — 0,6·G²). Новые наблюдения весят больше старых
// (вес уменьшается вдвое за 60 дней), пробник — как 1,5 задания из ДЗ. Ожидаемый первичный балл — Σ max·p,
// разброс — неопределённость оценок (наполовину общая для всех номеров) плюс «везение на экзамене»; интервал ±1,28σ (≈80%).
// Перевод в тестовый балл / отметку — шкалы 2026 года (ниже, с источниками).
import { db, now } from "./db.js";
import { EXAMS, isExam, examsOf, examOfId, subjOf, ID_RX, PART1 } from "./exams.js";
import { essaySet } from "./essay-criteria.js";
import { SPEC, SCALE, RUS_SPEC, RUS_SCALE, INF_SPEC, INF_SCALE, ROGE_SPEC, rogeMark, mockScores } from "./mock.js";
import { activeLink } from "./hw.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
const DAY = 864e5;
export const HALF_LIFE = 60;       // дней: вес наблюдения уменьшается вдвое
export const PRIOR_K = 2;          // сила априорного распределения (в наблюдениях)
export const W = { hw: 1, mock: 1.5, essay: 1.5, help: 0.4 };
export const Z80 = 1.2816;

// ---------- номера и максимальные баллы ----------
const range = (a, b, f) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, f(a + i)]);
export const SPECS = {
  ege: SPEC, rege: RUS_SPEC, iege: INF_SPEC, roge: ROGE_SPEC,
  base: range(1, 21, () => 1),
  oge: range(1, 25, (n) => (n <= 19 ? 1 : 2)), // ОГЭ математика 2026: №1–19 по 1 баллу, №20–25 по 2 — 31 балл
  ioge: range(1, 16, (n) => ({ 13: 2, 14: 3, 15: 2, 16: 2 })[n] || 1), // ОГЭ информатика 2026: 21 балл (content/inf/spec_oge.json)
};
// ---------- шкалы ----------
// ЕГЭ: тестовые баллы — те же шкалы, что в пробниках (mock.js): профиль (шкала 2026 года, 32 первичных балла — v149), русский 2026, информатика 2026.
// Отметки ОГЭ 2026 — письмо Рособрнадзора от 25.02.2026 № 02-20 (rulaws.ru/acts/Pismo-Rosobrnadzora-ot-25.02.2026-N-02-20/):
//   математика «3» — 8–14, «4» — 15–21, «5» — 22–31 (для «3» — не меньше 2 баллов за геометрию; в прогнозе это условие не проверяем);
//   информатика «3» — 5–10, «4» — 11–16, «5» — 17–21; русский — rogeMark (mock.js, с условием о грамотности ГК1–ГК4).
// ЕГЭ база 2026: «3» — 7–11, «4» — 12–16, «5» — 17–21 (vesti.ru/vj/bally-egeh-matematika).
const MARKS = { oge: [[0, 2], [8, 3], [15, 4], [22, 5]], ioge: [[0, 2], [5, 3], [11, 4], [17, 5]], base: [[0, 2], [7, 3], [12, 4], [17, 5]] };
const markOf = (T, p) => { let m = 2; for (const [from, mk] of T) if (p >= from) m = mk; return m; };
export const KIND = { ege: "test", rege: "test", iege: "test", base: "mark", oge: "mark", ioge: "mark", roge: "mark" };
const TEST = { ege: SCALE, rege: RUS_SCALE, iege: INF_SCALE };
export const maxOf = (exam) => SPECS[exam].reduce((s, x) => s + x[1], 0);
/** первичный балл → тестовый (ЕГЭ) или отметка «2»–«5» */
export function convert(exam, primary) {
  const q = Math.max(0, Math.min(maxOf(exam), Math.round(primary)));
  if (TEST[exam]) return TEST[exam][q];
  if (exam === "roge") return rogeMark(q);
  return markOf(MARKS[exam], q);
}
/** номер с кратким ответом (для априорного уровня: развёрнутые ответы обычно даются хуже) */
const isPart1 = (exam, n) => (exam === "roge" ? n >= 2 && n <= 12 : PART1(exam, n));

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const decay = (at, t) => Math.pow(0.5, Math.max(0, (t - (at || t)) / DAY) / HALF_LIFE);

/**
 * Расчёт прогноза по наблюдениям. obs — [{ n, x ∈ [0;1] (доля баллов), w (вес источника), at (время) }].
 * Возвращает ожидаемый первичный балл с интервалом, перевод в шкалу, данные по номерам и 3 номера с наибольшим приростом.
 */
export function forecastMath(exam, obs, { t = now() } = {}) {
  if (!SPECS[exam]) throw Err(400, "bad_exam", "Неизвестный экзамен");
  const spec = SPECS[exam], max = maxOf(exam), byN = new Map(spec.map(([n, m]) => [n, { n, max: m, sw: 0, swx: 0, cnt: 0, last: 0 }]));
  let SW = 0, SWX = 0, cnt = 0;
  for (const o of obs || []) {
    const r = byN.get(+o.n); if (!r) continue; const x = clamp(+o.x || 0, 0, 1), w = (o.w || 1) * decay(o.at, t); if (!(w > 0)) continue;
    r.sw += w; r.swx += w * x; r.cnt++; r.last = Math.max(r.last, o.at || 0); SW += w; SWX += w * x; cnt++;
  }
  const G = (SWX + PRIOR_K * 0.5) / (SW + PRIOR_K); // общий уровень ученика (с осторожным центром 0,5)
  const K = PRIOR_K;
  let E = 0, noise = 0, sdSum = 0, varSum = 0;
  const nums = [...byN.values()].map((r) => {
    const p0 = clamp(isPart1(exam, r.n) ? G : 0.6 * G * G, 0.03, 0.97); // развёрнутый ответ: у сильного ≈ 0,5, у среднего ≈ 0,15
    const a = K * p0 + r.swx, b = K * (1 - p0) + (r.sw - r.swx), p = a / (a + b), v = (a * b) / ((a + b) ** 2 * (a + b + 1));
    // «везение на экзамене»: номер в m баллов — как m независимых попыток; неопределённость p — общая для всех баллов номера
    E += r.max * p; noise += r.max * p * (1 - p); sdSum += r.max * Math.sqrt(v); varSum += r.max * r.max * v;
    return { n: r.n, max: r.max, p: Math.round(p * 1000) / 1000, exp: Math.round(r.max * p * 100) / 100, obs: r.cnt, last: r.last, sd: Math.sqrt(v) };
  });
  const sd = Math.sqrt(noise + 0.5 * sdSum * sdSum + 0.5 * varSum);
  const lo = clamp(E - Z80 * sd, 0, max), hi = clamp(E + Z80 * sd, 0, max);
  // уверенность: сколько наблюдений и какая доля БАЛЛОВ экзамена покрыта данными (сочинение на 20 баллов важнее тестового номера)
  const covered = nums.filter((x) => x.obs > 0).length, cov = nums.filter((x) => x.obs > 0).reduce((s, x) => s + x.max, 0) / max;
  const confidence = cnt < 10 || cov < 0.3 ? "low" : cnt >= 40 && cov >= 0.75 ? "high" : "mid";
  // что даст больше всего баллов: реалистичный рост доли верных (до +0,4, не выше 0,9) по каждому номеру
  const top = nums.map((x) => { const tgt = Math.max(x.p, Math.min(0.9, x.p + 0.4)), gain = x.max * (tgt - x.p);
      return { n: x.n, max: x.max, p: x.p, obs: x.obs, gain: Math.round(gain * 100) / 100, gainScore: convert(exam, E + gain) - convert(exam, E) }; })
    .filter((x) => x.gain >= 0.05).sort((a, b) => b.gain - a.gain || a.p - b.p || a.n - b.n).slice(0, 3);
  const r1 = (x) => Math.round(x * 10) / 10;
  return { exam, kind: KIND[exam], max, level: Math.round(G * 1000) / 1000,
    primary: { mean: r1(E), lo: r1(lo), hi: r1(hi), sd: r1(sd) },
    score: { mean: convert(exam, E), lo: convert(exam, lo), hi: convert(exam, hi), max: KIND[exam] === "test" ? 100 : 5 },
    confidence, obs: cnt, covered, total: nums.length, coverage: Math.round(cov * 100) / 100, nums: nums.map(({ sd: _s, ...x }) => x), top };
}

// ---------- сбор наблюдений из таблиц ----------
/** наблюдения ученика по всем экзаменам: { exam: [{ n, x, w, at, src }] } */
export function observations(uid, exams) {
  const want = new Set(exams), out = Object.fromEntries(exams.map((e) => [e, []])), push = (exam, o) => { if (want.has(exam)) out[exam].push(o); };
  // ДЗ: отметка репетитора важнее автопроверки; «не получилось» без ошибки — четверть балла; пустой ответ в сданной работе (часть 1) — 0
  const rows = db.prepare("SELECT i.exam, i.n, i.result, i.auto, i.hard, i.student_answer, i.done_at, h.finished_at, h.created_at FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE h.student_id=?").all(uid);
  for (const r of rows) {
    if (!want.has(r.exam)) continue; const fin = r.finished_at > 0, mark = r.result || (fin ? r.auto : ""), at = r.done_at || r.finished_at || r.created_at;
    let x = null;
    if (mark === "ok") x = 1; else if (mark === "bad") x = 0; else if (r.hard) x = 0.25;
    else if (fin && PART1(r.exam, r.n) && !String(r.student_answer || "").trim()) x = 0;
    if (x !== null) push(r.exam, { n: r.n, x, w: W.hw, at, src: "hw" });
  }
  // пробники
  for (const exam of exams) for (const m of mockScores(uid, exam)) for (const [n, v] of Object.entries(m.per)) push(exam, { n: +n, x: v.max ? v.p / v.max : 0, w: W.mock, at: m.at, src: "mock" });
  // сочинения, проверенные репетитором: ЕГЭ №27 (22 балла); ОГЭ №13 — сочинение (7) и, если стоит, грамотность (13)
  for (const e of db.prepare("SELECT exam, total, joint, checked_at, yr FROM essays WHERE student_id=? AND status='checked' AND total IS NOT NULL").all(uid)) {
    const S = essaySet(e.exam, e.yr || 2026) || { max: 7, jointMax: 13 }; // v146: максимум — по году критериев работы (ОГЭ-2027: 8 + 13)
    if (e.exam === "rege") push("rege", { n: 27, x: e.total / 22, w: W.essay, at: e.checked_at, src: "essay" });
    if (e.exam === "roge") push("roge", { n: 13, x: Math.min(1, e.joint === null || e.joint === undefined ? e.total / S.max : (e.total + e.joint) / (S.max + S.jointMax)), w: W.essay, at: e.checked_at, src: "essay" });
  }
  // банк: задачи, которые ученик разбирал с «Помощником»
  for (const h of db.prepare("SELECT task, day FROM help_sessions WHERE user_id=?").all(uid)) {
    const id = String(h.task || "").split(":")[0]; if (!ID_RX.test(id)) continue;
    const m = id.match(/(\d\d)-/), exam = examOfId(id); if (!m) continue;
    push(exam, { n: +m[1], x: 0.35, w: W.help, at: Date.parse(h.day) || 0, src: "help" });
  }
  return out;
}

const DEFAULT = { math: "ege", rus: "rege", inf: "iege" };
/** прогноз для ученика: exam — конкретный экзамен, иначе — экзамен предмета subj с самыми свежими результатами */
export function forecastFor(uid, { exam = "", subj = "" } = {}) {
  const s = subj && DEFAULT[subj] ? subj : isExam(exam) ? subjOf(exam) : "math";
  const list = examsOf(s).filter((e) => SPECS[e]), obs = observations(uid, list), t = now();
  let ex = isExam(exam) && list.includes(exam) ? exam : "";
  if (!ex) {
    let st = null; try { st = db.prepare("SELECT exam FROM study WHERE user_id=?").get(uid); } catch {}
    const pref = st && list.includes(st.exam) ? st.exam : DEFAULT[s];
    // экзамен, к которому ученик готовился последним (по самому свежему результату); при равенстве — где больше данных
    const last = (e) => obs[e].reduce((m, o) => Math.max(m, o.at || 0), 0);
    ex = list.slice().sort((a, b) => last(b) - last(a) || obs[b].length - obs[a].length || (b === pref) - (a === pref))[0];
    if (!obs[ex].length) ex = pref;
  }
  const src = { hw: 0, mock: 0, essay: 0, help: 0 }; for (const o of obs[ex]) src[o.src]++;
  const mocks = new Set(obs[ex].filter((o) => o.src === "mock").map((o) => o.at)).size;
  return { ...forecastMath(ex, obs[ex], { t }), subj: s, name: EXAMS[ex].name, sources: { ...src, mock: mocks, mockItems: src.mock }, exams: list.map((e) => ({ exam: e, name: EXAMS[e].name, obs: obs[e].length })), at: t };
}

/** GET /api/forecast?subj=math|rus|inf&exam=…&student=<id ученика> (репетитору — только своего ученика по активной связи) */
export function forecastRoute(m, p, url, u) {
  if (p !== "/api/forecast" || m !== "GET") return undefined;
  const q = url.searchParams, student = String(q.get("student") || "").slice(0, 40);
  let uid = u.id;
  if (student && student !== u.id) {
    if (u.role === "student" || !activeLink(u.id, student)) throw Err(404, "not_found", "Ученик не найден");
    uid = student;
  }
  return forecastFor(uid, { exam: String(q.get("exam") || ""), subj: String(q.get("subj") || "") });
}
