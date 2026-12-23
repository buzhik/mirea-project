// v154 (A3, A4, В4): таймауты распознавания фото и запасной путь Vision OCR, согласованность чертежа, номер с фото,
// деление урока на части, учёт моделей и стоимости. Реальных вызовов нет: fetch и провайдер подменены.
import test from "node:test"; import assert from "node:assert/strict";
Object.assign(process.env, { AI_PROVIDER: "yandexgpt", VISION_PROVIDER: "yandexgpt", YANDEX_API_KEY: "test", YANDEX_FOLDER_ID: "b1folder", PUBLIC_URL: "http://localhost",
  VISION_MODEL_MS: "120", VISION_OCR_MS: "800", VISION_RESTORE_MS: "800", VISION_TOTAL_MS: "3000" });
const { config } = await import("../src/config.js");
const A = await import("../src/ai.js");
const { recognizeImage, AIError, figConsistency, USAGE, modelsUsed, estimateCost, modelLabel, providers, askJSON, visionRetryWhy } = A;
const { fixPrinted } = await import("../src/solve.js");

const abortable = (o) => new Promise((_, rej) => { const f = () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })); if (o.signal?.aborted) f(); else o.signal?.addEventListener("abort", f); });
const res = (j, st = 200) => ({ status: st, ok: st < 300, text: async () => JSON.stringify(j) });
const chat = (content, usage = { prompt_tokens: 10, completion_tokens: 20 }) => res({ choices: [{ message: { content } }], usage });
let vm = "ok", calls = [], visionAnswers = [];
globalThis.fetch = async (url, o) => {
  const b = o && o.body ? JSON.parse(o.body) : {}, isImg = JSON.stringify(b).includes("image_url");
  if (/ocr\.api/.test(url)) { calls.push("ocr"); if (vm === "allhang") return abortable(o); return res({ result: { textAnnotation: { fullText: "Найдите корень уравнения 2x=8", blocks: [] } } }); }
  if (isImg) { calls.push("model"); if (vm === "hang" || vm === "allhang") return abortable(o); return chat(visionAnswers.length ? visionAnswers.shift() : '{"text":"Задача","fig":"none","data":"","num":0}'); }
  calls.push("restore"); return chat('{"text":"Найдите корень уравнения $2x=8$."}');
};

