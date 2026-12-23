// v146. «Работа над ошибками» и карточки на сервере — интервальные повторения по FSRS (server/src/fsrs.js).
//
// 1) Очередь ошибок ученика (таблица review). Каждое задание банка с кратким ответом, на которое ученик ответил неверно
//    в ДЗ (автопроверка или отметка репетитора «ошибка») или в пробнике, попадает в очередь своего предмета и сразу готово
//    к повтору. На главной ученика — блок «Повторить ошибки (N)»: верный ответ — оценка «Хорошо» (интервал растёт: 3 дня,
//    затем дольше), неверный — «Снова» (сброс: следующий повтор завтра). Новая ошибка в ДЗ по тому же заданию снова
//    ставит его «на сегодня»; верный ответ в ДЗ — тоже повтор. Ключ — (ученик, код задания, номер): у блока ОГЭ 1–5 пять заданий.
//    Репетитор видит размер очереди каждого ученика («Аналитика группы») и одной кнопкой выдаёт «Работу над ошибками» как ДЗ.
// 2) Карточки (public/js/cards.js): прогресс по карточкам — на сервере (card_srs), по FSRS; коробки 0–3 («выучено») сохранены
//    для вида. Браузер шлёт повторы пачкой (/api/cards/sync) и держит очередь неотправленных, пока нет сети; при первом входе
//    переносит старый прогресс из браузера (import).
import { db, now } from "./db.js";
import { review as fsrs, newCard, retrievability, State, Rating, DAY } from "./fsrs.js";
import { bankById } from "./bank/index.js";
import { subjOf, PART1, isSubj, subjId, EXAM_RU } from "./exams.js";
import { sameAnswer, enrolledLink, createHwFor } from "./hw.js";
import { fileLinks } from "./inf-file-route.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });

db.exec(`
CREATE TABLE IF NOT EXISTS review(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subj TEXT NOT NULL,
  exam TEXT NOT NULL,
  task_id TEXT NOT NULL,
  n INTEGER NOT NULL,
  src TEXT NOT NULL DEFAULT 'hw',
  state INTEGER NOT NULL DEFAULT 0,
  s REAL NOT NULL DEFAULT 0,
  d REAL NOT NULL DEFAULT 0,
  due INTEGER NOT NULL,
  last INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  added_at INTEGER NOT NULL,
  UNIQUE(user_id, task_id, n)
);
CREATE INDEX IF NOT EXISTS review_due ON review(user_id, subj, due);
CREATE TABLE IF NOT EXISTS card_srs(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  deck TEXT NOT NULL,
  k INTEGER NOT NULL,
  box INTEGER NOT NULL DEFAULT 0,
  state INTEGER NOT NULL DEFAULT 0,
  s REAL NOT NULL DEFAULT 0,
  d REAL NOT NULL DEFAULT 0,
  due INTEGER NOT NULL DEFAULT 0,
  last INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, deck, k)
);
CREATE TABLE IF NOT EXISTS card_srs_meta(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, imported_at INTEGER NOT NULL DEFAULT 0);
`);

const cardOf = (r) => ({ state: r.state, s: r.s, d: r.d, due: r.due, last: r.last, reps: r.reps, lapses: r.lapses });
/** задание банка (или задание блока ОГЭ 1–5 с номером n) → { exam, n, text, answer, solution, fig, ctx, cfig, ordered } */
export function taskOf(taskId, n) {
  const it = bankById(taskId); if (!it) return null;
  if (it.block) { const q = (it.block.tasks || []).find((x) => +x.n === +n); return q ? { exam: it.exam, n: q.n, text: q.text, answer: q.answer, solution: q.solution, fig: q.fig, ctx: it.block.context || "", cfig: it.block.fig, it } : null; }
  return { exam: it.exam, n: it.n, text: it.text, answer: it.answer, solution: it.solution, fig: it.fig, ctx: "", cfig: null, ordered: !!it.ordered, it };
}
const checkable = (exam, n, taskId) => { if (!PART1(exam, n)) return false; const t = taskOf(taskId, n); return !!(t && String(t.answer || "").trim()); };

