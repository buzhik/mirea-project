// v153: Опросы. Анонимные (по умолчанию) и с привязкой к аккаунту; награда — промокод из пула.
// Принципы (152-ФЗ):
//  • anon: ответ хранится БЕЗ user_id, IP, устройства и времени точнее «дня»; id ответа случайный; выдача в случайном порядке.
//    Отдельно живут только обезличенные метки участия — HMAC-SHA256 с секретным ключом сервера (data/survey.key или SURVEY_KEY):
//    метка аккаунта (u), устройства (d, cookie sv) и IP (i). Метки не содержат дат и не связаны с ответами; удаляются через retention_days после закрытия.
//  • account: ответ связан с аккаунтом, нужна отдельная галочка согласия; в consent_at — день и хэш показанного текста.
//  • IP в открытом виде нигде не хранится и не логируется; ответы в журналы не пишутся.
// Таблицы WITHOUT ROWID: физический порядок строк определяется случайным ключом, а не временем вставки —
// по номеру строки ответ с меткой или кодом не сопоставить.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, now, tx } from "./db.js";
import { config } from "./config.js";
import * as A from "./auth.js";
import * as PR from "./promo.js";
import { isAdmin, paidTier } from "./plans.js";

db.exec(`
CREATE TABLE IF NOT EXISTS surveys(
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '', intro TEXT NOT NULL DEFAULT '',
  audience TEXT NOT NULL DEFAULT 'all',        -- tutor | student | all
  privacy TEXT NOT NULL DEFAULT 'anon',        -- anon | account
  store_role INTEGER NOT NULL DEFAULT 1,
  consent_text TEXT NOT NULL DEFAULT '', privacy_note TEXT NOT NULL DEFAULT '',
  retention_days INTEGER NOT NULL DEFAULT 90,
  answers_retention_days INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',        -- draft | open | closed
  closes_at INTEGER NOT NULL DEFAULT 0,
  max_responses INTEGER NOT NULL DEFAULT 0,
  banner_on INTEGER NOT NULL DEFAULT 0, banner_text TEXT NOT NULL DEFAULT '', banner_text_nopromo TEXT NOT NULL DEFAULT '',
  promo_enabled INTEGER NOT NULL DEFAULT 0, promo_tier TEXT NOT NULL DEFAULT 'pro', promo_days INTEGER NOT NULL DEFAULT 5,
  promo_per_ip INTEGER NOT NULL DEFAULT 1,
  thanks_text TEXT NOT NULL DEFAULT '',
  questions TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, opened_at INTEGER NOT NULL DEFAULT 0, closed_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS survey_responses(
  id TEXT PRIMARY KEY,
  survey_id TEXT NOT NULL,
  day TEXT NOT NULL,                           -- ГГГГ-ММ-ДД по Москве, без времени
  role TEXT NOT NULL DEFAULT '',               -- tutor | student | guest | ''
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,  -- только режим account (NULL в anon); аккаунт удалён — ответы удалены
  consent_at TEXT NOT NULL DEFAULT '',
  answers TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS survey_responses_s ON survey_responses(survey_id, day);
CREATE TABLE IF NOT EXISTS survey_marks(
  survey_id TEXT NOT NULL, kind TEXT NOT NULL,  -- u аккаунт | d устройство | i IP
  mark TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(survey_id, kind, mark)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS survey_codes(
  survey_id TEXT NOT NULL, code TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'free',           -- free | issued | bad; дата выдачи и «кому» не хранятся
  PRIMARY KEY(survey_id, code)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS survey_codes_code ON survey_codes(code);
`);

const Err = (status, code, message, extra) => Object.assign(new Error(message), { status, code, extra });
const bad = (message) => Err(400, "bad_request", message);

// ---------- ключ для меток ----------
function loadKey() {
  if (process.env.SURVEY_KEY && /^[0-9a-f]{64}$/i.test(process.env.SURVEY_KEY)) return Buffer.from(process.env.SURVEY_KEY, "hex");
  const f = path.join(config.dataDir, "survey.key");
  try { const k = Buffer.from(fs.readFileSync(f, "utf8").trim(), "hex"); if (k.length === 32) return k; } catch {}
  const k = crypto.randomBytes(32);
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.writeFileSync(f, k.toString("hex") + "\n", { mode: 0o600 });
  try { fs.chmodSync(f, 0o600); } catch {}
  return k;
}
const KEY = loadKey();
/** Обезличенная метка: необратима без ключа; у каждого опроса своя — метки разных опросов не сопоставить */
const markOf = (kind, sid, val) => crypto.createHmac("sha256", KEY).update(`sv1|${kind}|${sid}|${val}`).digest("hex").slice(0, 32);
const normIp = (ip) => String(ip || "").trim().replace(/^::ffff:/i, "").slice(0, 64);

const dayMsk = (t = now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
const ID_RX = /^[a-z0-9_-]{1,32}$/;
const PRIVACY_URL = "/legal/privacy.html";

// ---------- вопросы ----------
const TYPES = ["single", "multi", "scale", "matrix", "number", "text", "long"];
const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]/g, "").trim().slice(0, max);
const line = (v, max) => clean(v, max * 2).replace(/\s+/g, " ").trim().slice(0, max);
const intIn = (v, lo, hi, def) => { const n = Number(v); if (v === undefined || v === null || v === "" || !Number.isFinite(n)) return def; return Math.max(lo, Math.min(hi, Math.round(n))); };

