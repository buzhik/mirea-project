// v48: доска для занятий — одна на пару «репетитор–ученик», внутри листы по занятиям.
// Содержимое листа — объекты (штрихи, фигуры, текст, задания банка, картинки); каждый объект хранится отдельной строкой,
// зашифрованной тем же ключом, что переписка (data/chat.key). Номер версии seq растёт на каждое изменение листа —
// по нему второй участник получает только новое (SSE-поток или запрос ?after=). Доску видят ровно два участника пары;
// каждый запрос проверяет членство, писать можно только при активной связи. Картинки лежат на диске в зашифрованном виде.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { db, now } from "./db.js";
import { config } from "./config.js";
import { activeLink, linkSubjs } from "./hw.js";
import { encrypt, decrypt, encText, decText, encryptBytes, decryptBytes } from "./secret.js";
import { bankById, bankIndex, bankAll } from "./bank/index.js";
import { fileLinks } from "./inf-file-route.js"; // v139: ссылки на файлы к заданиям информатики
import { splitSource, rusTextSets } from "./mock.js";
import { EXAMS, isExam, subjId } from "./exams.js";
import { emit } from "./events.js";
import { areFriends, pubFriend } from "./friends.js";
import { hasBad } from "./profanity.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
const FILES = path.resolve(config.dataDir, "files", "board");
fs.mkdirSync(FILES, { recursive: true });

db.exec(`
CREATE TABLE IF NOT EXISTS boards(
  id TEXT PRIMARY KEY,
  pair TEXT NOT NULL UNIQUE,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS board_sheets(
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  seq INTEGER NOT NULL DEFAULT 0,
  bg TEXT NOT NULL DEFAULT 'grid'
);
CREATE INDEX IF NOT EXISTS board_sheets_b ON board_sheets(board_id, created_at);
CREATE TABLE IF NOT EXISTS board_objs(
  sheet_id TEXT NOT NULL REFERENCES board_sheets(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  by_id TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  body BLOB,
  PRIMARY KEY(sheet_id, id)
);
CREATE INDEX IF NOT EXISTS board_objs_seq ON board_objs(sheet_id, seq);
CREATE TABLE IF NOT EXISTS board_files(
  id TEXT PRIMARY KEY,
  sheet_id TEXT NOT NULL REFERENCES board_sheets(id) ON DELETE CASCADE,
  by_id TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS board_files_s ON board_files(sheet_id);
CREATE TABLE IF NOT EXISTS board_members(
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  added_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  PRIMARY KEY(board_id, user_id)
);
CREATE INDEX IF NOT EXISTS board_members_u ON board_members(user_id);
`);
// v94: общие доски — kind='group', владелец в tutor_id (= student_id), участники в board_members (владелец тоже), pair = 'g:'+id
for (const q of ["ALTER TABLE boards ADD COLUMN kind TEXT NOT NULL DEFAULT 'pair'", "ALTER TABLE boards ADD COLUMN title TEXT NOT NULL DEFAULT ''"]) { try { db.exec(q); } catch {} }

// v137: у доски пары свой предмет — по каждому предмету с учеником своя доска. Старые доски — математика (миграция — migrate-subjects.js).
// Ключ пары: математика — «a|b» (как было), русский и информатика — «a|b|rus», «a|b|inf».
try { db.exec("ALTER TABLE boards ADD COLUMN subj TEXT NOT NULL DEFAULT 'math'"); } catch {}
export const pairKey = (a, b, subj) => { const k = [a, b].sort().join("|"); return subj && subj !== "math" ? k + "|" + subj : k; };

// v114: звонки через Яндекс.Телемост
db.exec(`CREATE TABLE IF NOT EXISTS board_calls(
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  link TEXT NOT NULL,
  started_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  ended_by TEXT
)`);
try { db.exec("CREATE INDEX IF NOT EXISTS board_calls_b ON board_calls(board_id)"); } catch {}
// v135: доски человека (счётчик, группы, удаление аккаунта) — без просмотра всей таблицы
for (const q of ["CREATE INDEX IF NOT EXISTS boards_tutor ON boards(tutor_id, kind)", "CREATE INDEX IF NOT EXISTS boards_student ON boards(student_id)", "CREATE INDEX IF NOT EXISTS board_calls_u ON board_calls(started_by)"]) { try { db.exec(q); } catch {} }

// ---------- лимиты ----------
export const LIM = {
  objBytes: 64 * 1024,        // один объект (JSON) — штрих до ~3000 точек
  opsPerPost: 120,            // объектов в одном запросе
  objsPerSheet: 30000,        // живых объектов на листе
  sheetsPerBoard: 300,
  ptsPerPath: 3000,
  textLen: 5000, // v107: решения блока ОГЭ 1–5 (пять заданий) — длиннее
  titleLen: 80,
  imgBytes: 4 * 1024 * 1024,
  imgSide: 8000,              // px по стороне
  imgPixels: 40e6,            // 40 мегапикселей — больше нечего показывать на доске
  imgsPerSheet: 80,
  imgBytesPerBoard: 200 * 1024 * 1024,
  opsPerMinute: Math.max(100, +(process.env.BOARD_OPS_PER_MINUTE || 2400)), // объектов в минуту от одного человека (быстрый почерк — около 100); переменная нужна нагрузочным тестам
  streamsPerUser: 6,          // одновременных подключений к потоку
  coord: 2e6,
  membersPerGroup: 12,        // v94: людей на общей доске (вместе с владельцем)
  groupsPerUser: 40,          // общих досок, которые создал один человек
  groupsJoined: 100,          // общих досок, где человек участник
};
const IMG_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const SHAPES = new Set(["line", "arrow", "rect", "square", "ellipse", "circle", "tri", "rtri", "iso", "para", "trap", "rhomb", "cube", "box", "pyr", "pyr3", "prism", "cyl", "cone", "axes", "angle"]);
const BGS = new Set(["grid", "dots", "lines", "plain", "dark"]);
const roleOf = (u) => (u.role === "student" ? "student" : "tutor");
const userById = (id) => db.prepare("SELECT id,email,role,first_name,last_name FROM users WHERE id=?").get(id);
const pub = (x) => (x ? { id: x.id, email: x.email, name: `${x.first_name || ""} ${x.last_name || ""}`.trim(), role: roleOf(x) } : null);
const newId = (n = 16) => crypto.randomBytes(n / 2).toString("hex");

// ---------- доступ ----------
/** пара «я — собеседник» в кабинете предмета subj и её доска (создаётся при первом обращении, если ученик записан на этот предмет).
 *  v137: писать можно, только пока связь активна и ученик записан на предмет доски; иначе доска — только для чтения */
function pairAccess(u, otherId, { create = false, subj = "math" } = {}) {
  const other = userById(String(otherId || "")); if (!other || other.id === u.id) throw Err(404, "not_found", "Собеседник не найден");
  const me = roleOf(u), ot = roleOf(other); subj = subjId(subj);
  const tutorId = me === "tutor" ? u.id : other.id, studentId = me === "tutor" ? other.id : u.id;
  const link = me !== ot ? activeLink(tutorId, studentId) : null;
  const linked = !!link && linkSubjs(link).includes(subj);
  let board = me !== ot ? db.prepare("SELECT * FROM boards WHERE pair=?").get(pairKey(u.id, other.id, subj)) : null;
  // ни связи, ни доски — для нас этого человека «нет»: чужой по id не узнает даже, существует ли аккаунт
  if (!board && !link) throw Err(404, "not_found", "Собеседник не найден");
  if (!board && !linked) throw Err(403, "not_enrolled", "Ученик не записан на этот предмет — отметьте предмет в карточке ученика.");
  if (!board && create) { board = { id: newId(24), pair: pairKey(u.id, other.id, subj), tutor_id: tutorId, student_id: studentId, created_at: now(), subj }; db.prepare("INSERT INTO boards(id,pair,tutor_id,student_id,created_at,subj) VALUES(?,?,?,?,?,?)").run(board.id, board.pair, tutorId, studentId, board.created_at, subj); }
  return { other, linked, board: board || null, tutorId, studentId, subj };
}
/** лист по id: только участникам доски */
function sheetAccess(u, sheetId) {
  const sh = db.prepare("SELECT * FROM board_sheets WHERE id=?").get(String(sheetId || "")); if (!sh) throw Err(404, "not_found", "Лист не найден");
  const board = db.prepare("SELECT * FROM boards WHERE id=?").get(sh.board_id);
  if (board && board.kind === "group") { if (!isMember(board.id, u.id)) throw Err(404, "not_found", "Лист не найден"); return { sh, board, linked: true, otherId: null, group: true }; }
  if (!board || (board.tutor_id !== u.id && board.student_id !== u.id)) throw Err(404, "not_found", "Лист не найден"); // чужой лист неотличим от несуществующего
  const link = activeLink(board.tutor_id, board.student_id), linked = !!link && linkSubjs(link).includes(board.subj || "math");
  return { sh, board, linked, otherId: board.tutor_id === u.id ? board.student_id : board.tutor_id };
}
const needWrite = (acc) => { if (!acc.linked) throw Err(403, "no_link", "Рисовать нельзя: связь разорвана или ученик больше не записан на этот предмет. Свяжите аккаунты во вкладке «ДЗ» или отметьте предмет в карточке ученика."); };

