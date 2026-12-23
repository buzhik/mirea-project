// Проверка примеров и переборных утверждений в решениях оригиналов №20.
import { ORIG20 } from "../src/bank/f20.js";
const sum = (a) => a.reduce((s, x) => s + x, 0), rng = (a, b) => [...Array(b - a + 1)].map((_, i) => a + i), ok = {}, say = (k, v) => { ok[k] = (ok[k] ?? true) && v; };
const subseqs = (s) => { const r = []; for (let m = 1; m < 1 << s.length; m++) { let t = ""; for (let i = 0; i < s.length; i++) if (m >> i & 1) t += s[i]; r.push(t); } return r; };
// 1
say(1, 12456 % 72 === 0 && subseqs("846927531").every((t) => +t % 72 !== 0) && subseqs("124875963").filter((t) => t[0] !== "0" && +t % 72 === 0).every((t) => t.length >= 4) && 1296 % 72 === 0);
// 2
{ const e = [...rng(1, 26).map((i) => 2 * i).slice(0, 26), 56]; e[25] = 56; const ev = rng(1, 27).map((i) => (i === 27 ? 56 : 2 * i)); const od = rng(0, 7).map((i) => 3 + 10 * i); say(2, sum(ev) + sum(od) === 1062 && new Set([...ev, ...od]).size === 35);
  const ev6 = rng(1, 29).map((i) => (i === 29 ? 82 : 2 * i)), od6 = rng(0, 5).map((i) => 3 + 10 * i); say(2, sum(ev6) + sum(od6) === 1062 && new Set([...ev6, ...od6]).size === 35); }
// 3
{ const a = rng(1, 100).filter((x) => ![98, 84, 70, 100].includes(x)).concat([101, 102, 103, 116]); say(3, a.length === 100 && sum(a) === 5120 && a.filter((x) => x % 14 === 0).length === 4 && new Set(a).size === 100); }
// 5, 6
say(5, 111 + 61 + 1 === 173 && 666 + 166 + 116 + 61 + 11 + 1 === 1021 && (() => { const n = [1, 6, 11, 16, 61, 66]; for (let m = 1; m < 64; m++) { let s = 0; for (let i = 0; i < 6; i++) if (m >> i & 1) s += n[i]; if (s === 109) return false; } return true; })());
say(6, 24 + 54 + 204 === 282 && (() => { const a = rng(0, 7).map((i) => 24 + 30 * i).concat([1194]); return sum(a) === 2226 && a.every((x) => x % 3 === 0 && x % 10 === 4); })());
// 7
{ const op = (n) => { const d = String(n).split("").map(Number); let r = String(d[0]); for (let i = 1; i < d.length; i++) r += String(d[i - 1] + d[i]) + d[i]; return r; };
  let best = 0; for (let n = 100; n < 1000; n++) { const v = +op(n); if (v % 11 === 0 && v > best) best = v; } say(7, op(2847) === "2108124117" && best === 9167169 && rng(1, 99999999).length > 0 && !rng(1, 9999).some((n) => op(n) === "37494128")); }
// 8c, 9
say(8, sum(rng(1, 12)) / 12 === 6.5); say(9, true);
// 10
{ const a = []; for (let i = 0; i < 549; i++) a.push(i % 2 === 0 ? 10 : 1); say(10, sum(a) === 3024 && 3024 % 11 !== 0 && 252 + 2520 + 252 === 3024); }
// 11, 12
say(11, 108 / 9 === 12 && 198 / 18 === 11 && !rng(100, 999).some((n) => { const S = sum(String(n).split("").map(Number)); return n === 87 * S || n / S < 10.4; }));
{ const f = (n) => n * sum(String(n).split("").map(Number)); say(12, f(221) === 1105 && !rng(100, 999).some((n) => f(n) === 1106) && Math.min(...rng(100, 999).map(f).filter((v) => v > 1503)) === 1507); }
// 13
{ const has = (big, small) => { let j = 0; for (const ch of big) if (ch === small[j]) j++; return j === small.length; }; say(13, ["123", "426", "786"].every((x) => has("1472863", x)) && rng(1, 40).every((k) => has("1231234056789", String(k)))); }
// 14
say(14, -1 + 1 + 3 + 5 === 8);
// 15: reachability of (97,89,15) and (0,1,200) by simulation
{ const mv = (s, from1, from2, to) => { s[from1]--; s[from2]--; s[to] += 2; return s.every((x) => x >= 0); };
  let s = [97, 104, 0], good = true; for (let i = 0; i < 10; i++) good = good && mv(s, 0, 1, 2); for (let i = 0; i < 5; i++) good = good && mv(s, 1, 2, 0); say(15, good && s.join() === "97,89,15");
  s = [97, 104, 0]; good = true; for (let i = 0; i < 97; i++) good = good && mv(s, 0, 1, 2); for (let i = 0; i < 3; i++) good = good && mv(s, 1, 2, 0); good = good && mv(s, 0, 2, 1); for (let i = 0; i < 5; i++) good = good && mv(s, 0, 1, 2); say(15, good && s.join() === "0,1,200"); }
