// v77: проверка «фото → номер» по всем номерам банка настоящей нейросетью.
// В aicheck/photos/ — по одной картинке на каждый номер ЕГЭ профиль (1–19, формат 2027) и ОГЭ (1–25), как скриншот из сборника.
// v152.2: снимки старых №6 и №17 (в ЕГЭ-2027 их нет) — в photos/legacy-2026, в проверку не входят;
// запись без файла (заготовка, например ege-12-2027) выводится как «нет снимка» и в долю верных не считается.
// Для каждой: нейросеть читает фото (как кнопка «Фото» во вкладке «Решение с ИИ»), затем «Разобрать задачу».
// Отчёт — в DATA_DIR/ai-photos.txt. Запуск: node src/cli.js ai-photos [ege|oge] [номер]
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";
import { recognizeImage, USAGE, modelsUsed, estimateCost, yaModel } from "../ai.js";
import { runSolve } from "../solve.js";
import { coreText, figKind, figNums, printedNum, FIG_LABEL } from "../fig.js";
import { resolvePrintedNum, describePrinted } from "../bank/fipi19.js"; // v154: номер на снимке → утверждённая структура (19 заданий)

const HERE = path.join(path.dirname(new URL(import.meta.url).pathname), "photos");
const norm = (s) => String(s || "").toLowerCase().replace(/ё/g, "е").replace(/\\(left|right|displaystyle|dfrac|tfrac|frac)/g, "").replace(/[\s${}\\]/g, "");
const sim = (a, b) => { const A = norm(a), B = norm(b); if (!A || !B) return 0; const m = new Map(); for (let i = 0; i < A.length - 1; i++) { const k = A.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); }
  let x = 0; for (let i = 0; i < B.length - 1; i++) { const k = B.slice(i, i + 2), v = m.get(k); if (v) { x++; m.set(k, v - 1); } } return (2 * x) / (A.length + B.length - 2 || 1); };
const nm = (ex, n) => `${ex === "oge" ? "ОГЭ" : "ЕГЭ"} №${ex === "oge" && n <= 5 ? "1–5" : n}`;

