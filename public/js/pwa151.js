/* v151. «Установи Scorly на телефон — открывай в одно касание».
   Ненавязчивая подсказка ученику после того, как он начал заниматься: со 2-го визита или после первого решённого задания
   (никогда — на первом экране первого визита). Android и Chrome на компьютере — системное окно установки (beforeinstallprompt),
   iPhone/iPad в Safari — короткая инструкция «Поделиться → На экран „Домой“» с картинкой. Не показывается, если приложение уже
   открыто с главного экрана (display-mode: standalone / navigator.standalone) или установлено; «Не сейчас»/✕/Esc — тишина на 14 дней. */
(function () {
  "use strict";
  const W = window, K = "pwa151:", DAY = 864e5, SNOOZE = 14 * DAY;
  const ls = { get: (k) => { try { return localStorage.getItem(K + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(K + k, String(v)); } catch (e) {} } };
  const standalone = () => { try { return matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true; } catch (e) { return false; } };
  const ua = navigator.userAgent || "";
  const iPad = () => /iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const iOS = () => /iPhone|iPod/.test(ua) || iPad();
  const iosSafari = () => iOS() && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|YaBrowser|OPiOS|GSA\//.test(ua);
  const STUD = () => typeof W.isStudent === "function" && W.isStudent();
  const onHome = () => { try { return typeof tab !== "undefined" ? tab === "home" : /^#?(\/home)?$/.test(location.hash); } catch (e) { return false; } };
  let deferred = null, solved = !!ls.get("solved"), timer = 0;

  // визиты: один раз за сессию браузера
  let visits = +ls.get("v") || 0;
  try { if (!sessionStorage.getItem(K + "s")) { sessionStorage.setItem(K + "s", "1"); visits++; ls.set("v", visits); } } catch (e) {}
  const firstVisit = visits <= 1;

  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; schedule(); });
  addEventListener("appinstalled", () => { ls.set("installed", Date.now()); hide(); });
  // первое решённое задание: «План на сегодня» (plan151.js) сообщает, сколько решено сегодня
  document.addEventListener("plan151", (e) => { if (e.detail && e.detail.today > 0) { solved = true; ls.set("solved", 1); schedule(); } });

  function allowed() {
    if (standalone() || ls.get("installed")) return false;
    const d = +ls.get("dismiss") || 0; if (d && Date.now() - d < SNOOZE) return false;
    if (!STUD() || !onHome()) return false;
    if (firstVisit && !solved) return false; // первый визит — только после первого решённого задания
    if (!deferred && !iosSafari()) return false; // браузер не предлагает установку — молчим
    if (document.querySelector(".iw, [role=dialog][aria-modal=true], dialog[open], #pgDlg")) return false; // поверх других окон не лезем
    return true;
  }
  function schedule(ms = 3500) { clearTimeout(timer); timer = setTimeout(() => { if (allowed()) show(); }, ms); }
  addEventListener("hashchange", () => schedule(2500));
  addEventListener("load", () => schedule(4000));

  const ICON = `<img class="iw-ic" src="/icons/icon-192.png" alt="" width="48" height="48">`;
  const SHARE = `<svg viewBox="0 0 34 34" aria-hidden="true"><rect x="1" y="1" width="32" height="32" rx="9" fill="var(--acl)"/><g fill="none" stroke="#2F7BF6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7v13M12.5 11.5 17 7l4.5 4.5"/><path d="M12 15h-2v11h14V15h-2"/></g></svg>`;
  const ADD = `<svg viewBox="0 0 34 34" aria-hidden="true"><rect x="1" y="1" width="32" height="32" rx="9" fill="var(--acl)"/><g fill="none" stroke="var(--tx)" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="16" height="16" rx="4"/><path d="M17 13v8M13 17h8"/></g></svg>`;
  const ARROW = `<svg class="iw-ar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v15M6 13l6 6 6-6"/></svg>`;

  function show() {
    if (document.querySelector(".iw")) return;
    const ios = !deferred && iosSafari();
    let pc = false; try { pc = !ios && matchMedia("(pointer: fine)").matches && !/Android|Mobile/.test(ua); } catch (e) {}
    const el = document.createElement("div"); el.className = "iw"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", pc ? "Установить Scorly как приложение" : "Установить Scorly на телефон");
    const title = pc ? `<b>Установи Scorly как приложение</b><span>Открывай в одно нажатие — отдельным окном, без поиска вкладки.</span>` : `<b>Установи Scorly на телефон</b><span>Открывай в одно касание — как обычное приложение, без поиска вкладки.</span>`;
    el.innerHTML = `<div class="iw-r">${ICON}<div class="iw-t">${title}</div><button class="iw-x" data-a="x" aria-label="Закрыть">✕</button></div>
      ${ios ? `<div class="iw-ios"><div class="iw-st">${SHARE}<span>1. Нажми <b>«Поделиться»</b> ${iPad() ? "вверху" : "внизу"} экрана Safari</span></div><div class="iw-st">${ADD}<span>2. Выбери <b>«На экран „Домой“»</b> и нажми «Добавить»</span></div></div>
        <div class="iw-a iw-ai">${iPad() ? "<span></span>" : ARROW}<button data-a="x">Понятно</button></div>`
        : `<div class="iw-a"><button data-a="x">Не сейчас</button><button class="pri" data-a="go">Установить</button></div>`}`;
    el.addEventListener("click", async (e) => {
      const a = e.target.closest("[data-a]"); if (!a) return;
      if (a.dataset.a === "x") { ls.set("dismiss", Date.now()); return hide(); }
      if (a.dataset.a === "go" && deferred) {
        const d = deferred; deferred = null;
        try { await d.prompt(); const r = d.userChoice ? await d.userChoice : null; if (r && r.outcome === "accepted") ls.set("installed", Date.now()); else ls.set("dismiss", Date.now()); } catch (er) { ls.set("dismiss", Date.now()); }
        hide();
      }
    });
    document.body.appendChild(el);
  }
  function hide() {
    const el = document.querySelector(".iw"); if (!el) return;
    let rm = false; try { rm = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    if (rm) return el.remove(); el.classList.add("out"); setTimeout(() => el.remove(), 220);
  }
  addEventListener("keydown", (e) => { if (e.key === "Escape" && document.querySelector(".iw")) { ls.set("dismiss", Date.now()); hide(); } });
  W.pwa151 = { allowed: () => allowed(), state: () => ({ visits, solved, deferred: !!deferred, ios: iosSafari(), standalone: standalone() }) };
})();
