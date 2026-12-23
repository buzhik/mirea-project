// Сквозные (E2E) проверки Scorly: браузер ходит по сайту как живой репетитор и ученик.
// Запуск:  node e2e/run.mjs            (поднимает свой сервер на временной базе — боевые данные не трогает)
//          node e2e/run.mjs --show     (то же, но сохраняет скриншоты всех шагов в e2e/out/)
// Нужен Playwright с Chromium: npm i -D playwright && npx playwright install chromium (локально, не на сервере).
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { vendorUp } from "./vendor.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vendorDown = vendorUp(ROOT); process.on("exit", () => vendorDown());
const OUT = path.join(ROOT, "e2e", "out");
const SHOW = process.argv.includes("--show");
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });

// ---------- сервер на временной базе ----------
const freePort = () => new Promise((r) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const PORT = await freePort(), BASE = `http://127.0.0.1:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "scorly-e2e-"));
const env = { ...process.env, PORT: String(PORT), DATA_DIR: DATA, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: BASE, AI_PER_MINUTE: "100", TPAGE_OWNERS: "@e2e.ru" };
delete env.MAIL_PROVIDER; // без почты регистрация проходит сразу, без кода
const srv = spawn(process.execPath, ["src/server.js"], { cwd: path.join(ROOT, "server"), env, stdio: ["ignore", "pipe", "pipe"] });
let srvLog = ""; srv.stdout.on("data", (d) => (srvLog += d)); srv.stderr.on("data", (d) => (srvLog += d));
const stop = () => { try { srv.kill(); } catch (e) {} fs.rmSync(DATA, { recursive: true, force: true }); };
process.on("exit", stop);
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE + "/api/health")).ok) break; } catch (e) {} await new Promise((r) => setTimeout(r, 250)); }

// ---------- помощники ----------
const results = [];
// v146: поддельный микрофон для тренажёра собеседования (запись через MediaRecorder без окна разрешения)
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const PHONE = { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const DESK = { viewport: { width: 1280, height: 860 } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let shotN = 0;
async function shot(page, name) { if (!page) return; try { await page.screenshot({ path: path.join(OUT, `${String(++shotN).padStart(2, "0")}-${name}.png`) }); } catch (e) {} }
function assert(c, msg) { if (!c) throw new Error(msg); }

async function newUser(opts = DESK) {
  const ctx = await browser.newContext({ ...opts, locale: "ru-RU", timezoneId: "Europe/Moscow" });
  const page = await ctx.newPage(); page.errs = [];
  page.on("pageerror", (e) => { if (!/ViewTransition opt-in disabled/.test(e.message)) page.errs.push(e.message); }); // v150: отказ Chromium от перехода login.html → журнал (так было и в v149) — не ошибка сайта
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|401|403|404|favicon|\/vendor\//.test(m.text())) page.errs.push(m.text()); });
  page.api = (method, p, body) => page.evaluate(async ([method, p, body]) => { const r = await fetch(p, { method, headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: body === undefined ? undefined : JSON.stringify(body) }); let b = null; try { b = await r.json(); } catch (e) {} return { status: r.status, body: b }; }, [method, p, body]);
  return page;
}
const ONLY = process.env.E2E_ONLY ? process.env.E2E_ONLY.split(",").filter(Boolean) : null; // E2E_ONLY=2.,3.,4.,14г. — только шаги с этими номерами (для отладки)
async function step(name, fn, page) {
  if (ONLY && !ONLY.some((p) => name.startsWith(p + " "))) return;
  const t0 = Date.now();
  try { await fn(); if (page && page.errs.length) throw new Error("ошибки в консоли: " + page.errs.splice(0).slice(0, 3).join(" | ")); results.push({ name, ok: true, ms: Date.now() - t0 }); if (SHOW) await shot(page, name.replace(/[^\wа-яё]+/gi, "_").slice(0, 40)); }
  catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, err: String(e.message || e).split("\n")[0].slice(0, 300) }); await shot(page, "FAIL_" + name.replace(/[^\wа-яё]+/gi, "_").slice(0, 40)); }
}
async function closeDialogs(page) { // «Как вас зовут?», приветствия, подсказки
  for (let i = 0; i < 4; i++) {
    const nameDlg = page.getByText("Как вас зовут?");
    if (await nameDlg.isVisible().catch(() => false)) { const ins = page.locator("dialog input, .modal input, [role=dialog] input"); if ((await ins.count()) >= 2) { await ins.nth(0).fill("Тест"); await ins.nth(1).fill("Тестов"); } await page.getByRole("button", { name: "Сохранить" }).first().click(); await sleep(400); continue; }
    await page.keyboard.press("Escape"); await sleep(150); break;
  }
}
async function register(page, role, email, first, last) {
  await page.goto(BASE + "/login.html", { waitUntil: "load" });
  await page.click("#t-reg"); await page.click(role === "tutor" ? "#role-tutor" : "#role-student");
  await page.fill("#email", email); await page.fill("#pw", "Test-pass-12345");
  if (await page.locator("#fn").isVisible()) { await page.fill("#fn", first); await page.fill("#ln", last); }
  await page.check("#consent"); if (await page.locator("#pdconsent").count()) await page.check("#pdconsent");
  await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("/login.html"), { timeout: 15000 }), page.click("#go")]);
  await page.waitForLoadState("load"); await sleep(1200); await closeDialogs(page);
}
const overlap = (a, b) => a && b && !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);

// ================= СЦЕНАРИИ =================
const stamp = Date.now();
const T = await newUser(DESK), S = await newUser(PHONE), G = await newUser(PHONE);

await step("1. Главная страница открывается без ошибок (телефон)", async () => {
  await G.goto(BASE + "/", { waitUntil: "load" }); await sleep(600);
  assert(/Scorly/i.test(await G.title()), "нет заголовка Scorly");
  const w = await G.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(w <= 1, `страница шире экрана на ${w}px — горизонтальная прокрутка`);
}, G);

await step("2. Регистрация репетитора через форму", async () => {
  await register(T, "tutor", `tutor${stamp}@e2e.ru`, "Анна", "Репетиторова");
  const me = await T.api("GET", "/api/me"); assert(me.status === 200, "после регистрации нет входа (/api/me " + me.status + ")");
  assert(await T.locator(".brand").isVisible(), "не открылся журнал");
}, T);

await step("3. Регистрация ученика с телефона", async () => {
  await register(S, "student", `kid${stamp}@e2e.ru`, "Петя", "Учеников");
  const me = await S.api("GET", "/api/me"); assert(me.status === 200 && me.body.code, "у ученика нет кода для связи");
  S.code = me.body.code; S.id = me.body.id;
}, S);

await step("4. Репетитор добавляет ученика по коду, ученик принимает", async () => {
  const r = await T.api("POST", "/api/link/request", { code: S.code }); assert(r.status === 200, "запрос на связь: " + r.status);
  const l = await S.api("GET", "/api/link"); const id = l.body && l.body.links && l.body.links[0] && l.body.links[0].id; assert(id, "у ученика нет приглашения");
  assert((await S.api("POST", "/api/link/accept", { id })).status === 200, "ученик не смог принять");
  const tl = await T.api("GET", "/api/link"); const L = (tl.body && tl.body.links) || [];
  assert(L.some((x) => /accept|ok|active|linked/i.test(String(x.status || x.state || "")) || x.accepted), "у репетитора связь не стала активной: " + JSON.stringify(L).slice(0, 160));
}, T);

await step("4а. Приглашение по ссылке: ученик открывает, регистрируется и сразу связан", async () => {
  const inv = await T.api("GET", "/api/invite"); assert(inv.status === 200 && /\/j\//.test(inv.body.url), "нет ссылки-приглашения");
  const P = await newUser(PHONE);
  await P.goto(inv.body.url, { waitUntil: "load" }); await sleep(300);
  assert(/приглашает/.test(await P.evaluate(() => document.body.innerText)), "страница приглашения не открылась");
  const w = await P.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(w <= 1, `приглашение шире экрана на ${w}px`);
  await P.click(".iv-b"); await P.waitForURL(/login\.html/); await sleep(300);
  if (await P.locator("#fn").isVisible()) { await P.fill("#fn", "Вася"); await P.fill("#ln", "Пупкин"); }
  await P.fill("#email", `inv${stamp}@e2e.ru`); await P.fill("#pw", "Test-pass-12345");
  await P.check("#consent"); if (await P.locator("#pdconsent").count()) await P.check("#pdconsent");
  await Promise.all([P.waitForURL((u) => !u.pathname.endsWith("/login.html"), { timeout: 15000 }), P.click("#go")]);
  await sleep(2500);
  const me = await P.api("GET", "/api/me"); assert(me.body.role === "student", "зарегистрировался не учеником");
  const L = await P.api("GET", "/api/link"); assert((L.body.links || []).some((l) => l.status === "active"), "ученик не связан с репетитором автоматически");
  await P.context().close();
}, T);

await step("5. Банк заданий: задачи показываются", async () => {
  await T.goto(BASE + "/#/bank", { waitUntil: "load" }); await sleep(1500); await closeDialogs(T);
  const txt = await T.evaluate(() => document.querySelector("#app")?.innerText || document.body.innerText);
  assert(/№\s?\d|задани/i.test(txt), "в банке не видно заданий");
}, T);

await step("6. Домашка: репетитор выдаёт, ученик решает в телефоне, репетитор видит ответ", async () => {
  const hw = await T.api("POST", "/api/hw", { student_id: S.id, exam: "ege", pick: [{ n: 1, count: 1 }] });
  assert(hw.status === 200 && hw.body.id, "домашка не создалась: " + hw.status + " " + JSON.stringify(hw.body).slice(0, 120));
  const id = hw.body.id;
  await S.goto(BASE + "/#/hw/" + id, { waitUntil: "load" }); await S.reload({ waitUntil: "load" }); await sleep(1500); await closeDialogs(S);
  const start = S.getByText("Начать работу").first();
  if (!(await start.isVisible().catch(() => false))) { await S.evaluate((id) => window.hwOpen && window.hwOpen(id), id); }
  await start.waitFor({ state: "visible", timeout: 8000 }).catch(() => { throw new Error("у ученика нет кнопки «Начать работу»"); }); await start.click(); await sleep(700);
  const inp = S.locator(".hw-ans input").first(); assert(await inp.isVisible().catch(() => false), "нет поля для ответа");
  await inp.fill("12345"); await inp.blur(); await sleep(900);
  const fin = S.locator('button[onclick="hwFinish()"]').first(); assert(await fin.isVisible().catch(() => false), "нет кнопки «Сдать»");
  await fin.click(); await sleep(400); if (await fin.isVisible().catch(() => false)) await fin.click(); await sleep(1500);
  const h = await T.api("GET", "/api/hw/" + id); const it = h.body && h.body.items && h.body.items[0];
  assert(it && String(it.myAnswer || it.answer_given || it.ans || "").includes("12345"), "репетитор не видит ответ ученика: " + JSON.stringify(it || h.body).slice(0, 200));
  assert(h.body.finished || h.body.closed || h.body.done || h.body.finishedAt || it.auto, "работа не отмечена сданной");
}, S);

await step("7. Телефон: шапка не налезает, страницы не шире экрана", async () => {
  await S.goto(BASE + "/#/hw", { waitUntil: "load" }); await S.reload({ waitUntil: "load" }); await sleep(1200); await closeDialogs(S);
  for (const w of [320, 375, 414]) {
    await S.setViewportSize({ width: w, height: 800 }); await sleep(300);
    const r = await S.evaluate(() => { const q = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width && getComputedStyle(e).display !== "none" ? { x: b.x, y: b.y, width: b.width, height: b.height } : null; }; return { crumb: q("#crumb"), sj: q(".brand .sj"), thm: q("#thm"), acct: q("#acct"), mnb: q("#mnb"), sw: Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("#app .card")].map((e) => Math.round(e.getBoundingClientRect().right - innerWidth))) }; });
    for (const [a, b] of [["crumb", "sj"], ["mnb", "sj"], ["sj", "thm"], ["thm", "acct"]]) assert(!overlap(r[a], r[b]), `${w}px: «${a}» налезает на «${b}»`);
    assert(r.sw <= 1, `${w}px: содержимое шире экрана на ${r.sw}px (обрезано справа)`);
  }
  await S.setViewportSize({ width: 375, height: 812 });
}, S);

await step("7а. Русский: пробный ЕГЭ с телефона — два ответа в бланке, сдача, результат", async () => {
  await S.goto(BASE + "/#/mock", { waitUntil: "load" }); await S.reload({ waitUntil: "load" }); await sleep(1000); await closeDialogs(S);
  await S.locator('.brand .sj button[aria-label*="Рус"], .brand .sj button:has-text("Аа"), .brand .sj button:has-text("Русский")').first().click();
  await S.waitForFunction(() => !document.querySelector(".sj-fx"), null, { timeout: 5000 }).catch(() => {}); await sleep(600);
  assert((await S.evaluate(() => document.documentElement.dataset.subj)) === "rus", "предмет не переключился на русский");
  await S.locator(".mk-hero").waitFor({ timeout: 8000 }).catch(() => { throw new Error("нет экрана пробника"); });
  assert(/по русскому/i.test(await S.locator(".mk-hero").innerText()), "пробник не по русскому");
  await S.locator(".mk-hero .mk-b1").click(); await S.locator(".mk-cover").waitFor({ timeout: 10000 });
  assert(/РУССКОМУ ЯЗЫКУ/.test(await S.locator(".mk-cover").innerText()), "обложка не по русскому");
  await S.getByRole("button", { name: "Начать экзамен" }).click(); await sleep(800);
  assert((await S.locator(".mk-task").count()) === 27, "в КИМ не 27 заданий"); assert((await S.locator(".mk-src").count()) >= 2, "нет общих исходных текстов");
  await S.locator(".mk-p-b1").click(); await sleep(400);
  await S.locator("#mk-b1-4-0").click(); await S.keyboard.type("звонит", { delay: 30 });
  await S.locator("#mk-b1-5-0").click(); await S.keyboard.type("12", { delay: 30 }); await sleep(1600);
  assert((await S.locator("#mk-b1-4-0").inputValue()) === "З", "буквы не вводятся в клеточки");
  const w = await S.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(w <= 1, `бланк шире экрана на ${w}px`);
  await S.locator(".mk-fin").click(); await sleep(550); await S.locator(".mk-fin").click(); // второе нажатие — не раньше 400 мс (защита от двойного касания)
  await S.locator(".mk-score").waitFor({ timeout: 10000 }).catch(() => { throw new Error("нет результата после сдачи"); });
  const txt = await S.locator(".mk-res").innerText();
  assert(/тестовый балл/.test(txt) && /из 50/.test(txt), "нет первичного балла из 50"); assert(/ЗВОНИТ/.test(txt) && /Твой ответ: 12|Твой ответ:\s*12/.test(txt), "в результате нет моих ответов");
  assert((await S.locator(".mk-grid a").count()) === 27, "нет таблицы по 27 номерам");
}, S);

const FC_SHOTS = process.env.FC_SHOTS || ""; // папка для снимков пробного ОГЭ и «Прогноза балла» (375 и 1280)
async function fcShot(page, name) { if (!FC_SHOTS) return; try { fs.mkdirSync(FC_SHOTS, { recursive: true }); await page.screenshot({ path: path.join(FC_SHOTS, name + ".png"), fullPage: false }); } catch (e) {} }
await step("7б. Русский: пробный ОГЭ с телефона — изложение по аудио, бланк № 1, сдача, отметка и слабые номера", async () => {
  await S.goto(BASE + "/#/mock", { waitUntil: "load" }); await S.reload({ waitUntil: "load" }); await sleep(1000); await closeDialogs(S);
  assert((await S.evaluate(() => document.documentElement.dataset.subj)) === "rus", "предмет — не русский");
  await S.locator(".mk-exsw button", { hasText: "ОГЭ" }).click(); await sleep(400);
  assert(/Пробный ОГЭ по русскому/.test(await S.locator(".mk-hero").innerText()), "переключатель не открыл ОГЭ");
  await S.locator(".mk-hero .mk-b1").click(); await S.locator(".mk-cover").waitFor({ timeout: 10000 });
  assert(/Основной государственный экзамен/.test(await S.locator(".mk-cover").innerText()), "обложка не ОГЭ");
  await S.getByRole("button", { name: "Начать экзамен" }).click(); await sleep(800);
  assert((await S.locator(".mk-task").count()) === 13, "в КИМ не 13 заданий");
  assert(await S.locator(".mk-aud").isVisible(), "нет «аудиозаписи» изложения");
  assert((await S.locator(".mk-ltxt").count()) === 0, "текст изложения виден сразу — а он должен звучать");
  const heads = await S.locator(".mk-srch").allInnerTexts(); assert(heads.some((h) => /задания 10–12/.test(h)), "№10–12 — не по одному тексту: " + heads.join(" | "));
  assert(/по тексту, приведённому выше/.test(await S.locator("#mkT13").evaluate((e) => e.previousElementSibling.innerText)), "сочинение не по тексту №10–12");
  await fcShot(S, "oge-kim-375");
  await S.locator(".mk-p-b1").click(); await sleep(300);
  await S.locator("#mk-b1-2-0").click(); await S.keyboard.type("24", { delay: 30 });
  assert(await S.locator("#mk-b1-1-0").isDisabled(), "поле 1 (изложение) активно в бланке № 1");
  await S.locator(".mk-p-b2").click(); await sleep(300);
  await S.locator("#mkB20").fill("1) " + "Настоящая дружба проверяется бедой и временем. ".repeat(12)); await sleep(1500);
  assert(/\d+ слов/.test(await S.locator("#mkWc0").innerText()), "нет счётчика слов изложения");
  const w = await S.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(w <= 1, `бланк № 2 шире экрана на ${w}px`);
  await S.locator(".mk-fin").click(); await sleep(550); await S.locator(".mk-fin").click(); // второе нажатие — не раньше 400 мс (защита от двойного касания)
  await S.locator(".mk-score").waitFor({ timeout: 10000 }).catch(() => { throw new Error("нет результата после сдачи"); });
  const txt = await S.locator(".mk-res").innerText();
  assert(/отметка/.test(txt) && /из 37/.test(txt), "нет отметки и первичного балла из 37"); assert((await S.locator(".mk-grid a").count()) === 13, "нет таблицы по 13 номерам");
  assert(await S.locator(".mk-weak .mk-wi").first().isVisible(), "нет «Над чем поработать»");
  await S.evaluate(() => window.mkJump(1)); await sleep(400);
  await S.locator('#mkR1 input[name="mkc1ИК1"]').first().check(); await sleep(900);
  assert(/Изложение · ИК\s*2 из 6/.test(await S.locator(".mk-score").innerText()), "самопроверка ИК1 не учлась");
  await S.evaluate(() => scrollTo(0, 0)); await sleep(200); await fcShot(S, "oge-result-375");
}, S);

await step("8. Переключение на русский: анимация «алфавит» и новая тема", async () => {
  await T.goto(BASE + "/#/dash", { waitUntil: "load" }); await sleep(1000); await closeDialogs(T);
  await T.locator('.brand .sj button[aria-label*="Рус"], .brand .sj button:has-text("Аа"), .brand .sj button:has-text("Русский")').first().click();
  await sleep(250); assert((await T.locator(".sj-fx").count()) === 1, "не появилась анимация перехода");
  await T.waitForFunction(() => !document.querySelector(".sj-fx"), null, { timeout: 5000 }).catch(() => { throw new Error("анимация не убралась с экрана за 5 с"); });
  assert((await T.evaluate(() => document.documentElement.dataset.subj)) === "rus", "предмет не переключился");
  const bg = await T.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim().toUpperCase());
  assert(bg === "#F7F1E6", "фон русского не «словарный»: " + bg);
  await T.reload({ waitUntil: "load" }); await sleep(800);
  assert((await T.evaluate(() => document.documentElement.dataset.subj)) === "rus", "после перезагрузки предмет сбросился");
}, T);

await step("9. Русский: справочник ЕГЭ, 27 номеров, №22 — средства выразительности", async () => {
  await T.goto(BASE + "/#/ege", { waitUntil: "load" }); await sleep(1500); await closeDialogs(T);
  const n = await T.locator(".rs-t").count(); assert(n >= 27, `номеров на странице ${n}, а должно быть 27`);
  const t22 = await T.locator(".rs-t").nth(21).innerText(); assert(/выразительн/i.test(t22), "№22 не «Средства выразительности»: " + t22.slice(0, 60));
  await T.locator(".rs-t").nth(21).click(); await sleep(900);
  const th = await T.evaluate(() => document.querySelector("#app").innerText);
  assert(/пять цифр|5 позиц/i.test(th), "в теории №22 нет нового формата (5 позиций)");
}, T);

await step("10. Русский: уроки 11 класса открываются", async () => {
  await T.goto(BASE + "/#/mat", { waitUntil: "load" }); await sleep(1800); await closeDialogs(T);
  const g = T.locator(".rs-grade button").filter({ hasText: "11" }).first();
  assert(await g.isVisible().catch(() => false), "нет кнопки 11 класса в «Материалах»"); await g.click(); await sleep(700);
  const rows = T.locator(".rs-lr"); const cnt = await rows.count(); assert(cnt >= 20, "уроков 11 класса на экране: " + cnt);
  await rows.first().click(); await sleep(900);
  const txt = await T.evaluate(() => document.querySelector("#app").innerText); assert(txt.length > 800, "урок открылся пустым");
}, T);

await step("11. Тёмная тема в русском", async () => {
  await T.click("#thm"); await sleep(500);
  const r = await T.evaluate(() => ({ th: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }));
  assert(r.th === "dark", "тема не переключилась");
  await T.click("#thm"); await sleep(300);
}, T);

await step("12. Обратно в математику: цифры и прежняя тема", async () => {
  await T.locator('.brand .sj button[aria-label*="Мат"], .brand .sj button:has-text("Σ"), .brand .sj button:has-text("∑")').first().click();
  await sleep(250); assert((await T.locator(".sj-fx .lt.m").count()) === 1, "нет анимации цифр");
  await T.waitForFunction(() => !document.querySelector(".sj-fx"), null, { timeout: 5000 });
  assert((await T.evaluate(() => document.documentElement.dataset.subj)) === "math", "предмет не вернулся в математику");
}, T);

await step("12а. Информатика: переход «терминал», справочник 27 номеров, задача решается", async () => {
  await T.goto(BASE + "/#/ege", { waitUntil: "load" }); await sleep(800); await closeDialogs(T);
  await T.locator('.brand .sj button[title="Информатика"]').first().click();
  await sleep(300); assert((await T.locator(".sj-fx.sj-term").count()) === 1, "нет анимации «терминал»");
  await T.waitForFunction(() => !document.querySelector(".sj-fx"), null, { timeout: 8000 });
  assert((await T.evaluate(() => document.documentElement.dataset.subj)) === "inf", "предмет не переключился на информатику");
  await T.waitForFunction(() => document.querySelectorAll(".if-t").length >= 27, null, { timeout: 8000 }).catch(() => { throw new Error("в справочнике информатики нет 27 номеров"); });
  // v138: задания номера — отдельная часть /js/inf/ege/NN.js, грузится по требованию (window.infTasks)
  const pick = await T.evaluate(async () => { const a = await window.infTasks("ege", 2); return a.length ? { n: 2, a: a[0].answer, id: a[0].id } : null; });
  assert(pick, "в тренажёре информатики нет задач");
  await T.evaluate((n) => window.infOpen(n), pick.n); await sleep(500);
  // v133: у №1 — рисунок графа (inline SVG из данных задания)
  await T.evaluate(() => window.infOpen(1)); await sleep(400);
  const g1 = await T.evaluate(() => { const c = document.querySelector(".if-task"), s = c && c.querySelector(".if-fig svg"); return s ? { t: (s.querySelector("title") || {}).textContent || "", v: s.querySelectorAll("circle").length, w: s.getBoundingClientRect().width } : null; });
  assert(g1 && g1.v >= 6 && g1.w > 100, "у информатики №1 нет рисунка графа: " + JSON.stringify(g1));
  assert(/граф/i.test(g1.t), "у рисунка №1 нет <title>");
  await T.evaluate((n) => window.infOpen(n), pick.n); await sleep(400);
  await T.fill("#ia-" + pick.id, pick.a); await T.locator(".if-task").first().getByRole("button", { name: "Проверить" }).click(); await sleep(300);
  assert((await T.locator(".if-task.ok").count()) >= 1, "верный ответ не засчитан");
  // v138: банк — задания номера подгружаются отдельной частью и показываются по 20, «Показать ещё» добавляет следующие
  await T.evaluate(() => { window.infBankN(5, "ege"); window.navGo("bank"); });
  await T.waitForFunction(() => document.querySelectorAll(".if-task").length === 20, null, { timeout: 10000 }).catch(() => { throw new Error("в банке №5 не 20 задач на экране"); });
  assert((await T.locator(".if-ref").count()) >= 1, "у задач банка нет строки об источнике формата");
  await T.locator(".if-more button").first().click();
  await T.waitForFunction(() => document.querySelectorAll(".if-task").length === 40, null, { timeout: 5000 }).catch(() => { throw new Error("«Показать ещё» не добавило задачи"); });
  await T.locator('.brand .sj button[title="Математика"]').first().click(); await T.waitForFunction(() => !document.querySelector(".sj-fx"), null, { timeout: 15000 });
  assert((await T.evaluate(() => document.documentElement.dataset.subj)) === "math", "не вернулись в математику");
}, T);

await step("12а2. Информатика ОГЭ: справочник 16 номеров, задача решается, колода карточек открывается", async () => {
  await T.goto(BASE + "/#/oge", { waitUntil: "load" }); await sleep(800); await closeDialogs(T);
  await T.evaluate(() => window.subjSet("inf", { quiet: true })); await sleep(400);
  assert((await T.evaluate(() => document.documentElement.dataset.subj)) === "inf", "предмет не переключился на информатику");
  await T.waitForFunction(() => document.querySelectorAll(".if-t").length === 16, null, { timeout: 8000 }).catch(() => { throw new Error("в справочнике ОГЭ нет 16 номеров"); });
  assert(/ОГЭ по информатике/.test(await T.locator(".if-hero h2").first().innerText()), "заголовок не «ОГЭ по информатике»");
  const pick = await T.evaluate(async () => { const t = (await window.infTasks("oge", 3))[0]; return { id: t.id, a: t.answer }; });
  await T.evaluate(() => window.infOpen(3, "oge")); await sleep(500);
  assert((await T.locator(".if-sec").count()) >= 2, "у №3 ОГЭ нет справочника");
  await T.fill("#ia-" + pick.id, pick.a); await T.locator(".if-task").first().getByRole("button", { name: "Проверить" }).click(); await sleep(300);
  assert((await T.locator(".if-task.ok").count()) >= 1, "верный ответ ОГЭ не засчитан");
  await T.evaluate(() => window.navGo("cards")); await T.waitForFunction(() => document.querySelectorAll(".if-deck").length >= 8, null, { timeout: 8000 }).catch(() => { throw new Error("нет 8 колод карточек"); });
  await T.locator(".if-deck").first().getByRole("button", { name: "Учить" }).click(); await sleep(400);
  assert(await T.locator("#ifCard").isVisible(), "карточка не открылась");
  await T.locator("#ifCard").click(); await sleep(300);
  assert(await T.evaluate(() => document.getElementById("ifCard").classList.contains("flip")), "карточка не перевернулась");
  await T.getByRole("button", { name: "✓ Знаю" }).click(); await sleep(200);
  assert(/карточка 2\//.test(await T.locator(".if-stats").first().innerText()), "счётчик карточек не сдвинулся");
  await T.evaluate(() => { window.infDeckBack(); window.subjSet("math", { quiet: true }); }); await sleep(300);
  assert((await T.evaluate(() => document.documentElement.dataset.subj)) === "math", "не вернулись в математику");
}, T);

// v139: задания с файлами «как на экзамене»: в банке у №24 — блок «Скачать 24.txt», файл скачивается по ссылке (имя и размер как
// в подписи), ответ, посчитанный по скачанному файлу, принимается. INF_FILES_SHOTS=<папка> — снимки на 1280 и 375 px
await step("12а4. Информатика: задание с файлом — скачать файл из банка, решить по нему, ответ засчитан", async () => {
  const SH = process.env.INF_FILES_SHOTS || ""; if (SH) fs.mkdirSync(SH, { recursive: true });
  await T.goto(BASE + "/#/bank", { waitUntil: "load" }); await sleep(600); await closeDialogs(T);
  await T.evaluate(() => { window.subjSet("inf", { quiet: true }); localStorage.setItem("inf_ex", JSON.stringify("ege")); window.infBankN(24, "ege"); window.navGo("bank"); }); await sleep(500);
  await T.waitForFunction(() => document.querySelector(".if-task .if-file"), null, { timeout: 10000 }).catch(() => { throw new Error("в банке №24 нет блока файла"); });
  const legacy = await T.evaluate(async () => (await window.infTasks("ege", 24)).filter((t) => !t.files).length); assert(legacy === 0, "в банке остались мини-задания без файла: " + legacy);
  const card = T.locator(".if-task").first(), link = card.locator(".if-file").first();
  const meta = await link.evaluate((a) => ({ name: a.dataset.name, size: +a.dataset.size, label: a.innerText, href: a.getAttribute("href"), id: (a.closest(".if-task").querySelector("input[id^='ia-']") || {}).id }));
  assert(meta.name === "24.txt" && /\/api\/inf\/file\/IE24-\d{4}\/24\.txt$/.test(meta.href) && /24\.txt[\s\S]*КБ[\s\S]*Скачать/.test(meta.label), "подпись файла: " + JSON.stringify(meta));
  if (SH) { await card.scrollIntoViewIfNeeded(); await card.screenshot({ path: path.join(SH, "bank-24-1280.png") }); await T.screenshot({ path: path.join(SH, "bank-1280.png") }); }
  const [dl] = await Promise.all([T.waitForEvent("download", { timeout: 15000 }), link.click()]);
  assert(dl.suggestedFilename() === "24.txt", "имя скачанного файла: " + dl.suggestedFilename());
  const fp = path.join(DATA, "dl-24.txt"); await dl.saveAs(fp); const s = fs.readFileSync(fp, "utf8");
  assert(s.length === meta.size && s.length > 900000, `размер файла ${s.length}, в подписи ${meta.size}`);
  // задача «без двух одинаковых соседних символов» — решаем по скачанному файлу (первое задание №24 — такой подтип)
  const text = await card.locator(".if-q").innerText(); assert(/нет двух одинаковых символов, стоящих рядом/.test(text), "первое задание №24 — не тот подтип: " + text.slice(0, 120));
  let best = 1, cur = 1; for (let i = 1; i < s.length; i++) { cur = s[i] === s[i - 1] ? 1 : cur + 1; if (cur > best) best = cur; }
  await T.fill("#" + meta.id, String(best)); await card.getByRole("button", { name: "Проверить" }).click(); await sleep(300);
  assert((await T.locator(".if-task.ok").count()) >= 1, "ответ, посчитанный по файлу, не засчитан");
  // №27 — один файл 27.txt (формат 2027); телефон: блок файлов помещается в экран
  await T.evaluate(() => window.infBankN(27, "ege")); await T.waitForFunction(() => document.querySelectorAll(".if-task")[0] && document.querySelectorAll(".if-task")[0].querySelectorAll(".if-file").length === 1, null, { timeout: 10000 }).catch(() => { throw new Error("у №27 не два файла"); });
  const names = await T.locator(".if-task").first().locator(".if-file b").allInnerTexts(); assert(names.join(",") === "27.txt", "файлы №27: " + names); // v152.3: КЕГЭ-2027 — один файл
  const caps = await T.locator(".if-task").first().locator(".if-fs").allInnerTexts(); assert(caps.length === 1 && !/файл [АБ]/.test(caps[0]), "подписи №27: " + caps);
  // v141: №18 — рядом с 18.ods копия 18.xlsx для Excel (скачивается, это zip-пакет Excel); в разборе — формулы электронной таблицы
  await T.evaluate(() => window.infBankN(18, "ege")); await T.waitForFunction(() => document.querySelector(".if-task .if-file.if-alt"), null, { timeout: 10000 }).catch(() => { throw new Error("у №18 нет копии .xlsx"); });
  const n18 = await T.locator(".if-task").first().locator(".if-file b").allInnerTexts(); assert(n18.join(",") === "18.ods,18.xlsx", "файлы №18: " + n18);
  const x18 = await T.locator(".if-task").first().locator(".if-file.if-alt").getAttribute("href");
  const xr = await T.evaluate(async (u) => { const r = await fetch(u); const b = new Uint8Array(await r.arrayBuffer()); return { s: r.status, ct: r.headers.get("content-type"), pk: b[0] === 0x50 && b[1] === 0x4b }; }, x18);
  assert(xr.s === 200 && /spreadsheetml/.test(xr.ct) && xr.pk, "18.xlsx: " + JSON.stringify(xr));
  const sol18 = await T.evaluate(async () => (await window.infTasks("ege", 18))[0].solution); assert(/=МАКС\([A-Z]+\d+;[A-Z]+\d+\)\+[A-Z]+\d+/.test(sol18) && !/исходное/.test(sol18), "разбор №18 без формулы электронной таблицы");
  if (SH) { const c27 = T.locator(".if-task").first(); await c27.scrollIntoViewIfNeeded(); await c27.screenshot({ path: path.join(SH, "bank-27-1280.png") }); }
  const P = await newUser(PHONE); await P.goto(BASE + "/login.html"); const cookies = await T.context().cookies(); await P.context().addCookies(cookies);
  await P.goto(BASE + "/#/bank", { waitUntil: "load" }); await sleep(600); await closeDialogs(P);
  await P.evaluate(() => { window.subjSet("inf", { quiet: true }); localStorage.setItem("inf_ex", JSON.stringify("ege")); window.infBankN(27, "ege"); window.navGo("bank"); });
  await P.waitForFunction(() => document.querySelector(".if-task .if-file"), null, { timeout: 10000 });
  const fit = await P.evaluate(() => { const b = document.querySelector(".if-task .if-files").getBoundingClientRect(); return { r: b.right, w: innerWidth, sw: document.documentElement.scrollWidth }; });
  assert(fit.r <= fit.w && fit.sw <= fit.w + 1, "на телефоне блок файлов не помещается: " + JSON.stringify(fit));
  // v141: кнопка «Нашли ошибку?» на телефоне: под содержимым отступ на её высоту, при прокрутке вниз прячется, вверх — появляется
  const pad = await P.evaluate(() => { const f = document.querySelector(".fbk-fab"); return { gap: parseFloat(getComputedStyle(document.querySelector("main"), "::after").height), h: f ? f.getBoundingClientRect().height : 0 }; });
  assert(pad.h > 0 && pad.gap >= pad.h, "отступ под кнопкой обратной связи: " + JSON.stringify(pad));
  await P.evaluate(() => window.scrollTo(0, 0)); await sleep(150); await P.evaluate(() => window.scrollBy(0, 600)); await sleep(400);
  const hid = await P.evaluate(() => document.querySelector(".fbk-fab").classList.contains("fbk-hide") || innerHeight + scrollY >= document.documentElement.scrollHeight - 8);
  await P.evaluate(() => window.scrollBy(0, -300)); await sleep(400);
  const back = await P.evaluate(() => !document.querySelector(".fbk-fab").classList.contains("fbk-hide"));
  assert(hid && back, `кнопка обратной связи: прячется при прокрутке вниз ${hid}, возвращается ${back}`);
  if (SH) { const c = P.locator(".if-task").first(); await c.scrollIntoViewIfNeeded(); await c.screenshot({ path: path.join(SH, "bank-27-375.png") }); await P.evaluate(() => document.querySelector(".if-task .if-files").scrollIntoView({ block: "center" })); await P.screenshot({ path: path.join(SH, "bank-375.png") }); }
  await P.context().close();
  await T.evaluate(() => window.subjSet("math", { quiet: true })); await sleep(300);
}, T);

// v133: «Решение с ИИ» по информатике (mock) и ДЗ по информатике с таблицами, кодом и рисунком. INF_SHOTS=<папка> — снимки на 375 и 1280 px
await step("12а3. Информатика: решение с ИИ (разбор, код, ответ, вопрос), ДЗ КЕГЭ с таблицей и рисунком", async () => {
  const SH = process.env.INF_SHOTS || ""; if (SH) fs.mkdirSync(SH, { recursive: true });
  const U = await newUser(PHONE);
  try {
    await U.goto(BASE + "/login.html", { waitUntil: "load" });
    const r = await U.api("POST", "/api/auth/register", { email: `infai${stamp}@e2e.ru`, password: "Test-pass-12345", consent: true, role: "student", firstName: "Вера", lastName: "Кодова" });
    assert(r.status === 200, "регистрация: " + r.status);
    assert((await U.api("POST", "/api/billing/checkout", { plan: "mmonth" })).status === 200, "не включился «Максимум» (демо-оплата)");
    await U.goto(BASE + "/#/ai", { waitUntil: "load" }); await sleep(1000); await closeDialogs(U);
    await U.evaluate(() => window.subjSet("inf", { quiet: true })); await sleep(500);
    await U.waitForSelector("#infAiIn", { timeout: 8000 }).catch(() => { throw new Error("в информатике нет поля «Решение с ИИ»"); });
    assert(!/скоро|в работе/i.test(await U.locator(".if-ai").innerText()), "вместо раздела — заглушка «скоро»");
    await U.locator(".if-ai-ex button").first().click(); await sleep(200);
    assert((await U.locator("#infAiIn").inputValue()).length > 20, "пример не подставился");
    await U.getByRole("button", { name: /Разобрать задание/ }).click();
    await U.waitForSelector("#infAiRes .if-ai-ans", { timeout: 10000 }).catch(() => { throw new Error("нет разбора от ИИ"); });
    const res = await U.evaluate(() => { const R = document.getElementById("infAiRes"); return { chip: R.querySelector(".if-chip")?.textContent || "", ans: R.querySelector(".if-ai-ans b")?.textContent || "", code: R.querySelectorAll(".if-ai-sol .if-code pre .tk-b").length, table: R.querySelectorAll(".if-ai-sol table td").length, raw: /```|\|---/.test(R.innerText), w: document.documentElement.scrollWidth }; });
    assert(/КЕГЭ · №14/.test(res.chip), "номер задания не показан: " + res.chip);
    assert(res.ans === "4", "ответ не отдельной строкой: " + res.ans);
    assert(res.code >= 1 && res.table >= 6 && !res.raw, "markdown/код не отрисованы: " + JSON.stringify(res));
    assert(res.w <= 376, "страница шире экрана телефона: " + res.w);
    assert((await U.locator(".if-ai-hi").count()) === 1, "разбор не попал в историю");
    await U.fill("#infAiQ", "Зачем [2:] после bin?"); await U.getByRole("button", { name: "Спросить" }).click();
    await U.waitForSelector(".if-ai-qa .bot .if-code", { timeout: 8000 }).catch(() => { throw new Error("нет ответа на вопрос"); });
    const me = await U.api("GET", "/api/me"); assert(me.body.usage.solve === 1, "решение не списалось из лимита: " + JSON.stringify(me.body.usage));
    if (SH) { await U.evaluate(() => scrollTo(0, 0)); await U.screenshot({ path: path.join(SH, "inf-ai-375.png"), fullPage: true });
      await U.setViewportSize({ width: 1280, height: 900 }); await sleep(400); await U.screenshot({ path: path.join(SH, "inf-ai-1280.png"), fullPage: true }); await U.setViewportSize({ width: 375, height: 812 }); }
    if (U.errs.length) throw new Error("ошибки в консоли: " + U.errs.slice(0, 3).join(" | "));
  } finally { await U.context().close(); }
  // ДЗ КЕГЭ: таблица в условии — таблицей, рисунок графа — SVG, код в решении — блоком (ученик и репетитор)
  // v137: ДЗ по информатике — только ученику, записанному на информатику
  const lk = ((await T.api("GET", "/api/link")).body.links || []).find((l) => l.other.id === S.id); assert(lk, "нет связи с учеником");
  assert((await T.api("POST", "/api/link/subjects", { id: lk.id, subjs: ["math", "inf"] })).status === 200, "не записали ученика на информатику");
  const hw = await T.api("POST", "/api/hw", { student_id: S.id, exam: "iege", ids: ["IE01-0001", "IE02-0001"], answers: "always" });
  assert(hw.status === 200 && hw.body.id, "ДЗ по информатике не создалось: " + hw.status + " " + JSON.stringify(hw.body).slice(0, 160));
  await S.goto(BASE + "/#/hw/" + hw.body.id, { waitUntil: "load" }); await sleep(1200); await closeDialogs(S);
  await S.evaluate((id) => window.hwOpen && window.hwOpen(id), hw.body.id);
  await S.waitForSelector(".hw-it .hw-if .if-md", { timeout: 8000 }).catch(() => { throw new Error("условие ДЗ по информатике не через markdown"); });
  const sv = await S.evaluate(() => { const it = document.querySelectorAll(".hw-it"); return { n: it.length, tables: document.querySelectorAll(".hw-it .gxt.hw-if table").length, fig: document.querySelectorAll(".hw-it .if-fig svg").length, raw: [...document.querySelectorAll(".hw-it .gxt")].some((x) => /\|\s*-{3}/.test(x.innerText)), w: document.documentElement.scrollWidth }; });
  assert(sv.n === 2 && sv.tables >= 1 && sv.fig >= 1 && !sv.raw, "ДЗ ученика: " + JSON.stringify(sv));
  assert(sv.w <= 376, "ДЗ по информатике шире экрана телефона: " + sv.w);
  if (SH) await S.screenshot({ path: path.join(SH, "inf-hw-student-375.png"), fullPage: true });
  await T.goto(BASE + "/#/hw/" + hw.body.id, { waitUntil: "load" }); await sleep(1000); await closeDialogs(T);
  await T.evaluate((id) => window.hwOpen && window.hwOpen(id), hw.body.id);
  await T.waitForSelector(".hw-it .hw-if .if-md", { timeout: 8000 }).catch(() => { throw new Error("у репетитора условие ДЗ не через markdown"); });
  await T.evaluate(() => document.querySelectorAll(".hw-it details").forEach((d) => (d.open = true))); await sleep(200);
  const tv = await T.evaluate(() => ({ tables: document.querySelectorAll(".hw-it .gxt.hw-if table").length, fig: document.querySelectorAll(".hw-it .if-fig svg").length, code: document.querySelectorAll(".hw-it .gxs.hw-if .if-code").length }));
  assert(tv.tables >= 1 && tv.fig >= 1 && tv.code >= 1, "ДЗ у репетитора: " + JSON.stringify(tv));
  if (SH) await T.screenshot({ path: path.join(SH, "inf-hw-tutor-1280.png"), fullPage: true });
}, T);

