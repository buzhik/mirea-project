// v153: группы промокодов — пачка = группа, счётчики activated/free, disable/enable/delete, привязка к опросу, старые пачки, права и CSRF
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-pgroups-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", ADMIN_EMAIL: "boss@adm.ru" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const PR = await import("../src/promo.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let ipN = 20, userN = 0;
function client(ip = `198.51.100.${++ipN}`) {
  const jar = {};
  const self = async (method, p, body, headers = {}) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": self.ip, ...headers };
    if (Object.keys(jar).length) h.cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
    let b = body;
    if (body !== undefined && typeof body !== "string") { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b, redirect: "manual" });
    for (const c of r.headers.getSetCookie()) { const kv = c.split(";")[0], i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const ct = r.headers.get("content-type") || "";
    return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text() };
  };
  self.ip = ip; return self;
}
async function signup(ip, mail) {
  const c = client(ip), email = mail || `pg${++userN}@t.ru`;
  const r = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role: "tutor", firstName: "Тест", lastName: "Тестов" });
  assert.equal(r.status, 200, JSON.stringify(r.body)); c.email = email; c.id = r.body.id; return c;
}
let adm;
async function admin() {
  if (adm) return adm;
  adm = await signup("203.0.113.201", "boss@adm.ru");
  db.prepare("UPDATE users SET email_verified=1 WHERE id=?").run(adm.id);
  return adm;
}
const groups = async () => (await (await admin())("GET", "/api/admin/promos")).body.groups;
const grp = async (id) => (await groups()).find((g) => g.id === id);
const mk = async (b = {}) => { const r = await (await admin())("POST", "/api/admin/promo-create", { kind: "days", tier: "pro", days: 5, maxUses: 1, count: 5, ...b }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const act = async (id, action, name) => (await admin())("POST", "/api/admin/promo-group", { id, action, name });

test("пачка из ≥2 кодов — группа: batch в ответе, groups в списке, имя по умолчанию и своё", async () => {
  const a = await admin();
  const r1 = await mk({ count: 5, note: "для вебинара" });
  assert.match(r1.batch, /^[0-9a-f]{8}$/); assert.equal(r1.codes.length, 5);
  const g1 = await grp(r1.batch);
  assert.equal(g1.name, "для вебинара"); assert.equal(g1.count, 5); assert.equal(g1.activated, 0); assert.equal(g1.free, 5); assert.equal(g1.disabled, 0);
  assert.equal(g1.kind, "days"); assert.equal(g1.tier, "pro"); assert.equal(g1.days, 5); assert.equal(g1.text, "Pro на 5 дней"); assert.equal(g1.surveyId, ""); assert.equal(g1.surveyTitle, ""); assert.equal(g1.createdBy, "boss@adm.ru");
  const r2 = await mk({ count: 3, name: "  Моя группа  " });
  assert.equal((await grp(r2.batch)).name, "Моя группа");
  const r3 = await mk({ count: 2 });
  assert.match((await grp(r3.batch)).name, /^Группа от \d{2}\.\d{2}$/);
  // в «promos» у кодов есть batch
  const list = (await a("GET", "/api/admin/promos")).body.promos;
  assert.equal(list.filter((p) => p.batch === r1.batch).length, 5);
  // запись в журнале
  assert.ok(db.prepare("SELECT 1 FROM admin_log WHERE action='promo-create' AND details LIKE ?").get(`%${r1.batch}%`));
  // новые первыми
  const ids = (await groups()).map((g) => g.id); assert.ok(ids.indexOf(r3.batch) <= ids.indexOf(r1.batch));
});

test("одиночный код и код со своим текстом — не группа", async () => {
  const r1 = await mk({ count: 1 }); assert.equal(r1.batch, ""); assert.equal(r1.codes.length, 1);
  const r2 = await mk({ code: "own-group-x", count: 9 }); assert.equal(r2.batch, ""); assert.equal(r2.codes.length, 1);
  const gs = await groups();
  assert.ok(!gs.some((g) => g.id === ""));
  const a = await admin();
  assert.equal((await a("GET", "/api/admin/promos")).body.promos.find((p) => p.code === r1.codes[0]).batch, "");
});

test("счётчики activated/free меняются после активации", async () => {
  const r = await mk({ count: 4, maxUses: 1 });
  const u1 = await signup(), u2 = await signup();
  assert.equal((await u1("POST", "/api/promo/redeem", { code: r.codes[0] })).status, 200);
  let g = await grp(r.batch); assert.equal(g.activated, 1); assert.equal(g.free, 3); assert.equal(g.uses, 1); assert.equal(g.count, 4);
  assert.equal((await u2("POST", "/api/promo/redeem", { code: r.codes[1] })).status, 200);
  g = await grp(r.batch); assert.equal(g.activated, 2); assert.equal(g.free, 2);
  // код с многоразовым лимитом после активации остаётся свободным, но считается активированным
  const m = await mk({ count: 2, maxUses: 0 });
  assert.equal((await u1("POST", "/api/promo/redeem", { code: m.codes[0] })).status, 200);
  g = await grp(m.batch); assert.equal(g.activated, 1); assert.equal(g.free, 2);
  // groupCodes
  const cs = PR.groupCodes(r.batch); assert.equal(cs.length, 4);
  const c0 = cs.find((c) => c.code === r.codes[0]); assert.equal(c0.used, 1); assert.equal(c0.maxUses, 1); assert.equal(c0.disabled, false); assert.equal(c0.expired, false);
  // срок действия: просроченные не «свободны»
  db.prepare("UPDATE promos SET until=? WHERE code=?").run(Date.now() - 1000, r.codes[3]);
  g = await grp(r.batch); assert.equal(g.expired, 1); assert.equal(g.free, 1);
  assert.equal(PR.groupCodes(r.batch).find((c) => c.code === r.codes[3]).expired, true);
});

test("rename / disable / enable", async () => {
  const r = await mk({ count: 3 });
  assert.equal((await act(r.batch, "rename", "Новое имя")).status, 200);
  assert.equal((await grp(r.batch)).name, "Новое имя");
  assert.equal((await act(r.batch, "rename", "   ")).status, 400);
  const d = await act(r.batch, "disable"); assert.equal(d.status, 200); assert.equal(d.body.ok, true);
  let g = await grp(r.batch); assert.equal(g.disabled, 3); assert.equal(g.free, 0);
  const u = await signup();
  assert.equal((await u("POST", "/api/promo/redeem", { code: r.codes[0] })).status, 400); // отключён
  assert.equal((await act(r.batch, "enable")).status, 200);
  g = await grp(r.batch); assert.equal(g.disabled, 0); assert.equal(g.free, 3);
  assert.equal((await u("POST", "/api/promo/redeem", { code: r.codes[0] })).status, 200);
  assert.equal((await act(r.batch, "explode")).status, 400);
  assert.equal((await act("deadbeef", "disable")).status, 404);
  for (const a of ["promo-group-rename", "promo-group-off", "promo-group-on"]) assert.ok(db.prepare("SELECT 1 FROM admin_log WHERE action=? AND target=?").get(a, r.batch), a);
});

test("delete удаляет только неиспользованные коды; использованные остаются", async () => {
  const r = await mk({ count: 4 });
  const u = await signup();
  assert.equal((await u("POST", "/api/promo/redeem", { code: r.codes[0] })).status, 200);
  const d = await act(r.batch, "delete"); assert.equal(d.status, 200); assert.equal(d.body.deleted, 3); assert.equal(d.body.kept, 1);
  const g = await grp(r.batch); assert.equal(g.count, 1); assert.equal(g.activated, 1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM promos WHERE batch=?").get(r.batch).n, 1);
  assert.ok(db.prepare("SELECT 1 FROM admin_log WHERE action='promo-group-delete' AND target=?").get(r.batch));
  // полностью неиспользованная группа исчезает целиком
  const r2 = await mk({ count: 3 });
  const d2 = await act(r2.batch, "delete"); assert.equal(d2.body.deleted, 3); assert.equal(d2.body.kept, 0);
  assert.equal(await grp(r2.batch), undefined); assert.equal(PR.groupInfo(r2.batch), null);
  assert.equal((await act(r2.batch, "delete")).status, 404);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM promos WHERE batch=?").get(r2.batch).n, 0);
});

test("группа, привязанная к опросу: удалить нельзя (409), после отвязки — можно; surveyTitle из таблицы surveys", async () => {
  const r = await mk({ count: 3 });
  db.prepare("INSERT INTO surveys(id,title,created_at) VALUES(?,?,?)").run("pgsurv01", "Опрос про группы", Date.now());
  const info = PR.setGroupSurvey(r.batch, "pgsurv01"); assert.equal(info.surveyId, "pgsurv01");
  const g = await grp(r.batch); assert.equal(g.surveyId, "pgsurv01"); assert.equal(g.surveyTitle, "Опрос про группы");
  const d = await act(r.batch, "delete"); assert.equal(d.status, 409); assert.match(d.body.message || d.body.error || "", /отвяжите/i);
  assert.equal((await grp(r.batch)).count, 3);
  // disable/enable/rename при привязке разрешены
  assert.equal((await act(r.batch, "disable")).status, 200); assert.equal((await act(r.batch, "enable")).status, 200);
  PR.setGroupSurvey(r.batch, "");
  assert.equal((await grp(r.batch)).surveyTitle, "");
  assert.equal((await act(r.batch, "delete")).status, 200);
  // опрос удалён/нет таблицы — surveyTitle пустой, но группа есть
  const r2 = await mk({ count: 2 }); PR.setGroupSurvey(r2.batch, "nosuchid");
  assert.equal((await grp(r2.batch)).surveyTitle, "");
});

test("createGroup / ensureSurveyGroup / adoptCodes / groupInfo / groupList (контракт для survey.js)", async () => {
  const adm = { email: "boss@adm.ru" };
  const one = PR.createGroup(adm, { name: "Один", surveyId: "svc00001", tier: "ultima", days: 7, count: 1, prefix: "pgx" });
  assert.match(one.batch, /^[0-9a-f]{8}$/); assert.equal(one.codes.length, 1); assert.match(one.codes[0], /^PGX-/);
  assert.equal(one.group.id, one.batch); assert.equal(one.group.name, "Один"); assert.equal(one.group.surveyId, "svc00001"); assert.equal(one.group.count, 1);
  assert.equal(one.group.tier, "ultima"); assert.equal(one.group.days, 7); assert.equal(one.group.kind, "days");
  assert.equal(db.prepare("SELECT max_uses FROM promos WHERE code=?").get(one.codes[0]).max_uses, 1); // maxUses по умолчанию 1
  const many = PR.createGroup(adm, { count: 200, tier: "pro", days: 5, maxUses: 0 }); assert.equal(many.codes.length, 200); assert.equal(many.group.count, 200);
  assert.equal(PR.createGroup(adm, { count: 500, tier: "pro", days: 5 }).codes.length, 200); // count ограничен 200
  // ensureSurveyGroup идемпотентна
  const e1 = PR.ensureSurveyGroup("svc00002", "Мой опрос", adm), e2 = PR.ensureSurveyGroup("svc00002", "Другое имя", adm);
  assert.equal(e1, e2); const gi = PR.groupInfo(e1); assert.equal(gi.name, "Опрос: Мой опрос"); assert.equal(gi.surveyId, "svc00002"); assert.equal(gi.count, 0); assert.equal(gi.free, 0);
  // adoptCodes: только коды с пустым batch
  const solo = await mk({ count: 1 }), solo2 = await mk({ count: 1 }), other = await mk({ count: 2 });
  assert.equal(PR.adoptCodes([solo.codes[0], solo2.codes[0].toLowerCase(), other.codes[0], "NO-SUCH-CODE"], e1), 2);
  assert.equal(PR.groupInfo(e1).count, 2);
  assert.equal(db.prepare("SELECT batch FROM promos WHERE code=?").get(other.codes[0]).batch, other.batch); // чужая группа не тронута
  assert.equal(PR.adoptCodes([solo.codes[0]], e1), 0);
  assert.equal(PR.groupInfo("nope1234"), null); assert.equal(PR.groupInfo(""), null);
  assert.ok(PR.groupList().some((g) => g.id === e1));
  assert.throws(() => PR.setGroupSurvey("nope1234", "x"), (e) => e.status === 404);
});

test("старая пачка (batch без строки в promo_groups) — тоже группа; переименование создаёт строку", async () => {
  const t = Date.now() - 5 * 864e5, ins = db.prepare("INSERT INTO promos(code,kind,tier,days,max_uses,note,batch,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?)");
  for (let i = 0; i < 3; i++) ins.run(`OLD1-AAAA-000${i}`, "days", "pro", 30, 1, "осенняя раздача", "0ldba7c1", t, "boss@adm.ru");
  for (let i = 0; i < 2; i++) ins.run(`OLD2-AAAA-000${i}`, "days", "pro", 30, 1, "", "0ldba7c2", t + 1000, "boss@adm.ru");
  assert.equal(db.prepare("SELECT 1 FROM promo_groups WHERE id='0ldba7c1'").get(), undefined);
  const g1 = await grp("0ldba7c1"), g2 = await grp("0ldba7c2");
  assert.equal(g1.name, "осенняя раздача"); assert.equal(g1.count, 3); assert.equal(g1.free, 3); assert.equal(g1.createdAt, t);
  assert.match(g2.name, /^Группа от \d{2}\.\d{2}\.\d{4}$/);
  assert.equal(PR.groupCodes("0ldba7c1").length, 3);
  assert.equal((await act("0ldba7c1", "rename", "Осень")).status, 200);
  assert.equal(db.prepare("SELECT name FROM promo_groups WHERE id='0ldba7c1'").get().name, "Осень");
  assert.equal((await grp("0ldba7c1")).name, "Осень");
  assert.equal((await act("0ldba7c2", "disable")).status, 200); assert.equal((await grp("0ldba7c2")).disabled, 2);
  assert.equal((await act("0ldba7c2", "delete")).status, 200); assert.equal(await grp("0ldba7c2"), undefined);
});

test("миграция идемпотентна: повторная загрузка модуля и существующие данные не ломаются", async () => {
  const before = db.prepare("SELECT COUNT(*) n FROM promos").get().n;
  db.exec(`CREATE TABLE IF NOT EXISTS promo_groups(id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', survey_id TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, created_by TEXT NOT NULL DEFAULT '')`);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM promos").get().n, before);
  assert.deepEqual(db.prepare("SELECT name FROM pragma_table_info('promo_groups') ORDER BY cid").all().map((r) => r.name), ["id", "name", "survey_id", "created_at", "created_by"]);
});

test("права и CSRF: не админ и аноним — 403, без заголовка — 403", async () => {
  const r = await mk({ count: 2 });
  const u = await signup(), anon = client();
  assert.equal((await u("GET", "/api/admin/promos")).status, 403);
  assert.equal((await u("POST", "/api/admin/promo-group", { id: r.batch, action: "disable" })).status, 403);
  assert.ok([401, 403].includes((await anon("POST", "/api/admin/promo-group", { id: r.batch, action: "disable" })).status));
  assert.equal((await grp(r.batch)).disabled, 0);
  const a = await admin();
  assert.equal((await a("POST", "/api/admin/promo-group", { id: r.batch, action: "disable" }, { "x-requested-with": "" })).status, 403); // CSRF
  assert.equal((await grp(r.batch)).disabled, 0);
  assert.equal((await a("GET", "/api/admin/promo-group")).status, 404); // только POST
});
