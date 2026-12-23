// v151: «План на сегодня» — 3–5 конкретных дел на день для ученика. Ничего не хранится: план каждый раз считается из уже
// собранных данных, поэтому пункты сами отмечаются выполненными, как только появляется активность.
//   GET /api/plan/today?subj=math[&exam=ege] → { day, subj, exam, examName, items: [...], done, total, allDone, streak, today, daily }
//   пункт: { id, kind: "hw"|"num"|"review"|"goal", title, sub, cur, goal, done, ...ссылка: hw → hwId, num → exam+n, review → subj }
// Источники: hw/hw_items (ДЗ), bank_done (банк: задание впервые решено верно сегодня — ok_at сегодня), review (повторы: last сегодня),
// study.daily (цель дня из онбординга) и study_days (решено сегодня). Только свои данные: user_id всегда из сессии.
// Слабые номера выбираются по состоянию НА НАЧАЛО ДНЯ (задания, впервые открытые сегодня, и сегодняшние верные ответы не считаются),
// поэтому список номеров не «прыгает», пока ученик решает, — пункт просто отмечается выполненным.
import { db, now } from "./db.js";
import { EXAMS, examsOf, isSubj, isExam } from "./exams.js";
import { dayKey, streakOf } from "./study.js";
import { queueSize } from "./review.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
const MSK = 3 * 3600e3, DAY = 864e5;
/** начало дня по Москве (мс) */
export const dayStart = (t = now()) => Date.parse(dayKey(t) + "T00:00:00Z") - MSK;
const OKC = "(i.result='ok' OR (i.result='' AND i.auto='ok'))", BADC = "(i.result='bad' OR (i.result='' AND i.auto='bad'))";
const tryAll = (sql, ...a) => { try { return db.prepare(sql).all(...a); } catch { return []; } };
const tryGet = (sql, ...a) => { try { return db.prepare(sql).get(...a); } catch { return undefined; } };
const PER_NUM = 3; // сколько заданий одного номера — один пункт плана
const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };

/** экзамен предмета: явно запрошенный → экзамен ученика → тот, где больше решено в банке → первый */
function examFor(uid, subj, want) {
  const list = examsOf(subj);
  if (list.includes(want)) return want;
  const st = (tryGet("SELECT exam FROM study WHERE user_id=?", uid) || {}).exam;
  if (list.includes(st)) return st;
  let best = list[0], bn = -1;
  for (const ex of list) { const c = (tryGet("SELECT COUNT(*) c FROM bank_done WHERE user_id=? AND exam=?", uid, ex) || { c: 0 }).c; if (c > bn) { bn = c; best = ex; } }
  return best;
}

/** слабые номера первой части на начало дня: сначала «красные» (меньше 50% верно), потом «жёлтые», потом не начатые */
function weakNums(uid, exam, t0, k) {
  const X = EXAMS[exam], P = new Map();
  const add = (n, done, ok) => { const r = P.get(n) || { done: 0, ok: 0 }; r.done += done || 0; r.ok += ok || 0; P.set(n, r); };
  for (const r of tryAll("SELECT n, COUNT(*) done, SUM(CASE WHEN ok_at>0 AND ok_at<? THEN 1 ELSE 0 END) ok FROM bank_done WHERE user_id=? AND exam=? AND first_at<? GROUP BY n", t0, uid, exam, t0)) add(r.n, r.done, r.ok);
  for (const r of tryAll(`SELECT i.n, SUM(CASE WHEN ${OKC} OR ${BADC} THEN 1 ELSE 0 END) done, SUM(CASE WHEN ${OKC} THEN 1 ELSE 0 END) ok FROM hw h JOIN hw_items i ON i.hw_id=h.id
      WHERE h.student_id=? AND i.exam=? AND i.done_at>0 AND i.done_at<? GROUP BY i.n`, uid, exam, t0)) add(r.n, r.done, r.ok);
  const nums = []; for (let n = 1; n <= X.nums; n++) if (X.part1(n) && !(X.essay || []).includes(n)) nums.push(n);
  const dayNo = Math.floor((t0 + MSK) / DAY);
  const rank = (n) => { const r = P.get(n); if (!r || !r.done) return [2, 0]; const p = r.ok / r.done; if (p >= 0.8 && r.done >= 5) return [3, p]; return [p < 0.5 ? 0 : 1, p]; };
  const fresh = nums.filter((n) => !(P.get(n) || {}).done);
  const order = new Map(fresh.map((n, i) => [n, (i - (dayNo % Math.max(1, fresh.length)) + fresh.length) % fresh.length])); // не начатые — по кругу, каждый день следующий
  const sorted = nums.slice().sort((a, b) => { const A = rank(a), B = rank(b); return A[0] - B[0] || A[1] - B[1] || (order.get(a) ?? 0) - (order.get(b) ?? 0) || a - b; });
  const pick = sorted.filter((n) => rank(n)[0] < 3).slice(0, k);
  return (pick.length ? pick : sorted.slice(0, k)).map((n) => { const r = P.get(n) || { done: 0, ok: 0 }; return { n, done: r.done, ok: r.ok, lvl: rank(n)[0] }; });
}

