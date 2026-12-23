// v154: единицы счёта каталога — ЗАПИСЬ и ЗАДАНИЕ (раньше в разных местах называли «заданиями» то одно, то другое).
//   запись   = одна строка каталога (catalog.json / inf-catalog.json / rus-catalog.json). Блок ОГЭ №1–5 (сюжет с 5 вопросами) — ОДНА запись.
//   задание  = то, что решает ученик. Блок ОГЭ №1–5 — это 5 заданий.
//   скрытая запись (hidden) и «старое мини-задание» информатики (legacy) в банке, генераторе, пробнике и новых ДЗ не показываются (открываются только по коду).
// Модуль чистый (только чтение JSON), чтобы им пользовались cli.js (bank-stats), check_bank.mjs, сборка welcome.html и тесты.
import fs from "node:fs";

const FILES = { math: "catalog.json", inf: "inf-catalog.json", rus: "rus-catalog.json" };
export const SUBJECT_NAME = { math: "математика", inf: "информатика", rus: "русский язык" };

/** Счёт одного списка записей */
export function unitsOf(list) {
  const u = { records: list.length, hidden: 0, legacy: 0, blocks: 0, blocksHidden: 0, tasksAll: 0, tasksVisible: 0, recordsVisible: 0, withFigTasks: 0 };
  for (const x of list) {
    const k = x.block ? 5 : 1, off = !!x.hidden, leg = !!x.legacy;
    if (x.block) { u.blocks++; if (off) u.blocksHidden++; }
    if (off) u.hidden++; if (leg) u.legacy++;
    u.tasksAll += k;
    if (!off && !leg) { u.recordsVisible++; u.tasksVisible += k; if (x.block ? x.block.fig : x.fig) u.withFigTasks += k; }
  }
  return u;
}

/** Счёт по трём предметам; dir — каталог с *.json (по умолчанию src/bank) */
export function bankUnits(dir = new URL(".", import.meta.url)) {
  const base = dir instanceof URL ? dir : new URL("file://" + String(dir).replace(/\/?$/, "/"));
  const by = {}; const total = { records: 0, hidden: 0, legacy: 0, blocks: 0, blocksHidden: 0, tasksAll: 0, tasksVisible: 0, recordsVisible: 0, withFigTasks: 0 };
  for (const [s, f] of Object.entries(FILES)) {
    let list = []; try { list = JSON.parse(fs.readFileSync(new URL(f, base), "utf8")); } catch {}
    by[s] = unitsOf(list); for (const k of Object.keys(total)) total[k] += by[s][k];
  }
  return { by, total };
}

/** «43 611» → «43 000+» (округление вниз до тысяч — текст на сайте не должен обещать больше, чем есть) */
export const floorK = (n) => Math.floor(n / 1000) * 1000;
export const fmtK = (n) => String(floorK(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + "+";
export const fmtN = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/** Подписанный текст для консоли (cli bank-stats и check_bank) */
export function unitsReport(U) {
  const L = [];
  for (const s of Object.keys(U.by)) { const u = U.by[s];
    L.push(`  ${SUBJECT_NAME[s].padEnd(13)} записей ${fmtN(u.records).padStart(6)} | видимых записей ${fmtN(u.recordsVisible).padStart(6)} | заданий (блок = 5) ${fmtN(u.tasksAll).padStart(6)}, видимых ${fmtN(u.tasksVisible).padStart(6)}` + (u.hidden ? ` | скрытых записей ${u.hidden}` : "") + (u.legacy ? ` | старых мини-заданий ${u.legacy}` : "")); }
  const t = U.total;
  L.push(`  ${"ИТОГО".padEnd(13)} записей ${fmtN(t.records).padStart(6)} | видимых записей ${fmtN(t.recordsVisible).padStart(6)} | заданий (блок = 5) ${fmtN(t.tasksAll).padStart(6)}, видимых ${fmtN(t.tasksVisible).padStart(6)}`);
  L.push("  запись — строка каталога (блок ОГЭ №1–5 = 1 запись); задание — то, что решает ученик (блок = 5 заданий); видимые — без скрытых (hidden) и старых мини-заданий (legacy).");
  return L.join("\n");
}
