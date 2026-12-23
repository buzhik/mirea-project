/* Визуальный слой кабинета: шапка как на лендинге, плавные переходы между вкладками,
   новый «Обзор» с диаграммами, аналитика в «Оплатах», переключатель темы. */
(function () {
  "use strict";
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const svg = (p, w = 18) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    lesson: '<path d="M5 4h10.5L19 7.5V20H5z"/><path d="M9 12l2 2 4-4"/>', pay: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.5h18M15.5 15h2"/>',
    spark: '<path d="M12 3l1.9 4.7 4.8 1.8-4.8 1.9L12 16.1l-1.9-4.7L5.3 9.5l4.8-1.8z"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.7a3.5 3.5 0 0 1 0 6.6M18.6 14.9c1.6.8 2.5 2.5 2.9 5.1"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1z"/><path d="M4 7l11-3v3M16 13.5h2"/>',
    alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.2v.1"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  };
  const short = (n) => { const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + " млн" : a >= 1e3 ? (n / 1e3).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + " тыс" : String(Math.round(n)); };
  const pl = (n, f) => f[(n % 10 == 1 && n % 100 != 11) ? 0 : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 1 : 2];
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const key = (d) => ds(d).slice(0, 7);
  const inM = (d) => d.toLocaleDateString("ru-RU", { month: "long" }).replace(/ь$/, "е").replace(/й$/, "е").replace(/т$/, "те"); // «в октябре», «в мае», «в марте»

  // ---------- Тема: по умолчанию светлая, как лендинг ----------
  const root = document.documentElement;
  const setTheme = (t) => { root.dataset.theme = t; try { localStorage.setItem("theme", t); } catch {} paintThm(); const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", t === "dark" ? "#0E0B26" : "#5A46DE"); };
  function paintThm() { const b = $("#thm"); if (!b) return; const d = root.dataset.theme === "dark";
    b.innerHTML = svg(d ? IC.sun : IC.moon, 16); b.title = d ? "Светлая тема" : "Ночная тема"; b.setAttribute("aria-label", b.title); }
  function thmBtn() { const brand = $(".brand"); if (!brand || $("#thm")) return;
    const b = document.createElement("button"); b.id = "thm"; b.className = "thm"; b.type = "button";
    b.onclick = () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"); brand.appendChild(b); paintThm(); }

  // ---------- Шапка: живой фон и прилипающее меню ----------
  const hdr = $(".hdr");
  if (hdr && !$(".hdr-fx")) { const fx = document.createElement("div"); fx.className = "hdr-fx"; fx.innerHTML = "<i></i><i></i><i></i>"; hdr.prepend(fx); }
  function stick() { const nav = $("#nav"); if (!hdr || !nav) return; hdr.style.top = -Math.max(0, nav.offsetTop - 4) + "px"; }
  let tk = false; addEventListener("scroll", () => { if (tk) return; tk = true; requestAnimationFrame(() => { tk = false; hdr && hdr.classList.toggle("stuck", scrollY > 30); }); }, { passive: true });
  addEventListener("resize", () => { stick(); knob(null); });

  // ---------- Плавающий индикатор активной вкладки ----------
  function knob(from) {
    const nav = $("#nav"), on = nav && nav.querySelector("button.on"); if (!on) return;
    let k = nav.querySelector(".navknob"); if (!k) { k = document.createElement("span"); k.className = "navknob"; nav.prepend(k); }
    const to = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    const put = (r) => { k.style.width = r.w + "px"; k.style.height = r.h + "px"; k.style.transform = `translate(${r.x}px,${r.y}px)`; };
    if (from && !RM) { k.classList.remove("mv"); put({ ...to, x: from.x, w: from.w }); void k.offsetWidth; k.classList.add("mv"); put(to); }
    else { k.classList.remove("mv"); put(to); }
  }

  // ---------- Появление вкладки и счётчики ----------
  let enterT = 0;
  const GRIDS = ".bk-grid,.et-g,.nw-dirs,.if-decks,.if-grid,.rs-cards,.rs-decks,.rs-grade,.rs-grid,.fc-decks,.mk-grid,.sh-grid,.fv-g";
  function enter() {
    const app = $("#app"); if (!app) return; app.classList.remove("enter"); void app.offsetWidth;
    [...app.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 14)));
    $$(".stats,.g2,.kpis,.qa", app).forEach((g) => [...g.children].forEach((c, j) => c.style.setProperty("--j", j)));
    // v135: плитки и разделы русского/информатики/карточек/банка тоже появляются «волной» (не дольше ~0,5 с)
    $$(":scope>.rs,:scope>.if,:scope>.hw,:scope>.fv,:scope>.mk," + GRIDS, app).forEach((g) => [...g.children].forEach((c, j) => c.style.setProperty("--j", Math.min(j, 12))));
    if (!RM) { app.classList.add("enter"); clearTimeout(enterT); enterT = setTimeout(() => app.classList.remove("enter"), 2200); }
    count(app);
  }
  function count(app) {
    $$("[data-cnt]", app).forEach((el) => { const to = +el.dataset.cnt, m = el.dataset.m; const f = (x) => (m ? money(Math.round(x)) : Math.round(x).toLocaleString("ru-RU"));
      if (RM || !to) { el.textContent = f(to); return; } const t0 = performance.now(), D = 1000;
      const st = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = f(to * e); if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); });
  }
  const skel = '<div class="skel" aria-label="Загрузка"><div></div><div class="r"><i></i><i></i><i></i><i></i></div><div></div></div>';
  // v152: скелетоны вместо «Загружаю…» — повторяют форму будущего содержимого (список ДЗ, задание, плитки банка).
  // Текст для экранного диктора остаётся (role=status); мерцание — только transform, в «меньше движения» его нет.
  window.skelHTML = function (kind, n, label) {
    const L = (w, c) => `<i class="sk-l${c ? " " + c : ""}" style="--w:${w}%"></i>`, P = (w) => `<i class="sk-p" style="--w:${w}px"></i>`;
    const sr = `<span class="sr">${E(label || "Загружаю…")}</span>`;
    let h = "";
    if (kind === "tiles") h = `<div class="sk-g">${Array.from({ length: n || 8 }, (_, i) => `<div class="sk-c"><i class="sk-sq"></i>${L(60 + (i * 17) % 35, "t")}${L(40 + (i * 13) % 30)}</div>`).join("")}</div>`;
    else if (kind === "task" || kind === "text") h = (kind === "task" ? `<div class="sk-c"><div class="sk-r"><div style="flex:1">${L(55)}${L(40, "t")}${L(30)}</div><i class="sk-o" style="--s:64px"></i></div>${L(100, "b")}</div>` : "") + Array.from({ length: n || 2 }, () => `<div class="sk-c tx">${L(30)}${L(96)}${L(88)}${L(64)}${L(100, "b")}</div>`).join("");
    else h = Array.from({ length: n || 3 }, (_, i) => `<div class="sk-c"><div class="sk-r"><div style="flex:1">${L([46, 38, 52][i % 3], "t")}${L([24, 30, 20][i % 3])}</div></div>${L(100, "b")}${P(62)}${P(84)}</div>`).join("");
    return `<div class="sk" role="status" aria-live="polite">${sr}${h}</div>`;
  };

  // ---------- Данные для диаграмм ----------
  function months(n = 6) { const now = new Date(), r = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); r.push([key(d), d.toLocaleDateString("ru-RU", { month: "short" }).replace(".", "")]); } return r; }
  const sumPay = (pred) => S.payments.filter(pred).reduce((a, p) => a + (+p.amount || 0), 0);
  function money6() { const ms = months(); return { ms, inc: ms.map(([k]) => sumPay((p) => (p.date || "").startsWith(k))), cnt: ms.map(([k]) => S.lessons.filter((l) => (l.date || "").startsWith(k)).length) }; }
  function samePeriod() { // этот месяц до сегодняшнего числа против того же отрезка прошлого месяца
    const now = new Date(), d = now.getDate(), cur = key(now), pv = key(new Date(now.getFullYear(), now.getMonth() - 1, 1)), inP = (s, k) => (s || "").startsWith(k) && +s.slice(8, 10) <= d;
    return { inc: [sumPay((p) => inP(p.date, pv)), sumPay((p) => inP(p.date, cur))], les: [S.lessons.filter((l) => inP(l.date, pv)).length, S.lessons.filter((l) => inP(l.date, cur)).length] }; }
  function trend(a, b, isMoney) { if (!a && !b) return ""; if (!a) return "";
    const p = Math.round((b - a) / a * 100); return `<span class="tr ${p > 0 ? "up" : p < 0 ? "dn" : "eq"}" title="По сравнению с тем же периодом прошлого месяца">${p > 0 ? "▲ +" : p < 0 ? "▼ " : ""}${p}%</span>`; }
  function nextMonth() { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + 1); const k = key(d);
    let due = 0; try { S.students.forEach((s) => { const r = monthRow(s, k); if (!r.pay) due += r.due; }); } catch {}
    return { k, inm: inM(d), due }; }
  const balances = () => S.students.map((s) => ({ s, b: paid(s.id) - charged(s.id) }));

  // ---------- Диаграммы ----------
  function area(vals, labels) {
    const n = vals.length, mx = Math.max(1, ...vals) * 1.18, W = 600, H = 190, X = (i) => (i + 0.5) / n * W, Y = (v) => H - 14 - v / mx * (H - 40);
    let d = `M${X(0)},${Y(vals[0])}`; for (let i = 1; i < n; i++) { const x0 = X(i - 1), x1 = X(i), y0 = Y(vals[i - 1]), y1 = Y(vals[i]), m = (x1 - x0) / 2; d += ` C${x0 + m},${y0} ${x1 - m},${y1} ${x1},${y1}`; }
    const fill = d + ` L${X(n - 1)},${H} L${X(0)},${H} Z`;
    const grid = [0.25, 0.5, 0.75].map((f) => `<line class="gl" x1="0" x2="${W}" y1="${(H - 14) - f * (H - 40)}" y2="${(H - 14) - f * (H - 40)}"/>`).join("");
    const pts = vals.map((v, i) => `<span class="pt ${i == n - 1 ? "last" : ""}" style="left:${(i + 0.5) / n * 100}%;top:${Y(v) / H * 100}%;--k:${i}" title="${E(labels[i])}: ${money(v)}"></span><span class="tip ${i == n - 1 ? "on" : ""}" style="left:${(i + 0.5) / n * 100}%;top:${Y(v) / H * 100}%">${money(v)}</span>`).join("");
    return `<div class="area"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="Доход по месяцам"><defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" style="stop-color:var(--ac)"/><stop offset="1" style="stop-color:var(--ac2)"/></linearGradient>
      <linearGradient id="ag" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--ac);stop-opacity:.28"/><stop offset="1" style="stop-color:var(--ac2);stop-opacity:0"/></linearGradient></defs>
      ${grid}<path class="fl" d="${fill}" fill="url(#ag)"/><path class="ln" d="${d}" pathLength="1"/></svg>${pts}</div>
      <div class="xl" style="--n:${n}">${labels.map((l, i) => `<span>${E(l)}<b class="xw">${short(vals[i])}</b><b class="xn">${vals[i] >= 1000 ? (vals[i] / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + "к" : vals[i]}</b></span>`).join("")}</div>`;
  }
  function vbars(vals, labels, cur = true) { const mx = Math.max(1, ...vals), sh = (v) => v >= 1000 ? (v / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + "к" : String(v);
    return `<div class="vb">${vals.map((v, i) => `<div><i class="${cur && i == vals.length - 1 ? "cur" : ""}" style="height:${Math.max(v ? 6 : 2, v / mx * 100)}%;--k:${i}">${v ? `<em>${sh(v)}</em>` : ""}</i><span>${E(labels[i])}</span></div>`).join("")}</div>`; }
  function donutSeg(parts, center, sub) { const tot = parts.reduce((a, p) => a + p.v, 0) || 1; let acc = 0;
    const segs = parts.map((p, i) => { const len = p.v / tot * 100, gap = parts.length > 1 ? 1.2 : 0; const s = `<circle class="sg" cx="21" cy="21" r="15.9155" pathLength="100" stroke="${p.c}" stroke-dasharray="${Math.max(0, len - gap)} ${100 - Math.max(0, len - gap)}" stroke-dashoffset="${-acc}" style="--k:${i}"><title>${E(p.n)}: ${money(p.v)}</title></circle>`; acc += len; return s; }).join("");
    return `<div class="dn-c"><svg viewBox="0 0 42 42" aria-label="Доли учеников в доходе"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--acl)" stroke-width="6"/>${segs}</svg><div class="ctr"><div><b>${center}</b><span>${sub}</span></div></div></div>`; }
  function ring(p, c = "var(--ac)") { return `<div class="ring"><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="16" fill="none" stroke="var(--acl)" stroke-width="5"/>${p ? `<circle class="rv" cx="21" cy="21" r="16" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${p} 100"/>` : ""}</svg><b>${p}%</b></div>`; }
  // v76: кольца прогресса как на Apple Watch (главная ученика, role.js) — каждое кольцо своя цель, вложены друг в друга
  const AR = [["#4630CF", "#7B5CFF"], ["#2F6BEA", "#5FA2FF"], ["#7C3AED", "#C084FC"], ["#0EA5E9", "#67D3FF"]];
  function arings(list) { const W = 200, sw = 17, gap = 4; let g = "", d = "";
    list.forEach(({ p }, i) => { const r = W / 2 - sw / 2 - i * (sw + gap), [c1, c2] = AR[i], f = Math.min(p, 100), ov = Math.max(0, Math.min(p - 100, 100)), a = f / 100 * 2 * Math.PI;
      d += `<linearGradient id="arg${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
      g += `<circle class="ar-tr" cx="100" cy="100" r="${r}" stroke="${c1}" stroke-width="${sw}"/>`;
      if (f > 0) g += `<circle class="ar-v" style="--k:${i}" cx="100" cy="100" r="${r}" stroke="url(#arg${i})" stroke-width="${sw}" pathLength="100" stroke-dasharray="${f} 100"/>`;
      if (ov > 0) g += `<circle class="ar-v ar-ov" style="--k:${i}" cx="100" cy="100" r="${r}" stroke="${c2}" stroke-width="${sw}" pathLength="100" stroke-dasharray="${ov} 100" filter="url(#ars)"/>`;
      else if (f > 0 && f < 100) g += `<circle class="ar-end" style="--k:${i}" cx="${(100 + r * Math.cos(a)).toFixed(2)}" cy="${(100 + r * Math.sin(a)).toFixed(2)}" r="${sw / 2}" fill="${c2}" filter="url(#ars)"/>`; });
    return `<div class="ar-r" role="img" aria-label="Кольца прогресса"><svg viewBox="0 0 200 200"><defs>${d}<filter id="ars" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="0" stdDeviation="2.2" flood-color="#100a40" flood-opacity=".45"/></filter></defs>${g}</svg></div>`; }
  // легенда к кольцам: [{name, p, sub}]
  function arLegend(items) { return items.map(({ name, p, sub }, i) => `<div class="ar-it" style="--c1:${AR[i][0]};--c2:${AR[i][1]}"><i></i><span class="n">${E(name)}</span><b>${p}%</b><span class="s">${sub}</span></div>`).join(""); }
  window.__arRings = arings; window.__arLegend = arLegend; // v76: те же кольца на главной ученика (role.js)
  function spark(vals) { if (!vals.some(Boolean)) return ""; const n = vals.length, mx = Math.max(1, ...vals); const pts = vals.map((v, i) => `${(i / (n - 1) * 100).toFixed(1)},${(34 - v / mx * 30).toFixed(1)}`).join(" ");
    return `<svg class="spk" viewBox="0 0 100 36" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="var(--good)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`; }

  // ---------- Навигация из быстрых действий ----------
  window.uiGo = function (t, focus) { tab = t; sel = null; armed = null; render(); scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" });
    if (focus) setTimeout(() => { const el = document.getElementById(focus); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "center", behavior: RM ? "auto" : "smooth" }); } }, 420); };
  window.uiObHide = function () { try { localStorage.setItem("obHide", "1"); } catch {} render(); };

  // ---------- Новый «Обзор» ----------
  function vDash2() {
    const now = new Date(), td = ds(now), tm = ds(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    const { ms, inc, cnt } = money6(), sp = samePeriod(), nm = nextMonth(), B = balances();
    const debt = B.reduce((a, x) => a + Math.min(0, x.b), 0), debtors = B.filter((x) => x.b < 0).sort((a, b) => a.b - b.b);
    const tEv = S.sched.filter((e) => e.date == td).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    const h = now.getHours(), hi = h < 5 ? "Доброй ночи" : h < 12 ? "Доброе утро" : h < 18 ? "Добрый день" : "Добрый вечер";
    const left = tEv.filter((e) => !e.done).length;
    const title = !tEv.length ? "Сегодня занятий нет" : !left ? "Все занятия на сегодня проведены 🎉" : `Сегодня ${tEv.length} ${pl(tEv.length, ["занятие", "занятия", "занятий"])}` + (left < tEv.length ? `, осталось ${left}` : "");
    const hero = `<section class="dhero" aria-label="Сегодня"><div><div class="hi">${hi}! ${cap(now.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" }))}</div>
      <div class="tt">${title}</div><div class="ev">${tEv.slice(0, 6).map((e) => `<span class="${e.done ? "dn" : ""}">${e.time || "—"} · ${E(stu(e.sid)?.name || "—")}</span>`).join("") || `<span>${S.students.length ? "Свободный день — можно подготовить варианты" : "Начните с добавления учеников"}</span>`}</div></div>
      <div class="qa"><button onclick="uiGo('students','n')">${svg(IC.user)}Ученик</button><button onclick="uiGo('lessons','lnote')">${svg(IC.lesson)}Урок</button><button onclick="uiGo('pay','pa')">${svg(IC.pay)}Оплата</button><button onclick="uiGo('gen')">${svg(IC.spark)}Вариант</button></div></section>`;

    let hide = false; try { hide = localStorage.getItem("obHide") == "1"; } catch {}
    const steps = [[S.students.length > 0, "Добавьте учеников", "students", "n"], [S.sched.length > 0, "Запишите занятия в календарь", "cal", ""], [S.lessons.length > 0, "Отметьте проведённый урок", "lessons", ""], [S.payments.length > 0, "Внесите первую оплату", "pay", "pa"]];
    const dn = steps.filter((s) => s[0]).length;
    const ob = dn < 4 && !hide ? `<div class="card"><div class="ch-h"><div><b>С чего начать</b><div class="sub">4 шага — и журнал считает всё сам</div></div><button class="del" style="color:var(--mut)" onclick="uiObHide()">Скрыть</button></div>
      <div class="ob">${ring(Math.round(dn / 4 * 100), "var(--good)")}<ol>${steps.map((s, i) => `<li class="${s[0] ? "ok" : ""}" onclick="uiGo('${s[2]}','${s[3]}')"><i>${s[0] ? "✓" : i + 1}</i>${s[1]}</li>`).join("")}</ol></div></div>` : "";

    const avs = S.students.slice(0, 5).map((s) => `<i style="background:${col(s.id)}">${E((s.name || "?")[0])}</i>`).join("");
    const kpis = `<div class="kpis">
      <div class="kpi" style="--c:var(--ac)"><div class="ic">${svg(IC.users)}</div><b data-cnt="${S.students.length}">${S.students.length}</b><div class="lb">${pl(S.students.length, ["ученик", "ученика", "учеников"])}</div>${avs ? `<div class="avs">${avs}</div>` : ""}</div>
      <div class="kpi" style="--c:var(--ac2)"><div class="ic">${svg(IC.cal)}</div>${trend(sp.les[0], sp.les[1])}<b data-cnt="${cnt[5]}">${cnt[5]}</b><div class="lb">${pl(cnt[5], ["урок", "урока", "уроков"])} в этом месяце</div></div>
      <div class="kpi" style="--c:var(--good)"><div class="ic">${svg(IC.wallet)}</div>${trend(sp.inc[0], sp.inc[1])}<b class="pos" data-cnt="${inc[5]}" data-m="1">${money(inc[5])}</b><div class="lb">получено в этом месяце</div>${spark(inc)}</div>
      <div class="kpi" style="--c:${debt < 0 ? "var(--bad)" : "var(--good)"}"><div class="ic">${svg(IC.alert)}</div><b class="${debt < 0 ? "neg" : ""}" data-cnt="${-debt}" data-m="1">${money(-debt)}</b><div class="lb">${debt < 0 ? `долг у ${debtors.length} ${pl(debtors.length, ["ученика", "учеников", "учеников"])}` : "долгов нет"}</div></div></div>`;

    const tot6 = inc.reduce((a, b) => a + b, 0), act = inc.filter(Boolean).length;
    const incCard = `<div class="card w8"><div class="ch-h"><div><b>Доход по месяцам</b><div class="sub">Оплаты за последние полгода</div></div><div style="text-align:right"><div class="big" data-cnt="${inc[5]}" data-m="1">${money(inc[5])}</div><div class="sub">в ${inM(now)}</div></div></div>
      ${tot6 ? area(inc, ms.map((m) => m[1])) : `<div class="empty"><i>📈</i>Здесь появится график, когда вы внесёте первые оплаты</div>`}
      <div class="sum"><div><span>За 6 месяцев</span><b>${money(tot6)}</b></div><div><span>В среднем за месяц</span><b>${money(act ? Math.round(tot6 / act) : 0)}</b></div><div><span title="Сумма за уроки по расписанию, которые ещё не оплачены">По расписанию в ${E(nm.inm)}</span><b>${money(nm.due)}</b></div></div></div>`;

    const byStu = S.students.map((s) => ({ n: s.name, c: col(s.id), v: S.payments.filter((p) => p.sid == s.id && ms.some(([k]) => (p.date || "").startsWith(k))).reduce((a, p) => a + (+p.amount || 0), 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const shareCard = `<div class="card w4"><div class="ch-h"><div><b>Доход по ученикам</b><div class="sub">за полгода</div></div></div>${byStu.length ? `<div class="dn-w">${donutSeg(byStu, short(tot6), "₽")}<div class="lg">${byStu.slice(0, 6).map((x) => `<div><i style="background:${x.c}"></i><span>${E(x.n)}</span><b>${Math.round(x.v / tot6 * 100)}%</b></div>`).join("")}</div></div>` : `<div class="empty"><i>🍩</i>Пока нет оплат</div>`}</div>`;

    const mxd = debtors.length ? -debtors[0].b : 1;
    const debtCard = `<div class="card"><div class="ch-h"><div><b>Долги за уроки</b><div class="sub">уроки проведены, но ещё не оплачены</div></div>${debtors.length ? `<button onclick="uiGo('pay')">К оплатам →</button>` : ""}</div>
      ${debtors.length ? `<div class="hb">${debtors.slice(0, 6).map((x, i) => `<div class="r"><span>${E(x.s.name)}</span><div class="t"><i style="width:${Math.max(4, -x.b / mxd * 100)}%;--k:${i}"></i></div><b class="neg" title="${x.s.rate > 0 ? "≈ " + Math.round(-x.b / x.s.rate) + " " + pl(Math.round(-x.b / x.s.rate), ["урок", "урока", "уроков"]) + " без оплаты" : ""}">${money(-x.b)}</b></div>`).join("")}</div>` : (S.students.length ? `<div class="empty"><i>🎉</i>Долгов нет — все проведённые уроки оплачены</div>` : `<div class="empty"><i>👥</i>Добавьте учеников — здесь будут их долги</div>`)}</div>`;

    const up = S.sched.filter((e) => !e.done && e.date >= td).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))).slice(0, 6);
    const upCard = `<div class="card"><div class="ch-h"><div><b>Ближайшие занятия</b><div class="sub">${up.length ? "по расписанию" : ""}</div></div><button onclick="uiGo('cal')">Календарь →</button></div>
      ${up.length ? `<div class="tl">${up.map((e) => { const s = stu(e.sid), d = new Date(e.date + "T12:00"), isT = e.date == td;
        return `<div class="it"><div class="wd ${isT ? "td" : ""} ${isT || e.date == tm ? "wl" : ""}"><b>${isT ? "Сегодня" : e.date == tm ? "Завтра" : d.getDate()}</b><span>${isT || e.date == tm ? (e.time || "") : d.toLocaleDateString("ru-RU", { weekday: "short", month: "short" }).replace(".", "")}</span></div>
        <div class="av" style="background:${col(e.sid)};width:36px;height:36px">${E((s?.name || "?")[0])}</div><div class="nm"><div>${E(s?.name || "—")}</div><span>${e.time || "без времени"}${s?.rate ? " · " + money(+s.rate) : ""}</span></div>${isT ? `<button class="pri" onclick="doneEv('${e.id}')">Провёл</button>` : ""}</div>`; }).join("")}</div>` : `<div class="empty"><i>🗓️</i>Нет запланированных занятий<button class="pri" style="margin-top:8px" onclick="uiGo('cal')">Записать занятие</button></div>`}</div>`;

    const lesCard = `<div class="card"><div class="ch-h"><div><b>Уроков по месяцам</b><div class="sub">всего за полгода: ${cnt.reduce((a, b) => a + b, 0)}</div></div></div>${cnt.some(Boolean) ? vbars(cnt, ms.map((m) => m[1])) : `<div class="empty"><i>📊</i>Отмечайте проведённые уроки — здесь появится статистика</div>`}</div>`;

    const pr = S.students.map((s) => ({ s, p: tp(s.id).length ? Math.round(prog(s.id).n / tp(s.id).length * 100) : 0 }));
    const avg = pr.length ? Math.round(pr.reduce((a, x) => a + x.p, 0) / pr.length) : 0;
    const prCard = `<div class="card"><div class="ch-h"><div><b>Прогресс по программе</b><div class="sub">${S.topics.length ? `тем в программе: ${S.topics.length}` : "добавьте темы во вкладке «Программа»"}</div></div><button onclick="uiGo('plan')">Программа →</button></div>
      <div class="prg">${ring(avg)}<div class="lst">${pr.slice(0, 6).map(({ s, p }) => `<div><div class="top"><span>${E(s.name)}</span><span class="mut">${p}%</span></div><div class="bar"><i style="width:${p}%;background:${col(s.id)}"></i></div></div>`).join("") || '<div class="mut">Пока нет учеников</div>'}</div></div></div>`;

    // v137: в этом предмете учеников нет, а в других есть — подсказка вместо «С чего начать»
    const sje = !S.students.length && typeof window.sjEmpty === "function" && typeof window.jRaw === "function" && window.jRaw().students.length ? window.sjEmpty("work") : "";
    return hero + (sje || ob) + kpis + `<div class="dg">${incCard}${shareCard}</div><div class="dg">${upCard}<div class="col6">${debtCard}${lesCard}</div></div><div class="dg">${prCard.replace('class="card"', 'class="card w12"')}</div>`;
  }

  // ---------- «Оплаты»: сверху сводка и диаграммы ----------
  function payTop() {
    const { ms, inc } = money6(), nm = nextMonth(), B = balances(), debt = B.reduce((a, x) => a + Math.min(0, x.b), 0);
    const mx = Math.max(1, ...B.map((x) => Math.abs(x.b)));
    return `<div class="card"><div class="ch-h"><div><b>Деньги</b><div class="sub">сводка по оплатам и балансам учеников</div></div></div>
      <div class="pa-k"><div><span>Получено в этом месяце</span><b class="pos" data-cnt="${inc[5]}" data-m="1">${money(inc[5])}</b></div><div><span title="Сумма за уроки по расписанию, которые ещё не оплачены">По расписанию в ${E(nm.inm)}</span><b data-cnt="${nm.due}" data-m="1">${money(nm.due)}</b></div><div><span>Долг учеников</span><b class="${debt < 0 ? "neg" : ""}" data-cnt="${-debt}" data-m="1">${money(-debt)}</b></div></div>
      <div class="dg pa-g" style="margin:12px 0 0"><div class="c7"><div class="sub mut" style="font-size:13px">Оплаты по месяцам</div>${vbars(inc, ms.map((m) => m[1]))}</div>
      <div class="c5"><div class="sub mut" style="font-size:13px">Баланс учеников: <span class="neg">долг</span> / <span class="pos">предоплата</span></div><div class="bal">${B.map((x, i) => `<div class="r"><span>${E(x.s.name)}</span><div class="l">${x.b < 0 ? `<i style="width:${Math.abs(x.b) / mx * 100}%;--k:${i}"></i>` : ""}</div><div class="p">${x.b > 0 ? `<i style="width:${x.b / mx * 100}%;--k:${i}"></i>` : ""}</div><b class="${x.b < 0 ? "neg" : x.b > 0 ? "pos" : "mut"}">${money(x.b)}</b></div>`).join("")}</div></div></div></div>`;
  }

  // ---------- Подключение ----------
  let last = null, wasReady = false;
  function hook() {
    if (typeof window.render !== "function" || window.render.__ui) return false;
    if (typeof window.vDash === "function") window.vDash = vDash2;
    if (typeof window.vPay === "function" && !window.vPay.__ui) { const vp = window.vPay; window.vPay = function () { const h = vp.apply(this, arguments); return S.students.length ? payTop() + h : h; }; window.vPay.__ui = 1; }
    const orig = window.render;
    window.render = function () {
      const nav = $("#nav"), on = nav && nav.querySelector("button.on"), from = on ? { x: on.offsetLeft, w: on.offsetWidth } : null;
      const r = orig.apply(this, arguments);
      try {
        const ready = typeof READY !== "undefined" && READY;
        if (!ready) { const app = $("#app"); if (app && !app.querySelector(".skel")) app.innerHTML = skel; /* v66: заглушка ставится один раз и не перерисовывается */ }
        thmBtn(); stick(); { const app = $("#app"); if (app) app.dataset.tab = tab; }
        const changed = last !== null && tab !== last;
        knob(changed ? from : null);
        if (ready && (changed || !wasReady)) enter();
        last = tab; wasReady = ready;
      } catch (e) { console.warn(e); }
      return r;
    };
    window.render.__ui = 1; window.render.__x = 1; return true;
  }
  // ---------- v135: «конфетка» — праздник верного ответа в стиле предмета ----------
  // fxWin(el, big) — всплеск значков из элемента (∑π√ у математики, буквы у русского, 0/1 и скобки у информатики) + «пружинка» самого элемента.
  // fxNo(el) — лёгкое покачивание при неверном ответе. Только transform/opacity; при «уменьшении движения» — без частиц.
  const FXP = {
    math: { g: ["∑", "π", "√", "∞", "+", "×", "="], c: ["#5A46DE", "#2F6BEA", "#8C7CFF", "#5FD3FF", "#FFB547"], f: '600 17px "Unbounded","Golos Text",sans-serif' },
    rus: { g: ["А", "Б", "Ё", "Я", "ж", "ы", "§"], c: ["#7A1F2B", "#B08A4A", "#C9A46A", "#9C3B3F", "#E3A08F"], f: 'italic 600 19px "Lora",Georgia,serif' },
    inf: { g: ["0", "1", "{}", "</>", ";", "#", "[]"], c: ["#3DDC97", "#1FB57A", "#7CF0C0", "#0E8F63", "#5FD3FF"], f: '700 15px "DejaVu Sans Mono",monospace' },
  };
  const fxPal = () => FXP[root.dataset.subj] || FXP.math;
  window.fxPal = () => fxPal().c;
  const fxEl = (el) => (typeof el === "string" ? document.querySelector(el) : el);
  function fxClass(el, c, ms) { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), ms); }
  window.fxWin = function (el, big, quiet) {
    el = fxEl(el); if (!el || !el.getBoundingClientRect) return;
    if (!quiet) fxClass(el, "fx-ok", 800);
    if (RM || !el.animate) return;
    const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    const P = fxPal(), inf = root.dataset.subj === "inf", n = big ? 30 : 16, x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
    const layer = document.createElement("div"); layer.className = "fx-layer"; layer.setAttribute("aria-hidden", "true");
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i"), glyph = i % 3 !== 2, col = P.c[i % P.c.length];
      if (glyph) { p.textContent = P.g[(i * 5 + 3) % P.g.length]; p.style.font = P.f; p.style.color = col; }
      else { p.className = "d"; p.style.background = col; }
      layer.appendChild(p);
      // веер вверх; у информатики значки «всплывают» ровнее, как вывод в терминале
      const a = (-90 + (Math.random() - 0.5) * (inf ? 110 : 160)) * Math.PI / 180, v = (big ? 150 : 95) * (0.55 + Math.random() * 0.6);
      const dx = Math.cos(a) * v * (big ? 1.6 : 1.2), dy = Math.sin(a) * v, rot = (Math.random() - 0.5) * (inf ? 40 : 300), s = 0.8 + Math.random() * 0.5;
      p.animate([
        { transform: `translate(${x0}px,${y0}px) translate(-50%,-50%) scale(.3)`, opacity: 0 },
        { transform: `translate(${x0 + dx * 0.55}px,${y0 + dy * 0.75}px) translate(-50%,-50%) rotate(${rot / 2}deg) scale(${s})`, opacity: 1, offset: 0.35 },
        { transform: `translate(${x0 + dx}px,${y0 + dy + (inf ? -20 : 70)}px) translate(-50%,-50%) rotate(${rot}deg) scale(${s * 0.85})`, opacity: 0 },
      ], { duration: 900 + Math.random() * 500, delay: Math.random() * 90, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" });
    }
    document.body.appendChild(layer); setTimeout(() => layer.remove(), 1700);
  };
  window.fxNo = function (el) { el = fxEl(el); if (el && !RM) fxClass(el, "fx-no", 450); };

  if (!hook()) addEventListener("load", hook);
  // вкладку перерисовываем сразу, чтобы новый «Обзор» и анимации появились без ожидания
  if (typeof render === "function") { try { window.render(); } catch {} }
  thmBtn(); stick();
  addEventListener("load", () => { stick(); knob(null); });
  document.fonts && document.fonts.ready.then(() => { stick(); knob(null); });
})();
