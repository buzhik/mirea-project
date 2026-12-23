// v94: друзья и общие доски на несколько человек
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-groups-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", ADMIN_EMAIL: "boss@adm.ru" });
const { createServer } = await import("../src/server.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let n = 0;
async function user(role, first) {
  let cookie = "";
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || ""; return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text() };
  };
  const r = await c("POST", "/api/auth/register", { email: `g${++n}x${Date.now() % 1e6}@t.ru`, password: "password123", consent: true, role, firstName: first, lastName: "Тестов" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; return c;
}
async function befriend(a, b) {
  const r = await a("POST", "/api/friends/request", { code: b.code }); assert.equal(r.status, 200, JSON.stringify(r.body));
  const inc = (await b("GET", "/api/friends")).body.incoming; assert.ok(inc.length >= 1);
  assert.equal((await b("POST", "/api/friends/accept", { id: inc.find((x) => x.user.id === a.id).id })).status, 200);
}

test("друзья: заявка по ID, принятие, без почты в карточке, удаление", async () => {
  const a = await user("student", "Аня"), b = await user("student", "Боря"), t = await user("tutor", "Тамара");
  assert.equal((await a("POST", "/api/friends/request", { code: "123" })).status, 400);
  assert.equal((await a("POST", "/api/friends/request", { code: a.code })).status, 400, "себя нельзя");
  await befriend(a, b);
  const L = (await a("GET", "/api/friends")).body; assert.equal(L.friends.length, 1); assert.equal(L.friends[0].user.name, "Боря Тестов");
  assert.equal(L.friends[0].user.email, undefined, "почту друга не показываем");
  assert.equal((await a("POST", "/api/friends/request", { code: b.code })).status, 409, "уже друзья");
  // ученик и репетитор тоже могут дружить; встречная заявка принимается сразу
  assert.equal((await t("POST", "/api/friends/request", { code: a.code })).status, 200);
  assert.equal((await a("POST", "/api/friends/request", { code: t.code })).body.accepted, true);
  assert.equal((await a("GET", "/api/me")).body.friends, 0);
  const id = (await b("GET", "/api/friends")).body.friends[0].id;
  assert.equal((await b("POST", "/api/friends/remove", { id })).status, 200);
  assert.equal((await a("GET", "/api/friends")).body.friends.length, 1, "остался только репетитор");
});

test("общая доска: несколько человек рисуют на одном листе, чужие не видят", async () => {
  const a = await user("student", "Аня"), b = await user("student", "Боря"), c = await user("tutor", "Вера"), x = await user("student", "Чужой");
  await befriend(a, b); await befriend(a, c);
  assert.equal((await a("POST", "/api/board/groups", { title: "Геометрия", members: [x.id] })).status, 403, "не друга позвать нельзя");
  const g = (await a("POST", "/api/board/groups", { title: "Геометрия", members: [b.id, c.id] })).body.group;
  assert.equal(g.members.length, 3); assert.equal(g.mine, true);
  for (const u of [b, c]) assert.ok((await u("GET", "/api/board/groups")).body.groups.some((y) => y.id === g.id), "участник видит доску");
  assert.equal((await x("GET", "/api/board/group/" + g.id)).status, 404, "чужой не видит");
  const sh = (await b("POST", "/api/board/group/" + g.id, { title: "Урок 1" })).body.sheet; assert.ok(sh.id, "участник создаёт лист");
  const put = (u, id) => u("POST", `/api/board/sheet/${sh.id}/ops`, { ops: [{ t: "put", o: { id, k: "path", c: "#2f6bea", w: 3, pts: [[1, 1], [20, 20]] } }] });
  assert.equal((await put(a, "a".repeat(16))).status, 200); assert.equal((await put(b, "b".repeat(16))).status, 200); assert.equal((await put(c, "c".repeat(16))).status, 200);
  const all = (await c("GET", "/api/board/sheet/" + sh.id)).body; assert.equal(all.objs.length, 3, "все трое видят все штрихи");
  assert.equal((await x("GET", "/api/board/sheet/" + sh.id)).status, 404);
  assert.equal((await put(x, "d".repeat(16))).status, 404, "чужой не рисует");
  // управление: позвать/убрать может только создатель; участник может выйти
  assert.equal((await b("POST", `/api/board/group/${g.id}/members`, { remove: c.id })).status, 403);
  assert.equal((await a("POST", `/api/board/group/${g.id}/members`, { remove: c.id })).status, 200);
  assert.equal((await c("GET", "/api/board/sheet/" + sh.id)).status, 404, "убранный больше не видит лист");
  assert.equal((await b("POST", `/api/board/group/${g.id}/leave`)).status, 200);
  assert.equal((await b("GET", "/api/board/group/" + g.id)).status, 404);
  assert.equal((await a("POST", `/api/board/group/${g.id}/leave`)).status, 400, "создатель не выходит, а удаляет");
  // связанного ученика репетитор зовёт без дружбы
  const s2 = await user("student", "Дима");
  await c("POST", "/api/link/request", { code: s2.code }); const lk = (await s2("GET", "/api/link")).body.links[0]; await s2("POST", "/api/link/accept", { id: lk.id });
  assert.equal((await c("POST", "/api/board/groups", { title: "Группа ОГЭ", members: [s2.id] })).status, 200);
  assert.equal((await a("POST", "/api/board/groups", { title: "" })).status, 400);
  assert.equal((await a("DELETE", "/api/board/group/" + g.id)).status, 200);
  assert.equal((await a("GET", "/api/board/sheet/" + sh.id)).status, 404, "лист удалён вместе с доской");
});

test("v95: по ID нельзя узнать имя до согласия; перебор ID ограничен и не сбрасывается отменой", async () => {
  const a = await user("student", "Охотник"), kid = await user("student", "Маша");
  const r = await a("POST", "/api/friends/request", { code: kid.code });
  assert.equal(r.status, 200); assert.equal(r.body.user, undefined, "имя в ответе не отдаём");
  const out = (await a("GET", "/api/friends")).body.outgoing[0]; assert.ok(!/Маша/.test(JSON.stringify(out)), "в исходящих тоже без имени");
  assert.equal((await a("POST", "/api/friends/remove", { id: out.id })).status, 200);
  let last = 0; for (let i = 0; i < 25; i++) last = (await a("POST", "/api/friends/request", { code: String(10000000 + i) })).status;
  assert.equal(last, 429, "попытки по ID ограничены (включая «не найден»)");
  assert.equal((await a("POST", "/api/link/request", { code: kid.code })).status, 429, "общий лимит и для связи в «ДЗ»");
});
test("v95: ученик не видит в банке ответ задания из открытого ДЗ", async () => {
  const t = await user("tutor", "Репетитор"), s = await user("student", "Ученик");
  await t("POST", "/api/link/request", { code: s.code }); const lk = (await s("GET", "/api/link")).body.links[0]; await s("POST", "/api/link/accept", { id: lk.id });
  const it = (await s("GET", "/api/bank/list?exam=oge&n=6")).body.items[0]; assert.ok(it.answer && !/скрыт/.test(it.answer));
  assert.equal((await t("POST", "/api/hw", { student_id: s.id, exam: "oge", ids: [it.id] })).status, 200);
  const it2 = (await s("GET", "/api/bank/list?exam=oge&n=6")).body.items.find((x) => x.id === it.id);
  assert.match(it2.answer, /скрыт/); assert.equal(it2.solution, "");
  const other = (await s("GET", "/api/bank/list?exam=oge&n=6")).body.items.find((x) => x.id !== it.id); assert.ok(!/скрыт/.test(other.answer), "остальные задания — с ответами");
});
