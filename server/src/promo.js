// v62. Промокоды. Администратор создаёт коды двух видов:
//  • days     — подписка Pro или Ultima на N дней: дни добавляются сразу при активации;
//  • discount — скидка N% на оплату (на все тарифы или на выбранные): учитывается, когда платёж прошёл.
// У кода — лимит активаций (0 = без ограничения), срок действия, пометка «для кого». Один человек — одна активация кода.
// Перебор кодов ограничен: 8 неудачных попыток за 15 минут на аккаунт и 20 — на адрес.
import crypto from "node:crypto";
import { db, now, tx } from "./db.js";
import { ensureColumns } from "./migrations.js";
import { extendPlan, TIER_NAME, paidTier } from "./plans.js";
import { loginThrottled, loginFailed } from "./auth.js";

db.exec(`
CREATE TABLE IF NOT EXISTS promos(
  code TEXT PRIMARY KEY,
  kind TEXT NOT NULL,              -- days | discount
  tier TEXT NOT NULL DEFAULT '',   -- pro | ultima | max (для days)
  days INTEGER NOT NULL DEFAULT 0,
  percent INTEGER NOT NULL DEFAULT 0,
  plans TEXT NOT NULL DEFAULT '',  -- для discount: month,year,umonth,uyear; пусто — все
  max_uses INTEGER NOT NULL DEFAULT 1,
  used INTEGER NOT NULL DEFAULT 0,
  until INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  batch TEXT NOT NULL DEFAULT '',
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  created_by TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS promo_uses(
  code TEXT NOT NULL REFERENCES promos(code) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  payment_id TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(code, user_id)
);
-- v153: группы кодов. id = promos.batch; старые пачки без строки тоже считаются группами
CREATE TABLE IF NOT EXISTS promo_groups(
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  survey_id TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  created_by TEXT NOT NULL DEFAULT ''
);
`);
ensureColumns(db, "payments", ["promo", "full_amount"]); // v154: PRAGMA вместо try/catch (реестр — migrations.js)

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
export const PLAN_KEYS = ["month", "year", "umonth", "uyear", "mmonth", "myear"];
const PLAN_RU = { month: "Pro на месяц", year: "Pro на год", umonth: "Ультима на месяц", uyear: "Ультима на год", mmonth: "Максимум на месяц", myear: "Максимум на год" };
/** Код: латиница, цифры и дефис, без различия регистра */
export const normCode = (s) => String(s || "").trim().toUpperCase().replace(/\s+/g, "").replace(/[^A-Z0-9-]/g, "").slice(0, 32);
const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // без похожих символов (0/O, 1/I)
const randCode = (prefix = "") => { let s = ""; for (let i = 0; i < 8; i++) s += ALPH[crypto.randomInt(0, ALPH.length)]; return (prefix ? prefix + "-" : "") + s.slice(0, 4) + "-" + s.slice(4); };
const row = (code) => db.prepare("SELECT * FROM promos WHERE code=?").get(code);

/** Описание кода человеческим языком */
export function describe(p) {
  if (p.kind === "days") return `${TIER_NAME[p.tier] || "Pro"} на ${p.days} ${pl(p.days, "день", "дня", "дней")}`;
  const plans = p.plans ? p.plans.split(",").filter(Boolean) : [];
  return `скидка ${p.percent}%` + (plans.length && plans.length < PLAN_KEYS.length ? " на " + plans.map((k) => PLAN_RU[k]).join(", ") : " на любую подписку");
}
const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
const pub = (p) => ({ code: p.code, kind: p.kind, tier: p.tier, days: p.days, percent: p.percent, plans: p.plans ? p.plans.split(",").filter(Boolean) : [], until: p.until, text: describe(p) });

/** Проверить код для пользователя (без активации). Ошибки — понятным текстом. */
function check(u, codeStr, ipKey) {
  const code = normCode(codeStr);
  if (loginThrottled("promo:" + u.id, 8) || loginThrottled("promoip:" + ipKey, 20)) throw Err(429, "rate_limited", "Слишком много попыток ввода промокода. Подождите 15 минут.");
  const fail = (msg) => { loginFailed("promo:" + u.id); loginFailed("promoip:" + ipKey); return Err(400, "bad_promo", msg); };
  if (code.length < 3) throw fail("Введите промокод");
  const p = row(code);
  if (!p) throw fail("Такого промокода нет. Проверьте, нет ли опечатки.");
  if (p.disabled) throw fail("Этот промокод отключён");
  if (db.prepare("SELECT 1 FROM promo_uses WHERE code=? AND user_id=?").get(p.code, u.id)) throw Err(409, "used", "Вы уже активировали этот промокод");
  if (p.until && p.until < now()) throw fail("Срок действия промокода закончился");
  if (p.max_uses && p.used >= p.max_uses) throw fail("Промокод уже использован максимальное число раз");
  return p;
}