// ---------- частота ----------
const rate = new Map(); // uid → [ts...] объектов
function admit(uid, n) {
  const t = now(), w = (rate.get(uid) || []).filter((x) => t - x < 60e3);
  if (w.length + n > LIM.opsPerMinute) throw Err(429, "rate_limited", "Слишком много изменений подряд. Подождите минуту.");
  for (let i = 0; i < n; i++) w.push(t); rate.set(uid, w); if (rate.size > 5000) rate.clear();
}

// ---------- проверка объектов ----------
const num = (v, lo, hi) => { const x = typeof v === "number" ? v : NaN; if (!Number.isFinite(x) || x < lo || x > hi) throw Err(400, "bad_object", "Неверные координаты или размер"); return Math.round(x * 10) / 10; };
const color = (c) => { const s = String(c || "#1d1a33").toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(s)) throw Err(400, "bad_object", "Неверный цвет"); return s; };
const ID = /^[a-f0-9]{16}$/;
const str = (s, n) => { if (s !== undefined && s !== null && typeof s !== "string" && typeof s !== "number") throw Err(400, "bad_object", "Ожидался текст"); const t = String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""); if (t.length > n) throw Err(400, "too_long", `Слишком длинный текст (до ${n} символов)`); return t; };
/** нормализует объект: оставляет только известные поля с допустимыми значениями */
export function cleanObj(o, ctx) {
  if (!o || typeof o !== "object" || !ID.test(String(o.id || ""))) throw Err(400, "bad_object", "Неверный объект");
  const C = LIM.coord, k = String(o.k || ""); const out = { id: o.id, k };
  if (k === "path") {
    const pts = Array.isArray(o.pts) ? o.pts : []; if (pts.length < 1 || pts.length > LIM.ptsPerPath) throw Err(400, "bad_object", "Слишком длинный штрих");
    out.pts = pts.map((p) => [num(p[0], -C, C), num(p[1], -C, C)]); out.c = color(o.c); out.w = num(o.w, 0.5, 60); if (o.op !== undefined) out.op = num(o.op, 0.1, 1);
  } else if (k === "shape") {
    if (!SHAPES.has(o.s)) throw Err(400, "bad_object", "Неизвестная фигура");
    out.s = o.s; out.x = num(o.x, -C, C); out.y = num(o.y, -C, C); out.w = num(o.w, -C, C); out.h = num(o.h, -C, C); out.c = color(o.c); out.lw = num(o.lw, 0.5, 30); if (o.fill) out.fill = true;
  } else if (k === "text") {
    out.x = num(o.x, -C, C); out.y = num(o.y, -C, C); out.text = str(o.text, LIM.textLen); out.c = color(o.c); out.size = num(o.size, 8, 160); if (o.w !== undefined) out.w = num(o.w, 40, 4000); if (o.card === true) out.card = true; // v106: «карточка» — текст на белой подложке (решение из банка)
    if (!out.text.trim()) throw Err(400, "bad_object", "Пустой текст");
  } else if (k === "task") {
    const bid = String(o.bank || "").toUpperCase(); const it = ctx.bank(bid); if (!it) throw Err(404, "not_found", "Задание не найдено");
    out.bank = it.id; out.x = num(o.x, -C, C); out.y = num(o.y, -C, C); out.w = num(o.w, 200, 3000); out.n = it.n; out.exam = it.exam; out.text = String(it.text || "").slice(0, 6000);
    if (o.sc !== undefined) out.sc = num(o.sc, 0.3, 5); // v112: масштаб карточки (ресайз задания целиком) — валидируем диапазон, чтобы нельзя было прислать произвольное значение
    if (it.fig) out.fig = it.fig; if (it.files) out.files = fileLinks(it); if (o.lock === true) out.lock = true; // закреплённую карточку нельзя сдвинуть или удалить случайно
    // блок ОГЭ 1–5: на доску идут сюжет, рисунок и условия подзаданий — без ответов и решений (их отдаёт /task только репетитору)
    if (it.block) out.block = { context: it.block.context || "", fig: it.block.fig || null, tasks: (it.block.tasks || []).map((t) => ({ n: t.n, text: t.text, fig: t.fig || null })) };
    // v133: «только вопрос» — задание по русскому из варианта на доске: исходный текст стоит рядом отдельной карточкой, в карточке задания — только вопрос
    if (o.qo === true && /^r/.test(it.exam)) { const sp = splitSource(it.text); if (sp && sp.q) { out.text = sp.q.slice(0, 6000); out.qo = true; } }
  } else if (k === "ref") {
    // v116: карточка справочника — на сервере храним только адрес карточки (раздел + номер); содержимое рисует клиент из своего справочника
    const sec = String(o.sec || ""); if (!/^[a-z0-9_-]{1,40}$/i.test(sec)) throw Err(400, "bad_object", "Неверный раздел справочника");
    out.sec = sec; out.idx = Math.round(num(o.idx, -1, 500)); // -1 — весь раздел одной карточкой
    out.x = num(o.x, -C, C); out.y = num(o.y, -C, C); out.w = num(o.w, 200, 3000);
    if (o.sc !== undefined) out.sc = num(o.sc, 0.3, 5); if (o.lock === true) out.lock = true;
    out.secT = str(o.secT, 120); out.secIc = str(o.secIc, 20); out.itemH = str(o.itemH, 200);
  } else if (k === "mat") {
    // v117: «Материалы 1–11 классов» — теория, разбор примеров или задания урока. Теорию клиент берёт из своих уроков по адресу (класс + урок),
    // а тексты выпавших заданий храним, чтобы у всех участников на доске было одно и то же (задания генерируются случайно)
    out.g = Math.round(num(o.g, 1, 11)); const li = String(o.li ?? ""); if (!/^r?c?\d{1,3}$/.test(li)) throw Err(400, "bad_object", "Неверный урок"); // v123: «r…» — урок русского языка
    out.li = li; // v148.1: раньше эта команда стояла внутри комментария, адрес урока не сохранялся → «Урок не найден» у ученика и после обновления страницы
    if (!["th", "ex", "tasks"].includes(o.part)) throw Err(400, "bad_object", "Неверная часть урока"); out.part = o.part;
    out.x = num(o.x, -C, C); out.y = num(o.y, -C, C); out.w = num(o.w, 200, 3000); out.lt = str(o.lt, 200);
    if (o.part === "tasks") {
      out.seed = Math.round(num(o.seed, 0, 2147483647)); out.n = Math.round(num(o.n, 1, 40)); // v148.5: в контрольных по русскому до 16+ заданий
      const qs = Array.isArray(o.qs) ? o.qs : []; if (!qs.length || qs.length > 40) throw Err(400, "bad_object", "Неверный список заданий");
      out.qs = qs.map((q) => { const s = str(q, 1500); if (!s.trim()) throw Err(400, "bad_object", "Пустое задание"); return s; });
      if (o.nums !== undefined) { const ns = Array.isArray(o.nums) ? o.nums : []; if (ns.length !== out.qs.length) throw Err(400, "bad_object", "Неверная нумерация"); out.nums = ns.map((x) => Math.round(num(x, 1, 50))); }
    }
    if (o.sc !== undefined) out.sc = num(o.sc, 0.3, 5); if (o.lock === true) out.lock = true;
  } else if (k === "img") {
    const f = ctx.file(String(o.file || "")); if (!f) throw Err(404, "not_found", "Картинка не найдена");
    out.file = f.id; out.x = num(o.x, -C, C); out.y = num(o.y, -C, C); out.w = num(o.w, 4, 20000); out.h = num(o.h, 4, 20000); if (o.lock === true) out.lock = true;
    if (o.z !== undefined) out.z = Math.round(num(o.z, -1e6, 1e6)); // v133: «на задний план» — картинка рисуется под штрихами (меньше z — ниже)
  } else throw Err(400, "bad_object", "Неизвестный тип объекта");
  if (o.r !== undefined && k !== "path") out.r = num(o.r, -360, 360);
  const s = JSON.stringify(out); if (s.length > LIM.objBytes) throw Err(413, "too_large", "Слишком большой объект");
  return out;
}