await step("12б. Главная для гостей: блок «Три предмета» переключается", async () => {
  await G.goto(BASE + "/welcome.html", { waitUntil: "load" }); await sleep(500);
  await G.evaluate(() => document.getElementById("subjects").scrollIntoView()); await sleep(600);
  await G.locator('.uv-b[data-s="rus"]').click(); await sleep(1800);
  assert(await G.evaluate(() => !document.querySelector('.uv-w[data-w="rus"]').classList.contains("off")), "демо не переключилось на русский");
  const w = await G.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(w <= 1, `главная шире экрана на ${w}px`);
}, G);

await step("12в. «Что нового»: пункт в меню, история выпусков, кнопка ведёт в раздел", async () => {
  await T.goto(BASE + "/#/dash", { waitUntil: "load" }); await sleep(600); await closeDialogs(T);
  await T.evaluate(() => { localStorage.setItem("wn_seen", "0"); }); await T.reload({ waitUntil: "load" }); await sleep(900); await closeDialogs(T);
  assert((await T.evaluate(() => window.wnUnread())) > 0, "нет непрочитанных обновлений");
  await T.evaluate(() => window.navMenu(1)); await sleep(500);
  assert(await T.locator(".mn-wn").isVisible(), "в меню нет пункта «Что нового»");
  // метки «новое» — только если в двух последних выпусках есть пункты с разделами (tabs); у выпуска из одних исправлений их нет
  const wantNew = await T.evaluate(() => (typeof TABS !== "undefined" ? TABS.map((t) => t[0]) : []).concat(["tpage"]).some((k) => window.wnTabNew(k)));
  if (wantNew) assert((await T.locator(".mn-new").count()) > 0, "в меню нет меток «новое»");
  await T.locator(".mn-wn").click(); await sleep(700);
  assert((await T.locator(".wn-rel").count()) >= 4, "в истории меньше 4 выпусков");
  await T.locator(".wn-ok").click(); await sleep(400);
  assert((await T.evaluate(() => window.wnUnread())) === 0, "после «Понятно» остались непрочитанные");
}, T);

