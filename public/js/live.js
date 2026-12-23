/* v62. Живые обновления без перезагрузки страницы.
   Открываем поток событий /api/events (SSE). Сервер шлёт только сигналы «что изменилось» — данные подтягивают модули страницы.
   Если поток оборвался (сон ноутбука, смена сети) — браузер переподключается сам; при долгом обрыве открываем заново. */
(function () {
  "use strict";
  if (!window.EventSource) return;
  let es = null, fails = 0, timer = 0;
  const say = (m) => { if (typeof flash === "function") flash(m); };
  const STUD = () => typeof window.isStudent === "function" && window.isStudent();
  const T = (s) => (s ? `«${String(s).slice(0, 60)}»` : "");
  const NOTE = {
    "link:request": () => "🔔 Новая заявка — откройте вкладку «ДЗ»",
    "link:accepted": () => "✅ Заявку приняли — аккаунты связаны",
    "hw:new": (e) => "📚 Новое домашнее задание " + T(e.title),
    "hw:finished": (e) => "✅ Ученик сдал работу " + T(e.title),
    "hw:comment": (e) => "💬 Новый комментарий к заданию " + T(e.title),
    "hw:reopen": (e) => "↩️ Задание " + T(e.title) + " вернули на доработку",
    "friend:request": () => "👋 Заявка в друзья — откройте вкладку «Доска»",
    "friend:accepted": () => "✅ Заявку в друзья приняли",
    "board:added": () => "🖊 Вас позвали на общую доску — вкладка «Доска»",
    "essay:new": () => "📝 Ученик прислал сочинение — вкладка «ДЗ»",
    "essay:checked": () => "✅ Репетитор проверил сочинение — вкладка «ДЗ»",
    "essay:rescored": () => "✏️ Репетитор обновил оценку сочинения",
    "oral:new": () => "🎙 Ученик прислал записи собеседования — вкладка «ДЗ»",
    "oral:checked": () => "✅ Репетитор оценил собеседование — вкладка «ДЗ»",
    "oral:rescored": () => "✏️ Репетитор обновил оценку собеседования",
  };
  // Пока человек печатает в любом поле, страницу не перерисовываем (иначе пропадёт курсор и набранное):
  // уведомление показываем сразу, а данные подтягиваем, когда он выйдет из поля.
  const typing = () => { const a = document.activeElement; return !!(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)); };
  let queue = [];
  function apply(ev) {
    try { if (typeof window.hwLive === "function") window.hwLive(ev); } catch (e) {}
    try { if (typeof window.bdLive === "function") window.bdLive(ev); } catch (e) {}
    try { if (typeof window.esLive === "function") window.esLive(ev); } catch (e) {}
    try { if (typeof window.ivLive === "function") window.ivLive(ev); } catch (e) {} // v146: итоговое собеседование
    if (ev.t === "hw" || ev.t === "link" || ev.t === "friend" || ev.t === "essay" || ev.t === "oral") { if (typeof window.refreshPlan === "function") window.refreshPlan(); } // счётчики в меню
  }
  function flushQueue() { if (typing() || !queue.length) return; const q = queue; queue = []; const seen = new Set(); for (const ev of q) { const k = ev.t + ":" + ev.what + ":" + (ev.id || ""); if (seen.has(k)) continue; seen.add(k); apply(ev); } }
  document.addEventListener("focusout", () => setTimeout(flushQueue, 60));
  function onEvent(ev) {
    if (!ev || ev.t === "hello") return;
    // v116: сигналы видеозвонка — сразу и без склейки (иначе потеряются кандидаты соединения)
    if (ev.t === "rtc" || ev.t === "call") { try { if (typeof window.bdLive === "function") window.bdLive(ev); } catch (e) {} return; }
    // v151: сообщение в чате — сразу (в том числе пока человек печатает ответ): чат на доске и вкладка «Сообщения» обновляют только ленту
    if (ev.t === "chat") { try { if (typeof window.bdChatLive === "function") window.bdChatLive(ev); } catch (e) {} try { if (typeof window.chLive === "function") window.chLive(ev); } catch (e) {} if (!typing() && typeof window.refreshPlan === "function") window.refreshPlan(); return; }
    const f = NOTE[ev.t + ":" + ev.what]; if (f) say(f(ev));
    if (typing()) { queue.push(ev); return; }
    apply(ev);
  }
  function open() {
    clearTimeout(timer); if (es) { try { es.close(); } catch (e) {} es = null; }
    try { es = new EventSource("/api/events"); } catch (e) { return; }
    es.onopen = () => { fails = 0; };
    es.onmessage = (m) => { let ev = null; try { ev = JSON.parse(m.data); } catch (e) {} onEvent(ev); };
    es.onerror = () => { fails++; if (es && es.readyState === 2) { es = null; timer = setTimeout(open, Math.min(30e3, 2000 * fails)); } }; // 2 = CLOSED: сервер отказал (например, сессия кончилась) — пробуем реже
  }
  // поток нужен только вошедшему пользователю: ждём, пока страница узнает, кто вошёл
  let started = false; const start = () => { if (started) return; started = true; open(); };
  if (window.__plan) start(); else document.addEventListener("plan", start, { once: true });
  addEventListener("online", () => { if (!es || es.readyState === 2) open(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && (!es || es.readyState === 2)) open(); });
  window.liveReopen = open;
})();