test("A3: модель не ответила за свой срок — читаем Vision OCR, а не падаем с «слишком много времени»", async () => {
  vm = "hang"; calls = []; const t0 = Date.now();
  const text = await recognizeImage("image/png", "AAAA");
  assert.match(text, /2x=8/); assert.deepEqual(calls, ["model", "ocr", "restore"]);
  assert.ok(Date.now() - t0 < 2500, "уложились в общий срок");
});
test("A3: всё зависло — понятная ошибка в пределах общего срока, а не бесконечное ожидание", async () => {
  vm = "allhang"; calls = []; const was = config.visionTotalMs; config.visionTotalMs = 500; const t0 = Date.now();
  await assert.rejects(recognizeImage("image/png", "AAAA"), (e) => e instanceof AIError && e.code === "upstream_error" && /слишком много времени/.test(e.message));
  assert.ok(Date.now() - t0 < 1500); config.visionTotalMs = was;
});
test("A3: отмена клиентом — cancelled, запасной путь не запускается", async () => {
  vm = "hang"; calls = []; const ctl = new AbortController(); setTimeout(() => ctl.abort(), 30);
  await assert.rejects(recognizeImage("image/png", "AAAA", ctl.signal), (e) => e.code === "cancelled"); assert.ok(!calls.includes("ocr"));
});
test("A3 (ЕГЭ №14): ответ не JSON → один повтор с напоминанием; рисунок сохраняется", async () => {
  vm = "ok"; calls = []; visionAnswers = ["Условие задачи на рисунке…", '{"text":"В кубе $ABCDA_1B_1C_1D_1$ найдите угол.","fig":"space","data":"куб, рёбра равны 1","num":14}'];
  const text = await recognizeImage("image/png", "AAAA"); assert.equal(calls.filter((c) => c === "model").length, 2);
  assert.match(text, /\[Рисунок — объёмная фигура/); assert.match(text, /Номер на фото: 14/);
});
test("A3 (ЕГЭ №14): в условии «на рисунке», а рисунок не описан → повтор с подсказкой", async () => {
  vm = "ok"; calls = []; visionAnswers = ['{"text":"На рисунке изображён график функции. Найдите значение.","fig":"none","data":"","num":0}',
    '{"text":"На рисунке изображён график функции. Найдите значение.","fig":"graph","data":"парабола через (0; 1)","num":0}'];
  const text = await recognizeImage("image/png", "AAAA"); assert.equal(calls.filter((c) => c === "model").length, 2); assert.match(text, /\[Рисунок — график функции/);
  config.visionProvider = "mock"; assert.equal(visionRetryWhy('{"text":"На рисунке","fig":"none"}'), "", "в тестовом режиме не переспрашиваем"); config.visionProvider = "yandexgpt";
});
test("A3 (снимок f1): координата с рисунка расходится с условием → пометка «Проверьте рисунок»", async () => {
  assert.deepEqual(figConsistency("График проходит через точку $(0; 2)$.", "парабола через точки (0; 1), (1; 0), (2; 0)", "graph").length, 1);
  assert.deepEqual(figConsistency("Точка A(−4; −2) — пересечение.", "точка A(−4; −2), (0; −1)", "graph"), []);
  assert.equal(figConsistency("", "график через (1; 2) и (1; 5)", "graph").length, 1, "у графика функции две точки с одним x");
  assert.deepEqual(figConsistency("", "вершины (1; 2) и (1; 5)", "plane"), [], "у чертежа так бывает");
  vm = "ok"; visionAnswers = ['{"text":"График проходит через точку $(0; 2)$. Найдите $f(-2)$.","fig":"graph","data":"парабола через (0; 1), (1; 0), (2; 0)","num":12,"unsure":[]}'];
  assert.match(await recognizeImage("image/png", "AAAA"), /\[Проверьте рисунок: в условии \(0; 2\)/);
  visionAnswers = ['{"text":"Найдите $f(-2)$.","fig":"graph","data":"парабола","num":12,"unsure":["точка на оси y: 1 или 2"]}'];
  assert.match(await recognizeImage("image/png", "AAAA"), /Проверьте рисунок: модель не уверена/);
  visionAnswers = ['{"text":"Найдите $f(-2)$.","fig":"graph","data":"парабола через (0; 2)","num":12,"unsure":[]}'];
  assert.doesNotMatch(await recognizeImage("image/png", "AAAA"), /Проверьте рисунок/);
});
test("A3 (ОГЭ №25 → №16): номер, напечатанный на фото, важнее темы, если банк его подтверждает", () => {
  const M = { nums: [{ exam: "oge", n: 25, score: 0.5 }, { exam: "oge", n: 16, score: 0.31 }, { exam: "oge", n: 15, score: 0.2 }] };
  const d = { math: true, level: "oge", n: 16, grade: 9 };
  assert.equal(fixPrinted(d, 25, M).n, 25, "по банку №25 не хуже — берём номер с фото");
  assert.equal(fixPrinted(d, 0, M).n, 16, "номера на фото нет — как решила модель");
  assert.equal(fixPrinted(d, 25, { nums: [{ exam: "oge", n: 16, score: 0.5 }, { exam: "oge", n: 25, score: 0.1 }] }).n, 16, "банк не подтверждает номер с фото — не трогаем");
  assert.equal(fixPrinted({ math: true, level: "school", n: 0, grade: 7 }, 25, M).level, "school", "школьная задача с номером из учебника не меняется");
  assert.equal(fixPrinted({ math: true, level: "oge", n: 3, grade: 9 }, 2, { nums: [{ exam: "oge", n: 1, score: 0.6 }] }).level, "oge", "ОГЭ №1–5 — один блок, не «другой номер»");
  assert.equal(fixPrinted({ math: true, level: "oge", n: 9, grade: 9 }, 2, { nums: [{ exam: "oge", n: 1, score: 0.6 }] }).n, 1, "напечатан №2, в банке блок №1–5 — берём блок");
  assert.equal(fixPrinted({ math: true, level: "ege", n: 5, grade: 11 }, 25, { nums: [{ exam: "oge", n: 25, score: 0.5 }] }).level, "oge", "№25 бывает только в ОГЭ");
});
test("В4: фактическая модель и стоимость считаются по ответам провайдера", async () => {
  for (const k of Object.keys(USAGE.byModel)) delete USAGE.byModel[k]; USAGE.in = USAGE.out = USAGE.cost = 0;
  // снятая модель из .env заменяется, и в учёт попадает ФАКТИЧЕСКАЯ
  const seen = []; const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); seen.push(b.model); return chat("{}", { prompt_tokens: 1000, completion_tokens: 2000, cost: 0.5 }); };
  await providers.yandexgpt("Q", "complex"); globalThis.fetch = f0;
  assert.deepEqual(modelsUsed(), ["deepseek-v4.1-flash"]); assert.equal(USAGE.byModel["deepseek-v4.1-flash"].out, 2000); assert.equal(USAGE.cost, 0.5);
  assert.equal(modelLabel("gpt-oss-120b/latest"), "deepseek-v4.1-flash");
  const flat = estimateCost(); assert.equal(flat.rub, 0.9, "3000 токенов × 0,3 ₽/1000 (общая ставка)"); assert.equal(flat.actualCost, 0.5);
  config.aiPrice.usdRub = 100; const byM = estimateCost(); config.aiPrice.usdRub = 0;
  assert.equal(byM.rub, Math.round(((1 * 0.002459016 + 2 * 0.00409836) * 100) * 100) / 100, "по тарифу модели в USD × курс");
  for (const k of Object.keys(USAGE.byModel)) delete USAGE.byModel[k];
  assert.match(modelLabel("gpt-oss-120b/latest"), /deepseek-v4.1-flash \(настроена/, "вызовов не было — честно пишем, что модель настроена");
});
test("A4: урок делится на две части и просится параллельно; ответы сливаются", async () => {
  const LES = 'Ты репетитор по математике. Тема урока: «Прогрессия». Верни ТОЛЬКО JSON вида {"th":"…","thfig":[],"ex":[["у","р",null]],"tk":[["з","о",null]],"hw":"…"}.';
  const keep = providers.mock, prov = config.aiProvider, got = []; config.aiProvider = "mock";
  providers.mock = async (prompt, tier, sig, opt) => { got.push({ part: /ЧАСТЬ 1/.test(prompt) ? 1 : /ЧАСТЬ 2/.test(prompt) ? 2 : 0, mt: opt && opt.maxTokens }); await new Promise((r) => setTimeout(r, 150));
    return /ЧАСТЬ 1/.test(prompt) ? { th: "теория", ex: [["у", "р", null]], tk: ["лишнее"] } : { tk: [["з", "о", null]], hw: "дз", th: "лишнее" }; };
  try {
    let t0 = Date.now(); const v = await askJSON(LES, "complex", null, 0); const split = Date.now() - t0;
    assert.deepEqual(got.map((g) => g.part).sort(), [1, 2]); assert.equal(got[0].mt, config.lessonPartMaxTokens);
    assert.ok(split < 260, `две части идут параллельно (${split} мс < суммы 300)`);
    assert.equal(v.th, "теория"); assert.deepEqual(v.tk, [["з", "о", null]]); assert.equal(v.hw, "дз"); assert.deepEqual(v.ex, [["у", "р", null]]);
    // выключено (LESSON_SPLIT=0) — один запрос, как раньше
    config.lessonSplit = false; got.length = 0; t0 = Date.now(); await askJSON(LES, "complex", null, 0).catch(() => {}); assert.equal(got.length >= 1 && got[0].part, 0); assert.ok(Date.now() - t0 >= 140);
  } finally { providers.mock = keep; config.aiProvider = prov; config.lessonSplit = true; }
});
test("A4: лимит токенов части урока доходит до запроса к модели; у DeepSeek reasoning_effort — только если задан", async () => {
  const bodies = []; const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { bodies.push(JSON.parse(o.body)); return chat("{}"); };
  try { await providers.yandexgpt("Q", "complex", undefined, { maxTokens: 10000 }); assert.equal(bodies[0].max_tokens, 10000); assert.ok(!("reasoning_effort" in bodies[0]));
    config.yandex.deepseekEffort = "low"; await providers.yandexgpt("Q", "complex"); assert.equal(bodies[1].reasoning_effort, "low"); assert.equal(bodies[1].max_tokens, 16000); }
  finally { globalThis.fetch = f0; config.yandex.deepseekEffort = ""; }
});