await step("13. Страница тарифов открывается (репетитор, телефон)", async () => {
  await T.setViewportSize({ width: 375, height: 812 });
  await T.goto(BASE + "/billing.html", { waitUntil: "load" }); await sleep(1000);
  const t = await T.evaluate(() => document.body.innerText); assert(/₽/.test(t), "нет цен на странице тарифов");
  const w = await T.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(w <= 1, `тарифы шире экрана на ${w}px`);
  await T.setViewportSize({ width: 1280, height: 860 });
}, T);

await step("14. Отчёт для родителей: репетитор создаёт ссылку, родитель открывает её с телефона без входа", async () => {
  const d = (k) => new Date(Date.now() + 3 * 3600e3 + k * 864e5).toISOString().slice(0, 10);
  const J = { students: [{ id: "e2e1", name: "Петя Учеников", rate: 2000, note: "папа +7 900 000-00-00", grade: "11" }], topics: [{ id: "t1", title: "Логарифмы" }, { id: "t2", title: "Производная" }, { id: "t3", title: "Теория вероятностей" }],
    lessons: [-25, -18, -15, -11, -8, -4, -1].map((k, i) => ({ id: "l" + i, sid: "e2e1", date: d(k), price: 2000, topics: [["t1"], ["t2"], ["t3"], ["t1", "t2"], [], ["t3"], ["t2"]][i] })),
    payments: [{ id: "p1", sid: "e2e1", date: d(-10), amount: 8000 }], sched: [2, 9, 16].map((k, i) => ({ id: "s" + i, sid: "e2e1", date: d(k), time: "17:00" })), mp: {} };
  assert((await T.api("PUT", "/api/kv/main", { json: JSON.stringify(J) })).status === 200, "журнал не сохранился");
  const link = ((await T.api("GET", "/api/link")).body.links || [])[0]; assert(link, "нет связи с учеником");
  assert((await T.api("POST", "/api/link/journal", { id: link.id, sid: "e2e1" })).status === 200, "не привязали ученика к журналу");
  // кнопка есть и на странице ученика во вкладке «ДЗ»
  await T.goto(BASE + "/#/hw", { waitUntil: "load" }); await T.reload({ waitUntil: "load" }); await sleep(1200); await closeDialogs(T);
  // v137: журнал этого шага — математика (после ДЗ по информатике в шаге 12а3 репетитор мог остаться в информатике)
  await T.evaluate(() => window.subjSet("math", { quiet: true })); await sleep(1200);
  await T.locator(".hw-stu").first().click(); await sleep(600);
  assert(await T.locator(".pr-open").first().isVisible(), "на странице ученика в «ДЗ» нет кнопки «Отчёт для родителей»");
  // карточка ученика в журнале → панель → «Создать ссылку»
  await T.goto(BASE + "/#/students/e2e1", { waitUntil: "load" }); await T.reload({ waitUntil: "load" }); await sleep(1200); await closeDialogs(T);
  await T.locator(".pr-open").first().click();
  await T.locator("#prmIssue").waitFor({ timeout: 8000 }); await T.locator("#prmCm").fill("За месяц разобрали логарифмы и производную. Дальше — вероятность и №13.");
  await T.locator("#prmIssue").click();
  await T.locator("#prmUrl").waitFor({ timeout: 8000 }); const url = await T.locator("#prmUrl").inputValue();
  assert(/\/r\/[A-Za-z0-9_-]{22}$/.test(url), "странная ссылка: " + url);
  await T.locator("#prmFrame").waitFor({ timeout: 8000 }); await sleep(1500);
  const fr = T.frameLocator("#prmFrame"); assert(/Петя/.test(await fr.locator("h1").innerText()), "в предпросмотре нет имени");
  await shot(T, "parent-panel"); await T.locator(".prm-x").click();
  // родитель: чистый браузер без входа, телефон 375px, светлая и тёмная тема; затем компьютер 1280px
  for (const [vp, scheme] of [[PHONE, "light"], [PHONE, "dark"], [DESK, "light"], [DESK, "dark"]]) {
    const ctx = await browser.newContext({ ...vp, colorScheme: scheme, locale: "ru-RU", timezoneId: "Europe/Moscow" }); const pg = await ctx.newPage(); const errs = [];
    pg.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); pg.on("pageerror", (e) => errs.push(e.message));
    const resp = await pg.goto(url, { waitUntil: "load" }); await sleep(700);
    assert(resp.status() === 200, "ссылка не открылась: " + resp.status());
    const r = await pg.evaluate(() => ({ h1: document.querySelector("h1")?.innerText || "", txt: document.body.innerText, html: document.documentElement.outerHTML, over: document.documentElement.scrollWidth - innerWidth, font: getComputedStyle(document.querySelector("h1")).fontFamily, bg: getComputedStyle(document.body).backgroundColor }));
    assert(r.h1 === "Петя", "имя ученика: " + r.h1);
    for (const bad of ["Учеников", "@e2e.ru", "+7 900", "8000", "8 000", "₽"]) assert(!r.html.includes(bad), "на странице для родителей лишнее: " + bad);
    assert(/Домашние задания/.test(r.txt) && /Занятия/.test(r.txt) && /Логарифмы/.test(r.txt) && /разобрали логарифмы/.test(r.txt), "в отчёте не хватает разделов");
    assert(r.over <= 1, `${vp.viewport.width}px: страница шире экрана на ${r.over}px`);
    assert(/Unbounded/.test(r.font), "шрифт заголовка не подгрузился: " + r.font);
    assert(!errs.length, "ошибки в консоли (CSP?): " + errs.slice(0, 2).join(" | "));
    await pg.screenshot({ path: path.join(OUT, `parent-${vp.viewport.width}-${scheme}.png`), fullPage: true });
    if (vp === PHONE && scheme === "light") { await pg.goto(url + "?p=all", { waitUntil: "load" }); assert(/Весь период/.test(await pg.locator('[aria-current="page"]').innerText()), "переключатель периода не сработал"); }
    await ctx.close();
  }
  // отзыв: ссылка перестаёт открываться
  const id = ((await T.api("GET", "/api/parent?sid=e2e1")).body.report || {}).id; assert(id, "нет отчёта");
  assert((await T.api("POST", `/api/parent/${id}/revoke`)).status === 200, "не отозвали");
  const ctx = await browser.newContext(PHONE); const pg = await ctx.newPage(); const resp = await pg.goto(url); assert(resp.status() === 404, "отозванная ссылка открывается: " + resp.status()); await ctx.close();
}, T);

