/* Две ветки интерфейса: репетитор (журнал целиком) и ученик (только подготовка: главная, справочники ЕГЭ/ОГЭ,
   материалы 1–11 класса, банк заданий, генератор, новости). Роль выбирается при регистрации и приходит в /api/me.
   Последняя известная роль хранится в браузере, чтобы ученик не видел мигания вкладок журнала при загрузке. */
(function () {
  "use strict";
  if (typeof TABS === "undefined") return;
  const ALL = TABS.slice(); { const i = ALL.findIndex((t) => t[0] === "ege"); ALL.splice(i + 1, 0, ["cards", "Карточки"]); const j = ALL.findIndex((t) => t[0] === "students"); ALL.splice(j + 1, 0, ["hw", "ДЗ"], ["chat", "Сообщения"], ["board", "Доска"]); const b = ALL.findIndex((t) => t[0] === "bank"); ALL.splice(b, 0, ["mock", "Пробный ЕГЭ"]); ALL.splice(ALL.findIndex((t) => t[0] === "bank") + 1, 0, ["ai", "Решение с ИИ"]); const g2 = ALL.findIndex((t) => t[0] === "gen"); ALL.splice(g2 + 1, 0, ["fav", "Избранное"]); }
  { const h = ALL.findIndex((t) => t[0] === "hw"); if (h >= 0) ALL.splice(h + 1, 0, ["grp", "Аналитика группы"]); } // v146: «Аналитика группы» (public/js/analytics.js)
  if (typeof ICO !== "undefined") ICO.grp = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/><circle cx="16" cy="9" r="1.6"/>';
  const STU = [["home", "Главная"], ["hw", "ДЗ"], ["chat", "Сообщения"], ["board", "Доска"], ["mock", "Пробный ЕГЭ"], ["ege", "ЕГЭ"], ["oge", "ОГЭ"], ["fav", "Избранное"], ["cards", "Карточки"], ["mat", "Материалы"], ["bank", "Банк заданий"], ["ai", "Решение с ИИ"], ["gen", "Генератор"], ["news", "Аналитика"]];
  if (typeof ICO !== "undefined") ICO.cards = '<rect x="3" y="6" width="13" height="15" rx="2.5"/><path d="M8 6V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M7 12h5M7 15.5h3"/>';
  if (typeof ICO !== "undefined") ICO.hw = '<path d="M9 4h6l1 2h3v14H5V6h3z"/><path d="M9 4v2h6V4"/><path d="M8.5 13l2.3 2.3L15.5 10.5"/>';
  if (typeof ICO !== "undefined") ICO.chat = '<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/>';
  // двухшаговое подтверждение для модулей: первый клик взводит (и перерисовывает через paint), второй — не раньше чем через 400 мс — подтверждает
  let armedAt = 0; window.armOk = (k, paint) => { if (typeof armed === "undefined") return true; if (armed !== k) { armed = k; armedAt = Date.now(); if (paint) paint(); return false; } if (Date.now() - armedAt < 400) return false; armed = null; return true; };
  if (typeof ICO !== "undefined") ICO.board = '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M7 13l3-4 2.5 3 2-2 2.5 3"/>';
  if (typeof ICO !== "undefined") { ICO.mock = '<rect x="4" y="3" width="13" height="18" rx="2"/><path d="M7.5 8h6M7.5 11.5h6M7.5 15h3"/><path d="M19 13v4.5l2 1.2"/>'; ICO.fav = '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'; }
  if (typeof ICO !== "undefined") ICO.home = '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>';
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  let role = ls.get("tj_role") === "student" ? "student" : "tutor";

  function apply(r) {
    role = r === "student" ? "student" : "tutor";
    document.documentElement.dataset.role = role;
    TABS.length = 0;
    TABS.push(...(role === "student" ? STU : ALL));
    const keys = TABS.map((t) => t[0]);
    try {
      if (!keys.includes(tab)) tab = role === "student" ? "home" : "dash";
      if (role === "student") { sel = null; }
    } catch (e) {}
  }
  window.isStudent = () => role === "student";
  // до ответа сервера — роль из прошлого визита; адрес #/ege и т. п. разбирается уже по нужному набору вкладок
  apply(role);
  if (role === "student" && !/^#\/?[a-z]/.test(location.hash)) { try { tab = "home"; } catch (e) {} }
  if (role === "student") { try { render(); } catch (e) {} }
  const onPlan = (e) => {
    const r = e.detail && e.detail.role === "student" ? "student" : "tutor";
    ls.set("tj_role", r);
    if (r !== role) { apply(r); try { render(); } catch (er) {} } // apply() сам переводит на «Главную», если текущей вкладки у ученика нет
  };
  document.addEventListener("plan", onPlan);
  if (window.__plan) onPlan({ detail: window.__plan }); // ответ /api/me мог прийти раньше, чем загрузился этот файл

  // ---------- главная ученика ----------
  const IC = {
    ege: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    oge: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h4"/>',
    mat: '<path d="M12 6.5C10 5 7 4.5 4 5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V20"/>',
    bank: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V5.5"/><path d="M4.5 12v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V12"/>',
    gen: '<path d="M12 3l1.9 4.7 4.8 1.8-4.8 1.9L12 16.1l-1.9-4.7L5.3 9.5l4.8-1.8z"/><path d="M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M7.5 8.5h6M7.5 12h6M7.5 15.5h4"/>',
    cards: '<rect x="3" y="6" width="13" height="15" rx="2.5"/><path d="M8 6V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/>',
    hw: '<path d="M9 4h6l1 2h3v14H5V6h3z"/><path d="M9 4v2h6V4"/><path d="M8.5 13l2.3 2.3L15.5 10.5"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/>',
    board: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M7 13l3-4 2.5 3 2-2 2.5 3"/>',
    mock: '<rect x="4" y="3" width="13" height="18" rx="2"/><path d="M7.5 8h6M7.5 11.5h6M7.5 15h3"/><path d="M19 13v4.5l2 1.2"/>',
    fav: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    ai: '<path d="M12 3l1.9 4.7 4.8 1.8-4.8 1.9L12 16.1l-1.9-4.7L5.3 9.5l4.8-1.8z"/><path d="M5 18.5h6M5 21h9"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    arr: '<path d="M5 12h14M13 6l6 6-6 6"/>', spark: '<path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z"/>',
  };
  const svg = (p, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const CARDS = [
    ["hw", "Домашние задания", "Задания от репетитора: отмечай выполненные, пиши, что не получилось, получай ответ", "linear-gradient(135deg,#14855A,#22A6D8)"],
    ["chat", "Сообщения", "Личная переписка с репетитором прямо здесь — вопросы, ответы, договорённости не потеряются", "linear-gradient(135deg,#2F6BEA,#6A4CF0)"],
    ["board", "Доска", "Общая доска с репетитором: рисуйте вместе, разбирайте задания из банка прямо на холсте", "linear-gradient(135deg,#5A46DE,#22A6D8)"],
    ["mock", "Пробный ЕГЭ", "Как на настоящем экзамене: КИМ, бланки ответов № 1 и № 2, таймер 3:55 и баллы", "linear-gradient(135deg,#3B27B8,#2F6BEA)"],
    ["ege", "Справочник ЕГЭ", "Формулы профиля и базы по номерам 2027 года, к каждой — «Прорешай сам» с решением", "linear-gradient(135deg,#6A4CF0,#2F6BEA)"],
    ["oge", "Справочник ОГЭ", "Вся теория ОГЭ: алгебра и геометрия с чертежами и задачами для тренировки", "linear-gradient(135deg,#2F6BEA,#22A6D8)"],
    ["mat", "Уроки 1–11 класса", "Теория простыми словами, разборы примеров и задания с ответами по каждой теме", "linear-gradient(135deg,#8A4CF0,#C24CD8)"],
    ["bank", "Банк заданий", "Больше 15 000 задач по номерам ОГЭ и ЕГЭ с ответами, решениями и рисунками", "linear-gradient(135deg,#4630CF,#6A4CF0)"],
    ["ai", "Решение с ИИ", "Сфотографируй задачу — ИИ найдёт такие же в банке, решит и объяснит по шагам", "linear-gradient(135deg,#3B27B8,#2F6BEA 55%,#22A6D8)"],
    ["gen", "Генератор вариантов", "Тренажёр по номерам и полный вариант ОГЭ и ЕГЭ — из банка, с ответами и решениями", "linear-gradient(135deg,#C24CD8,#5A46DE)"],
    ["cards", "Карточки", "Повтори формулы и теоремы: найди верную карточку — с анимацией и прогрессом", "linear-gradient(135deg,#22A6D8,#5A46DE)"],
    ["fav", "Избранное", "Формулы, задания и уроки, отмеченные звёздочкой, — повторять перед экзаменом", "linear-gradient(135deg,#E0A200,#C24CD8)"],
  ];
  const SYM = ["π", "∫", "√x", "Σ", "log₂", "x²", "sin α", "∞", "Δ", "f′(x)", "≈", "∠"];
  const DAY = Math.floor((Date.now() + 3 * 3600e3) / 864e5);
  const ST = { exam: ["oge", "base"].includes(ls.get("sh_exam")) ? ls.get("sh_exam") : "ege", off: 0 }; // v102: и ЕГЭ база

  // «задание дня»: карточка справочника по дню, задание из её тренажёра
  function daily() {
    try {
      if (!window.EGEPR || !window.MAT2) return null;
      const X = window.EGEBOOKS_X || {}, B = ST.exam === "oge" ? X.oge && X.oge.sec : ST.exam === "base" ? X.base && X.base.sec : window.EGETH; if (!B) return null; // v102: справочник ЕГЭ база
      const pool = []; B.forEach((s) => s.items.forEach((it) => { const ref = EGEPR.srcFor(s, it); if (ref && !/x:stmt|x:d9/.test(ref)) pool.push([s, it, ref]); }));
      if (!pool.length) return null;
      const [s, it, ref] = pool[(DAY * 7 + ST.off * 13) % pool.length];
      const L = ref.split(",").map(EGEPR.lessonOf).filter(Boolean); if (!L.length) return null;
      const l = L[(DAY + ST.off) % L.length], t = MAT2.tasks(l, DAY * 31 + ST.off * 977, 1)[0]; if (!t) return null;
      return { sec: s, it, task: [t[0], t[1], t[2], t[3], l, t[5]] };
    } catch (e) { return null; }
  }
  function progress() {
    const cnt = (o) => { try { return Object.values(o || {}).filter((x) => x && x.d).length; } catch (e) { return 0; } };
    let eg = 0, og = 0; try { eg = cnt((S.ege || {}).me); og = cnt((S.oge || {}).me); } catch (e) {}
    const P = window.__plan || {}, used = (P.usage && P.usage.tasks) || 0, lim = (P.limits && P.limits.tasks) || 0;
    return { eg, og, used, lim, unl: !!P.unlimited };
  }
  // v66: место под карточку цели — сохранённая в этой вкладке копия (если та же учётная запись) или пустая заглушка
  window.__sgPh = function () {
    try { const c = sessionStorage.getItem("sgHomeC") || "", i = c.indexOf("\n"), em = String((window.__plan || {}).email || "");
      if (i > 0 && em && c.slice(0, i) === em && c.slice(i + 1).startsWith('<div id="sgHome"')) return c.slice(i + 1); } catch (e) {}
    return `<div id="sgHome"><section class="sg-card sg-sk" aria-busy="true" style="min-height:318px;border-radius:24px;background:var(--hero);opacity:.5"></section></div>`;
  };
  // v152: «Сегодня» — что сделать прямо сейчас: открытые ДЗ от репетитора (просроченные и начатые — первыми) с кнопкой «Продолжить».
  // Блок сам подгружает /api/hw этого предмета и перерисовывает только себя (как «Повторить ошибки»), пока данных нет — скелетон той же высоты.
  const TD = (window.TD = { d: {}, at: {}, busy: {}, shown: {} });
  const tdLoad = async (subj) => { if (TD.busy[subj]) return; TD.busy[subj] = 1; TD.at[subj] = Date.now();
    try { TD.d[subj] = ((await window.tutorApi("GET", "/api/hw?subj=" + subj)) || {}).list || []; } catch (e) { TD.d[subj] = TD.d[subj] || []; }
    TD.busy[subj] = 0; const el = document.getElementById("tdBox-" + subj); if (!el) return;
    const t = document.createElement("template"); const fx = !TD.shown[subj]; TD.shown[subj] = 1; t.innerHTML = tdHTML(subj, fx); const n = t.content.firstElementChild; if (n && !el.isEqualNode(n)) el.replaceWith(n); };
  const tdDay = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const fdd = (d) => (d ? d.split("-").reverse().slice(0, 2).join(".") : "");
  const plr = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  function tdHTML(subj, fresh) {
    const L = TD.d[subj];
    if (!L) return `<section id="tdBox-${subj}" class="td td-wait" aria-busy="true">${typeof window.skelHTML === "function" ? window.skelHTML("rows", 1, "Загружаю план на сегодня…") : ""}</section>`;
    if (!L.length) return `<section id="tdBox-${subj}" hidden></section>`; // репетитора и ДЗ нет — блока нет (подключение — во вкладке «ДЗ»)
    const today = tdDay(), act = L.filter((h) => !h.closed && !h.finished).sort((a, b) => ((b.due && b.due < today) - (a.due && a.due < today)) || (!!b.started - !!a.started) || (b.createdAt - a.createdAt));
    const row = (h, i) => { const over = h.due && h.due < today, p = h.total ? Math.round(((h.answered || 0) / h.total) * 100) : 0;
      const meta = [`${h.answered || 0} из ${h.total} ${plr(h.total, "ответа", "ответов", "ответов")}`, h.due ? (over ? `<em class="bad">просрочено с ${fdd(h.due)}</em>` : h.due === today ? `<em>сдать сегодня</em>` : `до ${fdd(h.due)}`) : "", h.other && h.other.name ? "от " + E(h.other.name) : ""].filter(Boolean).join(" · ");
      return `<button class="td-i${over ? " over" : ""}" style="--k:${i}" onclick="tdHw('${E(h.id)}')"><span class="td-ic" aria-hidden="true">${svg(IC.hw, 20)}</span>
        <span class="td-t"><b>${E(h.title)}${!h.seen ? `<i class="td-new">новое</i>` : ""}</b><span class="td-m">${meta}</span><span class="td-bar"><i style="width:${p}%"></i></span></span>
        <span class="td-go">${h.started && h.total && (h.answered || 0) >= h.total ? "Завершить" : h.started ? "Продолжить" : "Начать"} ${svg(IC.arr, 16)}</span></button>`; };
    const head = (t, sub) => `<div class="td-h"><div><span class="td-k">Сегодня · ${E(new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" }))}</span><b>${t}</b>${sub ? `<span class="mut">${sub}</span>` : ""}</div>${act.length ? `<span class="td-n">${act.length}</span>` : ""}</div>`;
    if (!act.length) return `<section id="tdBox-${subj}" class="card td td-done${fresh ? " in" : ""}">${head("Все домашние задания сданы", "Новые появятся здесь — а пока можно потренировать слабые номера.")}<div class="td-a"><button class="pri" onclick="navGo('gen')">Тренажёр по номерам</button><button onclick="navGo('hw')">Мои результаты</button></div></section>`;
    const more = act.length > 3 ? `<button class="td-more" onclick="navGo('hw')">Ещё ${act.length - 3} ${plr(act.length - 3, "задание", "задания", "заданий")} →</button>` : "";
    return `<section id="tdBox-${subj}" class="card td${fresh ? " in" : ""}">${head(act.length === 1 ? "Сделай домашнее задание" : `Домашние задания: ${act.length}`, "Репетитор увидит ответы и время, как только ты завершишь работу.")}<div class="td-l">${act.slice(0, 3).map(row).join("")}</div>${more}</section>`;
  }
  window.tdHomeHTML = function (subj) { if (role !== "student") return ""; if (!TD.d[subj] || Date.now() - (TD.at[subj] || 0) > 15e3) setTimeout(() => tdLoad(subj), 0); return tdHTML(subj, false); };
  window.tdHw = (id) => { if (typeof window.navGo === "function") window.navGo("hw"); if (typeof window.hwOpen === "function") window.hwOpen(id); };
  document.addEventListener("live", () => { TD.at = {}; });
  document.addEventListener("subject", () => { TD.at = {}; });

  window.vHome = function () {
    const P = window.__plan || {}, n0 = String(P.email || "").split("@")[0].split(/[._\-+\d]/)[0], name = P.firstName || (n0.length >= 2 && n0.length <= 16 ? n0[0].toUpperCase() + n0.slice(1) : ""), d = daily(), pr = progress();
    const sym = SYM.map((x, i) => `<span style="--x:${(i * 37 + 7) % 96}%;--y:${(i * 53 + 11) % 86}%;--d:${9 + (i % 5) * 2.3}s;--r:${(i % 2 ? 1 : -1) * (8 + i * 3)}deg;--o:${0.16 + (i % 3) * 0.06}">${x}</span>`).join("");
    const hero = `<section class="sh-hero"><div class="sh-blob b1"></div><div class="sh-blob b2"></div><div class="sh-blob b3"></div><div class="sh-sym" aria-hidden="true">${sym}</div>
      <div class="sh-in"><span class="sh-kick">${svg(IC.spark, 15)}Подготовка к ОГЭ и ЕГЭ</span>
        <h2>Привет${name ? ", " + E(name) : ""}! Готовимся к экзамену</h2>
        <p>Формулы, разборы и тысячи заданий с решениями. Открой раздел — и решай в своём темпе.</p>
        <div class="sh-cta"><button class="sh-b1" onclick="navGo('ege')">Справочник ЕГЭ ${svg(IC.arr, 17)}</button><button class="sh-b2" onclick="navGo('oge')">Справочник ОГЭ</button><button class="sh-b2" onclick="navGo('ai')">${svg(IC.spark, 15)}Решить с ИИ</button><button class="sh-b2" onclick="navGo('gen')">Тренажёр</button></div></div></section>`;
    const cards = `<div class="sh-grid">${CARDS.map(([k, t, s, g], i) => `<button class="sh-c" style="--i:${i};--g:${g}" onclick="navGo('${k}')"><span class="sh-ic">${svg(IC[k])}</span><b>${t}</b><span class="sh-s">${s}</span><span class="sh-go">${svg(IC.arr, 16)}</span></button>`).join("")}</div>`;
    const tsk = d ? `<div class="sh-q"><div class="sh-qt">${E(d.task[0])}</div>${window.MAT2.figOf ? MAT2.figOf(d.task, d.sec.g === "geo" ? d.it.fig : "") : ""}${MAT2.solve(d.task)}</div>` : `<div class="mut">Задание появится, когда загрузится справочник.</div>`;
    const day = `<div class="card sh-day" style="--i:6"><div class="sh-dh"><div><b>Задание дня</b><div class="mut">${d ? E((ST.exam === "oge" ? "ОГЭ · " : ST.exam === "base" ? "ЕГЭ база · " : "ЕГЭ · ") + d.sec.t + " · " + (d.it.h || "")) : ""}</div></div>
        <div class="sh-sw" role="group" aria-label="Экзамен"><button class="${ST.exam === "ege" ? "on" : ""}" onclick="shEx('ege')">ЕГЭ</button><button class="${ST.exam === "base" ? "on" : ""}" onclick="shEx('base')">База</button><button class="${ST.exam === "oge" ? "on" : ""}" onclick="shEx('oge')">ОГЭ</button></div></div>
        ${tsk}<div class="sh-df"><button onclick="shNext()">🔄 Другое задание</button>${d ? `<button onclick="navGo('${ST.exam === "oge" ? "oge" : "ege"}')">Открыть теорию</button>` : ""}</div></div>`;
    // v76: «Мой прогресс» — кольца как на Apple Watch: задания за день, варианты за неделю, время на сайте
    const sd = window.ST_GOAL || {}, ex = sd.exam === "oge" ? "oge" : sd.exam === "ege" || sd.exam === "base" ? "ege" : ST.exam === "oge" ? "oge" : "ege"; // v102: у базы своих вариантов нет — кольцо по вариантам ЕГЭ
    const td = sd.today || 0, dl = sd.daily || 10, VG = 3, TG = 30, min = Math.floor((sd.secToday || 0) / 60);
    const wk = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); })(); // понедельник этой недели
    const vw = (() => { try { const R = (S[ex] || {}).me || {}; return Object.values(R).filter((x) => x && x.d && x.at >= wk).length; } catch (e) { return 0; } })(), vt = ex === "oge" ? pr.og : pr.eg;
    const pc = (v, m) => (m ? Math.min(200, Math.round((v / m) * 100)) : 0);
    const R = [
      { name: "Задания", p: pc(td, dl), sub: td >= dl ? `${td} из ${dl} — цель дня выполнена` : `${td} из ${dl} сегодня` },
      { name: "Варианты " + (ex === "oge" ? "ОГЭ" : "ЕГЭ"), p: pc(vw, VG), sub: `${vw} из ${VG} за неделю${vt ? ` · всего ${vt}` : ""}` },
      { name: "Время на сайте", p: pc(min, TG), sub: `${min} из ${TG} мин сегодня` },
    ];
    const rings = window.__arRings ? `<div class="ar sm">${window.__arRings(R)}<div class="ar-lg">${window.__arLegend(R)}</div></div>` : "";
    const prog = `<div class="card sh-pr" style="--i:7"><b>Мой прогресс</b><div class="sh-sub mut">кольцо замыкается, когда цель выполнена</div>${rings}
        <div class="mut" style="margin-top:12px;font-size:12.5px">Варианты отмечай во вкладке «${ex === "oge" ? "ОГЭ" : "ЕГЭ"}» → «Тренировочные варианты».</div></div>`;
    const goal = typeof window.stHomeHTML === "function" ? window.stHomeHTML() : window.__sgPh(); // место под карточку цели, пока модуль не загрузился // v63: отсчёт до экзамена, цель, серия, напоминания
    // v65: анимация появления — только при первом показе главной; повторные перерисовки (подгрузились данные) идут без «прыжков»
    const t = Date.now(); if (!window.__shShown) window.__shShown = t; const first = t - window.__shShown < 2500; // одинаковая разметка в первые секунды — повторная отрисовка просто пропускается
    const fc = typeof window.fcHomeHTML === "function" ? window.fcHomeHTML("math") : ""; // v135: «Прогноз балла»
    const rv = typeof window.rvHomeHTML === "function" ? window.rvHomeHTML("math") : ""; // v146: «Повторить ошибки»
    const tdy = window.tdHomeHTML("math"); // v152: «Сегодня» — сразу под приветствием, за ним «Повторить ошибки»
    return `<div class="sh${first ? " sh-first" : ""}">${hero}${typeof window.plHomeHTML === "function" ? window.plHomeHTML("math") : ""}${tdy}${rv}${goal}${typeof window.pgHomeHTML === "function" ? window.pgHomeHTML("math") : ""}${fc}${cards}<div class="sh-row">${day}${prog}</div></div>`;
  };
  window.shEx = (x) => { ST.exam = x; ST.off = 0; ls.set("sh_exam", x); render(); };
  window.shNext = () => { ST.off++; render(); };

  const css = `
  :root[data-role=student] button[onclick^="matAdd"],:root[data-role=student] button[onclick^="matAll"],:root[data-role=student] button[onclick^="addGen"]{display:none!important}
  @property --sha{syntax:"<angle>";inherits:false;initial-value:0deg}
  .sh{display:grid;gap:16px}
  .mn-role{display:block;margin-top:3px;font:600 10.5px/1.2 var(--f-ui);letter-spacing:.06em;text-transform:uppercase;opacity:.75}
  .sh-hero{position:relative;overflow:hidden;border-radius:26px;padding:34px 30px 30px;color:#fff;isolation:isolate;
    background:linear-gradient(120deg,#4630CF,#5A46DE,#2F6BEA,#7B5CFF,#4630CF);background-size:300% 300%;animation:shGrad 16s ease-in-out infinite;box-shadow:0 18px 44px rgba(60,40,190,.32)}
  .sh-hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.22) 45%,transparent 60%);background-size:250% 100%;animation:shShine 7s ease-in-out infinite}
  .sh-blob{position:absolute;border-radius:50%;filter:blur(42px);opacity:.55;z-index:-1;animation:shBlob 18s ease-in-out infinite}
  .sh-blob.b1{width:260px;height:260px;background:#9B7BFF;top:-90px;right:-40px}
  .sh-blob.b2{width:220px;height:220px;background:#3FB7FF;bottom:-110px;left:10%;animation-delay:-6s}
  .sh-blob.b3{width:160px;height:160px;background:#E07BFF;top:30%;left:55%;animation-delay:-11s;opacity:.4}
  .sh-sym{position:absolute;inset:0;z-index:-1;pointer-events:none}
  .sh-sym span{position:absolute;left:var(--x);top:var(--y);font:600 20px/1 "Times New Roman",serif;opacity:var(--o);animation:shFloat var(--d) ease-in-out infinite alternate;transform:rotate(var(--r))}
  .sh-in{position:relative;max-width:760px}
  .sh-kick{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);border-radius:999px;padding:5px 12px;font-size:13px;font-weight:600;backdrop-filter:blur(6px)}
  .sh-hero h2{font:600 clamp(24px,4.2vw,34px)/1.15 var(--f-dis);margin:14px 0 8px;letter-spacing:-.015em;text-wrap:balance;animation:shUp .7s cubic-bezier(.2,.8,.2,1) both}
  .sh-hero p{margin:0;font-size:16px;opacity:.9;max-width:520px;animation:shUp .7s .08s cubic-bezier(.2,.8,.2,1) both}
  .sh-cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px;animation:shUp .7s .16s cubic-bezier(.2,.8,.2,1) both}
  .sh-cta button{border-radius:14px;padding:11px 18px;font-weight:650;display:inline-flex;align-items:center;gap:8px}
  .sh-b1{background:#fff;color:#4630CF;border:0;box-shadow:0 8px 22px rgba(20,10,90,.28)}
  .sh-b1:hover{transform:translateY(-1px);box-shadow:0 12px 28px rgba(20,10,90,.34)}
  .sh-b2{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.35)}
  .sh-b2:hover{background:rgba(255,255,255,.24)}
  .sh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:14px}
  .sh-c{position:relative;text-align:left;display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto 1fr;gap:4px 14px;align-items:start;padding:18px 18px 18px 16px;border-radius:20px;
    border:1.5px solid transparent;background:linear-gradient(var(--card),var(--card)) padding-box,linear-gradient(var(--bd),var(--bd)) border-box;box-shadow:var(--sh);
    animation:shUp .6s calc(var(--i) * 70ms + .1s) cubic-bezier(.2,.8,.2,1) both;transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s}
  .sh-c:hover{transform:translateY(-4px);box-shadow:0 16px 34px rgba(58,48,170,.18);background:linear-gradient(var(--card),var(--card)) padding-box,conic-gradient(from var(--sha),#6A4CF0,#2F6BEA,#22A6D8,#C24CD8,#6A4CF0) border-box;animation:shUp .6s calc(var(--i) * 70ms + .1s) cubic-bezier(.2,.8,.2,1) both,shSpin 3s linear infinite}
  .sh-ic{grid-row:1/3;width:46px;height:46px;border-radius:14px;display:grid;place-items:center;color:#fff;background:var(--g);box-shadow:0 8px 18px rgba(70,48,207,.28);transition:transform .3s}
  .sh-c:hover .sh-ic{transform:rotate(-6deg) scale(1.06)}
  .sh-c b{font-size:16px;font-weight:650;margin-top:2px}
  .sh-s{color:var(--mut);font-size:13.5px;line-height:1.45;padding-right:18px}
  .sh-go{position:absolute;right:14px;top:16px;color:var(--ac);opacity:.35;transition:transform .25s,opacity .25s}
  .sh-c:hover .sh-go{opacity:1;transform:translateX(3px)}
  .sh-row{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px;align-items:start}
  .sh-row>.card{margin:0;animation:shUp .6s calc(var(--i) * 70ms + .1s) cubic-bezier(.2,.8,.2,1) both}
  .sh-dh{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:10px}
  .sh-dh b{font-size:16px}
  .sh-sw{display:inline-flex;background:var(--acl);border-radius:12px;padding:3px;flex:0 0 auto}
  .sh-sw button{border:0;background:transparent;padding:5px 12px;border-radius:9px;font-weight:600;color:var(--ac)}
  .sh-sw button.on{background:var(--card);box-shadow:0 2px 8px rgba(58,48,170,.18)}
  .sh-q{background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:14px}
  .sh-qt{font-size:16px;margin-bottom:6px}
  .sh-df{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
  .sh-pr b{font-size:16px}
  .sh-st{display:grid;gap:12px;margin-top:12px}
  .sh-st>div{display:flex;align-items:center;gap:12px;font-size:13.5px;color:var(--mut)}
  .sh-n{font:600 26px/1 var(--f-dis);color:var(--ac);min-width:44px;text-align:center;background:linear-gradient(120deg,var(--ac),var(--ac2));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
  .sh-rg{display:flex;align-items:center;gap:12px}.sh-rg b{color:var(--tx)}
  .sh-ring{width:44px;height:44px;flex:0 0 auto;transform:rotate(-90deg)}
  @keyframes shGrad{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
  @keyframes shShine{0%,55%{background-position:120% 0}100%{background-position:-120% 0}}
  @keyframes shBlob{0%,100%{transform:translate(0,0) scale(1)}33%{transform:translate(30px,-20px) scale(1.12)}66%{transform:translate(-24px,18px) scale(.92)}}
  @keyframes shFloat{from{transform:translateY(0) rotate(var(--r))}to{transform:translateY(-14px) rotate(calc(var(--r) * -1))}}
  @keyframes shUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
  @keyframes shSpin{to{--sha:360deg}}
  @media (max-width:760px){.sh-row{grid-template-columns:1fr}.sh-hero{padding:26px 20px 22px;border-radius:22px}}
  .sh:not(.sh-first) :is(.sh-c,.sh-row>.card,.sh-hero h2,.sh-hero p,.sh-cta,.sg-card,.sg-rem){animation:none!important}
  .td{padding:18px 18px 14px}
  .td-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px}
  .td-h b{display:block;font:600 19px/1.25 var(--f-dis);letter-spacing:-.01em;margin-top:3px}
  .td-h .mut{display:block;margin-top:3px}
  .td-k{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ac)}
  .td-n{flex:0 0 auto;min-width:38px;height:38px;padding:0 10px;border-radius:13px;display:grid;place-items:center;font:600 18px/1 var(--f-dis);color:#fff;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 8px 18px color-mix(in srgb,var(--ac) 32%,transparent)}
  .td-l{display:grid;gap:8px}
  .td-i{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center;width:100%;text-align:left;padding:12px 14px;border-radius:16px;background:var(--bg);border:1px solid var(--line);transition:transform .2s var(--ease,ease),border-color .2s,box-shadow .2s}
  .td-i:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--ac) 40%,var(--bd));box-shadow:0 10px 24px rgba(58,48,170,.12)}
  .td-i:active{transform:scale(.99)}
  .td-ic{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#14855A,#22A6D8);box-shadow:0 6px 14px rgba(20,133,90,.22)}
  .td-i.over .td-ic{background:linear-gradient(135deg,#D2344F,#F08A4B)}
  .td-t{min-width:0;display:grid;gap:2px}
  .td-t b{font-size:15.5px;display:flex;align-items:center;gap:8px;min-width:0}
  .td-new{font-style:normal;font-size:11px;font-weight:700;color:#fff;background:linear-gradient(120deg,#6A4CF0,#2F6BEA);border-radius:999px;padding:1px 8px;flex:0 0 auto}
  .td-m{font-size:13px;color:var(--mut)}.td-m em{font-style:normal;font-weight:650;color:var(--ac)}.td-m em.bad{color:var(--bad)}
  .td-bar{height:5px;border-radius:999px;background:var(--acl);overflow:hidden;margin-top:6px;max-width:320px}.td-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--ac),var(--ac2));transform-origin:left}
  .td-go{display:inline-flex;align-items:center;gap:6px;font-weight:650;font-size:14px;white-space:nowrap;color:#fff;background:linear-gradient(120deg,var(--ac),var(--ac2));border-radius:12px;padding:9px 14px;box-shadow:0 6px 16px color-mix(in srgb,var(--ac) 28%,transparent)}
  .td-go svg{transition:transform .2s}.td-i:hover .td-go svg{transform:translateX(3px)}
  .td-more{margin-top:8px;border:0;background:transparent;color:var(--ac);font-weight:650;padding:6px 4px}
  .td-a{display:flex;gap:8px;flex-wrap:wrap}
  .td-done .td-h b::before{content:"✓";display:inline-grid;place-items:center;width:26px;height:26px;margin-right:8px;border-radius:9px;color:#fff;background:var(--good);font:700 14px/1 var(--f-ui);vertical-align:2px}
  .td-wait{min-height:120px}.td-wait .sk{gap:0}
  .td.in{animation:shUp .32s cubic-bezier(.2,.8,.2,1) both}
  .td.in .td-i{animation:shUp .3s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--k) * 60ms + 80ms)}
  .td.in .td-bar i{animation:tdBar .4s .2s cubic-bezier(.2,.8,.2,1) both}
  @keyframes tdBar{from{transform:scaleX(0)}}
  @media (max-width:560px){
    .sh-hero{padding:22px 18px 20px}.sh-hero h2{font-size:22px;margin:10px 0 6px}.sh-hero p{font-size:14px}
    .sh-cta{gap:8px;margin-top:14px}.sh-cta button{padding:9px 13px;font-size:14px}.sh-cta button:nth-child(2),.sh-cta button:nth-child(4){display:none}
    .rs-hero .rs-cta>button:nth-child(2),.rs-hero .rs-cta>button:nth-child(4){display:none}
    .td{padding:15px 14px 12px}.td-h b{font-size:17px}
    .td-i{grid-template-columns:auto minmax(0,1fr);gap:10px 12px;padding:12px}
    .td-go{grid-column:1/-1;justify-content:center;padding:10px 14px}
  }
  @media (prefers-reduced-motion:reduce){.td.in,.td.in .td-i,.td.in .td-bar i{animation:none}}
  @media (prefers-reduced-motion:reduce){.sh-hero,.sh-hero::after,.sh-blob,.sh-sym span,.sh-c,.sh-c:hover,.sh-row>.card,.sh-hero h2,.sh-hero p,.sh-cta{animation:none!important}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
