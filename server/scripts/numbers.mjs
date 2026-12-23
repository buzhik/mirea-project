// v154: «паспорт чисел» для ВКР — генерирует docs/NUMBERS.md из кода и данных (ничего не вписано руками).
// Запуск:  cd server && node --disable-warning=ExperimentalWarning scripts/numbers.mjs [--static] [--out=путь] [--check]
//   --static     не гонять тесты, а грубо посчитать test(...) по файлам набора (занижает: тесты в циклах не видны). По умолчанию набор прогоняется целиком (~2–3 мин),
//                число тестов и успешных берётся из его вывода
//   --out=путь   куда писать (по умолчанию docs/NUMBERS.md)
//   --check      ничего не писать, а сравнить с существующим файлом: код выхода 1, если числа разошлись (для сверки цифр ВКР)
// Дата и время в файл не пишутся, чтобы повторный запуск на тех же данных давал тот же файл.
import os from "node:os"; import path from "node:path"; import fs from "node:fs"; import { spawnSync } from "node:child_process";

const SRV = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), ROOT = path.resolve(SRV, "..");
const args = process.argv.slice(2), has = (f) => args.includes(f), val = (k) => (args.find((a) => a.startsWith(k + "=")) || "").slice(k.length + 1);
const OUT = val("--out") || path.join(ROOT, "docs", "NUMBERS.md");
const read = (p) => fs.readFileSync(p, "utf8");
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); // 44 335 с неразрывным пробелом

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "numbers-")); process.env.DATA_DIR = DATA; process.env.AI_PROVIDER = "mock";
const { config } = await import(SRV + "/src/config.js");
await import(SRV + "/src/bank/index.js");
const { EGE } = await import(SRV + "/src/bank/ege.js"); const { OGE } = await import(SRV + "/src/bank/oge.js");
const { providers } = await import(SRV + "/src/ai.js");

// ---------- версия ----------
const sw = read(path.join(ROOT, "public", "sw.js")), version = (sw.match(/const V = "tutor-v([\d.]+)"/) || [])[1] || "?";
const pkg = JSON.parse(read(path.join(SRV, "package.json")));

// ---------- каталог ----------
const catFiles = [["math", "catalog.json"], ["rus", "rus-catalog.json"], ["inf", "inf-catalog.json"]];
const SUBJ_TITLE = { math: "Математика", rus: "Русский язык", inf: "Информатика" };
const cat = {}, byExam = {}, types = new Map();
for (const [subj, f] of catFiles) {
  const L = JSON.parse(read(path.join(SRV, "src", "bank", f)));
  const c = { records: L.length, hidden: 0, legacy: 0, blocks: 0, visibleBlocks: 0, visibleRecords: 0, visibleTasks: 0, allTasks: 0 };
  for (const it of L) {
    const tasks = it.block ? it.block.tasks.length : 1, hid = !!it.hidden, leg = !!it.legacy && !hid;
    c.allTasks += tasks; if (it.block) c.blocks++; if (hid) c.hidden++; if (leg) c.legacy++;
    if (!hid && !it.legacy) { c.visibleRecords++; c.visibleTasks += tasks; if (it.block) c.visibleBlocks++; }
    const e = (byExam[it.exam] ||= { records: 0, hidden: 0, legacy: 0, types: new Set(), nums: new Set() }); e.records++; if (hid) e.hidden++; else if (it.legacy) e.legacy++;
    e.types.add(it.n + ":" + (it.ty ?? 0)); e.nums.add(it.n);
  }
  cat[subj] = c;
}
const sum = (k) => Object.values(cat).reduce((s, c) => s + c[k], 0);
const tplOf = (B) => Object.values(B).reduce((s, a) => s + a.length, 0);
const tplEge = tplOf(EGE), tplOge = tplOf(OGE);