await step("14б. Сочинение: ученик отправляет с телефона, репетитор видит и ставит баллы", async () => {
  await S.goto(BASE + "/#/ege", { waitUntil: "load" }); await sleep(800); await closeDialogs(S);
  await S.evaluate(() => window.subjSet("rus", { quiet: true })); await sleep(900);
  await S.evaluate(() => { window.navGo("ege"); window.rsOpen("rege", 27); }); await sleep(1200);
  const body = S.locator("#esBody"); assert(await body.isVisible().catch(() => false), "на странице №27 нет поля для сочинения");
  await S.locator(".es-src summary").click(); await S.fill("#esSrc", "Исходный текст о роли книги в жизни человека. ".repeat(6));
  await body.fill("Автор размышляет о том, какую роль играет книга в жизни человека. ".repeat(14).trim()); await sleep(300);
  assert(/Слов:\s*1[0-9]{2}/.test(await S.locator("#esWc").innerText()), "не считаются слова");
  assert(await S.locator("#esWarn").isHidden(), "предупреждение о 150 словах при достаточном объёме");
  await S.locator("#esSendB").click(); await sleep(1500);
  const mine = await S.api("GET", "/api/essay"); assert(mine.body && mine.body.list.length === 1, "сочинение не отправилось: " + JSON.stringify(mine.body).slice(0, 160));
  const w = await S.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(w <= 1, `страница сочинения шире экрана на ${w}px`);
  // репетитор: вкладка «ДЗ» → «Сочинения» → открыть → баллы → сохранить
  await T.goto(BASE + "/#/hw", { waitUntil: "load" }); await T.reload({ waitUntil: "load" }); await sleep(1500); await closeDialogs(T);
  const row = T.locator(".es-list .es-row.fresh").first(); await row.waitFor({ timeout: 8000 }).catch(() => {});
  assert(/1/.test(await T.locator(".es-badge").first().innerText()), "нет счётчика «ждёт проверки»");
  await row.click(); await sleep(1200);
  assert(await T.locator(".es-read").isVisible(), "текст сочинения не открылся");
  const pts = { K1: 1, K2: 2, K3: 2, K4: 1, K5: 2, K6: 1, K7: 3, K8: 2, K9: 3, K10: 2 };
  for (const [id, v] of Object.entries(pts)) { await T.locator(`#esc-${id} .es-pts button`).nth(v).click(); await sleep(60); }
  await T.locator(`#esc-K8 .es-cm`).fill("Пропущены запятые при обращении");
  await T.locator(".es-form textarea").fill("Хорошее сочинение, подтяни пунктуацию");
  assert(/19/.test(await T.locator(".es-tot b").innerText()), "итог на экране не 19");
  await T.locator(".es-bar button.pri").click(); await sleep(1200);
  const id = mine.body.list[0].id, v = await S.api("GET", "/api/essay/" + id);
  assert(v.body.status === "checked" && v.body.total === 19 && v.body.scores.K8.c, "ученик не видит оценку: " + JSON.stringify(v.body).slice(0, 160));
  await S.evaluate((i) => window.esOpen(i), id); await sleep(1200);
  assert(/19/.test(await S.locator(".es-big b").innerText()), "у ученика на экране нет итогового балла");
}, S);

