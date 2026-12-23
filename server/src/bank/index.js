// Банк заданий без ИИ: отвечает на запросы генератора так же, как это сделала бы модель.
// Ответы известны заранее, поэтому «перепроверка вторым решателем» сверяется с ними.
import { EGE } from "./ege.js";
import { OGE, OGE_BLOCK } from "./oge.js";
import { pick } from "./util.js";
import { extendEGE } from "./ege2.js";
import { extendOGE } from "./oge2.js";
import { geoEGE, geoOGE } from "./geo.js";
import { apply2027 } from "./fix2027.js";
import { extend3 } from "./ege3.js";
import { extend4 } from "./ege4.js";
import { extendOGE3 } from "./oge3.js";
import { extendPart2 } from "./part2.js";
import { extend5a } from "./ege5.js";
import { extend5b } from "./ege6.js";
import { applyFipi2027, fixFigures } from "./fipi2027.js";
extendEGE(EGE);
extendOGE(OGE);
geoEGE(EGE);
geoOGE(OGE);
apply2027(EGE, OGE);
extend3(EGE); // №1–3 с чертежами, №9 только по графикам
extend4(EGE); // новые прототипы №4–8, 10, 11, 13
extendOGE3(OGE); // новые прототипы ОГЭ №6–14, 19
extendPart2(EGE, OGE); // вторая часть: ЕГЭ №14–20, ОГЭ №20–25
extend5a(EGE); // v29: новые типы №4, 5, 7, 8 (по практикумам)
extend5b(EGE); // v29: новые типы №9–12, графики
applyFipi2027(EGE); fixFigures(EGE, OGE);
import { extendFipi1 } from "./fipi1.js"; extendFipi1(EGE); // v55: первая часть по практикумам (оригиналы ФИПИ + новые типы) // v39: первая часть по открытому банку ФИПИ 2027 — убраны типы уровня ОГЭ, добавлены недостающие

// v149: генераторы — к утверждённой структуре ФИПИ 2027 (19 заданий): номера сдвигаются по таблице fipi19.js,
// старые №6 (случайная величина) и №17 (задача-модель) из экзамена убраны; №12 — свои генераторы (n12.js)
import { OLD2NEW, GONE } from "./fipi19.js";
import { N12 } from "./n12.js";
{ const N = {}; for (const [n, gens] of Object.entries(EGE)) { if (GONE.has(+n)) continue; const m = OLD2NEW[n]; (N[m] ||= []).push(...gens.map((g) => () => ({ ...g(), n: m }))); }
  for (const k of Object.keys(EGE)) delete EGE[k]; Object.assign(EGE, N); EGE[12] = N12; }

import fs from "node:fs";
import { EXAMS as EXAM_META, isExam, examOfId } from "../exams.js";
import { db } from "../db.js";
import { config } from "../config.js";

// Каталог заданий первой части (scripts/build_catalog.mjs): выдаём без повторов для каждого репетитора
let CAT = []; try { CAT = JSON.parse(fs.readFileSync(new URL("./catalog.json", import.meta.url), "utf8")); } catch {}
// v121: задания по русскому языку (собираются scripts/build_rus.mjs из content/rus/tasks)
try { CAT = CAT.concat(JSON.parse(fs.readFileSync(new URL("./rus-catalog.json", import.meta.url), "utf8"))); } catch {}
// v129: задания по информатике (scripts/build_inf.mjs из content/inf/tasks)
try { CAT = CAT.concat(JSON.parse(fs.readFileSync(new URL("./inf-catalog.json", import.meta.url), "utf8"))); } catch {}
// v102: для тестов — дополнительные задания каталога из файла (BANK_EXTRA=путь к JSON-массиву)
if (process.env.BANK_EXTRA) try { const X = JSON.parse(fs.readFileSync(process.env.BANK_EXTRA, "utf8")), ex = new Set(X.map((x) => x.exam)); CAT = CAT.filter((x) => !ex.has(x.exam)).concat(X); } catch {} // экзамены из файла заменяют каталожные
// v139: legacy — старые мини-задания информатики у номеров с файлами: их нет в списках, генераторе, пробнике, «Варианте на доску»
// и тесте уровня (BY), но они остаются доступны по коду (BYID) — на них ссылаются выданные раньше ДЗ
// v144: hidden — скрытые задания (например, неэкзаменационные сюжеты ОГЭ 1–5): как legacy — нет в списках, поиске, генераторе, тренажёре,
// пробнике, «Варианте на доску», тесте уровня и в новых ДЗ, но по коду (BYID) они доступны — выданные раньше ДЗ открываются как прежде
export const isHidden = (it) => !!(it && (it.legacy || it.hidden));
const BY = new Map(); for (const it of CAT) { if (isHidden(it)) continue; const k = it.exam + ":" + it.n; if (!BY.has(k)) BY.set(k, []); BY.get(k).push(it); }
export const catalogSize = CAT.reduce((s, x) => s + (isHidden(x) ? 0 : x.block ? 5 : 1), 0);
const seenOf = (uid) => { try { const r = db.prepare("SELECT v FROM kv WHERE user_id=? AND k='_bank_seen'").get(uid); return new Set(r ? JSON.parse(r.v).ids : []); } catch { return new Set(); } };
const saveSeen = (uid, set) => { try { db.prepare("INSERT INTO kv(user_id,k,v,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,k) DO UPDATE SET v=excluded.v, updated_at=excluded.updated_at").run(uid, "_bank_seen", JSON.stringify({ ids: [...set] }), Date.now()); } catch {} };
/** Берёт из каталога задание (или блок), которое этот пользователь ещё не получал */
function fromCatalog(exam, n, uid, avoid) {
  const list = BY.get(exam + ":" + n); if (!list || !list.length || !uid) return null;
  const seen = seenOf(uid); let free = list.filter((x) => !seen.has(x.id));
  if (!free.length) { for (const x of list) seen.delete(x.id); free = list; } // все выданы — начинаем круг заново
  const other = avoid && avoid.size ? free.filter((x) => !avoid.has(x.ty)) : free; // в одном наборе — по возможности разные типы
  if (!other.length && avoid) avoid.clear(); const it = pick(other.length ? other : free); seen.add(it.id); saveSeen(uid, seen); if (avoid && it.ty != null) avoid.add(it.ty);
  if (it.block) { const b = JSON.parse(JSON.stringify(it.block)); b.tasks.forEach(remember); return b; }
  const { id, exam: _e, ty: _t, ...tk } = it; return remember({ ...tk });
}

