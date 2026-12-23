// v36: личные сообщения между связанными репетитором и учеником.
// Текст каждого сообщения шифруется AES-256-GCM ключом, который лежит ТОЛЬКО в файле data/chat.key (не в базе):
// копия базы или выгрузка таблицы без этого файла — бессмысленный набор байтов. Читать переписку могут только два её участника;
// администратор и API управления доступа к сообщениям не имеют. Передача — только по HTTPS (Caddy).
import crypto from "node:crypto";
import { db, now } from "./db.js";
import { config } from "./config.js";
import { activeLink } from "./hw.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });

import { encrypt, decrypt, encText, decText } from "./secret.js";
import { maskBad } from "./profanity.js";
import { emit } from "./events.js";
// ---------- таблица ----------
db.exec(`
CREATE TABLE IF NOT EXISTS chat_msgs(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pair TEXT NOT NULL,
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  body BLOB NOT NULL,
  read_at INTEGER NOT NULL DEFAULT 0,
  hw_id TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS chat_pair ON chat_msgs(pair, id);
CREATE INDEX IF NOT EXISTS chat_to ON chat_msgs(to_id, read_at);
CREATE INDEX IF NOT EXISTS chat_from ON chat_msgs(from_id, created_at);
`);
const pairOf = (a, b) => [a, b].sort().join("|");
const MAX_LEN = 4000, PER_MINUTE = 40, PAGE = 60;
const roleOf = (u) => (u.role === "student" ? "student" : "tutor");
const userById = (id) => db.prepare("SELECT id,email,role,code,first_name,last_name FROM users WHERE id=?").get(id);
const pub = (x) => (x ? { id: x.id, email: x.email, name: `${x.first_name || ""} ${x.last_name || ""}`.trim(), role: roleOf(x) } : null);
const row = (m, me) => ({ id: m.id, mine: m.from_id === me, text: decrypt(m.body), at: m.created_at, read: !!m.read_at, hw: m.hw_id || "" });

/** собеседник: только тот, с кем есть активная связь (история остаётся доступной и после отвязки — для чтения) */
function partner(u, otherId) {
  const other = userById(String(otherId || "")); if (!other || other.id === u.id) throw Err(404, "not_found", "Собеседник не найден");
  const me = roleOf(u), link = me === "tutor" ? activeLink(u.id, other.id) : activeLink(other.id, u.id);
  const had = !!link || !!db.prepare("SELECT 1 FROM chat_msgs WHERE pair=? LIMIT 1").get(pairOf(u.id, other.id));
  if (!had) throw Err(403, "no_link", "Сначала свяжите аккаунты во вкладке «ДЗ»");
  return { other, linked: !!link };
}

/** непрочитанных сообщений у пользователя (для меню) */
export const unreadOf = (uid) => db.prepare("SELECT COUNT(*) n FROM chat_msgs WHERE to_id=? AND read_at=0").get(uid).n;

