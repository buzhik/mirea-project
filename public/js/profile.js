/* v62. Имя и фамилия. У аккаунтов, созданных до v62, имени нет — один раз спрашиваем «Как вас зовут?».
   Без имени ученики и репетиторы видели друг друга только по почте; теперь везде показывается «Имя Фамилия». */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NM = /^[\p{L}][\p{L}\p{M} '’-]*$/u;
  let shown = false;
  function ask(me) {
    if (shown || !me || !me.needName) return; shown = true;
    const d = document.createElement("div"); d.className = "nm-ov"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "nmT");
    d.innerHTML = `<style>.nm-ov{position:fixed;inset:0;z-index:9999;background:rgba(20,18,50,.45);display:flex;align-items:center;justify-content:center;padding:16px}
      .nm-bx{background:var(--card,#fff);color:var(--tx,#1d1b3a);border-radius:18px;max-width:420px;width:100%;padding:22px 22px 18px;box-shadow:0 20px 60px rgba(30,20,90,.3)}
      .nm-bx h2{margin:0 0 6px;font-size:20px}.nm-bx p{margin:0 0 14px;color:var(--mut,#5F6388);font-size:14px;line-height:1.45}
      .nm-bx label{display:block;font-weight:600;font-size:14px;margin:10px 0 4px}.nm-bx input{width:100%;box-sizing:border-box;font:inherit;padding:11px 12px;border:1.5px solid var(--line,#dcdcf0);border-radius:11px;background:var(--bg,#fff);color:inherit}
      .nm-bx button{margin-top:16px;width:100%;font:inherit;font-weight:600;padding:12px;border:0;border-radius:12px;background:var(--ac,#5A46DE);color:#fff;cursor:pointer}.nm-bx button:disabled{opacity:.6}
      .nm-er{color:var(--bad,#d33);font-size:14px;margin-top:10px;min-height:1px}</style>
      <form class="nm-bx" novalidate><h2 id="nmT">Как вас зовут?</h2><p>Укажите имя и фамилию — так вас будут видеть ${me.role === "student" ? "ваши репетиторы" : "ваши ученики"} в заявках, домашних заданиях, чате и на доске. Сейчас вместо имени показывается почта.</p>
      <label for="nmF">Имя</label><input id="nmF" autocomplete="given-name" maxlength="40" value="${E(me.firstName || "")}">
      <label for="nmL">Фамилия</label><input id="nmL" autocomplete="family-name" maxlength="40" value="${E(me.lastName || "")}">
      <div class="nm-er" role="alert"></div><button type="submit">Сохранить</button></form>`;
    document.body.appendChild(d);
    const f = d.querySelector("form"), er = d.querySelector(".nm-er"), b = d.querySelector("button");
    setTimeout(() => d.querySelector("#nmF").focus(), 50);
    f.onsubmit = async (e) => {
      e.preventDefault(); const fn = d.querySelector("#nmF").value.trim(), ln = d.querySelector("#nmL").value.trim();
      if (!fn || !ln) { er.textContent = "Заполните оба поля"; return; }
      if (!NM.test(fn) || !NM.test(ln)) { er.textContent = "Только буквы (можно с дефисом)"; return; }
      b.disabled = true;
      try { const r = await fetch("/api/me/name", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: JSON.stringify({ firstName: fn, lastName: ln }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Не сохранилось");
        window.__plan = Object.assign(window.__plan || {}, j); d.remove(); if (typeof flash === "function") flash("Спасибо, " + j.firstName + "!");
        if (typeof window.refreshPlan === "function") window.refreshPlan();
      } catch (x) { er.textContent = x.message; b.disabled = false; }
    };
  }
  if (window.__plan) ask(window.__plan);
  document.addEventListener("plan", (e) => ask(e.detail));
})();
