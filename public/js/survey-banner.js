/* v153. Плашка «Пройти опрос» под шапкой приложения (между <header class="hdr"> и <main>).
   GET /api/survey/banner → { items:[{ id, title, text, promo, url }] }. Спрашиваем после входа (когда пришёл /api/me),
   затем раз в 10 минут и при возвращении на вкладку. Пустой ответ и любые сбои сети — тишина.
   Крестик запоминает закрытие в localStorage (sv_close_<id>). Плашка живёт в статичной части страницы, поэтому смена экранов приложения её не перерисовывает. */
(function () {
  "use strict";
  const W = window, D = document;
  if (W.__svBanner) return; W.__svBanner = 1;
  const EVERY = 10 * 60 * 1000, MIN_GAP = 60 * 1000;
  const closedNow = new Set(); // на случай, если localStorage недоступен
  let cur = null, last = 0, busy = false, started = false, timer = 0;
  const RM = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const isClosed = (id) => closedNow.has(id) || (() => { try { return !!localStorage.getItem("sv_close_" + id); } catch (e) { return false; } })();
  const NS = "http://www.w3.org/2000/svg";
  function icon(paths, size) { const s = D.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", size || 22); s.setAttribute("height", size || 22); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true"); for (const d of paths) { const p = D.createElementNS(NS, "path"); p.setAttribute("d", d); s.appendChild(p); } return s; }
  const ICO_SURVEY = ["M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z", "M8 6H6.5A1.5 1.5 0 0 0 5 7.5v11A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-11A1.5 1.5 0 0 0 17.5 6H16", "m9 13 2 2 4-4"];
  const ICO_GIFT = ["M3 8h18v4H3z", "M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8", "M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"];

  function slot() {
    let s = D.getElementById("svBanner");
    if (!s) { const m = D.querySelector("main"); if (!m || !m.parentNode) return null; s = D.createElement("div"); s.id = "svBanner"; s.className = "svb-slot"; s.hidden = true; m.parentNode.insertBefore(s, m); }
    return s;
  }
  function el(tag, cls, text) { const e = D.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function hide(animate) {
    const s = slot(); if (!s || s.hidden) { cur = null; return; }
    cur = null;
    const done = () => { s.hidden = true; s.replaceChildren(); s.classList.remove("svb-out"); };
    if (animate && !RM()) { s.classList.add("svb-out"); setTimeout(done, 260); } else done();
  }
  function paint(it) {
    const s = slot(); if (!s) return;
    const url = typeof it.url === "string" && /^\/[^/\\]/.test(it.url) ? it.url : "/survey.html?id=" + encodeURIComponent(it.id);
    const text = String(it.text || it.title || "Пройдите короткий опрос и помогите улучшить Scorly");
    const box = el("div", "svb"); box.setAttribute("role", "region"); box.setAttribute("aria-label", "Опрос");
    const ic = el("span", "svb-ic"); ic.appendChild(icon(it.promo ? ICO_GIFT : ICO_SURVEY, 22));
    const tx = el("p", "svb-tx", text);
    const go = el("a", "svb-go", "Пройти опрос"); go.href = url;
    const x = el("button", "svb-x"); x.type = "button"; x.setAttribute("aria-label", "Закрыть"); x.title = "Закрыть"; x.appendChild(icon(["M6 6l12 12M18 6 6 18"], 18));
    x.addEventListener("click", () => { closedNow.add(it.id); try { localStorage.setItem("sv_close_" + it.id, "1"); } catch (e) {} hide(true); });
    box.append(ic, tx, go, x);
    s.replaceChildren(box); s.classList.remove("svb-out");
    const was = s.hidden; s.hidden = false;
    s.classList.toggle("svb-new", was && !RM());
    cur = { id: it.id, text: text, url: url, promo: !!it.promo };
  }
  function apply(items) {
    const it = (Array.isArray(items) ? items : []).find((x) => x && x.id && !isClosed(String(x.id)));
    if (!it) { if (cur) hide(false); return; }
    const url = typeof it.url === "string" && /^\/[^/\\]/.test(it.url) ? it.url : "/survey.html?id=" + encodeURIComponent(it.id);
    const text = String(it.text || it.title || "Пройдите короткий опрос и помогите улучшить Scorly");
    if (cur && cur.id === it.id && cur.text === text && cur.url === url && cur.promo === !!it.promo) return; // то же самое — не перерисовываем (без мигания)
    paint(it);
  }
  async function poll() {
    if (busy || D.visibilityState === "hidden") return; busy = true; last = Date.now();
    try {
      const r = await fetch("/api/survey/banner", { credentials: "same-origin", headers: { "x-requested-with": "tutor" } });
      if (r.ok) { const j = await r.json(); apply(j && j.items); }
    } catch (e) { /* сеть — молча */ }
    busy = false;
  }
  function start() {
    if (started) return; started = true;
    poll(); timer = setInterval(poll, EVERY);
    D.addEventListener("visibilitychange", () => { if (D.visibilityState === "visible" && Date.now() - last > MIN_GAP) poll(); });
    addEventListener("online", () => { if (Date.now() - last > MIN_GAP) poll(); });
  }
  // после входа: /api/me уже получен (window.__plan) либо ждём событие «plan»
  const ok = (m) => m && (m.id || m.email);
  if (ok(W.__plan)) start(); else D.addEventListener("plan", (e) => { if (ok(e.detail)) start(); });
  W.svBannerRefresh = () => { last = 0; poll(); }; // для отладки/после смены роли
})();