// ---------- поток изменений (SSE) ----------
const streams = new Map(); // sheetId → Set<{res, uid}>
const presence = (sheetId) => [...new Set([...(streams.get(sheetId) || [])].map((s) => s.uid))];
function broadcast(sheetId, payload, exceptRes) {
  const S = streams.get(sheetId); if (!S) return; const line = `data: ${JSON.stringify(payload)}\n\n`;
  for (const s of S) { if (s.res === exceptRes) continue; try { s.res.write(line); } catch {} }
}
/** v133: событие всем, кто сейчас на любом листе этой доски (новый или удалённый лист — список листов обновляется у всех сразу) */
function boardBroadcast(boardId, payload, exceptSheet) {
  for (const s of db.prepare("SELECT id FROM board_sheets WHERE board_id=?").all(boardId)) if (s.id !== exceptSheet) broadcast(s.id, payload);
}
function stream(u, sheetId, after, req, res) {
  const acc = sheetAccess(u, sheetId); const sid = acc.sh.id;
  const mine = [...streams.values()].reduce((n, S) => n + [...S].filter((s) => s.uid === u.id).length, 0);
  if (mine >= LIM.streamsPerUser) throw Err(429, "rate_limited", "Слишком много открытых окон доски");
  res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", connection: "keep-alive", "x-accel-buffering": "no", "x-content-type-options": "nosniff" });
  res.write(`retry: 3000\n: hi\n\n`);
  const me = { res, uid: u.id }; if (!streams.has(sid)) streams.set(sid, new Set()); streams.get(sid).add(me);
  // догоняем: всё, что изменилось после after
  const catchUp = objsAfter(sid, after); res.write(`data: ${JSON.stringify({ t: "objs", ...catchUp })}\n\n`);
  const who = () => broadcast(sid, { t: "presence", users: presence(sid) });
  who();
  const ping = setInterval(() => { try { res.write(": ping\n\n"); } catch {} }, 25e3);
  const bye = () => { clearInterval(ping); const S = streams.get(sid); if (S) { S.delete(me); if (!S.size) streams.delete(sid); } who(); };
  req.on("close", bye); res.on("close", bye); res.on("error", bye);
  return null; // ответ уже пишется
}

// ---------- листы ----------
const sheetRow = (s) => ({ id: s.id, title: decText(s.title), created: s.created_at, updated: s.updated_at, seq: s.seq, bg: s.bg });
function overview(u, otherId, subj) {
  const acc = pairAccess(u, otherId, { subj });
  const sheets = acc.board ? db.prepare("SELECT * FROM board_sheets WHERE board_id=? ORDER BY created_at DESC, rowid DESC").all(acc.board.id).map(sheetRow) : [];
  const activeCall = acc.board ? activeRow(acc.board) : null;
  return { other: pub(acc.other), linked: acc.linked, subj: acc.subj, me: u.id, sheets, limits: { objsPerSheet: LIM.objsPerSheet, imgBytes: LIM.imgBytes, imgsPerSheet: LIM.imgsPerSheet, textLen: LIM.textLen }, boardId: acc.board ? acc.board.id : null, call: callPub(activeCall) };
}
function createSheet(u, otherId, b, groupAcc, subj) {
  const acc = groupAcc || pairAccess(u, otherId, { create: true, subj }); needWrite(acc);
  if (db.prepare("SELECT COUNT(*) n FROM board_sheets WHERE board_id=?").get(acc.board.id).n >= LIM.sheetsPerBoard) throw Err(400, "too_many", `На доске уже ${LIM.sheetsPerBoard} листов — удалите старые`);
  const title = str(b.title, LIM.titleLen).trim() || new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  const bg = BGS.has(b.bg) ? b.bg : "grid"; const s = { id: newId(24), board_id: acc.board.id, title: encText(title), created_at: now(), updated_at: now(), seq: 0, bg };
  db.prepare("INSERT INTO board_sheets(id,board_id,title,created_at,updated_at,seq,bg) VALUES(?,?,?,?,?,?,?)").run(s.id, s.board_id, s.title, s.created_at, s.updated_at, 0, bg);
  boardBroadcast(acc.board.id, { t: "sheets", by: u.id, add: sheetRow(s) }, s.id);
  return { ok: true, sheet: sheetRow(s) };
}
function updateSheet(u, sheetId, b) {
  const acc = sheetAccess(u, sheetId); needWrite(acc); const sets = [], args = [];
  if (b.title !== undefined) { const t = str(b.title, LIM.titleLen).trim(); if (!t) throw Err(400, "empty", "Название пустое"); sets.push("title=?"); args.push(encText(t)); }
  if (b.bg !== undefined) { if (!BGS.has(b.bg)) throw Err(400, "bad_bg", "Неизвестный фон"); sets.push("bg=?"); args.push(b.bg); }
  if (!sets.length) throw Err(400, "empty", "Нечего менять");
  db.prepare(`UPDATE board_sheets SET ${sets.join(",")}, updated_at=? WHERE id=?`).run(...args, now(), acc.sh.id);
  const s = db.prepare("SELECT * FROM board_sheets WHERE id=?").get(acc.sh.id); broadcast(acc.sh.id, { t: "sheet", sheet: sheetRow(s) });
  return { ok: true, sheet: sheetRow(s) };
}
function deleteSheet(u, sheetId) {
  const acc = sheetAccess(u, sheetId); needWrite(acc);
  for (const f of db.prepare("SELECT id FROM board_files WHERE sheet_id=?").all(acc.sh.id)) fs.rmSync(path.join(FILES, f.id), { force: true });
  db.prepare("DELETE FROM board_sheets WHERE id=?").run(acc.sh.id);
  boardBroadcast(acc.board.id, { t: "sheets", by: u.id, del: acc.sh.id }, acc.sh.id);
  broadcast(acc.sh.id, { t: "gone" }); for (const s of streams.get(acc.sh.id) || []) { try { s.res.end(); } catch {} } streams.delete(acc.sh.id);
  return { ok: true };
}
/** очистить лист целиком (все объекты помечаются удалёнными одной версией) */
function clearSheet(u, sheetId) {
  const acc = sheetAccess(u, sheetId); needWrite(acc); const t = now();
  const seq = db.prepare("UPDATE board_sheets SET seq=seq+1, updated_at=? WHERE id=? RETURNING seq").get(t, acc.sh.id).seq;
  db.prepare("UPDATE board_objs SET deleted=1, body=NULL, seq=?, updated_at=?, by_id=? WHERE sheet_id=? AND deleted=0").run(seq, t, u.id, acc.sh.id);
  for (const f of db.prepare("SELECT id FROM board_files WHERE sheet_id=?").all(acc.sh.id)) fs.rmSync(path.join(FILES, f.id), { force: true });
  db.prepare("DELETE FROM board_files WHERE sheet_id=?").run(acc.sh.id);
  broadcast(acc.sh.id, { t: "clear", seq });
  return { ok: true, seq };
}