const ANS = new Map(); // нормализованный текст задания → ответ
const key = (s) => String(s || "").split("\nВопрос: ").pop().replace(/[\s\\${}]/g, "").slice(0, 500);
function remember(t) { ANS.set(key(t.text), t.answer); if (ANS.size > 50000) ANS.delete(ANS.keys().next().value); return t; }

// v102: «КИМ ЕГЭ база» — базовый уровень (только каталог ФИПИ, своих генераторов нет)
// v120: русский язык — «КИМ ЕГЭ русский» / «КИМ ОГЭ русский»
export const examOf = (p) => { const h = p.slice(0, 300); return /КИМ ЕГЭ русск/.test(h) ? "rege" : /КИМ ОГЭ русск/.test(h) ? "roge" : /КИМ ОГЭ/.test(h) ? "oge" : /КИМ ЕГЭ база/.test(h) ? "base" : "ege"; };
const BANK = { ege: EGE, oge: OGE, base: {}, rege: {}, roge: {}, iege: {}, ioge: {} }; // v120: русский — только каталог
/** v120: у экзамена нет генераторов — всё берётся из каталога */
export const catalogOnly = (ex) => !Object.keys(BANK[ex] || {}).length;
/** v102: экзамены банка и сколько в них номеров */
export const EXAMS = Object.fromEntries(Object.entries(EXAM_META).map(([k, v]) => [k, v.nums]));
export const examId = (x) => (isExam(x) ? String(x) : "ege");

export function bankTask(exam, n, uid, avoid) {
  const c = fromCatalog(exam, n, uid, avoid); if (c) return c;
  const gens = (BANK[exam] || {})[n];
  if (!gens || !gens.length) return null;
  return remember(pick(gens)());
}
function several(exam, n, m, uid) {
  const out = [], seen = new Set(), avoid = new Set();
  for (let i = 0; out.length < m && i < m * 30; i++) { const t = bankTask(exam, n, uid, avoid); if (!t) break; const sk = t.text + JSON.stringify(t.fig || ""); if (seen.has(sk)) continue; seen.add(sk); out.push(t); }
  return out;
}
function block(uid) { const c = fromCatalog("oge", 1, uid); if (c) return c; const b = OGE_BLOCK(); b.tasks.forEach(remember); return b; }

