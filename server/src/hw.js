// v34: ID аккаунта, связь репетитор–ученик (заявки, как «в друзья») и домашние задания (ДЗ):
// репетитор выдаёт задания из банка конкретному ученику, ученик отмечает выполненные и пишет, что не получилось,
// обе стороны комментируют каждое задание, репетитор видит прогресс и слабые номера.
import { emit } from "./events.js";
import crypto from "node:crypto";
import { db, now } from "./db.js";
import { ensureColumns } from "./migrations.js";
import { lookupAdmit } from "./lookups.js";
import { config } from "./config.js";
import { limitsFor, isAdmin } from "./plans.js";
import { notify, noteLetter } from "./mail.js";
import { bankById, bankPick } from "./bank/index.js";
import { fileLinks } from "./inf-file-route.js"; // v139: файлы к заданиям информатики
import { examId, PART1 as PART1X, EXAM_RU as EXAM_RUX, maxNum, subjOf, sameRus, sameInf, examsOf, isSubj, subjId, subjList, subjStr, SUBJECTS, canonNum, numEq } from "./exams.js";
import { encText, decText } from "./secret.js";
import { maskBad } from "./profanity.js";
import { reviewFromHw, reviewFromItem } from "./review.js"; // v146: «Работа над ошибками»

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
const site = () => config.publicUrl;

// ---------- таблицы ----------
try { db.exec("ALTER TABLE users ADD COLUMN code TEXT"); } catch {}
db.exec(`
CREATE UNIQUE INDEX IF NOT EXISTS users_code ON users(code);
CREATE TABLE IF NOT EXISTS links(
  id TEXT PRIMARY KEY,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  from_role TEXT NOT NULL DEFAULT 'tutor',
  created_at INTEGER NOT NULL,
  accepted_at INTEGER,
  journal_sid TEXT NOT NULL DEFAULT '',
  UNIQUE(tutor_id, student_id)
);
CREATE INDEX IF NOT EXISTS links_student ON links(student_id);
CREATE TABLE IF NOT EXISTS hw(
  id TEXT PRIMARY KEY,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  exam TEXT NOT NULL DEFAULT 'ege',
  due TEXT NOT NULL DEFAULT '',
  answers TEXT NOT NULL DEFAULT 'after',
  created_at INTEGER NOT NULL,
  closed_at INTEGER NOT NULL DEFAULT 0,
  seen_student INTEGER NOT NULL DEFAULT 0,
  seen_tutor INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS hw_student ON hw(student_id, created_at);
CREATE INDEX IF NOT EXISTS hw_tutor ON hw(tutor_id, student_id, created_at);
CREATE TABLE IF NOT EXISTS hw_items(
  id TEXT PRIMARY KEY,
  hw_id TEXT NOT NULL REFERENCES hw(id) ON DELETE CASCADE,
  pos INTEGER NOT NULL,
  exam TEXT NOT NULL,
  n INTEGER NOT NULL,
  task_id TEXT NOT NULL DEFAULT '',
  grp TEXT NOT NULL DEFAULT '',
  ctx TEXT NOT NULL DEFAULT '',
  cfig TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  solution TEXT NOT NULL DEFAULT '',
  fig TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER NOT NULL DEFAULT 0,
  hard INTEGER NOT NULL DEFAULT 0,
  result TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS hw_items_hw ON hw_items(hw_id, pos);
CREATE TABLE IF NOT EXISTS hw_comments(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hw_id TEXT NOT NULL REFERENCES hw(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL DEFAULT '',
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  role TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS hw_comments_hw ON hw_comments(hw_id, created_at);
CREATE INDEX IF NOT EXISTS hw_comments_user ON hw_comments(user_id, created_at);
`);

// v137: предметы связи — «math,rus»: ученик виден репетитору только в отмеченных предметах.
// '' — связь, ещё не разобранная миграцией (migrate-subjects.js при запуске сервера); при чтении такая считается математикой.
try { db.exec("ALTER TABLE links ADD COLUMN subjs TEXT NOT NULL DEFAULT ''"); } catch {}
/** предметы связи: ["math"], ["math","rus"] … */
export const linkSubjs = (l) => subjList(l && l.subjs);
/** Активная связь, в которой ученик записан на предмет subj (иначе null) */
export const enrolledLink = (tutorId, studentId, subj) => { const l = activeLink(tutorId, studentId); return l && linkSubjs(l).includes(subjId(subj)) ? l : null; };
/** SQL-условие «ДЗ этого предмета»: предмет ДЗ — предмет его экзамена */
const subjSql = (subj) => (isSubj(subj) ? ` AND exam IN (${examsOf(subj).map((e) => `'${e}'`).join(",")})` : "");
const SUBJ_RU = (s) => ({ math: "математику", rus: "русский язык", inf: "информатику" })[s] || SUBJECTS[s] || s;