await step("14в. Страница репетитора: репетитор заполняет анкету и публикует, гость открывает /t/<адрес> с телефона", async () => {
  await T.setViewportSize({ width: 1280, height: 860 });
  await T.goto(BASE + "/#/dash", { waitUntil: "load" }); await sleep(1200); await closeDialogs(T);
  await T.evaluate(() => window.navMenu(1)); await sleep(400);
  const entry = T.locator(".mn-tp"); assert(await entry.isVisible(), "в меню нет «Моя страница репетитора»"); await entry.click();
  await T.locator("#tpSlug").waitFor({ timeout: 8000 });
  const slug = "anna-e2e-" + (stamp % 1e6);
  await T.locator("#tpSlug").fill(slug); await sleep(500);
  assert(/свободен/.test(await T.locator("#tpSlugMsg").innerText()), "адрес не проверился: " + (await T.locator("#tpSlugMsg").innerText()));
  assert((await T.locator("#tpFirst").inputValue()) === "Анна", "имя не подставилось из аккаунта");
  await T.locator("#tpHead").fill("Готовлю к ЕГЭ профиль и ОГЭ через понимание");
  await T.locator("#tpAbout").fill("Преподаю математику 7 лет.\n\nНачинаем с диагностики, дальше — план до экзамена и домашние задания с автопроверкой.");
  await T.locator('[data-sub="m_egep"]').click(); await T.locator('[data-sub="m_oge"]').click();
  for (const g of [9, 10, 11]) await T.locator(`[data-gr="${g}"]`).click();
  await T.locator("#tpExp").fill("7");
  await T.locator('[data-li="results"][data-i="0"]').fill("Ученица сдала ЕГЭ профиль на 94");
  await T.locator('[data-add="results"]').click(); await T.locator('[data-li="results"][data-i="1"]').fill("ОГЭ: 29 из 31");
  await T.locator('[data-li="formats"][data-i="0"]').fill("Индивидуально онлайн · 60 мин · 2000 ₽");
  await T.locator('[data-add="reviews"]').click(); await T.locator('[data-rv="who"][data-i="0"]').fill("Мама ученицы 11 кл."); await T.locator('[data-rv="text"][data-i="0"]').fill("Дочь перестала бояться математики. Спасибо!");
  await T.locator("#tpTg").fill("@anna_e2e");
  await T.locator(".tpm-sw").click(); // «Опубликовать» — сохраняет и публикует
  await T.locator(".tpm-st:not(.off)").waitFor({ timeout: 8000 });
  assert(/Опубликована/.test(await T.locator(".tpm-st").innerText()), "страница не опубликовалась");
  await sleep(1200); const fr = T.frameLocator("#tpFrame"); assert(/Анна/.test(await fr.locator("h1").innerText()), "в предпросмотре нет имени");
  await shot(T, "tpage-editor"); await T.locator(".tpm-x").click(); await sleep(300);
  const me = await T.api("GET", "/api/tpage"); assert(me.body.page && me.body.page.published && me.body.page.slug === slug, "на сервере страница не опубликована");
  // гость: чистый телефонный браузер без входа, светлая и тёмная тема
  for (const scheme of ["light", "dark"]) {
    const ctx = await browser.newContext({ ...PHONE, colorScheme: scheme, locale: "ru-RU", timezoneId: "Europe/Moscow" }); const pg = await ctx.newPage(); const errs = [];
    pg.on("console", (m) => { if (m.type() === "error" || /Content Security Policy/i.test(m.text())) errs.push(m.text()); }); pg.on("pageerror", (e) => errs.push(e.message));
    const resp = await pg.goto(BASE + "/t/" + slug, { waitUntil: "networkidle" }); await sleep(600);
    assert(resp.status() === 200, "страница не открылась: " + resp.status());
    assert(/default-src 'none'/.test(resp.headers()["content-security-policy"] || ""), "нет строгой CSP");
    const r = await pg.evaluate(() => ({ h1: document.querySelector("h1")?.innerText || "", txt: document.body.innerText, html: document.documentElement.outerHTML, over: document.documentElement.scrollWidth - innerWidth, font: getComputedStyle(document.querySelector("h1")).fontFamily, scripts: document.scripts.length, tg: document.querySelector('a[href^="https://t.me/"]')?.href || "" }));
    assert(r.h1 === "Анна Репетиторова", "имя на странице: " + r.h1);
    assert(/Результаты учеников/.test(r.txt) && /94/.test(r.txt) && /Форматы и цены/.test(r.txt) && /Отзывы/.test(r.txt) && /Как проходят занятия/.test(r.txt) && /Занятия проходят в Scorly/.test(r.txt), "не хватает разделов");
    assert(r.tg === "https://t.me/anna_e2e", "нет кнопки Telegram: " + r.tg);
    assert(!r.html.includes("@e2e.ru"), "на странице почта аккаунта"); assert(r.scripts === 0, "на странице есть скрипты");
    assert(r.over <= 1, `375px: страница шире экрана на ${r.over}px`);
    assert(/Unbounded/.test(r.font), "шрифт заголовка не подгрузился: " + r.font);
    assert(!errs.length, "ошибки в консоли / CSP: " + errs.slice(0, 2).join(" | "));
    await pg.screenshot({ path: path.join(OUT, `tpage-375-${scheme}.png`), fullPage: true });
    await ctx.close();
  }
  // v136: у ученика в меню — карточка репетитора под разделами, ведёт на /t/<адрес>
  await S.reload({ waitUntil: "load" }); await sleep(2500);
  await S.evaluate(() => window.navMenu(1)); await sleep(700);
  const tc = await S.evaluate(() => { const a = document.querySelector(".mn-side .mn-tc"); if (!a) return null; const r = a.getBoundingClientRect(), nav = document.querySelector(".mn-side").getBoundingClientRect();
    const items = [...document.querySelectorAll(".mn-side .mn-i")]; const lastI = items[items.length - 1]?.getBoundingClientRect();
    return { href: a.getAttribute("href"), txt: a.innerText, inside: r.left >= nav.left - 1 && r.right <= nav.right + 1, below: !lastI || r.top >= lastI.bottom - 1 }; });
  assert(tc, "у ученика в меню нет карточки репетитора");
  assert(tc.href === "/t/" + slug, "карточка ведёт не туда: " + tc.href); assert(/Анна Репетиторова/.test(tc.txt), "в карточке нет имени: " + tc.txt.replace(/\s+/g, " "));
  assert(tc.inside, "карточка вылезает из меню"); assert(tc.below, "карточка не под разделами");
  await S.screenshot({ path: path.join(OUT, "student-menu-tutor-card.png") });
  await S.evaluate(() => window.navMenu(0)); await sleep(300);
  assert(!(await T.evaluate(() => { window.navMenu(1); return !!document.querySelector(".mn-side .mn-tc"); })), "у репетитора не должно быть карточки в меню"); await T.evaluate(() => window.navMenu(0));
  // снятие с публикации → 404
  assert((await T.api("POST", "/api/tpage/publish", { on: false })).status === 200, "не сняли с публикации");
  const ctx = await browser.newContext(PHONE); const pg = await ctx.newPage(); const resp = await pg.goto(BASE + "/t/" + slug); assert(resp.status() === 404, "снятая страница открывается: " + resp.status()); await ctx.close();
}, T);

