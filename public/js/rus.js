/* v120: разделы русского языка. Когда выбран предмет «Русский язык» (exams.js, rusOn()), этот модуль подменяет
   главную ученика, справочники ЕГЭ/ОГЭ, материалы, карточки, пробный экзамен и аналитику своими экранами.
   Пока это каркас по структуре КИМ 2027: номера, что проверяется, формат ответа, баллы; содержимое заполняется позже.
   Список номеров — как на сервере (server/src/solve-rus.js). */
(function () {
  "use strict";
  const W = window, E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const on = () => typeof W.rusOn === "function" && W.rusOn();
  const STUD = () => typeof W.isStudent === "function" && W.isStudent();
  const ls = { get: (k) => { try { return localStorage.getItem("rs_" + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem("rs_" + k, v); } catch (e) {} } };
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };

  // ---------- структура КИМ ----------
  // n, короткое название, что проверяется, формат ответа, баллы, часть (1 — краткий ответ, 2 — развёрнутый)
  const T = (n, s, t, a, pts, kind) => ({ n, s, t, a, pts, kind: kind || (a === "цифры" || a === "цифры (по порядку)" ? "digits" : a === "слово" || a === "слова" ? "word" : "essay") });
  const NUMS = {
    rege: [
      T(1, "Средства связи", "Самостоятельно подобрать слово (союз, частицу, местоимение, наречие), которое должно стоять на месте пропуска", "слово", 1),
      T(2, "Значение слова", "Лексическое значение многозначного слова в контексте", "цифры", 1),
      T(3, "Стилистический анализ", "Характеристики текста: стиль, тип речи, средства связи, лексика", "цифры", 1),
      T(4, "Ударения", "Орфоэпические нормы: слова с верно (или неверно) выделенным ударением", "слово", 1),
      T(5, "Паронимы", "Лексические нормы: заменить неверно употреблённый пароним", "слово", 1),
      T(6, "Лексические нормы", "Исключить лишнее слово или заменить неверно употреблённое", "слово", 1),
      T(7, "Грамматические нормы", "Исправить ошибку в образовании формы слова", "слово", 1),
      T(8, "Грамматические ошибки", "Соответствие между предложениями и видами грамматических ошибок", "цифры (по порядку)", 2),
      T(9, "Корни", "Правописание гласных в корне: проверяемые, непроверяемые, чередующиеся", "цифры", 1),
      T(10, "Приставки", "Правописание приставок, Ы/И после приставок, Ъ и Ь", "цифры", 1),
      T(11, "Суффиксы", "Правописание суффиксов разных частей речи (кроме -Н-/-НН-)", "цифры", 1),
      T(12, "Окончания глаголов и причастий", "Личные окончания глаголов и суффиксы причастий", "цифры", 1),
      T(13, "НЕ и НИ", "Слитное и раздельное написание НЕ (НИ) с разными частями речи", "слово", 1),
      T(14, "Слитно, раздельно, через дефис", "Правописание производных предлогов, союзов, наречий, частиц", "слова", 1),
      T(15, "Н и НН", "-Н- и -НН- в суффиксах разных частей речи", "цифры", 1),
      T(16, "ССП и однородные члены", "Знаки препинания в простом осложнённом и сложносочинённом предложении", "цифры", 1),
      T(17, "Обособленные члены", "Знаки препинания при обособленных определениях, обстоятельствах, приложениях", "цифры", 1),
      T(18, "Вводные слова и обращения", "Знаки препинания при вводных словах, конструкциях и обращениях", "цифры", 1),
      T(19, "СПП", "Знаки препинания в сложноподчинённом предложении", "цифры", 1),
      T(20, "Разные виды связи", "Знаки препинания в сложном предложении с разными видами связи", "цифры", 1),
      T(21, "Пунктуационный анализ", "Найти предложения, в которых знак препинания ставится по одному правилу", "цифры", 1),
      T(22, "Средства выразительности", "Соответствие: тропы, лексические и синтаксические средства, приёмы (5 позиций, цифры не повторяются)", "цифры (по порядку)", 2),
      T(23, "Содержание текста", "Какие высказывания соответствуют (не соответствуют) содержанию текста", "цифры", 1),
      T(24, "Типы речи", "Функционально-смысловые типы речи: повествование, описание, рассуждение", "цифры", 1),
      T(25, "Лексика текста", "Найти в тексте синонимы, антонимы, фразеологизмы, слова по значению", "слово", 1),
      T(26, "Связь предложений", "Найти предложение, связанное с предыдущим указанным способом", "цифры", 1),
      T(27, "Сочинение", "Сочинение по прочитанному тексту: проблема, комментарий, позиция автора, своё отношение", "развёрнутый ответ", 22, "essay"),
    ],
    roge: [
      T(1, "Сжатое изложение", "Прослушать текст и написать сжатое изложение (не меньше 70 слов), сохранив микротемы", "развёрнутый ответ", 7, "essay"),
      T(2, "Грамматическая основа", "Синтаксический анализ: верные характеристики грамматических основ", "цифры", 1),
      T(3, "Синтаксический анализ", "Характеристики предложений: виды, второстепенные члены, сложные предложения", "цифры", 1),
      T(4, "Пунктуационные правила", "Соответствие между пунктуационными правилами и предложениями", "цифры (по порядку)", 1),
      T(5, "Знаки препинания", "Расставить знаки препинания: запятые, двоеточие, тире, кавычки", "цифры", 1),
      T(6, "Орфографический анализ", "Верные объяснения написания выделенных слов", "цифры", 1),
      T(7, "Пропущенные буквы", "Правописание слов с пропущенными буквами в тексте", "цифры", 1),
      T(8, "Форма слова", "Грамматические нормы: исправить форму слова в предложении", "слово", 1),
      T(9, "Нормы языка", "Соблюдение норм современного русского литературного языка", "цифры", 1),
      T(10, "Содержание текста", "Анализ содержания текста: какие высказывания соответствуют тексту", "цифры", 1),
      T(11, "Средства выразительности", "Анализ изобразительно-выразительных средств языка", "цифры", 1),
      T(12, "Лексический анализ", "Значение слова или фразеологизма, синонимы, стилистическая окраска", "слово", 1),
      T(13, "Сочинение-рассуждение", "Один вариант из трёх: 13.1 (лингвистическая тема), 13.2 (смысл фрагмента), 13.3 (понятие)", "развёрнутый ответ", 9, "essay"),
    ],
  };
  W.RUS_NUMS = NUMS;
  const EX = { rege: { name: "ЕГЭ по русскому языку", short: "ЕГЭ", cnt: 27, max: 50, time: "3 ч 30 мин", grade: "11 класс", note: "№1–26 — краткий ответ, №27 — сочинение" }, roge: { name: "ОГЭ по русскому языку", short: "ОГЭ", cnt: 13, max: 37, time: "3 ч 55 мин", grade: "9 класс", note: "№1 — изложение, №2–12 — краткий ответ, №13 — сочинение; +10 баллов за грамотность" } };
  const byN = (e, n) => NUMS[e].find((x) => x.n === +n);
  const svg = (p, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ARR = '<path d="M5 12h14M13 6l6 6-6 6"/>', PEN = '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M13.5 6.5l3 3"/>';
  const LET = ["ё", "ъ", "й", "—", "«»", "Ж", "Щ", "ь", "…", "Ф"];
  const letters = () => `<div class="rs-let" aria-hidden="true">${LET.map((x, i) => `<i style="--x:${(i * 41 + 9) % 94}%;--y:${(i * 57 + 13) % 84}%;--d:${11 + (i % 5) * 2.5}s">${x}</i>`).join("")}</div>`;
  const first = (() => { let t0 = 0; return () => { const t = Date.now(); if (!t0) t0 = t; return t - t0 < 2500; }; })();

  // ---------- состояние ----------
  const st = { v: { rege: "ref", roge: "ref" }, n: { rege: 0, roge: 0 }, grade: +ls.get("grade") || 9, draft: "" };
  W.rsView = (e, v) => { st.v[e] = v; st.n[e] = 0; st.page = ""; W.render(); scrollTo(0, 0); };
  W.rsOpen = (e, n) => { st.n[e] = +n; W.render(); scrollTo(0, 0); };
  W.rsBack = (e) => { st.n[e] = 0; W.render(); scrollTo(0, 0); };
  W.rsGrade = (g) => { st.grade = +g; ls.set("grade", g); LS2.open = ""; LS2.q = 0; W.render(); };
  W.rsGoBank = (e, n) => { try { if (W.BK) { W.BK.exam = e; W.BK.n = +n || 0; W.BK.list = null; W.BK.keep = true; W.BK.page = 1; } } catch (x) {} W.navGo("bank"); };
  W.rsGoGen = (e, n) => { try { if (typeof GX !== "undefined") { GX.exam = e; GX.mode = "pr"; GX.nums = [+n]; GX.num = +n; } } catch (x) {} W.navGo("gen"); };
  W.rsGoVar = (e) => { try { if (typeof GX !== "undefined") { GX.exam = e; GX.mode = "var"; GX.nums = [1]; GX.num = 1; } } catch (x) {} W.navGo("gen"); };
  W.rsDraft = (v) => { st.draft = v; const el = document.getElementById("rsWc"); if (el) el.innerHTML = words(v); };
  W.rsSaveDraft = async () => { try { if (typeof kvSet === "function") await kvSet("rus_summary_draft", st.draft); } catch (e) {} typeof flash === "function" && flash("✅ Черновик сохранён"); }; // v129: изложение ОГЭ; сочинения — в essay.js
  const words = (v) => { const n = String(v || "").trim().split(/\s+/).filter(Boolean).length; return `<span>Слов: <b>${n}</b></span><span>${n < 150 ? `до минимума ещё ${150 - n}` : "объём достаточный"}</span>`; };

  // ---------- общие блоки ----------
  const empty = (what, note) => `<div class="rs-empty"><i>✒️</i><div><b>${E(what)}</b>${E(note || "Материал заполняется. Структура уже готова — содержимое появится в ближайших обновлениях.")}</div></div>`;
  function hero(e, opts = {}) {
    const X = EX[e];
    return `<section class="rs-hero">${letters()}<span class="rs-kick">${svg(PEN, 14)} Русский язык · ${X.short} 2027</span>
      <h2>${E(opts.title || X.name)}</h2><p>${E(opts.text || X.note)}</p>
      ${opts.nometa ? "" : `<div class="rs-meta"><span><b>${X.cnt}</b> ${pl(X.cnt, "задание", "задания", "заданий")}</span><span><b>${e === "roge" && (W.__plan || {}).rusOgeYear === 2027 ? 38 : X.max}</b> первичных баллов</span><span><b>${X.time}</b> на работу</span><span><b>${X.grade}</b></span></div>`}
      ${opts.cta ? `<div class="rs-cta">${opts.cta}</div>` : ""}</section>`;
  }
  function tile(e, x, i, counts) {
    const c = counts && counts[x.n]; const es = x.kind === "essay";
    return `<button class="rs-t${es ? " es" : ""}" style="--i:${i}" onclick="rsOpen('${e}',${x.n})"><span class="rs-no">${x.n}</span><span class="rs-pt">${x.pts} ${pl(x.pts, "балл", "балла", "баллов")}</span><b>${E(x.s)}</b><span class="rs-sub">${E(x.t)}</span>
      <span class="rs-ct"><span>${es ? "развёрнутый ответ" : "ответ: " + x.a}</span>${c ? `<span>${c} ${pl(c, "задание", "задания", "заданий")}</span>` : `<span class="soon">задания скоро</span>`}</span></button>`;
  }
  // число заданий по номерам — из банка (BK.meta); если банк ещё не открывали, подгружаем meta сами
  let META = null, metaBusy = false;
  async function loadMeta() { if (META || metaBusy) return; metaBusy = true; try { const r = await fetch("/api/bank/meta", { credentials: "same-origin" }); const j = await r.json(); if (r.ok) { META = j.meta; if (W.BK && !W.BK.meta) { W.BK.meta = j.meta; W.BK.full = j.full; W.BK.freePages = j.freePages; } W.render(); } } catch (e) {} metaBusy = false; }
  const counts = (e) => { try { const M = (W.BK && W.BK.meta && W.BK.meta[e]) || (META && META[e]); if (!M) { setTimeout(loadMeta, 0); return null; } const o = {}; for (const n in M) o[n] = M[n].tasks; return o; } catch (x) { return null; } };
  function grid(e) {
    const L = NUMS[e], C = counts(e);
    if (e === "roge") return `<div class="rs-h">Часть 1 · изложение</div><div class="rs-grid">${L.filter((x) => x.n === 1).map((x, i) => tile(e, x, i, C)).join("")}</div>
      <div class="rs-h">Часть 2 · тест <small>№2–12, по 1 баллу</small></div><div class="rs-grid">${L.filter((x) => x.n >= 2 && x.n <= 12).map((x, i) => tile(e, x, i + 1, C)).join("")}</div>
      <div class="rs-h">Часть 3 · сочинение</div><div class="rs-grid">${L.filter((x) => x.n === 13).map((x, i) => tile(e, x, i + 12, C)).join("")}</div>`;
    const grp = [["Текст и нормы речи", [1, 2, 3, 4, 5, 6, 7, 8]], ["Орфография", [9, 10, 11, 12, 13, 14, 15]], ["Пунктуация", [16, 17, 18, 19, 20, 21]], ["Работа с текстом", [22, 23, 24, 25, 26]], ["Сочинение", [27]]];
    let i = 0; return grp.map(([h, ns]) => `<div class="rs-h">${h} <small>№${ns[0]}${ns.length > 1 ? "–" + ns[ns.length - 1] : ""}</small></div><div class="rs-grid">${ns.map((n) => tile(e, byN(e, n), i++, C)).join("")}</div>`).join("");
  }
  function essayBox(e, x) {
    // v129: сочинение ЕГЭ №27 и ОГЭ №13 — отправка репетитору и проверка по критериям (public/js/essay.js)
    if (((e === "rege" && x.n === 27) || (e === "roge" && x.n === 13)) && typeof W.esForm === "function") return (W.esCrit(e) || "") + W.esForm(e);
    const crit = e === "rege" ? ["К1 — формулировка проблемы", "К2 — комментарий к проблеме (примеры-иллюстрации, пояснения, связь)", "К3 — позиция автора", "К4 — отношение к позиции автора и его обоснование", "К5 — логичность и связность", "К6 — точность и выразительность речи", "К7–К10 — орфография, пунктуация, грамматические и речевые нормы"]
      : x.n === 1 ? ["ИК1 — содержание изложения (все микротемы)", "ИК2 — сжатие исходного текста", "ИК3 — смысловая цельность, связность, последовательность", "ГК1–ГК4, ФК1 — грамотность и фактическая точность (вместе с сочинением)"]
      : ["СК1 — понимание темы: тезис, толкование понятия или смысл фрагмента", "СК2 — аргументы (только из прочитанного текста)", "СК3 — логичность речи (1 балл при не более чем 2 ошибках)", "СК4 — композиционная стройность", "ГК1–ГК4, ФК1 — грамотность и фактическая точность (вместе с изложением)"];
    const min = e === "rege" ? 150 : 70;
    return `<div class="card rs-sec"><h3><i>✎</i>Критерии проверки</h3><ol class="rs-list">${crit.map((c) => `<li>${E(c)}</li>`).join("")}</ol><div class="mut" style="font-size:13px">Баллы по каждому критерию — по демоверсии ФИПИ 2027; таблица с баллами и примерами появится здесь. Работа меньше ${min} слов ${e === "rege" ? "считается невыполненной" : "теряет баллы за грамотность"}.</div></div>
      <div class="card rs-sec rs-essay"><h3><i>📝</i>${x.n === 1 ? "Написать изложение" : "Написать сочинение"}</h3><div class="mut" style="font-size:13px">${STUD() ? "Черновик сохраняется в аккаунте. Сочинение (№13) можно отправить репетитору на проверку — на странице задания 13." : "Ученик пишет здесь черновик. Сочинения №13 ученики отправляют вам на проверку — они приходят во вкладку «ДЗ»."}</div>
      <textarea placeholder="${x.n === 1 ? "Текст изложения…" : "Текст сочинения…"}" oninput="rsDraft(this.value)">${E(st.draft)}</textarea><div class="rs-words" id="rsWc">${words(st.draft)}</div>
      <div class="row" style="margin-top:8px"><button class="pri" onclick="rsSaveDraft()">Сохранить черновик</button></div></div>`;
  }
  // ---------- лёгкая разметка справочника (абзацы, **жирный**, списки «- », таблицы «| a | b |», «## подзаголовок») ----------
  const inl = (t) => E(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/«([^»]+)»/g, "«<i class=\"rs-q\">$1</i>»");
  W.rsMd = function (src) {
    const lines = String(src || "").replace(/\r/g, "").split("\n"); let out = "", i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      if (/^## /.test(l)) { out += `<h4 class="rs-h4">${inl(l.slice(3))}</h4>`; i++; continue; }
      if (/^\|/.test(l)) { const rows = []; while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i].replace(/^\||\|$/g, "").split("|").map((c) => c.trim())); i++; }
        const body = rows.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
        out += `<div class="rs-tw"><table class="rs-tbl">${body.map((r, k) => `<tr>${r.map((c) => (k ? `<td>${inl(c)}</td>` : `<th>${inl(c)}</th>`)).join("")}</tr>`).join("")}</table></div>`; continue; }
      if (/^- /.test(l)) { const items = []; while (i < lines.length && /^- /.test(lines[i])) { items.push(lines[i].slice(2)); i++; } out += `<ul class="rs-ul">${items.map((x) => `<li>${inl(x)}</li>`).join("")}</ul>`; continue; }
      if (/^\d+[.)] /.test(l) && /^\d+[.)] /.test(lines[i + 1] || "")) { const items = []; while (i < lines.length && /^\d+[.)] /.test(lines[i])) { items.push(lines[i].replace(/^\d+[.)] /, "")); i++; } out += `<ol class="rs-list">${items.map((x) => `<li>${inl(x)}</li>`).join("")}</ol>`; continue; }
      const para = []; while (i < lines.length && lines[i].trim() && !(para.length && /^(## |\||- |\d+[.)] )/.test(lines[i]))) { para.push(lines[i]); i++; } out += `<p>${inl(para.join(" "))}</p>`;
    }
    return out;
  };
  const TH = (e, n) => { try { return W.RUS_TH && W.RUS_TH[e] && W.RUS_TH[e][String(n)]; } catch (x) { return null; } };
  const decksFor = (e, n) => { try { const tag = (e === "roge" ? "ОГЭ №" : "ЕГЭ №") + n; return decks().filter((d) => String(d.num || "").split(/\s*[,;\/]\s*/).includes(tag)); } catch (x) { return []; } };
  function numPage(e) {
    const x = byN(e, st.n[e]); if (!x) { st.n[e] = 0; return ""; }
    const L = NUMS[e], i = L.indexOf(x), prev = L[i - 1], next = L[i + 1], C = counts(e), c = C && C[x.n];
    const head = `<div class="card rs-num"><div class="rs-top"><button onclick="rsBack('${e}')">← Все задания</button><span class="sp"></span>${prev ? `<button onclick="rsOpen('${e}',${prev.n})">‹ №${prev.n}</button>` : ""}${next ? `<button onclick="rsOpen('${e}',${next.n})">№${next.n} ›</button>` : ""}</div>
      <div class="rs-tt"><span class="rs-no">${x.n}</span><div><h2>${E(EX[e].short)} · ${E(x.s)}</h2><div class="mut" style="margin-top:4px">${E(x.t)}</div><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><span class="rs-chip">${x.pts} ${pl(x.pts, "балл", "балла", "баллов")}</span><span class="rs-chip">${x.kind === "essay" ? "развёрнутый ответ" : "ответ: " + x.a}</span>${x.a === "цифры" ? `<span class="rs-chip">порядок цифр не важен</span>` : x.a === "цифры (по порядку)" ? `<span class="rs-chip">порядок цифр важен</span>` : ""}</div></div></div></div>`;
    if (x.kind === "essay") { const th = TH(e, x.n); return head + `<div class="card rs-sec"><h3><i>📖</i>Как строить работу</h3>${th && th.rule ? `<div class="rs-th">${W.rsMd(th.rule)}</div>` : empty("Структура, шаблоны и разбор образцов", "Пошаговый план, речевые клише и примеры работ с баллами появятся здесь.")}</div>${th && th.algo && th.algo.length ? `<div class="card rs-sec"><h3><i>🧭</i>План работы</h3><ol class="rs-list">${th.algo.map((t) => `<li>${inl(t)}</li>`).join("")}</ol></div>` : ""}${th && th.traps && th.traps.length ? `<div class="card rs-sec"><h3><i>⚠️</i>За что снимают баллы</h3><ul class="rs-ul">${th.traps.map((t) => `<li>${inl(t)}</li>`).join("")}</ul></div>` : ""}${th && th.memo && th.memo.length ? `<div class="card rs-sec"><h3><i>✅</i>Чек-лист самопроверки</h3><ul class="rs-ul">${th.memo.map((t) => `<li>${inl(t)}</li>`).join("")}</ul></div>` : ""}` + essayBox(e, x); }
    const th = TH(e, x.n), D = decksFor(e, x.n);
    const sec = (ic, h, body, note) => `<div class="card rs-sec"><h3><i>${ic}</i>${h}</h3>${body || empty(h + " к №" + x.n, note)}</div>`;
    const list = (arr, cls) => (arr && arr.length ? `<${cls === "ol" ? "ol" : "ul"} class="${cls === "ol" ? "rs-list" : "rs-ul"}">${arr.map((t) => `<li>${inl(t)}</li>`).join("")}</${cls === "ol" ? "ol" : "ul"}>` : "");
    const cardsBody = D.length ? `<div class="rs-decks">${D.map((d, i) => `<button class="rs-deck" style="--i:${i}" onclick="rsDeck('${d.id}')"><span class="rs-em">${E(d.em || "Аа")}</span><b>${E(d.title)}</b><span class="rs-sub">${E(d.sub || "")}</span><span class="rs-ct"><span>${d.cards.length} ${pl(d.cards.length, "карточка", "карточки", "карточек")}</span></span></button>`).join("")}</div>` : "";
    return head + sec("📖", "Правило", th && th.rule ? `<div class="rs-th">${W.rsMd(th.rule)}</div>` : "", "Теория к заданию простыми словами, таблицы и списки для запоминания.")
      + sec("🧭", "Алгоритм", th && list(th.algo, "ol"), "Как решать это задание по шагам — на что смотреть в первую очередь.")
      + sec("⚠️", "Ловушки", th && list(th.traps), "Типичные ошибки и слова-исключения, на которых теряют балл.")
      + (th && th.memo && th.memo.length ? sec("🧠", "Запомнить", list(th.memo)) : "")
      + sec("🗂", "Карточки", cardsBody, "Слова и правила этого номера для повторения во вкладке «Карточки».") +
      `<div class="card rs-sec"><h3><i>∎</i>Задания</h3>${c ? `<div class="mut">В банке ${c} ${pl(c, "задание", "задания", "заданий")} этого номера.</div>` : empty("Задания №" + x.n, "Банк по этому номеру наполняется: задания с ответами и пояснениями, тренажёр «Прорешай сам».")}
        <div class="row" style="margin-top:6px"><button class="pri" onclick="rsGoBank('${e}',${x.n})">Открыть в банке заданий</button><button onclick="rsGoGen('${e}',${x.n})">Тренажёр по номеру</button>${typeof W.favStar === "function" ? "" : ""}</div></div>`;
  }
  function variants(e) {
    return `<div class="card"><b>Тренировочные варианты ${E(EX[e].short)} по русскому</b><div class="mut" style="margin:6px 0">Здесь будут ссылки на варианты с ответами и генератор полных вариантов по структуре КИМ. ${STUD() ? "Отмечайте решённые варианты и баллы — прогресс сохранится в аккаунте." : "Выберите ученика, чтобы отмечать выданные варианты и баллы."}</div>
      <div class="rs-empty"><i>🧩</i><div><b>Полный вариант из банка</b>Генератор собирает вариант по структуре КИМ: по одному заданию на каждый номер, с ответами и разборами; можно распечатать или выдать ученику как ДЗ.</div></div><div class="row" style="margin-top:10px"><button class="pri" onclick="rsGoVar('${e}')">Собрать полный вариант</button><button onclick="rsGoGen('${e}',1)">Тренажёр по номерам</button></div></div>`;
  }
  // ---------- справочные материалы: словники, исключения, шпаргалки, планы (RUS_EXTRA) ----------
  const ICX = { stress: "а́", paronyms: "п≠п", exceptions: "!", dict: "сл", cheat_ege: "⚡", cheat_oge: "⚡", plan_ege: "📅", plan_oge: "📅", essay_bank: "✎", mistakes: "⚠" };
  const pages = (e) => (((W.RUS_EXTRA && W.RUS_EXTRA.pages) || []).filter((p) => !p.exam || p.exam === "both" || p.exam === e));
  W.rsPage = (id) => { st.page = id; st.q = ""; W.render(); scrollTo(0, 0); };
  W.rsPageBack = () => { st.page = ""; W.render(); scrollTo(0, 0); };
  W.rsPageQ = (v) => { st.q = v; const q = v.trim().toLowerCase().replace(/ё/g, "е"); document.querySelectorAll("#rsPage tr").forEach((tr) => { if (tr.querySelector("th")) return; tr.hidden = !!q && !tr.textContent.toLowerCase().replace(/ё/g, "е").includes(q); }); document.querySelectorAll("#rsPage li").forEach((li) => { li.hidden = !!q && !li.textContent.toLowerCase().replace(/ё/g, "е").includes(q); }); };
  function materials(e) {
    const P = pages(e);
    if (st.page) { const pg = P.find((p) => p.id === st.page) || pages("rege").find((p) => p.id === st.page); if (!pg) { st.page = ""; return materials(e); }
      return `<div class="card rs-num"><div class="rs-top"><button onclick="rsPageBack()">← Все материалы</button><span class="sp"></span><span class="rs-chip">${E(ICX[pg.id] || "§")} ${E(pg.title)}</span></div>
        <div class="rs-tt" style="margin-top:6px"><div><h2>${E(pg.title)}</h2>${pg.sub ? `<div class="mut" style="margin-top:4px">${E(pg.sub)}</div>` : ""}</div></div>
        <div class="row" style="margin-top:10px"><input type="search" placeholder="Поиск по странице: слово, корень, правило…" value="${E(st.q || "")}" oninput="rsPageQ(this.value)" aria-label="Поиск по странице" style="flex:1"></div></div>
        <div class="card rs-th" id="rsPage">${W.rsMd(pg.body)}</div>`; }
    if (!P.length) return empty("Справочные материалы", "Словники ФИПИ, все исключения, шпаргалки, планы подготовки и банк проблем для сочинения появятся здесь.");
    return `<div class="rs-cards">${P.map((p, i) => `<button class="rs-c" style="--i:${i};--g:linear-gradient(135deg,#7A1F2B,#B08A4A)" onclick="rsPage('${p.id}')"><span class="rs-ic">${E(ICX[p.id] || "§")}</span><b>${E(p.title)}</b><span class="rs-s">${E(p.sub || "")}</span><span class="rs-go">${svg(ARR, 16)}</span></button>`).join("")}</div>`;
  }
  function refPage(e) {
    const v = st.v[e], seg = `<div class="seg" role="tablist" style="margin-bottom:12px"><button role="tab" class="${v === "ref" ? "on" : ""}" onclick="rsView('${e}','ref')">Справочник по заданиям</button><button role="tab" class="${v === "mat" ? "on" : ""}" onclick="rsView('${e}','mat')">Словники и шпаргалки</button><button role="tab" class="${v === "var" ? "on" : ""}" onclick="rsView('${e}','var')">Тренировочные варианты</button><button role="tab" class="${v === "es" ? "on" : ""}" onclick="rsView('${e}','es')">${e === "roge" ? "Изложение и сочинение" : "Сочинение"}</button>${e === "roge" ? `<button role="tab" class="${v === "is" ? "on" : ""}" onclick="rsView('roge','is')">Собеседование</button>` : ""}</div>`; // v146: итоговое собеседование (interview.js)
    if (st.n[e]) return `<div class="rs">${numPage(e)}</div>`;
    if (v === "mat" && st.page) return `<div class="rs">${materials(e)}</div>`;
    if (v === "is" && e === "roge") return `<div class="rs">${seg}${typeof W.isPage === "function" ? W.isPage() : ""}</div>`;
    const body = v === "mat" ? materials(e) : v === "var" ? variants(e) : v === "es" ? (e === "roge" ? `<div class="rs">${(() => { st.n[e] = 1; const h = numPage(e); st.n[e] = 0; return h; })()}</div>` : `<div class="rs">${(() => { st.n[e] = 27; const h = numPage(e); st.n[e] = 0; return h; })()}</div>`) : grid(e);
    return `<div class="rs">${hero(e, { cta: `<button class="b1" onclick="rsGoBank('${e}',0)">Банк заданий ${svg(ARR, 16)}</button><button class="b2" onclick="rsGoVar('${e}')">Собрать вариант</button><button class="b2" onclick="navGo('ai')">${svg(PEN, 14)} Разбор с ИИ</button>` })}${seg}${body}</div>`;
  }

  // ---------- главная ученика ----------
  const G = ["linear-gradient(135deg,#4A1520,#9C3B3F)", "linear-gradient(135deg,#7A1F2B,#C9A46A)", "linear-gradient(135deg,#B08A4A,#D9B676)", "linear-gradient(135deg,#9C3B3F,#B08A4A)", "linear-gradient(135deg,#2E8B6A,#7FD6B0)", "linear-gradient(135deg,#C9A46A,#D9B676)"];
  const CARDS = [
    ["hw", "Домашние задания", "Задания от репетитора: тест по номерам, сочинение на проверку, разбор ошибок", G[4], "ДЗ"],
    ["chat", "Сообщения", "Личная переписка с репетитором: вопросы по правилам и сочинениям", G[0], "✉"],
    ["board", "Доска", "Общая доска с репетитором: разбор предложений, схемы, задания из банка", G[2], "▭"],
    ["mock", "Пробный ЕГЭ и ОГЭ", "Как на экзамене: ЕГЭ — 27 заданий и сочинение, ОГЭ — изложение, тест и сочинение; бланки, таймер и баллы", G[1], "⏱"],
    ["ege", "Справочник ЕГЭ", "Все 27 заданий: правила, алгоритмы и ловушки, задания по номерам", G[3], "ЕГЭ"],
    ["is", "Итоговое собеседование", "9 класс: чтение вслух, беседа по тексту и монолог — с таймерами и записью голоса", G[4], "🎙"],
    ["oge", "Справочник ОГЭ", "13 заданий: изложение, тест и сочинение 13.1–13.3 с критериями", G[0], "ОГЭ"],
    ["mat", "Уроки 1–11 класса", "Правила простыми словами, разборы и упражнения по каждой теме", G[5], "§"],
    ["bank", "Банк заданий", "Задания по номерам ЕГЭ и ОГЭ с ответами и пояснениями", G[1], "∎"],
    ["ai", "Разбор с ИИ", "Вставь задание — ИИ назовёт правило, разберёт варианты и объяснит ответ", G[3], "✦"],
    ["gen", "Генератор вариантов", "Тренажёр по номерам и полный вариант по структуре КИМ", G[0], "⚙"],
    ["cards", "Карточки", "Ударения, паронимы, словарные слова и правила — повторяй за 5 минут", G[2], "а́"],
    ["fav", "Избранное", "Правила, задания и уроки со звёздочкой — повторять перед экзаменом", G[5], "★"],
    ["rsmat", "Словники и шпаргалки", "Орфоэпический словник, паронимы, все исключения, шпаргалки перед экзаменом, планы подготовки", G[3], "§"],
  ];
  W.rsGoMat = () => { st.v.rege = "mat"; st.page = ""; W.navGo("ege"); };
  const SOON = new Set(["mat"]);
  function home() {
    const P = W.__plan || {}, n0 = String(P.email || "").split("@")[0].split(/[._\-+\d]/)[0], name = P.firstName || (n0.length >= 2 && n0.length <= 16 ? n0[0].toUpperCase() + n0.slice(1) : "");
    const hero = `<section class="rs-hero">${letters()}<span class="rs-kick">${svg(PEN, 14)} Русский язык · ОГЭ и ЕГЭ 2027</span>
      <h2>Привет${name ? ", " + E(name) : ""}! <em>Пишем</em> грамотно</h2><p>Орфография, пунктуация, ударения и сочинение — по номерам экзамена. Открой раздел и тренируйся в своём темпе.</p>
      <div class="rs-cta"><button class="b1" onclick="navGo('ege')">Справочник ЕГЭ ${svg(ARR, 16)}</button><button class="b2" onclick="navGo('oge')">Справочник ОГЭ</button><button class="b2" onclick="navGo('ai')">${svg(PEN, 14)} Разбор с ИИ</button><button class="b2" onclick="navGo('gen')">Тренажёр</button></div></section>`;
    const cards = `<div class="rs-cards">${CARDS.map(([k, t, s, g, ic], i) => `<button class="rs-c" style="--i:${i};--g:${g}" onclick="${k === "rsmat" ? "rsGoMat()" : k === "is" ? "isGo()" : `navGo('${k}')`}"><span class="rs-ic">${ic}</span><b>${t}</b><span class="rs-s">${s}</span><span class="rs-go">${svg(ARR, 16)}</span>${SOON.has(k) ? `<span class="rs-soon">наполняется</span>` : ""}</button>`).join("")}</div>`;
    const ex = ls.get("ex") === "roge" ? "roge" : "rege", X = NUMS[ex];
    const day = `<div class="card" style="--i:12"><div class="sh-dh"><div><b>Задание дня</b><div class="mut">${E(EX[ex].short)} · одно задание в день с проверкой</div></div><div class="sh-sw" role="group" aria-label="Экзамен"><button class="${ex === "rege" ? "on" : ""}" onclick="rsEx('rege')">ЕГЭ</button><button class="${ex === "roge" ? "on" : ""}" onclick="rsEx('roge')">ОГЭ</button></div></div>${dailyHTML(ex)}<div class="sh-df"><button onclick="rsDailyNext()">🔄 Другое задание</button><button onclick="rsGoRef('${ex}',${DL.task ? DL.task.n : 1})">Открыть правило</button></div></div>`;
    const nums = `<div class="card" style="--i:13"><b>${E(EX[ex].short)} по номерам</b><div class="mut" style="font-size:12.5px;margin-top:2px">${X.length} заданий · ${EX[ex].max} первичных баллов · ${EX[ex].time}</div>
      <div class="rs-grid" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr));margin-top:10px">${X.map((x) => `<button class="rs-t${x.kind === "essay" ? " es" : ""}" style="padding:10px 10px 8px;gap:4px;animation:none" onclick="rsGoRef('${ex}',${x.n})"><span class="rs-no" style="min-width:28px;height:22px;font-size:12px">${x.n}</span><b style="font-size:12px">${E(x.s)}</b></button>`).join("")}</div></div>`;
    const goal = typeof W.stHomeHTML === "function" ? W.stHomeHTML() : typeof W.__sgPh === "function" ? W.__sgPh() : ""; // цель и отсчёт до экзамена — общие с математикой
    const fc = typeof W.fcHomeHTML === "function" ? W.fcHomeHTML("rus") : ""; // v135: «Прогноз балла»
    const rv = typeof W.rvHomeHTML === "function" ? W.rvHomeHTML("rus") : ""; // v146: «Повторить ошибки»
    const tdy = typeof W.tdHomeHTML === "function" ? W.tdHomeHTML("rus") : ""; // v152: «Сегодня» — открытые ДЗ
    return `<div class="sh rs${first() ? " sh-first" : ""}">${hero}${typeof W.plHomeHTML === "function" ? W.plHomeHTML("rus") : ""}${tdy}${rv}${goal}${typeof W.pgHomeHTML === "function" ? W.pgHomeHTML("rus") : ""}${fc}${cards}<div class="rs-row">${day}${nums}</div></div>`;
  }
  // «Задание дня»: номер и задание выбираются по дате из банка; проверка ответа — помощником (/api/help/check через helpCard)
  const DAY = Math.floor((Date.now() + 3 * 3600e3) / 864e5);
  const DL = { ex: "", task: null, loading: false, err: "" };
  async function loadDaily(ex) {
    if (DL.loading || (DL.ex === ex && (DL.task || DL.err))) return; DL.loading = true; DL.ex = ex; DL.task = null; DL.err = "";
    try {
      const g = async (u) => { const r = await fetch(u, { credentials: "same-origin" }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Ошибка " + r.status); return j; };
      const M = (await g("/api/bank/meta")).meta[ex] || {}, ns = Object.keys(M).map(Number).filter((n) => M[n].count > 0 && !(NUMS[ex].find((x) => x.n === n) || {}).kind?.startsWith("essay")).sort((a, b) => a - b);
      if (!ns.length) { DL.err = "empty"; return; }
      const n = ns[(DAY + (st.off || 0)) % ns.length], L = await g(`/api/bank/list?exam=${ex}&n=${n}&per=1&page=${((DAY * 7 + (st.off || 0) * 3) % Math.max(1, Math.min(M[n].count, 40))) + 1}`);
      DL.task = L.items && L.items[0] ? { ...L.items[0], n } : null; if (!DL.task) DL.err = "empty";
    } catch (e) { DL.err = e.message || "err"; } finally { DL.loading = false; W.render(); }
  }
  W.rsDailyNext = () => { st.off = (st.off || 0) + 1; DL.task = null; DL.err = ""; DL.ex = ""; W.render(); };
  function dailyHTML(ex) {
    if (DL.ex !== ex || (!DL.task && !DL.err && !DL.loading)) setTimeout(() => loadDaily(ex), 0);
    if (DL.loading || (!DL.task && !DL.err)) return `<div class="mut">Подбираю задание…</div>`;
    if (!DL.task) return empty("Задание дня", "Появится, когда в банке будут задания по этому экзамену.");
    const t = DL.task;
    return `<div class="sh-q"><div class="mut" style="font-size:12.5px;margin-bottom:6px">${E(EX[ex].short)} · №${t.n} · ${E((byN(ex, t.n) || {}).s || "")} · <span class="bk-id">${E(t.id)}</span></div><div class="sh-qt rs-text">${E(t.text).replace(/\n/g, "<br>")}</div>${typeof W.helpCard === "function" ? W.helpCard(t.id, 0) : ""}<details class="gxd" style="margin-top:8px"><summary>Ответ и пояснение</summary><div class="gxa">${E(t.answer)}</div>${t.solution ? `<div class="gxs">${W.rsMd(t.solution)}</div>` : ""}</details></div>`;
  }
  W.rsEx = (e) => { ls.set("ex", e); DL.ex = ""; DL.task = null; DL.err = ""; W.render(); };
  W.rsGoRef = (e, n) => { st.n[e] = +n; st.v[e] = "ref"; W.navGo(e === "roge" ? "oge" : "ege"); };

  // ---------- материалы 1–11 ----------
  const GRADES = { 1: "Буквы и звуки, слог, ударение, первые правила", 2: "Безударные гласные, парные согласные, части речи", 3: "Состав слова, орфограммы корня, предложение", 4: "Падежи, спряжение, однородные члены", 5: "Фонетика, лексика, морфемика, орфография", 6: "Словообразование, имя существительное, прилагательное, числительное, местоимение", 7: "Причастие, деепричастие, наречие, служебные части речи", 8: "Простое предложение: главные и второстепенные члены, осложнение", 9: "Сложное предложение: ССП, СПП, БСП; подготовка к ОГЭ", 10: "Орфография и орфоэпия, лексика, культура речи", 11: "Пунктуация, стилистика, текст; подготовка к ЕГЭ" };
  // уроки грузятся отдельным файлом (/js/rus/lessons.js, собирается scripts/build_rus.mjs) — только когда открыли «Материалы»
  let lesLoading = false;
  function loadLessons() { if (W.RUS_LES || lesLoading) return; lesLoading = true; const sc = document.createElement("script"); sc.src = "/js/rus/lessons.js"; sc.onload = () => { lesLoading = false; W.render(); try { if (W.BD && W.BD.panel === "mat") W.bdMatG(W.BD.mat.g); } catch (e) {} }; sc.onerror = () => { lesLoading = false; W.RUS_LES = { grades: {} }; W.render(); }; document.head.appendChild(sc); }
  const gradeData = (g) => (W.RUS_LES && W.RUS_LES.grades && W.RUS_LES.grades[g]) || null;
  // уроки класса + контрольная в конце каждой четверти (по 2 задания из каждого урока четверти)
  function lessonsOf(g) {
    const G = gradeData(g); if (!G) return [];
    const out = []; let q0 = 0;
    const push = (q) => { const L = G.lessons.filter((x) => x.q === q); if (!L.length) return; out.push({ t: `Контрольная работа за ${q} четверть`, q, c: true, i: "c" + q, th: "Проверка всех тем четверти: по два задания на каждую тему. Время — 40 минут. Ответы видны репетитору; ученик сверяет себя после работы.", tasks: L.flatMap((x) => x.tasks.slice(0, 2).map((t) => [t[0], t[1], t[2], x.t])) }); };
    G.lessons.forEach((l, k) => { if (q0 && l.q !== q0) push(q0); q0 = l.q; out.push({ ...l, i: String(k + 1) }); }); if (q0) push(q0);
    return out;
  }
  // адаптер для доски (board.js): тот же интерфейс, что у MAT2 — уроки русского с адресами «r1», «rc1»
  W.RUSM = {
    get CUR() { if (!W.RUS_LES) { loadLessons(); return {}; } const o = {}; for (const g in W.RUS_LES.grades) o[g] = W.RUS_LES.grades[g].lessons; return o; },
    get INFO() { const o = {}; if (W.RUS_LES) for (const g in W.RUS_LES.grades) o[g] = W.RUS_LES.grades[g].info; return o; },
    lessons: (g) => lessonsOf(g).map((l) => ({ ...l, i: "r" + l.i, md: true, n: l.c ? l.tasks.length : 6, parts: [] })),
    tasks: (les, seed, n) => { const r = seeded(seed), idx = les.tasks.map((_, k) => k); if (les.c) return les.tasks.map((t) => [t[0], t[1], t[2]]); for (let k = idx.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [idx[k], idx[j]] = [idx[j], idx[k]]; } return idx.slice(0, n || 6).map((k) => [les.tasks[k][0], les.tasks[k][1], les.tasks[k][2]]); },
    LIB: { rng: (seed) => { const r = seeded(seed); return { s: (arr) => { const x = arr.slice(); for (let k = x.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [x[k], x[j]] = [x[j], x[k]]; } return x; } }; } },
    figOf: () => "",
  };
  const DAYN = Math.floor((Date.now() + 3 * 3600e3) / 864e5);
  const seeded = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pickTasks = (l, set, n = 6) => { const r = seeded(DAYN * 31 + set * 977 + l.t.length * 13), idx = l.tasks.map((_, k) => k); for (let k = idx.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [idx[k], idx[j]] = [idx[j], idx[k]]; } return idx.slice(0, Math.min(n, idx.length)).map((k) => l.tasks[k]); };
  const LS2 = { open: "", set: 0, q: 0, ans: {} };
  const normA = (x) => String(x || "").toLowerCase().replace(/ё/g, "е").replace(/[\s.!?«»"'()]/g, "").replace(/[,;]+/g, ",");
  const okA = (mine, right) => { const a = normA(mine), b = normA(right); if (!a || !b) return false; if (a === b) return true; if (/^[\d,]+$/.test(a) && /^[\d,]+$/.test(b)) return a.replace(/,/g, "").split("").sort().join("") === b.replace(/,/g, "").split("").sort().join(""); const A = a.split(","), B = b.split(","); return A.length === B.length && A.slice().sort().join() === B.slice().sort().join(); };
  W.rsLesOpen = (i) => { LS2.open = String(i); LS2.set = 0; LS2.ans = {}; W.render(); scrollTo(0, 0); };
  W.rsLesBack = () => { LS2.open = ""; W.render(); };
  W.rsLesQ = (q) => { LS2.q = +q; W.render(); };
  W.rsLesMore = () => { LS2.set++; LS2.ans = {}; W.render(); };
  W.rsLesCheck = (k, right) => { const el = document.getElementById("rsA" + k); if (!el) return; const ok = okA(el.value, decodeURIComponent(right)); LS2.ans[k] = { v: el.value, ok }; const m = document.getElementById("rsM" + k); if (m) { m.className = "rs-mk " + (ok ? "ok" : "bad"); m.textContent = ok ? "✓ верно" : "✗ пока нет — загляни в ответ"; if (ok && W.fxWin) W.fxWin(m); else if (!ok && W.fxNo) W.fxNo(el); } };
  const hasTopic = (g, i) => { try { return S.topics.some((t) => t.src === "R" + g + "-" + i); } catch (e) { return false; } };
  W.rsLesAdd = (g, i) => { const l = lessonsOf(g).find((x) => x.i === String(i)); if (!l || hasTopic(g, i)) return; S.topics.push({ id: uid(), title: "Русский: " + l.t, g, src: "R" + g + "-" + i }); upd(); flash("✅ Тема добавлена в программу"); W.render(); };
  W.rsLesAll = (g) => { let n = 0; lessonsOf(g).forEach((l) => { if (!l.c && !hasTopic(g, l.i)) { S.topics.push({ id: uid(), title: "Русский: " + l.t, g, src: "R" + g + "-" + l.i }); n++; } }); upd(); flash(n ? `✅ Добавлено тем: ${n}` : "Все темы уже в программе"); W.render(); };
  function lessonPage(g, l, L) {
    const k = L.indexOf(l), prev = L[k - 1], next = L[k + 1], tutor = !STUD();
    const T = l.c ? l.tasks : pickTasks(l, LS2.set);
    const task = (t, n) => { const id = n, a = LS2.ans[id]; return `<div class="rs-lt"><div class="rs-ltq"><span class="rs-no" style="min-width:26px;height:22px;font-size:12px">${n + 1}</span><div class="rs-text">${inl(t[0]).replace(/\n/g, "<br>")}${l.c && t[3] ? `<div class="mut" style="font-size:12px;margin-top:2px">${E(t[3])}</div>` : ""}</div></div>
      <div class="rs-lta"><input id="rsA${id}" placeholder="Твой ответ" value="${E(a ? a.v : "")}" onkeydown="if(event.key==='Enter')rsLesCheck(${id},'${encodeURIComponent(t[1])}')"><button onclick="rsLesCheck(${id},'${encodeURIComponent(t[1])}')">Проверить</button><span class="rs-mk${a ? (a.ok ? " ok" : " bad") : ""}" id="rsM${id}">${a ? (a.ok ? "✓ верно" : "✗ пока нет — загляни в ответ") : ""}</span></div>
      <details class="gxd"${tutor && LS2.showAll ? " open" : ""}><summary>Ответ</summary><div class="gxa">${inl(t[1])}</div>${t[2] ? `<div class="gxs">${inl(t[2])}</div>` : ""}</details></div>`; };
    return `<div class="rs"><div class="card rs-num"><div class="rs-top"><button onclick="rsLesBack()">← Все уроки ${g} класса</button><span class="sp"></span>${prev ? `<button onclick="rsLesOpen('${prev.i}')">‹ Назад</button>` : ""}${next ? `<button onclick="rsLesOpen('${next.i}')">Дальше ›</button>` : ""}</div>
      <div class="rs-tt" style="margin-top:6px"><span class="rs-no">${l.c ? "К" : k + 1 - L.slice(0, k).filter((x) => x.c).length}</span><div><h2>${E(l.t)}</h2><div class="mut" style="margin-top:4px">${g} класс · ${l.q} четверть${l.c ? " · контрольная" : ""}</div>
      ${tutor && !l.c ? `<div class="row" style="margin-top:8px"><button ${hasTopic(g, l.i) ? "disabled" : ""} onclick="rsLesAdd(${g},'${l.i}')">${hasTopic(g, l.i) ? "✓ в программе" : "+ в программу"}</button></div>` : ""}</div></div></div>
      ${tutor && l.tip ? `<div class="card rs-sec rs-tip"><h3><i>🧑‍🏫</i>Методичка для репетитора</h3><ul class="rs-ul">${String(l.tip).split("\n").filter((x) => x.trim()).map((x) => `<li>${inl(x.replace(/^[-–•]\s*/, ""))}</li>`).join("")}</ul></div>` : ""}
      <div class="card rs-sec"><h3><i>📖</i>${l.c ? "О работе" : "Теория"}</h3><div class="rs-th">${W.rsMd(l.th)}</div></div>
      ${l.ex && l.ex.length ? `<div class="card rs-sec"><h3><i>🔎</i>Разбираем вместе</h3>${l.ex.map((x, n) => `<div class="rs-ex"><b>Пример ${n + 1}.</b> <span class="rs-text">${inl(x[0]).replace(/\n/g, "<br>")}</span><div class="rs-exs">${W.rsMd(x[1])}</div></div>`).join("")}</div>` : ""}
      <div class="card rs-sec"><h3><i>✍️</i>${l.c ? "Задания контрольной" : "Задания"}</h3>${l.c ? "" : `<div class="mut" style="font-size:12.5px">Каждый день — новый набор из ${Math.min(6, l.tasks.length)} заданий из ${l.tasks.length}. Ответ вводи без пробелов лишних; регистр и «ё» не важны.</div>`}
        ${T.map(task).join("")}${l.c ? "" : `<div class="row" style="margin-top:8px"><button onclick="rsLesMore()">🔄 Другие задания</button></div>`}</div></div>`;
  }
  function mat() {
    const g = st.grade; loadLessons();
    const head = `${hero("rege", { title: "Русский язык · 1–11 классы", text: "Уроки по федеральной программе каждого класса: правило простыми словами, разбор примеров, задания с проверкой, контрольные по четвертям. Для репетитора — методичка к каждому уроку.", nometa: true })}
      <div class="rs-grade">${Object.keys(GRADES).map((k) => { const G = gradeData(k); return `<button class="${+k === g ? "on" : ""}" onclick="rsGrade(${k})"><b>${k} класс</b><span>${G ? G.lessons.length + " " + pl(G.lessons.length, "урок", "урока", "уроков") : E(GRADES[k])}</span></button>`; }).join("")}</div>`;
    if (!W.RUS_LES) return `<div class="rs">${head}<div class="card fx-sk" role="status"><span>Загружаю уроки…</span><i></i><i></i><i></i><i></i></div></div>`;
    const L = lessonsOf(g), G = gradeData(g);
    if (!G || !L.length) return `<div class="rs">${head}<div class="card"><b>${g} класс</b><div class="mut" style="margin:4px 0 10px">${E(GRADES[g])}</div>${empty("Уроки " + g + " класса", "Уроки этого класса наполняются.")}</div></div>`;
    if (LS2.open) { const l = L.find((x) => x.i === LS2.open); if (l) return lessonPage(g, l, L); LS2.open = ""; }
    const qs = [...new Set(L.map((x) => x.q))], tutor = !STUD(); let no = 0;
    const rows = L.filter((l) => !LS2.q || l.q === LS2.q).map((l) => { if (!l.c) no = L.slice(0, L.indexOf(l) + 1).filter((x) => !x.c).length;
      return `<button class="rs-lr${l.c ? " c" : ""}" onclick="rsLesOpen('${l.i}')"><span class="rs-no">${l.c ? "К" : no}</span><span class="rs-lrt"><b>${E(l.t)}</b><small>${l.q} четверть${l.c ? " · контрольная · " + l.tasks.length + " заданий" : " · теория, " + (l.ex || []).length + " разбора, " + l.tasks.length + " заданий"}</small></span>${tutor && !l.c && hasTopic(g, l.i) ? `<span class="rs-chip">в программе</span>` : ""}<span class="rs-go" style="position:static;opacity:.5">${svg(ARR, 16)}</span></button>`; }).join("");
    return `<div class="rs">${head}<div class="card"><div class="rs-top"><div><b>${g} класс · русский язык</b><div class="mut" style="font-size:13px;margin-top:2px">${E(G.info || GRADES[g])}</div></div></div>
      <div class="rs-top" style="margin-top:10px"><div class="seg"><button class="${!LS2.q ? "on" : ""}" onclick="rsLesQ(0)">Весь год</button>${qs.map((q) => `<button class="${LS2.q === q ? "on" : ""}" onclick="rsLesQ(${q})">${q} четверть</button>`).join("")}</div><span class="sp"></span>${tutor ? `<button class="pri" onclick="rsLesAll(${g})">+ Все темы ${g} класса в программу</button>` : ""}</div></div>
      <div class="rs-lessons">${rows}</div></div>`;
  }
  // ---------- карточки: колоды из RUS_CARDS, тренажёр с переворотом и прогрессом ----------
  const DECKS0 = [["а́", "Ударения", "Орфоэпический минимум ЕГЭ: слова, где чаще всего ошибаются"], ["п≠п", "Паронимы", "Словарик паронимов с примерами употребления"], ["сл", "Словарные слова", "Непроверяемые гласные и согласные"], ["н/нн", "Н и НН", "Правила и исключения для всех частей речи"], ["не", "НЕ с частями речи", "Слитно или раздельно: алгоритм и исключения"], ["√", "Корни с чередованием", "Все группы чередующихся корней"], [",", "Вводные слова", "Что вводное, а что нет: омонимия"], ["фр", "Фразеологизмы", "Значение и происхождение"], ["✦", "Средства выразительности", "Тропы, фигуры речи и приёмы для №22"], ["род", "Род и формы слов", "Грамматические нормы: кофе, туфля, носков…"]];
  const EM = { stress: "а́", paronyms: "п≠п", dict: "сл", nn: "н/нн", ne: "не", roots: "√", intro: ",", phras: "фр", tropes: "✦", forms: "род" };
  const decks = () => ((W.RUS_CARDS && W.RUS_CARDS.decks) || []).map((d) => ({ ...d, em: d.em || EM[d.id] || "Аа" }));
  const CK = { deck: "", i: 0, flip: false, order: [], mode: "all" };
  const prog = (id) => { try { return JSON.parse(localStorage.getItem("rs_cards_" + id) || "{}"); } catch (e) { return {}; } };
  const saveProg = (id, o) => { try { localStorage.setItem("rs_cards_" + id, JSON.stringify(o)); } catch (e) {} };
  const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [a[k], a[r]] = [a[r], a[k]]; } return a; };
  function startDeck(id, mode) {
    const d = decks().find((x) => x.id === id); if (!d) return; const P = prog(id);
    let idx = d.cards.map((_, k) => k); if (mode === "hard") idx = idx.filter((k) => P[k] === 0); if (!idx.length) { idx = d.cards.map((_, k) => k); mode = "all"; }
    Object.assign(CK, { deck: id, i: 0, flip: false, order: shuffle(idx), mode }); W.render(); scrollTo(0, 0);
  }
  W.rsDeck = (id, mode) => { if (!decks().length) { typeof flash === "function" && flash("Колоды наполняются — скоро"); return; } if (W.navGo && typeof tab !== "undefined" && tab !== "cards") { startDeck(id, mode || "all"); W.navGo("cards"); } else startDeck(id, mode || "all"); };
  W.rsDeckBack = () => { CK.deck = ""; W.render(); };
  W.rsFlip = () => { CK.flip = !CK.flip; const el = document.getElementById("rsCard"); if (el) el.classList.toggle("flip", CK.flip); else W.render(); };
  W.rsMark = (ok) => { const P = prog(CK.deck); P[CK.order[CK.i]] = ok ? 1 : 0; saveProg(CK.deck, P); CK.i++; CK.flip = false; W.render(); };
  W.rsReset = (id) => { saveProg(id, {}); W.render(); };
  addEventListener("keydown", (e) => { if (typeof tab === "undefined" || tab !== "cards" || !CK.deck || !on()) return; if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === " " || e.key === "Enter") { e.preventDefault(); W.rsFlip(); } else if (e.key === "ArrowRight" || e.key === "1") W.rsMark(true); else if (e.key === "ArrowLeft" || e.key === "2") W.rsMark(false); });
  function trainer() {
    const d = decks().find((x) => x.id === CK.deck); if (!d) { CK.deck = ""; return cards(); }
    const P = prog(d.id), total = CK.order.length, known = Object.values(P).filter((v) => v === 1).length, hard = Object.values(P).filter((v) => v === 0).length;
    const top = `<div class="card rs-num"><div class="rs-top"><button onclick="rsDeckBack()">← Все колоды</button><span class="sp"></span><span class="rs-chip">${E(d.title)}</span><span class="rs-chip">${CK.mode === "hard" ? "только трудные" : "вся колода"}</span></div>
      <div class="rs-bar"><i style="width:${total ? Math.round((CK.i / total) * 100) : 0}%"></i></div><div class="mut" style="font-size:12.5px;margin-top:6px">Карточка ${Math.min(CK.i + 1, total)} из ${total} · знаю ${known} · повторить ${hard}</div></div>`;
    if (CK.i >= total) return top + `<div class="card" style="text-align:center;padding:28px"><div style="font-size:32px">🎉</div><b style="display:block;margin:8px 0 4px">Колода пройдена</b><div class="mut">Знаю: ${known} из ${d.cards.length}${hard ? ` · на повторение: ${hard}` : ""}</div><div class="row" style="justify-content:center;margin-top:14px">${hard ? `<button class="pri" onclick="rsDeck('${d.id}','hard')">Повторить трудные (${hard})</button>` : ""}<button onclick="rsDeck('${d.id}','all')">Ещё раз всю колоду</button><button onclick="rsDeckBack()">К колодам</button></div></div>`;
    const c = d.cards[CK.order[CK.i]];
    return top + `<div class="rs-fc"><button class="rs-card${CK.flip ? " flip" : ""}" id="rsCard" onclick="rsFlip()" aria-label="Перевернуть карточку"><span class="rs-face f"><small>${E(c.tag || d.title)}</small><b>${inl(c.f)}</b>${c.h ? `<em>подсказка: ${inl(c.h)}</em>` : ""}<i>нажми, чтобы перевернуть</i></span><span class="rs-face b"><small>ответ</small><b>${inl(c.b)}</b></span></button>
      <div class="rs-fcb"><button class="del" onclick="rsMark(false)">↺ Повторить</button><button class="pri" onclick="rsMark(true)">✓ Знаю</button></div><div class="mut" style="font-size:12px;text-align:center">Пробел — перевернуть, → знаю, ← повторить</div></div>`;
  }
  function cards() {
    if (CK.deck) return `<div class="rs">${trainer()}</div>`;
    const D = decks();
    const body = D.length ? `<div class="rs-decks">${D.map((d, i) => { const P = prog(d.id), k = Object.values(P).filter((v) => v === 1).length, h = Object.values(P).filter((v) => v === 0).length; return `<div class="rs-deck" style="--i:${i}"><span class="rs-em">${E(d.em)}</span><b>${E(d.title)}</b><span class="rs-sub">${E(d.sub || "")}</span>${d.num ? `<span class="rs-sub" style="color:var(--ac)">${E(d.num)}</span>` : ""}<span class="rs-ct"><span>${d.cards.length} ${pl(d.cards.length, "карточка", "карточки", "карточек")}</span>${k ? `<span style="color:var(--good)">знаю ${k}</span>` : ""}${h ? `<span class="soon">повторить ${h}</span>` : ""}</span><div class="row" style="margin-top:4px"><button class="pri" onclick="rsDeck('${d.id}','all')">Учить</button>${h ? `<button onclick="rsDeck('${d.id}','hard')">Трудные</button>` : ""}${k || h ? `<button onclick="rsReset('${d.id}')" title="Сбросить прогресс">↺</button>` : ""}</div></div>`; }).join("")}</div>`
      : `<div class="rs-decks">${DECKS0.map(([em, t, s2], i) => `<button class="rs-deck" style="--i:${i}" onclick="flash('Колода «${E(t)}» наполняется — скоро')"><span class="rs-em">${E(em)}</span><b>${E(t)}</b><span class="rs-sub">${E(s2)}</span><span class="rs-ct"><span class="soon" style="font-size:11.5px;color:var(--ac2)">0 карточек · скоро</span></span></button>`).join("")}</div>`;
    return `<div class="rs">${hero("rege", { title: "Карточки по русскому языку", text: "Повторение за 5 минут: слово или правило на лицевой стороне, ответ — на обороте. Отмечай «знаю» и «повторить» — прогресс по каждой колоде сохраняется.", nometa: true })}${body}</div>`;
  }
  // ---------- пробный экзамен ----------
  function mock() {
    const e = ls.get("ex") === "roge" ? "roge" : "rege";
    return `<div class="rs">${hero(e, { title: `Пробный ${EX[e].short} по русскому языку`, text: "Как на настоящем экзамене: полный вариант по структуре КИМ, бланк ответов №1, таймер и перевод первичных баллов в тестовые." })}
      <div class="rs-row"><div class="card"><b>Как это будет работать</b><ol class="rs-list" style="margin-top:8px"><li>Вариант собирается из банка по всем номерам.</li><li>Таймер — ${EX[e].time}; ответы вводятся в бланк, как на экзамене.</li><li>Тестовая часть проверяется автоматически, ${e === "rege" ? "сочинение" : "изложение и сочинение"} — репетитором по критериям.</li><li>Результат — первичные и тестовые баллы, слабые номера.</li></ol></div>
      <div class="card"><b>Экзамен</b><div class="sh-sw" style="margin-top:8px"><button class="${e === "rege" ? "on" : ""}" onclick="rsEx('rege')">ЕГЭ</button><button class="${e === "roge" ? "on" : ""}" onclick="rsEx('roge')">ОГЭ</button></div><div class="rs-empty" style="margin-top:10px"><i>🧩</i><div><b>Пока — вариант из банка</b>Полноценный пробник с бланком и таймером — следующим обновлением. Уже сейчас можно собрать полный вариант по структуре КИМ и решить его на время.</div></div><div class="row" style="margin-top:10px"><button class="pri" onclick="rsGoVar('${e}')">Собрать полный вариант</button><button onclick="navGo('${e === "roge" ? "oge" : "ege"}')">К справочнику</button></div></div></div></div>`;
  }
  // ---------- аналитика ----------
  function news() {
    const row = (x) => `<tr><td><b>${x.n}</b></td><td>${E(x.s)}</td><td>${x.pts}</td></tr>`;
    return `<div class="rs">${hero("rege", { title: "Баллы, критерии и изменения", text: "Структура экзаменов по русскому языку, баллы за каждое задание и что изменилось в этом году.", nometa: true })}
      <div class="rs-row"><div class="card"><b>ЕГЭ · баллы за задания</b><div class="mut" style="font-size:12.5px;margin:2px 0 8px">27 заданий · 50 первичных баллов · 3 ч 30 мин</div><div style="overflow-x:auto"><table class="rs-tbl"><tr><th>№</th><th>Задание</th><th>Баллы</th></tr>${NUMS.rege.map(row).join("")}</table></div></div>
      <div style="display:grid;gap:14px"><div class="card"><b>ОГЭ · баллы за задания</b><div class="mut" style="font-size:12.5px;margin:2px 0 8px">13 заданий · 37 первичных баллов · 3 ч 55 мин</div><div style="overflow-x:auto"><table class="rs-tbl"><tr><th>№</th><th>Задание</th><th>Баллы</th></tr>${NUMS.roge.map(row).join("")}<tr><td></td><td>Грамотность ГК1–ГК4 и фактическая точность ФК1 (изложение + сочинение)</td><td>10</td></tr></table></div></div>
      <div class="card"><b>Шкалы перевода</b><div class="mut" style="font-size:12.5px;margin:2px 0 8px">ОГЭ — рекомендованная шкала ФИПИ (2026); ЕГЭ — таблица первичные → тестовые появится после публикации шкалы 2027.</div><div style="overflow-x:auto"><table class="rs-tbl"><tr><th>Оценка</th><th>Первичные баллы</th><th>Условие</th></tr><tr><td><b>2</b></td><td>0–14</td><td></td></tr><tr><td><b>3</b></td><td>15–22</td><td></td></tr><tr><td><b>4</b></td><td>23–28</td><td>по ГК1–ГК4 не меньше 4 баллов</td></tr><tr><td><b>5</b></td><td>29–37</td><td>по ГК1–ГК4 не меньше 6 баллов</td></tr></table></div></div></div></div>
      <div class="card"><b>Что изменилось</b><ul class="rs-list" style="margin-top:8px"><li><b>ЕГЭ, №7</b>: исправить можно любую грамматическую ошибку в слове, а не только морфологическую.</li><li><b>ЕГЭ, №27</b>: по критерию «Логичность речи» 1 балл сохраняется при двух логических ошибках; сочинение меньше 150 слов — 0 баллов.</li><li><b>ОГЭ, №13</b>: сочинения 13.1–13.3 приведены к единому формату по проблемному вопросу; аргументы — только из прочитанного текста.</li><li><b>ОГЭ</b>: работа меньше 70 слов в изложении или сочинении теряет баллы за грамотность.</li><li><b>ОГЭ-2027, проект ФИПИ</b>: в 13.1–13.3 оба примера из текста нужно пояснить; критерий СК2 «Примеры и пояснения к ним» — до 4 баллов, сочинение — до 8, вся работа — до 38. Пока ФИПИ не утвердил документы, Scorly проверяет по критериям 2026 года.</li><li><b>Итоговое собеседование 2027, проект</b>: три задания вместо четырёх — чтение вслух (подготовка 5 минут), беседа по прочитанному тексту (5 вопросов) и монолог (подготовка 2 минуты, до 3 минут); максимум 17 баллов, «зачёт» — от 10. <button class="iv-link" onclick="isGo()">Тренажёр собеседования →</button></li></ul><div class="mut" style="font-size:12.5px;margin-top:6px">По демоверсиям ФИПИ 2026 года и проекту демоверсий 2027 года (fipi.ru, август 2026).</div></div></div>`;
  }

  // ---------- подмена экранов ----------
  const VIEWS = { vHome: home, vEge: () => refPage("rege"), vOge: () => refPage("roge"), vMat: mat, vCards: cards, vNews: news }; // v130: vMock — общий пробник из mock.js (ЕГЭ по русскому)
  function hook() {
    for (const [fn, mine] of Object.entries(VIEWS)) {
      if (typeof W[fn] !== "function") { if (fn === "vHome" || fn === "vEge" || fn === "vOge" || fn === "vMat") continue; W[fn] = () => (on() ? mine() : ""); W[fn].__rs = 1; continue; }
      if (W[fn].__rs) continue;
      const old = W[fn]; W[fn] = function () { return on() ? mine() : old.apply(this, arguments); }; Object.assign(W[fn], old); W[fn].__rs = 1;
    }
    try { if (on()) W.render(); } catch (e) {}
  }
  // подключаемся последними: другие модули (theory.js) оборачивают vEge/vOge по событию load
  addEventListener("load", () => setTimeout(hook, 0));
  addEventListener("load", () => setTimeout(() => { if (on()) loadLessons(); }, 2500));
  document.addEventListener("subject", () => { if (on()) loadLessons(); });
  document.addEventListener("subject", () => { try { if (W.BK) { W.BK.exam = W.examFor(W.BK.exam); W.BK.n = 0; W.BK.list = null; } if (typeof GX !== "undefined") { GX.exam = W.examFor(GX.exam); GX.nums = [1]; GX.num = 1; } } catch (e) {} });
})();
