/* Учёт открытых разделов (для аналитики администратора: кто — ученик или репетитор — чем пользуется).
   Отправляется только название раздела; повтор того же раздела в течение 2 минут сервер не считает. */
(function () {
  "use strict";
  const OK = new Set(["home", "dash", "cal", "students", "lessons", "pay", "plan", "mat", "oge", "ege", "bank", "gen", "news", "cards", "hw", "chat", "board", "mock", "fav", "grp"]);
  const sent = {};
  function send(s) {
    const t = Date.now(); if (t - (sent[s] || 0) < 120e3) return; sent[s] = t;
    try { fetch("/api/track", { method: "POST", credentials: "same-origin", keepalive: true, headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: JSON.stringify({ s }) }).catch(() => {}); } catch (e) {}
  }
  window.trackUse = (s) => send(s);
  let last = "";
  function check() { let t = ""; try { t = tab; } catch (e) { return; } if (t && t !== last && OK.has(t)) { last = t; if (window.__plan) send(t); } }
  // render() оборачивают и другие модули — встраиваемся поверх, ничего не меняя в работе
  if (typeof window.render === "function" && !window.render.__track) {
    const old = window.render;
    window.render = function () { const r = old.apply(this, arguments); try { check(); } catch (e) {} return r; };
    Object.assign(window.render, old); window.render.__track = 1;
  }
  document.addEventListener("plan", () => { last = ""; check(); });
  // печать варианта и «Прорешай сам» — отдельные действия
  addEventListener("beforeprint", () => send("print"));
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest('[onclick^="prT("]'); if (b) send("solve"); }, true);
  // v35: это последний модуль. Если данные и ответ сервера пришли раньше, чем загрузились модули вкладок (cards.js, news.js …),
  // текущая вкладка могла отрисоваться пустой — перерисовываем ещё раз, когда всё на месте.
  try { if (typeof render === "function" && typeof READY !== "undefined" && READY) render(); } catch (e) {}
})();