// v133: «Вариант на доску» и закрепление картинки. BOARD_SHOTS=<папка> — сохранить снимки панели и доски на 1280 и 375 px
await step("14г. Доска: вариант из 3 заданий на этот же лист без наложений, задания из банка — на свободное место, ученик видит сразу, закреплённую картинку ластик не стирает", async () => {
  const SH = process.env.BOARD_SHOTS || ""; if (SH) fs.mkdirSync(SH, { recursive: true });
  const snap = async (pg, name) => { if (SH) await pg.screenshot({ path: path.join(SH, name + ".png") }); };
  await T.setViewportSize({ width: 1280, height: 860 });
  const sh0 = await T.api("POST", "/api/board/with/" + S.id, { title: "Урок" }); assert(sh0.status === 200, "лист не создан: " + sh0.status);
  const tid = (await T.api("GET", "/api/me")).body.id;
  // ученик (телефон) — на своём листе доски: новые листы должны прийти к нему сами
  await S.goto(BASE + `/#/board/${tid}/${sh0.body.sheet.id}`, { waitUntil: "load" }); await sleep(1500); await closeDialogs(S);
  await T.goto(BASE + `/#/board/${S.id}/${sh0.body.sheet.id}`, { waitUntil: "load" }); await sleep(1500); await closeDialogs(T);
  await T.waitForSelector("#bdTools"); await T.locator('#bdTools button[aria-label="Вариант"]').click(); await sleep(400);
  assert(await T.locator(".bd-vr").isVisible(), "панель «Вариант» не открылась");
  if (!(await T.locator('.bd-vrx button:has-text("ЕГЭ профиль")').isVisible())) { await T.locator(".bd-vro").click(); await sleep(200); }
  await T.locator('.bd-vrx button:has-text("ЕГЭ профиль")').first().click(); await sleep(200);
  await T.locator('.bd-vrp button:has-text("Выбрать")').click(); await sleep(200);
  for (const n of [1, 4, 6]) { await T.locator(".bd-vrr").nth(n - 1).locator(".bd-vrn").click(); await sleep(80); }
  assert(/Заданий: 3/.test(await T.locator("#bdVrProg").innerText()), "в сводке не 3 задания");
  await snap(T, "variant-panel-1280");
  await T.locator(".bd-vra input").check(); await sleep(100); // ответы — отдельным листом (по желанию)
  const before0 = await T.evaluate(() => BD.ov.sheets.length);
  await T.locator("#bdVrGo").click();
  await T.waitForFunction((sid) => BD.sheet && BD.sheet.id === sid && [...BD.objs.values()].filter((o) => o.k === "task").length === 3, sh0.body.sheet.id, { timeout: 20000 }); await sleep(1500);
  const titles = await T.evaluate(() => BD.ov.sheets.map((s) => s.title));
  assert(titles.length === before0 + 1 && /^Ответы · /.test(titles[0]), "вариант должен лечь на текущий лист (+ только лист «Ответы»): " + titles.join(", "));
  assert(await T.evaluate((sid) => BD.sheet.id === sid, sh0.body.sheet.id), "после сборки открыт другой лист");
  assert((await T.locator(".bd-ov .bd-task").count()) === 3, "на листе не 3 карточки задания");
  assert(!(await T.evaluate(() => { const R = [...document.querySelectorAll(".bd-ov .bd-o")].map((e) => e.getBoundingClientRect()); for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (!(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)) return true; } return false; })), "карточки варианта наезжают друг на друга");
  const srv0 = (await S.api("GET", "/api/board/sheet/" + sh0.body.sheet.id)).body.objs.map((x) => x.o); assert(srv0.filter((x) => x.k === "task").length === 3 && !srv0.some((x) => x.answer), "на сервере на листе не 3 карточки или видны ответы");
  const ansId = await T.evaluate(() => BD.ov.sheets[0].id);
  const ansTxt = (await T.api("GET", "/api/board/sheet/" + ansId)).body.objs.map((x) => x.o.text || "").join("\n"); assert(/1\) №1 .* — /.test(ansTxt) && /3\) №6/.test(ansTxt), "на листе «Ответы» нет ответов");
  await snap(T, "variant-board-1280");
  // ученик на том же листе видит карточки сразу, без перехода на другие листы
  await S.waitForFunction(() => window.BD && [...BD.objs.values()].filter((o) => o.k === "task").length === 3, null, { timeout: 10000 }); await sleep(800);
  assert((await S.locator(".bd-ov .bd-task").count()) === 3, "ученик не видит карточки варианта");
  // v150: «Добавить на доску» из банка 4 раза подряд — карточки встают на свободные места и не налезают ни друг на друга, ни на вариант
  const bl = (await T.api("GET", "/api/bank/list?exam=ege&n=1&page=1&per=20")).body.items || []; assert(bl.length >= 4, "в банке меньше 4 заданий №1");
  for (const it of bl.slice(0, 4)) { await T.evaluate((id) => window.bdAddTask(id), it.id); await sleep(700); }
  await T.waitForFunction(() => [...BD.objs.values()].filter((o) => o.k === "task").length === 7, null, { timeout: 10000 }); await sleep(1500);
  assert(!(await T.evaluate(() => { const R = [...document.querySelectorAll(".bd-ov .bd-o")].map((e) => e.getBoundingClientRect()); for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (!(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)) return true; } return false; })), "добавленные из банка карточки налезают на другие");
  await snap(T, "board-add-free-1280");
  await T.locator('.bd-vr .bd-th button[aria-label="Закрыть"]').click(); await sleep(300);
  // картинка: перетаскиваем на доску, закрепляем, ластик её не стирает (а штрих поверх — стирает)
  const box = await T.locator("#bdCv").boundingBox(); const px = box.x + 1000, py = box.y + 520;
  await T.evaluate(async ([cx, cy]) => { const c = document.createElement("canvas"); c.width = 200; c.height = 150; const g = c.getContext("2d"); g.fillStyle = "#f0a020"; g.fillRect(0, 0, 200, 150); const blob = await new Promise((r) => c.toBlob(r, "image/png"));
    const dt = new DataTransfer(); dt.items.add(new File([blob], "pic.png", { type: "image/png" })); document.getElementById("bdCv").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, clientX: cx, clientY: cy, bubbles: true, cancelable: true })); }, [px, py]);
  await T.waitForFunction(() => [...BD.objs.values()].some((o) => o.k === "img"), null, { timeout: 8000 }); await sleep(600);
  const img = await T.evaluate(() => { const o = [...BD.objs.values()].find((x) => x.k === "img"); return { id: o.id, lock: !!o.lock, x: o.x, y: o.y }; }); assert(!img.lock, "новая картинка сразу закреплена");
  await T.keyboard.press("v"); await T.mouse.click(px + 60, py + 50); await sleep(300);
  assert(await T.locator("#bdSelBar.on button:has-text('Закрепить')").isVisible(), "у выделенной картинки нет кнопки «Закрепить»");
  assert(await T.locator("#bdSelBar.on button:has-text('На задний план')").isVisible(), "нет кнопки «На задний план»");
  await T.locator("#bdSelBar button:has-text('Закрепить')").click(); await sleep(400);
  assert(await T.locator("#bdSelBar.on button:has-text('Открепить')").isVisible(), "после закрепления нет кнопки «Открепить»");
  await T.mouse.move(px + 60, py + 50); await T.mouse.down(); await T.mouse.move(px + 160, py + 120, { steps: 5 }); await T.mouse.up(); await sleep(300);
  const moved = await T.evaluate((id) => { const o = BD.objs.get(id); return { lock: o.lock, x: o.x, y: o.y }; }, img.id);
  assert(moved.lock && moved.x === img.x && moved.y === img.y, "закреплённая картинка сдвинулась");
  await T.keyboard.press("Delete"); await sleep(200); assert(await T.evaluate((id) => BD.objs.has(id), img.id), "закреплённая картинка удалилась клавишей Delete");
  await T.keyboard.press("p"); await T.mouse.move(px + 20, py + 75); await T.mouse.down(); await T.mouse.move(px + 180, py + 75, { steps: 6 }); await T.mouse.up(); await sleep(300);
  assert((await T.evaluate(() => [...BD.objs.values()].filter((o) => o.k === "path").length)) === 1, "штрих поверх картинки не нарисовался");
  await T.keyboard.press("e"); await T.mouse.move(px + 10, py + 75); await T.mouse.down(); await T.mouse.move(px + 190, py + 75, { steps: 12 }); await T.mouse.move(px + 100, py + 20, { steps: 6 }); await T.mouse.move(px + 100, py + 140, { steps: 6 }); await T.mouse.up(); await sleep(700);
  const left = await T.evaluate((id) => ({ img: BD.objs.has(id), paths: [...BD.objs.values()].filter((o) => o.k === "path").length }), img.id);
  assert(left.img, "ластик стёр закреплённую картинку"); assert(left.paths === 0, "ластик не стёр штрих поверх картинки");
  const srvImg = (await T.api("GET", "/api/board/sheet/" + sh0.body.sheet.id)).body.objs.find((x) => x.id === img.id); assert(srvImg && srvImg.o && srvImg.o.lock === true, "на сервере картинка не закреплена");
  await T.keyboard.press("v"); await T.mouse.click(px + 60, py + 50); await sleep(300); await snap(T, "board-lock-1280");
  // телефон 375: панель и лист варианта
  await T.setViewportSize({ width: 375, height: 812 }); await sleep(600); await T.keyboard.press("Escape"); await sleep(200);
  await T.locator('#bdTools button[aria-label="Вариант"]').click(); await sleep(500);
  assert(await T.locator(".bd-vr").isVisible(), "на телефоне панель «Вариант» не открылась");
  const ow = await T.evaluate(() => { const p = document.querySelector(".bd-panel.open"); const r = p.getBoundingClientRect(); return Math.max(0, r.right - innerWidth, document.documentElement.scrollWidth - innerWidth); }); assert(ow <= 1, `панель шире экрана на ${ow}px`);
  await snap(T, "variant-panel-375");
  await T.locator('.bd-vr .bd-th button[aria-label="Закрыть"]').click(); await sleep(600);
  assert(await T.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "доска на телефоне шире экрана");
  await snap(T, "variant-board-375");
  await T.setViewportSize({ width: 1280, height: 860 }); await sleep(500);
  // русский из «других экзаменов»: №1–3 по одному тексту — текст одной карточкой, 3 задания на одном листе; затем «Отменить вариант»
  await T.locator('#bdTools button[aria-label="Вариант"]').click(); await sleep(400);
  if (!(await T.locator('.bd-vrx button:has-text("ЕГЭ русский")').isVisible())) { await T.locator(".bd-vro").click(); await sleep(200); }
  await T.locator('.bd-vrx button:has-text("ЕГЭ русский")').click(); await sleep(200);
  await T.locator('.bd-vrp button:has-text("Выбрать")').click(); await sleep(150);
  for (const n of [1, 2, 3]) { await T.locator(".bd-vrr").nth(n - 1).locator(".bd-vrn").click(); await sleep(80); }
  await T.locator(".bd-vrs select").selectOption("3"); await T.locator(".bd-vra input").uncheck(); await sleep(100);
  const before = await T.evaluate(() => BD.ov.sheets.length), backId = await T.evaluate(() => BD.sheet.id), t0 = await T.evaluate(() => [...BD.objs.values()].filter((o) => o.k === "task").length);
  await T.locator("#bdVrGo").click();
  await T.waitForFunction(([n, t]) => BD.ov.sheets.length === n && [...BD.objs.values()].filter((o) => o.k === "task").length === t + 3, [before, t0], { timeout: 20000 }); await sleep(1800);
  const rus = await T.evaluate(() => { const L = [...BD.objs.values()]; return { src: L.filter((o) => o.k === "text" && /^Текст к заданиям 1–3/.test(o.text)).length, qo: L.filter((o) => o.k === "task" && o.qo && !/(^|\n)\s*\(1\)/.test(o.text)).length }; });
  assert(rus.src === 1 && rus.qo === 3, "русский: текст не одной карточкой или в заданиях повторён текст: " + JSON.stringify(rus));
  const ovl = await T.evaluate(() => { const R = [...document.querySelectorAll(".bd-ov .bd-o")].map((e) => e.getBoundingClientRect()); for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (!(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)) return true; } return false; });
  assert(!ovl, "вариант по русскому налез на карточки, которые уже были на листе");
  await snap(T, "variant-rus-1280");
  await T.locator(".bd-vrdone button").click(); await sleep(150); await T.locator(".bd-vrdone button").click();
  await T.waitForFunction(([n, id, t]) => BD.ov.sheets.length === n && BD.sheet && BD.sheet.id === id && [...BD.objs.values()].filter((o) => o.k === "task").length === t, [before, backId, t0], { timeout: 10000 });
  assert(!(await T.evaluate(() => [...BD.objs.values()].some((o) => o.k === "text" && /^Текст к заданиям 1–3/.test(o.text)))), "«Отменить вариант» не убрал карточки");
}, T);

await step("14д. Прогноз балла: у ученика на главной трёх предметов (375 и 1280 px), у репетитора — в карточке ученика", async () => {
  const fcReady = async (P) => { await P.locator(".pf:not(.pf-sk)").first().waitFor({ timeout: 10000 }).catch(() => { throw new Error("блок «Прогноз балла» не загрузился"); }); await sleep(700); };
  const subj = async (P, s) => { if ((await P.evaluate(() => document.documentElement.dataset.subj)) === s) return; await P.evaluate((s) => window.subjSet(s), s); await P.waitForFunction(() => !document.querySelector(".sj-fx"), null, { timeout: 8000 }).catch(() => {}); await sleep(900); };
  for (const [w, h] of [[375, 812], [1280, 860]]) {
    await S.setViewportSize({ width: w, height: h });
    for (const s of ["rus", "math", "inf"]) {
      await S.goto(BASE + "/#/home", { waitUntil: "load" }); await sleep(600); await closeDialogs(S); await subj(S, s);
      if (!/#\/home/.test(await S.evaluate(() => location.hash))) { await S.evaluate(() => window.navGo("home")); await sleep(500); }
      await fcReady(S);
      let fc = S.locator(".pf").first(), t = await fc.innerText();
      assert(/Прогноз балла/i.test(t) && /ожидаемый/i.test(t), `${s} ${w}px: нет прогноза`);
      if (s === "rus" && (await fc.getAttribute("data-ex")) !== "roge") { // свежее всего — сочинение ЕГЭ (шаг 14б): переключаемся на ОГЭ
        await S.locator(".pf-sw button", { hasText: "ОГЭ" }).click(); await fcReady(S); fc = S.locator(".pf").first(); t = await fc.innerText(); }
      if (s === "rus") { assert((await fc.getAttribute("data-ex")) === "roge", "русский: прогноз ОГЭ не открылся"); assert(/пробник/.test(t), "нет источника «пробник»"); assert((await S.locator(".pf .pf-t").count()) === 3, "нет трёх номеров с наибольшим приростом"); }
      if (s === "inf") assert(/мало данных/i.test(t), "информатика без данных — должно быть «мало данных»");
      const over = await S.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll(".pf, .pf *")].map((e) => Math.round(e.getBoundingClientRect().right - innerWidth))));
      assert(over <= 1, `${s} ${w}px: прогноз шире экрана на ${over}px`);
      await fc.scrollIntoViewIfNeeded(); await S.evaluate(() => scrollBy(0, -70)); await sleep(300); await fcShot(S, `forecast-${s}-${w}`);
    }
  }
  await S.setViewportSize({ width: 375, height: 812 });
  // «Решать задания» ведёт в банк нужного номера
  await S.goto(BASE + "/#/home", { waitUntil: "load" }); await sleep(600); await subj(S, "rus"); await fcReady(S);
  await S.locator(".pf .pf-t .pf-ta .pri").first().click(); await sleep(1200);
  assert(/#\/bank/.test(await S.evaluate(() => location.hash)), "кнопка «Решать задания» не открыла банк");
  // репетитор: карточка ученика в журнале (связан в шаге 14)
  const api = await T.api("GET", `/api/forecast?subj=rus&student=${S.id}`); assert(api.status === 200 && ["rege", "roge"].includes(api.body.exam) && api.body.obs > 0, "репетитор не получил прогноз ученика: " + api.status);
  await T.goto(BASE + "/#/students/e2e1", { waitUntil: "load" }); await T.reload({ waitUntil: "load" }); await sleep(1500); await closeDialogs(T);
  await T.locator(".pf-tw .pf").first().waitFor({ timeout: 10000 }).catch(() => { throw new Error("в карточке ученика нет прогноза"); });
  await T.locator(".pf-subj button", { hasText: "Русский" }).click(); await sleep(400); await fcReady(T);
  assert(/Прогноз балла/.test(await T.locator(".pf-tw").innerText()), "у репетитора нет прогноза");
  assert((await T.locator(".pf-tw .pf-ta").count()) === 0, "у репетитора не должно быть кнопок ученика «Решать задания»");
  await T.locator(".pf-tw").scrollIntoViewIfNeeded(); await sleep(300); await fcShot(T, "forecast-tutor-1280");
}, S);