function dialogs(u) {
  const me = roleOf(u);
  const links = db.prepare(me === "tutor" ? "SELECT student_id AS oid, journal_sid, accepted_at FROM links WHERE tutor_id=? AND status='active'" : "SELECT tutor_id AS oid, '' AS journal_sid, accepted_at FROM links WHERE student_id=? AND status='active'").all(u.id);
  const seen = new Set(), out = [];
  const add = (oid, journalSid, linked) => { if (seen.has(oid)) return; seen.add(oid); const other = userById(oid); if (!other) return;
    const p = pairOf(u.id, oid), last = db.prepare("SELECT * FROM chat_msgs WHERE pair=? ORDER BY id DESC LIMIT 1").get(p);
    const unread = db.prepare("SELECT COUNT(*) n FROM chat_msgs WHERE pair=? AND to_id=? AND read_at=0").get(p, u.id).n;
    out.push({ other: pub(other), journalSid: journalSid || "", linked, unread, last: last ? { text: decrypt(last.body).slice(0, 120), at: last.created_at, mine: last.from_id === u.id } : null }); };
  for (const l of links) add(l.oid, l.journal_sid, true);
  for (const r of db.prepare("SELECT DISTINCT CASE WHEN from_id=? THEN to_id ELSE from_id END AS oid FROM chat_msgs WHERE from_id=? OR to_id=?").all(u.id, u.id, u.id)) add(r.oid, "", false);
  out.sort((a, b) => ((b.last && b.last.at) || 0) - ((a.last && a.last.at) || 0));
  return out;
}
function history(u, otherId, q) {
  const { other, linked } = partner(u, otherId), p = pairOf(u.id, other.id);
  const after = Math.max(0, Math.floor(+q.get("after") || 0)), before = Math.max(0, Math.floor(+q.get("before") || 0));
  let rows;
  if (after) rows = db.prepare("SELECT * FROM chat_msgs WHERE pair=? AND id>? ORDER BY id LIMIT 200").all(p, after);
  else if (before) rows = db.prepare("SELECT * FROM chat_msgs WHERE pair=? AND id<? ORDER BY id DESC LIMIT ?").all(p, before, PAGE).reverse();
  else rows = db.prepare("SELECT * FROM chat_msgs WHERE pair=? ORDER BY id DESC LIMIT ?").all(p, PAGE).reverse();
  // всё, что пришло мне, — прочитано
  db.prepare("UPDATE chat_msgs SET read_at=? WHERE pair=? AND to_id=? AND read_at=0").run(now(), p, u.id);
  const more = rows.length ? !!db.prepare("SELECT 1 FROM chat_msgs WHERE pair=? AND id<? LIMIT 1").get(p, rows[0].id) : false;
  return { other: pub(other), linked, messages: rows.map((m) => row(m, u.id)), more: after ? false : more };
}
function send(u, otherId, b) {
  const { other, linked } = partner(u, otherId);
  if (!linked) throw Err(403, "no_link", "Связь разорвана — писать нельзя. Свяжите аккаунты заново во вкладке «ДЗ».");
  const text = maskBad(String(b.text || "").replace(/\r\n/g, "\n").trim()); if (!text) throw Err(400, "empty", "Пустое сообщение"); // v74: мат — звёздочками
  if (text.length > MAX_LEN) throw Err(400, "too_long", `Слишком длинное сообщение (до ${MAX_LEN} символов)`);
  if (db.prepare("SELECT COUNT(*) n FROM chat_msgs WHERE from_id=? AND created_at>?").get(u.id, now() - 60e3).n >= PER_MINUTE) throw Err(429, "rate_limited", "Слишком много сообщений подряд. Подождите минуту.");
  const hw = /^[a-f0-9]{12}$/.test(String(b.hw || "")) && db.prepare("SELECT 1 FROM hw WHERE id=? AND (tutor_id=? OR student_id=?)").get(b.hw, u.id, u.id) ? b.hw : "";
  const id = db.prepare("INSERT INTO chat_msgs(pair,from_id,to_id,created_at,body,hw_id) VALUES(?,?,?,?,?,?)").run(pairOf(u.id, other.id), u.id, other.id, now(), encrypt(text), hw).lastInsertRowid;
  const m = db.prepare("SELECT * FROM chat_msgs WHERE id=?").get(id);
  // v151: сигнал получателю «пришло сообщение» (без текста — только от кого): чат на доске и вкладка «Сообщения» подтягивают его сразу
  emit(other.id, { t: "chat", what: "msg", from: u.id });
  return { ok: true, message: row(m, u.id) };
}
function remove(u, id) {
  const m = db.prepare("SELECT * FROM chat_msgs WHERE id=?").get(+id || 0);
  if (!m || m.from_id !== u.id) throw Err(404, "not_found", "Сообщение не найдено");
  db.prepare("DELETE FROM chat_msgs WHERE id=?").run(m.id);
  for (const uid of [m.to_id, m.from_id]) emit(uid, { t: "chat", what: "del", from: u.id, id: m.id }); // и получателю, и другим окнам автора
  return { ok: true };
}

/** Маршруты /api/chat*; undefined — не наш адрес */
export function chatRoute(m, p, url, b, u) {
  if (p === "/api/chat" && m === "GET") return { dialogs: dialogs(u), unread: unreadOf(u.id), me: u.id };
  const dm = p.match(/^\/api\/chat\/msg\/(\d{1,12})$/); if (dm && m === "DELETE") return remove(u, dm[1]);
  const pm = p.match(/^\/api\/chat\/([a-f0-9]{24})$/);
  if (pm && m === "GET") return history(u, pm[1], url.searchParams);
  if (pm && m === "POST") return send(u, pm[1], b);
  return undefined;
}
