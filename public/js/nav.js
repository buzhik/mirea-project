/* Навигация: у каждого раздела свой адрес (#/students, #/ege …) — обновление страницы оставляет там же;
   разделы открываются из меню по нажатию на иконку журнала. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const KEYS = () => (typeof TABS !== "undefined" ? TABS.map((t) => t[0]) : []);
  const NAME = (k) => ((typeof TABS !== "undefined" && TABS.find((t) => t[0] === k)) || [, k])[1];
  const DESC = { grp: "Ученики × номера: % решённых в ДЗ, слабые места, динамика, выгрузка в Excel", ai: "Фото или текст задачи → такие же из банка, решение и объяснение", mock: "Пробный ЕГЭ как настоящий: КИМ, бланки, таймер 3:55", fav: "Формулы, задания и уроки со звёздочкой", board: "Общая доска для занятий: рисунки, фигуры, задания из банка", chat: "Личные сообщения с учениками", hw: "Домашние задания: выдать, отметить, обсудить", cards: "Повторение формул и теорем карточками", home: "Главная и задание дня", dash: "Сводка дня, деньги и прогресс", cal: "Расписание занятий", students: "Карточки, баланс и темы", lessons: "Отметить проведённый урок", pay: "Оплаты и долги",
    plan: "Темы и задачи учеников", mat: "Уроки для 1–11 классов", oge: "Теория и задания ОГЭ", ege: "Теория и варианты ЕГЭ", bank: "Все задания по номерам с ответами", gen: "Варианты и тренажёр по номерам из банка", news: "Баллы, изменения, поступление" };
  // v120: подписи разделов для русского языка
  const DESC_RUS = { ai: "Текст задания → правило, разбор вариантов и ответ", mock: "Пробный ЕГЭ по русскому: 27 заданий, бланки, таймер", cards: "Ударения, паронимы, словарные слова и правила", ege: "Справочник ЕГЭ по русскому: все 27 заданий", oge: "Справочник ОГЭ по русскому: изложение, тест, сочинение", bank: "Задания по номерам ЕГЭ и ОГЭ с ответами и пояснениями", gen: "Варианты и тренажёр по номерам КИМ", news: "Баллы, критерии, изменения", mat: "Уроки русского для 1–11 классов" };
  const desc = (k) => (typeof window.rusOn === "function" && window.rusOn() && DESC_RUS[k]) || DESC[k] || "";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- адрес раздела ----------
  function parse() { const m = location.hash.match(/^#\/?([a-z]+)(?:\/([\w-]+))?/); if (!m || !KEYS().includes(m[1])) return null; return { t: m[1], id: m[2] || null }; }
  const want = () => "#/" + tab + (tab === "students" && sel ? "/" + sel : "");
  let last = null;
  function apply(r) { if (!r) return false; tab = r.t; sel = r.t === "students" ? r.id : null; armed = null; return true; }
  const r0 = parse(); if (r0) { try { apply(r0); } catch (e) {} }
  addEventListener("popstate", () => { const r = parse(); if (r && (r.t !== tab || (r.id || null) !== (sel || null))) { apply(r); last = tab + "/" + (sel || ""); render(); scrollTo(0, 0); } });

  // ---------- меню разделов ----------
  const cnt = (k) => { try {
    if (k === "students") return S.students.length || "";
    if (k === "cal") { const d = new Date(), t = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); const n = S.sched.filter((e) => e.date === t && !e.done).length; return n ? "сегодня " + n : ""; }
    if (k === "plan") return S.topics.length || "";
    if (k === "hw") return typeof window.hwBadge === "function" ? window.hwBadge() : "";
    if (k === "chat") return typeof window.chBadge === "function" ? window.chBadge() : "";
  } catch (e) {} return ""; };
  const STUD = () => typeof window.isStudent === "function" && window.isStudent();
  const GROUPS0 = [["Работа", ["dash", "cal", "students", "hw", "grp", "chat", "board", "lessons", "pay", "plan"]], ["Обучение", ["mat", "oge", "ege", "mock", "cards", "bank", "ai", "gen", "fav", "news"]]];
  const GROUPS1 = [["Подготовка к экзамену", ["home", "ai", "hw", "chat", "board", "mock", "ege", "oge", "fav", "cards", "mat", "bank", "gen", "news"]]];
  const LOGO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h4"/></svg>';
  function account(PL) {
    const mail = PL.email || "", fd = (t) => { try { return new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long" }); } catch (e) { return ""; } };
    const who = STUD() ? "Ученик · " : "Репетитор · ";
    const plan = who + (PL.unlimited ? "Безлимит администратора" : PL.plan === "pro" ? (PL.tierName || "Pro") + (PL.planUntil ? " до " + fd(PL.planUntil) : "") : "Бесплатный тариф");
    // v131: «Моя страница репетитора» — публичная страница /t/<адрес> (public/js/tpage.js)
    const tp = !STUD() && (window.__plan || {}).tpage && typeof window.tpageOpen === "function" ? `<button type="button" class="mn-tp" onclick="tpageOpen()"><i aria-hidden="true">🪪</i><span><b>Моя страница репетитора</b><small>Ссылка для родителей, Авито и соцсетей</small></span>${typeof window.wnTabNew === "function" && window.wnTabNew("tpage") ? `<span class="mn-new">новое</span>` : ""}</button>` : "";
    return `<div class="mn-acc">${tp}<a class="mn-card" href="/billing.html"><span class="mn-av">${E((mail[0] || "?").toUpperCase())}</span><span class="mn-who"><b>${E(mail || "Аккаунт")}</b><span>${E(plan)}</span></span></a>
      <div class="mn-links"><a href="/billing.html">Тариф и аккаунт</a>${!STUD() && (window.__plan || {}).tpage && typeof window.tpageOpen === "function" ? `<a href="#" onclick="tpageOpen();return false">Моя страница</a>` : ""}${PL.admin ? `<a href="/admin.html${PL.adminPending ? "#requests" : ""}">Управление${PL.adminPending ? ` <b class="mn-badge">${PL.adminPending}</b>` : ""}</a>` : ""}<a href="#" class="mn-wn" onclick="navMenu(0);window.whatsNew&&whatsNew(true,'all');return false">✨ Что нового${typeof window.wnUnread === "function" && window.wnUnread() ? ` <b class="mn-badge">${window.wnUnread()}</b>` : ""}</a><a href="#" onclick="feedback();return false">Сообщить об ошибке</a><a href="https://t.me/nnyakimov" target="_blank" rel="noopener">Поддержка в Telegram</a><a href="/welcome.html">О сервисе</a></div></div>`;
  }
  // v136: карточка репетитора (страница владельца /t/<адрес>) — у всех учеников сразу под разделами
  function tutorCard(PL) {
    const c = STUD() && PL.tutorCard; if (!c || !/^\/t\/[\w-]+$/.test(c.url || "")) return "";
    const ini = E((c.name || "Р").trim()[0] || "Р"), ph = c.photo && /^\/tp\/[\w.-]+$/.test(c.photo) ? `<img src="${E(c.photo)}" alt="" loading="lazy" decoding="async">` : `<i aria-hidden="true">${ini}</i>`;
    const meta = [c.exp ? `стаж ${c.exp} ${c.exp % 10 === 1 && c.exp % 100 !== 11 ? "год" : c.exp % 10 >= 2 && c.exp % 10 <= 4 && (c.exp % 100 < 10 || c.exp % 100 >= 20) ? "года" : "лет"}` : "", c.reviews ? `отзывов: ${c.reviews}` : ""].filter(Boolean).join(" · ");
    return `<div class="mn-cap">Репетитор</div><a class="mn-tc" href="${E(c.url)}" target="_blank" rel="noopener" style="--i:${99}"><span class="mn-tc-ph">${ph}</span><span class="mn-tc-t"><b>${E(c.name)}</b>${c.headline ? `<small>${E(c.headline)}</small>` : ""}${meta ? `<em>${E(meta)}</em>` : ""}</span><span class="mn-tc-go" aria-hidden="true">→</span></a>`;
  }
  function menuHTML() {
    const PL = window.__plan || {}, keys = KEYS(); let i = 0; const GROUPS = STUD() ? GROUPS1 : GROUPS0;
    const rest = keys.filter((k) => !GROUPS.some(([, g]) => g.includes(k))); // разделы, которых нет в группах, — в конец «Обучения»
    const item = (k) => `<button class="mn-i${tab === k ? " on" : ""}" style="--i:${i++}" title="${E(desc(k))}" ${tab === k ? 'aria-current="page"' : ""} onclick="navGo('${k}')"><span class="mn-ic">${typeof ico === "function" ? ico(k) : ""}</span><span class="mn-l">${E(NAME(k))}</span>${typeof window.wnTabNew === "function" && window.wnTabNew(k) ? `<span class="mn-new">новое</span>` : ""}${cnt(k) !== "" ? `<span class="mn-c">${E(cnt(k))}</span>` : ""}</button>`;
    const groups = GROUPS.map(([cap, g], gi) => { const ks = g.filter((k) => keys.includes(k)).concat(gi === GROUPS.length - 1 ? rest : []); return ks.length ? `<div class="mn-cap">${cap}</div>${ks.map(item).join("")}` : ""; }).join("");
    return `<div class="mn-bg" onclick="navMenu(0)"></div><nav class="mn-side" role="dialog" aria-modal="true" aria-label="Разделы журнала">
      <div class="mn-top"><span class="mn-logo">${LOGO}</span><span class="mn-name">Scorly<small class="mn-role">${STUD() ? "для ученика" : "для репетитора"}</small></span><button class="mn-x" onclick="navMenu(0)" aria-label="Закрыть меню" title="Закрыть (Esc)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      ${typeof window.subjSwitchHTML === "function" ? `<div class="mn-cap">Предмет</div>${window.subjSwitchHTML("mn-sj")}` : ""}${groups}${tutorCard(PL)}${account(PL)}</nav>`;
  }
  let open = false;
  // v152: панель меню двигается пальцем только влево и закрывается смахиванием; вбок не «уезжает» (раньше на iPhone
  // горизонтальный свайп сдвигал содержимое панели, и пункты меню пропадали за край экрана)
  function swipe(m) {
    if (m.__sw) return; m.__sw = 1; let x0 = 0, y0 = 0, dx = 0, mode = "";
    m.addEventListener("touchstart", (e) => { const sd = e.target.closest(".mn-side"); if (!sd || e.touches.length !== 1) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mode = ""; }, { passive: true });
    m.addEventListener("touchmove", (e) => {
      const sd = m.querySelector(".mn-side"); if (!sd || !open || e.touches.length !== 1) return;
      const x = e.touches[0].clientX - x0, y = e.touches[0].clientY - y0;
      if (!mode) { if (Math.abs(x) < 8 && Math.abs(y) < 8) return; mode = Math.abs(x) > Math.abs(y) ? "x" : "y"; if (mode === "x") sd.classList.add("drag"); }
      if (mode !== "x") return;
      e.preventDefault(); dx = Math.min(0, x); sd.style.transform = `translateX(${dx}px)`;
    }, { passive: false });
    const end = () => { const sd = m.querySelector(".mn-side"); if (mode !== "x" || !sd) { mode = ""; return; } sd.classList.remove("drag"); mode = "";
      if (dx < -Math.min(90, sd.offsetWidth * 0.3)) navMenu(0); else sd.style.transform = ""; };
    m.addEventListener("touchend", end); m.addEventListener("touchcancel", end);
  }
  window.navMenu = function (v) {
    open = v === undefined ? !open : !!v; let m = $("#mnu");
    if (!m) { m = document.createElement("div"); m.id = "mnu"; document.body.appendChild(m); }
    if (open) { m.innerHTML = menuHTML(); m.className = "show"; document.documentElement.classList.add("mn-lock"); requestAnimationFrame(() => m.classList.add("in")); const f = m.querySelector(".mn-i.on") || m.querySelector(".mn-i"); f && f.focus({ preventScroll: true }); swipe(m); }
    else { m.classList.remove("in"); document.documentElement.classList.remove("mn-lock"); const sd = m.querySelector(".mn-side"); if (sd) { sd.classList.remove("drag"); sd.style.transform = ""; } setTimeout(() => { if (!open) m.className = ""; }, 280); }
    const b = $("#mnb"); if (b) b.setAttribute("aria-expanded", open ? "true" : "false");
  };
  window.navGo = function (k) { navMenu(0); if (typeof window.uiGo === "function") { window.uiGo(k); } else { tab = k; sel = null; armed = null; render(); } scrollTo(0, 0); };
  addEventListener("keydown", (e) => { if (e.key === "Escape" && open) navMenu(0); if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); navMenu(); } });

  // кнопка-иконка и подпись текущего раздела в шапке
  // v69: название платформы — Scorly для обеих ролей
  const TITLE = () => "Scorly"; // v69: единое название платформы для обеих ролей
  window.appTitle = TITLE;
  function brand() {
    const h1 = $(".brand h1"); if (!h1) return;
    const tt = h1.querySelector(".ttl"); if (tt && tt.textContent !== TITLE()) tt.textContent = TITLE();
    // v74: надпись «Scorly» — на главную (ученику «Главная», репетитору «Обзор»)
    if (tt && !tt.__go) { tt.__go = 1; tt.setAttribute("role", "link"); tt.tabIndex = 0; tt.title = "На главную"; tt.style.cursor = "pointer";
      const go = () => window.navGo(STUD() ? "home" : "dash"); tt.addEventListener("click", go); tt.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }); }
    if (!$("#mnb")) { const svg = h1.querySelector("svg"); const b = document.createElement("button"); b.id = "mnb"; b.type = "button"; b.title = "Разделы (Ctrl+K)"; b.setAttribute("aria-label", "Открыть разделы"); b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-expanded", "false");
      b.innerHTML = `<span class="mnb-ic">${svg ? svg.outerHTML : ""}</span><span class="mnb-g" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`; if (svg) svg.remove(); b.onclick = () => navMenu(); h1.prepend(b);
      const c = document.createElement("button"); c.id = "crumb"; c.type = "button"; c.onclick = () => navMenu(); h1.appendChild(c); }
    const c = $("#crumb"); if (c) c.innerHTML = `<span class="cr-s">/</span>${typeof ico === "function" ? ico(tab) : ""}<span>${E(NAME(tab))}</span><svg class="cr-v" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
  }

  function hook() {
    if (typeof window.render !== "function" || window.render.__nav) return;
    const old = window.render;
    window.render = function () {
      const x = old.apply(this, arguments);
      try { brand(); const w = want(), k = tab + "/" + (sel || ""); if (location.hash !== w) { if (last !== null && last !== k) history.pushState(null, "", w); else history.replaceState(null, "", w); } last = k; document.title = NAME(tab) + " — " + TITLE(); } catch (e) {}
      return x;
    };
    Object.assign(window.render, old); window.render.__nav = 1;
  }
  hook(); addEventListener("load", hook);
  try { render(); } catch (e) {}
})();