/** Проверка и нормализация списка вопросов. Возвращает новый массив (лишние поля отбрасываются) */
export function cleanQuestions(arr) {
  if (!Array.isArray(arr)) throw bad("Вопросы — это список");
  if (arr.length > 60) throw bad("Не больше 60 вопросов");
  const given = new Set(arr.map((q) => (q && typeof q.id === "string" ? q.id : "")).filter(Boolean));
  const out = [], ids = new Set();
  arr.forEach((raw, i) => {
    const n = i + 1;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw bad(`Вопрос ${n}: неверный формат`);
    let id = typeof raw.id === "string" && /^[a-z][a-z0-9_]{0,15}$/.test(raw.id) ? raw.id : "";
    if (id && ids.has(id)) throw bad(`Вопрос ${n}: повторяется идентификатор ${id}`);
    if (!id) { let k = 1; while (ids.has("q" + k) || given.has("q" + k)) k++; id = "q" + k; }
    ids.add(id);
    const type = String(raw.type || "");
    if (!TYPES.includes(type)) throw bad(`Вопрос ${n}: неизвестный тип «${type}»`);
    const text = line(raw.text, 500);
    if (!text) throw bad(`Вопрос ${n}: введите текст вопроса`);
    const q = { id, type, text };
    const hint = line(raw.hint, 300); if (hint) q.hint = hint;
    q.required = !!raw.required;
    const section = line(raw.section, 120); if (section) q.section = section;
    if (type === "single" || type === "multi") {
      const opts = Array.isArray(raw.options) ? raw.options.map((x) => line(x, 200)).filter(Boolean) : [];
      if (opts.length < 2) throw bad(`Вопрос ${n}: нужно минимум два варианта ответа`);
      if (opts.length > 30) throw bad(`Вопрос ${n}: не больше 30 вариантов`);
      if (new Set(opts).size !== opts.length) throw bad(`Вопрос ${n}: варианты ответа повторяются`);
      q.options = opts;
    }
    if (type === "scale" || type === "matrix") {
      const min = intIn(raw.min, 0, 1, 1), max = intIn(raw.max, 2, 10, 5);
      if (max <= min) throw bad(`Вопрос ${n}: шкала задана неверно`);
      q.min = min; q.max = max;
      const a = line(raw.minLabel, 60), b = line(raw.maxLabel, 60); if (a) q.minLabel = a; if (b) q.maxLabel = b;
    }
    if (type === "matrix") {
      const rows = Array.isArray(raw.rows) ? raw.rows.map((x) => line(x, 200)).filter(Boolean) : [];
      if (!rows.length) throw bad(`Вопрос ${n}: добавьте хотя бы одну строку матрицы`);
      if (rows.length > 20) throw bad(`Вопрос ${n}: не больше 20 строк матрицы`);
      q.rows = rows;
    }
    if (type === "number") {
      const min = intIn(raw.min, -1e9, 1e9, 0), max = intIn(raw.max, -1e9, 1e9, 1000000);
      if (max < min) throw bad(`Вопрос ${n}: максимум меньше минимума`);
      q.min = min; q.max = max;
      const unit = line(raw.unit, 20); if (unit) q.unit = unit;
    }
    if (type === "text" || type === "long") q.maxLen = intIn(raw.maxLen, 1, type === "text" ? 1000 : 5000, type === "text" ? 300 : 2000);
    // условие показа: ссылка только на вопрос выше (single/multi), варианты — только из его options
    const si = raw.showIf;
    if (si !== null && si !== undefined && si !== "" && !(typeof si === "object" && !Array.isArray(si) && !si.q && !si.in)) {
      if (typeof si !== "object" || Array.isArray(si) || typeof si.q !== "string") throw bad(`Вопрос ${n}: неверное условие показа`);
      const tgt = out.find((x) => x.id === si.q);
      if (!tgt) throw bad(`Вопрос ${n}: условие показа должно ссылаться на вопрос выше`);
      if (tgt.type !== "single" && tgt.type !== "multi") throw bad(`Вопрос ${n}: условие можно строить только по вопросу с выбором варианта`);
      const inn = [...new Set((Array.isArray(si.in) ? si.in : []).map((x) => line(x, 200)).filter(Boolean))];
      if (!inn.length) throw bad(`Вопрос ${n}: выберите варианты, при которых вопрос показывается`);
      if (inn.some((x) => !tgt.options.includes(x))) throw bad(`Вопрос ${n}: в условии показа есть вариант, которого нет в вопросе «${tgt.text.slice(0, 40)}»`);
      q.showIf = { q: tgt.id, in: inn };
    }
    out.push(q);
  });
  return out;
}
/** То, что нельзя менять, когда уже есть ответы */
const structSig = (q) => JSON.stringify([q.type, q.options || null, q.rows || null, q.min ?? null, q.max ?? null]);
function checkEditable(oldQs, newQs) {
  const msg = "У опроса уже есть ответы: нельзя менять тип, варианты, строки и шкалу вопросов, удалять и переставлять их. Можно править тексты, подсказки, «обязательный», условия показа и добавлять вопросы в конец.";
  if (newQs.length < oldQs.length) throw Err(409, "has_answers", msg);
  oldQs.forEach((o, i) => { if (newQs[i].id !== o.id || structSig(newQs[i]) !== structSig(o)) throw Err(409, "has_answers", msg); });
}

// ---------- ответы ----------
const shown = (q, ans) => {
  if (!q.showIf) return true;
  const v = ans[q.showIf.q];
  if (v === undefined) return false;
  return Array.isArray(v) ? v.some((x) => q.showIf.in.includes(x)) : q.showIf.in.includes(v);
};
const isEmpty = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length);
/** Проверка ответов по определению опроса: лишнее и скрытое отбрасывается, неверное — ошибка */
export function cleanAnswers(qs, raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Err(400, "bad_answers", "Ответьте хотя бы на один вопрос");
  const ans = {};
  for (const q of qs) {
    if (!shown(q, ans)) continue;
    const v = raw[q.id], badQ = () => Err(400, "bad_answers", `Проверьте ответ на вопрос «${q.text.slice(0, 80)}»`);
    if (isEmpty(v) || (typeof v === "string" && !v.trim())) {
      if (q.required) throw Err(400, "bad_answers", `Ответьте на обязательный вопрос «${q.text.slice(0, 80)}»`);
      continue;
    }
    if (q.type === "single") {
      if (typeof v !== "string" || !q.options.includes(v)) throw badQ();
      ans[q.id] = v;
    } else if (q.type === "multi") {
      if (!Array.isArray(v) || v.length > 60 || v.some((x) => typeof x !== "string" || !q.options.includes(x))) throw badQ();
      ans[q.id] = q.options.filter((o) => v.includes(o));
    } else if (q.type === "scale" || q.type === "number") {
      const x = typeof v === "number" ? v : typeof v === "string" && /^-?\d{1,10}$/.test(v.trim()) ? Number(v) : NaN;
      if (!Number.isInteger(x) || x < q.min || x > q.max) throw badQ();
      ans[q.id] = x;
    } else if (q.type === "matrix") {
      if (typeof v !== "object" || Array.isArray(v)) throw badQ();
      const o = {};
      for (let i = 0; i < q.rows.length; i++) {
        const c = v[String(i)]; if (isEmpty(c)) continue;
        const x = typeof c === "number" ? c : typeof c === "string" && /^\d{1,3}$/.test(c.trim()) ? Number(c) : NaN;
        if (!Number.isInteger(x) || x < q.min || x > q.max) throw badQ();
        o[String(i)] = x;
      }
      if (!Object.keys(o).length) { if (q.required) throw badQ(); continue; }
      if (q.required && Object.keys(o).length < q.rows.length) throw Err(400, "bad_answers", `Оцените все строки в вопросе «${q.text.slice(0, 80)}»`);
      ans[q.id] = o;
    } else { // text | long
      if (typeof v !== "string") throw badQ();
      const t = clean(v, q.maxLen); if (!t) { if (q.required) throw badQ(); continue; }
      ans[q.id] = t;
    }
  }
  if (!Object.keys(ans).length) throw Err(400, "bad_answers", "Ответьте хотя бы на один вопрос");
  return ans;
}

// ---------- чтение / запись ----------
const row = (id) => db.prepare("SELECT * FROM surveys WHERE id=?").get(String(id || ""));
const mustRow = (id) => { const s = row(id); if (!s) throw Err(404, "not_found", "Опрос не найден"); return s; };
const qsOf = (s) => { try { const v = JSON.parse(s.questions); return Array.isArray(v) ? v : []; } catch { return []; } };
const countResp = (id) => db.prepare("SELECT COUNT(*) n FROM survey_responses WHERE survey_id=?").get(id).n;
const alog = (adm, action, target, details) => db.prepare("INSERT INTO admin_log(ts,admin,action,target,details) VALUES(?,?,?,?,?)").run(now(), adm.email, action, target || "", details ? JSON.stringify(details) : "");

/** Пул: сколько кодов реально можно выдать (код не использован, не отключён, не просрочен) */
const GOOD_SQL = "p.disabled=0 AND p.used<p.max_uses AND (p.until=0 OR p.until>?)";
function promoStats(id) {
  const t = now(), c = (sql, ...a) => db.prepare(sql).get(...a).n;
  return {
    total: c("SELECT COUNT(*) n FROM survey_codes WHERE survey_id=?", id),
    free: c(`SELECT COUNT(*) n FROM survey_codes c JOIN promos p ON p.code=c.code WHERE c.survey_id=? AND c.state='free' AND ${GOOD_SQL}`, id, t),
    issued: c("SELECT COUNT(*) n FROM survey_codes WHERE survey_id=? AND state='issued'", id),
    activated: c("SELECT COUNT(*) n FROM survey_codes c JOIN promos p ON p.code=c.code WHERE c.survey_id=? AND p.used>0", id),
  };
}
const freeCount = (id) => db.prepare(`SELECT COUNT(*) n FROM survey_codes c JOIN promos p ON p.code=c.code WHERE c.survey_id=? AND c.state='free' AND ${GOOD_SQL}`).get(id, now()).n;

