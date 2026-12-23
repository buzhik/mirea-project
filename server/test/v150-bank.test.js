// v150: прогресс ученика в банке заданий — отметка решения, фильтр «Не решал / Решено / Ошибки», прогресс по номерам, серия дней.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-v150b-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "https://v150.test", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const BP = await import("../src/bankprog.js");
const { bankAll, bankList } = await import("../src/bank/index.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let k = 0;
async function user(role = "student") {
  let cookie = ""; const ip = `10.150.${++k}.${k}`;
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  assert.equal((await c("POST", "/api/auth/register", { email: `b${k}x${Date.now() % 1e6}@v150.ru`, password: "password123", consent: true, role, firstName: "Аня", lastName: "Банкова" })).status, 200);
  c.id = (await c("GET", "/api/me")).body.id; return c;
}
const pro = (id) => db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE id=?").run(Date.now() + 30 * 864e5, id);

test("таблица bank_done и индексы созданы", () => {
  const cols = db.prepare("PRAGMA table_info(bank_done)").all().map((x) => x.name);
  for (const c of ["user_id", "task_id", "exam", "n", "ok", "tries", "fails", "first_at", "last_at", "ok_at"]) assert.ok(cols.includes(c), c);
  const idx = db.prepare("PRAGMA index_list(bank_done)").all().map((x) => x.name);
  assert.ok(idx.includes("bank_done_num") && idx.includes("bank_done_ok"), idx.join(","));
});

test("отметка: проверка кода, номера и экзамена; повторы и ошибки считаются", async () => {
  const S = await user(); const [t1, t2] = bankAll("ege", 1);
  // чужой номер, чужой экзамен, мусор
  assert.equal((await S("POST", "/api/bank/mark", { exam: "ege", n: 2, id: t1.id, ok: true })).status, 400);
  assert.equal((await S("POST", "/api/bank/mark", { exam: "oge", n: 1, id: t1.id, ok: true })).status, 400);
  assert.equal((await S("POST", "/api/bank/mark", { exam: "ege", n: 99, id: t1.id, ok: true })).status, 400);
  assert.equal((await S("POST", "/api/bank/mark", { exam: "zzz", n: 1, id: t1.id, ok: true })).status, 400);
  assert.equal((await S("POST", "/api/bank/mark", { exam: "ege", n: 1, id: "E01-9999", ok: true })).status, 400);
  // ошибка, потом верно
  let r = await S("POST", "/api/bank/mark", { exam: "ege", n: 1, id: t1.id, ok: false });
  assert.equal(r.status, 200); assert.equal(r.body.my, "wrong"); assert.equal(r.body.fails, 1); assert.equal(r.body.first, false);
  r = await S("POST", "/api/bank/mark", { exam: "ege", n: 1, id: t1.id.toLowerCase(), ok: true });
  assert.equal(r.body.my, "done"); assert.equal(r.body.tries, 2); assert.equal(r.body.fails, 1); assert.equal(r.body.first, true);
  assert.deepEqual(r.body.progress, { solved: 1, correct: 1, wrong: 0, total: bankAll("ege", 1).length, avail: 40 });
  // второе задание — с ошибкой
  r = await S("POST", "/api/bank/mark", { exam: "ege", n: 1, id: t2.id, ok: false });
  assert.equal(r.body.progress.solved, 2); assert.equal(r.body.progress.wrong, 1);
  const row = db.prepare("SELECT * FROM bank_done WHERE user_id=? AND task_id=?").get(S.id, t1.id);
  assert.ok(row.ok_at > 0 && row.first_at <= row.ok_at && row.ok === 1);
  // без входа — нельзя
  const anon = await fetch(base + "/api/bank/mark", { method: "POST", headers: { "x-requested-with": "tutor", "content-type": "application/json" }, body: "{}" });
  assert.equal(anon.status, 401);
});

test("верное решение идёт в серию дней (addActivity), повтор в тот же день — нет", async () => {
  const S = await user(); const t = bankAll("oge", 6)[0];
  const day = () => (db.prepare("SELECT COALESCE(SUM(n),0) n FROM study_days WHERE user_id=?").get(S.id).n);
  await S("POST", "/api/bank/mark", { exam: "oge", n: 6, id: t.id, ok: false }); assert.equal(day(), 0);
  await S("POST", "/api/bank/mark", { exam: "oge", n: 6, id: t.id, ok: true }); assert.equal(day(), 1);
  await S("POST", "/api/bank/mark", { exam: "oge", n: 6, id: t.id, ok: true }); assert.equal(day(), 1);
  const st = (await S("GET", "/api/study")).body; assert.equal(st.streak, 1); assert.equal(st.today, 1);
});

test("список банка: поле my и фильтры todo / done / wrong (с ограничением бесплатного тарифа)", async () => {
  const S = await user(); const L = bankAll("ege", 3);
  await S("POST", "/api/bank/mark", { exam: "ege", n: 3, id: L[0].id, ok: true });
  await S("POST", "/api/bank/mark", { exam: "ege", n: 3, id: L[1].id, ok: false });
  let r = (await S("GET", "/api/bank/list?exam=ege&n=3")).body;
  assert.equal(r.items[0].my, "done"); assert.equal(r.items[1].my, "wrong"); assert.equal(r.items[2].my, "");
  r = (await S("GET", "/api/bank/list?exam=ege&n=3&my=done")).body; assert.equal(r.total, 1); assert.equal(r.items[0].id, L[0].id); assert.equal(r.my, "done");
  r = (await S("GET", "/api/bank/list?exam=ege&n=3&my=wrong")).body; assert.equal(r.total, 1); assert.equal(r.items[0].id, L[1].id);
  r = (await S("GET", "/api/bank/list?exam=ege&n=3&my=todo")).body; assert.equal(r.total, 38, "бесплатно видны 40, два уже решали"); assert.ok(r.items.every((x) => x.my === ""));
  r = (await S("GET", "/api/bank/list?exam=ege&n=3&my=evil")).body; assert.equal(r.total, 40); assert.equal(r.my, "");
  pro(S.id);
  r = (await S("GET", "/api/bank/list?exam=ege&n=3&my=todo&per=10")).body; assert.equal(r.total, L.length - 2);
  // bankList: pick — функция-фильтр
  assert.equal(bankList("ege", 3, { pick: (x) => x.id === L[5].id }).total, 1);
  assert.equal(BP.bankPick(S.id, "ege", 3, ""), null);
});

test("прогресс по номерам: решено / верно / всего", async () => {
  const S = await user(); const a = bankAll("rege", 4), b = bankAll("rege", 9);
  if (!a.length || !b.length) return;
  await S("POST", "/api/bank/mark", { exam: "rege", n: 4, id: a[0].id, ok: true });
  await S("POST", "/api/bank/mark", { exam: "rege", n: 4, id: a[1].id, ok: false });
  await S("POST", "/api/bank/mark", { exam: "rege", n: 9, id: b[0].id, ok: true });
  const r = (await S("GET", "/api/bank/progress?exam=rege")).body;
  assert.equal(r.exam, "rege"); assert.equal(r.solved, 3); assert.equal(r.correct, 2);
  assert.deepEqual({ ...r.nums[4], total: 0, avail: 0 }, { solved: 2, correct: 1, wrong: 1, total: 0, avail: 0 });
  assert.equal(r.nums[4].total, a.length); assert.equal(r.nums[4].avail, Math.min(40, a.length));
  assert.equal(r.nums[9].correct, 1);
  // другой ученик ничего не видит
  const S2 = await user(); assert.equal((await S2("GET", "/api/bank/progress?exam=rege")).body.solved, 0);
  // totals
  const t = BP.totals(S.id); assert.equal(t.correct, 2); assert.equal(t.solved, 3); assert.equal(t.byExam.rege.correct, 2);
});

test("информатика: задания тренажёра отмечаются тем же способом", async () => {
  const S = await user(); const t = bankAll("iege", 5)[0]; if (!t) return;
  const r = await S("POST", "/api/bank/mark", { exam: "iege", n: 5, id: t.id, ok: true });
  assert.equal(r.status, 200); assert.equal(r.body.my, "done");
});
