// v37: один ключ шифрования для всего личного: переписка, комментарии и заметки к ДЗ.
// Ключ лежит ТОЛЬКО в data/chat.key (или CHAT_KEY в .env), в базу не попадает.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

function loadKey() {
  if (process.env.CHAT_KEY && /^[0-9a-f]{64}$/i.test(process.env.CHAT_KEY)) return Buffer.from(process.env.CHAT_KEY, "hex");
  const f = path.join(config.dataDir, "chat.key");
  try { const k = Buffer.from(fs.readFileSync(f, "utf8").trim(), "hex"); if (k.length === 32) return k; } catch {}
  const k = crypto.randomBytes(32);
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.writeFileSync(f, k.toString("hex") + "\n", { mode: 0o600 });
  try { fs.chmodSync(f, 0o600); } catch {}
  return k;
}
const KEY = loadKey();
const AAD = Buffer.from("tutor-chat-v1");
/** шифрует текст: версия | iv(12) | tag(16) | данные — одним blob */
export function encrypt(text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", KEY, iv); c.setAAD(AAD);
  const data = Buffer.concat([c.update(String(text), "utf8"), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), data]);
}
export function decrypt(blob) {
  try {
    const b = Buffer.from(blob); if (b[0] !== 1 || b.length < 29) return "";
    const d = crypto.createDecipheriv("aes-256-gcm", KEY, b.subarray(1, 13)); d.setAAD(AAD); d.setAuthTag(b.subarray(13, 29));
    return Buffer.concat([d.update(b.subarray(29)), d.final()]).toString("utf8");
  } catch { return "(не удалось расшифровать)"; }
}


/** Текстовое поле: "enc1:<base64>" — зашифровано; старые записи без префикса читаются как есть */
/** v48: то же для двоичных данных (картинки доски) — без base64, чтобы не раздувать файлы на треть */
export function encryptBytes(buf) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", KEY, iv); c.setAAD(AAD);
  const data = Buffer.concat([c.update(Buffer.from(buf)), c.final()]);
  return Buffer.concat([Buffer.from([2]), iv, c.getAuthTag(), data]);
}
export function decryptBytes(blob) {
  try {
    const b = Buffer.from(blob); if (b[0] !== 2 || b.length < 29) return null;
    const d = crypto.createDecipheriv("aes-256-gcm", KEY, b.subarray(1, 13)); d.setAAD(AAD); d.setAuthTag(b.subarray(13, 29));
    return Buffer.concat([d.update(b.subarray(29)), d.final()]);
  } catch (e) { return null; }
}
export const encText = (s) => "enc1:" + encrypt(String(s ?? "")).toString("base64");
export const decText = (s) => (typeof s === "string" && s.startsWith("enc1:") ? decrypt(Buffer.from(s.slice(5), "base64")) : String(s ?? ""));
