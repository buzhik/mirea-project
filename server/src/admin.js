// Управление сервисом с сайта: заявки на тарифы, выдача/отключение тарифов,
// блокировка аккаунтов и IP-адресов, журнал действий администратора.
import * as PR from "./promo.js";
import * as SV from "./survey.js"; // v153: опросы
import fs from "node:fs";
import path from "node:path";
import { db, now, month } from "./db.js";
import { config } from "./config.js";
import { isAdmin, extendPlan, TIER_NAME, tierOf } from "./plans.js";
import { dropAllSessions, rememberBeforeDelete } from "./auth.js";
import { notify, planGrantedLetter, planRevokedLetter, requestDeclinedLetter, blockedLetter, unblockedLetter } from "./mail.js";

const Err = (status, code, message, extra) => Object.assign(new Error(message), { status, code, extra });
const FILES = path.resolve(config.dataDir, "files");
const site = () => config.publicUrl;

// ---------- IP-адреса ----------
export const normIp = (ip) => String(ip || "").trim().replace(/^::ffff:/i, "").slice(0, 64);
const validIp = (ip) => /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) || (/^[0-9a-f:]+$/i.test(ip) && ip.includes(":"));

const seen = new Map();
/** Запомнить, с какого адреса заходил пользователь (пишем в базу не чаще раза в 10 минут) */
export function touchIp(uid, ip0) {
  const ip = normIp(ip0); if (!uid || !ip) return;
  const k = uid + "|" + ip, t = now();
  if (t - (seen.get(k) || 0) < 10 * 60e3) return;
  if (seen.size > 50000) seen.clear();
  seen.set(k, t);
  db.prepare(`INSERT INTO user_ips(user_id,ip,first_at,last_at) VALUES(?,?,?,?)
    ON CONFLICT(user_id,ip) DO UPDATE SET last_at=excluded.last_at, hits=hits+1`).run(uid, ip, t, t);
  db.prepare("UPDATE users SET last_seen=? WHERE id=?").run(t, uid);
}

let ipCache = null, ipAt = 0; // кэш на минуту (команды из консоли меняют базу в обход сервера)
const ipMap = () => { if (!ipCache || now() - ipAt > 60e3) { ipCache = new Map(db.prepare("SELECT ip,reason,created_at FROM ip_blocks").all().map((r) => [r.ip, r])); ipAt = now(); } return ipCache; };
/** Заблокирован ли адрес: запись блокировки или null */
export const ipBlock = (ip) => ipMap().get(normIp(ip)) || null;

const support = () => config.supportContact || "";
/** Ошибка «аккаунт заблокирован» — с причиной, чтобы показать плашку */
export const blockedError = (u) => Err(403, "blocked", "Аккаунт заблокирован" + (u.blocked_reason ? ": " + u.blocked_reason : ""), { reason: u.blocked_reason || "", at: u.blocked_at, support: support() });
export const ipBlockedError = (b) => Err(403, "ip_blocked", "Доступ с вашего адреса ограничен", { reason: b.reason || "", at: b.created_at, support: support() });
export const isBlocked = (u) => !!u && u.blocked_at > 0 && !isAdmin(u);

// ---------- журнал ----------
function log(adm, action, target, details) {
  db.prepare("INSERT INTO admin_log(ts,admin,action,target,details) VALUES(?,?,?,?,?)").run(now(), adm.email, action, target || "", details ? JSON.stringify(details) : "");
}

// ---------- выборки ----------
const userById = (id) => db.prepare("SELECT * FROM users WHERE id=?").get(String(id || ""));
const mustUser = (id) => { const u = userById(id); if (!u) throw Err(404, "not_found", "Пользователь не найден"); return u; };
const lastIp = db.prepare("SELECT ip FROM user_ips WHERE user_id=? ORDER BY last_at DESC LIMIT 1");
function row(u, t = now()) {
  const tier = tierOf(u);
  return { id: u.id, email: u.email, name: `${u.first_name || ""} ${u.last_name || ""}`.trim(), role: u.role === "student" ? "student" : "tutor", created: u.created_at, tier, until: u.plan_until > t ? u.plan_until : 0, admin: isAdmin(u),
    blocked: u.blocked_at > 0 ? { at: u.blocked_at, reason: u.blocked_reason } : null, lastSeen: u.last_seen || 0,
    lastIp: lastIp.get(u.id)?.ip || "", trialUsed: !!u.trial_used };
}

