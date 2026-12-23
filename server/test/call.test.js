// v116: видеозвонок на доске (WebRTC) и карточки справочника — права, пересылка сигналов, ограничения.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-call-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", MAIL_FROM: "S <n@e.ru>", ADMIN_EMAIL: "boss@adm.ru", TURN_URLS: "turn:turn.example.ru:3478?transport=udp", TURN_SECRET: "test-turn-secret" });
const { createServer } = await import("../src/server.js");
const { sentLog } = await import("../src/mail.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

function client() {
  let cookie = "";
  const self = async (method, p, body, headers = {}) => {
    const h = { "x-requested-with": "tutor", ...headers }; if (cookie) h.cookie = cookie; for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
    let b; if (body !== undefined) { b = typeof body === "string" ? body : JSON.stringify(body); h["content-type"] ??= "application/json"; }
    const r = await fetch(base + p, { method, headers: h, body: b }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || ""; return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text(), headers: r.headers };
  };
  self.cookie = () => cookie; return self;
}
async function reg(email, role) {
  const c = client(); const r = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role }); let me = r.body;
  if (me.needCode) { const L = [...sentLog].reverse().find((l) => l.to === email && /код/.test(l.subject)); me = (await c("POST", "/api/auth/register/verify", { email, code: L.subject.slice(0, 6) })).body; }
  return { c, me };
}
async function pair(tag) {
  const T = await reg(`t_${tag}@call.ru`, "tutor"), S = await reg(`s_${tag}@call.ru`, "student");
  await T.c("POST", "/api/link/request", { code: S.me.code }); const L = (await S.c("GET", "/api/link")).body.links; await S.c("POST", "/api/link/accept", { id: L[0].id });
  const sh = (await T.c("POST", "/api/board/with/" + S.me.id, { title: "Урок" })).body.sheet;
  const ov = (await T.c("GET", "/api/board/with/" + S.me.id)).body;
  return { T: T.c, S: S.c, tm: T.me, sm: S.me, sheet: sh.id, boardId: ov.boardId };
}
/** читаем личный поток событий /api/events и собираем пришедшие события */
function listen(c) {
  const got = []; const ac = new AbortController();
  fetch(base + "/api/events", { headers: { cookie: c.cookie() }, signal: ac.signal }).then(async (r) => {
    const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = "";
    for (;;) { const { value, done } = await rd.read().catch(() => ({ done: true })); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf("\n\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2); const m = line.match(/^data: (.*)$/m); if (m) { try { got.push(JSON.parse(m[1])); } catch {} } } }
  }).catch(() => {});
  return { got, stop: () => ac.abort() };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("страница разрешает камеру и микрофон только самому сайту (раньше было запрещено совсем)", async () => {
  const r = await fetch(base + "/"); const pp = r.headers.get("permissions-policy") || "";
  assert.match(pp, /camera=\(self\)/); assert.match(pp, /microphone=\(self\)/); assert.match(pp, /geolocation=\(\)/, "геолокация по-прежнему запрещена");
});

test("звонок: репетитор звонит — ученику приходит вызов, оба входят, сигналы ходят только между участниками", async () => {
  const p = await pair("a"); const evS = listen(p.S), evT = listen(p.T); await wait(300);
  const st = await p.T("POST", "/api/board/call/start/" + p.boardId); assert.equal(st.status, 200); const call = st.body.call; assert.ok(call.id);
  assert.equal(call.link, undefined, "никаких внешних ссылок — звонок свой");
  await wait(200); assert.ok(evS.got.some((e) => e.t === "call" && e.action === "start" && e.id === call.id && e.by === p.tm.id), "ученику пришёл вызов");
  // повторное «начать» возвращает тот же звонок
  assert.equal((await p.S("POST", "/api/board/call/start/" + p.boardId)).body.call.id, call.id);
  const jT = await p.T("POST", "/api/board/call/join/" + call.id); assert.equal(jT.status, 200); assert.deepEqual(jT.body.peers, []);
  // TURN: временный логин «срок:пользователь» и пароль HMAC-SHA1 от секрета — сам секрет не отдаётся
  const turn = jT.body.ice.find((x) => String(x.urls).includes("turn:")); assert.ok(turn, "адрес ретранслятора выдан");
  const [exp, uid] = turn.username.split(":"); assert.equal(uid, p.tm.id); assert.ok(+exp > Date.now() / 1000 + 3600, "пароль на несколько часов");
  assert.equal(turn.credential, crypto.createHmac("sha1", "test-turn-secret").update(turn.username).digest("base64"));
  assert.ok(!JSON.stringify(jT.body).includes("test-turn-secret"), "секрет не утёк");
  // до входа в звонок слать сигналы нельзя
  assert.equal((await p.S("POST", "/api/board/call/signal/" + call.id, { to: p.tm.id, kind: "offer", data: { type: "offer", sdp: "x" } })).status, 403);
  const jS = await p.S("POST", "/api/board/call/join/" + call.id); assert.deepEqual(jS.body.peers, [p.tm.id], "новичок видит, кто уже в звонке");
  await wait(150); assert.ok(evT.got.some((e) => e.t === "call" && e.action === "peers" && e.joined === p.sm.id), "репетитор узнал, что ученик вошёл");
  const sg = await p.S("POST", "/api/board/call/signal/" + call.id, { to: p.tm.id, kind: "offer", data: { type: "offer", sdp: "v=0 test" } }); assert.equal(sg.status, 200);
  await wait(150); const got = evT.got.find((e) => e.t === "rtc" && e.kind === "offer"); assert.ok(got, "предложение соединения дошло"); assert.equal(got.from, p.sm.id); assert.equal(got.data.sdp, "v=0 test");
  assert.ok(!evS.got.some((e) => e.t === "rtc" && e.kind === "offer"), "отправителю своё же сообщение не приходит");
  // неверные сигналы
  assert.equal((await p.S("POST", "/api/board/call/signal/" + call.id, { to: p.tm.id, kind: "hack", data: {} })).status, 400);
  assert.equal((await p.S("POST", "/api/board/call/signal/" + call.id, { to: p.sm.id, kind: "ice", data: {} })).status, 404, "самому себе нельзя");
  assert.equal((await p.S("POST", "/api/board/call/signal/" + call.id, { to: p.tm.id, kind: "offer", data: { sdp: "x".repeat(20000) } })).status, 413, "огромное сообщение отбраковано");
  // выход ученика: звонок жив, пока в нём кто-то есть; выход последнего завершает звонок
  assert.equal((await p.S("POST", "/api/board/call/leave/" + call.id)).status, 200);
  assert.ok((await p.T("GET", "/api/board/call/active/" + p.boardId)).body.call, "репетитор ещё в звонке");
  assert.equal((await p.T("POST", "/api/board/call/leave/" + call.id)).status, 200);
  assert.equal((await p.T("GET", "/api/board/call/active/" + p.boardId)).body.call, null, "все вышли — звонок завершён");
  await wait(150); assert.ok(evS.got.some((e) => e.t === "call" && e.action === "end"), "ученик узнал о завершении");
  assert.equal((await p.T("POST", "/api/board/call/join/" + call.id)).status, 410, "в завершённый звонок не войти");
  evS.stop(); evT.stop();
});

test("звонок: посторонние не могут начать, войти, подслушать или слать сигналы", async () => {
  const p = await pair("b"); const X = await reg("x_b@call.ru", "tutor"), Y = await reg("y_b@call.ru", "student");
  for (const c of [X.c, Y.c]) assert.equal((await c("POST", "/api/board/call/start/" + p.boardId)).status, 404, "чужая доска как несуществующая");
  const call = (await p.T("POST", "/api/board/call/start/" + p.boardId)).body.call; await p.T("POST", "/api/board/call/join/" + call.id);
  const evX = listen(X.c); await wait(200);
  for (const c of [X.c, Y.c]) {
    for (const [m, u, b] of [["POST", "/api/board/call/join/" + call.id], ["POST", "/api/board/call/ping/" + call.id], ["POST", "/api/board/call/leave/" + call.id], ["POST", "/api/board/call/end/" + call.id], ["GET", "/api/board/call/active/" + p.boardId], ["GET", "/api/board/call/history/" + p.boardId], ["POST", "/api/board/call/signal/" + call.id, { to: p.tm.id, kind: "offer", data: { type: "offer", sdp: "x" } }]]) {
      assert.equal((await c(m, u, m === "GET" ? undefined : b ?? {})).status, 404, `${m} ${u}`);
    }
  }
  // участник не может переслать сигнал постороннему
  await p.S("POST", "/api/board/call/join/" + call.id);
  assert.equal((await p.S("POST", "/api/board/call/signal/" + call.id, { to: X.me.id, kind: "offer", data: {} })).status, 404);
  await wait(150); assert.equal(evX.got.filter((e) => e.t === "rtc" || e.t === "call").length, 0, "постороннему ничего не пришло");
  // без служебного заголовка (запрос с чужого сайта) — отказ
  assert.equal((await p.S("POST", "/api/board/call/end/" + call.id, {}, { "x-requested-with": null })).status, 403);
  assert.ok((await p.T("GET", "/api/board/call/active/" + p.boardId)).body.call, "звонок не завершился");
  evX.stop();
});

test("звонок: завершить для всех — и звонок, который все бросили, закрывается сам", async () => {
  const p = await pair("c");
  const call = (await p.T("POST", "/api/board/call/start/" + p.boardId)).body.call; await p.T("POST", "/api/board/call/join/" + call.id); await p.S("POST", "/api/board/call/join/" + call.id);
  const e = await p.S("POST", "/api/board/call/end/" + call.id); assert.equal(e.status, 200); assert.ok(Number.isInteger(e.body.duration) && e.body.duration < 60, "длительность в секундах");
  assert.equal((await p.T("GET", "/api/board/call/active/" + p.boardId)).body.call, null);
  const h = (await p.T("GET", "/api/board/call/history/" + p.boardId)).body.calls; assert.equal(h[0].id, call.id); assert.ok(h[0].endedAt);
});

test("материалы 1–11 классов на доске: теория и задания сохраняются и видны ученику; мусор отбраковывается", async () => {
  const p = await pair("m"); const O = (n, x) => ({ id: (0x100 + n).toString(16).padStart(16, "0"), k: "mat", g: 5, li: "0", part: "th", x: 10, y: 10, w: 560, lt: "Урок 1. Натуральные числа", ...x });
  const T = (n, x) => O(n, { part: "tasks", w: 600, seed: 12345, n: 6, qs: ["Запиши цифрами: 3 млн 40 тыс. 5", "Сколько всего тысяч в числе $5\\,678\\,912$?"], ...x });
  const ok = await p.T("POST", `/api/board/sheet/${p.sheet}/ops`, { ops: [{ t: "put", o: O(1) }, { t: "put", o: O(2, { part: "ex" }) }, { t: "put", o: T(3) }, { t: "put", o: T(4, { qs: ["одно задание"], nums: [3] }) }, { t: "put", o: O(5, { g: 7, li: "c2" }) }] });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const objs = (await p.S("GET", `/api/board/sheet/${p.sheet}`)).body.objs.map((r) => r.o); assert.equal(objs.length, 5, "ученик видит все карточки");
  const t3 = objs.find((o) => o.id === T(3).id); assert.deepEqual(t3.qs, T(3).qs, "тексты заданий сохранены как есть"); assert.equal(t3.seed, 12345);
  assert.equal(objs.find((o) => o.id === T(4).id).nums[0], 3);
  for (const o of objs) assert.match(String(o.li), /^c?\d+$/, "адрес урока сохраняется — иначе у ученика «Урок не найден»");
  assert.equal(objs.find((o) => o.id === O(1).id).li, "0");
  assert.equal(objs.find((o) => o.id === O(1).id).qs, undefined, "у теории нет списка заданий");
  for (const bad of [{ g: 0 }, { g: 12 }, { li: "<x>" }, { li: "1; drop" }, { part: "answers" }, { lt: "x".repeat(300) }])
    assert.ok((await p.T("POST", `/api/board/sheet/${p.sheet}/ops`, { ops: [{ t: "put", o: O(9, bad) }] })).status >= 400, JSON.stringify(bad));
  for (const bad of [{ qs: [] }, { qs: Array(41).fill("x") }, { qs: ["x".repeat(2000)] }, { qs: [" "] }, { qs: [{}] }, { seed: -1 }, { nums: [1, 2, 3] }])
    assert.ok((await p.T("POST", `/api/board/sheet/${p.sheet}/ops`, { ops: [{ t: "put", o: T(9, bad) }] })).status >= 400, JSON.stringify(bad));
  const extra = await p.T("POST", `/api/board/sheet/${p.sheet}/ops`, { ops: [{ t: "put", o: T(6, { answers: ["42"], html: "<script>1</script>" }) }] }); assert.equal(extra.status, 200);
  const o6 = (await p.S("GET", `/api/board/sheet/${p.sheet}`)).body.objs.map((r) => r.o).find((o) => o.id === T(6).id); assert.equal(o6.answers, undefined, "ответы на доску не попадают"); assert.equal(o6.html, undefined);
  // посторонний не видит и не может положить материалы
  const X = await reg("x_m@call.ru", "tutor"); assert.equal((await X.c("POST", `/api/board/sheet/${p.sheet}/ops`, { ops: [{ t: "put", o: O(7) }] })).status, 404);
});

test("справочник на доске: карточка сохраняется и видна ученику; мусор отбраковывается", async () => {
  const p = await pair("d"); const O = (n, x) => ({ id: n.toString(16).padStart(16, "0"), k: "ref", sec: "fsu", idx: 0, x: 10, y: 10, w: 440, secT: "ФСУ", secIc: "(a+b)²", itemH: "Разность квадратов", ...x });
  const ok = await p.T("POST", `/api/board/sheet/${p.sheet}/ops`, { ops: [{ t: "put", o: O(1) }, { t: "put", o: O(2, { idx: -1, w: 920, itemH: "Весь раздел" }) }] }); assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const objs = (await p.S("GET", `/api/board/sheet/${p.sheet}`)).body.objs.map((r) => r.o); assert.equal(objs.length, 2, "ученик видит обе карточки");
  assert.deepEqual(Object.keys(objs[0]).sort(), ["id", "idx", "itemH", "k", "sec", "secIc", "secT", "w", "x", "y"].sort(), "на сервере только адрес карточки — без лишних полей");
  for (const bad of [{ sec: "<img onerror=1>" }, { sec: "" }, { idx: 9999 }, { idx: "1" }, { w: 99999 }, { secT: "x".repeat(500) }])
    assert.equal((await p.T("POST", `/api/board/sheet/${p.sheet}/ops`, { ops: [{ t: "put", o: O(3, bad) }] })).status >= 400, true, JSON.stringify(bad));
  const extra = await p.T("POST", `/api/board/sheet/${p.sheet}/ops`, { ops: [{ t: "put", o: O(4, { html: "<script>alert(1)</script>", onclick: "x" }) }] }); assert.equal(extra.status, 200);
  const o4 = (await p.S("GET", `/api/board/sheet/${p.sheet}`)).body.objs.map((r) => r.o).find((o) => o.id === O(4).id); assert.equal(o4.html, undefined); assert.equal(o4.onclick, undefined, "посторонние поля выброшены");
});

/** поток событий листа доски */
function listenSheet(c, sheet) {
  const got = []; const ac = new AbortController();
  fetch(`${base}/api/board/sheet/${sheet}/stream?after=0`, { headers: { cookie: c.cookie() }, signal: ac.signal }).then(async (r) => {
    const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = "";
    for (;;) { const { value, done } = await rd.read().catch(() => ({ done: true })); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf("\n\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2); const m = line.match(/^data: (.*)$/m); if (m) { try { got.push(JSON.parse(m[1])); } catch {} } } }
  }).catch(() => {});
  return { got, stop: () => ac.abort() };
}

test("v119: «Притянуть к себе» — экран собеседника переезжает к репетитору, чужим нельзя, частота ограничена", async () => {
  const p = await pair("pull");
  const X = (await reg("x_pull@call.ru", "tutor")).c;
  assert.equal((await X("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 1, y: 1, s: 1 })).status, 404, "посторонний не может притянуть");
  assert.equal((await p.T("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 1, y: 1, s: 99 })).status, 400, "масштаб ограничен");
  assert.equal((await p.T("POST", `/api/board/sheet/${p.sheet}/pull`, { x: "1", y: 1, s: 1 })).status, 400, "координаты — только числа");
  assert.equal((await p.T("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 1, y: 1, s: 1, to: "../x" })).status, 400);
  assert.equal((await p.T("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 1, y: 1, s: 1 })).body.n, 0, "на листе никого — никому не ушло");
  const sS = listenSheet(p.S, p.sheet), sT = listenSheet(p.T, p.sheet); await wait(300);
  const r = await p.T("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 420.5, y: -30, s: 1.5 }); assert.equal(r.status, 200); assert.equal(r.body.n, 1, "ученик получил");
  await wait(200);
  const e = sS.got.find((m) => m.t === "pull"); assert.ok(e, "ученику пришло «притянуть»"); assert.deepEqual([e.x, e.y, e.s, e.by], [420.5, -30, 1.5, p.tm.id]);
  assert.ok(!sT.got.some((m) => m.t === "pull"), "самому себе не приходит");
  assert.equal((await p.T("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 0, y: 0, s: 1, to: "a".repeat(24) })).body.n, 0, "адресно — только указанному участнику");
  assert.equal((await p.T("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 0, y: 0, s: 1, to: p.sm.id })).body.n, 1);
  // ученик тоже может притянуть репетитора
  assert.equal((await p.S("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 5, y: 5, s: 1 })).body.n, 1);
  let last; for (let i = 0; i < 25; i++) last = await p.T("POST", `/api/board/sheet/${p.sheet}/pull`, { x: 0, y: 0, s: 1 });
  assert.equal(last.status, 429, "не чаще 20 раз в минуту");
  sS.stop(); sT.stop();
});
