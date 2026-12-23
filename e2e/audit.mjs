// Аудит вёрстки на телефоне: обходит все разделы репетитора и ученика (математика и русский),
// ищет содержимое шире экрана и наложения, сохраняет скриншоты в e2e/out/audit/.
// Запуск: node e2e/audit.mjs [ширина=375]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import net from "node:net";
import { fileURLToPath } from "node:url";
import { vendorUp } from "./vendor.mjs";
const require = createRequire(import.meta.url); const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vendorDown = vendorUp(ROOT); process.on("exit", () => vendorDown());
const OUT = path.join(ROOT, "e2e", "out", "audit"); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const W = +(process.argv[2] || 375);
const freePort = () => new Promise((r) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const PORT = await freePort(), BASE = `http://127.0.0.1:${PORT}`, DATA = fs.mkdtempSync(path.join(os.tmpdir(), "scorly-audit-"));
const env = { ...process.env, PORT: String(PORT), DATA_DIR: DATA, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: BASE }; delete env.MAIL_PROVIDER;
const srv = spawn(process.execPath, ["src/server.js"], { cwd: path.join(ROOT, "server"), env, stdio: "ignore" });
process.on("exit", () => { try { srv.kill(); } catch (e) {} fs.rmSync(DATA, { recursive: true, force: true }); });
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE + "/api/health")).ok) break; } catch (e) {} await new Promise((r) => setTimeout(r, 250)); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch();
async function user(role, first) {
  const ctx = await b.newContext({ viewport: { width: W, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "ru-RU" });
  const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message));
  p.api = (m, u, body) => p.evaluate(async ([m, u, body]) => { const r = await fetch(u, { method: m, headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: body ? JSON.stringify(body) : undefined }); return r.json().catch(() => null); }, [m, u, body]);
  await p.goto(BASE + "/", { waitUntil: "load" });
  await p.api("POST", "/api/auth/register", { email: role + Date.now() + "@a.ru", password: "test12345", consent: true, pd: true, role });
  await p.api("POST", "/api/me/name", { firstName: first, lastName: "Тестов" });
  return p;
}
const T = await user("tutor", "Анна"), S = await user("student", "Петя");
const me = await S.api("GET", "/api/me"); await T.api("POST", "/api/link/request", { code: me.code });
const L = await S.api("GET", "/api/link"); await S.api("POST", "/api/link/accept", { id: L.links[0].id });
await T.api("POST", "/api/hw", { student_id: me.id, exam: "ege", pick: [{ n: 1, count: 2 }, { n: 6, count: 1 }] });
const TT = ["dash", "cal", "students", "hw", "grp", "chat", "board", "lessons", "pay", "plan", "mat", "oge", "ege", "cards", "mock", "bank", "ai", "gen", "fav", "news"];
const ST = ["home", "hw", "chat", "board", "mock", "ege", "oge", "fav", "cards", "mat", "bank", "ai", "gen", "news"];
const issues = [];
async function visit(p, who, subj, tab, extra = null, label = "") {
  await p.evaluate((s) => { try { localStorage.setItem("tj_subj", s); } catch (e) {} }, subj);
  await p.goto(BASE + "/#/" + tab, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await sleep(1300);
  await p.keyboard.press("Escape").catch(() => {});
  if (extra) { await p.evaluate(extra.fn, extra.arg); await sleep(1500); } // v146: экран внутри вкладки (тренажёр собеседования)
  const r = await p.evaluate(() => {
    const Wd = innerWidth, out = [];
    for (const e of document.querySelectorAll("#app *, header *")) {
      const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || s.position === "fixed") continue;
      const bx = e.getBoundingClientRect(); if (!bx.width || bx.right <= Wd + 2) continue;
      let a = e.parentElement, clipped = false; while (a && a !== document.body) { const as = getComputedStyle(a); if (/(auto|scroll|hidden|clip)/.test(as.overflowX) && a.getBoundingClientRect().right <= Wd + 2) { clipped = true; break; } a = a.parentElement; }
      if (clipped) continue; const pr = e.parentElement && e.parentElement.getBoundingClientRect(); if (pr && pr.right > Wd + 2) continue;
      out.push(`${e.tagName.toLowerCase()}.${[...e.classList].slice(0, 3).join(".")} +${Math.round(bx.right - Wd)}px «${(e.innerText || "").trim().slice(0, 30).replace(/\s+/g, " ")}»`);
    }
    return { subj: document.documentElement.dataset.subj, out: out.slice(0, 6) };
  });
  const name = `${who}-${subj}-${label || tab}`; await p.screenshot({ path: path.join(OUT, name + ".png") });
  if (r.out.length || p.errs.length) issues.push({ page: name, wide: r.out, errs: p.errs.splice(0, 3) });
}
for (const subj of ["math", "rus", "inf"]) { for (const t of TT) await visit(T, "tutor", subj, t); for (const t of ST) await visit(S, "student", subj, t); }
// v146: итоговое собеседование — список вариантов и задание с текстом (ученик и репетитор, русский)
const IS = { fn: () => { window.rsView("roge", "is"); }, arg: null }, IS1 = { fn: () => { window.rsView("roge", "is"); setTimeout(() => { window.isPick("gagarin"); window.isPrep(1); }, 900); }, arg: null };
for (const [p, who] of [[S, "student"], [T, "tutor"]]) { await visit(p, who, "rus", "oge", IS, "oge-interview"); await visit(p, who, "rus", "oge", IS1, "oge-interview-task"); }
await b.close();
fs.writeFileSync(path.join(OUT, "issues.json"), JSON.stringify(issues, null, 1));
console.log(`Проверено разделов: ${3 * (TT.length + ST.length) + 4} при ширине ${W}px. Проблем: ${issues.length}`);
for (const i of issues) console.log("•", i.page, "\n   ", [...i.wide, ...i.errs.map((e) => "ошибка: " + e)].join("\n    "));
process.exit(0);
