// v137: «три отдельных кабинета» — миграция старой базы, предметы ученика, фильтр ДЗ и досок по предмету, приглашение с предметом, права.
// Файл сначала собирает «старую» базу (как до v137: связи, ДЗ, доски, журнал без предметов), потом запускает сервер — миграция идёт при старте.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-subj-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0" });

// ---------- «старая» база: схемы таблиц берём из исходников (CREATE TABLE без колонок, добавленных в v137) ----------
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
const ddl = (file, table) => { const s = fs.readFileSync(path.join(SRC, file), "utf8"), m = s.match(new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\([\\s\\S]*?\\n\\);`)); assert.ok(m, `нет схемы ${table} в ${file}`); return m[0]; };
const T = "f".repeat(24), A = "a".repeat(24), B = "b".repeat(24), C = "c".repeat(24), D = "d".repeat(24), X = "e".repeat(24); // как у настоящих: 24 hex
const BOARD_A = "1".repeat(24), BOARD_C = "2".repeat(24), BOARD_B = "3".repeat(24), SHEET_C = "4".repeat(24);
const OLD_J = {
  students: [{ id: "jA", name: "Аня", rate: 1000 }, { id: "jB", name: "Боря", rate: 1500 }, { id: "jC", name: "Вика", rate: 1200 }, { id: "jD", name: "Гоша", rate: 900 }, { id: "jX", name: "Без аккаунта", rate: 800 }],
  lessons: [{ id: "l1", sid: "jA", date: "2026-10-01", price: 1000, topics: ["t1"] }, { id: "l2", sid: "jD", date: "2026-10-02", price: 900 }],
  payments: [{ id: "p1", sid: "jB", date: "2026-10-03", amount: 3000 }],
  sched: [{ id: "e1", sid: "jA", date: "2026-11-05", time: "15:00" }],
  topics: [{ id: "t1", title: "Квадратные уравнения", g: 8 }, { id: "t2", title: "Русский: Орфограммы", g: 5, src: "R5-1" }],
  mp: { "2026-10jA": 4, "2026-10jC": 2 }, td: { jA: { t1: "2026-10-01" } }, oge: { jA: { 1: 3 } },
};
{
  fs.mkdirSync(dir, { recursive: true });
  const o = new DatabaseSync(path.join(dir, "tutor.db"));
  o.exec("PRAGMA foreign_keys=ON;");
  o.exec(ddl("db.js", "users")); o.exec(ddl("db.js", "kv"));
  o.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'tutor'"); o.exec("ALTER TABLE users ADD COLUMN code TEXT");
  o.exec(ddl("hw.js", "links")); o.exec(ddl("hw.js", "hw")); o.exec(ddl("hw.js", "hw_items"));
  o.exec(ddl("board.js", "boards")); o.exec(ddl("board.js", "board_sheets"));
  o.exec("ALTER TABLE boards ADD COLUMN kind TEXT NOT NULL DEFAULT 'pair'"); o.exec("ALTER TABLE boards ADD COLUMN title TEXT NOT NULL DEFAULT ''");
  o.exec(ddl("essay.js", "essays"));
  const t0 = Date.now() - 864e5;
  const u = o.prepare("INSERT INTO users(id,email,pass_hash,created_at,role,code) VALUES(?,?,?,?,?,?)");
  u.run(T, "old-tutor@subj.ru", "x", t0, "tutor", "11112222"); u.run(X, "other-tutor@subj.ru", "x", t0, "tutor", "11113333");
  [[A, "a"], [B, "b"], [C, "c"], [D, "d"]].forEach(([id, n], i) => u.run(id, `old-${n}@subj.ru`, "x", t0, "student", "2222000" + i));
  const l = o.prepare("INSERT INTO links(id,tutor_id,student_id,status,from_role,created_at,accepted_at,journal_sid) VALUES(?,?,?,?,?,?,?,?)");
  l.run("1111111111111111", T, A, "active", "tutor", t0, t0, "jA"); // нет ДЗ → математика
  l.run("2222222222222222", T, B, "active", "tutor", t0, t0, "jB"); // ДЗ по математике и русскому → оба
  l.run("3333333333333333", T, C, "active", "tutor", t0, t0, "jC"); // только информатика, в журнале записей нет → только информатика
  l.run("4444444444444444", T, D, "active", "tutor", t0, t0, "jD"); // только русский, но в журнале есть урок → русский и математика
  l.run("5555555555555555", X, A, "active", "tutor", t0, t0, "");   // сочинение другому репетитору → русский
  const h = o.prepare("INSERT INTO hw(id,tutor_id,student_id,title,exam,created_at) VALUES(?,?,?,?,?,?)"), it = o.prepare("INSERT INTO hw_items(id,hw_id,pos,exam,n,text) VALUES(?,?,?,?,?,?)");
  [["aaaaaaaaaaa1", B, "ege"], ["aaaaaaaaaaa2", B, "rege"], ["aaaaaaaaaaa3", C, "iege"], ["aaaaaaaaaaa4", D, "roge"]].forEach(([id, s, ex], i) => { h.run(id, T, s, "ДЗ " + ex, ex, t0 + i); it.run(id.slice(0, 10) + "i" + i, id, 0, ex, 4, "текст"); });
  o.prepare("INSERT INTO essays(id,student_id,tutor_id,exam,body,created_at) VALUES(?,?,?,?,?,?)").run("es1", A, X, "rege", "сочинение", t0);
  const bd = o.prepare("INSERT INTO boards(id,pair,tutor_id,student_id,created_at) VALUES(?,?,?,?,?)");
  bd.run(BOARD_A, [T, A].sort().join("|"), T, A, t0); bd.run(BOARD_C, [T, C].sort().join("|"), T, C, t0); bd.run(BOARD_B, [T, B].sort().join("|"), T, B, t0);
  o.prepare("INSERT INTO board_sheets(id,board_id,title,created_at,updated_at) VALUES(?,?,?,?,?)").run(SHEET_C, BOARD_C, "Лист информатики", t0, t0);
  o.prepare("INSERT INTO kv(user_id,k,v,updated_at) VALUES(?,?,?,?)").run(T, "main", JSON.stringify({ json: JSON.stringify(OLD_J) }), 1000);
  o.close();
}

const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const { createSession } = await import("../src/auth.js");
const { migrateSubjects, migrateJournalData } = await import("../src/migrate-subjects.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let n = 0;
const client = (init) => { let cookie = init || ""; const ip = `10.77.${++n}.${n % 200 + 1}`;
  return async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || ""; return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text() }; }; };
const as = (uid) => client("sid=" + createSession(uid));
async function user(role) {
  const c = client(); const r = await c("POST", "/api/auth/register", { email: `u${++n}x${Date.now() % 1e6}@subj-test.ru`, password: "password123", consent: true, pd: true, role, firstName: role === "tutor" ? "Анна" : "Петя", lastName: "Тестова" });
  assert.equal(r.status, 200, JSON.stringify(r.body)); const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
async function link(t, s, subj) {
  const r = await t("POST", "/api/link/request", subj ? { code: s.code, subj } : { code: s.code }); assert.equal(r.status, 200, JSON.stringify(r.body));
  const l = (await s("GET", "/api/link")).body.links.find((x) => x.status === "pending"); assert.equal((await s("POST", "/api/link/accept", { id: l.id })).status, 200);
  return (await t("GET", "/api/link")).body.links.find((x) => x.other.id === s.id);
}
const subjsOf = (tid, sid) => db.prepare("SELECT subjs FROM links WHERE tutor_id=? AND student_id=?").get(tid, sid).subjs;
const journal = (uid) => JSON.parse(JSON.parse(db.prepare("SELECT v FROM kv WHERE user_id=? AND k='main'").get(uid).v).json);

// ================= миграция =================
test("миграция: связи получают предметы по ДЗ, сочинениям и журналу", () => {
  assert.equal(subjsOf(T, A), "math", "без ДЗ — математика");
  assert.equal(subjsOf(T, B), "math,rus", "ДЗ по математике и русскому — оба предмета");
  assert.equal(subjsOf(T, C), "inf", "только ДЗ по информатике и пустой журнал — только информатика");
  assert.equal(subjsOf(T, D), "math,rus", "ДЗ по русскому + урок в журнале (уроки раньше были без предмета) — математика остаётся");
  assert.equal(subjsOf(X, A), "rus", "сочинение репетитору — русский");
  assert.ok(db.prepare("SELECT 1 FROM migrations WHERE id='subjects-v137'").get(), "отметка о миграции");
});

test("миграция: доска пары с одним предметом связи переходит в этот предмет, остальные — математика", () => {
  const b = (id) => ({ ...db.prepare("SELECT subj, pair FROM boards WHERE id=?").get(id) });
  assert.deepEqual(b(BOARD_A), { subj: "math", pair: [T, A].sort().join("|") });
  assert.deepEqual(b(BOARD_C), { subj: "inf", pair: [T, C].sort().join("|") + "|inf" });
  assert.equal(b(BOARD_B).subj, "math", "у связи два предмета — доска остаётся математикой");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM board_sheets WHERE board_id=?").get(BOARD_C).n, 1, "листы на месте");
});

test("миграция: журнал — предметы учеников и записей, ничего не потеряно, новый rev", () => {
  const J = journal(T), st = Object.fromEntries(J.students.map((s) => [s.id, s.subjs]));
  assert.deepEqual(st, { jA: ["math"], jB: ["math", "rus"], jC: ["inf"], jD: ["math", "rus"], jX: ["math"] });
  assert.equal(J.sv, 2);
  assert.deepEqual(J.lessons.map((l) => l.subj), ["math", "math"]); assert.equal(J.payments[0].subj, "math"); assert.equal(J.sched[0].subj, "math");
  assert.deepEqual(J.topics.map((t) => t.subj), ["math", "rus"], "урок русского из «Материалов» — в русском");
  assert.deepEqual(J.mp, { "2026-10jA": 4, "inf:2026-10jC": 2 }, "план месяца ученика без математики — с префиксом предмета");
  // всё прежнее содержимое на месте (кроме добавленных полей)
  const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === "subj" || k === "subjs" || k === "sv" ? undefined : v)));
  const J2 = strip(J); J2.mp = OLD_J.mp; assert.deepEqual(J2, OLD_J);
  assert.ok(db.prepare("SELECT updated_at FROM kv WHERE user_id=? AND k='main'").get(T).updated_at > 1000, "rev вырос — старые вкладки получат 409 и перечитают журнал");
});

test("миграция идемпотентна и не возвращает снятую математику", async () => {
  const snap = () => JSON.stringify([db.prepare("SELECT id, subjs FROM links ORDER BY id").all(), db.prepare("SELECT id, subj, pair FROM boards ORDER BY id").all(), db.prepare("SELECT v, updated_at FROM kv WHERE k='main' ORDER BY user_id").all()]);
  const s0 = snap(); const r = migrateSubjects(); assert.equal(r.done, false); assert.equal(snap(), s0, "второй запуск ничего не меняет");
  const t = as(T); const lid = (await t("GET", "/api/link")).body.links.find((l) => l.other.id === A).id;
  assert.equal((await t("POST", "/api/link/subjects", { id: lid, subjs: ["rus"] })).status, 200);
  migrateSubjects(); assert.equal(subjsOf(T, A), "rus", "репетитор снял математику — миграция её не возвращает");
  assert.equal((await t("POST", "/api/link/subjects", { id: lid, subjs: ["math"] })).status, 200);
  // журнал с отметкой sv=2 повторно не трогается; запись без предмета (сохранила старая вкладка) — математика при чтении
  const J = { sv: 2, students: [{ id: "q", name: "Q" }] }; assert.equal(migrateJournalData(J, new Map()), false); assert.equal(J.students[0].subjs, undefined);
});

test("после миграции: ДЗ и доски репетитора разделены по предметам", async () => {
  const t = as(T);
  const titles = async (q) => (await t("GET", "/api/hw" + q)).body.list.map((h) => h.title).sort();
  assert.deepEqual(await titles("?subj=math"), ["ДЗ ege"]);
  assert.deepEqual(await titles("?subj=rus"), ["ДЗ roge", "ДЗ rege"].sort());
  assert.deepEqual(await titles("?subj=inf"), ["ДЗ iege"]);
  assert.equal((await t("GET", "/api/hw")).body.list.length, 4, "без предмета (старый клиент) — все");
  const ov = await t("GET", `/api/board/with/${C}?subj=inf`); assert.equal(ov.status, 200); assert.equal(ov.body.boardId, BOARD_C); assert.equal(ov.body.sheets.length, 1); assert.equal(ov.body.subj, "inf");
  assert.equal((await t("GET", `/api/board/with/${C}?subj=math`)).status, 403, "ученик не записан на математику — доски по ней нет");
  assert.equal((await t("GET", `/api/board/with/${C}`)).status, 403, "без предмета — математика (как у старых клиентов)");
  const L = (await t("GET", "/api/link?subj=rus")).body.links.find((l) => l.other.id === B); assert.deepEqual(L.subjs, ["math", "rus"]); assert.equal(L.hw.total, 1, "счётчик ДЗ — по предмету");
});

// ================= новые связи и предметы =================
test("предметы ученика: заявка из кабинета, добавление по ID в другой предмет, правка только репетитором", async () => {
  const t = await user("tutor"), s = await user("student"), t2 = await user("tutor");
  const l = await link(t, s, "rus"); assert.deepEqual(l.subjs, ["rus"], "ученик — в предмете, из которого отправлена заявка");
  assert.deepEqual((await s("GET", "/api/link")).body.links[0].subjs, ["rus"], "ученик видит те же предметы");
  const again = await t("POST", "/api/link/request", { code: s.code, subj: "inf" }); assert.equal(again.status, 200); assert.equal(again.body.added, "inf");
  assert.equal(subjsOf(t.id, s.id), "rus,inf");
  assert.equal((await t("POST", "/api/link/request", { code: s.code, subj: "inf" })).status, 409, "уже в этом предмете");
  assert.equal((await s("POST", "/api/link/request", { code: t.code, subj: "math" })).status, 409, "ученик сам в предмет репетитора не записывается");
  assert.equal((await t("POST", "/api/link/subjects", { id: l.id, subjs: [] })).status, 400, "хотя бы один предмет");
  assert.equal((await t("POST", "/api/link/subjects", { id: l.id, subjs: ["nope"] })).status, 400);
  assert.equal((await s("POST", "/api/link/subjects", { id: l.id, subjs: ["math"] })).status, 403, "ученик предметы не меняет");
  assert.equal((await t2("POST", "/api/link/subjects", { id: l.id, subjs: ["math"] })).status, 404, "чужой репетитор — связи для него нет");
  const ok = await t("POST", "/api/link/subjects", { id: l.id, subjs: ["inf", "math", "math"] }); assert.deepEqual(ok.body.subjs, ["math", "inf"]);
  const old = await user("tutor"), s2 = await user("student"); assert.deepEqual((await link(old, s2)).subjs, ["math"], "заявка без предмета (старый клиент) — математика");
});

test("ДЗ по предмету: только записанному ученику, списки и статистика ученика и репетитора — по предмету", async () => {
  const t = await user("tutor"), s = await user("student"), l = await link(t, s, "math");
  const r1 = await t("POST", "/api/hw", { student_id: s.id, exam: "rege", ids: ["RE08-0001"] }); assert.equal(r1.status, 403); assert.equal(r1.body.code, "not_enrolled");
  assert.equal((await t("POST", "/api/link/subjects", { id: l.id, subjs: ["math", "rus"] })).status, 200);
  const hr = await t("POST", "/api/hw", { student_id: s.id, exam: "rege", ids: ["RE08-0001", "E01-0001"] }); assert.equal(hr.status, 200);
  assert.deepEqual(hr.body.items.map((i) => i.exam), ["rege"], "задание другого предмета в ДЗ по русскому не попадает");
  assert.equal((await t("POST", "/api/hw", { student_id: s.id, exam: "ege", ids: ["E01-0001"] })).status, 200);
  const ids = async (c, q) => (await c("GET", "/api/hw" + q)).body.list.map((h) => h.exam);
  assert.deepEqual(await ids(t, `?subj=rus&student=${s.id}`), ["rege"]); assert.deepEqual(await ids(t, `?subj=math&student=${s.id}`), ["ege"]); assert.deepEqual(await ids(t, `?subj=inf&student=${s.id}`), []);
  assert.deepEqual(await ids(s, "?subj=rus"), ["rege"], "ученик в русском видит только ДЗ по русскому"); assert.deepEqual(await ids(s, "?subj=math"), ["ege"]); assert.deepEqual(await ids(s, "?subj=inf"), []);
  const st = (await t("GET", `/api/hw/stats?subj=rus&student=${s.id}`)).body; assert.equal(st.ege.length, 0); assert.equal(st.rege.length, 1);
  const ss = (await s("GET", "/api/hw/stats?subj=math")).body; assert.equal(ss.rege.length, 0); assert.equal(ss.ege.length, 1);
  // снятый предмет: новые ДЗ нельзя, старые — на месте
  assert.equal((await t("POST", "/api/link/subjects", { id: l.id, subjs: ["math"] })).status, 200);
  assert.equal((await t("POST", "/api/hw", { student_id: s.id, exam: "rege", ids: ["RE08-0002"] })).status, 403);
  assert.deepEqual(await ids(t, `?subj=rus&student=${s.id}`), ["rege"], "данные не удаляются");
});

test("доски по предмету: у пары своя доска в каждом предмете, рисунок математики не виден в информатике", async () => {
  const t = await user("tutor"), s = await user("student"), l = await link(t, s, "math");
  const m = await t("POST", `/api/board/with/${s.id}?subj=math`, { title: "Математика" }); assert.equal(m.status, 200);
  const op = { ops: [{ t: "put", o: { id: "0123456789abcdef", k: "path", pts: [[0, 0], [10, 10]], c: "#112233", w: 3 } }] };
  assert.equal((await t("POST", `/api/board/sheet/${m.body.sheet.id}/ops`, op)).status, 200);
  assert.equal((await t("GET", `/api/board/with/${s.id}?subj=inf`)).status, 403, "не записан на информатику — доски нет");
  assert.equal((await t("POST", "/api/link/subjects", { id: l.id, subjs: ["math", "inf"] })).status, 200);
  const i0 = await t("GET", `/api/board/with/${s.id}?subj=inf`); assert.equal(i0.status, 200); assert.equal(i0.body.sheets.length, 0, "доска информатики — пустая");
  const inf = await t("POST", `/api/board/with/${s.id}?subj=inf`, { title: "Информатика" }); assert.equal(inf.status, 200);
  const mo = await t("GET", `/api/board/with/${s.id}?subj=math`), io = await t("GET", `/api/board/with/${s.id}?subj=inf`);
  assert.notEqual(mo.body.boardId, io.body.boardId, "две разные доски"); assert.deepEqual(io.body.sheets.map((x) => x.title), ["Информатика"]);
  assert.equal((await t("GET", `/api/board/sheet/${inf.body.sheet.id}`)).body.objs.length, 0, "на листе информатики нет рисунка из математики");
  assert.equal((await s("GET", `/api/board/sheet/${m.body.sheet.id}`)).body.subj, "math", "лист знает свой предмет (ученик откроет нужный кабинет)");
  assert.deepEqual((await s("GET", `/api/board/with/${t.id}?subj=inf`)).body.sheets.map((x) => x.title), ["Информатика"], "ученик в информатике видит доску информатики");
  // сняли предмет — доска остаётся, но только для чтения
  assert.equal((await t("POST", "/api/link/subjects", { id: l.id, subjs: ["inf"] })).status, 200);
  const ro = await t("GET", `/api/board/with/${s.id}?subj=math`); assert.equal(ro.status, 200); assert.equal(ro.body.linked, false);
  assert.equal((await t("POST", `/api/board/sheet/${m.body.sheet.id}/ops`, { ops: [{ t: "put", o: { ...op.ops[0].o, id: "0123456789abcde0" } }] })).status, 403, "писать в доску снятого предмета нельзя");
  // чужие
  const x = await user("tutor"); assert.equal((await x("GET", `/api/board/with/${s.id}?subj=inf`)).status, 404); assert.equal((await x("GET", `/api/board/sheet/${inf.body.sheet.id}`)).status, 404);
});

test("приглашение с предметом: своя ссылка у кабинета, ученик попадает в предмет, старые ссылки — математика", async () => {
  const t = await user("tutor"), s = await user("student"), s2 = await user("student");
  const m = (await t("GET", "/api/invite")).body, r = (await t("GET", "/api/invite?subj=rus")).body;
  assert.equal(m.subj, "math"); assert.equal(r.subj, "rus"); assert.notEqual(m.url, r.url, "у русского своя ссылка");
  assert.equal((await t("GET", "/api/invite?subj=rus")).body.url, r.url, "постоянная");
  const page = await (await fetch(base + "/j/" + r.url.split("/j/")[1], { headers: { "x-forwarded-for": "10.78.0.1" } })).text(); assert.match(page, /приглашает вас заниматься по русскому языку/);
  const j = await s("POST", "/api/invite/join", { token: r.url.split("/j/")[1] }); assert.equal(j.status, 200); assert.equal(j.body.subj, "rus");
  assert.equal(subjsOf(t.id, s.id), "rus");
  const j2 = await s("POST", "/api/invite/join", { token: m.url.split("/j/")[1] }); assert.equal(j2.body.added, "math", "ссылка другого кабинета добавляет предмет");
  assert.equal(subjsOf(t.id, s.id), "math,rus");
  assert.equal((await s2("POST", "/api/invite/join", { token: m.url.split("/j/")[1] })).body.subj, "math"); assert.equal(subjsOf(t.id, s2.id), "math", "старая (математическая) ссылка — математика");
  const rs = (await t("POST", "/api/invite/reset", { subj: "rus" })).body; assert.notEqual(rs.url, r.url);
  assert.equal((await t("GET", "/api/invite")).body.url, m.url, "перевыпуск ссылки русского не трогает ссылку математики");
  assert.equal((await t("GET", "/api/invite?subj=rus")).body.joins, 0);
});

test("права: чужой репетитор не видит ДЗ, досок и предметов чужого ученика", async () => {
  const t = await user("tutor"), s = await user("student"), x = await user("tutor"); const l = await link(t, s, "inf");
  assert.equal((await x("GET", `/api/hw/stats?subj=inf&student=${s.id}`)).status, 404);
  assert.deepEqual((await x("GET", `/api/hw?subj=inf&student=${s.id}`)).body.list, []);
  assert.equal((await x("POST", "/api/hw", { student_id: s.id, exam: "iege", ids: ["IE01-0001"] })).status, 403);
  assert.equal((await x("POST", `/api/board/with/${s.id}?subj=inf`, { title: "x" })).status, 404);
  assert.equal((await x("POST", "/api/link/subjects", { id: l.id, subjs: ["math"] })).status, 404);
  assert.equal((await t("GET", `/api/board/with/${s.id}?subj=zzz`)).status, 403, "неизвестный предмет — математика, а ученик записан только на информатику");
});
