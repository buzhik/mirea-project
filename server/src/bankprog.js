// v150. Прогресс ученика в банке заданий: что решал, что решено верно, где ошибки.
// Отметку ставит клиент после проверки ответа («Проверить ответ» в банке, задание дня, тренажёр информатики).
// Решённое задание засчитывается в дневную активность и серию дней (addActivity из study.js).
import { db, now } from "./db.js";
import { isExam, maxNum } from "./exams.js";
import { bankById, bankIndex, bankAll, bankMeta } from "./bank/index.js";
import { addActivity, dayKey } from "./study.js";

db.exec(`CREATE TABLE IF NOT EXISTS bank_done(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  exam TEXT NOT NULL,
  n INTEGER NOT NULL,
  ok INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0,
  fails INTEGER NOT NULL DEFAULT 0,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  ok_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, task_id)
);
CREATE INDEX IF NOT EXISTS bank_done_num ON bank_done(user_id, exam, n);
CREATE INDEX IF NOT EXISTS bank_done_ok ON bank_done(user_id, ok_at);`);

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
export const MY = ["todo", "done", "wrong"];
/** состояние задания для клиента: done — последний ответ верный, wrong — последний ответ неверный */
const myOf = (r) => (!r ? "" : r.ok ? "done" : "wrong");

// не больше 120 отметок в минуту на человека — защита от накрутки серии и базы
const hits = new Map();
const tooFast = (uid) => { const t = now(), a = (hits.get(uid) || []).filter((x) => t - x < 60e3); a.push(t); hits.set(uid, a); if (hits.size > 20000) hits.clear(); return a.length > 120; };

/**
 * Отметить попытку: { exam, n, id, ok }. Код задания должен принадлежать этому экзамену и номеру.
 * Возвращает { id, my, tries, fails, first, progress: { solved, correct, total } } (first — задание решено верно впервые).
 */
export function markTask(uid, b = {}, freeMax = 0) {
  const exam = String(b.exam || ""), n = Math.floor(+b.n), id = String(b.id || "").toUpperCase().slice(0, 40), ok = b.ok === true || b.ok === 1 || b.ok === "1";
  if (!isExam(exam)) throw Err(400, "bad_exam", "Неизвестный экзамен");
  if (!(n >= 1 && n <= maxNum(exam))) throw Err(400, "bad_num", "Неверный номер задания");
  const it = bankById(id);
  if (!it || it.exam !== exam || +it.n !== n || bankIndex(it) < 0) throw Err(400, "bad_task", "Задание не найдено в этом номере");
  if (tooFast(uid)) throw Err(429, "rate_limited", "Слишком много ответов подряд. Подождите минуту.");
  const t = now(), prev = db.prepare("SELECT * FROM bank_done WHERE user_id=? AND task_id=?").get(uid, it.id);
  if (!prev) db.prepare("INSERT INTO bank_done(user_id,task_id,exam,n,ok,tries,fails,first_at,last_at,ok_at) VALUES(?,?,?,?,?,1,?,?,?,?)").run(uid, it.id, exam, n, ok ? 1 : 0, ok ? 0 : 1, t, t, ok ? t : 0);
  else db.prepare("UPDATE bank_done SET ok=?, tries=MIN(100000,tries+1), fails=MIN(100000,fails+?), last_at=?, ok_at=CASE WHEN ok_at=0 AND ? THEN ? ELSE ok_at END WHERE user_id=? AND task_id=?").run(ok ? 1 : 0, ok ? 0 : 1, t, ok ? 1 : 0, t, uid, it.id);
  // в серию: верное решение (повторное — только если сегодня ещё не засчитывали это задание)
  if (ok && (!prev || !prev.ok || dayKey(prev.last_at) !== dayKey(t))) addActivity(uid, 1);
  const r = db.prepare("SELECT * FROM bank_done WHERE user_id=? AND task_id=?").get(uid, it.id);
  return { id: it.id, exam, n, my: myOf(r), tries: r.tries, fails: r.fails, first: ok && !(prev && prev.ok_at), progress: numProgress(uid, exam, n, freeMax) };
}

/** Отметки номера: Map(task_id → "done" | "wrong") */
export function bankMarks(uid, exam, n) {
  return new Map(db.prepare("SELECT task_id, ok FROM bank_done WHERE user_id=? AND exam=? AND n=?").all(uid, exam, +n).map((r) => [r.task_id, myOf(r)]));
}

/** Фильтр списка банка по прогрессу: todo — не решал, done — решено, wrong — ошибки. Пусто — без фильтра (null) */
export function bankPick(uid, exam, n, my) {
  if (!MY.includes(my)) return null;
  const mk = bankMarks(uid, exam, n);
  if (my === "todo") return (x) => !mk.has(x.id);
  return (x) => mk.get(x.id) === my;
}

const freeTotal = (count, freeMax) => (freeMax > 0 ? Math.min(count, freeMax) : count);
function numProgress(uid, exam, n, freeMax = 0) {
  const r = db.prepare("SELECT COUNT(*) s, COALESCE(SUM(ok),0) c FROM bank_done WHERE user_id=? AND exam=? AND n=?").get(uid, exam, +n);
  const total = bankAll(exam, n).length;
  return { solved: r.s, correct: r.c, wrong: r.s - r.c, total, avail: freeTotal(total, freeMax) };
}

/** Прогресс по номерам экзамена: { exam, nums: { n: { solved, correct, wrong, total, avail } }, solved, correct } */
export function progress(uid, exam, freeMax = 0) {
  const M = bankMeta()[exam] || {}, nums = {};
  for (const n of Object.keys(M)) nums[n] = { solved: 0, correct: 0, wrong: 0, total: M[n].count, avail: freeTotal(M[n].count, freeMax) };
  let solved = 0, correct = 0;
  for (const r of db.prepare("SELECT n, COUNT(*) s, SUM(ok) c FROM bank_done WHERE user_id=? AND exam=? GROUP BY n").all(uid, exam)) {
    const o = nums[r.n] || (nums[r.n] = { solved: 0, correct: 0, wrong: 0, total: 0, avail: 0 });
    o.solved = r.s; o.correct = r.c; o.wrong = r.s - r.c; solved += r.s; correct += r.c;
  }
  return { exam, nums, solved, correct };
}

/** Итоги для достижений: решено (верно), с ошибками, исправлено, освоенные номера, по экзаменам */
export function totals(uid) {
  const a = db.prepare("SELECT COUNT(*) s, COALESCE(SUM(ok),0) c, COALESCE(SUM(CASE WHEN ok=1 AND fails>0 THEN 1 ELSE 0 END),0) fixed, COALESCE(SUM(ok_at>=?),0) today FROM bank_done WHERE user_id=?").get(Date.parse(dayKey() + "T00:00:00+03:00"), uid);
  const by = {}; for (const r of db.prepare("SELECT exam, COUNT(*) s, SUM(ok) c FROM bank_done WHERE user_id=? GROUP BY exam").all(uid)) by[r.exam] = { solved: r.s, correct: r.c };
  // номер освоен: верно решено не меньше 10 заданий (или все задания номера) и точность от 80 %
  const mastered = db.prepare("SELECT exam, n, COUNT(*) s, SUM(ok) c FROM bank_done WHERE user_id=? GROUP BY exam, n").all(uid)
    .filter((r) => r.c >= Math.min(10, Math.max(1, bankAll(r.exam, r.n).length)) && r.c / r.s >= 0.8).map((r) => ({ exam: r.exam, n: r.n, correct: r.c }));
  return { solved: a.s, correct: a.c, fixed: a.fixed, today: a.today, byExam: by, mastered };
}
