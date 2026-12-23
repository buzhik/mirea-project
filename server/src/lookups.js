// v95. Ограничение поиска людей по ID (8 цифр): заявки в друзья и связь репетитор–ученик.
// Считаем КАЖДУЮ попытку (и удачную, и «не найден»), пишем в базу — отмена заявки лимит не сбрасывает.
import { db, now } from "./db.js";
db.exec(`CREATE TABLE IF NOT EXISTS code_lookups(user_id TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS code_lookups_u ON code_lookups(user_id, at);`);
export const LOOKUP = { perHour: 20, perDay: 40 };
const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
export function lookupAdmit(uid) {
  const t = now();
  const h = db.prepare("SELECT COUNT(*) n FROM code_lookups WHERE user_id=? AND at>?").get(uid, t - 3600e3).n;
  const d = db.prepare("SELECT COUNT(*) n FROM code_lookups WHERE user_id=? AND at>?").get(uid, t - 864e5).n;
  if (h >= LOOKUP.perHour || d >= LOOKUP.perDay) throw Err(429, "rate_limited", "Слишком много попыток добавить по ID. Попробуйте позже.");
  db.prepare("INSERT INTO code_lookups(user_id, at) VALUES(?,?)").run(uid, t);
  if (Math.random() < 0.01) db.prepare("DELETE FROM code_lookups WHERE at<?").run(t - 2 * 864e5);
}
