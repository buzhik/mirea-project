// v146. «Аналитика группы» для репетитора — в каждом кабинете предмета: таблица «ученики × номера экзамена» с долей решённых
// заданий ДЗ, средние по каждому ДЗ, динамика за 4 недели, слабые номера ученика и группы; фильтр по экзамену и периоду.
// Выгрузка в CSV (UTF-8 с BOM, разделитель «;» — так Excel в русской локали открывает файл сразу по столбцам) и в настоящий
// *.xlsx (SpreadsheetML, тот же упаковщик, что у файлов информатики: server/src/inf-files/lib.js → xlsx()): таблица группы,
// результаты одного ДЗ, история ученика. Доступ — только репетитору, только к своим ученикам текущего предмета.
//
// Что считается «решено»: оценка репетитора (result) важнее автопроверки (auto); пустой ответ в сданном ДЗ — «не решено»;
// задание второй части без оценки репетитора и задания несданного ДЗ без ответа не учитываются.
// Время задания — когда ДЗ сдано (иначе — когда дан ответ, иначе — когда ДЗ выдано): по нему период и недели динамики.
import { db, now } from "./db.js";
import { EXAMS, examsOf, subjId, isExam, EXAM_RU, EXAM_NAME, maxNum, subjOf, SUBJECTS } from "./exams.js";
import { linkSubjs } from "./hw.js";
import { queueSizes } from "./review.js";
import { xlsx } from "./inf-files/lib.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
const DAY = 864e5, WEEK = 7 * DAY;
export const PERIODS = { "7": 7, "30": 30, "90": 90, all: 0 };

// индексы для выборок аналитики: ДЗ репетитора по времени и задания ДЗ по экзамену
db.exec(`CREATE INDEX IF NOT EXISTS hw_tutor_time ON hw(tutor_id, created_at);
CREATE INDEX IF NOT EXISTS hw_items_exam ON hw_items(hw_id, exam, n);`);

// оценка задания: 'ok' | 'bad' | '' (не учитывается) и время
const EFF = `CASE WHEN i.result<>'' THEN i.result WHEN i.auto<>'' THEN i.auto WHEN h.finished_at>0 AND i.student_answer='' THEN 'bad' ELSE '' END`;
const TIME = `CASE WHEN h.finished_at>0 THEN h.finished_at WHEN i.done_at>0 THEN i.done_at ELSE h.created_at END`;
const pct = (ok, tot) => (tot ? Math.round((ok / tot) * 100) : null);
const nameOf = (x) => `${x.first_name || ""} ${x.last_name || ""}`.trim() || x.email || "Ученик";

/** ученики репетитора, записанные на предмет (активные связи) */
export function groupStudents(tutorId, subj) {
  return db.prepare("SELECT l.student_id id, l.subjs, l.journal_sid, u.first_name, u.last_name, u.email FROM links l JOIN users u ON u.id=l.student_id WHERE l.tutor_id=? AND l.status='active'").all(tutorId)
    .filter((l) => linkSubjs(l).includes(subj)).map((l) => ({ id: l.id, name: nameOf(l), email: l.email, journalSid: l.journal_sid || "" }));
}
const inList = (a) => a.map(() => "?").join(",");

/**
 * Аналитика группы. opts: { subj, exam, period: "7"|"30"|"90"|"all", now }.
 * Ответ: { subj, exam, exams, period, since, nums, students[], group, hws[], weeks[] }.
 */
