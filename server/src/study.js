// v63. Всё, что держит ученика в тонусе:
//  • дата экзамена и цель (желаемый балл, сколько заданий в день) — отсчёт «до экзамена N дней» на главной;
//  • дневная активность и серия дней подряд;
//  • избранное: формулы, теория и задания со звёздочкой;
//  • напоминания: письмо «давно не заходил», «завтра срок ДЗ» и браузерные уведомления (Web Push, без сторонних сервисов).
import { examId, EXAM_RU } from "./exams.js";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, now } from "./db.js";
import { ensureColumn } from "./migrations.js";
import { config } from "./config.js";
import { isPro, isAdmin } from "./plans.js";
import { bankById, bankIndex } from "./bank/index.js";
import { sendMail } from "./mail.js";
import { mockSummary } from "./mock.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
db.exec(`CREATE TABLE IF NOT EXISTS study(
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  exam TEXT NOT NULL DEFAULT 'ege',
  exam_date TEXT NOT NULL DEFAULT '',
  goal INTEGER NOT NULL DEFAULT 0,
  daily INTEGER NOT NULL DEFAULT 10,
  notify TEXT NOT NULL DEFAULT '{}',
  unsub TEXT NOT NULL DEFAULT '',
  remind_at INTEGER NOT NULL DEFAULT 0,
  remind_n INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS study_days(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day));
CREATE TABLE IF NOT EXISTS favs(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', ref TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, PRIMARY KEY(user_id, key));
CREATE TABLE IF NOT EXISTS push_subs(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL);`);
ensureColumn(db, "hw", "due_reminded"); // v154: PRAGMA вместо try/catch (реестр — migrations.js)
try { db.exec("CREATE INDEX IF NOT EXISTS push_subs_user ON push_subs(user_id, created_at)"); } catch {} // v135: подписки человека — без просмотра всей таблицы
ensureColumn(db, "study_days", "sec"); // v76: время на сайте за день, в секундах

const MSK = 3 * 3600e3;
export const dayKey = (t = now()) => new Date(t + MSK).toISOString().slice(0, 10);
const NOTIFY0 = { email: true, push: false, days: 3, hw: true };
const FAV_MAX = 500, KINDS = ["formula", "theory", "task", "lesson"];
const cl = (s, n) => String(s ?? "").slice(0, n);

function rowOf(uid) {
  let r = db.prepare("SELECT * FROM study WHERE user_id=?").get(uid);
  if (!r) { db.prepare("INSERT OR IGNORE INTO study(user_id,unsub) VALUES(?,?)").run(uid, crypto.randomBytes(16).toString("hex")); r = db.prepare("SELECT * FROM study WHERE user_id=?").get(uid); }
  if (!r.unsub) { r.unsub = crypto.randomBytes(16).toString("hex"); db.prepare("UPDATE study SET unsub=? WHERE user_id=?").run(r.unsub, uid); }
  return r;
}
const notifyOf = (r) => { let o = {}; try { o = JSON.parse(r.notify || "{}"); } catch {} return { ...NOTIFY0, ...o }; };

