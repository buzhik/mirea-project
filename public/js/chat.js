/* v36. Вкладка «Сообщения»: личная переписка репетитора и ученика прямо на сайте.
   Слева — собеседники (связанные во вкладке «ДЗ»), справа — лента. Новые сообщения подтягиваются каждые 4 секунды.
   Текст хранится на сервере в зашифрованном виде (шифрование при хранении, не сквозное); в интерфейсе его видят только два участника. */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STUD = () => typeof window.isStudent === "function" && window.isStudent();
  const api = (m, u, b) => window.tutorApi(m, u, b);
  const say = (m) => { if (typeof flash === "function") flash(m); };
  const rr = () => { if (typeof tab !== "undefined" && tab === "chat" && typeof render === "function") render(); };
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const tm = (t) => new Date(t).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const dayLabel = (t) => { const d = new Date(t), n = new Date(), y = new Date(n); y.setDate(n.getDate() - 1); if (sameDay(d, n)) return "Сегодня"; if (sameDay(d, y)) return "Вчера"; return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", ...(d.getFullYear() !== n.getFullYear() ? { year: "numeric" } : {}) }); };
  /* v151: ссылки в сообщениях. Работаем с исходным текстом: адреса http/https вырезаем, всё остальное и сам адрес экранируем.
     Точка, запятая, скобка или кавычка в конце — не часть адреса («см. https://site.ru/a.» открывает site.ru/a, а не site.ru/a.). */
  const URL_RE = /https?:\/\/[^\s<>"'`]+/gi;
  function trimUrl(u) {
    for (;;) {
      const c = u[u.length - 1], open = { ")": "(", "]": "[", "}": "{" }[c];
      if (/[.,;:!?…»”’*]/.test(c)) u = u.slice(0, -1);
      else if (open && u.split(open).length <= u.split(c).length - 1) u = u.slice(0, -1); // закрывающая скобка без пары — из текста вокруг
      else return u;
    }
  }
  function linkify(s) {
    const src = String(s ?? ""); let out = "", last = 0, m; URL_RE.lastIndex = 0;
    while ((m = URL_RE.exec(src))) {
      const u = trimUrl(m[0]); let ok = false;
      try { const p = new URL(u); ok = (p.protocol === "http:" || p.protocol === "https:") && !!p.hostname; } catch (e) {}
      if (!ok) continue;
      out += E(src.slice(last, m.index)) + `<a href="${E(u)}" target="_blank" rel="noopener noreferrer">${E(u)}</a>`;
      last = m.index + u.length; URL_RE.lastIndex = last;
    }
    return out + E(src.slice(last));
  }
  window.chatUtil = { linkify, tm, dayLabel, sameDay }; // чат на доске (board.js) рисует сообщения тем же кодом
  const who = (d) => { const js = d.journalSid && typeof stu === "function" ? stu(d.journalSid) : null; return js ? js.name : (d.other && (d.other.name || d.other.email)) || "—"; };

  const h0 = (location.hash.match(/^#\/?chat\/([a-f0-9]{24})/) || [])[1] || "";
  const CH = window.CH = { list: null, cur: null, with: h0, msgs: [], more: false, loading: false, err: "", draft: {}, sending: false, last: 0 };

  async function loadList(silent) {
    try { const r = await api("GET", "/api/chat"); CH.list = r.dialogs; CH.err = ""; if (!silent) rr(); else { const el = document.getElementById("chList"); if (el) el.outerHTML = listHTML(); } }
    catch (e) { CH.err = e.message || "Не загрузилось"; rr(); }
  }
  async function open(id) {
    CH.with = id; CH.cur = null; CH.msgs = []; CH.more = false; CH.loading = true; rr();
    try { const r = await api("GET", "/api/chat/" + id); CH.cur = r; CH.msgs = r.messages; CH.more = r.more; CH.err = ""; }
    catch (e) { CH.err = e.message; CH.with = ""; }
    CH.loading = false; rr(); scrollDown(true); if (window.refreshPlan) refreshPlan();
  }
  async function poll() {
    try {
      if (typeof tab === "undefined" || tab !== "chat" || document.hidden) return;
      if (CH.with && CH.cur) {
        const lastId = CH.msgs.length ? CH.msgs[CH.msgs.length - 1].id : 0;
        const r = await api("GET", `/api/chat/${CH.with}?after=${lastId}`);
        if (r.messages.length) { CH.msgs.push(...r.messages); paintMsgs(); scrollDown(); loadList(true); if (window.refreshPlan) refreshPlan(); }
        else { const rd = r.messages; void rd; // отметки «прочитано» у моих сообщений
          const mine = CH.msgs.filter((m) => m.mine && !m.read); if (mine.length) { const h = await api("GET", "/api/chat/" + CH.with); const map = new Map(h.messages.map((m) => [m.id, m.read])); let ch = false; CH.msgs.forEach((m) => { if (map.has(m.id) && map.get(m.id) !== m.read) { m.read = map.get(m.id); ch = true; } }); if (ch) paintMsgs(); } }
      } else loadList(true);
    } catch (e) {}
  }
  setInterval(poll, 4000);
  window.chLive = (ev) => { if (ev && ev.t === "chat") { if (ev.what === "del" && CH.msgs.some((m) => m.id === ev.id)) { CH.msgs = CH.msgs.filter((m) => m.id !== ev.id); paintMsgs(); } poll(); } }; // v151: сигнал с сервера — не ждём 4 секунды
  document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });

  function scrollDown(force) { const el = document.getElementById("chMsgs"); if (!el) return; const near = el.scrollHeight - el.scrollTop - el.clientHeight < 160; if (force || near) el.scrollTop = el.scrollHeight; }
  function paintMsgs() { const el = document.getElementById("chMsgs"); if (el) { const at = el.scrollHeight - el.scrollTop; el.innerHTML = msgsHTML(); if (CH._keep) { el.scrollTop = el.scrollHeight - at; CH._keep = false; } } }

  // ---------- действия ----------
  window.chOpen = (id) => { open(id); };
  window.chBack = () => { CH.with = ""; CH.cur = null; loadList(); rr(); };
  window.chDraft = (v) => { CH.draft[CH.with] = v; const t = document.getElementById("chIn"); if (t) { t.style.height = "auto"; t.style.height = Math.min(160, t.scrollHeight) + "px"; } };
  window.chKey = (ev) => { if (ev.key === "Enter" && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !/Mobi|Android/i.test(navigator.userAgent)) { ev.preventDefault(); chSend(); } else if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); chSend(); } };
  window.chSend = async () => {
    const t = document.getElementById("chIn"), text = ((t && t.value) || "").trim(); if (!text || CH.sending || !CH.with) return;
    CH.sending = true; const b = document.getElementById("chSendBtn"); if (b) b.disabled = true;
    try { const r = await api("POST", "/api/chat/" + CH.with, { text }); CH.msgs.push(r.message); CH.draft[CH.with] = ""; if (t) { t.value = ""; t.style.height = "auto"; } paintMsgs(); scrollDown(true); loadList(true); }
    catch (e) { say("⚠️ " + (e.message || e)); }
    CH.sending = false; if (b) b.disabled = false; if (t) t.focus();
  };
  window.chDel = async (id) => { if (!armOk("cm" + id, () => { paintMsgs();  })) return; try { await api("DELETE", "/api/chat/msg/" + id); CH.msgs = CH.msgs.filter((m) => m.id !== id); paintMsgs(); loadList(true); } catch (e) { say("⚠️ " + (e.message || e)); } };
  window.chMore = async () => { if (!CH.msgs.length) return; try { const r = await api("GET", `/api/chat/${CH.with}?before=${CH.msgs[0].id}`); CH._keep = true; CH.msgs = [...r.messages, ...CH.msgs]; CH.more = r.more; paintMsgs(); } catch (e) {} };
  /** открыть чат с человеком из другого раздела (например, из ДЗ) */
  window.chatWith = (id) => { CH.with = id; if (typeof navGo === "function") navGo("chat"); else { tab = "chat"; render(); } open(id); };
  window.chBadge = () => { const n = window.__plan && window.__plan.chat; return n ? String(n) : ""; };

  // ---------- вид ----------
  function listHTML() {
    const L = CH.list || [];
    const rows = L.map((d) => `<button class="ch-d${d.other.id === CH.with ? " on" : ""}${d.unread ? " un" : ""}" onclick="chOpen('${d.other.id}')"><span class="ch-av">${E(who(d)[0].toUpperCase())}</span><span class="ch-dt"><b>${E(who(d))}</b><span>${d.last ? (d.last.mine ? "Вы: " : "") + E(d.last.text) : d.linked ? "Напишите первым" : "связь разорвана"}</span></span><span class="ch-dm">${d.last ? `<i>${sameDay(d.last.at, Date.now()) ? tm(d.last.at) : new Date(d.last.at).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", "")}</i>` : ""}${d.unread ? `<b>${d.unread}</b>` : ""}</span></button>`).join("");
    return `<div class="ch-list" id="chList"><div class="ch-lh"><b>Сообщения</b><span class="mut">${L.length ? L.length + " " + (L.length === 1 ? "собеседник" : L.length < 5 ? "собеседника" : "собеседников") : ""}</span></div>
      ${CH.list === null ? `<div class="mut" style="padding:12px">Загружаю…</div>` : rows || `<div class="ch-empty"><i>💬</i>${STUD() ? "Здесь появится ваш репетитор, когда вы свяжете аккаунты во вкладке «ДЗ»." : "Здесь появятся ученики, связанные с вами во вкладке «ДЗ»."}<button onclick="navGo('hw')">Открыть «ДЗ»</button></div>`}
      <div class="ch-lock">🔒 Переписка хранится в зашифрованном виде. В Scorly её видят только вы и собеседник. Это шифрование при хранении, а не сквозное.</div></div>`;
  }
  function msgsHTML() {
    if (!CH.msgs.length) return `<div class="ch-empty"><i>👋</i>Сообщений пока нет — напишите первым.</div>`;
    let out = CH.more ? `<div class="ch-moreb"><button onclick="chMore()">Показать более ранние</button></div>` : "", prev = 0;
    for (const m of CH.msgs) {
      if (!prev || !sameDay(prev, m.at)) out += `<div class="ch-day"><span>${dayLabel(m.at)}</span></div>`; prev = m.at;
      out += `<div class="ch-m${m.mine ? " me" : ""}"><div class="ch-b">${linkify(m.text)}${m.hw ? `<a class="ch-hw" href="#/hw/${E(m.hw)}">📝 к заданию</a>` : ""}<span class="ch-t">${tm(m.at)}${m.mine ? `<i title="${m.read ? "Прочитано" : "Отправлено"}">${m.read ? "✓✓" : "✓"}</i>` : ""}</span></div>${m.mine ? `<button class="ch-x" onclick="chDel(${m.id})" title="Удалить сообщение">${typeof armed !== "undefined" && armed === "cm" + m.id ? "Удалить?" : "×"}</button>` : ""}</div>`;
    }
    return out;
  }
  function roomHTML() {
    const c = CH.cur, d = (CH.list || []).find((x) => x.other.id === CH.with);
    const nm = d ? who(d) : (c && c.other && (c.other.name || c.other.email)) || "…";
    const head = `<div class="ch-rh"><button class="ch-back" onclick="chBack()" aria-label="Все диалоги">←</button><span class="ch-av">${E(nm[0] ? nm[0].toUpperCase() : "?")}</span><div class="ch-rt"><b>${E(nm)}</b><span class="mut">${c ? (c.other.role === "student" ? "Ученик" : "Репетитор") + (c.linked ? "" : " · связь разорвана") : ""}</span></div><button class="ch-bd" onclick="bdWith('${E(CH.with)}')" title="Открыть общую доску">🖊 Доска</button>${c && d && !STUD() ? `<button onclick="(window.HW&&(HW._away=1));navGo('hw')" title="Домашние задания">📝 ДЗ</button>` : ""}</div>`;
    const body = `<div class="ch-msgs" id="chMsgs">${CH.loading || !c ? `<div class="mut" style="padding:14px">${CH.err ? "⚠️ " + E(CH.err) : "Загружаю…"}</div>` : msgsHTML()}</div>`;
    const foot = c && c.linked ? `<div class="ch-in"><textarea id="chIn" rows="1" maxlength="4000" placeholder="Сообщение…" oninput="chDraft(this.value)" onkeydown="chKey(event)">${E(CH.draft[CH.with] || "")}</textarea><button class="pri ch-send" id="chSendBtn" onclick="chSend()" aria-label="Отправить"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12L20 4l-4 16-4-7z"/></svg></button></div><div class="ch-hint mut">Enter — отправить, Shift+Enter — новая строка</div>`
      : c ? `<div class="ch-in off mut">Связь разорвана — писать нельзя. Свяжите аккаунты заново во вкладке «ДЗ».</div>` : "";
    return `<div class="ch-room">${head}${body}${foot}</div>`;
  }
  window.vChat = function () {
    if (CH.list === null && !CH.loading) loadList();
    if (CH.with && !CH.cur && !CH.loading && !CH.err) open(CH.with);
    const room = CH.with ? roomHTML() : `<div class="ch-room ch-none"><div class="ch-empty"><i>💬</i>Выберите собеседника слева${STUD() ? "" : " — или свяжите ученика во вкладке «ДЗ»"}.</div></div>`;
    setTimeout(() => { scrollDown(true); const t = document.getElementById("chIn"); if (t && !/Mobi|Android/i.test(navigator.userAgent)) t.focus({ preventScroll: true }); }, 0);
    return `<div class="ch${CH.with ? " open" : ""}">${listHTML()}${room}</div>${CH.err && !CH.with ? `<div class="card" style="color:var(--bad);margin-top:12px">⚠️ ${E(CH.err)}</div>` : ""}`;
  };
  if (h0) open(h0);

  const css = `
  .ch{display:grid;grid-template-columns:300px minmax(0,1fr);gap:14px;height:calc(100vh - 150px);min-height:460px}
  .ch-bd{padding:5px 9px;font-size:12.5px;border-radius:9px;margin-right:6px}
  .ch-list,.ch-room{background:var(--card);border:1px solid var(--bd);border-radius:18px;box-shadow:var(--sh);display:flex;flex-direction:column;min-height:0;overflow:hidden}
  .ch-lh{display:flex;justify-content:space-between;align-items:baseline;padding:14px 16px 8px}.ch-lh b{font-size:16px}
  .ch-d{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border:0;border-radius:0;background:transparent;padding:10px 14px;transition:background .15s}
  .ch-d:hover{background:var(--acl)}.ch .ch-d.on{background:var(--acl);color:var(--tx);border-color:transparent;box-shadow:none;font-weight:inherit}.ch-d.un b{font-weight:700}
  .ch-av{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:#fff;font-weight:700;flex:none;background:linear-gradient(135deg,#6A4CF0,#2F6BEA)}
  .ch-dt{flex:1;min-width:0;display:flex;flex-direction:column}.ch-dt b{font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ch-dt span{font-size:12.5px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ch-dm{display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex:none}.ch-dm i{font-style:normal;font-size:11.5px;color:var(--mut)}.ch-dm b{min-width:20px;height:20px;border-radius:999px;padding:0 6px;display:grid;place-items:center;font-size:11.5px;color:#fff;background:linear-gradient(120deg,#6A4CF0,#2F6BEA)}
  .ch-lock{margin-top:auto;padding:10px 14px;font-size:12px;color:var(--mut);border-top:1px solid var(--line)}
  .ch-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:8px;padding:28px 18px;color:var(--mut);font-size:14px;flex:1}.ch-empty i{font-size:30px;font-style:normal}
  .ch-rh{display:flex;gap:10px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line)}.ch-rt{flex:1;min-width:0}.ch-rt b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ch-rt span{font-size:12.5px}
  .ch-back{display:none;width:36px;height:36px;padding:0;border-radius:10px}
  .ch-msgs{flex:1;overflow-y:auto;padding:14px 14px 6px;display:flex;flex-direction:column;gap:6px;background:color-mix(in srgb,var(--acl) 35%,var(--bg));overscroll-behavior:contain}
  .ch-day{display:flex;justify-content:center;margin:8px 0 4px}.ch-day span{font-size:12px;color:var(--mut);background:var(--card);border-radius:999px;padding:3px 10px;border:1px solid var(--line)}
  .ch-m{display:flex;align-items:flex-end;gap:4px;max-width:78%;animation:chUp .25s ease}.ch-m.me{align-self:flex-end;flex-direction:row-reverse}
  .ch-b{position:relative;background:var(--card);border:1px solid var(--line);border-radius:16px 16px 16px 5px;padding:8px 12px 6px;font-size:14.5px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 1px 2px rgba(38,32,120,.05)}
  .ch-m.me .ch-b{background:linear-gradient(135deg,#5A46DE,#2F6BEA);color:#fff;border-color:transparent;border-radius:16px 16px 5px 16px}
  .ch-m.me .ch-b a{color:#fff;text-decoration:underline}
  .ch-t{display:block;text-align:right;font-size:10.5px;opacity:.65;margin-top:3px;white-space:nowrap}.ch-t i{font-style:normal;margin-left:4px}
  .ch-hw{display:inline-block;margin-top:4px;font-size:12.5px;font-weight:600;text-decoration:none;background:rgba(255,255,255,.18);border-radius:999px;padding:2px 9px;color:inherit}.ch-m:not(.me) .ch-hw{background:var(--acl);color:var(--ac)}
  .ch-x{border:0;background:transparent;color:var(--mut);padding:2px 6px;font-size:15px;opacity:0;transition:opacity .15s;border-radius:8px;white-space:nowrap}.ch-m:hover .ch-x,.ch-x:focus{opacity:1}@media (hover:none){.ch-x{opacity:.6}}
  .ch-moreb{text-align:center;margin-bottom:6px}.ch-moreb button{font-size:13px;padding:5px 12px}
  .ch-in{display:flex;gap:8px;align-items:flex-end;padding:10px 12px 4px;border-top:1px solid var(--line)}.ch-in.off{padding:12px 14px;font-size:13.5px}
  .ch-in textarea{flex:1;min-height:42px;max-height:160px;resize:none;border-radius:14px;padding:10px 12px;font-size:15px;line-height:1.4}
  .ch-send{width:44px;height:44px;padding:0;border-radius:13px;display:grid;place-items:center;flex:none}
  .ch-hint{font-size:11.5px;padding:0 14px 8px}
  @keyframes chUp{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
  @media (max-width:760px){.ch{display:block;height:auto}.ch-list,.ch-room{height:calc(100vh - 140px);min-height:420px}.ch.open .ch-list{display:none}.ch:not(.open) .ch-room{display:none}.ch-back{display:grid;place-items:center}.ch-hint{display:none}.ch-m{max-width:88%}}
  @media (prefers-reduced-motion:reduce){.ch-m{animation:none}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
