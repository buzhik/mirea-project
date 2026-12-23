// v146. «Итоговое собеседование» (русский, 9 класс): ученик записывает ответы в тренажёре (MediaRecorder в браузере)
// и отправляет записи репетитору по русскому; репетитор слушает и ставит баллы по критериям (oral-criteria.js) с комментариями.
// Записи — файлы в DATA_DIR/oral/<id>/<номер задания>.<webm|m4a|ogg>; слушать их могут только автор и его репетитор
// по русскому (активная связь, где ученик записан на русский). Администратор записи не слушает. Через 60 дней записи
// и сама работа удаляются (purgeOral), неотправленные черновики — через сутки.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { db, now } from "./db.js";
import { config } from "./config.js";
import { emit } from "./events.js";
import { activeLink, linkSubjs } from "./hw.js";
import { encText, decText } from "./secret.js";
import { ORAL, oralSet, oralCrit, oralTotal, ORAL_DEFAULT } from "./oral-criteria.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\r\n?/g, "\n").trim().slice(0, n);
export const ORAL_DIR = path.resolve(config.dataDir, "oral");
export const ORAL_PART_MAX = 6 * 1024 * 1024; // одна запись (до 4 минут; Opus ~48 кбит/с ≈ 1,5 МБ, AAC в Safari — до ~4 МБ)
export const ORAL_KEEP_DAYS = 60;
export const ORAL_PER_DAY = 6; // новых работ в сутки у ученика
const DRAFT_TTL = 24 * 3600e3;
// тип записи → расширение файла; содержимое проверяем по сигнатуре (WebM/EBML, MP4 «ftyp», Ogg)
const TYPES = { "audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg" };
const MIME = { webm: "audio/webm", m4a: "audio/mp4", ogg: "audio/ogg" };
const magicOk = (ext, b) => b.length > 12 && (ext === "webm" ? b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3
  : ext === "m4a" ? b.toString("latin1", 4, 8) === "ftyp" : b.toString("latin1", 0, 4) === "OggS");

db.exec(`
CREATE TABLE IF NOT EXISTS oral(
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  yr INTEGER NOT NULL,
  variant TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  parts TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft',
  self TEXT NOT NULL DEFAULT '',
  scores TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  total INTEGER,
  created_at INTEGER NOT NULL,
  sent_at INTEGER NOT NULL DEFAULT 0,
  checked_at INTEGER NOT NULL DEFAULT 0,
  seen_tutor INTEGER NOT NULL DEFAULT 0,
  seen_student INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS oral_tutor ON oral(tutor_id, created_at);
CREATE INDEX IF NOT EXISTS oral_student ON oral(student_id, created_at);
`);

const row = (id) => db.prepare("SELECT * FROM oral WHERE id=?").get(String(id || ""));
const J = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
const Jd = (s, d) => { try { return s ? JSON.parse(decText(s)) : d; } catch { return d; } };
const userPub = (id) => { const x = db.prepare("SELECT id,email,first_name,last_name FROM users WHERE id=?").get(id); return x ? { id: x.id, name: `${x.first_name || ""} ${x.last_name || ""}`.trim() || x.email } : { id: "", name: "(аккаунт удалён)" }; };
/** репетитор ведёт этого ученика по русскому (активная связь, предмет «rus» отмечен) */
const rusLink = (tutorId, studentId) => { const l = activeLink(tutorId, studentId); return !!(l && linkSubjs(l).includes("rus")); };
const dirOf = (id) => path.join(ORAL_DIR, id);
const fileOf = (id, p) => path.join(dirOf(id), `${p.k}.${p.ext}`);

/** кто смотрит: "student" (автор) или "tutor" (репетитор по русскому, работа отправлена); остальным — как будто её нет */
function who(u, o) {
  if (!o) throw Err(404, "not_found", "Запись не найдена");
  if (o.student_id === u.id) return "student";
  if (o.tutor_id === u.id && o.status !== "draft" && rusLink(u.id, o.student_id)) return "tutor";
  throw Err(404, "not_found", "Запись не найдена");
}
const partsPub = (o) => J(o.parts, []).map((p) => ({ k: p.k, type: MIME[p.ext], size: p.size, sec: p.sec || 0, at: p.at }));
const expires = (o) => o.created_at + ORAL_KEEP_DAYS * 864e5;
const brief = (o, me) => ({ id: o.id, yr: o.yr, variant: o.variant, title: o.title, status: o.status, total: o.total, max: oralSet(o.yr).total, pass: oralSet(o.yr).pass,
  createdAt: o.created_at, sentAt: o.sent_at, checkedAt: o.checked_at, expiresAt: expires(o), parts: partsPub(o).length,
  fresh: me === "tutor" ? !o.seen_tutor : me === "student" ? !o.seen_student : false, student: userPub(o.student_id), tutor: userPub(o.tutor_id) });
