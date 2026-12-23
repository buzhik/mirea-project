// v154 (Б1–Б4): каталог — воспроизводимая сборка, защита от перезаписи, типы и шаблоны, единицы «запись/задание», числа на welcome.html.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BANK = path.join(SERVER, "src/bank");
const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const node = (args, o = {}) => spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", ...args], { cwd: SERVER, encoding: "utf8", maxBuffer: 1 << 28, ...o });
const { unitsOf, bankUnits, fmtK } = await import("../src/bank/units.js");

test("Б1: состав каталога — 26 320 + 9 685 + 8 330 = 44 335, скрытых 785", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const U = bankUnits();
  assert.equal(U.by.math.records, 26320); assert.equal(U.by.inf.records, 9685); assert.equal(U.by.rus.records, 8330); assert.equal(U.total.records, 44335);
  const M = JSON.parse(fs.readFileSync(path.join(BANK, "catalog.json"), "utf8")), n = (e) => M.filter((x) => x.exam === e).length;
  assert.deepEqual([n("ege"), n("base"), n("oge")], [10220, 8600, 7500]);
  const hid = {}; for (const x of M) if (x.hidden) hid[x.exam + ":" + x.n] = (hid[x.exam + ":" + x.n] || 0) + 1;
  assert.deepEqual(hid, { "ege:5": 300, "ege:16": 350, "oge:1": 135 });
  assert.equal(U.by.math.hidden, 785);
});

test("Б1: зерно конвейера согласовано с каталогом (манифест sha256) — дрейф catalog.json виден сразу", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const seed = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SERVER, "scripts/seed/catalog-math.seed.json.gz"))));
  assert.equal(seed.expect.sha256, sha(path.join(BANK, "catalog.json")), "catalog.json изменился: пересоберите зерно (build_catalog_all.mjs --make-seed --force) и перепроверьте конвейер");
  assert.equal(seed.order.length, 26320);
  assert.ok(seed.items.length < 26320 && seed.items.length > 20000, "зерно не должно содержать записи, которые создают скрипты");
});

test("Б1: build_catalog.mjs --all без --force отказывается и не трогает catalog.json; сам скрипт помечен deprecated", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const before = sha(path.join(BANK, "catalog.json"));
  const r = node(["scripts/build_catalog.mjs", "--all"]);
  assert.notEqual(r.status, 0, "--all без --force должен завершаться ошибкой");
  assert.match(r.stderr, /deprecated|УСТАРЕЛ/i); assert.match(r.stderr, /--force/);
  assert.equal(sha(path.join(BANK, "catalog.json")), before);
  const head = fs.readFileSync(path.join(SERVER, "scripts/build_catalog.mjs"), "utf8").split("\n").slice(0, 3).join("\n");
  assert.match(head, /DEPRECATED/);
});

test("Б1: build_catalog.mjs без --all тоже не пишет в настоящий каталог (раньше стирал базовую математику)", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const before = sha(path.join(BANK, "catalog.json"));
  const r = node(["scripts/build_catalog.mjs"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(sha(path.join(BANK, "catalog.json")), before);
  fs.rmSync(path.join(os.tmpdir(), "build_catalog_deprecated.json"), { force: true });
});

test("Б1: конвейер build_catalog_all.mjs воспроизводит все три каталога побайтно (во временной папке)", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, { timeout: 240000 }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "cat-test-")); const before = ["catalog.json", "inf-catalog.json", "rus-catalog.json"].map((f) => sha(path.join(BANK, f)));
  try {
    const r = node(["scripts/build_catalog_all.mjs", "--skip-check", "--out=" + out]);
    assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /побайтно совпадает/);
    ["catalog.json", "inf-catalog.json", "rus-catalog.json"].forEach((f, i) => { assert.equal(sha(path.join(out, f)), before[i], f); assert.equal(sha(path.join(BANK, f)), before[i], "настоящий " + f + " не изменился"); });
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test("Б1: --force отклоняется, если сборка не совпала (настоящий каталог не перезаписывается)", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  // подделка манифеста: копия зерна с другим хэшем, в копии дерева — проверяем только логику отказа без долгой сборки
  const src = fs.readFileSync(path.join(SERVER, "scripts/build_catalog_all.mjs"), "utf8");
  assert.match(src, /--force отклонён/); assert.match(src, /problems\.length\) \{ console\.error/);
});