/** Закрыть опрос, если вышла дата или набран лимит; возвращает свежую строку */
function fresh(s) {
  if (s && s.status === "open") {
    const t = now();
    if ((s.closes_at && s.closes_at <= t) || (s.max_responses && countResp(s.id) >= s.max_responses)) {
      db.prepare("UPDATE surveys SET status='closed', closed_at=?, banner_on=0, updated_at=? WHERE id=? AND status='open'").run(s.closes_at && s.closes_at <= t ? s.closes_at : t, t, s.id);
      return row(s.id);
    }
  }
  return s;
}

const FIELD = { storeRole: "store_role", consentText: "consent_text", privacyNote: "privacy_note", retentionDays: "retention_days", answersRetentionDays: "answers_retention_days",
  closesAt: "closes_at", maxResponses: "max_responses", bannerOn: "banner_on", bannerText: "banner_text", bannerTextNopromo: "banner_text_nopromo",
  promoEnabled: "promo_enabled", promoTier: "promo_tier", promoDays: "promo_days", promoPerIp: "promo_per_ip", thanksText: "thanks_text" };
/** Определение опроса для администратора (camelCase) */
function defOf(s) {
  return { id: s.id, title: s.title, intro: s.intro, audience: s.audience, privacy: s.privacy, storeRole: !!s.store_role, consentText: s.consent_text, privacyNote: s.privacy_note,
    retentionDays: s.retention_days, answersRetentionDays: s.answers_retention_days, status: s.status, closesAt: s.closes_at, maxResponses: s.max_responses,
    bannerOn: !!s.banner_on, bannerText: s.banner_text, bannerTextNopromo: s.banner_text_nopromo, promoEnabled: !!s.promo_enabled, promoTier: s.promo_tier, promoDays: s.promo_days,
    promoPerIp: s.promo_per_ip, thanksText: s.thanks_text, questions: qsOf(s), createdAt: s.created_at, updatedAt: s.updated_at, openedAt: s.opened_at, closedAt: s.closed_at };
}
const absUrl = (p) => config.publicUrl + p;

function consentTemplate(s) {
  const op = config.legal && config.legal.name ? `оператору персональных данных — ${config.legal.name}` : "оператору сервиса Scorly";
  const kid = s.audience === "student" ? " Мне исполнилось 14 лет, либо мои родители (законные представители) знают об участии в опросе и не возражают." : "";
  const keep = s.answers_retention_days > 0 ? `в течение ${s.answers_retention_days} дн. после закрытия опроса` : "до удаления опроса или отзыва согласия";
  return `Я даю согласие ${op} на обработку моих персональных данных (идентификатор и адрес электронной почты аккаунта Scorly, роль, ответы на вопросы опроса) в целях проведения опроса и улучшения сервиса Scorly. Данные хранятся ${keep}. Согласие можно отозвать, написав в поддержку (${config.supportContact}); подробности — в Политике обработки персональных данных (${PRIVACY_URL}).${kid}`;
}
const consentOf = (s) => s.consent_text || consentTemplate(s);
const consentStamp = (s) => `${dayMsk()} ${crypto.createHash("sha256").update(consentOf(s)).digest("hex").slice(0, 16)}`;

function noticeOf(s) {
  const L = [], n = s.retention_days, ar = s.answers_retention_days, promo = !!s.promo_enabled;
  const marks = `${promo ? "Чтобы опрос нельзя было пройти дважды и чтобы выдать один промокод в одни руки" : "Чтобы опрос нельзя было пройти дважды"}, мы храним обезличенные метки участия: необратимые коды (HMAC-SHA256 с секретным ключом сервера) от аккаунта, от устройства (служебная cookie) и от IP-адреса. Метки не содержат даты и не связаны с ответами; сами IP-адрес и номер аккаунта в таблицах опроса не хранятся. Метки удаляются ${n > 0 ? `через ${n} ${pl(n, "день", "дня", "дней")} после` : "сразу после"} закрытия опроса.`;
  if (s.privacy === "account") {
    L.push("Опрос не анонимный: ваши ответы сохраняются вместе с вашим аккаунтом Scorly (идентификатор, почта, роль) и днём заполнения.");
    L.push("Для участия нужно войти в аккаунт и дать отдельное согласие на обработку персональных данных. Согласие можно отозвать, написав в поддержку.");
    L.push(marks);
    L.push(ar > 0 ? `Ответы хранятся ${ar} ${pl(ar, "день", "дня", "дней")} после закрытия опроса, затем удаляются. При удалении аккаунта ваши ответы удаляются сразу.` : "Ответы хранятся до удаления опроса; при удалении аккаунта ваши ответы удаляются сразу.");
  } else {
    L.push("Опрос анонимный: мы не спрашиваем имя, почту и контакты, а ответы не связываются с вашим аккаунтом, устройством и IP-адресом.");
    L.push(s.store_role ? "Вместе с ответами сохраняются только день заполнения (без времени) и ваша роль на сайте: репетитор, ученик или гость." : "Вместе с ответами сохраняется только день заполнения (без времени).");
    L.push(marks);
    L.push(ar > 0 ? `Ответы хранятся в обезличенном виде ${ar} ${pl(ar, "день", "дня", "дней")} после закрытия опроса, затем удаляются.` : "Ответы хранятся в обезличенном виде и используются только в обобщённом виде.");
  }
  L.push("Любой вопрос можно пропустить.");
  return L;
}

const promoText = (s) => PR.describe({ kind: "days", tier: s.promo_tier, days: s.promo_days });

// ---------- публичный API ----------
const roleOf = (u) => (!u ? "guest" : u.role === "student" ? "student" : "tutor");
const SV_RX = /^[A-Za-z0-9_-]{16,64}$/;
const svCookie = (val, secure) => `sv=${val}; Path=/api/survey; HttpOnly; SameSite=Lax; Max-Age=${400 * 86400}${secure ? "; Secure" : ""}`;
const hasMark = (sid, kind, m) => !!db.prepare("SELECT 1 FROM survey_marks WHERE survey_id=? AND kind=? AND mark=?").get(sid, kind, m);
const ipCount = (sid, ipm) => (ipm ? db.prepare("SELECT n FROM survey_marks WHERE survey_id=? AND kind='i' AND mark=?").get(sid, ipm)?.n || 0 : 0);
/** Метки текущего посетителя; cookie создаётся, если её ещё нет */
function who(sid, ctx) {
  let sv = typeof ctx.sv === "string" && SV_RX.test(ctx.sv) ? ctx.sv : "", cookie = "";
  if (!sv) { sv = crypto.randomBytes(16).toString("base64url"); cookie = svCookie(sv, ctx.secure); }
  const ip = normIp(ctx.ip);
  return { sv, cookie, u: ctx.user ? markOf("u", sid, ctx.user.id) : "", d: markOf("d", sid, sv), i: ip ? markOf("i", sid, ip) : "" };
}
const doneBy = (sid, w) => (w.u && hasMark(sid, "u", w.u)) || hasMark(sid, "d", w.d);
function promoInfo(s, w, done) {
  const text = promoText(s);
  if (!s.promo_enabled) return { available: false, reason: "off", text };
  if (done) return { available: false, reason: "already", text };
  if (freeCount(s.id) <= 0) return { available: false, reason: "soldout", text };
  if (ipCount(s.id, w.i) >= s.promo_per_ip) return { available: false, reason: "ip_limit", text };
  return { available: true, reason: "", text };
}
const thanksOf = (s) => s.thanks_text || "Спасибо за ответы! Вы помогли сделать Scorly лучше.";
const throttle = (key, max) => { if (A.loginThrottled(key, max)) throw Err(429, "rate_limited", "Слишком много запросов. Подождите немного и попробуйте снова."); A.loginFailed(key); };