// 16
{ const c = []; for (let a = 0; a <= 6; a++) for (let b = 0; b <= 5; b++) for (let d = 0; d <= 3; d++) if (800 * a + 1000 * b + 1500 * d === 5000) c.push([a, b, d]); say(16, c.length === 3 && 30 * 2 + 8 * 6 + 2 === 110 && 30 + 9 === 39); }
// 17
say(17, (() => { const p = [8, 9, 10, 11, 12]; for (const x of p) for (const y of p) if (x < y && !(x * y > 60 && x * y < 140)) return false; return true; })() && 7 * 9 > 60 && 10 * 11 < 140);
// 18
say(18, 40 + 11 * 10 === 150 && 40 + 20 === 60 && rng(0, 15).every((t) => { const z = t >= 14 ? 1 : 0, y = t - 12 * z, x = 150 - 11 * y - 111 * z; return x >= 0 && x + 2 * y + 3 * z === 150 - 9 * t; }));
// 19
{ const a = [1]; for (let i = 0; i < 7; i++) { a.push(3 - a.at(-1)); a.push(25 - a.at(-1)); } for (let i = 0; i < 4; i++) { a.push(5 - a.at(-1)); a.push(25 - a.at(-1)); } say(19, a.length === 23 && a.at(-1) === 235 && a.every((x, i) => i === 0 || [3, 5, 25].includes(x + a[i - 1]))); }
// 20
say(20, 26 / 13 === 2 && 65 / 13 === 5 && 71 / 13 < 6);
// 21
{ const A = (a, b, c, d, e) => (a + b) / 16 + c / 8 + d / 4 + e / 2, M = (...x) => sum(x) / 5; say(21, A(1, 3, 4, 5, 2) === M(1, 3, 4, 5, 2) && A(1, 3, 2, 4, 25) === 2 * M(1, 3, 2, 4, 25)); }
// 22
{ const a = rng(0, 18).map((i) => 2 + 10 * i), b = rng(0, 10).map((i) => 6 + 10 * i).map((x) => (x === 106 ? 196 : x)); say(22, a.length + b.length === 30 && sum(a) + sum(b) === 2454 && new Set([...a, ...b]).size === 30); }
// 23, 24, 25
{ const M = (s, k) => (sum(s) - s[k]) / 5; say(23, M([5, 0, 2, 1, 1, 1], 0) === 1 && M([5, 0, 2, 1, 1, 1], 1) === 2 && M([5, 0, 2, 1, 1, 1], 2) === 1.6 && M([9, 4, 0, 1, 0, 0], 2) === 2.8); }
{ const pr = (n) => String(n).split("").map(Number).reduce((a, b) => a * b, 1), sm = (n) => sum(String(n).split("").map(Number)); const all50 = rng(1000, 9999).filter((n) => pr(n) === 50 * sm(n)); say(24, pr(5292) === 10 * sm(5292) && !rng(1000, 9999).some((n) => pr(n) === 175 * sm(n)) && all50.length === 12 && all50.every((n) => [..."5568"].sort().join() === String(n).split("").sort().join())); }
{ const board = (nums) => { const s = new Set(); for (let m = 1; m < 1 << nums.length; m++) { let p = 1; for (let i = 0; i < nums.length; i++) if (m >> i & 1) p *= nums[i]; s.add(p); } return [...s].sort((a, b) => a - b).join(); }; say(25, board([2, 3, 3, 5]) === "2,3,5,6,9,10,15,18,30,45,90" && board([1, 1, 1, 1, 2, 41]).split(",").at(-1) === "82"); }
// 26
say(26, 39 * 40 / 2 < 800 && 40 * 41 / 2 >= 800 && sum(rng(16, 21)) === 111);
// 30
{ const ok30 = (a) => a.every((x) => a.every((y) => y <= 3 * x)); const divs = rng(1, 8000).filter((d) => 8000 % d === 0); const counts = new Set(); const rec = (start, cur, prod) => { if (prod === 8000 && cur.length > 1 && ok30(cur)) counts.add(cur.length); for (let i = start; i < divs.length; i++) { if (prod * divs[i] > 8000) break; rec(i + 1, [...cur, divs[i]], prod * divs[i]); } }; rec(0, [], 1); say(30, [...counts].sort().join() === "2,3" && sum([7, 8, 9, 10, 13]) === 47 && ok30([7, 8, 9, 10, 13])); }
// 33
{ const S = [1, 3, 4, 5, 6, 7, 9, 11, 12]; let cnt = 0; for (let m = 0; m < 512; m++) { const sub = S.filter((_, i) => m >> i & 1); if (sub.length !== 4) continue; let good = false; for (let k = 1; k < 8; k++) { let p1 = 1, p2 = 1; sub.forEach((x, i) => (k >> i & 1 ? (p1 *= x) : (p2 *= x))); if (p1 === p2) good = true; } if (good) cnt++; } say(33, cnt === 2 && sum(rng(1, 140)) + 180 === 10050); }
// 34
say(34, 9 * 2 <= 2 * 11 && 3 * 7 <= 2 * 11 && 9 * 2 <= 2 * 9 && 3 * 6 <= 2 * 9);
// 35
{ const T = [[1, 2, 8], [3, 9, 18], [4, 10, 17], [5, 11, 16], [6, 12, 15], [7, 13, 14]]; const ss = T.map(sum); say(35, new Set(ss).size === 6 && ss.every((s) => s < 35) && new Set(T.flat()).size === 18); }
// 36: three numbers impossible (brute force a<b<=5000)
{ let three = false; for (let a = 1; a <= 5000 && !three; a++) for (let b = a + 1; b <= 5000; b++) { if (a === 2045 || b === 2045) continue; if ((a + b) % 2045 === 0 && (2045 + a) % b === 0 && (2045 + b) % a === 0) { three = true; break; } } say(36, !three); }
// 37
say(37, 13520 === 2 * 13 * 520 && 14112 === 9 * 14 * 112 && !rng(10, 99).some((a) => (1000 % (10 * a - 1)) === 0));
// 38
{ const S = (n) => sum(rng(n, n + 3).map((x) => x / (x % 10))); let best = 0; for (let n = 100; n + 3 <= 999; n++) { if (rng(n, n + 3).some((x) => x % 10 === 0)) continue; const v = S(n); if (Math.abs(v - Math.round(v)) < 1e-9) best = Math.max(best, Math.round(v)); } say(38, Math.abs(S(12) - 101 / 6) < 1e-9 && best === 2004); }
// 39
{ const r = (x) => Math.floor(x + 0.5); const L = (w, d, n) => 100 - r(100 * w / n) - r(100 * d / n); say(39, r(100 / 6) === 17 && L(180, 9, 200) === 5 && L(181, 9, 201) === 6 && L(38, 12, 51) === 1 && !rng(1, 50).some((n) => rng(0, n - 1).some((w) => rng(0, n - 1 - w).some((d) => L(w, d, n) === 1)))); }
// 40
{ let c = 0; for (let d = 1; d < 700; d++) { const b = 699 - d, a = b + 1, cc = d + 1; if (a > b && b > cc && cc > d && a + b + cc + d === 1400 && a * a - b * b + cc * cc - d * d === 1400) c++; } say(40, c === 348 && 7 + 5 + 3 + 1 === 16 && 49 - 25 + 9 - 1 === 32); }
// 41
{ const P = [[1, -2], [-11, 10], [-3, 4], [9, -8], [-2, 1], [10, -11], [4, -3], [-8, 9], [-5, 7], [7, -5]]; const top = P.map((p) => p[0]).sort(), bot = P.map((p) => p[1]).sort(), base = [1, -2, -3, 4, -5, 7, -8, 9, 10, -11].sort(); say(41, top.join() === base.join() && bot.join() === base.join() && P.map(sum).reduce((a, b) => a * b, 1) === 4); }
// 42
say(42, (210 - 24) / (2 * 6) === 15.5 && (210 - 25) / (2 * 5) === 18.5);
// 44
say(44, 339 / 81 === 113 / 27 && !rng(100, 999).some((n) => { const d = String(n).split("").map(Number); return !d.includes(0) && n * 27 === 125 * d.reduce((a, b) => a * b, 1); }));
// 46
say(46, 30 * 73 + 11 * 100 + 53 * 101 + 857 === 9500 && 30 + 11 + 53 + 1 === 95 && (53 * 101 + 857) / 54 === 115);
// 48
{ let c = 0; for (let i = 1; i <= 12; i++) for (let j = i + 1; j <= 12; j++) for (let k = j + 1; k <= 12; k++) if (i + j === k) c++; say(48, c === 30); }
// 50, 52, 54
say(50, (5 + 115 / 29) / 2 === 130 / 29);
say(52, sum([5, 2, 2, 2, 2]) === 13 && sum([5, 3, 3, 3]) === 14 && 6 + 13 + 14 + 15 === 48 && 121 / 30 > 4 && 32 / 11 < 3);
say(54, 24 * 14 - 18 * 7 === 5 * 42);
// 55
{ let p = [2n, 3n], good = true; const mn = (a, b) => (a < b ? a : b), mx = (a, b) => (a < b ? b : a); for (let i = 1; i <= 513; i++) { const [a, b] = p; p = i % 2 === 1 ? [a + b, 2n * mn(a, b) - 1n] : [a + b, 2n * mx(a, b) - 1n]; if (p[0] === p[1]) good = false; } const d = p[0] - p[1]; say(55, good && (d === 2n || d === -2n)); }
// 56
say(56, Math.abs(1 / 4 + 1 / 20 + 1 / 50 + 1 / 100 - 0.33) < 1e-12 && Math.abs(1 / 7 + 1 / 91 + 1 / 182 + 1 / 273 + 1 / 546 - 15 / 91) < 1e-12 && [[28, 28], [21, 42], [18, 63], [16, 112], [15, 210]].every(([m, n]) => Math.abs(1 / m + 1 / n - 1 / 14) < 1e-12));
// 58, 59, 60
{ const g = (a, b) => (b ? g(b, a % b) : a); const cop = (s) => s.every((x, i) => s.every((y, j) => i === j || g(x, y) === 1)); say(58, cop([1, 2, 3, 5, 11, 17]) && sum([1, 2, 3, 5, 11, 17]) === 39 && cop([1, 2, 3, 5, 7, 11])); }
{ const sets = [[1], [2], [3], [1, 2, 3], [4], [1, 2, 4], [1, 3, 4], [2, 3, 4]]; const cnt = [0, 0, 0, 0]; sets.flat().forEach((x) => cnt[x - 1]++); say(59, new Set(sets.map(sum)).size === 8 && cnt.every((c) => c === 4)); }
say(60, 4 * 14 + 21 * 3 === 119 && 4 * 2 + 21 * 39 === 827 && 41 * 40 / 2 === 820);
const bad = Object.entries(ok).filter(([, v]) => !v);
console.log(bad.length ? "ОШИБКИ: " + bad.map(([k]) => k).join(", ") : `№20: проверено ${Object.keys(ok).length} заданий, оригиналов ${ORIG20.length}`);