// v37: ученик вводит ответы, время решения, автопроверка
ensureColumns(db, "hw", ["started_at", "finished_at", "spent"]); ensureColumns(db, "hw_items", ["student_answer", "auto"]); // v154: PRAGMA вместо try/catch (реестр — migrations.js)
/** Нормализация ответа для сравнения: «Ответ: 0,25» = «0.25», «−3» = «-3», «1/4» = «0,25» */
function normAns(s) {
  let x = String(s || "").toLowerCase().replace(/ответ\s*:?/g, "").replace(/\$/g, "").replace(/\\[,;!: ]/g, "").replace(/\\(d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($2)/($3)").replace(/[−–]/g, "-").replace(/\s+/g, "").replace(/,/g, ".").replace(/\.$/, "").replace(/^\+/, "");
  const m = x.match(/^\(?(-?\d+(?:\.\d+)?)\)?\/\(?(-?\d+(?:\.\d+)?)\)?$/); if (m && +m[2]) x = String(+m[1] / +m[2]);
  return x;
}
/** true — ответ ученика совпадает с ответом банка (числа — с точностью, иначе как текст) */
export function sameAnswer(mine, right, opts) {
  // v120: ответ по русскому языку — свои правила (регистр, ё, порядок цифр)
  if (opts && opts.exam && subjOf(opts.exam) === "rus") return sameRus(mine, right, { ordered: !!opts.ordered });
  // v129: информатика — части ответа по порядку («12 34»), без «математической» склейки пробелов
  if (opts && opts.exam && subjOf(opts.exam) === "inf") return sameInf(mine, right);
  // v102: несколько верных ответов («256 или 13» — «выберите какой-нибудь один набор») — засчитываем любой
  if (/\sили\s/.test(String(right || ""))) return String(right).split(/\s+или\s+/).some((r) => sameAnswer(mine, r));
  const a = normAns(mine), b = normAns(right); if (!a || !b) return false; if (a === b) return true;
  // v80: ответ банка с единицами («1300 тыс. рублей», «7 лет», «12,5%») — в бланке пишут только число: 1300 или 1300000
  // v152: числа сравниваются точно (без допуска) — «17,18751» не равно «17,1875», «3000001» не равно «3000000»
  const u = /^-?\d+(\.\d+)?$/.test(a) ? unitStrs(right) : null; if (u && u.some((v) => numEq(a, v))) return true;
  const pa = a.split(";").filter(Boolean), pb = b.split(";").filter(Boolean); if (pa.length !== pb.length) return false;
  const ca = pa.map(canonNum), cb = pb.map(canonNum); if (ca.some((v) => v === null) || cb.some((v) => v === null)) return pa.slice().sort().join() === pb.slice().sort().join();
  ca.sort(); cb.sort(); return ca.every((v, i) => v === cb[i]);
}
/** v152: то же, что unitVals, но точными десятичными строками: «2,55 тыс.» → ["2.55", "2550"] (без ошибок округления) */
function unitStrs(s) {
  const m = String(s || "").replace(/\$/g, "").replace(/\\%/g, "%").trim().match(/^(-?\d[\d\s]*(?:[.,]\d+)?)\s*(тыс\.?|тысяч\S*|млн\.?|миллион\S*|млрд\.?|миллиард\S*)?\s*(руб\S*|р\.|лет|год\S*|%|процент\S*|шт\.?|единиц\S*|рабоч\S*|час\S*)?$/i);
  if (!m || (!m[2] && !m[3])) return null; const v = canonNum(m[1].replace(/\s/g, "")); if (v === null) return null;
  const z = !m[2] ? 0 : /^(млрд|миллиард)/i.test(m[2]) ? 9 : /^(млн|миллион)/i.test(m[2]) ? 6 : 3;
  if (!z) return [v];
  const neg = v.startsWith("-"), [ip, fp = ""] = v.replace("-", "").split("."), digits = ip + fp.padEnd(z, "0"), cut = ip.length + z;
  return [v, canonNum((neg ? "-" : "") + digits.slice(0, cut) + (digits.slice(cut) ? "." + digits.slice(cut) : ""))];
}
/** Число из ответа с единицами: [1300, 1300000] для «1300 тыс. рублей», [7] для «7 лет»; null — не такой ответ */
export function unitVals(s) {
  const m = String(s || "").replace(/\$/g, "").replace(/\\%/g, "%").trim().match(/^(-?\d[\d\s]*(?:[.,]\d+)?)\s*(тыс\.?|тысяч\S*|млн\.?|миллион\S*|млрд\.?|миллиард\S*)?\s*(руб\S*|р\.|лет|год\S*|%|процент\S*|шт\.?|единиц\S*|рабоч\S*|час\S*)?$/i);
  if (!m || (!m[2] && !m[3])) return null; const v = +m[1].replace(/\s/g, "").replace(",", ".");
  const k = !m[2] ? 1 : /^(млрд|миллиард)/i.test(m[2]) ? 1e9 : /^(млн|миллион)/i.test(m[2]) ? 1e6 : 1e3;
  return k === 1 ? [v] : [v, v * k];
}
const PART1 = PART1X; // v120: из общего списка экзаменов (exams.js) // v102: в ЕГЭ база все номера с кратким ответом // ЕГЭ-2027: часть 1 — №1–13 (экономическая задача теперь №13 с кратким ответом)

// v37: комментарии и заметки, записанные до шифрования, шифруем при первом запуске
for (const r of db.prepare("SELECT id, text FROM hw_comments WHERE text NOT LIKE 'enc1:%'").all()) db.prepare("UPDATE hw_comments SET text=? WHERE id=?").run(encText(r.text), r.id);
for (const r of db.prepare("SELECT id, note FROM hw WHERE note<>'' AND note NOT LIKE 'enc1:%'").all()) db.prepare("UPDATE hw SET note=? WHERE id=?").run(encText(r.note), r.id);

// ---------- ID аккаунта: 8 цифр, показывается как 1234-5678 ----------
const newCode = () => { let s = ""; while (s.length < 8) s += crypto.randomInt(0, 10); return s[0] === "0" ? String(crypto.randomInt(1, 10)) + s.slice(1) : s; };
/** Код аккаунта (назначается при первом обращении — старым аккаунтам тоже) */
export function codeOf(u) {
  if (u.code) return u.code;
  for (let i = 0; i < 50; i++) {
    const c = newCode();
    try { db.prepare("UPDATE users SET code=? WHERE id=? AND code IS NULL").run(c, u.id); const r = db.prepare("SELECT code FROM users WHERE id=?").get(u.id); if (r && r.code) { u.code = r.code; return u.code; } } catch {}
  }
  throw Err(500, "server_error", "Не удалось назначить ID");
}
export const fmtCode = (c) => (c ? String(c).slice(0, 4) + "-" + String(c).slice(4) : "");
const parseCode = (s) => { const d = String(s || "").replace(/\D/g, ""); return d.length === 8 ? d : null; };
const roleOf = (u) => (u.role === "student" ? "student" : "tutor");
const ROLE_RU = { tutor: "репетитор", student: "ученик" };

// ---------- связи ----------
const userById = (id) => db.prepare("SELECT id,email,role,code,first_name,last_name FROM users WHERE id=?").get(id);
const pub = (x) => (x ? { id: x.id, email: x.email, name: `${x.first_name || ""} ${x.last_name || ""}`.trim(), role: roleOf(x), code: fmtCode(x.code) } : null);
/** «Имя Фамилия (почта)» — для писем; без имени — просто почта */
const whoIs = (x) => { const n = `${x.first_name || ""} ${x.last_name || ""}`.trim(); return n ? `${n} (${x.email})` : x.email; };
const linkRow = (id) => db.prepare("SELECT * FROM links WHERE id=?").get(String(id || ""));
/** Активная связь репетитора с учеником */
export const activeLink = (tutorId, studentId) => db.prepare("SELECT * FROM links WHERE tutor_id=? AND student_id=? AND status='active'").get(tutorId, studentId);
const hwCounts = (tutorId, studentId, subj) => db.prepare(`SELECT COUNT(*) total, SUM(CASE WHEN closed_at=0 AND (SELECT COUNT(*) FROM hw_items i WHERE i.hw_id=h.id AND i.done=0)>0 THEN 1 ELSE 0 END) open FROM hw h WHERE tutor_id=? AND student_id=?${subjSql(subj)}`).get(tutorId, studentId);

/** Связи пользователя. subj — счётчики ДЗ только этого предмета (сами связи — все: чат общий, а фильтр по предмету делает клиент по полю subjs) */
function linksOf(u, subj) {
  const me = roleOf(u), rows = db.prepare(me === "tutor" ? "SELECT * FROM links WHERE tutor_id=? ORDER BY created_at DESC" : "SELECT * FROM links WHERE student_id=? ORDER BY created_at DESC").all(u.id);
  return rows.map((l) => { const other = userById(me === "tutor" ? l.student_id : l.tutor_id); const c = hwCounts(l.tutor_id, l.student_id, subj);
    return { id: l.id, status: l.status, subjs: linkSubjs(l), fromMe: l.from_role === me, createdAt: l.created_at, acceptedAt: l.accepted_at, journalSid: l.journal_sid, other: pub(other) || { id: "", email: "(аккаунт удалён)", role: me === "tutor" ? "student" : "tutor", code: "" }, hw: { total: c.total || 0, open: c.open || 0 } }; });
}
/** Сколько входящих заявок и новых ДЗ/комментариев ждёт пользователя (для меню) */
export function badges(u) {
  const me = roleOf(u);
  const pending = db.prepare(me === "tutor" ? "SELECT COUNT(*) n FROM links WHERE tutor_id=? AND status='pending' AND from_role='student'" : "SELECT COUNT(*) n FROM links WHERE student_id=? AND status='pending' AND from_role='tutor'").get(u.id).n;
  const fresh = me === "student"
    ? db.prepare("SELECT COUNT(*) n FROM hw WHERE student_id=? AND closed_at=0 AND seen_student=0").get(u.id).n
    : db.prepare("SELECT COUNT(*) n FROM hw WHERE tutor_id=? AND seen_tutor=0").get(u.id).n;
  return { pending, fresh };
}

function requestLink(u, codeStr, subjIn) {
  const subj = subjId(subjIn); // v137: заявка из кабинета предмета — ученик попадает в этот предмет
  const code = parseCode(codeStr); if (!code) throw Err(400, "bad_code", "ID — это 8 цифр, например 1234-5678");
  lookupAdmit(u.id); // v95: перебор ID ограничен
  const other = db.prepare("SELECT * FROM users WHERE code=?").get(code);
  if (!other || (other.blocked_at && other.id !== u.id)) throw Err(404, "not_found", "Аккаунт с таким ID не найден. Проверьте цифры.");
  if (other.id === u.id) throw Err(400, "self", "Это ваш собственный ID");
  const me = roleOf(u), his = roleOf(other);
  if (me === his) throw Err(400, "same_role", me === "tutor" ? "Это ID репетитора. Заявку можно отправить только ученику." : "Это ID ученика. Заявку можно отправить только репетитору.");
  const tutorId = me === "tutor" ? u.id : other.id, studentId = me === "tutor" ? other.id : u.id;
  const ex = db.prepare("SELECT * FROM links WHERE tutor_id=? AND student_id=?").get(tutorId, studentId);
  if (ex && ex.status === "active") {
    // v137: репетитор добавляет по ID уже связанного ученика из другого кабинета — просто записываем ученика и на этот предмет
    if (me === "tutor" && !linkSubjs(ex).includes(subj)) { db.prepare("UPDATE links SET subjs=? WHERE id=?").run(subjStr([...linkSubjs(ex), subj]), ex.id); emit(other.id, { t: "link", what: "subjects" }); return { ok: true, accepted: true, added: subj }; }
    throw Err(409, "already", "Вы уже связаны");
  }
  if (ex && ex.from_role === me) { if (!linkSubjs(ex).includes(subj)) db.prepare("UPDATE links SET subjs=? WHERE id=?").run(subjStr([...linkSubjs(ex), subj]), ex.id); throw Err(409, "already", "Заявка уже отправлена — ждём ответа"); }
  if (ex) { // встречная заявка — сразу принимаем (предметы — обе заявки вместе)
    // v151: тот же лимит учеников, что и у кнопки «Принять» — иначе бесплатный репетитор обходил его, отправив заявку в ответ
    if (me === "tutor") { const n = db.prepare("SELECT COUNT(*) n FROM links WHERE tutor_id=? AND status='active'").get(u.id).n, L = limitsFor(u).students; if (n >= L) throw Err(402, "plan_limit", `На вашем тарифе — до ${L} связанных учеников. Оформите Pro, чтобы добавить больше.`); }
    db.prepare("UPDATE links SET status='active', accepted_at=?, subjs=? WHERE id=?").run(now(), subjStr([...linkSubjs(ex), subj]), ex.id);
    notify(other.email, noteLetter("Заявка принята", [`${whoIs(u)} (${ROLE_RU[me]}) принял(а) вашу заявку. Теперь вы связаны в Scorly.`], site() + "/#/hw", "Открыть ДЗ"));
    emit(other.id, { t: "link", what: "accepted" });
    return { ok: true, accepted: true };
  }
  if (me === "tutor") {
    const n = db.prepare("SELECT COUNT(*) n FROM links WHERE tutor_id=? AND status='active'").get(u.id).n, L = limitsFor(u).students;
    if (n >= L) throw Err(402, "plan_limit", `На вашем тарифе — до ${L} связанных учеников. Оформите Pro, чтобы добавить больше.`);
  }
  if (db.prepare("SELECT COUNT(*) n FROM links WHERE (tutor_id=? OR student_id=?) AND status='pending' AND created_at>?").get(u.id, u.id, now() - 864e5).n >= 30) throw Err(429, "rate_limited", "Слишком много заявок за сутки");
  db.prepare("INSERT INTO links(id,tutor_id,student_id,status,from_role,created_at,subjs) VALUES(?,?,?,?,?,?,?)").run(crypto.randomBytes(8).toString("hex"), tutorId, studentId, "pending", me, now(), subj);
  emit(other.id, { t: "link", what: "request" });
  notify(other.email, noteLetter("Новая заявка", [`${ROLE_RU[me] === "репетитор" ? "Репетитор" : "Ученик"} ${whoIs(u)} (ID ${fmtCode(codeOf(u))}) хочет связать аккаунты в Scorly, чтобы ${me === "tutor" ? "выдавать вам домашние задания и следить за прогрессом" : "получать от вас домашние задания"}.`, "Принять или отклонить заявку можно во вкладке «ДЗ»."], site() + "/#/hw", "Открыть заявки"));
  return { ok: true, accepted: false };
}
function acceptLink(u, id) {
  const l = linkRow(id), me = roleOf(u);
  if (!l || (me === "tutor" ? l.tutor_id : l.student_id) !== u.id) throw Err(404, "not_found", "Заявка не найдена");
  if (l.status === "active") return { ok: true };
  if (l.from_role === me) throw Err(400, "own", "Это ваша заявка — её должна принять другая сторона");
  if (me === "tutor") {
    const n = db.prepare("SELECT COUNT(*) n FROM links WHERE tutor_id=? AND status='active'").get(u.id).n, L = limitsFor(u).students;
    if (n >= L) throw Err(402, "plan_limit", `На вашем тарифе — до ${L} связанных учеников. Оформите Pro, чтобы добавить больше.`);
  }
  db.prepare("UPDATE links SET status='active', accepted_at=? WHERE id=?").run(now(), l.id);
  const other = userById(me === "tutor" ? l.student_id : l.tutor_id);
  if (other) notify(other.email, noteLetter("Заявка принята", [`${whoIs(u)} (${ROLE_RU[me]}) принял(а) вашу заявку. Теперь вы связаны в Scorly.`], site() + "/#/hw", "Открыть ДЗ"));
  if (other) emit(other.id, { t: "link", what: "accepted" });
  return { ok: true };
}
function dropLink(u, id) {
  const l = linkRow(id); if (!l || (l.tutor_id !== u.id && l.student_id !== u.id)) throw Err(404, "not_found", "Связь не найдена");
  db.prepare("DELETE FROM links WHERE id=?").run(l.id);
  emit(l.tutor_id === u.id ? l.student_id : l.tutor_id, { t: "link", what: "dropped" });
  return { ok: true };
}
/** v137: предметы ученика — меняет только репетитор своей связи; хотя бы один предмет */
function setSubjects(u, id, list) {
  if (roleOf(u) !== "tutor") throw Err(403, "forbidden", "Предметы ученика отмечает репетитор");
  const l = linkRow(id); if (!l || l.tutor_id !== u.id) throw Err(404, "not_found", "Связь не найдена");
  const arr = (Array.isArray(list) ? list : []).map(String).filter(isSubj);
  if (!arr.length) throw Err(400, "bad_subjects", "Отметьте хотя бы один предмет");
  db.prepare("UPDATE links SET subjs=? WHERE id=?").run(subjStr(arr), l.id);
  emit(l.student_id, { t: "link", what: "subjects" });
  return { ok: true, subjs: subjList(arr) };
}
function setJournal(u, id, sid) {
  const l = linkRow(id); if (!l || l.tutor_id !== u.id) throw Err(404, "not_found", "Связь не найдена");
  db.prepare("UPDATE links SET journal_sid=? WHERE id=?").run(String(sid || "").replace(/[^\w-]/g, "").slice(0, 40), l.id);
  return { ok: true };
}

// ---------- домашние задания ----------
const MAX_ITEMS = 40, HW_PER_DAY = 100, COMMENT_MAX = 2000, COMMENTS_PER_DAY = 300;
const J = (x) => (x == null ? "" : JSON.stringify(x));
const P = (s) => { if (!s) return undefined; try { return JSON.parse(s); } catch { return undefined; } };
const hwRow = (id) => db.prepare("SELECT * FROM hw WHERE id=?").get(String(id || ""));
/** ДЗ, к которому у пользователя есть доступ (репетитор-автор или ученик-адресат) */
function myHw(u, id) {
  const h = hwRow(id); if (!h || (h.tutor_id !== u.id && h.student_id !== u.id)) throw Err(404, "not_found", "Задание не найдено");
  return h;
}
const itemsOf = (hwId) => db.prepare("SELECT * FROM hw_items WHERE hw_id=? ORDER BY pos").all(hwId);
const seenIds = (studentId) => new Set(db.prepare("SELECT i.task_id FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE h.student_id=? AND i.task_id<>''").all(studentId).map((r) => r.task_id));
// v102: подпись экзамена — ЕГЭ профиль / ЕГЭ база / ОГЭ
const EXAM_RU = EXAM_RUX; // v120: из exams.js
const NUM_RU = (exam, n) => EXAM_RU(exam) + " №" + n;

function createHw(u, b) {
  if (roleOf(u) !== "tutor") throw Err(403, "forbidden", "Выдавать задания может только репетитор");
  const studentId = String(b.student_id || ""); const link = activeLink(u.id, studentId);
  if (!link) throw Err(403, "no_link", "Сначала свяжитесь с учеником: отправьте заявку по его ID и дождитесь подтверждения");
  if (db.prepare("SELECT COUNT(*) n FROM hw WHERE tutor_id=? AND created_at>?").get(u.id, now() - 864e5).n >= HW_PER_DAY) throw Err(429, "rate_limited", "Слишком много заданий за сутки");
  const exam = examId(b.exam), subj = subjOf(exam);
  // v137: ДЗ — в кабинете предмета: ученик должен быть записан на предмет экзамена
  if (!linkSubjs(link).includes(subj)) throw Err(403, "not_enrolled", `Ученик не записан на ${SUBJ_RU(subj)}. Отметьте предмет в карточке ученика.`);
  const seen = seenIds(studentId), chosen = [];
  // 1) конкретные задания по кодам (подборка из банка); задания другого предмета в это ДЗ не берём
  for (const id of Array.isArray(b.ids) ? b.ids.slice(0, MAX_ITEMS) : []) { const it = bankById(id); if (it && !it.hidden && subjOf(it.exam) === subj && !chosen.some((c) => c.id === it.id)) chosen.push(it); }
  // 2) случайные задания по номерам: pick = [{n, count}]
  for (const p of Array.isArray(b.pick) ? b.pick.slice(0, 30) : []) {
    const n = Math.max(1, Math.min(maxNum(exam), Math.floor(+p.n || 0))), cnt = Math.max(1, Math.min(10, Math.floor(+p.count || 1))); if (!n) continue;
    const ex = new Set([...seen, ...chosen.map((c) => c.id)]);
    for (const it of bankPick(exam, n, cnt, ex)) if (!chosen.some((c) => c.id === it.id)) chosen.push(it);
  }
  if (!chosen.length) throw Err(400, "empty", "Выберите хотя бы один номер или задание");
  // блок ОГЭ 1–5 — пять заданий с общим сюжетом
  const items = []; for (const it of chosen) {
    if (it.block) { const g = it.id; for (const q of it.block.tasks) items.push({ exam: it.exam, n: q.n, task_id: it.id, grp: g, ctx: it.block.context || "", cfig: J(it.block.fig), text: q.text, answer: q.answer, solution: q.solution, fig: J(q.fig) }); }
    else items.push({ exam: it.exam, n: it.n, task_id: it.id, grp: "", ctx: "", cfig: "", text: it.text, answer: it.answer, solution: it.solution, fig: J(it.fig) });
    if (items.length >= MAX_ITEMS + 5) break;
  }
  items.sort((a, b2) => (a.exam === exam ? 0 : 1) - (b2.exam === exam ? 0 : 1) || a.n - b2.n || a.task_id.localeCompare(b2.task_id));
  const nums = [...new Set(items.map((i) => i.n))].sort((a, c) => a - c);
  const title = maskBad(String(b.title || "").trim().slice(0, 120)) || `${EXAM_RU(exam)}: ${nums.map((n) => "№" + n).join(", ")}`;
  const answers = ["after", "always", "never"].includes(b.answers) ? b.answers : "after";
  const due = /^\d{4}-\d{2}-\d{2}$/.test(String(b.due || "")) ? b.due : "";
  const id = crypto.randomBytes(6).toString("hex"), t = now();
  // v78: двойное нажатие «Выдать» — то же задание тому же ученику за 10 секунд не создаём второй раз
  const dup = db.prepare("SELECT id FROM hw WHERE tutor_id=? AND student_id=? AND title=? AND answers=? AND due=? AND created_at>? ORDER BY created_at DESC LIMIT 1").get(u.id, studentId, title, answers, due, t - 10e3);
  const sig = (L) => [...new Set(L)].sort().join(",");
  // v151: двойное нажатие со случайными заданиями (pick): задания каждый раз выпадают разные, поэтому сверяем не задания, а сам запрос — те же номера и количество
  const pickSig = Array.isArray(b.pick) && b.pick.length ? JSON.stringify(b.pick.slice(0, 30).map((x) => [Math.floor(+x.n || 0), Math.floor(+x.count || 1)])) + "|" + JSON.stringify(Array.isArray(b.ids) ? b.ids.slice(0, MAX_ITEMS).map(String) : []) : "";
  if (pickSig) { const k = u.id + ":" + studentId + ":" + exam + ":" + pickSig, prev = recentPick.get(k); if (prev && t - prev.at < 10e3 && hwRow(prev.id)) return fullHw(u, hwRow(prev.id)); }
  if (dup && !b.pick?.length && sig(db.prepare("SELECT task_id FROM hw_items WHERE hw_id=?").all(dup.id).map((x) => x.task_id)) === sig(items.map((i) => i.task_id))) return fullHw(u, hwRow(dup.id));
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO hw(id,tutor_id,student_id,title,note,exam,due,answers,created_at,seen_tutor) VALUES(?,?,?,?,?,?,?,?,?,1)").run(id, u.id, studentId, title, encText(maskBad(String(b.note || "").trim().slice(0, 2000))), exam, due, answers, t);
    const ins = db.prepare("INSERT INTO hw_items(id,hw_id,pos,exam,n,task_id,grp,ctx,cfig,text,answer,solution,fig) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)");
    items.forEach((i, k) => ins.run(crypto.randomBytes(5).toString("hex"), id, k, i.exam, i.n, i.task_id, i.grp, i.ctx, i.cfig, i.text, i.answer || "", i.solution || "", i.fig));
    db.exec("COMMIT");
  } catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; }
  if (pickSig) { recentPick.set(u.id + ":" + studentId + ":" + exam + ":" + pickSig, { id, at: t }); if (recentPick.size > 5000) for (const [k, v] of recentPick) if (t - v.at > 10e3) recentPick.delete(k); }
  const st = userById(studentId);
  if (st) notify(st.email, noteLetter("Новое домашнее задание", [`Репетитор ${whoIs(u)} выдал(а) вам задание «${title}» — ${items.length} ${pl(items.length, "задание", "задания", "заданий")}${due ? `, срок до ${due.split("-").reverse().join(".")}` : ""}.`, "Отмечайте выполненные задания галочками во вкладке «ДЗ» — репетитор увидит ваш прогресс."], site() + "/#/hw/" + id, "Открыть задание"));
  emit(studentId, { t: "hw", what: "new", id, title });
  // v151: уведомление в браузер/телефон (Web Push), если ученик их включил и не отключил напоминания о домашке. Раньше о новом ДЗ было только письмо
  if (st) import("./study.js").then((S) => S.pushHwNew(st.id, { id, title, n: items.length, due, tutor: whoIs(u) })).catch((e) => console.error("push", e.message));
  return fullHw(u, hwRow(id));
}
/** v146: выдать ДЗ из другого модуля («Работа над ошибками») — те же проверки, что у POST /api/hw */
export const createHwFor = (u, b) => createHw(u, b);
const recentPick = new Map(); // v151: «тутор:ученик:экзамен:номера» → последнее ДЗ со случайными заданиями (защита от двойного нажатия)
const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };

/** subj — только ДЗ этого предмета (у ученика и у репетитора); без subj — все (так спрашивали клиенты до v137) */
function listHw(u, studentId, subj) {
  const me = roleOf(u), w = subjSql(subj);
  const rows = me === "tutor"
    ? (studentId ? db.prepare(`SELECT * FROM hw WHERE tutor_id=? AND student_id=?${w} ORDER BY created_at DESC`).all(u.id, studentId) : db.prepare(`SELECT * FROM hw WHERE tutor_id=?${w} ORDER BY created_at DESC`).all(u.id))
    : db.prepare(`SELECT * FROM hw WHERE student_id=?${w} ORDER BY created_at DESC`).all(u.id);
  const st = db.prepare("SELECT COUNT(*) total, SUM(done) done, SUM(hard) hard, SUM(CASE WHEN result='bad' OR (result='' AND auto='bad') THEN 1 ELSE 0 END) bad, SUM(CASE WHEN result='ok' OR (result='' AND auto='ok') THEN 1 ELSE 0 END) ok, SUM(CASE WHEN student_answer<>'' THEN 1 ELSE 0 END) answered FROM hw_items WHERE hw_id=?");
  const cm = db.prepare("SELECT COUNT(*) n, MAX(created_at) last FROM hw_comments WHERE hw_id=?");
  const last = db.prepare("SELECT MAX(created_at) t FROM hw_comments WHERE hw_id=? AND role<>?");
  return rows.slice(0, 300).map((h) => { const s = st.get(h.id), c = cm.get(h.id), other = userById(me === "tutor" ? h.student_id : h.tutor_id);
    return { id: h.id, title: h.title, exam: h.exam, due: h.due, note: decText(h.note), answers: h.answers, createdAt: h.created_at, closed: !!h.closed_at, seen: !!(me === "tutor" ? h.seen_tutor : h.seen_student), other: pub(other),
      total: s.total, done: s.done || 0, hard: s.hard || 0, bad: s.bad || 0, ok: s.ok || 0, answered: s.answered || 0, started: h.started_at, finished: h.finished_at, spent: h.spent, comments: c.n, lastComment: c.last || 0, lastOther: last.get(h.id, me).t || 0 }; });
}
function fullHw(u, h) {
  const me = roleOf(u);
  if (me === "tutor" ? !h.seen_tutor : !h.seen_student) db.prepare(me === "tutor" ? "UPDATE hw SET seen_tutor=1 WHERE id=?" : "UPDATE hw SET seen_student=1 WHERE id=?").run(h.id);
  const items = itemsOf(h.id).map((i) => { const show = me === "tutor" || h.answers === "always" || (h.answers === "after" && h.finished_at > 0);
    return { id: i.id, pos: i.pos, exam: i.exam, n: i.n, taskId: i.task_id, grp: i.grp, ctx: i.ctx, cfig: P(i.cfig), text: i.text, fig: P(i.fig), ...(i.task_id && /^I[EO]/.test(i.task_id) ? { files: fileLinks(bankById(i.task_id)) || undefined } : {}), answer: show ? i.answer : null, solution: show ? i.solution : null, done: !!i.done, doneAt: i.done_at, hard: !!i.hard, result: i.result,
      myAnswer: i.student_answer, auto: h.finished_at > 0 || me === "tutor" ? i.auto : "", part1: PART1(i.exam, i.n) }; });
  const comments = db.prepare("SELECT id,item_id,user_id,role,created_at,text FROM hw_comments WHERE hw_id=? ORDER BY created_at").all(h.id).map((c) => ({ id: c.id, itemId: c.item_id, mine: c.user_id === u.id, role: c.role, createdAt: c.created_at, text: decText(c.text) }));
  const other = userById(me === "tutor" ? h.student_id : h.tutor_id);
  return { id: h.id, title: h.title, note: decText(h.note), exam: h.exam, due: h.due, answers: h.answers, createdAt: h.created_at, closed: !!h.closed_at, tutorId: h.tutor_id, studentId: h.student_id, other: pub(other), items, comments,
    started: h.started_at, finished: h.finished_at, spent: h.spent, now: now() };
}
function editHw(u, h, b) {
  if (h.tutor_id !== u.id) throw Err(403, "forbidden", "Менять задание может только репетитор");
  if (b.title !== undefined) db.prepare("UPDATE hw SET title=? WHERE id=?").run(String(b.title).trim().slice(0, 120) || h.title, h.id);
  if (b.note !== undefined) db.prepare("UPDATE hw SET note=? WHERE id=?").run(encText(maskBad(String(b.note).trim().slice(0, 2000))), h.id);
  if (b.due !== undefined) db.prepare("UPDATE hw SET due=? WHERE id=?").run(/^\d{4}-\d{2}-\d{2}$/.test(String(b.due)) ? b.due : "", h.id);
  if (["after", "always", "never"].includes(b.answers)) db.prepare("UPDATE hw SET answers=? WHERE id=?").run(b.answers, h.id);
  if (b.closed !== undefined) db.prepare("UPDATE hw SET closed_at=? WHERE id=?").run(b.closed ? now() : 0, h.id);
  if (b.reopen) db.prepare("UPDATE hw SET finished_at=0, started_at=0, spent=0, seen_student=0 WHERE id=?").run(h.id); // вернуть ученику на доработку: ответы остаются, время идёт заново
  emit(h.student_id, { t: "hw", what: b.reopen ? "reopen" : "edit", id: h.id, title: h.title });
  return fullHw(u, hwRow(h.id));
}
function setItem(u, h, iid, b) {
  const i = db.prepare("SELECT * FROM hw_items WHERE id=? AND hw_id=?").get(String(iid || ""), h.id); if (!i) throw Err(404, "not_found", "Задание не найдено");
  const me = roleOf(u);
  if (me === "student") {
    if (h.closed_at) throw Err(409, "closed", "Задание закрыто репетитором");
    if (b.answer !== undefined) { if (h.finished_at) throw Err(409, "finished", "Работа уже завершена"); const a = String(b.answer).trim().slice(0, 200);
      db.prepare("UPDATE hw_items SET student_answer=?, done=?, done_at=? WHERE id=?").run(a, a ? 1 : 0, a ? now() : 0, i.id); if (!h.started_at) db.prepare("UPDATE hw SET started_at=? WHERE id=?").run(now(), h.id); }
    if (b.done !== undefined && !h.finished_at) db.prepare("UPDATE hw_items SET done=?, done_at=? WHERE id=?").run(b.done ? 1 : 0, b.done ? now() : 0, i.id);
    if (b.hard !== undefined) db.prepare("UPDATE hw_items SET hard=? WHERE id=?").run(b.hard ? 1 : 0, i.id);
    db.prepare("UPDATE hw SET seen_tutor=0 WHERE id=?").run(h.id);
  } else if (b.result !== undefined) { db.prepare("UPDATE hw_items SET result=? WHERE id=?").run(["ok", "bad"].includes(b.result) ? b.result : "", i.id); try { reviewFromItem(i.id); } catch (e) { console.error("review", e.message); } }
  emit(me === "student" ? h.tutor_id : h.student_id, { t: "hw", what: "progress", id: h.id });
  return fullHw(u, hwRow(h.id));
}
/** Работа ученика: start — засечь время, finish — сдать: автопроверка ответов, время решения */
function work(u, h, what, b) {
  if (roleOf(u) !== "student" || h.student_id !== u.id) throw Err(403, "forbidden", "Только для ученика");
  if (h.closed_at) throw Err(409, "closed", "Задание закрыто репетитором");
  if (what === "start") { if (!h.started_at && !h.finished_at) db.prepare("UPDATE hw SET started_at=? WHERE id=?").run(now(), h.id); emit(h.tutor_id, { t: "hw", what: "progress", id: h.id }); return fullHw(u, hwRow(h.id)); }
  if (what === "finish") {
    if (h.finished_at) throw Err(409, "finished", "Работа уже завершена");
    const t = now(), started = h.started_at || t; let ok = 0, bad = 0, blank = 0;
    for (const i of itemsOf(h.id)) {
      const a = String(i.student_answer || "").trim(); if (!a) { blank++; db.prepare("UPDATE hw_items SET auto='' WHERE id=?").run(i.id); continue; }
      const auto = PART1(i.exam, i.n) ? (sameAnswer(a, i.answer, { exam: i.exam, ordered: !!(bankById(i.task_id || "") || {}).ordered }) ? "ok" : "bad") : ""; if (auto === "ok") ok++; else if (auto === "bad") bad++;
      db.prepare("UPDATE hw_items SET auto=?, done=1, done_at=CASE WHEN done_at>0 THEN done_at ELSE ? END WHERE id=?").run(auto, t, i.id);
    }
    const spent = Math.max(0, Math.min(Math.round((t - started) / 1000), 12 * 3600)); // не больше 12 часов — иначе ученик просто забыл закрыть вкладку
    db.prepare("UPDATE hw SET finished_at=?, spent=?, seen_tutor=0 WHERE id=?").run(t, spent, h.id);
    try { reviewFromHw(h.id); } catch (e) { console.error("review", e.message); } // v146: ошибки — в очередь «Работа над ошибками»
    emit(h.tutor_id, { t: "hw", what: "finished", id: h.id, title: h.title });
    const r = fullHw(u, hwRow(h.id)); r.summary = { ok, bad, blank, total: r.items.length, spent }; return r;
  }
  throw Err(404, "not_found", "Не найдено");
}
function addComment(u, h, b) {
  const text = maskBad(String(b.text || "").trim().slice(0, COMMENT_MAX)); if (text.length < 1) throw Err(400, "short", "Напишите комментарий");
  const itemId = String(b.item_id || ""); if (itemId && !db.prepare("SELECT 1 FROM hw_items WHERE id=? AND hw_id=?").get(itemId, h.id)) throw Err(404, "not_found", "Задание не найдено");
  if (db.prepare("SELECT COUNT(*) n FROM hw_comments WHERE user_id=? AND created_at>?").get(u.id, now() - 864e5).n >= COMMENTS_PER_DAY) throw Err(429, "rate_limited", "Слишком много комментариев за сутки");
  const me = roleOf(u);
  db.prepare("INSERT INTO hw_comments(hw_id,item_id,user_id,role,created_at,text) VALUES(?,?,?,?,?,?)").run(h.id, itemId, u.id, me, now(), encText(text));
  db.prepare(me === "tutor" ? "UPDATE hw SET seen_student=0 WHERE id=?" : "UPDATE hw SET seen_tutor=0 WHERE id=?").run(h.id);
  emit(me === "tutor" ? h.student_id : h.tutor_id, { t: "hw", what: "comment", id: h.id, title: h.title });
  return fullHw(u, hwRow(h.id));
}
function delComment(u, h, cid) {
  const r = db.prepare("DELETE FROM hw_comments WHERE id=? AND hw_id=? AND user_id=?").run(+cid || 0, h.id, u.id);
  if (!r.changes) throw Err(404, "not_found", "Комментарий не найден");
  emit(h.tutor_id === u.id ? h.student_id : h.tutor_id, { t: "hw", what: "progress", id: h.id });
  return fullHw(u, hwRow(h.id));
}
/** Статистика ученика по номерам: сколько выдано, сделано, с ошибкой, «не получилось» → слабые номера */
export function statsOf(tutorId, studentId, subj) {
  const rows = db.prepare(`SELECT i.exam, i.n, COUNT(*) total, SUM(i.done) done, SUM(i.hard) hard, SUM(CASE WHEN i.result='bad' OR (i.result='' AND i.auto='bad') THEN 1 ELSE 0 END) bad, SUM(CASE WHEN i.result='ok' OR (i.result='' AND i.auto='ok') THEN 1 ELSE 0 END) ok,
    SUM(CASE WHEN i.result='bad' OR (i.result='' AND i.auto='bad') OR i.hard=1 THEN 1 ELSE 0 END) trouble, SUM(CASE WHEN i.done=0 AND i.result<>'bad' AND i.auto<>'bad' AND i.hard=0 AND (h.closed_at>0 OR (h.due<>'' AND h.due<date('now')) OR EXISTS(SELECT 1 FROM hw_items j WHERE j.hw_id=h.id AND j.done=1)) THEN 1 ELSE 0 END) nd
    FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE h.student_id=? ${tutorId ? "AND h.tutor_id=?" : ""}${isSubj(subj) ? ` AND i.exam IN (${examsOf(subj).map((e) => `'${e}'`).join(",")})` : ""} GROUP BY i.exam, i.n ORDER BY i.exam, i.n`).all(...(tutorId ? [studentId, tutorId] : [studentId]));
  const out = { ege: [], oge: [], base: [], rege: [], roge: [], iege: [], ioge: [] }; // v120: и русский
  for (const r of rows) { const trouble = r.trouble || 0, notDone = r.nd || 0;
    // «слабость» номера (0–100): задания с ошибкой или «не получилось» весят вдвое больше, чем просто невыполненные
    // (невыполненные считаются только в ДЗ, которое закрыто, просрочено или уже начато учеником — свежее ДЗ не делает номер «слабым»)
    const score = r.total ? Math.min(100, Math.round(((trouble * 2 + notDone) / (r.total * 2)) * 100)) : 0;
    out[examId(r.exam)].push({ n: r.n, total: r.total, done: r.done || 0, hard: r.hard || 0, bad: r.bad || 0, ok: r.ok || 0, score, label: NUM_RU(r.exam, r.n) }); }
  // v133: слабые места по всем предметам (русский, информатика тоже).
  // v151: комментарий стоял в середине выражения и «съедал» фильтр, сортировку и обрезку — в «Слабые места» попадали все номера, даже решённые без ошибок
  const weak = Object.entries(out).flatMap(([ex, arr]) => arr.map((x) => ({ ...x, exam: ex })))
    .filter((x) => x.bad + x.hard > 0 || (x.total >= 2 && x.done < x.total)).sort((a, b) => b.score - a.score || (b.bad + b.hard) - (a.bad + a.hard)).slice(0, 6);
  return { ...out, weak };
}

