// Проверка оригиналов №18: каждый ответ ключа сверяется с координатным расчётом по чертежу задания; рисунки без NaN.
import { ORIG18, V18 } from "../src/bank/f18.js";
import { T18 } from "../src/bank/f18text.js";
let bad = 0;
for (const o of ORIG18) { const [v, key] = V18[o.src]; if (!(Math.abs(v - key) < 1e-6 * Math.max(1, Math.abs(key)))) { bad++; console.log(`src ${o.src}: расчёт ${v}, ключ ${key}`); }
  const pts = Object.values(o.fig.pts).flat(); if (pts.some((x) => !Number.isFinite(x))) { bad++; console.log(`src ${o.src}: NaN в чертеже`); }
  for (const s of [...o.fig.segs, ...o.fig.dashed, ...o.fig.polys.flat().map((x) => [x, x])].flat()) if (!o.fig.pts[s]) { bad++; console.log(`src ${o.src}: нет точки ${s}`); } }
const miss = T18.filter(([s]) => !ORIG18.some((o) => o.src === s)); if (miss.length) { bad++; console.log("нет заданий:", miss.map((m) => m[0])); }
console.log(bad ? `ОШИБКИ: ${bad}` : `№18: ${ORIG18.length} оригиналов проверены`);
