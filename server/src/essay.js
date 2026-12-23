// v129. Сочинения по русскому (ЕГЭ №27, ОГЭ №13): ученик отправляет связанному репетитору, репетитор ставит баллы
// по критериям ФИПИ (essay-criteria.js) с комментариями, ученик видит результат. «Предварительная проверка ИИ» — в лимитах помощника (/api/help).
// Доступ: автор, репетитор, которому отправлено (пока связь активна), и администратор (только чтение).
import crypto from "node:crypto";
import { db, now } from "./db.js";
import { ensureColumn } from "./migrations.js";
import { config } from "./config.js";
import { emit } from "./events.js";
import { isAdmin } from "./plans.js";
import { activeLink } from "./hw.js";
import { helpCharge, helpQuota } from "./help.js";
import { askModelJSON, AIError, meter } from "./ai.js";
import { rusEssayPrompt } from "./solve-rus.js";
import { encText, decText } from "./secret.js";
import { maskBad } from "./profanity.js";
import { ESSAY, ESSAY_YEARS, ESSAY_MAX_BODY, ESSAY_MAX_SOURCE, countWords, applyRules, clampScore, critId, essaySet, essayYear } from "./essay-criteria.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
const roleOf = (u) => (u.role === "student" ? "student" : "tutor");
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\r\n?/g, "\n").trim().slice(0, n);
const PER_DAY = 10;   // отправок в сутки у одного ученика
const AI_PER_ESSAY = 3; // предварительных проверок одного сочинения

db.exec(`
CREATE TABLE IF NOT EXISTS essays(
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  words INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new',
  scores TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  total INTEGER,
  joint INTEGER,
  off_text INTEGER NOT NULL DEFAULT 0,
  ai TEXT NOT NULL DEFAULT '',
  ai_by TEXT NOT NULL DEFAULT '',
  ai_n INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  checked_at INTEGER NOT NULL DEFAULT 0,
  seen_tutor INTEGER NOT NULL DEFAULT 0,
  seen_student INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS essays_tutor ON essays(tutor_id, created_at);
CREATE INDEX IF NOT EXISTS essays_student ON essays(student_id, created_at);
`);
// v146: год критериев, по которым оценивается работа (ОГЭ: 2026 или 2027 — RUS_OGE_YEAR на момент отправки; 0 — старые работы, это 2026)
ensureColumn(db, "essays", "yr"); // v154: PRAGMA вместо try/catch (реестр — migrations.js)
// v154: сколько слов в изложении (ОГЭ; NULL — не указано): нужно для правила «изложение + сочинение ≤ 139 слов — ГК/ФК = 0»
ensureColumn(db, "essays", "izl_words");
// v154: журнал времени ИИ-проверки сочинения (для замеров: медиана и p95 в метриках). Идемпотентно; без текста работ.
db.exec(`CREATE TABLE IF NOT EXISTS essay_ai_log(
  id INTEGER PRIMARY KEY AUTOINCREMENT, essay_id TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, ms INTEGER NOT NULL,
  model TEXT NOT NULL DEFAULT '', tokens_in INTEGER NOT NULL DEFAULT 0, tokens_out INTEGER NOT NULL DEFAULT 0, ok INTEGER NOT NULL DEFAULT 1, err TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS essay_ai_log_at ON essay_ai_log(at);`);
const logAi = (id, m, ok, err) => { try { db.prepare("INSERT INTO essay_ai_log(essay_id,at,ms,model,tokens_in,tokens_out,ok,err) VALUES(?,?,?,?,?,?,?,?)").run(String(id), now(), m.ms | 0, String(m.model || "").slice(0, 120), m.tokensIn | 0, m.tokensOut | 0, ok ? 1 : 0, ok ? "" : String(err || "").slice(0, 120)); } catch {} };
const izlOf = (e) => (e.izl_words === null || e.izl_words === undefined ? null : e.izl_words);
const izlIn = (v) => { if (v === undefined || v === null || v === "") return null; const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(5000, n)) : null; };
const yrOf = (e) => e.yr || 2026;
const setOf = (e) => essaySet(e.exam, yrOf(e));