function getPublic(url, ctx) {
  throttle("svg:" + normIp(ctx.ip), 400);
  const id = url.searchParams.get("id") || "";
  let s = ID_RX.test(id) ? row(id) : null;
  const preview = url.searchParams.get("preview") === "1" && !!ctx.user && isAdmin(ctx.user);
  if (!s || (s.status === "draft" && !preview)) throw Err(404, "not_found", "Опрос не найден");
  s = fresh(s);
  const w = who(s.id, ctx), closed = s.status === "closed", done = !preview && !closed && doneBy(s.id, w);
  const account = s.privacy === "account";
  const data = { id: s.id, title: s.title, intro: s.intro, privacy: s.privacy, questions: closed || done ? [] : qsOf(s), notice: noticeOf(s), privacyNote: s.privacy_note, privacyUrl: PRIVACY_URL, support: config.supportContact,
    ...(account ? { consentText: consentOf(s) } : {}), requireLogin: account, loggedIn: !!ctx.user, role: roleOf(ctx.user), done, closed, status: s.status,
    promo: promoInfo(s, w, done), thanksText: thanksOf(s), ...(preview ? { preview: true } : {}) };
  return { data, cookie: w.cookie };
}

function banner(ctx) {
  throttle("svb:" + normIp(ctx.ip), 300);
  if (!ctx.user) return { data: { items: [] } };
  const role = roleOf(ctx.user), items = [];
  for (const r of db.prepare("SELECT * FROM surveys WHERE status='open' AND banner_on=1 ORDER BY opened_at DESC").all()) {
    const s = fresh(r);
    if (s.status !== "open") continue;
    if (s.audience !== "all" && s.audience !== role) continue;
    const w = who(s.id, ctx); // cookie здесь не выдаём — только читаем
    if (doneBy(s.id, w)) continue;
    const p = promoInfo(s, w, false).available;
    const text = (p ? s.banner_text || s.banner_text_nopromo : s.banner_text_nopromo) || (p ? `Пройдите короткий опрос и получите ${promoText(s)} в подарок` : "Помогите улучшить Scorly — пройдите короткий опрос");
    items.push({ id: s.id, title: s.title, text, promo: p, url: `/survey.html?id=${s.id}` });
  }
  return { data: { items } };
}

function submit(b, ctx) {
  throttle("sv:" + normIp(ctx.ip), 40);
  const id = typeof b.id === "string" ? b.id : "";
  let s = ID_RX.test(id) ? row(id) : null;
  const preview = b.preview === true && !!ctx.user && isAdmin(ctx.user);
  if (!s || (s.status === "draft" && !preview)) throw Err(404, "not_found", "Опрос не найден");
  s = fresh(s);
  if (s.status === "closed" && !preview) throw Err(403, "closed", "Опрос завершён");
  const account = s.privacy === "account";
  if (account && !ctx.user) throw Err(401, "need_login", "Для участия войдите в аккаунт");
  if (account && b.consent !== true) throw Err(400, "no_consent", "Нужно согласие на обработку персональных данных");
  const answers = cleanAnswers(qsOf(s), b.answers);
  if (preview) return { data: { ok: true, preview: true, promo: null, promoReason: "off", thanksText: thanksOf(s) }, cookie: "" };
  const w = who(s.id, ctx), role = roleOf(ctx.user);
  const out = tx(() => {
    const cur = fresh(row(s.id));
    if (!cur || cur.status !== "open") throw Err(403, "closed", "Опрос завершён");
    if (doneBy(cur.id, w)) throw Err(409, "done", "Вы уже прошли этот опрос");
    const rid = crypto.randomBytes(8).toString("hex");
    db.prepare("INSERT INTO survey_responses(id,survey_id,day,role,user_id,consent_at,answers) VALUES(?,?,?,?,?,?,?)")
      .run(rid, cur.id, dayMsk(), account || cur.store_role ? role : "", account ? ctx.user.id : null, account ? consentStamp(cur) : "", JSON.stringify(answers));
    // выдача промокода: до постановки метки IP считаем, сколько кодов с этого адреса уже ушло
    let promo = null, reason = "off";
    if (cur.promo_enabled) {
      if (ipCount(cur.id, w.i) >= cur.promo_per_ip) reason = "ip_limit";
      else {
        // коды, которые уже нельзя активировать, помечаем «bad» и пропускаем
        db.prepare(`UPDATE survey_codes SET state='bad' WHERE survey_id=? AND state='free' AND NOT EXISTS (SELECT 1 FROM promos p WHERE p.code=survey_codes.code AND ${GOOD_SQL})`).run(cur.id, now());
        const c = db.prepare("SELECT code FROM survey_codes WHERE survey_id=? AND state='free' ORDER BY RANDOM() LIMIT 1").get(cur.id);
        if (!c) reason = "soldout";
        else { db.prepare("UPDATE survey_codes SET state='issued' WHERE survey_id=? AND code=?").run(cur.id, c.code); promo = { code: c.code, url: `${config.publicUrl}/billing.html?promo=${c.code}`, text: promoText(cur) }; reason = ""; }
      }
    }
    const mk = db.prepare("INSERT INTO survey_marks(survey_id,kind,mark,n) VALUES(?,?,?,1) ON CONFLICT(survey_id,kind,mark) DO UPDATE SET n=n+1");
    if (w.u) mk.run(cur.id, "u", w.u);
    mk.run(cur.id, "d", w.d);
    if (w.i) mk.run(cur.id, "i", w.i);
    fresh(row(cur.id)); // лимит ответов достигнут — закрываем
    return { ok: true, promo, promoReason: reason, thanksText: thanksOf(cur) };
  });
  return { data: out, cookie: w.cookie };
}

/** Публичные маршруты /api/survey/*: возвращает { data, cookie? } или бросает ошибку. ctx: { user, ip, sv, secure } */
export function publicRoute(m, p, url, body, ctx) {
  if (m === "GET" && p === "/api/survey/banner") return banner(ctx);
  if (m === "GET" && p === "/api/survey/get") return getPublic(url, ctx);
  if (m === "POST" && p === "/api/survey/submit") return submit(body || {}, ctx);
  throw Err(404, "not_found", "Не найдено");
}