export function groupAnalytics(tutorId, opts = {}) {
  const subj = subjId(opts.subj), t = opts.now || now(), period = Object.hasOwn(PERIODS, String(opts.period)) ? String(opts.period) : "90";
  const since = PERIODS[period] ? t - PERIODS[period] * DAY : 0, EX = examsOf(subj);
  const studs = groupStudents(tutorId, subj), ids = studs.map((s) => s.id);
  // сколько проверенных заданий по каждому экзамену предмета — для переключателя и экзамена по умолчанию
  const counts = Object.fromEntries(EX.map((e) => [e, 0]));
  if (ids.length) for (const r of db.prepare(`SELECT i.exam, COUNT(*) c FROM hw h JOIN hw_items i ON i.hw_id=h.id WHERE h.tutor_id=? AND h.student_id IN (${inList(ids)}) AND i.exam IN (${inList(EX)}) AND ${EFF}<>'' AND ${TIME}>=? GROUP BY i.exam`).all(tutorId, ...ids, ...EX, since)) counts[r.exam] = r.c;
  const exam = isExam(opts.exam) && EX.includes(String(opts.exam)) ? String(opts.exam) : EX.slice().sort((a, b) => counts[b] - counts[a])[0];
  const exams = EX.map((e) => ({ id: e, name: EXAM_NAME(e), short: EAX(e), count: counts[e] }));
  const base = { subj, subjName: SUBJECTS[subj], exam, examName: EXAM_NAME(exam), exams, period, since, now: t };
  const weeks = [3, 2, 1, 0].map((w) => ({ from: t - (w + 1) * WEEK, to: t - w * WEEK }));
  if (!ids.length) return { ...base, nums: [], students: [], group: { cells: {}, avg: null, ok: 0, tot: 0, trend: [null, null, null, null], weak: [] }, hws: [], weeks };
  const W = `h.tutor_id=? AND h.student_id IN (${inList(ids)}) AND i.exam=?`, args = [tutorId, ...ids, exam];
  // 1) ученик × номер
  const cells = db.prepare(`SELECT h.student_id sid, i.n, SUM(CASE WHEN ${EFF}='ok' THEN 1 ELSE 0 END) ok, COUNT(*) tot FROM hw h JOIN hw_items i ON i.hw_id=h.id
    WHERE ${W} AND ${EFF}<>'' AND ${TIME}>=? GROUP BY h.student_id, i.n`).all(...args, since);
  // 2) недели динамики (последние 4 недели, независимо от периода)
  const trend = db.prepare(`SELECT h.student_id sid, CAST((? - ${TIME}) / ${WEEK} AS INTEGER) wk, SUM(CASE WHEN ${EFF}='ok' THEN 1 ELSE 0 END) ok, COUNT(*) tot FROM hw h JOIN hw_items i ON i.hw_id=h.id
    WHERE ${W} AND ${EFF}<>'' AND ${TIME}>? AND ${TIME}<=? GROUP BY h.student_id, wk`).all(t, ...args, t - 4 * WEEK, t);
  // 3) по каждому ДЗ (задания этого экзамена)
  const hws = db.prepare(`SELECT h.id, h.title, h.student_id sid, h.created_at, h.finished_at, h.closed_at, h.due, COUNT(*) items, SUM(CASE WHEN ${EFF}='ok' THEN 1 ELSE 0 END) ok, SUM(CASE WHEN ${EFF}<>'' THEN 1 ELSE 0 END) tot
    FROM hw h JOIN hw_items i ON i.hw_id=h.id WHERE ${W} AND ${TIME}>=? GROUP BY h.id ORDER BY h.created_at DESC LIMIT 200`).all(...args, since);

  const by = new Map(studs.map((s) => [s.id, { ...s, cells: {}, ok: 0, tot: 0, trend: [null, null, null, null], tw: [[0, 0], [0, 0], [0, 0], [0, 0]] }]));
  const G = { cells: {}, ok: 0, tot: 0, tw: [[0, 0], [0, 0], [0, 0], [0, 0]] }, nums = new Set();
  for (const r of cells) { const s = by.get(r.sid); if (!s) continue; nums.add(r.n);
    s.cells[r.n] = { ok: r.ok, tot: r.tot, pct: pct(r.ok, r.tot) }; s.ok += r.ok; s.tot += r.tot;
    const g = (G.cells[r.n] ||= { ok: 0, tot: 0 }); g.ok += r.ok; g.tot += r.tot; G.ok += r.ok; G.tot += r.tot; }
  for (const r of trend) { const s = by.get(r.sid), i = 3 - r.wk; if (!s || i < 0 || i > 3) continue; s.tw[i][0] += r.ok; s.tw[i][1] += r.tot; G.tw[i][0] += r.ok; G.tw[i][1] += r.tot; }
  const weakOf = (C) => Object.entries(C).map(([n, c]) => ({ n: +n, pct: pct(c.ok, c.tot), tot: c.tot })).filter((x) => x.tot >= 2 && x.pct < 50).sort((a, b) => a.pct - b.pct || b.tot - a.tot || a.n - b.n).slice(0, 3).map((x) => x.n);
  const Q = queueSizes(ids, subj, t);
  const students = [...by.values()].map((s) => ({ id: s.id, name: s.name, email: s.email, journalSid: s.journalSid, cells: s.cells, ok: s.ok, tot: s.tot, avg: pct(s.ok, s.tot),
    trend: s.tw.map(([o, n]) => pct(o, n)), weak: weakOf(s.cells), queue: Q.get(s.id) || { due: 0, total: 0 }, hw: hws.filter((h) => h.sid === s.id).length }))
    .sort((a, b) => (a.avg === null) - (b.avg === null) || (a.avg ?? 0) - (b.avg ?? 0) || a.name.localeCompare(b.name, "ru"));
  for (const n of Object.keys(G.cells)) G.cells[n].pct = pct(G.cells[n].ok, G.cells[n].tot);
  const group = { cells: G.cells, ok: G.ok, tot: G.tot, avg: pct(G.ok, G.tot), trend: G.tw.map(([o, n]) => pct(o, n)), weak: weakOf(G.cells), queue: students.reduce((a, s) => a + s.queue.due, 0) };
  const names = new Map(studs.map((s) => [s.id, s.name]));
  return { ...base, nums: [...nums].sort((a, b) => a - b), maxNum: maxNum(exam), students, group, weeks,
    hws: hws.map((h) => ({ id: h.id, title: h.title, sid: h.sid, student: names.get(h.sid) || "", createdAt: h.created_at, finishedAt: h.finished_at, closed: !!h.closed_at, due: h.due, items: h.items, ok: h.ok, tot: h.tot, pct: pct(h.ok, h.tot) })) };
}
const EAX = (e) => EXAM_RU(e);

