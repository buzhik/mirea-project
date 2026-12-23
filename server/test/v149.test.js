// v151 (файл v149.test.js): превью ссылок в соцсетях (og:image полным адресом), «Слабые места» ДЗ, ответ из открытого ДЗ через «Избранное»,
// двойное нажатие «Выдать» со случайными заданиями, Web Push о новом ДЗ, напоминание «сегодня последний день», «Работа над ошибками»
// (дата следующего повтора и повторный ответ), лимит учеников бесплатного тарифа при встречной заявке.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-v149-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "https://myscorly.test", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", ADMIN_EMAIL: "boss@v149.ru" });
const { createServer, absOg } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const S = await import("../src/study.js");
const { sentLog } = await import("../src/mail.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let k = 0;
async function user(role, first = "Петя", last = "Иванов") {
  let cookie = ""; const ip = `10.149.${++k}.${k}`;
  const c = async (method, p, body) => {
    const h = { "x-requested-with": "tutor", "content-type": "application/json", "x-forwarded-for": ip }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const email = `v${k}x${Date.now() % 1e6}@v149.ru`;
  assert.equal((await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: first, lastName: last })).status, 200);
  const me = (await c("GET", "/api/me")).body; c.id = me.id; c.code = me.code; c.email = email; return c;
}
/** связь: заявку шлёт ученик, репетитор принимает */
async function link(T, St) {
  assert.equal((await St("POST", "/api/link/request", { code: T.code, subj: "math" })).status, 200);
  const l = (await T("GET", "/api/link")).body.links.find((x) => x.other.id === St.id && x.status === "pending");
  return T("POST", "/api/link/accept", { id: l.id });
}
const pro = (id) => db.prepare("UPDATE users SET plan_until=?, tier='pro' WHERE id=?").run(Date.now() + 30 * 864e5, id);

test("og-теги: относительный og:image → полный адрес, добавлены og:url и twitter:card, ETag и 304 работают", async () => {
  const r = await fetch(base + "/welcome.html"), html = await r.text(), etag = r.headers.get("etag");
  assert.equal(r.status, 200);
  assert.match(html, /<meta property="og:image" content="https:\/\/myscorly\.test\/img\/og-tutor\.jpg">/);
  assert.ok(!/content="\/img\/og-tutor\.jpg"/.test(html), "относительного og:image не осталось");
  assert.match(html, /<meta property="og:url" content="https:\/\/myscorly\.test\/welcome\.html">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<meta name="twitter:image" content="https:\/\/myscorly\.test\/img\/og-tutor\.jpg">/);
  assert.equal(+r.headers.get("content-length"), Buffer.byteLength(html));
  assert.ok(etag && /-og[0-9a-f]{8}"$/.test(etag), "ETag учитывает адрес сайта: " + etag);
  const r2 = await fetch(base + "/welcome.html", { headers: { "if-none-match": etag } });
  assert.equal(r2.status, 304); assert.equal((await r2.text()).length, 0);
  const hd = await fetch(base + "/welcome.html", { method: "HEAD" }); assert.equal(hd.status, 200); assert.equal(hd.headers.get("etag"), etag);
  // level.html — тоже страница с превью
  assert.match(await (await fetch(base + "/level.html")).text(), /og:image" content="https:\/\/myscorly\.test\/img\/og-tutor\.jpg"/);
  // страницы без og-тегов не трогаем: прежний ETag без «-og»
  const app = await fetch(base + "/login.html"); assert.equal(app.status, 200); assert.ok(!/-og/.test(app.headers.get("etag")));
  // уже полные адреса и существующие теги не дублируются
  const done = absOg('<head><meta property="og:image" content="https://cdn.x/a.jpg"><meta property="og:url" content="https://x/"><meta name="twitter:card" content="summary"></head>', "/a.html", "https://s.ru/");
  assert.equal((done.match(/og:url/g) || []).length, 1); assert.equal((done.match(/twitter:card/g) || []).length, 1); assert.match(done, /content="https:\/\/cdn\.x\/a\.jpg"/);
  assert.equal(absOg("<head><title>x</title></head>", "/x.html"), null);
});

test("«Слабые места»: номера, решённые без ошибок, туда не попадают", async () => {
  const T = await user("tutor", "Анна", "Петрова"), St = await user("student"); await link(T, St);
  const h = (await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 1, count: 2 }, { n: 2, count: 2 }, { n: 6, count: 2 }] })).body;
  for (const it of h.items) await St("POST", `/api/hw/${h.id}/item/${it.id}`, { answer: it.n === 6 ? "99999" : it.answer });
  assert.equal((await St("POST", `/api/hw/${h.id}/work/finish`, {})).status, 200);
  const st = (await T("GET", `/api/hw/stats?subj=math&student=${St.id}`)).body;
  assert.deepEqual(st.weak.map((x) => x.n), [6], "слабый только №6");
  assert.equal(st.ege.length, 3, "общая статистика по номерам — все три");
  assert.deepEqual((await St("GET", "/api/hw/stats?subj=math")).body.weak.map((x) => x.n), [6], "у ученика так же");
});

