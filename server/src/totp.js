// Двухэтапный вход по приложению-аутентификатору (Яндекс Ключ, Google Authenticator и т.п.), RFC 6238.
// Код меняется каждые 30 секунд и считается на телефоне без интернета и без SMS.
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { db, now } from "./db.js";
const require = createRequire(import.meta.url);
const QRCode = require("./vendor/qrcode/index.js"), QRL = require("./vendor/qrcode/QRErrorCorrectLevel.js");
/** QR-код строкой SVG (библиотека QRCode, Kazuhiko Arase, MIT — лежит в vendor/qrcode). */
export function qrSvg(text) {
  const q = new QRCode(-1, QRL.M); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 4; let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#1B1640"/></svg>`;
}

for (const q of ["ALTER TABLE users ADD COLUMN totp_secret TEXT", "ALTER TABLE users ADD COLUMN totp_pending TEXT", "ALTER TABLE users ADD COLUMN totp_on INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE users ADD COLUMN totp_backup TEXT NOT NULL DEFAULT '[]'", "ALTER TABLE users ADD COLUMN totp_last INTEGER NOT NULL DEFAULT 0"]) { try { db.exec(q); } catch {} }

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function b32(buf) { let bits = 0, v = 0, out = ""; for (const x of buf) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits > 0) out += B32[(v << (5 - bits)) & 31]; return out; }
function unb32(s) { let bits = 0, v = 0; const out = []; for (const c of String(s).replace(/[\s=]/g, "").toUpperCase()) { const i = B32.indexOf(c); if (i < 0) continue; v = (v << 5) | i; bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); }
export function hotp(secret, counter) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", unb32(secret)).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
const step = (t = Date.now()) => Math.floor(t / 30000);
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const eq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** Проверка кода: допускаем расхождение часов ±30 с; один и тот же код дважды не принимается. */
function matchStep(secret, code, after = 0) { for (const d of [0, -1, 1]) { const s = step() + d; if (s > after && eq(hotp(secret, s), code)) return s; } return 0; }

export const twoFaOn = (u) => !!(u && u.totp_on && u.totp_secret);

/** Код из приложения (6 цифр) или резервный код (xxxx-xxxx). true — подходит. */
export function checkSecondFactor(u, raw) {
  const code = String(raw || "").trim();
  if (/^\d{6}$/.test(code)) {
    const s = matchStep(u.totp_secret, code, u.totp_last || 0); if (!s) return false;
    db.prepare("UPDATE users SET totp_last=? WHERE id=?").run(s, u.id); return true;
  }
  const norm = code.toLowerCase().replace(/[^a-z0-9]/g, ""); if (norm.length !== 8) return false;
  const list = JSON.parse(u.totp_backup || "[]"), h = sha(norm), i = list.indexOf(h); if (i < 0) return false;
  list.splice(i, 1); db.prepare("UPDATE users SET totp_backup=? WHERE id=?").run(JSON.stringify(list), u.id); return "backup";
}
export function setupSecret(u) {
  const secret = b32(crypto.randomBytes(20));
  db.prepare("UPDATE users SET totp_pending=? WHERE id=?").run(secret, u.id);
  const label = encodeURIComponent("Scorly:" + u.email);
  const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("Scorly")}&algorithm=SHA1&digits=6&period=30`;
  return { secret, uri, qr: qrSvg(uri) };
}
export function enable(u, code) {
  const sec = u.totp_pending; if (!sec) return null;
  const s = matchStep(sec, String(code || "").trim()); if (!s) return null;
  const codes = Array.from({ length: 8 }, () => { const x = crypto.randomBytes(5).toString("hex").slice(0, 8); return x.slice(0, 4) + "-" + x.slice(4); });
  db.prepare("UPDATE users SET totp_secret=?, totp_pending=NULL, totp_on=1, totp_last=?, totp_backup=? WHERE id=?").run(sec, s, JSON.stringify(codes.map((c) => sha(c.replace("-", "")))), u.id);
  return codes;
}
export function disable(u) { db.prepare("UPDATE users SET totp_secret=NULL, totp_pending=NULL, totp_on=0, totp_backup='[]', totp_last=0 WHERE id=?").run(u.id); }
export const backupLeft = (u) => JSON.parse(u.totp_backup || "[]").length;
export const _now = now;
