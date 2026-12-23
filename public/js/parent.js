/* «Отчёт для родителей»: панель репетитора — создать/перевыпустить закрытую ссылку, скопировать или отправить,
   выбрать разделы, написать комментарий, посмотреть, как увидит родитель, отозвать.
   Открывается кнопкой в карточке ученика (журнал) и на странице ученика во вкладке «ДЗ». Сервер — server/src/parent.js. */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = (m, u, b) => window.tutorApi(m, u, b);
  const say = (m) => { if (typeof flash === "function") flash(m); };
  const SEC = [["lessons", "Занятия", "сколько проведено, по неделям"], ["next", "Следующее занятие", "дата и время из расписания"], ["topics", "Темы занятий", "из вкладки «Программа»"],
    ["hw", "Домашние задания", "выдано, сдано, средний % и динамика"], ["nums", "Сильные и слабые номера", "по результатам ДЗ"], ["prep", "Карта подготовки", "готовность по каждому номеру"], ["activity", "Активность на платформе", "дни занятий и серия"],
    ["pay", "Оплата", "только «оплачено занятий: N», без сумм"]];
  const EXAMS = [["", "автоматически"], ["ege", "ЕГЭ профиль"], ["base", "ЕГЭ база"], ["oge", "ОГЭ"], ["rege", "ЕГЭ русский"], ["roge", "ОГЭ русский"]];
  const DAYS = [[30, "30 дней"], [90, "90 дней"], [180, "180 дней"], [0, "бессрочно"]];
  const fd = (t) => { try { return new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return ""; } };
  const lsGet = (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} };
  const urlKey = (id) => "pr_url_" + id;

  const P = { who: null, st: null, busy: false, err: "", url: "", armed: "", draft: { sections: null, comment: "", exam: "", days: 90 }, saveT: 0, saving: false, saved: 0, prev: "4w", lastFocus: null };

  function css() {
    if (document.getElementById("prm-css")) return;
    const s = document.createElement("style"); s.id = "prm-css";
    s.textContent = `.prm-ov{position:fixed;inset:0;z-index:80;display:flex;align-items:flex-start;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px 12px;background:rgba(13,14,34,.55);overflow-y:auto;-webkit-overflow-scrolling:touch;animation:prmIn .2s ease both}
@keyframes prmIn{from{opacity:0}}
.prm{width:100%;max-width:980px;margin:auto 0;background:var(--card,#fff);color:var(--tx,#1C1E3F);border-radius:22px;box-shadow:0 30px 80px rgba(0,0,0,.35);padding:18px 16px 16px;animation:prmUp .28s cubic-bezier(.2,.8,.2,1) both}
@keyframes prmUp{from{transform:translateY(14px);opacity:0}}
.prm-h{display:flex;align-items:flex-start;gap:10px}.prm-h h3{flex:1;margin:0;font:600 19px/1.25 var(--f-dis,inherit)}.prm-h h3 small{display:block;margin-top:3px;font:400 13.5px/1.4 var(--f-body,inherit);color:var(--mut)}
.prm-x{flex:0 0 auto;width:38px;height:38px;border-radius:50%;font-size:20px;line-height:1;padding:0}
.prm-g{display:grid;gap:16px;margin-top:14px}@media(min-width:860px){.prm-g{grid-template-columns:minmax(0,1fr) minmax(0,420px)}}
.prm-box{border:1px solid var(--bd,#E4E2F5);border-radius:16px;padding:14px;margin-bottom:12px;min-width:0}
.prm-box>b{display:block;margin-bottom:8px}
.prm-st{display:flex;align-items:center;gap:8px;font-weight:600;margin-bottom:8px}.prm-st i{width:9px;height:9px;border-radius:50%;background:var(--good,#14855A);box-shadow:0 0 0 4px color-mix(in srgb,var(--good,#14855A) 20%,transparent)}.prm-st.off i{background:var(--mut);box-shadow:none}
.prm-url{display:flex;gap:6px;flex-wrap:wrap}.prm-url input{flex:1 1 220px;min-width:0;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px}
.prm-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.prm-meta{margin-top:8px;font-size:13px;color:var(--mut)}
.prm-sec{display:grid;gap:2px}.prm-sec label{display:flex;gap:10px;align-items:flex-start;padding:7px 6px;border-radius:10px;cursor:pointer}.prm-sec label:hover{background:var(--acl,#EEEBFD)}
.prm-sec input{margin-top:3px;width:18px;height:18px;accent-color:var(--ac,#5A46DE);flex:0 0 auto}.prm-sec span{display:block;line-height:1.3}.prm-sec small{display:block;color:var(--mut);font-size:12.5px}
.prm-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.prm-two select{width:100%}
.prm textarea{width:100%;min-height:86px;resize:vertical}
.prm-cnt{text-align:right;font-size:12px;color:var(--mut)}
.prm-pv{position:relative;border:1px solid var(--bd,#E4E2F5);border-radius:18px;overflow:hidden;background:var(--bg,#F4F3FD);min-height:200px}
.prm-pv iframe{display:block;width:100%;height:min(70vh,640px);border:0;background:transparent}
.prm-pvh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.prm-pvh b{font-size:15px}
.prm-empty{display:grid;place-items:center;text-align:center;color:var(--mut);padding:40px 18px;min-height:240px}
.prm-note{font-size:13px;color:var(--mut);margin:8px 0 0;line-height:1.45}.prm-warn{color:var(--warn,#C77A12)}
.prm-err{margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--badl,#FDECEF);color:var(--bad,#D2344F);font-size:14px}
.prm-sv{font-size:12.5px;color:var(--mut);min-height:18px}
@media(max-width:520px){.prm{padding:16px 12px 12px;border-radius:18px}.prm-two{grid-template-columns:1fr}.prm-pv iframe{height:560px}}`;
    document.head.appendChild(s);
  }

  /** открыть панель: { sid } — ученик журнала, { student } — аккаунт связанного ученика */
  window.parentReport = async function (who) {
    css(); P.who = who; P.st = null; P.err = ""; P.url = ""; P.armed = ""; P.prev = "4w"; P.lastFocus = document.activeElement;
    let ov = document.getElementById("prm"); if (!ov) { ov = document.createElement("div"); ov.id = "prm"; ov.className = "prm-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "prmT"); document.body.appendChild(ov);
      ov.addEventListener("click", (e) => { if (e.target === ov) close(); }); document.addEventListener("keydown", onKey); }
    document.documentElement.style.overflow = "hidden";
    draw(); await load(); const x = ov.querySelector(".prm-x"); if (x) x.focus();
  };
  function onKey(e) { if (e.key === "Escape" && document.getElementById("prm")) close(); }
  function close() { flushSave(); const ov = document.getElementById("prm"); if (ov) ov.remove(); document.removeEventListener("keydown", onKey); document.documentElement.style.overflow = ""; try { if (P.lastFocus) P.lastFocus.focus(); } catch (e) {} }
  window.prClose = close;
  const qs = () => (P.who.sid ? "sid=" + encodeURIComponent(P.who.sid) : "student=" + encodeURIComponent(P.who.student));
  async function load() {
    try {
      P.st = await api("GET", "/api/parent?" + qs()); P.err = "";
      const r = P.st.report;
      P.draft = r ? { sections: { ...r.sections }, comment: r.comment || "", exam: r.exam || "", days: r.days } : { sections: { lessons: 1, next: 1, topics: 1, hw: 1, nums: 1, prep: 1, activity: 0, pay: 0 }, comment: "", exam: "", days: 90 };
      P.url = r && r.active ? lsGet(urlKey(r.id)) : "";
    } catch (e) { P.err = e.status === 404 ? "Ученик не найден. Если вы только что добавили его в журнал, подождите пару секунд, пока журнал сохранится, и откройте панель снова." : e.message || "Не загрузилось"; }
    draw();
  }

  async function issue() {
    if (P.busy) return; const r = P.st && P.st.report;
    if (r && r.active && P.armed !== "regen") { P.armed = "regen"; draw(); return; }
    P.busy = true; P.armed = ""; draw();
    try { const b = await api("POST", "/api/parent/link", { ...P.who, ...P.draft }); P.st.report = b.report; P.url = b.url; lsSet(urlKey(b.report.id), b.url); P.err = ""; say(r ? "✅ Новая ссылка готова — старая больше не работает" : "✅ Ссылка готова"); }
    catch (e) { P.err = e.message || "Не получилось"; }
    P.busy = false; draw(true);
  }
  window.prIssue = issue;
  window.prRevoke = async () => {
    const r = P.st && P.st.report; if (!r || P.busy) return;
    if (P.armed !== "revoke") { P.armed = "revoke"; draw(); return; }
    P.busy = true; P.armed = ""; draw();
    try { const b = await api("POST", `/api/parent/${r.id}/revoke`); P.st.report = b.report; P.url = ""; lsSet(urlKey(r.id), ""); say("Ссылка отозвана — по ней больше ничего не откроется"); }
    catch (e) { P.err = e.message || "Не получилось"; }
    P.busy = false; draw();
  };
  window.prCopy = async () => {
    const inp = document.getElementById("prmUrl"); if (!P.url) return;
    try { await navigator.clipboard.writeText(P.url); say("✅ Ссылка скопирована"); mark("Скопировано"); }
    catch (e) { if (inp) { inp.focus(); inp.select(); try { document.execCommand("copy"); say("✅ Ссылка скопирована"); mark("Скопировано"); } catch (x) { say("Выделите ссылку и скопируйте вручную"); } } }
  };
  window.prShare = async () => {
    if (!P.url || !navigator.share) return;
    const n = (P.st && P.st.name) || "ученика";
    try { await navigator.share({ title: "Отчёт об успехах — " + n, text: `Здравствуйте! Это страница с прогрессом: ${n} — занятия, домашние задания и что получается. Ссылка личная, пожалуйста, не пересылайте её.`, url: P.url }); } catch (e) {}
  };
  function mark(t) { const el = document.getElementById("prmSv"); if (el) el.textContent = t; }

  // ---------- настройки: сохраняются сами, через полсекунды после изменения ----------
  window.prSec = (k, on) => { P.draft.sections[k] = on ? 1 : 0; queueSave(); };
  window.prSet = (k, v) => { P.draft[k] = k === "days" ? +v : v; if (k === "comment") { const c = document.getElementById("prmCnt"); if (c) c.textContent = String(v).length + " / 1000"; } queueSave(k === "comment" ? 900 : 300); };
  function queueSave(ms = 400) { const r = P.st && P.st.report; if (!r) return; clearTimeout(P.saveT); mark("Сохраняю…"); P.saveT = setTimeout(save, ms); }
  function flushSave() { if (P.saveT) { clearTimeout(P.saveT); save(); } }
  async function save() {
    P.saveT = 0; const r = P.st && P.st.report; if (!r) return;
    try { const b = await api("POST", "/api/parent/" + r.id, P.draft); P.st.report = { ...b.report }; mark("✓ Сохранено"); meta(); reloadPreview(); }
    catch (e) { mark("⚠️ " + (e.message || "Не сохранилось")); }
  }
  function meta() { const el = document.getElementById("prmMeta"); if (el && P.st && P.st.report) el.innerHTML = metaHtml(P.st.report); }
  function metaHtml(r) {
    return [r.expiresAt ? (r.active ? "Действует до " : "Срок истёк ") + E(fd(r.expiresAt)) : "Бессрочная", r.views ? `открывали ${r.views} ${["раз", "раза", "раз"][(n => n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2)(r.views)]}, последний — ${E(fd(r.lastView))}` : "ещё не открывали"].join(" · ");
  }
  function reloadPreview() { const f = document.getElementById("prmFrame"); const r = P.st && P.st.report; if (f && r) f.src = `/api/parent/${r.id}/preview?p=${P.prev === "all" ? "all" : "4w"}&t=${Date.now()}`; }

  function draw(focusUrl) {
    const ov = document.getElementById("prm"); if (!ov) return;
    const st = P.st, r = st && st.report, name = st ? st.name : "";
    const head = `<div class="prm-h"><h3 id="prmT">Отчёт для родителей${name ? " · " + E(name) : ""}<small>Закрытая страница с прогрессом ученика. Родителю не нужен аккаунт — отправьте ссылку в мессенджер.</small></h3><button class="prm-x" onclick="prClose()" aria-label="Закрыть">×</button></div>`;
    if (!st) { ov.innerHTML = `<div class="prm">${head}${P.err ? `<div class="prm-err">${E(P.err)}</div>` : `<div class="prm-empty">Загружаю…</div>`}</div>`; return; }
    const D = P.draft, active = r && r.active;
    let link;
    if (!r || !active) {
      link = `<div class="prm-box"><div class="prm-st off"><i></i>${!r ? "Ссылки ещё нет" : r.expired ? "Срок ссылки истёк" : "Ссылка отозвана"}</div>
        <div class="prm-note" style="margin:0 0 10px">${!r ? "Выберите, что показать, и создайте ссылку. Страница обновляется сама: родитель всегда видит свежие данные." : "По старой ссылке страница больше не открывается. Можно создать новую."}</div>
        <button class="pri" id="prmIssue" ${P.busy ? "disabled" : ""} onclick="prIssue()">${P.busy ? "Создаю…" : r ? "Создать новую ссылку" : "Создать ссылку"}</button></div>`;
    } else {
      link = `<div class="prm-box"><div class="prm-st"><i></i>Ссылка работает</div>
        ${P.url ? `<div class="prm-url"><input id="prmUrl" readonly value="${E(P.url)}" aria-label="Ссылка для родителей" onfocus="this.select()"><button class="pri" onclick="prCopy()">Копировать</button>${navigator.share ? `<button onclick="prShare()">Поделиться…</button>` : ""}</div>`
          : `<div class="prm-note" style="margin:0">Ссылку видно только на устройстве, где её создали: на сервере хранится не сама ссылка, а её отпечаток. Чтобы отправить ещё раз — создайте новую (старая перестанет работать).</div>`}
        <div class="prm-meta" id="prmMeta">${metaHtml(r)}</div>
        <div class="prm-row"><button id="prmRegen" ${P.busy ? "disabled" : ""} onclick="prIssue()" class="${P.armed === "regen" ? "pri" : ""}">${P.armed === "regen" ? "Старая ссылка перестанет работать. Создать?" : "↻ Новая ссылка"}</button><button class="del" id="prmRevoke" ${P.busy ? "disabled" : ""} onclick="prRevoke()">${P.armed === "revoke" ? "Точно отозвать?" : "Отозвать"}</button></div></div>`;
    }
    const notes = [!st.linked ? `<p class="prm-note prm-warn">Ученик не привязан к аккаунту в Scorly — домашние задания, номера и активность в отчёт не попадут. Привязать можно во вкладке «ДЗ».</p>` : "", !st.journal ? `<p class="prm-note">Ученика нет в журнале (или он не выбран на странице ученика во вкладке «ДЗ») — занятия, расписание и оплаты в отчёт не попадут.</p>` : ""].join("");
    const settings = `<div class="prm-box"><b>Что показать</b><div class="prm-sec">${SEC.map(([k, t, s]) => `<label><input type="checkbox" ${D.sections[k] ? "checked" : ""} onchange="prSec('${k}',this.checked)"><span>${E(t)}<small>${E(s)}</small></span></label>`).join("")}</div>${notes}</div>
      <div class="prm-box"><div class="prm-two"><div><label class="l" for="prmEx">Экзамен в отчёте</label><select id="prmEx" onchange="prSet('exam',this.value)">${EXAMS.map(([k, t]) => `<option value="${k}" ${D.exam === k ? "selected" : ""}>${E(t)}${!k && st.exam ? " (" + E((EXAMS.find((x) => x[0] === st.exam) || [, ""])[1]) + ")" : ""}</option>`).join("")}</select></div>
        <div><label class="l" for="prmDays">Срок ссылки</label><select id="prmDays" onchange="prSet('days',this.value)">${DAYS.map(([k, t]) => `<option value="${k}" ${+D.days === k ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
        <label class="l" for="prmCm">Комментарий для родителей (необязательно)</label><textarea id="prmCm" maxlength="1000" placeholder="Например: за месяц разобрали логарифмы, стало заметно увереннее. Дальше — №13 и №15." oninput="prSet('comment',this.value)">${E(D.comment)}</textarea>
        <div class="top"><span class="prm-sv" id="prmSv">${r ? "Изменения сохраняются сами" : ""}</span><span class="prm-cnt" id="prmCnt">${D.comment.length} / 1000</span></div></div>`;
    const pv = r ? `<div><div class="prm-pvh"><b>Так увидит родитель</b><span class="mut" style="font-size:12.5px">предпросмотр</span></div><div class="prm-pv"><iframe id="prmFrame" title="Предпросмотр отчёта" src="/api/parent/${r.id}/preview?p=4w" loading="lazy"></iframe></div>${!active ? `<p class="prm-note">Сейчас по ссылке страница не открывается — это только предпросмотр.</p>` : ""}</div>`
      : `<div><div class="prm-pvh"><b>Так увидит родитель</b></div><div class="prm-pv"><div class="prm-empty">Предпросмотр появится после создания ссылки.</div></div></div>`;
    ov.innerHTML = `<div class="prm">${head}${P.err ? `<div class="prm-err">${E(P.err)}</div>` : ""}<div class="prm-g"><div>${link}${settings}</div>${pv}</div></div>`;
    if (focusUrl) { const i = document.getElementById("prmUrl"); if (i) i.focus(); }
  }

  /** кнопка для карточки ученика в журнале */
  window.prBtn = (sid) => `<div style="margin-top:12px"><button class="pr-open" onclick="parentReport({sid:'${E(String(sid).replace(/[^\w-]/g, ""))}'})">📊 Отчёт для родителей</button></div>`;
})();
