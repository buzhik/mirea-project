import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(path.join(config.dataDir, "files"), { recursive: true });

export const db = new DatabaseSync(path.join(config.dataDir, "tutor.db"));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  plan_until INTEGER NOT NULL DEFAULT 0,
  trial_used INTEGER NOT NULL DEFAULT 0,
  consent_at INTEGER
);
CREATE TABLE IF NOT EXISTS pro_requests(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'new'
);
CREATE INDEX IF NOT EXISTS pro_requests_user ON pro_requests(user_id);
CREATE TABLE IF NOT EXISTS resets(
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS signups(
  email TEXT PRIMARY KEY,
  pass_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS kv(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  k TEXT NOT NULL,
  v TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(user_id, k)
);
CREATE TABLE IF NOT EXISTS files(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS files_user ON files(user_id);
CREATE TABLE IF NOT EXISTS usage(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  kind TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, month, kind)
);
CREATE TABLE IF NOT EXISTS gen_log(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL,
  exam TEXT NOT NULL,
  mode TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS gen_log_user ON gen_log(user_id, ts);
CREATE TABLE IF NOT EXISTS payments(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id TEXT UNIQUE,
  plan TEXT NOT NULL,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  applied_at INTEGER
);
`);

// v62: имя и фамилия пользователя (и в заявке на регистрацию — пока почта не подтверждена)
for (const q of ["ALTER TABLE users ADD COLUMN first_name TEXT NOT NULL DEFAULT ''", "ALTER TABLE users ADD COLUMN last_name TEXT NOT NULL DEFAULT ''", "ALTER TABLE signups ADD COLUMN first_name TEXT NOT NULL DEFAULT ''", "ALTER TABLE signups ADD COLUMN last_name TEXT NOT NULL DEFAULT ''"]) { try { db.exec(q); } catch {} }
// миграции: тариф (pro/ultima) у пользователя и в заявке
for (const q of ["ALTER TABLE users ADD COLUMN tier TEXT NOT NULL DEFAULT 'pro'", "ALTER TABLE pro_requests ADD COLUMN tier TEXT NOT NULL DEFAULT 'pro'"]) { try { db.exec(q); } catch {} }
// миграции v24: блокировка аккаунтов, адреса входа, блокировка IP, журнал действий администратора
for (const q of ["ALTER TABLE users ADD COLUMN blocked_at INTEGER NOT NULL DEFAULT 0", "ALTER TABLE users ADD COLUMN blocked_reason TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE users ADD COLUMN last_seen INTEGER NOT NULL DEFAULT 0", "ALTER TABLE pro_requests ADD COLUMN decided_at INTEGER", "ALTER TABLE pro_requests ADD COLUMN answer TEXT"]) { try { db.exec(q); } catch {} }
// v26: подтверждённая почта. Права администратора — только у аккаунта с подтверждённой почтой.
// Аккаунты, созданные до этой версии, считаем подтверждёнными (они уже существуют, перехватить их почту регистрацией нельзя).
try { db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0"); db.exec("UPDATE users SET email_verified=1"); } catch {}
// v28: роль аккаунта — репетитор или ученик (выбирается при регистрации один раз). Старые аккаунты — репетиторы.
for (const q of ["ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'tutor'", "ALTER TABLE signups ADD COLUMN role TEXT NOT NULL DEFAULT 'tutor'"]) { try { db.exec(q); } catch {} }
export const ROLES = ["tutor", "student"];
db.exec(`
CREATE TABLE IF NOT EXISTS user_ips(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip TEXT NOT NULL,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(user_id, ip)
);
CREATE INDEX IF NOT EXISTS user_ips_ip ON user_ips(ip);
CREATE TABLE IF NOT EXISTS ip_blocks(
  ip TEXT PRIMARY KEY,
  reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  user_id TEXT,
  admin TEXT
);
-- v29: чем пользуются — открытия разделов по дням (для аналитики в админке)
CREATE TABLE IF NOT EXISTS activity(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  sec TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  last_at INTEGER NOT NULL,
  PRIMARY KEY(user_id, day, sec)
);
CREATE INDEX IF NOT EXISTS activity_day ON activity(day);
-- v29: защита от повторного пробного периода и «обнуления» лимитов через удаление аккаунта.
-- Хранится только хэш почты (без самой почты), чтобы не держать персональные данные удалённых аккаунтов.
CREATE TABLE IF NOT EXISTS abuse_keys(
  key TEXT NOT NULL,
  kind TEXT NOT NULL,
  month TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  PRIMARY KEY(key, kind, month)
);
-- v31: обратная связь — ошибки в заданиях, вопросы и идеи от пользователей
CREATE TABLE IF NOT EXISTS feedback(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'bug',
  text TEXT NOT NULL,
  page TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  answer TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS admin_log(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  admin TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  details TEXT
);
-- «Отчёт для родителей»: закрытая ссылка на страницу прогресса одного ученика.
-- Ключ ученика: 'j:<id в журнале>' или 'u:<id аккаунта ученика>'. Хранится только хэш ссылки (sha256), отозванная — token_hash NULL.
CREATE TABLE IF NOT EXISTS parent_reports(
  id TEXT PRIMARY KEY,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skey TEXT NOT NULL,
  journal_sid TEXT NOT NULL DEFAULT '',
  student_id TEXT NOT NULL DEFAULT '',
  token_hash TEXT UNIQUE,
  sections TEXT NOT NULL DEFAULT '{}',
  comment TEXT NOT NULL DEFAULT '',
  exam TEXT NOT NULL DEFAULT '',
  days INTEGER NOT NULL DEFAULT 90,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL DEFAULT 0,
  revoked_at INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  last_view INTEGER NOT NULL DEFAULT 0,
  UNIQUE(tutor_id, skey)
);
-- v131: «Страница репетитора» — публичная страница /t/<slug>. Одна страница на репетитора.
-- data — JSON полей анкеты (всё, что видно на странице; публичные данные, поэтому не шифруется).
-- photo — имя файла фото в data/tpage/ (32 hex + расширение), '' — нет фото.
CREATE TABLE IF NOT EXISTS tutor_pages(
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  data TEXT NOT NULL DEFAULT '{}',
  photo TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS tutor_pages_pub ON tutor_pages(published, updated_at);
`);
fs.mkdirSync(path.join(config.dataDir, "tpage"), { recursive: true });
// v135: индексы по user_id — для лимитов «N за сутки» и для удаления аккаунта (ON DELETE … иначе просматривает всю таблицу)
for (const q of ["CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id, created_at)", "CREATE INDEX IF NOT EXISTS feedback_user ON feedback(user_id, created_at)",
  "CREATE INDEX IF NOT EXISTS resets_user ON resets(user_id)"]) { try { db.exec(q); } catch {} }

export const now = () => Date.now();
export const month = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);

export function tx(fn) {
  db.exec("BEGIN IMMEDIATE");
  try { const r = fn(); db.exec("COMMIT"); return r; }
  catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; }
}
