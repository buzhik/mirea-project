/* v72: вкладка «Решение с ИИ».
   Ученик вставляет или фотографирует задачу → ИИ определяет класс (5–11) или номер ОГЭ/ЕГЭ →
   для ОГЭ/ЕГЭ — такие же задания из банка (Ultima), решение с объяснением и вопросы по нему (Максимум),
   похожие задачи от нейросети — для школьных задач и типов, которых нет в банке (Максимум).
   v78: нейросеть (фото, определение номера нейросетью, решение, вопросы, аналоги) — только «Максимум».
   На остальных тарифах — поиск задачи в банке без нейросети и подбор таких же заданий, бесплатно. Сервер: POST /api/solve (server/src/solve.js). */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = (s) => (typeof esc === "function" ? esc(s) : E(s)); // текст с формулами: доллары оставляем — их разметит KaTeX
  // v81: ответ с формулой без $…$ (в том числе в сохранённой истории) — оборачиваем, иначе виден код вроде «\dfrac{2}{3}»
  const TA = (s) => { s = String(s || ""); return T(!s.includes("$") && /\\(?:[a-zA-Z]{2,}|[;,!])/.test(s) && !/[А-Яа-яЁё]/.test(s.replace(/\\(?:text|mbox)\s*\{[^{}]*\}/g, "")) ? "$" + s.trim() + "$" : s); };
  const fig = (f) => (f && typeof figSVG === "function" ? figSVG(f) : "");
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem("ai_" + k) || "null"); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem("ai_" + k, JSON.stringify(v)); } catch (e) {} } };
  const AI = (window.AIS = { text: ls.get("draft") || "", img: "", busy: "", err: "", st: "", cur: null, hist: null, edit: false, q: "", ep: 0, on: false });
  // ушли на другую вкладку — разбор сбрасывается (разборы остаются в «Истории»), но введённый текст сохраняем,
  // чтобы при случайном выходе в меню условие не пропадало (возвращаемся — текст на месте, можно решать дальше)
  function away() { AI.ep++; AI.st = ""; AI.err = ""; AI.cur = null; AI.edit = false; AI.q = ""; AI.busy = ""; }
  window.aiAway = away;
  (function hook() { const wrap = () => { if (typeof window.render !== "function" || window.render.__ai) return; const old = window.render;
    window.render = function () { try { if (typeof tab !== "undefined") { if (tab === "ai") AI.on = true; else if (AI.on) { AI.on = false; away(); } } } catch (e) {} return old.apply(this, arguments); };
    Object.assign(window.render, old); window.render.__ai = 1; }; wrap(); setTimeout(wrap, 0); })();
  const EX_RUS = [ // v148.5: у каждого предмета свои примеры
    ["ЕГЭ · ударение", "Укажите слова, в которых верно выделена буква, обозначающая ударный гласный звук: тОрты, звонИт, красИвее, бАнты, кУхонный."],
    ["ЕГЭ · запятые", "Расставьте знаки препинания и объясните их: Солнце поднявшееся над лесом осветило поляну и заиграло в каплях росы."],
    ["ОГЭ · приставки", "Объясните написание приставок: пр..открыть, пр..мудрый, пр..морский, бе..вкусный."],
  ];
  const EX_INF = [
    ["ЕГЭ · системы счисления", "Сколько единиц в двоичной записи числа 4^5 + 2^6 − 3?"],
    ["ОГЭ · кодирование", "Рассказ, набранный на компьютере, содержит 4 страницы, на каждой 40 строк, в каждой 64 символа. Каждый символ кодируется 16 битами. Определите информационный объём рассказа в Кбайтах."],
    ["Python · программа", "Напишите программу, которая считает сумму цифр натурального числа n."],
  ];
  const exList = () => { const sj = document.documentElement.dataset.subj; return sj === "rus" ? EX_RUS : sj === "inf" ? EX_INF : EXAMPLES; };
  const EXAMPLES = [
    ["ЕГЭ · треугольник", "В треугольнике $ABC$ угол $C$ равен $90^\\circ$, $BC=6$, $AB=10$. Найдите $\\sin A$."],
    ["ОГЭ · уравнение", "Решите уравнение $x^2-7x+10=0$. Если корней несколько, запишите в ответ больший корень."],
    ["ЕГЭ · №13", "а) Решите уравнение $2\\sin^2 x+3\\cos x-3=0$.\nб) Найдите все корни этого уравнения, принадлежащие отрезку $\\left[-\\dfrac{5\\pi}{2};-\\pi\\right]$."],
    ["6 класс · дроби", "Велосипедист проехал $\\dfrac{3}{8}$ пути, и ему осталось проехать 15 км. Какова длина всего пути?"],
  ];
  const SPEC = () => (typeof GXS !== "undefined" ? GXS : null);
  const ICON = {
    spark: '<path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z"/>',
    cam: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
    bank: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V5.5"/><path d="M4.5 12v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V12"/>',
    steps: '<path d="M5 6h14M5 12h10M5 18h6"/><circle cx="19" cy="17" r="2.5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    ask: '<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 16.6v.1"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const svg = (p, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;

  // ---------- тариф ----------
  const P = () => window.__plan || {};
  const lim = (k) => { const p = P(); return p.unlimited ? 1e9 : (p.limits && p.limits[k]) || 0; };
  const left = (k) => { const p = P(); return p.unlimited ? 1e9 : Math.max(0, lim(k) - ((p.usage && p.usage[k]) || 0)); };
  const aiOn = () => !!P().unlimited || ((P().tier === "max" || P().tier === "ultima") && P().plan === "pro"); // v98: сильная нейросеть — «Максимум» и «Ультима»
  // v98: генерации в день и в месяц — общий лимит решения и аналогов (сервер проверяет сам)
  const genLeft = () => { const g = P().gen; if (P().unlimited || !g) return 1e9; return Math.max(0, Math.min(g.dayLimit - g.day, g.monthLimit - g.month)); };
  function setLeft(o) { const p = P(); if (!o || !p.usage || p.unlimited) return; for (const k of ["search", "solve", "photos"]) if (o[k] != null) p.usage[k] = Math.max(0, lim(k) - o[k]); }
  const can = (k) => left(k) > 0 && (k !== "solve" || genLeft() > 0);
  const genOut = () => left("solve") > 0 && genLeft() <= 0; // v148.5: тариф позволяет, но дневные генерации кончились
  const outErr = () => ({ status: 402, code: "quota_exceeded", message: "Генерации нейросети на сегодня закончились — лимит обновится завтра." });
  const lockTier = () => "Максимум";

  const RUS = () => typeof rusOn === "function" && rusOn(); // v120: русский язык
  async function api(body) {
    if (RUS()) body = { ...body, subject: "rus" }; // v120: сервер строит запросы к модели по русскому языку
    const r = await fetch("/api/solve", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: JSON.stringify(body) });
    if (r.status === 401) { location.replace("/login.html?next=" + encodeURIComponent("/#/ai")); throw new Error("Войдите"); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.message || "Ошибка " + r.status); e.code = j.code; e.status = r.status; throw e; }
    setLeft(j.left); // v98: счётчики генераций и вопросов — сразу на экране, потом точные цифры с сервера
    { const p = P(); if (p.gen && (body.action === "solve" || body.action === "like")) { p.gen.day++; p.gen.month++; } if (p.help && body.action === "ask") p.help.used++; }
    if (["solve", "like", "ask"].includes(body.action) && typeof window.refreshPlan === "function") window.refreshPlan();
    return j.value;
  }
  const rr = () => {
    if (typeof tab === "undefined" || tab !== "ai" || typeof render !== "function") return;
    const ae = document.activeElement, keep = ae && ae.id && /^ai(In|Q)$/.test(ae.id) ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
    render();
    if (keep) { const el = document.getElementById(keep.id); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch (e) {} } }
  };
  const fail = (e, kind) => {
    if (e && e.status === 402 && e.code === "quota_exceeded") { AI.err = e.message || "Лимит нейросети на сегодня исчерпан — он обновится завтра."; rr(); return; } // v148.5
    if (e && e.status === 402) { AI.err = ""; if (typeof paywall === "function") paywall(kind === "photos" ? "photos" : kind === "search" ? "search" : "solve"); else AI.err = e.message; return; }
    AI.err = (e && e.message) || String(e);
  };

  // ---------- история (сохраняется в аккаунте, последние 12 задач) ----------
  async function loadHist() { if (AI.hist) return; AI.hist = []; try { const h = typeof kvGet === "function" ? await kvGet("ai_hist") : null; AI.hist = Array.isArray(h) ? h : []; } catch (e) {} rr(); }
  function saveHist(c = AI.cur) {
    if (!c) return; AI.hist = (AI.hist || []).filter((x) => x.id !== c.id); AI.hist.unshift(c); AI.hist = AI.hist.slice(0, 12);
    try { if (typeof kvSet === "function") kvSet("ai_hist", AI.hist); } catch (e) {}
  }

  // ---------- действия ----------
  const uidx = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const LV = () => { const f = AI.cur && AI.cur.find; return f ? { level: f.level, n: f.n, grade: f.grade } : { level: "school", n: 0, grade: 8 }; };
  window.aiInput = (v) => { AI.text = v; ls.set("draft", v); clearTimeout(window.__aiPv); window.__aiPv = setTimeout(preview, 300); };
  window.aiExample = (i) => { AI.text = exList()[i][1]; ls.set("draft", AI.text); rr(); };
  window.aiFind = async (force) => {
    const text = AI.text.trim(); if (AI.busy) return;
    if (text.length < 5) { AI.err = "Напишите условие задачи или загрузите фото"; return rr(); }
    if (aiOn() && !can("search")) return fail({ status: 402 }, "search");
    AI.busy = "find"; AI.err = ""; AI.edit = false; rr();
    try {
      const body = { action: "find", text }; if (force) Object.assign(body, force, { force: 1 });
      const ep = AI.ep, v = await api(body);
      if (ep !== AI.ep) { if (v.math) saveHist({ id: uidx(), at: Date.now(), text, find: v, bank: v.bank ? v.bank.tasks : [], bankLeft: v.bank ? v.bank.left : 0, sol: null, like: [], qa: [] }); } // v84: ушли со вкладки — результат только в историю
      else if (!v.math) { AI.err = RUS() ? "Это не похоже на задание по русскому языку. Проверьте текст." : "Это не похоже на задачу по математике. Проверьте текст условия."; }
      else {
        const keep = AI.cur && AI.cur.text === text && force ? AI.cur : null;
        AI.cur = { id: keep ? keep.id : uidx(), at: Date.now(), text, find: v, bank: v.bank ? v.bank.tasks : [], bankLeft: v.bank ? v.bank.left : 0, sol: keep ? keep.sol : null, like: keep ? keep.like : [], qa: keep ? keep.qa : [] };
        saveHist(); if (window.trackUse) trackUse("ai");
      }
    } catch (e) { fail(e, "search"); }
    AI.busy = ""; rr(); setTimeout(() => document.getElementById("aiRes")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    // v98: своя задача — сразу решение с объяснением (раньше нужно было найти вторую кнопку ниже банка)
    const c = AI.cur; if (c && c.text === text && !c.sol && c.find && c.find.math && !c.find.needPick && aiOn() && can("solve")) setTimeout(() => window.aiSolve(), 0);
  };
  window.aiEdit = () => { AI.edit = !AI.edit; rr(); };
  window.aiForce = () => {
    const lv = document.getElementById("aiLv")?.value || "school", n = +(document.getElementById("aiN")?.value || 0), g = +(document.getElementById("aiG")?.value || 8);
    window.aiFind({ level: lv, n: lv === "school" ? 0 : n, grade: lv === "school" ? g : lv === "oge" ? 9 : 11 });
  };
  window.aiLvChange = (lv) => { const c = AI.cur; if (!c) return; const np = c.find.needPick;
    c.find = { ...c.find, level: lv, n: lv === "school" ? 0 : c.find.n || 1, ...(np ? { sugg: (c.find.sugg || []).filter((x) => x.level === lv) } : {}) };
    rr(); };
  window.aiMore = async () => {
    const c = AI.cur; if (!c || AI.busy || !c.find.bank || c.find.bank.ty == null) return;
    AI.busy = "more"; rr();
    try { const v = await api({ action: "more", text: c.text, ...LV(), ty: c.find.bank.ty, exclude: c.bank.map((t) => t.id) }); c.bank = c.bank.concat(v.tasks); c.bankLeft = v.left; if (!v.tasks.length) flash && flash("Больше заданий этого типа в банке нет"); saveHist(); }
    catch (e) { fail(e); }
    AI.busy = ""; rr();
  };
  // v78: без нейросети тип задачи выбирает ученик — подбор из банка бесплатный
  window.aiPickTy = async (ty) => {
    const c = AI.cur; if (!c || AI.busy) return;
    AI.busy = "more"; rr();
    try { const v = await api({ action: "more", text: c.text, ...LV(), ty, exclude: [] }); c.find = { ...c.find, bank: { ty: v.ty, no: v.no, count: v.count } }; c.bank = v.tasks; c.bankLeft = v.left; saveHist(); }
    catch (e) { fail(e); }
    AI.busy = ""; rr();
  };
  window.aiSugg = (lv, n) => window.aiFind({ level: lv, n, grade: lv === "oge" ? 9 : 11 });
  window.aiSolve = async () => {
    const c = AI.cur; if (!c || AI.busy) return; if (!can("solve")) return fail(genOut() ? outErr() : { status: 402 }, "solve");
    AI.busy = "solve"; AI.err = ""; rr();
    try { c.sol = await api({ action: "solve", text: c.text, ...LV() }); saveHist(c); } catch (e) { fail(e, "solve"); }
    AI.busy = ""; rr();
  };
  window.aiLike = async () => {
    const c = AI.cur; if (!c || AI.busy) return; if (!can("solve")) return fail(genOut() ? outErr() : { status: 402 }, "solve");
    AI.busy = "like"; AI.err = ""; rr();
    try { const v = await api({ action: "like", text: c.text, ...LV(), k: 3 }); c.like = (c.like || []).concat(v.tasks); saveHist(c); } catch (e) { fail(e, "solve"); }
    AI.busy = ""; rr();
  };
  window.aiAsk = async () => {
    const c = AI.cur, q = (document.getElementById("aiQ")?.value || "").trim(); if (!c || AI.busy || q.length < 2) return; if (!can("solve")) return fail(genOut() ? outErr() : { status: 402 }, "solve");
    AI.busy = "ask"; AI.q = q; rr();
    const sol = c.sol ? [c.sol.idea, ...c.sol.steps, "Ответ: " + c.sol.answer].join("\n") : "";
    try { const v = await api({ action: "ask", text: c.text, ...LV(), solution: sol, q }); c.qa = (c.qa || []).concat([{ q, a: v.reply }]); if (AI.cur === c) AI.q = ""; saveHist(c); } catch (e) { fail(e, "solve"); }
    AI.busy = ""; rr();
  };
  window.aiNew = () => { AI.cur = null; AI.text = ""; AI.img = ""; AI.st = ""; AI.err = ""; ls.set("draft", ""); rr(); setTimeout(() => document.getElementById("aiIn")?.focus(), 30); };
  window.aiOpen = (id) => { const h = (AI.hist || []).find((x) => x.id === id); if (!h) return; AI.cur = h; AI.text = h.text; AI.err = ""; AI.edit = false; rr(); setTimeout(() => document.getElementById("aiRes")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); };
  window.aiDel = (id) => { AI.hist = (AI.hist || []).filter((x) => x.id !== id); if (AI.cur && AI.cur.id === id) AI.cur = null; try { kvSet("ai_hist", AI.hist); } catch (e) {} rr(); };
  window.aiToBank = () => {
    const c = AI.cur; if (!c || !c.find.bank || c.find.bank.ty == null) return; const f = c.find;
    try { if (window.BK && typeof bkOpen === "function") { BK.exam = f.level; BK.keep = true; bkOpen(f.n); bkTy(f.bank.ty); } } catch (e) {}
    if (typeof navGo === "function") navGo("bank");
  };
  window.aiCopy = (i) => { const c = AI.cur; const t = i < 0 ? c.text : (c.bank.concat(c.like || []))[i]?.text; if (!t) return; try { navigator.clipboard.writeText(t).then(() => flash && flash("Скопировано")); } catch (e) {} };

  // ---------- фото задачи ----------
  function shrink(file) {
    return new Promise((ok, no) => { const im = new Image(); const url = URL.createObjectURL(file);
      im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.88)); };
      im.onerror = () => { URL.revokeObjectURL(url); no(new Error("Не удалось открыть фото. Подойдут JPEG, PNG или снимок экрана.")); }; im.src = url; }); }
  window.aiPhoto = async (file) => {
    if (!file || AI.busy) return;
    if (!aiOn()) return fail({ status: 402 }, "photos");
    if (P().vision === false) { AI.err = "Распознавание фото пока не подключено — вставьте текст задачи."; return rr(); }
    if (!can("photos")) return fail({ status: 402 }, "photos");
    AI.busy = "photo"; AI.err = ""; AI.st = "Читаю задачу с фото…"; rr();
    try {
      const ep = AI.ep, img = await shrink(file); if (ep !== AI.ep) throw new Error("");
      AI.img = img; rr();
      const r = await fetch("/api/ocr", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: JSON.stringify({ image: img }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.message || "Ошибка " + r.status); e.status = r.status; throw e; }
      if (ep !== AI.ep) throw new Error(""); // v84: ушли со вкладки, пока читали фото
      AI.text = j.text; ls.set("draft", j.text); if (P().usage && !P().unlimited) P().usage.photos = (P().usage.photos || 0) + 1;
      AI.st = "Готово — проверьте текст и нажмите «Разобрать задачу»."; if (window.trackUse) trackUse("photo");
    } catch (e) { AI.st = ""; if (e && e.message) fail(e, "photos"); }
    AI.busy = ""; rr();
  };
  window.aiPick = () => (aiOn() ? document.getElementById("aiFile")?.click() : fail({ status: 402 }, "photos"));
  document.addEventListener("paste", (e) => { if (typeof tab === "undefined" || tab !== "ai") return; const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); window.aiPhoto(f); } });

  function preview() { const pv = document.getElementById("aiPv"); if (!pv) return; const v = AI.text.trim(); if (!v || !/[$\\]/.test(v)) { pv.hidden = true; return; }
    pv.hidden = false; const lt = pv.querySelector(".ai-pvt"); lt.textContent = v;
    try { if (typeof loadKX === "function") loadKX(); } catch (e) {}
    let n = 0; const go = () => { if (window.renderMathInElement) { try { renderMathInElement(lt, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch (e) {} } else if (n++ < 20) setTimeout(go, 250); }; go(); }

  // ---------- вид ----------
  const busyBox = (t) => `<div class="ai-think"><span class="ai-orb"></span><span>${t}</span><span class="ai-dots"><i></i><i></i><i></i></span></div>`;
  const pill = (t) => `<span class="ai-pill">${svg(ICON.lock, 12)}${t}</span>`;
  function meter() {
    const p = P(); if (!p.limits) return "";
    if (p.unlimited) return `<div class="ai-meter"><span>Администратор: без ограничений</span></div>`;
    if (!aiOn()) return `<div class="ai-meter"><span class="ai-tr">${E(p.tierName || "Старт")}</span><span>Поиск задачи в банке и подбор таких же — <b>бесплатно</b></span><span class="off">Решение своих задач и фото нейросетью — в «Максимуме» и «Ультиме»</span></div>`;
    const g = p.gen || { day: 0, dayLimit: 0, month: 0, monthLimit: 0 }, h = p.help || {};
    return `<div class="ai-meter"><span class="ai-tr">${E(p.tierName || "")}</span><span>Сегодня: <b>${Math.max(0, g.dayLimit - g.day)}</b> из ${g.dayLimit} решений нейросетью</span><span>в этом месяце осталось <b>${Math.max(0, g.monthLimit - g.month)}</b></span>${h.limit ? `<span>вопросов к решениям сегодня: <b>${Math.max(0, h.limit - h.used)}</b></span>` : ""}</div>`;
  }
  function hero() {
    const st = RUS() ? [["1", "Узнает задание", "номер ЕГЭ/ОГЭ по русскому"], ["2", "Назовёт правило", "и разберёт каждый вариант"], ["3", "Объяснит ответ", "по шагам, можно спросить — «Максимум»"]] : [["1", "Узнает задачу", "номер ОГЭ/ЕГЭ и тип по банку"], ["2", "Найдёт такие же", "в банке из 15 000 заданий — бесплатно"], ["3", "Решит и объяснит", "по шагам, можно спросить — «Максимум»"]];
    return `<section class="ai-hero"><div class="ai-glow g1"></div><div class="ai-glow g2"></div>
      <div class="ai-ht"><span class="ai-kick">${svg(ICON.spark, 14)}Scorly AI</span><h2>${RUS() ? "Разбор с ИИ" : "Решение с ИИ"}</h2><p>${RUS() ? "Вставьте задание по русскому языку — ИИ определит номер, назовёт правило, разберёт варианты и объяснит ответ." : "Сфотографируйте или вставьте задачу — ИИ определит, что это за задание, подберёт такие же из банка, решит и объяснит."}</p></div>
      <ol class="ai-steps">${st.map(([n, a, b]) => `<li><span>${n}</span><div><b>${a}</b><small>${b}</small></div></li>`).join("")}</ol>${meter()}</section>`;
  }
  function input() {
    const b = AI.busy;
    return `<div class="card ai-in"><label class="ai-lab" for="aiIn">Условие задачи</label>
      <textarea id="aiIn" rows="5" placeholder="${RUS() ? "Например: Укажите варианты ответов, в которых во всех словах одного ряда пропущена одна и та же буква… Или вставьте скриншот задания (Ctrl+V)" : "Например: Решите уравнение $x^2-7x+10=0$. Или вставьте скриншот задачи (Ctrl+V)"}" oninput="aiInput(this.value)" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key==='Enter')aiFind()">${E(AI.text)}</textarea>
      <div id="aiPv" class="ai-pv" hidden><span>Так задача выглядит с формулами:</span><div class="ai-pvt"></div></div>
      ${AI.img || AI.st ? `<div class="ai-ph">${AI.img ? `<img src="${AI.img}" alt="Фото задачи">` : ""}<span class="mut">${E(AI.st)}</span></div>` : ""}
      <div class="ai-act"><button class="pri ai-go" ${b ? "disabled" : ""} onclick="aiFind()">${svg(ICON.spark, 17)}${b === "find" ? "Разбираю…" : "Разобрать задачу"}</button>
        <button class="ai-cam" ${b ? "disabled" : ""} onclick="aiPick()">${svg(ICON.cam, 17)}${b === "photo" ? "Читаю фото…" : "Фото задачи"}${aiOn() ? "" : pill("Максимум")}</button><input id="aiFile" type="file" accept="image/*" capture="environment" hidden onchange="aiPhoto(this.files[0]);this.value=''">
        ${AI.cur || AI.text ? `<button class="ai-clr" onclick="aiNew()">Новая задача</button>` : ""}</div>
      <div class="ai-ex"><span class="mut">Попробуйте:</span>${exList().map(([t], i) => `<button onclick="aiExample(${i})">${E(t)}</button>`).join("")}</div>
      ${b === "find" ? busyBox(aiOn() ? "ИИ определяет номер и ищет такие же задания в банке" : "Ищу задачу в банке") : ""}
      ${AI.err ? `<div class="ai-err">⚠️ ${E(AI.err)}</div>` : ""}</div>`;
  }
  function editRow(f) {
    const S = SPEC(); const nums = (ex) => (S ? S[ex].spec.filter((s) => !(ex === "oge" && s[0] > 1 && s[0] <= 5)).map((s) => [s[0], (ex === "oge" && s[0] === 1 ? "1–5" : s[0]) + " — " + s[1].replace(/\s*\(.*$/, "").slice(0, 46)]) : []);
    const opt = (arr, cur) => arr.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${E(t)}</option>`).join("");
    return `<div class="ai-edit"><select id="aiLv" onchange="aiLvChange(this.value)">${opt(RUS() ? [["school", "Школа"], ["roge", "ОГЭ русский"], ["rege", "ЕГЭ русский"]] : [["school", "Школа"], ["oge", "ОГЭ"], ["base", "ЕГЭ база"], ["ege", "ЕГЭ профиль"]], f.level)}</select>
      ${f.level === "school" ? `<select id="aiG">${opt([5, 6, 7, 8, 9, 10, 11].map((g) => [g, g + " класс"]), f.grade)}</select>` : `<select id="aiN">${opt(nums(f.level), f.n || 1)}</select>`}
      <button class="pri" onclick="aiForce()">${f.level === "school" ? "Сохранить" : "Найти в банке"}</button><button onclick="aiEdit()">Отмена</button></div>`;
  }
  const taskCard = (t, i, src) => `<div class="card gx ai-t"><div class="gxh">${t.id ? `<span class="bk-id">${E(t.id)}</span>` : `<span class="ai-src">${svg(ICON.spark, 12)}ИИ</span>`}<span class="mut">${src}</span>${t.id && typeof window.favStar === "function" ? favStar("task", "task:" + t.id, "Задание " + t.id, t.id) : ""}</div>
      ${t.block ? `<div class="gxt">${T(t.block.context)}</div>${(t.block.fig || []).map(fig).join("")}${t.block.tasks.map((q) => `<div class="gxq"><div class="gxh"><span class="gxn">${q.n}</span></div><div class="gxt">${T(q.text)}</div>${fig(q.fig)}<details class="gxd"><summary>Ответ</summary><div class="gxa">${TA(q.answer)}</div></details></div>`).join("")}`
        : `<div class="gxt">${T(t.text)}</div>${fig(t.fig)}<details class="gxd"><summary>Ответ</summary><div class="gxa">${TA(t.answer)}</div></details>${t.solution ? `<details class="gxd"><summary>Решение</summary><div class="gxs">${T(t.solution)}</div></details>` : ""}`}</div>`;
  function bankSec(c) {
    const f = c.find, B = f.bank; if (f.level === "school" || !B) return "";
    const ex = typeof examShort === "function" ? examShort(f.level) : f.level === "oge" ? "ОГЭ" : f.level === "base" ? "ЕГЭ база" : "ЕГЭ"; // v102; v120: и русский
    if (B.ty == null && B.pick && B.pick.length) return `<section class="ai-sec"><h3>${svg(ICON.bank)}Какой это тип задания?</h3><p class="mut">Выберите тип, похожий на вашу задачу, — покажем такие же задания из банка с ответами и решениями.${aiOn() ? "" : " В тарифе «Максимум» тип определяет нейросеть."}</p>
      <div class="ai-tys">${B.pick.map((t) => `<button class="ai-ty" ${AI.busy ? "disabled" : ""} onclick="aiPickTy(${+t.ty})"><span class="ai-tyn">Тип ${E(t.no || t.ty + 1)} · ${+t.count} ${pl(+t.count, "задание", "задания", "заданий")}</span><span class="gxt">${T(t.text)}</span></button>`).join("")}</div></section>`;
    if (B.ty == null) return `<section class="ai-sec"><h3>${svg(ICON.bank)}Такие же задания из банка</h3><div class="ai-empty"><b>В банке Scorly такого типа пока нет.</b><span class="mut">Нейросеть может составить похожие задачи с ответами и решениями.</span>${likeBtn(c, "Составить похожие с ИИ")}</div></section>`;
    if (B.locked && !c.bank.length) return `<section class="ai-sec"><h3>${svg(ICON.bank)}Такие же задания из банка</h3><div class="ai-empty"><b>${ex} №${f.level === "oge" && f.n === 1 ? "1–5" : f.n}${B.no ? ` · тип ${B.no}` : ""}: в банке ${B.count} ${pl(B.count, "такое задание", "таких задания", "таких заданий")} с ответами и решениями.</b><span class="mut">На бесплатном тарифе открыты первые 40 заданий номера, этого типа среди них нет. Весь банк — в Pro.</span><button class="pri" onclick="paywall('bank')">Открыть весь банк</button></div></section>`;
    return `<section class="ai-sec"><h3>${svg(ICON.bank)}Такие же задания из банка</h3>
      <div class="ai-bk"><span>${ex} №${f.level === "oge" && f.n === 1 ? "1–5" : f.n}${B.no ? ` · тип ${B.no}` : ""} · <b>${B.count}</b> ${pl(B.count, "задание", "задания", "заданий")} этого типа с ответами и решениями</span></div>
      <div class="ai-list">${c.bank.map((t, i) => taskCard(t, i, "из банка")).join("")}</div>
      <div class="ai-act">${c.bankLeft > 0 ? `<button ${AI.busy ? "disabled" : ""} onclick="aiMore()">${AI.busy === "more" ? "Подбираю…" : "Ещё 3 из банка"}</button>` : ""}<button onclick="aiToBank()">Открыть тип в банке →</button></div></section>`;
  }
  function likeBtn(c, label) {
    if (AI.busy === "like") return busyBox("Нейросеть составляет похожие задачи и проверяет ответы");
    return (can("solve") || genOut()) ? `<button class="pri" ${AI.busy ? "disabled" : ""} onclick="aiLike()">${svg(ICON.spark, 16)}${label}</button>` : `<button class="ai-lk" onclick="paywall('solve')">${svg(ICON.spark, 16)}${label}${pill("Максимум")}</button>`;
  }
  function likeSec(c) {
    const f = c.find; const show = f.level === "school" || (f.bank && f.bank.ty == null) || (c.like && c.like.length); if (!show) return "";
    const items = c.like || [];
    return `<section class="ai-sec"><h3>${svg(ICON.spark)}Похожие задачи от нейросети</h3>
      ${items.length ? `<div class="ai-list">${items.map((t, i) => taskCard(t, i, "составил ИИ, ответ проверен решением")).join("")}</div>` : `<p class="mut">Те же шаги решения, другие числа — чтобы закрепить.</p>`}
      ${f.level === "school" || items.length ? `<div class="ai-act">${likeBtn(c, items.length ? "Ещё 3 похожие" : "Составить 3 похожие")}</div>` : ""}</section>`;
  }
  function solSec(c) {
    const s = c.sol;
    if (!s) return `<section class="ai-sec ai-solc"><h3>${svg(ICON.steps)}Решение с объяснением</h3>
      ${AI.busy === "solve" ? busyBox("ИИ решает и проверяет ответ") : `<p class="mut">По шагам и простыми словами: что делаем и почему, ответ, проверка и типичная ошибка. После — можно задать вопрос.</p>
      ${(can("solve") || genOut()) ? `<button class="pri ai-go" ${AI.busy ? "disabled" : ""} onclick="aiSolve()">${svg(ICON.steps, 17)}Решить и объяснить</button>` : `<button class="ai-lk" onclick="paywall('solve')">${svg(ICON.steps, 17)}Решить и объяснить${pill("Максимум")}</button>`}`}</section>`;
    const qa = (c.qa || []).map((x) => `<div class="ai-qa"><div class="ai-me">${E(x.q)}</div><div class="ai-bot gxs">${T(x.a)}</div></div>`).join("");
    return `<section class="ai-sec ai-solc"><h3>${svg(ICON.steps)}Решение с объяснением</h3>
      ${s.idea ? `<div class="ai-idea"><b>Идея.</b> <span class="gxs">${T(s.idea)}</span></div>` : ""}
      <ol class="ai-ol">${s.steps.map((x) => `<li class="gxs">${T(x)}</li>`).join("")}</ol>
      ${s.answer ? `<div class="ai-ans"><span>Ответ</span><b class="gxa">${TA(s.answer)}</b>${s.bank ? `<em class="ai-bk" title="Это задание есть в банке ФИПИ — ответ взят оттуда">✓ сверен с банком</em>` : ""}</div>` : ""}
      <div class="ai-tips">${s.check ? `<div><b>Проверка.</b> <span class="gxs">${T(s.check)}</span></div>` : ""}${s.mistake ? `<div><b>Частая ошибка.</b> <span class="gxs">${T(s.mistake)}</span></div>` : ""}</div>
      <div class="ai-ask"><h4>${svg(ICON.ask, 16)}Непонятно? Спросите</h4>${qa}${AI.busy === "ask" ? `<div class="ai-qa"><div class="ai-me">${E(AI.q)}</div></div>` + busyBox("Отвечаю") : ""}
        <div class="ai-qrow"><input id="aiQ" maxlength="500" placeholder="Например: почему делим на 2?" value="${E(AI.busy === "ask" ? "" : AI.q)}" onkeydown="if(event.key==='Enter')aiAsk()" oninput="AIS.q=this.value"><button class="pri" ${AI.busy ? "disabled" : ""} onclick="${can("solve") ? "aiAsk()" : "paywall('solve')"}">Спросить</button></div></div></section>`;
  }
  function result() {
    const c = AI.cur; if (!c) return "";
    const f = c.find, sch = f.level === "school";
    if (f.needPick) { // v78: без нейросети задачу не удалось узнать в банке — ученик выбирает номер
      const s0 = (f.sugg && f.sugg[0]) || {}, ed = editRow({ level: f.level || s0.level || "ege", n: f.n || s0.n || 1, grade: f.grade || 8 });
      return `<div class="card ai-res" id="aiRes"><div class="ai-task"><div class="gxt">${T(c.text)}</div></div>
        <section class="ai-sec ai-up"><h3>${svg(ICON.steps)}Решить эту задачу с объяснением</h3><p>Такой задачи нет в банке. Решение <b>своей</b> задачи по шагам — с проверкой ответа и вопросами — делает нейросеть в тарифах <b>«Максимум»</b> и <b>«Ультима»</b>.</p><div class="ai-act"><button class="pri" onclick="if(window.paywall)paywall('max');else location.href='/billing.html'">${svg(ICON.spark, 16)}Открыть решение задач</button></div></section>
        <section class="ai-sec"><h3>${svg(ICON.bank)}Или подберите похожие задачи из банка</h3>
        ${f.sugg && f.sugg.length ? `<p class="mut">Похоже на:</p><div class="ai-act">${f.sugg.map((x) => `<button class="pri" ${AI.busy ? "disabled" : ""} onclick="aiSugg('${x.level}',${+x.n})">${E(x.label)}</button>`).join("")}</div><p class="mut" style="margin-top:12px">Или выберите сами:</p>` : `<p class="mut">Выберите экзамен и номер — подберём такие же задания из банка.</p>`}
        ${ed}<p class="mut" style="margin-top:10px">${svg(ICON.lock, 13)} В тарифе «Максимум» номер определяет нейросеть, а ещё она решает задачу с объяснением. <a href="/billing.html" onclick="if(window.paywall){event.preventDefault();paywall('max')}">Подробнее</a></p></section></div>`;
    }
    const head = `<div class="ai-det"><span class="ai-lv ${sch ? "sch" : ""}">${E(f.label || "")}</span>${f.topic ? `<span class="mut">${E(f.topic)}</span>` : ""}<button class="ai-ed" onclick="aiEdit()">${AI.edit ? "Скрыть" : "Не то? Изменить"}</button></div>${f.numCheck ? `<p class="mut ai-numchk">Проверьте номер: ${E(f.numCheck)}</p>` : ""}${AI.edit ? editRow(f) : ""}`;
    const q = `<div class="ai-task"><div class="gxt">${T(c.text)}</div></div>`;
    const body = sch ? solSec(c) + likeSec(c) : solSec(c) + bankSec(c) + likeSec(c); // v98: решение — первым
    return `<div class="card ai-res" id="aiRes">${head}${q}${body}</div>`;
  }
  function hist() {
    const H = AI.hist || []; if (!H.length) return "";
    return `<div class="card ai-h"><b>Недавние задачи</b><div class="ai-hl">${H.map((h) => `<div class="ai-hi${AI.cur && AI.cur.id === h.id ? " on" : ""}"><button class="ai-ho" onclick="aiOpen('${h.id}')"><span class="ai-hb">${E((h.find && h.find.label) || "")}</span><span class="ai-htx">${E(h.text.replace(/\$|\\[a-z]+|[{}]/gi, "").slice(0, 90))}</span></button><button class="ai-hx" aria-label="Удалить из истории" onclick="aiDel('${h.id}')">${svg(ICON.x, 14)}</button></div>`).join("")}</div></div>`;
  }
  window.vAi = function () {
    if (!AI.hist) loadHist();
    setTimeout(preview, 0);
    return `<div class="ai">${hero()}<div class="ai-grid"><div class="ai-main">${input()}${result()}</div>${hist()}</div></div>`;
  };

  const css = `
  .ai{display:grid;gap:16px}
  .ai-up{background:linear-gradient(180deg,var(--acl),var(--card));border-radius:16px;padding:14px 16px}.ai-up p{margin:6px 0 10px}
  .ai-hero{position:relative;overflow:hidden;isolation:isolate;border-radius:24px;padding:26px 26px 20px;color:#fff;background:linear-gradient(125deg,#3B27B8,#5A46DE 45%,#2F6BEA);box-shadow:0 16px 40px rgba(60,40,190,.28)}
  .ai-glow{position:absolute;border-radius:50%;filter:blur(40px);z-index:-1;opacity:.55;animation:aiBlob 16s ease-in-out infinite}
  .ai-glow.g1{width:240px;height:240px;background:#9B7BFF;top:-90px;right:-30px}.ai-glow.g2{width:200px;height:200px;background:#3FB7FF;bottom:-110px;left:20%;animation-delay:-7s}
  .ai-kick{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:4px 11px;font-size:12.5px;font-weight:650;letter-spacing:.02em}
  .ai-hero h2{font:600 clamp(24px,4vw,32px)/1.15 var(--f-dis);margin:12px 0 6px;letter-spacing:-.015em}
  .ai-hero p{margin:0;max-width:620px;opacity:.92;font-size:15.5px;text-wrap:pretty}
  .ai-steps{list-style:none;margin:18px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .ai-steps li{display:flex;gap:10px;align-items:flex-start;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);border-radius:16px;padding:11px 12px;backdrop-filter:blur(6px)}
  .ai-steps li>span{flex:0 0 auto;width:26px;height:26px;border-radius:9px;display:grid;place-items:center;background:#fff;color:#4630CF;font-weight:750;font-size:14px}
  .ai-steps b{display:block;font-size:14px}.ai-steps small{display:block;opacity:.85;font-size:12.5px;margin-top:1px}
  .ai-meter{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:14px;font-size:13px;opacity:.95}
  .ai-meter b{font-size:14px}.ai-meter .off{opacity:.75}
  .ai-tr{background:rgba(255,255,255,.2);border-radius:999px;padding:1px 9px;font-weight:650}
  .ai-grid{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:16px;align-items:start}
  .ai-main{display:grid;gap:16px;min-width:0}.ai-main>.card{margin:0}
  .ai-lab{display:block;font-weight:650;margin-bottom:8px}
  .ai-in textarea{width:100%;box-sizing:border-box;min-height:120px;font-size:16px;line-height:1.55;border-radius:14px;resize:vertical}
  .ai-pv{margin-top:10px;padding:10px 14px;border:1px solid var(--bd);border-radius:12px;background:var(--bg)}
  .ai-pv>span{display:block;font-size:12.5px;color:var(--mut);margin-bottom:4px}.ai-pvt{white-space:pre-wrap;line-height:1.6;font-size:16px}
  .ai-ph{display:flex;align-items:center;gap:12px;margin-top:10px}.ai-ph img{height:58px;border-radius:10px;border:1px solid var(--bd)}
  .ai-act{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center}
  .ai-act button,.ai-sec button{display:inline-flex;align-items:center;gap:7px}
  .ai-go{padding:11px 18px;border-radius:13px;font-weight:650}
  .ai-cam{background:var(--acl);color:var(--ac);border:1px dashed color-mix(in srgb,var(--ac) 45%,transparent);border-radius:13px;padding:10px 14px;font-weight:650}
  .ai-clr{margin-left:auto}
  .ai-ex{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:12px;font-size:13px}
  .ai-ex button{border-radius:999px;padding:4px 11px;font-size:13px;background:var(--bg);border:1px solid var(--bd)}
  .ai-ex button:hover{border-color:var(--ac);color:var(--ac)}
  .ai-err{margin-top:10px;color:var(--bad);font-weight:650}
  .ai-think{display:flex;align-items:center;gap:10px;margin-top:12px;padding:12px 14px;border-radius:14px;background:linear-gradient(110deg,var(--acl),color-mix(in srgb,var(--acl) 40%,var(--card)),var(--acl));background-size:200% 100%;animation:aiSh 1.6s linear infinite;color:var(--ac);font-weight:600;font-size:14px}
  .ai-orb{width:18px;height:18px;border-radius:50%;background:conic-gradient(from 0deg,#6A4CF0,#2F6BEA,#22A6D8,#C24CD8,#6A4CF0);animation:aiSpin 1.2s linear infinite;flex:0 0 auto}
  .ai-dots{display:inline-flex;gap:3px}.ai-dots i{width:5px;height:5px;border-radius:50%;background:currentColor;animation:aiDot 1s ease-in-out infinite}.ai-dots i:nth-child(2){animation-delay:.15s}.ai-dots i:nth-child(3){animation-delay:.3s}
  .ai-res{animation:aiUp .45s cubic-bezier(.2,.8,.2,1) both}
  .ai-det{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
  .ai-lv{background:linear-gradient(120deg,#5A46DE,#2F6BEA);color:#fff;border-radius:10px;padding:5px 12px;font-weight:700;font-size:14px}.ai-lv.sch{background:linear-gradient(120deg,#8A4CF0,#C24CD8)}
  .ai-ed{margin-left:auto;background:none;border:0;color:var(--ac);font-weight:600;padding:4px 0;cursor:pointer}
  .ai-edit{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;padding:10px;border-radius:12px;background:var(--bg);border:1px solid var(--line)}
  .ai-edit select{min-width:0;max-width:100%}
  .ai-task{margin-top:12px;padding:14px 16px;border-radius:16px;background:var(--bg);border:1px solid var(--line)}
  .ai-sec{margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}
  .ai-sec h3{display:flex;align-items:center;gap:8px;margin:0 0 10px;font:650 17px/1.3 var(--f-ui, inherit);color:var(--tx)}.ai-sec h3 svg{color:var(--ac)}
  .ai-bk{font-size:14px;color:var(--mut);margin-bottom:10px}.ai-bk b{color:var(--tx)}
  .ai-list{display:grid;gap:10px}.ai-list>.card{margin:0}
  .ai-t .gxt+svg,.ai-t .gxt~svg,.ai-t .figrow{max-width:min(100%,340px)!important;height:auto}
  .ai-src{display:inline-flex;align-items:center;gap:4px;background:var(--acl);color:var(--ac);border-radius:8px;padding:2px 8px;font-size:12px;font-weight:700}
  .ai-tys{display:grid;gap:8px}.ai-ty{display:grid;gap:4px;text-align:left;padding:12px 14px;border-radius:14px;border:1px solid var(--bd);background:var(--bg);cursor:pointer;font:inherit;color:inherit}
  .ai-ty:hover{border-color:var(--ac)}.ai-tyn{font-size:12.5px;font-weight:700;color:var(--ac)}.ai-ty .gxt{font-size:14.5px;line-height:1.5}
  .ai-empty{display:grid;gap:6px;justify-items:start;padding:14px;border-radius:14px;border:1px dashed var(--bd);background:var(--bg)}.ai-empty button{margin-top:6px}
  .ai-lk{background:var(--card);border:1.5px solid color-mix(in srgb,var(--ac) 40%,var(--bd));color:var(--ac);border-radius:13px;padding:10px 14px;font-weight:650}
  .ai-pill{display:inline-flex;align-items:center;gap:4px;margin-left:4px;background:linear-gradient(120deg,#6A4CF0,#2F6BEA);color:#fff;border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:700}
  .ai-idea{padding:12px 14px;border-radius:14px;background:var(--acl);margin-bottom:10px}.ai-idea b{color:var(--ac)}
  .ai-ol{margin:0;padding-left:22px;display:grid;gap:8px}.ai-ol li::marker{color:var(--ac);font-weight:700}
  .ai-ans{display:inline-flex;align-items:baseline;gap:10px;margin-top:12px;padding:8px 14px;border-radius:12px;border:1.5px solid var(--ac)}.ai-ans span{font-size:13px;color:var(--mut);font-weight:600}
  .ai-tips{display:grid;gap:6px;margin-top:12px;font-size:15px}
  .ai-ask{margin-top:16px;padding:14px;border-radius:16px;background:var(--bg);border:1px solid var(--line)}
  .ai-ask h4{display:flex;align-items:center;gap:6px;margin:0 0 8px;font-size:15px}.ai-ask h4 svg{color:var(--ac)}
  .ai-qa{display:grid;gap:6px;margin-bottom:10px}
  .ai-me{justify-self:end;max-width:85%;background:linear-gradient(120deg,#5A46DE,#2F6BEA);color:#fff;border-radius:14px 14px 4px 14px;padding:8px 12px;font-size:15px}
  .ai-bot{justify-self:start;max-width:92%;background:var(--card);border:1px solid var(--line);border-radius:14px 14px 14px 4px;padding:8px 12px}
  .ai-qrow{display:flex;gap:8px}.ai-qrow input{flex:1;min-width:0}
  .ai-h{position:sticky;top:calc(env(safe-area-inset-top,0px) + 76px);margin:0}
  .ai-hl{display:grid;gap:6px;margin-top:10px}
  .ai-hi{display:flex;align-items:stretch;border-radius:12px;border:1px solid var(--line);background:var(--bg)}.ai-hi.on{border-color:var(--ac)}
  .ai-ho{flex:1;min-width:0;text-align:left;background:none;border:0;padding:8px 10px;display:grid;gap:2px;cursor:pointer}
  .ai-hb{font-size:11.5px;font-weight:700;color:var(--ac)}.ai-htx{font-size:13px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ai-hx{background:none;border:0;color:var(--mut);padding:0 8px;cursor:pointer}.ai-hx:hover{color:var(--bad)}
  @keyframes aiBlob{0%,100%{transform:translate(0,0)}50%{transform:translate(-26px,18px) scale(1.1)}}
  @keyframes aiSh{to{background-position:-200% 0}}@keyframes aiSpin{to{transform:rotate(360deg)}}
  @keyframes aiDot{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}
  @keyframes aiUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
  @media (max-width:900px){.ai-grid{grid-template-columns:1fr}.ai-h{position:static}}
  @media (max-width:620px){.ai-steps{grid-template-columns:1fr}.ai-hero{padding:22px 18px 18px;border-radius:20px}.ai-clr{margin-left:0}.ai-qrow{flex-direction:column}}
  .ai-ans .ai-bk{font-style:normal;font-size:12px;font-weight:600;color:#1f9d63;margin-left:10px;white-space:nowrap}
  @media (prefers-reduced-motion:reduce){.ai-glow,.ai-think,.ai-orb,.ai-dots i,.ai-res{animation:none!important}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  if (typeof ICO !== "undefined") ICO.ai = '<path d="M12 3l1.9 4.7 4.8 1.8-4.8 1.9L12 16.1l-1.9-4.7L5.3 9.5l4.8-1.8z"/><path d="M5 18.5h6M5 21h9"/><circle cx="18.5" cy="18.5" r="2.5"/>';
  if (typeof tab !== "undefined" && tab === "ai") rr();
})();