// ---------- объекты ----------
const objRow = (r) => ({ id: r.id, seq: r.seq, by: r.by_id, del: !!r.deleted, o: r.deleted ? null : JSON.parse(decrypt(r.body) || "null") });
function objsAfter(sheetId, after) {
  const a = Math.max(0, Math.floor(+after || 0)); const LIMIT = 4000;
  const rows = db.prepare("SELECT * FROM board_objs WHERE sheet_id=? AND seq>? ORDER BY seq LIMIT ?").all(sheetId, a, LIMIT + 1);
  const more = rows.length > LIMIT; if (more) rows.length = LIMIT;
  const cur = db.prepare("SELECT seq FROM board_sheets WHERE id=?").get(sheetId).seq;
  const out = rows.map(objRow).filter((x) => a === 0 ? !x.del : true); // при первой загрузке удалённые не нужны
  return { seq: more ? rows[rows.length - 1].seq : cur, objs: out, more };
}
function getSheet(u, sheetId, q) {
  const acc = sheetAccess(u, sheetId);
  return { sheet: sheetRow(acc.sh), linked: acc.linked, subj: acc.group ? null : acc.board.subj || "math", me: u.id, other: acc.otherId, ...objsAfter(acc.sh.id, q.get("after")), online: presence(acc.sh.id), count: db.prepare("SELECT COUNT(*) n FROM board_objs WHERE sheet_id=? AND deleted=0").get(acc.sh.id).n };
}
function applyOps(u, sheetId, b, plan) {
  const acc = sheetAccess(u, sheetId); needWrite(acc); const sid = acc.sh.id;
  const ops = Array.isArray(b.ops) ? b.ops : []; if (!ops.length) throw Err(400, "empty", "Нет изменений");
  if (ops.length > LIM.opsPerPost) throw Err(400, "too_many", `Не больше ${LIM.opsPerPost} изменений за раз`);
  admit(u.id, ops.length);
  const ctx = { bank: (id) => bankFor(acc.board, id, plan), file: (id) => db.prepare("SELECT id FROM board_files WHERE id=? AND sheet_id=?").get(id, sid) };
  const cleaned = ops.map((op) => { if (!op || typeof op !== "object") throw Err(400, "bad_op", "Неверная операция");
    if (op.t === "del") { if (!ID.test(String(op.id || ""))) throw Err(400, "bad_op", "Неверный id"); return { t: "del", id: op.id }; }
    if (op.t === "put") { try { return { t: "put", o: cleanObj(op.o, ctx) }; } catch (e) { if (op.o && ID.test(String(op.o.id || ""))) e.extra = { id: op.o.id }; throw e; } } throw Err(400, "bad_op", "Неизвестная операция"); });
  const live = db.prepare("SELECT COUNT(*) n FROM board_objs WHERE sheet_id=? AND deleted=0").get(sid).n;
  const adds = cleaned.filter((c) => c.t === "put" && !db.prepare("SELECT 1 FROM board_objs WHERE sheet_id=? AND id=? AND deleted=0").get(sid, c.o.id)).length;
  if (live + adds > LIM.objsPerSheet) throw Err(400, "sheet_full", `На листе уже ${LIM.objsPerSheet} объектов — создайте новый лист`);
  const t = now(); const results = [];
  let seq; db.exec("BEGIN IMMEDIATE");
  try {
    seq = db.prepare("UPDATE board_sheets SET seq=seq+1, updated_at=? WHERE id=? RETURNING seq").get(t, sid).seq;
    const up = db.prepare("INSERT INTO board_objs(sheet_id,id,seq,by_id,updated_at,deleted,body) VALUES(?,?,?,?,?,?,?) ON CONFLICT(sheet_id,id) DO UPDATE SET seq=excluded.seq, by_id=excluded.by_id, updated_at=excluded.updated_at, deleted=excluded.deleted, body=excluded.body");
    for (const c of cleaned) {
      if (c.t === "del") { const ex = db.prepare("SELECT 1 FROM board_objs WHERE sheet_id=? AND id=?").get(sid, c.id); if (ex) { up.run(sid, c.id, seq, u.id, t, 1, null); results.push({ id: c.id, seq, by: u.id, del: true, o: null }); } }
      else { up.run(sid, c.o.id, seq, u.id, t, 0, encrypt(JSON.stringify(c.o))); results.push({ id: c.o.id, seq, by: u.id, del: false, o: c.o }); }
    }
    db.exec("COMMIT");
  } catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; }
  broadcast(sid, { t: "objs", seq, objs: results });
  return { ok: true, seq, objs: results.filter((r) => !r.del && r.o.k === "task").map((r) => r.o) };
}

// ---------- картинки ----------
function putImage(u, sheetId, type, buf) {
  const acc = sheetAccess(u, sheetId); needWrite(acc); const sid = acc.sh.id;
  if (!IMG_TYPES.has(type)) throw Err(415, "bad_type", "Можно загружать PNG, JPEG, WebP и GIF");
  if (!buf.length) throw Err(400, "empty", "Файл пустой"); if (buf.length > LIM.imgBytes) throw Err(413, "too_large", `Картинка больше ${LIM.imgBytes / 1048576} МБ`);
  if (!looksLikeImage(buf, type)) throw Err(415, "bad_type", "Файл не является картинкой");
  const dim = imageDims(buf, type); if (!dim || !(dim.w > 0 && dim.h > 0)) throw Err(415, "bad_type", "Не удалось прочитать размеры картинки — сохраните её заново как PNG или JPEG");
  if (dim && (dim.w > LIM.imgSide || dim.h > LIM.imgSide || dim.w * dim.h > LIM.imgPixels)) throw Err(413, "too_large", `Картинка слишком большая по размеру (${dim.w}×${dim.h}); допустимо до ${LIM.imgSide} px по стороне`);
  if (db.prepare("SELECT COUNT(*) n FROM board_files WHERE sheet_id=?").get(sid).n >= LIM.imgsPerSheet) throw Err(400, "too_many", `На листе уже ${LIM.imgsPerSheet} картинок`);
  const used = db.prepare("SELECT COALESCE(SUM(f.size),0) s FROM board_files f JOIN board_sheets s ON s.id=f.sheet_id WHERE s.board_id=?").get(acc.board.id).s;
  if (used + buf.length > LIM.imgBytesPerBoard) throw Err(402, "storage_full", `Место для картинок на этой доске закончилось (${LIM.imgBytesPerBoard / 1048576} МБ)`);
  const id = newId(32); fs.writeFileSync(path.join(FILES, id), encryptBytes(buf), { mode: 0o600 });
  db.prepare("INSERT INTO board_files(id,sheet_id,by_id,type,size,created_at) VALUES(?,?,?,?,?,?)").run(id, sid, u.id, type, buf.length, now());
  return { ok: true, file: id };
}
function looksLikeImage(b, type) {
  const h = b.subarray(0, 12);
  if (type === "image/png") return h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47;
  if (type === "image/jpeg") return h[0] === 0xff && h[1] === 0xd8;
  if (type === "image/gif") return h.subarray(0, 3).toString() === "GIF";
  if (type === "image/webp") return h.subarray(0, 4).toString() === "RIFF" && h.subarray(8, 12).toString() === "WEBP";
  return false;
}
/** Размеры картинки из заголовка (без декодирования) — защита от «бомб» вроде PNG 30000×30000, которые вешают вкладку собеседника */
function imageDims(b, type) {
  try {
    if (type === "image/png") return b.length >= 24 ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } : null;
    if (type === "image/gif") return b.length >= 10 ? { w: b.readUInt16LE(6), h: b.readUInt16LE(8) } : null;
    if (type === "image/jpeg") { let i = 2; while (i + 9 < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; } const len = b.readUInt16BE(i + 2); if ((m >= 0xc0 && m <= 0xcf) && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }; i += 2 + len; } return null; }
    if (type === "image/webp") { const f = b.subarray(12, 16).toString(); if (f === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) }; if (f === "VP8L") { const bits = b.readUInt32LE(21); return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >> 14) & 0x3fff) }; } if (f === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff }; }
  } catch { return null; }
  return null;
}
/** отдать картинку участнику; возвращает {type, size, buf} или бросает */
export function imageFor(u, fileId) {
  const f = db.prepare("SELECT * FROM board_files WHERE id=?").get(String(fileId || "")); if (!f) throw Err(404, "not_found", "Картинка не найдена");
  sheetAccess(u, f.sheet_id); // членство
  let raw; try { raw = fs.readFileSync(path.join(FILES, f.id)); } catch { throw Err(404, "not_found", "Картинка не найдена"); }
  const buf = decryptBytes(raw); if (!buf) throw Err(404, "not_found", "Картинка не найдена");
  return { type: f.type, buf };
}

