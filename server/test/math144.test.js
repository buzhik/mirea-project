// v144: ОГЭ №1–5 — только экзаменационные сюжеты. Придуманные сюжеты v141 скрыты (hidden), но открываются по коду;
// новые блоки реальных сюжетов (Зонт, ОСАГО, Террасы, Теплица, Квартира, Участок, Печь, Бумага, Тарифы) — форма, объёмы, таблица КБМ.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-m144-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", DEMO_BILLING: "", TASKS_SOURCE: "bank" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const B = await import("../src/bank/index.js");
const { KBM, KBM_NEXT, KBM_CLASSES } = await import("../scripts/v144/blocks.mjs");
const CAT = JSON.parse(fs.readFileSync(new URL("../src/bank/catalog.json", import.meta.url), "utf8"));
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const O1 = CAT.filter((x) => x.exam === "oge" && x.n === 1 && x.block);
const HID = O1.filter((x) => x.hidden), VIS = O1.filter((x) => !x.hidden), hidIds = new Set(HID.map((x) => x.id));
const NEW = O1.filter((x) => /^O01-\d{4}$/.test(x.id) && +x.id.slice(-4) >= 183);
// сюжеты открытого банка ФИПИ → названия типов в банке
const PLOTS = { "План местности": ["Дороги", "Сложные дороги"], "Квартира": ["Квартиры"], "Участок": ["Участки"], "Шины": ["Шины"], "Тарифы": ["Мобильный интернет", "Электроэнергия"],
  "Печь для бани": ["Печи"], "Листы бумаги": ["Бумага"], "Теплица": ["Теплицы"], "Зонт": ["Зонт"], "ОСАГО": ["ОСАГО"], "Террасы": ["Террасы"] };
const INVENTED = ["Страхование автомобиля", "Стадион", "Бытовая техника", "Каршеринг", "Крыши", "Бассейны", "Заборы", "Поезда"];

test("v144: видны только сюжеты ФИПИ, каждого не меньше 15 блоков, всего не меньше 250", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  assert.ok(VIS.length >= 250, String(VIS.length));
  const allowed = new Set(Object.values(PLOTS).flat());
  for (const x of VIS) assert.ok(allowed.has(x.tyName), `${x.id}: ${x.tyName}`);
  for (const [plot, names] of Object.entries(PLOTS)) assert.ok(VIS.filter((x) => names.includes(x.tyName)).length >= 15, plot);
  // скрыты все блоки придуманных сюжетов и «Теплицы» v141 (заменены новыми), коды на месте
  for (const nm of INVENTED) { const L = O1.filter((x) => x.tyName === nm); assert.equal(L.length, 15, nm); assert.ok(L.every((x) => x.hidden), nm); }
  assert.ok(O1.filter((x) => x.tyName === "Теплицы" && +x.id.slice(-4) <= 182).every((x) => x.hidden));
  assert.equal(HID.length, 135);
  assert.equal(new Set(O1.map((x) => x.id)).size, O1.length);
});

test("v144: новые блоки — пять заданий, числовые ответы, решения, рисунки", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  assert.equal(NEW.length, 137);
  const ids = NEW.map((x) => +x.id.slice(-4)); assert.deepEqual(ids, Array.from({ length: 137 }, (_, i) => 183 + i));
  for (const b of NEW) {
    assert.ok(!b.hidden && b.block.context.length > 100 && Array.isArray(b.block.fig) && b.block.fig.length, b.id);
    assert.deepEqual(b.block.tasks.map((t) => t.n), [1, 2, 3, 4, 5], b.id);
    for (const t of b.block.tasks) { assert.match(t.answer, /^-?\d+(,\d+)?$/, `${b.id} №${t.n}`); assert.ok(t.solution.endsWith("Ответ: " + t.answer), b.id); assert.ok(!/undefined|NaN|\[object|Infinity/.test(t.text + t.solution + b.block.context + JSON.stringify(b.block.fig)), b.id); }
  }
  const keys = new Set(NEW.map((b) => b.block.context + b.block.tasks.map((t) => t.text).join("|"))); assert.equal(keys.size, NEW.length, "повторы");
});

test("v144: ОСАГО — настоящая таблица КБМ (классы М, 0…13), класс в начале года 3", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  assert.deepEqual(KBM_CLASSES, ["М", ...Array.from({ length: 14 }, (_, i) => String(i))]);
  assert.equal(KBM["М"], 2.45); assert.equal(KBM[0], 2.3); assert.equal(KBM[1], 1.55); assert.equal(KBM[3], 1); assert.equal(KBM[13], 0.5);
  assert.deepEqual(KBM_NEXT[3], ["4", "1", "М", "М", "М"]); assert.deepEqual(KBM_NEXT[13], ["13", "7", "3", "1", "М"]);
  const os = NEW.filter((x) => x.tyName === "ОСАГО"); assert.ok(os.length >= 15);
  for (const b of os) {
    const t = b.block.fig.find((f) => f.type === "tbl" && f.rows.length === 17); assert.ok(t, b.id);
    assert.deepEqual(t.rows.slice(2).map((r) => r[0]), KBM_CLASSES, b.id);
    assert.deepEqual(t.rows.slice(2).map((r) => r[1]), KBM_CLASSES.map((c) => String(KBM[c]).replace(".", ",")), b.id);
    assert.match(b.block.context, /класс 3/);
  }
});

