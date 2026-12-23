/* v129: разделы информатики (ЕГЭ, КЕГЭ). Когда выбран предмет «Информатика» (exams.js, infOn()), модуль подменяет
   экраны «ЕГЭ», «ОГЭ», «Банк заданий», главную ученика и др. своими. Данные — /js/inf/data.js (собирает scripts/build_inf.mjs
   из content/inf/), грузятся только когда открыта информатика. Ответы проверяются в браузере, прогресс — в localStorage.
   v133: ОГЭ по информатике (9 класс, 16 заданий) — /js/inf/data-oge.js, тот же справочник и тренажёр; переключатель ЕГЭ/ОГЭ
   на главной и в банке; в банке репетитор отмечает задания «В подборку» → ДЗ (iege / ioge). Карточки — /js/inf/cards.js.
   v138: банк — тысячи заданий, поэтому data.js / data-oge.js — только индекс (spec, справочник, cnt — число заданий по номерам,
   h — хэши частей, open — номера с развёрнутым ответом), а задания номера лежат в /js/inf/ege/NN.js и /js/inf/oge/NN.js
   и подгружаются, только когда номер открыт (справочник, тренажёр, банк, задача дня). Счётчики «решено» считаются по кодам
   заданий из прогресса, без загрузки частей. Списки задач показываются порциями по 20. */
