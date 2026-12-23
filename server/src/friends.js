// v94. Друзья: любой аккаунт (ученик или репетитор) добавляет другого по его ID (8 цифр, как для связи в «ДЗ»).
// Дружба появляется только после согласия второй стороны. Друзей можно позвать в общую доску (board.js).
// Поиска людей по имени или почте нет — чужой человек не найдёт ребёнка, пока тот сам не даст свой ID.
import crypto from "node:crypto";
import { db, now } from "./db.js";
import { emit } from "./events.js";
import { codeOf, fmtCode } from "./hw.js";
import { lookupAdmit } from "./lookups.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
db.exec(`
CREATE TABLE IF NOT EXISTS friends(
  id TEXT PRIMARY KEY,
  pair TEXT NOT NULL UNIQUE,
  a_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  accepted_at INTEGER
);
CREATE INDEX IF NOT EXISTS friends_a ON friends(a_id);
CREATE INDEX IF NOT EXISTS friends_b ON friends(b_id);
`);
export const FRIENDS_MAX = 300, REQ_PER_DAY = 30;
const pairOf = (a, b) => [a, b].sort().join("|");
const roleOf = (u) => (u.role === "student" ? "student" : "tutor");
const userById = (id) => db.prepare("SELECT id,email,role,code,first_name,last_name,blocked_at FROM users WHERE id=?").get(id);
const nameOf = (x) => `${x.first_name || ""} ${x.last_name || ""}`.trim() || String(x.email || "").replace(/@.*/, "");
/** Публичная карточка друга: имя, роль, ID. Почту не показываем — её знает только сам человек */
export const pubFriend = (x) => (x ? { id: x.id, name: nameOf(x), role: roleOf(x), code: fmtCode(x.code) } : null);

/** Друзья ли эти двое (принятая заявка) */
export const areFriends = (a, b) => !!db.prepare("SELECT 1 FROM friends WHERE pair=? AND status='ok'").get(pairOf(a, b));
/** id всех друзей */
export const friendIds = (uid) => db.prepare("SELECT CASE WHEN a_id=? THEN b_id ELSE a_id END id FROM friends WHERE (a_id=? OR b_id=?) AND status='ok'").all(uid, uid, uid).map((r) => r.id);

function list(u) {
  const rows = db.prepare("SELECT * FROM friends WHERE a_id=? OR b_id=? ORDER BY created_at DESC").all(u.id, u.id);
  const out = { me: { code: fmtCode(codeOf(u)) }, friends: [], incoming: [], outgoing: [] };
  for (const r of rows) {
    const other = userById(r.a_id === u.id ? r.b_id : r.a_id); if (!other) continue;
    const it = { id: r.id, user: pubFriend(other), since: r.accepted_at || r.created_at };
    if (r.status !== "ok" && r.from_id === u.id) it.user = { id: "", name: "ID " + fmtCode(other.code), role: "", code: fmtCode(other.code) }; // v95: кто это — узнаете после согласия
    if (r.status === "ok") out.friends.push(it); else if (r.from_id === u.id) out.outgoing.push(it); else out.incoming.push(it);
  }
  out.friends.sort((a, b) => a.user.name.localeCompare(b.user.name, "ru"));
  return out;
}
function request(u, codeStr) {
  const code = String(codeStr || "").replace(/\D/g, ""); if (code.length !== 8) throw Err(400, "bad_code", "ID — это 8 цифр, например 1234-5678");
  lookupAdmit(u.id); // v95: каждая попытка считается — перебором ID не узнать, кто зарегистрирован
  const other = db.prepare("SELECT * FROM users WHERE code=?").get(code);
  if (other && other.id === u.id) throw Err(400, "self", "Это ваш собственный ID");
  if (!other || other.blocked_at) throw Err(404, "not_found", "Аккаунт с таким ID не найден. Проверьте цифры."); // заблокированный неотличим от несуществующего
  const ex = db.prepare("SELECT * FROM friends WHERE pair=?").get(pairOf(u.id, other.id));
  if (ex && ex.status === "ok") throw Err(409, "already", "Вы уже друзья");
  if (ex && ex.from_id === u.id) throw Err(409, "already", "Заявка уже отправлена — ждём ответа");
  if (ex) { if (db.prepare("SELECT COUNT(*) n FROM friends WHERE (a_id=? OR b_id=?) AND status='ok'").get(u.id, u.id).n >= FRIENDS_MAX) throw Err(400, "too_many", `У вас уже ${FRIENDS_MAX} друзей`);
    db.prepare("UPDATE friends SET status='ok', accepted_at=? WHERE id=?").run(now(), ex.id); emit(other.id, { t: "friend", what: "accepted" }); return { ok: true, accepted: true }; } // встречная заявка
  if (db.prepare("SELECT COUNT(*) n FROM friends WHERE from_id=? AND created_at>?").get(u.id, now() - 864e5).n >= REQ_PER_DAY) throw Err(429, "rate_limited", "Слишком много заявок за сутки");
  const mine = db.prepare("SELECT COUNT(*) n FROM friends WHERE (a_id=? OR b_id=?)").get(u.id, u.id).n;
  if (mine >= FRIENDS_MAX) throw Err(400, "too_many", `У вас уже ${FRIENDS_MAX} друзей и заявок`);
  const [a, b] = [u.id, other.id].sort();
  db.prepare("INSERT INTO friends(id,pair,a_id,b_id,from_id,status,created_at) VALUES(?,?,?,?,?,?,?)").run(crypto.randomBytes(8).toString("hex"), pairOf(a, b), a, b, u.id, "pending", now());
  emit(other.id, { t: "friend", what: "request" });
  return { ok: true, accepted: false }; // v95: имя покажем только после согласия — по ID нельзя узнать, кто это
}
const rowFor = (u, id) => { const r = db.prepare("SELECT * FROM friends WHERE id=?").get(String(id || "")); if (!r || (r.a_id !== u.id && r.b_id !== u.id)) throw Err(404, "not_found", "Заявка не найдена"); return r; };
function accept(u, id) {
  const r = rowFor(u, id); if (r.status === "ok") return { ok: true };
  if (r.from_id === u.id) throw Err(400, "own", "Это ваша заявка — её должен принять друг");
  if (db.prepare("SELECT COUNT(*) n FROM friends WHERE (a_id=? OR b_id=?) AND status='ok'").get(u.id, u.id).n >= FRIENDS_MAX) throw Err(400, "too_many", `У вас уже ${FRIENDS_MAX} друзей`);
  db.prepare("UPDATE friends SET status='ok', accepted_at=? WHERE id=?").run(now(), r.id);
  emit(r.from_id, { t: "friend", what: "accepted" });
  return { ok: true };
}
/** Отклонить заявку, отменить свою или удалить из друзей — одна операция */
function remove(u, id) {
  const r = rowFor(u, id); db.prepare("DELETE FROM friends WHERE id=?").run(r.id);
  emit(r.a_id === u.id ? r.b_id : r.a_id, { t: "friend", what: "dropped" });
  return { ok: true };
}
/** Сколько входящих заявок ждёт (для значка в меню) */
export const friendBadge = (uid) => db.prepare("SELECT COUNT(*) n FROM friends WHERE (a_id=? OR b_id=?) AND status='pending' AND from_id<>?").get(uid, uid, uid).n;