// грубое определение номера по тексту образца
const RULES = {
  ege: [[/докаж/i, (s) => (/куб|параллелепипед|пирамид|призм|конус|цилиндр/i.test(s) ? 14 : 17)], [/при каждом из которых|параметр/i, 18], [/натуральн[а-яё]* чис|цифр/i, 19],
    [/независим|хотя бы|оба |обе |ровно в одном|ровно один из/i, 5], [/вероятност/i, 4],
    [/наибольшее значение функции|наименьшее значение функции|точку максимума|точку минимума/i, 12], [/производн|касательн|первообразн|интеграл|максимума|минимума/i, 8],
    [/\\(sin|cos)/i, 13], [/неравенств/i, 15], [/кредит|вклад|годовых|июл|январ|декабр/i, 16], [/вектор/i, 2],
    [/куб|параллелепипед|пирамид|цилиндр|конус|призм|шар/i, 3], [/изображ[а-яё]* график|графики/i, 11], [/по закону|формул/i, 9],
    [/км\/ч|скорост|раствор|трубa|труба|бассейн|процент/i, 10], [/треугольник|окружност|трапеци|параллелограмм|ромб|угол/i, 1], [/значение выражения/i, 7], [/уравнени|корень/i, 6]],
  oge: [[/докаж/i, 24], [/постройте график/i, 22], [/соответствие между графиками|изображ[а-яё]* график/i, 11], [/утвержден/i, 19], [/клетчат/i, 18], [/вероятност/i, 10], [/прогресси/i, 14], [/неравенств/i, 13], [/формул/i, 12],
    [/окружност|касательн|вписан/i, 16], [/параллелограмм|трапеци|ромб|прямоугольник|квадрат/i, 17], [/треугольник/i, 15], [/км\/ч|скорост|лодк/i, 21],
    [/соответствие между графиками/i, 11], [/значение выражения/i, 8], [/уравнени|корень/i, 9]],
  base: [], rege: [], roge: [], iege: [], ioge: [], // v102/v120: номер базы и русского ищем по каталогу (catalogNum)
};
function guessNum(exam, text) { if (catalogOnly(exam)) return catalogNum(exam, text); for (const [re, n] of RULES[exam] || []) if (re.test(text)) return typeof n === "function" ? n(text) : n; return null; }

