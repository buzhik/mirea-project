/* Материалы 1–11 классов: уроки по федеральной рабочей программе (ФРП, 2023).
   Каждый урок — теория, разбор примеров, задания с ответами и домашка.
   Задания собираются генераторами: каждый день новые, ответы считаются программой. */
(function () {
  "use strict";
  const T = String.raw;
  // ---------- случайные числа с зерном: в один день задания одинаковые, назавтра — новые ----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  function rng(seed) { let a = seed >>> 0 || 1; const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const r = { f, i: (a, b) => a + Math.floor(f() * (b - a + 1)), p: (arr) => arr[Math.floor(f() * arr.length)], b: (p = 0.5) => f() < p,
      s: (arr) => { const x = arr.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; },
      nz: (a, b) => { let v; do v = r.i(a, b); while (!v); return v; }, sg: () => (f() < 0.5 ? -1 : 1),
      co: (b) => { let v, k = 0; do v = r.i(1, b - 1); while (gcd(v, b) !== 1 && ++k < 50); return v; } };
    return r; }
  // ---------- числа и формулы ----------
    const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
  const N = (x) => { const s = Math.abs(x) >= 10000 ? Math.abs(x).toLocaleString("ru-RU").replace(/ /g, " ") : String(Math.abs(x)); return (x < 0 ? "−" : "") + s; }; // 12 500
  const D = (x, dp = 6) => { const v = Math.round(x * 10 ** dp) / 10 ** dp; return (v < 0 ? "−" : "") + String(Math.abs(v)).replace(".", ","); }; // 2,5
  const Dm = (x, dp = 6) => { const v = Math.round(x * 10 ** dp) / 10 ** dp; return String(v).replace(".", "{,}"); }; // для формул
  const sgn = (x) => (x < 0 ? "-" : "");
  function fr(a, b, simp = true) { if (b < 0) { a = -a; b = -b; } if (simp) { const g = gcd(a, b); a /= g; b /= g; } if (b === 1) return String(a); return sgn(a) + T`\frac{${Math.abs(a)}}{${b}}`; }
  function mix(a, b) { const g = gcd(a, b); a /= g; b /= g; if (b === 1) return String(a); const w = Math.trunc(a / b), r = Math.abs(a % b); return w ? `${w}` + T`\frac{${r}}{${b}}` : fr(a, b); }
  const M = (s) => "$" + s + "$";
  // коэффициент перед переменной: 1x → x, -1x → -x
  const k1 = (k, v = "x") => (k === 1 ? v : k === -1 ? "-" + v : k + v);
  // линейное выражение kx + b в формулу
  function lin(k, b, v = "x") { let s = k ? k1(k, v) : ""; if (b) s += (s ? (b > 0 ? " + " : " - ") + Math.abs(b) : String(b)); return s || "0"; }
  function poly(cs, v = "x") { // [a,b,c] → ax^2+bx+c
    const n = cs.length - 1; let s = "";
    cs.forEach((c, i) => { if (!c) return; const p = n - i, body = p === 0 ? String(Math.abs(c)) : (Math.abs(c) === 1 ? "" : Math.abs(c)) + v + (p > 1 ? "^" + p : "");
      s += s ? (c > 0 ? " + " : " - ") + body : (c < 0 ? "-" : "") + body; });
    return s || "0"; }
  const pl = (n, f) => f[(n % 10 == 1 && n % 100 != 11) ? 0 : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 1 : 2];
  // имена и предметы для сюжетов
  const NAMES = ["Маша", "Петя", "Аня", "Миша", "Катя", "Дима", "Оля", "Ваня", "Света", "Саша", "Лена", "Костя"];
  const G = (n) => /[шжчщкгх]а$/.test(n) ? n.slice(0, -1) + "и" : /я$/.test(n) ? n.slice(0, -1) + "и" : /а$/.test(n) ? n.slice(0, -1) + "ы" : n; // родительный: у Маши, у Димы
  const GIRLS = ["Маша", "Аня", "Катя", "Оля", "Света", "Лена"], BOYS = ["Петя", "Миша", "Дима", "Ваня", "Костя", "Саша"];
  const W = (n, f) => N(n) + " " + pl(Math.abs(n), f);
  const NF = { руб: ["рубль", "рубля", "рублей"], кг: ["килограмм", "килограмма", "килограммов"], деталь: ["деталь", "детали", "деталей"], книга: ["книга", "книги", "книг"], тетрадь: ["тетрадь", "тетради", "тетрадей"],
    ученик: ["ученик", "ученика", "учеников"], день: ["день", "дня", "дней"], час: ["час", "часа", "часов"], минута: ["минута", "минуты", "минут"], год: ["год", "года", "лет"], коробка: ["коробка", "коробки", "коробок"],
    пакет: ["пакет", "пакета", "пакетов"], ящик: ["ящик", "ящика", "ящиков"], раз: ["раз", "раза", "раз"], страница: ["страница", "страницы", "страниц"], км: ["километр", "километра", "километров"], человек: ["человек", "человека", "человек"],
    яблоко: ["яблоко", "яблока", "яблок"], карандаш: ["карандаш", "карандаша", "карандашей"], ряд: ["ряд", "ряда", "рядов"], место: ["место", "места", "мест"], банка: ["банка", "банки", "банок"], литр: ["литр", "литра", "литров"] };
  const LIB = { T, rng, gcd, lcm, N, D, Dm, fr, mix, M, k1, lin, poly, pl, NAMES, G, GIRLS, BOYS, W, NF };

  // ---------- описание урока ----------
  // L(название, четверть, теория, [[пример, решение]], генератор(r) → [вопрос, ответ], число заданий)
  const L = (t, q, th, ex, gen, n = 6) => ({ t, q, th, ex, gen, n });
  // пул готовых заданий с подстановкой: каждое — функция (r) → [q, a]
  const pool = (...fs) => { const g = (r) => r.p(fs)(r); g.fs = fs; return g; };
  const CUR = {};
  window.MAT2 = { CUR, LIB, L, pool };

  // ---------- задания урока ----------
  const day = Math.floor((Date.now() + 3 * 3600e3) / 864e5); // меняются в полночь по Москве
  const SEED = {};
  function tasks(les, seed, n) {
    // генераторы урока чередуются по кругу — задания разных типов, похожие стоят рядом
    const r = rng(seed), out = [], seen = new Set(), fs = les.gen.fs, ord = fs ? r.s(fs.map((_, i) => i)) : [0];
    for (let k = 0; out.length < n && k < n * 25; k++) {
      const gi = ord[k % ord.length];
      let x; try { x = fs ? fs[gi](r) : les.gen(r); } catch (e) { console.warn(les.t, e); continue; }
      if (!x || !x[0]) continue; if (seen.has(x[0])) continue; seen.add(x[0]); out.push([x[0], x[1], ord.indexOf(gi), x[2] || "", gi, x[3]]);
    }
    // [условие, ответ, решение (если генератор его даёт), номер генератора, урок]
    return out.sort((a, b) => a[2] - b[2]).map(([q, a, _, sol, gi, fig]) => [q, a, sol, gi, les, fig]);
  }
  function lessons(g) { // уроки класса + контрольная в конце каждой четверти
    const src = CUR[g] || []; const out = [];
    src.forEach((l, i) => { out.push({ ...l, i }); const nx = src[i + 1];
      if (!nx || nx.q !== l.q) { const qs = src.map((x, j) => ({ ...x, j })).filter((x) => x.q === l.q);
        out.push({ t: `Контрольная работа за ${l.q} четверть`, q: l.q, c: true, i: "c" + l.q, parts: qs,
          th: "Проверка всех тем четверти: по одному-два задания на каждую тему. Время — 40 минут. Задания с ответами для репетитора, ученику можно распечатать без ответов.",
          ex: [], n: Math.max(6, Math.min(10, qs.length)) }); } });
    return out; }
  function taskSet(g, les, extra = 0) {
    const key = g + "-" + les.i, seed = (SEED[key] || 0) * 7919 + day * 131 + String(les.i).split("").reduce((a, c) => a + c.charCodeAt(0), 0) + g * 100003 + extra;
    if (!les.c) return tasks(les, seed, extra ? 4 : les.n);
    const r = rng(seed), out = []; const per = les.parts.length >= les.n ? 1 : 2;
    les.parts.forEach((p, j) => out.push(...tasks(p, seed + j * 17 + 1, per).slice(0, per)));
    return r.s(out).slice(0, extra ? 4 : 10);
  }

  // ---------- вывод ----------
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let mq = 0; // фильтр четверти
  const has = (g, i) => S.topics.some((x) => x.src == "M" + g + "-" + i);
  function title(l, k) { return l.c ? l.t : `Урок ${k}. ${l.t}`; }
  // разбор к заданию: точное решение от генератора, иначе — правило урока и пример ТОГО ЖЕ типа:
  // разобранный пример урока, если он про то же самое, или такое же задание с другими числами из того же генератора
  const sig = (s) => { const r = String(s), t = r.replace(/\$/g, " ").replace(/\d+([.,{}]\d+)?/g, " 9 ").toLowerCase().replace(/ё/g, "е");
    const set = new Set([...(t.match(/\\[a-z]+|[\^_=<>≤≥√|()·:+−\-…∠%]|\b[a-z]\b/g) || []), ...(t.match(/[а-я]{3,}/g) || []).map((w) => w.slice(0, 5))]);
    if (/\d\s*\\frac|\d \d+\/\d/.test(r)) set.add("#mix"); if (/\d[.,]\d/.test(r)) set.add("#dec"); if (/(^|[^\d\s])\s*[−-]\s*\d/.test(r)) set.add("#neg"); if (/(^|\D)0(\D|$)/.test(r)) set.add("#zero"); return set; };
  const jac = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, a.size + b.size - n); };
  const hsh = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 17);
  function sameKind(t) {
    const [q, , , gi, les] = t, L = les || {}, f = L.gen && (L.gen.fs ? L.gen.fs[gi || 0] : L.gen);
    // 1) разобранный пример урока того же вида
    const S = sig(q); let best = null, bs = 0;
    for (const ex of L.ex || []) { const sc = jac(S, sig(ex[0])); if (sc > bs) { bs = sc; best = ex; } }
    const words = [...S].filter((x) => /^[а-я]/.test(x)).length;
    if (best && ((bs >= 0.75 && S.size >= 4) || (bs === 1 && words >= 2))) return { q: best[0], s: best[1], worked: true };
    // 2) то же задание с другими числами (тот же генератор) — с ответом, а если генератор даёт решение — с решением
    if (f) for (let k = 1; k < 30; k++) { let x; try { x = f(rng(hsh(q) + k * 7919)); } catch (e) { break; } if (x && x[0] && x[0] !== q) return { q: x[0], a: x[1], s: x[2] || "" }; }
    return null;
  }
  function solve(t) {
    const [q, a, sol, gi, les] = t, L = les || {};
    let steps;
    if (sol) steps = `<div class="sv-h">Решение</div><div class="sv-s">${String(sol).split("\n").map((x) => `<div>${E(x)}</div>`).join("")}</div>`;
    else { const ex = sameKind(t);
      steps = `<div class="sv-h">Как решать</div><div class="sv-r">${E(L.th || "")}</div>` + (ex ? ex.worked
        ? `<div class="sv-h">Разбор такого же примера</div><div class="sv-e"><div>${E(ex.q)}</div><div class="sv-es">${E(ex.s)}</div></div>`
        : `<div class="sv-h">Похожее задание с ответом</div><div class="sv-e"><div>${E(ex.q)}</div><div class="sv-es">${ex.s ? E(ex.s).replace(/\n/g, "<br>") + "<br>" : ""}Ответ: ${E(ex.a)}</div></div>` : ""); }
    return `<details class="mt-a"><summary><span class="sv-o">Решение и ответ</span><span class="sv-c">Скрыть</span></summary><div class="sv">${steps}<div class="sv-a"><span>Ответ</span><b>${E(a)}</b></div></div></details>`;
  }
  MAT2.solve = solve;
  const FG = (t) => (MAT2.figOf ? MAT2.figOf(t) : "");
  function body(g, l, k) {
    const ts = taskSet(g, l), hw = taskSet(g, l, 1);
    return `<div class="mt-b">
      <div class="mt-h">📘 Теория</div><div class="mt-th">${E(l.th)}</div>
      ${l.ex && l.ex.length ? `<div class="mt-h">✍️ Разбор примеров</div>${l.ex.map(([q, s]) => `<div class="mt-ex"><div>${E(q)}</div><div class="mt-sol">${E(s)}</div></div>`).join("")}` : ""}
      <div class="mt-h">🧩 Задания <span class="mt-n">${ts.length}</span></div>
      <ol class="mt-t">${ts.map((t) => `<li><div>${E(t[0])}</div>${FG(t)}${solve(t)}</li>`).join("")}</ol>
      <div class="mt-h">🏠 Домашнее задание</div>
      <ol class="mt-t">${hw.map((t) => `<li><div>${E(t[0])}</div>${FG(t)}${solve(t)}</li>`).join("")}</ol>
      <div class="mt-act"><button onclick="matNew(${g},'${l.i}')">🔄 Новые задания</button><button onclick="matPrint(${g},'${l.i}',0)">🖨 ${document.documentElement.dataset.role === "student" ? "Без ответов" : "Ученику"}</button><button onclick="matPrint(${g},'${l.i}',1)">🖨 С ответами</button>
      <button ${has(g, l.i) ? "disabled" : ""} onclick="matAdd(${g},'${l.i}')">${has(g, l.i) ? "✓ в программе" : "+ в программу"}</button>${typeof window.favStar === "function" ? favStar("lesson", "lesson:" + g + "-" + l.i, g + " класс · " + l.t, g + "|" + l.i, 1) : ""}</div></div>`;
  }
  MAT2.lessonHTML = (g, i) => { const l = findL(g, i); return l ? body(g, l, 0) : ""; }; // v63: урок целиком — для вкладки «Избранное»
  function view() {
    const g = mg, ls = lessons(g); let k = 0;
    const num = ls.map((l) => (l.c ? 0 : ++k));
    const qs = [1, 2, 3, 4].filter((q) => ls.some((l) => l.q === q));
    const head = `<div class="card mt-top"><div class="mt-gr">${GR.map((x) => `<button class="${x == g ? "on" : ""}" onclick="matG(${x})">${x}<span> кл.</span></button>`).join("")}</div>
      <div class="mt-i"><div><b>${g} класс · математика</b><div class="mut">${(window.MAT2.INFO || {})[g] || ""}</div></div>
      <div class="mt-st"><span><b>${num.filter(Boolean).length}</b> уроков</span><span><b>${ls.filter((l) => l.c).length}</b> контрольных</span></div></div>
      <div class="mut" style="margin:8px 0 10px">В каждом уроке — теория простыми словами, разбор примеров, задания с ответами и домашка. Задания обновляются каждый день, кнопка «Новые задания» даст ещё вариант.</div>
      <div class="mt-f"><button class="${!mq ? "on" : ""}" onclick="matQ(0)">Весь год</button>${qs.map((q) => `<button class="${mq == q ? "on" : ""}" onclick="matQ(${q})">${q} четверть</button>`).join("")}<span style="flex:1"></span><button class="pri" onclick="matAll(${g})">+ Все темы ${g} класса в программу</button></div></div>`;
    const items = ls.map((l, j) => ({ l, k: num[j] })).filter(({ l }) => !mq || l.q == mq).map(({ l, k }) =>
      `<details class="card mt-l${l.c ? " mt-c" : ""}"><summary><span class="tag">${l.c ? "Контрольная" : "Урок " + k}</span><b>${E(l.t)}</b><span class="mt-q">${l.q} четв.</span></summary>${body(g, l, k)}</details>`).join("");
    let old = ""; try { if (typeof vGen === "function" && document.documentElement.dataset.role !== "student") { /* v63: ученику блок «уроки от ИИ» со счётчиком не показываем */ const P = typeof PLAN !== "undefined" && PLAN[g]; old = `<details class="card mt-ai"${P ? " open" : ""}><summary><b>✨ Дополнительные уроки от ИИ</b><span class="mut">план года и уроки сверх программы</span></summary><div class="mt-aib">${vGen()}</div></details>`; } } catch {}
    return head + items + old;
  }
  window.matQ = (q) => { mq = q; render(); };
  window.matG = (x) => { mq = 0; setG(x); };
  window.matNew = (g, i) => { const key = g + "-" + i; SEED[key] = (SEED[key] || 0) + 1; render(); };
  function findL(g, i) { return lessons(g).find((l) => String(l.i) === String(i)); }
  function numOf(g, i) { let k = 0; for (const l of lessons(g)) { if (!l.c) k++; if (String(l.i) === String(i)) return k; } return 0; }
  window.matAdd = (g, i) => { const l = findL(g, i); if (!l || has(g, i)) return; S.topics.push({ id: uid(), title: title(l, numOf(g, i)), g, src: "M" + g + "-" + i }); upd(); flash("✅ Тема добавлена в программу"); };
  window.matAll = (g) => { let n = 0; lessons(g).forEach((l) => { if (!l.c && !has(g, l.i)) { S.topics.push({ id: uid(), title: title(l, numOf(g, l.i)), g, src: "M" + g + "-" + l.i }); n++; } }); upd(); flash(n ? `✅ Добавлено тем: ${n}` : "Все темы уже в программе"); };
  window.matPrint = (g, i, ans) => {
    const l = findL(g, i); if (!l) return; const ts = taskSet(g, l), hw = taskSet(g, l, 1), KV = "0.16.11";
    const li = (a) => a.map((t, j) => `<div class="t"><b>${j + 1}</b>${E(t[0])}${FG(t)}</div>`).join("");
    const al = (a) => a.map(([q, x, sol], j) => `<div class="s"><b>${j + 1}.</b> ${E(x)}${sol ? `<div class="sl">${String(sol).split("\n").map(E).join("<br>")}</div>` : ""}</div>`).join("");
    const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${E(title(l, numOf(g, i)))}</title><style>body{font:18px/1.6 "Times New Roman",Times,serif;max-width:760px;margin:32px auto;padding:0 16px;color:#111}h1{font-size:22px;margin:0 0 4px}h2{font-size:19px;margin:22px 0 8px}.m{color:#555;font-size:15px;margin-bottom:14px}.t{margin:0 0 14px;page-break-inside:avoid}.t b{display:inline-block;min-width:24px;border:1.5px solid #111;text-align:center;margin-right:8px}.s{margin:4px 0}.sl{color:#444;font-size:15px;margin:2px 0 8px 22px}.br{page-break-before:always}.mt-fg{margin:6px 0 4px 32px}.mt-fg svg{max-width:240px;height:auto}.efig{color:#111}.efig line,.efig polygon,.efig polyline,.efig circle,.efig path,.efig ellipse{fill:none;stroke:#111;stroke-width:1.4}.efig .dot,.efig .arw{fill:#111;stroke:none}.efig .fill,.efig .fill2{fill:#e4e4f4;stroke:none}.efig .dash{stroke-dasharray:4 3}.efig .h,.efig .h2,.efig .hs{stroke:#3a2fbf;stroke-width:1.8}.efig text{fill:#111;stroke:none;font:13px "Times New Roman",serif}.efig .grid{stroke:#aaa;stroke-width:.8;stroke-dasharray:2 2}</style>
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${KV}/katex.min.css"><script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${KV}/katex.min.js"><\/script><script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${KV}/contrib/auto-render.min.js"><\/script>
      <script>addEventListener("load",()=>{try{renderMathInElement(document.body,{delimiters:[{left:"$$",right:"$$",display:true},{left:"$",right:"$",display:false}],throwOnError:false})}catch(e){}setTimeout(()=>print(),400)})<\/script></head>
      <body><h1>${E(title(l, numOf(g, i)))}</h1><div class="m">${g} класс · Дата: ____________ · Ученик: ______________________</div>${li(ts)}<h2>Домашнее задание</h2>${li(hw)}
      ${ans ? `<h1 class="br">Ответы</h1><h2>Классная работа</h2>${al(ts)}<h2>Домашнее задание</h2>${al(hw)}` : ""}</body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.open(); w.document.write(html); w.document.close(); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([html], { type: "text/html" })); a.download = `урок-${g}кл.html`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  window.MAT2.lessons = lessons; window.MAT2.taskSet = taskSet; window.MAT2.tasks = tasks;

  // ---------- подключение ----------
  function hook() {
    if (typeof window.vMat !== "function" || window.vMat.__m) return;
    const old = window.vMat;
    window.vMat = function () { return CUR[mg] && CUR[mg].length ? view() : old.apply(this, arguments); };
    window.vMat.__m = 1;
    if (typeof tab !== "undefined" && tab === "mat") try { render(); } catch {}
  }
  window.MAT2.hook = hook;
  addEventListener("load", hook);
})();