test("ответ к заданию из нерешённого ДЗ не виден через «Избранное»; после сдачи — виден", async () => {
  const T = await user("tutor", "Анна", "Петрова"), St = await user("student"); await link(T, St); pro(St.id);
  const h = (await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 4, count: 1 }], answers: "after" })).body, it = h.items[0];
  await St("POST", "/api/study/fav", { key: "task:" + it.taskId, kind: "task", title: "x", ref: it.taskId, on: true });
  let f = (await St("GET", "/api/study/fav-tasks")).body.items.find((x) => x.id === it.taskId);
  assert.notEqual(f.answer, it.answer); assert.equal(f.solution, ""); assert.equal(f.hidden, true);
  await St("POST", `/api/hw/${h.id}/item/${it.id}`, { answer: "1" }); await St("POST", `/api/hw/${h.id}/work/finish`, {});
  f = (await St("GET", "/api/study/fav-tasks")).body.items.find((x) => x.id === it.taskId);
  assert.equal(f.answer, it.answer, "после сдачи ответ открыт, как на странице ДЗ");
  // репетитору ответы в избранном не скрываем
  pro(T.id); await T("POST", "/api/study/fav", { key: "task:" + it.taskId, kind: "task", ref: it.taskId, on: true });
  assert.equal((await T("GET", "/api/study/fav-tasks")).body.items[0].answer, it.answer);
});

test("двойное нажатие «Выдать» со случайными заданиями создаёт одно ДЗ", async () => {
  const T = await user("tutor", "Анна", "Петрова"), St = await user("student"); await link(T, St);
  const body = { student_id: St.id, exam: "ege", pick: [{ n: 3, count: 3 }] };
  const [a, b] = await Promise.all([T("POST", "/api/hw", body), T("POST", "/api/hw", body)]);
  assert.equal(a.status, 200); assert.equal(b.status, 200); assert.equal(a.body.id, b.body.id);
  assert.equal((await T("GET", `/api/hw?student=${St.id}`)).body.list.length, 1);
  // другой набор номеров — это другое ДЗ
  assert.notEqual((await T("POST", "/api/hw", { ...body, pick: [{ n: 4, count: 3 }] })).body.id, a.body.id);
  assert.equal((await T("GET", `/api/hw?student=${St.id}`)).body.list.length, 2);
});

test("Web Push о новом ДЗ — если ученик включил уведомления; выключил напоминания о домашке — не шлём", async () => {
  const T = await user("tutor", "Анна", "Петрова"), St = await user("student"); await link(T, St);
  const ua = crypto.createECDH("prime256v1"); ua.generateKeys();
  const sub = { endpoint: "https://push.example.com/v149-" + St.id, keys: { p256dh: ua.getPublicKey().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") } };
  assert.equal((await St("POST", "/api/push/sub", sub)).status, 200);
  const h = (await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 1, count: 2 }], due: "2030-01-20", title: "К пятнице" })).body;
  await new Promise((r) => setTimeout(r, 100));
  const p = S.pushLog.filter((x) => x.uid === St.id).at(-1);
  assert.ok(p, "push отправлен"); assert.equal(p.msg.title, "Новое домашнее задание"); assert.equal(p.msg.url, `/#/hw/${h.id}`);
  assert.match(p.msg.body, /«К пятнице» — 2 задания, срок до 20\.01\.2030/);
  await St("POST", "/api/study/settings", { notify: { hw: false } });
  const n = S.pushLog.filter((x) => x.uid === St.id).length;
  await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 2, count: 1 }] }); await new Promise((r) => setTimeout(r, 100));
  assert.equal(S.pushLog.filter((x) => x.uid === St.id).length, n, "напоминания о домашке выключены — без push");
});