// ---------- обслуживание ----------
/** Закрывает опросы по дате/лимиту, удаляет метки и ответы по срокам хранения */
export function purgeSurveys() {
  const t = now(), r = { closed: 0, marks: 0, responses: 0 };
  r.closed += db.prepare("UPDATE surveys SET status='closed', closed_at=closes_at, banner_on=0, updated_at=? WHERE status='open' AND closes_at>0 AND closes_at<=?").run(t, t).changes;
  for (const s of db.prepare("SELECT id, max_responses FROM surveys WHERE status='open' AND max_responses>0").all())
    if (countResp(s.id) >= s.max_responses) r.closed += db.prepare("UPDATE surveys SET status='closed', closed_at=?, banner_on=0, updated_at=? WHERE id=?").run(t, t, s.id).changes;
  for (const s of db.prepare("SELECT id, closed_at, retention_days, answers_retention_days FROM surveys WHERE status='closed' AND closed_at>0").all()) {
    if (t >= s.closed_at + s.retention_days * 864e5) r.marks += db.prepare("DELETE FROM survey_marks WHERE survey_id=?").run(s.id).changes;
    if (s.answers_retention_days > 0 && t >= s.closed_at + s.answers_retention_days * 864e5) r.responses += db.prepare("DELETE FROM survey_responses WHERE survey_id=?").run(s.id).changes;
  }
  return r;
}
/** Запуск: при старте и раз в час */
export function startSurveys() {
  const run = () => { try { purgeSurveys(); } catch (e) { console.error(new Date().toISOString(), "survey purge", e.message); } };
  run(); setInterval(run, 3600e3).unref();
}
/** Число открытых опросов с промокодами, где свободных кодов осталось 5 и меньше (красная метка в админке) */
export function alertsCount() {
  let n = 0;
  for (const s of db.prepare("SELECT id FROM surveys WHERE status='open' AND promo_enabled=1").all()) if (freeCount(s.id) <= 5) n++;
  return n;
}

// ---------- создание / сохранение ----------
const newSurveyId = () => { for (let i = 0; i < 20; i++) { let s = ""; for (let k = 0; k < 8; k++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[crypto.randomInt(0, 36)]; if (!row(s)) return s; } throw Err(500, "server_error", "Не удалось создать идентификатор"); };
const DEFAULTS = { title: "", intro: "", audience: "all", privacy: "anon", store_role: 1, consent_text: "", privacy_note: "", retention_days: 90, answers_retention_days: 0, closes_at: 0, max_responses: 0,
  banner_on: 0, banner_text: "", banner_text_nopromo: "", promo_enabled: 0, promo_tier: "pro", promo_days: 5, promo_per_ip: 1, thanks_text: "" };
const bool = (v) => (v === true || v === 1 || v === "1" || v === "true" ? 1 : 0);
function closesAtOf(v) {
  if (v === null || v === undefined || v === "" || v === 0) return 0;
  if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, Math.round(v));
  const s = String(v); const t = /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s + "T23:59:59+03:00") : Date.parse(s);
  if (!Number.isFinite(t)) throw bad("Дата закрытия указана неверно");
  return t;
}
/** Применить присланные поля к текущей строке (camelCase или snake_case) и проверить */
function merge(cur, b) {
  const o = { ...cur }, get = (k) => (b[k] !== undefined ? b[k] : b[FIELD[k]]);
  const set = (col, camel, f) => { const v = camel === col ? b[col] : get(camel); if (v !== undefined) o[col] = f(v); };
  set("title", "title", (v) => line(v, 200)); set("intro", "intro", (v) => clean(v, 3000));
  set("audience", "audience", (v) => { if (!["tutor", "student", "all"].includes(v)) throw bad("Аудитория: репетиторы, ученики или все"); return v; });
  set("privacy", "privacy", (v) => { if (!["anon", "account"].includes(v)) throw bad("Режим: anon или account"); return v; });
  set("store_role", "storeRole", bool); set("consent_text", "consentText", (v) => clean(v, 3000)); set("privacy_note", "privacyNote", (v) => clean(v, 1500));
  set("retention_days", "retentionDays", (v) => intIn(v, 0, 3650, 90)); set("answers_retention_days", "answersRetentionDays", (v) => intIn(v, 0, 36500, 0));
  set("closes_at", "closesAt", closesAtOf); set("max_responses", "maxResponses", (v) => intIn(v, 0, 1e6, 0));
  set("banner_on", "bannerOn", bool); set("banner_text", "bannerText", (v) => line(v, 300)); set("banner_text_nopromo", "bannerTextNopromo", (v) => line(v, 300));
  set("promo_enabled", "promoEnabled", bool); set("promo_tier", "promoTier", (v) => paidTier(v)); set("promo_days", "promoDays", (v) => intIn(v, 1, 3660, 5));
  set("promo_per_ip", "promoPerIp", (v) => intIn(v, 1, 1000, 1)); set("thanks_text", "thanksText", (v) => clean(v, 2000));
  return o;
}
const COLS = Object.keys(DEFAULTS);

/** Создать опрос. fixedId — только для служебных вызовов (seed); questions — уже проверяются здесь */
export function createSurvey(adm, b, fixedId) {
  if (db.prepare("SELECT COUNT(*) n FROM surveys").get().n >= 200) throw Err(400, "too_many", "Слишком много опросов — удалите ненужные");
  const o = merge({ ...DEFAULTS }, b || {});
  if (!o.title) throw bad("Введите название опроса");
  const qs = b && b.questions !== undefined ? cleanQuestions(b.questions) : [];
  const id = fixedId || newSurveyId(), t = now();
  if (fixedId && row(fixedId)) throw Err(409, "exists", "Опрос с таким id уже есть");
  db.prepare(`INSERT INTO surveys(id,${COLS.join(",")},status,questions,created_at,updated_at) VALUES(?,${COLS.map(() => "?").join(",")},'draft',?,?,?)`).run(id, ...COLS.map((c) => o[c]), JSON.stringify(qs), t, t);
  alog(adm, "survey-create", id, { title: o.title });
  return id;
}
function saveSurvey(adm, b) {
  if (!b.id) return { ok: true, id: createSurvey(adm, b) };
  const cur = mustRow(b.id), o = merge(cur, b);
  if (!o.title) throw bad("Введите название опроса");
  const has = countResp(cur.id) > 0;
  let qs = qsOf(cur);
  if (b.questions !== undefined) { qs = cleanQuestions(b.questions); if (has) checkEditable(qsOf(cur), qs); }
  if (has && o.privacy !== cur.privacy) throw Err(409, "has_answers", "У опроса уже есть ответы — режим анонимности менять нельзя");
  if (cur.status === "open" && !qs.length) throw bad("У открытого опроса должен быть хотя бы один вопрос");
  db.prepare(`UPDATE surveys SET ${COLS.map((c) => c + "=?").join(",")}, questions=?, updated_at=? WHERE id=?`).run(...COLS.map((c) => o[c]), JSON.stringify(qs), now(), cur.id);
  alog(adm, "survey-save", cur.id, { title: o.title });
  return { ok: true, id: cur.id };
}
function setStatus(adm, b) {
  const s = mustRow(b.id), st = b.status, t = now();
  if (!["open", "closed", "draft"].includes(st)) throw bad("Статус: open, closed или draft");
  if (st === "open") {
    if (!qsOf(s).length) throw bad("Добавьте хотя бы один вопрос — иначе опрос открыть нельзя");
    if (s.closes_at && s.closes_at <= t) throw bad("Дата закрытия уже прошла — измените её");
    if (s.max_responses && countResp(s.id) >= s.max_responses) throw bad("Лимит ответов уже набран — увеличьте его");
    db.prepare("UPDATE surveys SET status='open', closed_at=0, opened_at=CASE WHEN opened_at=0 THEN ? ELSE opened_at END, updated_at=? WHERE id=?").run(t, t, s.id);
  } else if (st === "closed") {
    db.prepare("UPDATE surveys SET status='closed', closed_at=?, banner_on=0, updated_at=? WHERE id=?").run(s.status === "closed" && s.closed_at ? s.closed_at : t, t, s.id);
  } else {
    if (countResp(s.id) > 0) throw Err(409, "has_answers", "У опроса есть ответы — его можно только закрыть");
    db.prepare("UPDATE surveys SET status='draft', closed_at=0, banner_on=0, updated_at=? WHERE id=?").run(t, s.id);
  }
  alog(adm, "survey-status", s.id, { status: st });
  return { ok: true, status: st };
}
function deleteSurvey(adm, id) {
  const s = mustRow(id);
  const deleted = tx(() => ({ responses: db.prepare("DELETE FROM survey_responses WHERE survey_id=?").run(s.id).changes, marks: db.prepare("DELETE FROM survey_marks WHERE survey_id=?").run(s.id).changes,
    codes: db.prepare("DELETE FROM survey_codes WHERE survey_id=?").run(s.id).changes, _: db.prepare("DELETE FROM surveys WHERE id=?").run(s.id).changes }));
  delete deleted._;
  // v153: группы промокодов остаются (выданные коды продолжают работать), но от опроса отвязываются
  const groups = surveyGroups(s.id);
  for (const g of groups) PR.setGroupSurvey(g.id, "");
  alog(adm, "survey-delete", s.id, { title: s.title, ...deleted, groups: groups.length });
  return { ok: true, deleted };
}
function duplicate(adm, id) {
  const s = mustRow(id), nid = newSurveyId(), t = now();
  db.prepare(`INSERT INTO surveys(id,${COLS.join(",")},status,questions,created_at,updated_at) VALUES(?,${COLS.map(() => "?").join(",")},'draft',?,?,?)`)
    .run(nid, ...COLS.map((c) => (c === "banner_on" ? 0 : c === "title" ? (s.title + " (копия)").slice(0, 200) : s[c])), s.questions, t, t);
  alog(adm, "survey-duplicate", nid, { from: s.id });
  return { ok: true, id: nid };
}