function summary() {
  const t = now(), c = (q, ...a) => db.prepare(q).get(...a).n;
  return {
    users: c("SELECT COUNT(*) n FROM users"),
    students: c("SELECT COUNT(*) n FROM users WHERE role='student'"),
    tutors: c("SELECT COUNT(*) n FROM users WHERE role<>'student'"),
    pro: c("SELECT COUNT(*) n FROM users WHERE plan_until>? AND tier NOT IN ('ultima','max')", t),
    ultima: c("SELECT COUNT(*) n FROM users WHERE plan_until>? AND tier='ultima'", t),
    max: c("SELECT COUNT(*) n FROM users WHERE plan_until>? AND tier='max'", t),
    blocked: c("SELECT COUNT(*) n FROM users WHERE blocked_at>0"),
    requests: c("SELECT COUNT(*) n FROM pro_requests WHERE status='new'"),
    feedback: c("SELECT COUNT(*) n FROM feedback WHERE status='new'"),
    surveyAlerts: SV.alertsCount(), // v153: открытые опросы, у которых почти закончились промокоды
    ipBlocks: c("SELECT COUNT(*) n FROM ip_blocks"),
    active7: c("SELECT COUNT(*) n FROM users WHERE last_seen>?", t - 7 * 864e5),
    new7: c("SELECT COUNT(*) n FROM users WHERE created_at>?", t - 7 * 864e5),
    revenue: c("SELECT COALESCE(SUM(amount),0) n FROM payments WHERE status='succeeded' AND created_at>=?", Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)),
  };
}

// ---------- аналитика: кто ученик, кто репетитор, кто чем пользуется ----------
const roleKey = (r) => (r === "student" ? "student" : "tutor");
const dayStr = (t) => new Date(t).toISOString().slice(0, 10);
const byRole = (rows) => { const o = { student: 0, tutor: 0 }; for (const r of rows) o[roleKey(r.role)] += r.n; return o; };
/** Самые используемые разделы каждого пользователя за 30 дней: Map(user_id → [[раздел, открытий], …]) */
function usesMap(ids) {
  const from = dayStr(now() - 29 * 864e5), M = new Map();
  for (const r of db.prepare("SELECT user_id, sec, SUM(n) n FROM activity WHERE day>=? GROUP BY user_id, sec ORDER BY n DESC").all(from)) {
    if (ids && !ids.has(r.user_id)) continue;
    const L = M.get(r.user_id) || []; L.push([r.sec, r.n]); M.set(r.user_id, L);
  }
  return M;
}
function analytics(d0) {
  const D = [7, 30, 90].includes(+d0) ? +d0 : 30, t = now(), from = dayStr(t - (D - 1) * 864e5), fromTs = Date.parse(from + "T00:00:00Z");
  const q = (sql, ...a) => db.prepare(sql).all(...a);
  const regs = {}, dau = {};
  for (const r of q("SELECT date(created_at/1000,'unixepoch') d, role, COUNT(*) n FROM users WHERE created_at>=? GROUP BY d, role", fromTs)) (regs[r.d] ||= { student: 0, tutor: 0 })[roleKey(r.role)] += r.n;
  for (const r of q("SELECT a.day d, u.role, COUNT(DISTINCT a.user_id) n FROM activity a JOIN users u ON u.id=a.user_id WHERE a.day>=? GROUP BY a.day, u.role", from)) (dau[r.d] ||= { student: 0, tutor: 0 })[roleKey(r.role)] += r.n;
  const daysL = []; for (let i = D - 1; i >= 0; i--) { const d = dayStr(t - i * 864e5); daysL.push({ d, reg: regs[d] || { student: 0, tutor: 0 }, act: dau[d] || { student: 0, tutor: 0 } }); }
  const sec = {};
  for (const r of q("SELECT a.sec, u.role, COUNT(DISTINCT a.user_id) users, SUM(a.n) opens FROM activity a JOIN users u ON u.id=a.user_id WHERE a.day>=? GROUP BY a.sec, u.role", from))
    (sec[r.sec] ||= { student: { users: 0, opens: 0 }, tutor: { users: 0, opens: 0 } })[roleKey(r.role)] = { users: r.users, opens: r.opens };
  const gens = { student: { req: 0, n: 0, ege: 0, oge: 0, base: 0, modes: {} }, tutor: { req: 0, n: 0, ege: 0, oge: 0, base: 0, modes: {} } };
  for (const r of q("SELECT u.role, g.exam, g.mode, COUNT(*) req, COALESCE(SUM(g.n),0) n FROM gen_log g JOIN users u ON u.id=g.user_id WHERE g.ts>=? GROUP BY u.role, g.exam, g.mode", fromTs)) {
    const x = gens[roleKey(r.role)]; x.req += r.req; x.n += r.n; if (r.exam === "oge") x.oge += r.req; else if (r.exam === "base") x.base += r.req; else x.ege += r.req; // v102: ЕГЭ база x.modes[r.mode] = (x.modes[r.mode] || 0) + r.req;
  }
  const top = q("SELECT a.user_id id, SUM(a.n) opens, COUNT(DISTINCT a.day) days, MAX(a.last_at) last FROM activity a WHERE a.day>=? GROUP BY a.user_id ORDER BY opens DESC LIMIT 20", from);
  const ids = new Set(top.map((x) => x.id)), um = usesMap(ids);
  return {
    days: D,
    roles: byRole(q("SELECT role, COUNT(*) n FROM users GROUP BY role")),
    paid: byRole(q("SELECT role, COUNT(*) n FROM users WHERE plan_until>? GROUP BY role", t)),
    newIn: byRole(q("SELECT role, COUNT(*) n FROM users WHERE created_at>=? GROUP BY role", fromTs)),
    activeIn: byRole(q("SELECT u.role, COUNT(DISTINCT a.user_id) n FROM activity a JOIN users u ON u.id=a.user_id WHERE a.day>=? GROUP BY u.role", from)),
    active7: byRole(q("SELECT role, COUNT(*) n FROM users WHERE last_seen>? GROUP BY role", t - 7 * 864e5)),
    series: daysL, sections: sec, gens,
    top: top.map((x) => { const u = userById(x.id); return u ? { ...row(u, t), opens: x.opens, days: x.days, last: x.last, uses: (um.get(x.id) || []).slice(0, 4) } : null; }).filter(Boolean),
  };
}

