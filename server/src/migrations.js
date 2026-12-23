// v154 (Г1): единый реестр миграций схемы БД. Модуль самостоятельный (не импортирует db.js), принимает базу аргументом.
//
// Что здесь есть:
//  - таблица schema_migrations(id, name, applied_at) — какие шаги уже применены к этой базе;
//  - COLUMNS — все «добавленные позже» колонки (раньше — слепые try { ALTER TABLE … } catch {} в разных модулях);
//  - ensureColumn / ensureColumns — добавить колонку, только если её ещё нет (проверка PRAGMA table_info);
//  - runMigrations(db) — идемпотентный запуск: baseline + по шагу на каждую колонку реестра.
// Базовые CREATE TABLE IF NOT EXISTS остаются в модулях как были. Порядок и поведение старта не меняются:
// модули при загрузке сами вызывают ensureColumns (раньше — try/catch), а runMigrations(db) в server.js после всех импортов
// проверяет, что реестр применён, и фиксирует это в schema_migrations. Миграции только добавляют — ничего не удаляют.

/** Колонки, добавленные после первой версии таблиц: [таблица, колонка, определение, версия]. Порядок = порядок шагов. */
export const COLUMNS = [
  ["users", "first_name", "TEXT NOT NULL DEFAULT ''", "v62"],
  ["users", "last_name", "TEXT NOT NULL DEFAULT ''", "v62"],
  ["signups", "first_name", "TEXT NOT NULL DEFAULT ''", "v62"],
  ["signups", "last_name", "TEXT NOT NULL DEFAULT ''", "v62"],
  ["users", "tier", "TEXT NOT NULL DEFAULT 'pro'", "v18"],
  ["pro_requests", "tier", "TEXT NOT NULL DEFAULT 'pro'", "v18"],
  ["users", "blocked_at", "INTEGER NOT NULL DEFAULT 0", "v24"],
  ["users", "blocked_reason", "TEXT NOT NULL DEFAULT ''", "v24"],
  ["users", "last_seen", "INTEGER NOT NULL DEFAULT 0", "v24"],
  ["pro_requests", "decided_at", "INTEGER", "v24"],
  ["pro_requests", "answer", "TEXT", "v24"],
  ["users", "role", "TEXT NOT NULL DEFAULT 'tutor'", "v28"],
  ["signups", "role", "TEXT NOT NULL DEFAULT 'tutor'", "v28"],
  ["users", "totp_secret", "TEXT", "v30"],
  ["users", "totp_pending", "TEXT", "v30"],
  ["users", "totp_on", "INTEGER NOT NULL DEFAULT 0", "v30"],
  ["users", "totp_backup", "TEXT NOT NULL DEFAULT '[]'", "v30"],
  ["users", "totp_last", "INTEGER NOT NULL DEFAULT 0", "v30"],
  ["users", "code", "TEXT", "v36"],
  ["users", "email_key", "TEXT", "v60"],
  ["links", "subjs", "TEXT NOT NULL DEFAULT ''", "v137"],
  ["hw", "started_at", "INTEGER NOT NULL DEFAULT 0", "v37"],
  ["hw", "finished_at", "INTEGER NOT NULL DEFAULT 0", "v37"],
  ["hw", "spent", "INTEGER NOT NULL DEFAULT 0", "v37"],
  ["hw_items", "student_answer", "TEXT NOT NULL DEFAULT ''", "v37"],
  ["hw_items", "auto", "TEXT NOT NULL DEFAULT ''", "v37"],
  ["hw", "due_reminded", "INTEGER NOT NULL DEFAULT 0", "v63"],
  ["study_days", "sec", "INTEGER NOT NULL DEFAULT 0", "v76"],
  ["boards", "kind", "TEXT NOT NULL DEFAULT 'pair'", "v60"],
  ["boards", "title", "TEXT NOT NULL DEFAULT ''", "v60"],
  ["boards", "subj", "TEXT NOT NULL DEFAULT 'math'", "v137"],
  ["payments", "promo", "TEXT NOT NULL DEFAULT ''", "v100"],
  ["payments", "full_amount", "INTEGER NOT NULL DEFAULT 0", "v100"],
  ["payments", "inv", "INTEGER", "v110"],
  ["essays", "yr", "INTEGER NOT NULL DEFAULT 0", "v146"],
  ["essays", "izl_words", "INTEGER", "v154"],
];
// Не вошли: users.email_verified (v26) — у неё есть шаг с данными (UPDATE users SET email_verified=1), он остаётся в db.js.
// Таблицы essay_ai_log, promo_groups и т. п. создаются своими модулями через CREATE TABLE IF NOT EXISTS (идемпотентно).