// ---------- «похожие на образец»: ищем в банке шаблон с тем же ходом решения ----------
const LTX = /\\(log|ln|sqrt|sin|cos|tg|ctg|operatorname\{tg\}|int|pi|vec|overrightarrow|angle|circ|infty|cup|le|ge|cases|dfrac)/g;
function toks(s) {
  s = String(s || "").toLowerCase().replace(/ё/g, "е");
  const set = new Set();
  for (const m of s.matchAll(LTX)) set.add("\\" + m[1]);
  if (/\^/.test(s)) set.add("^");
  const words = s.replace(/\\[a-z]+/g, " ").replace(/[^a-zа-я]+/g, " ").split(" ").filter((w) => w.length >= 3).map((w) => w.slice(0, 6));
  words.forEach((w, i) => { set.add(w); if (i) set.add(words[i - 1] + "_" + w); });
  return set;
}
const jac = (a, b) => { let x = 0; for (const t of a) if (b.has(t)) x++; return x / (a.size + b.size - x || 1); };
const realAI = () => !["mock", ""].includes(config.aiProvider);
// v102: ЕГЭ база — генераторов нет, «похожие» и номер по образцу ищем среди заданий каталога
function catalogBest(exam, sample) {
  const S = toks(sample); let best = null;
  for (const [k, list] of BY) { if (!k.startsWith(exam + ":")) continue;
    for (const it of list) { const sc = jac(S, toks(it.block ? it.block.context : it.text)); if (!best || sc > best.score) best = { it, score: sc }; } }
  return best;
}
function catalogNum(exam, sample) { const b = catalogBest(exam, sample); return b && b.score >= 0.1 ? b.it.n : null; }
function likeCatalog(exam, sample, m) {
  const b = catalogBest(exam, sample); if (!b || (b.score < 0.3 && realAI())) return undefined;
  const S0 = sameKey(sample), ty = b.it.ty ?? 0;
  const L = (BY.get(exam + ":" + b.it.n) || []).filter((x) => !x.block && (x.ty ?? 0) === ty && sameKey(x.text) !== S0);
  for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  const out = L.slice(0, m).map(({ id, exam: _e, ty: _t, tyName: _tn, ...tk }) => remember({ ...tk }));
  return out.length ? out : undefined;
}
/** Лучший шаблон банка для образца: { g, n, score } */
export function bestTemplate(ex, sample) {
  const S = toks(sample); let best = null;
  for (const n in BANK[ex]) for (const g of BANK[ex][n]) {
    let sc = 0; for (let i = 0; i < 4; i++) { let t; try { t = g(); } catch { continue; } sc = Math.max(sc, jac(S, toks(t.text))); }
    if (!best || sc > best.score) best = { g, n: +n, score: sc };
  }
  return best;
}
/** ключ «то же самое задание»: без пробелов, долларов, скобок LaTeX, регистра и «ё» — чтобы не выдать сам образец */
const sameKey = (x) => String(x || "").toLowerCase().replace(/ё/g, "е").replace(/\\(left|right|displaystyle|,|;)|[\s$\\{}.,;:]/g, "");
// ---------- v69: вторая часть — тип выбирает нейросеть, числа и ответы считает банк ----------
export const PART2 = { ege: 13, oge: 20, base: 99, rege: 27, roge: 13, iege: 99, ioge: 13 }; // v102: в базе второй части нет; v120: русский — сочинение
export const looksPart2 = (s) => /(^|[\s(])а\)[\s\S]*б\)|докаж|при каких значениях|при каждом из которых|параметр|решите неравенство|решите систему|решите уравнение[\s\S]*укажите корни/i.test(String(s || ""));
/** Разбор запроса «похожие на образец»: { ex, sample, k, swap } или null */
export function likeParse(p) {
  p = String(p || ""); if (!p.includes("Ты составитель КИМ")) return null;
  const ex = examOf(p);
  const m2 = p.match(/составь (\d+) НОВЫХ заданий/);
  if (m2) return { ex, sample: p.slice(p.indexOf('"""') + 3).replace(/"""\s*$/, ""), k: Math.min(MAX_PER_REQUEST, +m2[1]), swap: false };
  if (p.includes("Составь 1 новое задание на номер того же типа")) return { ex, sample: p.slice(p.lastIndexOf("что и это:") + 10), k: 1, swap: true };
  return null;
}
/** Кандидаты-типы второй части для образца: [{ n, g, text }] — по одному примеру каждого шаблона подходящих номеров; null — образец не из второй части */
export function part2Candidates(ex, sample) {
  if (catalogOnly(ex)) return null; // v102/v120: второй части в базе и генераторов у русского нет
  const S = toks(sample), lo = PART2[ex], best = bestTemplate(ex, sample);
  if (!(looksPart2(sample) || (best && best.n >= lo))) return null;
  const byN = [];
  for (const n in BANK[ex]) { if (+n < lo) continue; let mx = 0; for (const g of BANK[ex][n]) { try { mx = Math.max(mx, jac(S, toks(g().text))); } catch {} } byN.push([+n, mx]); }
  byN.sort((a, b) => b[1] - a[1]); if (!byN.length) return null;
  const g0 = guessNum(ex, sample), keep = new Set(byN.filter(([, sc]) => sc >= byN[0][1] - 0.15).map(([n]) => n)); if (g0 && g0 >= lo) keep.add(g0);
  const out = [];
  for (const n of keep) for (const g of BANK[ex][n] || []) { try { const t = g(); out.push({ n, g, text: String(t.text).replace(/\s+/g, " ").slice(0, 320) }); } catch {} }
  return out.slice(0, 140);
}
/** m аналогов из выбранного шаблона */
export function fromGen(g, sample, m) {
  const out = [], seen = new Set(), S0 = sameKey(sample);
  for (let i = 0; out.length < m && i < m * 40; i++) { let t; try { t = g(); } catch { continue; } const k = t.text.replace(/[\s$\\{}]/g, "") + JSON.stringify(t.fig || ""); if (seen.has(k) || sameKey(t.text) === S0) continue; seen.add(k); delete t._chk; out.push(remember(t)); }
  return out.length ? out : undefined;
}

/** m заданий-аналогов образца из одного шаблона банка; undefined — пусть отвечает ИИ */
function likeTasks(ex, sample, m) {
  // v69: вторую часть по словам сравнивать нельзя («Решите неравенство…» у всех одинаково) — при подключённом ИИ тип выбирает модель (ai.js)
  if (realAI() && part2Candidates(ex, sample)) return undefined;
  if (catalogOnly(ex)) return likeCatalog(ex, sample, m); // v102/v120: нет генераторов — аналоги того же типа из каталога
  const b = bestTemplate(ex, sample);
  if (!b || (b.score < 0.3 && realAI())) return undefined;
  const out = [], seen = new Set(), S0 = sameKey(sample);
  for (let i = 0; out.length < m && i < m * 40; i++) { const t = b.g(); const k = t.text.replace(/[\s$\\{}]/g, "") + JSON.stringify(t.fig || ""); if (seen.has(k) || sameKey(t.text) === S0) continue; seen.add(k); delete t._chk; out.push(remember(t)); }
  return out.length ? out : undefined;
}

/**
 * Отвечает на запрос генератора. Возвращает undefined, если запрос не про задания
 * (урок, план и т. п.) или банк не может его выполнить — тогда запрос уходит к ИИ.
 */
/** Сколько заданий можно получить одним запросом (больше — только несколькими запросами, каждый учитывается в лимите) */
export const MAX_PER_REQUEST = 25;
/**
 * Разбор запроса генератора на сервере (клиенту не доверяем): что именно просят и сколько заданий выйдет.
 * mode: var — вариант (несколько номеров сразу, только Pro), like — «похожие на образец» (только Pro),
 * pr — задания на один номер, swap — заменить одно задание, block — блок ОГЭ 1–5, check/reformat — служебные.
 */
export function bankPlan(p) {
  p = String(p || "");
  if (p.startsWith("Ты эксперт")) return { mode: "check", count: 0 };
  if (p.startsWith("Перепиши эти задания")) return { mode: "reformat", count: 0 };
  if (!p.includes("Ты составитель КИМ")) return null;
  if (p.includes("практико-ориентированный блок ОГЭ")) return { mode: "block", count: 5 };
  const lines = [...p.matchAll(/^№(\d+) — /gm)].length, isVar = /часть одного варианта/i.test(p);
  const m1 = p.match(/Составь (\d+) разных заданий на номер №(\d+)/);
  const m2 = p.match(/(\d+)\s*(?:НОВЫХ|новых)/);
  if (/образец|того же типа/i.test(p) && !/Составь 1 новое задание на номер №\d+/.test(p)) {
    const single = p.includes("Составь 1 новое задание на номер того же типа");
    return { mode: single ? "swap" : "like", count: single ? 1 : m2 ? +m2[1] : 5 };
  }
  if (m1) return { mode: lines > 1 || isVar ? "var" : "pr", count: Math.max(+m1[1], lines) };
  if (/Составь 1 новое задание на номер №\d+/.test(p)) return { mode: "swap", count: 1 };
  if (lines) return { mode: lines > 1 || isVar ? "var" : "pr", count: lines };
  const any = [...p.matchAll(/(\d+)\s*(?:разных|новых|НОВЫХ)?\s*задани/g)].map((m) => +m[1]);
  return { mode: "pr", count: any.length ? Math.max(...any) : 1 };
}

export function bankAnswer(p, uid) {
  if (p.startsWith("Ты эксперт")) { // перепроверка: отвечаем известными ответами
    let L; try { L = JSON.parse(p.slice(p.indexOf("\n[") + 1)); } catch { return undefined; }
    if (!Array.isArray(L) || !L.every((t) => ANS.has(key(t.text)))) return undefined;
    return L.map((t) => ({ i: t.i, answer: ANS.get(key(t.text)) }));
  }
  if (p.startsWith("Перепиши эти задания")) { // задания банка уже оформлены
    try { const L = JSON.parse(p.slice(p.lastIndexOf("\n[") + 1)); if (L.every((t) => ANS.has(key(t.text)))) return L; } catch {}
    return undefined;
  }
  if (!p.includes("Ты составитель КИМ")) return undefined;
  const ex = examOf(p);
  if (p.includes("практико-ориентированный блок ОГЭ")) return block(uid);
  const m1 = p.match(/Составь (\d+) разных заданий на номер №(\d+)/);
  if (m1) return several(ex, +m1[2], Math.min(MAX_PER_REQUEST, +m1[1]), uid);
  const m3 = p.match(/Составь 1 новое задание на номер №(\d+)/);
  if (m3) { const t = bankTask(ex, +m3[1], uid); return t ? [t] : undefined; }
  const m2 = p.match(/составь (\d+) НОВЫХ заданий/);
  if (m2) { const sample = p.slice(p.indexOf('"""') + 3).replace(/"""\s*$/, ""), k = Math.min(MAX_PER_REQUEST, +m2[1]); const L = likeTasks(ex, sample, k); if (L) return L; if (realAI()) return undefined; const n = guessNum(ex, sample); return n ? several(ex, n, k, uid) : undefined; }
  if (p.includes("Составь 1 новое задание на номер того же типа")) { const smp = p.slice(p.lastIndexOf("что и это:")); const L = likeTasks(ex, smp, 1); if (L) return L; const n = guessNum(ex, smp); const t = n && bankTask(ex, n, uid); return t ? [t] : undefined; }
  const lines = [...p.matchAll(/^№(\d+) — /gm)].map((m) => +m[1]);
  if (lines.length) return lines.slice(0, MAX_PER_REQUEST).map((n) => bankTask(ex, n, uid)).filter(Boolean);
  return undefined;
}

// ---------- v34: задания для ДЗ ----------
const BYID = new Map(CAT.map((x) => [x.id, x]));
/** Задание каталога по коду (E01-0037, O22-0005, B01-F1.0) */
export const bankById = (id) => BYID.get(String(id || "").toUpperCase()) || null;
/** позиция задания в списке своего номера (для ограничения бесплатного тарифа: видны первые freeMax) */
export const bankIndex = (it) => (BY.get(it.exam + ":" + it.n) || []).indexOf(it);
/** Все задания номера (только чтение) — пробник по русскому собирает №1–3 и №22–27 из одного текста */
export const bankAll = (exam, n) => BY.get(exam + ":" + n) || [];
/** Случайные задания номера, которых нет в exclude (если все были — берём любые) */
export function bankPick(exam, n, count, exclude = new Set()) {
  const list = BY.get(exam + ":" + n) || []; if (!list.length) return [];
  let free = list.filter((x) => !exclude.has(x.id)); if (!free.length) free = list.slice();
  const out = [], used = new Set();
  for (let i = 0; out.length < Math.min(count, free.length) && i < count * 40; i++) {
    const it = free[Math.floor(Math.random() * free.length)]; if (used.has(it.id)) continue;
    if (out.length && it.ty != null && out.every((o) => o.ty === it.ty) && free.some((f) => !used.has(f.id) && f.ty !== it.ty) && i < count * 20) continue; // по возможности разные типы
    used.add(it.id); out.push(it);
  }
  return out;
}

// ---------- просмотр банка целиком (раздел «Банк заданий») ----------
/** Короткая подпись без LaTeX — для списка типов и подсказок */
export function plain(s) {
  const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", "-": "⁻", x: "ˣ", n: "ⁿ" }, SUB = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉" };
  const par = (v) => (/[+\-−·]/.test(v.replace(/^-/, "")) ? `(${v})` : v);
  let x = String(s || "").split("\n")[0]
    .replace(/\^\{([^{}]+)\}|\^(\d|[xn])/g, (m, d1, d2) => { const d = d1 || d2; return d.split("").every((c) => SUP[c]) ? d.split("").map((c) => SUP[c]).join("") : m; })
    .replace(/_\{?(\d+)\}?/g, (m, d) => d.split("").map((c) => SUB[c]).join(""))
    .replace(/\\begin\{cases\}/g, "{ ").replace(/\\end\{cases\}/g, " }").replace(/\\\\/g, "; ").replace(/&/g, "");
  for (let i = 0; i < 3; i++) x = x.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, (m, p, q) => `${par(p)}/${par(q)}`).replace(/\\sqrt\{([^{}]*)\}/g, "√($1)").replace(/√\((\w+)\)/g, "√$1");
  x = x.replace(/\\sqrt/g, "√").replace(/\^\\circ|\^\{\\circ\}/g, "°").replace(/\^2|\^\{2\}/g, "²").replace(/\^3|\^\{3\}/g, "³")
    .replace(/\\cdot/g, "·").replace(/\\angle/g, "∠").replace(/\\pi/g, "π").replace(/\\le(?![a-z])|\\leqslant/g, "≤").replace(/\\ge(?![a-z])|\\geqslant/g, "≥").replace(/\\ne(?![a-z])/g, "≠")
    .replace(/\\infty/g, "∞").replace(/\\operatorname\{([a-z]+)\}/g, "$1").replace(/\\(left|right|big|Big|displaystyle)/g, "").replace(/\\[,;:! ]/g, " ")
    .replace(/\\([a-zA-Z]+)/g, "$1").replace(/[{}$]/g, "").replace(/\s+/g, " ").trim();
  return x.length > 140 ? x.slice(0, 137).replace(/\s\S*$/, "") + "…" : x;
}
const normS = (s) => String(s || "").toLowerCase().replace(/ё/g, "е").replace(/[\\${}]/g, " ").replace(/\s+/g, " ");
const TYPES = new Map(), SEARCH = new Map();
for (const [k, list] of BY) {
  const m = new Map();
  for (const it of list) { const ty = it.ty ?? 0; if (!m.has(ty)) { const raw = String(it.block ? it.block.context : it.text).split("\n")[0]; m.set(ty, { ty, count: 0, plain: plain(raw), sample: raw.length < 400 ? raw : "", ...(it.tyName ? { name: it.tyName } : {}) }); } m.get(ty).count++;
    SEARCH.set(it.id, normS(it.block ? it.block.context + " " + it.block.tasks.map((t) => t.text).join(" ") : it.text)); }
  TYPES.set(k, [...m.values()].sort((a, b) => a.ty - b.ty).map((x, i) => ({ ...x, no: i + 1 })));
}
/** Сколько заданий и типов в каждом номере */
export function bankMeta() {
  const o = Object.fromEntries(Object.keys(EXAM_META).map((k) => [k, {}]));
  for (const [k, list] of BY) { const [ex, n] = k.split(":"); (o[ex] ||= {})[n] = { count: list.length, tasks: list.reduce((s, x) => s + (x.block ? x.block.tasks.length : 1), 0), types: TYPES.get(k).length }; }
  return o;
}
export const bankTypes = (exam, n) => TYPES.get(exam + ":" + n) || [];
/** Страница списка заданий номера: фильтр по типу и поиск по тексту или коду задания */
export function bankList(exam, n, { ty = "", q = "", page = 1, per = 20, freeMax = 0, pick = null } = {}) {
  const key = exam + ":" + n; let L = BY.get(key) || [];
  // бесплатный тариф: видны только первые freeMax заданий номера — фильтры и поиск работают внутри них
  let hidden = 0; const all = L;
  if (ty !== "" && ty != null) L = L.filter((x) => String(x.ty ?? 0) === String(ty));
  const s = normS(q).trim();
  // код целиком — точное совпадение; начало кода («e01-00») — по префиксу; иначе — по тексту условия
  if (s) L = /^(e|o|b|re|ro|ie|io)\d\d-(\d{4}|f\d{1,3}\.\d{1,3})$/.test(s) ? L.filter((x) => x.id.toLowerCase() === s) : /^(e|o|b|re|ro|ie|io)\d{1,2}(-(\d{0,3}|f[\d.]{0,6}))?$/.test(s) ? L.filter((x) => x.id.toLowerCase().startsWith(s)) : L.filter((x) => SEARCH.get(x.id).includes(s));
  if (typeof pick === "function") L = L.filter(pick); // v150: «Не решал / Решено / Ошибки» — прогресс ученика (bankprog.js)
  if (freeMax > 0) { const ok = new Set(all.slice(0, freeMax).map((x) => x.id)); const vis = L.filter((x) => ok.has(x.id)); hidden = L.length - vis.length; L = vis; }
  const total = L.length, pages = Math.max(1, Math.ceil(total / per)); page = Math.min(Math.max(1, page), pages);
  const no = new Map(bankTypes(exam, n).map((x) => [x.ty, x.no]));
  const items = L.slice((page - 1) * per, page * per).map((x) => (x.block ? { id: x.id, n: x.n, ty: x.ty ?? 0, type: no.get(x.ty ?? 0), tyName: x.tyName, block: x.block } : { id: x.id, n: x.n, ty: x.ty ?? 0, type: no.get(x.ty ?? 0), ...(x.tyName ? { tyName: x.tyName } : {}), text: x.text, answer: x.answer, solution: x.solution, fig: x.fig }));
  return { exam, n, total, page, pages, per, items, hidden };
}

