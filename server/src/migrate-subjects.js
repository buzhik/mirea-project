// v137: «три отдельных кабинета» — миграция существующих данных. Запускается при старте сервера, один раз
// (отметка в таблице migrations), в одной транзакции; только добавляет поля и значения — ничего не удаляет.
//
// Правила (всё, что раньше было без предмета, — математика, кроме случаев, где данные говорят иное):
//  1. Связь репетитор–ученик (links.subjs): предметы ДЗ этой пары (предмет ДЗ = предмет экзамена) + русский, если ученик
//     присылал репетитору сочинения. Нет ни ДЗ, ни сочинений — математика. Если все ДЗ не по математике, математика остаётся
//     только когда в журнале у привязанной карточки есть уроки, оплаты или занятия (их раньше вели без предмета).
//  2. Доска пары: предмет связи, если он у неё один; иначе математика (ключ пары у математики прежний).
//  3. Журнал репетитора (kv «main», JSON из src/tutor.html): у карточки ученика — subjs (предметы привязанной связи, иначе
//     математика); у тем — subj (уроки русского «R…»/«Русский: …» → русский, остальные — математика); у уроков, оплат и
//     занятий календаря — subj (математика, если ученик на неё записан, иначе его первый предмет); ключи «план месяца» (mp)
//     ученика без математики получают префикс предмета. Журнал помечается sv=2 и получает новый rev — открытые вкладки
//     со старой версией при сохранении получат «изменено с другого устройства» и подтянут новую.
import { db, now, tx } from "./db.js";
import "./hw.js"; import "./board.js"; import "./essay.js"; // таблицы links, boards, essays и новые колонки — до миграции
import { subjOf, subjList, subjStr } from "./exams.js";

db.exec("CREATE TABLE IF NOT EXISTS migrations(id TEXT PRIMARY KEY, at INTEGER NOT NULL)");
export const MIGRATION_ID = "subjects-v137";
const JC = ["lessons", "payments", "sched"];

/** журнал репетитора: { S, doc, parts } или null (большие журналы хранятся частями main__<ver>_<i>) */
function readJournal(uid) {
  const r = db.prepare("SELECT v FROM kv WHERE user_id=? AND k='main'").get(uid); if (!r) return null;
  try {
    const d = JSON.parse(r.v); let j = null, parts = [];
    if (typeof d.json === "string") j = d.json;
    else if (d.parts && /^\w{1,40}$/.test(String(d.ver || ""))) {
      j = ""; for (let i = 0; i < Math.min(+d.parts || 0, 400); i++) { const k = `main__${d.ver}_${i}`, p = db.prepare("SELECT v FROM kv WHERE user_id=? AND k=?").get(uid, k); if (!p) return null; j += JSON.parse(p.v).json || ""; parts.push(k); }
    }
    const S = j ? JSON.parse(j) : null; if (!S || typeof S !== "object" || Array.isArray(S)) return null;
    return { S, doc: d, parts };
  } catch { return null; }
}
const PART = 1000000; // как в public/index.html (dbPut)
function writeJournal(uid, J) {
  const json = JSON.stringify(J.S), prev = db.prepare("SELECT updated_at FROM kv WHERE user_id=? AND k='main'").get(uid);
  const t = Math.max(now(), (prev ? prev.updated_at : 0) + 1); // rev строго растёт
  const put = db.prepare("INSERT INTO kv(user_id,k,v,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,k) DO UPDATE SET v=excluded.v, updated_at=excluded.updated_at");
  if (json.length <= PART) put.run(uid, "main", JSON.stringify({ json }), t);
  else { const n = Math.ceil(json.length / PART), ver = "m137" + t.toString(36); for (let i = 0; i < n; i++) put.run(uid, `main__${ver}_${i}`, JSON.stringify({ json: json.slice(i * PART, (i + 1) * PART) }), t); put.run(uid, "main", JSON.stringify({ parts: n, ver }), t); }
  for (const k of J.parts) db.prepare("DELETE FROM kv WHERE user_id=? AND k=?").run(uid, k); // старые части
}
const arr = (x) => (Array.isArray(x) ? x : []);
/** есть ли в журнале уроки, оплаты или занятия у карточки sid */
const hasRecords = (S, sid) => !!sid && JC.some((k) => arr(S[k]).some((x) => x && String(x.sid) === String(sid)));