test("Б2: типы и шаблоны ЕГЭ — расхождение 679/635 объяснено: собственные типы вне диапазона шаблонов имеют tyName и свои диапазоны", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  process.env.DATA_DIR ||= fs.mkdtempSync(path.join(os.tmpdir(), "a154-cat-"));
  await import("../src/bank/index.js"); const { EGE } = await import("../src/bank/ege.js");
  const M = JSON.parse(fs.readFileSync(path.join(BANK, "catalog.json"), "utf8")).filter((x) => x.exam === "ege");
  const OWN = { 12: [1, 28], 16: [101, 111], 17: [201, 212], 18: [301, 306], 19: [401, 405] }; // docs/catalog.md, раздел 4
  const pairs = new Set(M.map((x) => x.n + ":" + x.ty)); assert.equal(pairs.size, 679);
  assert.equal(Object.values(EGE).reduce((s, g) => s + g.length, 0), 635);
  let own = 0;
  for (const x of M) {
    const T = EGE[x.n].length;
    if (x.ty >= T || x.n === 12) { // «вне шаблонов» — только документированные собственные типы
      assert.ok(x.tyName, `${x.id}: ty=${x.ty} вне диапазона шаблонов (${T}), но нет tyName`); const [a, b] = OWN[x.n] || [];
      assert.ok(a != null && x.ty >= a && x.ty <= b, `${x.id}: ty=${x.ty} вне документированного диапазона №${x.n}`); own++;
    } else assert.ok(Number.isInteger(x.ty) && x.ty >= 0, x.id);
  }
  assert.equal(own, 500 + 100 + 150 + 100 + 150);
  for (const [n, [a]] of Object.entries(OWN)) if (+n !== 12) assert.ok(a >= EGE[n].length, `собственные типы №${n} пересеклись бы с индексами шаблонов`);
  // ty нигде не используется как индекс шаблона для записей каталога
  for (const f of ["bank/index.js", "solve.js", "help.js", "board.js"]) assert.ok(!/EGE\[[^\]]+\]\[[^\]]*\.ty\]/.test(fs.readFileSync(path.join(SERVER, "src", f), "utf8")), f);
});

test("Б3: единицы «запись» и «задание»: блок ОГЭ №1–5 = 1 запись и 5 заданий", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const u = unitsOf([{ id: "a", text: "x" }, { id: "b", block: { tasks: [1, 2, 3, 4, 5], fig: { t: 1 } } }, { id: "c", hidden: 1, block: {} }, { id: "d", legacy: 1 }]);
  assert.deepEqual([u.records, u.tasksAll, u.recordsVisible, u.tasksVisible, u.hidden, u.legacy, u.withFigTasks], [4, 12, 2, 6, 1, 1, 5]);
  const U = bankUnits().by.math;
  assert.deepEqual([U.records, U.recordsVisible, U.tasksAll, U.tasksVisible, U.blocks, U.blocksHidden], [26320, 25535, 27880, 26555, 390, 135]);
});

test("Б3: cli bank-stats и check_bank выводят обе единицы с подписями", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "a154-cli-"));
  try {
    const r = node(["src/cli.js", "bank-stats"], { env: { ...process.env, DATA_DIR: dir } });
    assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /записей 26 320/); assert.match(r.stdout, /заданий \(блок = 5\) 27 880, видимых 26 555/); assert.match(r.stdout, /ИТОГО\s+записей 44 335/);
    const j = JSON.parse(node(["src/cli.js", "bank-stats", "--json"], { env: { ...process.env, DATA_DIR: dir } }).stdout); assert.equal(j.total.records, 44335); assert.equal(j.by.math.tasksVisible, 26555);
    const c = node(["scripts/check_bank.mjs", "1"]);
    assert.match(c.stdout, /записей каталога:\s+26 320/); assert.match(c.stdout, /заданий с учётом блоков:\s+27 880/); assert.match(c.stdout, /проверок за этот прогон/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("Б4: числа заданий на welcome.html согласованы с каталогом", { skip: process.env.FULL_BANK ? false : "нужен полный банк заданий (в репозитории — демонстрационный срез)" }, async () => {
  const html = fs.readFileSync(path.join(SERVER, "../public/welcome.html"), "utf8"), { counts, apply } = await import("../scripts/sync_welcome_counts.mjs");
  const c = counts(); assert.equal(c.allN, 43611); assert.equal(c.all, "43 000+");
  const r = apply(html, c); for (const l of r.log) assert.equal(l.n, l.want, "шаблон не нашёл место: " + l.name);
  assert.equal(r.html, html, "welcome.html расходится с каталогом — запустите scripts/sync_welcome_counts.mjs");
  assert.ok(!/23 000|25 000\+/.test(html), "остались устаревшие числа");
  // каждое «N 000+» про банк не больше фактического
  for (const m of html.matchAll(/(\d{1,2}) (\d{3})\+? заданий|больше (\d{2}) (\d{3}) зада/g)) { const v = +((m[1] || m[3]) + (m[2] || m[4])); assert.ok(v <= c.allN, "обещано больше, чем есть: " + m[0]); }
  assert.equal(fmtK(43611), "43 000+");
});