export function planToday(u, subj, want = "") {
  if (!isSubj(subj)) throw Err(400, "bad_subj", "Неизвестный предмет");
  const uid = u.id, t = now(), t0 = dayStart(t), today = dayKey(t), exams = examsOf(subj), exam = examFor(uid, subj, isExam(want) ? want : "");
  const items = [];
  // 1) ДЗ этого предмета: открытые (просроченные и начатые — первыми) и сданные сегодня (уже галочка)
  const hws = tryAll(`SELECT h.id, h.title, h.due, h.started_at, h.finished_at, h.created_at, (SELECT COUNT(*) FROM hw_items i WHERE i.hw_id=h.id) total,
      (SELECT COUNT(*) FROM hw_items i WHERE i.hw_id=h.id AND (i.student_answer<>'' OR i.done=1)) answered
    FROM hw h WHERE h.student_id=? AND h.closed_at=0 AND (h.finished_at=0 OR h.finished_at>=?) AND h.exam IN (${exams.map(() => "?").join(",")}) ORDER BY h.created_at DESC LIMIT 20`, uid, t0, ...exams);
  hws.sort((a, b) => (!!a.finished_at - !!b.finished_at) || ((b.due && b.due < today) - (a.due && a.due < today)) || (!!b.started_at - !!a.started_at) || b.created_at - a.created_at);
  for (const h of hws.slice(0, 2)) {
    const done = h.finished_at >= t0, over = !done && h.due && h.due < today;
    items.push({ id: "hw:" + h.id, kind: "hw", hwId: h.id, title: `Сдать ДЗ «${h.title}»`, cur: done ? h.total : h.answered, goal: h.total, done, over: !!over,
      sub: done ? "Сдано сегодня" : `${h.answered} из ${h.total} ${plural(h.total, "ответа", "ответов", "ответов")}${h.due ? (over ? " · срок прошёл" : h.due === today ? " · сдать сегодня" : ` · до ${h.due.slice(8)}.${h.due.slice(5, 7)}`) : ""}` });
  }
  const hwOpen = hws.filter((h) => !h.finished_at).length;
  // 2) «Повторить ошибки»: если в очереди есть задания к повтору (или сегодня уже повторяли — пункт остаётся с галочкой)
  let rv = null;
  try {
    const q = queueSize(uid, subj, t), rep = (tryGet("SELECT COUNT(*) c FROM review WHERE user_id=? AND subj=? AND last>=?", uid, subj, t0) || { c: 0 }).c;
    if (q.due > 0 || rep > 0) { const goal = Math.max(1, Math.min(5, q.due + rep)), cur = Math.min(goal, rep);
      rv = { id: "review:" + subj, kind: "review", subj, title: "Повторить ошибки", cur, goal, done: cur >= goal, sub: q.due ? `${q.due} ${plural(q.due, "задание ждёт", "задания ждут", "заданий ждут")} повтора` : "Все ошибки на сегодня повторены" }; }
  } catch {}
  // 3) слабые номера: 2 номера, если пунктов мало, иначе 1
  const k = items.length + (rv ? 1 : 0) >= 2 ? 1 : 2;
  const okToday = new Map(tryAll("SELECT n, COUNT(*) c FROM bank_done WHERE user_id=? AND exam=? AND ok_at>=? GROUP BY n", uid, exam, t0).map((r) => [r.n, r.c]));
  for (const w of weakNums(uid, exam, t0, k)) {
    const cur = Math.min(PER_NUM, okToday.get(w.n) || 0);
    items.push({ id: `num:${exam}:${w.n}`, kind: "num", exam, n: w.n, title: `№${w.n} — ${PER_NUM} ${plural(PER_NUM, "задание", "задания", "заданий")} верно`, cur, goal: PER_NUM, done: cur >= PER_NUM, lvl: w.lvl,
      sub: w.done ? `слабое место: ${w.ok} из ${w.done} верно` : "ещё не решал — начни с него" });
  }
  if (rv) items.push(rv);
  // 4) цель дня из онбординга: сколько заданий в день (по всем предметам — как кольцо «Задания» на главной)
  const daily = Math.max(1, (tryGet("SELECT daily FROM study WHERE user_id=?", uid) || { daily: 10 }).daily || 10);
  const td = (tryGet("SELECT n FROM study_days WHERE user_id=? AND day=?", uid, today) || { n: 0 }).n || 0;
  items.push({ id: "goal", kind: "goal", title: `Цель дня — ${daily} ${plural(daily, "задание", "задания", "заданий")}`, cur: Math.min(daily, td), goal: daily, done: td >= daily, sub: td >= daily ? "Цель выполнена" : `решено ${td} из ${daily}` });
  const done = items.filter((x) => x.done).length;
  let st = { streak: 0 }; try { st = streakOf(uid); } catch {}
  return { day: today, subj, exam, examName: EXAMS[exam].name, items, done, total: items.length, allDone: done === items.length, hwOpen, streak: st.streak, today: td, daily, now: t };
}

export function planRoute(m, p, url, u) {
  if (p !== "/api/plan/today" || m !== "GET") return undefined;
  if (u.role !== "student") throw Err(403, "forbidden", "План на сегодня — для учеников");
  return planToday(u, String(url.searchParams.get("subj") || "math"), String(url.searchParams.get("exam") || ""));
}
