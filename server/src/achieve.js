// v150. Достижения ученика: значки за решённые задания банка, серию дней, освоенные номера и пробники.
// Значок, полученный один раз, остаётся навсегда (дата получения — в achieve). «Новые» (fresh) отдаются один раз — для всплывашки.
import { db, now } from "./db.js";
import { subjOf, EXAM_RU } from "./exams.js";
import { totals } from "./bankprog.js";
import { streakOf } from "./study.js";

db.exec(`CREATE TABLE IF NOT EXISTS achieve(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY(user_id, badge)
);`);

/** [id, группа, значок, название, условие, источник значения, цель] */
export const BADGES = [
  ["first", "bank", "🎯", "Первый шаг", "Решить верно первое задание в банке", "correct", 1],
  ["c10", "bank", "✏️", "Разминка", "10 верно решённых заданий", "correct", 10],
  ["c50", "bank", "📗", "В ритме", "50 верно решённых заданий", "correct", 50],
  ["c100", "bank", "💯", "Сотня", "100 верно решённых заданий", "correct", 100],
  ["c500", "bank", "🏔️", "Пятьсот вершин", "500 верно решённых заданий", "correct", 500],
  ["day10", "bank", "⚡", "Продуктивный день", "10 заданий верно за один день", "today", 10],
  ["fix5", "bank", "🛠️", "Работа над ошибками", "Исправить 5 заданий, где сначала ошибся", "fixed", 5],
  ["s3", "streak", "🔥", "Три дня подряд", "Заниматься 3 дня подряд", "best", 3],
  ["s7", "streak", "🗓️", "Неделя без пропусков", "Заниматься 7 дней подряд", "best", 7],
  ["s30", "streak", "🏆", "Месяц силы воли", "Заниматься 30 дней подряд", "best", 30],
  ["m1", "master", "🎓", "Номер освоен", "10 верных решений в одном номере при точности от 80 %", "mastered", 1],
  ["m5", "master", "🧠", "Пять номеров", "Освоить 5 номеров экзамена", "mastered", 5],
  ["mock1", "mock", "📝", "Как на экзамене", "Завершить первый пробный экзамен", "mocks", 1],
  ["mock5", "mock", "🎖️", "Пять пробников", "Завершить 5 пробных экзаменов", "mocks", 5],
  ["multi", "bank", "🌈", "Разносторонний", "Решать задания по двум предметам", "subjects", 2],
];
export const GROUPS = { bank: "Задания", streak: "Серия дней", master: "Мастерство", mock: "Пробники" };

function stats(uid) {
  const T = totals(uid), S = streakOf(uid);
  const mocks = db.prepare("SELECT COUNT(*) c FROM mocks WHERE user_id=? AND finished_at>0").get(uid).c;
  const subjects = new Set(Object.entries(T.byExam).filter(([, v]) => v.correct > 0).map(([ex]) => subjOf(ex))).size;
  return { correct: T.correct, solved: T.solved, today: T.today, fixed: T.fixed, mastered: T.mastered.length, masteredList: T.mastered, streak: S.streak, best: S.best, mocks, subjects, byExam: T.byExam };
}

/** Все значки с прогрессом; новые записываются в achieve и возвращаются в fresh */
export function syncBadges(uid) {
  const st = stats(uid), have = new Map(db.prepare("SELECT badge, at FROM achieve WHERE user_id=?").all(uid).map((r) => [r.badge, r.at]));
  const t = now(), fresh = [], ins = db.prepare("INSERT OR IGNORE INTO achieve(user_id,badge,at) VALUES(?,?,?)");
  const list = BADGES.map(([id, group, icon, title, desc, key, goal]) => {
    const value = Math.min(goal, st[key] || 0);
    let at = have.get(id) || 0;
    if (!at && value >= goal) { ins.run(uid, id, t); at = t; fresh.push(id); }
    return { id, group, icon, title, desc, goal, value, earned: !!at, at };
  });
  return { badges: list, fresh: list.filter((b) => fresh.includes(b.id)), stats: st };
}

const masterName = (m) => `${EXAM_RU(m.exam)} №${m.n}`;
export function achievements(uid) {
  const r = syncBadges(uid), st = r.stats;
  return { badges: r.badges, fresh: r.fresh, groups: GROUPS, earned: r.badges.filter((b) => b.earned).length, total: r.badges.length,
    stats: { correct: st.correct, solved: st.solved, today: st.today, streak: st.streak, best: st.best, mocks: st.mocks, mastered: st.masteredList.map(masterName).slice(0, 30) } };
}

/** Короткая сводка для главной ученика: последние значки и ближайшая цель */
export function homeSummary(uid) {
  const r = syncBadges(uid), st = r.stats, got = r.badges.filter((b) => b.earned).sort((a, b) => b.at - a.at);
  const next = r.badges.filter((b) => !b.earned && b.id !== "multi" && (b.group !== "mock" || b.value > 0)).sort((a, b) => b.value / b.goal - a.value / a.goal || a.goal - b.goal)[0] || null;
  return { earned: got.length, total: r.badges.length, recent: got.slice(0, 4), next, fresh: r.fresh,
    stats: { correct: st.correct, solved: st.solved, today: st.today, streak: st.streak, best: st.best, mocks: st.mocks, mastered: st.mastered },
    hint: next ? `${next.value} из ${next.goal} — осталось ${next.goal - next.value}` : "Все значки собраны" };
}

export function achieveRoute(m, p, url, u) {
  if (m !== "GET") return undefined;
  if (p === "/api/achievements") return achievements(u.id);
  if (p === "/api/achievements/home") return homeSummary(u.id);
  return undefined;
}