/** задание банка для пары: по тарифу — или если оно уже выдано этому ученику в домашнем задании (тогда доступно независимо от тарифа) */
const hwHas = db.prepare("SELECT 1 FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE h.tutor_id=? AND h.student_id=? AND i.task_id=? LIMIT 1");
function bankFor(board, id, plan) { const it = plan.bankItem(id); if (it) return it; const b = bankById(id); return b && hwHas.get(board.tutor_id, board.student_id, b.id) ? b : null; }

/** задание банка для доски: условие и рисунок; ответ и решение — только репетитору (по тарифу или из выданного ДЗ) */
function taskInfo(u, bankId, plan) {
  let it = plan.bankItem(bankId);
  if (!it) { const b = bankById(bankId); const mine = b && db.prepare("SELECT 1 FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE (h.tutor_id=? OR h.student_id=?) AND i.task_id=? LIMIT 1").get(u.id, u.id, b.id); if (mine) it = b; }
  if (!it) throw Err(404, "not_found", "Задание не найдено");
  const base = { id: it.id, n: it.n, exam: it.exam, ty: it.ty ?? 0, text: it.text, fig: it.fig || null, block: it.block || null, ...(it.files ? { files: fileLinks(it) } : {}) };
  return roleOf(u) === "tutor" ? { ...base, answer: it.answer, solution: it.solution } : base;
}

/** v119. «Притянуть к себе»: участник отправляет остальным (или одному, to) центр и масштаб своего экрана — их доска переезжает туда.
 *  Не хранится; только участникам листа со связью; не чаще 20 раз в минуту. Ответ: сколько человек получили. */
const pullRate = new Map();
function pull(u, sheetId, b) {
  const acc = sheetAccess(u, sheetId); if (!acc.linked) throw Err(403, "no_link", "Связь разорвана");
  const x = num(b.x, -LIM.coord, LIM.coord), y = num(b.y, -LIM.coord, LIM.coord), s = num(b.s, 0.15, 6);
  const to = b.to == null || b.to === "" ? null : String(b.to); if (to !== null && !/^[a-f0-9]{24}$/.test(to)) throw Err(400, "bad_input", "Неверный участник");
  const t = Date.now(), w = (pullRate.get(u.id) || []).filter((v) => t - v < 60e3); if (w.length >= 20) throw Err(429, "rate_limited", "Слишком часто — подождите минуту");
  w.push(t); pullRate.set(u.id, w); if (pullRate.size > 5000) pullRate.clear();
  const S = streams.get(acc.sh.id); if (!S) return { ok: true, n: 0 };
  const line = `data: ${JSON.stringify({ t: "pull", by: u.id, x, y, s })}\n\n`, got = new Set();
  for (const st of S) { if (st.uid === u.id || (to && st.uid !== to)) continue; try { st.res.write(line); got.add(st.uid); } catch {} }
  return { ok: true, n: got.size };
}

/** v133. «Вариант на доску»: свой вариант из банка Scorly (не чужие варианты). Тело: { exam, nums: [{ n, k }] } — номера и сколько заданий на номер.
 *  Тариф — как в банке: берутся только задания, доступные человеку (plan.bankItem; на бесплатном — первые задания номера),
 *  вариант целиком (все номера экзамена) — с Pro, как полный вариант в «Генераторе». Ответы — только репетитору.
 *  Русский ЕГЭ: №1–3 и №22–27 одного набора — по одному исходному тексту; он отдаётся один раз (src у первого задания группы g). */
export const VAR_LIM = { perNum: 10, total: 60, perMinute: 20 };
const varRate = new Map();
function buildVariant(u, b, plan) {
  const t = Date.now(), w = (varRate.get(u.id) || []).filter((v) => t - v < 60e3); if (w.length >= VAR_LIM.perMinute) throw Err(429, "rate_limited", "Слишком часто — подождите минуту");
  const exam = String(b.exam || ""); if (!isExam(exam)) throw Err(400, "bad_input", "Неизвестный экзамен"); const X = EXAMS[exam];
  const want = new Map();
  for (const r of Array.isArray(b.nums) ? b.nums.slice(0, 60) : []) {
    const n = Number(r && r.n), k = r && r.k !== undefined ? Number(r.k) : 1;
    if (!Number.isInteger(n) || n < 1 || n > X.nums) throw Err(400, "bad_input", "Неверный номер задания");
    if (!Number.isInteger(k) || k < 1 || k > VAR_LIM.perNum) throw Err(400, "bad_input", `На номер — от 1 до ${VAR_LIM.perNum} заданий`);
    want.set(n, k);
  }
  if (!want.size) throw Err(400, "empty", "Выберите номера");
  if ([...want.values()].reduce((a, k) => a + k, 0) > VAR_LIM.total) throw Err(400, "too_many", `В варианте — не больше ${VAR_LIM.total} заданий`);
  if (!plan.full && want.size >= X.nums) throw Err(402, "pro_only", "Вариант целиком доступен в Pro. На бесплатном тарифе выберите отдельные номера.");
  w.push(t); varRate.set(u.id, w); if (varRate.size > 5000) varRate.clear();
  const tutor = roleOf(u) === "tutor", ok = (it) => !!plan.bankItem(it.id), used = new Set(), usedSets = new Set(), out = [], missing = new Set();
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const pick = (n, pool) => { const L = (pool || bankAll(exam, n)).filter((x) => ok(x) && !used.has(x.id)); if (!L.length) return null; const it = rnd(L); used.add(it.id); return it; };
  const ansOf = (it) => (it.block ? (it.block.tasks || []).map((q) => `№${q.n}: ${q.answer || "—"}`).join("; ") : String(it.answer || "—"));
  const add = (n, it, extra = {}) => {
    const o = { n, id: it.id, ...extra };
    if (it.block) o.block = { context: it.block.context || "", fig: it.block.fig || null, tasks: (it.block.tasks || []).map((q) => ({ n: q.n, text: q.text, fig: q.fig || null })) };
    else { o.text = String(it.text || ""); if (it.fig) o.fig = it.fig; if (it.files) o.files = fileLinks(it); if (o.qo) { const sp = splitSource(it.text); o.text = sp ? sp.q : o.text; } }
    if (tutor) o.answer = ansOf(it); out.push(o);
  };
  const groups = exam === "rege" ? [[1, 2, 3], [22, 23, 24, 25, 26, 27]] : [], done = new Set(); let gN = 0;
  for (const n of [...want.keys()].sort((a, c) => a - c)) {
    if (done.has(n)) continue;
    if (exam === "oge" && n <= 5) { // ОГЭ: №1–5 — один блок с общим сюжетом
      const bn = [1, 2, 3, 4, 5].filter((m) => want.has(m)); bn.forEach((m) => done.add(m)); const k = Math.max(...bn.map((m) => want.get(m)));
      for (let c = 0; c < k; c++) { const it = pick(1); if (it) add(1, it); else bn.forEach((m) => missing.add(m)); }
      continue;
    }
    const grp = groups.find((g) => g.includes(n));
    if (grp) {
      const gn = grp.filter((m) => want.has(m)); gn.forEach((m) => done.add(m)); const k = Math.max(...gn.map((m) => want.get(m)));
      for (let c = 0; c < k; c++) {
        const need = gn.filter((m) => want.get(m) > c);
        const sets = rusTextSets().filter((s) => !usedSets.has(s.id) && need.every((m) => (s.by[m] || []).some((x) => ok(x) && !used.has(x.id))));
        if (!sets.length) { for (const m of need) { const it = pick(m); if (it) add(m, it); else missing.add(m); } continue; }
        const s = rnd(sets); usedSets.add(s.id); const g = "g" + ++gN; let first = true;
        for (const m of need) { const it = pick(m, s.by[m]); if (!it) { missing.add(m); continue; } const sp = splitSource(it.text);
          add(m, it, sp ? { g, qo: true, ...(first ? { src: sp.src } : {}) } : {}); if (sp) first = false; }
      }
      continue;
    }
    for (let c = 0; c < want.get(n); c++) { const it = pick(n); if (it) add(n, it); else { missing.add(n); break; } }
  }
  return { exam, name: X.name, tasks: out, missing: [...missing].sort((a, c) => a - c), full: !!plan.full };
}