test("v144: скрытые блоки нигде не выдаются, но открываются по коду", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const L = B.bankList("oge", 1, { per: 1000 }); assert.equal(L.total, VIS.length); assert.ok(L.items.every((x) => !hidIds.has(x.id)));
  assert.equal(B.bankMeta().oge["1"].count, VIS.length);
  const names = new Set(B.bankTypes("oge", 1).map((x) => x.name)); for (const nm of INVENTED) assert.ok(!names.has(nm), nm);
  for (const ty of [11, 12, 13, 14, 15, 16, 17, 18]) assert.equal(B.bankList("oge", 1, { ty: String(ty) }).total, 0, "тип " + ty);
  // поиск по коду и по тексту
  assert.equal(B.bankList("oge", 1, { q: HID[0].id }).total, 0);
  assert.equal(B.bankList("oge", 1, { q: "каршеринг" }).total, 0);
  assert.ok(B.bankAll("oge", 1).every((x) => !x.hidden));
  for (let i = 0; i < 40; i++) assert.ok(B.bankPick("oge", 1, 10).every((x) => !x.hidden));
  // генератор («практико-ориентированный блок ОГЭ»)
  const hidCtx = new Set(HID.map((x) => x.block.context));
  for (let i = 0; i < 80; i++) { const b = B.bankAnswer("Ты составитель КИМ ОГЭ. Составь практико-ориентированный блок ОГЭ — задания 1–5", 9144); assert.ok(b && !hidCtx.has(b.context)); }
  // поиск похожего задания («Решение с ИИ», bankMatch) скрытое не находит
  const m = B.bankMatch(HID[3].block.context + " " + HID[3].block.tasks.map((t) => t.text).join(" ")); assert.ok(!m.best || !hidIds.has(m.best.id));
  // по коду — доступно (выданные раньше ДЗ)
  assert.equal(B.bankById(HID[0].id).id, HID[0].id); assert.ok(B.isHidden(B.bankById(HID[0].id)));
  assert.equal(B.bankIndex(B.bankById(HID[0].id)), -1);
});

let ipN = 1;
async function user(role, email) {
  let cookie = ""; const ip = `10.44.${ipN}.${ipN++}`;
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "x-forwarded-for": ip, "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: (r.headers.get("content-type") || "").includes("json") ? await r.json() : await r.text() };
  };
  assert.equal((await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: "Тест", lastName: "Тестов" })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}

test("v144: ДЗ — скрытый блок новым ДЗ не выдаётся, выданное раньше открывается; «Вариант на доску» без скрытых", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const t = await user("tutor", "t@m144.ru"), s = await user("student", "s@m144.ru");
  db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE email=?").run(Date.now() + 30 * 864e5, "t@m144.ru");
  assert.equal((await t("POST", "/api/link/request", { code: s.code })).status, 200);
  const lk = (await s("GET", "/api/link")).body.links[0]; assert.equal((await s("POST", "/api/link/accept", { id: lk.id })).status, 200);
  assert.equal((await t("POST", "/api/hw", { student_id: s.id, exam: "oge", ids: [HID[0].id] })).status, 400);
  const pick = ["Зонт", "ОСАГО", "Террасы", "Теплицы"].map((nm) => NEW.find((b) => b.tyName === nm));
  const hw = await t("POST", "/api/hw", { student_id: s.id, exam: "oge", ids: [...pick.map((b) => b.id), HID[1].id] }); assert.equal(hw.status, 200, JSON.stringify(hw.body));
  const hid = hw.body.id || hw.body.hw?.id, items = db.prepare("SELECT * FROM hw_items WHERE hw_id=?").all(hid);
  assert.equal(items.length, 20); assert.ok(items.every((i) => i.task_id !== HID[1].id));
  // ДЗ, выданное до v144 (с блоком придуманного сюжета), — по-прежнему открывается у ученика
  db.prepare("UPDATE hw_items SET task_id=? WHERE hw_id=? AND pos=(SELECT MIN(pos) FROM hw_items WHERE hw_id=?)").run(HID[1].id, hid, hid);
  const view = await s("GET", "/api/hw/" + hid); assert.equal(view.status, 200, JSON.stringify(view.body).slice(0, 200));
  const v = await t("POST", "/api/board/variant", { exam: "oge", nums: [{ n: 1, k: 10 }] }); assert.equal(v.status, 200, JSON.stringify(v.body));
  const got = v.body.tasks.filter((x) => x.block); assert.ok(got.length >= 1); assert.ok(got.every((x) => !hidIds.has(x.id) && !HID.some((h) => h.block.context === x.block.context)));
});
