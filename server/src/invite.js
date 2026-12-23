// v133: приглашение ученика по ссылке. Репетитор получает ссылку /j/<токен> (128 бит, можно перевыпустить),
// ученик открывает её → видит «Репетитор Анна Р. приглашает вас в Scorly» → регистрируется или входит → сразу связан.
// Тот, кто открыл ссылку, сам выбирает присоединиться (согласие ученика), а репетитор, отправив ссылку, уже согласен —
// поэтому связь создаётся сразу активной, без второй заявки. Лимит учеников по тарифу репетитора соблюдается.
import crypto from "node:crypto";
import { db, now } from "./db.js";
import { limitsFor } from "./plans.js";
import { emit } from "./events.js";
import { subjId, subjList, subjStr } from "./exams.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
db.exec(`CREATE TABLE IF NOT EXISTS invites(
  tutor_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  joins INTEGER NOT NULL DEFAULT 0
);`);
// v137: ссылка — своя для каждого кабинета: ученик сразу попадает в предмет, из которого репетитор её выдал.
// Математика — прежняя таблица invites (старые ссылки работают и ведут в математику), русский и информатика — invites_subj.
db.exec(`CREATE TABLE IF NOT EXISTS invites_subj(
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subj TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  joins INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(tutor_id, subj)
);`);
export const TOKEN_RX = /^[A-Za-z0-9_-]{22}$/;
const SUBJ_IN = { math: "математике", rus: "русскому языку", inf: "информатике" };
const newToken = () => crypto.randomBytes(16).toString("base64url");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isTutor = (u) => u && u.role !== "student";
/** «Анна Р.» — без фамилии целиком и без почты */
export const shortName = (t) => { const f = String(t.first_name || "").trim(), l = String(t.last_name || "").trim(); return f ? f + (l ? " " + l[0] + "." : "") : "Ваш репетитор"; };

/** строка приглашения репетитора в кабинете subj (math — старая таблица) */
const invRow = (uid, subj) => (subj === "math" ? db.prepare("SELECT * FROM invites WHERE tutor_id=?").get(uid) : db.prepare("SELECT * FROM invites_subj WHERE tutor_id=? AND subj=?").get(uid, subj));
function tokenOf(u, reset, subj = "math") {
  const r = invRow(u.id, subj);
  if (r && !reset) return r.token;
  const t = newToken();
  if (subj === "math") {
    if (r) db.prepare("UPDATE invites SET token=?, created_at=?, joins=0 WHERE tutor_id=?").run(t, now(), u.id);
    else db.prepare("INSERT INTO invites(tutor_id,token,created_at) VALUES(?,?,?)").run(u.id, t, now());
  } else if (r) db.prepare("UPDATE invites_subj SET token=?, created_at=?, joins=0 WHERE tutor_id=? AND subj=?").run(t, now(), u.id, subj);
  else db.prepare("INSERT INTO invites_subj(tutor_id,subj,token,created_at) VALUES(?,?,?,?)").run(u.id, subj, t, now());
  return t;
}
/** репетитор и предмет по токену ссылки: { t, subj } или null */
export function inviteByToken(token) {
  if (!TOKEN_RX.test(String(token || ""))) return null;
  const a = db.prepare("SELECT u.* FROM invites i JOIN users u ON u.id=i.tutor_id WHERE i.token=?").get(String(token)); if (a) return { t: a, subj: "math" };
  const b = db.prepare("SELECT u.*, i.subj AS inv_subj FROM invites_subj i JOIN users u ON u.id=i.tutor_id WHERE i.token=?").get(String(token)); if (b) return { t: b, subj: subjId(b.inv_subj) };
  return null;
}
export const tutorByToken = (token) => { const r = inviteByToken(token); return r ? r.t : null; };