const getRow = db.prepare("SELECT * FROM review WHERE user_id=? AND task_id=? AND n=?");
const putRow = db.prepare("UPDATE review SET state=?, s=?, d=?, due=?, last=?, reps=?, lapses=? WHERE id=?");
/** ошибка в задании (ДЗ, пробник): новое — в очередь «на сейчас»; уже в очереди — оценка «Снова» и снова «на сейчас» */
export function addMistake(userId, exam, taskId, n, src = "hw", at = now()) {
  taskId = String(taskId || "").toUpperCase(); n = +n;
  if (!taskId || !checkable(exam, n, taskId)) return false;
  const r = getRow.get(userId, taskId, n);
  if (!r) { db.prepare("INSERT INTO review(user_id,subj,exam,task_id,n,src,due,added_at) VALUES(?,?,?,?,?,?,?,?)").run(userId, subjOf(exam), exam, taskId, n, src, at, at); return true; }
  if (r.state === State.New) { if (r.due > at) db.prepare("UPDATE review SET due=? WHERE id=?").run(at, r.id); return true; }
  const c = fsrs(cardOf(r), Rating.Again, Math.max(at, r.last)).card;
  putRow.run(c.state, c.s, c.d, Math.min(c.due, at), c.last, c.reps, c.lapses, r.id);
  return true;
}
/** верный ответ на задание из очереди вне очереди (в ДЗ) — повтор с оценкой «Хорошо» */
export function addSuccess(userId, taskId, n, at = now()) {
  const r = getRow.get(userId, String(taskId || "").toUpperCase(), +n); if (!r) return false;
  const c = fsrs(cardOf(r), Rating.Good, Math.max(at, r.last)).card;
  putRow.run(c.state, c.s, c.d, c.due, c.last, c.reps, c.lapses, r.id); return true;
}

/** ДЗ сдано (или репетитор поставил «верно/ошибка»): ошибки — в очередь, верные ответы по заданиям из очереди — повтор */
export function reviewFromHw(hwId) {
  const h = db.prepare("SELECT id, student_id, finished_at FROM hw WHERE id=?").get(hwId); if (!h) return 0;
  let k = 0; const at = h.finished_at || now();
  for (const i of db.prepare("SELECT * FROM hw_items WHERE hw_id=? AND task_id<>''").all(h.id)) {
    const eff = i.result || i.auto; if (!eff || !String(i.student_answer || "").trim() && i.result !== "bad") continue;
    if (eff === "bad") { if (addMistake(h.student_id, i.exam, i.task_id, i.n, "hw", at)) k++; }
    else if (eff === "ok") addSuccess(h.student_id, i.task_id, i.n, at);
  }
  return k;
}
/** одно задание ДЗ: репетитор отметил «ошибка» или «верно» после сдачи */
export function reviewFromItem(itemId) {
  const i = db.prepare("SELECT i.*, h.student_id, h.finished_at FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE i.id=?").get(itemId);
  if (!i || !i.task_id || !(i.finished_at > 0)) return false;
  if (i.result === "bad") return addMistake(i.student_id, i.exam, i.task_id, i.n, "hw");
  if (i.result === "ok") { // репетитор засчитал ответ: ошибка, ещё ни разу не повторённая, из очереди уходит
    const r = getRow.get(i.student_id, String(i.task_id).toUpperCase(), +i.n);
    if (r && r.state === State.New && r.reps === 0) { db.prepare("DELETE FROM review WHERE id=?").run(r.id); return true; }
    return addSuccess(i.student_id, i.task_id, i.n); }
  return false;
}
/** пробник сдан: задания с кратким ответом, где ответ дан и баллов меньше максимума */
export function reviewFromMock(userId, exam, tasks, autoPts, answers, spec, at = now()) {
  let k = 0; const max = new Map((spec || []).map(([n, m]) => [n, m]));
  for (const t of tasks || []) {
    const p = autoPts[t.n]; if (p === undefined || !t.id) continue;
    if (!String((answers || {})[t.n] || "").trim()) continue;
    if (p < (max.get(t.n) || 1)) { const it = bankById(t.id); if (it && addMistake(userId, exam, it.id, it.block ? t.n : it.n, "mock", at)) k++; }
    else addSuccess(userId, t.id, t.n, at);
  }
  return k;
}

