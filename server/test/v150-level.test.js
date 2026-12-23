// v150: тест уровня на 5 минут — 6 заданий по всем шести экзаменам, ориентир балла, сильные/слабые номера, лимит по адресу;
// новый лендинг и страница теста отдаются, онбординг ученика подключён.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-v150-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log" });
const { createServer } = await import("../src/server.js");
const { levelEstimate, levelCheck, levelStart } = await import("../src/level.js");
const { bankById } = await import("../src/bank/index.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const H = (ip) => ({ "content-type": "application/json", "x-requested-with": "tutor", "x-forwarded-for": ip });
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");

test("быстрый тест: size=6 — 6 заданий по каждому из шести экзаменов, без ответов, предмет и время в ответе", async () => {
  for (const [ex, subj] of [["ege", "math"], ["oge", "math"], ["rege", "rus"], ["roge", "rus"], ["iege", "inf"], ["ioge", "inf"]]) {
    const r = await fetch(`${base}/api/level/start?size=6&exam=${ex}`, { headers: H("10.150.0.1") }); assert.equal(r.status, 200, ex);
    const j = await r.json(); assert.equal(j.tasks.length, 6, ex); assert.equal(j.subj, subj); assert.equal(j.minutes, 5);
    assert.ok(!/"answer"|"solution"/.test(JSON.stringify(j)), ex + ": ответы не уходят до проверки");
    assert.equal(new Set(j.tasks.map((t) => t.n)).size, 6, ex + ": номера разные");
  }
  // без size — как раньше, 10 заданий; мусорный size — в пределах 5–10
  assert.equal((await (await fetch(`${base}/api/level/start?exam=ege`, { headers: H("10.150.0.1") })).json()).tasks.length, 10);
  assert.equal((await (await fetch(`${base}/api/level/start?size=999&exam=ege`, { headers: H("10.150.0.1") })).json()).tasks.length, 10);
  assert.equal((await (await fetch(`${base}/api/level/start?size=1&exam=ege`, { headers: H("10.150.0.1") })).json()).tasks.length, 5);
});

test("проверка: сильные и слабые номера, ориентир балла у каждого экзамена", async () => {
  const s = levelStart("ege", 6), A = s.tasks.map((t, i) => (i < 4 ? String(bankById(SET_IDS(s)[i]).answer).split(/\s+или\s+/)[0].replace(/\$/g, "") : "-99999"));
  const r = levelCheck(s.sid, A);
  assert.equal(r.total, 6); assert.equal(r.right, 4); assert.equal(r.subj, "math");
  assert.deepEqual(r.strong.slice().sort((a, b) => a - b), s.tasks.slice(0, 4).map((t) => t.n).sort((a, b) => a - b));
  assert.deepEqual(r.weak.slice().sort((a, b) => a - b), s.tasks.slice(4).map((t) => t.n).sort((a, b) => a - b));
  assert.ok(r.estimate.test > 0 && r.estimate.max === 12 && r.estimate.primary === 8, JSON.stringify(r.estimate));
  // шкалы: ЕГЭ — тестовые баллы, ОГЭ математика и информатика — отметка, ОГЭ русский — первичные
  assert.equal(levelEstimate("ege", 1).test, 70); assert.equal(levelEstimate("ege", 0).test, 0);
  assert.equal(levelEstimate("oge", 1).mark, 4, "по первой части ОГЭ — не выше «4»"); assert.equal(levelEstimate("oge", 0.2).mark, 2);
  assert.equal(levelEstimate("ioge", 1).mark, 4); assert.equal(levelEstimate("ioge", 0.5).mark, 3);
  assert.ok(levelEstimate("rege", 1).test > 50 && levelEstimate("iege", 1).test >= 90);
  const ro = levelEstimate("roge", 0.5); assert.equal(ro.max, 11); assert.equal(ro.mark, undefined); assert.ok(ro.note);
  assert.equal(levelEstimate("xxx", 1), null);
});

test("лимит по адресу — 400 запросов за 15 минут (школьный класс за одним адресом), потом 429", async () => {
  const ip = "10.150.9.9"; let last = 200;
  for (let i = 0; i < 400; i++) { const r = await fetch(`${base}/api/level/start?size=5&exam=xxx`, { headers: H(ip) }); last = r.status; assert.notEqual(last, 429, "запрос " + (i + 1)); }
  assert.equal(last, 400);
  assert.equal((await fetch(`${base}/api/level/start?size=5&exam=ege`, { headers: H(ip) })).status, 429);
  assert.equal((await fetch(`${base}/api/level/start?size=5&exam=ege`, { headers: H("10.150.9.10") })).status, 200, "другой адрес не задет");
});

test("страницы: level.html (5 минут, tj_level), прежний лендинг welcome.html, онбординг подключён в кабинете", async () => {
  const lv = await (await fetch(base + "/level.html")).text();
  assert.match(lv, /за 5 минут/); assert.match(lv, /tj_level/); assert.match(lv, /size=6/); assert.match(lv, /data-s="inf"/);
  // v151.1: возвращён прежний лендинг (с анимациями) — проверяем только, что он отдаётся
  const w = await fetch(base + "/welcome.html"); assert.equal(w.status, 200); assert.match(await w.text(), /Scorly/);
  const app = fs.readFileSync(path.join(ROOT, "src/tutor.html"), "utf8");
  assert.match(app, /<link rel="stylesheet" href="\/css\/onboard150\.css">/); assert.match(app, /src="\/js\/onboard150\.js"/);
  const ob = fs.readFileSync(path.join(ROOT, "public/js/onboard150.js"), "utf8");
  assert.match(ob, /tj_level/); assert.match(ob, /\/api\/study\/settings/);
});

// id заданий набора — только для теста (в ответе сервера их нет): берём из памяти модуля через повторную проверку нельзя,
// поэтому ищем задание в банке по тексту
function SET_IDS(s) { return s.tasks.map((t) => findByText(s.exam, t.n, t.text)); }
import { bankAll } from "../src/bank/index.js";
function findByText(exam, n, text) { const it = bankAll(exam, n).find((x) => x.text === text); assert.ok(it, "задание не найдено"); return it.id; }