function full(o, me) {
  const sc = Jd(o.scores, {});
  return { ...brief(o, me), me, partList: partsPub(o), self: J(o.self, {}), scores: sc.crit || {}, notes: sc.notes || [], skipped: sc.skipped || 0, comment: decText(o.comment), criteria: oralSet(o.yr) };
}
/** репетиторы ученика по русскому */
const tutorsOf = (sid) => db.prepare("SELECT tutor_id, subjs FROM links WHERE student_id=? AND status='active' ORDER BY accepted_at").all(sid).filter((l) => linkSubjs(l).includes("rus")).map((l) => userPub(l.tutor_id));

export function listOral(u, studentId = "") {
  const me = u.role === "student" ? "student" : "tutor";
  const rows = me === "student"
    ? db.prepare("SELECT * FROM oral WHERE student_id=? AND status<>'draft' ORDER BY created_at DESC LIMIT 100").all(u.id)
    : db.prepare("SELECT * FROM oral WHERE tutor_id=? AND status<>'draft'" + (studentId ? " AND student_id=?" : "") + " ORDER BY (status='new') DESC, created_at DESC LIMIT 200").all(...(studentId ? [u.id, String(studentId)] : [u.id])).filter((o) => rusLink(u.id, o.student_id));
  return { role: me, list: rows.map((o) => brief(o, me)), tutors: me === "student" ? tutorsOf(u.id) : [], criteria: ORAL, def: ORAL_DEFAULT, keepDays: ORAL_KEEP_DAYS, partMax: ORAL_PART_MAX, badge: oralBadge(u) };
}
/** счётчик: репетитору — неоценённые записи, ученику — оценённые и ещё не открытые */
export function oralBadge(u) {
  if (u.role === "student") return db.prepare("SELECT COUNT(*) n FROM oral WHERE student_id=? AND status='checked' AND seen_student=0").get(u.id).n;
  return db.prepare("SELECT student_id FROM oral WHERE tutor_id=? AND status='new'").all(u.id).filter((o) => rusLink(u.id, o.student_id)).length;
}
const cleanSelf = (yr, b) => { const out = {}; if (!b || typeof b !== "object") return out; for (const c of oralCrit(yr)) { const n = Math.floor(Number(b[c.id])); if (Number.isFinite(n)) out[c.id] = Math.max(0, Math.min(c.max, n)); } return out; };

function create(u, b) {
  if (u.role !== "student") throw Err(403, "forbidden", "Записи отправляет ученик");
  const yr = +b.year; if (!oralSet(yr)) throw Err(400, "bad_request", "Выберите формат собеседования: 2026 или 2027");
  const variant = String(b.variant || ""); if (!/^[a-z0-9-]{1,24}$/.test(variant)) throw Err(400, "bad_request", "Неверный вариант");
  const T = tutorsOf(u.id); if (!T.length) throw Err(400, "no_tutor", "Сначала свяжитесь с репетитором по русскому языку во вкладке «ДЗ»");
  const tutorId = String(b.tutor_id || (T.length === 1 ? T[0].id : ""));
  if (!T.some((t) => t.id === tutorId)) throw Err(400, "bad_request", "Выберите репетитора по русскому, которому отправить записи");
  if (db.prepare("SELECT COUNT(*) n FROM oral WHERE student_id=? AND created_at>?").get(u.id, now() - 864e5).n >= ORAL_PER_DAY) throw Err(429, "rate_limited", `За сутки можно отправить до ${ORAL_PER_DAY} собеседований — продолжим завтра`);
  const id = crypto.randomBytes(8).toString("hex");
  db.prepare("INSERT INTO oral(id,student_id,tutor_id,yr,variant,title,self,created_at) VALUES(?,?,?,?,?,?,?,?)").run(id, u.id, tutorId, yr, variant, clean(b.title, 120), JSON.stringify(cleanSelf(yr, b.self)), now());
  return full(row(id), "student");
}

