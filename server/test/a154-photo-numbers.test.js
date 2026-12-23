// v154 (A2): номер, напечатанный на снимке ЕГЭ профиль → утверждённая структура ЕГЭ-2027 (19 заданий).
// Снимки бывают из старого проекта (20 заданий, ege20) и из утверждённого формата (19, ege19): формат определяем по содержанию.
// Нейросеть не вызывается: только чистые функции и заглушка провайдера.
import test from "node:test"; import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-a154pn-")); process.env.AI_PROVIDER = "mock";
const F = await import("../src/bank/fipi19.js"), { printedNum, withFig, coreText, figNums, figKind } = await import("../src/fig.js");
const { OLD2NEW, GONE, NEW2OLD, resolvePrintedNum: R, reconcileNum, describePrinted, topicScore } = F;
const HERE = path.join(path.dirname(new URL(import.meta.url).pathname), "../src/aicheck/photos");
const idx = JSON.parse(fs.readFileSync(path.join(HERE, "index.json"), "utf8")).filter((x) => x.exam === "ege");
const T = Object.fromEntries(idx.map((x) => [x.n, x])); // по снимку на каждый номер 1–19 (тексты из каталога)
const EXTREMUM = "Найдите точку минимума функции $y=9+3x^2-2x^3$.";
const GONE_TEXT = { 6: "Случайная величина $X$ задана законом распределения (см. таблицу). Найдите математическое ожидание $E(X)$.", 17: "Из квадратного листа жести со стороной 12 см изготавливают коробку. Найдите наибольший объём коробки." };

test("таблицы: OLD2NEW покрывает 1–20, GONE = {6, 17}, обратная таблица без снятых", () => {
  assert.deepEqual(Object.keys(OLD2NEW).map(Number), Array.from({ length: 20 }, (_, i) => i + 1));
  assert.deepEqual([...GONE].sort((a, b) => a - b), [6, 17]);
  assert.equal(new Set(Object.values(OLD2NEW)).size, 18, "18 номеров из старых; №12 в таблице нет — это новые задания (экстремум по формуле, newNum)");
  assert.equal(F.newNum(9, EXTREMUM, false), 12); assert.equal(F.newNum(9, "На рисунке график производной", true), 8);
  assert.equal(NEW2OLD[16], 13); assert.equal(NEW2OLD[6], 7); assert.equal(NEW2OLD[19], 20); assert.equal(NEW2OLD[5], 5);
});

test("все 19 номеров, формат 2027 (напечатан новый номер): номер не сдвигается", () => {
  for (let n = 1; n <= 19; n++) {
    const r = R(n, T[n].text, { hasFig: T[n].fig });
    if (n <= 5) { assert.equal(r.format, "same"); assert.equal(r.n, n); continue; }
    // допустим «неоднозначно», но только с обоими вариантами и без молчаливого выбора неверного
    if (r.format === "ambiguous") { assert.ok(r.check && r.n === 0 && r.options.some((c) => c.n === n), `№${n}: ${JSON.stringify(r)}`); continue; }
    assert.equal(r.format, "ege19", `№${n}`); assert.equal(r.n, n);
  }
});

test("все 19 номеров, старый формат (20 заданий): напечатанный номер на 1 больше → правильный номер 19", () => {
  let sure = 0;
  for (let n = 1; n <= 19; n++) {
    const printed = n === 12 ? 9 : NEW2OLD[n]; // №12 — новые задания; на снимках старого проекта это экстремум по формуле, напечатанный как №9
    const text = n === 12 ? EXTREMUM : T[n].text, r = R(printed, text, { hasFig: n === 12 ? false : T[n].fig });
    if (n <= 5) { assert.equal(r.n, n); continue; }
    if (r.format === "ambiguous") { assert.ok(r.check && r.options.some((c) => c.n === n), `№${n}: ${JSON.stringify(r)}`); continue; }
    assert.equal(r.format, "ege20", `№${n}`); assert.equal(r.n, n, `напечатано ${printed}`); sure++;
  }
  assert.ok(sure >= 11, `формат по содержанию определён уверенно только в ${sure} номерах`);
});

test("ни один номер не даёт уверенного, но неверного ответа (оба формата, все номера 6–19)", () => {
  for (let n = 6; n <= 19; n++) for (const [printed, text, fig] of [[n, T[n].text, T[n].fig], [n === 12 ? 9 : NEW2OLD[n], n === 12 ? EXTREMUM : T[n].text, n === 12 ? false : T[n].fig]]) {
    const r = R(printed, text, { hasFig: fig }); if (r.format === "ambiguous") continue; assert.equal(r.n, n, `напечатано ${printed}, ожидали №${n}: ${JSON.stringify(r)}`);
  }
});

test("снятые №6 и №17 старого проекта: в экзамене такого номера нет, помечаем «проверьте»", () => {
  for (const p of [6, 17]) {
    const r = R(p, GONE_TEXT[p]); assert.equal(r.format, "ege20", `№${p}`); assert.equal(r.gone, true); assert.equal(r.check, true);
    assert.equal(r.n, OLD2NEW[p], "считается как №5 / №16 (так открываются старые ДЗ)"); assert.match(describePrinted(r), /такого номера нет/);
  }
  // №6 в 2027 — уравнение: тот же напечатанный номер при другом содержании — новый формат
  assert.equal(R(6, "Найдите корень уравнения $\\log_7(1-x)=\\log_75$.").format, "ege19");
  assert.equal(R(17, T[17].text).format, "ege19"); assert.equal(R(17, T[17].text).n, 17);
});