// ---------- пул промокодов ----------
const CODE_RX = /(?<![A-Z0-9-])[A-Z0-9]{3,}-[A-Z0-9]{4}-[A-Z0-9]{4}(?![A-Z0-9-])/gi;
/** Все коды из текста (любой мусор вокруг), в порядке появления, без повторов */
export function parseCodes(text) {
  const seen = new Set(), out = [];
  for (const m of String(text || "").slice(0, 2e6).matchAll(CODE_RX)) { const c = PR.normCode(m[0]); if (c.length >= 4 && !seen.has(c)) { seen.add(c); out.push(c); } }
  return out;
}
/** v153: группы промокодов, привязанные к опросу (promo_groups.survey_id) */
export const surveyGroups = (sid) => PR.groupList().filter((g) => g.surveyId === sid);
/** Импорт кодов в пул: нет в promos — создаём (days, tier/days опроса, 1 активация), есть — берём как есть.
 *  v153: все принятые коды (новые и существующие без группы) попадают в группу опроса — ensureSurveyGroup/adoptCodes. */
export function importCodes(adm, id, text) {
  const s = mustRow(id), codes = parseCodes(text);
  if (codes.length > 5000) throw bad("За один раз — не больше 5000 кодов");
  const r = { ok: true, added: 0, existed: 0, created: 0, skipped: 0, bad: [] }, t = now(), addedCodes = [];
  // группа создаётся вне транзакции: функции promo.js могут открывать свою
  const batch = codes.length ? PR.ensureSurveyGroup(s.id, s.title, adm) : "";
  const insP = db.prepare("INSERT INTO promos(code,kind,tier,days,percent,plans,max_uses,until,note,batch,created_at,created_by) VALUES(?,'days',?,?,0,'',1,0,?,?,?,?)");
  tx(() => {
    for (const code of codes) {
      if (db.prepare("SELECT 1 FROM survey_codes WHERE survey_id=? AND code=?").get(s.id, code)) { r.skipped++; continue; } // дубль в этом пуле
      if (db.prepare("SELECT 1 FROM survey_codes WHERE code=? LIMIT 1").get(code)) { r.bad.push(`${code}: уже в пуле другого опроса`); continue; }
      const p = db.prepare("SELECT * FROM promos WHERE code=?").get(code);
      if (p) {
        if (p.kind !== "days") { r.bad.push(`${code}: это скидочный код, а не подписка`); continue; }
        if (p.disabled) { r.bad.push(`${code}: код отключён`); continue; }
        if (p.used >= p.max_uses) { r.bad.push(`${code}: код уже использован`); continue; }
        if (p.until && p.until < t) { r.bad.push(`${code}: срок действия кода истёк`); continue; }
        r.existed++; // такой код уже есть в системе — берём как есть
      } else { insP.run(code, paidTier(s.promo_tier), s.promo_days, `Опрос: ${s.title}`.slice(0, 200), "", t, adm.email); r.created++; }
      db.prepare("INSERT INTO survey_codes(survey_id,code,state) VALUES(?,?,'free')").run(s.id, code); r.added++; addedCodes.push(code);
    }
  });
  if (addedCodes.length) PR.adoptCodes(addedCodes, batch); // коды без группы (новые и «чужие» из списков) — в группу опроса
  alog(adm, "survey-codes", s.id, { added: r.added, created: r.created, existed: r.existed, skipped: r.skipped, bad: r.bad.length });
  return r;
}