/** загрузка записи одного задания (тело — сами байты); readBody(limit) читает запрос с ограничением размера */
async function putPart(req, u, id, k, readBody) {
  const o = row(id), me = who(u, o);
  if (me !== "student") throw Err(403, "forbidden", "Записи загружает ученик");
  if (o.status !== "draft") throw Err(409, "sent", "Работа уже отправлена — запишите собеседование заново");
  const S = oralSet(o.yr); if (!S.tasks.some((t) => t.k === k)) throw Err(400, "bad_request", "Нет такого задания");
  const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase(), ext = TYPES[type];
  if (!ext) throw Err(415, "bad_type", "Запись — только аудио WebM, MP4 или Ogg");
  if (+req.headers["content-length"] > ORAL_PART_MAX) throw Err(413, "too_large", `Запись больше ${ORAL_PART_MAX / 1048576} МБ — сделайте её короче`);
  let buf; try { buf = await readBody(req, ORAL_PART_MAX); } catch (e) { if (e.status === 413) throw Err(413, "too_large", `Запись больше ${ORAL_PART_MAX / 1048576} МБ — сделайте её короче`); throw e; }
  if (!magicOk(ext, buf)) throw Err(415, "bad_type", "Файл не похож на аудиозапись");
  const parts = J(o.parts, []).filter((p) => p.k !== k), sec = Math.max(0, Math.min(600, Math.round(+new URL(req.url, "http://x").searchParams.get("sec") || 0)));
  fs.mkdirSync(dirOf(o.id), { recursive: true });
  for (const e of Object.values(TYPES)) fs.rmSync(path.join(dirOf(o.id), `${k}.${e}`), { force: true });
  fs.writeFileSync(path.join(dirOf(o.id), `${k}.${ext}`), buf);
  parts.push({ k, ext, size: buf.length, sec, at: now() }); parts.sort((a, b) => a.k - b.k);
  db.prepare("UPDATE oral SET parts=? WHERE id=?").run(JSON.stringify(parts), o.id);
  return full(row(id), "student");
}

function sendIt(u, id, b) {
  const o = row(id), me = who(u, o);
  if (me !== "student") throw Err(403, "forbidden", "Отправляет ученик");
  if (o.status !== "draft") return full(o, me);
  if (!J(o.parts, []).length) throw Err(400, "no_audio", "Нет ни одной записи — запишите хотя бы одно задание");
  if (!rusLink(o.tutor_id, u.id)) throw Err(400, "no_tutor", "Репетитор больше не ведёт вас по русскому — выберите другого");
  db.prepare("UPDATE oral SET status='new', sent_at=?, self=? WHERE id=?").run(now(), JSON.stringify(b && b.self ? cleanSelf(o.yr, b.self) : J(o.self, {})), o.id);
  emit(o.tutor_id, { t: "oral", what: "new", id: o.id });
  return full(row(id), "student");
}

function open(u, id) {
  const o = row(id), me = who(u, o);
  if (me === "tutor" && !o.seen_tutor) db.prepare("UPDATE oral SET seen_tutor=1 WHERE id=?").run(o.id);
  if (me === "student" && !o.seen_student) db.prepare("UPDATE oral SET seen_student=1 WHERE id=?").run(o.id);
  return full(row(id), me);
}

function score(u, id, b) {
  const o = row(id), me = who(u, o);
  if (me !== "tutor") throw Err(403, "forbidden", "Баллы ставит репетитор, которому отправлены записи");
  const crit = oralCrit(o.yr), input = b.scores && typeof b.scores === "object" ? b.scores : {}, raw = {}, cm = {};
  for (const c of crit) { const v = input[c.id] ?? input[c.code]; const x = v && typeof v === "object" ? v : { s: v };
    if (x.s === undefined || x.s === null || x.s === "" || !Number.isFinite(Number(x.s))) throw Err(400, "bad_request", `Поставьте балл по критерию ${c.code}`);
    raw[c.id] = x.s; cm[c.id] = clean(x.c, 400); }
  const skipped = Math.max(0, Math.min(oralSet(o.yr).tasks.length, Math.floor(+b.skipped || 0)));
  const R = oralTotal(o.yr, raw, { skipped }), saved = {};
  for (const c of crit) saved[c.id] = { s: R.scores[c.id], c: cm[c.id] || "" };
  const first = o.status !== "checked";
  db.prepare("UPDATE oral SET status='checked', scores=?, comment=?, total=?, checked_at=?, seen_student=0, seen_tutor=1 WHERE id=?")
    .run(encText(JSON.stringify({ crit: saved, notes: R.notes, skipped })), encText(clean(b.comment, 2000)), R.total, now(), o.id);
  emit(o.student_id, { t: "oral", what: first ? "checked" : "rescored", id: o.id });
  return full(row(id), "tutor");
}