const DDL = new Map(COLUMNS.map(([t, c, d]) => [`${t}.${c}`, d]));
const q = (s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s) ? String(s) : `"${String(s).replace(/"/g, '""')}"`; // без кавычек для простых имён: schema.sql читается легче

/** Есть ли у таблицы колонка. false и для несуществующей таблицы. */
export function hasColumn(db, table, column) {
  return db.prepare(`PRAGMA table_info(${q(table)})`).all().some((r) => r.name === column);
}
export function hasTable(db, table) {
  return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
}

/** Добавить колонку, если её нет. ddl — из реестра COLUMNS, если не задан. Возвращает true, если добавила. Таблицы нет — false. */
export function ensureColumn(db, table, column, ddl) {
  ddl = ddl || DDL.get(`${table}.${column}`);
  if (!ddl) throw new Error(`migrations: колонка ${table}.${column} не описана в реестре`);
  if (!hasTable(db, table) || hasColumn(db, table, column)) return false;
  try { db.exec(`ALTER TABLE ${q(table)} ADD COLUMN ${q(column)} ${ddl}`); return true; }
  catch (e) { if (hasColumn(db, table, column)) return false; throw e; } // гонка двух процессов: колонку уже добавили
}
export function ensureColumns(db, table, columns) { return columns.map((c) => ensureColumn(db, table, c)); }

/** Шаги по порядку: id — номер, name — имя. Номера не меняются и не переиспользуются: новые — только в конец. */
export const MIGRATIONS = [
  { id: 1, name: "baseline-v153", up: () => {} }, // схема, как она была к v153 (CREATE TABLE IF NOT EXISTS в модулях)
  ...COLUMNS.map(([t, c, , v], i) => ({ id: i + 2, name: `${v}-add-${t}.${c}`, up: (db) => { ensureColumn(db, t, c); }, table: t, column: c })),
];

/**
 * Применить миграции. Идемпотентно: повторный запуск ничего не меняет. Шаг фиксируется, только если его таблица уже есть
 * (иначе остаётся на следующий запуск). Возвращает {applied:[имена новых шагов], total}.
 */
export function runMigrations(db) {
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, applied_at INTEGER NOT NULL)");
  const done = new Set(db.prepare("SELECT id FROM schema_migrations").all().map((r) => r.id));
  const ins = db.prepare("INSERT OR IGNORE INTO schema_migrations(id, name, applied_at) VALUES(?, ?, ?)");
  const applied = [];
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    if (m.table && !hasTable(db, m.table)) continue;
    m.up(db);
    ins.run(m.id, m.name, Date.now()); applied.push(m.name);
  }
  return { applied, total: db.prepare("SELECT COUNT(*) n FROM schema_migrations").get().n };
}

/** Схема целиком без данных и без служебных таблиц SQLite (для docs/schema.sql и сравнения баз). */
export function schemaSql(db) {
  const rows = db.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY (type='table') DESC, tbl_name, type DESC, name").all();
  // колонки, добавленные через ALTER, SQLite дописывает хвостом «\n, a …, b …)» — раскладываем по строкам, как остальные
  const tidy = (sql) => sql.replace(/\n, ([^\n]*)\)$/, (_, tail) => ",\n  " + tail.split(/, (?=[a-z_]+ (?:INTEGER|TEXT|REAL|BLOB))/).join(",\n  ") + "\n)");
  return rows.map((r) => tidy(r.sql.trim()).replace(/^CREATE (TABLE|INDEX|UNIQUE INDEX) (?!IF NOT EXISTS)/, "CREATE $1 IF NOT EXISTS ") + ";").join("\n\n") + "\n";
}
