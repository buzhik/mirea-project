import { isExam } from "./exams.js";
import { eventStream } from "./events.js";
import http from "node:http";
import fs from "node:fs";
import crypto from "node:crypto";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config, assertProductionSafe } from "./config.js";
import { db, now, month } from "./db.js";
import * as A from "./auth.js";
import { isPro, isAdmin, tierOf, TIER_NAME, limitsFor, usageOf, addUsage, planInfo, storageUsed, upTier, paidTier, aiAllowed, genCheck, genAdd } from "./plans.js";
import { askJSON, classify, units, genMeta, AIError, recognizeImage, visionReady, USAGE } from "./ai.js";
import { runSolve, SolveError, KIND_OF } from "./solve.js";
import { hasBad } from "./profanity.js";
import { createCheckout, handleWebhook, handleRobokassa, refreshPayment, startTrial, billingEnabled, PLANS } from "./billing.js";
import * as P from "./promo.js";
import * as SV from "./survey.js"; // v153: опросы
import { listNews, refreshNews, startNews } from "./news.js";
import { bankMeta, bankTypes, bankList, bankPlan, MAX_PER_REQUEST } from "./bank/index.js";
import { adminRoute, normIp, touchIp, ipBlock, blockedError, ipBlockedError, isBlocked } from "./admin.js";
import { sendMail, mailEnabled, resetLetter, welcomeLetter, passwordChangedLetter, notify, codeLetter, securityLetter } from "./mail.js";
import * as T from "./totp.js";
import { listBackups, makeBackup, backupPath, startBackups } from "./backup.js";
import { hwRoute, codeOf, fmtCode, badges } from "./hw.js";
import { mockRoute } from "./mock.js";
import { forecastRoute } from "./forecast.js";
import { reviewRoute, isReviewPath } from "./review.js"; // v146: «Работа над ошибками», карточки на сервере
import { analyticsRoute, contentDisposition } from "./analytics.js"; // v146: «Аналитика группы» и выгрузки
import { listVariants, refreshVariants, startVariants } from "./variants.js";
import { studyRoute, unsubPage, startReminders } from "./study.js";
import { chatRoute, unreadOf } from "./chat.js";
import { boardRoute, imageFor, isBoardImage, isBoardUpload, isBoardStream, purgeBoardsOf } from "./board.js";
import { friendsRoute, friendBadge } from "./friends.js";
import { runHelp, helpQuota, helpState, helpCheck, helpCharge } from "./help.js";
import { essayRoute, essayBadge, isEssayPath } from "./essay.js";
import { oralRoute, oralBadge, isOralPath, purgeOralOf, startOralCleanup } from "./oral.js";
import { bankById, bankIndex, bankAll, examId, EXAMS } from "./bank/index.js";
import { parentRoute, previewHtml, publicHtml, notFoundHtml } from "./parent.js";
import * as TP from "./tutorpage.js";
import { inviteRoute, invitePage } from "./invite.js";
import * as BP from "./bankprog.js"; // v150: прогресс ученика в банке
import { achieveRoute, syncBadges } from "./achieve.js"; // v150: достижения
import { planRoute } from "./plan151.js"; // v151: «План на сегодня»
import { levelStart, levelCheck } from "./level.js";
import { isInfFile, infFileRoute } from "./inf-file-route.js";
import "./migrate-subjects.js"; // v137: три отдельных кабинета — предметы у связей, досок и журнала (один раз)
import "./migrate-fipi19.js"; // v149: ЕГЭ профиль — утверждённая структура ФИПИ 2027, 19 заданий (перенос ДЗ, пробников, досок; один раз)
import { runMigrations } from "./migrations.js"; // v154: реестр миграций схемы (schema_migrations)
runMigrations(db); // v154: после всех импортов (модули уже создали свои таблицы); идемпотентно, порядок старта не меняется

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const FILES = path.resolve(config.dataDir, "files");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const FILE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif", "image/heic", "image/heif"]);

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'", // v113: внешних скриптов нет — KaTeX и шрифты отдаются с нашего сервера
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:", // v146: прослушивание своей записи (blob:) и записей собеседования с сервера
  "frame-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
].join("; ");