await step("14е. Три кабинета: ученик математики не виден в русском, запись через карточку, своя доска в информатике", async () => {
  const SH = process.env.SUBJ_SHOTS || ""; if (SH) fs.mkdirSync(SH, { recursive: true });
  const K = await newUser(DESK), P = await newUser(PHONE);
  const shot2 = async (pg, name) => { if (!SH) return; await pg.screenshot({ path: path.join(SH, name + "-1280.png"), fullPage: false }); await pg.setViewportSize({ width: 375, height: 812 }); await sleep(450); await pg.screenshot({ path: path.join(SH, name + "-375.png"), fullPage: true }); await pg.setViewportSize({ width: 1280, height: 860 }); await sleep(300); };
  const sj = async (s) => { await K.evaluate((s) => window.subjSet(s, { quiet: true }), s); await sleep(350); };
  const txt = () => K.locator("#app").innerText();
  try {
    await K.goto(BASE + "/login.html", { waitUntil: "load" }); await P.goto(BASE + "/login.html", { waitUntil: "load" });
    assert((await K.api("POST", "/api/auth/register", { email: `cab-t${stamp}@e2e.ru`, password: "Test-pass-12345", consent: true, role: "tutor", firstName: "Ольга", lastName: "Кабинетова" })).status === 200, "репетитор не зарегистрирован");
    assert((await P.api("POST", "/api/auth/register", { email: `cab-s${stamp}@e2e.ru`, password: "Test-pass-12345", consent: true, role: "student", firstName: "Маша", lastName: "Трипредметова" })).status === 200, "ученик не зарегистрирован");
    const pc = (await P.api("GET", "/api/me")).body, kid = (await K.api("GET", "/api/me")).body.id;
    // журнал: ученик в математике, связан с аккаунтом
    await K.goto(BASE + "/#/students", { waitUntil: "load" }); await sleep(1200); await closeDialogs(K); await sj("math");
    await K.fill("#n", "Маша Трипредметова"); await K.fill("#r", "1500"); await K.locator("button.pri", { hasText: "Добавить" }).first().click(); await sleep(700);
    const sid = await K.evaluate(() => (jRaw().students.find((s) => s.name === "Маша Трипредметова") || {}).id); assert(sid, "ученик не добавился в журнал");
    assert((await K.evaluate((id) => JSON.stringify(jRaw().students.find((s) => s.id === id).subjs), sid)) === '["math"]', "новый ученик не в математике");
    assert((await K.api("POST", "/api/link/request", { code: pc.code, subj: "math" })).status === 200, "заявка не отправлена");
    const pl = (await P.api("GET", "/api/link")).body.links[0]; assert((await P.api("POST", "/api/link/accept", { id: pl.id })).status === 200, "ученик не принял заявку");
    const lid = (await K.api("GET", "/api/link")).body.links[0].id; assert((await K.api("POST", "/api/link/journal", { id: lid, sid })).status === 200, "не привязали к журналу");
    await K.evaluate(() => { if (window.HW) HW.data = null; }); await sleep(300);
    // русский: та же вкладка «Ученики» — Маши нет, вместо списка — подсказка
    await sj("rus"); assert(/#\/students/.test(await K.evaluate(() => location.hash)), "смена предмета увела с вкладки");
    let t = await txt(); assert(!t.split(/ученики из других предметов/i)[0].includes("Маша Трипредметова"), "ученик математики виден в русском");
    assert(/В русском у вас пока нет учеников/.test(t) && /отметьте предмет в карточке существующего/.test(t), "нет пустого состояния русского");
    assert(await K.locator(".sje button", { hasText: "в русский" }).first().isVisible(), "нет кнопки «+ в русский» у ученика другого предмета");
    await shot2(K, "rus-empty-students");
    await K.evaluate(() => navGo("pay")); await sleep(400); assert(/В русском у вас пока нет учеников/.test(await txt()), "в «Оплатах» русского нет пустого состояния");
    await K.evaluate(() => navGo("dash")); await sleep(500); assert(/В русском у вас пока нет учеников/.test(await txt()), "на «Обзоре» русского нет подсказки");
    await K.evaluate(() => navGo("hw")); await sleep(1200); t = await txt(); assert(/В русском у вас пока нет учеников/.test(t) && !(await K.locator(".hw-stu").count()), "во «ДЗ» русского виден ученик математики");
    await shot2(K, "rus-empty-hw");
    // математика → карточка ученика → «Предметы ученика»: отмечаем русский
    await sj("math"); await K.evaluate(() => navGo("students")); await sleep(400);
    await K.locator(".card", { hasText: "Маша Трипредметова" }).last().click(); await sleep(500);
    assert(await K.locator(".sjp").isVisible(), "в карточке нет «Предметов ученика»");
    await shot2(K, "card-subjects-math");
    await K.locator(".sjp-c", { hasText: "Русский язык" }).click(); await sleep(600);
    assert((await K.evaluate((id) => JSON.stringify(jRaw().students.find((s) => s.id === id).subjs), sid)) === '["math","rus"]', "русский не отметился в карточке");
    for (let i = 0; i < 20 && JSON.stringify(((await K.api("GET", "/api/link")).body.links[0] || {}).subjs) !== '["math","rus"]'; i++) await sleep(250);
    assert(JSON.stringify((await K.api("GET", "/api/link")).body.links[0].subjs) === '["math","rus"]', "предметы связи с аккаунтом не обновились");
    // русский: ученик появился, открыта его карточка
    await sj("rus"); t = await txt(); assert(/Маша Трипредметова/.test(t) && !(await K.locator(".sje").count()), "после записи ученика нет в русском");
    assert(await K.locator(".sjp").isVisible(), "в русском открыта не карточка ученика");
    await shot2(K, "card-subjects-rus");
    // оплата в русском не меняет баланс в математике
    await K.evaluate(() => navGo("pay")); await sleep(400); await K.selectOption("#ps", sid); await K.fill("#pa", "2500"); await K.evaluate(() => addPay()); await sleep(500);
    const pays = await K.evaluate((id) => ({ r: jRaw().payments.filter((p) => p.sid === id).map((p) => p.subj), rus: paid(id) }), sid);
    assert(JSON.stringify(pays.r) === '["rus"]' && pays.rus === 2500, "оплата не записалась в русский: " + JSON.stringify(pays));
    await sj("math"); assert((await K.evaluate((id) => paid(id), sid)) === 0, "оплата по русскому попала в математику");
    // новый ученик кнопкой «Добавить» в информатике — только в информатике
    await sj("inf"); await K.evaluate(() => navGo("students")); await sleep(400); await K.fill("#n", "Ваня Инфо"); await K.locator("button.pri", { hasText: "Добавить" }).first().click(); await sleep(500);
    assert((await K.evaluate(() => JSON.stringify(jRaw().students.find((s) => s.name === "Ваня Инфо").subjs))) === '["inf"]', "ученик из информатики записан не в информатику");
    await sj("math"); assert(!/Ваня Инфо/.test(await txt()), "ученик информатики виден в математике");
    // доска: рисуем в математике, в информатике у той же пары — другая, пустая доска
    const m = await K.api("POST", `/api/board/with/${pc.id}?subj=math`, { title: "Урок математики" }); assert(m.status === 200, "лист математики не создан: " + m.status);
    assert((await K.api("POST", `/api/board/sheet/${m.body.sheet.id}/ops`, { ops: [{ t: "put", o: { id: "00112233445566aa", k: "path", pts: [[10, 10], [200, 120]], c: "#d33a2c", w: 4 } }] })).status === 200, "рисунок не сохранился");
    await K.evaluate(() => navGo("students")); await sleep(300); await K.locator(".card", { hasText: "Маша Трипредметова" }).last().click(); await sleep(500);
    await K.locator(".sjp-c", { hasText: "Информатика" }).click(); await sleep(800);
    await sj("inf"); await K.evaluate(() => navGo("board")); await sleep(1200);
    await K.locator(".bd-row", { hasText: "Маша" }).locator("button.pri").first().click();
    await K.waitForFunction(() => BD.ov && !BD.loading, null, { timeout: 8000 }).catch(() => { throw new Error("доска информатики не открылась"); });
    const inf = await K.evaluate(() => ({ id: BD.ov.boardId, sheets: BD.ov.sheets.length, subj: BD.ov.subj }));
    assert(inf.subj === "inf" && inf.sheets === 0, "в информатике открылась не пустая доска информатики: " + JSON.stringify(inf));
    await shot2(K, "inf-board-empty");
    // переключаемся в математику на открытой доске — открывается доска математики с рисунком
    await sj("math"); await K.waitForFunction(() => BD.ov && !BD.loading && BD.ov.subj === "math", null, { timeout: 8000 }).catch(() => { throw new Error("доска не переключилась на математику"); });
    const mo = await K.evaluate(() => ({ id: BD.ov.boardId, sheets: BD.ov.sheets.map((s) => s.title) }));
    assert(mo.id !== inf.id && mo.sheets.includes("Урок математики"), "в математике не та доска: " + JSON.stringify(mo));
    assert(!(await P.api("GET", `/api/board/with/${kid}?subj=inf`)).body.sheets.length, "у ученика в информатике не пустая доска");
    // ученик: в русском — репетитор есть (записан), ДЗ — только по русскому
    await P.goto(BASE + "/#/hw", { waitUntil: "load" }); await sleep(1200); await closeDialogs(P); await P.evaluate(() => window.subjSet("rus", { quiet: true })); await sleep(900);
    assert(/Мои репетиторы/.test(await P.locator("#app").innerText()), "ученик в русском не видит репетитора по русскому");
    if (SH) await P.screenshot({ path: path.join(SH, "student-rus-hw-375.png"), fullPage: true });
    const over = await K.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(over <= 1, "страница шире экрана: " + over);
    if (K.errs.length || P.errs.length) throw new Error("ошибки в консоли: " + [...K.errs, ...P.errs].slice(0, 3).join(" | "));
  } finally { await K.context().close(); await P.context().close(); }
}, T);

await step("14ж. Аналитика группы и работа над ошибками: таблица, выгрузка, «Задать», повтор ошибок у ученика (375 и 1280 px, три предмета)", async () => {
  const SH = process.env.GA_SHOTS || ""; if (SH) fs.mkdirSync(SH, { recursive: true });
  const snap = async (pg, name) => { if (SH) await pg.screenshot({ path: path.join(SH, name + ".png"), fullPage: false }); };
  // ДЗ: репетитор выдаёт три задания, ученик отвечает неверно и сдаёт — ошибки уходят в очередь
  const hw = await T.api("POST", "/api/hw", { student_id: S.id, exam: "ege", pick: [{ n: 1, count: 2 }, { n: 5, count: 1 }] }); assert(hw.status === 200, "ДЗ не создалось");
  for (const it of hw.body.items) await S.api("POST", `/api/hw/${hw.body.id}/item/${it.id}`, { answer: "-777" });
  assert((await S.api("POST", `/api/hw/${hw.body.id}/work/finish`, {})).status === 200, "ДЗ не сдалось");
  const q0 = (await S.api("GET", "/api/review?subj=math")).body; assert(q0.due >= 3, "ошибки не попали в очередь: " + JSON.stringify(q0).slice(0, 120));
  // ученик: блок «Повторить ошибки (N)» на главной, окно повтора
  for (const [w, h] of [[375, 812], [1280, 860]]) {
    await S.setViewportSize({ width: w, height: h });
    await S.goto(BASE + "/#/home", { waitUntil: "load" }); await S.reload({ waitUntil: "load" }); await sleep(700); await closeDialogs(S);
    if ((await S.evaluate(() => document.documentElement.dataset.subj)) !== "math") { await S.evaluate(() => window.subjSet("math", { quiet: true })); await sleep(900); }
    if (!/#\/home/.test(await S.evaluate(() => location.hash))) { await S.evaluate(() => window.navGo("home")); await sleep(400); }
    const box = S.locator(".rv[data-due]").first(); await box.waitFor({ timeout: 10000 }).catch(async () => { await shot(S, "FAIL_rv_" + w); throw new Error(`${w}px: нет блока «Повторить ошибки» (${await S.evaluate(() => location.hash + " " + document.documentElement.dataset.subj + " " + ((document.querySelector("[id^=rvBox]") || {}).outerHTML || "нет").slice(0, 120))})`); });
    assert(/Повторить ошибки \(\d+\)/.test(await box.innerText()), "нет счётчика ошибок");
    const over = await S.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(over <= 1, `${w}px: главная шире экрана на ${over}px`);
    await box.scrollIntoViewIfNeeded(); await S.evaluate(() => scrollBy(0, -80)); await sleep(250); await snap(S, `student-home-${w}`);
    await box.locator(".rv-go").click(); await S.locator("#rvDlg #rvIn").waitFor({ timeout: 5000 });
    await S.fill("#rvIn", "0"); await S.locator("#rvDlg .rv-f button.pri").click();
    await S.locator("#rvDlg .rv-v").waitFor({ timeout: 6000 }).catch(() => { throw new Error("нет итога проверки ответа"); });
    assert(/Неверно|Верно/.test(await S.locator("#rvDlg .rv-v").innerText()), "нет вердикта");
    const dw = await S.evaluate(() => { const r = document.querySelector("#rvDlg .rv-sh").getBoundingClientRect(); return Math.round(r.right - innerWidth); }); assert(dw <= 1, `${w}px: окно повтора шире экрана`);
    await snap(S, `student-review-${w}`); await S.keyboard.press("Escape"); await sleep(300);
    assert(!(await S.locator("#rvDlg").count()), "окно повтора не закрылось");
  }
  await S.setViewportSize({ width: 375, height: 812 });
  // репетитор: «Аналитика группы» в меню, таблица, выгрузка, «Задать»
  await T.setViewportSize({ width: 1280, height: 860 });
  await T.goto(BASE + "/#/grp", { waitUntil: "load" }); await T.reload({ waitUntil: "load" }); await sleep(800); await closeDialogs(T);
  if ((await T.evaluate(() => document.documentElement.dataset.subj)) !== "math") { await T.evaluate(() => window.subjSet("math", { quiet: true })); await sleep(900); }
  await T.evaluate(() => window.navGo("grp")); await sleep(300);
  await T.evaluate(() => window.gaExam && window.gaExam("ege")); await T.evaluate(() => window.gaPer && window.gaPer("all"));
  const row = T.locator(`.ga-t tr[data-sid="${S.id}"]`); await row.waitFor({ timeout: 10000 }).catch(() => { throw new Error("в таблице нет ученика"); });
  assert((await row.locator("td.ga-c.lo").count()) >= 1, "нет слабой клетки (0% по №1)");
  assert(/Повторить|Задать/.test(await row.innerText()), "нет кнопки «Задать»");
  const href = await T.locator(".ga-hd .ga-dl a").first().getAttribute("href");
  const csv = await T.evaluate(async (h) => { const r = await fetch(h); const b = new Uint8Array(await r.arrayBuffer()); return { st: r.status, bom: b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf, txt: new TextDecoder().decode(b).slice(0, 200) }; }, href);
  assert(csv.st === 200 && csv.bom && /Ученик;№1/.test(csv.txt), "CSV не скачался: " + JSON.stringify(csv).slice(0, 160));
  const xl = await T.evaluate(async (h) => { const r = await fetch(h.replace("fmt=csv", "fmt=xlsx")); const b = new Uint8Array(await r.arrayBuffer()); return { st: r.status, ct: r.headers.get("content-type"), pk: b[0] === 0x50 && b[1] === 0x4b }; }, href);
  assert(xl.st === 200 && xl.pk && /spreadsheetml/.test(xl.ct), "xlsx не скачался");
  await sleep(900); await snap(T, "tutor-grp-math-1280");
  await row.locator(".ga-as").click(); await sleep(1200);
  const list = (await T.api("GET", `/api/hw?subj=math&student=${S.id}`)).body.list || [];
  assert(list.some((h) => h.title === "Работа над ошибками"), "«Работа над ошибками» не выдана");
  // телефон: прокрутка вбок только у таблицы
  await T.setViewportSize({ width: 375, height: 812 }); await sleep(500);
  const m = await T.evaluate(() => { const t = document.querySelector(".ga-tw"); return { page: document.documentElement.scrollWidth - innerWidth, inner: t ? t.scrollWidth - t.clientWidth : -1, right: t ? Math.round(t.getBoundingClientRect().right - innerWidth) : 99 }; });
  assert(m.page <= 1, `375px: страница шире экрана на ${m.page}px`); assert(m.right <= 1, "375px: таблица вылезает за экран"); assert(m.inner >= 0, "нет таблицы");
  await snap(T, "tutor-grp-math-375"); await T.locator(".ga-tw").scrollIntoViewIfNeeded(); await sleep(200); await snap(T, "tutor-grp-math-375-table");
  // другие предметы и тёмная тема: ученик записан и на русский, и на информатику, у него сданные ДЗ — таблица в «Словаре» и «Терминале»
  const lk = ((await T.api("GET", "/api/link")).body.links || []).find((l) => l.other && l.other.id === S.id), subjs0 = lk.subjs;
  assert((await T.api("POST", "/api/link/subjects", { id: lk.id, subjs: ["math", "rus", "inf"] })).status === 200, "не записать ученика на предметы");
  for (const [ex, n] of [["rege", 9], ["iege", 1]]) { const h = await T.api("POST", "/api/hw", { student_id: S.id, exam: ex, pick: [{ n, count: 2 }, { n: n + 1, count: 2 }] }); assert(h.status === 200, "ДЗ " + ex + ": " + h.status);
    for (const [j, it] of h.body.items.entries()) await S.api("POST", `/api/hw/${h.body.id}/item/${it.id}`, { answer: j % 2 ? "-777" : String(it.answer || "1") });
    await S.api("POST", `/api/hw/${h.body.id}/work/finish`, {}); }
  for (const sj of ["rus", "inf"]) { await T.evaluate((s) => window.subjSet(s, { quiet: true }), sj); await sleep(900); if (!/#\/grp/.test(await T.evaluate(() => location.hash))) { await T.evaluate(() => window.navGo("grp")); }
    await T.locator(".ga-t").first().waitFor({ timeout: 8000 }).catch(() => { throw new Error(sj + ": нет таблицы"); }); await sleep(900); await snap(T, `tutor-grp-${sj}-375`); }
  await T.api("POST", "/api/link/subjects", { id: lk.id, subjs: subjs0 });
  await T.evaluate(() => window.subjSet("math", { quiet: true })); await sleep(900); await T.evaluate(() => window.navGo("grp")); await sleep(300);
  await T.click("#thm"); await sleep(400); await T.setViewportSize({ width: 1280, height: 860 }); await T.locator(".ga-t").first().waitFor({ timeout: 8000 }); await sleep(500); await snap(T, "tutor-grp-math-dark-1280");
  await T.click("#thm"); await sleep(300);
}, T);

await step("14з. Итоговое собеседование: тренажёр с телефона — запись трёх заданий, самопроверка, отправка; репетитор слушает и оценивает", async () => {
  const SH = process.env.IS_SHOTS || ""; if (SH) fs.mkdirSync(SH, { recursive: true });
  const K = await newUser(DESK), P = await newUser(PHONE);
  const snap = async (pg, name, full = true) => { if (SH) await pg.screenshot({ path: path.join(SH, name + ".png"), fullPage: full }); };
  const wide = async (pg, where) => { const w = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(w <= 1, `${where}: страница шире экрана на ${w}px`); };
  try {
    await K.goto(BASE + "/login.html", { waitUntil: "load" }); await P.goto(BASE + "/login.html", { waitUntil: "load" });
    assert((await K.api("POST", "/api/auth/register", { email: `is-t${stamp}@e2e.ru`, password: "Test-pass-12345", consent: true, role: "tutor", firstName: "Ирина", lastName: "Словесная" })).status === 200, "репетитор не зарегистрирован");
    assert((await P.api("POST", "/api/auth/register", { email: `is-s${stamp}@e2e.ru`, password: "Test-pass-12345", consent: true, role: "student", firstName: "Коля", lastName: "Девятиклассников" })).status === 200, "ученик не зарегистрирован");
    const pc = (await P.api("GET", "/api/me")).body;
    assert((await K.api("POST", "/api/link/request", { code: pc.code, subj: "rus" })).status === 200, "заявка не отправлена");
    const pl = (await P.api("GET", "/api/link")).body.links[0]; assert((await P.api("POST", "/api/link/accept", { id: pl.id })).status === 200, "ученик не принял заявку");
    // ученик: русский → справочник ОГЭ → «Собеседование»
    await P.goto(BASE + "/#/oge", { waitUntil: "load" }); await sleep(900); await closeDialogs(P);
    await P.evaluate(() => window.subjSet("rus", { quiet: true })); await sleep(1500);
    await P.evaluate(() => { window.rsView("roge", "is"); window.navGo("oge"); }); await P.waitForSelector(".iv-var", { timeout: 10000 });
    assert((await P.locator(".iv-var").count()) >= 20, "меньше 20 вариантов");
    assert(/проект/.test(await P.locator(".iv-head").innerText()) && /17 баллов/.test(await P.locator(".iv-head").innerText()), "нет формата 2027 (17 баллов, проект)");
    await wide(P, "список вариантов"); await snap(P, "01-variants-375");
    // формат 2026 — 4 задания и 20 баллов; обратно 2027
    await P.locator(".iv-yr button", { hasText: "2026" }).click(); await sleep(300);
    assert(/20 баллов/.test(await P.locator(".iv-head").innerText()), "переключатель на 2026 не сработал");
    await P.locator(".iv-var").first().click(); await sleep(400);
    assert((await P.locator(".iv-st").count()) === 5, "в формате 2026 должно быть 4 задания + самопроверка");
    await P.locator(".iv-st", { hasText: "Пересказ" }).click(); await sleep(200); await P.locator("button", { hasText: "Начать подготовку" }).click(); await sleep(400);
    assert(await P.locator(".iv-quote").isVisible(), "нет высказывания для пересказа"); await snap(P, "02-retell-2026-375");
    await P.locator("button", { hasText: "Готов(а) отвечать" }).click(); await sleep(1200); await P.locator("button", { hasText: "Закончить ответ" }).click(); await sleep(600);
    await P.locator(".iv-top button").click(); await sleep(200); await P.locator(".iv-top button").click(); await sleep(300); // «К вариантам» — два нажатия (записи пропадут)
    await P.locator(".iv-yr button", { hasText: "2027" }).click(); await sleep(300);
    await P.locator(".iv-var").first().click(); await sleep(400);
    assert((await P.locator(".iv-st").count()) === 4, "в формате 2027 должно быть 3 задания + самопроверка");
    // задание 1: подготовка (текст на экране) → ответ с записью
    await P.locator("button", { hasText: "Начать подготовку" }).click(); await sleep(500);
    assert(await P.locator(".iv-text").isVisible(), "на подготовке нет текста"); const clk = (await P.locator("#isClock").innerText()).trim(); assert(/^(4:5\d|5:00)$/.test(clk), "таймер подготовки — не 5 минут: " + clk);
    await wide(P, "чтение"); await snap(P, "03-read-prep-375");
    await P.locator("button", { hasText: "Готов(а) отвечать" }).click();
    await P.waitForSelector(".iv-dot", { timeout: 8000 }).catch(() => { throw new Error("запись не началась (нет «Идёт запись»)"); });
    await sleep(2200); await snap(P, "04-read-recording-375", false);
    await P.locator("button", { hasText: "Закончить ответ" }).click(); await P.waitForSelector(".iv-play audio", { timeout: 8000 });
    const r1 = await P.evaluate(() => ({ size: IV.rec[1] && IV.rec[1].blob.size, type: IV.rec[1] && IV.rec[1].type })); assert(r1.size > 500 && /^audio\//.test(r1.type), "запись пустая: " + JSON.stringify(r1));
    // задание 2: беседа — 5 вопросов по одному
    await P.locator("button", { hasText: "Следующее задание" }).click(); await sleep(300);
    await P.locator("button", { hasText: "Начать ответ" }).click(); await P.waitForSelector("#isQ", { timeout: 8000 });
    assert(/Вопрос 1 из 5/i.test(await P.locator("#isQ").innerText()), "нет первого вопроса беседы");
    await P.locator("button", { hasText: "Следующий вопрос" }).click(); await sleep(200); assert(/Вопрос 2 из 5/i.test(await P.locator("#isQ").innerText()), "вопросы не листаются");
    await wide(P, "беседа"); await snap(P, "05-talk-375"); await sleep(1300);
    await P.locator("button", { hasText: "Закончить ответ" }).click(); await P.waitForSelector(".iv-play audio", { timeout: 8000 });
    // задание 3: монолог — выбрать тему с иллюстрацией
    await P.locator("button", { hasText: "Следующее задание" }).click(); await sleep(300);
    await P.locator(".iv-tc").first().click(); await sleep(300); assert(await P.locator(".iv-fig svg").isVisible(), "у темы-описания нет иллюстрации");
    await wide(P, "монолог"); await snap(P, "06-monolog-375");
    await P.locator("button", { hasText: "Сразу отвечать" }).click(); await P.waitForSelector(".iv-dot", { timeout: 8000 }); await sleep(1500);
    await P.locator("button", { hasText: "Закончить ответ" }).click(); await P.waitForSelector(".iv-play audio", { timeout: 8000 });
    // самопроверка и отправка
    await P.locator("button", { hasText: "К самопроверке" }).click(); await sleep(400);
    await P.locator("#isc-CH1 .es-pts button").nth(1).click(); await sleep(150); await P.locator("#isc-M1 .es-pts button").nth(2).click(); await sleep(150);
    assert(/^3/.test((await P.locator(".iv-self .es-tot b").innerText()).trim()), "итог самопроверки не 3");
    await wide(P, "самопроверка"); await snap(P, "07-selfcheck-375");
    await P.locator("#isSendB").click();
    for (let i = 0; i < 40 && !(await P.evaluate(() => IV.sent)); i++) await sleep(250);
    const mine = (await P.api("GET", "/api/oral")).body; assert(mine.list.length === 1 && mine.list[0].parts === 3, "записи не отправились: " + JSON.stringify(mine).slice(0, 200));
    await snap(P, "08-sent-375");
    // репетитор: «ДЗ» в русском → «Итоговое собеседование» → слушает и ставит баллы
    await K.goto(BASE + "/#/hw", { waitUntil: "load" }); await sleep(1000); await closeDialogs(K);
    await K.evaluate(() => window.subjSet("rus", { quiet: true })); await sleep(1500); await K.evaluate(() => window.navGo("hw")); await sleep(800);
    const row = K.locator(".iv-list .es-row.fresh").first(); await row.waitFor({ timeout: 8000 }).catch(() => { throw new Error("у репетитора нет записи в «ДЗ»"); });
    await row.click(); await K.waitForSelector(".iv-rt audio", { timeout: 8000 });
    assert((await K.locator(".iv-rt audio").count()) === 3, "у репетитора не три записи");
    const id = mine.list[0].id, au = await K.evaluate(async (id) => { const r = await fetch(`/api/oral/${id}/part/1`); return { s: r.status, t: r.headers.get("content-type"), n: (await r.arrayBuffer()).byteLength }; }, id);
    assert(au.s === 200 && /^audio\//.test(au.t) && au.n > 500, "запись не отдаётся репетитору: " + JSON.stringify(au));
    const crit = await K.evaluate(() => [...document.querySelectorAll(".es-cr[id^=ivc-]")].map((e) => e.id.slice(4)));
    assert(crit.length === 13, "критериев у репетитора не 13: " + crit.length);
    for (const c of crit) { await K.locator(`#ivc-${c} .es-pts button`).last().click(); await sleep(40); }
    await K.locator(`#ivc-R1 .es-cm`).fill("Ударение: звонИт"); await K.locator(".es-form textarea").fill("Зачёт! Следи за темпом.");
    assert(/17/.test(await K.locator(".es-bar .es-tot b").innerText()), "итог у репетитора не 17");
    await K.setViewportSize({ width: 375, height: 812 }); await sleep(300); await wide(K, "оценка репетитора"); await snap(K, "09-tutor-score-375");
    await K.locator(".es-bar button.pri").click(); await sleep(1200);
    const v = (await P.api("GET", "/api/oral/" + id)).body; assert(v.status === "checked" && v.total === 17 && v.scores.R1.c, "ученик не видит оценку: " + JSON.stringify(v).slice(0, 200));
    await P.evaluate((i) => window.isOpen(i), id); await P.waitForSelector(".es-big", { timeout: 8000 });
    assert(/17/.test(await P.locator(".es-big b").innerText()), "у ученика нет итога"); await wide(P, "результат ученика"); await snap(P, "10-student-result-375");
    if (K.errs.length || P.errs.length) throw new Error("ошибки в консоли: " + [...K.errs, ...P.errs].slice(0, 3).join(" | "));
  } finally { await K.context().close(); await P.context().close(); }
}, T);

await step("15. Выход из аккаунта", async () => {
  assert((await T.api("POST", "/api/auth/logout")).status === 200, "выход не сработал");
  assert((await T.api("GET", "/api/me")).status === 401, "после выхода сессия жива");
}, T);

// ---------- итог ----------
await browser.close(); stop();
const ok = results.filter((r) => r.ok).length;
console.log("\nСквозные проверки Scorly\n");
for (const r of results) console.log(`${r.ok ? "✅" : "❌"} ${r.name}  (${(r.ms / 1000).toFixed(1)} с)${r.ok ? "" : "\n     → " + r.err}`);
console.log(`\nИтого: ${ok} из ${results.length} прошли.${ok < results.length ? " Скриншоты ошибок — в e2e/out/." : ""}`);
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(results, null, 1));
process.exit(ok === results.length ? 0 : 1);