/** серия: сколько дней подряд была активность (сегодняшний день засчитывается, если уже есть хоть одно задание) */
export function streakOf(uid) {
  const rows = db.prepare("SELECT day,n FROM study_days WHERE user_id=? AND n>0 ORDER BY day DESC LIMIT 400").all(uid), set = new Set(rows.map((r) => r.day));
  let t = now(), s = 0; if (!set.has(dayKey(t))) t -= 864e5;
  while (set.has(dayKey(t))) { s++; t -= 864e5; }
  let best = 0, run = 0, prev = null; for (const d of rows.map((r) => r.day).reverse()) { const x = Date.parse(d); run = prev !== null && x - prev === 864e5 ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  return { streak: s, best: Math.max(best, s) };
}
function daysOf(uid, n = 28) { const from = dayKey(now() - (n - 1) * 864e5); const m = {}; for (const r of db.prepare("SELECT day,n FROM study_days WHERE user_id=? AND day>=?").all(uid, from)) m[r.day] = r.n; const out = []; for (let i = n - 1; i >= 0; i--) { const d = dayKey(now() - i * 864e5); out.push([d, m[d] || 0]); } return out; }

function info(u) {
  const r = rowOf(u.id), today = dayKey(), t = db.prepare("SELECT n, sec FROM study_days WHERE user_id=? AND day=?").get(u.id, today);
  const favs = db.prepare("SELECT key,kind,title,ref,created_at FROM favs WHERE user_id=? ORDER BY created_at DESC").all(u.id);
  return { exam: r.exam, examDate: r.exam_date, goal: r.goal, daily: r.daily, notify: notifyOf(r), today: t ? t.n : 0, secToday: t ? t.sec : 0, day: today, ...streakOf(u.id), days: daysOf(u.id),
    favs: favs.map((f) => ({ key: f.key, kind: f.kind, title: f.title, ref: f.ref, at: f.created_at })), mock: mockSummary(u.id), pushKey: vapid().pub, now: now() };
}
/** засчитать решённые задания (вызывается из генератора, ДЗ, банка, пробника, карточек) */
export function addActivity(uid, n = 1) {
  n = Math.max(0, Math.min(50, Math.round(+n || 0))); if (!n) return;
  db.prepare("INSERT INTO study_days(user_id,day,n) VALUES(?,?,?) ON CONFLICT(user_id,day) DO UPDATE SET n=MIN(1000, n+excluded.n)").run(uid, dayKey(), n);
  db.prepare("UPDATE study SET remind_n=0 WHERE user_id=?").run(uid);
}

// ---------- избранное: задания банка отдаём целиком (с учётом тарифа), остальное — ссылки на справочник клиента ----------
function favTask(u, id) {
  const it = bankById(id); if (!it) return null;
  const full = isPro(u), freeMax = full ? 0 : Math.max(0, config.bankFreePages) * 20;
  if (!full && !(freeMax && bankIndex(it) >= 0 && bankIndex(it) < freeMax)) return { id: it.id, exam: it.exam, n: it.n, text: it.text, fig: it.fig || null, locked: true };
  // v151: ответ к заданию из ДЗ, которое ученик ещё решает, не отдаём и через «Избранное» (в банке он скрыт с v95, а здесь — нет)
  if (u.role === "student" && hwHidden(u.id, it.id)) return { id: it.id, exam: it.exam, n: it.n, text: it.text, fig: it.fig || null, answer: HW_HIDDEN, solution: "", hidden: true };
  return { id: it.id, exam: it.exam, n: it.n, text: it.text, fig: it.fig || null, answer: it.answer, solution: it.solution };
}
const HW_HIDDEN = "скрыт — это задание из вашего ДЗ, ответ появится после сдачи";
/** задание стоит в ДЗ ученика, где ответы ему ещё не показаны (те же правила, что на странице ДЗ) */
const hwHidden = (uid, taskId) => !!db.prepare("SELECT 1 FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE h.student_id=? AND h.closed_at=0 AND (i.task_id=? OR i.grp=?) AND NOT (h.answers='always' OR (h.answers='after' AND h.finished_at>0)) LIMIT 1").get(uid, taskId, taskId);

export async function studyRoute(m, p, url, b, u) {
  if (p === "/api/study" && m === "GET") return info(u);
  if (p === "/api/study/settings" && m === "POST") {
    const r = rowOf(u.id), sets = [], v = [];
    if (b.exam !== undefined) { sets.push("exam=?"); v.push(examId(b.exam)); } // v102: и ЕГЭ база; v120: и русский
    if (b.examDate !== undefined) { const d = String(b.examDate || ""); if (d && !/^20\d\d-\d\d-\d\d$/.test(d)) throw Err(400, "bad_date", "Неверная дата"); sets.push("exam_date=?"); v.push(d); }
    if (b.goal !== undefined) { sets.push("goal=?"); v.push(Math.max(0, Math.min(100, Math.round(+b.goal || 0)))); }
    if (b.daily !== undefined) { sets.push("daily=?"); v.push(Math.max(1, Math.min(200, Math.round(+b.daily || 10)))); }
    if (b.notify && typeof b.notify === "object") { const o = notifyOf(r), x = b.notify; if (x.email !== undefined) o.email = !!x.email; if (x.push !== undefined) o.push = !!x.push; if (x.hw !== undefined) o.hw = !!x.hw; if (x.days !== undefined) o.days = [1, 2, 3, 5, 7].includes(+x.days) ? +x.days : 3; sets.push("notify=?"); v.push(JSON.stringify(o)); }
    if (sets.length) db.prepare(`UPDATE study SET ${sets.join(",")} WHERE user_id=?`).run(...v, u.id);
    return info(u);
  }
  if (p === "/api/study/act" && m === "POST") { addActivity(u.id, b.n || 1); const t = db.prepare("SELECT n FROM study_days WHERE user_id=? AND day=?").get(u.id, dayKey()); return { today: t ? t.n : 0, ...streakOf(u.id) }; }
  // v76: время на сайте — страница присылает активные секунды раз в минуту (не больше 120 за раз, не больше суток за день)
  if (p === "/api/study/time" && m === "POST") {
    const s = Math.max(0, Math.min(120, Math.round(+b.s || 0)));
    if (s) db.prepare("INSERT INTO study_days(user_id,day,n,sec) VALUES(?,?,0,?) ON CONFLICT(user_id,day) DO UPDATE SET sec=MIN(86400, sec+excluded.sec)").run(u.id, dayKey(), s);
    const t = db.prepare("SELECT sec FROM study_days WHERE user_id=? AND day=?").get(u.id, dayKey()); return { secToday: t ? t.sec : 0 };
  }
  if (p === "/api/study/fav" && m === "POST") {
    const key = cl(b.key, 160), kind = KINDS.includes(b.kind) ? b.kind : "";
    if (!key || !kind) throw Err(400, "bad_fav", "Неверная закладка");
    const has = db.prepare("SELECT 1 FROM favs WHERE user_id=? AND key=?").get(u.id, key);
    const on = b.on === undefined ? !has : !!b.on;
    if (!on) db.prepare("DELETE FROM favs WHERE user_id=? AND key=?").run(u.id, key);
    else if (!has) {
      if (db.prepare("SELECT COUNT(*) n FROM favs WHERE user_id=?").get(u.id).n >= FAV_MAX) throw Err(413, "fav_full", `В избранном уже ${FAV_MAX} закладок — уберите старые`);
      if (kind === "task" && !bankById(b.ref)) throw Err(404, "not_found", "Задание не найдено");
      db.prepare("INSERT INTO favs(user_id,key,kind,title,ref,created_at) VALUES(?,?,?,?,?,?)").run(u.id, key, kind, cl(b.title, 200), cl(b.ref, 300), now());
    }
    return { on, favs: db.prepare("SELECT key,kind,title,ref,created_at at FROM favs WHERE user_id=? ORDER BY created_at DESC").all(u.id) };
  }
  if (p === "/api/study/fav-tasks" && m === "GET") {
    const ids = db.prepare("SELECT ref FROM favs WHERE user_id=? AND kind='task' ORDER BY created_at DESC").all(u.id).map((r) => r.ref);
    return { items: ids.map((id) => favTask(u, id)).filter(Boolean) };
  }
  if (p === "/api/push/sub" && m === "POST") {
    const ep = cl(b.endpoint, 1000), k = b.keys || {};
    if (!/^https:\/\//.test(ep) || !/^[\w-]{80,100}$/.test(k.p256dh || "") || !/^[\w-]{16,32}$/.test(k.auth || "")) throw Err(400, "bad_sub", "Браузер прислал неверную подписку");
    db.prepare("DELETE FROM push_subs WHERE endpoint=?").run(ep);
    if (db.prepare("SELECT COUNT(*) n FROM push_subs WHERE user_id=?").get(u.id).n >= 8) db.prepare("DELETE FROM push_subs WHERE id=(SELECT id FROM push_subs WHERE user_id=? ORDER BY created_at LIMIT 1)").run(u.id);
    db.prepare("INSERT INTO push_subs(id,user_id,endpoint,p256dh,auth,created_at) VALUES(?,?,?,?,?,?)").run(crypto.randomBytes(8).toString("hex"), u.id, ep, k.p256dh, k.auth, now());
    const r = rowOf(u.id), o = notifyOf(r); o.push = true; db.prepare("UPDATE study SET notify=? WHERE user_id=?").run(JSON.stringify(o), u.id);
    return { ok: true };
  }
  if (p === "/api/push/unsub" && m === "POST") { db.prepare("DELETE FROM push_subs WHERE user_id=? AND endpoint=?").run(u.id, cl(b.endpoint, 1000)); return { ok: true }; }
  if (p === "/api/push/test" && m === "POST") { const n = await pushTo(u.id, { title: "Уведомления включены", body: "Так будут выглядеть напоминания о занятиях и домашке", url: "/#/home" }); return { sent: n }; }
  return undefined;
}

// ---------- Web Push (RFC 8291 шифрование + RFC 8292 VAPID) на встроенном crypto ----------
const b64u = (buf) => Buffer.from(buf).toString("base64url");
let VAPID = null;
export function vapid() {
  if (VAPID) return VAPID;
  const f = path.join(config.dataDir, "vapid.json");
  let jwk = null; try { jwk = JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
  if (!jwk) { const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" }); jwk = privateKey.export({ format: "jwk" }); try { fs.writeFileSync(f, JSON.stringify(jwk), { mode: 0o600 }); } catch {} }
  const key = crypto.createPrivateKey({ key: jwk, format: "jwk" });
  const pub = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]));
  return (VAPID = { key, pub });
}
function vapidHeader(endpoint) {
  const aud = new URL(endpoint).origin, V = vapid();
  const sub = /^https:/.test(config.publicUrl) ? config.publicUrl : "mailto:noreply@example.ru";
  const h = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" })), c = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub }));
  const sig = crypto.sign("sha256", Buffer.from(h + "." + c), { key: V.key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${h}.${c}.${b64u(sig)}, k=${V.pub}`;
}
const hmac = (k, d) => crypto.createHmac("sha256", k).update(d).digest();
/** шифрование содержимого уведомления для конкретного браузера (aes128gcm) */
export function encryptPush(payload, p256dh, auth, _salt, _ecdh) {
  const ua = Buffer.from(p256dh, "base64url"), sec = Buffer.from(auth, "base64url");
  const e = _ecdh || crypto.createECDH("prime256v1"); if (!_ecdh) e.generateKeys(); const as = e.getPublicKey();
  const shared = e.computeSecret(ua), salt = _salt || crypto.randomBytes(16);
  const ikm = hmac(hmac(sec, shared), Buffer.concat([Buffer.from("WebPush: info\0"), ua, as, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16), nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);
  const c = crypto.createCipheriv("aes-128-gcm", cek, nonce), body = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = as.length;
  return Buffer.concat([head, as, body]);
}
export const pushLog = []; // для автотестов: что отправили бы (в режиме MAIL_PROVIDER=log реальных запросов не делаем)
export async function pushTo(uid, msg) {
  const subs = db.prepare("SELECT * FROM push_subs WHERE user_id=?").all(uid); let ok = 0;
  for (const s of subs) {
    const body = encryptPush(JSON.stringify(msg), s.p256dh, s.auth);
    if (config.mail.provider === "log") { pushLog.push({ uid, endpoint: s.endpoint, msg, size: body.length }); if (pushLog.length > 50) pushLog.shift(); ok++; continue; }
    try {
      const r = await fetch(s.endpoint, { method: "POST", headers: { authorization: vapidHeader(s.endpoint), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "86400", urgency: "normal" }, body, signal: AbortSignal.timeout(10e3) });
      if (r.status === 404 || r.status === 410) db.prepare("DELETE FROM push_subs WHERE id=?").run(s.id); else if (r.ok) ok++;
    } catch {}
  }
  return ok;
}

/** v151: Web Push о новом ДЗ — ученику, у которого включены уведомления в браузере и не выключены напоминания о домашке */
export async function pushHwNew(uid, h) {
  const r = db.prepare("SELECT notify FROM study WHERE user_id=?").get(uid); if (!r) return 0;
  const o = notifyOf(r); if (!o.push || !o.hw) return 0;
  const due = h.due ? `, срок до ${h.due.split("-").reverse().join(".")}` : "";
  return pushTo(uid, { title: "Новое домашнее задание", body: `«${h.title}» — ${h.n} ${plural(h.n, "задание", "задания", "заданий")}${due}`, url: `/#/hw/${h.id}` });
}

// ---------- напоминания ----------
const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };
const daysLeft = (d) => d ? Math.ceil((Date.parse(d + "T07:00:00Z") - now()) / 864e5) : null;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function letter(lines, href, label, unsubLink) {
  const text = `Здравствуйте!\n\n${lines.join("\n\n")}\n\n${label}: ${href}\n\nНе хотите получать напоминания? Отписаться: ${unsubLink}\n\n— Scorly`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#1C1E3F;max-width:520px"><p>Здравствуйте!</p>${lines.map((s) => `<p>${esc(s)}</p>`).join("")}
<p><a href="${href}" style="display:inline-block;background:#5A46DE;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold">${esc(label)}</a></p>
<p style="color:#5F6388;font-size:13px">Это напоминание о подготовке. <a href="${unsubLink}" style="color:#5F6388">Отписаться от напоминаний</a></p></div>`;
  return { text, html };
}
const IDLE = ["Задачи сами себя не решат 🙂", "Десять минут в день лучше, чем три часа раз в неделю.", "Каждое решённое задание — плюс к баллу на экзамене.", "Вернись хотя бы на пару задач — серия дней начнётся заново."];
/** Один проход рассылки. Вызывается раз в 30 минут; пишем только днём по Москве (10–20 ч) */
export async function remindTick(force = false) {
  const h = new Date(now() + MSK).getUTCHours(); if (!force && (h < 10 || h >= 20)) return { idle: 0, hw: 0, streak: 0 };
  const site = config.publicUrl; let idle = 0, hw = 0;
  // 1) «Давно не заходил»: только ученики; не чаще раза в N дней и не больше 3 писем подряд без ответа
  const rows = db.prepare(`SELECT u.id, u.email, u.first_name, u.last_seen, u.created_at, s.notify, s.exam, s.exam_date, s.remind_at, s.remind_n, s.unsub FROM users u JOIN study s ON s.user_id=u.id WHERE u.role='student' AND u.blocked_at=0`).all();
  for (const r of rows) {
    const o = notifyOf(r), gap = o.days * 864e5, last = Math.max(r.last_seen || 0, r.created_at || 0);
    if (!(o.email || o.push) || now() - last < gap || now() - r.remind_at < gap || r.remind_n >= 3) continue;
    const dl = daysLeft(r.exam_date), ex = EXAM_RU(r.exam), nm = r.first_name ? r.first_name + ", " : "", away = Math.floor((now() - last) / 864e5);
    const L = [`${nm}вы не заходили ${away} ${plural(away, "день", "дня", "дней")}.`, dl !== null && dl > 0 ? `До ${ex} осталось ${dl} ${plural(dl, "день", "дня", "дней")} — самое время решить пару заданий.` : IDLE[r.remind_n % IDLE.length]];
    const un = `${site}/api/unsub?t=${r.unsub}`;
    db.prepare("UPDATE study SET remind_at=?, remind_n=remind_n+1 WHERE user_id=?").run(now(), r.id);
    if (o.email) { const l = letter(L, site + "/#/home", "Продолжить подготовку", un); sendMail(r.email, `${dl !== null && dl > 0 ? `До ${ex} ${dl} ${plural(dl, "день", "дня", "дней")}` : "Пора вернуться к подготовке"} — Scorly`, l.text, l.html).catch(() => {}); }
    if (o.push) pushTo(r.id, { title: dl !== null && dl > 0 ? `До ${ex} ${dl} ${plural(dl, "день", "дня", "дней")}` : "Пора позаниматься", body: L.join(" "), url: "/#/home" }).catch(() => {});
    idle++;
  }
  // 2) «Завтра срок домашки»: ДЗ не сдано, срок — завтра (по Москве).
  // v151: и «сегодня последний день» — ДЗ, выданное вечером (после 20:00) со сроком «завтра», раньше не получало напоминания вовсе:
  // утром его срок был уже «сегодня», а искали только «завтра». Свежее ДЗ (выдано меньше 3 часов назад) не трогаем — о нём только что пришло письмо.
  const today = dayKey(), tomorrow = dayKey(now() + 864e5);
  const hws = db.prepare(`SELECT h.id, h.title, h.due, h.student_id, u.email, s.notify, s.unsub FROM hw h JOIN users u ON u.id=h.student_id LEFT JOIN study s ON s.user_id=h.student_id
    WHERE (h.due=? OR (h.due=? AND h.created_at<?)) AND h.finished_at=0 AND h.closed_at=0 AND h.due_reminded=0`).all(tomorrow, today, now() - 3 * 3600e3);
  for (const r of hws) {
    db.prepare("UPDATE hw SET due_reminded=1 WHERE id=?").run(r.id);
    const o = r.notify ? notifyOf(r) : NOTIFY0; if (!o.hw) continue;
    const last = r.due === today, head = last ? "Сегодня последний день сдать домашку" : "Завтра срок домашки";
    const un = `${site}/api/unsub?t=${r.unsub || rowOf(r.student_id).unsub}`, L = [`${last ? "Сегодня последний день" : "Завтра срок"} сдачи домашнего задания «${r.title}». Вы ещё не нажали «Завершить работу».`];
    if (o.email) { const l = letter(L, `${site}/#/hw/${r.id}`, "Открыть задание", un); sendMail(r.email, `${head} — Scorly`, l.text, l.html).catch(() => {}); }
    if (o.push) pushTo(r.student_id, { title: head, body: `«${r.title}» — ещё не сдано`, url: `/#/hw/${r.id}` }).catch(() => {});
    hw++;
  }
  const streak = await streakTick(site);
  return { idle, hw, streak };
}

// v151: «Серия не сгорит». Вечером (18:00–20:00 по Москве — всегда, даже при force) ученику с серией от 2 дней, который сегодня ещё
// ничего не решил, — ОДНО напоминание в день: push, если уведомления в браузере включены; письмо — только если включены письма-напоминания
// и push не дошёл (чтобы не дублировать). Не чаще раза в день (kv streak.rem = день), не тому, кому сегодня уже ушло «давно не заходил».
// «Нет активности» = study_days.n сегодня = 0: верное решение в банке засчитывается через addActivity (bankprog.js), ДЗ/карточки/пробник — через /api/study/act.
const STREAK_H = [18, 20];
try { db.exec("CREATE INDEX IF NOT EXISTS study_days_day ON study_days(day, n)"); } catch {} // кто занимался вчера — без просмотра всей таблицы
async function streakTick(site) {
  const t = now(), h = new Date(t + MSK).getUTCHours(); if (h < STREAK_H[0] || h >= STREAK_H[1]) return 0;
  const today = dayKey(t), yest = dayKey(t - 864e5), t0 = Date.parse(today + "T00:00:00Z") - MSK;
  const rows = db.prepare(`SELECT u.id, u.email, u.first_name, s.notify, s.unsub, s.remind_at FROM study_days d JOIN users u ON u.id=d.user_id LEFT JOIN study s ON s.user_id=u.id
    WHERE d.day=? AND d.n>0 AND u.role='student' AND u.blocked_at=0
      AND NOT EXISTS (SELECT 1 FROM study_days x WHERE x.user_id=d.user_id AND x.day=? AND x.n>0)
      AND NOT EXISTS (SELECT 1 FROM kv WHERE kv.user_id=d.user_id AND kv.k='streak.rem' AND kv.v=?)`).all(yest, today, today);
  let sent = 0;
  for (const r of rows) {
    const o = r.notify ? notifyOf(r) : NOTIFY0; if (!o.push && !o.email) continue; // выключил все напоминания
    if ((r.remind_at || 0) >= t0) continue; // сегодня уже было напоминание «давно не заходил»
    const n = streakOf(r.id).streak; if (n < 2) continue;
    db.prepare("INSERT INTO kv(user_id,k,v,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,k) DO UPDATE SET v=excluded.v, updated_at=excluded.updated_at").run(r.id, "streak.rem", today, t);
    const head = `Серия ${n} ${plural(n, "день", "дня", "дней")} сгорит сегодня`, body = "Реши одно задание — и серия продолжится. План на сегодня уже готов.";
    let pushed = 0; if (o.push) pushed = await pushTo(r.id, { title: head, body, url: "/#/home" }).catch(() => 0);
    if (!pushed && o.email && r.email) {
      const L = [`${r.first_name ? r.first_name + ", у" : "У"} тебя серия ${n} ${plural(n, "день", "дня", "дней")} подряд — сегодня ещё ни одного задания.`, "Хватит одного решённого задания до полуночи, чтобы серия не сгорела. План на сегодня уже ждёт на главной."];
      const l = letter(L, site + "/#/home", "Открыть план на сегодня", `${site}/api/unsub?t=${r.unsub || rowOf(r.id).unsub}`);
      sendMail(r.email, `${head} — реши одно задание`, l.text, l.html).catch(() => {});
    }
    sent++;
  }
  return sent;
}
export function startReminders() { const t = setInterval(() => { remindTick().catch(() => {}); }, 30 * 60e3); t.unref?.(); }

/** страница отписки (ссылка из письма) */
export function unsubPage(token, confirm) {
  const r = /^[a-f0-9]{32}$/.test(token) ? db.prepare("SELECT * FROM study WHERE unsub=?").get(token) : null;
  const page = (h, p, form) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Напоминания</title>
<style>body{margin:0;font:16px/1.5 system-ui,Arial,sans-serif;background:#F4F3FF;color:#1C1E3F;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px}
.b{background:#fff;border-radius:18px;padding:26px;max-width:440px;box-shadow:0 14px 40px rgba(60,40,190,.14)}h1{font-size:21px;margin:0 0 8px}p{margin:0 0 14px;color:#5F6388}
button,a.k{display:inline-block;font:inherit;font-weight:600;background:#5A46DE;color:#fff;border:0;border-radius:12px;padding:11px 18px;text-decoration:none;cursor:pointer}</style></head>
<body><div class="b"><h1>${h}</h1><p>${p}</p>${form || `<a class="k" href="/">На сайт</a>`}</div></body></html>`;
  if (!r) return page("Ссылка устарела", "Не нашли подписку по этой ссылке. Настроить напоминания можно на главной странице сайта.");
  if (!confirm) return page("Отписаться от напоминаний?", "Больше не будем присылать письма «давно не заходили» и «завтра срок домашки». Включить снова можно на главной странице сайта.", `<form method="post"><button>Отписаться</button></form>`);
  const o = notifyOf(r); o.email = false; o.hw = false; db.prepare("UPDATE study SET notify=? WHERE user_id=?").run(JSON.stringify(o), r.user_id);
  return page("Готово", "Письма-напоминания отключены. Включить их снова можно на главной странице сайта в блоке «Напоминания».");
}