export async function runPhotoCheck(exam = "", num = 0, log = console.log, opts = {}) {
  const all = opts.index || JSON.parse(fs.readFileSync(path.join(HERE, "index.json"), "utf8")); // opts.index — для тестов
  const sel = all.filter((x) => (!exam || x.exam === exam) && (!num || x.n === +num));
  const list = sel.filter((x) => fs.existsSync(path.join(HERE, x.file))), missing = sel.filter((x) => !list.includes(x));
  const OUT = [], say = (s) => { OUT.push(s); log(s); }, res = [];
  const head = (used) => `Фото → номер: ${list.length} снимков (${new Date().toLocaleString("ru-RU")}), модель фото: ${used}`;
  // v154: в заголовок попадает модель, которая ФАКТИЧЕСКИ ответила (после прогона), а не настроенная; пока идёт прогон — настроенная с пометкой
  const confModel = yaModel(config.yandex.visionModel === "ocr" ? "Vision OCR" : config.yandex.visionModel || "qwen3.6-35b-a3b");
  say(head(`${confModel} (настроена; фактическая — в конце отчёта)`));
  const U0 = { in: USAGE.in, out: USAGE.out, cost: USAGE.cost, byModel: JSON.parse(JSON.stringify(USAGE.byModel)) };
  for (const it of list) {
    const want = nm(it.exam, it.n), t0 = Date.now(); let r = { file: it.file, want, ok: false, note: "" };
    try {
      const text = await recognizeImage("image/png", fs.readFileSync(path.join(HERE, it.file)).toString("base64"));
      const s = sim(coreText(text), it.text), k = figKind(text), pn = printedNum(text);
      const { value: v } = await runSolve({ action: "find", text });
      const n = it.exam === "oge" && it.n <= 5 ? 1 : it.n, okN = v.level === it.exam && v.n === n;
      // v154: напечатанный на снимке номер у ЕГЭ может быть из старого проекта (20 заданий) — сверяем не «напечатано = ожидали», а через таблицу 20 → 19
      const pr = it.exam === "ege" ? resolvePrintedNum(pn, coreText(text), { allow: figNums(k) }) : null, pnTxt = pr && pr.format !== "none" ? describePrinted(pr) : "";
      const pnOk = !pr || pr.format === "none" || (pr.format === "ambiguous" ? pr.options.some((c) => c.n === it.n) : pr.n === it.n);
      r = { ...r, ok: okN, pnOk, pr, got: v.label || "—", sim: Math.round(s * 100), kind: FIG_LABEL[k] || (it.fig ? "рисунок не понят" : "без рисунка"), pn, type: v.bank && v.bank.ty != null ? (it.ty == null ? "тип найден (в наборе не задан, не сравнивается)" : v.bank.ty === it.ty ? "тот же тип" : "другой тип") : "тип не найден" };
      say(`${okN ? "OK      " : "ПРОБЛЕМА"} ${it.file}: ожидали ${want} → ${r.got} · ${r.type} · текст ${r.sim}% · рисунок: ${r.kind} · номер на фото: ${pn || "—"}${pnTxt ? ` (${pnTxt}${pnOk ? "" : "; НЕ СОВПАЛ с ожидаемым №" + it.n})` : ""} · ${((Date.now() - t0) / 1000).toFixed(1)} с`);
      if (!okN || s < 0.75) say(`         прочитано: ${text.replace(/\s+/g, " ").slice(0, 400)}`);
    } catch (e) { r.note = e.message; say(`ОШИБКА   ${it.file}: ${e.message}`); }
    res.push(r);
  }
  for (const it of missing) say(`НЕТ СНИМКА ${it.file}: ${nm(it.exam, it.n)} (${it.id}) — файл ещё не добавлен, в проверку не входит`);
  const ok = res.filter((x) => x.ok).length;
  say(""); say(`Проверено снимков: ${res.length}${missing.length ? `; нет снимка: ${missing.length} (${missing.map((x) => nm(x.exam, x.n)).join(", ")})` : ""}`); say(`ИТОГО: номер верный в ${ok} из ${res.length}; текст прочитан почти дословно (≥ 90%) в ${res.filter((x) => x.sim >= 90).length}; рисунок понят в ${res.filter((x) => x.kind && !/не понят/.test(x.kind)).length}; напечатанный номер сопоставлен с ожидаемым (19 заданий) в ${res.filter((x) => x.pnOk).length}.`);
  // v154: расход считаем по разнице с началом прогона; модель — фактически ответившая
  const D = { in: USAGE.in - U0.in, out: USAGE.out - U0.out, cost: USAGE.cost - U0.cost, byModel: {} };
  for (const [m, r] of Object.entries(USAGE.byModel)) { const b = U0.byModel[m] || { calls: 0, in: 0, out: 0, cost: 0 }; if (r.calls - b.calls) D.byModel[m] = { calls: r.calls - b.calls, in: r.in - b.in, out: r.out - b.out, cost: r.cost - b.cost }; }
  const used = Object.entries(D.byModel).sort((a, b) => b[1].calls - a[1].calls).map(([m, r]) => `${m} (${r.calls})`).join(", ") || "вызовов моделей не было";
  OUT[0] = head(used);
  const E = estimateCost(D);
  say(`Фактически отработали модели: ${used}.`);
  say(`Расход: ${D.in} токенов запроса + ${D.out} ответа; оценка по тарифу ≈ ${E.rub.toFixed(1)} ₽${E.actualCost ? `; фактическая стоимость по данным API: ${E.actualCost}` : "; API фактическую стоимость не вернул"} (фото через Vision OCR тарифицируются отдельно).`);
  const file = path.join(config.dataDir || process.env.DATA_DIR || ".", "ai-photos.txt");
  try { fs.writeFileSync(file, OUT.join("\n")); } catch {}
  return { file, res };
}
