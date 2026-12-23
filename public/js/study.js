/* v63. Мотивация и порядок в подготовке:
   • отсчёт «до экзамена N дней» с фразой дня, цель по баллам и заданиям в день, серия дней подряд;
   • избранное — звёздочка на формулах справочника, заданиях банка и уроках, отдельная вкладка «Избранное»;
   • напоминания — письма и уведомления браузера (настраиваются на главной).
   Всё хранится на сервере (/api/study), поэтому видно с любого устройства. */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const say = (m) => { try { if (typeof flash === "function") flash(m); } catch (e) {} };
  async function api(m, p, b) {
    const r = await fetch(p, { method: m, credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: b === undefined ? undefined : JSON.stringify(b) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.message || "Ошибка " + r.status), { status: r.status }); return j;
  }
  const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };
  const ST = { d: null, keys: new Set(), edit: false, favF: "all", favTasks: null, open: {}, pushBusy: false };
  window.ST_GOAL = null;
  // v65: на главной перерисовываем только свой блок (отсчёт/серия и напоминания), а не всю страницу — иначе главная «моргала» при загрузке
  const rr = () => { try { if (typeof tab === "undefined") return;
    if (tab === "home") { const el = document.getElementById("sgHome"); if (el) { const t = document.createElement("template"); t.innerHTML = window.stHomeHTML(); const n = t.content.firstElementChild;
        if (n && !el.isEqualNode(n)) { if (typeof __morph === "function") { el.className = n.className; el.removeAttribute("aria-busy"); __morph(el, n.innerHTML); } else el.replaceWith(n); } return; } }
    if ((tab === "home" || tab === "fav") && typeof render === "function") render(); } catch (e) {} };
  function take(d) { ST.d = d; window.ST_GOAL = d; ST.keys = new Set((d.favs || []).map((f) => f.key)); }
  async function load() { try { take(await api("GET", "/api/study")); rr(); } catch (e) {} }
  let loaded = false; const onPlan = () => { if (loaded) return; loaded = true; load(); };
  if (window.__plan) onPlan(); document.addEventListener("plan", onPlan);

  // ---------- дата экзамена ----------
  const EST = "2027-06-01"; // ориентир: точного расписания ЕГЭ/ОГЭ-2027 пока нет (выходит в декабре)
  const XR = (e) => (typeof window.examName === "function" ? window.examName(e) : e === "oge" ? "ОГЭ" : e === "base" ? "ЕГЭ база" : "ЕГЭ"); // v102: и ЕГЭ база; v120: и русский
  const examName = () => (ST.d && ST.d.exam === "oge" ? "ОГЭ" : ST.d && ST.d.exam === "roge" ? "ОГЭ" : "ЕГЭ"); // v120: русский — те же подписи
  const dateOf = () => (ST.d && ST.d.examDate) || EST;
  const daysLeft = () => Math.ceil((Date.parse(dateOf() + "T00:00:00+03:00") - Date.now()) / 864e5);
  const PH = {
    far: ["Впереди много времени — и это твоё главное преимущество. Начни сейчас, и в июне будет спокойно.", "Каждый день по чуть-чуть — и к экзамену формулы будут вспоминаться сами.", "Самые высокие баллы получают те, кто начал рано. Ты как раз из них."],
    mid: ["Давай работай: пара заданий сегодня — плюс балл в июне.", "Серьёзная подготовка начинается сейчас. Не откладывай на завтра.", "Реши хотя бы одну задачу второй части — они дают больше всего баллов."],
    near: ["Меньше трёх месяцев. Время решать полные варианты на время!", "Пробный ЕГЭ раз в неделю — и экзамен не застанет врасплох.", "Разбери ошибки последнего пробника — это самый быстрый рост баллов."],
    last: ["Финишная прямая! Повтори формулы и реши вариант на время.", "Осталось совсем немного. Спокойно, без паники — ты готовился.", "Каждый день сейчас на счету. Давай, ещё чуть-чуть!"],
  };
  function phrase(n) { const k = n > 180 ? "far" : n > 90 ? "mid" : n > 30 ? "near" : "last", a = PH[k], d = Math.floor(Date.now() / 864e5); return a[d % a.length]; }

  // ---------- v76: время на сайте ----------
  // Считаем только активное время ученика: вкладка открыта и за последние 2 минуты было движение мыши, касание, прокрутка или ввод.
  // Раз в минуту отправляем накопленные секунды на сервер (/api/study/time), при закрытии вкладки — остаток.
  let actAt = Date.now(), secAcc = 0;
  const poke = () => { actAt = Date.now(); };
  ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"].forEach((ev) => addEventListener(ev, poke, { passive: true, capture: true }));
  const isStu = () => !!(window.__plan && window.__plan.role === "student");
  const flushTime = (beacon) => { const s = Math.min(120, secAcc); if (!s || !isStu()) return; secAcc = 0;
    if (ST.d) ST.d.secToday = (ST.d.secToday || 0) + s;
    try { fetch("/api/study/time", { method: "POST", credentials: "same-origin", keepalive: !!beacon, headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: JSON.stringify({ s }) }).catch(() => {}); } catch (e) {} };
  setInterval(() => { if (document.visibilityState === "visible" && Date.now() - actAt < 120e3) secAcc += 15; if (secAcc >= 60) flushTime(); }, 15e3);
  addEventListener("pagehide", () => flushTime(true));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushTime(true); });

  // ---------- активность: открытый ответ/решение = задание решено ----------
  let pend = 0, pendT = 0; const seen = new Set();
  window.stAct = (n = 1) => { pend += n; clearTimeout(pendT); pendT = setTimeout(async () => { const k = pend; pend = 0; if (!k) return; try { const r = await api("POST", "/api/study/act", { n: k }); if (ST.d) { const was = ST.d.today; Object.assign(ST.d, r); if (was < ST.d.daily && r.today >= ST.d.daily) say("🎯 Цель на сегодня выполнена! Серия: " + r.streak + " " + plural(r.streak, "день", "дня", "дней")); } } catch (e) {} }, 1500); };
  // считаем только нажатие на закрытый «Ответ»/«Решение» (а не раскрытие всех ответов кнопкой)
  document.addEventListener("click", (e) => {
    const s = e.target && e.target.closest && e.target.closest("summary"), d = s && s.parentElement; if (!d || d.tagName !== "DETAILS" || d.open) return;
    const t = s.textContent || "";
    if (!/Ответ|Решение/.test(t) || typeof tab === "undefined" || !["gen", "bank", "mat", "ege", "oge", "home", "fav"].includes(tab)) return;
    const host = d.closest("li,.gx,.card,.et") || d.parentNode; const key = tab + ":" + String(host ? host.textContent : "").slice(0, 120);
    if (seen.has(key)) return; seen.add(key); if (seen.size > 2000) seen.clear(); stAct(1);
  });

  // ---------- избранное ----------
  const STAR = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  window.favStar = (kind, key, title, ref, label) => { const on = ST.keys.has(key);
    return `<button type="button" class="fav-st${on ? " on" : ""}${label ? " lb" : ""}" data-fk="${E(key)}" data-fkind="${E(kind)}" data-ft="${E(title)}" data-fr="${E(ref)}" aria-pressed="${on}" title="${on ? "Убрать из избранного" : "В избранное"}" onclick="event.stopPropagation();event.preventDefault();favToggle(this)">${STAR}${label ? `<span>${on ? "В избранном" : "В избранное"}</span>` : ""}</button>`; };
  window.favToggle = async (b) => {
    const key = b.dataset.fk, on = !ST.keys.has(key);
    const paintBtn = (v) => document.querySelectorAll(".fav-st").forEach((x) => { if (x.dataset.fk !== key) return; x.classList.toggle("on", v); x.setAttribute("aria-pressed", v); x.title = v ? "Убрать из избранного" : "В избранное"; const sp = x.querySelector("span"); if (sp) sp.textContent = v ? "В избранном" : "В избранное"; });
    if (on) ST.keys.add(key); else ST.keys.delete(key); paintBtn(on); if (on) { b.classList.add("pop"); setTimeout(() => b.classList.remove("pop"), 400); }
    try { const r = await api("POST", "/api/study/fav", { key, kind: b.dataset.fkind, title: b.dataset.ft, ref: b.dataset.fr, on }); if (ST.d) ST.d.favs = r.favs; ST.favTasks = null; say(on ? "⭐ Добавлено в избранное" : "Убрано из избранного"); if (typeof tab !== "undefined" && tab === "fav") rr(); }
    catch (e) { if (on) ST.keys.delete(key); else ST.keys.add(key); paintBtn(!on); say("⚠️ " + e.message); }
  };

  window.vFav = function () {
    if (!ST.d) { load(); return `<div class="card mut">Загружаю…</div>`; }
    const F = ST.d.favs || [], cnt = (k) => F.filter((f) => f.kind === k).length;
    const chips = [["all", "Всё", F.length], ["formula", "Формулы", cnt("formula")], ["task", "Задания", cnt("task")], ["lesson", "Уроки", cnt("lesson")]];
    const head = `<section class="fv-hero"><div><span class="fv-k">${STAR} Избранное</span><h2>Всё важное — в одном месте</h2><p>Отмечай звёздочкой формулы в справочнике, задания в банке и уроки — они соберутся здесь. Удобно повторять перед пробником и экзаменом.</p></div></section>
      <div class="fv-chips">${chips.map(([k, n, c]) => `<button class="${ST.favF === k ? "on" : ""}" onclick="fvF('${k}')">${n} <b>${c}</b></button>`).join("")}</div>`;
    if (!F.length) return `<div class="fv">${head}<div class="card fv-empty"><b>Пока пусто</b><div class="mut">Открой «ЕГЭ» или «ОГЭ» → «Теория и формулы» и нажми ☆ на нужной карточке. В «Банке заданий» звёздочка — рядом с номером задания, в «Материалах» — внизу урока.</div>
      <div class="fv-go"><button onclick="navGo('ege')">Справочник ЕГЭ</button><button onclick="navGo('bank')">Банк заданий</button><button onclick="navGo('mat')">Уроки</button></div></div></div>`;
    const show = (k) => ST.favF === "all" || ST.favF === k;
    let h = "";
    const fs = F.filter((f) => f.kind === "formula");
    if (show("formula") && fs.length) h += `<div class="fv-sec"><h3>Формулы и теоремы</h3><div class="et-g fv-g">${fs.map((f) => { let t = ""; try { t = window.EGETILE ? EGETILE(f.ref, f.key) : ""; } catch (e) {} return t || `<div class="et"><div class="et-h">${E(f.title)}${favStar("formula", f.key, f.title, f.ref)}</div><div class="mut">Карточка больше не найдена в справочнике</div></div>`; }).join("")}</div></div>`;
    const ts = F.filter((f) => f.kind === "task");
    if (show("task") && ts.length) {
      if (!ST.favTasks) { ST.favTasks = "…"; api("GET", "/api/study/fav-tasks").then((r) => { ST.favTasks = r.items; rr(); }).catch(() => { ST.favTasks = []; }); }
      const items = Array.isArray(ST.favTasks) ? ST.favTasks : [];
      h += `<div class="fv-sec"><h3>Задания</h3>${!Array.isArray(ST.favTasks) ? `<div class="card fx-sk" role="status"><span>Загружаю задания…</span><i></i><i></i><i></i><i></i></div>` : items.map((t) => `<div class="card gx fv-t"><div class="gxh"><span class="gxn">${t.n}</span><span class="mut">${XR(t.exam)} · ${E(t.id)}</span><span style="flex:1"></span>${favStar("task", "task:" + t.id, XR(t.exam) + " №" + t.n + " · " + t.id, t.id)}</div>
        <div class="gxt">${E(t.text)}</div>${t.fig && typeof figSVG === "function" ? figSVG(t.fig) : ""}${t.locked ? `<div class="mut">Ответ и решение — с тарифом Pro</div>` : `<details class="gxd"><summary>Ответ</summary><div class="gxa">${E(t.answer)}</div></details>${t.solution ? `<details class="gxd"><summary>Решение</summary><div class="gxs">${E(t.solution)}</div></details>` : ""}`}</div>`).join("")}</div>`;
    }
    const lsn = F.filter((f) => f.kind === "lesson");
    if (show("lesson") && lsn.length) h += `<div class="fv-sec"><h3>Уроки</h3>${lsn.map((f) => { const [g, i] = String(f.ref).split("|"); let b = ""; try { b = window.MAT2 && MAT2.lessonHTML ? MAT2.lessonHTML(+g, i) : ""; } catch (e) {}
      return `<details class="card mt-l fv-l"${ST.open[f.key] ? " open" : ""} ontoggle="fvO('${E(f.key)}',this.open)"><summary><b>${E(f.title)}</b><span style="flex:1"></span>${favStar("lesson", f.key, f.title, f.ref)}</summary>${b || `<div class="mut">Урок не найден</div>`}</details>`; }).join("")}</div>`;
    setTimeout(() => { try { const el = document.querySelector(".fv"); if (el && window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); else if (typeof loadKX === "function") { loadKX(); setTimeout(rr, 1500); } } catch (e) {} }, 0);
    return `<div class="fv">${head}${h || `<div class="card mut">В этом разделе избранного пока ничего нет.</div>`}</div>`;
  };
  window.fvF = (k) => { ST.favF = k; rr(); };
  window.fvO = (k, v) => { ST.open[k] = v; };

  // ---------- главная: отсчёт, цель, серия ----------
  function ring(v, max) { const p = max ? Math.min(100, Math.round((v / max) * 100)) : 0; return `<svg viewBox="0 0 42 42" class="sg-ring" aria-hidden="true"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="4.5"/><circle cx="21" cy="21" r="15.9155" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="25"/></svg>`; }
  window.stHomeHTML = function () {
    const d = ST.d; if (!d) return window.__sgPh ? window.__sgPh() : `<div id="sgHome"><section class="sg-card sg-sk" aria-busy="true" style="min-height:318px;border-radius:24px;background:var(--hero);opacity:.5"></section></div>`; // место под карточку, пока грузятся данные — без скачка вёрстки
    const n = daysLeft(), est = !d.examDate, ex = examName(), goal = d.goal || 0, mk = d.mock;
    // v65: отсчёт до экзамена — только если ученик сам указал дату (ученикам 3–8 классов он ни к чему). Без даты — серия дней и общий настрой
    const GEN = ["Каждый день по чуть-чуть — и математика станет понятной.", "Пара задач сегодня лучше, чем десять в воскресенье.", "Ошибся — открой решение. Так и учатся.", "Серия дней — лучший показатель, что ты растёшь."];
    const big = est ? `<div class="sg-n"><b>${d.streak}</b><span>${plural(d.streak, "день", "дня", "дней")} подряд${d.best > d.streak ? ` · рекорд ${d.best}` : ""}</span></div>`
      : n > 0 ? `<div class="sg-n"><b>${n}</b><span>${plural(n, "день", "дня", "дней")} до ${ex}</span></div>` : n === 0 ? `<div class="sg-n"><b>Сегодня</b><span>${ex}! Удачи, всё получится</span></div>` : `<div class="sg-n"><b>${ex}</b><span>позади — укажи новую дату</span></div>`;
    const dateTxt = (() => { try { return new Date(dateOf() + "T12:00:00+03:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return dateOf(); } })();
    const heat = `<div class="sg-heat" aria-label="Активность за 4 недели">${(d.days || []).map(([day, v]) => `<i class="${v >= d.daily ? "h3" : v >= d.daily / 2 ? "h2" : v > 0 ? "h1" : ""}" title="${day}: ${v}"></i>`).join("")}</div>`;
    const form = ST.edit ? `<form class="sg-form" onsubmit="event.preventDefault();stSave(this)">
        <label>Экзамен<select name="exam"><option value="ege"${!["oge", "base", "rege", "roge"].includes(d.exam) ? " selected" : ""}>ЕГЭ (профиль)</option><option value="base"${d.exam === "base" ? " selected" : ""}>ЕГЭ (база)</option><option value="oge"${d.exam === "oge" ? " selected" : ""}>ОГЭ</option><option value="rege"${d.exam === "rege" ? " selected" : ""}>ЕГЭ русский язык</option><option value="roge"${d.exam === "roge" ? " selected" : ""}>ОГЭ русский язык</option></select></label>
        <label>Дата экзамена<input type="date" name="examDate" value="${E(d.examDate || "")}" min="2026-01-01" max="2030-12-31"><small>Не обязательно. Укажешь — на главной появится отсчёт до экзамена.</small></label>
        <label>Цель, баллов<input type="number" name="goal" min="0" max="100" inputmode="numeric" value="${goal || ""}" placeholder="например, 80"></label>
        <label>Заданий в день<input type="number" name="daily" min="1" max="200" inputmode="numeric" value="${d.daily}"></label>
        <div class="sg-fb"><button type="submit" class="sg-w">Сохранить</button><button type="button" class="sg-g" onclick="stEdit(0)">Отмена</button></div></form>` : "";
    const cd = `<section class="sg-card"><div class="sg-main">${big}<div class="sg-ph">${E(est ? GEN[Math.floor(Date.now() / 864e5) % GEN.length] : phrase(n))}</div><div class="sg-date">${est ? `Готовишься к ОГЭ или ЕГЭ? <button class="sg-link" onclick="stEdit(1)">Укажи дату экзамена</button> — покажем, сколько осталось.` : `${dateTxt} · <button class="sg-link" onclick="stEdit(1)">изменить</button>`}</div>${form}</div>
      <div class="sg-side"><div class="sg-today">${ring(d.today, d.daily)}<div><b>${d.today} из ${d.daily}</b><span>заданий сегодня</span></div></div>
        ${est ? "" : `<div class="sg-st"><span class="sg-fire${d.streak ? " on" : ""}">🔥</span><div><b>${d.streak} ${plural(d.streak, "день", "дня", "дней")}</b><span>подряд${d.best > d.streak ? ` · рекорд ${d.best}` : ""}</span></div></div>`}
        <div class="sg-goal"><div><b>${goal ? "Цель: " + goal : "Цель не задана"}</b><span>${mk ? `последний пробник: ${mk.last}, лучший: ${mk.best}` : "пробный ЕГЭ ещё не решал"}</span></div>${goal && mk ? `<div class="sg-gb"><i style="width:${Math.min(100, Math.round((mk.best / goal) * 100))}%"></i></div>` : ""}</div>
        ${heat}<div class="sg-act"><button class="sg-w" onclick="navGo('mock')">Пробный ЕГЭ</button><button class="sg-g" onclick="stEdit(1)">Настроить цель</button></div></div></section>`;
    const o = d.notify || {}, pushOk = "serviceWorker" in navigator && "PushManager" in window;
    const perm = typeof Notification !== "undefined" ? Notification.permission : "default";
    const rem = `<section class="card sg-rem"><div class="sg-rh"><b>🔔 Напоминания</b><span class="mut">чтобы не выпадать из подготовки</span></div>
      <label class="sg-sw"><input type="checkbox" ${o.email ? "checked" : ""} onchange="stN({email:this.checked})"><span>Письмо на почту, если я не заходил <select onchange="stN({days:+this.value})" onclick="event.stopPropagation()">${[1, 2, 3, 5, 7].map((x) => `<option value="${x}"${o.days === x ? " selected" : ""}>${x} ${plural(x, "день", "дня", "дней")}</option>`).join("")}</select></span></label>
      <label class="sg-sw"><input type="checkbox" ${o.hw ? "checked" : ""} onchange="stN({hw:this.checked})"><span>Письмо за день до срока домашки</span></label>
      <div class="sg-sw sg-push"><span>Уведомления в браузере и на телефоне</span>${!pushOk ? `<small class="mut">Этот браузер не поддерживает уведомления. На iPhone — добавь сайт на экран «Домой» (iOS 16.4+).</small>` : perm === "denied" ? `<small class="mut">Уведомления запрещены в настройках браузера — разреши их для этого сайта.</small>` : o.push ? `<span class="sg-on">включены</span><button class="sg-g2" onclick="stPushTest()">Проверить</button><button class="sg-g2" onclick="stPushOff()">Выключить</button>` : `<button class="sg-w2" onclick="stPush()" ${ST.pushBusy ? "disabled" : ""}>Включить</button>`}</div>
      <div class="mut sg-sm">Напоминания приходят днём (10:00–20:00 по Москве), не чаще выбранного интервала. В каждом письме есть ссылка «Отписаться». Telegram и СМС — позже.</div></section>`;
    const html = `<div id="sgHome" class="sg-wrap">${cd}${rem}</div>`;
    // v66: запоминаем карточку на время сессии вкладки — при обновлении страницы она сразу стоит на месте, без пустой заглушки и «прыжка» блоков ниже
    try { sessionStorage.setItem("sgHomeC", String((window.__plan || {}).email || "") + "\n" + html); } catch (e) {}
    return html;
  };
  window.stEdit = (v) => { ST.edit = !!v; rr(); };
  window.stSave = async (f) => { const b = { exam: f.exam.value, examDate: f.examDate.value, goal: +f.goal.value || 0, daily: +f.daily.value || 10 }; try { take(await api("POST", "/api/study/settings", b)); ST.edit = false; say("✅ Сохранено"); } catch (e) { say("⚠️ " + e.message); } rr(); };
  window.stN = async (x) => { try { take(await api("POST", "/api/study/settings", { notify: x })); say("✅ Сохранено"); } catch (e) { say("⚠️ " + e.message); } rr(); };
  const u8 = (b64) => { const p = "=".repeat((4 - (b64.length % 4)) % 4), s = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
  window.stPush = async () => {
    if (!ST.d) return; ST.pushBusy = true; rr();
    try {
      const perm = await Notification.requestPermission(); if (perm !== "granted") throw new Error("Уведомления не разрешены");
      const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(ST.d.pushKey) });
      await api("POST", "/api/push/sub", sub.toJSON()); await load(); say("🔔 Уведомления включены");
    } catch (e) { say("⚠️ " + (e.message || "Не получилось включить уведомления")); }
    ST.pushBusy = false; rr();
  };
  window.stPushOff = async () => { try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { await api("POST", "/api/push/unsub", { endpoint: sub.endpoint }); await sub.unsubscribe(); } take(await api("POST", "/api/study/settings", { notify: { push: false } })); say("Уведомления выключены"); } catch (e) { say("⚠️ " + e.message); } rr(); };
  window.stPushTest = async () => { try { const r = await api("POST", "/api/push/test"); say(r.sent ? "Отправили тестовое уведомление" : "⚠️ Не нашли подписку этого браузера — нажми «Выключить» и включи снова"); } catch (e) { say("⚠️ " + e.message); } };

  const css = `
  .fav-st{display:inline-flex;align-items:center;gap:5px;border:0!important;background:transparent!important;box-shadow:none!important;min-width:0;min-height:0;color:var(--mut);padding:4px;border-radius:9px;cursor:pointer;line-height:1;flex:0 0 auto;transition:color .15s,transform .15s}
  .fav-st svg{fill:none}.fav-st:hover{color:#E0A200;background:rgba(245,179,1,.12)!important}.fav-st.on{color:#E0A200}.fav-st.on svg{fill:#F5B301}
  .fav-st.lb{border:1px solid var(--bd)!important;padding:6px 10px;font:600 13.5px var(--f-ui);color:var(--tx)}.fav-st.lb.on{border-color:#F5B301!important;background:rgba(245,179,1,.1)!important}
  .fav-st.pop svg{animation:fvPop .4s ease}@keyframes fvPop{40%{transform:scale(1.35) rotate(-8deg)}}
  .et-h{display:flex;align-items:flex-start;gap:6px}.et-h .fav-st{margin:-4px -4px -4px auto}
  .fv{display:grid;gap:14px}.fv-hero{border-radius:22px;padding:24px 24px 22px;color:#fff;background:linear-gradient(120deg,#4630CF,#6A4CF0 50%,#2F6BEA);box-shadow:0 14px 36px rgba(60,40,190,.28)}
  .fv-k{display:inline-flex;gap:6px;align-items:center;font:600 13px var(--f-ui);background:rgba(255,255,255,.16);border-radius:999px;padding:5px 12px}.fv-k svg{fill:#FFD54A;stroke:#FFD54A}
  .fv-hero h2{font:650 clamp(22px,3.6vw,30px)/1.2 var(--f-dis);margin:12px 0 6px;text-wrap:balance}.fv-hero p{margin:0;opacity:.92;max-width:600px}
  .fv-chips{display:flex;flex-wrap:wrap;gap:8px}.fv-chips button{border-radius:999px;padding:7px 14px;font-weight:600}.fv-chips button b{color:var(--ac);margin-left:4px}.fv-chips button.on{background:var(--ac);color:#fff;border-color:var(--ac)}.fv-chips button.on b{color:#fff}
  .fv-sec h3{font:650 17px var(--f-dis);margin:6px 0 10px}.fv-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px}.fv-empty{display:grid;gap:8px}.fv-go{display:flex;flex-wrap:wrap;gap:8px}
  .fv-l summary{display:flex;align-items:center;gap:8px;cursor:pointer}.fv-t .gxh{display:flex;align-items:center;gap:8px}
  .sg-card{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:18px;border-radius:24px;padding:24px;color:#fff;background:linear-gradient(125deg,#2C1F8F,#4A35C9 45%,#2F6BEA);box-shadow:0 16px 40px rgba(50,30,170,.3);position:relative;overflow:hidden}
  .sg-card::after{content:"";position:absolute;right:-60px;top:-80px;width:260px;height:260px;border-radius:50%;background:radial-gradient(closest-side,rgba(160,130,255,.45),transparent);pointer-events:none}
  .sg-n{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}.sg-n b{font:800 clamp(52px,9vw,78px)/.95 var(--f-dis);letter-spacing:-.03em;background:linear-gradient(180deg,#fff,#CFC6FF);-webkit-background-clip:text;background-clip:text;color:transparent}.sg-n span{font:600 19px/1.2 var(--f-dis)}.sg-n i{font-style:normal;opacity:.7}
  .sg-ph{font-size:16.5px;margin:12px 0 10px;max-width:520px;opacity:.95}.sg-date{font-size:13.5px;opacity:.82}.sg-link{background:none;border:0;color:#fff;text-decoration:underline;padding:0;font:inherit;cursor:pointer}
  .sg-side{display:grid;gap:10px;align-content:start;position:relative;z-index:1}.sg-side>div{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:10px 12px}
  .sg-side b{display:block;font:700 16px var(--f-dis)}.sg-side span{font-size:13px;opacity:.85}.sg-ring{width:46px;height:46px;flex:0 0 46px}.sg-fire{font-size:26px;filter:grayscale(1);opacity:.5}.sg-fire.on{filter:none;opacity:1}
  .sg-goal{flex-wrap:wrap}.sg-goal>div:first-child{flex:1}.sg-gb{flex-basis:100%;height:7px;border-radius:9px;background:rgba(255,255,255,.2)}.sg-gb i{display:block;height:100%;border-radius:9px;background:#fff}
  .sg-side .sg-heat{display:grid;grid-template-columns:repeat(14,1fr);gap:3px;background:none;border:0;padding:2px 0}.sg-heat i{aspect-ratio:1;border-radius:3px;background:rgba(255,255,255,.14)}.sg-heat i.h1{background:rgba(255,255,255,.4)}.sg-heat i.h2{background:rgba(255,255,255,.7)}.sg-heat i.h3{background:#fff}
  .sg-side .sg-act{background:none;border:0;padding:0;flex-wrap:wrap}.sg-w{background:#fff;color:#4630CF;border:0;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer}.sg-g{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.35);border-radius:12px;padding:10px 14px;font-weight:600;cursor:pointer}
  .sg-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px;margin-top:14px;background:rgba(255,255,255,.1);border-radius:14px;padding:12px}.sg-form label{display:grid;gap:4px;font-size:13px;font-weight:600}
  .sg-form input,.sg-form select{font:inherit;font-weight:500;border-radius:10px;border:1px solid rgba(255,255,255,.4);background:#fff;color:#1C1E3F;padding:8px 10px}.sg-form small{font-weight:400;opacity:.8;font-size:11.5px}.sg-fb{display:flex;gap:8px;align-items:end}
  .sg-rem{display:grid;gap:10px;margin:0}.sg-rh{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}.sg-sw{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;font-size:14.5px}.sg-sw input[type=checkbox]{width:18px;height:18px;accent-color:var(--ac)}
  .sg-sw select{font:inherit;border-radius:8px;padding:3px 8px;margin-left:4px;width:auto!important;display:inline-block;min-width:0}.sg-on{color:var(--good);font-weight:600}.sg-w2{background:var(--ac);color:#fff;border:0;border-radius:10px;padding:6px 14px;font-weight:600}.sg-g2{border-radius:10px;padding:5px 12px}.sg-sm{font-size:12.5px}
  .sg-wrap{display:grid;gap:16px}.sg-sk{min-height:318px;opacity:.55}
  @media (max-width:760px){.sg-card{grid-template-columns:1fr;padding:20px 18px}.sg-sk{min-height:520px}}
  .sg-n b:only-child{font-size:40px}
  `;
  const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
  // файл грузится последним: если страницу открыли сразу на этой вкладке, первая отрисовка прошла без него
  try { if (typeof tab !== "undefined" && tab === "fav" && typeof READY !== "undefined" && READY) render(); } catch (e) {}
})();