function requests(all) {
  const rows = db.prepare(`SELECT r.id, r.created_at, r.status, r.note, r.tier, r.decided_at, r.answer, u.id uid FROM pro_requests r JOIN users u ON u.id=r.user_id
    WHERE ${all ? "r.status!='replaced'" : "r.status='new'"} ORDER BY (r.status='new') DESC, r.created_at DESC LIMIT 300`).all();
  const t = now();
  return rows.map((r) => ({ id: r.id, at: r.created_at, status: r.status, note: r.note || "", tier: r.tier || "pro", decidedAt: r.decided_at || 0, answer: r.answer || "", user: row(userById(r.uid), t) }));
}

function users(q, f) {
  const t = now(), s = String(q || "").trim().toLowerCase();
  let L = db.prepare("SELECT * FROM users ORDER BY created_at DESC").all();
  if (s) {
    const byIp = new Set(db.prepare("SELECT user_id FROM user_ips WHERE ip LIKE ?").all(s.replace(/[%_]/g, "") + "%").map((r) => r.user_id));
    L = L.filter((u) => u.email.toLowerCase().includes(s) || `${u.first_name} ${u.last_name}`.toLowerCase().includes(s) || byIp.has(u.id));
  }
  const um = usesMap();
  L = L.map((u) => ({ ...row(u, t), uses: (um.get(u.id) || []).slice(0, 3) }));
  const F = { paid: (x) => x.tier !== "free" && !x.admin, pro: (x) => x.tier === "pro", ultima: (x) => x.tier === "ultima" && !x.admin, max: (x) => x.tier === "max" && !x.admin, free: (x) => x.tier === "free", blocked: (x) => !!x.blocked, admin: (x) => x.admin, student: (x) => x.role === "student", tutor: (x) => x.role === "tutor" };
  if (F[f]) L = L.filter(F[f]);
  return { users: L.slice(0, 500), total: L.length };
}

