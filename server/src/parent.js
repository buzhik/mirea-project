// «Отчёт для родителей»: репетитор создаёт закрытую ссылку на страницу прогресса одного ученика и отправляет её родителю.
// Родителю аккаунт не нужен. Ссылка — 128 бит случайности, в базе только её sha256 (как сессии и сброс пароля в auth.js);
// отзывается, по умолчанию живёт 90 дней. На странице — только имя ученика (без фамилии), никаких почт, телефонов и сумм денег.
// Данные берутся «вживую» при каждом открытии: журнал репетитора (уроки, расписание, оплаты) и, если ученик привязан
// к аккаунту на платформе, — его ДЗ с автопроверкой и дни активности.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, now } from "./db.js";
import { config } from "./config.js";
import { encText, decText } from "./secret.js";
import { maskBad } from "./profanity.js";
import { activeLink } from "./hw.js";
import { dayKey, streakOf } from "./study.js";
import { isExam, subjOf, PART1, EXAM_NAME, EXAM_RU, maxNum } from "./exams.js";
import { mockScores } from "./mock.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
export const TOKEN_RX = /^[A-Za-z0-9_-]{22}$/; // 16 байт в base64url
/** разделы отчёта и их значения по умолчанию; оплата выключена, пока репетитор сам её не включит */
export const SECTIONS = { lessons: 1, next: 1, topics: 1, hw: 1, nums: 1, prep: 1, activity: 0, pay: 0 }; // v151: prep — «Карта подготовки»
const DAYS = [30, 90, 180, 0]; // 0 — бессрочно
const COMMENT_MAX = 1000, MAX_REPORTS = 500;
const DAY = 864e5;

// ---------- журнал репетитора (kv «main», как его сохраняет src/tutor.html; большой журнал хранится частями) ----------
export function journalOf(uid) {
  const r = db.prepare("SELECT v FROM kv WHERE user_id=? AND k='main'").get(uid); if (!r) return null;
  try {
    const d = JSON.parse(r.v); let j = null;
    if (typeof d.json === "string") j = d.json;
    else if (d.parts && /^[\w]{1,40}$/.test(String(d.ver || ""))) {
      j = ""; for (let i = 0; i < Math.min(+d.parts || 0, 400); i++) { const p = db.prepare("SELECT v FROM kv WHERE user_id=? AND k=?").get(uid, `main__${d.ver}_${i}`); if (!p) return null; j += JSON.parse(p.v).json || ""; }
    }
    const S = j ? JSON.parse(j) : null; if (!S || typeof S !== "object") return null;
    for (const k of ["students", "lessons", "payments", "sched", "topics"]) if (!Array.isArray(S[k])) S[k] = [];
    return S;
  } catch { return null; }
}

