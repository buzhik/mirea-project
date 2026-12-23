import crypto from "node:crypto";
import { db, now, tx } from "./db.js";
import { ensureColumn } from "./migrations.js";
import { config } from "./config.js";
import { newId, emailKey } from "./auth.js";
import { extendPlan, extendPro } from "./plans.js";
import { discountFor, markDiscountUsed } from "./promo.js";

export const PLANS = {
  month: { tier: "pro", days: 31, title: "Scorly Pro — 1 месяц", price: () => config.priceMonth },
  year: { tier: "pro", days: 366, title: "Scorly Pro — 12 месяцев", price: () => config.priceYear },
  umonth: { tier: "ultima", days: 31, title: "Scorly Ультима — 1 месяц", price: () => config.priceUltimaMonth },
  uyear: { tier: "ultima", days: 366, title: "Scorly Ультима — 12 месяцев", price: () => config.priceUltimaYear },
  mmonth: { tier: "max", days: 31, title: "Scorly Максимум — 1 месяц", price: () => config.priceMaxMonth },
  myear: { tier: "max", days: 366, title: "Scorly Максимум — 12 месяцев", price: () => config.priceMaxYear },
};

const YK = "https://api.yookassa.ru/v3";
const ykAuth = () => "Basic " + Buffer.from(`${config.yookassa.shopId}:${config.yookassa.secretKey}`).toString("base64");
const ykReady = () => !!(config.yookassa.shopId && config.yookassa.secretKey);
// демо-оплата (Pro без денег) — только для разработки: на боевом адресе https:// она не работает никогда
// v95: демо-оплата (Pro без денег, для разработки) работает ТОЛЬКО на локальном адресе — на любом настоящем домене выключена, даже по http
export const localUrl = (u) => { try { const h = new URL(u).hostname; return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".localhost") || h.endsWith(".test"); } catch { return false; } };
const demoOn = () => config.demoBilling && !ykReady() && !rkReady() && localUrl(config.publicUrl);
export const billingEnabled = () => rkReady() || ykReady() || demoOn();