function drop(o) { fs.rmSync(dirOf(o.id), { recursive: true, force: true }); db.prepare("DELETE FROM oral WHERE id=?").run(o.id); }
function withdraw(u, id) {
  const o = row(id), me = who(u, o);
  if (me !== "student") throw Err(403, "forbidden", "Удалить запись может только автор");
  if (o.status === "checked") throw Err(409, "checked", "Оценённую работу удалить нельзя — она удалится сама через 60 дней");
  drop(o); if (o.status === "new") emit(o.tutor_id, { t: "oral", what: "deleted", id: o.id });
  return { ok: true };
}

/** отдать запись (поддерживает Range — без него Safari не проигрывает аудио) */
function serveAudio(req, res, u, id, k, hsts) {
  const o = row(id); who(u, o);
  const p = J(o.parts, []).find((x) => x.k === k); if (!p) throw Err(404, "not_found", "Записи этого задания нет");
  const f = fileOf(o.id, p); let size; try { size = fs.statSync(f).size; } catch { throw Err(404, "not_found", "Запись не найдена"); }
  const h = { "content-type": MIME[p.ext], "accept-ranges": "bytes", "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-disposition": "inline", "referrer-policy": "same-origin", ...(hsts ? { "strict-transport-security": hsts } : {}) };
  const m = String(req.headers.range || "").match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let a = m[1] ? +m[1] : Math.max(0, size - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    if (a >= size || a > z) { res.writeHead(416, { ...h, "content-range": `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { ...h, "content-range": `bytes ${a}-${z}/${size}`, "content-length": z - a + 1 });
    if (req.method === "HEAD") return res.end();
    return fs.createReadStream(f, { start: a, end: z }).pipe(res);
  }
  res.writeHead(200, { ...h, "content-length": size });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(f).pipe(res);
}

/** удаление старого: работы старше 60 дней (вместе с записями) и неотправленные черновики старше суток */
export function purgeOral(t = now()) {
  let n = 0;
  for (const o of db.prepare("SELECT id FROM oral WHERE created_at<? OR (status='draft' AND created_at<?)").all(t - ORAL_KEEP_DAYS * 864e5, t - DRAFT_TTL)) { drop(o); n++; }
  // папки без записи в базе (например, аккаунт удалён) — тоже убираем
  try { const ids = new Set(db.prepare("SELECT id FROM oral").all().map((x) => x.id)); for (const d of fs.readdirSync(ORAL_DIR)) if (/^[a-f0-9]{16}$/.test(d) && !ids.has(d)) { fs.rmSync(path.join(ORAL_DIR, d), { recursive: true, force: true }); n++; } } catch {}
  return n;
}
export function startOralCleanup() { setTimeout(() => { try { purgeOral(); } catch {} }, 30e3).unref?.(); setInterval(() => { try { purgeOral(); } catch {} }, 6 * 3600e3).unref?.(); }
/** удаление аккаунта: записи, где он ученик или репетитор (строки удалит ON DELETE CASCADE, файлы — здесь) */
export function purgeOralOf(uid) { for (const o of db.prepare("SELECT id FROM oral WHERE student_id=? OR tutor_id=?").all(uid, uid)) fs.rmSync(dirOf(o.id), { recursive: true, force: true }); }

export const isOralPath = (p) => p === "/api/oral" || p.startsWith("/api/oral/");
/** маршруты /api/oral…: возвращает ответ (объект или промис), null — ответ уже отправлен, undefined — не наш адрес */
export function oralRoute(req, res, u, { readBody, readJSON, hsts = "" }) {
  const m = req.method, url = new URL(req.url, "http://x"), p = url.pathname;
  if (p === "/api/oral" && m === "GET") return listOral(u, url.searchParams.get("student") || "");
  if (p === "/api/oral" && m === "POST") return readJSON(req, 8e3).then((b) => create(u, b));
  const mm = p.match(/^\/api\/oral\/([a-f0-9]{16})(?:\/(send|score|part\/([1-4])))?$/);
  if (!mm) return undefined;
  const [, id, act, k] = mm;
  if (!act && m === "GET") return open(u, id);
  if (!act && m === "DELETE") return withdraw(u, id);
  if (act === "send" && m === "POST") return readJSON(req, 8e3).then((b) => sendIt(u, id, b));
  if (act === "score" && m === "POST") return readJSON(req, 40e3).then((b) => score(u, id, b));
  if (k && m === "PUT") return putPart(req, u, id, +k, readBody);
  if (k && (m === "GET" || m === "HEAD")) { serveAudio(req, res, u, id, +k, hsts); return null; }
  return undefined;
}
