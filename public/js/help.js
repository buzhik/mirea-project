/* v97. «Помощник» к готовым задачам (банк и ДЗ) — лёгкая нейросеть объясняет проверенное решение.
   helpCard(id, sub) — в карточке банка: «Проверить ответ», «Не знаю, как решать», после неверного ответа — «Где ошибка?» и «Объясни проще».
   helpHw(id, sub, mine) — в ДЗ у неверного ответа после «Завершить работу».
   Диалог: до 5 вопросов на задачу в день (лимит считает сервер), «Объясни по-другому», в конце — «Похожие задачи». */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = (m, u, b) => window.tutorApi(m, u, b);
  const HP = (window.HP = window.HP || {}); // key → { msgs, left, started, busy, err, check, mine, quota, similar, level }
  const keyOf = (id, sub) => String(id) + ":" + (sub || 0);
  const elId = (k) => "hp-" + k.replace(/[^A-Za-z0-9]/g, "_");
  const st = (k) => (HP[k] = HP[k] || { msgs: [], left: 5 });
  const tex = (el) => { try { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); else if (typeof loadKX === "function") loadKX(); } catch (e) {} };
  // текст ответа: экранируем, **жирный** → <b>, переносы строк сохраняем (white-space: pre-line)
  const fmt = (s) => E(s).replace(/\*\*([^*\n]{1,80})\*\*/g, "<b>$1</b>");

  function panel(k) {
    const S = st(k); if (!S.msgs.length && !S.busy && !S.err) return ""; // v148.5: ошибка первого запроса тоже видна
    const rows = S.msgs.map((m) => m.role === "tag" ? `<div class="hp-tag">${E(m.text)}</div>` : m.role === "me" ? `<div class="hp-m me"><div class="hp-bb">${fmt(m.text)}</div></div>` : `<div class="hp-m bot"><div class="hp-av" aria-hidden="true">🧭</div><div class="hp-bb">${fmt(m.text)}</div></div>`).join("");
    const busy = S.busy ? `<div class="hp-m bot"><div class="hp-av" aria-hidden="true">🧭</div><div class="hp-bb hp-typing">Помощник печатает<span>.</span><span>.</span><span>.</span></div></div>` : "";
    const done = S.started && S.left <= 0 && !S.busy;
    const sim = S.similar && S.similar.n ? `<button type="button" onclick="hpSimilar('${E(k)}')">📚 Похожие задачи</button>` : "";
    const foot = done
      ? `<div class="hp-end">⏳ Вопросы к этой задаче на сегодня закончились. ${sim}</div>`
      : S.started ? `<form class="hp-ask" onsubmit="event.preventDefault();hpAsk('${E(k)}')"><input id="${elId(k)}-q" maxlength="400" placeholder="Вопрос по решению" aria-label="Вопрос по решению, например: откуда здесь 600?" ${S.busy ? "disabled" : ""} autocomplete="off"><button type="submit" class="pri" ${S.busy ? "disabled" : ""}>Спросить</button></form>
        <div class="hp-ft">${S.level !== "hint" ? `<button type="button" onclick="hpGo('${E(k)}','again')" ${S.busy ? "disabled" : ""}>🔄 Объясни по-другому</button>` : ""}${sim}</div>` : "";
    return `<div class="hp" role="region" aria-label="Помощник"><div class="hp-h">🧭 Помощник${S.started ? `<span class="mut">${S.left > 0 ? `вопросов осталось: ${S.left} из 5` : "вопросы закончились"}</span>` : ""}</div>${rows}${busy}${S.err ? `<div class="hp-err">⚠️ ${E(S.err)}</div>` : ""}${foot}<div class="hp-note">Помощник объясняет проверенное решение из банка${S.quota ? ` · сегодня: ${S.quota.used} из ${S.quota.limit}` : ""}</div></div>`;
  }
  // кнопки «Где ошибка?» и «Объясни проще» (после неверного ответа)
  const wrongBtns = (k, S) => S.started || S.level === "hint" ? "" : `<div class="hp-row"><button type="button" class="hp-lead" onclick="hpGo('${E(k)}','mistake')">🧭 Где ошибка?</button><button type="button" onclick="hpGo('${E(k)}','explain')">💡 Объясни проще</button></div>`;

  function inner(k, ctx) {
    const S = st(k); S.ctx = ctx;
    let top = "";
    if (ctx.src === "bank") {
      const res = S.check === true ? `<div class="hp-ok">✓ Верно!</div>` : S.check === false ? `<div class="hp-bad">✗ Пока неверно. Попробуйте ещё раз или откройте помощника:</div>${wrongBtns(k, S)}` : "";
      top = `<form class="hp-chk" onsubmit="event.preventDefault();hpCheck('${E(k)}')"><input id="${elId(k)}-a" maxlength="200" placeholder="Ваш ответ" value="${E(S.mine || "")}" autocomplete="off" aria-label="Ваш ответ"><button type="submit" class="pri">Проверить ответ</button>${S.started ? "" : `<button type="button" onclick="hpGo('${E(k)}','hint')">🤔 Не знаю, как решать</button>`}</form>${res}`;
    } else if (ctx.src === "hw") top = S.check === true ? `<div class="hp-ok">✓ Ваш ответ совпадает с верным</div>` : wrongBtns(k, S);
    return top + panel(k);
  }
  function paint(k) { const el = document.getElementById(elId(k)); if (!el) return; const S = st(k); el.innerHTML = inner(k, S.ctx); tex(el); }
  async function restore(k) { const S = st(k); if (S.loaded) return; S.loaded = 1; const [id, sub] = k.split(":"); try { const r = await api("GET", `/api/help?id=${encodeURIComponent(id)}&sub=${encodeURIComponent(sub)}`); Object.assign(S, { msgs: r.msgs, left: r.left, started: r.started, quota: r.quota, similar: r.similar, level: r.level }); if (r.msgs.length) paint(k); } catch (e) {} }

  // в банке прошлый диалог подтягиваем только по нажатию — без лишних запросов на каждую карточку
  window.helpCard = (id, sub) => { const k = keyOf(id, sub); setTimeout(() => tex(document.getElementById(elId(k))), 0); return `<div class="hp-wrap" id="${elId(k)}">${inner(k, { src: "bank" })}</div>`; };
  window.helpHw = (id, sub, mine) => { const k = keyOf(id, sub); st(k).mine = mine || ""; setTimeout(() => { restore(k); tex(document.getElementById(elId(k))); }, 0); return `<div class="hp-wrap" id="${elId(k)}">${inner(k, { src: "hw" })}</div>`; };

  window.hpCheck = async (k) => {
    const S = st(k), inp = document.getElementById(elId(k) + "-a"), v = inp ? inp.value.trim() : ""; if (!v) return; S.mine = v; const [id, sub] = k.split(":");
    try { const r = await api("POST", "/api/help/check", { id, sub, mine: v }); S.check = r.ok === null ? null : !!r.ok; S.err = ""; } catch (e) { S.err = e.message; }
    paint(k);
    try { const w = document.getElementById(elId(k)); if (S.check === true && window.fxWin) fxWin(w.querySelector(".hp-ok")); else if (S.check === false && window.fxNo) fxNo(w.querySelector("input")); } catch (e) {} // v135
  };
  window.hpGo = async (k, mode, q) => {
    const S = st(k); if (S.busy) return; const [id, sub] = k.split(":");
    S.busy = true; S.err = ""; if (mode === "ask") S.msgs = [...S.msgs, { role: "me", text: q }]; paint(k);
    try { const r = await api("POST", "/api/help", { id, sub, mode, q, mine: S.mine || "" });
      if (r.correct) { S.check = true; S.busy = false; paint(k); return; }
      Object.assign(S, { msgs: r.msgs, left: r.left, started: r.started, quota: r.quota, similar: r.similar, level: r.level }); }
    catch (e) { S.err = e.message; if (mode === "ask") S.msgs = S.msgs.slice(0, -1); }
    S.busy = false; paint(k);
    const el = document.getElementById(elId(k) + "-q"); if (el && mode === "ask") el.focus();
  };
  window.hpAsk = (k) => { const el = document.getElementById(elId(k) + "-q"); const q = el ? el.value.trim() : ""; if (!q) return; hpGo(k, "ask", q); };
  window.hpSimilar = (k) => { const s = st(k).similar; if (!s || !s.n) return; if (typeof navGo === "function") navGo("bank"); setTimeout(() => { try { if (typeof bkExam === "function") bkExam(s.exam); bkOpen(s.n); if (s.ty !== undefined && typeof bkTy === "function") setTimeout(() => bkTy(s.ty), 60); } catch (e) {} }, 60); };

  const css = `
  .hp-wrap{margin-top:10px}
  .hp-chk{display:flex;gap:8px;flex-wrap:wrap}.hp-chk input{flex:1;min-width:140px;max-width:240px}
  .hp-ok{color:var(--good);font-weight:600;margin-top:8px}.hp-bad{color:var(--bad);font-weight:600;margin-top:8px}
  .hp-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.hp-lead{background:var(--acl);border-color:transparent;color:var(--ac);font-weight:600}
  .hp{margin-top:12px;border:1px solid color-mix(in srgb,var(--ac) 22%,var(--bd));background:linear-gradient(180deg,color-mix(in srgb,var(--acl) 55%,var(--card)),var(--card));border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
  .hp-h{display:flex;align-items:center;gap:8px;font-weight:700;color:var(--ac);font-size:14px}.hp-h .mut{font-weight:500;margin-left:auto;font-size:12.5px}
  .hp-tag{font-size:12px;color:var(--mut);margin:2px 0 -4px 40px}
  .hp-m{display:flex;gap:10px;align-items:flex-start}.hp-m.me{justify-content:flex-end}
  .hp-av{flex:none;width:30px;height:30px;border-radius:10px;background:linear-gradient(120deg,var(--ac),var(--ac2,#2F6BEA));display:grid;place-items:center;font-size:15px}
  .hp-m.bot .hp-bb{background:var(--card);border:1px solid var(--bd);border-radius:4px 16px 16px 16px;padding:10px 14px;white-space:pre-line;max-width:min(610px,100%);overflow-wrap:anywhere}
  .hp-m.me .hp-bb{background:var(--acl);border-radius:16px 4px 16px 16px;padding:9px 14px;max-width:min(520px,85%);white-space:pre-line;overflow-wrap:anywhere}
  .hp-typing{color:var(--mut);font-style:italic}.hp-typing span{animation:hpDot 1.2s infinite}.hp-typing span:nth-child(2){animation-delay:.2s}.hp-typing span:nth-child(3){animation-delay:.4s}
  @keyframes hpDot{0%,60%,100%{opacity:.2}30%{opacity:1}}
  .hp-ask{display:flex;gap:8px}.hp-ask input{flex:1;min-width:0}
  .hp-ft{display:flex;gap:8px;flex-wrap:wrap}.hp-ft button{font-size:13px;padding:5px 11px}
  .hp-end{background:color-mix(in srgb,#F4B740 14%,var(--card));border:1px solid color-mix(in srgb,#F4B740 40%,var(--bd));border-radius:12px;padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .hp-err{color:var(--bad);font-size:13.5px}.hp-note{font-size:12px;color:var(--mut)}
  @media (prefers-reduced-motion: reduce){.hp-typing span{animation:none;opacity:.6}}`;
  const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
})();
