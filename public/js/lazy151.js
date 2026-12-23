/* v151. Быстрая первая загрузка: тяжёлые модули, которые не нужны для первого экрана (доска, уроки 1–11 классов, тренажёр справочника,
   пробник, сочинение, собеседование, страница репетитора, аналитика группы), грузятся сразу после разбора страницы — с низким приоритетом,
   по порядку и до события load (поэтому их обработчики load срабатывают как раньше). Правила русского языка (rus/data.js, ~740 КБ) —
   только когда выбран русский язык. Список — в атрибуте data-lazy тега <script> (сервер добавляет к адресам ?v=версия). */
(function () {
  "use strict";
  const W = window, D = document, me = D.currentScript;
  const LIST = ((me && me.dataset.lazy) || "").split(/\s+/).filter(Boolean), RUS = (me && me.dataset.rus) || "";
  const typing = () => { const a = D.activeElement; return a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
  const rerender = () => { try { if (typeof W.render === "function" && !typing() && !D.querySelector("#fs151.show")) W.render(); } catch (e) {} };
  function add(src, cb, prio) { const s = D.createElement("script"); s.src = src; s.async = false; try { s.fetchPriority = prio || "low"; } catch (e) {} s.onload = s.onerror = () => cb && cb(); D.body.appendChild(s); return s; }

  // ---------- модули после первого экрана ----------
  let done = !LIST.length; const wait = [];
  const whenReady = (f) => (done ? f() : wait.push(f));
  // кнопки, которые могут нажать раньше, чем загрузится доска (ДЗ, звонок): вызов дождётся модуля
  ["bdWith", "bdGroup", "bdFromHw"].forEach((k) => { if (typeof W[k] === "function") return; const stub = function () { const a = arguments; whenReady(() => { if (W[k] !== stub && typeof W[k] === "function") W[k].apply(W, a); }); }; W[k] = stub; });
  const rusFirst = !!RUS && D.documentElement.dataset.subj === "rus";
  const all = (rusFirst ? [RUS] : []).concat(LIST);
  let rusState = rusFirst ? 1 : 0; // 0 — не грузили, 1 — грузится, 2 — готов
  all.forEach((src, i) => add(src, () => {
    if (src === RUS) { rusState = 2; if (i < all.length - 1) rerender(); }
    if (i === all.length - 1) { done = true; wait.splice(0).forEach((f) => { try { f(); } catch (e) {} }); rerender(); }
  }, src === RUS ? "high" : "low"));
  if (!all.length) done = true;

  // ---------- правила русского языка — по требованию ----------
  function rus(cb) {
    if (!RUS || rusState === 2) { if (cb) cb(); return; }
    if (rusState === 1) { if (cb) { const t = setInterval(() => { if (rusState === 2) { clearInterval(t); cb(); } }, 50); } return; }
    rusState = 1; add(RUS, () => { rusState = 2; rerender(); if (cb) cb(); }, "high");
  }
  function hook() { if (typeof W.render !== "function" || W.render.__lz) return; const old = W.render;
    W.render = function () { const x = old.apply(this, arguments); try { if (rusState === 0 && typeof W.rusOn === "function" && W.rusOn()) rus(); } catch (e) {} return x; };
    Object.assign(W.render, old); W.render.__lz = 1; }
  hook(); addEventListener("load", hook);
  D.addEventListener("subject", () => { try { if (W.rusOn && W.rusOn()) rus(); } catch (e) {} });
  W.lazy151 = { ready: () => done, whenReady, rus, rusReady: () => rusState === 2 };
})();
