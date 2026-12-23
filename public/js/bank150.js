/* v150. Прогресс ученика в банке заданий (подключается после bank.js и help.js).
   • «Проверить ответ» отмечает задание на сервере (/api/bank/mark) и показывает новые достижения (pgCheck из progress150.js);
   • фильтр «Все / Не решал / Решено / Ошибки», полоска прогресса на плитке номера, отметка «решено / ошибка» у задания;
   • «Решать подряд» (bkRun) — нерешённые задания номера по одному;
   • удобный ввод числового ответа на телефоне (цифровая клавиатура, кнопки «−» и «,»).
   Хуки в bank.js: bkTileProg, bkMyTag, bkMyBar, bkRunView и параметр my в запросе списка. */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const num = (n) => Number(n || 0).toLocaleString("ru-RU");
  const stu = () => typeof W.isStudent === "function" && W.isStudent();
  const BK = () => W.BK || {};
  const onBank = () => { try { return tab === "bank"; } catch (e) { return false; } };
  const rr = () => { if (onBank() && typeof W.render === "function") W.render(); };
  async function api(method, url, body) {
    const r = await fetch(url, { method, credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Ошибка " + r.status); return j;
  }
  /** код задания → экзамен и номер: E01-0001 → ege №1, RO02-… → roge №2, IO05-… → ioge №5 */
  const PFX = [["IO", "ioge"], ["IE", "iege"], ["RE", "rege"], ["RO", "roge"], ["O", "oge"], ["B", "base"], ["E", "ege"]];
  function where(id) { const s = String(id || "").toUpperCase(); for (const [p, ex] of PFX) if (s.startsWith(p) && /^\d\d-/.test(s.slice(p.length))) return { exam: ex, n: +s.slice(p.length, p.length + 2) }; return null; }

  // ---------- прогресс по номерам ----------
  const PR = (W.BKP = W.BKP || { by: {}, busy: {} }); // exam → { n: { solved, correct, wrong, total, avail } }
  async function loadProg(ex, force) {
    if (!stu() || PR.busy[ex] || (PR.by[ex] && !force)) return; PR.busy[ex] = 1;
    try { const r = await api("GET", "/api/bank/progress?exam=" + encodeURIComponent(ex)); PR.by[ex] = r.nums || {}; } catch (e) { PR.by[ex] = PR.by[ex] || {}; }
    PR.busy[ex] = 0; rr();
  }
  const progOf = (ex, n) => (PR.by[ex] || {})[n] || null;
  W.bkTileProg = (ex, n) => {
    if (!stu()) return ""; if (!PR.by[ex]) { setTimeout(() => loadProg(ex), 0); return ""; }
    const p = progOf(ex, n); if (!p || !p.avail) return "";
    const a = Math.min(100, Math.round((p.correct / p.avail) * 100)), w = Math.min(100 - a, Math.round((p.wrong / p.avail) * 100));
    const full = p.correct >= p.avail;
    return `<span class="bp-tile${full ? " full" : ""}" aria-label="Решено верно ${p.correct} из ${p.avail}"><span class="bp-bar"><i class="ok" style="width:${a}%"></i><i class="no" style="width:${w}%"></i></span><span class="bp-cap">${p.solved ? `${full ? "✓ " : ""}<b>${num(p.correct)}</b> из ${num(p.avail)}${p.wrong ? ` · <em>${p.wrong} ${pl(p.wrong, "ошибка", "ошибки", "ошибок")}</em>` : ""}` : "ещё не решал"}</span></span>`;
  };
  W.bkMyTag = (t) => (!stu() || !t || !t.my ? "" : t.my === "done" ? `<span class="bp-my done" title="Решено верно">✓ Решено</span>` : `<span class="bp-my wrong" title="Последний ответ неверный">✗ Ошибка</span>`);

  // ---------- чипы фильтра и «Решать подряд» ----------
  const CHIPS = [["", "Все"], ["todo", "Не решал"], ["done", "Решено"], ["wrong", "Ошибки"]];
  W.bkMyBar = () => {
    if (!stu()) return ""; const B = BK(), ex = B.exam, n = B.n; if (!PR.by[ex]) setTimeout(() => loadProg(ex), 0);
    const p = progOf(ex, n), cnt = p ? { "": p.avail, todo: Math.max(0, p.avail - p.solved), done: p.correct, wrong: p.wrong } : {};
    const pc = p && p.avail ? Math.round((p.correct / p.avail) * 100) : 0;
    return `<div class="bp-row"><div class="bp-chips" role="tablist" aria-label="Мой прогресс">${CHIPS.map(([k, t]) => `<button role="tab" class="bp-chip${(B.my || "") === k ? " on" : ""}${k ? " " + k : ""}" aria-selected="${(B.my || "") === k}" onclick="bkMy('${k}')">${t}${p ? ` <b>${num(cnt[k])}</b>` : ""}</button>`).join("")}</div>
      <div class="bp-side">${p ? `<span class="bp-pc" title="Решено верно ${p.correct} из ${p.avail}"><span class="bp-ring" style="--p:${pc}"></span>${pc}%</span>` : ""}<button class="pri bp-run" onclick="bkRun()" ${p && p.avail && p.solved >= p.avail && !p.wrong ? "disabled" : ""}>▶ Решать подряд</button></div></div>`;
  };
  W.bkMy = (k) => { const B = BK(); B.my = ["todo", "done", "wrong"].includes(k) ? k : ""; B.page = 1; if (typeof W.bkPer === "function") W.bkPer(B.per); };

  // ---------- «Решать подряд» ----------
  // очередь — нерешённые задания номера (сначала «Не решал», потом «Ошибки»); пропущенные в этой серии не показываем
  async function runLoad() {
    const B = BK(), R = B.run; if (!R) return; R.loading = true; rr();
    try {
      const get = (my) => api("GET", `/api/bank/list?${new URLSearchParams({ exam: R.exam, n: R.n, my, page: 1, per: B.full ? 50 : 20 })}`);
      let L = await get("todo"), items = (L.items || []).filter((x) => !R.skip.has(x.id) && !R.seen.has(x.id));
      if (!items.length) { const L2 = await get("wrong"); items = (L2.items || []).filter((x) => !R.skip.has(x.id) && !R.seen.has(x.id)); R.left = (L.total || 0) + (L2.total || 0); }
      else R.left = (L.total || 0);
      if (BK().run !== R) return; R.q = items; R.i = 0; R.err = "";
    } catch (e) { R.err = e.message; }
    R.loading = false; rr(); setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0);
  }
  W.bkRun = () => { const B = BK(); if (!B.n) return; B.run = { exam: B.exam, n: B.n, q: [], i: 0, ok: 0, bad: 0, skip: new Set(), seen: new Set(), res: {}, left: 0, loading: true, t0: Date.now() }; runLoad(); };
  W.bkRunStop = () => { const B = BK(); B.run = null; loadProg(B.exam, true); if (typeof W.bkPer === "function") W.bkPer(B.per); else rr(); };
  W.bkRunNext = (skip) => { const R = BK().run; if (!R) return; const t = R.q[R.i]; if (t) { (skip && R.res[t.id] === undefined ? R.skip : R.seen).add(t.id); }
    R.i++; if (R.i >= R.q.length) runLoad(); else { rr(); window.scrollTo({ top: 0, behavior: "smooth" }); } };
  W.bkRunView = (card) => {
    const B = BK(), R = B.run, X = typeof examShort === "function" ? examShort(R.exam) : R.exam;
    if (R.exam !== B.exam || R.n !== B.n) { B.run = null; return ""; }
    const done = R.ok + R.bad, p = progOf(R.exam, R.n);
    const head = `<div class="card bp-runh" id="bkTop"><div class="bp-rt"><div><span class="bp-kick">▶ Решать подряд</span><h2>${E(X)} · №${R.n}</h2><div class="mut">${R.loading ? "Подбираю задания…" : R.left ? `Осталось ${num(R.left)} ${pl(R.left, "задание", "задания", "заданий")} без верного ответа` : "Нерешённых заданий не осталось"}</div></div><button onclick="bkRunStop()">Завершить</button></div>
      <div class="bp-rs"><span class="ok">✓ ${R.ok} верно</span><span class="no">✗ ${R.bad} с ошибкой</span>${p ? `<span>всего в номере: ${num(p.correct)} из ${num(p.avail)}</span>` : ""}</div>
      ${p && p.avail ? `<div class="bp-rbar"><i style="width:${Math.min(100, Math.round((p.correct / p.avail) * 100))}%"></i></div>` : ""}</div>`;
    if (R.err) return head + `<div class="card" style="color:var(--bad)">⚠️ ${E(R.err)}</div>`;
    if (R.loading && !R.q.length) return head + `<div class="card mut bp-wait">Загружаю задание…</div>`;
    const t = R.q[R.i];
    if (!t) return head + `<div class="card bp-fin"><div class="bp-fin-i">${R.ok ? "🎉" : "👍"}</div><h3>${done ? `Серия завершена: ${R.ok} из ${done} верно` : "Все задания номера уже решены"}</h3><p class="mut">${R.bad ? "Задания с ошибками собраны во вкладке «Ошибки» — вернитесь к ним, когда посмотрите решения." : "Отличная работа! Выберите следующий номер или повторите решённое."}</p><div class="bp-fin-b">${R.bad ? `<button class="pri" onclick="bkRunStop();bkMy('wrong')">Разобрать ошибки</button>` : ""}<button onclick="bkRunStop()">К списку заданий</button><button onclick="bkRunStop();bkBack()">Все номера</button></div></div>`;
    const op = B.open; B.open = false; let html; try { html = card(t); } finally { B.open = op; }
    const r = R.res[t.id], pos = R.i + 1;
    return head + `<div class="bp-step mut">Задание ${pos} из ${R.q.length} в этой подборке</div><div class="bk-list bk-run">${html}</div>
      <div class="bp-nav"><button onclick="bkRunNext(1)">${r === undefined ? "Пропустить" : "Отложить"}</button><button class="${r !== undefined ? "pri" : ""}" onclick="bkRunNext()">Дальше →</button></div>`;
  };
  // переход к другому номеру или экзамену — серия заканчивается
  for (const f of ["bkOpen", "bkBack", "bkExam"]) { const o = W[f]; if (typeof o === "function" && !o.__bp) { W[f] = function () { const B = BK(); B.run = null; if (f !== "bkOpen") B.my = ""; return o.apply(this, arguments); }; W[f].__bp = 1; } }

  // ---------- отметка после «Проверить ответ» ----------
  async function mark(id, sub, ok) {
    const w = where(id); if (!w || !stu()) return;
    let r; try { r = await api("POST", "/api/bank/mark", { exam: w.exam, n: w.n, id, ok }); } catch (e) { return; }
    if (r.progress) { (PR.by[w.exam] = PR.by[w.exam] || {})[w.n] = r.progress; }
    const B = BK(), it = B.list && (B.list.items || []).find((x) => x.id === r.id); if (it) it.my = r.my;
    const R = B.run; if (R) { const was = R.res[r.id]; if (was === undefined) { R.res[r.id] = ok; if (ok) R.ok++; else R.bad++; } else if (!was && ok) { R.res[r.id] = true; R.ok++; R.bad--; } if (ok && was !== true) R.left = Math.max(0, R.left - 1); }
    // метка у карточки и чипы — без полной перерисовки (сохраняется набранный текст и прокрутка)
    try {
      const el = document.getElementById("hp-" + (id + ":" + (sub || 0)).replace(/[^A-Za-z0-9]/g, "_")), c = el && el.closest(".bk-card");
      if (c) { c.querySelectorAll(".bp-my").forEach((x) => x.remove()); const idEl = c.querySelector(".bk-id"); if (idEl) idEl.insertAdjacentHTML("afterend", W.bkMyTag({ my: r.my })); }
      const bar = document.querySelector(".bp-row"); if (bar && !R) bar.outerHTML = W.bkMyBar();
    } catch (e) {}
    if (R) rr();
    if (typeof W.pgCheck === "function") W.pgCheck(r.fresh || []);
  }
  function wrap() {
    const o = W.hpCheck; if (typeof o !== "function" || o.__bp) return !!o;
    W.hpCheck = async function (k) {
      const res = await o.apply(this, arguments);
      try { const S = (W.HP || {})[k]; if (S && !S.err && (S.check === true || S.check === false) && (S.ctx || {}).src === "bank") { const [id, sub] = String(k).split(":"); mark(id, sub, S.check); } } catch (e) {}
      fixInputs();
      return res;
    };
    W.hpCheck.__bp = 1; return true;
  }
  if (!wrap()) addEventListener("load", wrap);
  W.bkMark = (id, ok) => mark(String(id || "").toUpperCase(), 0, !!ok); // для тренажёров со своей проверкой (информатика)

  // ---------- числовой ответ на телефоне ----------
  const coarse = () => { try { return matchMedia("(pointer: coarse), (max-width: 600px)").matches; } catch (e) { return false; } }; // телефон или узкое окно
  const NUMRX = /^\s*[-−]?\d+([.,]\d+)?(\s*[;|]\s*[-−]?\d+([.,]\d+)?)*\s*$/;
  function answerOf(id) {
    const B = BK(), all = [...((B.list && B.list.items) || []), ...((B.run && B.run.q) || [])], [tid, sub] = String(id).split(":");
    const t = all.find((x) => x.id === tid); if (!t) return null;
    if (t.block) { const q = (t.block.tasks || []).find((x) => String(x.n) === String(sub)); return q ? q.answer : null; }
    return t.answer;
  }
  function fixInputs() {
    if (!stu() && !document.querySelector(".bk")) return;
    document.querySelectorAll(".bk .hp-chk input[id$='-a']:not([data-bp])").forEach((inp) => {
      inp.setAttribute("data-bp", "1"); inp.setAttribute("enterkeyhint", "done"); inp.setAttribute("autocapitalize", "off"); inp.setAttribute("spellcheck", "false");
      const wrapEl = inp.closest(".hp-wrap"), key = wrapEl ? wrapEl.id.replace(/^hp-/, "") : ""; // hp-E01_0001_0 → E01-0001:0
      const m = key.match(/^([A-Za-z]+\d\d)_(\d{4}|F\d+_\d+)_(\d+)$/); if (!m) return;
      const id = m[1] + "-" + m[2].replace(/_/, ".") + ":" + m[3], ans = answerOf(id);
      if (ans == null || !NUMRX.test(String(ans)) || /^r/i.test(m[1])) return;
      inp.setAttribute("inputmode", "decimal"); inp.classList.add("bp-num");
      if (coarse() && !inp.parentNode.querySelector(".bp-keys")) {
        inp.insertAdjacentHTML("afterend", `<span class="bp-keys" aria-label="Знаки"><button type="button" data-k="-" aria-label="Минус">−</button><button type="button" data-k="," aria-label="Запятая">,</button></span>`);
      }
    });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".bp-keys button"); if (!b) return; e.preventDefault();
    const inp = b.closest(".hp-chk").querySelector("input"); if (!inp) return; const k = b.dataset.k;
    if (k === "-") inp.value = inp.value.startsWith("-") ? inp.value.slice(1) : "-" + inp.value;
    else if (!inp.value.includes(",")) inp.value += ",";
    inp.focus({ preventScroll: true }); try { const L = inp.value.length; inp.setSelectionRange(L, L); } catch (er) {}
  });
  let raf = 0; const mo = new MutationObserver(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; if (onBank()) fixInputs(); }); });
  const start = () => { if (document.body) mo.observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else addEventListener("DOMContentLoaded", start);
  if (onBank()) setTimeout(rr, 0); // defer: банк мог отрисоваться раньше этого скрипта
})();