// ---------- выгрузка ----------
const RES_RU = { ok: "верно", bad: "неверно" };
const dmy = (ms) => { if (!ms) return ""; const d = new Date(ms + 3 * 3600e3); return `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()}`; };
const iso = (ms) => (ms ? new Date(ms + 3 * 3600e3).toISOString().slice(0, 10) : "");
/** клетка CSV: числа — с десятичной запятой; текст в кавычках, если нужно; формулы (=, @, +/− не перед цифрой) — с апострофом */
export function csvCell(v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && v.date) return v.date.split("-").reverse().join(".");
  if (typeof v === "number") return Number.isFinite(v) ? String(v).replace(".", ",") : "";
  let s = String(v);
  if (/^[=@\t\r]/.test(s) || /^[+-](?![\d.,\s]*$)/.test(s)) s = "'" + s;
  return /[;"\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** строки → CSV для русского Excel: BOM, «;», CRLF */
export const toCsv = (rows) => "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";

function groupSheets(A) {
  const head = ["Ученик", ...A.nums.map((n) => "№" + n), "Среднее, %", "Решено", "Проверено", ...A.weeks.map((w, i) => (i === 3 ? "Эта неделя, %" : `${3 - i} нед. назад, %`)), "Слабые номера", "Ошибки к повтору", "Ошибок в очереди"];
  const row = (name, x, q) => [name, ...A.nums.map((n) => (x.cells[n] ? x.cells[n].pct : null)), x.avg, x.ok, x.tot, ...x.trend, x.weak.map((n) => "№" + n).join(", "), q ? q.due : null, q ? q.total : null];
  const rows = [head, ...A.students.map((s) => row(s.name, s, s.queue)), row("Вся группа", A.group, { due: A.group.queue, total: null })];
  const hw = [["Дата", "Ученик", "Домашнее задание", "Заданий", "Проверено", "Решено", "Решено, %", "Сдано"],
    ...A.hws.map((h) => [{ date: iso(h.createdAt) }, h.student, h.title, h.items, h.tot, h.ok, h.pct, h.finishedAt ? { date: iso(h.finishedAt) } : "нет"])];
  return [{ name: "Группа", rows, widths: [5, ...A.nums.map(() => 1.4), 2.4, 1.8, 2.2, 2.4, 2.4, 2.4, 2.6, 3.2, 3, 3], bold: true }, { name: "Домашние задания", rows: hw, widths: [2.6, 5, 7, 2, 2.4, 2, 2.4, 2.6], bold: true }];
}
const itemRow = (i) => { const eff = i.result || i.auto || (i.finished_at > 0 && !i.student_answer ? "bad" : ""), part = i.result ? " (репетитор)" : "";
  return [EXAM_RU(i.exam), i.n, i.task_id, i.student_answer, i.answer, eff ? RES_RU[eff] + part : i.student_answer ? "не проверено" : "нет ответа"]; };
function hwSheets(h) {
  const items = db.prepare("SELECT i.*, ? AS finished_at FROM hw_items i WHERE i.hw_id=? ORDER BY i.pos").all(h.finished_at, h.id);
  const rows = [["№ п/п", "Экзамен", "Номер", "Код задания", "Ответ ученика", "Верный ответ", "Результат"], ...items.map((i, k) => [k + 1, ...itemRow(i)])];
  return [{ name: "ДЗ", rows, widths: [1.6, 2.4, 1.6, 2.8, 4, 4, 3.6], bold: true }];
}
function studentSheets(tutorId, sid, subj) {
  const EX = examsOf(subj);
  const items = db.prepare(`SELECT i.*, h.title, h.created_at, h.finished_at FROM hw h JOIN hw_items i ON i.hw_id=h.id WHERE h.tutor_id=? AND h.student_id=? AND i.exam IN (${inList(EX)}) ORDER BY h.created_at, i.pos`).all(tutorId, sid, ...EX);
  const rows = [["Дата", "Домашнее задание", "Экзамен", "Номер", "Код задания", "Ответ ученика", "Верный ответ", "Результат"], ...items.map((i) => [{ date: iso(i.finished_at || i.created_at) }, i.title, ...itemRow(i)])];
  return [{ name: "История", rows, widths: [2.6, 6, 2.4, 1.6, 2.8, 4, 4, 3.6], bold: true }];
}
const fileName = (s) => String(s).replace(/[\\/:*?"<>|\r\n]+/g, " ").replace(/\s+/g, "_").slice(0, 90);
/** выгрузка: what = group | hw | student, fmt = csv | xlsx → { buf, name, type } */
export function exportFile(u, q) {
  if (u.role === "student") throw Err(403, "forbidden", "Выгрузка — только для репетитора");
  const subj = subjId(q.subj), fmt = q.fmt === "xlsx" ? "xlsx" : "csv", what = String(q.what || "group"), day = iso(now());
  let sheets, title;
  if (what === "group") { const A = groupAnalytics(u.id, q); sheets = groupSheets(A); title = `Аналитика ${SUBJECTS[subj]} ${EXAM_NAME(A.exam)} ${day}`; }
  else if (what === "hw") {
    const h = db.prepare("SELECT * FROM hw WHERE id=? AND tutor_id=?").get(String(q.id || ""), u.id);
    if (!h || subjOf(h.exam) !== subj) throw Err(404, "not_found", "Задание не найдено в этом предмете");
    const st = db.prepare("SELECT first_name, last_name, email FROM users WHERE id=?").get(h.student_id);
    sheets = hwSheets(h); title = `ДЗ ${h.title} ${st ? nameOf(st) : ""} ${iso(h.created_at)}`;
  } else if (what === "student") {
    const sid = String(q.id || ""), s = groupStudents(u.id, subj).find((x) => x.id === sid);
    if (!s) throw Err(404, "not_found", "Ученик не найден в этом предмете");
    sheets = studentSheets(u.id, sid, subj); title = `История ${s.name} ${SUBJECTS[subj]} ${day}`;
  } else throw Err(400, "bad_input", "Неизвестная выгрузка");
  const name = fileName(title) + "." + fmt;
  if (fmt === "xlsx") return { buf: xlsx(sheets, title), name, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
  return { buf: Buffer.from(toCsv(sheets[0].rows), "utf8"), name, type: "text/csv; charset=utf-8" };
}
export const contentDisposition = (name) => `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(name)}`;

/** маршруты /api/analytics… — ответ, { file } для выгрузки или undefined */
export function analyticsRoute(m, p, url, u) {
  if (m !== "GET") return undefined;
  const q = Object.fromEntries(url.searchParams);
  if (p === "/api/analytics") { if (u.role === "student") throw Err(403, "forbidden", "Аналитика группы — для репетитора"); return groupAnalytics(u.id, q); }
  if (p === "/api/analytics/export") return { file: exportFile(u, q) };
  return undefined;
}
export { dmy };
