import crypto from "node:crypto";
import { db, now } from "./db.js";
import { config } from "./config.js";

const SESSION_DAYS = 60;
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
export const newId = (n = 16) => crypto.randomBytes(n).toString("hex");

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}
export function checkPassword(pw, stored) {
  const [alg, saltHex, keyHex] = String(stored).split("$");
  if (alg !== "scrypt" || !saltHex || !keyHex) return false;
  const key = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 64, { N: 16384, r: 8, p: 1 });
  const ref = Buffer.from(keyHex, "hex");
  return ref.length === key.length && crypto.timingSafeEqual(ref, key);
}

export const normEmail = (e) => String(e || "").trim().toLowerCase();
// только допустимые в адресах символы (буквы, цифры, . _ % + -), без кавычек, скобок и угловых скобок
export const validEmail = (e) => /^[\p{L}\p{N}._%+-]{1,64}@(?:[\p{L}\p{N}-]{1,63}\.)+[\p{L}]{2,24}$/u.test(e) && e.length <= 254 && !/\.\.|^\.|\.@|@-|-\./.test(e);
/** Проверка пароля для несуществующего пользователя: та же задержка, чтобы по времени ответа нельзя было узнать, есть ли аккаунт */
const DUMMY = "scrypt$" + "00".repeat(16) + "$" + "00".repeat(64);
export const fakeCheck = (pw) => { checkPassword(String(pw || ""), DUMMY); return false; };

/**
 * Ключ почты для защиты от злоупотреблений: один человек — один ключ.
 * Gmail не различает точки и «+метку», Яндекс — точки/дефисы, «+метку» и домены ya.ru, yandex.com и т. п.
 * Хранится только хэш — по нему нельзя восстановить адрес.
 */
const YA = new Set(["ya.ru", "yandex.ru", "yandex.com", "yandex.by", "yandex.kz", "yandex.ua"]);
export function emailKey(email) {
  let [l = "", d = ""] = normEmail(email).split("@");
  l = l.split("+")[0];
  if (d === "googlemail.com") d = "gmail.com";
  if (d === "gmail.com") l = l.replace(/\./g, "");
  if (YA.has(d)) { d = "yandex.ru"; l = l.replace(/[.-]/g, "-"); }
  return sha("tj-key:" + l + "@" + d).slice(0, 40);
}
try { db.exec("ALTER TABLE users ADD COLUMN email_key TEXT"); } catch {}
db.exec("CREATE INDEX IF NOT EXISTS users_email_key ON users(email_key)");
for (const r of db.prepare("SELECT id,email FROM users WHERE email_key IS NULL").all()) db.prepare("UPDATE users SET email_key=? WHERE id=?").run(emailKey(r.email), r.id);
/** Есть ли уже аккаунт на ту же почту (с точностью до псевдонимов вроде name+1@gmail.com) */
export const userByKey = (email) => db.prepare("SELECT * FROM users WHERE email_key=?").get(emailKey(email));

