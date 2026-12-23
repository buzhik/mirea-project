// v152.2: набор фото для ai-photos — в нумерации ЕГЭ-2027 (19 заданий). Нейросеть не вызывается.
import test from "node:test"; import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-ph2027-")); process.env.AI_PROVIDER = "mock";
const { bankById, isHidden } = await import("../src/bank/index.js");
const { GONE, isGoneId } = await import("../src/bank/fipi19.js");
const HERE = path.join(path.dirname(new URL(import.meta.url).pathname), "../src/aicheck/photos");
const idx = JSON.parse(fs.readFileSync(path.join(HERE, "index.json"), "utf8")), ege = idx.filter((x) => x.exam === "ege");
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();

test("каждый снимок ЕГЭ ссылается на задание каталога с тем же номером, номера 1–19, снятых нет", () => {
  assert.ok(ege.length >= 19);
  for (const x of ege) {
    assert.ok(Number.isInteger(x.n) && x.n >= 1 && x.n <= 19, `${x.file}: номер ${x.n}`);
    const t = bankById(x.id); assert.ok(t, `${x.file}: нет задания ${x.id}`);
    assert.equal(t.exam, "ege", x.file); assert.equal(t.n, x.n, `${x.file}: номер в каталоге ${t.n}, в index.json ${x.n}`);
    assert.equal(t.ty, x.ty, `${x.file}: тип`); assert.ok(!isHidden(t) && !isGoneId(x.id), `${x.file}: задание снято (${x.id})`);
    assert.equal(norm(t.text), norm(x.text), `${x.file}: текст не совпадает с каталогом`);
  }
  assert.deepEqual([...new Set(ege.map((x) => x.n))].sort((a, b) => a - b), Array.from({ length: 19 }, (_, i) => i + 1), "по одному снимку на каждый номер 1–19");
  assert.equal(new Set(ege.map((x) => x.file)).size, ege.length, "имена файлов не повторяются");
});
test("файлы на месте (v154: снимок №12 добавлен); снимки старых №6 и №17 — вне проверки", () => {
  const miss = ege.filter((x) => !fs.existsSync(path.join(HERE, x.file))).map((x) => x.file);
  assert.deepEqual(miss, [], `нет файлов: ${miss}`);
  const leg = JSON.parse(fs.readFileSync(path.join(HERE, "legacy-2026/index.json"), "utf8"));
  assert.deepEqual(leg.map((x) => x.n).sort(), [...GONE].sort()); for (const x of leg) assert.ok(fs.existsSync(path.join(HERE, "legacy-2026", x.file)));
  assert.ok(!ege.some((x) => x.was && GONE.has(x.was.n)));
});
test("runPhotoCheck: запись без файла — «нет снимка» и не считается (на заглушке нейросети)", async () => {
  // v154: снимок №12 теперь есть, поэтому заготовку без файла подставляем явно (opts.index)
  const { runPhotoCheck } = await import("../src/aicheck/photos.js"); const lines = [];
  const stub = [{ ...ege.find((x) => x.n === 12), file: "ege-12-2027.png.missing" }];
  const r = await runPhotoCheck("ege", 12, (s) => lines.push(s), { index: stub });
  assert.equal(r.res.length, 0); assert.ok(lines.some((s) => /НЕТ СНИМКА ege-12-2027\.png\.missing/.test(s))); assert.ok(lines.some((s) => /Проверено снимков: 0; нет снимка: 1/.test(s)));
});