const HSTS = config.publicUrl.startsWith("https://") ? "max-age=31536000; includeSubDomains" : "";
class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const E = (status, code, message) => new HttpError(status, code, message);

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== "string" && !Buffer.isBuffer(body);
  const data = isJson ? JSON.stringify(body) : body;
  res.writeHead(status, { "content-type": isJson ? "application/json; charset=utf-8" : "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "same-origin", ...(HSTS ? { "strict-transport-security": HSTS } : {}), ...headers });
  res.end(data);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    let over = false;
    req.on("data", (c) => { if (over) return; size += c.length; if (size > limit) { over = true; chunks.length = 0; reject(E(413, "too_large", "Слишком большой запрос")); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
async function readJSON(req, limit = 4 * 1024 * 1024) {
  const b = await readBody(req, limit);
  if (!b.length) return {};
  let v; try { v = JSON.parse(b.toString("utf8")); } catch { throw E(400, "bad_json", "Неверный JSON"); }
  // v135: тело — только объект/массив: на «null», числа и строки обработчики падали с 500 (b.x у null)
  if (v === null || typeof v !== "object") throw E(400, "bad_json", "Неверный JSON");
  return v;
}
// Адрес клиента. За Caddy берём ПОСЛЕДНИЙ адрес из X-Forwarded-For — его дописал наш прокси; первые элементы клиент может подделать.
// v95: заголовку верим, только если соединение пришло из внутренней сети (Caddy в Docker) — при прямом доступе к порту подделать IP нельзя
const PRIVATE_IP = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|::ffff:(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.))/i;
const ip = (req) => { const ra = req.socket.remoteAddress || ""; if (!config.trustProxy || !PRIVATE_IP.test(ra)) return ra; return String(req.headers["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean).pop() || ra; };

function needUser(req) {
  const u = A.sessionUser(A.readCookie(req, "sid"));
  if (!u) throw E(401, "unauthorized", "Войдите в аккаунт");
  touchIp(u.id, ip(req));
  if (isBlocked(u)) throw blockedError(u);
  return u;
}
const lastRequest = (uid) => db.prepare("SELECT created_at AS at, status, tier FROM pro_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 1").get(uid) || null;
const meJson = (u) => ({ tpage: TP.tpageAllowed(u), ...(u.role === "student" ? { tutorCard: TP.ownerCard() } : {}), twoFa: T.twoFaOn(u), id: u.id, firstName: u.first_name || "", lastName: u.last_name || "", name: A.fullName(u), needName: !(u.first_name && u.last_name), code: fmtCode(codeOf(u)), hw: badges(u), essays: essayBadge(u), oral: oralBadge(u), rusOgeYear: config.rusOgeYear, friends: friendBadge(u.id), help: helpQuota(u), chat: unreadOf(u.id), email: u.email, role: u.role === "student" ? "student" : "tutor", createdAt: u.created_at, billing: billingEnabled(), support: config.supportContact, proRequest: lastRequest(u.id), prices: { month: config.priceMonth, year: config.priceYear, umonth: config.priceUltimaMonth, uyear: config.priceUltimaYear, mmonth: config.priceMaxMonth, myear: config.priceMaxYear, trialDays: config.trialDays }, tiers: Object.fromEntries(Object.entries(config.limits).map(([t, L]) => [t, { ...L, genDay: config.genPerDay[t] || 0, genMonth: config.genPerMonth[t] || 0, helpDay: config.helpPerDay[t] || 0, helpMonth: config.helpPerMonth[t] || 0 }])), vision: visionReady(), admin: isAdmin(u), ...(isAdmin(u) ? { adminPending: db.prepare("SELECT COUNT(*) n FROM pro_requests WHERE status='new'").get().n } : {}), ...planInfo(u) });

// --- ограничение частоты запросов к ИИ ---
const aiWindow = new Map(), aiActive = new Map();
function aiAdmit(userId) {
  const t = now(), w = (aiWindow.get(userId) || []).filter((x) => t - x < 60e3);
  if (w.length >= config.aiPerMinute) throw E(429, "rate_limited", "Слишком много запросов подряд. Подождите минуту.");
  if ((aiActive.get(userId) || 0) >= config.aiConcurrent) throw E(429, "rate_limited", "Предыдущие запросы ещё выполняются. Подождите немного.");
  w.push(t); aiWindow.set(userId, w); aiActive.set(userId, (aiActive.get(userId) || 0) + 1);
  const release = () => aiActive.set(userId, Math.max(0, (aiActive.get(userId) || 1) - 1));
  // v74: ответ пришёл из банка, нейросеть не вызывалась — запрос не считается в лимите «в минуту»
  release.refund = () => { const a = aiWindow.get(userId) || [], i = a.lastIndexOf(t); if (i >= 0) a.splice(i, 1); };
  return release;
}

function adminStats(mon) {
  const users = db.prepare("SELECT id,email,created_at,plan_until,tier,role FROM users ORDER BY created_at DESC").all();
  const agg = (where, args) => { const o = {}; for (const r of db.prepare(`SELECT user_id,exam,COUNT(*) req,SUM(n) n,MAX(ts) last FROM gen_log ${where} GROUP BY user_id,exam`).all(...args)) { const x = (o[r.user_id] ||= {}); x[r.exam] = { req: r.req, n: r.n, last: r.last }; } return o; };
  const [y, mo] = mon.split("-").map(Number), from = Date.UTC(y, mo - 1, 1), to = Date.UTC(y, mo, 1);
  const M = agg("WHERE ts>=? AND ts<?", [from, to]), ALL = agg("", []);
  const modes = {}; for (const r of db.prepare("SELECT user_id,exam,mode,COUNT(*) c FROM gen_log WHERE ts>=? AND ts<? GROUP BY user_id,exam,mode").all(from, to)) ((modes[r.user_id] ||= {})[r.exam + ":" + r.mode] = r.c);
  const use = {}; for (const r of db.prepare("SELECT user_id,kind,n FROM usage WHERE month=?").all(mon)) ((use[r.user_id] ||= {})[r.kind] = r.n);
  const t = now();
  return { month: mon, users: users.map((x) => ({ email: x.email, role: x.role === "student" ? "student" : "tutor", created: x.created_at, tier: x.plan_until > t ? paidTier(x.tier) : "free", until: x.plan_until > t ? x.plan_until : 0,
    month: M[x.id] || {}, total: ALL[x.id] || {}, modes: modes[x.id] || {}, usage: use[x.id] || {} })) };
}
// начала запросов, которые отправляет сам журнал (src/tutor.html)
const AI_PREFIX = ["Ты составитель КИМ ", "Ты эксперт ЕГЭ/ОГЭ по математике.", "Перепиши эти задания, ничего не меняя", "Ты опытный методист школы России.", "Ты репетитор по математике, программа ФГОС России"];
/** Обрезает список заданий до n (массив, {tasks:[...]} или блок ОГЭ целиком) */
function capTasks(v, n) {
  if (Array.isArray(v)) return v.slice(0, Math.max(0, n));
  if (v && typeof v === "object" && Array.isArray(v.tasks) && !v.context) return { ...v, tasks: v.tasks.slice(0, Math.max(0, n)) };
  return v;
}
const KV_MAX_KEYS = 3000, KV_MAX_BYTES = 150 * 1024 * 1024; // данные журнала одного аккаунта
const KIND_RU = { lessons: "уроков с ИИ", tasks: "заданий генератора", aux: "служебных запросов (проверка, план, оформление)", photos: "распознаваний фото", search: "поисков с ИИ", solve: "решений с ИИ" };
/** Сообщение «лимит исчерпан» с подсказкой, на каком тарифе его больше (v72: четыре тарифа) */
export function quotaMsg(u, kind) {
  if (["photos", "search", "solve", "lessons"].includes(kind) && !aiAllowed(u)) return `Нейросеть (${KIND_RU[kind]}) входит в тарифы «Максимум» и «Ультима». Поиск задачи в банке и подбор таких же заданий — бесплатно на любом тарифе.`;
  const L = limitsFor(u), up = upTier(u, kind), more = up ? `На тарифе ${TIER_NAME[up]} — ${config.limits[up][kind]} в месяц.` : "";
  if (!L[kind]) return `Эта функция входит в тариф ${up ? TIER_NAME[up] : "Максимум"}. ${more}`.trim();
  return isPro(u) ? `Лимит ${KIND_RU[kind]} на этот месяц исчерпан (${L[kind]}). Он обновится 1-го числа. ${more}`.trim()
    : `На бесплатном тарифе — ${L[kind]} ${KIND_RU[kind]} в месяц, они закончились. ${more || "Оформите платный тариф в разделе «Тариф»."}`.trim();
}

// разделы, открытия которых считаем; «print» — печать варианта, «solve» — «Прорешай сам», «billing» — страница тарифа
const TRACK = new Set(["ai", "home", "dash", "cal", "students", "lessons", "pay", "plan", "mat", "oge", "ege", "bank", "gen", "news", "billing", "print", "solve", "photo", "cards", "hw", "chat", "board", "mock", "fav", "grp"]);
const trackSeen = new Map(), photoBusy = new Set();
const aiPending = new Map(); // заданий «в работе» у пользователя: параллельные запросы не должны превышать лимит
const bankHits = new Map(); // счётчик страниц банка за сутки
const bankMin = new Map(); // uid → метки времени запросов за последнюю минуту
const bankMinute = (uid) => { const t = Date.now(), a = (bankMin.get(uid) || []).filter((x) => t - x < 60e3); a.push(t); bankMin.set(uid, a); if (bankMin.size > 20000) bankMin.clear(); return a.length; };
const bankDay = (uid) => { const d = new Date().toISOString().slice(0, 10), k = uid + ":" + d; bankHits.set(k, (bankHits.get(k) || 0) + 1); if (bankHits.size > 20000) bankHits.clear(); return bankHits.get(k); };
// кэш ответа /api/admin/stats здесь не нужен; month() — текущий месяц
// ---------------- маршруты API ----------------
async function api(req, res, url) {
  const m = req.method, p = url.pathname;
  if (m !== "GET" && p !== "/api/billing/webhook" && p !== "/api/unsub" && req.headers["x-requested-with"] !== "tutor") throw E(403, "csrf", "Запрос отклонён");

  if (p === "/api/health") return send(res, 200, { ok: true, ai: config.aiProvider, billing: billingEnabled() });
  if (p === "/api/unsub" && (m === "GET" || m === "POST")) { // v63: отписка от напоминаний по ссылке из письма (без входа)
    const html = unsubPage(url.searchParams.get("t") || "", m === "POST"); res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'" }); return res.end(html); }
  const ipb = ipBlock(ip(req)); // заблокированный адрес: доступ только администратору и к выходу из аккаунта
  if (ipb && p !== "/api/auth/logout" && !isAdmin(A.sessionUser(A.readCookie(req, "sid")))) throw ipBlockedError(ipb);
  if (p === "/api/news" && m === "GET") return send(res, 200, listNews(80), { "cache-control": "public, max-age=300" });
  // v153: опросы — страница открыта без входа (анонимный режим); вошедший пользователь определяется по cookie sid. Адрес в базе не хранится, только HMAC-метка
  if (p.startsWith("/api/survey/")) {
    const su = A.sessionUser(A.readCookie(req, "sid"));
    if (su) { touchIp(su.id, ip(req)); if (isBlocked(su)) throw blockedError(su); }
    const r = SV.publicRoute(m, p, url, m === "POST" ? await readJSON(req, 64 * 1024) : {}, { user: su, ip: normIp(ip(req)), sv: A.readCookie(req, "sv"), secure: config.publicUrl.startsWith("https://") || req.headers["x-forwarded-proto"] === "https" });
    return send(res, 200, r.data, r.cookie ? { "set-cookie": r.cookie } : {});
  }

  if (p === "/api/auth/register" && m === "POST") {
    const b = await readJSON(req, 10e3), email = A.normEmail(b.email), pw = String(b.password || "");
    if (!A.validEmail(email)) throw E(400, "bad_email", "Проверьте адрес почты");
    if (pw.length < 8 || pw.length > 200) throw E(400, "weak_password", "Пароль — не короче 8 символов");
    if (!b.consent) throw E(400, "no_consent", "Нужно принять условия оферты");
    // v113: согласие на обработку ПДн — отдельный документ (ст. 9 152-ФЗ в ред. с 01.09.2025) и отдельная галочка; старые клиенты без поля pd — по прежней общей галочке
    if (b.pd === false || (b.pd !== undefined && b.pd !== true)) throw E(400, "no_consent", "Нужно согласие на обработку персональных данных");
    const role = b.role === undefined ? "tutor" : A.parseRole(b.role);
    if (!role) throw E(400, "bad_role", "Выберите, кто вы: репетитор или ученик");
    // имя и фамилия: новые формы регистрации присылают их всегда; старые клиенты (без полей) — спросим после входа
    const first = b.firstName === undefined ? "" : A.cleanName(b.firstName), last = b.lastName === undefined ? "" : A.cleanName(b.lastName);
    if (hasBad(first) || hasBad(last)) throw E(400, "bad_name", "Имя или фамилия содержит недопустимые слова. Укажите настоящие имя и фамилию.");
    if (first === null || last === null || (b.firstName !== undefined && (!first || !last))) throw E(400, "bad_name", "Укажите имя и фамилию буквами (можно с дефисом)");
    if (A.loginThrottled("r:" + ip(req), 30)) throw E(429, "rate_limited", "Слишком много попыток, попробуйте позже");
    A.loginFailed("r:" + ip(req));
    if (A.userByEmail(email)) throw E(409, "exists", "Аккаунт с этой почтой уже есть — войдите");
    if (A.userByKey(email)) throw E(409, "exists", "На этот почтовый ящик уже есть аккаунт (адрес с точками или «+» — тот же ящик). Войдите с основным адресом.");
    if (config.registerVerify && mailEnabled()) { // сначала подтверждаем почту кодом
      if (A.loginThrottled("rc:" + email, 5)) throw E(429, "rate_limited", "Слишком много писем на эту почту. Попробуйте через 15 минут.");
      if (A.loginThrottled("mail:all", 300)) throw E(429, "rate_limited", "Сервис перегружен, попробуйте зарегистрироваться через несколько минут.");
      A.loginFailed("rc:" + email); A.loginFailed("mail:all");
      const code = A.startSignup(email, pw, role, first, last), L = codeLetter(code);
      try { await sendMail(email, L.subject, L.text, L.html); } catch (e) { console.error(new Date().toISOString(), "mail", e.message); throw E(502, "mail_failed", "Не удалось отправить письмо с кодом. Проверьте адрес или попробуйте позже."); }
      return send(res, 200, { needCode: true, email });
    }
    const id = A.createUser(email, pw, null, false, role, first, last), tok = A.createSession(id); touchIp(id, ip(req));
    // v111: при выключенной проверке почты (REGISTER_VERIFY=0) регистрация идёт молча — ни кода, ни приветственного письма.
    // Так на время сбора фидбэка почта не шлёт писем на регистрацию; восстановление пароля по-прежнему работает.
    if (config.registerVerify) notify(email, welcomeLetter(config.publicUrl, role));
    return send(res, 200, meJson(A.userById(id)), { "set-cookie": A.sessionCookie(tok, req) });
  }
  if (p === "/api/auth/register/verify" && m === "POST") {
    const b = await readJSON(req, 10e3), email = A.normEmail(b.email);
    if (A.loginThrottled("rv:" + ip(req), 30)) throw E(429, "rate_limited", "Слишком много попыток, попробуйте позже");
    const r = A.checkSignup(email, b.code);
    if (r.error) {
      A.loginFailed("rv:" + ip(req));
      const msg = { none: "Сначала заполните форму регистрации ещё раз.", expired: "Код устарел — нажмите «Отправить код ещё раз».", attempts: "Слишком много неверных попыток — запросите новый код.", wrong: `Неверный код${r.left > 0 ? `, осталось попыток: ${r.left}` : ""}.` }[r.error];
      throw E(r.error === "attempts" ? 429 : 400, "bad_code", msg);
    }
    if (A.userByEmail(email)) throw E(409, "exists", "Аккаунт с этой почтой уже есть — войдите");
    if (A.userByKey(email)) throw E(409, "exists", "На этот почтовый ящик уже есть аккаунт (адрес с точками или «+» — тот же ящик). Войдите с основным адресом.");
    const id = A.createUser(email, "", r.passHash, true, r.role, r.first, r.last), tok = A.createSession(id); touchIp(id, ip(req));
    notify(email, welcomeLetter(config.publicUrl, r.role));
    return send(res, 200, meJson(A.userById(id)), { "set-cookie": A.sessionCookie(tok, req) });
  }
  if (p === "/api/auth/register/resend" && m === "POST") {
    const b = await readJSON(req, 10e3), email = A.normEmail(b.email);
    if (A.loginThrottled("rc:" + email, 5)) throw E(429, "rate_limited", "Слишком много писем на эту почту. Попробуйте через 15 минут.");
    const r = A.resendSignup(email);
    if (r.error === "wait") throw E(429, "rate_limited", `Новый код можно запросить через ${r.wait} с.`);
    if (r.error) throw E(400, "bad_code", "Сначала заполните форму регистрации ещё раз.");
    A.loginFailed("rc:" + email);
    const L = codeLetter(r.code);
    try { await sendMail(email, L.subject, L.text, L.html); } catch (e) { throw E(502, "mail_failed", "Не удалось отправить письмо. Попробуйте позже."); }
    return send(res, 200, { ok: true });
  }
  if (p === "/api/auth/login" && m === "POST") {
    const b = await readJSON(req, 10e3), email = A.normEmail(b.email).slice(0, 254), key = "l:" + ip(req) + ":" + email, ke = "le:" + email;
    // перебор: 10 ошибок с одного адреса на одну почту и 30 ошибок на одну почту со всех адресов за 15 минут
    if (A.loginThrottled(key) || A.loginThrottled(ke, 30)) throw E(429, "rate_limited", "Слишком много попыток входа. Подождите 15 минут.");
    const u = A.userByEmail(email), pw = String(b.password || "").slice(0, 200);
    const okPw = u ? A.checkPassword(pw, u.pass_hash) : A.fakeCheck(pw);
    if (!u || !okPw) { A.loginFailed(key); A.loginFailed(ke); throw E(401, "bad_login", "Неверная почта или пароль"); }
    touchIp(u.id, ip(req));
    if (isBlocked(u)) throw blockedError(u);
    if (T.twoFaOn(u)) { // второй шаг: код из приложения-аутентификатора (или резервный код)
      if (!b.code) return send(res, 200, { need2fa: true });
      const r2 = T.checkSecondFactor(u, b.code);
      if (!r2) { A.loginFailed(key); A.loginFailed(ke); throw E(401, "bad_2fa", "Код не подошёл. Введите текущий код из приложения — он меняется каждые 30 секунд."); }
      if (r2 === "backup") notify(u.email, securityLetter("Использован резервный код", `Для входа использован один из резервных кодов (IP ${ip(req)}). Осталось кодов: ${T.backupLeft(A.userById(u.id))}.`));
    }
    if (isAdmin(u)) notify(u.email, securityLetter("Вход в аккаунт администратора", `Выполнен вход в аккаунт администратора с IP ${ip(req)}${T.twoFaOn(u) ? " (с кодом двухэтапной защиты)" : ""}. Если это были не вы — срочно смените пароль.`));
    const tok = A.createSession(u.id);
    return send(res, 200, meJson(u), { "set-cookie": A.sessionCookie(tok, req) });
  }
  // v118: цены — открыто, для лендинга: те же настройки, что у страницы «Тариф» и оферты, чтобы цифры нигде не расходились
  // v133: «Узнай свой балл» — тест без регистрации (/level.html); лимит по адресу
  if ((p === "/api/level/start" && m === "GET") || (p === "/api/level/check" && m === "POST")) {
    const a = ip(req); if (A.loginThrottled("lv:" + a, 400)) throw E(429, "rate_limited", "Слишком много попыток — подождите 15 минут"); A.loginFailed("lv:" + a); // v150: 400 — школьный класс за одним адресом
    if (m === "GET") return send(res, 200, levelStart(String(url.searchParams.get("exam") || ""), url.searchParams.get("size") || 10));
    const b = await readJSON(req, 8e3); return send(res, 200, levelCheck(b.sid, b.answers));
  }
  if (p === "/api/auth/config" && m === "GET") return send(res, 200, { mail: mailEnabled(), prices: { pro: config.priceMonth, proYear: config.priceYear, max: config.priceMaxMonth, maxYear: config.priceMaxYear, ultima: config.priceUltimaMonth, ultimaYear: config.priceUltimaYear } });
  if (p === "/api/auth/forgot" && m === "POST") {
    const b = await readJSON(req, 10e3), email = A.normEmail(b.email);
    if (!A.validEmail(email)) throw E(400, "bad_email", "Проверьте адрес почты");
    if (!mailEnabled()) throw E(503, "mail_off", "Восстановление по почте пока не настроено — напишите в поддержку.");
    if (A.loginThrottled("f:" + ip(req), 10) || A.loginThrottled("fe:" + email, 3)) throw E(429, "rate_limited", "Слишком много запросов. Попробуйте через 15 минут.");
    A.loginFailed("f:" + ip(req)); A.loginFailed("fe:" + email);
    const u = A.userByEmail(email);
    if (u) { // отвечаем одинаково, есть такой аккаунт или нет, — чтобы нельзя было перебирать почты
      const link = `${config.publicUrl}/reset.html?t=${A.createReset(u.id)}`; const L = resetLetter(link);
      try { await sendMail(email, L.subject, L.text, L.html); } catch (e) { console.error(new Date().toISOString(), "mail", e.message); throw E(502, "mail_failed", "Не удалось отправить письмо. Попробуйте позже."); }
    }
    return send(res, 200, { ok: true });
  }
  if (p === "/api/auth/reset" && m === "POST") {
    const b = await readJSON(req, 10e3), pw = String(b.password || "");
    if (pw.length < 8 || pw.length > 200) throw E(400, "weak_password", "Пароль — не короче 8 символов");
    if (A.loginThrottled("rs:" + ip(req), 20)) throw E(429, "rate_limited", "Слишком много попыток, попробуйте позже");
    const uid = A.useReset(b.token);
    if (!uid) { A.loginFailed("rs:" + ip(req)); throw E(400, "bad_token", "Ссылка недействительна или устарела. Запросите восстановление ещё раз."); }
    db.prepare("UPDATE users SET pass_hash=?, email_verified=1 WHERE id=?").run(A.hashPassword(pw), uid); // ссылка из письма подтверждает почту
    A.dropAllSessions(uid);
    const ru = A.userById(uid);
    notify(ru.email, passwordChangedLetter(config.publicUrl, "reset"));
    if (T.twoFaOn(ru)) return send(res, 200, { ok: true, login: true }); // со второй защитой — входим заново с кодом из приложения
    const tok = A.createSession(uid);
    return send(res, 200, meJson(ru), { "set-cookie": A.sessionCookie(tok, req) });
  }
  if (p === "/api/auth/logout" && m === "POST") {
    A.dropSession(A.readCookie(req, "sid"));
    return send(res, 200, { ok: true }, { "set-cookie": A.clearCookie() });
  }

  const u = needUser(req);

  if (p === "/api/me" && m === "GET") return send(res, 200, meJson(u));
  if (p === "/api/me/name" && m === "POST") { // v62: имя и фамилия (меняются в профиле; у старых аккаунтов — спрашиваем один раз)
    const b = await readJSON(req, 5e3), first = A.cleanName(b.firstName), last = A.cleanName(b.lastName);
    if (!first || !last) throw E(400, "bad_name", "Укажите имя и фамилию буквами (можно с дефисом), до 40 символов");
    if (hasBad(first) || hasBad(last)) throw E(400, "bad_name", "Имя или фамилия содержит недопустимые слова. Укажите настоящие имя и фамилию.");
    db.prepare("UPDATE users SET first_name=?, last_name=? WHERE id=?").run(first, last, u.id);
    return send(res, 200, meJson(A.userById(u.id))); }
  // ---- v34: ID аккаунта, связь репетитор–ученик, домашние задания ----
  if (p === "/api/chat" || p.startsWith("/api/chat/")) { // v36: личные сообщения
    const r = chatRoute(m, p, url, m === "POST" ? await readJSON(req, 30e3) : {}, u);
    if (r !== undefined) return send(res, 200, r);
  }
  if (p.startsWith("/api/board/")) { // v48: доска для занятий
    const im = isBoardImage(p);
    if (im && m === "GET") { const f = imageFor(u, im[1]); res.writeHead(200, { "content-type": f.type, "content-length": f.buf.length, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff", "content-disposition": "inline" }); return res.end(f.buf); }
    const full = isPro(u), freeMax = full ? 0 : Math.max(0, config.bankFreePages) * 20;
    const plan = { full, bankItem: (id) => { const it = bankById(id); if (!it) return null; if (full) return it; return freeMax && bankIndex(it) < freeMax && bankIndex(it) >= 0 ? it : null; } };
    let body = {};
    if (isBoardUpload(p) && m === "POST") body = { type: String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase(), buf: await readBody(req, 4 * 1024 * 1024 + 1024) };
    else if (m === "POST") body = await readJSON(req, 2 * 1024 * 1024);
    const r = boardRoute(m, p, url, body, u, req, res, plan);
    if (r === null && isBoardStream(p)) return; // поток SSE — ответ уже идёт
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/help" || p === "/api/help/check") { // v97: помощник к готовым задачам (банк, ДЗ) на лёгкой модели
    const full = isPro(u), freeMax = full ? 0 : Math.max(0, config.bankFreePages) * 20;
    const plan = { bankItem: (id) => { const it = bankById(id); if (!it) return null; if (full) return it; return freeMax && bankIndex(it) < freeMax && bankIndex(it) >= 0 ? it : null; } };
    if (p === "/api/help" && m === "GET") return send(res, 200, helpState(u, url.searchParams, plan));
    if (p === "/api/help/check" && m === "POST") return send(res, 200, helpCheck(u, await readJSON(req, 10e3), plan));
    if (p === "/api/help" && m === "POST") return send(res, 200, await runHelp(u, await readJSON(req, 10e3), plan, aiAdmit));
  }
  if (isOralPath(p)) { // v146: итоговое собеседование — записи ответов ученика, оценка репетитором по критериям
    const r = await oralRoute(req, res, u, { readBody, readJSON, hsts: HSTS });
    if (r === null) return;
    if (r !== undefined) return send(res, 200, r);
  }
  if (isEssayPath(p)) { // v129: сочинения по русскому — отправка репетитору, баллы по критериям, предварительная проверка ИИ
    const r = await essayRoute(m, p, url, m === "POST" ? await readJSON(req, 120e3) : {}, u, aiAdmit);
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/friends" || p.startsWith("/api/friends/")) { // v94: друзья (для общих досок)
    const r = friendsRoute(m, p, m === "POST" ? await readJSON(req, 10e3) : {}, u);
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/parent" || p.startsWith("/api/parent/")) { // «Отчёт для родителей»: ссылка, настройки, предпросмотр
    const pv = p.match(/^\/api\/parent\/([a-f0-9]{16})\/preview$/);
    if (pv && m === "GET") { const html = previewHtml(u, pv[1], url.searchParams.get("p")); return sendReport(req, res, html ? 200 : 404, html || notFoundHtml(), true); }
    const r = parentRoute(m, p, url, m === "POST" ? await readJSON(req, 20e3) : {}, u);
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/tpage" || p.startsWith("/api/tpage/")) { // v131: «Страница репетитора» — анкета, адрес, фото, публикация
    if (p === "/api/tpage/photo" && m === "POST") {
      if (u.role === "student") throw E(403, "forbidden", "Страницу репетитора может создать только репетитор");
      const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
      if (!["image/jpeg", "image/png", "image/webp"].includes(type)) throw E(415, "bad_type", "Фото — только JPEG, PNG или WebP");
      if (+req.headers["content-length"] > TP.PHOTO_MAX) throw E(413, "too_large", "Фото — не больше 2 МБ");
      if (A.loginThrottled("tpp:" + u.id, 30)) throw E(429, "rate_limited", "Слишком много загрузок подряд. Подождите 15 минут.");
      A.loginFailed("tpp:" + u.id);
      let buf; try { buf = await readBody(req, TP.PHOTO_MAX + 1); } catch (e) { if (e.status === 413) throw E(413, "too_large", "Фото — не больше 2 МБ"); throw e; }
      return send(res, 200, TP.savePhoto(u, type, buf));
    }
    const r = TP.tpageRoute(m, p, url, m === "POST" ? await readJSON(req, 64e3) : {}, u);
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/invite" || p.startsWith("/api/invite/")) { // v133: приглашение ученика по ссылке /j/<токен>
    if (p === "/api/invite/join" && m === "POST" && A.loginThrottled("ij:" + u.id, 20)) throw E(429, "rate_limited", "Слишком много попыток. Подождите 15 минут.");
    if (p === "/api/invite/join" && m === "POST") A.loginFailed("ij:" + u.id);
    const r = inviteRoute(m, p, m === "POST" ? await readJSON(req, 2e3) : { subj: url.searchParams.get("subj") }, u, config.publicUrl.replace(/\/$/, ""));
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/events" && m === "GET") return eventStream(u, req, res); // живые обновления (SSE)
  if (p === "/api/link" || p.startsWith("/api/link/") || p === "/api/hw" || p.startsWith("/api/hw/")) {
    const r = hwRoute(m, p, url, m === "POST" ? await readJSON(req, 60e3) : {}, u);
    if (r !== undefined) return send(res, 200, r);
  }
  if (isReviewPath(p)) { // v146: очередь ошибок (FSRS), «Работа над ошибками» как ДЗ, прогресс карточек
    const r = reviewRoute(m, p, url, m === "POST" ? await readJSON(req, 200e3) : {}, u);
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/analytics" || p.startsWith("/api/analytics/")) { // v146: аналитика группы, выгрузка CSV / xlsx
    const r = analyticsRoute(m, p, url, u);
    if (r && r.file) return send(res, 200, r.file.buf, { "content-type": r.file.type, "content-disposition": contentDisposition(r.file.name), "content-length": r.file.buf.length });
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/variants" && m === "GET") return send(res, 200, listVariants()); // v64: обновляемая база вариантов (ссылки на источники)
  if (p === "/api/admin/variants-refresh" && m === "POST") { if (!isAdmin(u)) throw E(403, "forbidden", "Раздел доступен только администратору"); return send(res, 200, { results: await refreshVariants(), ...listVariants() }); }
  if (p === "/api/mock" || p.startsWith("/api/mock/")) { // v63: пробный ЕГЭ
    const r = mockRoute(m, p, m === "POST" ? await readJSON(req, 200e3) : {}, u);
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/forecast") { // v135: «Прогноз балла» — по ДЗ, пробникам, сочинениям и разборам в банке
    const r = forecastRoute(m, p, url, u);
    if (r !== undefined) return send(res, 200, r);
  }
  if (p === "/api/study" || p.startsWith("/api/study/") || p.startsWith("/api/push/")) { // v63: цель, дата экзамена, избранное, напоминания
    const r = await studyRoute(m, p, url, m === "POST" ? await readJSON(req, 20e3) : {}, u);
    if (r !== undefined) return send(res, 200, r);
  }
  // ---- двухэтапная защита (v95: для всех пользователей) ----
  if (p.startsWith("/api/me/2fa")) {
    if (p === "/api/me/2fa" && m === "GET") return send(res, 200, { on: T.twoFaOn(u), left: T.backupLeft(u) });
    const b = m === "POST" ? await readJSON(req, 10e3) : {};
    if (A.loginThrottled("2fa:" + u.id, 10)) throw E(429, "rate_limited", "Слишком много попыток. Подождите 15 минут.");
    if (p === "/api/me/2fa/setup" && m === "POST") {
      if (T.twoFaOn(u)) throw E(409, "already", "Двухэтапная защита уже включена");
      if (!A.checkPassword(String(b.password || ""), u.pass_hash)) { A.loginFailed("2fa:" + u.id); throw E(400, "bad_password", "Пароль неверный"); }
      return send(res, 200, T.setupSecret(u));
    }
    if (p === "/api/me/2fa/enable" && m === "POST") {
      const codes = T.enable(u, b.code);
      if (!codes) { A.loginFailed("2fa:" + u.id); throw E(400, "bad_2fa", "Код не подошёл. Проверьте, что время на телефоне выставлено автоматически, и введите свежий код."); }
      notify(u.email, securityLetter("Двухэтапная защита включена", "Теперь для входа в аккаунт нужен пароль и код из приложения на телефоне. Храните резервные коды в надёжном месте."));
      return send(res, 200, { ok: true, codes });
    }
    if (p === "/api/me/2fa/disable" && m === "POST") {
      if (!A.checkPassword(String(b.password || ""), u.pass_hash) || !T.checkSecondFactor(u, b.code)) { A.loginFailed("2fa:" + u.id); throw E(400, "bad_2fa", "Неверный пароль или код"); }
      T.disable(u); notify(u.email, securityLetter("Двухэтапная защита выключена", `Двухэтапная защита аккаунта отключена (IP ${ip(req)}). Если это были не вы — срочно смените пароль.`));
      return send(res, 200, { ok: true });
    }
  }
  // ---- копии базы (администратор) ----
  if (p === "/api/admin/backups" || p === "/api/admin/backup") {
    if (!isAdmin(u)) throw E(403, "forbidden", "Раздел доступен только администратору");
    if (p === "/api/admin/backups" && m === "GET") return send(res, 200, { list: listBackups(), twoFa: T.twoFaOn(u) });
    if (p === "/api/admin/backups" && m === "POST") return send(res, 200, { made: makeBackup(String(new Date().getHours()).padStart(2, "0") + String(new Date().getMinutes()).padStart(2, "0")), list: listBackups() });
    if (p === "/api/admin/backup" && m === "GET") {
      const f = backupPath(url.searchParams.get("name") || ""); if (!f || !fs.existsSync(f)) throw E(404, "not_found", "Копия не найдена");
      res.writeHead(200, { "content-type": "application/gzip", "content-disposition": `attachment; filename="${path.basename(f)}"`, "cache-control": "no-store", "x-content-type-options": "nosniff" });
      return fs.createReadStream(f).pipe(res);
    }
  }
  // ---- обратная связь: ошибка в задании, вопрос или идея ----
  if (p === "/api/feedback" && m === "POST") {
    const b = await readJSON(req, 20e3), kind = ["bug", "task", "idea", "question"].includes(b.kind) ? b.kind : "bug";
    const text = String(b.text || "").trim().slice(0, 3000), page = String(b.page || "").replace(/[<>]/g, "").slice(0, 300);
    if (text.length < 5) throw E(400, "short", "Опишите, пожалуйста, подробнее — хотя бы пару слов");
    if (db.prepare("SELECT COUNT(*) n FROM feedback WHERE user_id=? AND created_at>?").get(u.id, now() - 864e5).n >= 20) throw E(429, "rate_limited", "Сообщений за сутки уже много — мы их обязательно прочитаем. Можно написать в Telegram.");
    const id = db.prepare("INSERT INTO feedback(user_id,email,created_at,kind,text,page) VALUES(?,?,?,?,?,?)").run(u.id, u.email, now(), kind, text, page).lastInsertRowid;
    const KR = { bug: "Ошибка на сайте", task: "Ошибка в задании", idea: "Идея", question: "Вопрос" }[kind];
    if (config.adminEmail && mailEnabled()) sendMail(config.adminEmail.split(",")[0].trim(), `${KR}: ${u.email}`, `${KR} от ${u.email}${page ? "\nГде: " + page : ""}\n\n${text}\n\nВсе сообщения: ${config.publicUrl}/admin.html#feedback`,
      `<p><b>${KR}</b> от ${u.email.replace(/</g, "")}${page ? `<br>Где: ${page}` : ""}</p><p style="white-space:pre-wrap">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p><p><a href="${config.publicUrl}/admin.html#feedback">Открыть в админке</a></p>`).catch((e) => console.error("mail", e.message));
    return send(res, 200, { ok: true, id: Number(id) });
  }
  // ---- чем пользуются: открытие раздела (для аналитики в админке) ----
  if (p === "/api/track" && m === "POST") {
    const b = await readJSON(req, 2e3), sec = String(b.s || "");
    if (!TRACK.has(sec)) throw E(400, "bad_section", "Неизвестный раздел");
    const t = now(), k = u.id + "|" + sec;
    // одно открытие раздела за 2 минуты и не больше 300 отметок за 15 минут — остальное не считаем
    if (t - (trackSeen.get(k) || 0) > 120e3 && !A.loginThrottled("tr:" + u.id, 300)) {
      A.loginFailed("tr:" + u.id); trackSeen.set(k, t); if (trackSeen.size > 50000) trackSeen.clear();
      db.prepare(`INSERT INTO activity(user_id,day,sec,n,last_at) VALUES(?,?,?,1,?) ON CONFLICT(user_id,day,sec) DO UPDATE SET n=n+1, last_at=excluded.last_at`).run(u.id, new Date(t).toISOString().slice(0, 10), sec, t);
    }
    return send(res, 200, { ok: true });
  }
  // ---- v139: файлы к заданиям информатики «как на экзамене» (доступ — как к заданию в банке или в ДЗ) ----
  if (isInfFile(p)) {
    const full = isPro(u), freeMax = full ? 0 : Math.max(0, config.bankFreePages) * 20;
    const plan = { bankItem: (id) => { const it = bankById(id); if (!it) return null; if (full) return it; return freeMax && bankIndex(it) < freeMax && bankIndex(it) >= 0 ? it : null; } };
    if (infFileRoute(req, res, u, plan, { admin: isAdmin(u), hsts: HSTS })) return;
  }
  // ---- v150: прогресс в банке и достижения ----
  if (p === "/api/bank/mark" && m === "POST") { const r = BP.markTask(u.id, await readJSON(req, 2e3), isPro(u) ? 0 : Math.max(0, config.bankFreePages) * 20); return send(res, 200, { ...r, fresh: syncBadges(u.id).fresh }); }
  if (p === "/api/plan/today") { const r = planRoute(m, p, url, u); if (r !== undefined) return send(res, 200, r); } // v151: «План на сегодня» — только свои данные
  if (p === "/api/achievements" || p === "/api/achievements/home") { const r = achieveRoute(m, p, url, u); if (r !== undefined) return send(res, 200, r); }
  // ---- банк заданий: полный список по номерам ----
  if (p.startsWith("/api/bank/") && m === "GET") {
    const full = isPro(u), sp = url.searchParams, ex = examId(sp.get("exam")), n = Math.max(1, Math.min(EXAMS[ex], +sp.get("n") || 1)); // v102: ege / oge / base
    if (p === "/api/bank/meta") return send(res, 200, { meta: bankMeta(), full, freePages: config.bankFreePages });
    if (p === "/api/bank/types") return send(res, 200, { types: bankTypes(ex, n) });
    if (p === "/api/bank/progress") return send(res, 200, BP.progress(u.id, ex, full ? 0 : Math.max(0, config.bankFreePages) * 20)); // v150
    if (p === "/api/bank/list") {
      // защита от выкачивания банка: не больше 150 запросов в минуту и 4 000 в сутки на аккаунт (админа не ограничиваем).
      // Живой поиск шлёт запрос на каждую паузу в наборе, поэтому минутный лимит с запасом; суточный не даёт выкачать банк целиком
      if (!isAdmin(u)) { if (bankMinute(u.id) > 150 || bankDay(u.id) > 4000) throw E(429, "rate_limited", "Слишком много запросов к банку. Подождите минуту."); }
      const page = Math.max(1, Math.min(10000, Math.floor(+sp.get("page") || 1))), per = full ? Math.min(50, Math.max(10, Math.floor(+sp.get("per") || 20))) : 20;
      const freeMax = full ? 0 : Math.max(0, config.bankFreePages) * 20;
      // v151: «что внутри Pro» — типы следующих 3 закрытых заданий (номер типа и название; без условия, ответа и решения)
      const preview = (o) => { const ok = new Set(bankAll(ex, n).slice(0, freeMax).map((x) => x.id)), T = new Map(bankTypes(ex, n).map((x) => [x.ty, x]));
        return bankList(ex, n, { ...o, page: 1, per: freeMax + 3 }).items.filter((x) => !ok.has(x.id)).slice(0, 3).map((x) => ({ ty: x.ty, type: x.type || (T.get(x.ty) || {}).no || 0, tyName: String(x.tyName || (T.get(x.ty) || {}).name || "").slice(0, 80) })); };
      if (!full && !freeMax) { const o = { ty: sp.get("ty") || "", q: String(sp.get("q") || "").slice(0, 100) }; return send(res, 200, { exam: ex, n, total: 0, page: 1, pages: 1, per, items: [], hidden: bankList(ex, n, o).total, preview: preview(o), locked: true, full, freePages: 0 }); }
      const my = BP.MY.includes(sp.get("my")) ? sp.get("my") : "", marks = BP.bankMarks(u.id, ex, n); // v150: фильтр по прогрессу и отметка у каждого задания
      const r = bankList(ex, n, { ty: sp.get("ty") || "", q: String(sp.get("q") || "").slice(0, 100), page, per, freeMax, pick: BP.bankPick(u.id, ex, n, my) });
      r.items = r.items.map((x) => ({ ...x, my: marks.get(x.id) || "" })); r.my = my;
      // v95: ученик не увидит в банке ответ к заданию, которое сейчас стоит у него в открытом ДЗ
      if (u.role === "student") { const open = new Set(db.prepare("SELECT i.task_id t, i.grp g FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE h.student_id=? AND h.closed_at=0").all(u.id).flatMap((x) => [x.t, x.g]).filter(Boolean));
        if (open.size) r.items = r.items.map((x) => { if (!open.has(x.id)) return x; const H = "скрыт — это задание из вашего ДЗ, ответ появится после сдачи"; return x.block ? { ...x, block: { ...x.block, tasks: (x.block.tasks || []).map((t) => ({ ...t, answer: H, solution: "" })) } } : { ...x, answer: H, solution: "" }; }); }
      const locked = !full && r.hidden > 0 && page >= r.pages;
      return send(res, 200, { ...r, full, freePages: config.bankFreePages, locked, ...(locked ? { preview: preview({ ty: sp.get("ty") || "", q: String(sp.get("q") || "").slice(0, 100), pick: BP.bankPick(u.id, ex, n, my) }) } : {}) });
    }
  }
  if (p === "/api/admin/news-refresh" && m === "POST") {
    if (!isAdmin(u)) throw E(403, "forbidden", "Раздел доступен только администратору");
    return send(res, 200, await refreshNews());
  }
  if (p === "/api/admin/stats" && m === "GET") {
    if (!isAdmin(u)) throw E(403, "forbidden", "Раздел доступен только администратору");
    return send(res, 200, adminStats(url.searchParams.get("month") || month()));
  }
  if (p === "/api/admin/survey-export" && m === "GET") { // v153: выгрузка ответов опроса в CSV
    if (!isAdmin(u)) throw E(403, "forbidden", "Раздел доступен только администратору");
    if (url.searchParams.get("format") === "json") { // v154: JSON-выгрузка (email только при include=email)
      const j = SV.exportJson(url.searchParams.get("id") || "", { includeEmail: url.searchParams.get("include") === "email" });
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "content-disposition": contentDisposition(j.name), "cache-control": "no-store", "x-content-type-options": "nosniff" });
      return res.end(JSON.stringify(j.data, null, 2));
    }
    const f = SV.exportCsv(url.searchParams.get("id") || "");
    res.writeHead(200, { "content-type": "text/csv; charset=utf-8", "content-disposition": contentDisposition(f.name), "cache-control": "no-store", "x-content-type-options": "nosniff" });
    return res.end(f.csv);
  }
  if (p.startsWith("/api/admin/")) return send(res, 200, await adminRoute(m, p, url, m === "POST" ? await readJSON(req, p.startsWith("/api/admin/survey") ? 600e3 : 20e3) : {}, u, ip(req)));
  if (p === "/api/me/password" && m === "POST") {
    const b = await readJSON(req, 10e3);
    if (!A.checkPassword(String(b.old || ""), u.pass_hash)) throw E(400, "bad_password", "Текущий пароль неверный");
    if (String(b.new || "").length < 8 || String(b.new).length > 200) throw E(400, "weak_password", "Новый пароль — от 8 до 200 символов");
    db.prepare("UPDATE users SET pass_hash=? WHERE id=?").run(A.hashPassword(String(b.new)), u.id);
    A.dropAllSessions(u.id);
    const tok = A.createSession(u.id);
    notify(u.email, passwordChangedLetter(config.publicUrl, "change"));
    return send(res, 200, { ok: true }, { "set-cookie": A.sessionCookie(tok, req) });
  }
  if (p === "/api/me" && m === "DELETE") {
    const b = await readJSON(req, 10e3);
    if (!A.checkPassword(String(b.password || ""), u.pass_hash)) throw E(400, "bad_password", "Пароль неверный");
    for (const f of db.prepare("SELECT id FROM files WHERE user_id=?").all(u.id)) fs.rmSync(path.join(FILES, f.id), { force: true });
    purgeBoardsOf(u.id); TP.purgeTutorPage(u.id); purgeOralOf(u.id);
    A.rememberBeforeDelete(u);
    db.prepare("DELETE FROM users WHERE id=?").run(u.id);
    return send(res, 200, { ok: true }, { "set-cookie": A.clearCookie() });
  }
  if (p === "/api/export" && m === "GET") {
    const kv = {}; for (const r of db.prepare("SELECT k,v FROM kv WHERE user_id=?").all(u.id)) kv[r.k] = JSON.parse(r.v);
    const files = db.prepare("SELECT id,name,type,size,created_at FROM files WHERE user_id=?").all(u.id);
    const tp = db.prepare("SELECT slug, data, photo, published, created_at, updated_at FROM tutor_pages WHERE user_id=?").get(u.id);
    return send(res, 200, { exportedAt: new Date().toISOString(), email: u.email, data: kv, files, ...(tp ? { tutorPage: { ...tp, data: JSON.parse(tp.data || "{}") } } : {}) },
      { "content-disposition": `attachment; filename="tutor-export-${new Date().toISOString().slice(0, 10)}.json"` });
  }

  // ---- данные (ключ → JSON-документ) ----
  const kvm = p.match(/^\/api\/kv\/([\w.-]{1,120})$/);
  if (kvm) {
    const k = kvm[1];
    if (m === "GET") {
      const r = db.prepare("SELECT v, updated_at FROM kv WHERE user_id=? AND k=?").get(u.id, k);
      return send(res, 200, { exists: !!r, data: r ? JSON.parse(r.v) : null, rev: r ? r.updated_at : 0 });
    }
    if (m === "PUT") {
      const b = await readBody(req, 4.5 * 1024 * 1024); let v;
      try { v = JSON.parse(b.toString("utf8")); } catch { throw E(400, "bad_json", "Неверный JSON"); }
      if (!v || typeof v !== "object" || Array.isArray(v)) throw E(400, "bad_doc", "Документ должен быть объектом");
      const st = db.prepare("SELECT COUNT(*) n, COALESCE(SUM(LENGTH(v)),0) s FROM kv WHERE user_id=? AND k<>?").get(u.id, k);
      if (st.n >= KV_MAX_KEYS) throw E(413, "kv_full", "Слишком много сохранённых записей. Удалите старые варианты.");
      if (st.s + b.length > KV_MAX_BYTES) throw E(413, "kv_full", "Данных слишком много. Удалите старые варианты или файлы.");
      if (k === "main" && !isPro(u) && typeof v.json === "string") {
        let n = 0; try { n = (JSON.parse(v.json).students || []).length; } catch {}
        const prev = db.prepare("SELECT v FROM kv WHERE user_id=? AND k='main'").get(u.id);
        let pn = 0; try { pn = (JSON.parse(JSON.parse(prev?.v || "{}").json || "{}").students || []).length; } catch {}
        if (n > Math.max(limitsFor(u).students, pn)) throw E(402, "plan_limit", `На бесплатном тарифе — до ${limitsFor(u).students} учеников. Оформите Pro, чтобы добавить больше.`);
      }
      // v52: защита от перезаписи с другого устройства — клиент присылает rev (updated_at), который он читал; не совпало → 409 и актуальные данные
      const want = req.headers["x-kv-rev"]; if (want !== undefined) { const cur = db.prepare("SELECT updated_at FROM kv WHERE user_id=? AND k=?").get(u.id, k); const curRev = cur ? cur.updated_at : 0; if (String(curRev) !== String(want)) { const r = db.prepare("SELECT v FROM kv WHERE user_id=? AND k=?").get(u.id, k); return send(res, 409, { code: "conflict", message: "Данные изменены с другого устройства", rev: curRev, data: r ? JSON.parse(r.v) : null }); } }
      let t = now(); const prevT = db.prepare("SELECT updated_at FROM kv WHERE user_id=? AND k=?").get(u.id, k); if (prevT && prevT.updated_at >= t) t = prevT.updated_at + 1; // rev строго растёт
      db.prepare("INSERT INTO kv(user_id,k,v,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,k) DO UPDATE SET v=excluded.v, updated_at=excluded.updated_at")
        .run(u.id, k, JSON.stringify(v), t);
      return send(res, 200, { ok: true, rev: t });
    }
    if (m === "DELETE") { db.prepare("DELETE FROM kv WHERE user_id=? AND k=?").run(u.id, k); return send(res, 200, { ok: true }); }
  }

  // ---- ИИ ----
  if (p === "/api/ai" && m === "POST") {
    const b = await readJSON(req, 300e3), prompt = String(b.prompt || "");
    if (!prompt || prompt.length > 120000) throw E(400, "bad_prompt", "Пустой или слишком длинный запрос");
    // принимаем только запросы самого журнала (генератор, проверка, переоформление, план, урок) — не «свободный чат» с ИИ
    if (!AI_PREFIX.some((x) => prompt.startsWith(x))) throw E(400, "bad_prompt", "Неизвестный тип запроса");
    const kind = classify(prompt), L = limitsFor(u), used = usageOf(u.id)[kind] || 0, ai = aiAllowed(u);
    // v78: ниже «Максимума» — только банк (задания, проверка ответов, оформление); уроки, план и всё, что пишет нейросеть, — «Максимум»
    if (kind === "lessons" && !ai) throw E(402, "plan_required", quotaMsg(u, "lessons"));
    if (kind === "lessons") genCheck(u, 3); // v98: урок нейросетью = 3 генерации
    if (prompt.length > (kind === "aux" ? 80000 : 40000)) throw E(400, "bad_prompt", "Слишком длинный запрос");
    // что именно просят и сколько заданий выйдет — считаем на сервере по самому запросу
    const plan = kind === "tasks" ? bankPlan(prompt) || { mode: "pr", count: 1 } : null;
    if (plan && plan.count > MAX_PER_REQUEST) throw E(400, "too_many", `За один запрос — не больше ${MAX_PER_REQUEST} заданий`);
    if (plan && !isPro(u) && (plan.mode === "var" || plan.mode === "like")) throw E(402, "pro_only", "Полные варианты и «похожие на образец» доступны в Pro.");
    const pend = kind === "tasks" ? aiPending.get(u.id) || 0 : 0, left = L[kind] - used - pend;
    if (left <= 0 || (plan && plan.mode === "block" && left < plan.count)) throw E(402, "quota_exceeded", quotaMsg(u, kind));
    const release = aiAdmit(u.id);
    const hold = kind === "tasks" ? Math.min(left, plan ? plan.count : 1) : 0; // резервируем задания, пока запрос выполняется
    if (hold) aiPending.set(u.id, (aiPending.get(u.id) || 0) + hold);
    const ctl = new AbortController();
    res.on("close", () => { if (!res.writableEnded) ctl.abort(); });
    try {
      const u0 = USAGE.in + USAGE.out, real = !["mock", ""].includes(config.aiProvider);
      let value = await askJSON(prompt, b.tier, ctl.signal, u.id, { bankOnly: !ai });
      if (real && USAGE.in + USAGE.out === u0) release.refund(); // ответил банк — нейросеть не тратилась
      if (kind === "tasks") value = capTasks(value, left); // не больше, чем осталось в лимите
      addUsage(u.id, kind, units(kind, value));
      if (kind === "lessons" && real && USAGE.in + USAGE.out !== u0) genAdd(u.id, 3);
      if (kind === "tasks") { const g = genMeta(prompt); try { db.prepare("INSERT INTO gen_log(user_id,ts,exam,mode,n) VALUES(?,?,?,?,?)").run(u.id, now(), g.exam, g.mode, units(kind, value)); } catch (e) { console.error("gen_log", e.message); } }
      return send(res, 200, { value });
    } catch (e) {
      if (e instanceof AIError) {
        const st = { rate_limited: 429, cancelled: 499, invalid_json: 502, not_configured: 503, unavailable: 503, plan_required: 402, no_tasks: 409 }[e.code] || 502;
        throw E(st, e.code, e.message);
      }
      throw e;
    } finally { release(); if (hold) { const v = (aiPending.get(u.id) || 0) - hold; if (v > 0) aiPending.set(u.id, v); else aiPending.delete(u.id); } }
  }

  // ---- фото задачи → текст (для «похожих на образец») ----
  if (p === "/api/ocr" && m === "POST") {
    // v72: фото задачи нужно «Решению с ИИ» — по лимиту тарифа (на Старте и Pro — несколько пробных)
    const L = limitsFor(u), used = usageOf(u.id).photos || 0;
    if (!aiAllowed(u)) throw E(402, "plan_required", quotaMsg(u, "photos")); // v78: фото читает нейросеть — только «Максимум»
    if (used >= L.photos) throw E(402, "quota_exceeded", quotaMsg(u, "photos"));
    const b = await readJSON(req, 9 * 1024 * 1024); const mm = String(b.image || "").match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!mm) throw E(400, "bad_image", "Пришлите фото в формате JPEG или PNG");
    if (mm[2].length > 8e6) throw E(413, "too_large", "Фото слишком большое");
    if (photoBusy.has(u.id)) throw E(429, "rate_limited", "Предыдущее фото ещё распознаётся. Подождите немного."); // иначе параллельные запросы обходят лимит
    const release = aiAdmit(u.id); const ctl = new AbortController(); photoBusy.add(u.id);
    res.on("close", () => { if (!res.writableEnded) ctl.abort(); });
    try { const text = await recognizeImage(mm[1], mm[2], ctl.signal); addUsage(u.id, "photos", 1); return send(res, 200, { text, left: L.photos - used - 1 }); }
    catch (e) { if (e instanceof AIError) throw E({ not_configured: 503, unavailable: 503, no_text: 422, cancelled: 499, rate_limited: 429 }[e.code] || 502, e.code, e.message); throw e; }
    finally { release(); photoBusy.delete(u.id); }
  }

  // ---- v72: «Решение с ИИ» ----
  if (p === "/api/solve" && m === "POST") {
    const b = await readJSON(req, 60e3), L = limitsFor(u), ai = aiAllowed(u);
    // v78: поиск в банке без нейросети — на любом тарифе и не тратит лимит; нейросеть — только «Максимум»
    const kind = b.action === "find" && !ai ? null : (Object.hasOwn(KIND_OF, String(b.action)) && KIND_OF[b.action]) || null;
    if (kind && !ai) throw E(402, "plan_required", quotaMsg(u, kind));
    if (kind && (usageOf(u.id)[kind] || 0) >= (L[kind] || 0)) throw E(402, L[kind] ? "quota_exceeded" : "plan_required", quotaMsg(u, kind));
    const gen = b.action === "solve" || b.action === "like" ? 1 : 0; if (gen) genCheck(u, gen); // v98: генерации в день/месяц
    if (b.action === "ask") { if (!ai) throw E(402, "plan_required", quotaMsg(u, "solve")); helpCharge(u, true); } // v98: вопрос к решению отвечает лёгкая модель — из лимита помощника (только проверка)
    b.ai = ai; b.freeMax = isPro(u) ? 0 : Math.max(0, config.bankFreePages) * 20; // значения от клиента не принимаем
    if (!kind && bankMinute(u.id) > 60) throw E(429, "rate_limited", "Слишком много запросов подряд. Подождите минуту.");
    const release = kind || b.action === "ask" ? aiAdmit(u.id) : () => {}, ctl = new AbortController();
    res.on("close", () => { if (!res.writableEnded) ctl.abort(); });
    try {
      // v77: какой экзамен выбрал ученик (цель на главной) — одинаковые задачи бывают и в ОГЭ, и в ЕГЭ (планиметрия, выражения)
      try { const st = db.prepare("SELECT exam FROM study WHERE user_id=?").get(u.id); b.pref = st && isExam(st.exam) && u.role === "student" ? st.exam : ""; } catch { b.pref = ""; }
      const r = await runSolve(b, ctl.signal); if (r.kind && r.units) addUsage(u.id, r.kind, r.units);
      if (gen) genAdd(u.id, gen); if (b.action === "ask") helpCharge(u);
      const U = usageOf(u.id), left = (k) => Math.max(0, (L[k] || 0) - (U[k] || 0));
      return send(res, 200, { value: r.value, left: { search: left("search"), solve: left("solve"), photos: left("photos") } });
    } catch (e) {
      if (e instanceof SolveError) throw E(e.status, e.code, e.message);
      if (e instanceof AIError) throw E({ rate_limited: 429, cancelled: 499, invalid_json: 502, not_configured: 503, unavailable: 503 }[e.code] || 502, e.code, e.message);
      throw e;
    } finally { release(); }
  }

  // ---- файлы ----
  if (p === "/api/files" && m === "POST") {
    const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (!FILE_TYPES.has(type)) throw E(415, "bad_type", "Можно прикреплять PDF и изображения");
    const L = limitsFor(u), b = await readBody(req, 20 * 1024 * 1024);
    if (!b.length) throw E(400, "empty", "Файл пустой");
    if (storageUsed(u.id) + b.length > L.storageMb * 1e6) throw E(402, "storage_full", `Место для файлов закончилось (${L.storageMb} МБ).`);
    const id = A.newId(16), name = String(url.searchParams.get("name") || "").slice(0, 200);
    fs.writeFileSync(path.join(FILES, id), b);
    db.prepare("INSERT INTO files(id,user_id,name,type,size,created_at) VALUES(?,?,?,?,?,?)").run(id, u.id, name, type, b.length, now());
    return send(res, 200, { id, url: "/_blob/" + id, sizeBytes: b.length, contentType: type });
  }
  if (p === "/api/files" && m === "GET") return send(res, 200, { assets: db.prepare("SELECT id,name,type AS contentType,size AS sizeBytes,created_at FROM files WHERE user_id=?").all(u.id).map((f) => ({ ...f, url: "/_blob/" + f.id })) });
  const fm = p.match(/^\/api\/files\/([a-f0-9]{32})$/);
  if (fm && m === "DELETE") {
    const r = db.prepare("DELETE FROM files WHERE id=? AND user_id=?").run(fm[1], u.id);
    if (r.changes) fs.rmSync(path.join(FILES, fm[1]), { force: true });
    return send(res, 200, { deleted: !!r.changes });
  }

  // ---- оплата ----
  if (p === "/api/billing/checkout" && m === "POST") { const b = await readJSON(req, 10e3); return send(res, 200, await createCheckout(u, b.plan, String(b.promo || ""), normIp(ip(req)))); }
  // ---- промокоды ----
  if (p === "/api/promo/redeem" && m === "POST") { const b = await readJSON(req, 5e3); const r = P.redeem(u, b.code, normIp(ip(req))); return send(res, 200, { ...r, me: meJson(A.userById(u.id)) }); }
  if (p === "/api/promo/price" && m === "POST") { // цена тарифов с учётом промокода-скидки (для страницы оплаты)
    const b = await readJSON(req, 5e3); const out = {};
    for (const k of P.PLAN_KEYS) { try { const d = P.discountFor(u, b.code, k, normIp(ip(req))); out[k] = { percent: d.percent, price: Math.max(1, Math.round((PLANS[k].price() * (100 - d.percent)) / 100)) }; } catch (e) { if (e.code !== "bad_plan") throw e; } }
    return send(res, 200, { code: P.normCode(b.code), plans: out }); }
  if (p === "/api/billing/trial" && m === "POST") {
    // один пробный период на сеть за 30 дней: иначе его получают снова и снова, создавая новые аккаунты
    const other = db.prepare("SELECT 1 FROM user_ips i JOIN users x ON x.id=i.user_id WHERE i.ip=? AND x.id<>? AND x.trial_used=1 AND i.last_at>? LIMIT 1").get(normIp(ip(req)), u.id, now() - 30 * 864e5);
    if (other && !u.trial_used) throw E(409, "trial_used", "Пробный период уже использовали с этого интернет-подключения. Напишите в поддержку, если это ошибка.");
    const until = startTrial(u);
    if (!until) throw E(409, "trial_used", "Пробный период уже использован");
    return send(res, 200, meJson(A.userById(u.id)));
  }
  if (p === "/api/billing/request" && m === "POST") {
    const b = await readJSON(req, 10e3); const note = String(b.note || "").slice(0, 500); const tier = paidTier(b.tier);
    if (db.prepare("SELECT COUNT(*) n FROM pro_requests WHERE user_id=? AND created_at>?").get(u.id, now() - 864e5).n >= 5) throw E(429, "rate_limited", "Заявок за сутки уже достаточно — мы их увидим. Попробуйте завтра.");
    const cur = tierOf(u);
    const RK = { free: 0, pro: 1, max: 2, ultima: 3 }; // v98: Ультима — верхний
    if (RK[cur] >= RK[tier]) throw E(409, "already_pro", `У вас уже подключён ${TIER_NAME[cur]}`);
    const last = lastRequest(u.id);
    if (last && last.status === "new" && last.tier === tier) return send(res, 200, meJson(u));
    if (last && last.status === "new") db.prepare("UPDATE pro_requests SET status='replaced' WHERE user_id=? AND status='new'").run(u.id);
    db.prepare("INSERT INTO pro_requests(id,user_id,created_at,note,tier) VALUES(?,?,?,?,?)").run(A.newId(8), u.id, now(), note, tier);
    const cmd = `docker compose exec app node src/cli.js grant-${tier} ${u.email.replace(/[<>"']/g, "")} 30`;
    if (config.adminEmail && mailEnabled()) sendMail(config.adminEmail, `Заявка на ${TIER_NAME[tier]}: ${u.email}`,
      `Пользователь ${u.email} просит доступ к ${TIER_NAME[tier]}.${note ? "\nКомментарий: " + note : ""}\n\nОдобрить или отклонить на сайте: ${config.publicUrl}/admin.html#requests\n\nИли командой на сервере:\n${cmd}`,
      `<p>Пользователь <b>${u.email.replace(/</g, "")}</b> просит доступ к ${TIER_NAME[tier]}.</p>${note ? `<p>Комментарий: ${note.replace(/</g, "&lt;")}</p>` : ""}<p><a href="${config.publicUrl}/admin.html#requests" style="display:inline-block;background:#5A46DE;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold">Открыть заявки</a></p><p style="color:#5F6388;font-size:14px">Или командой на сервере:<br><code>${cmd}</code></p>`).catch((e) => console.error("mail", e.message));
    return send(res, 200, meJson(u));
  }
  if (p === "/api/billing/status" && m === "GET") {
    let pid = String(url.searchParams.get("id") || "");
    if (!pid && /^\d{1,12}$/.test(url.searchParams.get("inv") || "")) { const row = db.prepare("SELECT id FROM payments WHERE inv=? AND user_id=?").get(+url.searchParams.get("inv"), u.id); pid = row ? row.id : ""; } // v96: возврат со страницы Робокассы — по номеру счёта
    const st = await refreshPayment(u.id, pid);
    return send(res, 200, { status: st, me: meJson(A.userById(u.id)) });
  }

  throw E(404, "not_found", "Не найдено");
}

// «Отчёт для родителей» — страница по закрытой ссылке /r/<token>: без входа, без скриптов, не индексируется и не кэшируется
const REPORT_CSP = (anc) => ["default-src 'none'", "style-src 'self'", "font-src 'self'", "img-src 'self' data:", "base-uri 'none'", "form-action 'none'", `frame-ancestors ${anc}`].join("; ");
function sendReport(req, res, status, html, preview = false) {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store, max-age=0", pragma: "no-cache", "x-robots-tag": "noindex, nofollow, noarchive", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff",
    "x-frame-options": preview ? "SAMEORIGIN" : "DENY", "content-security-policy": REPORT_CSP(preview ? "'self'" : "'none'"), "cross-origin-opener-policy": "same-origin", "cross-origin-resource-policy": "same-origin",
    "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()", ...(HSTS ? { "strict-transport-security": HSTS } : {}) });
  res.end(req.method === "HEAD" ? undefined : html);
}
function serveReport(req, res, token, url) {
  const a = ip(req);
  if (A.loginThrottled("pr:" + a, 120)) return sendReport(req, res, 429, notFoundHtml().replace("Ссылка не работает", "Слишком много запросов").replace(/<p>[^<]*<\/p>/, "<p>Подождите несколько минут и обновите страницу.</p>"));
  A.loginFailed("pr:" + a); // считаем каждое открытие: перебирать ссылки бессмысленно (128 бит), но и долбить сервер нельзя
  if (ipBlock(a)) return sendReport(req, res, 403, notFoundHtml());
  const html = publicHtml(token, url.searchParams.get("p"));
  return sendReport(req, res, html ? 200 : 404, html || notFoundHtml());
}

// v131: «Страница репетитора» /t/<slug> — открытая, индексируется (если опубликована), без скриптов, строгая CSP
const TPAGE_CSP = ["default-src 'none'", "style-src 'self'", "font-src 'self'", "img-src 'self' data:", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join("; ");
function sendTpage(req, res, status, html) {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", ...(status === 200 ? {} : { "x-robots-tag": "noindex" }), "referrer-policy": "strict-origin-when-cross-origin", "x-content-type-options": "nosniff",
    "x-frame-options": "DENY", "content-security-policy": TPAGE_CSP, "cross-origin-opener-policy": "same-origin", "cross-origin-resource-policy": "same-origin",
    "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()", ...(HSTS ? { "strict-transport-security": HSTS } : {}) });
  res.end(req.method === "HEAD" ? undefined : html);
}
function serveTpage(req, res, slug) {
  const a = ip(req);
  if (A.loginThrottled("tp:" + a, 120)) return sendTpage(req, res, 429, TP.notFoundHtml().replace("Страница не найдена", "Слишком много запросов").replace(/<p>[^<]*<\/p>/, "<p>Подождите несколько минут и обновите страницу.</p>"));
  A.loginFailed("tp:" + a);
  if (ipBlock(a)) return sendTpage(req, res, 403, TP.notFoundHtml());
  const html = TP.publicPage(slug);
  return sendTpage(req, res, html ? 200 : 404, html || TP.notFoundHtml());
}
function serveTpagePhoto(req, res, name) {
  const a = ip(req);
  if (A.loginThrottled("tpi:" + a, 300)) return send(res, 429, "Слишком много запросов");
  A.loginFailed("tpi:" + a);
  const f = TP.photoFor(name, A.sessionUser(A.readCookie(req, "sid")));
  if (!f) return send(res, 404, "Не найдено");
  res.writeHead(200, { "content-type": f.type, "content-length": f.buf.length, "cache-control": f.public ? "public, max-age=86400" : "private, no-store", "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; sandbox", "content-disposition": "inline", "cross-origin-resource-policy": "cross-origin" });
  res.end(req.method === "HEAD" ? undefined : f.buf);
}

function serveBlob(req, res, id) {
  const u = A.sessionUser(A.readCookie(req, "sid"));
  if (!u) return send(res, 401, "Войдите в аккаунт");
  if (isBlocked(u) || (ipBlock(ip(req)) && !isAdmin(u))) return send(res, 403, "Доступ ограничен");
  const f = db.prepare("SELECT * FROM files WHERE id=? AND user_id=?").get(id, u.id);
  if (!f) return send(res, 404, "Файл не найден");
  res.writeHead(200, {
    "content-type": f.type, "content-length": f.size, "cache-control": "private, max-age=3600",
    "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.name || "file")}`,
    "x-content-type-options": "nosniff", "x-frame-options": "SAMEORIGIN",
  });
  fs.createReadStream(path.join(FILES, f.id)).pipe(res);
}

const escH = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/** Подставляет реквизиты в юридические страницы; не заполненные в настройках поля видны жёлтой пометкой */
const rub = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
export function legalPage(html) {
  const L = config.legal, mailAddr = (config.mail.from.match(/<([^>]+)>/) || [, config.mail.from])[1] || "";
  const V = { LEGAL_NAME: L.name, LEGAL_INN: L.inn, LEGAL_STATUS: L.status, LEGAL_DATE: L.date, SUPPORT_EMAIL: L.email || mailAddr, SUPPORT_CONTACT: config.supportContact, SITE: config.publicUrl.replace(/^https?:\/\//, ""), HOSTING: L.hosting, MAIL_SERVICE: L.mailService, PAY_SERVICE: L.payService,
    // v108: цены в оферте берутся из тех же настроек, что и страница «Тариф», — не расходятся
    P_PRO_M: rub(config.priceMonth), P_PRO_Y: rub(config.priceYear), P_MAX_M: rub(config.priceMaxMonth), P_MAX_Y: rub(config.priceMaxYear), P_ULT_M: rub(config.priceUltimaMonth), P_ULT_Y: rub(config.priceUltimaYear) };
  return html.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (V[k] ? escH(V[k]) : `<span class="fill">укажите ${k} в server/.env</span>`));
}
/** v151: превью ссылки в Telegram, VK, WhatsApp. Они не понимают относительный og:image («/img/og-tutor.jpg») — картинки в превью нет.
 *  Делаем og:image, og:url и twitter:image полными адресами (PUBLIC_URL), добавляем og:url и twitter:card, если их нет. Без og-тегов — null. */
export function absOg(html, rel, base = config.publicUrl) {
  if (!/<meta\s+property="og:/i.test(html)) return null;
  const B = String(base || "").replace(/\/+$/, ""), abs = (u) => (!u || /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith("//") ? u : B + (u.startsWith("/") ? "" : "/") + u);
  let h = html.replace(/(<meta\s+(?:property|name)="(?:og:image(?::secure_url)?|og:url|twitter:image)"\s+content=")([^"]*)(")/gi, (m, a, u, z) => a + abs(u) + z);
  const add = [];
  if (!/<meta\s+property="og:url"/i.test(h)) add.push(`<meta property="og:url" content="${escH(B + (rel === "/index.html" ? "/" : rel))}">`);
  if (!/<meta\s+name="twitter:card"/i.test(h)) add.push(`<meta name="twitter:card" content="summary_large_image">`);
  const img = h.match(/<meta\s+property="og:image"\s+content="([^"]*)"/i);
  if (img && !/<meta\s+name="twitter:image"/i.test(h)) add.push(`<meta name="twitter:image" content="${img[1]}">`);
  if (add.length) { const at = h.search(/<meta\s+property="og:[^>]*>(?![\s\S]*<meta\s+property="og:)/i); // после последнего og-тега
    if (at >= 0) { const end = h.indexOf(">", at) + 1; h = h.slice(0, end) + "\n" + add.join("\n") + h.slice(end); } else h = h.replace(/<\/head>/i, add.join("\n") + "\n</head>"); }
  return h;
}
const ogCache = new Map();
function ogPage(file, st, rel) {
  const key = `${file}|${st.mtimeMs}|${st.size}|${config.publicUrl}`, c = ogCache.get(file);
  if (c && c.key === key) return c.v;
  const raw = fs.readFileSync(file, "utf8"), html = /<meta\s+property="og:/i.test(raw) ? absOg(raw, rel) : null;
  const v = html ? { html, tag: crypto.createHash("sha1").update(config.publicUrl).digest("hex").slice(0, 8) } : null;
  ogCache.set(file, { key, v }); return v;
}
// v151: быстрее первая загрузка. 1) В index.html адреса своих /js/*.js и /css/*.css получают ?v=<хеш содержимого>; такой адрес
// отдаётся с кэшем на год (immutable): новая версия файла = новый адрес. Без ?v= всё как раньше (no-cache + ETag).
// 2) Текстовые файлы сжимаются (brotli, иначе gzip) и хранятся сжатыми в памяти до изменения файла. Caddy уже сжатое не трогает.
const VER = new Map(), ZC = new Map(), ZIP_EXT = /^\.(js|css|html|json|svg|txt|webmanifest|xml|mjs)$/;
function verOf(file) {
  try { const st = fs.statSync(file); if (!st.isFile()) return ""; const key = st.size + ":" + st.mtimeMs, c = VER.get(file); if (c && c.key === key) return c.v;
    const v = crypto.createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 10); VER.set(file, { key, v }); return v; } catch { return ""; }
}
const verUrl = (u) => { const f = path.resolve(ROOT, "." + u); if (!f.startsWith(ROOT + path.sep)) return u; const v = verOf(f); return v ? u + "?v=" + v : u; };
// шрифты не версионируем: адрес в fonts.css и в preload должен совпадать
const versionHtml = (html) => html.replace(/(\s(?:src|href|data-lazy|data-rus)=")([^"]+)"/g, (m, a, val) => a + val.replace(/(^|\s)(\/(?:js|css)\/[\w./-]+\.(?:js|css))(?=\s|$)/g, (mm, sp, u) => sp + verUrl(u)) + '"');
let appHtml = null;
function appPage(file, st) {
  const k = st.size + ":" + st.mtimeMs; if (appHtml && appHtml.k === k && Date.now() - appHtml.t < 2000) return appHtml;
  const html = versionHtml(fs.readFileSync(file, "utf8")), tag = crypto.createHash("sha1").update(html).digest("hex").slice(0, 16);
  if (!(appHtml && appHtml.tag === tag)) appHtml = { k, t: Date.now(), html, tag, z: {} }; else Object.assign(appHtml, { k, t: Date.now() });
  return appHtml;
}
const encOf = (req) => { const ae = String(req.headers["accept-encoding"] || ""); return /\bbr\b/.test(ae) ? "br" : /\bgzip\b/.test(ae) ? "gzip" : ""; };
const pack = (buf, enc) => (enc === "br" ? zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } }) : zlib.gzipSync(buf, { level: 9 }));
function packedFile(file, st, enc) {
  const k = file + "|" + enc, key = st.size + ":" + st.mtimeMs, c = ZC.get(k); if (c && c.key === key) return c.buf;
  const buf = pack(fs.readFileSync(file), enc); ZC.set(k, { key, buf }); return buf;
}
function serveStatic(req, res, url) {
  let rel; try { rel = decodeURIComponent(url.pathname); } catch { return send(res, 400, "Неверный адрес"); }
  if (rel.includes("\0")) return send(res, 400, "Неверный адрес");
  if (rel === "/") rel = "/index.html";
  const file = path.resolve(ROOT, "." + rel);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, "Не найдено");
  const ext = path.extname(file).toLowerCase();
  const h = { "content-type": MIME[ext] || "application/octet-stream", "x-content-type-options": "nosniff", "referrer-policy": "same-origin" };
  if (ext === ".html") Object.assign(h, { "content-security-policy": CSP, "x-frame-options": "SAMEORIGIN", "cache-control": "no-cache", "cross-origin-opener-policy": "same-origin", "permissions-policy": "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=()" });
  // v43: свой JS и CSS отдаём с проверкой версии при каждом открытии (ETag → 304), иначе после обновления браузер
  // до часа показывал старые скрипты. Библиотеки в /vendor и шрифты/картинки не меняются — их можно держать в кэше сутки.
  else h["cache-control"] = rel.startsWith("/vendor/") || /\.(woff2?|ttf|png|jpg|jpeg|svg|ico|webp)$/.test(ext) ? "public, max-age=86400" : "no-cache";
  const vq = url.searchParams.get("v"); // v151: адрес с версией содержимого — кэш на год
  if (vq && ext !== ".html" && /^[0-9a-f]{10}$/.test(vq) && vq === verOf(file)) h["cache-control"] = "public, max-age=31536000, immutable";
  if (rel === "/survey.html") h["x-robots-tag"] = "noindex, nofollow"; // v153: страница опроса не для поисковиков
  if (config.publicUrl.startsWith("https://")) h["strict-transport-security"] = "max-age=31536000; includeSubDomains";
  // v78: оферта и политика — реквизиты исполнителя подставляются из server/.env (LEGAL_NAME, LEGAL_INN …), чтобы не править HTML
  if (rel.startsWith("/legal/") && ext === ".html") { h["cache-control"] = "no-cache"; res.writeHead(200, h); return res.end(legalPage(fs.readFileSync(file, "utf8"))); }
  const st = fs.statSync(file); let etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  // v151: страницы с превью для соцсетей (welcome.html, level.html) — og:image/og:url полными адресами, иначе Telegram/VK/WhatsApp показывают ссылку без картинки
  const og = ext === ".html" ? ogPage(file, st, rel) : null;
  if (og) etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}-og${og.tag}"`; // адрес сайта сменился — меняется и ETag
  h.etag = etag; h["last-modified"] = st.mtime.toUTCString();
  const app = rel === "/index.html" && !og; // v151: index.html зависит и от версий скриптов — сверяем только по своему ETag
  if (app) delete h["last-modified"];
  if (!app && req.headers["if-none-match"] === etag) { res.writeHead(304, h); return res.end(); }
  if (og) { h["content-length"] = Buffer.byteLength(og.html); res.writeHead(200, h); return res.end(req.method === "HEAD" ? undefined : og.html); }
  // v151: сжатие; файлы больше 8 МБ и уже сжатые форматы — как раньше
  const enc = ZIP_EXT.test(ext) && st.size > 1024 && st.size < 8e6 ? encOf(req) : "";
  if (app) {
    const A = appPage(file, st); h.etag = `W/"app-${A.tag}${enc ? "-" + enc : ""}"`; h.vary = "Accept-Encoding";
    if (req.headers["if-none-match"] === h.etag) { res.writeHead(304, h); return res.end(); }
    const body = enc ? (A.z[enc] ||= pack(Buffer.from(A.html), enc)) : Buffer.from(A.html);
    if (enc) h["content-encoding"] = enc; h["content-length"] = body.length; res.writeHead(200, h); return res.end(req.method === "HEAD" ? undefined : body);
  }
  if (enc) {
    h.vary = "Accept-Encoding"; h.etag = etag.replace(/"$/, "-" + enc + '"');
    if (req.headers["if-none-match"] === h.etag) { res.writeHead(304, h); return res.end(); }
    const body = packedFile(file, st, enc); h["content-encoding"] = enc; h["content-length"] = body.length; res.writeHead(200, h); return res.end(req.method === "HEAD" ? undefined : body);
  }
  res.writeHead(200, h);
  fs.createReadStream(file).pipe(res);
}

// v95: адреса, с которых ЮKassa шлёт уведомления (yookassa.ru/developers/using-api/webhooks). YK_WEBHOOK_ANY_IP=1 — отключить проверку
const YK_NETS = ["185.71.76.0/27", "185.71.77.0/27", "77.75.153.0/25", "77.75.156.11/32", "77.75.156.35/32", "77.75.154.128/25"];
const v4 = (a) => a.split(".").reduce((n, x) => n * 256 + (+x), 0);
function ykSource(addr) {
  if (process.env.YK_WEBHOOK_ANY_IP === "1") return true;
  const a = String(addr || "").replace(/^::ffff:/i, "");
  if (/^2a02:5180:/i.test(a)) return true;
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(a)) return false;
  return YK_NETS.some((n) => { const [base, bits] = n.split("/"); const m = bits === "32" ? 0xffffffff : (0xffffffff << (32 - +bits)) >>> 0; return ((v4(a) & m) >>> 0) === ((v4(base) & m) >>> 0); });
}
export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    try {
      if (url.pathname.startsWith("/api/")) {
        if (url.pathname === "/api/billing/robokassa" && (req.method === "POST" || req.method === "GET")) {
          // v96: уведомление Робокассы об оплате (Result URL). Подлинность — подпись паролем №2, плюс сверка счёта и суммы
          if (A.loginThrottled("rk:" + ip(req), 300)) { res.writeHead(429, { "content-type": "text/plain; charset=utf-8" }); return res.end("rate limited"); }
          A.loginFailed("rk:" + ip(req));
          let params = Object.fromEntries(url.searchParams);
          if (req.method === "POST") { const raw = (await readBody(req, 20e3)).toString("utf8"); const ct = String(req.headers["content-type"] || ""); params = { ...params, ...(ct.includes("json") ? (() => { try { return JSON.parse(raw) || {}; } catch { return {}; } })() : Object.fromEntries(new URLSearchParams(raw))) }; }
          const r = handleRobokassa(params);
          res.writeHead(r.ok ? 200 : 400, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }); return res.end(r.text);
        }
        if (url.pathname === "/api/billing/webhook" && req.method === "POST") {
          // уведомления ЮKassa перепроверяются запросом к её API — не даём использовать адрес для «накачки» запросов
          if (!ykSource(ip(req))) return send(res, 403, { ok: false }); // v95: уведомления принимаем только с адресов ЮKassa
          if (A.loginThrottled("wh:" + ip(req), 300)) return send(res, 429, { ok: false });
          A.loginFailed("wh:" + ip(req));
          const b = await readJSON(req, 100e3);
          const r = await handleWebhook(b).catch(() => ({ ok: false }));
          return send(res, r.ok ? 200 : 400, r);
        }
        return await api(req, res, url);
      }
      const rm = url.pathname.match(/^\/r\/([^/]{1,64})$/);
      if (rm && (req.method === "GET" || req.method === "HEAD")) return serveReport(req, res, rm[1], url);
      const jm = url.pathname.match(/^\/j\/([^/]{1,64})\/?$/); // v133: приглашение ученика
      if (jm && (req.method === "GET" || req.method === "HEAD")) { const a = ip(req); if (A.loginThrottled("jv:" + a, 120)) return sendReport(req, res, 429, invitePage("").html); A.loginFailed("jv:" + a); const r = invitePage(jm[1]); return sendReport(req, res, r.status, r.html); }
      const sm = url.pathname.match(/^\/s\/([a-z0-9_-]{1,32})\/?$/i); // v153: короткая ссылка на опрос
      if (sm && (req.method === "GET" || req.method === "HEAD")) { res.writeHead(302, { location: `/survey.html?id=${sm[1].toLowerCase()}`, "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "same-origin" }); return res.end(); }
      const tm = url.pathname.match(/^\/t\/([^/]{1,64})\/?$/);
      if (tm && (req.method === "GET" || req.method === "HEAD")) return serveTpage(req, res, tm[1]);
      const tpm = url.pathname.match(/^\/tp\/([a-f0-9]{32}\.(?:jpg|png|webp))$/);
      if (tpm && (req.method === "GET" || req.method === "HEAD")) return serveTpagePhoto(req, res, tpm[1]);
      if ((url.pathname === "/sitemap.xml" || url.pathname === "/robots.txt") && (req.method === "GET" || req.method === "HEAD")) {
        const xml = url.pathname === "/sitemap.xml";
        res.writeHead(200, { "content-type": xml ? "application/xml; charset=utf-8" : "text/plain; charset=utf-8", "cache-control": "public, max-age=600", "x-content-type-options": "nosniff" });
        return res.end(req.method === "HEAD" ? undefined : xml ? TP.sitemapXml() : TP.robotsTxt());
      }
      const bm = url.pathname.match(/^\/_blob\/([a-f0-9]{32})$/);
      if (bm && req.method === "GET") return serveBlob(req, res, bm[1]);
      if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res, url);
      send(res, 405, "Метод не поддерживается");
    } catch (e) {
      if (e instanceof HttpError || (Number.isInteger(e?.status) && e.status >= 400 && e.status < 600)) return send(res, e.status, { code: e.code || "bad_request", message: e.message, ...(e.extra || {}) });
      console.error(new Date().toISOString(), req.method, url.pathname, e);
      if (!res.headersSent) send(res, 500, { code: "server_error", message: "Ошибка сервера" });
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  for (const w of assertProductionSafe()) console.warn("⚠️ ", w);
  startBackups(); SV.startSurveys(); startReminders(); startVariants(); startOralCleanup(); // v63: напоминания ученикам. startNews() отключён в v43: лента сторонних новостей убрана из интерфейса
  createServer().listen(config.port, config.host, () => console.log(`Scorly: ${config.publicUrl} (порт ${config.port}, ИИ: ${config.aiProvider})`));
}
