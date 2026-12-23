/* v65. Переключатель темы на страницах вне кабинета (лендинг, вход, тариф, сброс пароля).
   Светлая — фирменная фиолетово-синяя, ночная — «Ночной индиго». Выбор общий с кабинетом (localStorage "theme"). */
(function () {
  "use strict";
  const root = document.documentElement;
  const SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>';
  const MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  const meta = () => document.querySelector('meta[name="theme-color"]');
  function paint() {
    const d = root.dataset.theme === "dark";
    document.querySelectorAll(".thm[data-thm]").forEach((b) => { b.innerHTML = d ? SUN : MOON; b.title = d ? "Светлая тема" : "Ночная тема"; b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", String(d)); });
    const m = meta(); if (m) m.setAttribute("content", d ? "#0E0B26" : "#5A46DE");
  }
  function set(t) { root.dataset.theme = t; try { localStorage.setItem("theme", t); } catch (e) {} paint(); }
  function btn(light) { const b = document.createElement("button"); b.type = "button"; b.className = "thm" + (light ? " lt" : ""); b.dataset.thm = "1"; b.onclick = () => set(root.dataset.theme === "dark" ? "light" : "dark"); return b; }
  function mount() {
    if (!root.dataset.theme) root.dataset.theme = "light";
    // лендинг: в верхнем меню и в липкой панели при прокрутке
    const lnav = document.querySelector(".lnav"); if (lnav && !lnav.querySelector(".thm")) { const r = lnav.querySelector(".r"); const b = btn(); r ? r.after(b) : lnav.appendChild(b); }
    const tb = document.querySelector("#topbar .in"); if (tb && !tb.querySelector(".thm")) tb.appendChild(btn(true));
    // вход: на цветной панели слева
    const side = document.querySelector(".side .logo"); if (side && !document.querySelector(".side .thm")) { const b = btn(); b.style.cssText = "position:absolute;top:calc(22px + env(safe-area-inset-top,0px));right:22px"; side.parentNode.appendChild(b); }
    // тариф, сброс пароля, управление: в шапке
    const hin = document.querySelector("header.hero .in"); if (hin && !hin.querySelector(".thm")) hin.appendChild(btn());
    paint();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
  window.addEventListener("storage", (e) => { if (e.key === "theme" && e.newValue) { root.dataset.theme = e.newValue; paint(); } });
})();