/** Активация: days — дни добавляются сразу; discount — возвращаем описание, скидка применится при оплате */
export function redeem(u, codeStr, ipKey) {
  const p0 = check(u, codeStr, ipKey);
  if (p0.kind === "discount") return { ok: true, promo: pub(p0), applied: false, message: `Промокод принят: ${describe(p0)}. Скидка применится при оплате.` };
  return tx(() => {
    const p = row(p0.code); // внутри транзакции — проверяем лимит ещё раз, чтобы две активации одновременно не превысили его
    if (p.max_uses && p.used >= p.max_uses) throw Err(400, "bad_promo", "Промокод уже использован максимальное число раз");
    if (db.prepare("SELECT 1 FROM promo_uses WHERE code=? AND user_id=?").get(p.code, u.id)) throw Err(409, "used", "Вы уже активировали этот промокод");
    db.prepare("INSERT INTO promo_uses(code,user_id,at) VALUES(?,?,?)").run(p.code, u.id, now());
    db.prepare("UPDATE promos SET used=used+1 WHERE code=?").run(p.code);
    const until = extendPlan(u.id, p.days, paidTier(p.tier));
    return { ok: true, promo: pub(p), applied: true, until, message: `Промокод активирован: ${describe(p)}.` };
  });
}

/** Скидка для оплаты тарифа planKey: возвращает { percent, code } или бросает понятную ошибку */
export function discountFor(u, codeStr, planKey, ipKey) {
  const p = check(u, codeStr, ipKey);
  if (p.kind !== "discount") throw Err(400, "not_discount", "Это промокод на подписку — активируйте его кнопкой «Активировать», оплачивать ничего не нужно.");
  const plans = p.plans ? p.plans.split(",").filter(Boolean) : [];
  if (plans.length && !plans.includes(planKey)) throw Err(400, "bad_plan", `Промокод действует только на: ${plans.map((k) => PLAN_RU[k]).join(", ")}`);
  return { percent: p.percent, code: p.code };
}
/** Платёж со скидкой прошёл — отмечаем использование (вызывается внутри транзакции applyPayment) */
export function markDiscountUsed(code, userId, paymentId) {
  if (!code) return;
  const r = db.prepare("INSERT OR IGNORE INTO promo_uses(code,user_id,at,payment_id) VALUES(?,?,?,?)").run(code, userId, now(), paymentId);
  if (r.changes) db.prepare("UPDATE promos SET used=used+1 WHERE code=?").run(code);
}

// ---------- администрирование ----------
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(+v || 0)));
export function adminList() {
  const rows = db.prepare("SELECT * FROM promos ORDER BY created_at DESC LIMIT 2000").all();
  // v153: groups — все группы (в т.ч. старые пачки), surveyTitle — из таблицы surveys, если она есть
  const titles = surveyTitles();
  const groups = groupList().map((g) => ({ ...g, surveyTitle: g.surveyId ? titles.get(g.surveyId) || "" : "" }));
  return { promos: rows.map((p) => ({ ...pub(p), maxUses: p.max_uses, used: p.used, note: p.note, batch: p.batch, disabled: !!p.disabled, createdAt: p.created_at, expired: !!(p.until && p.until < now()) })), groups };
}
export function adminUses(code) {
  return { uses: db.prepare("SELECT pu.at, pu.payment_id paymentId, u.id uid, u.email FROM promo_uses pu LEFT JOIN users u ON u.id=pu.user_id WHERE pu.code=? ORDER BY pu.at DESC LIMIT 500").all(normCode(code)) };
}
/**
 * Создать код(ы). b: { kind: days|discount, tier, days, percent, plans[], maxUses, untilDate: YYYY-MM-DD (или until — мс/дата), note,
 *   code (свой текст кода) | count (сколько случайных кодов, до 200), prefix,
 *   name (v153: название группы; при count>=2 группа создаётся автоматически) }
 * Ответ: { ok, codes, text, batch } — batch пуст у одиночного кода.
 */