function join(u, token) {
  if (!u || u.role !== "student") throw Err(400, "not_student", "Присоединиться по ссылке может ученик. Вы вошли как репетитор — выйдите и зарегистрируйтесь как ученик.");
  const I = inviteByToken(token), t = I && I.t, subj = I ? I.subj : "math"; if (!t || t.blocked_at) throw Err(404, "not_found", "Ссылка-приглашение не работает: репетитор её обновил или удалил. Попросите новую.");
  if (t.id === u.id) throw Err(400, "self", "Это ваша собственная ссылка");
  const ex = db.prepare("SELECT * FROM links WHERE tutor_id=? AND student_id=?").get(t.id, u.id);
  if (ex && ex.status === "active") { // уже связаны — ссылка из другого кабинета добавляет ученику этот предмет (репетитор её сам выдал)
    if (!subjList(ex.subjs).includes(subj)) { db.prepare("UPDATE links SET subjs=? WHERE id=?").run(subjStr([...subjList(ex.subjs), subj]), ex.id); emit(t.id, { t: "link", what: "subjects" }); return { ok: true, already: false, added: subj, subj, tutor: shortName(t) }; }
    return { ok: true, already: true, subj, tutor: shortName(t) };
  }
  const n = db.prepare("SELECT COUNT(*) n FROM links WHERE tutor_id=? AND status='active'").get(t.id).n, L = limitsFor(t).students;
  if (n >= L) throw Err(402, "plan_limit", "У репетитора сейчас нет свободных мест на тарифе. Напишите ему — он добавит вас вручную.");
  if (ex) db.prepare("UPDATE links SET status='active', accepted_at=?, subjs=? WHERE id=?").run(now(), subjStr([...(ex.subjs ? subjList(ex.subjs) : []), subj]), ex.id);
  else db.prepare("INSERT INTO links(id,tutor_id,student_id,status,from_role,created_at,accepted_at,subjs) VALUES(?,?,?,?,?,?,?,?)").run(crypto.randomBytes(8).toString("hex"), t.id, u.id, "active", "student", now(), now(), subj);
  if (subj === "math") db.prepare("UPDATE invites SET joins=joins+1 WHERE tutor_id=?").run(t.id);
  else db.prepare("UPDATE invites_subj SET joins=joins+1 WHERE tutor_id=? AND subj=?").run(t.id, subj);
  emit(t.id, { t: "link", what: "accepted" }); emit(u.id, { t: "link", what: "accepted" });
  return { ok: true, already: false, subj, tutor: shortName(t) };
}

export function inviteRoute(m, p, b, u, base) {
  if (!(p === "/api/invite" || p.startsWith("/api/invite/"))) return undefined;
  if (p === "/api/invite/join" && m === "POST") return join(u, b.token);
  if (!isTutor(u)) throw Err(403, "forbidden", "Ссылка-приглашение — у репетитора");
  const subj = subjId(b && b.subj); // v137: ссылка кабинета (GET — ?subj=, POST — в теле)
  if (p === "/api/invite" && m === "GET") { const t = tokenOf(u, false, subj), r = invRow(u.id, subj); return { url: base + "/j/" + t, joins: r ? r.joins : 0, subj }; }
  if (p === "/api/invite/reset" && m === "POST") return { url: base + "/j/" + tokenOf(u, true, subj), joins: 0, subj };
  return undefined;
}

/** публичная страница приглашения — без скриптов, ссылки на вход и регистрацию с ?join= */
export function invitePage(token) {
  const I = inviteByToken(token), t = I && I.t;
  const css = '<link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/css/invite.css">';
  const head = (title) => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="color-scheme" content="light dark"><title>${esc(title)}</title><link rel="icon" href="/icons/icon.svg" type="image/svg+xml">${css}</head><body><main class="iv">`;
  if (!t || t.blocked_at) return { status: 404, html: head("Ссылка не работает · Scorly") + `<div class="iv-card"><div class="iv-logo">Scorly</div><h1>Ссылка не работает</h1><p>Репетитор обновил или удалил ссылку-приглашение. Попросите у него новую — или войдите и введите его ID в разделе «ДЗ».</p><a class="iv-b" href="/login.html">Войти в Scorly</a></div></main></body></html>` };
  const name = shortName(t), q = "?join=" + encodeURIComponent(token) + "&amp;role=student";
  return { status: 200, html: head(`${name} приглашает вас в Scorly`) + `<div class="iv-card">
    <div class="iv-logo">Scorly</div>
    <div class="iv-av" aria-hidden="true">${esc(name[0] || "Р")}</div>
    <p class="iv-k">Приглашение от репетитора</p>
    <h1>${esc(name)} приглашает вас заниматься${I.subj !== "math" ? " по " + SUBJ_IN[I.subj] : ""} в Scorly</h1>
    <p>Здесь будут домашние задания с автопроверкой, общая онлайн-доска для занятий, справочник и прогресс подготовки к ОГЭ и ЕГЭ.</p>
    <ul class="iv-l"><li>Регистрация — 1 минута, бесплатно</li><li>Сразу после входа вы будете связаны с репетитором</li><li>Работает в браузере, на телефоне и компьютере</li></ul>
    <a class="iv-b" href="/login.html${q}#register-student">Зарегистрироваться как ученик</a>
    <a class="iv-b2" href="/login.html?join=${encodeURIComponent(token)}">У меня уже есть аккаунт — войти</a>
    <p class="iv-s">Открывая ссылку, вы соглашаетесь связать аккаунт с этим репетитором. Связь можно отменить в разделе «ДЗ».</p>
  </div></main></body></html>` };
}