function userCard(id) {
  const u = mustUser(id), t = now(), mon = month();
  const ips = db.prepare("SELECT ip, first_at, last_at, hits FROM user_ips WHERE user_id=? ORDER BY last_at DESC LIMIT 30").all(u.id).map((r) => ({
    ip: r.ip, first: r.first_at, last: r.last_at, hits: r.hits, blocked: !!ipBlock(r.ip),
    others: db.prepare("SELECT u.email FROM user_ips i JOIN users u ON u.id=i.user_id WHERE i.ip=? AND i.user_id!=? LIMIT 10").all(r.ip, u.id).map((x) => x.email),
  }));
  const usage = {}; for (const r of db.prepare("SELECT kind,n FROM usage WHERE user_id=? AND month=?").all(u.id, mon)) usage[r.kind] = r.n;
  const gens = db.prepare("SELECT COUNT(*) req, COALESCE(SUM(n),0) n FROM gen_log WHERE user_id=?").get(u.id);
  const store = db.prepare("SELECT COUNT(*) c, COALESCE(SUM(size),0) s FROM files WHERE user_id=?").get(u.id);
  const kv = db.prepare("SELECT COUNT(*) c, MAX(updated_at) last FROM kv WHERE user_id=?").get(u.id);
  const activity = db.prepare("SELECT sec, SUM(n) n, COUNT(DISTINCT day) days, MAX(last_at) last FROM activity WHERE user_id=? GROUP BY sec ORDER BY n DESC").all(u.id);
  const days30 = db.prepare("SELECT COUNT(DISTINCT day) n FROM activity WHERE user_id=? AND day>=?").get(u.id, dayStr(t - 29 * 864e5)).n;
  const gensBy = db.prepare("SELECT exam, mode, COUNT(*) req, COALESCE(SUM(n),0) n FROM gen_log WHERE user_id=? GROUP BY exam, mode").all(u.id);
  return {
    user: row(u, t), ips, usage, activity, days30, gensBy, gens, files: { count: store.c, mb: Math.round(store.s / 1e5) / 10 }, dataUpdated: kv.last || 0,
    sessions: db.prepare("SELECT COUNT(*) n FROM sessions WHERE user_id=? AND expires_at>?").get(u.id, t).n,
    requests: db.prepare("SELECT id, created_at at, status, tier, note, answer, decided_at FROM pro_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 20").all(u.id),
    payments: db.prepare("SELECT plan, amount, status, created_at at FROM payments WHERE user_id=? ORDER BY created_at DESC LIMIT 20").all(u.id),
    log: db.prepare("SELECT ts, admin, action, details FROM admin_log WHERE target=? ORDER BY ts DESC LIMIT 30").all(u.email),
  };
}

function ipList() {
  return db.prepare("SELECT b.ip, b.reason, b.created_at, b.admin, u.email FROM ip_blocks b LEFT JOIN users u ON u.id=b.user_id ORDER BY b.created_at DESC").all()
    .map((r) => ({ ...r, accounts: db.prepare("SELECT u.email FROM user_ips i JOIN users u ON u.id=i.user_id WHERE i.ip=? LIMIT 20").all(r.ip).map((x) => x.email) }));
}

// ---------- действия ----------
const days = (d) => { const n = Math.round(Number(d)); if (!(n >= 1 && n <= 3660)) throw Err(400, "bad_days", "Срок — от 1 до 3660 дней"); return n; };
const tierArg = (t) => (["pro", "ultima", "max"].includes(t) ? t : (() => { throw Err(400, "bad_tier", "Тариф: pro, ultima или max"); })());

function grant(adm, u, tier, d, mail, how = "grant") {
  if (isAdmin(u)) throw Err(400, "is_admin", "У администратора и так безлимит");
  const until = extendPlan(u.id, d, tier);
  db.prepare("UPDATE pro_requests SET status='done', decided_at=? WHERE user_id=? AND status='new'").run(now(), u.id);
  log(adm, how, u.email, { tier, days: d, until });
  if (mail) notify(u.email, planGrantedLetter(site(), TIER_NAME[tier], until));
  return until;
}

/** IP-адреса, которые нельзя блокировать: текущий адрес администратора и адреса всех администраторов */
function protectedIp(ip, reqIp) {
  if (normIp(reqIp) === ip) return "Это ваш текущий адрес — его блокировать нельзя";
  for (const r of db.prepare("SELECT u.* FROM user_ips i JOIN users u ON u.id=i.user_id WHERE i.ip=?").all(ip)) if (isAdmin(r)) return "С этого адреса заходил администратор — его блокировать нельзя";
  return "";
}
function blockIp(adm, ip0, reason, uid, reqIp) {
  const ip = normIp(ip0);
  if (!validIp(ip)) throw Err(400, "bad_ip", "Неверный IP-адрес");
  const why = protectedIp(ip, reqIp); if (why) throw Err(400, "protected_ip", why);
  db.prepare("INSERT INTO ip_blocks(ip,reason,created_at,user_id,admin) VALUES(?,?,?,?,?) ON CONFLICT(ip) DO UPDATE SET reason=excluded.reason").run(ip, reason, now(), uid || null, adm.email);
  ipCache = null; log(adm, "ip_block", ip, { reason });
  return ip;
}