// ---------- v153: награда за опрос — группа промокодов ----------
/** Группы, которые можно привязать к опросу: не привязаны к другому опросу, есть что активировать, подписка (days) */
function groupsFor(id) {
  if (id) mustRow(id);
  const titles = new Map(db.prepare("SELECT id, title FROM surveys").all().map((x) => [x.id, x.title]));
  return { groups: PR.groupList().filter((g) => g.kind === "days" && g.free > 0 && (!g.surveyId || g.surveyId === id))
    .map((g) => ({ id: g.id, name: g.name, count: g.count, free: g.free, activated: g.activated, text: g.text, surveyId: g.surveyId || "", surveyTitle: g.surveyId ? titles.get(g.surveyId) || "" : "" })) };
}
function reward(adm, b) {
  const s = mustRow(b.id), mode = String(b.mode || "");
  if (!["create", "attach", "detach"].includes(mode)) throw bad("Режим: create, attach или detach");
  const ins = () => db.prepare("INSERT OR IGNORE INTO survey_codes(survey_id,code,state) VALUES(?,?,'free')");
  if (mode === "create") {
    const count = Number(b.count), days = Number(b.days), tier = String(b.tier || "");
    if (!Number.isInteger(count) || count < 1 || count > 200) throw bad("Количество кодов — от 1 до 200");
    if (!["pro", "ultima"].includes(tier)) throw bad("Тариф: pro или ultima");
    if (!Number.isInteger(days) || days < 1 || days > 3660) throw bad("Срок — от 1 до 3660 дней");
    const prefix = PR.normCode(b.prefix).replace(/-/g, "").slice(0, 10), name = line(b.name, 100) || `Опрос: ${s.title}`.slice(0, 100);
    // группа и коды создаются в promo.js (своя транзакция); затем коды ложатся в пул опроса
    const g = PR.createGroup(adm, { name, surveyId: s.id, kind: "days", tier, days, count, prefix, maxUses: 1, note: `Опрос: ${s.title}`.slice(0, 200) });
    const st = ins(); let added = 0;
    tx(() => {
      for (const code of g.codes) added += st.run(s.id, code).changes;
      db.prepare("UPDATE surveys SET promo_enabled=1, promo_tier=?, promo_days=?, updated_at=? WHERE id=?").run(tier, days, now(), s.id);
    });
    alog(adm, "survey-reward", s.id, { mode, group: g.batch, count, tier, days });
    return { ok: true, group: PR.groupInfo(g.batch), added, codes: g.codes };
  }
  const gid = typeof b.groupId === "string" ? b.groupId.trim() : "";
  const info = gid ? PR.groupInfo(gid) : null;
  if (!info) throw Err(404, "not_found", "Группа промокодов не найдена");
  if (mode === "attach") {
    if (info.surveyId && info.surveyId !== s.id) throw Err(409, "group_busy", "Группа уже привязана к другому опросу");
    if (info.kind !== "days") throw bad("К опросу можно привязать только группу кодов на подписку");
    const t = now(), r = { ok: true, added: 0, skipped: 0, bad: [] }, good = [];
    const rows = db.prepare("SELECT * FROM promos WHERE batch=? ORDER BY code").all(info.id);
    const inPool = db.prepare("SELECT survey_id FROM survey_codes WHERE code=? ORDER BY survey_id=? DESC LIMIT 1");
    for (const p of rows) {
      const pool = inPool.get(p.code, s.id);
      if (pool && pool.survey_id === s.id) { r.skipped++; continue; } // уже в пуле этого опроса
      if (pool) { r.bad.push(`${p.code}: уже в пуле другого опроса`); continue; }
      if (p.kind !== "days") { r.bad.push(`${p.code}: это скидочный код, а не подписка`); continue; }
      if (p.disabled) { r.bad.push(`${p.code}: код отключён`); continue; }
      if (p.until && p.until < t) { r.bad.push(`${p.code}: срок действия кода истёк`); continue; }
      if (p.max_uses !== 1) { r.bad.push(`${p.code}: у кода должна быть ровно одна активация`); continue; }
      if (p.used >= p.max_uses) { r.bad.push(`${p.code}: код уже использован`); continue; }
      good.push(p);
    }
    if (!good.length && !r.skipped) throw bad("В группе нет кодов, которые можно выдать за опрос" + (r.bad.length ? ": " + r.bad.slice(0, 3).join("; ") : ""));
    const st = ins();
    tx(() => {
      for (const p of good) r.added += st.run(s.id, p.code).changes;
      // тариф и срок опроса — по кодам, если они однородны (иначе остаются прежними)
      const one = (k) => new Set(good.map((p) => p[k])).size === 1;
      const tier = good.length && one("tier") && one("days") ? paidTier(good[0].tier) : s.promo_tier, days = good.length && one("tier") && one("days") ? good[0].days : s.promo_days;
      db.prepare("UPDATE surveys SET promo_enabled=1, promo_tier=?, promo_days=?, updated_at=? WHERE id=?").run(tier, days, now(), s.id);
    });
    PR.setGroupSurvey(info.id, s.id);
    alog(adm, "survey-reward", s.id, { mode, group: info.id, added: r.added, skipped: r.skipped, bad: r.bad.length });
    return { ...r, group: PR.groupInfo(info.id) };
  }
  if (mode === "detach") {
    if (info.surveyId !== s.id) throw bad("Эта группа не привязана к данному опросу");
    // свободные коды группы уходят из пула, выданные остаются (участники их уже получили)
    const removed = db.prepare("DELETE FROM survey_codes WHERE survey_id=? AND state<>'issued' AND code IN (SELECT code FROM promos WHERE batch=?)").run(s.id, info.id).changes;
    PR.setGroupSurvey(info.id, "");
    alog(adm, "survey-reward", s.id, { mode, group: info.id, removed });
    return { ok: true, removed };
  }
  throw bad("Режим: create, attach или detach");
}
function codeList(id) {
  const s = mustRow(id), t = now();
  const rows = db.prepare("SELECT c.code, c.state, p.used, p.disabled, p.max_uses mu, p.until un, (p.code IS NULL) gone FROM survey_codes c LEFT JOIN promos p ON p.code=c.code WHERE c.survey_id=? ORDER BY c.code LIMIT 10000").all(s.id);
  const codes = rows.map((x) => {
    const dead = x.gone || x.disabled || x.used >= x.mu || (x.un && x.un <= t);
    return { code: x.code, state: x.state === "issued" ? "issued" : x.state === "bad" || dead ? "bad" : "free", activated: !!(x.used > 0), disabled: !!x.disabled };
  });
  return { codes, ...promoStats(s.id) };
}
function codeDel(adm, id, code0) {
  const s = mustRow(id), code = PR.normCode(code0), c = db.prepare("SELECT state FROM survey_codes WHERE survey_id=? AND code=?").get(s.id, code);
  if (!c) throw Err(404, "not_found", "Кода нет в пуле");
  if (c.state === "issued") throw Err(409, "issued", "Код уже выдан участнику — убрать его нельзя");
  db.prepare("DELETE FROM survey_codes WHERE survey_id=? AND code=?").run(s.id, code);
  alog(adm, "survey-code-del", s.id, { code });
  return { ok: true };
}

// ---------- списки и статистика ----------
export function listSurveys() {
  purgeSurveys();
  const surveys = db.prepare("SELECT * FROM surveys ORDER BY created_at DESC").all().map((s) => ({ id: s.id, title: s.title, status: s.status, audience: s.audience, privacy: s.privacy, bannerOn: !!s.banner_on,
    responses: countResp(s.id), promoEnabled: !!s.promo_enabled, promoTier: s.promo_tier, promoDays: s.promo_days, promo: promoStats(s.id), closesAt: s.closes_at, maxResponses: s.max_responses, createdAt: s.created_at }));
  return { surveys, alerts: alertsCount() };
}
const num = (x) => Math.round(x * 100) / 100;
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? num(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
/** v154: перцентиль p (0..1) с линейной интерполяцией между соседними значениями (как numpy.percentile по умолчанию) */
const pctl = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), k = (s.length - 1) * p, f = Math.floor(k), c = Math.min(f + 1, s.length - 1); return num(s[f] + (s[c] - s[f]) * (k - f)); };
const parsed = (rows) => rows.map((r) => { let a = {}; try { a = JSON.parse(r.answers) || {}; } catch {} return { ...r, a }; });
export function statsOf(id) {
  const s = mustRow(id), rows = parsed(db.prepare("SELECT id, day, role, answers FROM survey_responses WHERE survey_id=? ORDER BY day, id").all(s.id));
  const byDayM = new Map(); const byRole = { tutor: 0, student: 0, guest: 0 };
  for (const r of rows) { byDayM.set(r.day, (byDayM.get(r.day) || 0) + 1); if (byRole[r.role] !== undefined) byRole[r.role]++; }
  const questions = qsOf(s).map((q) => {
    const vals = rows.map((r) => r.a[q.id]).filter((v) => v !== undefined && v !== null);
    const o = { id: q.id, text: q.text, type: q.type, answered: vals.length };
    if (q.type === "single" || q.type === "multi") {
      const c = new Map(q.options.map((x) => [x, 0]));
      for (const v of vals) for (const x of Array.isArray(v) ? v : [v]) if (c.has(x)) c.set(x, c.get(x) + 1);
      o.dist = [...c].map(([label, n]) => ({ label, n }));
    } else if (q.type === "scale" || q.type === "number") {
      const nums = vals.filter((v) => typeof v === "number");
      if (q.type === "scale") { const c = new Map(); for (let i = q.min; i <= q.max; i++) c.set(i, 0); for (const v of nums) if (c.has(v)) c.set(v, c.get(v) + 1); o.dist = [...c].map(([label, n]) => ({ label: String(label), n })); }
      o.avg = nums.length ? num(nums.reduce((x, y) => x + y, 0) / nums.length) : null; o.median = median(nums);
      o.n = nums.length; o.p95 = pctl(nums, 0.95); // v154: n и p95 для ВКР (метод p95 — линейная интерполяция)
      o.min = nums.length ? Math.min(...nums) : null; o.max = nums.length ? Math.max(...nums) : null;
    } else if (q.type === "matrix") {
      o.rows = q.rows.map((label, i) => {
        const nums = vals.map((v) => v[String(i)]).filter((v) => typeof v === "number"), dist = Array(q.max - q.min + 1).fill(0);
        for (const v of nums) if (v >= q.min && v <= q.max) dist[v - q.min]++;
        return { label, avg: nums.length ? num(nums.reduce((x, y) => x + y, 0) / nums.length) : null, n: nums.length, dist };
      });
    } else o.texts = vals.filter((v) => typeof v === "string").slice(0, 200);
    return o;
  });
  return { total: rows.length, byDay: [...byDayM].map(([d, n]) => ({ d, n })), byRole, questions, promo: { ...promoStats(s.id), groups: surveyGroups(s.id).map((g) => ({ id: g.id, name: g.name, count: g.count, activated: g.activated, free: g.free })) } };
}
function results(id, limit, offset) {
  const s = mustRow(id), total = countResp(s.id), lim = intIn(limit, 1, 500, 50), off = intIn(offset, 0, 1e9, 0);
  const rows = db.prepare("SELECT r.id, r.day, r.role, r.user_id, r.answers, u.email FROM survey_responses r LEFT JOIN users u ON u.id=r.user_id WHERE r.survey_id=? ORDER BY r.day, r.id LIMIT ? OFFSET ?").all(s.id, lim, off);
  return { total, rows: rows.map((r) => { let a = {}; try { a = JSON.parse(r.answers) || {}; } catch {} return { id: r.id, day: r.day, role: r.role, ...(s.privacy === "account" ? { email: r.email || "" } : {}), answers: a }; }) };
}

