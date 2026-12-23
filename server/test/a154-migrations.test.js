// v154 (Г1): реестр миграций (schema_migrations), идемпотентность, новая и старая база приходят к одной схеме, docs/schema.sql актуален
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { runMigrations, ensureColumn, hasColumn, COLUMNS, MIGRATIONS } from "../src/migrations.js";

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMA_SQL = path.resolve(SERVER, "../docs/schema.sql");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "scorly-mig-"));

/** Поднимает сервер (все модули + runMigrations) на папке данных `dir` в отдельном процессе; root — корень кода (текущий или эталон v153). */
function boot(dir, root = SERVER) {
  const code = `const {db}=await import(${JSON.stringify(path.join(root, "src/db.js"))});await import(${JSON.stringify(path.join(root, "src/server.js"))});db.close();`;
  execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--input-type=module", "-e", code],
    { env: { ...process.env, DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log" }, stdio: "pipe" });
}
const open = (dir) => new DatabaseSync(path.join(dir, "tutor.db"));
/** Нормализованная схема: таблицы — набор колонок (порядок не важен: ALTER дописывает в конец), индексы — по тексту. */
function shape(db) {
  const o = { tables: {}, indexes: {} };
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all())
    o.tables[t.name] = db.prepare(`PRAGMA table_info(${t.name})`).all().map((c) => `${c.name} ${c.type} nn${c.notnull} d${c.dflt_value} pk${c.pk}`).sort();
  for (const i of db.prepare("SELECT name, sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL").all()) o.indexes[i.name] = i.sql.replace(/\s+/g, " ");
  return o;
}
const rawMaster = (db) => db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name").all().map((r) => ({ ...r }));

test("реестр: номера подряд, имена уникальны, у каждой колонки есть шаг", () => {
  assert.deepEqual(MIGRATIONS.map((m) => m.id), MIGRATIONS.map((_, i) => i + 1));
  assert.equal(new Set(MIGRATIONS.map((m) => m.name)).size, MIGRATIONS.length);
  assert.equal(MIGRATIONS.length, COLUMNS.length + 1);
  for (const c of ["hw.started_at", "hw.finished_at", "hw.spent", "hw.due_reminded", "hw_items.student_answer", "hw_items.auto", "essays.yr", "essays.izl_words", "payments.promo"])
    assert.ok(COLUMNS.some(([t, col]) => `${t}.${col}` === c), c);
});

test("runMigrations на маленькой старой базе: добавляет недостающие колонки, фиксирует шаги, повтор ничего не меняет", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE hw(id TEXT PRIMARY KEY); CREATE TABLE hw_items(id TEXT PRIMARY KEY); CREATE TABLE essays(id TEXT PRIMARY KEY)");
  db.exec("INSERT INTO hw(id) VALUES('h1')");
  const r1 = runMigrations(db);
  assert.ok(r1.applied.includes("baseline-v153") && r1.applied.some((n) => n.endsWith("add-hw.started_at")));
  for (const c of ["started_at", "finished_at", "spent", "due_reminded"]) assert.ok(hasColumn(db, "hw", c), c);
  assert.ok(hasColumn(db, "hw_items", "auto") && hasColumn(db, "essays", "izl_words"));
  assert.equal(db.prepare("SELECT started_at FROM hw").get().started_at, 0, "данные целы, значение по умолчанию");
  // таблиц users и др. нет — их шаги не фиксируются (будут применены, когда таблица появится)
  const n1 = db.prepare("SELECT COUNT(*) n FROM schema_migrations").get().n;
  assert.ok(n1 > 1 && n1 < MIGRATIONS.length);
  const before = rawMaster(db), r2 = runMigrations(db);
  assert.deepEqual(r2.applied, []); assert.deepEqual(rawMaster(db), before);
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY)");
  assert.ok(runMigrations(db).applied.some((n) => n.endsWith("add-users.role")) && hasColumn(db, "users", "role"));
  assert.equal(ensureColumn(db, "users", "role"), false, "повторное добавление — пусто");
  assert.equal(ensureColumn(db, "no_such_table", "x", "TEXT"), false);
});

test("новая база: schema_migrations заполнена целиком, повторный старт идемпотентен", () => {
  const dir = tmp();
  try {
    boot(dir);
    let db = open(dir);
    const rows = db.prepare("SELECT id, name, applied_at FROM schema_migrations ORDER BY id").all();
    assert.equal(rows.length, MIGRATIONS.length);
    assert.deepEqual(rows.map((r) => r.name), MIGRATIONS.map((m) => m.name));
    assert.ok(rows.every((r) => r.applied_at > 0));
    const master = rawMaster(db), at = rows.map((r) => r.applied_at); db.close();
    boot(dir); // второй старт на той же базе
    db = open(dir);
    assert.deepEqual(rawMaster(db), master, "схема не изменилась");
    assert.deepEqual(db.prepare("SELECT applied_at FROM schema_migrations ORDER BY id").all().map((r) => r.applied_at), at, "шаги не пере-записываются");
    db.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("старая база (без поздних колонок и без schema_migrations) приходит к той же схеме, что и новая; данные целы", () => {
  const a = tmp(), b = tmp();
  try {
    boot(a);
    boot(b);
    // «старая» база: убираем всё, что добавлено миграциями после первых версий, и саму таблицу учёта
    let db = open(b);
    db.exec("PRAGMA foreign_keys=OFF");
    db.exec("INSERT INTO users(id,email,pass_hash,created_at) VALUES('u1','old@x.ru','x',1)");
    for (const ix of db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND sql IS NOT NULL").all()) db.exec(`DROP INDEX ${ix.name}`); // индексы вернут сами модули (IF NOT EXISTS)
    for (const [t, c] of COLUMNS) if (hasColumn(db, t, c) && c !== "email_verified") db.exec(`ALTER TABLE ${t} DROP COLUMN ${c}`);
    db.exec("DROP TABLE schema_migrations");
    assert.ok(!hasColumn(db, "hw", "started_at") && !hasColumn(db, "essays", "izl_words"));
    db.close();
    boot(b); // новый код поверх старой базы
    const da = open(a), dbb = open(b);
    assert.deepEqual(shape(dbb), shape(da), "схема старой и новой базы совпадает");
    assert.equal(dbb.prepare("SELECT COUNT(*) n FROM schema_migrations").get().n, MIGRATIONS.length);
    assert.equal(dbb.prepare("SELECT COUNT(*) n FROM users WHERE id='u1'").get().n, 1, "данные не потеряны");
    da.close(); dbb.close();
  } finally { fs.rmSync(a, { recursive: true, force: true }); fs.rmSync(b, { recursive: true, force: true }); }
});

test("docs/schema.sql совпадает с актуальной схемой чистой базы и содержит колонки аудита", () => {
  const out = execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", path.join(SERVER, "scripts/dump_schema.mjs"), "--check"], { stdio: "pipe" }).toString();
  assert.match(out, /актуален/);
  const sql = fs.readFileSync(SCHEMA_SQL, "utf8");
  for (const s of ["izl_words INTEGER", "CREATE TABLE IF NOT EXISTS essay_ai_log", "CREATE TABLE IF NOT EXISTS promo_groups", "CREATE TABLE IF NOT EXISTS schema_migrations", "started_at INTEGER NOT NULL DEFAULT 0"]) assert.ok(sql.includes(s), s);
  assert.ok(!/INSERT INTO/i.test(sql), "данных в снимке нет");
  // снимок выполняется на пустой базе без ошибок (и повторно)
  const m = new DatabaseSync(":memory:"); m.exec(sql); m.exec(sql);
  assert.ok(m.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE type='table'").get().n >= 60);
});