/** v151: рейтинг недели среди друзей — решённые задания с понедельника (МСК) по study_days. Только друзья и сам человек;
 *  почты нет, репетиторы в рейтинг не попадают (он для учеников), сам человек — всегда. */
const MSK = 3 * 3600e3;
const dayK = (t) => new Date(t + MSK).toISOString().slice(0, 10);
export function weekStart(t = now()) { const d = new Date(t + MSK), wd = (d.getUTCDay() + 6) % 7; return dayK(t - wd * 864e5); }
export function weekBoard(u, t = now()) {
  const from = weekStart(t), to = dayK(t);
  const ids = [u.id, ...friendIds(u.id)], q = db.prepare("SELECT COALESCE(SUM(n),0) n, COUNT(CASE WHEN n>0 THEN 1 END) d FROM study_days WHERE user_id=? AND day>=? AND day<=?");
  const rows = [];
  for (const id of ids) { const x = userById(id); if (!x || (x.blocked_at && id !== u.id)) continue; if (id !== u.id && roleOf(x) !== "student") continue;
    const s = q.get(id, from, to); rows.push({ id, name: id === u.id ? "Вы" : nameOf(x), me: id === u.id, n: s.n, days: s.d }); }
  rows.sort((a, b) => b.n - a.n || b.days - a.days || (a.me ? -1 : b.me ? 1 : a.name.localeCompare(b.name, "ru")));
  let place = 0, prev = null; rows.forEach((r, i) => { if (prev === null || r.n !== prev) place = i + 1; prev = r.n; r.place = place; });
  const me = rows.find((r) => r.me), lead = rows[0];
  return { from, to, items: rows.slice(0, 50), me: me ? { place: me.place, n: me.n, of: rows.length, toLead: lead && !lead.me ? Math.max(0, lead.n - me.n + 1) : 0 } : null, friends: ids.length - 1 };
}

export function friendsRoute(m, p, b, u) {
  if (p === "/api/friends" && m === "GET") return list(u);
  if (p === "/api/friends/week" && m === "GET") return weekBoard(u);
  if (p === "/api/friends/request" && m === "POST") return request(u, b.code);
  if (p === "/api/friends/accept" && m === "POST") return accept(u, b.id);
  if (p === "/api/friends/remove" && m === "POST") return remove(u, b.id);
  return undefined;
}
