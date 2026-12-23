import { db, now, month } from "./db.js";
import { config } from "./config.js";

// v98: порядок тарифов — Старт → Pro → Максимум → Ультима (верхний)
export const TIER_NAME = { free: "Старт", pro: "Pro", max: "Максимум", ultima: "Ультима" };
export const TIER_ORDER = ["free", "pro", "max", "ultima"];
/** Платный тариф из строки (pro | ultima | max), всё прочее — pro */
export const paidTier = (t) => (t === "ultima" || t === "max" ? t : "pro");
/** Платный тариф действует (Pro, Ultima или Максимум) */
/** Администратор (почта в ADMIN_EMAIL) — безлимит на всё */
// почта из ADMIN_EMAIL И подтверждённая (кодом из письма, ссылкой восстановления пароля или командой cli verify) —
// иначе при отключённой почте кто-то мог бы зарегистрировать адрес администратора раньше владельца
export const isAdmin = (u) => !!u && u.email_verified === 1 && String(config.adminEmail || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean).includes(String(u.email || "").toLowerCase());
export const isPro = (u) => isAdmin(u) || (u.plan_until || 0) > now();
/** Текущий тариф: free | pro | ultima | max */
export const tierOf = (u) => (isAdmin(u) ? "ultima" : isPro(u) ? paidTier(u.tier) : "free");
/** v78: платная нейросеть — только «Максимум» (и администратор). Проверяется в коде, а не только лимитами в настройках */
export const aiAllowed = (u) => { const t = tierOf(u); return t === "max" || t === "ultima"; }; // v98: сильная нейросеть — «Максимум» и «Ультима»
const UNL = 1e9;
export const limitsFor = (u) => (isAdmin(u) ? { ...config.limits.ultima, students: UNL, lessons: UNL, tasks: UNL, aux: UNL, photos: UNL, search: UNL, solve: UNL } : config.limits[tierOf(u)]);
/** Цена 31 дня тарифа — для пересчёта остатка при смене тарифа */
const dayPrice = (tier) => (tier === "max" ? config.priceMaxMonth : tier === "ultima" ? config.priceUltimaMonth : config.priceMonth) / 31;
/** Ближайший тариф выше текущего, где лимита kind больше: для подсказки «на тарифе … — N в месяц» */
export function upTier(u, kind) {
  const cur = TIER_ORDER.indexOf(tierOf(u)), have = limitsFor(u)[kind] || 0;
  for (const t of TIER_ORDER.slice(cur + 1)) if ((config.limits[t][kind] || 0) > have) return t;
  return null;
}

export function usageOf(userId, m = month()) {
  const rows = db.prepare("SELECT kind,n FROM usage WHERE user_id=? AND month=?").all(userId, m);
  const u = { lessons: 0, tasks: 0, aux: 0, photos: 0, search: 0, solve: 0 };
  for (const r of rows) u[r.kind] = r.n;
  return u;
}
export function addUsage(userId, kind, n) {
  if (!n) return;
  db.prepare(`INSERT INTO usage(user_id,month,kind,n) VALUES(?,?,?,?)
    ON CONFLICT(user_id,month,kind) DO UPDATE SET n=n+excluded.n`).run(userId, month(), kind, n);
}
// ---------- v98: «генерации» сильной нейросети — лимит в день и в месяц (решение/аналоги = 1, урок = 3) ----------
db.exec("CREATE TABLE IF NOT EXISTS gen_usage(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day))");
const mskDay = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
export function genQuota(u) {
  const t = tierOf(u), d = mskDay(), unl = isAdmin(u);
  const day = (db.prepare("SELECT n FROM gen_usage WHERE user_id=? AND day=?").get(u.id, d) || { n: 0 }).n;
  const mon = db.prepare("SELECT COALESCE(SUM(n),0) s FROM gen_usage WHERE user_id=? AND day LIKE ?").get(u.id, d.slice(0, 7) + "%").s;
  return { day, month: mon, dayLimit: unl ? 1e6 : config.genPerDay[t] || 0, monthLimit: unl ? 1e6 : config.genPerMonth[t] || 0 };
}
/** сколько генераций можно потратить прямо сейчас; бросает понятную ошибку, если нельзя */
export function genCheck(u, units = 1) {
  const q = genQuota(u), E = (code, m) => Object.assign(new Error(m), { status: 402, code });
  if (!q.dayLimit) throw E("plan_required", "Решение своих задач нейросетью — в тарифах «Максимум» и «Ультима».");
  if (q.day + units > q.dayLimit) throw E("quota_exceeded", `Генерации нейросети на сегодня закончились (${q.day} из ${q.dayLimit}${units > 1 ? `, урок стоит ${units}` : ""}). Завтра лимит обновится.${tierOf(u) === "max" ? " В «Ультиме» — 10 в день." : ""}`);
  if (q.month + units > q.monthLimit) throw E("quota_exceeded", `Генерации нейросети в этом месяце закончились (${q.month} из ${q.monthLimit}). Лимит обновится 1-го числа.`);
  return q;
}
export function genAdd(userId, units = 1) { if (units > 0) db.prepare("INSERT INTO gen_usage(user_id,day,n) VALUES(?,?,?) ON CONFLICT(user_id,day) DO UPDATE SET n=n+excluded.n").run(userId, mskDay(), units); }

export function storageUsed(userId) {
  return db.prepare("SELECT COALESCE(SUM(size),0) AS s FROM files WHERE user_id=?").get(userId).s;
}

export function planInfo(u) {
  const L = limitsFor(u), U = usageOf(u.id), tier = tierOf(u);
  return {
    plan: isPro(u) ? "pro" : "free", // pro — любой платный тариф (Pro, Ultima или Максимум)
    tier, tierName: TIER_NAME[tier],
    planUntil: u.plan_until || 0,
    trialAvailable: !u.trial_used && config.trialDays > 0,
    limits: L,
    usage: U,
    storageUsedMb: Math.round(storageUsed(u.id) / 1e5) / 10,
    unlimited: isAdmin(u),
    gen: genQuota(u), // v98: генерации сильной нейросети — в день и в месяц
  };
}

/**
 * Продлевает платный тариф. Тот же тариф — дни добавляются к сроку.
 * Другой тариф — оставшиеся дни пересчитываются по цене (Pro → Ultima: дней станет меньше, Ultima → Pro: больше).
 */
export function extendPlan(userId, days, tier = "pro") {
  const u = db.prepare("SELECT plan_until, tier FROM users WHERE id=?").get(userId);
  const t = now(), left = Math.max(0, (u?.plan_until || 0) - t), cur = paidTier(u?.tier);
  const carry = left && cur !== tier ? (left * dayPrice(cur)) / dayPrice(tier) : left;
  const until = Math.round(t + carry + days * 864e5);
  db.prepare("UPDATE users SET plan_until=?, tier=? WHERE id=?").run(until, tier, userId);
  return until;
}
/** Совместимость: продлить текущий платный тариф (или Pro) */
export function extendPro(userId, days) {
  const u = db.prepare("SELECT plan_until, tier FROM users WHERE id=?").get(userId);
  return extendPlan(userId, days, (u?.plan_until || 0) > now() ? paidTier(u?.tier) : "pro");
}

export function tx(fn) {
  db.exec("BEGIN IMMEDIATE");
  try { const r = fn(); db.exec("COMMIT"); return r; }
  catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; }
}
