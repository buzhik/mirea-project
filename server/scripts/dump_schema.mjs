// v154 (Г1): снимок схемы БД без данных -> docs/schema.sql (для ВКР: ER-диаграмма).
// Берёт реальную схему чистой базы: поднимает сервер на пустой временной папке и читает sqlite_master.
// Запуск: node --disable-warning=ExperimentalWarning server/scripts/dump_schema.mjs [--check] [файл]
//   --check — ничего не писать, вернуть код 1, если docs/schema.sql устарел.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const check = args.includes("--check");
const out = path.resolve(args.find((a) => !a.startsWith("--")) || path.join(here, "../../docs/schema.sql"));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "scorly-schema-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log" });
const { db } = await import("../src/db.js");
await import("../src/server.js"); // все модули создают свои таблицы при загрузке; затем runMigrations
const { schemaSql } = await import("../src/migrations.js");

const HEADER = `-- Схема БД Scorly (SQLite). Снимок реальной схемы чистой базы, без данных.
-- Генерируется: node --disable-warning=ExperimentalWarning server/scripts/dump_schema.mjs
-- Не править вручную: изменения схемы вносятся в код модулей и в server/src/migrations.js.

`;
const text = HEADER + schemaSql(db);
db.close();
fs.rmSync(dir, { recursive: true, force: true });
if (check) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  if (cur !== text) { console.error("docs/schema.sql устарел: запустите dump_schema.mjs"); process.exit(1); }
  console.log("docs/schema.sql актуален");
} else {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  console.log(`записано ${out}: ${(text.match(/^CREATE TABLE/gm) || []).length} таблиц`);
}
process.exit(0);
