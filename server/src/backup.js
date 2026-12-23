// Ежедневная копия базы: data/backups/tutor-ГГГГ-ММ-ДД.db.gz (на сервере — /opt/tutor-app/data/backups).
// Копия делается «на ходу» (VACUUM INTO) — сайт не останавливается. Храним последние BACKUP_KEEP копий (по умолчанию 14).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { db } from "./db.js";
import { config } from "./config.js";

export const DIR = path.join(config.dataDir, "backups");
const KEEP = Math.max(3, Number(process.env.BACKUP_KEEP) || 14);
const day = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // дата по Москве

export function listBackups() {
  try { return fs.readdirSync(DIR).filter((f) => /^tutor-[\d-]+(_\d+)?\.db\.gz$/.test(f)).sort().reverse().map((f) => { const s = fs.statSync(path.join(DIR, f)); return { name: f, size: s.size, at: s.mtimeMs }; }); }
  catch { return []; }
}
export function makeBackup(tag = "") {
  fs.mkdirSync(DIR, { recursive: true });
  const base = "tutor-" + day() + (tag ? "_" + tag : ""), tmp = path.join(DIR, base + ".tmp.db"), out = path.join(DIR, base + ".db.gz");
  fs.rmSync(tmp, { force: true });
  db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  fs.writeFileSync(out + ".part", zlib.gzipSync(fs.readFileSync(tmp), { level: 9 }));
  fs.renameSync(out + ".part", out); fs.rmSync(tmp, { force: true });
  for (const f of listBackups().slice(KEEP)) fs.rmSync(path.join(DIR, f.name), { force: true });
  return listBackups()[0];
}
export function backupPath(name) { return /^tutor-[\d-]+(_\d+)?\.db\.gz$/.test(name) ? path.join(DIR, name) : null; }
/** Раз в час проверяем: если сегодняшней копии нет и уже больше 3:00 МСК — делаем. */
export function startBackups() {
  if (process.env.BACKUP === "0") return;
  const tick = () => { try { const h = new Date(Date.now() + 3 * 3600e3).getUTCHours(); if (h >= 3 && !listBackups().some((b) => b.name.startsWith("tutor-" + day()))) { const b = makeBackup(); console.log(new Date().toISOString(), "backup", b?.name, b?.size); } } catch (e) { console.error(new Date().toISOString(), "backup failed", e.message); } };
  setTimeout(tick, 20e3).unref?.(); setInterval(tick, 3600e3).unref?.();
}