const row = (id) => db.prepare("SELECT * FROM essays WHERE id=?").get(String(id || ""));
const userPub = (id) => { const x = db.prepare("SELECT id,email,first_name,last_name FROM users WHERE id=?").get(id); return x ? { id: x.id, name: `${x.first_name || ""} ${x.last_name || ""}`.trim() || x.email } : { id: "", name: "(аккаунт удалён)" }; };
const json = (s, d) => { try { return s ? JSON.parse(decText(s)) : d; } catch { return d; } };

/** кто смотрит: "student" (автор), "tutor" (репетитор, связь активна), "admin" (только чтение) или ошибка */
function who(u, e) {
  if (!e) throw Err(404, "not_found", "Сочинение не найдено");
  if (e.student_id === u.id) return "student";
  if (e.tutor_id === u.id && activeLink(u.id, e.student_id)) return "tutor";
  if (isAdmin(u)) return "admin";
  throw Err(404, "not_found", "Сочинение не найдено"); // чужое — как будто его нет
}

const brief = (e, me) => ({ id: e.id, exam: e.exam, yr: yrOf(e), topic: e.topic, words: e.words, izlWords: izlOf(e), short: e.words < setOf(e).min, status: e.status, total: e.total, joint: e.joint, max: setOf(e).max,
  createdAt: e.created_at, checkedAt: e.checked_at || 0, fresh: me === "tutor" ? !e.seen_tutor : me === "student" ? !e.seen_student : false,
  student: userPub(e.student_id), tutor: userPub(e.tutor_id), preview: decText(e.body).slice(0, 140) });

function full(e, me) {
  const ai = json(e.ai, null), showAi = ai && (me !== "student" || e.ai_by === "student" || e.status === "checked");
  const sc = json(e.scores, {});
  return { ...brief(e, me), me, source: decText(e.source), body: decText(e.body), comment: decText(e.comment), offText: !!e.off_text,
    scores: sc.crit || {}, notes: sc.notes || [], ai: showAi ? ai : null, aiLeft: Math.max(0, AI_PER_ESSAY - e.ai_n), canAi: me === "tutor" || me === "student" };
}

/** список: ученику — его сочинения, репетитору — присланные ему (по активным связям) */
export function listEssays(u, studentId = "") {
  const me = roleOf(u);
  const rows = me === "student"
    ? db.prepare("SELECT * FROM essays WHERE student_id=? ORDER BY created_at DESC LIMIT 200").all(u.id)
    : db.prepare("SELECT e.* FROM essays e JOIN links l ON l.tutor_id=e.tutor_id AND l.student_id=e.student_id AND l.status='active' WHERE e.tutor_id=?" + (studentId ? " AND e.student_id=?" : "") + " ORDER BY (e.status='new') DESC, e.created_at DESC LIMIT 300").all(...(studentId ? [u.id, studentId] : [u.id]));
  const tutors = me === "student" ? db.prepare("SELECT tutor_id FROM links WHERE student_id=? AND status='active' ORDER BY (subjs LIKE '%rus%') DESC, accepted_at").all(u.id).map((l) => userPub(l.tutor_id)) : [];
  return { role: me, list: rows.map((e) => brief(e, me)), tutors, criteria: ESSAY, criteriaYears: ESSAY_YEARS, badge: essayBadge(u), quota: helpQuota(u) };
}

/** счётчик для меню: репетитору — непроверенные сочинения, ученику — проверенные и ещё не открытые */
export function essayBadge(u) {
  if (roleOf(u) === "student") return db.prepare("SELECT COUNT(*) n FROM essays WHERE student_id=? AND status='checked' AND seen_student=0").get(u.id).n;
  return db.prepare("SELECT COUNT(*) n FROM essays e JOIN links l ON l.tutor_id=e.tutor_id AND l.student_id=e.student_id AND l.status='active' WHERE e.tutor_id=? AND e.status='new'").get(u.id).n;
}