/** 1. предметы связей */
function migrateLinks() {
  const hwEx = db.prepare("SELECT DISTINCT exam FROM hw WHERE tutor_id=? AND student_id=?");
  const essay = db.prepare("SELECT 1 FROM essays WHERE tutor_id=? AND student_id=? LIMIT 1");
  const J = new Map(); const journal = (uid) => { if (!J.has(uid)) J.set(uid, readJournal(uid)); return J.get(uid); };
  let n = 0;
  for (const l of db.prepare("SELECT * FROM links WHERE subjs=''").all()) {
    const ev = new Set(hwEx.all(l.tutor_id, l.student_id).map((r) => subjOf(r.exam)));
    if (essay.get(l.tutor_id, l.student_id)) ev.add("rus");
    if (ev.size && !ev.has("math")) { const j = journal(l.tutor_id); if (j && hasRecords(j.S, l.journal_sid)) ev.add("math"); }
    db.prepare("UPDATE links SET subjs=? WHERE id=?").run(ev.size ? subjStr([...ev]) : "math", l.id); n++;
  }
  return n;
}
/** 2. доски пар — предмет единственного предмета связи */
function migrateBoards() {
  let n = 0;
  for (const b of db.prepare("SELECT id, pair, tutor_id, student_id FROM boards WHERE kind='pair' AND subj='math'").all()) {
    const l = db.prepare("SELECT subjs FROM links WHERE tutor_id=? AND student_id=?").get(b.tutor_id, b.student_id); const L = l ? subjList(l.subjs) : ["math"];
    if (L.length !== 1 || L[0] === "math" || b.pair.split("|").length !== 2) continue;
    if (db.prepare("SELECT 1 FROM boards WHERE pair=?").get(b.pair + "|" + L[0])) continue; // уже есть доска этого предмета — не трогаем
    db.prepare("UPDATE boards SET subj=?, pair=? WHERE id=?").run(L[0], b.pair + "|" + L[0], b.id); n++;
  }
  return n;
}
/** 3. журнал одного репетитора; true — изменён */
export function migrateJournalData(S, linksByJsid) {
  if (!S || typeof S !== "object" || (+S.sv || 0) >= 2) return false;
  const stu = new Map();
  for (const s of arr(S.students)) { if (!s || typeof s !== "object") continue;
    if (!Array.isArray(s.subjs) || !s.subjs.length) s.subjs = linksByJsid.has(String(s.id)) ? linksByJsid.get(String(s.id)) : ["math"]; else s.subjs = subjList(s.subjs);
    stu.set(String(s.id), s.subjs); }
  const recSubj = (sid) => { const L = stu.get(String(sid)); return !L || L.includes("math") ? "math" : L[0]; };
  for (const k of JC) for (const x of arr(S[k])) if (x && typeof x === "object" && !x.subj) x.subj = recSubj(x.sid);
  for (const t of arr(S.topics)) if (t && typeof t === "object" && !t.subj) t.subj = /^R\d/.test(String(t.src || "")) || /^Русский:/.test(String(t.title || "")) ? "rus" : "math";
  if (S.mp && typeof S.mp === "object") for (const key of Object.keys(S.mp)) { const m = key.match(/^(\d{4}-\d{2})(.+)$/); if (!m) continue; const sj = recSubj(m[2]); if (sj !== "math") { S.mp[sj + ":" + key] = S.mp[key]; delete S.mp[key]; } }
  S.sv = 2;
  return true;
}
function migrateJournals() {
  let n = 0;
  for (const { user_id } of db.prepare("SELECT user_id FROM kv WHERE k='main'").all()) {
    const J = readJournal(user_id); if (!J) continue;
    const m = new Map(); for (const l of db.prepare("SELECT journal_sid, subjs FROM links WHERE tutor_id=? AND journal_sid<>''").all(user_id)) m.set(l.journal_sid, subjList([...(m.get(l.journal_sid) || []), ...subjList(l.subjs)]));
    if (migrateJournalData(J.S, m)) { writeJournal(user_id, J); n++; }
  }
  return n;
}

/** Идемпотентно: второй запуск ничего не меняет (и не возвращает математику, которую репетитор снял) */
export function migrateSubjects() {
  return tx(() => {
    // связи, созданные без предмета (не должно быть, но на всякий случай) — по тем же правилам, при каждом запуске
    if (db.prepare("SELECT 1 FROM migrations WHERE id=?").get(MIGRATION_ID)) return { done: false, links: migrateLinks(), boards: 0, journals: 0 };
    const r = { done: true, links: migrateLinks(), boards: migrateBoards(), journals: migrateJournals() };
    db.prepare("INSERT INTO migrations(id, at) VALUES(?, ?)").run(MIGRATION_ID, now());
    return r;
  });
}
const R = migrateSubjects();
if (R.done && (R.links || R.boards || R.journals)) console.log(`[v137] предметы: связей ${R.links}, досок ${R.boards}, журналов ${R.journals}`);