export function adminCreate(adm, b) { return create(adm, b, false, ""); }
function create(adm, b, forceGroup, surveyId) {
  const kind = b.kind === "discount" ? "discount" : "days";
  const tier = paidTier(b.tier);
  const days = kind === "days" ? int(b.days, 1, 3660) : 0;
  const percent = kind === "discount" ? int(b.percent, 1, 99) : 0;
  if (kind === "days" && !days) throw Err(400, "bad", "Укажите число дней");
  if (kind === "discount" && !percent) throw Err(400, "bad", "Скидка — от 1 до 99%");
  const plans = kind === "discount" ? [...new Set((Array.isArray(b.plans) ? b.plans : []).filter((k) => PLAN_KEYS.includes(k)))] : [];
  const maxUses = int(b.maxUses, 0, 1e6);
  const ud = b.untilDate || b.until; // v153: until — мс или «ГГГГ-ММ-ДД»
  const until = typeof ud === "number" && ud > 0 ? Math.floor(ud) : /^\d{4}-\d{2}-\d{2}$/.test(String(ud || "")) ? Date.parse(ud + "T23:59:59+03:00") : 0;
  if (until && until < now()) throw Err(400, "bad", "Дата окончания уже прошла");
  const note = String(b.note || "").trim().slice(0, 200);
  const count = int(b.count, 1, 200), own = normCode(b.code), prefix = normCode(b.prefix).replace(/-/g, "").slice(0, 10);
  if (own && own.length < 4) throw Err(400, "bad", "Код — от 4 символов: латинские буквы, цифры, дефис");
  if (own && row(own)) throw Err(409, "exists", "Такой код уже есть");
  const grouped = !own && (forceGroup || count > 1);
  const batch = grouped ? newBatch() : "";
  const name = grouped ? String(b.name || "").trim().slice(0, 100) || note || `Группа от ${ddmm()}` : "";
  const ins = db.prepare("INSERT INTO promos(code,kind,tier,days,percent,plans,max_uses,until,note,batch,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)");
  const made = tx(() => { const out = [];
    const n = own ? 1 : count;
    if (batch) db.prepare("INSERT INTO promo_groups(id,name,survey_id,created_at,created_by) VALUES(?,?,?,?,?)").run(batch, name, surveyId || "", now(), adm.email || "");
    for (let i = 0; i < n; i++) { let c = own; for (let t = 0; !c && t < 20; t++) { const x = randCode(prefix); if (!row(x)) c = x; } if (!c) throw Err(500, "server_error", "Не удалось придумать код");
      ins.run(c, kind, kind === "days" ? tier : "", days, percent, plans.join(","), maxUses, until, note, batch, now(), adm.email); out.push(c); }
    return out; });
  db.prepare("INSERT INTO admin_log(ts,admin,action,target,details) VALUES(?,?,?,?,?)").run(now(), adm.email, "promo-create", made.length === 1 ? made[0] : `${made.length} кодов`, JSON.stringify({ kind, tier, days, percent, plans, maxUses, until, note, ...(batch ? { batch, name } : {}) }));
  return { ok: true, codes: made, text: describe({ kind, tier, days, percent, plans: plans.join(",") }), batch };
}
export function adminToggle(adm, code, disabled) {
  const c = normCode(code); if (!row(c)) throw Err(404, "not_found", "Код не найден");
  db.prepare("UPDATE promos SET disabled=? WHERE code=?").run(disabled ? 1 : 0, c);
  db.prepare("INSERT INTO admin_log(ts,admin,action,target,details) VALUES(?,?,?,?,?)").run(now(), adm.email, disabled ? "promo-off" : "promo-on", c, "");
  return { ok: true };
}
export function adminDelete(adm, code) {
  const c = normCode(code); const p = row(c); if (!p) throw Err(404, "not_found", "Код не найден");
  if (p.used) throw Err(409, "used", "Код уже использовали — его можно только отключить (история активаций сохраняется)");
  db.prepare("DELETE FROM promos WHERE code=?").run(c);
  db.prepare("INSERT INTO admin_log(ts,admin,action,target,details) VALUES(?,?,?,?,?)").run(now(), adm.email, "promo-delete", c, "");
  return { ok: true };
}