/** размер очереди: { due, total } ученика по предмету */
export function queueSize(userId, subj, at = now()) {
  const r = db.prepare("SELECT COUNT(*) total, SUM(CASE WHEN due<=? THEN 1 ELSE 0 END) due FROM review WHERE user_id=? AND subj=?").get(at, userId, subjId(subj));
  return { due: r.due || 0, total: r.total || 0 };
}
/** очереди нескольких учеников сразу: Map(id → { due, total }) */
export function queueSizes(ids, subj, at = now()) {
  const out = new Map(ids.map((id) => [id, { due: 0, total: 0 }])); if (!ids.length) return out;
  const q = db.prepare(`SELECT user_id, COUNT(*) total, SUM(CASE WHEN due<=? THEN 1 ELSE 0 END) due FROM review WHERE subj=? AND user_id IN (${ids.map(() => "?").join(",")}) GROUP BY user_id`);
  for (const r of q.all(at, subjId(subj), ...ids)) out.set(r.user_id, { due: r.due || 0, total: r.total || 0 });
  return out;
}
const pubTask = (r, withAnswer) => {
  const t = taskOf(r.task_id, r.n); if (!t) return null;
  return { id: r.id, taskId: r.task_id, exam: r.exam, n: r.n, label: `${EXAM_RU(r.exam)} №${r.n}`, text: t.text, fig: t.fig || null, ctx: t.ctx, cfig: t.cfig || null,
    ...(/^I[EO]/.test(r.task_id) ? { files: fileLinks(t.it) || undefined } : {}), reps: r.reps, lapses: r.lapses, src: r.src, due: r.due,
    ...(withAnswer ? { answer: t.answer, solution: t.solution } : {}) };
};
/** очередь ученика: к повтору сейчас (самые «забытые» первыми) */
function listQueue(u, subj, limit = 20) {
  const t = now(), rows = db.prepare("SELECT * FROM review WHERE user_id=? AND subj=? AND due<=? ORDER BY due LIMIT 200").all(u.id, subjId(subj), t);
  rows.sort((a, b) => retrievability(cardOf(a), t) - retrievability(cardOf(b), t) || a.due - b.due);
  const items = []; for (const r of rows) { const x = pubTask(r, false); if (x) items.push(x); if (items.length >= limit) break; }
  const next = db.prepare("SELECT MIN(due) t FROM review WHERE user_id=? AND subj=? AND due>?").get(u.id, subjId(subj), t).t || 0;
  return { subj: subjId(subj), ...queueSize(u.id, subj, t), next, items, now: t };
}
function answerQueue(u, b) {
  const r = db.prepare("SELECT * FROM review WHERE id=? AND user_id=?").get(+b.id || 0, u.id); if (!r) throw Err(404, "not_found", "Задание не найдено в очереди");
  const t = taskOf(r.task_id, r.n); if (!t) throw Err(404, "not_found", "Задание не найдено");
  const mine = String(b.answer ?? "").trim().slice(0, 200), ok = !!mine && sameAnswer(mine, t.answer, { exam: r.exam, ordered: !!t.ordered });
  // v151: задание ещё не пора повторять — значит, ответ уже засчитан (двойное нажатие, повтор запроса после обрыва связи, вторая вкладка).
  // Раньше каждый повтор снова двигал интервал: один верный ответ засчитывался дважды и задание уходило на лишние дни
  if (r.due > now() && r.last > 0) return { ok, answer: t.answer, solution: t.solution, interval: Math.max(1, Math.round((r.due - r.last) / DAY)), nextAt: r.due, repeat: true, ...queueSize(u.id, r.subj) };
  const at = Math.max(now(), r.last), res = fsrs(cardOf(r), ok ? Rating.Good : Rating.Again, at);
  putRow.run(res.card.state, res.card.s, res.card.d, res.card.due, res.card.last, res.card.reps, res.card.lapses, r.id);
  // v151: due здесь всегда перекрывался размером очереди (...queueSize даёт due: число) — дата следующего повтора не доходила до ученика. Дата — в nextAt
  return { ok, answer: t.answer, solution: t.solution, interval: res.interval, nextAt: res.card.due, ...queueSize(u.id, r.subj) };
}
/** репетитор: «Работа над ошибками» — ДЗ из очереди ученика (сначала то, что пора повторить), до 20 заданий */
function assignQueue(u, b) {
  if (u.role === "student") throw Err(403, "forbidden", "Выдавать задания может только репетитор");
  const subj = subjId(b.subj), sid = String(b.student_id || "");
  if (!enrolledLink(u.id, sid, subj)) throw Err(404, "not_found", "Ученик не найден в этом предмете");
  const t = now(), rows = db.prepare("SELECT task_id, exam, due FROM review WHERE user_id=? AND subj=? ORDER BY CASE WHEN due<=? THEN 0 ELSE 1 END, due LIMIT 400").all(sid, subj, t);
  if (!rows.length) throw Err(400, "empty", "У ученика нет ошибок в очереди");
  const ids = [], cnt = {}; for (const r of rows) { if (ids.includes(r.task_id)) continue; ids.push(r.task_id); cnt[r.exam] = (cnt[r.exam] || 0) + 1; if (ids.length >= 20) break; }
  const exam = Object.entries(cnt).sort((a, c) => c[1] - a[1])[0][0];
  return createHwFor(u, { student_id: sid, exam, ids, title: "Работа над ошибками", note: "Задания, в которых были ошибки. Реши ещё раз — верные ответы продвинут повторение, ошибки вернутся в очередь.", answers: "after" });
}

