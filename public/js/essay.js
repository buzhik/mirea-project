/* v129. Сочинения по русскому (ЕГЭ №27, ОГЭ №13).
   Ученик пишет на странице номера в справочнике и отправляет связанному репетитору; репетитор видит «Сочинения» во вкладке «ДЗ»,
   ставит баллы по критериям ФИПИ с короткими комментариями; ученик видит результат. «Предварительная проверка ИИ» — черновая,
   окончательные баллы ставит репетитор. Критерии приходят с сервера (server/src/essay-criteria.js) вместе со списком.
   Оформление — «Словарь» (как у русского), даже если сейчас выбрана математика. */
(function () {
  "use strict";
  const W = window, E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const STUD = () => typeof W.isStudent === "function" && W.isStudent();
  const api = (m, u, b) => W.tutorApi(m, u, b);
  const say = (m) => { if (typeof W.flash === "function") W.flash(m); };
  const curTab = () => { try { return tab; } catch (e) { return ""; } };
  const rr = () => { const t = curTab(); if (t === "hw" || t === "ege" || t === "oge") { if (typeof W.render === "function") W.render(); } };
  const ft = (t) => { try { const d = new Date(t), n = new Date(); return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", ...(d.getFullYear() !== n.getFullYear() ? { year: "numeric" } : {}) }).replace(".", "") + ", " + d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };
  const words = (s) => String(s || "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length; // как на сервере
  const NUM = { rege: 27, roge: 13 }, EXN = { rege: "ЕГЭ", roge: "ОГЭ" }, MIN = { rege: 150, roge: 70 };
  const LIM = { body: 12000, source: 15000 };

  const ES = W.ES = { data: null, loading: false, err: "", cur: null, open: "", back: "hw", busy: "", arm: "", edit: null,
    form: { rege: { body: "", source: "" }, roge: { body: "", source: "", topic: "13.1", izl: "" } }, tutor: "", drafted: false };

  // ---------- загрузка ----------
  async function load(force) {
    if (ES.loading || (ES.data && !force)) return; ES.loading = true;
    try { ES.data = await api("GET", "/api/essay"); ES.err = ""; } catch (e) { ES.err = e.message || "Не загрузилось"; }
    ES.loading = false; rr();
  }
  async function loadDraft() {
    if (ES.drafted) return; ES.drafted = true;
    let d = null; try { d = typeof W.kvGet === "function" ? await W.kvGet("rus_essay_draft") : null; } catch (e) {}
    if (typeof d === "string") d = { rege: { body: d, source: "" } }; // старый черновик — просто текст
    if (d && typeof d === "object") for (const ex of ["rege", "roge"]) if (d[ex] && !ES.form[ex].body && !ES.form[ex].source) Object.assign(ES.form[ex], { body: String(d[ex].body || ""), source: String(d[ex].source || "") }, d[ex].topic ? { topic: String(d[ex].topic) } : {});
    rr();
  }
  // v146: критерии по году работы (ОГЭ: 2026 или проект 2027 — RUS_OGE_YEAR на сервере); без года — действующие
  const crit = (ex, yr) => { const D = ES.data; if (!D) return null; const Y = yr && D.criteriaYears && D.criteriaYears[ex] && D.criteriaYears[ex][yr]; return Y || (D.criteria && D.criteria[ex]) || null; };

  // ---------- правила ФИПИ на клиенте (подсказка; окончательно считает сервер) ----------
  function rules(ex, raw, wc, off, yr, izl) {
    const S = crit(ex, yr); if (!S) return { scores: raw, total: 0, joint: null, notes: [], locked: {} };
    const sc = {}, locked = {}, notes = [];
    for (const c of S.crit) { const v = raw[c.id]; if (v === undefined || v === null || v === "") continue; sc[c.id] = Math.max(0, Math.min(c.max, Math.floor(+v) || 0)); }
    const zero = (p) => S.crit.forEach((c) => { if (p(c)) { if (sc[c.id] !== undefined) sc[c.id] = 0; locked[c.id] = 1; } });
    // v154: ОГЭ — меньше 70 слов в сочинении: 0 по ВСЕМ критериям; изложение + сочинение ≤ 139 слов: ГК1–ГК4 и ФК1 = 0
    if (wc < S.min) { zero(() => true); notes.push(ex === "rege" ? `Меньше ${S.min} слов — по правилам ЕГЭ за сочинение 0 баллов.` : `Меньше ${S.min} слов — по всем критериям (СК1–СК4, ГК1–ГК4, ФК1) ставится 0.`); }
    else if (off) { zero((c) => ex === "rege" || !c.joint); notes.push(ex === "rege" ? "Не по тексту или пересказ — 0 по всем критериям." : "Пересказ или ответ не на тот вопрос — 0 по СК1–СК4."); }
    else if (ex === "rege" && sc.K1 === 0) { if (sc.K2 || sc.K3) notes.push("К1 = 0: позиция автора не найдена — по К1–К3 ставится 0."); zero((c) => c.id === "K2" || c.id === "K3"); }
    if (ex === "roge" && wc >= S.min && izl !== null && izl !== undefined && izl + wc < (S.jointMin || 140)) { zero((c) => !!c.joint); notes.push(`В изложении и сочинении вместе ${izl + wc} слов — по ГК1–ГК4 и ФК1 ставится 0 (нужно от ${S.jointMin || 140}).`); }
    const sum = (j) => S.crit.filter((c) => !!c.joint === j).reduce((a, c) => a + (sc[c.id] || 0), 0);
    return { scores: sc, total: sum(false), joint: S.crit.some((c) => c.joint && sc[c.id] !== undefined) ? sum(true) : null, notes, locked };
  }

  // ---------- действия: ученик ----------
  let saveT = 0;
  W.esIn = (ex, k, v) => {
    const f = ES.form[ex]; f[k] = v; ES.arm = "";
    if (k === "body") { const el = document.getElementById("esWc"); if (el) el.innerHTML = wcHTML(ex); const w = document.getElementById("esWarn"); if (w) w.hidden = !(words(v) && words(v) < MIN[ex]); const b = document.getElementById("esSendB"); if (b) b.textContent = "Отправить репетитору"; }
    if (k === "source") { const el = document.getElementById("esSrcN"); if (el) el.textContent = v.length ? `${v.length} / ${LIM.source}` : "по желанию"; }
    clearTimeout(saveT); saveT = setTimeout(() => saveDraft(true), 1500);
  };
  W.esTopic = (ex, t) => { ES.form[ex].topic = t; rr(); };
  W.esTutor = (id) => { ES.tutor = id; };
  async function saveDraft(quiet) {
    try { if (typeof W.kvSet === "function") await W.kvSet("rus_essay_draft", ES.form); if (!quiet) say("✅ Черновик сохранён"); } catch (e) { if (!quiet) say("⚠️ Черновик не сохранился: " + e.message); }
  }
  W.esDraft = () => saveDraft(false);
  W.esSend = async (ex) => {
    const f = ES.form[ex], wc = words(f.body), T = (ES.data && ES.data.tutors) || [];
    if (!wc) { const el = document.getElementById("esBody"); if (el) el.focus(); say("Сначала напишите сочинение"); return; }
    if (f.body.length > LIM.body) { say(`Сочинение длиннее ${LIM.body} знаков — сократите его`); return; }
    if (f.source.length > LIM.source) { say(`Исходный текст длиннее ${LIM.source} знаков — оставьте только сам текст`); return; }
    if (T.length > 1 && !ES.tutor) { say("Выберите, какому репетитору отправить"); const s = document.getElementById("esTut"); if (s) s.focus(); return; }
    if (wc < MIN[ex] && ES.arm !== "send" + ex) { ES.arm = "send" + ex; rr(); return; } // второе нажатие — «всё равно отправить»
    ES.busy = "send"; ES.arm = ""; rr();
    try {
      const r = await api("POST", "/api/essay", { exam: ex, body: f.body, source: f.source, topic: ex === "roge" ? f.topic : "", izlWords: ex === "roge" && String(f.izl).trim() !== "" ? Math.max(0, Math.floor(+f.izl) || 0) : undefined, tutor_id: ES.tutor || (T[0] && T[0].id) || "" });
      Object.assign(f, { body: "", source: "", izl: "" }); saveDraft(true);
      say(`✅ Сочинение отправлено${r.tutor && r.tutor.name ? " — " + r.tutor.name : " репетитору"}. Как проверит — придёт уведомление`);
      await load(true);
    } catch (e) { say("⚠️ " + (e.message || e)); }
    ES.busy = ""; rr();
  };

  // ---------- открыть / закрыть сочинение ----------
  W.esOpen = async (id) => {
    const from = curTab(); ES.back = !from || from === "hw" ? "hw" : from;
    ES.cur = null; ES.edit = null; ES.arm = ""; ES.open = id;
    if (from !== "hw" && typeof W.navGo === "function") W.navGo("hw");
    ES.open = id; rr(); scrollTo(0, 0);
    try { ES.cur = await api("GET", "/api/essay/" + id); ES.err = ""; initEdit(); load(true); if (typeof W.refreshPlan === "function") W.refreshPlan(); }
    catch (e) { ES.open = ""; say("⚠️ " + (e.message || e)); }
    rr();
  };
  W.esClose = () => { const b = ES.back; ES.open = ""; ES.cur = null; ES.edit = null; if (b && b !== "hw" && typeof W.navGo === "function") W.navGo(b); else rr(); scrollTo(0, 0); };
  function initEdit() {
    const c = ES.cur; if (!c || c.me !== "tutor") { ES.edit = null; return; }
    const s = {}, cm = {}; for (const [k, v] of Object.entries(c.scores || {})) { s[k] = v.s; cm[k] = v.c || ""; }
    ES.edit = { s, c: cm, comment: c.comment || "", off: !!c.offText, dirty: false };
  }

  // ---------- действия: репетитор ----------
  W.esSet = (id, v) => { // ГК/ФК в ОГЭ — по желанию: повторное нажатие снимает балл
    const e = ES.edit; if (!e || !ES.cur) return; const joint = (crit(ES.cur.exam, ES.cur.yr).crit.find((c) => c.id === id) || {}).joint;
    e.s[id] = joint && e.s[id] === v ? undefined : v; e.dirty = true; rr(); };
  W.esCm = (id, v) => { if (ES.edit) { ES.edit.c[id] = v; ES.edit.dirty = true; } };
  W.esComment = (v) => { if (ES.edit) { ES.edit.comment = v; ES.edit.dirty = true; } };
  W.esOff = (on) => { if (ES.edit) { ES.edit.off = !!on; ES.edit.dirty = true; rr(); } };
  W.esUseAi = () => { const c = ES.cur, e = ES.edit; if (!c || !e || !c.ai) return; for (const [k, v] of Object.entries(c.ai.criteria || {})) { e.s[k] = v.s; if (!e.c[k] && v.reason) e.c[k] = v.reason.slice(0, 400); } e.dirty = true; say("Баллы ИИ подставлены — проверьте и сохраните"); rr(); };
  W.esSave = async () => {
    const c = ES.cur, e = ES.edit; if (!c || !e || ES.busy) return; const S = crit(c.exam, c.yr);
    const miss = S.crit.filter((x) => !x.joint && (e.s[x.id] === undefined || e.s[x.id] === null));
    const R = rules(c.exam, e.s, c.words, e.off, c.yr, c.izlWords);
    if (miss.length && !R.notes.length) { say("Поставьте балл: " + miss.map((x) => x.code).join(", ")); const el = document.getElementById("esc-" + miss[0].id); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    const scores = {}; for (const x of S.crit) { const v = R.locked[x.id] && e.s[x.id] === undefined && !x.joint ? 0 : e.s[x.id]; if (v !== undefined) scores[x.id] = { s: v, c: e.c[x.id] || "" }; }
    ES.busy = "save"; rr();
    try { ES.cur = await api("POST", `/api/essay/${c.id}/score`, { scores, comment: e.comment, offText: e.off }); initEdit(); say("✅ Оценка сохранена — ученик её увидит"); load(true); if (typeof W.refreshPlan === "function") W.refreshPlan(); }
    catch (x) { say("⚠️ " + (x.message || x)); }
    ES.busy = ""; rr();
  };
  W.esAi = async () => {
    const c = ES.cur; if (!c || ES.busy) return; ES.busy = "ai"; rr();
    try { const keep = ES.edit; ES.cur = await api("POST", `/api/essay/${c.id}/ai`); if (keep && keep.dirty) ES.edit = keep; else initEdit(); if (ES.data && ES.cur.quota) ES.data.quota = ES.cur.quota; say("✅ Предварительная проверка готова"); if (typeof W.refreshPlan === "function") W.refreshPlan(); }
    catch (x) { say("⚠️ " + (x.message || x)); }
    ES.busy = ""; rr();
  };
  W.esDel = async () => {
    const c = ES.cur; if (!c) return; if (ES.arm !== "del") { ES.arm = "del"; rr(); return; }
    try { await api("DELETE", "/api/essay/" + c.id); say("Сочинение удалено"); ES.arm = ""; await load(true); W.esClose(); } catch (x) { say("⚠️ " + (x.message || x)); }
  };

  // ---------- вид: общие кусочки ----------
  const wcHTML = (ex) => { const n = words(ES.form[ex].body), m = MIN[ex]; return `<span>Слов: <b>${n}</b></span><span class="${n && n < m ? "es-low" : ""}">${!n ? `минимум ${m}` : n < m ? `до минимума ещё ${m - n}` : "объём достаточный ✓"}</span>`; };
  const num = (ex) => `<span class="es-no">${NUM[ex]}</span>`;
  const ttl = (e) => `${EXN[e.exam]} · №${NUM[e.exam]}${e.topic ? " (" + E(e.topic) + ")" : ""}`;
  const statusTag = (e, me) => (e.status === "checked" ? `<span class="es-score"><b>${e.total}</b><small>из ${e.max}</small></span>` : `<span class="es-tag${e.fresh && me === "tutor" ? " new" : ""}">${me === "tutor" ? (e.fresh ? "новое" : "ждёт проверки") : "на проверке"}</span>`);
  function row(e, me) {
    return `<button class="es-row${e.fresh ? " fresh" : ""}" onclick="esOpen('${e.id}')">${num(e.exam)}<span class="es-rt"><b>${me === "tutor" ? E(e.student.name) : ttl(e)}</b><small>${me === "tutor" ? ttl(e) + " · " : ""}${E(ft(e.createdAt))} · ${e.words} ${pl(e.words, "слово", "слова", "слов")}${e.short ? ` · <span class="es-low">меньше ${MIN[e.exam]}</span>` : ""}${me === "student" && e.fresh ? ` · <span class="es-new">новая оценка</span>` : ""}</small></span>${statusTag(e, me)}</button>`;
  }

  /** блок «Сочинения» для вкладки «ДЗ»: репетитору — присланные (sid — только этого ученика), ученику — его работы */
  W.esCard = function (sid) {
    if (!ES.data) { load(); return ""; }
    const me = ES.data.role; let L = ES.data.list || []; if (sid) L = L.filter((e) => e.student.id === sid);
    if (!L.length) return me === "tutor" && !sid ? "" : "";
    const fresh = L.filter((e) => (me === "tutor" ? e.status === "new" : e.fresh)).length;
    const head = `<div class="es-h"><h3>Сочинения</h3>${fresh ? `<span class="es-badge">${fresh} ${me === "tutor" ? pl(fresh, "ждёт проверки", "ждут проверки", "ждут проверки") : pl(fresh, "новая оценка", "новые оценки", "новых оценок")}</span>` : `<span class="mut">${L.length} ${pl(L.length, "работа", "работы", "работ")}</span>`}</div>`;
    const MAXR = 6, more = L.length > MAXR && !ES.all;
    return `<div class="card es es-list">${head}<div class="es-rows">${(more ? L.slice(0, MAXR) : L).map((e) => row(e, me)).join("")}</div>${more ? `<button class="es-more" onclick="ES.all=1;render()">Показать все · ${L.length}</button>` : ""}</div>`;
  };

  /** форма отправки на странице №27 (ЕГЭ) / №13 (ОГЭ) справочника; репетитору — список присланных */
  W.esForm = function (ex) {
    if (!ES.data) load(); if (STUD()) loadDraft();
    if (!STUD()) {
      const L = ((ES.data && ES.data.list) || []).filter((e) => e.exam === ex);
      return `<div class="card rs-sec es"><h3><i>✎</i>Сочинения учеников</h3><div class="mut" style="font-size:13.5px">Ученик пишет сочинение здесь и отправляет вам — оно появится во вкладке «ДЗ» в разделе «Сочинения». Баллы — по критериям ФИПИ, можно запустить предварительную проверку ИИ.</div>${L.length ? `<div class="es-rows">${L.slice(0, 5).map((e) => row(e, "tutor")).join("")}</div>` : ""}<div class="row"><button onclick="navGo('hw')">Открыть «ДЗ» →</button></div></div>`;
    }
    const f = ES.form[ex], T = (ES.data && ES.data.tutors) || null, wc = words(f.body), short = wc && wc < MIN[ex];
    const tut = !T ? "" : !T.length ? `<div class="es-note">Чтобы отправить сочинение на проверку, свяжитесь с репетитором во вкладке «ДЗ» — сообщите ему свой ID. Пока можно писать и сохранять черновик.</div>`
      : T.length > 1 ? `<label class="es-lab">Кому отправить<select id="esTut" onchange="esTutor(this.value)"><option value="">— выберите репетитора —</option>${T.map((t) => `<option value="${t.id}" ${ES.tutor === t.id ? "selected" : ""}>${E(t.name)}</option>`).join("")}</select></label>` : `<div class="mut" style="font-size:13px">Проверит: <b>${E(T[0].name)}</b></div>`;
    const armed = ES.arm === "send" + ex, mine = ((ES.data && ES.data.list) || []).filter((e) => e.exam === ex);
    return `<div class="card rs-sec rs-essay es es-send"><h3><i>📝</i>Написать сочинение</h3>
      <div class="mut" style="font-size:13.5px">Напиши сочинение и отправь репетитору — он проверит его по критериям ФИПИ, поставит баллы и оставит комментарии.</div>
      ${ex === "roge" ? `<div class="es-lab">Вариант задания<div class="es-seg" role="group" aria-label="Вариант">${["13.1", "13.2", "13.3"].map((t) => `<button class="${f.topic === t ? "on" : ""}" onclick="esTopic('roge','${t}')">${t}</button>`).join("")}</div></div>` : ""}
      <details class="es-src"${f.source ? " open" : ""}><summary>Исходный текст <span id="esSrcN">${f.source.length ? `${f.source.length} / ${LIM.source}` : "по желанию"}</span></summary><textarea id="esSrc" maxlength="${LIM.source}" placeholder="Вставьте текст, по которому пишете${ex === "rege" ? " (для ЕГЭ сочинение пишется по тексту)" : ""}…" oninput="esIn('${ex}','source',this.value)">${E(f.source)}</textarea></details>
      <textarea id="esBody" class="es-paper" maxlength="${LIM.body}" placeholder="Текст сочинения…" oninput="esIn('${ex}','body',this.value)">${E(f.body)}</textarea>
      <div class="rs-words" id="esWc">${wcHTML(ex)}</div>
      ${ex === "roge" ? `<label class="es-lab">Слов в изложении <span class="mut">(по желанию)</span><input id="esIzl" type="number" min="0" max="5000" inputmode="numeric" value="${E(f.izl || "")}" placeholder="например, 90" oninput="esIn('roge','izl',this.value)"></label><div class="mut" style="font-size:12.5px">Если в изложении и сочинении вместе 139 слов и меньше, грамотность (ГК1–ГК4, ФК1) оценивается нулём.</div>` : ""}
      <div class="es-warn" id="esWarn"${short ? "" : " hidden"}>${ex === "rege" ? "Меньше 150 слов — на ЕГЭ такое сочинение получает 0 баллов. Отправить всё равно можно, но лучше дописать." : "Меньше 70 слов — по правилам ФИПИ работа по всем критериям оценивается нулём. Отправить всё равно можно."}</div>
      ${tut}
      <div class="row es-act">${T && T.length ? `<button class="pri${armed ? " es-armed" : ""}" id="esSendB" ${ES.busy === "send" ? "disabled" : ""} onclick="esSend('${ex}')">${ES.busy === "send" ? "Отправляю…" : armed ? "Всё равно отправить" : "Отправить репетитору"}</button>` : `<button class="pri" onclick="navGo('hw')">Связаться с репетитором</button>`}<button onclick="esDraft()">Сохранить черновик</button></div></div>
      ${mine.length ? `<div class="card es es-list"><div class="es-h"><h3>Мои сочинения</h3><span class="mut">${mine.length}</span></div><div class="es-rows">${mine.slice(0, 8).map((e) => row(e, "student")).join("")}</div></div>` : ""}`;
  };

  /** таблица критериев (вместо старого списка на странице №27/№13) */
  W.esCrit = function (ex) {
    const S = crit(ex); if (!S) { load(); return ""; }
    let g0 = ""; const rows = S.crit.map((c) => { const g = c.group !== g0 ? `<tr class="es-g"><td colspan="3">${E(c.group)}</td></tr>` : ""; g0 = c.group; return g + `<tr><td><b>${E(c.code)}</b></td><td>${E(c.name)}<small>${c.levels.map(E).join("<br>")}</small></td><td>${c.max}</td></tr>`; }).join("");
    return `<div class="card rs-sec es"><h3><i>✎</i>Критерии проверки · ${S.max} ${pl(S.max, "балл", "балла", "баллов")}${S.jointMax ? ` + ${S.jointMax} за грамотность` : ""}</h3><div class="es-tw"><table class="rs-tbl es-ct"><tr><th>Код</th><th>Что проверяют</th><th>Макс.</th></tr>${rows}</table></div>
      <ul class="rs-ul es-rules">${S.rules.map((r) => `<li>${E(r)}</li>`).join("")}</ul><div class="mut" style="font-size:12.5px">По материалам ФИПИ ${S.year || 2026} года${S.draft ? " (уровни баллов уточняются)" : ""}.${ex === "roge" && S.year !== 2027 ? " В ОГЭ-2027 СК2 — «примеры и пояснения к ним», до 4 баллов: каждый пример из текста нужно пояснить." : ""}</div></div>`;
  };

  // ---------- вид: одно сочинение ----------
  function quotes(q) { return q && q.length ? `<div class="es-qs">${q.map((x) => { const [a, b] = String(x).split(/\s*→\s*/); return `<span class="es-q"><s>${E(a)}</s>${b ? ` → <ins>${E(b)}</ins>` : ""}</span>`; }).join("")}</div>` : ""; }
  function aiBox(c) {
    const A = c.ai, S = crit(c.exam, c.yr), q = (ES.data && ES.data.quota) || c.quota;
    const btn = c.canAi ? `<button class="es-aib" ${ES.busy === "ai" || !c.aiLeft ? "disabled" : ""} onclick="esAi()">${ES.busy === "ai" ? "Проверяю… это займёт до минуты" : A ? "Проверить ИИ ещё раз" : "Предварительная проверка ИИ"}</button>` : "";
    const left = c.canAi ? `<small class="mut">${c.aiLeft ? `Осталось для этой работы: ${c.aiLeft}` : "Для этой работы проверки закончились"}${q ? ` · помощник сегодня: ${q.used} из ${q.limit}` : ""}</small>` : "";
    if (!A) return c.canAi ? `<div class="card es es-ai"><div class="es-aih"><span class="es-pre">Предварительно · ИИ</span></div><div class="mut" style="font-size:13.5px">${c.me === "tutor" ? "Нейросеть расставит черновые баллы по критериям, объяснит их и выпишет ошибки с цитатами. Окончательные баллы ставите вы." : "Нейросеть подскажет, где теряются баллы, и выпишет ошибки. Это черновая проверка — окончательные баллы поставит репетитор."}</div><div class="row">${btn}</div>${left}</div>` : "";
    const rowsAi = S.crit.filter((x) => A.criteria[x.id]).map((x) => { const v = A.criteria[x.id]; return `<div class="es-air"><span class="es-code">${E(x.code)}</span><div><b>${E(x.name)}</b> <span class="es-ais">${v.s}/${x.max}</span>${v.reason ? `<div class="es-air-t">${E(v.reason)}</div>` : ""}${quotes(v.quotes)}</div></div>`; }).join("");
    return `<div class="card es es-ai"><div class="es-aih"><span class="es-pre">Предварительно · ИИ</span><span class="es-ait">${A.total}<small>/${A.max}${A.joint !== null && A.joint !== undefined ? ` · грамотность ${A.joint}/${S.jointMax}` : ""}</small></span></div>
      <div class="es-warnai">Это черновая оценка нейросети — она может ошибаться. ${c.status === "checked" ? "Окончательные баллы — у репетитора, выше." : "Окончательные баллы ставит репетитор."}</div>
      ${A.notes && A.notes.length ? `<div class="es-rule">${A.notes.map(E).join("<br>")}</div>` : ""}${A.summary ? `<p class="es-sum">${E(A.summary)}</p>` : ""}
      <details class="es-aid"${c.me === "tutor" ? "" : " open"}><summary>По критериям</summary>${rowsAi}</details>
      <div class="row">${c.me === "tutor" ? `<button onclick="esUseAi()">Подставить баллы ИИ в оценку</button>` : ""}${btn}</div>${left}</div>`;
  }
  function scoreForm(c) {
    const S = crit(c.exam, c.yr), e = ES.edit, R = rules(c.exam, e.s, c.words, e.off, c.yr, c.izlWords);
    let g0 = "";
    const rows = S.crit.map((x) => {
      const g = x.group !== g0 ? `<div class="es-gh">${E(x.group)}</div>` : ""; g0 = x.group;
      const v = R.locked[x.id] ? (x.joint && e.s[x.id] === undefined ? undefined : 0) : e.s[x.id], ai = c.ai && c.ai.criteria[x.id];
      const btns = Array.from({ length: x.max + 1 }, (_, k) => `<button class="${v === k ? "on" : ""}" ${R.locked[x.id] ? "disabled" : ""} onclick="esSet('${x.id}',${k})" aria-label="${E(x.code)}: ${k}">${k}</button>`).join("");
      return g + `<div class="es-cr${v === undefined && !x.joint ? " need" : ""}" id="esc-${x.id}"><div class="es-crh"><span class="es-code">${E(x.code)}</span><b>${E(x.name)}</b><span class="es-max">макс. ${x.max}</span></div>
        <details class="es-lv"><summary>Как оценивать</summary>${x.levels.map(E).join("<br>")}</details>
        <div class="es-crb"><div class="es-pts" role="group" aria-label="Баллы ${E(x.code)}">${btns}</div>${ai ? `<span class="es-aihint" title="${E(ai.reason || "")}">ИИ: ${ai.s}</span>` : ""}</div>
        <input class="es-cm" maxlength="400" placeholder="Комментарий к ${E(x.code)} (по желанию)" value="${E(e.c[x.id] || "")}" oninput="esCm('${x.id}',this.value)"></div>`;
    }).join("");
    return `<div class="card es es-form"><div class="es-h"><h3>${c.status === "checked" ? "Оценка" : "Поставить баллы"}</h3><span class="mut">критерии ФИПИ ${S.year || 2026}${S.draft ? " (уровни уточняются)" : ""}</span></div>
      <label class="es-off"><input type="checkbox" ${e.off ? "checked" : ""} onchange="esOff(this.checked)"> ${c.exam === "rege" ? "Не по тексту или пересказ текста (0 по всем критериям)" : "Пересказ, переписанный текст или ответ не на тот вопрос (0 по СК1–СК4)"}</label>
      ${R.notes.length ? `<div class="es-rule">${R.notes.map(E).join("<br>")}</div>` : ""}${rows}
      <label class="es-lab">Общий комментарий<textarea maxlength="2000" placeholder="Что получилось, что подтянуть в первую очередь" oninput="esComment(this.value)">${E(e.comment)}</textarea></label>
      <div class="es-bar"><span class="es-tot"><b>${R.total}</b> из ${S.max}${R.joint !== null ? ` <small>· грамотность ${R.joint}/${S.jointMax}</small>` : ""}</span><button class="pri" ${ES.busy === "save" ? "disabled" : ""} onclick="esSave()">${ES.busy === "save" ? "Сохраняю…" : c.status === "checked" ? "Сохранить изменения" : "Сохранить оценку"}</button></div></div>`;
  }
  function result(c) {
    const S = crit(c.exam, c.yr); if (c.status !== "checked") return `<div class="card es es-wait"><span class="es-ink">✒︎</span><div><b>Сочинение на проверке</b><div class="mut">Как только репетитор поставит баллы, здесь появится оценка по каждому критерию и комментарии. Придёт уведомление.</div></div></div>`;
    const pct = Math.round((c.total / c.max) * 100);
    const rows = S.crit.filter((x) => c.scores[x.id]).map((x) => { const v = c.scores[x.id]; return `<div class="es-rr"><span class="es-code">${E(x.code)}</span><div class="es-rrt"><b>${E(x.name)}</b>${v.c ? `<div>${E(v.c)}</div>` : ""}</div><span class="es-rrs ${v.s === x.max ? "full" : v.s ? "" : "zero"}">${v.s}<small>/${x.max}</small></span></div>`; }).join("");
    return `<div class="card es es-res"><div class="es-resh"><div class="es-big"><b>${c.total}</b><span>из ${c.max}</span></div><div style="flex:1;min-width:0"><b class="es-rt2">${pct >= 80 ? "Отличная работа!" : pct >= 55 ? "Хорошая работа" : "Есть над чем поработать"}</b><div class="es-meter"><i style="width:${pct}%"></i></div><div class="mut" style="font-size:13px">Проверено ${E(ft(c.checkedAt))}${c.joint !== null && c.joint !== undefined ? ` · грамотность ${c.joint}/${S.jointMax}` : ""}</div></div></div>
      ${c.notes && c.notes.length ? `<div class="es-rule">${c.notes.map(E).join("<br>")}</div>` : ""}${c.comment ? `<blockquote class="es-tc"><small>Комментарий репетитора</small>${E(c.comment)}</blockquote>` : ""}<div class="es-rrs-l">${rows}</div></div>`;
  }
  function view() {
    const c = ES.cur;
    if (!c) return `<div class="es-top"><button onclick="esClose()">← Назад</button></div><div class="card mut">Загружаю…</div>`;
    const tutor = c.me === "tutor";
    const head = `<div class="card es es-head"><span class="es-kick">${num(c.exam)} ${E(EXN[c.exam])} · задание ${NUM[c.exam]}${c.topic ? " · " + E(c.topic) : ""}</span><h2>${tutor || c.me === "admin" ? E(c.student.name) : "Моё сочинение"}</h2>
      <div class="es-chips"><span>${c.words} ${pl(c.words, "слово", "слова", "слов")}</span>${c.short ? `<span class="warn">меньше ${MIN[c.exam]} слов</span>` : ""}<span>${E(ft(c.createdAt))}</span>${tutor ? "" : `<span>Проверяет: ${E(c.tutor.name)}</span>`}<span class="${c.status === "checked" ? "ok" : ""}">${c.status === "checked" ? `проверено · ${c.total}/${c.max}` : "ждёт проверки"}</span></div></div>`;
    const text = `<div class="card es es-text">${c.source ? `<details class="es-src"><summary>Исходный текст <span>${words(c.source)} ${pl(words(c.source), "слово", "слова", "слов")}</span></summary><div class="es-srct">${E(c.source)}</div></details>` : `<div class="mut" style="font-size:13px">Исходный текст не приложен.</div>`}<div class="es-paper es-read">${E(c.body)}</div></div>`;
    const del = c.me === "student" && c.status !== "checked" ? `<div class="row"><button class="del" onclick="esDel()">${ES.arm === "del" ? "Точно удалить?" : "Удалить сочинение"}</button></div>` : "";
    return `<div class="es-top"><button onclick="esClose()">← Назад</button></div>${head}${tutor ? "" : result(c)}${text}${tutor ? aiBox(c) + scoreForm(c) : aiBox(c)}${del}`;
  }

  // ---------- встраиваемся во вкладку «ДЗ» ----------
  (function hookHw() {
    const old = W.vHw; if (typeof old !== "function" || old.__es) return;
    W.vHw = function () {
      if (ES.open) return `<div class="hw es-page">${view()}</div>`;
      if (!ES.data && !ES.loading && !ES.err) load();
      const html = old.apply(this, arguments), H = W.HW || {};
      if (!/^<div class="hw">/.test(html) || H.view === "hw" || !H.data) return html;
      const card = H.view === "student" && H.link ? W.esCard(H.link.other.id) : H.view === "list" ? W.esCard() : "";
      if (!card) return html;
      if (H.view === "student") return html.replace(/<\/div>$/, card + "</div>"); // у ученика в карточке репетитора — после списка ДЗ
      return html.replace(/^<div class="hw">/, '<div class="hw">' + card);
    };
    W.vHw.__es = 1;
  })();
  // уходим со вкладки «ДЗ» — открытое сочинение закрывается (как и открытое ДЗ)
  (function hookAway() { if (typeof W.render !== "function" || W.render.__es) { if (!W.render) addEventListener("load", hookAway); return; } const old = W.render;
    W.render = function () { try { if (ES.open && curTab() !== "hw") { ES.open = ""; ES.cur = null; ES.edit = null; } } catch (e) {} return old.apply(this, arguments); }; Object.assign(W.render, old); W.render.__es = 1; })();

  // живые обновления: новое сочинение, оценка, проверка ИИ
  W.esLive = (ev) => {
    if (!ev || ev.t !== "essay") return;
    if (ES.data || curTab() === "hw") load(true);
    if (ES.cur && ES.cur.id === ev.id) {
      if (ev.what === "deleted") { ES.open = ""; ES.cur = null; rr(); return; }
      const a = document.activeElement; if (ES.edit && ES.edit.dirty) return; // репетитор сейчас ставит баллы — не сбиваем
      if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
      api("GET", "/api/essay/" + ev.id).then((r) => { ES.cur = r; initEdit(); rr(); }).catch(() => {});
    }
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && ES.data) load(true); });
  // вкладка «ДЗ» могла отрисоваться раньше, чем загрузился этот файл (страница открыта сразу на #/hw) — подгружаем и перерисовываем
  const kick = () => { if (curTab() === "hw" && !ES.data && !ES.loading) load(); };
  setTimeout(kick, 0); addEventListener("load", () => setTimeout(kick, 0)); document.addEventListener("plan", kick);

  const css = `
  .es{--es-ox:#7A1F2B;--es-gold:#A47A35;--es-rule:rgba(122,31,43,.10);--es-ink:#2A2233}
  :root:not([data-subj="rus"]) .es{--ac:#7A1F2B;--ac2:#A47A35;--acl:#F4E4E0;--acl2:#F4EAD4;--f-ser:"Lora",Georgia,"Times New Roman",serif;--f-dis:"Lora",Georgia,serif}
  :root:not([data-subj="rus"])[data-theme="dark"] .es{--ac:#E3A08F;--ac2:#D9B676;--acl:#3A2224;--acl2:#3A2F20}
  :root[data-theme="dark"] .es{--es-ox:#E3A08F;--es-gold:#D9B676;--es-rule:rgba(217,182,118,.08);--es-ink:#F2E9DC}
  .es{min-width:0}.rs-sec.es,.es-form,.es-ai,.es-res,.es-text{grid-template-columns:minmax(0,1fr)}.es>*{min-width:0}
  .es h2,.es h3{font-family:var(--f-dis);letter-spacing:0}
  .es button.pri{background:var(--ac);border-color:var(--ac);color:#fff}
  :root[data-theme="dark"] .es button.pri{color:#2A0E13}
  .es-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}.es-h h3{margin:0;font-size:18px;font-weight:600}
  .es-badge{font:600 12px var(--f-ui,inherit);color:#fff;background:var(--ac);border-radius:999px;padding:3px 10px}
  .es-rows{display:grid;margin-top:8px}
  .es-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--line);border-radius:0;padding:11px 2px;cursor:pointer;transition:background .2s}
  .es-row:first-child{border-top:0}.es-row:hover{background:color-mix(in srgb,var(--acl) 55%,transparent)}
  .es-row.fresh .es-rt b{color:var(--ac)}.es-row.fresh{box-shadow:inset 3px 0 0 var(--ac);padding-left:10px}
  .es-no{flex:0 0 auto;min-width:34px;height:30px;border-radius:9px;display:inline-grid;place-items:center;font:600 14px var(--f-ser);color:#fff;background:linear-gradient(135deg,#3E111A,#7A1F2B);box-shadow:0 4px 10px rgba(122,31,43,.22)}
  .es-rt{flex:1;min-width:0;display:grid;gap:2px}.es-rt b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.es-rt small{color:var(--mut);font-size:12.5px;line-height:1.4}
  .es-low{color:var(--warn,#A86A12);font-weight:600}.es-new{color:var(--ac);font-weight:700}
  .es-tag{flex:0 0 auto;font:600 12px var(--f-ui,inherit);border-radius:999px;padding:3px 10px;background:var(--acl2);color:var(--es-gold)}.es-tag.new{background:var(--ac);color:#fff}
  :root[data-theme="dark"] .es-tag.new{color:#2A0E13}
  .es-score{flex:0 0 auto;display:flex;align-items:baseline;gap:3px}.es-score b{font:600 22px/1 var(--f-ser);color:var(--ac)}.es-score small{color:var(--mut);font-size:12px}
  .es-more{margin-top:6px;width:100%;font-size:13.5px}
  .es-send textarea{width:100%}
  .es-paper{font:16.5px/28px var(--f-ser);color:var(--tx);background:var(--card) repeating-linear-gradient(transparent 0 27px,var(--es-rule) 27px 28px);background-attachment:local;border:1.5px solid var(--bd);border-radius:14px;padding:14px 14px 14px 30px;position:relative;box-shadow:inset 22px 0 0 -21px color-mix(in srgb,var(--ac) 45%,transparent)}
  textarea.es-paper{min-height:300px;resize:vertical;display:block}
  .es-read{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:10px}
  .es-src{border:1px solid var(--line);border-radius:12px;padding:8px 12px;background:color-mix(in srgb,var(--acl2) 40%,var(--card))}
  .es-src summary{cursor:pointer;font-weight:600;color:var(--ac);display:flex;justify-content:space-between;gap:8px;list-style:none}.es-src summary::-webkit-details-marker{display:none}
  .es-src summary:before{content:"▸";margin-right:4px;transition:transform .2s}.es-src[open] summary:before{transform:rotate(90deg)}
  .es-src summary span{margin-left:auto;font-weight:500;font-size:12.5px;color:var(--mut)}
  .es-src textarea{margin-top:8px;width:100%;min-height:140px;font:14.5px/1.55 var(--f-ser);border-radius:10px}
  .es-srct{margin-top:8px;white-space:pre-wrap;font:14.5px/1.6 var(--f-ser);color:var(--tx);max-height:340px;overflow:auto}
  .es-warn{border-radius:12px;padding:9px 12px;background:#FFF1DE;color:#7A4A00;font-size:13.5px;line-height:1.45;border-left:3px solid #D48A1C}
  :root[data-theme="dark"] .es-warn{background:#3A2A10;color:#FFC266}
  .es-note{border-radius:12px;padding:10px 12px;background:var(--acl);color:var(--tx);font-size:13.5px;line-height:1.45}
  .es-lab{display:grid;gap:6px;font-size:13px;font-weight:600;color:var(--mut)}.es-lab select,.es-lab textarea{font-weight:400;color:var(--tx)}.es-lab textarea{min-height:76px;font:15px/1.5 var(--f-ser)}
  .es-seg{display:inline-flex;gap:4px;background:var(--bg);border-radius:12px;padding:3px;width:max-content}.es-seg button{border:0;background:transparent;padding:6px 14px;border-radius:9px;font-weight:600;color:var(--mut)}.es-seg button.on{background:var(--card);color:var(--ac);box-shadow:0 2px 8px rgba(122,31,43,.14)}
  .es-act{flex-wrap:wrap}.es-armed{background:#B3261E!important;border-color:#B3261E!important}
  .es-top{display:flex}.es-page{gap:12px}
  .es-head{display:grid;gap:8px;background:linear-gradient(var(--card),var(--card)) padding-box,linear-gradient(120deg,#7A1F2B,#B08A4A) border-box;border:1.5px solid transparent}
  .es-kick{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--mut);font-weight:600;letter-spacing:.02em}.es-kick .es-no{min-width:30px;height:26px;font-size:13px}
  .es-head h2{margin:0;font-size:clamp(21px,5vw,26px);font-weight:700;line-height:1.2}
  .es-chips{display:flex;gap:6px;flex-wrap:wrap}.es-chips span{font-size:12.5px;border-radius:999px;padding:3px 10px;background:var(--bg);border:1px solid var(--line);color:var(--mut)}
  .es-chips .warn{background:#FFF1DE;color:#7A4A00;border-color:#F0D2A4}.es-chips .ok{background:var(--goodl);color:var(--good);border-color:transparent;font-weight:600}
  :root[data-theme="dark"] .es-chips .warn{background:#3A2A10;color:#FFC266;border-color:#5a4220}
  .es-text{display:grid;gap:4px}
  .es-wait{display:flex;gap:14px;align-items:center}.es-ink{font:italic 600 30px/1 var(--f-ser);color:var(--ac);width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:var(--acl);flex:0 0 auto}
  .es-res{display:grid;gap:12px}.es-resh{display:flex;gap:16px;align-items:center}
  .es-big{flex:0 0 auto;width:84px;height:84px;border-radius:22px;display:grid;place-content:center;text-align:center;color:#fff;background:linear-gradient(135deg,#3E111A,#7A1F2B 60%,#A47A35);box-shadow:0 10px 24px rgba(122,31,43,.28)}
  .es-big b{font:700 34px/1 var(--f-ser)}.es-big span{font-size:12px;opacity:.85;margin-top:2px}
  .es-rt2{font:600 18px/1.25 var(--f-dis)}.es-meter{height:7px;border-radius:999px;background:var(--acl);overflow:hidden;margin:8px 0 6px}.es-meter i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#7A1F2B,#B08A4A)}
  .es-tc{margin:0;border-left:3px solid var(--ac);background:var(--acl);border-radius:0 12px 12px 0;padding:10px 14px;font:italic 15px/1.55 var(--f-ser);white-space:pre-wrap}.es-tc small{display:block;font:600 11.5px var(--f-ui,inherit);letter-spacing:.06em;text-transform:uppercase;color:var(--ac);margin-bottom:4px;font-style:normal}
  .es-rrs-l{display:grid}.es-rr{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid var(--line)}.es-rr:first-child{border-top:0}
  .es-code{flex:0 0 auto;min-width:40px;text-align:center;font:600 13px/24px var(--f-ser);color:var(--ac);background:var(--acl);border-radius:8px;padding:0 6px}
  .es-rrt{flex:1;min-width:0;font-size:14px;line-height:1.45}.es-rrt b{font-weight:600;font-size:14.5px}.es-rrt div{color:var(--mut);margin-top:2px}
  .es-rrs{flex:0 0 auto;font:600 18px/24px var(--f-ser);color:var(--tx)}.es-rrs small{font-size:12px;color:var(--mut)}.es-rrs.full{color:var(--good)}.es-rrs.zero{color:var(--bad)}
  .es-rule{border-radius:12px;padding:9px 12px;background:var(--badl);color:var(--bad);font-size:13.5px;font-weight:600;line-height:1.45}
  .es-ai{display:grid;gap:10px;border:1.5px dashed color-mix(in srgb,var(--es-gold) 65%,var(--bd));background:linear-gradient(135deg,color-mix(in srgb,var(--acl2) 55%,var(--card)),var(--card))}
  .es-aih{display:flex;justify-content:space-between;align-items:center;gap:10px}
  .es-pre{font:700 11.5px var(--f-ui,inherit);letter-spacing:.07em;text-transform:uppercase;color:var(--es-gold);background:var(--acl2);border:1px dashed var(--es-gold);border-radius:999px;padding:4px 10px}
  .es-ait{font:600 26px/1 var(--f-ser);color:var(--es-gold)}.es-ait small{font-size:13px;color:var(--mut)}
  .es-warnai{font-size:13px;color:var(--mut);line-height:1.45}
  .es-sum{margin:0;font:15px/1.55 var(--f-ser)}
  .es-aid summary{cursor:pointer;font-weight:600;color:var(--ac);font-size:14px}
  .es-air{display:flex;gap:10px;padding:9px 0;border-top:1px solid var(--line);font-size:14px;line-height:1.45}.es-air:first-of-type{border-top:0}.es-air>div{flex:1;min-width:0}.es-air .es-code{align-self:flex-start}
  .es-ais{font:600 14px var(--f-ser);color:var(--es-gold);margin-left:4px}.es-air-t{color:var(--mut);margin-top:2px}
  .es-qs{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.es-q{font:13.5px/1.4 var(--f-ser);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:2px 8px;overflow-wrap:anywhere}
  .es-q s{text-decoration:underline wavy var(--bad);text-decoration-thickness:1px;text-underline-offset:3px;color:var(--tx)}.es-q ins{text-decoration:none;color:var(--good);font-weight:600}
  .es-aib{background:var(--card);border-color:color-mix(in srgb,var(--es-gold) 60%,var(--bd));color:var(--tx);font-weight:600}.es-aib:before{content:"✦ ";color:var(--es-gold)}
  .es-form{display:grid;gap:10px}
  .es-off{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;color:var(--mut);line-height:1.4}.es-off input{margin-top:2px;accent-color:var(--ac);width:16px;height:16px;flex:0 0 auto}
  .es-gh{font:600 12px var(--f-ui,inherit);letter-spacing:.07em;text-transform:uppercase;color:var(--es-gold);margin:8px 0 -4px;padding-bottom:4px;border-bottom:1px solid var(--line)}
  .es-cr{display:grid;gap:7px;padding:10px 0 4px}.es-cr.need .es-code{background:var(--ac);color:#fff}
  .es-crh{display:flex;align-items:center;gap:9px}.es-crh b{flex:1;min-width:0;font-size:14.5px;font-weight:600}.es-max{font-size:12px;color:var(--mut);flex:0 0 auto}
  .es-lv{font-size:12.5px;color:var(--mut);line-height:1.5}.es-lv summary{cursor:pointer;color:var(--ac);font-weight:500;width:max-content}
  .es-crb{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .es-pts{display:inline-flex;gap:4px;background:var(--bg);border-radius:12px;padding:3px}
  .es-pts button{min-width:42px;height:38px;border:0;border-radius:9px;background:transparent;font:600 16px var(--f-ser);color:var(--mut);padding:0 10px;box-shadow:none}
  .es-pts button.on{background:var(--ac);color:#fff;box-shadow:0 3px 10px rgba(122,31,43,.28)}
  :root[data-theme="dark"] .es-pts button.on{color:#2A0E13}
  .es-pts button:disabled{opacity:.45;cursor:not-allowed}
  .es-aihint{font:600 12.5px var(--f-ui,inherit);color:var(--es-gold);background:var(--acl2);border:1px dashed var(--es-gold);border-radius:999px;padding:3px 9px;cursor:help}
  .es-cm{width:100%;font-size:14px;padding:7px 10px;border-radius:10px}
  .es-bar{position:sticky;bottom:8px;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:4px;padding:10px 10px 10px 16px;border-radius:16px;background:var(--card);border:1.5px solid color-mix(in srgb,var(--ac) 30%,var(--bd));box-shadow:0 10px 30px rgba(74,21,32,.16)}
  .es-tot{font-size:14px;color:var(--mut);white-space:nowrap}.es-bar button{white-space:nowrap;flex:0 0 auto}.es-tot b{font:700 26px/1 var(--f-ser);color:var(--ac);margin-right:2px}.es-tot small{font-size:12px}
  .es-tw{overflow-x:auto}.es-ct td small{display:block;color:var(--mut);font-size:12px;line-height:1.45;margin-top:3px}.es-ct td:last-child,.es-ct th:last-child{text-align:center;font:600 15px var(--f-ser)}
  .es-ct tr.es-g td{font:600 11.5px var(--f-ui,inherit);letter-spacing:.07em;text-transform:uppercase;color:var(--es-gold);padding-top:12px;text-align:left!important}
  .es-rules{margin:4px 0 0}
  @media (max-width:520px){.es-paper{padding-left:22px;font-size:16px}.es-resh{gap:12px}.es-big{width:72px;height:72px;border-radius:18px}.es-big b{font-size:28px}.es-pts button{min-width:40px}.es-bar{padding-left:12px;margin-right:52px;gap:8px}.es-bar button{padding:9px 12px}.es-tot b{font-size:23px}.es-ct td small{display:none}}
  @media (prefers-reduced-motion:reduce){.es-row,.es-src summary:before{transition:none}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
