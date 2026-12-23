/* v150. Достижения ученика.
   pgHomeHTML(subj) — блок «Мои достижения» на главной (математика, русский, информатика);
   pgCheck(fresh) — всплывашка, когда получен новый значок (fresh — из ответа /api/bank/mark; без него спросим сервер);
   pgOpen() — все значки; W.pgCanvas(badge) — картинка 1080×1080 «поделиться», pgShare(id) — отправить или скачать её. */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const num = (n) => Number(n || 0).toLocaleString("ru-RU");
  const stu = () => typeof W.isStudent === "function" && W.isStudent();
  const PG = (W.PG = W.PG || { home: null, all: null, busy: false, err: "" });
  async function api(url) {
    const r = await fetch(url, { credentials: "same-origin", headers: { "x-requested-with": "tutor" } });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Ошибка " + r.status); return j;
  }
  const onHome = () => { try { return tab === "home"; } catch (e) { return false; } };
  const fmtDate = (t) => { try { return new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long" }); } catch (e) { return ""; } };

  async function loadHome() {
    if (PG.busy) return; PG.busy = true;
    try { const r = await api("/api/achievements/home"); PG.home = r; PG.err = ""; if (r.fresh && r.fresh.length) toast(r.fresh); }
    catch (e) { PG.err = e.message; PG.home = PG.home || null; }
    PG.busy = false; if (onHome() && typeof W.render === "function") W.render();
  }

  // ---------- блок на главной ----------
  const badge = (b, cls = "") => `<span class="pg-b${b.earned ? " got" : ""}${cls}" title="${E(b.title + " — " + b.desc)}"><span class="pg-bi" aria-hidden="true">${b.icon}</span><span class="pg-bt">${E(b.title)}</span></span>`;
  W.pgHomeHTML = function (subj) {
    if (!stu()) return "";
    const h = PG.home; if (!h) { if (!PG.busy && !PG.err) setTimeout(loadHome, 0); return PG.err ? "" : `<section class="card pg-home pg-sk" aria-busy="true"><div class="pg-sk-l"></div><div class="pg-sk-l s"></div></section>`; }
    const s = h.stats || {}, nx = h.next, bankGo = subj === "inf" ? "pgGoBank('inf')" : "pgGoBank()";
    const pc = nx ? Math.round((nx.value / nx.goal) * 100) : 100;
    const stats = `<div class="pg-stats"><div><b>${num(s.correct)}</b><span>${pl(s.correct, "задание решено", "задания решено", "заданий решено")} верно</span></div><div><b>${s.streak}<i aria-hidden="true">🔥</i></b><span>${pl(s.streak, "день", "дня", "дней")} подряд${s.best > s.streak ? ` · рекорд ${s.best}` : ""}</span></div><div><b>${h.earned}<small>/${h.total}</small></b><span>${pl(h.earned, "значок", "значка", "значков")}</span></div></div>`;
    const recent = h.recent && h.recent.length ? `<div class="pg-recent">${h.recent.map((b) => badge(b)).join("")}</div>` : `<div class="pg-empty">Реши первое задание в банке — и получишь значок «Первый шаг» 🎯</div>`;
    const next = nx ? `<div class="pg-next"><span class="pg-ni" aria-hidden="true">${nx.icon}</span><div class="pg-nb"><div class="pg-nt"><b>${E(nx.title)}</b><span>${E(h.hint || "")}</span></div><div class="pg-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${nx.goal}" aria-valuenow="${nx.value}" aria-label="${E(nx.desc)}"><i style="width:${pc}%"></i></div><div class="pg-nd">${E(nx.desc)}</div></div></div>` : "";
    return `<section class="card pg-home"><div class="pg-h"><div><b>Мои достижения</b><div class="mut">решай задания в банке — копи значки и серию</div></div><button class="pg-all" onclick="pgOpen()">Все значки ›</button></div>
      ${stats}${recent}${next}<div class="pg-act"><button class="pri" onclick="${bankGo}">▶ Решать в банке</button>${h.earned ? `<button onclick="pgShare()">Поделиться</button>` : ""}</div></section>`;
  };
  W.pgGoBank = (subj) => { if (subj === "inf" && typeof W.infGo === "function") { W.infGo("bank"); return; } if (typeof W.navGo === "function") W.navGo("bank"); };

  // ---------- всплывашка «новый значок» ----------
  function toast(list) {
    if (!list || !list.length) return; const b = list[0], more = list.length - 1;
    let el = document.getElementById("pgToast"); if (el) el.remove();
    el = document.createElement("div"); el.id = "pgToast"; el.className = "pg-toast"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    el.innerHTML = `<span class="pg-ti" aria-hidden="true">${b.icon}</span><div class="pg-tt"><small>Новое достижение${more ? ` · и ещё ${more}` : ""}</small><b>${E(b.title)}</b><span>${E(b.desc)}</span></div><button type="button" class="pg-tb" data-id="${E(b.id)}">Смотреть</button><button type="button" class="pg-tx" aria-label="Закрыть">×</button>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add("on"));
    el.querySelector(".pg-tb").onclick = () => { el.remove(); W.pgOpen(b.id); };
    el.querySelector(".pg-tx").onclick = () => el.remove();
    setTimeout(() => { el.classList.remove("on"); setTimeout(() => el.remove(), 400); }, 6500);
    try { if (W.fxWin) W.fxWin(el.querySelector(".pg-ti")); } catch (e) {}
  }
  W.pgCheck = async function (fresh) {
    if (!stu()) return;
    PG.home = null; PG.all = null; // сводка на главной обновится при следующем показе
    if (Array.isArray(fresh)) { toast(fresh); return; }
    try { const r = await api("/api/achievements/home"); PG.home = r; toast(r.fresh); } catch (e) {}
  };

  // ---------- все значки (окно) ----------
  W.pgOpen = async function (focus) {
    let ov = document.getElementById("pgModal"); if (ov) ov.remove();
    ov = document.createElement("div"); ov.id = "pgModal"; ov.className = "pg-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Достижения");
    ov.innerHTML = `<div class="pg-dlg"><div class="pg-dh"><b>Достижения</b><button type="button" class="pg-x" aria-label="Закрыть">×</button></div><div class="pg-db"><div class="mut" style="padding:20px 0">Загружаю…</div></div></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add("on"));
    const close = () => { ov.classList.remove("on"); setTimeout(() => ov.remove(), 200); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc); ov.addEventListener("click", (e) => { if (e.target === ov) close(); }); ov.querySelector(".pg-x").onclick = close; ov.querySelector(".pg-x").focus();
    try { PG.all = await api("/api/achievements"); } catch (e) { ov.querySelector(".pg-db").innerHTML = `<div style="color:var(--bad)">⚠️ ${E(e.message)}</div>`; return; }
    const A = PG.all, s = A.stats || {};
    const groups = Object.entries(A.groups || {}).map(([g, name]) => { const L = A.badges.filter((b) => b.group === g); if (!L.length) return "";
      return `<h4>${E(name)}</h4><div class="pg-grid">${L.map((b) => `<div class="pg-card${b.earned ? " got" : ""}${b.id === focus ? " focus" : ""}"><span class="pg-ci" aria-hidden="true">${b.icon}</span><b>${E(b.title)}</b><span class="pg-cd">${E(b.desc)}</span>
        ${b.earned ? `<span class="pg-cw">✓ получен ${E(fmtDate(b.at))}</span><button type="button" class="pg-cs" onclick="pgShare('${E(b.id)}')">Поделиться</button>` : `<div class="pg-bar sm"><i style="width:${Math.round((b.value / b.goal) * 100)}%"></i></div><span class="pg-cv">${num(b.value)} из ${num(b.goal)}</span>`}</div>`).join("")}</div>`; }).join("");
    ov.querySelector(".pg-db").innerHTML = `<div class="pg-sum"><div><b>${A.earned}</b> из ${A.total} значков</div><div><b>${num(s.correct)}</b> ${pl(s.correct, "задание", "задания", "заданий")} верно</div><div><b>${s.best}</b> ${pl(s.best, "день", "дня", "дней")} — лучшая серия</div><div><b>${s.mocks}</b> ${pl(s.mocks, "пробник", "пробника", "пробников")}</div></div>
      ${s.mastered && s.mastered.length ? `<div class="pg-mast">Освоены: ${s.mastered.map((x) => `<span>${E(x)}</span>`).join("")}</div>` : ""}${groups}`;
    const f = ov.querySelector(".pg-card.focus"); if (f) f.scrollIntoView({ block: "center" });
  };

  // ---------- карточка «поделиться» ----------
  W.pgCanvas = function (b) {
    const h = PG.home || {}, A = PG.all || {}, s = { ...(h.stats || {}), ...(A.stats || {}) }, earned = A.earned ?? h.earned ?? 0, total = A.total ?? h.total ?? 15;
    const last = ((A.badges || []).filter((x) => x.earned).sort((p, q) => q.at - p.at))[0] || (h.recent && h.recent[0]);
    const kick = b || last ? "НОВОЕ ДОСТИЖЕНИЕ" : "МОЙ ПРОГРЕСС";
    b = b || last || { icon: "📚", title: "Готовлюсь к экзамену", desc: "ОГЭ и ЕГЭ — каждый день понемногу" };
    const c = document.createElement("canvas"), S = 1080; c.width = S; c.height = S; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, "#4B36D6"); g.addColorStop(0.45, "#5A46DE"); g.addColorStop(1, "#2F6BEA"); x.fillStyle = g; x.fillRect(0, 0, S, S);
    const blob = (cx, cy, r, col) => { const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, col); rg.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = rg; x.fillRect(0, 0, S, S); };
    blob(900, 120, 420, "rgba(170,140,255,.55)"); blob(120, 980, 460, "rgba(60,190,255,.35)");
    x.strokeStyle = "rgba(255,255,255,.07)"; x.lineWidth = 2; for (let i = 0; i <= S; i += 54) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); }
    const font = (w, px, d) => `${w} ${px}px ${d ? '"Unbounded",' : ""}"Golos Text",system-ui,-apple-system,"Segoe UI",sans-serif`;
    x.fillStyle = "#fff"; x.textBaseline = "alphabetic"; x.font = font(700, 46, 1); x.fillText("Scorly", 80, 120);
    x.font = font(600, 28); x.fillStyle = "rgba(255,255,255,.75)"; x.fillText("подготовка к ОГЭ и ЕГЭ", 80, 162);
    // значок
    x.save(); x.beginPath(); x.arc(S / 2, 430, 170, 0, Math.PI * 2); x.fillStyle = "rgba(255,255,255,.16)"; x.fill(); x.lineWidth = 6; x.strokeStyle = "rgba(255,255,255,.55)"; x.stroke(); x.restore();
    x.textAlign = "center"; x.font = `170px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.fillStyle = "#fff"; x.fillText(b.icon || "🏅", S / 2, 492);
    x.font = font(600, 30); x.fillStyle = "rgba(255,255,255,.8)"; x.fillText(kick, S / 2, 680);
    x.font = font(700, 64, 1); x.fillStyle = "#fff"; x.fillText(String(b.title || "").slice(0, 26), S / 2, 760);
    x.font = font(500, 32); x.fillStyle = "rgba(255,255,255,.85)"; x.fillText(String(b.desc || "").slice(0, 52), S / 2, 812);
    // три цифры внизу
    const cells = [[num(s.correct || 0), "решено верно"], [String(s.streak || 0) + " 🔥", pl(s.streak || 0, "день подряд", "дня подряд", "дней подряд")], [earned + "/" + total, "значков"]];
    cells.forEach(([v, t], i) => { const cx = 200 + i * 340; x.fillStyle = "rgba(255,255,255,.14)"; const w = 300, hh = 130, X0 = cx - w / 2, Y0 = 880; x.beginPath(); if (x.roundRect) x.roundRect(X0, Y0, w, hh, 28); else x.rect(X0, Y0, w, hh); x.fill();
      x.fillStyle = "#fff"; x.font = font(800, 46); x.fillText(v, cx, Y0 + 62); x.font = font(500, 24); x.fillStyle = "rgba(255,255,255,.8)"; x.fillText(t, cx, Y0 + 102); });
    x.textAlign = "left"; return c;
  };
  W.pgShare = async function (id) {
    const A = PG.all, h = PG.home, b = id ? ((A && A.badges) || []).find((x) => x.id === id) || ((h && h.recent) || []).find((x) => x.id === id) : null;
    const c = W.pgCanvas(b); const blob = await new Promise((r) => c.toBlob(r, "image/png")); if (!blob) return;
    const file = new File([blob], "scorly-achievement.png", { type: "image/png" }), text = `Моё достижение в Scorly: ${b ? b.title : "готовлюсь к экзамену"}`;
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    if (typeof W.flash === "function") W.flash("Картинка сохранена — можно отправить друзьям");
  };
  // скрипт подключён с defer: главная могла отрисоваться раньше него — подгружаем сводку и перерисовываем
  const kick = () => { if (onHome() && stu() && !PG.home && !PG.busy) loadHome(); };
  setTimeout(kick, 0); addEventListener("load", kick);
})();