// ---------- карточки ----------
const DECK_RX = /^[a-z0-9_-]{1,40}$/i;
const cardsState = (uid) => {
  const o = {}; for (const r of db.prepare("SELECT * FROM card_srs WHERE user_id=?").all(uid)) (o[r.deck] ||= {})[r.k] = { box: r.box, due: r.due, state: r.state, reps: r.reps };
  const m = db.prepare("SELECT imported_at FROM card_srs_meta WHERE user_id=?").get(uid);
  return { cards: o, imported: !!(m && m.imported_at), now: now() };
};
// старая коробка Лейтнера → примерное состояние FSRS (стабильность 1 / 3 / 8 дней)
const BOX_S = [0, 1, 3, 8];
export function cardsSync(uid, b) {
  const t = now(), getC = db.prepare("SELECT * FROM card_srs WHERE user_id=? AND deck=? AND k=?");
  const up = db.prepare("INSERT INTO card_srs(user_id,deck,k,box,state,s,d,due,last,reps,lapses) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,deck,k) DO UPDATE SET box=excluded.box, state=excluded.state, s=excluded.s, d=excluded.d, due=excluded.due, last=excluded.last, reps=excluded.reps, lapses=excluded.lapses");
  db.exec("BEGIN IMMEDIATE");
  try {
    const meta = db.prepare("SELECT imported_at FROM card_srs_meta WHERE user_id=?").get(uid);
    if (b.import && typeof b.import === "object" && !(meta && meta.imported_at)) {
      let n = 0;
      for (const [deck, ks] of Object.entries(b.import)) { if (!DECK_RX.test(deck) || !ks || typeof ks !== "object") continue;
        for (const [k, box0] of Object.entries(ks)) { const kk = Math.floor(+k), box = Math.max(0, Math.min(3, Math.floor(+box0 || 0))); if (!(kk >= 0 && kk < 1000) || !box || getC.get(uid, deck, kk) || ++n > 5000) continue;
          up.run(uid, deck, kk, box, State.Review, BOX_S[box], 5, t + BOX_S[box] * DAY, t, box, 0); } }
    }
    if (b.import !== undefined || (Array.isArray(b.reviews) && b.reviews.length)) db.prepare("INSERT INTO card_srs_meta(user_id,imported_at) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET imported_at=CASE WHEN imported_at>0 THEN imported_at ELSE excluded.imported_at END").run(uid, t);
    const R = (Array.isArray(b.reviews) ? b.reviews.slice(0, 500) : []).filter((x) => x && DECK_RX.test(String(x.deck || "")) && Math.floor(+x.k) >= 0 && Math.floor(+x.k) < 1000)
      .map((x) => ({ deck: String(x.deck), k: Math.floor(+x.k), ok: !!x.ok, at: Math.max(t - 60 * DAY, Math.min(t, Math.floor(+x.at) || t)) })).sort((a, c) => a.at - c.at);
    for (const x of R) {
      const r = getC.get(uid, x.deck, x.k), c0 = r ? cardOf(r) : newCard(x.at), at = Math.max(x.at, c0.last || 0);
      const c = fsrs(c0, x.ok ? Rating.Good : Rating.Again, at).card, box = x.ok ? Math.min(3, (r ? r.box : 0) + 1) : 0;
      up.run(uid, x.deck, x.k, box, c.state, c.s, c.d, c.due, c.last, c.reps, c.lapses);
    }
    db.exec("COMMIT");
  } catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; }
  return cardsState(uid);
}

/** маршруты: /api/review…, /api/cards… (ответ или undefined) */
export function reviewRoute(m, p, url, b, u) {
  if (p === "/api/review" && m === "GET") {
    if (u.role !== "student") throw Err(403, "forbidden", "Очередь ошибок — у ученика");
    const subj = url.searchParams.get("subj"); return listQueue(u, isSubj(subj) ? subj : "math", Math.max(1, Math.min(50, +url.searchParams.get("limit") || 20)));
  }
  if (p === "/api/review/answer" && m === "POST") { if (u.role !== "student") throw Err(403, "forbidden", "Отвечает ученик"); return answerQueue(u, b); }
  if (p === "/api/review/assign" && m === "POST") return assignQueue(u, b);
  if (p === "/api/review/sizes" && m === "GET") { // репетитор: очереди своих учеников предмета
    if (u.role === "student") throw Err(403, "forbidden", "Только для репетитора");
    const subj = subjId(url.searchParams.get("subj")), ids = db.prepare("SELECT student_id, subjs FROM links WHERE tutor_id=? AND status='active'").all(u.id).filter((l) => enrolledLink(u.id, l.student_id, subj)).map((l) => l.student_id);
    return { subj, sizes: Object.fromEntries(queueSizes(ids, subj)) };
  }
  if (p === "/api/cards" && m === "GET") return cardsState(u.id);
  if (p === "/api/cards/sync" && m === "POST") return cardsSync(u.id, b);
  return undefined;
}
export const isReviewPath = (p) => p === "/api/review" || p.startsWith("/api/review/") || p === "/api/cards" || p.startsWith("/api/cards/");