/** v49. Указка (v99: и обычный курсор, k:"c"): положение курсора собеседнику (не хранится; не чаще 25 раз в секунду от человека; только участникам со связью) */
const ptrLast = new Map(), ptrRate = new Map();
function pointer(u, sheetId, b) {
  const acc = sheetAccess(u, sheetId); if (!acc.linked) throw Err(403, "no_link", "Связь разорвана");
  const off = b.off === true;
  let payload;
  if (b.live && typeof b.live === "object") { // «живой штрих»: точки, добавленные с прошлой отправки, — собеседник видит линию в процессе рисования
    const L = b.live; if (!ID.test(String(L.id || ""))) throw Err(400, "bad_object", "Неверный id");
    const add = Array.isArray(L.add) ? L.add.slice(0, 400).map((p) => [num(p[0], -LIM.coord, LIM.coord), num(p[1], -LIM.coord, LIM.coord)]) : [];
    payload = { t: "live", by: u.id, id: L.id, add, end: L.end === true }; if (L.c !== undefined) { if (!/^#[0-9a-f]{6}$/i.test(String(L.c))) throw Err(400, "bad_object", "Неверный цвет"); payload.c = String(L.c).toLowerCase(); } if (L.w !== undefined) payload.w = num(L.w, 0.5, 60); if (L.op !== undefined) payload.op = num(L.op, 0.05, 1);
  } else { const x = off ? 0 : num(b.x, -LIM.coord, LIM.coord), y = off ? 0 : num(b.y, -LIM.coord, LIM.coord); payload = { t: "ptr", by: u.id, x, y, off }; if (b.k === "c") payload.k = "c"; }
  const t = Date.now(), last = ptrLast.get(u.id) || 0; if (!off && !(payload.t === "live" && payload.end) && t - last < 40) return { ok: true, skipped: true }; ptrLast.set(u.id, t);
  // v95: общий бюджет на указку и «живой штрих» — 1800 сообщений в минуту (30 в секунду); off/end тоже считаются
  { const w = (ptrRate.get(u.id) || []).filter((x) => t - x < 60e3); if (w.length >= 1800) throw Err(429, "rate_limited", "Слишком часто"); w.push(t); ptrRate.set(u.id, w); if (ptrRate.size > 5000) ptrRate.clear(); }
  if (ptrLast.size > 5000) ptrLast.clear();
  const S = streams.get(acc.sh.id); if (!S) return { ok: true };
  const mine = [...S].filter((s) => s.uid === u.id).map((s) => s.res);
  const line = `data: ${JSON.stringify(payload)}\n\n`;
  for (const s of S) { if (mine.includes(s.res)) continue; try { s.res.write(line); } catch {} }
  return { ok: true };
}

// ---------- v94: общие доски ----------
const isMember = (bid, uid) => !!db.prepare("SELECT 1 FROM board_members WHERE board_id=? AND user_id=?").get(bid, uid);
const membersOf = (bid) => db.prepare("SELECT u.id,u.email,u.role,u.code,u.first_name,u.last_name,m.created_at FROM board_members m JOIN users u ON u.id=m.user_id WHERE m.board_id=? ORDER BY m.created_at").all(bid);
/** кого можно позвать: друга или того, с кем есть активная связь репетитор–ученик */
const canInvite = (u, otherId) => areFriends(u.id, otherId) || !!db.prepare("SELECT 1 FROM links WHERE status='active' AND ((tutor_id=? AND student_id=?) OR (tutor_id=? AND student_id=?))").get(u.id, otherId, otherId, u.id);
function groupAccess(u, id) {
  const board = db.prepare("SELECT * FROM boards WHERE id=? AND kind='group'").get(String(id || ""));
  if (!board || !isMember(board.id, u.id)) throw Err(404, "not_found", "Доска не найдена");
  return { board, linked: true, owner: board.tutor_id === u.id };
}
const groupTitle = (t) => { const s = str(t, LIM.titleLen).trim(); if (!s) throw Err(400, "empty", "Введите название доски"); if (hasBad(s)) throw Err(400, "bad_words", "Название содержит недопустимые слова"); return s; };
function groupRow(board, uid) {
  const mem = membersOf(board.id), sh = db.prepare("SELECT COUNT(*) n, MAX(updated_at) up FROM board_sheets WHERE board_id=?").get(board.id);
  return { id: board.id, title: decText(board.title), owner: board.tutor_id, mine: board.tutor_id === uid, members: mem.map((x) => ({ ...pubFriend(x), owner: x.id === board.tutor_id })), sheets: sh.n, updated: sh.up || board.created_at, created: board.created_at };
}
function myGroups(u) {
  const rows = db.prepare("SELECT b.* FROM boards b JOIN board_members m ON m.board_id=b.id WHERE m.user_id=? AND b.kind='group' ORDER BY b.created_at DESC").all(u.id);
  return { groups: rows.map((b) => groupRow(b, u.id)).sort((a, b) => b.updated - a.updated), limits: { members: LIM.membersPerGroup } };
}
function addMembers(u, board, ids) {
  const want = [...new Set((Array.isArray(ids) ? ids : []).map(String))].filter((x) => x !== u.id).slice(0, LIM.membersPerGroup);
  const have = db.prepare("SELECT COUNT(*) n FROM board_members WHERE board_id=?").get(board.id).n, added = [];
  for (const id of want) {
    if (isMember(board.id, id)) continue;
    if (!canInvite(u, id)) throw Err(403, "not_friend", "Позвать можно только друзей и связанных учеников или репетиторов");
    if (have + added.length >= LIM.membersPerGroup) throw Err(400, "too_many", `На общей доске — до ${LIM.membersPerGroup} человек`);
    if (db.prepare("SELECT COUNT(*) n FROM board_members m JOIN boards b ON b.id=m.board_id WHERE m.user_id=? AND b.kind='group'").get(id).n >= LIM.groupsJoined) throw Err(400, "too_many", "У этого человека слишком много общих досок");
    db.prepare("INSERT INTO board_members(board_id,user_id,added_by,created_at) VALUES(?,?,?,?)").run(board.id, id, u.id, now()); added.push(id);
  }
  for (const id of added) emit(id, { t: "board", what: "added", id: board.id });
  return added;
}
function createGroup(u, b) {
  const title = groupTitle(b.title);
  if (db.prepare("SELECT COUNT(*) n FROM boards WHERE tutor_id=? AND kind='group'").get(u.id).n >= LIM.groupsPerUser) throw Err(400, "too_many", `Можно создать до ${LIM.groupsPerUser} общих досок — удалите старые`);
  const id = newId(24), t = now();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO boards(id,pair,tutor_id,student_id,created_at,kind,title) VALUES(?,?,?,?,?,?,?)").run(id, "g:" + id, u.id, u.id, t, "group", encText(title));
    db.prepare("INSERT INTO board_members(board_id,user_id,added_by,created_at) VALUES(?,?,?,?)").run(id, u.id, u.id, t);
    addMembers(u, { id }, b.members);
    db.exec("COMMIT");
  } catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; }
  return { ok: true, group: groupRow(db.prepare("SELECT * FROM boards WHERE id=?").get(id), u.id) };
}
function groupOverview(u, id) {
  const acc = groupAccess(u, id);
  const sheets = db.prepare("SELECT * FROM board_sheets WHERE board_id=? ORDER BY created_at DESC, rowid DESC").all(acc.board.id).map(sheetRow);
  const activeCall = activeRow(acc.board);
  return { group: groupRow(acc.board, u.id), linked: true, me: u.id, sheets, limits: { objsPerSheet: LIM.objsPerSheet, imgBytes: LIM.imgBytes, imgsPerSheet: LIM.imgsPerSheet, textLen: LIM.textLen }, boardId: acc.board.id, call: callPub(activeCall) };
}
/** выгнать человека из всех открытых листов доски */
function kick(boardId, uid) {
  for (const s of db.prepare("SELECT id FROM board_sheets WHERE board_id=?").all(boardId)) {
    const S = streams.get(s.id); if (!S) continue;
    for (const x of [...S]) if (x.uid === uid) { try { x.res.write(`data: ${JSON.stringify({ t: "gone", kicked: true })}\n\n`); x.res.end(); } catch {} S.delete(x); }
    broadcast(s.id, { t: "presence", users: presence(s.id) });
  }
}
function groupMembers(u, id, b) {
  const acc = groupAccess(u, id);
  if (b.add !== undefined) { if (!acc.owner) throw Err(403, "forbidden", "Звать людей может только создатель доски"); addMembers(u, acc.board, b.add); }
  if (b.remove !== undefined) { const rid = String(b.remove); if (!acc.owner) throw Err(403, "forbidden", "Убирать людей может только создатель доски"); if (rid === u.id) throw Err(400, "owner", "Создатель не может убрать себя — удалите доску целиком");
    if (db.prepare("DELETE FROM board_members WHERE board_id=? AND user_id=?").run(acc.board.id, rid).changes) { kick(acc.board.id, rid); emit(rid, { t: "board", what: "removed", id: acc.board.id }); } }
  return groupOverview(u, id);
}
function leaveGroup(u, id) {
  const acc = groupAccess(u, id); if (acc.owner) throw Err(400, "owner", "Вы создатель доски — её можно только удалить");
  db.prepare("DELETE FROM board_members WHERE board_id=? AND user_id=?").run(acc.board.id, u.id); kick(acc.board.id, u.id);
  return { ok: true };
}
function renameGroup(u, id, b) {
  const acc = groupAccess(u, id); if (!acc.owner) throw Err(403, "forbidden", "Переименовать может только создатель доски");
  db.prepare("UPDATE boards SET title=? WHERE id=?").run(encText(groupTitle(b.title)), acc.board.id);
  return groupOverview(u, id);
}
function deleteGroup(u, id) {
  const acc = groupAccess(u, id); if (!acc.owner) throw Err(403, "forbidden", "Удалить доску может только её создатель");
  const mem = membersOf(acc.board.id).map((x) => x.id), sheets = db.prepare("SELECT id FROM board_sheets WHERE board_id=?").all(acc.board.id);
  for (const f of db.prepare("SELECT f.id FROM board_files f JOIN board_sheets s ON s.id=f.sheet_id WHERE s.board_id=?").all(acc.board.id)) fs.rmSync(path.join(FILES, f.id), { force: true });
  db.prepare("DELETE FROM boards WHERE id=?").run(acc.board.id);
  for (const s of sheets) { broadcast(s.id, { t: "gone" }); for (const x of streams.get(s.id) || []) { try { x.res.end(); } catch {} } streams.delete(s.id); }
  for (const m of mem) if (m !== u.id) emit(m, { t: "board", what: "removed", id: acc.board.id });
  return { ok: true };
}