// ---------- CSV ----------
/** Ячейка CSV (разделитель «;»). Текст, начинающийся с = + - @, получает префикс ' — защита от формул в Excel */
const cell = (v) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (typeof v !== "number" && /^\s*[=+\-@]/.test(s)) s = "'" + s;
  return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function exportCsv(id) {
  const s = mustRow(id), qs = qsOf(s), account = s.privacy === "account";
  const rows = db.prepare("SELECT r.id, r.day, r.role, r.answers, u.email FROM survey_responses r LEFT JOIN users u ON u.id=r.user_id WHERE r.survey_id=? ORDER BY r.day, r.id").all(s.id);
  const head = ["День", "Роль", ...(account ? ["Email"] : [])], cols = [];
  qs.forEach((q, i) => {
    if (q.type === "matrix") q.rows.forEach((rw, k) => { head.push(`${i + 1}. ${q.text} [${rw}]`); cols.push((a) => (a[q.id] || {})[String(k)]); });
    else { head.push(`${i + 1}. ${q.text}`); cols.push((a) => { const v = a[q.id]; return Array.isArray(v) ? v.join(" | ") : v; }); }
  });
  const lines = [head.map(cell).join(";")];
  for (const r of rows) { let a = {}; try { a = JSON.parse(r.answers) || {}; } catch {} lines.push([r.day, r.role, ...(account ? [r.email || ""] : []), ...cols.map((f) => f(a))].map(cell).join(";")); }
  return { name: `survey-${s.id}-${dayMsk()}.csv`, csv: "\uFEFF" + lines.join("\r\n") + "\r\n" };
}

// ---------- JSON-выгрузка (v154) ----------
/** v154: воспроизводимая выгрузка для обработки в ВКР: метаданные, вопросы, ответы по id вопросов.
 *  email только для опросов с аккаунтом и только при opts.includeEmail (в админке: include=email) */
export function exportJson(id, opts = {}) {
  const s = mustRow(id), qs = qsOf(s), account = s.privacy === "account", withEmail = account && !!opts.includeEmail;
  const rows = db.prepare("SELECT r.id, r.day, r.role, r.answers, u.email FROM survey_responses r LEFT JOIN users u ON u.id=r.user_id WHERE r.survey_id=? ORDER BY r.day, r.id").all(s.id);
  const questions = qs.map((q) => { const o = { id: q.id, text: q.text, type: q.type }; for (const k of ["section", "hint", "options", "rows", "min", "max", "minLabel", "maxLabel", "unit", "required", "showIf"]) if (q[k] !== undefined) o[k] = q[k]; return o; });
  const responses = rows.map((r) => { let a = {}; try { a = JSON.parse(r.answers) || {}; } catch {} return { id: r.id, day: r.day, role: r.role, ...(withEmail ? { email: r.email || "" } : {}), answers: a }; });
  return { name: `survey-${s.id}-${dayMsk()}.json`, data: { survey: { id: s.id, title: s.title, exportedAt: new Date(now()).toISOString(), exportedDay: dayMsk(), responsesCount: rows.length, privacy: s.privacy, mode: account ? "account" : "anon", emailIncluded: withEmail, matrixAnswers: "объект {индекс строки (с 0): оценка}", multiAnswers: "массив выбранных вариантов" }, questions, responses } };
}

// ---------- админ-маршруты (isAdmin уже проверен) ----------
export function adminRoute(m, p, url, b, adm) {
  const q = (k) => url.searchParams.get(k) || "";
  if (m === "GET") {
    if (p === "/api/admin/surveys") return listSurveys();
    if (p === "/api/admin/survey") {
      const s = mustRow(q("id")), st = statsOf(s.id);
      return { ...defOf(s), consentTemplate: consentTemplate(s), notice: noticeOf(s), links: { page: `/survey.html?id=${s.id}`, short: `/s/${s.id}`, pageAbs: absUrl(`/survey.html?id=${s.id}`), shortAbs: absUrl(`/s/${s.id}`) },
        stats: { total: st.total, byRole: st.byRole, last: st.byDay.length ? st.byDay[st.byDay.length - 1] : null }, promo: promoStats(s.id), rewardGroups: surveyGroups(s.id) };
    }
    if (p === "/api/admin/survey-codes") return codeList(q("id"));
    if (p === "/api/admin/survey-groups") return groupsFor(q("id"));
    if (p === "/api/admin/survey-stats") return statsOf(q("id"));
    if (p === "/api/admin/survey-results") return results(q("id"), q("limit"), q("offset"));
    throw Err(404, "not_found", "Не найдено");
  }
  if (m !== "POST") throw Err(404, "not_found", "Не найдено");
  if (p === "/api/admin/survey-save") return saveSurvey(adm, b);
  if (p === "/api/admin/survey-status") return setStatus(adm, b);
  if (p === "/api/admin/survey-banner") {
    const s = mustRow(b.id), on = bool(b.on);
    if (on && s.status === "closed") throw bad("Опрос закрыт — плашку включить нельзя");
    db.prepare("UPDATE surveys SET banner_on=?, updated_at=? WHERE id=?").run(on, now(), s.id); alog(adm, "survey-banner", s.id, { on: !!on });
    return { ok: true, bannerOn: !!on };
  }
  if (p === "/api/admin/survey-delete") return deleteSurvey(adm, b.id);
  if (p === "/api/admin/survey-duplicate") return duplicate(adm, b.id);
  if (p === "/api/admin/survey-codes") return importCodes(adm, b.id, typeof b.text === "string" ? b.text : "");
  if (p === "/api/admin/survey-reward") return reward(adm, b);
  if (p === "/api/admin/survey-code-del") return codeDel(adm, b.id, b.code);
  throw Err(404, "not_found", "Не найдено");
}
