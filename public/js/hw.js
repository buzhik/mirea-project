/* v34. Вкладка «ДЗ»: ID аккаунта, связь репетитор–ученик по заявке (как «в друзья»), домашние задания.
   Репетитор: связанные ученики → слабые номера → выдать задания из банка → прогресс, результат «верно/ошибка», комментарии.
   Ученик: заявки, список ДЗ, галочки «сделал», отметка «не получилось», вопросы к каждому заданию.
   Подключается до nav.js, чтобы успеть прочитать адрес вида #/hw/<id> из письма. */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const fd = (d) => (d ? d.split("-").reverse().join(".") : "");
  const ft = (t) => { try { const d = new Date(t), n = new Date(); return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", ...(d.getFullYear() !== n.getFullYear() ? { year: "numeric" } : {}) }).replace(".", "") + ", " + d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const STUD = () => typeof window.isStudent === "function" && window.isStudent();
  const api = (m, u, b) => window.tutorApi(m, u, b);
  // перерисовка вкладки; если человек печатал в поле с id (ответ, комментарий, код), курсор остаётся там же
  const rr = () => { if (!(typeof tab !== "undefined" && tab === "hw" && typeof render === "function")) return;
    const a = document.activeElement, id = a && a.id && /^(INPUT|TEXTAREA)$/.test(a.tagName) ? a.id : "", ss = id ? a.selectionStart : 0, se = id ? a.selectionEnd : 0, val = id ? a.value : "";
    render(); if (!id) return; const n = document.getElementById(id); if (!n || n === a) return; if (n.value !== val) n.value = val; n.focus(); try { n.setSelectionRange(ss, se); } catch (e) {} };
  const say = (m) => { if (typeof flash === "function") flash(m); };
  const oops = (e) => say("⚠️ " + (e && (e.message || e.code) || e));
  const fig = (f) => (typeof figSVG === "function" ? figSVG(f) : "");
  const esc = (s) => (typeof window.esc === "function" ? window.esc(s) : E(s));
  const spec = (e, n) => { try { const s = GXS[e].spec.find((x) => x[0] == n); return s ? s[1].replace(/\s*\(развёрнутое\)/, "").split(":")[0] : ""; } catch (x) { return ""; } };
  // v133: информатика (iege / ioge) — условие и решение в markdown (таблицы, код): рисуем тем же рендером, что и в разделах информатики
  // (inf.js подключается позже — ищем window.infMd в момент отрисовки; нет — показываем как раньше)
  const isInf = (e) => e === "iege" || e === "ioge";
  const txt = (exam, s, cls) => (isInf(exam) && typeof window.infMd === "function" ? `<div class="${cls} hw-if">${window.infMd(s)}</div>` : `<div class="${cls}">${esc(s)}</div>`);
  const exRu = (e) => (typeof examShort === "function" ? examShort(e) : e === "oge" ? "ОГЭ" : e === "base" ? "ЕГЭ база" : "ЕГЭ"); // v102: и ЕГЭ база; v120: и русский
  const name = (u) => (u ? E(u.name || u.email || "") : "—"); // v62: имя и фамилия, а если их нет — почта
  const nm0 = (u) => (u ? u.name || u.email || "" : "");

  // адрес из письма: #/hw/<id>
  const h0 = (location.hash.match(/^#\/?hw\/([a-f0-9]{12})/) || [])[1] || "";
  const HW = window.HW = { data: null, loading: false, err: "", view: h0 ? "hw" : "list", link: null, list: null, cur: null, stats: null, open: h0,
    busy: false, form: { on: false, exam: "ege", nums: [], cnt: 2, due: "", title: "", note: "", answers: "after", useSel: true, rand: false }, cmt: {}, show: {}, code: "" };

  // v137: кабинет предмета — связи приходят все (с полем subjs; чат общий), счётчики и списки ДЗ — только этого предмета
  const SJ = () => { try { return typeof window.SUBJ === "function" ? window.SUBJ() : "math"; } catch (e) { return "math"; } };
  const inSj = (l) => (typeof window.linkInSubj === "function" ? window.linkInSubj(l) : true);
  async function loadLinks(force) {
    if (HW.loading || (HW.data && !force)) return; HW.loading = true;
    try { HW.data = await api("GET", "/api/link?subj=" + SJ()); HW.err = ""; } catch (e) { HW.err = e.message || "Не загрузилось"; }
    HW.loading = false; rr();
  }
  async function loadList(sid) { const sj = SJ(); try { const L = (await api("GET", "/api/hw?subj=" + sj + (sid ? "&student=" + encodeURIComponent(sid) : ""))).list; if (sj === SJ()) HW.list = L; } catch (e) { HW.err = e.message; } rr(); }
  async function loadStats(sid) { const sj = SJ(); try { const r = await api("GET", "/api/hw/stats?subj=" + sj + (sid ? "&student=" + encodeURIComponent(sid) : "")); if (sj === SJ()) HW.stats = r; } catch (e) { HW.stats = null; } rr(); }
  async function loadHw(id) { if (!HW.cur || HW.cur.id !== id) { HW.cur = null; HW.view = "hw"; HW.open = id; rr(); } try { HW.cur = await api("GET", "/api/hw/" + id); HW.err = ""; hwSubjFollow(HW.cur); HW.cur._t0 = Date.now() - (HW.cur.now - HW.cur.started); if (HW.cur.started && !HW.cur.finished) startTimer(); } catch (e) { HW.err = e.message; HW.view = HW.link ? "student" : "list"; } if (window.refreshPlan) refreshPlan(); rr(); }

  /** v137: открыли ДЗ другого предмета (ссылка из письма, уведомление) — тихо переходим в его кабинет */
  function hwSubjFollow(c) { try { const hs = typeof window.examSubj === "function" ? window.examSubj(c.exam) : SJ(); if (hs !== SJ() && typeof window.subjSet === "function") { HW._keep = 1; window.subjSet(hs, { quiet: true }); } } catch (e) {} HW._keep = 0; }
  // ---------- действия: связи ----------
  window.hwCopy = async (c) => { try { await navigator.clipboard.writeText(c); say("✅ ID скопирован: " + c); } catch (e) { say("ID: " + c); } };
  window.hwReq = async () => {
    const el = document.getElementById("hwCode"), code = el ? el.value.trim() : ""; if (!code) { el && el.focus(); return; }
    HW.busy = true; rr();
    try { const r = await api("POST", "/api/link/request", { code, subj: SJ() }); say(r.added ? "✅ Ученик добавлен и в этот предмет" : r.accepted ? "✅ Аккаунты связаны" : "✅ Заявка отправлена — ждём подтверждения"); HW.form.code = ""; await loadLinks(true); }
    catch (e) { oops(e); } HW.busy = false; rr();
  };
  window.hwAccept = async (id) => { try { await api("POST", "/api/link/accept", { id }); say("✅ Заявка принята"); await loadLinks(true); if (window.refreshPlan) refreshPlan(); } catch (e) { oops(e); } };
  window.hwDecline = async (id, what) => { if (!armOk("lk" + id, () => { rr();  })) return; try { await api("POST", "/api/link/decline", { id }); say(what === "cancel" ? "Заявка отменена" : what === "unlink" ? "Связь удалена" : "Заявка отклонена"); await loadLinks(true); if (window.refreshPlan) refreshPlan(); } catch (e) { oops(e); } };
  window.hwJournal = async (id, sid) => {
    try {
      const l = (HW.data.links || []).find((x) => x.id === id);
      if (sid === "+new") { const nm = prompt("Имя ученика в журнале:", (l && (l.other.name || l.other.email.split("@")[0])) || ""); if (!nm) { rr(); return; } const s = { id: uid(), name: nm.trim(), rate: 0, note: "", grade: "", subjs: (l && l.subjs) || [SJ()] }; S.students.push(s); if (typeof upd === "function") upd(); sid = s.id; }
      await api("POST", "/api/link/journal", { id, sid }); if (l) l.journalSid = sid;
      // v137: карточка и связь — с одинаковыми предметами (объединяем)
      const js = sid && typeof stuAny === "function" ? stuAny(sid) : null;
      if (js && l) { const U = ["math", "rus", "inf"].filter((k) => (js.subjs || ["math"]).includes(k) || (l.subjs || ["math"]).includes(k)); js.subjs = U; if (window.jBump) jBump(); if (typeof upd === "function") upd(); if (window.sjSync) await sjSync(js); }
      say("✅ Сохранено"); rr();
    } catch (e) { oops(e); }
  };
  window.hwStudent = (id) => { const l = (HW.data.links || []).find((x) => x.id === id); if (!l) return; HW.link = l; HW.view = "student"; HW.list = null; HW.stats = null; HW.form.on = false; HW.form.nums = []; loadList(l.other.id); loadStats(l.other.id); scrollTo(0, 0); };
  window.hwBack = () => { if (HW.view === "hw") { HW.view = STUD() ? "list" : HW.link ? "student" : "list"; HW.cur = null; if (STUD()) loadList(); else if (HW.link) loadList(HW.link.other.id); } else { HW.view = "list"; HW.link = null; } loadLinks(true); rr(); scrollTo(0, 0); };
  window.hwOpen = (id) => { loadHw(id); scrollTo(0, 0); };

  // ---------- действия: форма выдачи ----------
  const F = HW.form; window.F = F;
  window.hwForm = (on) => { F.on = on; if (on && !F.nums.length && HW.stats && HW.stats.weak && HW.stats.weak.length) { const w = HW.stats.weak.filter((x) => x.exam === F.exam); if (w.length) F.nums = w.map((x) => x.n); } rr(); };
  window.hwF = (k, v) => { F[k] = v; if (k === "exam") F.nums = []; rr(); };
  window.hwFi = (k, v) => { F[k] = v; };
  window.hwNum = (n) => { const s = new Set(F.nums); s.has(n) ? s.delete(n) : s.add(n); F.nums = [...s].sort((a, b) => a - b); rr(); };
  window.hwNumsAll = (part) => { try { const sp = GXS[F.exam].spec; F.nums = part === 0 ? [] : sp.filter((s) => part === "all" || s[2] === part).map((s) => s[0]); } catch (e) {} rr(); };
  window.hwWeak = (exam, n) => { F.on = true; F.rand = true; F.exam = exam; F.nums = [n]; rr(); setTimeout(() => { const el = document.getElementById("hwFormCard"); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, 50); };
  window.hwWeakAll = () => { const w = (HW.stats && HW.stats.weak) || []; if (!w.length) return; F.on = true; F.rand = true; F.exam = w[0].exam; F.nums = w.filter((x) => x.exam === F.exam).map((x) => x.n); rr(); setTimeout(() => { const el = document.getElementById("hwFormCard"); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, 50); };
  const bankSel = () => { try { return [...BK.sel.values()]; } catch (e) { return []; } };
  /** перейти в банк, чтобы отметить задания для этого ученика; в банке появится кнопка «Выдать как ДЗ» */
  window.hwPickBank = () => { if (!HW.link) return; HW.pickFor = { id: HW.link.id, name: (HW.link.journalSid && typeof stu === "function" && stu(HW.link.journalSid) ? stu(HW.link.journalSid).name : nm0(HW.link.other)) }; F.on = true; F.useSel = true; say("Отметьте задания галочками «В подборку» и нажмите «Выдать как ДЗ»"); if (typeof navGo === "function") navGo("bank"); };
  /** вернуться из банка с выбранными заданиями */
  window.hwFromBank = () => { const pf = HW.pickFor; if (typeof navGo === "function") navGo("hw"); HW._away = false; if (pf) { const l = (HW.data && HW.data.links || []).find((x) => x.id === pf.id); if (l) { HW.link = l; HW.view = "student"; HW.list = null; HW.stats = null; loadList(l.other.id); loadStats(l.other.id); } } if (!pf) say("Выбранные задания в форме — откройте ученика и нажмите «Выдать»"); F.on = true; F.useSel = true; rr(); setTimeout(() => { const el = document.getElementById("hwFormCard"); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, 80); };
  window.hwPickDrop = (id) => { try { BK.sel.delete(id); localStorage.setItem("bk_sel", JSON.stringify([...BK.sel.values()])); } catch (e) {} rr(); };
  window.hwPickClear = () => { try { BK.sel.clear(); localStorage.setItem("bk_sel", "[]"); } catch (e) {} rr(); };
  window.hwCreate = async () => {
    if (!HW.link || HW.busy) return;
    const sel = F.useSel ? bankSel() : [], ids = sel.map((x) => x.id), pick = F.rand ? F.nums.map((n) => ({ n, count: F.cnt })) : [];
    if (!ids.length && !pick.length) { say("Выберите номера или подборку из банка"); return; }
    const exam = ids.length && !pick.length ? sel[0].exam : F.exam;
    HW.busy = true; rr();
    try {
      const r = await api("POST", "/api/hw", { student_id: HW.link.other.id, exam, pick, ids, due: F.due, title: F.title, note: F.note, answers: F.answers });
      say(`✅ Выдано: ${r.items.length} ${pl(r.items.length, "задание", "задания", "заданий")}`);
      if (F.useSel) { try { BK.sel.clear(); localStorage.setItem("bk_sel", "[]"); } catch (e) {} }
      F.on = false; F.nums = []; F.title = ""; F.note = ""; F.rand = false; HW.pickFor = null; HW.cur = r; HW.view = "hw"; HW.open = r.id;
    } catch (e) { oops(e); }
    HW.busy = false; rr(); scrollTo(0, 0);
  };

  // ---------- действия: ДЗ ----------
  window.hwItem = async (iid, patch) => { const c = HW.cur; if (!c) return; try { HW.cur = await api("POST", `/api/hw/${c.id}/item/${iid}`, patch); } catch (e) { oops(e); } rr(); };
  const fmtT = (sec) => { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s2 = sec % 60; return (h ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(s2).padStart(2, "0"); };
  const spentText = (sec) => { const m = Math.round(sec / 60); return sec < 60 ? "меньше минуты" : m < 60 ? m + " мин" : Math.floor(m / 60) + " ч " + (m % 60) + " мин"; };
  // v63. Таймер ДЗ. Раньше он ломался: после комментария, обновления по живому событию или выбора ответа задание приходило с сервера заново,
  // без отметки времени старта на этом устройстве — таймер показывал NaN или 0:00 и останавливался насовсем.
  // Теперь точка отсчёта считается для любого пришедшего задания (с поправкой на часы сервера), а секундомер тикает всегда, пока виден.
  const t0 = (c) => { if (c._t0 == null || isNaN(c._t0)) c._t0 = Date.now() - ((c.now || Date.now()) - c.started); return c._t0; };
  const tick = () => { const el = document.getElementById("hwTimer"), c = HW.cur; if (!el || !c || !c.started || c.finished) return; el.textContent = fmtT((Date.now() - t0(c)) / 1000); };
  setInterval(tick, 1000); const startTimer = tick;
  const ansTimers = {};
  const actDone = new Set();
  window.hwAnsIn = (iid, v) => { const it = HW.cur && HW.cur.items.find((x) => x.id === iid); if (it) it.myAnswer = v; clearTimeout(ansTimers[iid]); ansTimers[iid] = setTimeout(() => hwAnsSave(iid), 700); };
  window.hwAnsSave = async (iid) => { const c = HW.cur; if (!c) return; const it = c.items.find((x) => x.id === iid); if (!it) return; clearTimeout(ansTimers[iid]);
    try { const r = await api("POST", `/api/hw/${c.id}/item/${iid}`, { answer: it.myAnswer || "" }); const wasStarted = !!c.started; Object.assign(c, { started: r.started, now: r.now }); c._t0 = Date.now() - (r.now - r.started);
      const st = document.getElementById("as-" + iid); if (st) st.textContent = (it.myAnswer || "").trim() ? "✓ записан" : "";
      if ((it.myAnswer || "").trim() && !actDone.has(iid)) { actDone.add(iid); if (window.stAct) stAct(1); } /* v63: ответ в ДЗ — в счёт дневной цели */ if (!wasStarted && r.started) { rr(); startTimer(); } } catch (e) { oops(e); } };
  window.hwStart = async () => { const c = HW.cur; if (!c) return; try { HW.cur = await api("POST", `/api/hw/${c.id}/work/start`); HW.cur._t0 = Date.now() - (HW.cur.now - HW.cur.started); rr(); startTimer(); const f = document.querySelector(".hw-ans input,.hw-ans textarea"); if (f) f.focus(); } catch (e) { oops(e); } };
  window.hwFinish = async () => { const c = HW.cur; if (!c) return; const blank = c.items.filter((x) => !(x.myAnswer || "").trim()).length;
    if (!armOk("fin", () => { rr();  })) return;
    try { for (const k of Object.keys(ansTimers)) { clearTimeout(ansTimers[k]); } HW.busy = true; rr(); HW.cur = await api("POST", `/api/hw/${c.id}/work/finish`, {}); HW.justFin = c.id; HW.busy = false; rr(); scrollTo(0, 0); countUp(); if (window.refreshPlan) refreshPlan();
      try { const its = (HW.cur && HW.cur.items) || [], ok = its.filter((x) => (x.result || x.auto) === "ok").length; if (ok && ok / its.length >= 0.6 && window.fxWin) setTimeout(() => fxWin(document.querySelector(".hw-out-r") || document.querySelector(".hw-sum") || document.querySelector(".hw-startbox"), true), 420); } catch (e) {} /* v135: праздник, если решено больше половины */ } catch (e) { HW.busy = false; oops(e); rr(); } };
  window.hwDone = (iid, on) => { const it = HW.cur && HW.cur.items.find((x) => x.id === iid); if (it) it.done = on; hwItem(iid, { done: on }); };
  window.hwHard = (iid) => { const it = HW.cur && HW.cur.items.find((x) => x.id === iid); hwItem(iid, { hard: !(it && it.hard) }); };
  window.hwRes = (iid, r) => { const it = HW.cur && HW.cur.items.find((x) => x.id === iid); hwItem(iid, { result: it && it.result === r ? "" : r }); };
  window.hwEdit = async (patch) => { const c = HW.cur; if (!c) return; try { HW.cur = await api("POST", "/api/hw/" + c.id, patch); say("✅ Сохранено"); } catch (e) { oops(e); } rr(); };
  window.hwDel = async () => { const c = HW.cur; if (!c) return; if (!armOk("hwdel", () => { rr();  })) return; try { await api("DELETE", "/api/hw/" + c.id); say("Задание удалено"); HW.cur = null; hwBack(); } catch (e) { oops(e); } };
  window.hwCmtTog = (iid) => { HW.show[iid] = !HW.show[iid]; rr(); setTimeout(() => { const el = document.getElementById("cmt-" + iid); if (el && HW.show[iid]) el.focus(); }, 30); };
  window.hwCmtIn = (iid, v) => { HW.cmt[iid] = v; };
  window.hwCmt = async (iid) => {
    const c = HW.cur; if (!c) return; const el = document.getElementById("cmt-" + iid), text = ((el && el.value) || HW.cmt[iid] || "").trim(); if (!text) { el && el.focus(); return; }
    try { HW.cur = await api("POST", `/api/hw/${c.id}/comment`, { item_id: iid === "all" ? "" : iid, text }); HW.cmt[iid] = ""; HW.show[iid] = true; } catch (e) { oops(e); } rr();
  };
  window.hwCmtDel = async (cid) => { const c = HW.cur; if (!c) return; try { HW.cur = await api("DELETE", `/api/hw/${c.id}/comment/${cid}`); } catch (e) { oops(e); } rr(); };
  window.hwKey = (ev, iid) => { if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") { ev.preventDefault(); hwCmt(iid); } };

  // ---------- вид: общие блоки ----------
  function idCard(d) {
    const st = STUD();
    return `<div class="card hw-id"><div class="hw-id-l"><div class="hw-id-k">Ваш ID</div><div class="hw-id-v">${E(d.code)}</div><button class="hw-copy" onclick="hwCopy('${E(d.code)}')" title="Скопировать">⧉ Скопировать</button></div>
      <div class="hw-id-r"><b>${st ? "Сообщите этот ID репетитору" : "Сообщите этот ID ученику"}</b><div class="mut">${st ? "Репетитор отправит заявку, вы её примете — и будете получать от него домашние задания прямо здесь." : "Ученик отправит заявку с вашим ID, либо вы сами введёте его ID ниже. После подтверждения можно выдавать задания и видеть прогресс."}</div>${!st && typeof window.ivOpen === "function" ? `<button class="hw-inv" onclick="ivOpen()">🔗 Ссылка-приглашение — ученик подключится сам</button>` : ""}</div></div>`;
  }
  function reqCard(d, noJoin) {
    const st = STUD(), L = d.links || [], inc = L.filter((l) => l.status === "pending" && !l.fromMe), out = L.filter((l) => l.status === "pending" && l.fromMe);
    if (noJoin && !inc.length && !out.length) return ""; // v152: у ученика с репетитором форма заявки спрятана в «Добавить ещё репетитора»
    const row = (l, incoming) => `<div class="hw-req"><div class="hw-av">${E((nm0(l.other) || "?")[0].toUpperCase())}</div><div class="hw-rq-t"><b>${name(l.other)}</b><div class="mut">${l.other.role === "student" ? "Ученик" : "Репетитор"} · ID ${E(l.other.code)} · ${incoming ? "хочет связать аккаунты" : "ждём подтверждения"}</div></div>
      <div class="hw-rq-b">${incoming ? `<button class="pri" onclick="hwAccept('${l.id}')">Принять</button><button class="del" onclick="hwDecline('${l.id}')">${typeof armed !== "undefined" && armed === "lk" + l.id ? "Точно?" : "Отклонить"}</button>` : `<button class="del" onclick="hwDecline('${l.id}','cancel')">${typeof armed !== "undefined" && armed === "lk" + l.id ? "Точно?" : "Отменить"}</button>`}</div></div>`;
    return `<div class="card"><b>${st ? "Связь с репетитором" : "Связать ученика"}</b>
      ${noJoin ? "" : `<div class="hw-join"><input id="hwCode" inputmode="numeric" placeholder="${st ? "ID репетитора: 1234-5678" : "ID ученика: 1234-5678"}" maxlength="12" onkeydown="if(event.key==='Enter')hwReq()" aria-label="ID"><button class="pri" ${HW.busy ? "disabled" : ""} onclick="hwReq()">Отправить заявку</button></div>`}
      ${inc.length ? `<div class="hw-h">Входящие заявки · ${inc.length}</div>${inc.map((l) => row(l, true)).join("")}` : ""}${out.length ? `<div class="hw-h">Отправленные · ${out.length}</div>${out.map((l) => row(l, false)).join("")}` : ""}</div>`;
  }
  const prog = (done, total, cls) => `<div class="hw-bar${cls ? " " + cls : ""}"><i style="width:${total ? Math.round((done / total) * 100) : 0}%"></i></div>`;
  const ARR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  function hwRow(h) {
    const st = STUD(), all = !!h.finished, over = h.due && !all && !h.closed && h.due < today();
    let badges = [h.closed ? `<span class="hw-tag off">закрыто</span>` : all ? `<span class="hw-tag ok">сдано${h.spent ? " · " + spentText(h.spent) : ""}</span>` : h.started ? `<span class="hw-tag">в работе</span>` : "", !h.seen ? `<span class="hw-tag new">${st ? "новое" : "есть изменения"}</span>` : "", h.hard ? `<span class="hw-tag warn">не получилось: ${h.hard}</span>` : "", h.bad ? `<span class="hw-tag bad">с ошибкой: ${h.bad}</span>` : "", h.ok ? `<span class="hw-tag ok">верно: ${h.ok}</span>` : "", h.comments ? `<span class="hw-tag">💬 ${h.comments}</span>` : ""].filter(Boolean).join("");
    if (st) { // v152: у ученика — цветная полоска статуса, срок отдельной плашкой и крупная кнопка «Начать / Продолжить / Результат»
      const sc = h.closed ? "" : all ? " s-done" : over ? " s-over" : h.started ? " s-run" : " s-new";
      const cta = h.closed ? `<span class="hw-cta">Открыть</span>` : all ? `<span class="hw-cta">Результат${ARR}</span>` : `<span class="hw-cta go">${h.started && h.total && (h.answered || 0) >= h.total ? "Завершить" : h.started ? "Продолжить" : "Начать"}${ARR}</span>`;
      const due = h.due && !all && !h.closed ? `<span class="hw-due${over ? " over" : ""}">${over ? "просрочено · " : "до "}${fd(h.due)}</span>` : "";
      badges = badges.replace('<span class="hw-tag">в работе</span>', ""); // статус уже виден по полоске и кнопке «Продолжить»
      return `<button class="card hw-row st${sc}${!h.seen ? " fresh" : ""}${h.closed ? " closed" : ""}" onclick="hwOpen('${h.id}')"><div class="hw-row-t"><b>${E(h.title)}</b><span class="mut">${h.total} ${pl(h.total, "задание", "задания", "заданий")} · выдано ${fd(h.createdAt ? new Date(h.createdAt).toISOString().slice(0, 10) : "")} ${due}</span></div>
      <div class="hw-row-p">${prog(all ? h.ok : h.answered, h.total, all ? "ok" : "")}<span>${all ? (h.ok + " верно из " + h.total) : (h.answered || 0) + " из " + h.total}</span></div><div class="hw-tags">${badges}</div>${cta}</button>`;
    }
    return `<button class="card hw-row${!h.seen ? " fresh" : ""}${h.closed ? " closed" : ""}" onclick="hwOpen('${h.id}')"><div class="hw-row-t"><b>${E(h.title)}</b><span class="mut">${fd(h.createdAt ? new Date(h.createdAt).toISOString().slice(0, 10) : "")}${st ? "" : " · " + name(h.other)}${h.due ? ` · <span class="${over ? "neg" : ""}">срок ${fd(h.due)}${over ? " (просрочено)" : ""}</span>` : ""}</span></div>
      <div class="hw-row-p">${prog(all ? h.total : h.answered, h.total, all ? "ok" : "")}<span>${all ? (h.ok + " верно из " + h.total) : (h.answered || 0) + " из " + h.total}</span></div><div class="hw-tags">${badges}</div></button>`;
  }

  // ---------- вид: репетитор ----------
  function tutorList(d) {
    const L = (d.links || []).filter((l) => l.status === "active" && inSj(l)); // v137: только ученики этого предмета
    const students = L.map((l) => { const js = l.journalSid && typeof stuAny === "function" ? stuAny(l.journalSid) : null;
      return `<button class="card hw-stu" onclick="hwStudent('${l.id}')"><div class="hw-av big">${E((js ? js.name : nm0(l.other) || "?")[0].toUpperCase())}</div><div class="hw-stu-t"><b>${js ? E(js.name) : name(l.other)}</b><div class="mut">${js ? name(l.other) + " · " : ""}ID ${E(l.other.code)}</div></div>
        <div class="hw-stu-n">${l.hw.open ? `<b>${l.hw.open}</b><span>${pl(l.hw.open, "активное", "активных", "активных")}</span>` : l.hw.total ? `<b class="mut">${l.hw.total}</b><span>всего ДЗ</span>` : `<span>ДЗ ещё нет</span>`}</div><span class="hw-go">›</span></button>`; }).join("");
    return idCard(d) + reqCard(d) + `<div class="hw-h2"><b>Мои ученики${L.length ? " · " + L.length : ""}</b>${d.unlimited ? "" : `<span class="mut">лимит тарифа: ${d.limit}</span>`}</div>` +
      (students || (typeof window.sjLinksEmpty === "function" && window.sjLinksEmpty(d.links, "tutor")) || `<div class="card empty"><i>🎓</i>Пока нет связанных учеников.<br>Введите ID ученика выше — после подтверждения здесь появится его карточка.</div>`);
  }
  function weakCard() {
    const s = HW.stats; if (!s) return `<div class="card"><b>Слабые места</b><div class="mut">Загружаю…</div></div>`;
    const EX = typeof subjExams === "function" ? subjExams() : ["ege", "base", "oge"]; // v137: номера предмета кабинета
    const W = (s.weak || []).filter((x) => EX.includes(x.exam)), any = EX.reduce((a, e) => a + (s[e] || []).length, 0);
    if (!any) return `<div class="card hw-weak"><b>Слабые места</b><div class="mut" style="margin-top:4px">Появятся после первых выполненных заданий: здесь будут номера, где ученик ошибается или отмечает «не получилось».</div></div>`;
    const rows = W.map((x) => `<div class="hw-wk"><div class="hw-wk-n">${exRu(x.exam)} №${x.n}</div><div class="hw-wk-t"><div class="hw-wk-s">${E(spec(x.exam, x.n))}</div><div class="hw-wk-b"><i style="width:${x.score}%"></i></div><div class="mut">${[x.bad ? "с ошибкой " + x.bad : "", x.hard ? "не получилось " + x.hard : "", x.done < x.total ? "не сделано " + (x.total - x.done) : ""].filter(Boolean).join(" · ") || "всё сделано"} · из ${x.total}</div></div><button onclick="hwWeak('${x.exam}',${x.n})">+ Ещё задания</button></div>`).join("");
    const all = EX.flatMap((e) => (s[e] || []).map((x) => ({ ...x, exam: e })));
    const tot = all.reduce((a, x) => a + x.total, 0), dn = all.reduce((a, x) => a + x.done, 0), ok = all.reduce((a, x) => a + x.ok, 0), bad = all.reduce((a, x) => a + x.bad, 0);
    return `<div class="card hw-weak"><div class="top"><b>Слабые места</b>${W.length ? `<button class="pri" onclick="hwWeakAll()">Выдать задания на слабые номера</button>` : ""}</div>
      <div class="hw-kp"><div><b>${tot}</b><span>выдано</span></div><div><b>${dn}</b><span>сделано</span></div><div><b class="pos">${ok}</b><span>верно</span></div><div><b class="${bad ? "neg" : ""}">${bad}</b><span>с ошибкой</span></div></div>
      ${W.length ? rows : `<div class="mut" style="margin-top:8px">Пока без проблемных номеров — ученик справляется 👍</div>`}</div>`;
  }
  function formCard() {
    const l = HW.link; if (!l) return "";
    if (!F.on) return `<div class="card hw-new" id="hwFormCard"><div class="top"><div><b>Выдать домашнее задание</b><div class="mut">Выберите нужные задания в банке — или соберите случайный набор по номерам.</div></div><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="pri" onclick="hwPickBank()">🗂 Выбрать задания в банке</button><button onclick="F.rand=true;hwForm(1)">Случайные по номерам</button></span></div></div>`;
    if (typeof examFor === "function" && examFor(F.exam) !== F.exam) { F.exam = examFor(F.exam); F.nums = []; } // v120: экзамен текущего предмета
    let sp = []; try { sp = GXS[F.exam].spec; } catch (e) {}
    const btn = (n, lab, t) => `<button class="${F.nums.includes(n) ? "on" : ""}" aria-pressed="${F.nums.includes(n)}" title="${E(t)}" onclick="hwNum(${n})">${lab}</button>`;
    const nums = F.exam === "oge" ? [btn(1, "1–5", "Практико-ориентированный блок: 5 заданий с общим сюжетом")].concat(sp.filter((s) => s[0] > 5).map((s) => btn(s[0], s[0], s[1]))) : sp.map((s) => btn(s[0], s[0], s[1]));
    const sel = bankSel(), selCnt = sel.reduce((a, x) => a + (x.block ? x.block.tasks.length : 1), 0);
    const cnt = (F.rand ? F.nums.reduce((a, n) => a + (F.exam === "oge" && n === 1 ? 5 * F.cnt : F.cnt), 0) : 0) + (F.useSel ? selCnt : 0);
    const picked = selCnt ? `<div class="hw-picked"><div class="top"><b>Выбранные задания · ${selCnt}</b><span style="display:flex;gap:6px"><button onclick="hwPickBank()">+ Добавить из банка</button><button class="del" onclick="hwPickClear()">Очистить</button></span></div>
        ${sel.map((x) => `<div class="hw-pk"><span class="gxn">${x.block ? "1–5" : x.n}</span><span class="hw-pk-t">${esc(x.block ? x.block.context : x.text).slice(0, 160)}</span><span class="hw-code">${E(x.id)}</span><button class="del" onclick="hwPickDrop('${E(x.id)}')" aria-label="Убрать">×</button></div>`).join("")}
        <label class="chk" style="margin-top:6px"><input type="checkbox" ${F.useSel ? "checked" : ""} onchange="hwF('useSel',this.checked)"><span>Включить эти задания в ДЗ</span></label></div>`
      : `<div class="hw-picked empty"><span class="mut">Конкретных заданий пока не выбрано.</span><button class="pri" onclick="hwPickBank()">🗂 Выбрать задания в банке</button></div>`;
    return `<div class="card hw-new" id="hwFormCard"><div class="top"><b>Выдать домашнее задание</b><button onclick="hwForm(0)">Свернуть</button></div>
      ${picked}
      <details class="hw-rand" ${F.rand ? "open" : ""}><summary onclick="event.preventDefault();F.rand=!F.rand;render()">Добавить случайные задания по номерам</summary>
      <div class="row" style="margin-top:10px"><div class="seg" role="tablist">${(typeof subjExams === "function" ? subjExams() : ["ege", "base", "oge"]).map((k) => `<button class="${F.exam === k ? "on" : ""}" onclick="hwF('exam','${k}')">${E(typeof examName === "function" ? examName(k) : k)}</button>`).join("")}</div>
        <select onchange="hwF('cnt',+this.value)" aria-label="Сколько на номер">${[1, 2, 3, 5].map((v) => `<option value="${v}" ${v === F.cnt ? "selected" : ""}>по ${v} на номер</option>`).join("")}</select></div>
      <label class="l">Номера — можно выбрать несколько</label><div class="hw-nums">${nums.join("")}</div>
      <div class="hw-nums-q"><button onclick="hwNumsAll(1)">${typeof examSubj === "function" && examSubj(F.exam) === "rus" ? "Краткий ответ" : "Часть 1"}</button>${F.exam === "base" ? "" : `<button onclick="hwNumsAll(2)">${typeof examSubj === "function" && examSubj(F.exam) === "rus" ? "Сочинение" : "Часть 2"}</button>`}<button onclick="hwNumsAll('all')">Все</button><button onclick="hwNumsAll(0)">Сбросить</button></div>
      ${F.nums.length ? `<div class="mut hw-nums-l">${F.nums.map((n) => "№" + (F.exam === "oge" && n === 1 ? "1–5" : n) + " — " + E(spec(F.exam, n))).join("<br>")}</div>` : ""}</details>
      <div class="row" style="margin-top:10px"><div><label class="l">Срок</label><input type="date" value="${E(F.due)}" min="${today()}" onchange="hwFi('due',this.value)"></div><div><label class="l">Ответы ученику</label><select onchange="hwFi('answers',this.value)"><option value="after" ${F.answers === "after" ? "selected" : ""}>после завершения работы</option><option value="always" ${F.answers === "always" ? "selected" : ""}>видны сразу</option><option value="never" ${F.answers === "never" ? "selected" : ""}>не показывать</option></select></div></div>
      <label class="l">Название (необязательно)</label><input value="${E(F.title)}" placeholder="например: Задания на выходные" maxlength="120" oninput="hwFi('title',this.value)">
      <label class="l">Комментарий ученику (необязательно)</label><textarea rows="2" placeholder="На что обратить внимание, что повторить…" oninput="hwFi('note',this.value)">${E(F.note)}</textarea>
      <div class="row" style="margin-top:12px"><button class="pri" ${HW.busy || !cnt ? "disabled" : ""} onclick="hwCreate()">${HW.busy ? '<span class="spin"></span> Собираю…' : `Выдать${cnt ? ` · ${cnt} ${pl(cnt, "задание", "задания", "заданий")}` : ""}`}</button><span class="mut" style="flex:0 0 auto">Ученик получит письмо и увидит ДЗ у себя</span></div></div>`;
  }
  function tutorStudent() {
    const l = HW.link, js = l.journalSid && typeof stuAny === "function" ? stuAny(l.journalSid) : null;
    const opts = (typeof S !== "undefined" ? S.students : []).map((s) => `<option value="${s.id}" ${s.id === l.journalSid ? "selected" : ""}>${E(s.name)}</option>`).join("");
    const head = `<button onclick="hwBack()">← Все ученики</button>
      <div class="card hw-stuh"><div class="hw-av big">${E((js ? js.name : nm0(l.other) || "?")[0].toUpperCase())}</div><div style="flex:1;min-width:0"><b style="font-size:17px">${js ? E(js.name) : name(l.other)}</b><div class="mut">${name(l.other)} · ID ${E(l.other.code)} · связаны с ${fd(new Date(l.acceptedAt || l.createdAt).toISOString().slice(0, 10))}</div>
        <div class="row hw-jr"><label class="mut" style="flex:0 0 auto">В журнале:</label><select onchange="hwJournal('${l.id}',this.value)"><option value="">— не привязан —</option>${opts}<option value="+new">+ создать ученика в журнале</option></select>${js && typeof stu === "function" && stu(js.id) ? `<button onclick="sel='${js.id}';tab='students';render();scrollTo(0,0)">Карточка →</button>` : ""}</div>${typeof window.sjLinkPick === "function" ? window.sjLinkPick(l) : ""}<div style="margin-top:8px"><button class="pr-open" onclick="parentReport({student:'${E(l.other.id)}'})">📊 Отчёт для родителей</button></div></div>
        <span style="display:flex;gap:6px;flex:0 0 auto"><button class="pri" onclick="bdWith('${l.other.id}')" title="Общая доска для занятий">🖊 Доска</button><button onclick="chatWith('${l.other.id}')">💬 Написать</button><button class="del" onclick="hwDecline('${l.id}','unlink')">${typeof armed !== "undefined" && armed === "lk" + l.id ? "Точно отвязать?" : "Отвязать"}</button></span></div>`;
    const list = HW.list ? (HW.list.length ? `<div class="hw-h2"><b>Домашние задания · ${HW.list.length}</b></div>` + HW.list.map(hwRow).join("") : `<div class="card empty"><i>📝</i>Заданий пока нет — выдайте первое.</div>`) : (typeof window.skelHTML === "function" ? window.skelHTML("rows", 2) : `<div class="card mut">Загружаю…</div>`);
    return head + weakCard() + formCard() + list;
  }

  // ---------- вид: ученик ----------
  function studentList(d) {
    const L = (d.links || []).filter((l) => l.status === "active" && inSj(l)); // v137: репетиторы этого предмета
    const tut = L.length ? `<div class="card"><b>Мои репетиторы</b>${L.map((l) => `<div class="hw-req"><div class="hw-av">${E((nm0(l.other) || "?")[0].toUpperCase())}</div><div class="hw-rq-t"><b>${name(l.other)}</b><div class="mut">ID ${E(l.other.code)} · заданий: ${l.hw.total}${l.hw.open ? `, активных ${l.hw.open}` : ""}</div></div><div class="hw-rq-b"><button class="pri" onclick="bdWith('${l.other.id}')">🖊 Доска</button><button onclick="chatWith('${l.other.id}')">💬 Написать</button><button class="del" onclick="hwDecline('${l.id}','unlink')">${typeof armed !== "undefined" && armed === "lk" + l.id ? "Точно?" : "Отвязать"}</button></div></div>`).join("")}</div>` : "";
    let list = typeof window.skelHTML === "function" ? window.skelHTML("rows", 2, "Загружаю задания…") : `<div class="card mut">Загружаю…</div>`;
    const IC = (p) => `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
    const goBtns = `<div class="hw-emp-b"><button class="pri" onclick="navGo('gen')">Потренироваться по номерам</button><button onclick="navGo('bank')">Банк заданий</button></div>`;
    if (HW.list) { const act = HW.list.filter((h) => !h.closed && !h.finished), rest = HW.list.filter((h) => !act.includes(h));
      const allDone = !act.length && rest.length ? `<div class="card hw-emp"><div class="hw-emp-i ok">${IC('<path d="M5 12.5l4.5 4.5L19 7.5"/>')}</div><b>Все задания сданы</b><p>Новых домашних заданий нет. Пока репетитор готовит следующие — закрепи слабые номера в тренажёре.</p>${goBtns}</div>` : "";
      list = (act.length ? `<div class="hw-h2"><b>Нужно сделать · ${act.length}</b><small>нажми на задание, чтобы начать</small></div>` + act.map(hwRow).join("") : allDone) + (rest.length ? `<div class="hw-h2"><b>Сданные и закрытые · ${rest.length}</b></div>` + rest.map(hwRow).join("") : "")
        || (L.length ? `<div class="card hw-emp"><div class="hw-emp-i">${IC('<path d="M9 4h6l1 2h3v14H5V6h3z"/><path d="M9 4v2h6V4"/><path d="M9 13h6M9 16.5h4"/>')}</div><b>Заданий пока нет</b><p>Когда ${E(nm0(L[0].other)) || "репетитор"} выдаст домашнее задание, оно появится здесь первым — и придёт письмо. А пока можно решать задания самому.</p>${goBtns}</div>` : ""); }
    const none = !L.length && typeof window.sjLinksEmpty === "function" ? window.sjLinksEmpty(d.links, "student") : "";
    if (!L.length) return idCard(d) + reqCard(d) + none + tut + list;
    // v152: репетитор уже есть — на первом месте сами задания; карточка репетитора и свой ID — компактно ниже
    const me = `<div class="card"><b>Мои репетиторы</b>${L.map((l) => `<div class="hw-me" style="margin-top:6px"><div class="hw-av">${E((nm0(l.other) || "?")[0].toUpperCase())}</div><div class="hw-me-t"><b>${name(l.other)}</b><div class="mut">заданий: ${l.hw.total}${l.hw.open ? ` · активных ${l.hw.open}` : ""}</div></div><div class="hw-me-b"><button onclick="chatWith('${l.other.id}')">💬 Написать</button><button onclick="bdWith('${l.other.id}')">🖊 Доска</button><button class="del" onclick="hwDecline('${l.id}','unlink')">${typeof armed !== "undefined" && armed === "lk" + l.id ? "Точно?" : "Отвязать"}</button></div></div>`).join("")}</div>`;
    const idm = `<div class="hw-idm"><span>Ваш ID</span><b>${E(d.code)}</b><button onclick="hwCopy('${E(d.code)}')">⧉ Скопировать</button><details><summary>Добавить ещё репетитора</summary><div class="hw-join"><input id="hwCode" placeholder="ID репетитора, например 1234-5678" inputmode="numeric" maxlength="12" aria-label="ID репетитора" onkeydown="if(event.key==='Enter')hwReq()"><button class="pri" ${HW.busy ? "disabled" : ""} onclick="hwReq()">Отправить заявку</button></div></details></div>`;
    return reqCard(d, true) + list + `<div class="hw-sec2">${me}${idm}</div>`;
  }

  // ---------- вид: одно ДЗ ----------
  function comments(c, iid) {
    const st = STUD(), L = c.comments.filter((x) => (x.itemId || "") === (iid === "all" ? "" : iid)), open = HW.show[iid] || iid === "all" || L.length;
    const rows = L.map((x) => `<div class="hw-c ${x.mine ? "me" : ""} ${x.role}"><div class="hw-c-h"><b>${x.mine ? "Вы" : x.role === "tutor" ? "Репетитор" : "Ученик"}</b><span class="mut">${ft(x.createdAt)}</span>${x.mine ? `<button class="hw-c-x" onclick="hwCmtDel(${x.id})" title="Удалить">×</button>` : ""}</div><div class="hw-c-t">${E(x.text)}</div></div>`).join("");
    const box = `<div class="hw-c-in"><textarea id="cmt-${iid}" rows="1" placeholder="${iid === "all" ? (st ? "Вопрос или комментарий ко всему заданию…" : "Комментарий ученику по всему заданию…") : st ? "Что не получилось, в чём вопрос…" : "Обратная связь: что хорошо, где ошибка…"}" oninput="hwCmtIn('${iid}',this.value)" onkeydown="hwKey(event,'${iid}')">${E(HW.cmt[iid] || "")}</textarea><button class="pri" onclick="hwCmt('${iid}')">Отправить</button></div>`;
    if (iid === "all") return `<div class="card hw-cm"><b>Обсуждение задания</b><div class="mut" style="margin-bottom:8px">${st ? "Общие вопросы репетитору. К каждому заданию выше есть своя кнопка «Комментарий»." : "Общие замечания ученику. Комментарии к конкретным заданиям — под каждым из них."}</div>${rows}${box}</div>`;
    return `<div class="hw-cmts">${rows}${open ? box : ""}</div>`;
  }
  function itemCard(c, it, k) {
    const st = STUD(), fin = !!c.finished, open = c.answers === "always" ? " open" : "";
    const ans = it.answer != null ? `<details class="gxd"${open || (fin ? " open" : "")}><summary>Ответ</summary><div class="gxa">${esc(it.answer)}</div></details>${it.solution ? `<details class="gxd"${open}><summary>Решение</summary>${txt(it.exam, it.solution, "gxs")}</details>` : ""}` : st && c.answers === "after" ? `<div class="mut hw-ans-h">Ответ и решение откроются после кнопки «Завершить работу»</div>` : "";
    const n = c.comments.filter((x) => x.itemId === it.id).length;
    const mark = it.result ? it.result : it.auto; // ручная оценка репетитора важнее автопроверки
    const verdict = (fin || !st || it.result) && ((it.myAnswer || "").trim() || it.result) ? (mark === "ok" ? `<span class="hw-st ok">✓ верно${st && it.result ? " · репетитор" : ""}</span>` : mark === "bad" ? `<span class="hw-st bad">✗ неверно${st && it.result ? " · репетитор" : ""}</span>` : it.part1 ? "" : `<span class="hw-st">ждёт проверки репетитора</span>`) : "";
    // поле ответа: ученик до завершения — вводит; после — видит свой ответ рядом с правильным
    const field = st && !fin && !c.closed
      ? `<div class="hw-ans"><label>Мой ответ</label>${it.part1 ? `<input value="${E(it.myAnswer || "")}" maxlength="200" placeholder="число или выражение" id="ans-${it.id}" oninput="hwAnsIn('${it.id}',this.value)" onblur="hwAnsSave('${it.id}')" onkeydown="if(event.key==='Enter'){this.blur()}">` : `<textarea rows="2" maxlength="200" placeholder="итоговый ответ (решение — в тетради или в комментарии)" id="ans-${it.id}" oninput="hwAnsIn('${it.id}',this.value)" onblur="hwAnsSave('${it.id}')">${E(it.myAnswer || "")}</textarea>`}<span class="mut" id="as-${it.id}">${(it.myAnswer || "").trim() ? "✓ записан" : ""}</span>${it.result ? verdict : ""}</div>`
      : `<div class="hw-my ${mark === "ok" ? "ok" : mark === "bad" ? "bad" : ""}"><span class="mut">${st ? "Мой ответ:" : "Ответ ученика:"}</span> <b>${(it.myAnswer || "").trim() ? esc(it.myAnswer) : "<i class=mut>нет ответа</i>"}</b>${verdict}</div>`;
    const stat = st
      ? `<button class="hw-hard${it.hard ? " on" : ""}" ${c.closed ? "disabled" : ""} onclick="hwHard('${it.id}')" title="Отметить, что задание не получилось — репетитор увидит">${it.hard ? "😓 Не получилось" : "Не получилось?"}</button>`
      : `${it.hard ? `<span class="hw-st warn">😓 не получилось</span>` : ""}<span class="hw-res"><button class="${it.result === "ok" ? "on ok" : ""}" onclick="hwRes('${it.id}','ok')" title="Отметить: решено верно">✓ Верно</button><button class="${it.result === "bad" ? "on bad" : ""}" onclick="hwRes('${it.id}','bad')" title="Отметить: есть ошибка">✗ Ошибка</button></span>${it.result ? `<span class="mut" style="font-size:12px">ваша оценка</span>` : it.auto ? `<span class="mut" style="font-size:12px">автопроверка</span>` : ""}`;
    return `<div class="card gx hw-it${mark === "ok" ? " done" : ""}${mark === "bad" ? " bad" : ""}" id="it-${it.id}"><div class="gxh"><span class="gxn">${it.n}</span><span class="mut">${exRu(it.exam)} №${it.n}${spec(it.exam, it.n) ? " · " + E(spec(it.exam, it.n)) : ""}</span><span class="hw-code">${E(it.taskId)}</span></div>
      ${txt(it.exam, it.text, "gxt")}${fig(it.fig)}${it.files && typeof infFiles === "function" ? infFiles(it.files) : ""}${field}${st && fin && it.taskId && (mark === "bad" || (!it.part1 && mark !== "ok")) && typeof helpHw === "function" ? helpHw(it.taskId, it.n, it.myAnswer || "") : ""}${ans}
      <div class="hw-it-b">${stat}${it.taskId && typeof bdFromHw === "function" ? `<button class="hw-bd" onclick="bdFromHw('${E(it.taskId)}')" title="Поставить это задание на общую доску">🖊 На доску</button>` : ""}<button class="hw-cbtn${n ? " has" : ""}" onclick="hwCmtTog('${it.id}')">💬 ${n ? n + " " + pl(n, "комментарий", "комментария", "комментариев") : "Комментарий"}</button></div>${comments(c, it.id)}</div>`;
  }
  // v152: итог после сдачи — кольцо «сколько верно», понятный вывод и следующий шаг (разобрать ошибки / повторить их позже)
  function outcome(c, ok, bad, wait, blank) {
    const n = c.items.length, chk = n - wait, p = chk ? Math.round((ok / chk) * 100) : 0, lvl = p >= 80 ? "" : p >= 50 ? " mid" : " low";
    const fx = HW.justFin === c.id ? " fx" : ""; if (fx) HW.justFin = "";
    const t = !chk ? "Работа сдана — ждём проверки" : ok === n ? "Все ответы верные!" : p >= 80 ? "Отличный результат!" : p >= 50 ? "Хорошо, есть что подтянуть" : "Есть над чем поработать";
    const sub = !chk ? "Репетитор проверит ответы и напишет комментарий." : bad || blank ? `Правильные ответы и решения открыты ниже. ${bad ? "Ошибки попадут в «Работу над ошибками» — вернёмся к ним через пару дней." : ""}` : "Репетитор уже видит результат. Так держать!";
    const k = [[ok, "верно", "var(--good)"], [bad, "неверно", "var(--bad)"], [blank, "без ответа", "var(--mut)"], [wait, "ждут проверки", "var(--ac)"]].filter((x, i) => x[0] || i < 2)
      .map(([v, l, col], i) => `<span style="--k:${i}"><i style="--c:${col}"></i>${v} ${l}</span>`).join("");
    const firstBad = c.items.find((x) => (x.result || x.auto) === "bad");
    const acts = (firstBad ? `<button class="pri" onclick="hwToBad()">Разобрать ошибки · ${bad}</button>` : "") + `<button onclick="hwBack()">К списку заданий</button>`;
    return `<div class="hw-out${lvl}${fx}" role="status"><div class="hw-out-r"><svg viewBox="0 0 42 42" aria-hidden="true"><circle class="tr" cx="21" cy="21" r="15.9155" fill="none" stroke-width="4.2"/>${p ? `<circle class="v" cx="21" cy="21" r="15.9155" fill="none" stroke-width="4.2" pathLength="100" stroke-dasharray="${p} 100"/>` : ""}</svg>
      <div class="hw-out-n"><b${fx ? ` data-to="${p}"` : ""}>${fx ? 0 : p}%</b><span>верно</span></div></div>
      <div class="hw-out-t"><b>${t}</b><p>${sub}</p><div class="hw-out-k">${k}</div></div><div class="hw-out-a">${acts}</div></div>`;
  }
  window.hwToBad = () => { const el = document.querySelector(".hw-it.bad"); if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };
  function countUp() { const el = document.querySelector(".hw-out.fx .hw-out-n b[data-to]"); if (!el) return; const to = +el.dataset.to, t0 = performance.now(), D = 420;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to + "%"; return; }
    const st = (t) => { const k = Math.min(1, (t - t0 - 150) / D), e = k < 0 ? 0 : 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e) + "%"; if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }
  function hwView() {
    const c = HW.cur; if (!c) return `<button onclick="hwBack()">← Назад</button>${HW.err ? `<div class="card mut" style="margin-top:10px">⚠️ ${E(HW.err)}</div>` : typeof window.skelHTML === "function" ? window.skelHTML("task", 2, "Загружаю задание…") : `<div class="card mut" style="margin-top:10px">Загружаю задание…</div>`}`;
    const st = STUD(), fin = !!c.finished, answered = c.items.filter((x) => (x.myAnswer || "").trim()).length, done = fin ? c.items.length : answered, all = fin, over = c.due && !all && !c.closed && c.due < today();
    const ok = c.items.filter((x) => (x.result || x.auto) === "ok").length, bad = c.items.filter((x) => (x.result || x.auto) === "bad").length, wait = c.items.filter((x) => (x.myAnswer || "").trim() && !(x.result || x.auto)).length;
    const timer = c.started && !fin ? `<div class="hw-timer" title="Время с начала работы">⏱ <b id="hwTimer">${fmtT((Date.now() - t0(c)) / 1000)}</b></div>` : fin ? `<div class="hw-timer done" title="Время решения">⏱ ${spentText(c.spent)}</div>` : "";
    const summary = fin && !st ? `<div class="hw-sum"><div><b class="pos">${ok}</b><span>верно</span></div><div><b class="${bad ? "neg" : ""}">${bad}</b><span>неверно</span></div>${wait ? `<div><b>${wait}</b><span>ждут проверки</span></div>` : ""}<div><b>${c.items.length - answered}</b><span>без ответа</span></div><div><b>${spentText(c.spent)}</b><span>время</span></div></div>` : "";
    const work = st ? (fin ? outcome(c, ok, bad, wait, c.items.length - answered)
        : c.closed ? "" : !c.started ? `<div class="hw-startbox"><div><b>Как решать</b><div class="mut">Нажми «Начать» — пойдёт время. Вводи ответ под каждым заданием, в конце нажми «Завершить работу»: тогда откроются правильные ответы и решения, а репетитор увидит результат и время.</div></div><button class="pri" onclick="hwStart()">▶ Начать работу</button></div>`
        : `<div class="hw-startbox run"><div><b>Работа идёт</b><div class="mut">Ответов записано: ${answered} из ${c.items.length}. Когда закончишь — нажми «Завершить работу».</div></div><button class="pri" ${HW.busy ? "disabled" : ""} onclick="hwFinish()">${typeof armed !== "undefined" && armed === "fin" ? (answered < c.items.length ? `Без ответа: ${c.items.length - answered}. Завершить?` : "Точно завершить?") : "✔ Завершить работу"}</button></div>`)
      : (fin ? "" : c.started ? `<div class="mut" style="margin-top:8px">Ученик начал работу ${ft(c.started)}, ответов записано: ${answered} из ${c.items.length}.</div>` : `<div class="mut" style="margin-top:8px">Ученик ещё не начинал.</div>`);
    const head = `<button onclick="hwBack()">← ${st ? "Все задания" : "К ученику"}</button>
      <div class="card hw-head${all ? " ok" : ""}"><div class="top" style="align-items:flex-start"><div style="flex:1;min-width:0"><div class="hw-kick">${exRu(c.exam)} · ${c.items.length} ${pl(c.items.length, "задание", "задания", "заданий")} · ${fd(new Date(c.createdAt).toISOString().slice(0, 10))}${st ? " · от " + name(c.other) : " · " + name(c.other)}</div><h2>${E(c.title)}</h2>
        ${c.due ? `<div class="${over ? "neg" : "mut"}">Срок: до ${fd(c.due)}${over ? " — просрочено" : ""}</div>` : ""}${c.note ? `<div class="hw-note">${E(c.note)}</div>` : ""}${c.closed ? `<div class="hw-tag off" style="margin-top:6px">Задание закрыто репетитором</div>` : ""}</div>
        ${fin && st ? `<div class="hw-ring">${timer}</div>` : `<div class="hw-ring">${fin ? ring(ok, c.items.length) : ring(done, c.items.length)}<span>${fin ? `верно ${ok} из ${c.items.length}` : done + " из " + c.items.length}</span>${timer}</div>`}</div>
      ${summary}${work}${all && !st && !c.closed ? `<div class="hw-cong">📬 Ученик сдал работу${c.spent ? " · время: " + spentText(c.spent) : ""}: верно ${ok}, неверно ${bad}${wait ? ", ждут вашей проверки " + wait : ""}.</div>` : ""}
      ${st ? "" : `<div class="hw-tools">${(() => { const q = (fmt) => `/api/analytics/export?what=hw&fmt=${fmt}&id=${encodeURIComponent(c.id)}&subj=${typeof window.examSubj === "function" ? window.examSubj(c.exam) : SJ()}`; return `<span class="hw-dl" role="group" aria-label="Скачать результаты"><a href="${E(q("csv"))}" download title="Результаты ДЗ — CSV для Excel">⬇ CSV</a><a href="${E(q("xlsx"))}" download title="Результаты ДЗ — таблица Excel">XLSX</a></span>`; })()}<select onchange="hwEdit({answers:this.value})" aria-label="Ответы ученику"><option value="after" ${c.answers === "after" ? "selected" : ""}>Ответы: после завершения работы</option><option value="always" ${c.answers === "always" ? "selected" : ""}>Ответы: видны сразу</option><option value="never" ${c.answers === "never" ? "selected" : ""}>Ответы: не показывать</option></select><input type="date" value="${E(c.due)}" onchange="hwEdit({due:this.value})" aria-label="Срок">${fin ? `<button onclick="hwEdit({reopen:true})" title="Ученик сможет исправить ответы и сдать заново; время пойдёт заново">↩ Вернуть на доработку</button>` : ""}<button onclick="hwEdit({closed:${c.closed ? "false" : "true"}})">${c.closed ? "Открыть снова" : "Закрыть задание"}</button><button class="del" onclick="hwDel()">${typeof armed !== "undefined" && armed === "hwdel" ? "Точно удалить?" : "Удалить"}</button></div>`}</div>`;
    // блоки ОГЭ 1–5: общий сюжет один раз
    const seen = new Set(); const items = c.items.map((it, k) => (it.grp && !seen.has(it.grp) ? (seen.add(it.grp), `<div class="card gx gxb hw-ctx"><div class="gxh"><span class="gxn" style="min-width:48px">1–5</span><span class="mut">Практико-ориентированные задания · общий сюжет</span></div><div class="gxt">${esc(it.ctx)}</div>${(it.cfig || []).map(fig).join("")}</div>`) : "") + itemCard(c, it, k)).join("");
    return head + items + comments(c, "all");
  }
  const ring = (v, max) => { const p = max ? Math.min(100, Math.round((v / max) * 100)) : 0; return `<svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--acl)" stroke-width="4.5"/><circle cx="21" cy="21" r="15.9155" fill="none" stroke="${p >= 100 ? "var(--good)" : "var(--ac)"}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="25"/><text x="21" y="23.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">${p}%</text></svg>`; };

  // ушли на другую вкладку — при возвращении показываем список, а не последнее открытое ДЗ
  // v62. Живые обновления: сервер присылает сигнал (заявка, новое ДЗ, сдача, комментарий) — подтягиваем свежие данные без перезагрузки.
  // Если человек сейчас печатает (ответ, комментарий), открытое задание обновим, когда он уйдёт из поля ввода, — иначе пропадёт набранное.
  let pendCur = false;
  const typing = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest && a.closest(".hw")); };
  const refreshCur = () => { if (!HW.cur) return; if (typing()) { pendCur = true; return; } pendCur = false; loadHw(HW.cur.id); };
  document.addEventListener("focusout", () => setTimeout(() => { if (pendCur && !typing()) refreshCur(); }, 50));
  window.hwLive = (ev) => {
    if (!ev || (ev.t !== "hw" && ev.t !== "link")) return;
    if (ev.t === "link") { loadLinks(true); if (HW.view === "student" && ev.what === "dropped") { HW.view = "list"; HW.link = null; } }
    if (ev.t === "hw") {
      if (HW.data) loadLinks(true); // счётчики ДЗ у учеников
      if (STUD()) { if (HW.list || HW._l) loadList(); }
      else if (HW.link && HW.view !== "list") { loadList(HW.link.other.id); if (ev.what === "finished" || ev.what === "progress") loadStats(HW.link.other.id); }
      if (HW.cur && HW.cur.id === ev.id) { if (ev.what === "deleted") { HW.cur = null; HW.view = STUD() ? "list" : HW.link ? "student" : "list"; rr(); } else refreshCur(); }
    }
  };
  /** Вернулись на вкладку после перерыва — обновляем то, что на экране (на случай, если поток событий был прерван) */
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => { if (document.hidden) { hiddenAt = Date.now(); return; } if (Date.now() - hiddenAt < 20e3) return;
    if (HW.data) loadLinks(true); if (STUD()) { if (HW.list) loadList(); } else if (HW.link) loadList(HW.link.other.id); if (HW.cur) refreshCur(); });

  (function hookAway() { if (typeof window.render !== "function" || window.render.__hw) { if (!window.render) addEventListener("load", hookAway); return; } const old = window.render;
    window.render = function () { const r = old.apply(this, arguments); try { if (tab !== "hw" && !/^#\/?hw\b/.test(location.hash)) HW._away = true; } catch (e) {} return r; }; Object.assign(window.render, old); window.render.__hw = 1; })();
  window.vHw = function () {
    if (HW._away) { HW._away = false; if (HW.view !== "list" && !HW.pickFor) { HW.view = "list"; HW.cur = null; HW.link = null; HW.list = null; HW._l = 0; loadLinks(true); } }
    if (HW.view === "hw") return `<div class="hw">${hwView()}</div>`;
    if (!HW.data) { loadLinks(); return `<div class="hw">${HW.err ? `<div class="card" style="color:var(--bad)">⚠️ ${E(HW.err)}</div>` : (typeof window.skelHTML === "function" ? window.skelHTML("rows", 3) : `<div class="card mut">Загружаю…</div>`)}</div>`; }
    if (STUD()) { if (!HW.list && !HW._l) { HW._l = 1; loadList(); } return `<div class="hw">${studentList(HW.data)}${HW.err ? `<div class="card" style="color:var(--bad)">⚠️ ${E(HW.err)}</div>` : ""}</div>`; }
    if (HW.view === "student" && HW.link) return `<div class="hw">${tutorStudent()}</div>`;
    return `<div class="hw">${tutorList(HW.data)}${HW.err ? `<div class="card" style="color:var(--bad)">⚠️ ${E(HW.err)}</div>` : ""}</div>`;
  };
  if (h0) loadHw(h0);
  // список обновляется сам: при возвращении на вкладку браузера и раз в минуту (новые заявки, ДЗ, комментарии)
  const refresh = () => { try { if (tab !== "hw" || HW.busy) return; if (HW.view === "list") { loadLinks(true); if (STUD()) loadList(); } else if (HW.view === "student" && HW.link) { loadList(HW.link.other.id); loadStats(HW.link.other.id); } else if (HW.view === "hw" && HW.cur && !document.activeElement?.matches?.("textarea,input")) loadHw(HW.cur.id); if (window.refreshPlan) refreshPlan(); } catch (e) {} };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  setInterval(refresh, 60e3);
  // счётчик для меню: входящие заявки + новые ДЗ/изменения + сочинения
  window.hwBadge = () => { const P = window.__plan || {}, b = P.hw; const n = (b ? (b.pending || 0) + (b.fresh || 0) : 0) + (+P.essays || 0) + (+P.oral || 0); return n ? String(n) : ""; }; // v129: и сочинения (ждут проверки / новая оценка)
  // v137: смена предмета — та же вкладка, содержимое другого кабинета: список учеников (или ученик, если он записан и сюда), ДЗ и слабые места заново
  document.addEventListener("subject", () => {
    if (HW._keep) { HW.list = null; HW.stats = null; HW._l = 0; if (HW.data) loadLinks(true); return; }
    HW.list = null; HW.stats = null; HW._l = 0; F.nums = []; F.on = false;
    if (HW.view === "hw") { HW.view = STUD() ? "list" : HW.link ? "student" : "list"; HW.cur = null; }
    if (HW.view === "student" && HW.link && !inSj(HW.link)) { HW.view = "list"; HW.link = null; }
    if (HW.view === "student" && HW.link) { loadList(HW.link.other.id); loadStats(HW.link.other.id); }
    if (HW.data) loadLinks(true);
  });
  document.addEventListener("plan", () => { if (HW.data && typeof tab !== "undefined" && tab === "hw" && HW.view === "list") loadLinks(true); });

  const css = `
  .hw{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}.hw>.card,.hw .card{margin-bottom:0}
  .gxt.hw-if,.gxs.hw-if{white-space:normal;font:inherit;font-size:16px;line-height:1.55;min-width:0}.hw-if .if-md{min-width:0}.hw-if .if-md p{margin:0 0 8px}
  .hw-id{display:grid;grid-template-columns:auto 1fr;gap:18px;align-items:center;background:linear-gradient(120deg,var(--card),var(--card)) padding-box,linear-gradient(120deg,#6A4CF0,#2F6BEA) border-box;border:1.5px solid transparent}
  .hw-id-l{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 14px;border-radius:16px;background:var(--acl);min-width:170px}
  .hw-id-k{font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
  .hw-id-v{font:600 26px/1.1 var(--f-dis);letter-spacing:.04em;background:linear-gradient(120deg,var(--ac),var(--ac2));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;font-variant-numeric:tabular-nums}
  .hw-copy{font-size:12.5px;padding:4px 10px;border-radius:999px;background:var(--card)}
  .hw-id-r b{display:block;margin-bottom:3px}
  .hw-join{display:flex;gap:8px;margin:10px 0 4px;flex-wrap:wrap}.hw-join input{flex:1;min-width:200px;font-variant-numeric:tabular-nums;letter-spacing:.04em}.hw-join button{flex:0 0 auto}
  .hw-h{font-size:12.5px;font-weight:700;color:var(--mut);text-transform:uppercase;letter-spacing:.06em;margin:14px 0 4px}
  .hw-h2{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:4px 2px -4px}.hw-h2 b{font-size:16px}
  .hw-req{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}.hw-req:first-of-type{border-top:0}
  .hw-rq-t{flex:1;min-width:0}.hw-rq-t b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hw-rq-b{display:flex;gap:6px;flex:0 0 auto}@media (max-width:560px){.hw-req{flex-wrap:wrap}.hw-rq-b{flex:1 1 100%;flex-wrap:wrap;padding-left:48px}}
  .hw-av{width:40px;height:40px;border-radius:13px;display:grid;place-items:center;color:#fff;font-weight:700;flex:0 0 auto;background:linear-gradient(135deg,#6A4CF0,#2F6BEA);box-shadow:0 6px 14px rgba(70,48,207,.25)}
  .hw-av.big{width:48px;height:48px;border-radius:15px;font-size:19px}
  .hw-stu{display:flex;gap:14px;align-items:center;text-align:left;width:100%;cursor:pointer;transition:transform .25s var(--ease,ease),box-shadow .25s}.hw-stu:hover{transform:translateY(-2px);box-shadow:var(--sh2,var(--sh));border-color:var(--bd)}
  .hw-stu-t{flex:1;min-width:0}.hw-stu-t b{display:block;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .hw-stu-n{display:flex;flex-direction:column;align-items:flex-end;flex:0 0 auto}.hw-stu-n b{font:600 22px/1 var(--f-dis);color:var(--ac)}.hw-stu-n span{font-size:12px;color:var(--mut)}
  .hw-go{color:var(--ac);font-size:22px;opacity:.5}
  .hw-stuh{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}.hw-jr{margin-top:8px}.hw-jr select{max-width:280px}
  .hw-weak .top b,.hw-new .top b{font-size:16px}
  .hw-kp{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}.hw-kp>div{background:var(--bg);border-radius:12px;padding:10px;text-align:center}.hw-kp b{display:block;font:600 20px/1.1 var(--f-dis)}.hw-kp span{font-size:12px;color:var(--mut)}
  .hw-wk{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}.hw-wk-n{flex:0 0 86px;font-weight:700;color:var(--ac)}.hw-wk-t{flex:1;min-width:0}.hw-wk-s{font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .hw-wk-b{height:6px;background:var(--acl);border-radius:999px;overflow:hidden;margin:5px 0 3px}.hw-wk-b i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--warn,#C77A12),var(--bad))}
  .hw-wk button{flex:0 0 auto;font-size:13px}
  .hw-nums{display:flex;flex-wrap:wrap;gap:6px}.hw-nums button{min-width:44px;padding:7px 8px;font-weight:600}.hw-nums-q{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.hw-nums-q button{font-size:13px;padding:5px 11px}.hw-nums-l{margin-top:8px;font-size:13px}
  .hw-new .seg{flex:0 0 auto}.hw-new .row>select{flex:0 1 220px}
  .hw-timer{margin-top:6px;font:600 15px/1 var(--f-dis);color:var(--ac);white-space:nowrap;font-variant-numeric:tabular-nums}.hw-timer.done{color:var(--good);font-size:13px}
  .hw-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px;margin-top:12px}.hw-sum>div{background:var(--bg);border-radius:12px;padding:10px;text-align:center}.hw-sum b{display:block;font:600 20px/1.1 var(--f-dis)}.hw-sum span{font-size:12px;color:var(--mut)}
  .hw-startbox{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--acl)}.hw-startbox.run{background:var(--goodl,#E3F6EE)}.hw-startbox button{flex:0 0 auto;font-size:15px;padding:10px 18px}
  .hw-ans{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px;padding:10px 12px;border-radius:14px;background:var(--acl)}.hw-ans label{font-weight:650;flex:0 0 auto}.hw-ans input,.hw-ans textarea{flex:1;min-width:160px;max-width:380px;background:var(--card);font-size:17px;font-family:"Times New Roman",Times,serif}.hw-ans textarea{max-width:none}.hw-ans span{flex:0 0 auto;font-size:12.5px;color:var(--good)}
  .hw-my{margin-top:10px;padding:8px 12px;border-radius:12px;background:var(--bg);display:flex;gap:8px;align-items:center;flex-wrap:wrap}.hw-my b{font-family:"Times New Roman",Times,serif;font-size:18px}.hw-my.ok{background:var(--goodl,#E3F6EE)}.hw-my.bad{background:var(--badl)}
  .hw-picked{margin-top:10px;padding:10px 12px;border-radius:14px;background:var(--acl)}.hw-picked.empty{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.hw-picked .top b{font-size:15px}
  .hw-pk{display:flex;gap:10px;align-items:center;padding:6px 0;border-top:1px solid color-mix(in srgb,var(--ac) 15%,transparent)}.hw-pk .gxn{min-width:26px;height:26px;font-size:13px}.hw-pk-t{flex:1;min-width:0;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hw-pk .hw-code{margin-left:0}
  .hw-rand{margin-top:12px;border:1px solid var(--line);border-radius:14px;padding:8px 12px}.hw-rand summary{cursor:pointer;font-weight:600;color:var(--ac)}
  .hw-sel{margin-top:10px;background:var(--acl);border-radius:12px;padding:8px 10px}
  .hw-row{display:block;width:100%;text-align:left;cursor:pointer;transition:transform .25s var(--ease,ease),box-shadow .25s}.hw-row:hover{transform:translateY(-2px);box-shadow:var(--sh2,var(--sh));border-color:var(--bd)}
  .hw-row.fresh{border-color:color-mix(in srgb,var(--ac) 45%,var(--bd))}.hw-row.closed{opacity:.75}
  .hw-row-t{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline}.hw-row-t b{font-size:15.5px}
  .hw-row-p{display:flex;align-items:center;gap:10px;margin-top:8px}.hw-row-p span{font-size:13px;color:var(--mut);white-space:nowrap;font-variant-numeric:tabular-nums}
  .hw-bar{flex:1;height:8px;background:var(--acl);border-radius:999px;overflow:hidden}.hw-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--ac),var(--ac2));transition:width .6s var(--ease,ease)}.hw-bar.ok i{background:var(--good)}
  .hw-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.hw-tags:empty{display:none}
  .hw-tag{display:inline-block;font-size:12px;font-weight:600;border-radius:999px;padding:2px 9px;background:var(--acl);color:var(--ac)}
  .hw-tag.ok{background:var(--goodl,#E3F6EE);color:var(--good)}.hw-tag.bad{background:var(--badl);color:var(--bad)}.hw-tag.warn{background:#FFF1DE;color:#9A5A00}.hw-tag.new{background:linear-gradient(120deg,#6A4CF0,#2F6BEA);color:#fff}.hw-tag.off{background:var(--bg);color:var(--mut)}
  :root[data-theme=dark] .hw-tag.warn{background:#3A2A10;color:#FFC266}
  .hw-head h2{margin:2px 0 4px;font:600 21px/1.2 var(--f-dis);letter-spacing:-.01em}.hw-kick{font-size:12.5px;color:var(--mut)}.hw-note{margin-top:8px;background:var(--acl);border-radius:12px;padding:9px 12px;white-space:pre-wrap}
  .hw-ring{display:flex;flex-direction:column;align-items:center;gap:2px;flex:0 0 auto}.hw-ring svg{width:64px;height:64px;transform:rotate(-90deg)}.hw-ring svg text{transform:rotate(90deg);transform-origin:21px 21px}.hw-ring span{font-size:12px;color:var(--mut);white-space:nowrap}
  .hw-cong{margin-top:12px;background:var(--goodl,#E3F6EE);color:var(--good);border-radius:12px;padding:10px 12px;font-weight:600;animation:hwPop .5s var(--spring,ease)}
  .hw-tools{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}.hw-tools select,.hw-tools input{width:auto;flex:0 1 auto}
  .hw-dl{display:inline-flex;border:1.5px solid var(--bd);border-radius:10px;overflow:hidden;align-self:center}.hw-dl a{padding:7px 10px;font-weight:700;font-size:12.5px;color:var(--ac);text-decoration:none;white-space:nowrap}.hw-dl a+a{border-left:1.5px solid var(--bd)}.hw-dl a:hover{background:var(--acl)}
  .hw-it{transition:border-color .3s}.hw-it.done{border-color:color-mix(in srgb,var(--good) 45%,var(--bd))}.hw-it.bad{border-color:color-mix(in srgb,var(--bad) 45%,var(--bd))}
  .hw-code{margin-left:auto;font-size:11.5px;color:var(--mut);font-family:ui-monospace,Menlo,monospace}
  .hw-ans-h{margin-top:8px;font-size:13px}
  .hw-it-b{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}
  .hw-done{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:12px;border:1.5px solid var(--bd);cursor:pointer;font-weight:650;transition:background .2s,border-color .2s,transform .2s;user-select:none}
  .hw-done input{width:18px;height:18px;margin:0;accent-color:var(--good)}.hw-done.on{background:var(--goodl,#E3F6EE);border-color:var(--good);color:var(--good)}.hw-done:active{transform:scale(.97)}
  .hw-hard{font-size:13.5px;padding:7px 12px;border-radius:12px}.hw-hard.on{background:#FFF1DE;border-color:#E6A24A;color:#9A5A00;font-weight:600}:root[data-theme=dark] .hw-hard.on{background:#3A2A10;color:#FFC266;border-color:#8a6420}
  .hw-st{font-size:13px;font-weight:600;color:var(--mut);background:var(--bg);border-radius:999px;padding:4px 10px}.hw-st.ok{color:var(--good);background:var(--goodl,#E3F6EE)}.hw-st.bad{color:var(--bad);background:var(--badl)}.hw-st.warn{color:#9A5A00;background:#FFF1DE}:root[data-theme=dark] .hw-st.warn{background:#3A2A10;color:#FFC266}
  .hw-res{display:inline-flex;gap:4px;background:var(--bg);border-radius:12px;padding:3px}.hw-res button{border:0;background:transparent;font-size:13px;padding:5px 10px;border-radius:9px;box-shadow:none;color:var(--mut)}.hw-res button.on.ok{background:var(--good);color:#fff}.hw-res button.on.bad{background:var(--bad);color:#fff}
  .hw-cbtn{margin-left:auto;font-size:13px;padding:6px 11px;border-radius:999px}.hw-cbtn.has{color:var(--ac);border-color:color-mix(in srgb,var(--ac) 40%,var(--bd));background:var(--acl)}
  .hw-cmts{margin-top:10px;display:grid;gap:8px}.hw-cmts:empty{display:none}
  .hw-c{background:var(--bg);border-radius:14px;padding:9px 12px;max-width:92%;animation:hwPop .35s var(--ease,ease)}.hw-c.me{margin-left:auto;background:var(--acl)}.hw-c.tutor:not(.me){border-left:3px solid var(--ac2)}
  .hw-c-h{display:flex;gap:8px;align-items:center;font-size:12.5px}.hw-c-h b{font-size:12.5px}.hw-c-x{margin-left:auto;border:0;background:transparent;color:var(--mut);padding:0 4px;font-size:16px;line-height:1}
  .hw-c-t{white-space:pre-wrap;margin-top:2px;font-size:14.5px}
  .hw-c-in{display:flex;gap:8px;align-items:flex-end}.hw-c-in textarea{flex:1;min-height:40px;resize:vertical;font-size:14.5px}.hw-c-in button{flex:0 0 auto}
  .hw-cm b{font-size:16px}.hw-cm .hw-c-in{margin-top:8px}
  @keyframes hwPop{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  @media (max-width:640px){.hw-id{grid-template-columns:1fr}.hw-id-l{min-width:0}.hw-kp{grid-template-columns:repeat(2,1fr)}.hw-wk{flex-wrap:wrap}.hw-wk-n{flex-basis:100%}.hw-c{max-width:100%}.hw-cbtn{margin-left:0}}
  @media (prefers-reduced-motion:reduce){.hw-c,.hw-cong,.hw-row,.hw-stu{animation:none!important;transition:none!important}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