// ---------- названия номеров экзамена: берём из собранного журнала (public/index.html, объект GXS) ----------
let TITLES = null;
function numTitle(exam, n) {
  if (!TITLES) {
    TITLES = {};
    try {
      const html = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/index.html"), "utf8");
      const a = html.indexOf("const GXS={"), b = html.indexOf("let payAll", a), src = a >= 0 && b > a ? html.slice(a, b) : "";
      for (const m of src.matchAll(/(?:^|\n|\{)(ege|oge|base|rege|roge|iege|ioge):\{name:"[^"]*"(?:,subj:"\w+")?,spec:\[([\s\S]*?)\]\],/g)) {
        const t = (TITLES[m[1]] = {});
        for (const x of m[2].matchAll(/\[(\d+),"([^"]+)"/g)) t[x[1]] = x[2].replace(/\s*\(развёрнутое\)/, "").split(":")[0].trim();
      }
    } catch {}
  }
  return (TITLES[exam] || {})[n] || "";
}

// ---------- кто этот ученик: журнал + связь с аккаунтом ----------
function resolve(tutorId, journalSid, studentId) {
  let link = studentId ? activeLink(tutorId, studentId) : null;
  if (!link && journalSid) link = db.prepare("SELECT * FROM links WHERE tutor_id=? AND journal_sid=? AND status='active' ORDER BY accepted_at DESC LIMIT 1").get(tutorId, journalSid) || null;
  const sid = journalSid || (link && link.journal_sid) || "";
  const J = sid ? journalOf(tutorId) : null;
  const js = J ? J.students.find((s) => String(s.id) === sid) || null : null;
  const st = link ? db.prepare("SELECT id, first_name FROM users WHERE id=?").get(link.student_id) || null : null;
  return { link: st ? link : null, J: js ? J : null, js, st, sid: js ? sid : "" };
}
const firstWord = (s) => String(s || "").trim().split(/\s+/)[0].slice(0, 40);
/** имя ученика для отчёта — только имя, без фамилии */
const firstName = (R) => firstWord(R.js && R.js.name) || firstWord(R.st && R.st.first_name) || "Ученик";
/** репетитор: «Анна Р.» — имя и первая буква фамилии */
function tutorLabel(uid) {
  const u = db.prepare("SELECT first_name, last_name FROM users WHERE id=?").get(uid); if (!u || !u.first_name) return "";
  return u.first_name + (u.last_name ? " " + u.last_name[0] + "." : "");
}

const secOf = (r) => { let o = {}; try { o = JSON.parse(r.sections || "{}"); } catch {} const s = {}; for (const k of Object.keys(SECTIONS)) s[k] = o[k] === undefined ? SECTIONS[k] : o[k] ? 1 : 0; return s; };
const isActive = (r, t = now()) => !!r.token_hash && !r.revoked_at && (!r.expires_at || r.expires_at > t);
function pubRep(r) {
  if (!r) return null; const t = now();
  return { id: r.id, active: isActive(r, t), revoked: !r.token_hash || !!r.revoked_at, expired: !!(r.token_hash && !r.revoked_at && r.expires_at && r.expires_at <= t),
    createdAt: r.created_at, updatedAt: r.updated_at, expiresAt: r.expires_at, views: r.views, lastView: r.last_view, sections: secOf(r), comment: decText(r.comment), exam: r.exam, days: r.days };
}
const repRow = (id) => db.prepare("SELECT * FROM parent_reports WHERE id=?").get(String(id || ""));
function ownRep(u, id) { const r = repRow(id); if (!r || r.tutor_id !== u.id) throw Err(404, "not_found", "Отчёт не найден"); return r; }

/** проверяет, что ученик — этого репетитора, и возвращает ключи для поиска отчёта */
function target(u, b) {
  const sid = String(b.sid || "").slice(0, 40), student = String(b.student || "").slice(0, 40);
  if (!sid && !student) throw Err(400, "bad_student", "Не выбран ученик");
  let link = null, jsid = "";
  if (sid) {
    if (!/^[\w-]{1,40}$/.test(sid)) throw Err(404, "not_found", "Ученик не найден");
    const J = journalOf(u.id); if (!J || !J.students.some((s) => String(s.id) === sid)) throw Err(404, "not_found", "Ученик не найден");
    jsid = sid;
    link = db.prepare("SELECT * FROM links WHERE tutor_id=? AND journal_sid=? AND status='active' LIMIT 1").get(u.id, sid) || null;
  }
  if (student) {
    const l = activeLink(u.id, student); if (!l) throw Err(404, "not_found", "Ученик не найден");
    link = l; if (!jsid && l.journal_sid) { const J = journalOf(u.id); if (J && J.students.some((s) => String(s.id) === l.journal_sid)) jsid = l.journal_sid; }
  }
  const stId = link ? link.student_id : "";
  const keys = [jsid && "j:" + jsid, stId && "u:" + stId].filter(Boolean);
  return { jsid, stId, keys, skey: keys[0] };
}
function findRep(u, T) {
  for (const k of T.keys) { const r = db.prepare("SELECT * FROM parent_reports WHERE tutor_id=? AND skey=?").get(u.id, k); if (r) return r; }
  return null;
}
function cleanSettings(b, cur) {
  const o = {};
  if (b.sections && typeof b.sections === "object") { const c = cur ? secOf(cur) : { ...SECTIONS }, s = {}; for (const k of Object.keys(SECTIONS)) s[k] = b.sections[k] === undefined ? c[k] : b.sections[k] ? 1 : 0; o.sections = JSON.stringify(s); }
  if (b.comment !== undefined) o.comment = encText(maskBad(String(b.comment ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, COMMENT_MAX)));
  if (b.exam !== undefined) o.exam = isExam(b.exam) ? String(b.exam) : "";
  if (b.days !== undefined) o.days = DAYS.includes(+b.days) ? +b.days : 90;
  return o;
}
const linkUrl = (tok) => config.publicUrl.replace(/\/$/, "") + "/r/" + tok;
const expiresFor = (from, days) => (days ? from + days * DAY : 0);

/** новая ссылка (или замена старой): старая сразу перестаёт работать */
function issue(u, b) {
  if (u.role === "student") throw Err(403, "forbidden", "Отчёт для родителей создаёт репетитор");
  const T = target(u, b); let r = findRep(u, T);
  const tok = crypto.randomBytes(16).toString("base64url"), t = now(), S = cleanSettings(b, r);
  if (!r) {
    if (db.prepare("SELECT COUNT(*) n FROM parent_reports WHERE tutor_id=?").get(u.id).n >= MAX_REPORTS) throw Err(429, "rate_limited", "Слишком много отчётов");
    const id = crypto.randomBytes(8).toString("hex"), days = S.days ?? 90;
    db.prepare("INSERT INTO parent_reports(id,tutor_id,skey,journal_sid,student_id,token_hash,sections,comment,exam,days,created_at,updated_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, u.id, T.skey, T.jsid, T.stId, sha(tok), S.sections || JSON.stringify(SECTIONS), S.comment || "", S.exam || "", days, t, t, expiresFor(t, days));
    r = repRow(id);
  } else {
    const days = S.days ?? r.days;
    db.prepare("UPDATE parent_reports SET token_hash=?, revoked_at=0, created_at=?, updated_at=?, expires_at=?, days=?, views=0, last_view=0, journal_sid=?, student_id=?, sections=?, comment=?, exam=? WHERE id=?")
      .run(sha(tok), t, t, expiresFor(t, days), days, T.jsid || r.journal_sid, T.stId || r.student_id, S.sections ?? r.sections, S.comment ?? r.comment, S.exam ?? r.exam, r.id);
    r = repRow(r.id);
  }
  return { report: pubRep(r), url: linkUrl(tok) };
}
function saveSettings(u, r, b) {
  const S = cleanSettings(b, r), sets = [], v = [];
  for (const k of ["sections", "comment", "exam", "days"]) if (S[k] !== undefined) { sets.push(k + "=?"); v.push(S[k]); }
  if (S.days !== undefined) { sets.push("expires_at=?"); v.push(expiresFor(r.created_at, S.days)); }
  if (sets.length) db.prepare(`UPDATE parent_reports SET ${sets.join(",")}, updated_at=? WHERE id=?`).run(...v, now(), r.id);
  return { report: pubRep(repRow(r.id)) };
}

/** маршруты репетитора (после входа). undefined — адрес не наш */
export function parentRoute(m, p, url, b, u) {
  if (!(p === "/api/parent" || p.startsWith("/api/parent/"))) return undefined;
  if (u.role === "student") throw Err(403, "forbidden", "Отчёт для родителей создаёт репетитор");
  if (p === "/api/parent" && m === "GET") {
    const T = target(u, { sid: url.searchParams.get("sid") || "", student: url.searchParams.get("student") || "" });
    const R = resolve(u.id, T.jsid, T.stId), r = findRep(u, T);
    return { report: pubRep(r), name: firstName(R), linked: !!R.link, journal: !!R.js, exam: r && r.exam ? r.exam : autoExam(u.id, R), sections: Object.keys(SECTIONS), days: DAYS };
  }
  if (p === "/api/parent/link" && m === "POST") return issue(u, b);
  const mm = p.match(/^\/api\/parent\/([a-f0-9]{16})(?:\/(revoke))?$/);
  if (mm && m === "POST") {
    const r = ownRep(u, mm[1]);
    if (mm[2] === "revoke") { db.prepare("UPDATE parent_reports SET token_hash=NULL, revoked_at=?, updated_at=? WHERE id=?").run(now(), now(), r.id); return { report: pubRep(repRow(r.id)) }; }
    return saveSettings(u, r, b);
  }
  if (mm && !mm[2] && m === "DELETE") { const r = ownRep(u, mm[1]); db.prepare("DELETE FROM parent_reports WHERE id=?").run(r.id); return { ok: true }; }
  return undefined;
}
/** страница предпросмотра для репетитора (то же, что увидит родитель) */
export function previewHtml(u, id, period) {
  const r = ownRep(u, id), M = model(r, period);
  return M ? page(M, { preview: true }) : null;
}

/** открытие по ссылке: { html } или null (нет такой, отозвана, истекла, ученика больше нет) */
export function publicHtml(token, period) {
  if (!TOKEN_RX.test(String(token || ""))) return null;
  const r = db.prepare("SELECT * FROM parent_reports WHERE token_hash=?").get(sha(token));
  if (!r || !isActive(r)) return null;
  const M = model(r, period); if (!M) return null;
  db.prepare("UPDATE parent_reports SET views=views+1, last_view=? WHERE id=?").run(now(), r.id);
  return page(M, {});
}

// ---------- данные отчёта ----------
function autoExam(tutorId, R) {
  if (R.link) {
    const st = db.prepare("SELECT exam FROM study WHERE user_id=?").get(R.link.student_id);
    const hw = db.prepare("SELECT exam, COUNT(*) n FROM hw WHERE tutor_id=? AND student_id=? GROUP BY exam ORDER BY n DESC LIMIT 1").get(tutorId, R.link.student_id);
    if (hw && isExam(hw.exam)) return hw.exam; // по чему репетитор реально выдаёт задания
    if (st && isExam(st.exam)) return st.exam;
  }
  return "";
}
const msk = (d) => new Date(d + "T12:00:00+03:00");
const fmtD = (d, o = { day: "numeric", month: "long" }) => { try { return msk(d).toLocaleDateString("ru-RU", { ...o, timeZone: "Europe/Moscow" }); } catch { return d; } };
const addDays = (d, n) => dayKey(Date.parse(d + "T12:00:00+03:00") - 3 * 3600e3 + n * DAY);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));

function model(r, period) {
  const R = resolve(r.tutor_id, r.journal_sid, r.student_id);
  if (!R.js && !R.link) return null; // ученика нет ни в журнале, ни среди связанных
  const sec = secOf(r), t = now(), today = dayKey(t), all = period === "all";
  const sid = R.sid, J = R.J, stId = R.link ? R.link.student_id : "";
  const lessonsAll = J ? J.lessons.filter((l) => String(l.sid) === sid && isDate(l.date) && l.date <= today).sort((a, b) => a.date.localeCompare(b.date)) : [];
  const H = stId ? db.prepare("SELECT id, exam, created_at, finished_at, closed_at FROM hw WHERE tutor_id=? AND student_id=? ORDER BY created_at").all(r.tutor_id, stId) : [];
  // начало периода: 4 недели (28 дней, включая сегодня) или с первой записи
  const firsts = [lessonsAll[0] && lessonsAll[0].date, H[0] && dayKey(H[0].created_at)].filter(Boolean).sort();
  const from = all ? firsts[0] || today : addDays(today, -27), fromTs = Date.parse(from + "T00:00:00+03:00");
  const exam = r.exam || autoExam(r.tutor_id, R), subj = exam ? subjOf(exam) : "math";
  const M = { name: firstName(R), tutor: tutorLabel(r.tutor_id), exam, subj, examName: exam ? EXAM_NAME(exam) : "", grade: R.js && R.js.grade ? String(R.js.grade).replace(/\D/g, "").slice(0, 2) : "",
    all, from, today, sec, linked: !!R.link, journal: !!J, comment: sec && decText(r.comment), expiresAt: r.expires_at, generatedAt: t };

  // занятия из журнала
  if (J) {
    const Lp = lessonsAll.filter((l) => l.date >= from);
    const up = J.sched.filter((e) => String(e.sid) === sid && !e.done && isDate(e.date) && e.date >= today).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
    const horizon = addDays(today, 27);
    M.lessons = { done: Lp.length, total: lessonsAll.length, planned: up.filter((e) => e.date <= horizon).length, bars: lessonBars(Lp, from, today, all) };
    const n = up[0]; M.next = n ? { date: n.date, time: /^\d\d:\d\d$/.test(n.time || "") ? n.time : "" } : null;
    // темы занятий за период (названия из «Программы» репетитора), свежие — первыми
    const seen = new Set(), topics = [];
    for (const l of Lp.slice().reverse()) for (const id of l.topics || []) { if (seen.has(id)) continue; seen.add(id); const tp = J.topics.find((x) => x.id == id); if (tp && tp.title) topics.push(String(tp.title).slice(0, 80)); }
    M.topics = topics.slice(0, 12); M.topicsMore = Math.max(0, topics.length - 12);
    // оплата: только количество оплаченных занятий (деньги не показываем). Оплаты покрывают проведённые уроки по порядку дат.
    let left = J.payments.filter((p) => String(p.sid) === sid).reduce((a, p) => a + Math.max(0, +p.amount || 0), 0), paidN = 0;
    for (const l of lessonsAll) { const pr = Math.max(0, +l.price || 0); if (!pr) continue; if (left + 1e-9 >= pr) { left -= pr; if (l.date >= from) paidN++; } else break; }
    M.paid = paidN;
  }

  // ДЗ и номера — только пока ученик привязан к репетитору на платформе
  if (R.link) {
    const Hp = H.filter((h) => h.created_at >= fromTs), items = db.prepare("SELECT exam, n, done, hard, result, auto, student_answer FROM hw_items WHERE hw_id=?");
    const pcts = [], nums = new Map(); let tasks = 0, finished = 0;
    for (const h of Hp) {
      const I = items.all(h.id); tasks += I.length;
      let ok = 0, graded = 0;
      for (const i of I) {
        const mark = i.result || i.auto, k = i.exam + ":" + i.n;
        if (mark === "ok" || mark === "bad" || i.hard) { const x = nums.get(k) || { exam: i.exam, n: i.n, ok: 0, bad: 0, hard: 0, total: 0 }; x.total++; if (mark === "ok") x.ok++; else if (mark === "bad") x.bad++; if (i.hard && mark !== "bad") x.hard++; nums.set(k, x); }
        if (!h.finished_at) continue;
        if (mark === "ok") { ok++; graded++; } else if (mark === "bad") graded++; else if (PART1(i.exam, i.n) && !String(i.student_answer || "").trim()) graded++; // пустой ответ в сданной работе — не решено
      }
      if (h.finished_at) { finished++; if (graded) pcts.push({ p: Math.round((ok / graded) * 100), at: h.finished_at }); }
    }
    const avg = pcts.length ? Math.round(pcts.reduce((a, x) => a + x.p, 0) / pcts.length) : null;
    let trend = null;
    if (pcts.length >= 3) { const h = Math.floor(pcts.length / 2), A = pcts.slice(0, h), B = pcts.slice(pcts.length - h), a = A.reduce((s, x) => s + x.p, 0) / A.length, b = B.reduce((s, x) => s + x.p, 0) / B.length; trend = b - a >= 7 ? "up" : a - b >= 7 ? "down" : "flat"; }
    M.hw = { assigned: Hp.length, finished, tasks, avg, trend, series: pcts.slice(-12) };
    const N = [...nums.values()], multi = new Set(N.map((x) => x.exam)).size > 1;
    const lab = (x) => ({ label: (multi ? EXAM_RU(x.exam) + " " : "") + "№" + x.n, title: numTitle(x.exam, x.n), ok: x.ok, total: x.total, pct: x.total ? Math.round((x.ok / x.total) * 100) : 0 });
    M.strong = N.filter((x) => x.ok >= 2 && x.ok / x.total >= 0.8 && !x.hard).sort((a, b) => b.ok / b.total - a.ok / a.total || b.ok - a.ok).slice(0, 4).map(lab);
    M.weak = N.filter((x) => x.bad + x.hard > 0 && !(x.ok >= 2 && x.ok / x.total >= 0.8 && !x.hard)).sort((a, b) => (b.bad + b.hard) / b.total - (a.bad + a.hard) / a.total || (b.bad + b.hard) - (a.bad + a.hard)).slice(0, 4).map(lab);
    // активность на платформе
    const act = db.prepare("SELECT day, n, sec FROM study_days WHERE user_id=? AND day>=?").all(stId, all ? "0000" : from);
    const on = (d) => d.n > 0 || d.sec >= 300;
    const strip = [], map = new Map(act.map((d) => [d.day, d]));
    for (let i = 27; i >= 0; i--) { const d = addDays(today, -i), x = map.get(d); strip.push({ d, lvl: !x || !on(x) ? 0 : x.n >= 10 ? 3 : x.n >= 3 ? 2 : 1 }); }
    const sk = streakOf(stId), st = db.prepare("SELECT exam, exam_date FROM study WHERE user_id=?").get(stId);
    const span = Math.max(1, Math.round((Date.parse(today) - Date.parse(from)) / DAY) + 1);
    M.activity = { days: act.filter(on).length, span, streak: sk.streak, best: sk.best, strip };
    M.prep = prepOf(r.tutor_id, stId, exam || (st && isExam(st.exam) ? st.exam : "ege"));
    if (st && isDate(st.exam_date) && st.exam_date >= today && (!exam || subjOf(st.exam) === subj)) M.examIn = Math.round((Date.parse(st.exam_date) - Date.parse(today)) / DAY);
  }
  return M;
}
// ---------- v151: «Карта подготовки» — готовность по каждому номеру экзамена ----------
/** Готовность ребёнка по номерам: ДЗ этого репетитора (проверенные задания), пробники ученика (доля баллов) и, если есть,
 *  решённые в банке задания (таблица bank_done — может отсутствовать, тогда просто без неё). Уровни: 0 — нет данных,
 *  1 — в работе (<50%), 2 — почти (50–79%), 3 — готов (≥80% и хотя бы 2 попытки). */
export function prepOf(tutorId, stId, exam) {
  if (!stId || !isExam(exam)) return null;
  const N = new Map(), add = (n, ok, total) => { n = +n; if (!(n >= 1 && n <= maxNum(exam))) return; const x = N.get(n) || { ok: 0, total: 0 }; x.ok += ok; x.total += total; N.set(n, x); };
  for (const i of db.prepare("SELECT i.n, i.result, i.auto FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE h.tutor_id=? AND h.student_id=? AND i.exam=?").all(tutorId, stId, exam)) {
    const mark = i.result || i.auto; if (mark === "ok") add(i.n, 1, 1); else if (mark === "bad") add(i.n, 0, 1);
  }
  try { for (const m of mockScores(stId, exam, 10)) for (const [n, v] of Object.entries(m.per)) if (v.max) add(n, v.p / v.max, 1); } catch {}
  try { for (const b of db.prepare("SELECT n, COUNT(*) total, SUM(CASE WHEN ok THEN 1 ELSE 0 END) ok FROM bank_done WHERE user_id=? AND exam=? GROUP BY n").all(stId, exam)) add(b.n, +b.ok || 0, +b.total || 0); } catch {} // bank_done появляется с прогрессом банка (v151)
  const items = []; for (let n = 1; n <= maxNum(exam); n++) {
    const x = N.get(n) || { ok: 0, total: 0 }, pct = x.total ? Math.round((x.ok / x.total) * 100) : null;
    const lvl = !x.total ? 0 : pct >= 80 && x.total >= 2 ? 3 : pct >= 50 ? 2 : 1;
    items.push({ n, title: numTitle(exam, n), part1: PART1(exam, n), total: Math.round(x.total), pct, lvl });
  }
  const cnt = [0, 0, 0, 0]; for (const x of items) cnt[x.lvl]++;
  return { exam, items, ready: cnt[3], almost: cnt[2], work: cnt[1], none: cnt[0], seen: items.length - cnt[0] };
}
function prepHtml(P) {
  const L = ["нет данных", "в работе", "почти", "готов"];
  const tile = (x) => `<li class="pp-t pp-l${x.lvl}" title="${esc((x.title ? "№" + x.n + " — " + x.title : "№" + x.n) + ": " + L[x.lvl])}"><b>${x.n}</b><span class="pp-s">${x.pct === null ? "—" : x.pct + "%"}</span>${x.title ? `<span class="pp-n">${esc(x.title)}</span>` : ""}</li>`;
  const p1 = P.items.filter((x) => x.part1), p2 = P.items.filter((x) => !x.part1);
  const share = P.items.length ? Math.round((P.ready / P.items.length) * 100) : 0;
  return `<section class="card prep151"><h2>Карта подготовки</h2><p class="muted">${esc(EXAM_NAME(P.exam))} · готовность по каждому номеру экзамена</p>
<div class="pp-sum"><div class="pp-big">${ring(share, "acc")}<div><b>${P.ready} из ${P.items.length}</b><span>${pl(P.items.length, "номер", "номера", "номеров")} уже получается</span></div></div>
<ul class="pp-cnt"><li class="pp-l3"><i></i>готов <b>${P.ready}</b></li><li class="pp-l2"><i></i>почти <b>${P.almost}</b></li><li class="pp-l1"><i></i>в работе <b>${P.work}</b></li><li class="pp-l0"><i></i>ещё не решали <b>${P.none}</b></li></ul></div>
${p1.length ? `<h3 class="pp-h">${p2.length ? "Часть 1 — краткий ответ" : "Задания"}</h3><ul class="pp-grid">${p1.map(tile).join("")}</ul>` : ""}
${p2.length ? `<h3 class="pp-h">Часть 2 — развёрнутый ответ</h3><ul class="pp-grid">${p2.map(tile).join("")}</ul>` : ""}
${P.seen ? "" : `<p class="empty">Пока мало данных: карта заполнится, когда ребёнок решит ДЗ, пробник или задания из банка.</p>`}</section>`;
}

/** столбики «занятий по неделям» (4 недели) или «по месяцам» (весь период, до 12 последних) */
function lessonBars(L, from, today, all) {
  if (!all) {
    const out = []; for (let w = 0; w < 4; w++) { const a = addDays(from, w * 7), b = addDays(from, w * 7 + 6); out.push({ v: L.filter((l) => l.date >= a && l.date <= b).length, label: fmtD(a, { day: "numeric" }) + "–" + fmtD(b, { day: "numeric", month: "short" }).replace(".", "") }); }
    return out;
  }
  const months = []; let [y, m] = from.slice(0, 7).split("-").map(Number); const [ty, tm] = today.slice(0, 7).split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) { months.push(`${y}-${String(m).padStart(2, "0")}`); m++; if (m > 12) { m = 1; y++; } }
  return months.slice(-12).map((k) => ({ v: L.filter((l) => l.date.startsWith(k)).length, label: fmtD(k + "-15", { month: "short" }).replace(".", "") }));
}

// ---------- страница ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
function ring(p, cls = "") {
  const v = Math.max(0, Math.min(100, Math.round(p || 0)));
  return `<svg class="ring ${cls}" viewBox="0 0 44 44" aria-hidden="true"><circle class="ring-bg" cx="22" cy="22" r="18" pathLength="100"/>${v ? `<circle class="ring-fg" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="${v} 100" transform="rotate(-90 22 22)"/>` : ""}</svg>`;
}
/** столбики: каждый — свой маленький svg, подписи — обычным текстом (не искажаются при растягивании) */
function bars(list, max, cls = "", fmt = (v) => v) {
  const mx = Math.max(1, max ?? Math.max(...list.map((x) => x.v)));
  return `<div class="bars ${cls}">${list.map((x) => { const h = Math.round((x.v / mx) * 100); return `<div class="bar"><b>${esc(fmt(x.v))}</b><svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-bg" x="0" y="0" width="10" height="100" rx="3"/>${h ? `<rect class="bar-fg" x="0" y="${100 - Math.max(h, 3)}" width="10" height="${Math.max(h, 3)}" rx="3"/>` : ""}</svg><span>${esc(x.label)}</span></div>`; }).join("")}</div>`;
}
const meter = (p) => `<svg class="meter" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="m-bg" x="0" y="0" width="100" height="6" rx="3"/>${p ? `<rect class="m-fg" x="0" y="0" width="${Math.max(3, p)}" height="6" rx="3"/>` : ""}</svg>`;

const HEAD = (title, preview) => `<!doctype html><html lang="ru" data-subj="%SUBJ%"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><meta name="color-scheme" content="light dark">
<title>${esc(title)}</title><link rel="icon" href="/icons/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/css/parent.css"><link rel="stylesheet" href="/css/parent151.css"></head><body${preview ? ' class="preview"' : ""}>`;

export function notFoundHtml() {
  return HEAD("Ссылка недействительна · Scorly").replace("%SUBJ%", "math") + `<main class="pr pr-404"><div class="card"><div class="brand">Scorly</div><h1>Ссылка не работает</h1><p>Возможно, репетитор отозвал её или закончился срок действия. Попросите у репетитора новую ссылку на отчёт.</p></div></main></body></html>`;
}

function page(M, { preview }) {
  const S = M.sec, Q = (on) => (on ? ' aria-current="page"' : "");
  const subjRu = M.subj === "rus" ? "Русский язык" : "Математика";
  const sub = [M.examName ? `${esc(M.examName)}` : M.grade ? `${esc(M.grade)} класс` : "", M.exam || M.linked || M.subj === "rus" ? subjRu : "", M.tutor ? `репетитор ${esc(M.tutor)}` : ""].filter(Boolean).join(" · ");
  const range = M.all ? `с ${fmtD(M.from, { day: "numeric", month: "long", year: "numeric" })} по сегодня` : `${fmtD(M.from)} — ${fmtD(M.today)}`;
  let h = `<main class="pr">
<header class="hero"><div class="hero-in">
<div class="brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18 10 12l4 4 6-8"/></svg>Scorly<span>отчёт для родителей</span></div>
<h1>${esc(M.name)}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}
${M.examIn !== undefined && S.activity ? `<p class="chip">До экзамена ${M.examIn} ${pl(M.examIn, "день", "дня", "дней")}</p>` : ""}
<nav class="period" aria-label="Период"><a href="?p=4w"${Q(!M.all)}>4 недели</a><a href="?p=all"${Q(M.all)}>Весь период</a></nav>
<p class="range">${esc(range)}</p></div></header>`;

  // ключевые цифры
  const kp = [];
  if (S.lessons && M.lessons) kp.push(`<div class="kpi"><div class="big">${M.lessons.done}</div><div><b>${pl(M.lessons.done, "занятие", "занятия", "занятий")}</b><span>проведено</span></div></div>`);
  if (S.hw && M.hw) kp.push(`<div class="kpi">${ring(M.hw.assigned ? (M.hw.finished / M.hw.assigned) * 100 : 0)}<div><b>${M.hw.finished} из ${M.hw.assigned}</b><span>ДЗ сдано</span></div></div>`);
  if (S.hw && M.hw && M.hw.avg !== null) kp.push(`<div class="kpi">${ring(M.hw.avg, "acc")}<div><b>${M.hw.avg}%</b><span>верных ответов в ДЗ</span></div></div>`);
  if (S.activity && M.activity) kp.push(`<div class="kpi">${ring((M.activity.days / M.activity.span) * 100, "act")}<div><b>${M.activity.days} ${pl(M.activity.days, "день", "дня", "дней")}</b><span>занимался(ась) на платформе</span></div></div>`);
  if (kp.length) h += `<section class="kpis">${kp.join("")}</section>`;

  if (S.next && M.lessons) h += `<section class="card next"><div class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></div><div><span class="lbl">Следующее занятие</span>${M.next ? `<b>${esc(fmtD(M.next.date, { weekday: "long", day: "numeric", month: "long" }))}${M.next.time ? ", " + esc(M.next.time) : ""}</b>` : `<b class="muted">пока не назначено</b>`}${M.lessons.planned ? `<span class="muted">В ближайшие 4 недели запланировано: ${M.lessons.planned}</span>` : ""}</div></section>`;

  if (S.lessons && M.lessons) h += `<section class="card"><h2>Занятия</h2><p class="muted">${M.all ? "По месяцам" : "По неделям"} · всего проведено ${M.lessons.total} ${pl(M.lessons.total, "занятие", "занятия", "занятий")} с начала работы</p>${M.lessons.done || M.all ? bars(M.lessons.bars) : `<p class="empty">За эти 4 недели занятий в журнале нет.</p>`}${S.pay && M.paid !== undefined ? `<p class="pay">Оплачено занятий: <b>${M.paid}</b></p>` : ""}</section>`;
  else if (S.pay && M.paid !== undefined) h += `<section class="card"><h2>Оплата</h2><p class="pay">Оплачено занятий: <b>${M.paid}</b></p></section>`;

  if (S.topics && M.topics && M.topics.length) h += `<section class="card"><h2>Темы занятий</h2><ul class="tags">${M.topics.map((x) => `<li>${esc(x)}</li>`).join("")}${M.topicsMore ? `<li class="more">и ещё ${M.topicsMore}</li>` : ""}</ul></section>`;

  if (S.hw && M.hw) {
    const T = { up: ["up", "Результаты растут"], down: ["down", "Результаты снизились — стоит обратить внимание"], flat: ["flat", "Результаты стабильные"] }[M.hw.trend];
    h += `<section class="card"><h2>Домашние задания</h2>${M.hw.assigned ? `<div class="stats"><div><b>${M.hw.assigned}</b><span>${pl(M.hw.assigned, "работа выдана", "работы выдано", "работ выдано")}</span></div><div><b>${M.hw.finished}</b><span>сдано</span></div><div><b>${M.hw.tasks}</b><span>${pl(M.hw.tasks, "задание", "задания", "заданий")} в них</span></div><div><b>${M.hw.avg === null ? "—" : M.hw.avg + "%"}</b><span>в среднем верно</span></div></div>
${M.hw.series.length >= 2 ? `<p class="muted">Процент верных ответов в сданных работах, по порядку</p>${bars(M.hw.series.map((x, i) => ({ v: x.p, label: fmtD(dayKey(x.at), { day: "numeric", month: "short" }).replace(".", "") })), 100, "pct", (v) => v + "%")}` : ""}
${T ? `<p class="trend ${T[0]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${T[0] === "up" ? "M4 17l6-6 4 4 6-8M14 7h6v6" : T[0] === "down" ? "M4 7l6 6 4-4 6 8M14 17h6v-6" : "M4 12h16M15 7l5 5-5 5"}"/></svg>${T[1]}</p>` : M.hw.finished ? `<p class="muted small">Чтобы говорить о динамике, нужно хотя бы три сданные работы.</p>` : ""}` : `<p class="empty">За этот период домашних заданий не было.</p>`}</section>`;
  }

  if (S.nums && M.hw && (M.strong.length || M.weak.length)) {
    const row = (x, cls) => `<li class="${cls}"><div class="nl"><b>${esc(x.label)}</b>${x.title ? `<span>${esc(x.title)}</span>` : ""}</div>${meter(x.pct)}<em>верно ${x.ok} из ${x.total}</em></li>`;
    h += `<section class="card nums"><h2>Задания экзамена</h2><div class="cols">${M.strong.length ? `<div><h3 class="good">Получается</h3><ul>${M.strong.map((x) => row(x, "good")).join("")}</ul></div>` : ""}${M.weak.length ? `<div><h3 class="warn">Над чем работаем</h3><ul>${M.weak.map((x) => row(x, "warn")).join("")}</ul></div>` : ""}</div></section>`;
  }

  if (S.prep && M.prep) h += prepHtml(M.prep);

  if (S.activity && M.activity) {
    const A = M.activity;
    h += `<section class="card"><h2>Активность</h2><div class="stats"><div><b>${A.streak}</b><span>${pl(A.streak, "день", "дня", "дней")} подряд сейчас</span></div><div><b>${A.best}</b><span>лучшая серия</span></div><div><b>${A.days}</b><span>${pl(A.days, "активный день", "активных дня", "активных дней")} за период</span></div></div>
<p class="muted">Последние 4 недели</p><svg class="strip" viewBox="0 0 ${28 * 12} 12" aria-label="Активность по дням за 4 недели" role="img">${A.strip.map((d, i) => `<rect class="l${d.lvl}" x="${i * 12 + 1}" y="1" width="10" height="10" rx="2.5"><title>${esc(fmtD(d.d, { day: "numeric", month: "long" }))}</title></rect>`).join("")}</svg><div class="legend"><span><i class="l0"></i>нет</span><span><i class="l1"></i>немного</span><span><i class="l3"></i>много</span></div></section>`;
  }

  if (M.comment) h += `<section class="card note"><h2>Комментарий репетитора</h2><blockquote>${esc(M.comment)}</blockquote>${M.tutor ? `<p class="sig">— ${esc(M.tutor)}</p>` : ""}</section>`;

  // что значат цифры — честно и коротко
  const how = [];
  if (S.lessons && M.lessons) how.push("Занятия и расписание — из журнала репетитора: он сам отмечает проведённые уроки.");
  if (S.hw && M.hw) how.push("Процент верных считается по сданным домашним работам: задания с кратким ответом проверяются автоматически, остальные — репетитором. Задание без ответа в сданной работе считается нерешённым.");
  if (S.nums && M.hw) how.push("«Получается» — номера, где верно не меньше 80% и минимум два задания; «Над чем работаем» — где были ошибки или ученик отметил «не получилось».");
  if (S.prep && M.prep) how.push("«Карта подготовки» — доля верных по каждому номеру: домашние задания, пробные экзамены и задания из банка вместе. «Готов» — от 80% и хотя бы две попытки, «почти» — 50–79%, «в работе» — меньше 50%.");
  if (S.activity && M.activity) how.push("Активный день — решено хотя бы одно задание или 5+ минут занятий на сайте.");
  if (S.pay && M.paid !== undefined) how.push("Оплаченные занятия — проведённые уроки, которые покрывают внесённые оплаты (по записям репетитора).");
  how.push("Это ориентир для разговора с репетитором, а не прогноз экзаменационного балла.");
  h += `<section class="how"><h2>Как читать эти цифры</h2><ul>${how.map((x) => `<li>${x}</li>`).join("")}</ul></section>`;
  const gen = new Date(M.generatedAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
  h += `<footer>Обновлено ${esc(gen)} (МСК)${M.expiresAt ? ` · ссылка действует до ${esc(new Date(M.expiresAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" }))}` : ""}<br>Личная ссылка — не публикуйте её. Сделано в Scorly.</footer></main></body></html>`;
  return HEAD(`${M.name} — отчёт для родителей · Scorly`, preview).replace("%SUBJ%", M.subj === "rus" ? "rus" : "math") + h;
}
