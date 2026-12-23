/* v146. «Работа над ошибками» у ученика: блок «Повторить ошибки (N)» на главной каждого предмета и окно повтора.
   Задания банка, в которых ученик ошибся в ДЗ или пробнике, сервер держит в очереди и планирует по FSRS (server/src/review.js):
   верный ответ — следующий повтор через 3 дня, потом дольше; ошибка — снова завтра. Блок сам себя обновляет (без перерисовки
   главной), окно повтора — поверх страницы (живые обновления главной его не сбрасывают). Только переменные темы — живёт
   в «математике», «Словаре» и «Терминале», в светлой и тёмной теме. */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };
  const STUD = () => typeof W.isStudent === "function" && W.isStudent();
  const SUBJ = () => { try { return typeof W.SUBJ === "function" ? W.SUBJ() : "math"; } catch (e) { return "math"; } };
  const api = (m, u, b) => W.tutorApi(m, u, b);
  const RV = (W.RV = { d: {}, busy: {}, err: {}, at: {}, s: null });
  const days = (t) => Math.max(1, Math.round((t - Date.now()) / 864e5));
  const when = (t) => { const d = days(t); return d === 1 ? "завтра" : `через ${d} ${pl(d, "день", "дня", "дней")}`; };

  async function load(subj, force) {
    if (RV.busy[subj] || (!force && RV.d[subj] && Date.now() - RV.at[subj] < 60e3)) return; RV.busy[subj] = 1; RV.at[subj] = Date.now();
    try { RV.d[subj] = await api("GET", "/api/review?subj=" + subj); RV.err[subj] = ""; RV.at[subj] = Date.now(); } catch (e) { RV.err[subj] = e.message || "Ошибка"; RV.at[subj] = Date.now(); }
    RV.busy[subj] = 0; repaint(subj);
  }
  const boxId = (subj) => "rvBox-" + subj;
  function repaint(subj) {
    const el = document.getElementById(boxId(subj)); if (!el) return;
    const t = document.createElement("template"); t.innerHTML = html(subj); const n = t.content.firstElementChild;
    if (!n) { el.replaceWith(document.createComment("rv")); return; } if (!el.isEqualNode(n)) el.replaceWith(n);
  }
  function html(subj) {
    const d = RV.d[subj];
    if (!d) return `<div id="${boxId(subj)}" class="rv rv-sk" aria-hidden="true"></div>`;
    if (!d.total) return `<div id="${boxId(subj)}" hidden></div>`; // ошибок не было — блока нет
    if (!d.due) return `<div id="${boxId(subj)}" class="rv rv-ok card"><span class="rv-ic ok" aria-hidden="true">✓</span><div class="rv-t"><b>Ошибки повторены</b><span class="mut">В очереди ${d.total} ${pl(d.total, "задание", "задания", "заданий")}${d.next ? ` · следующее — ${when(d.next)}` : ""}</span></div></div>`;
    const tags = [...new Set(d.items.map((x) => x.label))].slice(0, 4).map((x) => `<i>${E(x)}</i>`).join("");
    return `<div id="${boxId(subj)}" class="rv card" data-due="${d.due}"><span class="rv-ic" aria-hidden="true">↻</span>
      <div class="rv-t"><b>Повторить ошибки (${d.due})</b><span class="mut">Задания из ДЗ и пробников, где был неверный ответ. Верно — вернётся реже, ошибка — завтра снова.</span>${tags ? `<span class="rv-tags">${tags}</span>` : ""}</div>
      <button class="pri rv-go" onclick="rvStart('${subj}')">Повторить</button></div>`;
  }
  /** главная ученика: блок по предмету */
  W.rvHomeHTML = function (subj) {
    subj = subj || SUBJ(); if (!STUD()) return "";
    // запрос лёгкий: при каждом показе главной (не чаще раза в 5 с) сверяемся с сервером — ДЗ или пробник могли только что сдать
    if (!RV.d[subj] || Date.now() - (RV.at[subj] || 0) > 5e3) setTimeout(() => load(subj, true), 0);
    return html(subj);
  };
  document.addEventListener("live", () => { RV.at = {}; });
  // вернулись во вкладку браузера — обновить блок, если он на экране
  const wake = () => { if (document.hidden) return; for (const el of document.querySelectorAll("[id^=rvBox-]")) { const subj = el.id.slice(6); if (Date.now() - (RV.at[subj] || 0) > 30e3) load(subj, true); } };
  document.addEventListener("visibilitychange", wake); addEventListener("focus", wake);

  // ---------- окно повтора ----------
  const body = (it, s) => (it.exam === "iege" || it.exam === "ioge") && typeof W.infMd === "function" ? `<div class="gxs hw-if">${W.infMd(s)}</div>` : `<div class="gxt">${typeof esc === "function" ? esc(s) : E(s)}</div>`;
  const fig = (f) => (f && typeof W.figSVG === "function" ? W.figSVG(f) : "");
  function sheet() {
    const S = RV.s; if (!S) return "";
    const n = S.items.length, it = S.items[S.i];
    const head = `<div class="rv-h"><div><b>Работа над ошибками</b><span class="mut">${E((W.SUBJ_SHORT || {})[S.subj] || "")}</span></div><button class="rv-x" onclick="rvClose()" aria-label="Закрыть">✕</button></div>
      <div class="rv-pr" aria-hidden="true"><i style="width:${Math.round((Math.min(S.i + (S.res ? 1 : 0), n) / Math.max(1, n)) * 100)}%"></i></div>`;
    if (!it) return head + `<div class="rv-end"><div class="rv-big" aria-hidden="true">${S.ok === n ? "🎉" : "💪"}</div><h3>Готово: верно ${S.ok} из ${n}</h3>
      <p class="mut">${S.ok === n ? "Все ошибки исправлены — эти задания вернутся через несколько дней, чтобы закрепить." : "Задания с ошибкой вернутся завтра. Загляни в решение — и в следующий раз получится."}</p><button class="pri" onclick="rvClose()">Закрыть</button></div>`;
    const R = S.res;
    const verdict = R ? `<div class="rv-v ${R.ok ? "ok" : "bad"}" role="status"><b>${R.ok ? "✓ Верно" : "✗ Неверно"}</b><span>${R.ok ? `Следующий повтор — ${when(R.dueAt)}` : "Вернётся завтра"}</span></div>
      <div class="rv-ans"><span class="mut">Ответ:</span> <b>${E(R.answer)}</b></div>${R.solution ? `<details class="gxd"${R.ok ? "" : " open"}><summary>Решение</summary>${body(it, R.solution)}</details>` : ""}` : "";
    return head + `<div class="rv-c"><div class="rv-l"><span class="rv-n">${S.i + 1} / ${n}</span><span class="mut">${E(it.label)}</span><span class="rv-code">${E(it.taskId)}</span></div>
      ${it.ctx ? `<details class="rv-ctx"><summary>Общий сюжет задач 1–5</summary><div class="gxt">${E(it.ctx)}</div>${(Array.isArray(it.cfig) ? it.cfig : it.cfig ? [it.cfig] : []).map(fig).join("")}</details>` : ""}
      ${body(it, it.text)}${fig(it.fig)}${it.files && typeof W.infFiles === "function" ? W.infFiles(it.files) : ""}
      <form class="rv-f" onsubmit="event.preventDefault();rvCheck()"><label for="rvIn">Ответ</label><input id="rvIn" autocomplete="off" maxlength="200" value="${E(S.val)}" ${R ? "disabled" : ""} oninput="RV.s.val=this.value" placeholder="${S.subj === "rus" ? "слово или цифры" : "число"}">
      ${R ? `<button type="button" class="pri" id="rvNext" onclick="rvNext()">${S.i + 1 < n ? "Дальше →" : "Итог"}</button>` : `<button class="pri" ${S.busy ? "disabled" : ""}>Проверить</button>`}</form>${verdict}</div>`;
  }
  function paint(focus) {
    let el = document.getElementById("rvDlg");
    if (!RV.s) { if (el) el.remove(); document.documentElement.classList.remove("rv-lock"); return; }
    if (!el) { el = document.createElement("div"); el.id = "rvDlg"; el.className = "rv-ov"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Работа над ошибками");
      el.addEventListener("click", (e) => { if (e.target === el) W.rvClose(); }); document.body.appendChild(el); document.documentElement.classList.add("rv-lock"); }
    el.innerHTML = `<div class="rv-sh">${sheet()}</div>`;
    try { if (typeof W.loadKX === "function") W.loadKX(); if (W.renderMathInElement) W.renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch (e) {}
    if (focus) { const f = document.getElementById(RV.s && RV.s.res ? "rvNext" : "rvIn"); if (f) f.focus({ preventScroll: true }); }
  }
  W.rvStart = async (subj) => {
    const d = RV.d[subj]; if (!d || !d.items.length) return;
    RV.s = { subj, items: d.items.slice(), i: 0, ok: 0, val: "", res: null, busy: false }; paint(true);
  };
  W.rvCheck = async () => {
    const S = RV.s; if (!S || S.res || S.busy) return; const it = S.items[S.i]; S.busy = true;
    try { const r = await api("POST", "/api/review/answer", { id: it.id, answer: S.val }); S.res = { ...r, dueAt: r.nextAt || Date.now() + (r.interval || 1) * 864e5 }; /* v151: r.due — размер очереди, а не дата */ if (r.ok) S.ok++; if (RV.d[S.subj]) { RV.d[S.subj].due = r.due; RV.d[S.subj].total = r.total; } }
    catch (e) { if (typeof W.flash === "function") W.flash("⚠️ " + (e.message || e)); }
    S.busy = false; paint(true);
  };
  W.rvNext = () => { const S = RV.s; if (!S) return; S.i++; S.val = ""; S.res = null; paint(true); };
  W.rvClose = () => { const subj = RV.s && RV.s.subj; RV.s = null; paint(); if (subj) load(subj, true); };
  addEventListener("keydown", (e) => { if (e.key === "Escape" && RV.s) W.rvClose(); });

  const css = `
  .rv{display:flex;align-items:center;gap:14px;padding:16px 18px;border-radius:20px;border:1.5px solid color-mix(in srgb,var(--bad,#D2344F) 30%,var(--bd));background:linear-gradient(135deg,color-mix(in srgb,var(--bad,#D2344F) 7%,var(--card)),var(--card) 70%);min-width:0}
  .rv-sk{min-height:0;padding:0;border:0;background:none}
  .rv-ic{flex:0 0 auto;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font:700 22px/1 var(--f-ui,inherit);color:#fff;background:var(--bad,#D2344F);box-shadow:0 8px 20px color-mix(in srgb,var(--bad,#D2344F) 30%,transparent)}
  .rv-ic.ok{background:var(--good,#14855A);box-shadow:none;font-size:20px}
  .rv-ok{border-color:var(--bd);background:var(--card);padding:12px 16px}.rv-ok .rv-ic{width:34px;height:34px;border-radius:11px}
  .rv-t{flex:1;min-width:0;display:grid;gap:3px}.rv-t b{font-size:16.5px}.rv-t .mut{font-size:13px;line-height:1.4}
  .rv-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:3px}.rv-tags i{font-style:normal;font-size:11.5px;font-weight:650;padding:2px 8px;border-radius:999px;background:var(--acl);color:var(--ac);white-space:nowrap}
  .rv-go{flex:0 0 auto;white-space:nowrap}
  @media (max-width:560px){.rv{flex-wrap:wrap;padding:14px}.rv-go{width:100%}.rv-t b{font-size:15.5px}}
  html.rv-lock{overflow:hidden}
  .rv-ov{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:16px;background:color-mix(in srgb,#0B0A1C 55%,transparent);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);animation:rvIn .2s ease both}
  .rv-sh{width:min(680px,100%);max-height:calc(100dvh - 32px);overflow:auto;overscroll-behavior:contain;border-radius:22px;background:var(--card);color:var(--tx);border:1px solid var(--bd);box-shadow:0 30px 80px rgba(0,0,0,.35);padding:16px 18px 20px}
  .rv-h{display:flex;align-items:center;justify-content:space-between;gap:10px}.rv-h>div{display:grid}.rv-h b{font-size:17px}.rv-h .mut{font-size:12.5px}
  .rv-x{flex:0 0 auto;width:36px;height:36px;border-radius:12px;padding:0;display:grid;place-items:center}
  .rv-pr{height:6px;border-radius:99px;background:var(--acl);overflow:hidden;margin:10px 0 14px}.rv-pr i{display:block;height:100%;border-radius:inherit;background:var(--ac);transition:width .35s var(--ease,ease)}
  .rv-c{display:grid;gap:10px;min-width:0}.rv-c .gxt{font-size:18px}.rv-c svg{max-width:100%;height:auto}
  .rv-l{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:13px}.rv-n{font-weight:700;color:var(--ac)}.rv-code{margin-left:auto;font:12px var(--f-mono,ui-monospace,monospace);color:var(--mut)}
  .rv-ctx{border:1px dashed var(--bd);border-radius:12px;padding:6px 10px}.rv-ctx summary{cursor:pointer;color:var(--ac);font-weight:600;font-size:14px}
  .rv-f{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:4px}.rv-f label{font-weight:600;font-size:14px}
  .rv-f input{flex:1 1 160px;min-width:0;font-size:17px;padding:10px 12px}
  .rv-v{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;padding:10px 12px;border-radius:12px;animation:rvIn .25s ease both}
  .rv-v.ok{background:var(--goodl,#E3F6EE);color:var(--good,#14855A)}.rv-v.bad{background:var(--badl,#FDECEF);color:var(--bad,#D2344F)}.rv-v span{color:var(--tx);font-size:13.5px}
  .rv-ans{font-size:15px}
  .rv-end{text-align:center;display:grid;gap:8px;justify-items:center;padding:10px 4px}.rv-big{font-size:44px}.rv-end h3{margin:0}
  @keyframes rvIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){.rv-ov,.rv-v{animation:none}.rv-pr i{transition:none}}
  @media (max-width:560px){.rv-ov{padding:0;place-items:end stretch}.rv-sh{max-height:92dvh;border-radius:22px 22px 0 0;padding:14px 16px calc(18px + env(safe-area-inset-bottom))}.rv-f input{flex-basis:100%}.rv-f button{flex:1}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  // модуль подключается после последней перерисовки (track.js): главная ученика уже на экране — дорисовываем блок
  try { if (STUD() && typeof tab !== "undefined" && tab === "home" && typeof READY !== "undefined" && READY) render(); } catch (e) {}
})();