(function () {
  "use strict";
  const W = window;
  const on = () => typeof W.infOn === "function" && W.infOn();
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ls = { get: (k, d) => { try { const v = localStorage.getItem("inf_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem("inf_" + k, JSON.stringify(v)); } catch (e) {} } };
  const pl = (n, a, b, c) => { n = Math.abs(n) % 100; const d = n % 10; return n > 10 && n < 20 ? c : d > 1 && d < 5 ? b : d === 1 ? a : c; };
  // состояние справочника и тренажёра — отдельно для ЕГЭ и ОГЭ
  const st = { v: { ege: "ref", oge: "ref" }, n: { ege: 0, oge: 0 }, bank: { ege: 0, oge: 0 }, open: {}, mine: {}, res: {}, more: {} };
  let EX = "ege"; // экзамен экрана, который сейчас рисуется (ege | oge)
  const exPref = () => (ls.get("ex", "ege") === "oge" ? "oge" : "ege"); // выбор ЕГЭ/ОГЭ на главной и в банке

  // ---------- данные: грузятся по требованию ----------
  const SRC = { ege: ["/js/inf/data.js", "INF"], oge: ["/js/inf/data-oge.js", "INF_OGE"], cards: ["/js/inf/cards.js", "INF_CARDS"] };
  const DATA = {}, LOADING = {}, ERR = {};
  function need(k) {
    if (DATA[k] || LOADING[k]) return DATA[k] || null;
    if (W[SRC[k][1]]) return (DATA[k] = W[SRC[k][1]]);
    LOADING[k] = 1;
    const sc = document.createElement("script"); sc.src = SRC[k][0];
    sc.onload = () => { LOADING[k] = 0; DATA[k] = W[SRC[k][1]] || null; if (!DATA[k]) ERR[k] = "нет данных"; if (on()) W.render(); };
    sc.onerror = () => { LOADING[k] = 0; ERR[k] = "не загрузилось"; if (on()) W.render(); };
    document.head.appendChild(sc);
    return null;
  }
  const X = (ex) => DATA[ex || EX] || null;
  // ---------- v138: задания номера — отдельная часть /js/inf/<ex>/NN.js, грузится по требованию ----------
  const PFX = { ege: "IE", oge: "IO" }, CH = {}, WAIT = {};
  const nn = (n) => String(n).padStart(2, "0");
  function chunk(ex, n) {
    ex = ex || EX; n = +n; const d = X(ex); if (!d || !n) return null;
    d.tasks = d.tasks || {};
    if (d.tasks[n]) return d.tasks[n];
    const key = ex + "/" + n, T = W.INF_T || {};
    if (T[key]) { d.tasks[n] = T[key]; return d.tasks[n]; }
    if (!d.cnt || !d.cnt[n]) return (d.tasks[n] = []);
    if (CH[key] === 1 || CH[key] === "err") return null;
    CH[key] = 1;
    const fin = (ok) => { const a = (W.INF_T || {})[key]; if (ok && a) { d.tasks[n] = a; CH[key] = 0; } else CH[key] = "err";
      (WAIT[key] || []).splice(0).forEach((f) => f(d.tasks[n] || [])); if (on()) W.render(); };
    const sc = document.createElement("script"); sc.src = `/js/inf/${ex}/${nn(n)}.js` + (d.h && d.h[n] ? "?v=" + d.h[n] : "");
    sc.onload = () => fin(true); sc.onerror = () => fin(false);
    document.head.appendChild(sc);
    return null;
  }
  const chunkErr = (n, ex) => CH[(ex || EX) + "/" + +n] === "err";
  /** Promise с заданиями номера (для тестов и других модулей): infTasks("ege", 7).then(list => …) */
  W.infTasks = (ex, n) => new Promise((res) => { ex = ex === "oge" ? "oge" : "ege";
    const go = () => { const a = chunk(ex, n); if (a) return res(a); if (chunkErr(n, ex)) return res([]); (WAIT[ex + "/" + +n] = WAIT[ex + "/" + +n] || []).push(res); };
    if (X(ex)) go(); else { need(ex); const t = setInterval(() => { if (X(ex)) { clearInterval(t); go(); } else if (ERR[ex]) { clearInterval(t); res([]); } }, 50); } });
  const cntOf = (n, ex) => { const d = X(ex); return (d && d.cnt && +d.cnt[n]) || 0; };
  const totalOf = (ex) => { const d = X(ex); return d && d.cnt ? Object.values(d.cnt).reduce((a, b) => a + b, 0) : 0; };
  /** решено задач номера n (или всего экзамена, если n не задан) — по кодам IE07-0001… из прогресса, без загрузки частей */
  const solvedOf = (n, ex) => { const p = PFX[ex || EX] + (n ? nn(n) + "-" : ""), d = done(); let c = 0; for (const k in d) if (d[k] === 1 && k.startsWith(p)) c++; return c; };
  const PAGE = 20;
  const moreKey = (n, ex) => (ex || EX) + "/" + n;
  W.infMore = (n, ex) => { const k = moreKey(n, ex); st.more[k] = (st.more[k] || PAGE) + PAGE; W.render(); };
  /** карточки задач номера порциями по PAGE (+ кнопка «Показать ещё»); пока часть грузится — заглушка */
  function taskList(n, opts = {}) {
    const ex = opts.ex || EX, T = chunk(ex, n);
    if (!T) return chunkErr(n, ex) ? `<div class="card"><div class="mut">Не удалось загрузить задачи №${n}. Обнови страницу.</div></div>`
      : `<div class="card fx-sk" role="status"><span>Загружаю задачи №${n}…</span><i></i><i></i><i></i><i></i></div>`;
    // v148.5: бесплатный тариф — как в банке математики и русского: в каждом номере открыты первые BANK_FREE_PAGES × 20 заданий
    const pl0 = W.__plan || {}, paid = !!pl0.unlimited || pl0.plan === "pro";
    if (!paid && W.__bankFree === undefined) { W.__bankFree = 2; try { fetch("/api/bank/meta", { credentials: "same-origin" }).then((r) => r.json()).then((m) => { if (m && m.freePages != null && m.freePages !== W.__bankFree) { W.__bankFree = m.freePages; W.render(); } }).catch(() => {}); } catch (e) {} }
    const cap = paid ? T.length : Math.min(T.length, (W.__bankFree ?? 2) * 20), hidden = T.length - cap;
    const lim = Math.min(cap, st.more[moreKey(n, ex)] || PAGE), rest = cap - lim;
    const lock = !paid && hidden > 0 && rest <= 0 ? (W.bkProCard ? W.bkProCard({ n, label: (ex === "oge" ? "ОГЭ" : "ЕГЭ") + " · №" + n, hidden, total: T.length, free: cap, inf: 1, unit: ["задача", "задачи", "задач"], pay: "paywall('pro')", types: new Set(T.map((t) => t.tyName || "")).size, preview: T.slice(cap, cap + 3).map((t) => ({ tyName: t.tyName || "", line: specOf(n, ex).t })) }) : `<div class="card bk-lock"><div class="bk-lock-i">🔒</div><h3>Ещё ${hidden} ${pl(hidden, "задача", "задачи", "задач")} — в тарифе Pro</h3><p class="mut">На бесплатном тарифе в каждом номере открыты первые ${cap} задач. В Pro — все задачи по информатике с файлами, разборами и кодом решения.</p><div class="bk-lock-b"><button class="pri" onclick="paywall('pro')">Подключить Pro</button></div></div>`) : ""; // v151: «что внутри Pro» — bkProCard из find151.js
    return T.slice(0, lim).map((t, k) => taskCard(n, t, k, opts)).join("")
      + (rest > 0 ? `<div class="if-more"><button class="ghost" onclick="infMore(${n},'${ex}')">Показать ещё ${Math.min(PAGE, rest)} из ${rest}</button></div>` : "") + lock;
  }
  const META = {
    ege: { cnt: 27, pts: 29, time: "3 ч 55 мин", lang: "Python", short: "ЕГЭ", tab: "ege", prompt: "scorly@ege:~/informatika$", cmd: "python3 kege.py", title: "ЕГЭ по информатике",
      text: "КЕГЭ — экзамен на компьютере: 27 заданий, свои программы на Python, файлы с данными. Здесь — справочник по каждому номеру, тренажёр и шпаргалка по Python.",
      groups: [["Теория и логика", [1, 2, 3, 4, 5, 6, 7, 8]], ["Данные и сети", [9, 10, 11, 12, 13, 14, 15]], ["Алгоритмы и игры", [16, 17, 18, 19, 20, 21]], ["Программирование", [22, 23, 24, 25, 26, 27]]] },
    oge: { cnt: 16, pts: 21, time: "2 ч 30 мин", lang: "Python · КуМир", short: "ОГЭ", tab: "oge", prompt: "scorly@oge:~/9klass$", cmd: "python3 oge.py", title: "ОГЭ по информатике",
      text: "16 заданий: №1–10 на бланке, №11–16 на компьютере. Справочник по каждому номеру, свои задачи с проверкой ответа и разбором на Python, Робот на КуМире с решениями.",
      groups: [["Часть 1 · краткий ответ", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]], ["Часть 2 · на компьютере, проверяют эксперты", [13, 14, 15, 16]]] },
  };
  const M = (ex) => META[ex || EX];
  const done = () => ls.get("done", {}); // { taskId: 1 | 0 }
  const markDone = (id, ok) => { const d = done(); d[id] = ok ? 1 : 0; ls.set("done", d); if (typeof W.bkMark === "function") W.bkMark(id, ok); }; // v150: и в прогресс банка на сервере
  const specOf = (n, ex) => { const d = X(ex); return (d && d.spec.find((x) => x.n === +n)) || { n, s: "Задание " + n, t: "" }; };
  const tasksOf = (n, ex) => chunk(ex, n) || [];   // v138: подгружает часть номера, пока грузится — []
  const loadedTasks = (ex) => { const d = X(ex); return d && d.tasks ? Object.values(d.tasks).flat() : []; };

  // ---------- подсветка Python и мини-markdown ----------
  const KW = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "));
  const BI = new Set("print range len int str float list dict set tuple sorted sum min max abs map filter zip enumerate open input bin oct hex ord chr all any round divmod pow reversed format isinstance product permutations combinations lru_cache cache".split(" "));
  function hiPy(code) {
    const rx = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|f?"(?:\\.|[^"\\\n])*"|f?'(?:\\.|[^'\\\n])*')|\b(0[box][0-9a-fA-F_]+|\d+(?:\.\d+)?)\b|\b([A-Za-z_][A-Za-z_0-9]*)\b/g;
    let out = "", last = 0, m, prevDef = false;
    while ((m = rx.exec(code))) {
      out += E(code.slice(last, m.index)); last = rx.lastIndex;
      if (m[1]) out += `<span class="tk-c">${E(m[1])}</span>`;
      else if (m[2]) out += `<span class="tk-s">${E(m[2])}</span>`;
      else if (m[3]) out += `<span class="tk-n">${E(m[3])}</span>`;
      else { const w = m[4]; if (prevDef) { out += `<span class="tk-f">${E(w)}</span>`; prevDef = false; continue; } if (KW.has(w)) { out += `<span class="tk-k">${w}</span>`; prevDef = w === "def" || w === "class"; continue; } out += BI.has(w) ? `<span class="tk-b">${w}</span>` : E(w); }
    }
    return out + E(code.slice(last));
  }
  // КуМир (ОГЭ №15): ключевые слова и команды Робота
  const hiKum = (code) => E(code).replace(/(^|[^\wА-Яа-яЁё])(алг|нач|кон|нц|кц|пока|если|то|иначе|все|использовать|и|или|не)(?=[^\wА-Яа-яЁё]|$)/gm, '$1<span class="tk-k">$2</span>')
    .replace(/(^|[^\wА-Яа-яЁё])(вверх|вниз|влево|вправо|закрасить)(?=[^\wА-Яа-яЁё]|$)/gm, '$1<span class="tk-f">$2</span>').replace(/(^|\n)(\s*\|[^\n]*)/g, '$1<span class="tk-c">$2</span>');
  let codeN = 0; const CODES = {};
  function codeBlock(code, lang) {
    const id = "ic" + ++codeN; CODES[id] = code;
    const py = !lang || /^(py|python|python3)$/i.test(lang);
    const kum = /^text$/i.test(lang || "") && /(^|\n)\s*(нц|алг|нач)\b/.test(code);
    const pic = /^text$/i.test(lang || "") && !kum;
    return `<div class="if-code${pic ? " if-pic" : ""}"><span class="lang">${E(kum ? "кумир" : pic ? "" : lang || "python")}</span><pre>${py ? hiPy(code) : kum ? hiKum(code) : E(code)}</pre>${pic ? "" : `<button class="cp" onclick="infCopy('${id}',this)">Копировать</button>`}</div>`;
  }
  W.infCopy = (id, b) => { const t = CODES[id] || ""; const ok = () => { b.textContent = "Скопировано ✓"; setTimeout(() => (b.textContent = "Копировать"), 1500); };
    try { navigator.clipboard.writeText(t).then(ok, () => { const r = document.createRange(); r.selectNodeContents(b.parentElement.querySelector("pre")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }); } catch (e) {} };
  const inl = (s) => E(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>");
  // ячейки таблицы: «|» внутри ячейки экранируется как «\|» (запросы «А | Б» в ОГЭ №8)
  const cellsOf = (r) => r.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
  function md(src) {
    const L = String(src || "").replace(/\r/g, "").split("\n"); let h = "", i = 0;
    while (i < L.length) {
      const l = L[i];
      const f = l.match(/^```\s*([\w+-]*)\s*$/);
      if (f) { const buf = []; i++; while (i < L.length && !/^```\s*$/.test(L[i])) buf.push(L[i++]); i++; h += codeBlock(buf.join("\n"), f[1]); continue; }
      if (/^\s*\|/.test(l)) { const rows = []; while (i < L.length && /^\s*\|/.test(L[i])) rows.push(L[i++]); const body = rows.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r)); const [hd, ...rest] = body;
        h += `<div class="if-tw"><table><tr>${cellsOf(hd).map((c) => `<th>${inl(c)}</th>`).join("")}</tr>${rest.map((r) => `<tr>${cellsOf(r).map((c) => `<td>${inl(c)}</td>`).join("")}</tr>`).join("")}</table></div>`; continue; }
      if (/^>\s?/.test(l)) { const q = []; while (i < L.length && /^>\s?/.test(L[i])) q.push(L[i++].replace(/^>\s?/, "")); h += `<blockquote class="if-quote">${q.map(inl).join("<br>")}</blockquote>`; continue; }
      const hm = l.match(/^#{1,4}\s+(.*)/); if (hm) { h += `<h4>${inl(hm[1])}</h4>`; i++; continue; }
      if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) { const ord = /^\s*\d/.test(l), st0 = ord ? +l.match(/\d+/)[0] : 1; const items = []; while (i < L.length && /^\s*([-*•]|\d+[.)])\s+/.test(L[i])) items.push(L[i++].replace(/^\s*([-*•]|\d+[.)])\s+/, "")); h += `<${ord ? (st0 > 1 ? `ol start="${st0}"` : "ol") : "ul"}>${items.map((x) => `<li>${inl(x)}</li>`).join("")}</${ord ? "ol" : "ul"}>`; continue; }
      if (!l.trim()) { i++; continue; }
      const p = []; while (i < L.length && L[i].trim() && !/^```|^\s*\||^>|^#{1,4}\s|^\s*([-*•]|\d+[.)])\s+/.test(L[i])) p.push(L[i++]);
      if (!p.length) { h += `<p>${inl(L[i++])}</p>`; continue; }
      h += `<p>${p.map(inl).join("<br>")}</p>`;
    }
    return `<div class="if-md">${h}</div>`;
  }
  W.infMd = md;

  // ---------- рисунки к условию (v133) ----------
  // fig = { type: "isvg", svg } или массив таких; SVG строят verify/vNN.py из данных задания (граф №1, точки №27).
  // Свой контент, но чистим ещё раз: без <script>, <foreignObject>, on*-атрибутов и javascript:-ссылок.
  const cleanSvg = (s) => String(s || "").trim().replace(/<script[\s\S]*?<\/script\s*>/gi, "").replace(/<script[^>]*\/?>/gi, "").replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href\s*=\s*["']?)\s*javascript:[^"'\s>]*/gi, "$1#");
  const svgBox = (s) => { s = String(s || "").trim(); return /^<svg[\s>]/.test(s) && /<\/svg>$/.test(s) ? `<div class="if-fig">${cleanSvg(s)}</div>` : ""; };
  function figHtml(f) {
    if (!f) return "";
    if (Array.isArray(f)) { const a = f.map(figHtml).filter(Boolean); return a.length > 1 ? `<div class="if-figs">${a.join("")}</div>` : a.join(""); }
    if (typeof f === "string") return svgBox(f);
    if (f.type === "isvg") return svgBox(f.svg);
    try { return typeof W.figSVG === "function" ? W.figSVG(f) : ""; } catch (e) { return ""; }
  }
  W.infFig = figHtml;
  // общий figSVG() (ДЗ, банк, пробник, доска) рисует такие рисунки через FIGX.isvg
  W.FIGX = Object.assign(W.FIGX || {}, { isvg: (f) => svgBox(f && f.svg) });

  // ---------- v139: файлы к заданию «как на экзамене» ----------
  // files: [{ name, size, url? }] — url приходит от сервера (ДЗ, пробник, доска); в банке строим его по коду задания.
  // Блок — «$ ls ./files»: имя файла, размер, кнопка «Скачать» (обычная ссылка с download — работает и на телефоне).
  const fsize = (n) => (n < 1024 ? n + " Б" : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " КБ" : (n / 1048576).toFixed(1).replace(".", ",") + " МБ");
  const fext = (nm) => (String(nm).match(/\.(\w+)$/) || [])[1] || "";
  // v141: №27 — подпись «файл А» / «файл Б» для старых заданий с файлами 27_A.txt / 27_B.txt; с 2027 года файл один — 27.txt (без подписи)
  const lbl = (nm) => { const m = String(nm).match(/^\d+_([AB])\.txt$/); return m ? `файл ${m[1] === "A" ? "А" : "Б"} · ` : ""; };
  function filesHtml(files, opts = {}) {
    if (!Array.isArray(files) || !files.length) return "";
    const L = files.map((f) => {
      const url = f.url || (opts.id ? `/api/inf/file/${encodeURIComponent(opts.id)}/${encodeURIComponent(f.name)}` : "");
      if (!url || !/^\/api\/inf\/file\//.test(url)) return "";
      const main = `<a class="if-file" href="${E(url)}" download="${E(f.name)}" data-name="${E(f.name)}" data-size="${+f.size || 0}" rel="nofollow"><span class="if-fi" aria-hidden="true">${E(fext(f.name) || "file")}</span><b>${E(f.name)}</b><span class="if-fs">${lbl(f.name)}${f.size ? fsize(+f.size) : ""}</span><span class="if-fd">Скачать</span></a>`;
      // v141: к таблице *.ods (формат экзамена) — копия для Excel *.xlsx с теми же данными (сервер строит её по тому же адресу)
      if (!/\.ods$/i.test(f.name)) return main;
      const xn = f.name.replace(/\.ods$/i, ".xlsx"), xu = url.replace(/[^/]*$/, encodeURIComponent(xn));
      return main + `<a class="if-file if-alt" href="${E(xu)}" download="${E(xn)}" data-name="${E(xn)}" rel="nofollow" title="Те же данные в формате Microsoft Excel"><span class="if-fi" aria-hidden="true">xlsx</span><b>${E(xn)}</b><span class="if-fs">для Excel</span><span class="if-fd">Скачать</span></a>`;
    }).join("");
    if (!L) return "";
    const one = files.length === 1;
    return `<div class="if-files${opts.compact ? " c" : ""}" role="group" aria-label="${one ? "Файл к заданию" : "Файлы к заданию"}"><div class="if-fh"><span>$ ls ./files</span><em>${one ? "файл к заданию" : "файлы к заданию"} — как на экзамене</em></div><div class="if-fl">${L}</div></div>`;
  }
  W.infFiles = filesHtml;

  // ---------- проверка ответа ----------
  const norm = (s) => String(s || "").toLowerCase().replace(/ответ\s*:?/g, "").replace(/ё/g, "е").replace(/[;|]/g, " ").replace(/(\d),(\d)/g, "$1.$2").replace(/,/g, " ").replace(/\s+/g, " ").trim();
  // v152: числа — точно, как десятичные строки (без допуска и потери точности длинных чисел); «00» ≠ «0» — ведущие нули важны
  const canon = (t) => { const m = String(t).match(/^([+-]?)(\d*)(?:\.(\d*))?$/); if (!m || (!m[2] && !m[3])) return null; const i = m[2].replace(/^0+(?=\d)/, "") || "0", f = (m[3] || "").replace(/0+$/, ""); return (m[1] === "-" && (i !== "0" || f) ? "-" : "") + i + (f ? "." + f : ""); };
  const tokEq = (t, k) => { if (t === k) return true; if (/^-?0\d/.test(k) || /^-?0\d/.test(t)) return false; const a = canon(t), b = canon(k); return a !== null && b !== null ? a === b : t !== "" && k !== "" && isFinite(t) && isFinite(k) && +t === +k; };
  const same1 = (x, y) => { if (!x) return false; if (x === y) return true; const nx = x.split(" "), ny = y.split(" "); return nx.length === ny.length && nx.every((t, k) => tokEq(t, ny[k])); };
  const same = (a, b) => { const R = String(b || ""); if (/\sили\s/.test(R)) return R.split(/\s+или\s+/).some((r) => same(a, r)); const y = norm(R); return same1(norm(a), y) || same1(norm(String(a || "").replace(/,/g, " ")), y); };
  W.infSame = same;
  W.infAns = (id, v) => { st.mine[id] = v; };
  const byId = (id) => { for (const ex of ["ege", "oge"]) { const t = loadedTasks(ex).find((x) => x.id === id); if (t) return t; } return null; };
  W.infCheck = (n, k, ex) => { const t = tasksOf(n, ex || EX)[k]; if (!t || t.open) return; const v = st.mine[t.id] ?? (document.getElementById("ia-" + t.id) || {}).value; const ok = same(v, t.answer); st.res[t.id] = ok ? "ok" : "bad"; if (ok) st.open[t.id] = true; markDone(t.id, ok); W.render();
    try { const a = document.getElementById("ia-" + t.id), box = a && a.parentNode; if (ok && W.fxWin) W.fxWin(box.querySelector(".ok")); else if (!ok && W.fxNo) W.fxNo(a); } catch (e) {} }; // v135: всплеск 0/1 при верном ответе
  W.infSelf = (id) => { const d = done(); markDone(id, d[id] !== 1); st.open[id] = true; W.render(); }; // развёрнутый ответ — «сделал сам»
  W.infShow = (id) => { st.open[id] = !st.open[id]; W.render(); };
  W.infKey = (ev, n, k, ex) => { if (ev.key === "Enter") { ev.preventDefault(); W.infCheck(n, k, ex); } };

  // ---------- навигация ----------
  W.infView = (v, ex) => { ex = ex || EX; st.v[ex] = v; st.n[ex] = 0; W.render(); scrollTo(0, 0); };
  W.infOpen = (n, ex) => { st.n[ex || EX] = +n; W.render(); scrollTo(0, 0); };
  W.infBack = (ex) => { st.n[ex || EX] = 0; W.render(); scrollTo(0, 0); };
  W.infBankN = (n, ex) => { st.bank[ex || EX] = +n; W.render(); };
  W.infEx = (ex) => { ls.set("ex", ex === "oge" ? "oge" : "ege"); W.render(); }; // переключатель ЕГЭ/ОГЭ (главная, банк)
  /** перейти в раздел t; n — открыть номер справочника (t = "ege" | "oge") */
  W.infGo = (t, n) => { if (n) { const ex = t === "oge" ? "oge" : "ege"; st.v[ex] = "ref"; st.n[ex] = +n; } if (typeof navGo === "function") navGo(t); else { W.tab = t; W.render(); } scrollTo(0, 0); };

  // ---------- блоки ----------
  function hero(opts = {}) {
    const m = M(), d = X(), pts = d ? d.spec.reduce((s, x) => s + (+x.pts || 1), 0) : m.pts;
    return `<section class="if-hero"><div class="if-prompt">${E(opts.prompt || m.prompt)} <span>${E(opts.cmd || m.cmd)}</span><u></u></div>
      <h2>${E(opts.title || m.title)}</h2><p>${E(opts.text || m.text)}</p>
      ${opts.nometa ? "" : `<div class="if-meta"><span><b>${m.cnt}</b>заданий</span><span><b>${pts}</b>первичных баллов</span><span><b>${m.time}</b>на работу</span><span><b>${E(m.lang)}</b>${EX === "oge" ? "языки" : "основной язык"}</span></div>`}
      ${opts.cta ? `<div class="if-cta">${opts.cta}</div>` : ""}</section>`;
  }
  /** переключатель ЕГЭ / ОГЭ */
  const exSwitch = (cur) => `<div class="seg if-exsw" role="tablist" aria-label="Экзамен">${[["ege", "ЕГЭ · 11 класс"], ["oge", "ОГЭ · 9 класс"]].map(([k, t]) => `<button role="tab" aria-selected="${cur === k}" class="${cur === k ? "on" : ""}" onclick="infEx('${k}')">${t}</button>`).join("")}</div>`;
  const VIEWS_SEG = { ege: [["ref", "Справочник по заданиям"], ["train", "Тренажёр"], ["py", "Шпаргалка Python"]], oge: [["ref", "Справочник по заданиям"], ["train", "Тренажёр"], ["py", "Шпаргалка Python"], ["about", "Об экзамене"]] };
  const seg = () => `<div class="seg">${VIEWS_SEG[EX].map(([k, t]) => `<button class="${st.v[EX] === k ? "on" : ""}" onclick="infView('${k}','${EX}')">${t}</button>`).join("")}</div>`;
  const isOpen = (s) => /развёрнут/.test(s.kind || "");
  function tile(n, act) {
    const s = specOf(n), T = { length: cntOf(n) }, solved = solvedOf(n);
    return `<button class="if-t" onclick="${act || `infOpen(${n},'${EX}')`}"><span class="if-no">${n}</span><b>${E(s.s)}</b><span class="if-sub">${E(s.t || "")}</span>
      <span class="if-tags"><span>${E(s.kind || "число")}</span><span>${+s.pts || 1} ${pl(+s.pts || 1, "балл", "балла", "баллов")}</span>${s.file ? `<span class="f">${EX === "oge" ? "компьютер" : "файл"}</span>` : ""}${T.length ? `<span>${solved}/${T.length}</span>` : ""}</span></button>`;
  }
  function refList() {
    return M().groups.map(([g, ns]) => `<div class="if-h">${E(g)} <small>№${ns[0]}–${ns[ns.length - 1]}</small></div><div class="if-grid">${ns.map((n) => tile(n)).join("")}</div>`).join("");
  }
  // ---------- подборка для ДЗ (репетитор, банк) ----------
  const tutor = () => !(typeof W.isStudent === "function" && W.isStudent()) && document.documentElement.dataset.role !== "student";
  const examId = (ex) => (ex === "oge" ? "ioge" : "iege");
  const sel = () => (W.BK && W.BK.sel instanceof Map ? W.BK.sel : null);
  const keepSel = () => { try { localStorage.setItem("bk_sel", JSON.stringify([...sel().values()])); } catch (e) {} };
  W.infPick = (id) => {
    const S = sel(), t = byId(id); if (!S || !t) return;
    const ex = /^IO/.test(id) ? "ioge" : "iege";
    if (S.has(id)) S.delete(id);
    else { const other = [...S.values()].find((x) => x.exam !== ex); if (other) { typeof flash === "function" && flash(`В подборке задания другого экзамена (${typeof examName === "function" ? examName(other.exam) : other.exam}) — сначала выдайте или очистите её`); return; }
      S.set(id, { id, n: t.n, ty: t.ty, text: t.text, answer: t.answer, solution: t.solution, exam: ex }); }
    keepSel(); W.render();
  };
  W.infPickClear = () => { const S = sel(); if (S) { S.clear(); keepSel(); W.render(); } };
  function pickBar() {
    const S = sel(); if (!S || !S.size || !tutor()) return ""; const L = [...S.values()].filter((x) => /^i(e|o)ge$/.test(x.exam)); if (!L.length) return "";
    const pf = W.HW && W.HW.pickFor;
    return `<div class="bk-bar if-pickbar" role="region" aria-label="Подборка"><span><b>${L.length}</b> ${pl(L.length, "задание", "задания", "заданий")} в подборке <span class="mut">(${E(typeof examName === "function" ? examName(L[0].exam) : "")}: ${[...new Set(L.map((x) => x.n))].sort((a, b) => a - b).map((n) => "№" + n).join(", ")})</span></span>${typeof W.hwFromBank === "function" ? `<button class="pri" onclick="hwFromBank()">📝 ${pf ? "Выдать как ДЗ: " + E(pf.name) : "В домашнее задание"}</button>` : ""}<button onclick="infPickClear()">Очистить</button></div>`;
  }
  function taskCard(n, t, k, opts = {}) {
    const r = st.res[t.id], d = done()[t.id], opened = !!st.open[t.id], ex = opts.ex || EX, s = specOf(n, ex), kind = s.kind || "";
    const sol = String(t.solution || ""), S = opts.pick && sel(), picked = S && S.has(t.id);
    const pick = opts.pick && S && tutor() ? `<label class="bk-pick${picked ? " on" : ""}" style="margin-left:auto"><input type="checkbox" ${picked ? "checked" : ""} onchange="infPick('${E(t.id)}')"><span>В подборку</span></label>` : "";
    const head = `<div class="if-stats"><span class="if-chip">№${n} · задача ${k + 1}</span>${t.tyName ? `<span>${E(t.tyName)}</span>` : ""}${d === 1 ? `<span style="color:var(--good)">✓ ${t.open ? "сделано" : "решена"}</span>` : ""}<span class="if-id">${E(t.id)}</span>${pick}</div>${t.ref ? `<div class="if-ref" title="Задание своё; формат — по официальным материалам ФИПИ">${E(t.ref)}</div>` : ""}`;
    if (t.open) {
      return `<div class="card if-task if-open${d === 1 ? " ok" : ""}">${head}<div class="if-q">${md(t.text)}</div>${t.fig ? figHtml(t.fig) : ""}${filesHtml(t.files, { id: t.id })}
        <div class="if-ans"><span class="mut" style="flex:1 1 220px">Развёрнутый ответ — на экзамене его проверяют эксперты. Выполни задание, затем сверься с решением и критериями.</span><button class="${d === 1 ? "" : "pri"}" onclick="infSelf('${E(t.id)}')">${d === 1 ? "↺ Снять отметку" : "✓ Сделал(а)"}</button></div>
        <details${opened ? " open" : ""}><summary onclick="event.preventDefault();infShow('${E(t.id)}')">Решение и критерии</summary>${opened ? md(sol) : ""}</details></div>`;
    }
    const ph = /два/.test(kind) ? "два числа через пробел" : /последоват/.test(kind) ? "числа через пробел, как в условии" : /слово или/.test(kind) ? "ответ" : /слово/.test(kind) ? "буквы без пробелов" : "число";
    const im = /слово|последоват/.test(kind) ? "text" : "decimal";
    return `<div class="card if-task${r ? " " + r : d === 1 ? " ok" : ""}">${head}
      ${t.fig ? figHtml(t.fig) : ""}<div class="if-q">${md(t.text)}</div>${filesHtml(t.files, { id: t.id })}
      <div class="if-ans"><input id="ia-${E(t.id)}" value="${E(st.mine[t.id] || "")}" placeholder="${ph}" oninput="infAns('${E(t.id)}',this.value)" onkeydown="infKey(event,${n},${k},'${ex}')" autocomplete="off" spellcheck="false" inputmode="${im}" aria-label="Ответ">
        <button class="pri" onclick="infCheck(${n},${k},'${ex}')">Проверить</button>${r === "ok" ? `<span class="ok">✓ верно</span>` : r === "bad" ? `<span class="bad">✗ пока нет</span>` : ""}</div>
      ${sol ? `<details${opened ? " open" : ""}><summary onclick="event.preventDefault();infShow('${E(t.id)}')">Разбор и код решения</summary>${opened ? md(sol) : ""}</details>` : ""}</div>`;
  }
  function numPage(n) {
    const s = specOf(n), th = (X() && X().th[n]) || null, T = { length: cntOf(n) }, solved = solvedOf(n), cnt = M().cnt;
    return `<div class="if"><div class="if-top"><button class="ghost" onclick="infBack('${EX}')">← Все задания</button><span class="sp"></span>${n > 1 ? `<button class="ghost" onclick="infOpen(${n - 1},'${EX}')">№${n - 1}</button>` : ""}${n < cnt ? `<button class="ghost" onclick="infOpen(${n + 1},'${EX}')">№${n + 1} →</button>` : ""}</div>
      <div class="card"><div class="if-tt"><span class="if-no">${n}</span><div style="min-width:0"><div class="mut" style="font:600 12px var(--f-mono);margin-bottom:4px">${E(M().short)}${s.level ? " · " + E(s.level) + " уровень" : ""}${s.part ? " · часть " + s.part : ""}</div><h2>${E(s.s)}</h2><div class="mut" style="margin-top:4px">${E(s.t || "")}</div>
        <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><span class="if-chip">${+s.pts || 1} ${pl(+s.pts || 1, "балл", "балла", "баллов")}</span><span class="if-chip">ответ: ${E(s.kind || "число")}</span>${s.file ? `<span class="if-chip" style="background:var(--acl2);color:var(--ac2)">${EX === "oge" ? "на экзамене — на компьютере" : "на экзамене — с файлом"}</span>` : ""}</div></div></div></div>
      ${th ? `<div class="card if-sec"><h3><i>?</i>Что проверяет и что знать</h3>${md(th.rule)}</div>
      ${th.algo && th.algo.length ? `<div class="card if-sec"><h3><i>→</i>Как решать</h3><ol class="if-list">${th.algo.map((x) => `<li>${md(x).replace(/^<div class="if-md"><p>|<\/p><\/div>$/g, "")}</li>`).join("")}</ol></div>` : ""}
      ${th.traps && th.traps.length ? `<div class="card if-sec"><h3><i>!</i>Ловушки</h3><ul class="if-list">${th.traps.map((x) => `<li>${md(x).replace(/^<div class="if-md"><p>|<\/p><\/div>$/g, "")}</li>`).join("")}</ul></div>` : ""}
      ${th.memo && th.memo.length ? `<div class="if-memo"><i>&gt;_</i><div>${(Array.isArray(th.memo) ? th.memo : [th.memo]).map(inl).join("<br>")}</div></div>` : ""}` : `<div class="if-soon"><b>Справочник по этому номеру готовится</b></div>`}
      ${T.length ? `<div class="if-h">Задачи <small>${solved} из ${T.length} ${isOpen(s) ? "выполнено" : "решено"}</small></div><div class="if-bar"><i style="width:${Math.round((Math.min(solved, T.length) / T.length) * 100)}%"></i></div>${taskList(n)}` : ""}</div>`;
  }
  function trainPage(opts = {}) {
    const n = st.bank[EX] || 0, d = done(), cnt = M().cnt;
    const chips = `<div class="if-grid if-nums">${Array.from({ length: cnt }, (_, i) => i + 1).map((k) => { const c = cntOf(k), s = solvedOf(k); return `<button class="${n === k ? "pri" : ""}" title="${E(specOf(k).s)} · ${c} ${pl(c, "задача", "задачи", "задач")}" onclick="infBankN(${k},'${EX}')">${k}${c && s >= c ? " ✓" : ""}</button>`; }).join("")}</div>`;
    const tot = totalOf(), sol = solvedOf(0);
    const intro = EX === "oge" ? "Задачи ОГЭ: №1–12 — с проверкой ответа и разбором на Python; №13 и №15 — развёрнутые (решение и критерии), №14 и №16 — с проверкой результата." : "Задачи КЕГЭ в мини-формате: данные прямо в условии, проверка ответа сразу, разбор с кодом на Python.";
    return `<div class="card"><div class="if-stats" style="margin-bottom:8px"><span>Решено <b>${sol}</b> из <b>${tot}</b></span></div><div class="if-bar" style="margin-bottom:12px"><i style="width:${tot ? Math.round((sol / tot) * 100) : 0}%"></i></div>${chips}</div>
      ${n ? `<div class="if-h">№${n} · ${E(specOf(n).s)} <small>${cntOf(n)} ${pl(cntOf(n), "задача", "задачи", "задач")} · <a href="javascript:void 0" onclick="infGo('${M().tab}',${n});return false">теория →</a></small></div>${cntOf(n) ? taskList(n, { pick: opts.pick }) : `<div class="if-soon"><b>Задачи по №${n} скоро появятся</b></div>`}` : `<div class="if-soon"><b>Выбери номер</b><div class="mut">${E(intro)}</div></div>`}
      ${opts.pick ? pickBar() : ""}`;
  }
  const PY = `## Ввод и файлы
\`\`\`python
data = open("24.txt").read().strip()          # вся строка из файла
nums = [int(x) for x in open("17.txt")]       # по числу в строке
rows = [list(map(int, s.split())) for s in open("26.txt")]
\`\`\`
## Системы счисления
\`\`\`python
int("1011", 2), int("7F", 16), int("zz", 36)   # строка → число
bin(13)[2:], oct(13)[2:], hex(255)[2:]          # число → строка
def to_base(n, b):                              # в любую систему
    s = ""
    while n:
        s = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"[n % b] + s
        n //= b
    return s or "0"
\`\`\`
## Перебор (№2, 8, 15)
\`\`\`python
from itertools import product, permutations
for x, y, z, w in product([0, 1], repeat=4):    # таблица истинности
    if ((x <= y) == (not z)) and w:
        print(x, y, z, w)
words = ["".join(p) for p in product("АБВГ", repeat=5)]   # слова по алфавиту
\`\`\`
## Рекурсия и динамика (№16, 19–21, 23)
\`\`\`python
from functools import lru_cache
import sys; sys.setrecursionlimit(10000)
@lru_cache(None)
def f(n):
    return 1 if n == 1 else f(n - 1) + n
def ways(a, b):                                 # №23: число программ
    if a > b: return 0
    if a == b: return 1
    return ways(a + 1, b) + ways(a * 2, b)
\`\`\`
## Делители и числа (№25)
\`\`\`python
def divs(n):
    d = set()
    for i in range(1, int(n ** 0.5) + 1):
        if n % i == 0: d |= {i, n // i}
    return sorted(d)
from fnmatch import fnmatch
fnmatch(str(123456), "12?4*6")                   # маски: ? — одна цифра, * — любые
\`\`\`
## Строки (№24)
\`\`\`python
s = open("24.txt").read()
best = cur = 0
for i in range(len(s)):                          # самая длинная цепочка без «XX»
    cur = cur + 1 if i == 0 or s[i] != s[i - 1] else 1
    best = max(best, cur)
\`\`\`
## Полезное
- \`sorted(a, key=lambda x: (-x[1], x[0]))\` — сортировка по нескольким ключам.
- \`a.count(x)\`, \`max(a)\`, \`sum(a)\`, \`len(set(a))\` — частые однострочники.
- \`x & y\`, \`x | y\`, \`x ^ y\`, \`x >> 1\` — битовые операции (№15, IP-адреса в №13).
- \`from ipaddress import ip_network\` — сети и маски в №13 одной строкой.`;
  // v133: шпаргалка для ОГЭ — №16 и всё, что пригодится в №3, 5, 6, 10
  const PY_OGE = `## Ввод (№16)
\`\`\`python
n = int(input())                 # сначала количество
for i in range(n):
    x = int(input())             # затем числа — по одному в строке
\`\`\`
\`\`\`python
x = int(input())                 # ввод до нуля
while x != 0:
    # обработка x
    x = int(input())
\`\`\`
## Условия
\`\`\`python
x % 3 == 0          # кратно 3
x % 10 == 4         # оканчивается на 4
x % 2 == 1          # нечётное
10 <= x <= 99       # двузначное
x % 7 == 0 and x % 5 != 0     # кратно 7, но не 5
\`\`\`
## Шаблоны (№16)
\`\`\`python
cnt = s = 0
mx, mn = 0, 10**9
for x in [12, 7, 36, 18]:
    if x % 6 == 0:
        cnt += 1; s += x
        mx = max(mx, x); mn = min(mn, x)
print(cnt, s, mx, mn)
\`\`\`
## Проверка себя (№3, 5, 6, 10)
\`\`\`python
print(max(x for x in range(-100, 101) if not (x < 7) and x < 12))   # №3
print(int('2F', 16), int('56', 8), int('101100', 2))               # №10
print(bin(183)[2:].count('1'))                                       # единицы в двоичной записи
\`\`\`
## Полезное
- \`len(s)\`, \`s.count('а')\`, \`s.split()\` — строки.
- \`sum(a)\`, \`max(a)\`, \`min(a)\`, \`sorted(a)\` — списки.
- В №16 программа выводит **только ответ** — никаких «Введите число».`;
  function pyPage() { return `<div class="card if-sec"><h3><i>&gt;_</i>Шпаргалка Python для ${EX === "oge" ? "ОГЭ" : "КЕГЭ"}</h3>${md(EX === "oge" ? PY_OGE : PY)}</div>`; }
  function aboutPage() {
    const m = (X() && X().meta) || {};
    const rows = (X() ? X().spec : []).map((s) => `| ${s.n} | ${s.s} | ${s.level || ""} | ${s.kind} | ${s.pts} |`).join("\n");
    return `<div class="card if-sec"><h3><i>i</i>${E(m.title || "ОГЭ по информатике")}</h3>${md(`**Время:** ${m.duration || "2 ч 30 мин"}. **Максимум:** ${m.maxPrimary || 21} первичный балл.\n\n${m.scale || ""}\n\n**Что нового в 2026 году.** ${m.changes || ""}\n\n| № | Задание | Уровень | Ответ | Баллы |\n|---|---|---|---|---|\n${rows}`)}</div>
      <div class="card if-sec"><h3><i>§</i>Источники</h3><ul class="if-list">${(m.sources || []).map((s) => `<li><a href="${E(s.url)}" target="_blank" rel="noopener">${E(s.t)}</a></li>`).join("")}</ul><div class="mut" style="font-size:13px">Все задачи тренажёра — свои, ответы пересчитаны программами (content/inf/verify). Задания ФИПИ не копировались.</div></div>`;
  }
  function shell(ex, inner) {
    EX = ex;
    if (!X(ex)) { need(ex); return `<div class="if">${hero({ nometa: true })}${ERR[ex] ? `<div class="card"><div class="mut">Не удалось загрузить данные информатики. Обнови страницу.</div></div>` : `<div class="card fx-sk" role="status"><span>Загружаю справочник…</span><i></i><i></i><i></i><i></i></div>`}</div>`; }
    return inner();
  }
  function refPage(ex) {
    return shell(ex, () => {
      if (st.n[ex]) return numPage(st.n[ex]);
      const v = st.v[ex];
      const other = ex === "ege" ? `<button class="b2" onclick="infGo('oge')">ОГЭ · 9 класс →</button>` : `<button class="b2" onclick="infGo('ege')">ЕГЭ · 11 класс →</button>`;
      const cta = `<button class="b1" onclick="infView('train','${ex}')">▶ Тренажёр</button><button class="b2" onclick="infGo('cards')">Карточки</button>${other}`;
      return `<div class="if">${hero({ cta })}${seg()}${v === "train" ? trainPage() : v === "py" ? pyPage() : v === "about" && ex === "oge" ? aboutPage() : refList()}</div>`;
    });
  }
  function bankPage() {
    const ex = exPref();
    return shell(ex, () => `<div class="if">${hero({ title: `Банк задач · ${M().short} по информатике`, cmd: "ls ~/bank", text: ex === "oge" ? "Свои задачи в формате ОГЭ по всем 16 номерам: проверка ответа, разбор на Python, решения Робота на КуМире." : "Свои задачи в формате КЕГЭ по всем 27 номерам. Данные — прямо в условии, ответ проверяется сразу, к каждой задаче — разбор и код на Python.", nometa: true })}
      ${exSwitch(ex)}${tutor() && sel() ? `<div class="mut" style="font-size:13px;margin:-4px 2px 0">Отметьте задачи «В подборку» — их можно выдать ученику как домашнее задание (${E(typeof examName === "function" ? examName(examId(ex)) : "")}).</div>` : ""}${trainPage({ pick: true })}</div>`);
  }
  function daily() {
    // v138: выбираем номер и задачу по индексу (число заданий по номерам), грузим только одну часть
    const d = X(); if (!d || !d.cnt) return "";
    const open = d.open || [], ns = Object.keys(d.cnt).map(Number).filter((n) => !open.includes(n) && d.cnt[n] > 0).sort((a, b) => a - b);
    const all = ns.reduce((s, n) => s + d.cnt[n], 0); if (!all) return "";
    const day = Math.floor(Date.now() / 864e5); let i = (day * 7919) % all, n = ns[0];
    for (const x of ns) { if (i < d.cnt[x]) { n = x; break; } i -= d.cnt[x]; }
    const head = `<div class="if-h">Задача дня <small>${new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</small></div>`;
    const T = chunk(EX, n);
    if (!T) return head + (chunkErr(n) ? "" : `<div class="card fx-sk" role="status"><span>Загружаю задачу дня…</span><i></i><i></i><i></i><i></i></div>`);
    const t = T[Math.min(i, T.length - 1)]; if (!t || t.open) return "";
    return head + taskCard(n, t, T.indexOf(t));
  }
  function home() {
    const ex = exPref();
    return shell(ex, () => { const sol = solvedOf(0), tot = totalOf(), m = M();
      const weak = X().spec.filter((s) => cntOf(s.n)).map((s) => ({ s, p: solvedOf(s.n) / cntOf(s.n) })).sort((a, b) => a.p - b.p).slice(0, 4);
      return `<div class="if">${hero({ title: ex === "oge" ? "Привет! Готовимся к ОГЭ" : "Привет! Готовимся к КЕГЭ", cmd: "whoami", text: `Решено ${sol} из ${tot} задач тренажёра ${m.short}. Начни с задачи дня или выбери номер в справочнике.`, cta: `<button class="b1" onclick="infGo('${m.tab}')">Справочник по номерам</button><button class="b2" onclick="infGo('bank')">Банк задач</button><button class="b2" onclick="infGo('cards')">Карточки</button>` })}
      ${exSwitch(ex)}${typeof W.plHomeHTML === "function" ? W.plHomeHTML("inf") : ""}${typeof W.tdHomeHTML === "function" ? W.tdHomeHTML("inf") : ""}${typeof W.rvHomeHTML === "function" ? W.rvHomeHTML("inf") : ""}${typeof W.pgHomeHTML === "function" ? W.pgHomeHTML("inf") : ""}${typeof W.fcHomeHTML === "function" ? W.fcHomeHTML("inf") : ""}${daily()}<div class="if-h">Подтянуть в первую очередь</div><div class="if-grid">${weak.map((w) => tile(w.s.n, `infGo('${m.tab}',${w.s.n})`)).join("")}</div></div>`; });
  }

  // ---------- v133: карточки ----------
  const CK = { deck: "", i: 0, flip: false, order: [], mode: "all" };
  const decks = () => ((DATA.cards && DATA.cards.decks) || []);
  const cprog = (id) => ls.get("cards_" + id, {});
  const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [a[k], a[r]] = [a[r], a[k]]; } return a; };
  W.infDeck = (id, mode) => {
    const d = decks().find((x) => x.id === id); if (!d) return; const P = cprog(id);
    let idx = d.cards.map((_, k) => k); if (mode === "hard") idx = idx.filter((k) => P[k] === 0); if (!idx.length) { idx = d.cards.map((_, k) => k); mode = "all"; }
    Object.assign(CK, { deck: id, i: 0, flip: false, order: shuffle(idx), mode: mode || "all" });
    if (typeof navGo === "function" && typeof tab !== "undefined" && tab !== "cards") navGo("cards"); else W.render();
    scrollTo(0, 0);
  };
  W.infDeckBack = () => { CK.deck = ""; W.render(); };
  W.infFlip = () => { CK.flip = !CK.flip; const el = document.getElementById("ifCard"); if (el) { el.classList.toggle("flip", CK.flip); el.setAttribute("aria-pressed", String(CK.flip)); } else W.render(); };
  W.infMark = (ok) => { const P = cprog(CK.deck); P[CK.order[CK.i]] = ok ? 1 : 0; ls.set("cards_" + CK.deck, P); CK.i++; CK.flip = false; W.render(); };
  W.infDeckReset = (id) => { ls.set("cards_" + id, {}); W.render(); };
  addEventListener("keydown", (e) => { if (typeof tab === "undefined" || tab !== "cards" || !CK.deck || !on()) return; if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); W.infFlip(); } else if (e.key === "ArrowRight" || e.key === "1") W.infMark(true); else if (e.key === "ArrowLeft" || e.key === "2") W.infMark(false); });
  const cinl = (s) => inl(String(s || "").replace(/\^(\d+|-\d+)/g, "^{$1}")).replace(/\^\{(-?\d+)\}/g, "<sup>$1</sup>");
  function cardTrainer() {
    const d = decks().find((x) => x.id === CK.deck); if (!d) { CK.deck = ""; return cardsPage(); }
    const P = cprog(d.id), total = CK.order.length, known = Object.values(P).filter((v) => v === 1).length, hard = Object.values(P).filter((v) => v === 0).length;
    const top = `<div class="card"><div class="if-top"><button onclick="infDeckBack()">← Все колоды</button><span class="sp"></span><span class="if-chip">${E(d.title)}</span><span class="if-chip">${CK.mode === "hard" ? "только трудные" : "вся колода"}</span></div>
      <div class="if-bar" style="margin-top:10px"><i style="width:${total ? Math.round((CK.i / total) * 100) : 0}%"></i></div><div class="if-stats" style="margin-top:6px"><span>карточка <b>${Math.min(CK.i + 1, total)}</b>/${total}</span><span>знаю <b>${known}</b></span><span>повторить <b>${hard}</b></span></div></div>`;
    if (CK.i >= total) return `<div class="if">${top}<div class="card if-done"><div class="if-prompt" style="justify-content:center">$ deck --status <span>done</span></div><b>Колода пройдена</b><div class="mut">Знаю: ${known} из ${d.cards.length}${hard ? ` · на повторение: ${hard}` : ""}</div><div class="if-cta" style="justify-content:center">${hard ? `<button class="pri" onclick="infDeck('${d.id}','hard')">Повторить трудные (${hard})</button>` : ""}<button onclick="infDeck('${d.id}','all')">Ещё раз всю колоду</button><button onclick="infDeckBack()">К колодам</button></div></div></div>`;
    const c = d.cards[CK.order[CK.i]];
    return `<div class="if">${top}<div class="if-fc"><button class="if-card${CK.flip ? " flip" : ""}" id="ifCard" onclick="infFlip()" aria-pressed="${CK.flip}" aria-label="Перевернуть карточку"><span class="if-face f"><small>${E(c.tag || d.title)}</small><b>${cinl(c.f).replace(/\n/g, "<br>")}</b>${c.h ? `<em>подсказка: ${cinl(c.h)}</em>` : ""}<i>нажми, чтобы перевернуть</i></span><span class="if-face b"><small>ответ</small><b>${cinl(c.b)}</b></span></button>
      <div class="if-fcb"><button class="del" onclick="infMark(false)">↺ Повторить</button><button class="pri" onclick="infMark(true)">✓ Знаю</button></div><div class="mut" style="font-size:12px;text-align:center">Пробел — перевернуть, → знаю, ← повторить</div></div></div>`;
  }
  function cardsPage() {
    EX = exPref();
    if (!DATA.cards) { need("cards"); return `<div class="if">${hero({ title: "Карточки по информатике", cmd: "cat cards/*.txt", nometa: true, text: "Повторение за 5 минут." })}${ERR.cards ? `<div class="card"><div class="mut">Не удалось загрузить карточки. Обнови страницу.</div></div>` : `<div class="card fx-sk" role="status"><span>Загружаю колоды…</span><i></i><i></i><i></i><i></i></div>`}</div>`; }
    if (CK.deck) return cardTrainer();
    const all = decks().reduce((s, d) => s + d.cards.length, 0);
    const body = `<div class="if-decks">${decks().map((d, i) => { const P = cprog(d.id), k = Object.values(P).filter((v) => v === 1).length, h = Object.values(P).filter((v) => v === 0).length, pct = Math.round((k / d.cards.length) * 100);
      return `<div class="if-deck" style="--i:${i}"><span class="if-em">${E(d.em || "</>")}</span><b>${E(d.title)}</b><span class="if-sub">${E(d.sub || "")}</span>${d.num ? `<span class="if-dnum">${E(d.num)}</span>` : ""}
        <span class="if-tags"><span>${d.cards.length} ${pl(d.cards.length, "карточка", "карточки", "карточек")}</span>${k ? `<span class="k">знаю ${k}</span>` : ""}${h ? `<span class="f">повторить ${h}</span>` : ""}</span>${k ? `<div class="if-bar"><i style="width:${pct}%"></i></div>` : ""}
        <div class="if-dbtn"><button class="pri" onclick="infDeck('${d.id}','all')">Учить</button>${h ? `<button onclick="infDeck('${d.id}','hard')">Трудные</button>` : ""}${k || h ? `<button onclick="infDeckReset('${d.id}')" title="Сбросить прогресс" aria-label="Сбросить прогресс">↺</button>` : ""}</div></div>`; }).join("")}</div>`;
    return `<div class="if">${hero({ title: "Карточки по информатике", cmd: "cat cards/*.txt", nometa: true, text: `${decks().length} колод, ${all} карточек: степени двойки, системы счисления, логика, единицы информации, Python, алгоритмы, IP-адреса. Вопрос на лицевой стороне, ответ — на обороте; все числовые ответы и код проверены программой.` })}${body}</div>`;
  }

  function soon(title, text) {
    EX = "ege";
    return `<div class="if">${hero({ title, nometa: true, cmd: "git checkout soon", text })}<div class="if-soon"><b>Этот раздел для информатики — в работе</b><div class="mut">Уже можно: справочник по всем номерам ЕГЭ и ОГЭ, тренажёр с проверкой ответов, карточки и шпаргалка по Python.</div><div class="if-cta" style="margin:0"><button class="pri" onclick="infGo('ege')">Справочник ЕГЭ</button><button onclick="infGo('oge')">Справочник ОГЭ</button><button onclick="infGo('cards')">Карточки</button></div></div></div>`;
  }
  // ---------- v133: «Решение с ИИ» по информатике ----------
  // Сервер — POST /api/solve { action: "solve" | "ask", subject: "inf", level: "iege" | "ioge" } (server/src/solve-inf.js):
  // ответ модели — markdown с кодом, рисуем его тем же md(). Лимиты и тарифы — как у математики (решение — «Максимум» и «Ультима»).
  // Текст задания и фото — общие с aisolve.js (AIS.text, aiPhoto): черновик не теряется при смене предмета.
  // История — своя (kv «inf_ai_hist», последние 12), чтобы задания информатики не смешивались с математикой.
  const IA = { cur: null, hist: null, busy: "", err: "", q: "" };
  const AIS = () => W.AIS || (W.AIS = { text: "", img: "", busy: "", st: "" });
  const P = () => W.__plan || {};
  const aiOn = () => !!P().unlimited || ((P().tier === "max" || P().tier === "ultima") && P().plan === "pro");
  const aiLeft = () => { const p = P(); if (p.unlimited) return 1e9; const lim = (p.limits && p.limits.solve) || 0, u = (p.usage && p.usage.solve) || 0, g = p.gen; return Math.max(0, Math.min(lim - u, g ? Math.min(g.dayLimit - g.day, g.monthLimit - g.month) : 1e9)); };
  const paywall = () => { if (typeof W.paywall === "function") W.paywall("solve"); else IA.err = "Решение с ИИ входит в тарифы «Максимум» и «Ультима»."; };
  const iaRR = () => {
    if (typeof tab === "undefined" || tab !== "ai" || !on()) return;
    const ae = document.activeElement, keep = ae && /^infAi(In|Q)$/.test(ae.id || "") ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
    W.render();
    if (keep) { const el = document.getElementById(keep.id); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch (e) {} } }
  };
  async function iaApi(body) {
    const r = await fetch("/api/solve", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: JSON.stringify({ ...body, subject: "inf", level: examId(exPref()) }) });
    if (r.status === 401) { location.replace("/login.html?next=" + encodeURIComponent("/#/ai")); throw new Error("Войдите"); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.message || "Ошибка " + r.status); e.status = r.status; throw e; }
    const p = P(); if (p.usage && !p.unlimited && j.left && j.left.solve != null && p.limits) p.usage.solve = Math.max(0, (p.limits.solve || 0) - j.left.solve);
    if (p.gen && body.action === "solve") { p.gen.day++; p.gen.month++; } if (p.help && body.action === "ask") p.help.used++;
    if (typeof W.refreshPlan === "function") W.refreshPlan();
    return j.value;
  }
  const iaFail = (e) => { if (e && e.status === 402) { IA.err = ""; paywall(); return; } IA.err = (e && e.message) || String(e); };
  async function iaLoad() { if (IA.hist) return; IA.hist = []; try { const h = typeof W.kvGet === "function" ? await W.kvGet("inf_ai_hist") : null; IA.hist = Array.isArray(h) ? h : []; } catch (e) {} iaRR(); }
  function iaSave(c = IA.cur) { if (!c) return; IA.hist = (IA.hist || []).filter((x) => x.id !== c.id); IA.hist.unshift(c); IA.hist = IA.hist.slice(0, 12); try { if (typeof W.kvSet === "function") W.kvSet("inf_ai_hist", IA.hist); } catch (e) {} }
  const IA_EX = [
    ["КЕГЭ №14", "Значение арифметического выражения 4^2025 + 2^2030 − 16 записали в системе счисления с основанием 2. Сколько единиц содержится в этой записи?"],
    ["КЕГЭ №23", "Исполнитель преобразует число на экране. У исполнителя есть две команды: 1. Прибавить 1; 2. Умножить на 2. Сколько существует программ, для которых при исходном числе 1 результатом является число 20 и при этом траектория вычислений содержит число 10?"],
    ["ОГЭ №10", "Среди приведённых ниже трёх чисел, записанных в различных системах счисления, найдите максимальное и запишите его в ответе в десятичной системе счисления: 23₁₆, 32₈, 11110₂."],
    ["ОГЭ №6", "Ниже приведена программа на Python:\n```python\ns = int(input())\nt = int(input())\nif s > 10 or t > 10:\n    print('YES')\nelse:\n    print('NO')\n```\nБыло проведено 9 запусков программы, при которых в качестве значений s и t вводились пары: (1, 2); (11, 2); (1, 12); (11, 12); (−11, −12); (−11, 12); (−12, 11); (10, 10); (10, 5). Сколько было запусков, при которых программа напечатала «YES»?"],
  ];
  W.infAiIn = (v) => { const A = AIS(); A.text = v; try { localStorage.setItem("ai_draft", JSON.stringify(v)); } catch (e) {} };
  W.infAiEx = (i) => { W.infAiIn(IA_EX[i][1]); IA.err = ""; iaRR(); };
  W.infAiNew = () => { IA.cur = null; IA.err = ""; IA.q = ""; const A = AIS(); A.img = ""; A.st = ""; W.infAiIn(""); iaRR(); setTimeout(() => document.getElementById("infAiIn")?.focus(), 30); };
  W.infAiPhoto = () => { if (!aiOn()) return paywall(); if (typeof W.aiPick === "function") W.aiPick(); };
  W.infAiSolve = async () => {
    const text = String(AIS().text || "").trim(); if (IA.busy || AIS().busy) return;
    if (text.length < 5) { IA.err = "Вставьте условие задания или загрузите фото"; return iaRR(); }
    if (!aiOn() || !aiLeft()) return paywall();
    IA.busy = "solve"; IA.err = ""; iaRR();
    try {
      const v = await iaApi({ action: "solve", text });
      if (!v.inf) IA.err = "Это не похоже на задание по информатике. Проверьте текст условия.";
      else { IA.cur = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), text, sol: v, qa: [] }; iaSave(); if (W.trackUse) W.trackUse("ai"); }
    } catch (e) { iaFail(e); }
    IA.busy = ""; iaRR(); setTimeout(() => document.getElementById("infAiRes")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  W.infAiAsk = async () => {
    const c = IA.cur, q = (document.getElementById("infAiQ")?.value || "").trim(); if (!c || IA.busy || q.length < 2) return;
    if (!aiOn()) return paywall();
    IA.busy = "ask"; IA.q = q; iaRR();
    const sol = (c.sol.md || "") + (c.sol.answer ? "\nОтвет: " + c.sol.answer : "");
    try { const v = await iaApi({ action: "ask", text: c.text, solution: sol, q }); c.qa = (c.qa || []).concat([{ q, a: v.reply }]); if (IA.cur === c) IA.q = ""; iaSave(c); } catch (e) { iaFail(e); }
    IA.busy = ""; iaRR();
  };
  W.infAiOpen = (id) => { const h = (IA.hist || []).find((x) => x.id === id); if (!h) return; IA.cur = h; W.infAiIn(h.text); IA.err = ""; iaRR(); setTimeout(() => document.getElementById("infAiRes")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); };
  W.infAiDel = (id) => { IA.hist = (IA.hist || []).filter((x) => x.id !== id); if (IA.cur && IA.cur.id === id) IA.cur = null; try { W.kvSet && W.kvSet("inf_ai_hist", IA.hist); } catch (e) {} iaRR(); };
  W.infAiQ = (v) => { IA.q = v; };
  const lock = `<span class="if-ai-pill">Максимум</span>`;
  const run = (t) => `<div class="if-ai-run" role="status"><span class="if-ai-pr">$</span> ${E(t)}<u></u></div>`;
  function aiMeter() {
    const p = P(); if (!p.limits) return "";
    if (p.unlimited) return `<div class="if-ai-meter">Администратор: без ограничений</div>`;
    if (!aiOn()) return `<div class="if-ai-meter">Разбор своего задания нейросетью — в тарифах «Максимум» и «Ультима». Справочник, тренажёр и шпаргалка — бесплатно.</div>`;
    const g = p.gen || { day: 0, dayLimit: 0, month: 0, monthLimit: 0 };
    return `<div class="if-ai-meter">сегодня осталось <b>${Math.max(0, g.dayLimit - g.day)}</b> из ${g.dayLimit} решений · в этом месяце <b>${Math.max(0, g.monthLimit - g.month)}</b></div>`;
  }
  function aiPage() {
    EX = exPref(); if (!IA.hist) iaLoad();
    const A = AIS(), b = IA.busy, ph = A.busy === "photo", c = IA.cur;
    const input = `<div class="card if-ai-in"><label class="if-ai-lab" for="infAiIn">$ cat task.txt</label>
      <textarea id="infAiIn" rows="6" spellcheck="false" placeholder="Вставьте условие задания ${EX === "oge" ? "ОГЭ" : "КЕГЭ"} — текст, таблицы, код. Или скриншот (Ctrl+V)" oninput="infAiIn(this.value)" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key==='Enter')infAiSolve()">${E(A.text || "")}</textarea>
      ${A.img || A.st ? `<div class="if-ai-ph">${A.img ? `<img src="${A.img}" alt="Фото задания">` : ""}<span class="mut">${E(String(A.st || "").replace("«Разобрать задачу»", "«Разобрать задание»"))}</span></div>` : ""}
      <div class="if-ai-act"><button class="pri" ${b || ph ? "disabled" : ""} onclick="infAiSolve()">▶ ${b === "solve" ? "Решаю…" : "Разобрать задание"}${aiOn() ? "" : lock}</button>
        <button ${b || ph ? "disabled" : ""} onclick="infAiPhoto()">${ph ? "Читаю фото…" : "📷 Фото задания"}</button>
        ${c || A.text ? `<button class="ghost" onclick="infAiNew()">Новое задание</button>` : ""}</div>
      <div class="if-ai-ex"><span class="mut">Примеры:</span>${IA_EX.map(([t], i) => `<button onclick="infAiEx(${i})">${E(t)}</button>`).join("")}</div>
      ${b === "solve" ? run("python3 solve.py --explain  # ИИ определяет номер, решает и пишет код") : ""}
      ${IA.err ? `<div class="if-ai-err" role="alert">✗ ${E(IA.err)}</div>` : ""}</div>`;
    let res = "";
    if (c && c.sol) {
      const s = c.sol, qa = (c.qa || []).map((x) => `<div class="if-ai-qa"><div class="me">${E(x.q)}</div><div class="bot">${md(x.a)}</div></div>`).join("");
      res = `<div class="card if-ai-res" id="infAiRes"><div class="if-stats"><span class="if-chip">${E(s.label || "Информатика")}</span>${s.topic ? `<span>${E(s.topic)}</span>` : ""}</div>
        <details class="if-ai-task"><summary>Условие</summary>${md(c.text)}</details>
        <div class="if-ai-sol">${md(s.md || "")}</div>
        <div class="if-ai-ans"><span>Ответ</span><b>${s.answer ? E(s.answer) : "—"}</b>${s.answer ? "" : `<em class="mut">запустите программу на данных задания</em>`}</div>
        <div class="if-ai-ask"><h4>&gt;_ Непонятно? Спросите</h4>${qa}${b === "ask" ? `<div class="if-ai-qa"><div class="me">${E(IA.q)}</div></div>${run("думаю над вопросом…")}` : ""}
          <div class="if-ai-qrow"><input id="infAiQ" maxlength="500" placeholder="Например: зачем здесь [2:]?" value="${E(b === "ask" ? "" : IA.q)}" oninput="infAiQ(this.value)" onkeydown="if(event.key==='Enter')infAiAsk()"><button class="pri" ${b ? "disabled" : ""} onclick="infAiAsk()">Спросить</button></div></div></div>`;
    }
    const H = IA.hist || [];
    const hist = H.length ? `<div class="card if-ai-h"><b>~/history</b><div class="if-ai-hl">${H.map((h) => `<div class="if-ai-hi${c && c.id === h.id ? " on" : ""}"><button class="if-ai-ho" onclick="infAiOpen('${E(h.id)}')"><span>${E((h.sol && h.sol.label) || "Информатика")}</span><small>${E(String(h.text || "").replace(/```[\s\S]*?```/g, " ").replace(/[|`*#]/g, " ").replace(/\s+/g, " ").slice(0, 90))}</small></button><button class="if-ai-hx" aria-label="Удалить из истории" onclick="infAiDel('${E(h.id)}')">×</button></div>`).join("")}</div></div>` : "";
    return `<div class="if if-ai">${hero({ title: "Решение с ИИ", cmd: "python3 solve.py --explain", nometa: true, text: "Вставьте или сфотографируйте задание КЕГЭ или ОГЭ — ИИ определит номер, объяснит решение по шагам, напишет код на Python и даст ответ отдельной строкой." })}
      ${aiMeter()}${exSwitch(EX)}<div class="if-ai-grid"><div class="if-ai-main">${input}${res}</div>${hist}</div></div>`;
  }

  const VIEWS = {
    vEge: () => refPage("ege"), vOge: () => refPage("oge"), vBank: bankPage, vHome: home, vCards: cardsPage,
    vMat: () => soon("Материалы по информатике", "Уроки и методички по информатике появятся здесь."),
    // v130: vMock — общий пробник из mock.js (КЕГЭ)
    vNews: () => soon("Аналитика КЕГЭ", "Шкалы, изменения 2027 года и статистика."),
    vGx: () => soon("Генератор вариантов", "Сборка варианта КЕГЭ из банка задач."),
    vAi: aiPage, // v133
  };
  function hook() {
    for (const [fn, mine] of Object.entries(VIEWS)) {
      if (typeof W[fn] !== "function") { W[fn] = () => (on() ? mine() : ""); W[fn].__if = 1; continue; }
      if (W[fn].__if) continue;
      const old = W[fn]; W[fn] = function () { return on() ? mine() : old.apply(this, arguments); }; Object.assign(W[fn], old); W[fn].__if = 1;
    }
    try { if (on()) { need("ege"); W.render(); } } catch (e) {}
  }
  // после rus.js (тот подключается по load + setTimeout 0)
  addEventListener("load", () => setTimeout(hook, 5));
  document.addEventListener("subject", () => { if (on()) need("ege"); });
})();