// ---------- маршруты ----------
/** Возвращает ответ или undefined, если адрес не наш */
export function hwRoute(m, p, url, b, u) {
  const me = roleOf(u);
  const subjQ = url.searchParams.get("subj"); // v137: кабинет предмета
  if (p === "/api/link" && m === "GET") return { code: fmtCode(codeOf(u)), role: me, links: linksOf(u, subjQ), limit: me === "tutor" ? limitsFor(u).students : 0, unlimited: isAdmin(u), badges: badges(u) };
  if (p === "/api/link/request" && m === "POST") return requestLink(u, b.code, b.subj);
  if (p === "/api/link/subjects" && m === "POST") return setSubjects(u, b.id, b.subjs);
  if (p === "/api/link/accept" && m === "POST") return acceptLink(u, b.id);
  if ((p === "/api/link/decline" || p === "/api/link/cancel") && m === "POST") return dropLink(u, b.id);
  if (p === "/api/link/journal" && m === "POST") return setJournal(u, b.id, b.sid);
  const lm = p.match(/^\/api\/link\/([a-f0-9]{16})$/); if (lm && m === "DELETE") return dropLink(u, lm[1]);

  if (p === "/api/hw/stats" && m === "GET") {
    const sid = url.searchParams.get("student") || "";
    if (me === "student") return statsOf(null, u.id, subjQ);
    if (!activeLink(u.id, sid) && !db.prepare("SELECT 1 FROM hw WHERE tutor_id=? AND student_id=? LIMIT 1").get(u.id, sid)) throw Err(404, "not_found", "Ученик не найден");
    return statsOf(u.id, sid, subjQ);
  }
  if (p === "/api/hw" && m === "GET") return { list: listHw(u, url.searchParams.get("student") || "", subjQ) };
  if (p === "/api/hw" && m === "POST") return createHw(u, b);
  const hm = p.match(/^\/api\/hw\/([a-f0-9]{12})(?:\/(item|comment|work)\/([\w]{1,12}))?$/);
  if (hm) {
    const h = myHw(u, hm[1]);
    if (!hm[2]) {
      if (m === "GET") return fullHw(u, h);
      if (m === "POST") return editHw(u, h, b);
      if (m === "DELETE") { if (h.tutor_id !== u.id) throw Err(403, "forbidden", "Удалить задание может только репетитор"); db.prepare("DELETE FROM hw WHERE id=?").run(h.id); emit(h.student_id, { t: "hw", what: "deleted", id: h.id }); return { ok: true }; }
    }
    if (hm[2] === "item" && m === "POST") return setItem(u, h, hm[3], b);
    if (hm[2] === "work" && m === "POST") return work(u, h, hm[3], b);
    if (hm[2] === "comment" && m === "DELETE") return delComment(u, h, hm[3]);
  }
  const cm = p.match(/^\/api\/hw\/([a-f0-9]{12})\/comment$/);
  if (cm && m === "POST") return addComment(u, myHw(u, cm[1]), b);
  return undefined;
}