// ---------- тесты ----------
const testScript = pkg.scripts.test, testArgs = testScript.split(/\s+/).filter((x) => /^test\/.+\.js$/.test(x));
const testFiles = []; for (const a of testArgs) { if (a.includes("*")) { const rx = new RegExp("^" + a.replace(/^test\//, "").replace(/\./g, "\\.").replace(/\*/g, ".*") + "$"); for (const f of fs.readdirSync(path.join(SRV, "test")).sort()) if (rx.test(f)) testFiles.push("test/" + f); } else testFiles.push(a); }
const staticCount = (f) => (read(path.join(SRV, f)).match(/^\s*(?:await\s+)?test\(\s*[`"']/gm) || []).length;
let tests = { files: testFiles.length, count: testFiles.reduce((s, f) => s + staticCount(f), 0), source: "ГРУБО, статический подсчёт test(...) по файлам из npm test — занижает; для точного числа запустите без --static", pass: null, fail: null };
if (!has("--static")) {
  const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--test", "--test-force-exit", ...testFiles], { cwd: SRV, encoding: "utf8", maxBuffer: 1 << 28 });
  for (const m of (r.stdout + "").matchAll(/^not ok \d+ - (.+)$/gm)) console.error("ПАДАЕТ: " + m[1]);
  const g = (k) => +((r.stdout.match(new RegExp("^# " + k + " (\\d+)", "m")) || [])[1] ?? NaN);
  if (!Number.isNaN(g("tests"))) tests = { ...tests, count: g("tests"), pass: g("pass"), fail: g("fail"), source: "реальный прогон node --test (строки «# tests», «# pass», «# fail»)" };
}
// ---------- e2e ----------
const e2e = read(path.join(ROOT, "e2e", "run.mjs")), steps = [...e2e.matchAll(/^await step\("([^"]+)"/gm)].map((m) => m[1]);

// ---------- ИИ: провайдеры, модели, лимиты ----------
const aiSrc = read(path.join(SRV, "src", "ai.js")), essaySrc = read(path.join(SRV, "src", "essay.js"));
const arr = (src, name) => { const m = src.match(new RegExp("const " + name + " = \\[([^\\]]*)\\]")); return m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : []; };
const cst = (src, name) => { const m = src.match(new RegExp("const " + name + " = (\\d+)")); return m ? +m[1] : null; };
const YA_MAIN = arr(aiSrc, "YA_MAIN"), YA_LIGHT = arr(aiSrc, "YA_LIGHT");
const AI_PER_ESSAY = cst(essaySrc, "AI_PER_ESSAY"), PER_DAY = cst(essaySrc, "PER_DAY");
const tiers = ["free", "pro", "max", "ultima"];
const TIER_RU = { free: "Старт (бесплатно)", pro: "Pro", max: "Максимум", ultima: "Ультима" };

const L = [];
const p = (s = "") => L.push(s);
p("# Паспорт чисел Scorly");
p();
p("Файл создаётся автоматически: `cd server && node --disable-warning=ExperimentalWarning scripts/numbers.mjs` (по умолчанию с реальным прогоном всего набора тестов, 2–3 минуты; `--static` — без прогона, число тестов приблизительное).");
p("Все числа взяты из кода и данных; руками здесь ничего не вписано. Сверка с уже записанным файлом: `... scripts/numbers.mjs --check`.");
p();
p("## Версия");
p(`- Версия Scorly: **${version}** (из \`public/sw.js\`, константа V); версия пакета сервера: ${pkg.version}`);
p(`- Node.js: ${pkg.engines.node}; зависимостей npm нет`);
p();
p("## Каталог заданий");
p("Единицы: **запись** — одна строка каталога (блок ОГЭ №1–5 — одна запись); **задание** — отдельная задача (в блоке их несколько). Скрытые (`hidden`) и устаревшие (`legacy`) записи в списках, генераторе и пробниках не показываются, но открываются по коду выданного ДЗ.");
p();
p("| Предмет | Записей всего | Скрытых (hidden) | Устаревших (legacy) | Видимых записей | Блоков ОГЭ (видимых) | Видимых заданий | Заданий всего |");
p("|---|---:|---:|---:|---:|---:|---:|---:|");
for (const [s, c] of Object.entries(cat)) p(`| ${SUBJ_TITLE[s]} | ${fmt(c.records)} | ${fmt(c.hidden)} | ${fmt(c.legacy)} | ${fmt(c.visibleRecords)} | ${fmt(c.visibleBlocks)} | ${fmt(c.visibleTasks)} | ${fmt(c.allTasks)} |`);
p(`| **Итого** | **${fmt(sum("records"))}** | ${fmt(sum("hidden"))} | ${fmt(sum("legacy"))} | ${fmt(sum("visibleRecords"))} | ${fmt(sum("visibleBlocks"))} | ${fmt(sum("visibleTasks"))} | ${fmt(sum("allTasks"))} |`);
p();
p("По экзаменам (тип = пара «номер задания : значение ty» в каталоге):");
p();
p("| Экзамен | Записей | Скрытых | Устаревших | Номеров | Типов |");
p("|---|---:|---:|---:|---:|---:|");
for (const [ex, e] of Object.entries(byExam)) p(`| ${ex} | ${fmt(e.records)} | ${fmt(e.hidden)} | ${fmt(e.legacy)} | ${e.nums.size} | ${e.types.size} |`);
p();
p(`Шаблоны-генераторы (функции в \`server/src/bank/\`, которые порождают задание «на лету»): ЕГЭ профиль — **${tplEge}**, ОГЭ — **${tplOge}**.`);
{ // номера ЕГЭ профиль, у которых значение ty выходит за число шаблонов (считается по данным, не вписано)
  const mx = {}; for (const it of JSON.parse(read(path.join(SRV, "src", "bank", "catalog.json")))) if (it.exam === "ege") mx[it.n] = Math.max(mx[it.n] ?? -1, it.ty ?? 0);
  const out = Object.keys(mx).map(Number).sort((a, b) => a - b).filter((n) => mx[n] >= (EGE[n]?.length || 0)).map((n) => `№${n} (макс. ty ${mx[n]}, шаблонов ${EGE[n]?.length || 0})`);
  p(`Типов у ЕГЭ профиль в каталоге (${byExam.ege.types.size}) больше, чем шаблонов (${tplEge}). Номера, где значение \`ty\` выходит за число шаблонов номера: ${out.join("; ") || "нет"}.${fs.existsSync(path.join(ROOT, "docs", "catalog.md")) ? " Пояснение — в `docs/catalog.md`." : ""}`); }
p();
p("## Тесты");
p(`- Файлов в наборе \`npm test\`: **${tests.files}**`);
p(`- Тестов: **${tests.count}** (${tests.source})${tests.pass != null ? `; успешно ${tests.pass}, упало ${tests.fail}` : ""}`);
p(`- Сквозных (e2e, Playwright) шагов: **${steps.length}** — по числу \`await step(...)\` в \`e2e/run.mjs\``);
p();
p("<details><summary>Список e2e-шагов</summary>");
p();
for (const s of steps) p(`- ${s}`);
p();
p("</details>");
p();
p("## Провайдеры ИИ");
p(`- Реализованы в \`server/src/ai.js\` (\`providers\`): ${Object.keys(providers).map((k) => `\`${k}\``).join(", ")}; выбираются переменной \`AI_PROVIDER\` (по умолчанию \`${config.aiProvider}\`), распознавание фото — \`VISION_PROVIDER\` (по умолчанию тот же).`);
p(`- Yandex AI Studio, модели по умолчанию (config.js): сложные задачи \`${config.yandex.modelComplex}\`, основные \`${config.yandex.modelDefault}\`, лёгкие (подсказки) \`${config.yandex.modelLight}\`; фото — \`${config.yandex.visionModel || "qwen3.6-35b-a3b (если не задано)"}\` + Yandex Vision OCR.`);
p(`- Цепочка запасных моделей (YA_MAIN): ${YA_MAIN.map((m) => `\`${m}\``).join(" → ") || "—"}; для лёгких (YA_LIGHT): ${YA_LIGHT.map((m) => `\`${m}\``).join(" → ") || "—"}.`);
p(`- Anthropic: \`${config.anthropic.modelComplex}\`, \`${config.anthropic.modelDefault}\`; GigaChat: \`${config.gigachat.modelComplex}\`, \`${config.gigachat.modelDefault}\`.`);
p();
p("## Лимиты");
p(`- Предварительных ИИ-проверок одного сочинения (AI_PER_ESSAY): **${AI_PER_ESSAY}**`);
p(`- Сочинений от одного ученика в сутки (PER_DAY в essay.js): **${PER_DAY}**`);
p(`- Запросов к ИИ в минуту на пользователя (aiPerMinute): **${config.aiPerMinute}**; одновременных (aiConcurrent): **${config.aiConcurrent}**`);
p(`- Таймаут запроса к ИИ (aiTimeoutMs): **${fmt(config.aiTimeoutMs)} мс**`);
p(`- Помощник (лёгкая модель), запросов в день: ${tiers.map((t) => `${TIER_RU[t]} — ${config.helpPerDay[t]}`).join("; ")}; в месяц: ${tiers.map((t) => `${TIER_RU[t]} — ${config.helpPerMonth[t]}`).join("; ")}`);
p(`- Сильная нейросеть («генерации»), в день: ${tiers.map((t) => `${TIER_RU[t]} — ${config.genPerDay[t]}`).join("; ")}; в месяц: ${tiers.map((t) => `${TIER_RU[t]} — ${config.genPerMonth[t]}`).join("; ")}`);
p(`- Задания генератора в месяц: ${tiers.map((t) => `${TIER_RU[t]} — ${fmt(config.limits[t].tasks)}`).join("; ")}; учеников: ${tiers.map((t) => `${TIER_RU[t]} — ${config.limits[t].students}`).join("; ")}`);
p(`- Фото задач в месяц: ${tiers.map((t) => `${TIER_RU[t]} — ${config.limits[t].photos}`).join("; ")}; решения: ${tiers.map((t) => `${TIER_RU[t]} — ${config.limits[t].solve}`).join("; ")}; поиск: ${tiers.map((t) => `${TIER_RU[t]} — ${config.limits[t].search}`).join("; ")}; уроки: ${tiers.map((t) => `${TIER_RU[t]} — ${config.limits[t].lessons}`).join("; ")}`);
p(`- Бесплатных страниц банка (по 20 заданий): ${config.bankFreePages}; пробный период: ${config.trialDays} дн.`);
p();
p("## Тарифы (₽, config.js)");
p();
p("| Тариф | В месяц | В год |");
p("|---|---:|---:|");
p(`| Pro | ${config.priceMonth} | ${fmt(config.priceYear)} |`);
p(`| Максимум | ${config.priceMaxMonth} | ${fmt(config.priceMaxYear)} |`);
p(`| Ультима | ${config.priceUltimaMonth} | ${fmt(config.priceUltimaYear)} |`);
p();
p("## Команды воспроизведения");
p("Все — из каталога `server/`, префикс `node --disable-warning=ExperimentalWarning`:");
p();
p("| Что | Команда |");
p("|---|---|");
p("| Этот файл | `scripts/numbers.mjs` (`--static` — без прогона тестов; `--check` — только сверка) |");
p("| Все тесты | `--test --test-force-exit` + список из `npm test` (или `npm test`) |");
p("| Тесты нефункциональных требований | `--test --test-force-exit test/a154-nft.test.js` (пороги: `NFT02_TARGET_MS`, `NFT02_LIMIT_MS`, `NFT05_GEN_LIMIT_MS`, `NFT05_AN_LIMIT_MS`) |");
p("| Замеры производительности | `scripts/measure.mjs` → `docs/audit-154/measure-<дата>.json` |");
p("| Скорость sameAnswer | `scripts/bench_same_answer.mjs` |");
p("| Проверка банка | `scripts/check_bank.mjs` |");
p("| Проверка ответов | `scripts/check_answers.mjs`, `scripts/check_wrong_answers.mjs` |");
p("| Сквозные тесты (браузер) | `node e2e/run.mjs` из корня проекта (`npm run e2e` из `server/`) |");
p("| Метрики пилота | `node --env-file-if-exists=.env src/cli.js metrics` (см. `src/cli.js`) |");
p();
const text = L.join("\n") + "\n";
fs.rmSync(DATA, { recursive: true, force: true });
if (has("--check")) {
  const old = fs.existsSync(OUT) ? read(OUT) : null;
  if (old === text) { console.log("NUMBERS.md актуален"); process.exit(0); }
  const a = (old || "").split("\n"), b = text.split("\n"); const d = b.map((x, i) => (x !== a[i] ? `- ${a[i] ?? ""}\n+ ${x}` : null)).filter(Boolean);
  console.log(`NUMBERS.md расходится с кодом (${d.length} строк):\n` + d.slice(0, 30).join("\n")); process.exit(1);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, text);
console.log(`Записано: ${OUT}\nВерсия ${version}; записей ${sum("records")}; тестов ${tests.count} в ${tests.files} файлах; e2e-шагов ${steps.length}`);
process.exit(0);