test("граница: №12 «экстремум функции» — в 2027 это №12, в старом проекте напечатан как №9", () => {
  assert.equal(topicScore(EXTREMUM, 12), 2); assert.equal(topicScore("На рисунке изображён график функции y=f(x). Найдите точку максимума", 12), 0);
  const a = R(12, EXTREMUM); assert.deepEqual([a.format, a.n], ["ege19", 12]);
  const b = R(9, EXTREMUM); assert.deepEqual([b.format, b.n], ["ege20", 12]);
  // №12 старого проекта — график функции на рисунке → новый №11, а не №12
  const c = R(12, "На рисунке изображён график функции $f(x)=ax^2+bx+c$. Найдите значение $f(-3)$.", { hasFig: true, allow: figNums("graph") });
  assert.deepEqual([c.format, c.n], ["ege20", 11]);
  // №20 бывает только в проекте из 20 заданий
  assert.deepEqual([R(20, "а) Можно ли вычеркнуть цифры").format, R(20, "x").n], ["ege20", 19]);
});

test("неоднозначно → безопасный режим: оба варианта, n не выбирается, есть пометка", () => {
  const r = R(13, "Найдите значение $x$."); assert.equal(r.format, "ambiguous"); assert.equal(r.check, true); assert.equal(r.n, 0);
  assert.deepEqual(r.options.map((c) => [c.format, c.n]), [["ege19", 13], ["ege20", 16]]);
  assert.match(describePrinted(r), /проверьте номер.*№13.*№16/);
  const rc = reconcileNum(15, r); assert.equal(rc.n, 15, "номер модели не затираем"); assert.equal(rc.check, true);
});

test("нет номера / номер вне 1–20 → none; 1–5 одинаковы в обоих форматах", () => {
  for (const p of [0, 21, 99, NaN, undefined, -3]) assert.equal(R(p, "текст").format, "none");
  for (let p = 1; p <= 5; p++) assert.deepEqual([R(p, "что угодно").format, R(p, "что угодно").n, R(p, "что угодно").check], ["same", p, false]);
});

test("reconcileNum: модель взяла напечатанный номер старого проекта «как есть» (сдвиг на 1) — исправляем по таблице", () => {
  const text = "Решите неравенство $2^x>1$.", r = R(16, text); assert.equal(r.n, 15);
  assert.deepEqual(reconcileNum(16, r, text), { n: 15, check: false, note: describePrinted(r) }); // «ЕГЭ №16 → №15» — верный результат для снимка старого проекта
  assert.equal(reconcileNum(15, r, text).n, 15); assert.equal(reconcileNum(15, r, text).check, false);
  // модель назвала другой номер, не совпадающий и с напечатанным, — не трогаем, но просим проверить
  const x = reconcileNum(9, r, text); assert.equal(x.n, 9); assert.equal(x.check, true);
  // номер модели совпал с напечатанным, и тема этому номеру подходит — оставляем
  assert.equal(reconcileNum(16, R(16, T[16].text), T[16].text).n, 16);
});

test("разбор ответа модели: «[Номер на фото: N]» из строки с рисунком и номером", () => {
  const raw = withFig("Решите неравенство $2^x>1$.", "", "", 16); assert.equal(printedNum(raw), 16); assert.equal(coreText(raw), "Решите неравенство $2^x>1$.");
  const g = withFig("На рисунке изображён график функции.", "graph", "парабола через (0;2)", 12); assert.equal(printedNum(g), 12); assert.equal(figKind(g), "graph");
  assert.equal(printedNum("без номера"), 0); assert.equal(printedNum("[Номер на фото: 40]"), 40); assert.equal(printedNum(withFig("текст", "", "", 99)), 0, "номера вне 1–25 не пишем");
});

test("runSolve find: неясный формат → numCheck («проверьте номер»); на ясном формате пометки нет (заглушка нейросети)", async () => {
  const { runSolve } = await import("../src/solve.js");
  const amb = (await runSolve({ action: "find", text: "Найдите значение $\\log_2 x+\\log_2 (x-3)$, если $x=4$.\n[Номер на фото: 13]" })).value;
assert.equal(amb.level, "ege"); assert.match(amb.numCheck || "", /проверьте номер/);
  const ok = (await runSolve({ action: "find", text: "Решите неравенство $\\log_{x}(3x^2-7x+5)\\ge 1$.\n[Номер на фото: 16]" })).value;
  assert.ok(!ok.numCheck, `пометка не нужна: ${ok.numCheck}`);
assert.equal(ok.level, "ege"); assert.equal(ok.n, 15, "снимок старого проекта №16 → №15 в ЕГЭ-2027");
});

test("набор снимков: есть ege-12-2027.png (формат 2027, напечатано 12), без пометки «ещё не добавлен»", () => {
  const x = T[12]; assert.equal(x.file, "ege-12-2027.png"); assert.ok(!x.todo); assert.ok(fs.existsSync(path.join(HERE, x.file)));
  const buf = fs.readFileSync(path.join(HERE, x.file)); assert.equal(buf.subarray(1, 4).toString(), "PNG"); assert.ok(buf.length > 1000);
});

test("aicheck/run.js: ожидания в нумерации 2027, старых номеров (№16 для неравенства, №12/№9 для графиков) нет", () => {
  const s = fs.readFileSync(path.join(HERE, "../run.js"), "utf8");
  assert.doesNotMatch(s, /неравенство \(№16\)|тригонометрия \(№14\)|стереометрия \(№15\)|ЕГЭ №16", "Решите/);
  assert.match(s, /"f1-ege12\.png", "graph", "ege", 11,/); assert.match(s, /"f3-ege9\.png", "graph", "ege", 8,/);
});