// ---------- v116: свой видеозвонок на доске (WebRTC) ----------
// Сервер не видит и не пропускает через себя видео и звук: он помнит, что идёт звонок и кто в нём, и пересылает участникам
// служебные сообщения для соединения (offer/answer/ICE). Видео идёт напрямую между браузерами, а если напрямую нельзя
// (строгий NAT, мобильный интернет) — через наш ретранслятор TURN (coturn), который тоже не расшифровывает поток (DTLS-SRTP).
const CALL_MAX = 6, PEER_TTL = 45e3, SIG_PER_MIN = 600, SIG_BYTES = 16000;
const callPeers = new Map(); // callId → Map(uid → когда последний раз отзывался, мс)
const sigRate = new Map();
function callBoard(u, boardId) {
  const board = db.prepare("SELECT * FROM boards WHERE id=?").get(String(boardId || ""));
  if (!board) throw Err(404, "not_found", "Доска не найдена");
  // чужому — тот же ответ, что и на несуществующую доску: по ответу нельзя понять, есть ли такая доска
  if (board.kind === "pair") {
    if (board.tutor_id !== u.id && board.student_id !== u.id) throw Err(404, "not_found", "Доска не найдена");
    if (!activeLink(board.tutor_id, board.student_id)) throw Err(403, "no_link", "Связь разорвана");
  } else if (!isMember(board.id, u.id)) throw Err(404, "not_found", "Доска не найдена");
  return board;
}
const boardUsers = (board) => (board.kind === "pair" ? [board.tutor_id, board.student_id] : membersOf(board.id).map((m) => m.id));
const peersOf = (id) => { let P = callPeers.get(id); if (!P) { P = new Map(); callPeers.set(id, P); } return P; };
function callNotify(board, payload) {
  for (const s of db.prepare("SELECT id FROM board_sheets WHERE board_id=?").all(board.id)) broadcast(s.id, payload);
  for (const id of boardUsers(board)) emit(id, payload);
}
const callPub = (c) => (c ? { id: c.id, startedBy: c.started_by, startedAt: c.started_at, peers: [...peersOf(c.id).keys()] } : null);
function finishCall(board, call, byId) {
  const t = now(); db.prepare("UPDATE board_calls SET ended_at=?, ended_by=? WHERE id=? AND ended_at IS NULL").run(t, byId, call.id);
  callPeers.delete(call.id); const sec = Math.round((t - call.started_at) / 1000);
  callNotify(board, { t: "call", action: "end", boardId: board.id, id: call.id, by: byId, at: t, duration: sec });
  return sec;
}
/** выбросить тех, кто давно не отзывался (закрыл вкладку, пропала сеть); звонок без людей завершается сам */
function prune(board, call) {
  const P = peersOf(call.id), t = Date.now(); let ch = false;
  for (const [id, at] of P) if (t - at > PEER_TTL) { P.delete(id); ch = true; }
  if (!P.size && now() - call.started_at > 90e3) { finishCall(board, call, null); return null; } // время в базе — в миллисекундах
  if (ch) callNotify(board, { t: "call", action: "peers", boardId: board.id, id: call.id, peers: [...P.keys()] });
  return call;
}
function activeRow(board) { const c = db.prepare("SELECT * FROM board_calls WHERE board_id=? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1").get(board.id); return c ? prune(board, c) : null; }
/** STUN/TURN для браузера. TURN — временный пароль на 12 часов (HMAC от общего секрета coturn), постоянный секрет наружу не уходит */
function iceFor(uid) {
  const L = [], stun = String(config.stunUrls || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (stun.length) L.push({ urls: stun });
  const turn = String(config.turnUrls || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (turn.length && config.turnSecret) { const username = Math.floor(Date.now() / 1000) + 12 * 3600 + ":" + uid; L.push({ urls: turn, username, credential: crypto.createHmac("sha1", config.turnSecret).update(username).digest("base64") }); }
  return L;
}
function callRow(u, callId) {
  const call = db.prepare("SELECT * FROM board_calls WHERE id=?").get(String(callId || "")); if (!call) throw Err(404, "not_found", "Звонок не найден");
  const board = callBoard(u, call.board_id); return { call, board };
}

/** начать звонок (если уже идёт — вернуть его) */
function startCall(u, boardId) {
  const board = callBoard(u, boardId);
  const ex = activeRow(board); if (ex) return { ok: true, call: callPub(ex) };
  const id = newId(24), t = now();
  db.prepare("INSERT INTO board_calls(id, board_id, link, started_by, started_at) VALUES(?,?,?,?,?)").run(id, board.id, "webrtc", u.id, t);
  // имя звонящего — чтобы вызов «Анна Смирнова звонит» показался даже на другой вкладке сайта, где доска не открыта
  callNotify(board, { t: "call", action: "start", boardId: board.id, kind: board.kind, id, by: u.id, byName: `${u.first_name || ""} ${u.last_name || ""}`.trim() || "Собеседник", at: t, peers: [] });
  return { ok: true, call: { id, startedBy: u.id, startedAt: t, peers: [] } };
}
/** войти в звонок: получить список уже подключённых (им новичок сам отправит предложение соединения) и адреса STUN/TURN */
function joinCall(u, callId) {
  const { call, board } = callRow(u, callId); if (call.ended_at) throw Err(410, "ended", "Звонок уже завершён");
  prune(board, call); const P = peersOf(call.id);
  if (!P.has(u.id) && P.size >= CALL_MAX) throw Err(409, "too_many", `В звонке может быть до ${CALL_MAX} человек`);
  const others = [...P.keys()].filter((id) => id !== u.id); P.set(u.id, Date.now());
  callNotify(board, { t: "call", action: "peers", boardId: board.id, id: call.id, peers: [...P.keys()], joined: u.id });
  return { ok: true, call: callPub(call), peers: others, ice: iceFor(u.id) };
}
function pingCall(u, callId) { const { call, board } = callRow(u, callId); if (call.ended_at) return { ok: false, ended: true }; const P = peersOf(call.id); if (P.has(u.id)) P.set(u.id, Date.now()); prune(board, call); return { ok: true, peers: [...P.keys()] }; }
function leaveCall(u, callId) {
  const { call, board } = callRow(u, callId); if (call.ended_at) return { ok: true };
  const P = peersOf(call.id); if (P.delete(u.id)) callNotify(board, { t: "call", action: "peers", boardId: board.id, id: call.id, peers: [...P.keys()], left: u.id });
  if (!P.size) finishCall(board, call, u.id); // последний вышел — звонок окончен
  return { ok: true };
}
/** переслать служебное сообщение соединения одному участнику звонка */
function signal(u, callId, b) {
  const t = Date.now(), w = (sigRate.get(u.id) || []).filter((x) => t - x < 60e3); if (w.length >= SIG_PER_MIN) throw Err(429, "rate_limited", "Слишком часто"); w.push(t); sigRate.set(u.id, w); if (sigRate.size > 5000) sigRate.clear();
  const { call, board } = callRow(u, callId); if (call.ended_at) throw Err(410, "ended", "Звонок уже завершён");
  const kind = String(b.kind || ""); if (!["offer", "answer", "ice", "bye"].includes(kind)) throw Err(400, "bad_signal", "Неверное сообщение");
  const to = String(b.to || ""); const P = peersOf(call.id);
  if (!P.has(u.id)) throw Err(403, "not_in_call", "Сначала войдите в звонок");
  if (to === u.id || !boardUsers(board).includes(to) || !P.has(to)) throw Err(404, "no_peer", "Участник не в звонке");
  const data = b.data === undefined ? null : b.data; const raw = JSON.stringify(data); if (raw.length > SIG_BYTES) throw Err(413, "too_large", "Слишком большое сообщение");
  P.set(u.id, t); emit(to, { t: "rtc", call: call.id, from: u.id, kind, data });
  return { ok: true };
}
/** завершить звонок для всех */
function endCall(u, callId) {
  const { call, board } = callRow(u, callId); if (call.ended_at) return { ok: true };
  return { ok: true, duration: finishCall(board, call, u.id) };
}
function activeCallFor(u, boardId) { return { call: callPub(activeRow(callBoard(u, boardId))) }; }
function callHistory(u, boardId) {
  const board = callBoard(u, boardId);
  const rows = db.prepare("SELECT * FROM board_calls WHERE board_id=? ORDER BY started_at DESC LIMIT 50").all(board.id);
  return { calls: rows.map((c) => ({ id: c.id, startedBy: c.started_by, startedAt: c.started_at, endedAt: c.ended_at, duration: c.ended_at ? c.ended_at - c.started_at : null })) };
}

/** сводка для меню: сколько у меня досок с листами */
/** перед удалением аккаунта: стереть файлы картинок всех его досок (строки базы удалятся каскадом) */
export function purgeBoardsOf(uid) {
  const rows = db.prepare("SELECT f.id FROM board_files f JOIN board_sheets s ON s.id=f.sheet_id JOIN boards b ON b.id=s.board_id WHERE b.tutor_id=? OR b.student_id=?").all(uid, uid);
  for (const f of rows) fs.rmSync(path.join(FILES, f.id), { force: true });
  return rows.length;
}
export const boardsOf = (uid) => db.prepare("SELECT COUNT(*) n FROM boards WHERE (tutor_id=? OR student_id=?) AND kind='pair'").get(uid, uid).n;

/** Маршруты /api/board*. plan = { bankItem(id) → задание или null (с учётом тарифа) }. undefined — не наш адрес */
export function boardRoute(m, p, url, b, u, req, res, plan) {
  const sp = url.searchParams; if (!b || typeof b !== "object" || Array.isArray(b)) b = {};
  let x;
  if (p === "/api/board/groups") { if (m === "GET") return myGroups(u); if (m === "POST") return createGroup(u, b); }
  if ((x = p.match(/^\/api\/board\/group\/([a-f0-9]{24})$/))) { if (m === "GET") return groupOverview(u, x[1]); if (m === "POST") return createSheet(u, null, b, groupAccess(u, x[1])); if (m === "DELETE") return deleteGroup(u, x[1]); }
  if ((x = p.match(/^\/api\/board\/group\/([a-f0-9]{24})\/members$/)) && m === "POST") return groupMembers(u, x[1], b);
  if ((x = p.match(/^\/api\/board\/group\/([a-f0-9]{24})\/leave$/)) && m === "POST") return leaveGroup(u, x[1]);
  if ((x = p.match(/^\/api\/board\/group\/([a-f0-9]{24})\/title$/)) && m === "POST") return renameGroup(u, x[1], b);
  if ((x = p.match(/^\/api\/board\/with\/([a-f0-9]{24})$/))) { const sj = subjId(sp.get("subj")); if (m === "GET") return overview(u, x[1], sj); if (m === "POST") return createSheet(u, x[1], b, null, sj); } // v137: ?subj= — доска этого предмета
  if ((x = p.match(/^\/api\/board\/sheet\/([a-f0-9]{24})$/))) { if (m === "GET") return getSheet(u, x[1], sp); if (m === "POST") return updateSheet(u, x[1], b); if (m === "DELETE") return deleteSheet(u, x[1]); }
  if ((x = p.match(/^\/api\/board\/sheet\/([a-f0-9]{24})\/ops$/)) && m === "POST") return applyOps(u, x[1], b, plan);
  if ((x = p.match(/^\/api\/board\/sheet\/([a-f0-9]{24})\/clear$/)) && m === "POST") return clearSheet(u, x[1]);
  if ((x = p.match(/^\/api\/board\/sheet\/([a-f0-9]{24})\/ptr$/)) && m === "POST") return pointer(u, x[1], b);
  if ((x = p.match(/^\/api\/board\/sheet\/([a-f0-9]{24})\/pull$/)) && m === "POST") return pull(u, x[1], b);
  if ((x = p.match(/^\/api\/board\/sheet\/([a-f0-9]{24})\/stream$/)) && m === "GET") return stream(u, x[1], sp.get("after"), req, res);
  if ((x = p.match(/^\/api\/board\/sheet\/([a-f0-9]{24})\/img$/)) && m === "POST") return putImage(u, x[1], b.type, b.buf);
  if (p === "/api/board/variant" && m === "POST") return buildVariant(u, b, plan); // v133: «Вариант на доску»
  if ((x = p.match(/^\/api\/board\/task\/([A-Za-z]{1,2}\d\d-(?:\d{4}|F\d{1,3}\.\d{1,3}))$/)) && m === "GET") return taskInfo(u, x[1], plan);
  // v114: звонки
  if ((x = p.match(/^\/api\/board\/call\/start\/([a-f0-9]{24})$/)) && m === "POST") return startCall(u, x[1]);
  if ((x = p.match(/^\/api\/board\/call\/end\/([a-f0-9]{24})$/)) && m === "POST") return endCall(u, x[1]);
  if ((x = p.match(/^\/api\/board\/call\/join\/([a-f0-9]{24})$/)) && m === "POST") return joinCall(u, x[1]);
  if ((x = p.match(/^\/api\/board\/call\/ping\/([a-f0-9]{24})$/)) && m === "POST") return pingCall(u, x[1]);
  if ((x = p.match(/^\/api\/board\/call\/leave\/([a-f0-9]{24})$/)) && m === "POST") return leaveCall(u, x[1]);
  if ((x = p.match(/^\/api\/board\/call\/signal\/([a-f0-9]{24})$/)) && m === "POST") return signal(u, x[1], b);
  if ((x = p.match(/^\/api\/board\/call\/active\/([a-f0-9]{24})$/)) && m === "GET") return activeCallFor(u, x[1]);
  if ((x = p.match(/^\/api\/board\/call\/history\/([a-f0-9]{24})$/)) && m === "GET") return callHistory(u, x[1]);
  return undefined;
}
export const isBoardImage = (p) => p.match(/^\/api\/board\/img\/([a-f0-9]{32})$/);
export const isBoardUpload = (p) => /^\/api\/board\/sheet\/[a-f0-9]{24}\/img$/.test(p);
export const isBoardStream = (p) => /^\/api\/board\/sheet\/[a-f0-9]{24}\/stream$/.test(p);
void bankById; void bankIndex;
