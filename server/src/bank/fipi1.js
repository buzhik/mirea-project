// v55+. Первая часть ЕГЭ по практикумам (задания открытого банка ФИПИ): оригиналы — в каталог как есть, их типы — генераторами аналогов.
// ORIG[n] — список оригиналов номера n с полем ty (индекс типа в итоговом EGE[n]); extendFipi1 добавляет новые типы и превращает строковые ключи ty в индексы.
import { ORIG1, NEW1 } from "./f01.js";
import { ORIG2, NEW2 } from "./f02.js";
import { ORIG3, NEW3 } from "./f03.js";
import { ORIG4, NEW4, ORIG5, NEW5 } from "./f04.js";
import { ORIG7, NEW7, ORIG8, NEW8 } from "./f07.js";
import { ORIG10, NEW10, ORIG11, NEW11 } from "./f10.js";
import { ORIG9, NEW9 } from "./f09.js";
import { ORIG12, NEW12 } from "./f12.js";
import { ORIG14, NEW14 } from "./f14.js";
import { ORIG15, NEW15 } from "./f15.js";
import { ORIG16, NEW16 } from "./f16.js";
import { ORIG13, NEW13 } from "./f13.js";
import { ORIG19, NEW19 } from "./f19.js";
import { ORIG20, NEW20 } from "./f20.js";
import { ORIG18, NEW18 } from "./f18.js";

export const ORIG = {};
function attach(EGE, n, orig, NEW, drop = [], dropNew = []) {
  // типы не из банка ФИПИ убираются до добавления новых; номера типов в ORIG даны по исходной нумерации и пересчитываются
  // dropNew — новые типы (по ключу), которые убраны; оригиналы убранных типов тоже не попадают в каталог
  const remap = []; let j = 0; for (let i = 0; i < EGE[n].length; i++) remap[i] = drop.includes(i) ? -1 : j++;
  for (const d of [...drop].sort((a, b) => b - a)) EGE[n].splice(d, 1);
  const idx = {};
  for (const [k, g] of Object.entries(NEW)) { if (dropNew.includes(k)) { idx[k] = -1; continue; } idx[k] = EGE[n].length; EGE[n].push(g); }
  if (dropNew.length) orig = orig.filter((o) => (typeof o.ty === "string" ? idx[o.ty] : remap[o.ty]) !== -1);
  else if (drop.length) orig = orig.filter((o) => typeof o.ty === "string" || remap[o.ty] !== -1);
  ORIG[n] = orig.map((o) => { const ty = typeof o.ty === "string" ? idx[o.ty] : remap[o.ty]; if (ty === undefined || ty < 0 || ty >= EGE[n].length) throw new Error(`ORIG №${n} (${o.src}): нет типа ${o.ty}`); const { src, ...rest } = o; return { ...rest, ty, src }; });
}
export function extendFipi1(EGE) {
  attach(EGE, 1, ORIG1, NEW1);
  // v67: в №2 оставлены только скалярное произведение, длина вектора, косинус угла и сумма координат — с чёткими рисунками векторов.
  // Убраны: абсцисса/ордината, коллинеарность, перпендикулярность, «точки A, B, C» на рисунке, неизвестная координата (по длине, по скалярному произведению, по косинусу), сонаправленность.
  attach(EGE, 2, ORIG2, NEW2, [3, 6, 7, 13, 14, 15], ["pts_diff", "dot_zero", "codir", "cos_find"]);
  attach(EGE, 3, ORIG3, NEW3);
  attach(EGE, 4, ORIG4, NEW4, [8, 15, 16]); // лотерея, «число делится на», пирожки — прототипы ОГЭ, не ЕГЭ
  attach(EGE, 5, ORIG5, NEW5);
  attach(EGE, 7, ORIG7, NEW7);
  attach(EGE, 8, ORIG8, NEW8);
  attach(EGE, 9, ORIG9, NEW9);
  attach(EGE, 10, ORIG10, NEW10);
  attach(EGE, 11, ORIG11, NEW11, [5, 6]); // поезд мимо платформы (базовый уровень) и дубль «один мастер»
  attach(EGE, 12, ORIG12, NEW12);
  attach(EGE, 13, ORIG13, NEW13);
  attach(EGE, 14, ORIG14, NEW14);
  attach(EGE, 15, ORIG15, NEW15);
  attach(EGE, 16, ORIG16, NEW16);
  attach(EGE, 18, ORIG18, NEW18);
  attach(EGE, 19, ORIG19, NEW19);
  attach(EGE, 20, ORIG20, NEW20);
}