function submit(u, b) {
  if (roleOf(u) !== "student") throw Err(403, "forbidden", "Сочинение отправляет ученик");
  const exam = String(b.exam || ""); if (!Object.hasOwn(ESSAY, exam)) throw Err(400, "bad_request", "Выберите экзамен: ЕГЭ или ОГЭ");
  const rawBody = String(b.body ?? ""), rawSrc = String(b.source ?? "");
  if (rawBody.length > ESSAY_MAX_BODY) throw Err(413, "too_large", `Сочинение длиннее ${ESSAY_MAX_BODY} знаков — сократите его`);
  if (rawSrc.length > ESSAY_MAX_SOURCE) throw Err(413, "too_large", `Исходный текст длиннее ${ESSAY_MAX_SOURCE} знаков — вставьте только сам текст`);
  const body = clean(rawBody, ESSAY_MAX_BODY), source = clean(rawSrc, ESSAY_MAX_SOURCE);
  const words = countWords(body); if (!words) throw Err(400, "bad_request", "Напишите сочинение — поле пустое");
  const links = db.prepare("SELECT tutor_id FROM links WHERE student_id=? AND status='active'").all(u.id);
  if (!links.length) throw Err(400, "no_tutor", "Сначала свяжитесь с репетитором во вкладке «ДЗ» — тогда сочинение можно отправить на проверку");
  const tutorId = String(b.tutor_id || (links.length === 1 ? links[0].tutor_id : ""));
  if (!links.some((l) => l.tutor_id === tutorId)) throw Err(400, "bad_request", "Выберите репетитора, которому отправить сочинение");
  const day = now() - 24 * 3600e3;
  if (db.prepare("SELECT COUNT(*) n FROM essays WHERE student_id=? AND created_at>?").get(u.id, day).n >= PER_DAY) throw Err(429, "rate_limited", `За сутки можно отправить до ${PER_DAY} сочинений — продолжим завтра`);
  const topic = exam === "roge" && ESSAY.roge.topics.includes(String(b.topic)) ? String(b.topic) : "";
  const id = crypto.randomBytes(8).toString("hex");
  db.prepare("INSERT INTO essays(id,student_id,tutor_id,exam,topic,source,body,words,created_at,yr,izl_words) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(id, u.id, tutorId, exam, topic, encText(source), encText(maskBad(body)), words, now(), essayYear(exam), exam === "roge" ? izlIn(b.izlWords) : null);
  emit(tutorId, { t: "essay", what: "new", id });
  return full(row(id), "student");
}

function open(u, id) {
  const e = row(id), me = who(u, e);
  if (me === "tutor" && !e.seen_tutor) db.prepare("UPDATE essays SET seen_tutor=1 WHERE id=?").run(e.id);
  if (me === "student" && !e.seen_student) db.prepare("UPDATE essays SET seen_student=1 WHERE id=?").run(e.id);
  return full(row(id), me);
}

function score(u, id, b) {
  const e = row(id), me = who(u, e);
  if (me !== "tutor") throw Err(403, "forbidden", "Баллы ставит репетитор, которому отправлено сочинение");
  const S = setOf(e), input = b.scores && typeof b.scores === "object" ? b.scores : {};
  const raw = {}, cm = {};
  for (const [k, v] of Object.entries(input)) { const cid = critId(e.exam, k, yrOf(e)); if (!cid) continue; const o = v && typeof v === "object" ? v : { s: v };
    raw[cid] = o.s === undefined || o.s === null || o.s === "" ? undefined : o.s; cm[cid] = clean(o.c, 400); }
  for (const c of S.crit) if (!c.joint && (raw[c.id] === undefined || !Number.isFinite(Number(raw[c.id])))) throw Err(400, "bad_request", `Поставьте балл по критерию ${c.code}`);
  const offText = !!b.offText, R = applyRules(e.exam, raw, { words: e.words, offText, year: yrOf(e), izlWords: izlOf(e) });
  const saved = {}; for (const c of S.crit) if (R.scores[c.id] !== undefined) saved[c.id] = { s: R.scores[c.id], c: cm[c.id] || "" };
  const first = e.status !== "checked";
  db.prepare("UPDATE essays SET status='checked', scores=?, comment=?, total=?, joint=?, off_text=?, checked_at=?, seen_student=0, seen_tutor=1 WHERE id=?")
    .run(encText(JSON.stringify({ crit: saved, notes: R.notes })), encText(clean(b.comment, 2000)), R.total, R.joint, offText ? 1 : 0, now(), e.id);
  emit(e.student_id, { t: "essay", what: first ? "checked" : "rescored", id: e.id });
  return full(row(id), "tutor");
}

/** проверка ответа модели: только известные критерии, баллы — целые в пределах максимума, правила ФИПИ, итог — наш */
export function normalizeAi(exam, out, words, year = 0, izlWords = null) {
  const S = essaySet(exam, year), got = {};
  for (const x of Array.isArray(out && out.criteria) ? out.criteria : []) {
    const cid = critId(exam, x && x.id, S.year); if (!cid || got[cid]) continue;
    const c = S.crit.find((y) => y.id === cid);
    got[cid] = { s: clampScore(x.score, c.max), reason: clean(x.reason, 600), quotes: (Array.isArray(x.quotes) ? x.quotes : []).map((q) => clean(q, 200)).filter(Boolean).slice(0, 5) };
  }
  for (const c of S.crit) if (!c.joint && !got[c.id]) got[c.id] = { s: 0, reason: "ИИ не оценил этот критерий — проверьте сами.", quotes: [] };
  const R = applyRules(exam, Object.fromEntries(Object.entries(got).map(([k, v]) => [k, v.s])), { words, year: S.year, izlWords });
  for (const k of Object.keys(got)) got[k].s = R.scores[k] ?? got[k].s;
  return { criteria: got, total: R.total, joint: R.joint, max: S.max, notes: R.notes, summary: clean(out && out.summary, 800) };
}

async function aiCheck(u, id, admit) {
  const e = row(id), me = who(u, e);
  if (me === "admin") throw Err(403, "forbidden", "Проверку запускает репетитор или ученик");
  if (e.ai_n >= AI_PER_ESSAY) throw Err(429, "session_done", `Предварительную проверку этого сочинения можно запустить ${AI_PER_ESSAY} раза — лимит исчерпан`);
  helpCharge(u, true); // тариф и дневной/месячный лимит — как у помощника (/api/help)
  const release = admit(u.id);
  try {
    const prompt = rusEssayPrompt(setOf(e), { source: decText(e.source), body: decText(e.body), words: e.words, izlWords: izlOf(e), topic: e.topic });
    let out;
    try { const r = await meter(() => askModelJSON(prompt, { tier: config.aiProvider === "mock" ? "light" : "default", reasoning: "low" })); out = r.value; logAi(e.id, r, true); } // v154: замер вызова провайдера
    catch (x) { if (x && x.meter) logAi(e.id, x.meter, false, x.code || x.name); if (x instanceof AIError) throw Err(502, x.code || "upstream_error", x.message || "ИИ не ответил — попробуйте ещё раз"); throw x; }
    const ai = { ...normalizeAi(e.exam, out, e.words, yrOf(e), izlOf(e)), at: now(), by: me };
    helpCharge(u);
    db.prepare("UPDATE essays SET ai=?, ai_by=?, ai_n=ai_n+1 WHERE id=?").run(encText(JSON.stringify(ai)), me, e.id);
    emit(me === "tutor" ? e.student_id : e.tutor_id, { t: "essay", what: "ai", id: e.id });
    return { ...full(row(id), me), quota: helpQuota(u) };
  } catch (x) { if (release.refund) release.refund(); throw x; } finally { release(); }
}

function withdraw(u, id) {
  const e = row(id), me = who(u, e);
  if (me !== "student") throw Err(403, "forbidden", "Удалить сочинение может только автор");
  if (e.status === "checked") throw Err(409, "checked", "Проверенное сочинение удалить нельзя — оно нужно для истории");
  db.prepare("DELETE FROM essays WHERE id=?").run(e.id);
  emit(e.tutor_id, { t: "essay", what: "deleted", id: e.id });
  return { ok: true };
}

export const isEssayPath = (p) => p === "/api/essay" || p.startsWith("/api/essay/");
/** маршруты /api/essay… — возвращает ответ (или промис) либо undefined */
export function essayRoute(m, p, url, b, u, admit) {
  if (p === "/api/essay" && m === "GET") return listEssays(u, url.searchParams.get("student") || "");
  if (p === "/api/essay" && m === "POST") return submit(u, b);
  const mm = p.match(/^\/api\/essay\/([a-f0-9]{16})(?:\/(score|ai))?$/);
  if (!mm) return undefined;
  if (!mm[2] && m === "GET") return open(u, mm[1]);
  if (!mm[2] && m === "DELETE") return withdraw(u, mm[1]);
  if (mm[2] === "score" && m === "POST") return score(u, mm[1], b);
  if (mm[2] === "ai" && m === "POST") return aiCheck(u, mm[1], admit);
  return undefined;
}
