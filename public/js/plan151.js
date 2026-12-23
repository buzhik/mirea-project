/* v151. «План на сегодня» — первая карточка на главной ученика (под приветствием): 3–5 конкретных дел на день.
   Данные — GET /api/plan/today?subj=… (сервер считает план из ДЗ, банка, очереди ошибок и цели дня; ничего не хранит).
   Пункты отмечаются сами: вернулся на главную после банка/ДЗ/повтора — блок перезагружается и новые галочки «щёлкают».
   Карточка вбирает в себя «Сегодня» (открытые ДЗ): когда план загружен, карточка ДЗ ниже скрывается стилем
   (.pn ~ .td в plan151.css), а если план не загрузился — она остаётся как была. Вставка: W.plHomeHTML(subj) в role.js, rus.js, inf.js. */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };
  const STUD = () => typeof W.isStudent === "function" && W.isStudent();
  const SUBJ = () => { try { return typeof W.SUBJ === "function" ? W.SUBJ() : "math"; } catch (e) { return "math"; } };
  const RM = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const me = () => String((W.__plan || {}).email || "");
  const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const PL = (W.PL151 = { d: {}, at: {}, busy: {}, err: {} });

  async function load(subj, force) {
    if (PL.busy[subj] || (!force && PL.d[subj] && Date.now() - (PL.at[subj] || 0) < 5e3)) return;
    PL.busy[subj] = 1; PL.at[subj] = Date.now();
    try { PL.d[subj] = await W.tutorApi("GET", "/api/plan/today?subj=" + subj); PL.err[subj] = ""; }
    catch (e) { PL.err[subj] = (e && e.message) || "Ошибка"; }
    PL.busy[subj] = 0; PL.at[subj] = Date.now(); repaint(subj);
    try { document.dispatchEvent(new CustomEvent("plan151", { detail: PL.d[subj] || null })); } catch (e) {}
  }
  const boxId = (subj) => "plBox-" + subj;
  // какие пункты ученик уже видел выполненными (галочка «щёлкает» один раз — когда пункт выполнен впервые)
  const seenKey = (d) => `pl151:${me()}:${d.day}:${d.subj}`;

  function repaint(subj) {
    const el = document.getElementById(boxId(subj)); if (!el) return;
    const d = PL.d[subj], key = d ? seenKey(d) : "", seen = d ? ls.get(key) : null;
    const fresh = new Set(), first = !Array.isArray(seen);
    if (d && !first) for (const it of d.items) if (it.done && !seen.includes(it.id)) fresh.add(it.id);
    const party = !!(d && d.allDone && !first && !seen.includes("*all"));
    const t = document.createElement("template"); t.innerHTML = html(subj, fresh, party); const n = t.content.firstElementChild;
    if (!n) return;
    if (!el.isEqualNode(n)) el.replaceWith(n);
    if (d) ls.set(key, d.items.filter((x) => x.done).map((x) => x.id).concat(d.allDone ? ["*all"] : []));
    if (party && !RM()) burst(n);
  }

  const ICO = {
    hw: `<path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z"/><path d="M8 6H6.5A1.5 1.5 0 0 0 5 7.5v11A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-11A1.5 1.5 0 0 0 17.5 6H16"/><path d="m9 13 2 2 4-4"/>`,
    num: `<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>`,
    review: `<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>`,
    goal: `<path d="M12 3c1.5 3.5 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3.2 2-4 .3 1.6 1 2.4 2 2.8C11 8.5 11 6 12 3z"/>`,
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ICO.num}</svg>`;
  const CHECK = `<svg class="pn-ck" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`;
  const ARR = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
  const numName = (exam, n) => { try { const s = ((typeof GXS !== "undefined" && GXS[exam] && GXS[exam].spec) || []).find((x) => x[0] == n); if (!s) return ""; let t = String(s[1]).replace(/\s*\(развёрнутое\)/, ""); if (t.length > 46) t = t.split(/[:.(,]/)[0]; return t.length > 46 ? t.slice(0, 44) + "…" : t; } catch (e) { return ""; } };
  const BTN = { hw: "Открыть", num: "Решать", review: "Повторить", goal: "Решать" };
  const dateRu = () => { try { return new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" }); } catch (e) { return ""; } };

  function row(it, i, fresh, subj) {
    const nm = it.kind === "num" ? numName(it.exam, it.n) : "";
    const sub = [nm, it.sub].filter(Boolean).join(" · ");
    const prog = it.goal > 1 && !it.done ? `<span class="pn-pg" aria-hidden="true"><i style="transform:scaleX(${Math.max(0, Math.min(1, it.cur / it.goal)).toFixed(3)})"></i></span>` : "";
    const lab = it.done ? `${E(it.title)} — выполнено` : `${E(it.title)}: ${it.cur} из ${it.goal}`;
    const cls = `pn-i k-${it.kind}${it.done ? " ok" : ""}${fresh.has(it.id) ? " new" : ""}${it.over ? " over" : ""}`;
    const inner = `<span class="pn-dot" aria-hidden="true"><span class="pn-ic">${ico(it.kind)}</span>${CHECK}</span>
      <span class="pn-t"><b>${E(it.title)}</b><span class="pn-s">${E(sub)}</span>${prog}</span>
      ${it.done ? `<span class="pn-done">Готово</span>` : `<span class="pn-go">${it.goal > 1 ? `<span class="pn-n">${it.cur}/${it.goal}</span>` : ""}<span class="pn-gl">${BTN[it.kind] || "Открыть"}</span>${ARR}</span>`}`;
    return `<li class="${cls}" style="--k:${i}">${it.done ? `<div class="pn-r" aria-label="${lab}">${inner}</div>` : `<button class="pn-r" onclick="plGo('${E(subj)}','${E(it.id)}')" aria-label="${lab}">${inner}</button>`}</li>`;
  }

  function html(subj, fresh = new Set(), party = false) {
    const d = PL.d[subj];
    if (!d) return PL.err[subj] ? `<section id="${boxId(subj)}" class="pn" hidden></section>`
      : `<section id="${boxId(subj)}" class="card pn pn-sk" aria-busy="true"><div class="pn-h"><div><span class="pn-k">План на сегодня</span><b>Собираю план…</b></div></div><div class="pn-skl"><i></i><i></i><i></i></div></section>`;
    const n = d.items.length, k = d.done, pct = n ? k / n : 0;
    const ring = `<span class="pn-ring${d.allDone ? " full" : ""}" role="img" aria-label="Выполнено ${k} из ${n}"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="bg" cx="22" cy="22" r="18"/>${pct > 0 ? `<circle class="fg" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="${(pct * 100).toFixed(1)} 100"/>` : ""}</svg><span>${d.allDone ? "🎉" : `${k}/${n}`}</span></span>`;
    const streak = d.streak >= 2 ? `<span class="pn-st" title="Дней подряд с заданиями">🔥 ${d.streak} ${pl(d.streak, "день", "дня", "дней")} подряд</span>` : "";
    const head = d.allDone ? "План на сегодня выполнен 🎉" : k ? `Сделано ${k} из ${n} — так держать` : "Начни с первого пункта";
    const sub = d.allDone ? (d.streak >= 2 ? `Серия ${d.streak} ${pl(d.streak, "день", "дня", "дней")} продолжается. Завтра будет новый план.` : "Завтра будет новый план. Можно решать дальше — всё засчитается.")
      : !d.today && d.streak >= 2 ? "Одно решённое задание сегодня — и серия не сгорит." : `${E(d.examName)} · пункты отмечаются сами, как только решишь`;
    const hwN = d.items.filter((x) => x.kind === "hw").length, more = (d.hwOpen || 0) > hwN ? d.hwOpen - hwN : 0;
    return `<section id="${boxId(subj)}" class="card pn${d.allDone ? " all" : ""}${party ? " party" : ""}" aria-label="План на сегодня">
      <div class="pn-h"><div class="pn-hx"><span class="pn-k" title="${E(dateRu())}">План на сегодня</span><b>${head}</b><span class="pn-sub">${sub}</span>${streak}</div>${ring}</div>
      <ol class="pn-l">${d.items.map((it, i) => row(it, i, fresh, subj)).join("")}</ol>
      ${d.allDone ? `<div class="pn-a"><button class="pri" onclick="plGo('${E(subj)}','more')">Решить ещё</button><button onclick="navGo('hw')">Мои ДЗ</button></div>` : more ? `<button class="pn-more" onclick="navGo('hw')">Ещё ${more} ${pl(more, "домашнее задание", "домашних задания", "домашних заданий")} →</button>` : ""}</section>`;
  }

  /** открыть нужное место: ДЗ, номер в банке с «Решать подряд» по нерешённым, повтор ошибок */
  function openNum(exam, n) {
    try { if (W.BK) { W.BK.exam = exam; W.BK.n = 0; W.BK.my = "todo"; W.BK.run = null; } } catch (e) {}
    if (typeof W.navGo === "function") W.navGo("bank");
    setTimeout(() => { if (typeof W.bkOpen === "function") W.bkOpen(+n); if (typeof W.bkRun === "function") W.bkRun(); }, 0);
  }
  W.plGo = (subj, id) => {
    const d = PL.d[subj]; if (!d) return;
    const it = d.items.find((x) => x.id === id);
    PL.at[subj] = 0; // вернётся на главную — сразу сверимся с сервером
    const nextNum = () => d.items.find((x) => x.kind === "num" && !x.done) || d.items.find((x) => x.kind === "num");
    if (id === "more" || (it && it.kind === "goal")) { const x = nextNum(); if (x) return openNum(x.exam, x.n); if (typeof W.navGo === "function") W.navGo("bank"); return; }
    if (!it) return;
    if (it.kind === "hw") { if (typeof W.tdHw === "function") return W.tdHw(it.hwId); if (typeof W.navGo === "function") W.navGo("hw"); if (typeof W.hwOpen === "function") W.hwOpen(it.hwId); return; }
    if (it.kind === "num") return openNum(it.exam, it.n);
    if (it.kind === "review" && typeof W.rvStart === "function") W.rvStart(subj);
  };

  // праздник: искры из кольца (только transform/opacity)
  function burst(box) {
    const r = box.querySelector(".pn-ring"); if (!r) return;
    const f = document.createElement("span"); f.className = "pn-fx"; f.setAttribute("aria-hidden", "true");
    const C = ["#5A46DE", "#2F6BEA", "#14855A", "#F2B33D", "#E0527A", "#22A6D8"];
    f.innerHTML = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, d = 38 + (i % 3) * 12; return `<i style="--x:${(Math.cos(a) * d).toFixed(1)}px;--y:${(Math.sin(a) * d).toFixed(1)}px;--c:${C[i % C.length]};--r:${i * 47}deg"></i>`; }).join("");
    r.appendChild(f); setTimeout(() => f.remove(), 1200);
  }

  // окно повтора ошибок закрылось — пункт «Повторить ошибки» мог выполниться (review.js может грузиться позже — оборачиваем при показе)
  function hookReview() {
    const rvc = W.rvClose; if (typeof rvc !== "function" || rvc.__pn) return;
    W.rvClose = function () { const r = rvc.apply(this, arguments); setTimeout(() => { for (const el of document.querySelectorAll("[id^=plBox-]")) load(el.id.slice(7), true); }, 400); return r; };
    W.rvClose.__pn = 1;
  }

  /** главная ученика: карточка плана */
  W.plHomeHTML = function (subj) {
    subj = subj || SUBJ(); if (!STUD()) return "";
    hookReview();
    if (!PL.d[subj] || Date.now() - (PL.at[subj] || 0) > 5e3) setTimeout(() => load(subj, true), 0);
    return html(subj);
  };
  document.addEventListener("live", () => { PL.at = {}; for (const el of document.querySelectorAll("[id^=plBox-]")) load(el.id.slice(7), true); });
  const wake = () => { if (document.hidden) return; for (const el of document.querySelectorAll("[id^=plBox-]")) { const s = el.id.slice(7); if (Date.now() - (PL.at[s] || 0) > 20e3) load(s, true); } };
  document.addEventListener("visibilitychange", wake); addEventListener("focus", wake);
})();