// ---------- v153: группы кодов ----------
const MSK = 3 * 3600e3;
const ddmm = (ts = now(), year = false) => { const d = new Date(ts + MSK), p2 = (n) => String(n).padStart(2, "0"); return `${p2(d.getUTCDate())}.${p2(d.getUTCMonth() + 1)}${year ? "." + d.getUTCFullYear() : ""}`; };
const newBatch = () => { for (;;) { const b = crypto.randomBytes(4).toString("hex"); if (!db.prepare("SELECT 1 FROM promo_groups WHERE id=?").get(b) && !db.prepare("SELECT 1 FROM promos WHERE batch=? LIMIT 1").get(b)) return b; } };
const grow = (id) => db.prepare("SELECT * FROM promo_groups WHERE id=?").get(id);
const alog = (adm, action, target, details) => db.prepare("INSERT INTO admin_log(ts,admin,action,target,details) VALUES(?,?,?,?,?)").run(now(), adm.email || "", action, target || "", details ? JSON.stringify(details) : "");
/** Названия опросов (таблица surveys создаёт survey.js; модули независимы — без неё просто пусто) */
function surveyTitles() { try { return new Map(db.prepare("SELECT id, title FROM surveys").all().map((r) => [r.id, r.title])); } catch { return new Map(); } }

/** Собрать groupInfo из строк-кодов группы (упорядочены по created_at, code) и строки promo_groups (или undefined) */
function buildInfo(id, codes, g) {
  const t = now(), f = codes[0];
  let activated = 0, free = 0, disabled = 0, expired = 0, uses = 0;
  for (const p of codes) {
    const exp = !!(p.until && p.until < t);
    if (p.used > 0) activated++;
    if (p.disabled) disabled++;
    if (exp) expired++;
    uses += p.used;
    if (!p.disabled && !exp && (!p.max_uses || p.used < p.max_uses)) free++;
  }
  const createdAt = g ? g.created_at : f ? f.created_at : 0;
  return {
    id, name: g ? g.name : (f && f.note) || `Группа от ${ddmm(createdAt, true)}`, surveyId: g ? g.survey_id : "",
    count: codes.length, activated, free, disabled, expired, uses, createdAt, createdBy: g ? g.created_by : f ? f.created_by : "",
    kind: f ? f.kind : "", tier: f ? f.tier : "", days: f ? f.days : 0, percent: f ? f.percent : 0, text: f ? describe(f) : "",
  };
}
const codesOf = (batch) => db.prepare("SELECT * FROM promos WHERE batch=? ORDER BY created_at, code").all(batch);
/** Сведения о группе или null (нет ни строки в promo_groups, ни кодов с таким batch) */
export function groupInfo(batch) {
  const id = String(batch || ""); if (!id) return null;
  const codes = codesOf(id), g = grow(id);
  if (!g && !codes.length) return null;
  return buildInfo(id, codes, g);
}
/** Все группы, новые первыми (включая старые пачки без строки в promo_groups) */
export function groupList() {
  const by = new Map();
  for (const p of db.prepare("SELECT * FROM promos WHERE batch<>'' ORDER BY created_at, code").all()) { if (!by.has(p.batch)) by.set(p.batch, []); by.get(p.batch).push(p); }
  const rows = new Map(db.prepare("SELECT * FROM promo_groups").all().map((g) => [g.id, g]));
  const out = [];
  for (const [id, codes] of by) out.push(buildInfo(id, codes, rows.get(id)));
  for (const [id, g] of rows) if (!by.has(id)) out.push(buildInfo(id, [], g));
  return out.sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1));
}
/** Коды группы: [{code,used,maxUses,disabled,expired,until,note}] */
export function groupCodes(batch) {
  const t = now();
  return codesOf(String(batch || "")).map((p) => ({ code: p.code, used: p.used, maxUses: p.max_uses, disabled: !!p.disabled, expired: !!(p.until && p.until < t), until: p.until, note: p.note }));
}
/**
 * Создать группу кодов (всегда со строкой в promo_groups и с batch, даже при count=1).
 * o: { name, surveyId, kind:'days', tier, days, count 1..200, prefix, maxUses=1, until (мс или «ГГГГ-ММ-ДД»), note } → { batch, codes, group }
 */