// ---------- v72: «Решение с ИИ» — номер определяет нейросеть, тип ищем внутри номера ----------
const itemText = (x) => (x.block ? x.block.context + "\n" + x.block.tasks.map((t) => t.text).join("\n") : String(x.text || ""));
/** Типы номера, похожие на образец (лучшие сначала): [{ ty, no, count, text, score }] */
export function typeCandidates(exam, n, sample, max = 24) {
  const S = toks(sample), by = new Map();
  for (const it of BY.get(exam + ":" + n) || []) {
    const ty = it.ty ?? 0; let o = by.get(ty); if (!o) by.set(ty, (o = { ty, count: 0, first: it, score: 0 }));
    if (o.count++ < 6) o.score = Math.max(o.score, jac(S, toks(itemText(it))));
  }
  const no = new Map(bankTypes(exam, n).map((x) => [x.ty, x.no]));
  return [...by.values()].map((o) => ({ ty: o.ty, no: no.get(o.ty) || 0, count: o.count, score: Math.round(o.score * 1000) / 1000, text: itemText(o.first).replace(/\s+/g, " ").slice(0, 300) }))
    .sort((a, b) => b.score - a.score).slice(0, max);
}
/** k заданий выбранного типа — без самого образца и без уже показанных (exclude: коды заданий) */
export function typeTasks(exam, n, ty, k = 3, sample = "", exclude = [], freeMax = 0) {
  const ex = new Set(exclude), S0 = sameKey(sample), no = new Map(bankTypes(exam, n).map((x) => [x.ty, x.no]));
  // v78: бесплатный тариф видит в номере только первые freeMax заданий — и в подборе тоже
  const all = BY.get(exam + ":" + n) || [], vis = freeMax > 0 ? all.slice(0, freeMax) : all;
  const L = vis.filter((x) => String(x.ty ?? 0) === String(ty) && !ex.has(x.id) && sameKey(itemText(x)) !== S0 && sameKey(x.text) !== S0);
  for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  return { left: Math.max(0, L.length - k), tasks: L.slice(0, k).map((x) => (x.block ? { id: x.id, n: x.n, block: x.block } : { id: x.id, n: x.n, type: no.get(x.ty ?? 0), text: x.text, answer: x.answer, solution: x.solution, fig: x.fig })) };
}
/** Без нейросети (тестовый режим): ближайший номер ОГЭ/ЕГЭ по словам или null */
export function guessExamNum(sample) {
  const a = bestTemplate("ege", sample), b = bestTemplate("oge", sample), best = !b || (a && a.score >= b.score) ? { ex: "ege", ...a } : { ex: "oge", ...b };
  return best && best.score >= 0.2 ? { ex: best.ex, n: best.ex === "oge" && best.n <= 5 ? 1 : best.n, score: best.score } : null;
}
// ---------- v73: сначала ищем задачу в самом банке (по словам и формулам), потом спрашиваем ИИ ----------
let TK = null, INV = null; // токены всех заданий каталога и обратный индекс «токен → задания» — считаются один раз при первом поиске
const tokAll = () => TK || (TK = CAT.map((it) => (isHidden(it) ? new Set() : toks(itemText(it))))); // v144: скрытые задания в поиске не участвуют
// v78: обратный индекс — пересечение считаем только для заданий с общими словами (в ~10 раз быстрее полного перебора)
const invAll = () => { if (INV) return INV; INV = new Map(); tokAll().forEach((T, i) => { for (const t of T) { let a = INV.get(t); if (!a) INV.set(t, (a = [])); a.push(i); } }); return INV; };
/** «Строение» задачи: без пробелов, долларов и оформления, все числа — «#». Две задачи одного типа с разными числами совпадают почти целиком */
const shape = (x) => String(x || "").toLowerCase().replace(/ё/g, "е").replace(/\\(left|right|displaystyle|dfrac|tfrac)/g, (m, w) => (w.endsWith("frac") ? "\\frac" : "")).replace(/\\[,;!: ]|[\s$]/g, "").replace(/\{(\d+)\}/g, "$1").replace(/\d+([.,]\d+)?/g, "#");
const dice = (a, b) => { if (!a || !b) return 0; const m = new Map(); for (let i = 0; i < a.length - 1; i++) { const k = a.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } let x = 0; for (let i = 0; i < b.length - 1; i++) { const k = b.slice(i, i + 2), v = m.get(k); if (v) { x++; m.set(k, v - 1); } } return (2 * x) / (a.length + b.length - 2 || 1); };
/** Ближайшие задания каталога к тексту: { best: { exam, n, ty, id, score, same }, nums: [{ exam, n, score }] }.
 *  score — похожесть по словам (для подсказки номера), same — похожесть строения (≥ 0.9 — тот же тип, только другие числа).
 *  allow — номера, где бывает рисунок такого вида (Set «ege:12»), остальные считаются менее похожими */
