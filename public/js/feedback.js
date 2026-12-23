/* Обратная связь: «Сообщить об ошибке» — окно с выбором типа, текстом и контекстом страницы; плюс Telegram поддержки. */
(function () {
  "use strict";
  const TG = "nnyakimov";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KINDS = [["task", "Ошибка в задании", "🧮"], ["bug", "Что-то не работает", "🐞"], ["idea", "Идея", "💡"], ["question", "Вопрос", "❓"]];
  const TABN = { home: "Главная", dash: "Обзор", cal: "Календарь", students: "Ученики", lessons: "Уроки", pay: "Оплаты", plan: "Программа", mat: "Материалы", oge: "ОГЭ", ege: "ЕГЭ", bank: "Банк заданий", gen: "Генератор", news: "Новости", cards: "Карточки", hw: "ДЗ", chat: "Сообщения" };
  function where(ctx) { let t = ""; try { t = TABN[tab] || tab || ""; } catch (e) {} return [t, ctx && ctx.task ? "задание " + ctx.task : ""].filter(Boolean).join(" · "); }
  let kind = "task";
  window.feedback = function (ctx) {
    close(); kind = ctx && ctx.task ? "task" : "bug"; const pg = where(ctx);
    const w = document.createElement("div"); w.className = "fbk-back"; w.id = "fbk";
    w.innerHTML = `<div class="fbk" role="dialog" aria-modal="true" aria-labelledby="fbkh"><button class="fbk-x" aria-label="Закрыть" data-x>×</button>
      <div class="fbk-hd"><span class="fbk-ic">💬</span><div><h3 id="fbkh">Нашли ошибку или есть идея?</h3><p>Напишите — мы читаем каждое сообщение и исправляем быстро.</p></div></div>
      <div class="fbk-k" role="radiogroup" aria-label="Тип сообщения">${KINDS.map(([k, n, i]) => `<button type="button" role="radio" data-k="${k}" aria-checked="${k === kind}"><span>${i}</span>${n}</button>`).join("")}</div>
      <textarea id="fbkT" maxlength="3000" placeholder="${ctx && ctx.task ? "Что не так в задании: ответ, условие, рисунок…" : "Опишите, что произошло или что хотелось бы улучшить"}"></textarea>
      ${pg ? `<div class="fbk-pg">Где: <b>${E(pg)}</b> — добавим к сообщению автоматически</div>` : ""}
      <div class="fbk-msg" id="fbkM" role="alert"></div>
      <div class="fbk-a"><a class="fbk-tg" href="https://t.me/${TG}" target="_blank" rel="noopener"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.3 18.7 19.5c-.2 1.1-.9 1.4-1.8.9l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.3l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.6 3c.9-.3 1.6.2 1.3 1.3z"/></svg>Написать в Telegram @${TG}</a><button class="pri" id="fbkS">Отправить</button></div></div>`;
    document.body.appendChild(w);
    const T = w.querySelector("#fbkT"); setTimeout(() => T.focus(), 50);
    w.addEventListener("click", (e) => { if (e.target === w || e.target.closest("[data-x]")) close(); const b = e.target.closest("[data-k]"); if (b) { kind = b.dataset.k; w.querySelectorAll("[data-k]").forEach((x) => x.setAttribute("aria-checked", String(x === b))); } });
    w.querySelector("#fbkS").onclick = async () => {
      const text = T.value.trim(), M = w.querySelector("#fbkM"), btn = w.querySelector("#fbkS");
      if (text.length < 5) { M.textContent = "Опишите, пожалуйста, подробнее — хотя бы пару слов"; M.className = "fbk-msg err"; T.focus(); return; }
      btn.disabled = true; btn.textContent = "Отправляю…";
      try {
        const r = await fetch("/api/feedback", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: JSON.stringify({ kind, text, page: pg }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Не получилось отправить");
        w.querySelector(".fbk").innerHTML = `<div class="fbk-ok"><div class="fbk-check"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></div><h3>Спасибо! Сообщение отправлено</h3><p>Мы посмотрим и исправим. Если нужен ответ быстрее — пишите в Telegram <a href="https://t.me/${TG}" target="_blank" rel="noopener">@${TG}</a>.</p><button class="pri" data-x>Готово</button></div>`;
      } catch (e) { M.textContent = e.message === "Failed to fetch" ? "Нет связи с сервером. Можно написать в Telegram." : e.message; M.className = "fbk-msg err"; btn.disabled = false; btn.textContent = "Отправить"; }
    };
  };
  function close() { const w = document.getElementById("fbk"); if (w) w.remove(); }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  // плавающая кнопка
  const fab = document.createElement("button"); fab.className = "fbk-fab"; fab.type = "button"; fab.title = "Сообщить об ошибке или задать вопрос";
  fab.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/><path d="M9 10h6M9 13.5h4"/></svg><span>Нашли ошибку?</span>`;
  fab.onclick = () => window.feedback();
  const css = `
  .fbk-fab{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:40;display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border-radius:999px;border:1px solid var(--bd);background:var(--card);color:var(--ac);font-weight:600;font-size:13.5px;box-shadow:0 10px 26px rgba(58,48,170,.18);transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s,opacity .3s;opacity:.9}
  .fbk-fab:hover{transform:translateY(-2px);opacity:1;box-shadow:0 14px 32px rgba(58,48,170,.26)}
  @media (max-width:720px){.fbk-fab{padding:11px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px))}.fbk-fab span{display:none}
    main::after{content:"";display:block;height:calc(var(--fbk-h,44px) + 24px + env(safe-area-inset-bottom,0px))}
    .fbk-fab.fbk-hide{transform:translateY(calc(100% + 24px + env(safe-area-inset-bottom,0px)));opacity:0;pointer-events:none}}
  @media (prefers-reduced-motion:reduce){.fbk-fab{transition:none}}
  @media print{.fbk-fab{display:none}}
  .fbk-back{position:fixed;inset:0;z-index:120;background:rgba(16,14,44,.5);display:grid;place-items:center;padding:16px;animation:fbkFd .2s ease;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
  .fbk{position:relative;width:min(520px,100%);max-height:calc(100vh - 32px);overflow:auto;background:var(--card);color:var(--tx);border-radius:24px;padding:24px;box-shadow:0 30px 80px rgba(10,8,40,.45);animation:fbkUp .35s cubic-bezier(.2,.8,.2,1)}
  .fbk-x{position:absolute;right:12px;top:12px;width:36px;height:36px;padding:0;border-radius:10px;font-size:20px;background:var(--acl);color:var(--ac);border:0}
  .fbk-hd{display:flex;gap:14px;align-items:flex-start;padding-right:36px}
  .fbk-ic{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-size:22px;flex:none;background:linear-gradient(135deg,#6A4CF0,#2F6BEA);box-shadow:0 8px 18px rgba(70,48,207,.3)}
  .fbk h3{margin:2px 0 4px;font:600 18px/1.3 var(--f-dis,Unbounded,sans-serif)}
  .fbk p{margin:0;color:var(--mut);font-size:14px}
  .fbk-k{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:16px 0 12px}
  .fbk-k button{display:flex;gap:8px;align-items:center;justify-content:flex-start;padding:10px 12px;border-radius:12px;border:1.5px solid var(--bd);background:var(--bg);color:var(--tx);font-weight:600;font-size:14px;transition:border-color .2s,background .2s,transform .2s}
  .fbk-k button[aria-checked=true]{border-color:var(--ac);background:var(--acl);color:var(--ac);transform:translateY(-1px)}
  .fbk textarea{width:100%;box-sizing:border-box;min-height:120px;padding:12px 14px;border-radius:14px;border:1px solid var(--bd);background:var(--bg);color:inherit;font:inherit;font-size:15px;resize:vertical}
  .fbk-pg{font-size:12.5px;color:var(--mut);margin-top:8px}
  .fbk-msg{display:none;margin-top:10px;padding:10px 12px;border-radius:12px;font-size:14px}.fbk-msg.err{display:block;background:color-mix(in srgb,var(--bad) 12%,var(--card));color:var(--bad)}
  .fbk-a{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;margin-top:16px}
  .fbk-tg{display:inline-flex;gap:8px;align-items:center;color:#229ED9;font-weight:600;text-decoration:none;font-size:14px}
  .fbk-ok{text-align:center;padding:10px 4px}
  .fbk-check{width:78px;height:78px;margin:6px auto 12px;border-radius:50%;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#1FAE6E,#22A6D8);box-shadow:0 12px 30px rgba(31,174,110,.35);animation:fbkPop .55s cubic-bezier(.3,1.6,.5,1)}
  .fbk-check path{stroke-dasharray:30;stroke-dashoffset:30;animation:fbkDraw .5s .25s ease forwards}
  .fbk-ok p{margin:6px 0 16px}
  @keyframes fbkFd{from{opacity:0}}@keyframes fbkUp{from{opacity:0;transform:translateY(18px) scale(.97)}}@keyframes fbkPop{from{transform:scale(.4)}}@keyframes fbkDraw{to{stroke-dashoffset:0}}
  .bk-rep{background:transparent;border:1px solid var(--bd);color:var(--mut);width:30px;height:30px;padding:0;border-radius:9px;font-size:14px;margin-left:auto;margin-right:6px}.bk-rep:hover{color:var(--bad);border-color:var(--bad)}
  @media (max-width:420px){.fbk-k{grid-template-columns:1fr}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  const add = () => { if (!document.querySelector(".fbk-fab")) document.body.appendChild(fab); try { document.documentElement.style.setProperty("--fbk-h", Math.round(fab.getBoundingClientRect().height || 44) + "px"); } catch (e) {} };
  // v141: на телефоне кнопка не закрывает угол последней карточки: под содержимым страницы — отступ на высоту кнопки
  // (main::after) и кнопка прячется, пока страницу листают вниз; при прокрутке вверх или у конца страницы — снова видна.
  const mq = window.matchMedia ? window.matchMedia("(max-width:720px)") : { matches: false };
  let lastY = window.scrollY || 0, ticking = false;
  addEventListener("scroll", () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false; const y = window.scrollY || 0, dy = y - lastY;
      if (Math.abs(dy) < 6) return;
      const end = y + innerHeight >= document.documentElement.scrollHeight - 8;
      fab.classList.toggle("fbk-hide", mq.matches && dy > 0 && y > 80 && !end);
      lastY = y;
    });
  }, { passive: true });
  if (document.body) add(); else addEventListener("DOMContentLoaded", add);
})();