/** v62. Имя или фамилия: буквы любого алфавита, пробел, дефис, апостроф; 1–40 символов; первая буква — заглавная. null — если не подходит */
export function cleanName(s) {
  const t = String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!t || !/^[\p{L}][\p{L}\p{M} '’-]*$/u.test(t)) return null;
  return t.charAt(0).toLocaleUpperCase("ru") + t.slice(1);
}
/** Как показывать человека другим: «Имя Фамилия», а если имени нет — почта */
export const fullName = (u) => (u ? `${u.first_name || ""} ${u.last_name || ""}`.trim() : "");
export const displayName = (u) => (u ? fullName(u) || u.email : "");
/** Роль из запроса: только tutor | student, иначе null */
export const parseRole = (r) => (r === "tutor" || r === "student" ? r : null);
export function createUser(email, password, passHash, verified = false, role = "tutor", first = "", last = "") {
  const id = newId(12);
  const key = emailKey(email);
  db.prepare("INSERT INTO users(id,email,pass_hash,created_at,consent_at,email_verified,role,email_key) VALUES(?,?,?,?,?,?,?,?)")
    .run(id, email, passHash || hashPassword(password), now(), now(), verified ? 1 : 0, parseRole(role) || "tutor", key);
  if (first || last) db.prepare("UPDATE users SET first_name=?, last_name=? WHERE id=?").run(first || "", last || "", id);
  // аккаунт с той же почты удаляли в этом месяце — расход лимитов и пробный период не обнуляются
  for (const r of db.prepare("SELECT kind,month,n FROM abuse_keys WHERE key=? AND kind LIKE 'use:%'").all(key))
    db.prepare("INSERT INTO usage(user_id,month,kind,n) VALUES(?,?,?,?) ON CONFLICT(user_id,month,kind) DO UPDATE SET n=MAX(n,excluded.n)").run(id, r.month, r.kind.slice(4), r.n);
  if (db.prepare("SELECT 1 FROM abuse_keys WHERE key=? AND kind='trial'").get(key)) db.prepare("UPDATE users SET trial_used=1 WHERE id=?").run(id);
  return id;
}

/** Перед удалением аккаунта запоминаем (по хэшу почты) расход лимитов за текущий месяц и использованный пробный период */
export function rememberBeforeDelete(u) {
  const key = u.email_key || emailKey(u.email), m = new Date().toISOString().slice(0, 7), t = now();
  for (const r of db.prepare("SELECT kind,n FROM usage WHERE user_id=? AND month=?").all(u.id, m))
    db.prepare("INSERT INTO abuse_keys(key,kind,month,n,at) VALUES(?,?,?,?,?) ON CONFLICT(key,kind,month) DO UPDATE SET n=MAX(n,excluded.n), at=excluded.at").run(key, "use:" + r.kind, m, r.n, t);
  if (u.trial_used) db.prepare("INSERT OR IGNORE INTO abuse_keys(key,kind,month,n,at) VALUES(?,?,'',1,?)").run(key, "trial", t);
  db.prepare("DELETE FROM abuse_keys WHERE kind LIKE 'use:%' AND month<?").run(m);
}

// ---- подтверждение почты кодом при регистрации ----
const CODE_TTL = 15 * 60e3;
const codeHash = (email, code) => sha(email + ":" + String(code).trim());
/** Создаёт (или обновляет) заявку на регистрацию и возвращает 6-значный код */
export function startSignup(email, password, role = "tutor", first = "", last = "") {
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  db.prepare(`INSERT INTO signups(email,pass_hash,code_hash,expires_at,attempts,sent_at,role) VALUES(?,?,?,?,0,?,?)
    ON CONFLICT(email) DO UPDATE SET pass_hash=excluded.pass_hash, code_hash=excluded.code_hash, expires_at=excluded.expires_at, attempts=0, sent_at=excluded.sent_at, role=excluded.role`)
    .run(email, hashPassword(password), codeHash(email, code), now() + CODE_TTL, now(), parseRole(role) || "tutor");
  db.prepare("UPDATE signups SET first_name=?, last_name=? WHERE email=?").run(first || "", last || "", email);
  return code;
}
/** Новый код для той же заявки (пароль не меняется) */
export function resendSignup(email) {
  const r = db.prepare("SELECT * FROM signups WHERE email=?").get(email);
  if (!r) return { error: "none" };
  if (now() - r.sent_at < 60e3) return { error: "wait", wait: Math.ceil((60e3 - (now() - r.sent_at)) / 1000) };
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  db.prepare("UPDATE signups SET code_hash=?, expires_at=?, attempts=0, sent_at=? WHERE email=?").run(codeHash(email, code), now() + CODE_TTL, now(), email);
  return { code };
}
/** Проверяет код. Возвращает { passHash } или { error: none|expired|attempts|wrong, left } */
export function checkSignup(email, code) {
  const r = db.prepare("SELECT * FROM signups WHERE email=?").get(email);
  if (!r) return { error: "none" };
  if (r.expires_at < now()) return { error: "expired" };
  if (r.attempts >= 5) return { error: "attempts" };
  const ok = crypto.timingSafeEqual(Buffer.from(r.code_hash), Buffer.from(codeHash(email, String(code).replace(/\D/g, ""))));
  if (!ok) { db.prepare("UPDATE signups SET attempts=attempts+1 WHERE email=?").run(email); return { error: "wrong", left: 4 - r.attempts }; }
  db.prepare("DELETE FROM signups WHERE email=?").run(email);
  return { passHash: r.pass_hash, role: parseRole(r.role) || "tutor", first: r.first_name || "", last: r.last_name || "" };
}
export const userByEmail = (email) => db.prepare("SELECT * FROM users WHERE email=?").get(email);
export const userById = (id) => db.prepare("SELECT * FROM users WHERE id=?").get(id);

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)")
    .run(sha(token), userId, now() + SESSION_DAYS * 864e5);
  return token;
}
export function sessionUser(token) {
  if (!token) return null;
  const row = db.prepare("SELECT u.* , s.expires_at AS s_exp FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?").get(sha(token));
  if (!row) return null;
  if (row.s_exp < now()) { db.prepare("DELETE FROM sessions WHERE token_hash=?").run(sha(token)); return null; }
  return row;
}
export const dropSession = (token) => token && db.prepare("DELETE FROM sessions WHERE token_hash=?").run(sha(token));
export const dropAllSessions = (userId) => db.prepare("DELETE FROM sessions WHERE user_id=?").run(userId);

export function sessionCookie(token, req) {
  const secure = config.publicUrl.startsWith("https://") || req.headers["x-forwarded-proto"] === "https";
  return `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? "; Secure" : ""}`;
}
export const clearCookie = () => "sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";

export function readCookie(req, name) {
  const h = String(req.headers.cookie || "").slice(0, 8192);
  for (const part of h.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) { try { return decodeURIComponent(v.join("=")).slice(0, 200); } catch { return null; } }
  }
  return null;
}

// --- простая защита от перебора паролей (в памяти процесса) ---
const attempts = new Map();
export function loginThrottled(key, max = 10) {
  const t = now(), w = 15 * 60e3, a = (attempts.get(key) || []).filter((x) => t - x < w);
  attempts.set(key, a);
  return a.length >= max;
}
export function loginFailed(key) {
  const a = attempts.get(key) || []; a.push(now()); attempts.set(key, a);
}
setInterval(() => {
  const t = now();
  for (const [k, a] of attempts) if (!a.some((x) => t - x < 15 * 60e3)) attempts.delete(k);
  db.prepare("DELETE FROM sessions WHERE expires_at<?").run(t);
}, 10 * 60e3).unref();

// ---- восстановление пароля ----
export function createReset(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM resets WHERE user_id=? OR expires_at<?").run(userId, now());
  db.prepare("INSERT INTO resets(token_hash,user_id,expires_at) VALUES(?,?,?)").run(sha(token), userId, now() + 60 * 60e3);
  return token;
}
export function useReset(token) {
  const r = db.prepare("SELECT * FROM resets WHERE token_hash=?").get(sha(String(token || "")));
  if (!r || r.used || r.expires_at < now()) return null;
  db.prepare("UPDATE resets SET used=1 WHERE token_hash=?").run(r.token_hash);
  return r.user_id;
}
