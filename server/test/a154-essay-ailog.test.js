// v154 (В3): журнал времени ИИ-проверки сочинения (essay_ai_log): запись на каждый вызов, идемпотентная таблица, медиана и p95 в метриках
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-essay-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", HELP_FREE: "3", AI_PER_MINUTE: "200", ADMIN_EMAIL: "boss@essay.ru" });
const { createServer } = await import("../src/server.js");
const { ESSAY, applyRules, countWords, clampScore } = await import("../src/essay-criteria.js");
const { db } = await import("../src/db.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
let n = 0;
async function user(role, email) {
  let cookie = "";
  const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; return { status: r.status, body: await r.json().catch(() => ({})) }; };
  assert.equal((await c("POST", "/api/auth/register", { email: email || `e${++n}x${Date.now() % 1e6}@t.ru`, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
async function link(t, s) { await t("POST", "/api/link/request", { code: s.code }); const lk = (await s("GET", "/api/link")).body.links.find((l) => l.status === "pending"); assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200); }
const essay = (k) => Array.from({ length: k }, (_, i) => ["Автор", "размышляет", "о", "роли", "книги", "в", "жизни", "человека", "и", "доказывает,"][i % 10]).join(" ") + ".";

test("В3: каждый вызов ИИ-проверки пишется в essay_ai_log (мс, модель, токены), без текста работы", async () => {
  const t = await user("tutor"), s = await user("student"); await link(t, s);
  const id = (await s("POST", "/api/essay", { exam: "rege", body: essay(200), source: "Текст про книги." })).body.id;
  assert.equal((await t("POST", `/api/essay/${id}/ai`)).status, 200);
  const rows = db.prepare("SELECT * FROM essay_ai_log WHERE essay_id=?").all(id);
  assert.equal(rows.length, 1); const r = rows[0];
  assert.ok(r.ms >= 0 && r.ok === 1 && r.model === "mock" && r.tokens_in === 0 && r.at > 0);
  assert.ok(!Object.values(r).some((v) => typeof v === "string" && v.includes("Текст про книги")), "текста работы в журнале нет");
  db.exec("CREATE TABLE IF NOT EXISTS essay_ai_log(id INTEGER PRIMARY KEY AUTOINCREMENT)"); // повторное создание ничего не ломает
  assert.equal(db.prepare("SELECT COUNT(*) n FROM essay_ai_log WHERE essay_id=?").get(id).n, 1);
});
test("В3: метрики — медиана и p95 по журналу (cli metrics)", async () => {
  const ms = [100, 200, 300, 400, 500, 600, 700, 800, 900, 10000];
  for (const m of ms) db.prepare("INSERT INTO essay_ai_log(essay_id,at,ms,model,tokens_in,tokens_out,ok) VALUES('x',?,?,?,?,?,1)").run(Date.now(), m, "deepseek-v4.1-flash", 1000, 500);
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "src/cli.js", "metrics", "7", "--include-admin"], { cwd: path.join(import.meta.dirname, ".."), env: { ...process.env, DATA_DIR: dir }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const file = fs.readdirSync(dir).find((f) => /^metrics-.*\.json$/.test(f)); const j = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")), e = j.essay_ai_check;
  assert.ok(e.n >= 11); const dm = e.by_model.find((x) => x.model === "deepseek-v4.1-flash");
  assert.equal(dm.n, 10); assert.equal(dm.median_ms, 500, "медиана 10 значений — ближайший ранг (5-е)"); assert.equal(dm.p95_ms, 10000);
});