// ---------- v96: Робокасса ----------
// Ссылка на оплату подписывается паролем №1; уведомление об оплате (Result URL) — паролем №2, его знаем только мы и Робокасса.
// Номер счёта InvId — целое число (колонка inv); наш id платежа передаётся в Shp_pid и тоже входит в подпись.
const RK = "https://auth.robokassa.ru/Merchant";
const rk = () => config.robokassa;
export const rkReady = () => !!(rk().login && rk().pass1 && rk().pass2);
ensureColumn(db, "payments", "inv"); // v154: PRAGMA вместо try/catch (реестр — migrations.js)
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS payments_inv ON payments(inv) WHERE inv IS NOT NULL");
const HASHES = new Set(["md5", "sha1", "sha256", "sha384", "sha512", "ripemd160"]);
export const rkHash = (s) => crypto.createHash(HASHES.has(rk().hash) ? rk().hash : "md5").update(s, "utf8").digest("hex").toUpperCase();
const safeEq = (a, b) => { const x = Buffer.from(String(a).toUpperCase()), y = Buffer.from(String(b).toUpperCase()); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sum2 = (n) => Number(n).toFixed(2);
function rkCheckout(user, planKey, id, amount, title, disc, full) {
  const inv = tx(() => { const n = (db.prepare("SELECT MAX(inv) m FROM payments").get().m || 100000) + 1;
    db.prepare("INSERT INTO payments(id,user_id,provider_id,plan,amount,status,created_at,promo,full_amount,inv) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id, user.id, "rk_" + n, planKey, amount, "pending", now(), disc ? disc.code : "", full, n); return n; });
  const out = sum2(amount), C = rk();
  let receipt = "";
  if (C.receipt) receipt = encodeURIComponent(JSON.stringify({ ...(C.sno ? { sno: C.sno } : {}), items: [{ name: title.slice(0, 128), quantity: 1, sum: amount, payment_method: "full_payment", payment_object: "service", tax: C.tax }] }));
  const sig = rkHash([C.login, out, inv, ...(receipt ? [receipt] : []), C.pass1, "Shp_pid=" + id].join(":"));
  const q = new URLSearchParams({ MerchantLogin: C.login, OutSum: out, InvId: String(inv), Description: title.slice(0, 100), SignatureValue: sig, Culture: "ru", Encoding: "utf-8", Email: user.email, Shp_pid: id });
  if (receipt) q.set("Receipt", receipt);
  if (C.test) q.set("IsTest", "1");
  return { url: `${RK}/Index.aspx?${q}` };
}
/** Уведомление Робокассы (Result URL). Возвращает текст ответа: "OK<InvId>" — платёж принят. */
export function handleRobokassa(params) {
  if (!rkReady()) return { ok: false, text: "not configured" };
  const get = (k) => String(params[k] ?? params[k.toLowerCase()] ?? "");
  const out = get("OutSum"), inv = get("InvId"), sig = get("SignatureValue"), pid = get("Shp_pid");
  if (!/^\d{1,12}$/.test(inv) || !/^\d+(\.\d{1,6})?$/.test(out) || !/^[\w-]{4,40}$/.test(pid) || !sig) return { ok: false, text: "bad request" };
  if (!safeEq(sig, rkHash(`${out}:${inv}:${rk().pass2}:Shp_pid=${pid}`))) return { ok: false, text: "bad sign" };
  const p = db.prepare("SELECT * FROM payments WHERE inv=?").get(+inv);
  // счёт должен быть нашим, с тем же id и той же суммой
  if (!p || p.id !== pid || Math.abs(Number(out) - p.amount) > 0.001) return { ok: false, text: "bad invoice" };
  applyPayment(p.provider_id, "succeeded");
  return { ok: true, text: "OK" + inv };
}
/** Статус счёта у Робокассы (если уведомление ещё не дошло): XML-интерфейс OpStateExt */
async function rkState(p) {
  const C = rk(); const q = new URLSearchParams({ MerchantLogin: C.login, InvoiceID: String(p.inv), Signature: rkHash(`${C.login}:${p.inv}:${C.pass2}`) });
  const r = await fetch(`${RK}/WebService/Service.asmx/OpStateExt?${q}`).catch(() => null); if (!r || !r.ok) return p.status;
  const x = await r.text(); const code = +((x.match(/<State>\s*<Code>(\d+)<\/Code>/) || [])[1] || -1), outSum = (x.match(/<OutSum>([\d.]+)<\/OutSum>/) || [])[1];
  if (code === 100 && outSum && Math.abs(Number(outSum) - p.amount) < 0.001) { applyPayment(p.provider_id, "succeeded"); return "succeeded"; }
  if (code === 10 || code === 60) { applyPayment(p.provider_id, "canceled"); return "canceled"; }
  return p.status;
}

/** Создаёт платёж и возвращает ссылку на оплату. */
export async function createCheckout(user, planKey, promo = "", ipKey = "") {
  const plan = Object.hasOwn(PLANS, String(planKey)) ? PLANS[planKey] : null; // v135: «constructor» и т. п. — не тариф (было 500)
  if (!plan) throw Object.assign(new Error("Неизвестный тариф"), { status: 400 });
  // промокод со скидкой: проверяем и пересчитываем сумму (использование засчитается, когда платёж пройдёт)
  const disc = promo ? discountFor(user, promo, planKey, ipKey) : null;
  const full = plan.price(), id = newId(12), amount = disc ? Math.max(1, Math.round((full * (100 - disc.percent)) / 100)) : full;
  const title = disc ? `${plan.title} (промокод ${disc.code}, скидка ${disc.percent}%)` : plan.title;

  if (demoOn()) {
    db.prepare("INSERT INTO payments(id,user_id,provider_id,plan,amount,status,created_at,promo,full_amount) VALUES(?,?,?,?,?,?,?,?,?)")
      .run(id, user.id, "demo_" + id, planKey, amount, "pending", now(), disc ? disc.code : "", full);
    applyPayment("demo_" + id, "succeeded");
    return { url: `${config.publicUrl}/billing.html?paid=${id}`, demo: true };
  }
  if (!billingEnabled()) throw Object.assign(new Error("Оплата ещё не настроена на сервере"), { status: 503 });
  if (rkReady()) return rkCheckout(user, planKey, id, amount, title, disc, full);

  const body = {
    amount: { value: amount.toFixed(2), currency: "RUB" },
    capture: true,
    confirmation: { type: "redirect", return_url: `${config.publicUrl}/billing.html?paid=${id}` },
    description: title.slice(0, 128),
    metadata: { payment_id: id, user_id: user.id, plan: planKey },
  };
  if (config.yookassa.receipt) {
    body.receipt = {
      customer: { email: user.email },
      items: [{ description: title.slice(0, 128), quantity: "1.00", amount: body.amount, vat_code: config.yookassa.vatCode, payment_mode: "full_payment", payment_subject: "service" }],
    };
  }
  const r = await fetch(`${YK}/payments`, {
    method: "POST",
    headers: { Authorization: ykAuth(), "Idempotence-Key": id, "content-type": "application/json" }, // v95: ключ = наш id платежа — повтор запроса не создаст второй платёж в ЮKassa
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw Object.assign(new Error("ЮKassa не создала платёж: " + (j.description || r.status)), { status: 502 });
  db.prepare("INSERT INTO payments(id,user_id,provider_id,plan,amount,status,created_at,promo,full_amount) VALUES(?,?,?,?,?,?,?,?,?)")
    .run(id, user.id, j.id, planKey, amount, j.status || "pending", now(), disc ? disc.code : "", full);
  return { url: j.confirmation?.confirmation_url };
}

/** Применяет статус платежа. Повторный вызов безопасен. */
export function applyPayment(providerId, status) {
  return tx(() => {
    const p = db.prepare("SELECT * FROM payments WHERE provider_id=?").get(providerId);
    if (!p) return null;
    db.prepare("UPDATE payments SET status=? WHERE id=?").run(status, p.id);
    if (status === "succeeded" && !p.applied_at) {
      const pl = PLANS[p.plan] || PLANS.month; const until = extendPlan(p.user_id, pl.days, pl.tier);
      db.prepare("UPDATE payments SET applied_at=? WHERE id=?").run(now(), p.id);
      if (p.promo) markDiscountUsed(p.promo, p.user_id, p.id);
      return { applied: true, until };
    }
    return { applied: false };
  });
}

/** Уведомление ЮKassa. Статус перепроверяем запросом к API — телу уведомления не доверяем. */
export async function handleWebhook(body) {
  const id = body?.object?.id;
  if (!ykReady() || !id || !/^[\w-]{10,64}$/.test(id)) return { ok: false };
  const r = await fetch(`${YK}/payments/${id}`, { headers: { Authorization: ykAuth() } });
  if (!r.ok) return { ok: false };
  const j = await r.json();
  if (!["succeeded", "canceled", "waiting_for_capture", "pending"].includes(j.status)) return { ok: false };
  const p = db.prepare("SELECT * FROM payments WHERE provider_id=?").get(j.id);
  // сумма и валюта должны совпадать с выставленным счётом
  if (!p || (j.status === "succeeded" && (j.amount?.currency !== "RUB" || Math.abs(Number(j.amount?.value) - p.amount) > 0.001 || j.paid === false))) return { ok: false };
  applyPayment(j.id, j.status);
  return { ok: true };
}

/** Проверка платежа по возвращению пользователя (на случай, если уведомление ещё не пришло). */
export async function refreshPayment(userId, localId) {
  const p = db.prepare("SELECT * FROM payments WHERE id=? AND user_id=?").get(localId, userId);
  if (!p) return null;
  if (p.status === "succeeded" || p.provider_id.startsWith("demo_")) return p.status;
  if (p.provider_id.startsWith("rk_")) return rkReady() ? rkState(p) : p.status;
  if (!ykReady()) return p.status;
  const r = await fetch(`${YK}/payments/${p.provider_id}`, { headers: { Authorization: ykAuth() } }).catch(() => null);
  if (r && r.ok) { const j = await r.json(); if (j.id !== p.provider_id) return p.status;
    if (j.status === "succeeded" && (j.amount?.currency !== "RUB" || Math.abs(Number(j.amount?.value) - p.amount) > 0.001 || j.paid === false)) return p.status;
    applyPayment(j.id, j.status); return j.status; }
  return p.status;
}

/** Пробный период Pro (один раз на аккаунт). */
export function startTrial(user) {
  if (user.trial_used || config.trialDays <= 0) return null;
  // пробный период один на почту — с учётом псевдонимов (name+1@gmail.com) и удалённых аккаунтов
  const key = user.email_key || emailKey(user.email);
  if (db.prepare("SELECT 1 FROM abuse_keys WHERE key=? AND kind='trial'").get(key) || db.prepare("SELECT 1 FROM users WHERE email_key=? AND id<>? AND trial_used=1").get(key, user.id)) {
    db.prepare("UPDATE users SET trial_used=1 WHERE id=?").run(user.id); return null;
  }
  // атомарно: два одновременных запроса не дадут пробный период дважды
  if (!db.prepare("UPDATE users SET trial_used=1 WHERE id=? AND trial_used=0").run(user.id).changes) return null;
  db.prepare("INSERT OR IGNORE INTO abuse_keys(key,kind,month,n,at) VALUES(?,?,'',1,?)").run(key, "trial", now());
  return extendPro(user.id, config.trialDays);
}