export function createGroup(adm, o = {}) {
  const r = create(adm, { kind: "days", tier: o.tier, days: o.days, count: o.count, prefix: o.prefix, maxUses: o.maxUses === undefined || o.maxUses === null ? 1 : o.maxUses, until: o.until, note: o.note, name: o.name }, true, String(o.surveyId || ""));
  return { batch: r.batch, codes: r.codes, group: groupInfo(r.batch) };
}
/** Группа опроса «Опрос: <название>» (создаёт без кодов, если у опроса ещё нет привязанной группы) → batch */
export function ensureSurveyGroup(surveyId, title, adm) {
  const sid = String(surveyId || ""); if (!sid) throw Err(400, "bad", "Не указан опрос");
  const g = db.prepare("SELECT id FROM promo_groups WHERE survey_id=? ORDER BY created_at, id LIMIT 1").get(sid);
  if (g) return g.id;
  const id = newBatch();
  db.prepare("INSERT INTO promo_groups(id,name,survey_id,created_at,created_by) VALUES(?,?,?,?,?)").run(id, `Опрос: ${String(title || "").trim().slice(0, 90) || sid}`, sid, now(), (adm && adm.email) || "");
  return id;
}
/** Присвоить batch кодам, у которых он пуст (существующие коды из списков). → сколько кодов принято */
export function adoptCodes(codes, batch) {
  const id = String(batch || ""); if (!id) return 0;
  const upd = db.prepare("UPDATE promos SET batch=? WHERE code=? AND batch=''");
  let n = 0;
  tx(() => { for (const c of [...new Set((Array.isArray(codes) ? codes : []).map(normCode))]) if (c) n += upd.run(id, c).changes; });
  return n;
}
/** Строка promo_groups для группы (старой пачке создаём её «по месту») */
function ensureRow(id, adm) {
  let g = grow(id); if (g) return g;
  const info = groupInfo(id); if (!info) throw Err(404, "not_found", "Группа не найдена");
  db.prepare("INSERT INTO promo_groups(id,name,survey_id,created_at,created_by) VALUES(?,?,?,?,?)").run(id, info.name, "", info.createdAt, info.createdBy || (adm && adm.email) || "");
  return grow(id);
}
/** Привязать группу к опросу (surveyId '' — отвязать) */
export function setGroupSurvey(batch, surveyId) {
  const id = String(batch || ""); ensureRow(id);
  db.prepare("UPDATE promo_groups SET survey_id=? WHERE id=?").run(String(surveyId || ""), id);
  return groupInfo(id);
}
/** Действие над группой: rename | disable | enable | delete (удаляет только неиспользованные коды) */
export function groupAction(adm, id0, action, name) {
  const id = String(id0 || "");
  if (!groupInfo(id)) throw Err(404, "not_found", "Группа не найдена");
  const g = ensureRow(id, adm);
  if (action === "rename") {
    const nm = String(name || "").trim().slice(0, 100); if (!nm) throw Err(400, "bad", "Введите название группы");
    db.prepare("UPDATE promo_groups SET name=? WHERE id=?").run(nm, id);
    alog(adm, "promo-group-rename", id, { from: g.name, to: nm });
    return { ok: true };
  }
  if (action === "disable" || action === "enable") {
    const off = action === "disable", n = db.prepare("UPDATE promos SET disabled=? WHERE batch=? AND disabled=?").run(off ? 1 : 0, id, off ? 0 : 1).changes;
    alog(adm, off ? "promo-group-off" : "promo-group-on", id, { name: g.name, changed: n });
    return { ok: true, changed: n };
  }
  if (action === "delete") {
    if (g.survey_id) throw Err(409, "linked", "Сначала отвяжите от опроса");
    // выданные за опрос коды (state='issued') не трогаем, даже если ещё не активированы
    let issued = new Set(); try { issued = new Set(db.prepare("SELECT code FROM survey_codes WHERE state='issued'").all().map((r) => r.code)); } catch { /* таблицы опросов может не быть */ }
    const all = db.prepare("SELECT code FROM promos WHERE batch=? AND used=0").all(id).map((r) => r.code), free = all.filter((c) => !issued.has(c));
    const kept = db.prepare("SELECT COUNT(*) n FROM promos WHERE batch=?").get(id).n - free.length;
    tx(() => {
      for (const c of free) {
        try { db.prepare("DELETE FROM survey_codes WHERE code=?").run(c); } catch { /* пул опросов */ }
        db.prepare("DELETE FROM promos WHERE code=? AND used=0").run(c);
      }
      if (!kept) db.prepare("DELETE FROM promo_groups WHERE id=?").run(id);
    });
    alog(adm, "promo-group-delete", id, { name: g.name, deleted: free.length, kept });
    return { ok: true, deleted: free.length, kept };
  }
  throw Err(400, "bad_action", "Неизвестное действие");
}