/**
 * Маршруты /api/admin/*. Возвращает данные для ответа или бросает ошибку.
 * adm — пользователь-администратор, b — тело запроса (для POST), reqIp — адрес администратора.
 */
export async function adminRoute(m, p, url, b, adm, reqIp) {
  if (!isAdmin(adm)) throw Err(403, "forbidden", "Раздел доступен только администратору");
  const q = (k) => url.searchParams.get(k) || "";
  if (p.startsWith("/api/admin/survey")) return SV.adminRoute(m, p, url, b || {}, adm); // v153: опросы
  const mail = b && b.notify !== false;
  if (m === "GET") {
    if (p === "/api/admin/summary") return summary();
    if (p === "/api/admin/analytics") return analytics(q("days"));
    if (p === "/api/admin/feedback") return { items: db.prepare(`SELECT f.id, f.created_at at, f.kind, f.text, f.page, f.status, f.answer, f.email, u.id uid, u.role FROM feedback f LEFT JOIN users u ON u.id=f.user_id ${q("all") === "1" ? "" : "WHERE f.status='new'"} ORDER BY (f.status='new') DESC, f.id DESC LIMIT 300`).all() };
    if (p === "/api/admin/requests") return { requests: requests(q("all") === "1"), summary: summary() };
    if (p === "/api/admin/users") return users(q("q"), q("f"));
    if (p === "/api/admin/user") return userCard(q("id"));
    if (p === "/api/admin/ips") return { ips: ipList() };
    if (p === "/api/admin/log") return { log: db.prepare("SELECT ts, admin, action, target, details FROM admin_log ORDER BY id DESC LIMIT 300").all() };
    if (p === "/api/admin/promos") return PR.adminList();
    if (p === "/api/admin/promo-uses") return PR.adminUses(q("code"));
  }
  if (m !== "POST") throw Err(404, "not_found", "Не найдено");

  if (p === "/api/admin/request") {
    const r = db.prepare("SELECT * FROM pro_requests WHERE id=?").get(String(b.id || ""));
    if (!r) throw Err(404, "not_found", "Заявка не найдена");
    if (r.status !== "new") throw Err(409, "done", "Заявка уже обработана");
    const u = mustUser(r.user_id), answer = String(b.answer || "").slice(0, 500);
    if (b.action === "approve") {
      const tier = b.tier ? tierArg(b.tier) : ["ultima", "max"].includes(r.tier) ? r.tier : "pro";
      const until = grant(adm, u, tier, days(b.days || 30), mail, "request_approve");
      db.prepare("UPDATE pro_requests SET answer=? WHERE id=?").run(answer, r.id);
      return { ok: true, until };
    }
    if (b.action === "decline") {
      db.prepare("UPDATE pro_requests SET status='declined', decided_at=?, answer=? WHERE id=?").run(now(), answer, r.id);
      log(adm, "request_decline", u.email, { tier: r.tier, answer });
      if (mail) notify(u.email, requestDeclinedLetter(site(), TIER_NAME[r.tier] || "Pro", answer));
      return { ok: true };
    }
    throw Err(400, "bad_action", "Неизвестное действие");
  }
  if (p === "/api/admin/promo-create") return PR.adminCreate(adm, b);
  if (p === "/api/admin/promo-toggle") return PR.adminToggle(adm, b.code, !!b.disabled);
  if (p === "/api/admin/promo-delete") return PR.adminDelete(adm, b.code);
  if (p === "/api/admin/promo-group") return PR.groupAction(adm, b.id, String(b.action || ""), b.name); // v153: группы кодов
  if (p === "/api/admin/grant") { const u = mustUser(b.id); return { ok: true, until: grant(adm, u, tierArg(b.tier), days(b.days), mail) }; }
  if (p === "/api/admin/revoke") {
    const u = mustUser(b.id); if (isAdmin(u)) throw Err(400, "is_admin", "Тариф администратора не отключается");
    db.prepare("UPDATE users SET plan_until=0, tier='pro' WHERE id=?").run(u.id);
    log(adm, "revoke", u.email, { was: tierOf(u) });
    if (mail) notify(u.email, planRevokedLetter(site()));
    return { ok: true };
  }
  if (p === "/api/admin/block") {
    const u = mustUser(b.id); if (isAdmin(u)) throw Err(400, "is_admin", "Администратора заблокировать нельзя");
    const reason = String(b.reason || "").trim().slice(0, 300) || "Нарушение правил сервиса";
    db.prepare("UPDATE users SET blocked_at=?, blocked_reason=? WHERE id=?").run(now(), reason, u.id);
    const ips = [], skipped = [];
    if (b.ips) for (const r of db.prepare("SELECT ip FROM user_ips WHERE user_id=?").all(u.id)) {
      try { ips.push(blockIp(adm, r.ip, `${reason} (${u.email})`, u.id, reqIp)); } catch (e) { skipped.push(r.ip + " — " + e.message); }
    }
    log(adm, "block", u.email, { reason, ips });
    if (mail) notify(u.email, blockedLetter(site(), reason, support()));
    return { ok: true, ips, skipped };
  }
  if (p === "/api/admin/unblock") {
    const u = mustUser(b.id);
    db.prepare("UPDATE users SET blocked_at=0, blocked_reason='' WHERE id=?").run(u.id);
    const n = db.prepare("DELETE FROM ip_blocks WHERE user_id=?").run(u.id).changes; ipCache = null;
    log(adm, "unblock", u.email, { ips: n });
    if (mail) notify(u.email, unblockedLetter(site()));
    return { ok: true, ips: n };
  }
  if (p === "/api/admin/feedback") {
    const f = db.prepare("SELECT * FROM feedback WHERE id=?").get(Number(b.id) || 0); if (!f) throw Err(404, "not_found", "Сообщение не найдено");
    const st = b.status === "done" ? "done" : b.status === "new" ? "new" : null; if (!st) throw Err(400, "bad_status", "Статус: new или done");
    db.prepare("UPDATE feedback SET status=? WHERE id=?").run(st, f.id); log(adm, "feedback", f.email, { status: st });
    return { ok: true };
  }
  if (p === "/api/admin/role") {
    const u = mustUser(b.id); if (isAdmin(u)) throw Err(400, "is_admin", "Роль администратора не меняется");
    const role = b.role === "student" ? "student" : b.role === "tutor" ? "tutor" : null;
    if (!role) throw Err(400, "bad_role", "Роль: tutor или student");
    db.prepare("UPDATE users SET role=? WHERE id=?").run(role, u.id);
    log(adm, "role", u.email, { role });
    return { ok: true, role };
  }
  if (p === "/api/admin/sessions-drop") {
    const u = mustUser(b.id); if (u.id === adm.id) throw Err(400, "self", "Свои сеансы завершайте через «Выйти»");
    const n = dropAllSessions(u.id).changes; log(adm, "logout_all", u.email, { sessions: n });
    return { ok: true, sessions: n };
  }
  if (p === "/api/admin/delete") {
    const u = mustUser(b.id); if (isAdmin(u)) throw Err(400, "is_admin", "Администратора удалить нельзя");
    if (String(b.confirm || "").trim().toLowerCase() !== u.email) throw Err(400, "confirm", "Для удаления введите почту пользователя");
    for (const f of db.prepare("SELECT id FROM files WHERE user_id=?").all(u.id)) fs.rmSync(path.join(FILES, f.id), { force: true });
    rememberBeforeDelete(u);
    db.prepare("DELETE FROM users WHERE id=?").run(u.id);
    log(adm, "delete", u.email, {});
    return { ok: true };
  }
  if (p === "/api/admin/ip-block") { const ip = blockIp(adm, b.ip, String(b.reason || "").trim().slice(0, 300) || "Нарушение правил сервиса", null, reqIp); return { ok: true, ip }; }
  if (p === "/api/admin/ip-unblock") {
    const ip = normIp(b.ip), n = db.prepare("DELETE FROM ip_blocks WHERE ip=?").run(ip).changes; ipCache = null;
    if (n) log(adm, "ip_unblock", ip, {});
    return { ok: true, removed: n };
  }
  throw Err(404, "not_found", "Не найдено");
}