test("напоминание о сроке: ДЗ со сроком «сегодня», выданное накануне вечером, получает письмо «Сегодня последний день»", async () => {
  const T = await user("tutor", "Анна", "Петрова"), St = await user("student"); await link(T, St);
  const today = S.dayKey(), tomorrow = S.dayKey(Date.now() + 864e5);
  const late = (await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 1, count: 1 }], due: today, title: "Вечернее" })).body;
  db.prepare("UPDATE hw SET created_at=? WHERE id=?").run(Date.now() - 14 * 3600e3, late.id); // выдано вчера в 21:00
  const fresh = (await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 2, count: 1 }], due: today, title: "Только что" })).body;
  const next = (await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 3, count: 1 }], due: tomorrow, title: "На завтра" })).body;
  await S.remindTick(true);
  const mine = sentLog.filter((x) => x.to === St.email);
  assert.ok(mine.some((x) => /^Сегодня последний день сдать домашку/.test(x.subject) && /«Вечернее»/.test(x.text)), "вечернее ДЗ получило напоминание");
  assert.ok(mine.some((x) => /^Завтра срок домашки/.test(x.subject) && /«На завтра»/.test(x.text)), "«завтра» — как раньше");
  assert.ok(!mine.some((x) => /Только что/.test(x.text) && /Сегодня последний день/.test(x.subject)), "свежее ДЗ не трогаем");
  assert.equal(db.prepare("SELECT due_reminded FROM hw WHERE id=?").get(fresh.id).due_reminded, 0);
  const n = sentLog.length; await S.remindTick(true); assert.equal(sentLog.filter((x) => x.to === St.email).length, mine.length, "повторно не шлём"); assert.ok(sentLog.length >= n);
  void next;
});

test("«Работа над ошибками»: ответ сообщает дату следующего повтора; повторный ответ не засчитывается второй раз", async () => {
  const T = await user("tutor", "Анна", "Петрова"), St = await user("student"); await link(T, St);
  const h = (await T("POST", "/api/hw", { student_id: St.id, exam: "ege", pick: [{ n: 1, count: 1 }] })).body;
  await St("POST", `/api/hw/${h.id}/item/${h.items[0].id}`, { answer: "99999" }); await St("POST", `/api/hw/${h.id}/work/finish`, {});
  const q = (await St("GET", "/api/review?subj=math")).body.items[0]; assert.ok(q);
  const [a, b] = await Promise.all([St("POST", "/api/review/answer", { id: q.id, answer: h.items[0].answer }), St("POST", "/api/review/answer", { id: q.id, answer: h.items[0].answer })]);
  assert.equal(a.body.ok, true); assert.equal(a.body.interval, 3);
  assert.ok(Math.abs(a.body.nextAt - (Date.now() + 3 * 864e5)) < 60e3, "nextAt — дата через 3 дня");
  assert.equal(a.body.due, 0, "due — по-прежнему размер очереди");
  assert.equal(b.body.interval, 3, "второй ответ не сдвинул повтор"); assert.equal(b.body.repeat, true); assert.equal(b.body.nextAt, a.body.nextAt);
  assert.equal(db.prepare("SELECT reps FROM review WHERE id=?").get(q.id).reps, 1);
});

test("бесплатный тариф: лимит учеников нельзя обойти встречной заявкой", async () => {
  const T = await user("tutor", "Анна", "Петрова");
  for (let i = 0; i < 5; i++) assert.equal((await link(T, await user("student"))).status, 200);
  const s6 = await user("student"); await s6("POST", "/api/link/request", { code: T.code, subj: "math" });
  const r = await T("POST", "/api/link/request", { code: s6.code, subj: "math" });
  assert.equal(r.status, 402); assert.equal(r.body.code, "plan_limit"); assert.match(r.body.message, /до 5 связанных учеников/);
  assert.equal((await T("GET", "/api/link")).body.links.filter((l) => l.status === "active").length, 5);
  pro(T.id); assert.equal((await T("POST", "/api/link/request", { code: s6.code, subj: "math" })).body.accepted, true, "на Pro — принимается");
});