export function bankMatch(sample, allow = null) {
  const S = toks(sample), T = tokAll(), I = invAll(), byNum = new Map(), top = [];
  if (!S.size) return { best: null, nums: [] };
  const hit = new Map(); for (const t of S) { const a = I.get(t); if (a) for (const i of a) hit.set(i, (hit.get(i) || 0) + 1); }
  for (const [i, x] of hit) {
    const it = CAT[i]; let sc = x / (S.size + T[i].size - x || 1); if (!sc) continue;
    if (allow && !allow.has(it.exam + ":" + it.n)) sc *= 0.6; // v77: у задачи рисунок, а в этом номере таких рисунков не бывает — менее вероятно
    const k = it.exam + ":" + it.n; if (!byNum.has(k) || byNum.get(k)[0] < sc) byNum.set(k, [sc, i]);
    if (sc >= 0.3) top.push([sc, it]);
  }
  top.sort((a, b) => b[0] - a[0]);
  const sh = shape(sample); let best = null; const byExam = {};
  for (const [sc, it] of top.slice(0, 80)) { const same = dice(sh, shape(itemText(it))), o = { exam: it.exam, n: it.n, ty: it.ty ?? 0, id: it.id, score: Math.round(sc * 1000) / 1000, same: Math.round(same * 1000) / 1000 };
    if (!best || same > best.same) best = o; if (!byExam[it.exam] || same > byExam[it.exam].same) byExam[it.exam] = o; }
  // ex — самое похожее задание этого номера (короткий пример для подсказки нейросети)
  const nums = [...byNum].map(([k, [score, i]]) => { const [exam, n] = k.split(":"); return { exam, n: +n, score: Math.round(score * 100) / 100, ex: itemText(CAT[i]).replace(/\s+/g, " ").slice(0, 200) }; }).sort((a, b) => b.score - a.score);
  return { best, nums, byExam }; // byExam — лучшее совпадение отдельно в ЕГЭ и в ОГЭ (одна и та же задача бывает в обоих)
}

