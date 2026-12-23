// Пересчёт каждого равенства в решениях: «$a\cdot b=c$», «$\sqrt{..}=..$», дроби, суммы.
import { buildOge15 } from "../src/bank/oge15.js";
const toJs = (e) => { let s = e.replace(/\\approx/g, "≈").replace(/\{,\}/g, ".").replace(/(\d),(\d)/g, "$1.$2").replace(/\\cdot/g, "*").replace(/\\times/g, "*").replace(/−/g, "-").replace(/\\%/g, "").replace(/\s+/g, "").replace(/ /g, "");
  for (let k = 0; k < 4; k++) s = s.replace(/\\dfrac\{([^{}]*)\}\{([^{}]*)\}/g, "(($1)/($2))").replace(/\\sqrt\{([^{}]*)\}/g, "Math.sqrt($1)");
  s = s.replace(/\^\{([^{}]*)\}/g, "**($1)").replace(/\^(\d+)/g, "**$1").replace(/:/g, "/"); return s; };
const ev = (s) => { if (!/^[\d+\-*/().Mathsqr]+$/.test(s)) return null; try { const v = Function("return " + s)(); return Number.isFinite(v) ? v : null; } catch { return null; } };
let n = 0, bad = 0, skip = 0;
for (const b of buildOge15()) for (const t of b.block.tasks) {
  for (const m of t.solution.matchAll(/\$([^$]+)\$/g)) {
    const parts = m[1].split(/=|≈|\\approx/).map((x) => x.trim()).filter(Boolean); if (parts.length < 2) continue;
    const approx = /≈|\\approx/.test(m[1]); const vals = parts.map((p) => ev(toJs(p.replace(/^[A-Za-zА-я_{}\\0-9]*?(?=\S)/, (x) => /^[a-zA-Z]_?\{?\w*\}?$|^[A-Z]_\d$|^[A-Z]\d?$/.test(x) ? "" : x))));
    const nums = vals.filter((v) => v != null); if (nums.length < 2) { skip++; continue; }
    n++; const tol = approx ? Math.max(0.051 * Math.abs(nums[nums.length - 1]), 0.051) : 1e-6 * Math.max(1, Math.abs(nums[0]));
    if (!nums.every((v) => Math.abs(v - nums[0]) <= tol)) { bad++; console.log(`✗ ${b.id} №${t.n}: $${m[1]}$ → ${nums.join(" | ")}`); }
  }
}
console.log(`равенств проверено: ${n}, ошибок: ${bad}, не разобрано (текст, буквы): ${skip}`);
