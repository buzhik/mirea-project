/* Плашка «Аккаунт заблокирован» / «Доступ ограничен».
   Подключается первой на всех страницах: следит за ответами сервера и,
   если аккаунт или адрес заблокирован администратором, закрывает страницу карточкой с причиной. */
(function () {
  "use strict";
  if (window.__blockedWatch) return; window.__blockedWatch = true;
  const of = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const r = await of(input, init);
    try {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (r.status === 403 && /\/api\//.test(url)) {
        r.clone().json().then((j) => { if (j && (j.code === "blocked" || j.code === "ip_blocked")) show(j); }).catch(() => {});
      }
    } catch (e) {}
    return r;
  };

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function contact(s) {
    s = String(s || "").trim(); if (!s) return null;
    if (/^https?:\/\//i.test(s)) return { href: s, label: "Написать в поддержку" };
    if (/^@[\w.]{3,}$/.test(s)) return { href: "https://t.me/" + s.slice(1), label: "Написать в поддержку" };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { href: "mailto:" + s + "?subject=" + encodeURIComponent("Блокировка аккаунта"), label: "Написать в поддержку" };
    return { href: "", label: s };
  }
  const CSS = `
#blk{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;overflow:auto;
  background:radial-gradient(1200px 600px at 20% 0%,rgba(90,70,222,.55),transparent 60%),radial-gradient(900px 600px at 100% 100%,rgba(47,107,234,.5),transparent 60%),rgba(16,14,44,.78);
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font:15px/1.55 "Golos Text",Onest,system-ui,-apple-system,"Segoe UI",sans-serif;animation:blkIn .25s ease}
@keyframes blkIn{from{opacity:0}to{opacity:1}}
#blk .bk{width:100%;max-width:460px;background:#fff;color:#1B1840;border-radius:26px;overflow:hidden;box-shadow:0 40px 100px rgba(10,8,40,.55)}
#blk .hd{position:relative;padding:28px 26px 22px;background:linear-gradient(120deg,#4630CF,#2F6BEA);color:#fff}
#blk .hd:after{content:"";position:absolute;right:-40px;top:-40px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.08)}
#blk .ic{width:58px;height:58px;border-radius:18px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);display:grid;place-items:center;margin-bottom:14px}
#blk h2{margin:0;font:700 23px/1.2 Unbounded,"Golos Text",system-ui,sans-serif;letter-spacing:-.01em}
#blk .sub{margin:6px 0 0;opacity:.88}
#blk .bd{padding:20px 26px 24px}
#blk .why{border-radius:14px;background:#FDECEF;color:#8E1F35;padding:12px 14px;margin-bottom:14px}
#blk .why small{display:block;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.75;margin-bottom:2px}
#blk .mut{color:#5F6388;font-size:14px;margin:0 0 10px}
#blk .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
#blk .b{flex:1 1 auto;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:13px;font-weight:600;font-size:15px;line-height:1.2;font-family:inherit;text-decoration:none;cursor:pointer;border:1px solid #E4E2F5;background:#F7F6FE;color:#1B1840}
#blk .b.pr{background:linear-gradient(120deg,#4630CF,#2F6BEA);border:0;color:#fff;box-shadow:0 10px 24px rgba(70,48,207,.35)}
#blk .b:focus-visible{outline:3px solid #9C8CFF;outline-offset:2px}
#blk .ft{margin-top:14px;font-size:13px;color:#8A8DAE;text-align:center}
#blk .ft a{color:#5A46DE}
[data-theme=dark] #blk .bk{background:#1C1B33;color:#ECEBFA}
[data-theme=dark] #blk .why{background:#3A1A26;color:#FFB3C1}
[data-theme=dark] #blk .mut{color:#A9A8C8}
[data-theme=dark] #blk .b{background:#26244A;border-color:#34325C;color:#ECEBFA}`;

  function show(j) {
    if (document.getElementById("blk")) return;
    const ip = j.code === "ip_blocked", c = contact(j.support), logged = !/\/(login|reset)\.html/.test(location.pathname);
    const when = j.at ? new Date(j.at).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "";
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    const d = document.createElement("div"); d.id = "blk"; d.setAttribute("role", "alertdialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "blkT");
    d.innerHTML = `<div class="bk"><div class="hd"><div class="ic"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ip
        ? '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>'
        : '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>'}</svg></div>
      <h2 id="blkT">${ip ? "Доступ ограничен" : "Аккаунт заблокирован"}</h2>
      <p class="sub">${ip ? "Вход в журнал с вашего интернет-адреса закрыт администратором сервиса." : "Ваша учётная запись недоступна: администратор сервиса закрыл к ней доступ."}</p></div>
      <div class="bd">
        ${j.reason ? `<div class="why"><small>Причина</small>${esc(j.reason)}</div>` : ""}
        ${when ? `<p class="mut">Дата блокировки: <b>${when}</b></p>` : ""}
        <p class="mut">${ip ? "Если вы считаете, что это ошибка (например, вы заходите через общий Wi-Fi или мобильную сеть), напишите в поддержку." : "Ваши данные не удалены. Если вы считаете, что это ошибка, или хотите обжаловать решение — напишите в поддержку и укажите почту аккаунта."}</p>
        <div class="acts">
          ${c ? (c.href ? `<a class="b pr" href="${esc(c.href)}" target="_blank" rel="noopener">${esc(c.label)}</a>` : `<span class="b" style="cursor:text">Поддержка: ${esc(c.label)}</span>`) : ""}
          ${logged && !ip ? `<button class="b${c ? "" : " pr"}" type="button" id="blkOut">Выйти из аккаунта</button>` : `<button class="b${c ? "" : " pr"}" type="button" id="blkOk">Понятно</button>`}
        </div>
        <div class="ft">Правила сервиса — в <a href="/legal/offer.html" target="_blank" rel="noopener">пользовательском соглашении</a></div>
      </div></div>`;
    (document.body || document.documentElement).appendChild(d);
    document.documentElement.style.overflow = "hidden";
    const ok = d.querySelector("#blkOk");
    if (ok) ok.onclick = () => { d.remove(); st.remove(); document.documentElement.style.overflow = ""; };
    const out = d.querySelector("#blkOut");
    if (out) out.onclick = async () => { try { await of("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: { "x-requested-with": "tutor" } }); } catch (e) {} location.replace("/welcome.html"); };
    (d.querySelector(".b") || d).focus && setTimeout(() => (d.querySelector(".b") || d).focus(), 50);
  }
  window.showBlocked = show;
})();