// v85: та же самая задача из банка (те же числа, почти тот же текст) — значит, известен проверенный ответ.
const flat = (s) => String(s || "").toLowerCase().replace(/ё/g, "е").replace(/\\(left|right|displaystyle|dfrac|tfrac|frac|cdot|,|;|!|quad)/g, "").replace(/[\s${}\\()[\],.;:«»"'—–-]/g, "");
const numsOf = (s) => (String(s || "").replace(/(\d)\s(?=\d{3}\b)/g, "$1").replace(/(\d),(\d)/g, "$1.$2").match(/\d+(?:\.\d+)?/g) || []).join(" "); // порядок важен: «a=2, b=3» и «a=3, b=2» — разные задачи
/** Задание банка, которое совпадает с текстом дословно с точностью до оформления, или null */
export function bankExact(sample) {
  const S = toks(sample), T = tokAll(), I = invAll(); if (!S.size) return null;
  const hit = new Map(); for (const t of S) { const a = I.get(t); if (a) for (const i of a) hit.set(i, (hit.get(i) || 0) + 1); }
  const top = [...hit].map(([i, x]) => [x / (S.size + T[i].size - x || 1), i]).filter((x) => x[0] >= 0.5).sort((a, b) => b[0] - a[0]).slice(0, 15);
  const fs = flat(sample), ns = numsOf(sample);
  for (const [, i] of top) { const it = CAT[i]; if (!it || it.block || !it.answer || /доказательств/i.test(it.answer)) continue;
    if (it.fig && /рисун|изображ|график|диаграмм|таблиц|клетчат/i.test(it.text)) continue; // данные на рисунке — по тексту ответ не определить
    if (numsOf(it.text) === ns && dice(flat(it.text), fs) >= 0.9) return it; }
  return null;
}
