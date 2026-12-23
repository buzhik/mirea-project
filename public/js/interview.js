/* v146. «Итоговое собеседование» по русскому языку (9 класс): тренажёр с таймерами как на экзамене и запись ответов
   с микрофона (MediaRecorder; работает на телефонах, нужен доступ к микрофону; без микрофона — тренировка только с таймером).
   Формат — переключатель «2027 (проект ФИПИ) / 2026 (действующий)»; критерии и время приходят с сервера (server/src/oral-criteria.js).
   Тексты, вопросы беседы и карточки монолога — свои (public/js/rus/interview-data.js, грузится при открытии).
   Самопроверка по критериям; «Отправить репетитору» — записи уходят на сервер (/api/oral), слушать их могут только ученик
   и его репетитор по русскому; репетитор ставит баллы по критериям с комментариями во вкладке «ДЗ» (как сочинения, essay.js).
   Записи на сервере хранятся 60 дней. Распознавания речи нет — слушает и оценивает человек. */
(function () {
  "use strict";
  const W = window, E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const STUD = () => typeof W.isStudent === "function" && W.isStudent();
  const say = (m) => { if (typeof W.flash === "function") W.flash(m); };
  const api = (m, u, b, o) => W.tutorApi(m, u, b, o);
  const curTab = () => { try { return tab; } catch (e) { return ""; } };
  const rr = () => { if (typeof W.render === "function") W.render(); };
  const ls = { get: (k) => { try { return localStorage.getItem("is_" + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem("is_" + k, v); } catch (e) {} } };
  const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const mins = (s) => (s % 60 ? mmss(s) : `${s / 60} мин`);
  const ft = (t) => { try { return new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", ""); } catch (e) { return ""; } };

  const IV = W.IV = { yr: +ls.get("yr") === 2026 ? 2026 : 2027, vid: "", topic: -1, step: 1, ph: {}, rec: {}, self: {}, q: 0, notes: "", showText: false, tts: !!W.speechSynthesis,
    mic: "", tm: null, arm: "", busy: "", data: null, loading: false, err: "", open: "", cur: null, edit: null, all: false, back: "hw" };

  // ---------- данные ----------
  let dataLoading = false;
  function loadData() { if (W.RUS_IS || dataLoading) return; dataLoading = true; const s = document.createElement("script"); s.src = "/js/rus/interview-data.js"; s.onload = () => { dataLoading = false; rr(); }; s.onerror = () => { dataLoading = false; }; document.head.appendChild(s); }
  async function load(force) {
    if (IV.loading || (IV.data && !force)) return; IV.loading = true;
    try { IV.data = await api("GET", "/api/oral"); IV.err = ""; } catch (e) { IV.err = e.message || "Не загрузилось"; }
    IV.loading = false; rr();
  }
  const SET = (y) => (IV.data && IV.data.criteria && IV.data.criteria[y || IV.yr]) || null;
  const D = () => W.RUS_IS;
  const textOf = (id) => (D() ? D().texts.find((t) => t.id === id) : null);
  const cardFor = (id) => { const d = D(); if (!d) return null; const i = Math.max(0, d.texts.findIndex((t) => t.id === id)); return d.cards[i % d.cards.length]; };
  /** вариант записи: «текст-карточка-тема» (gagarin-c1-2) */
  const parseVar = (v) => { const m = String(v || "").match(/^([a-z0-9]+(?:-[a-z0-9]+)*?)-(c\d+)-(\d)$/); return m ? { id: m[1], card: m[2], topic: +m[3] } : { id: String(v || ""), card: "", topic: -1 }; };
  const allCrit = (S) => [...S.tasks.flatMap((t) => t.crit.map((c) => ({ ...c, task: t.k }))), ...S.lit.map((c) => ({ ...c, task: 0 }))];

  // ---------- микрофон и запись ----------
  const canRec = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && W.MediaRecorder);
  const pickMime = () => { for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) { try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (e) {} } return ""; };
  let REC = null; // { mr, stream, chunks, k, t0, ctx, an, raf }
  async function getMic() {
    if (!canRec()) { IV.mic = "none"; return null; }
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); IV.mic = "ok"; return s; }
    catch (e) { IV.mic = e && (e.name === "NotFoundError" || e.name === "OverconstrainedError") ? "none" : "denied"; return null; }
  }
  W.isMicTest = async () => { const s = await getMic(); if (s) { s.getTracks().forEach((t) => t.stop()); say("🎙 Микрофон работает"); } rr(); };
  async function recStart(k) {
    const stream = await getMic(); if (!stream) return false;
    const mime = pickMime(); let mr;
    try { mr = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 48000 }); } catch (e) { try { mr = new MediaRecorder(stream); } catch (e2) { stream.getTracks().forEach((t) => t.stop()); IV.mic = "none"; return false; } }
    const R = REC = { mr, stream, chunks: [], k, t0: Date.now() };
    mr.ondataavailable = (ev) => { if (ev.data && ev.data.size) R.chunks.push(ev.data); };
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop()); try { R.ctx && R.ctx.close(); } catch (e) {} cancelAnimationFrame(R.raf);
      const type = (mr.mimeType || mime || "audio/webm").split(";")[0], blob = new Blob(R.chunks, { type });
      if (R.drop || !blob.size) { if (REC === R) REC = null; return; }
      const old = IV.rec[k]; if (old && old.url) URL.revokeObjectURL(old.url);
      IV.rec[k] = { blob, type, url: URL.createObjectURL(blob), sec: Math.round((Date.now() - R.t0) / 1000) };
      if (REC === R) REC = null; rr();
    };
    mr.start(1000);
    try { // индикатор громкости — видно, что микрофон слышит
      const AC = W.AudioContext || W.webkitAudioContext; if (AC) { R.ctx = new AC(); const src = R.ctx.createMediaStreamSource(stream); R.an = R.ctx.createAnalyser(); R.an.fftSize = 512; src.connect(R.an);
        const buf = new Uint8Array(R.an.fftSize); const tick = () => { if (REC !== R) return; R.an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); const el = document.getElementById("isLvl"); if (el) el.style.width = Math.min(100, Math.round((m / 64) * 100)) + "%"; R.raf = requestAnimationFrame(tick); }; tick(); } } catch (e) {}
    return true;
  }
  function recStop(drop) { const R = REC; if (!R) return; R.drop = !!drop; try { if (R.mr.state !== "inactive") R.mr.stop(); else R.mr.onstop(); } catch (e) {} if (drop) REC = null; }

  // ---------- таймер (обновляет только цифры, без перерисовки страницы) ----------
  let tickT = 0;
  function startTimer(k, ph, sec) { IV.tm = { k, ph, end: Date.now() + sec * 1000, total: sec }; clearInterval(tickT); tickT = setInterval(tick, 250); }
  function stopTimer() { IV.tm = null; clearInterval(tickT); }
  function tick() {
    const T = IV.tm; if (!T) return stopTimer();
    if (!document.getElementById("isPage")) { abort(); return; } // ушли со страницы — запись и таймер останавливаются
    const left = (T.end - Date.now()) / 1000, el = document.getElementById("isClock"), bar = document.getElementById("isBar");
    if (el) el.textContent = mmss(left); if (bar) bar.style.width = Math.max(0, Math.min(100, (left / T.total) * 100)) + "%";
    if (left <= 0) { if (T.ph === "prep") W.isAnswer(T.k); else W.isFinish(T.k); }
  }
  function abort() { stopTimer(); recStop(true); for (const k of Object.keys(IV.ph)) if (IV.ph[k] === "prep" || IV.ph[k] === "answer") IV.ph[k] = "intro"; try { W.speechSynthesis && W.speechSynthesis.cancel(); } catch (e) {} }
  function speak(t) { if (!IV.tts || !W.speechSynthesis) return; try { W.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "ru-RU"; u.rate = 0.95; const v = W.speechSynthesis.getVoices().find((x) => /^ru/i.test(x.lang)); if (v) u.voice = v; W.speechSynthesis.speak(u); } catch (e) {} }

  // ---------- действия тренажёра ----------
  const sessionDirty = () => Object.keys(IV.rec).length > 0;
  function reset() { abort(); for (const r of Object.values(IV.rec)) if (r.url) URL.revokeObjectURL(r.url); Object.assign(IV, { ph: {}, rec: {}, step: 1, topic: -1, q: 0, notes: "", showText: false, arm: "", sent: null }); }
  W.isYear = (y) => { y = +y === 2026 ? 2026 : 2027; if (y === IV.yr) return; if (IV.vid && sessionDirty() && IV.arm !== "yr" + y) { IV.arm = "yr" + y; say("Записи этого варианта пропадут — нажмите ещё раз, чтобы сменить формат"); return; } reset(); IV.yr = y; ls.set("yr", y); loadSelf(); rr(); };
  W.isPick = (id) => { reset(); IV.vid = id; loadSelf(); rr(); scrollTo(0, 0); };
  W.isRandom = () => { const d = D(); if (!d) return; W.isPick(d.texts[Math.floor(Math.random() * d.texts.length)].id); };
  W.isList = () => { if (sessionDirty() && IV.arm !== "list") { IV.arm = "list"; say("Записи пропадут — нажмите «К вариантам» ещё раз"); rr(); return; } reset(); IV.vid = ""; rr(); scrollTo(0, 0); };
  W.isStep = (k) => { if (IV.tm) { say("Сначала закончите текущее задание"); return; } IV.step = k; IV.q = 0; rr(); scrollTo(0, 0); };
  W.isTopic = (i) => { if (IV.tm) return; IV.topic = +i; rr(); };
  W.isPrep = (k) => { const t = SET().tasks.find((x) => x.k === k); if (k === 3 && IV.topic < 0) { say("Сначала выберите тему"); return; } IV.ph[k] = "prep"; startTimer(k, "prep", t.prep); rr(); };
  W.isAnswer = async (k) => {
    const t = SET().tasks.find((x) => x.k === k); if (k === 3 && IV.topic < 0) { say("Сначала выберите тему"); return; }
    stopTimer(); IV.ph[k] = "answer"; IV.q = 0; rr();
    const ok = await recStart(k); if (IV.ph[k] !== "answer") { recStop(true); return; }
    startTimer(k, "answer", t.answer); rr();
    if (!ok) say(IV.mic === "denied" ? "Нет доступа к микрофону — отвечайте вслух, таймер идёт" : "Запись недоступна — отвечайте вслух, таймер идёт");
    const qs = questionsOf(k); if (qs.length) setTimeout(() => speak(qs[0]), 400);
  };
  W.isFinish = (k) => { stopTimer(); IV.ph[k] = "done"; try { W.speechSynthesis && W.speechSynthesis.cancel(); } catch (e) {} if (REC && REC.k === k) recStop(false); rr(); };
  W.isRedo = (k) => { const r = IV.rec[k]; if (r && r.url) URL.revokeObjectURL(r.url); delete IV.rec[k]; IV.ph[k] = "intro"; IV.q = 0; rr(); };
  W.isQ = (d) => { const qs = questionsOf(IV.step); IV.q = Math.max(0, Math.min(qs.length - 1, IV.q + d)); const el = document.getElementById("isQ"); if (el) { el.innerHTML = qHTML(qs); } speak(qs[IV.q]); };
  W.isTts = (on) => { IV.tts = !!on; if (!on) try { W.speechSynthesis.cancel(); } catch (e) {} };
  W.isNotes = (v) => { IV.notes = String(v).slice(0, 2000); };
  W.isShowText = () => { IV.showText = !IV.showText; rr(); };
  function questionsOf(k) {
    const S = SET(), t = textOf(IV.vid), c = cardFor(IV.vid);
    if (S.year === 2027 && k === 2 && t) return t.q;
    if (S.year === 2026 && k === 4 && c) return c.dialog;
    return [];
  }
  const qHTML = (qs) => `<span class="iv-qn">Вопрос ${IV.q + 1} из ${qs.length}</span><b>${E(qs[IV.q])}</b>`;

  // ---------- самопроверка ----------
  const selfKey = () => `self_${IV.yr}_${IV.vid}`;
  function loadSelf() { IV.self = {}; try { const v = JSON.parse(ls.get(selfKey()) || "{}"); if (v && typeof v === "object") IV.self = v; } catch (e) {} }
  W.isSelf = (id, v) => { IV.self[id] = IV.self[id] === v ? undefined : v; ls.set(selfKey(), JSON.stringify(IV.self)); rr(); };
  function totalOf(S, sc, skipped) {
    const C = allCrit(S); let t = 0; for (const c of C) { if (skipped >= 2 && !c.task) continue; t += Math.max(0, Math.min(c.max, +sc[c.id] || 0)); }
    return t;
  }
  const skippedNow = (S) => S.tasks.filter((t) => !IV.rec[t.k] && IV.ph[t.k] !== "done").length;

  // ---------- отправка репетитору ----------
  W.isSend = async () => {
    if (IV.busy) return; const S = SET(), T = (IV.data && IV.data.tutors) || [];
    const parts = S.tasks.filter((t) => IV.rec[t.k]); if (!parts.length) { say("Сначала запишите хотя бы одно задание"); return; }
    const big = parts.find((t) => IV.rec[t.k].blob.size > (IV.data.partMax || 6291456)); if (big) { say(`Запись задания ${big.k} слишком большая — перезапишите её короче`); return; }
    const sel = document.getElementById("isTut"), tutor = T.length > 1 ? (sel && sel.value) || "" : T[0] && T[0].id; if (!tutor) { say("Выберите репетитора"); return; }
    IV.busy = "send"; rr(); let id = "";
    const st = (m) => { const el = document.getElementById("isSendSt"); if (el) el.textContent = m; };
    try {
      const self = Object.fromEntries(Object.entries(IV.self).filter(([, v]) => v !== undefined && v !== null));
      const o = await api("POST", "/api/oral", { year: S.year, variant: `${IV.vid}-${(cardFor(IV.vid) || {}).id || "c1"}-${Math.max(0, IV.topic)}`, title: (textOf(IV.vid) || {}).t || IV.vid, tutor_id: tutor, self });
      id = o.id; let i = 0;
      for (const t of parts) { st(`Загружаю запись ${++i} из ${parts.length}…`); const r = IV.rec[t.k]; await api("PUT", `/api/oral/${id}/part/${t.k}?sec=${r.sec || 0}`, r.blob, { type: r.type }); }
      st("Отправляю…"); await api("POST", `/api/oral/${id}/send`, { self });
      IV.sent = id; say("✅ Отправлено репетитору"); load(true);
    } catch (e) { say(e.message || "Не получилось отправить"); if (id) api("DELETE", "/api/oral/" + id).catch(() => {}); }
    IV.busy = ""; rr();
  };

  // ---------- экран тренажёра ----------
  const svgI = (p, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
  function fmtSwitch() {
    return `<div class="es-seg iv-yr" role="group" aria-label="Формат собеседования">${[2027, 2026].map((y) => `<button class="${IV.yr === y ? "on" : ""}" onclick="isYear(${y})">${y}${y === 2027 ? " · новый" : ""}</button>`).join("")}</div>`;
  }
  function head(S) {
    return `<div class="card es iv-head"><div class="iv-hk"><span class="es-kick">${svgI(MIC, 14)} ОГЭ · 9 класс · допуск к экзамену</span>${fmtSwitch()}</div>
      <h2>Итоговое собеседование</h2><p class="mut">${E(S.note)}</p>
      <div class="es-chips"><span>${S.tasks.length} ${pl(S.tasks.length, "задание", "задания", "заданий")}</span><span>${S.total} баллов</span><span class="ok">«зачёт» — от ${S.pass}</span><span>≈ ${E(S.minutes)} мин</span>${S.draft ? `<span class="warn">проект ФИПИ, август 2026</span>` : `<span>действующий формат</span>`}</div>
      ${S.draft ? `<div class="iv-draft">Формат 2027 года: три задания и 17 баллов, зачёт — от 10. Обозначения критериев второго задания (Б1–Б5) здесь условные: если в официальных критериях они будут другими, тренажёр обновим. Для сравнения есть формат 2026 года.</div>` : ""}</div>`;
  }
  function variants() {
    const d = D();
    const mine = IV.data && IV.data.list && IV.data.list.length ? recList(IV.data.list, IV.data.role, STUD() ? "Мои записи" : "Записи учеников") : "";
    return `${STUD() ? "" : `<div class="card es iv-tut"><b>Как это работает у ученика</b><div class="mut" style="font-size:13.5px;margin-top:4px">Ученик проходит собеседование здесь: таймеры подготовки и ответа как на экзамене, ответы записываются с микрофона. Записи он отправляет вам — они появятся во вкладке «ДЗ», где вы слушаете их и ставите баллы по критериям. Можно пройти тренажёр самим, чтобы посмотреть.</div></div>`}${mine}
      <div class="card es"><div class="es-h"><h3>Выберите вариант</h3><button onclick="isRandom()">🎲 Случайный</button></div>
      <div class="mut" style="font-size:13px;margin:4px 0 10px">${d.texts.length} текстов о выдающихся людях и событиях — написаны для Scorly. В каждом варианте — текст для чтения${IV.yr === 2027 ? ", пять вопросов беседы" : ", высказывание для пересказа, вопросы диалога"} и карточка монолога с тремя темами.</div>
      <div class="iv-vars">${d.texts.map((t, i) => `<button class="iv-var" style="--i:${Math.min(i, 12)}" onclick="isPick('${t.id}')"><span class="iv-vn">${i + 1}</span><b>${E(t.t)}</b><small>${E(t.who)}</small></button>`).join("")}</div></div>`;
  }
  function stepper(S) {
    const st = S.tasks.map((t) => { const ph = IV.ph[t.k], done = ph === "done"; return `<button class="iv-st${IV.step === t.k ? " on" : ""}${done ? " done" : ""}" onclick="isStep(${t.k})" aria-label="Задание ${t.k}"><i>${done ? "✓" : t.k}</i><span>${E(t.short)}</span></button>`; }).join("");
    return `<div class="iv-steps" role="tablist">${st}<button class="iv-st${IV.step === 0 ? " on" : ""}" onclick="isStep(0)"><i>★</i><span>Самопроверка</span></button></div>`;
  }
  function textBlock(t, hard) {
    return `<div class="iv-text"><h4>${E(t.t)}</h4>${t.text.split(/\n\s*\n/).map((p) => `<p>${E(p)}</p>`).join("")}</div>${hard && t.hard && t.hard.length ? `<div class="iv-hard"><b>Следите за ударением:</b> ${t.hard.map((w) => `<span>${E(w)}</span>`).join("")}</div>` : ""}`;
  }
  function topicCard(c, i, sel) {
    const tp = c.topics[i];
    return `<div class="iv-topic${sel ? " on" : ""}">${tp.svg ? `<figure class="iv-fig">${tp.svg.replace("<svg ", `<svg aria-label="${E(tp.alt)}" `)}<figcaption><details><summary>Описание рисунка словами</summary>${E(tp.alt)}</details></figcaption></figure>` : ""}
      <b>${E(tp.kind)}. ${E(tp.title)}</b><ul>${tp.plan.map((x) => `<li>${E(x)}</li>`).join("")}</ul></div>`;
  }
  function taskBody(S, task) {
    const k = task.k, ph = IV.ph[k] || "intro", t = textOf(IV.vid), c = cardFor(IV.vid), active = ph === "prep" || ph === "answer";
    if (!t || !c) return "";
    if (k === 1) return ph === "intro" ? `<div class="iv-hint">Текст появится, когда начнётся подготовка. На экзамене его можно читать про себя и вполголоса.</div>` : textBlock(t, ph !== "answer");
    if (k === 2 && S.year === 2026) {
      const quote = `<blockquote class="iv-quote"><small>Высказывание — включите в пересказ</small>${E(t.quote)}</blockquote>`;
      const notes = `<label class="es-lab">Пометки (на экзамене можно делать записи)<textarea id="isNotes" maxlength="2000" oninput="isNotes(this.value)" placeholder="Ключевые слова, план пересказа…">${E(IV.notes)}</textarea></label>`;
      if (ph === "intro") return `<div class="iv-hint">Перед пересказом вы ещё раз прочитаете текст про себя — 2 минуты. Во время пересказа текст убирается, остаются пометки и высказывание.</div>`;
      if (ph === "prep") return textBlock(t) + quote + notes;
      return quote + (IV.notes ? `<div class="iv-notes"><small>Ваши пометки</small>${E(IV.notes)}</div>` : "") + (ph === "done" ? `<details class="es-src"><summary>Текст</summary><div class="es-srct">${E(t.text)}</div></details>` : "");
    }
    if ((k === 2 && S.year === 2027) || (k === 4 && S.year === 2026)) {
      const qs = questionsOf(k);
      const tt = k === 2 ? `<button class="iv-tt" onclick="isShowText()">${IV.showText ? "Скрыть текст" : "Показать текст"}</button>${IV.showText ? textBlock(t) : ""}` : "";
      if (ph === "intro") return `<div class="iv-hint">${k === 2 ? "Экзаменатор-собеседник задаст пять вопросов по прочитанному тексту. Отвечайте полно, своими словами, где нужно — перескажите фрагмент." : `Экзаменатор-собеседник задаст три вопроса по теме «${E(c.topics[0].title.replace(/^Опишите иллюстрацию:\s*/, ""))}» и рядом. Отвечайте развёрнуто, объясняйте «почему».`} Вопросы ${W.speechSynthesis ? "прозвучат голосом (можно выключить) и " : ""}появятся на экране по одному.</div>${tt}`;
      if (ph === "answer") return `<div class="iv-q" id="isQ" aria-live="polite">${qHTML(qs)}</div><div class="row iv-qb"><button onclick="isQ(-1)">← Назад</button><button onclick="isQ(0)">🔊 Повторить</button><button class="pri" onclick="isQ(1)">Следующий вопрос →</button></div>${tt}`;
      return `<ol class="iv-ql">${qs.map((q) => `<li>${E(q)}</li>`).join("")}</ol>${ph === "done" ? tt : ""}`;
    }
    if (k === 3) {
      if (ph === "intro") return `<div class="iv-hint">Выберите одну тему. Рисунок вместо фотографии — свой, для тренировки.</div><div class="iv-topics">${c.topics.map((tp, i) => `<button class="iv-tc${IV.topic === i ? " on" : ""}" onclick="isTopic(${i})"><span>Тема ${i + 1} · ${E(tp.kind)}</span><b>${E(tp.title)}</b></button>`).join("")}</div>${IV.topic >= 0 ? topicCard(c, IV.topic, true) : ""}`;
      return IV.topic >= 0 ? topicCard(c, IV.topic, true) : "";
    }
    return "";
  }
  function controls(S, task) {
    const k = task.k, ph = IV.ph[k] || "intro", r = IV.rec[k], last = k === S.tasks.at(-1).k;
    if (ph === "intro") {
      const micNote = IV.mic === "denied" ? `<div class="es-warn">Нет доступа к микрофону. Разрешите его в настройках браузера (значок замка у адреса) — или тренируйтесь без записи.</div>` : IV.mic === "none" ? `<div class="es-warn">Запись в этом браузере недоступна — тренируйтесь с таймером, а записать ответ можно с другого устройства.</div>` : "";
      return `${micNote}<div class="row iv-act">${task.prep ? `<button class="pri" onclick="isPrep(${k})">Начать подготовку · ${mins(task.prep)}</button>` : ""}<button class="${task.prep ? "" : "pri"}" onclick="isAnswer(${k})">${svgI(MIC, 15)} ${task.prep ? "Сразу отвечать" : `Начать ответ · до ${mins(task.answer)}`}</button>${IV.mic === "" && canRec() ? `<button onclick="isMicTest()">Проверить микрофон</button>` : ""}</div>`;
    }
    if (ph === "prep" || ph === "answer") {
      const T = IV.tm, left = T ? (T.end - Date.now()) / 1000 : 0, recOn = ph === "answer" && REC && REC.k === k;
      return `<div class="iv-clock${ph === "answer" ? " ans" : ""}"><div><small>${ph === "prep" ? "Подготовка" : recOn ? '<i class="iv-dot"></i>Идёт запись' : "Ответ (без записи)"}</small><b id="isClock">${mmss(left)}</b></div>${recOn ? `<span class="iv-lvl" aria-hidden="true"><i id="isLvl"></i></span>` : ""}<span class="iv-bar"><i id="isBar" style="width:${T ? Math.max(0, (left / T.total) * 100) : 0}%"></i></span></div>
        <div class="row iv-act">${ph === "prep" ? `<button class="pri" onclick="isAnswer(${k})">${svgI(MIC, 15)} Готов(а) отвечать</button>` : `<button class="pri" onclick="isFinish(${k})">■ Закончить ответ</button>`}</div>`;
    }
    return `${r ? `<div class="iv-play"><small>Ваш ответ · ${mmss(r.sec)}</small><audio controls preload="metadata" src="${r.url}"></audio></div>` : `<div class="mut" style="font-size:13px">Ответ без записи.</div>`}
      <div class="row iv-act"><button onclick="isRedo(${k})">↺ ${r ? "Перезаписать" : "Ещё раз"}</button><button class="pri" onclick="isStep(${last ? 0 : S.tasks[S.tasks.findIndex((x) => x.k === k) + 1].k})">${last ? "К самопроверке →" : "Следующее задание →"}</button></div>`;
  }
  function critRows(C, sc, on, opts = {}) {
    return C.map((x) => { const v = sc[x.id] === undefined || sc[x.id] === null ? undefined : +(typeof sc[x.id] === "object" ? sc[x.id].s : sc[x.id]);
      const btns = Array.from({ length: x.max + 1 }, (_, k) => `<button class="${v === k ? "on" : ""}" onclick="${on}('${x.id}',${k})" aria-label="${E(x.code)}: ${k}">${k}</button>`).join("");
      return `<div class="es-cr${opts.need && v === undefined ? " need" : ""}" id="${opts.pre || "isc"}-${x.id}"><div class="es-crh"><span class="es-code">${E(x.code)}</span><b>${E(x.name)}</b><span class="es-max">макс. ${x.max}</span></div>
        <details class="es-lv"><summary>Как оценивать</summary>${x.levels.map(E).join("<br>")}</details><div class="es-crb"><div class="es-pts" role="group" aria-label="Баллы ${E(x.code)}">${btns}</div>${opts.hint ? opts.hint(x) : ""}</div>${opts.cm ? opts.cm(x) : ""}</div>`; }).join("");
  }
  function selfCheck(S) {
    const sk = skippedNow(S), tot = totalOf(S, IV.self, sk), any = Object.values(IV.self).some((v) => v !== undefined && v !== null);
    const groups = S.tasks.map((t) => `<div class="es-gh">Задание ${t.k} · ${E(t.title)}</div>${IV.rec[t.k] ? `<div class="iv-play"><audio controls preload="metadata" src="${IV.rec[t.k].url}"></audio></div>` : `<div class="mut" style="font-size:13px">Нет записи.</div>`}${critRows(t.crit, IV.self, "isSelf")}`).join("");
    const T = (IV.data && IV.data.tutors) || [];
    const send = !STUD() ? "" : !T.length ? `<div class="es-note">Чтобы отправить записи на проверку, свяжитесь с репетитором по русскому языку во вкладке «ДЗ».</div>`
      : `<div class="card es iv-send"><h3>Проверка у репетитора</h3><div class="mut" style="font-size:13.5px">Репетитор послушает записи и оценит их по критериям ФИПИ с комментариями. Записи хранятся 60 дней, слушать их можете только вы и ваш репетитор.</div>
        ${T.length > 1 ? `<label class="es-lab">Кому отправить<select id="isTut"><option value="">— выберите репетитора —</option>${T.map((x) => `<option value="${E(x.id)}">${E(x.name)}</option>`).join("")}</select></label>` : `<div class="mut" style="font-size:13px">Проверит: <b>${E(T[0].name)}</b></div>`}
        ${IV.sent ? `<div class="es-note">✅ Отправлено. Оценка появится во вкладке «ДЗ». <button class="iv-link" onclick="isOpen('${IV.sent}')">Открыть</button></div>` : `<div class="row"><button class="pri" id="isSendB" ${IV.busy || !Object.keys(IV.rec).length ? "disabled" : ""} onclick="isSend()">${IV.busy ? "Отправляю…" : `Отправить репетитору · ${Object.keys(IV.rec).length} ${pl(Object.keys(IV.rec).length, "запись", "записи", "записей")}`}</button></div><small class="mut" id="isSendSt"></small>`}</div>`;
    return `<div class="card es es-form iv-self"><div class="es-h"><h3>Самопроверка</h3><span class="mut">критерии ${S.year}${S.draft ? " (уточняются)" : ""}</span></div>
      <div class="mut" style="font-size:13.5px">Прослушайте свои ответы и честно поставьте баллы. Так же будет оценивать эксперт: по заданиям и по грамотности речи во всей работе.</div>
      ${sk >= 2 ? `<div class="es-rule">Не выполнено заданий: ${sk}. Если не приступить к двум и более заданиям, за грамотность речи ставится 0.</div>` : ""}
      ${groups}<div class="es-gh">Грамотность речи · по всей работе</div>${critRows(S.lit, IV.self, "isSelf")}
      <ul class="rs-ul es-rules">${S.rules.map((r) => `<li>${E(r)}</li>`).join("")}</ul>
      <div class="es-bar"><span class="es-tot"><b>${tot}</b> из ${S.total}</span><span class="iv-pass ${tot >= S.pass ? "ok" : ""}">${any ? (tot >= S.pass ? "зачёт" : `до зачёта ещё ${S.pass - tot}`) : `зачёт — от ${S.pass}`}</span></div></div>${send}`;
  }
  function session(S) {
    const t = textOf(IV.vid); if (!t) { IV.vid = ""; return variants(); }
    const task = S.tasks.find((x) => x.k === IV.step);
    const body = !task ? selfCheck(S) : `<div class="card es iv-task"><div class="iv-th"><span class="es-code">${task.k}</span><div><h3>${E(task.title)}</h3><div class="es-chips">${task.prep ? `<span>подготовка ${mins(task.prep)}</span>` : `<span>без подготовки</span>`}<span>ответ до ${mins(task.answer)}</span></div></div></div>
      <p class="iv-what">${E(task.what)}</p>${taskBody(S, task)}${controls(S, task)}</div>`;
    return `<div class="iv-top"><button onclick="isList()">${IV.arm === "list" ? "Точно? Записи пропадут" : "← К вариантам"}</button><span class="mut">Вариант ${D().texts.indexOf(t) + 1} · ${E(t.who)}</span></div>${stepper(S)}${body}
      <div class="mut iv-foot">Записи хранятся только на этой странице, пока вы их не отправили. ${IV.tts && W.speechSynthesis ? `<label><input type="checkbox" checked onchange="isTts(this.checked)"> Озвучивать вопросы</label>` : ""}</div>`;
  }
  /** страница тренажёра (вкладка «Собеседование» в справочнике ОГЭ по русскому) */
  W.isPage = function () {
    loadData(); if (!IV.data) load();
    const S = SET();
    if (!D() || !S) return `<div class="card mut" id="isPage">${IV.err ? E(IV.err) : "Загружаю тренажёр…"}</div>`;
    return `<div class="iv" id="isPage">${head(S)}${IV.vid ? session(S) : variants()}</div>`;
  };
  W.isGo = () => { const sw = typeof W.SUBJ === "function" && W.SUBJ() !== "rus"; if (sw && typeof W.subjSet === "function") W.subjSet("rus");
    setTimeout(() => { if (typeof W.rsView === "function") W.rsView("roge", "is"); if (typeof W.navGo === "function") W.navGo("oge"); }, sw ? 1400 : 0); };

  // ---------- записи: список и просмотр (ученик / репетитор) ----------
  const statusTag = (o, me) => o.status === "checked" ? `<span class="es-score"><b>${o.total}</b><small>/${o.max}</small></span>` : `<span class="es-tag${me === "tutor" ? " new" : ""}">${me === "tutor" ? "оценить" : "на проверке"}</span>`;
  const recRow = (o, me) => `<button class="es-row${o.fresh ? " fresh" : ""}" onclick="isOpen('${o.id}')"><span class="es-no">${svgI(MIC, 15)}</span><span class="es-rt"><b>${me === "tutor" ? E(o.student.name) : E(o.title || "Собеседование")}</b><small>${me === "tutor" ? E(o.title) + " · " : ""}формат ${o.yr} · ${o.parts} ${pl(o.parts, "запись", "записи", "записей")} · ${E(ft(o.sentAt || o.createdAt))}</small></span>${statusTag(o, me)}</button>`;
  function recList(L, me, title, sid) {
    if (sid) L = L.filter((o) => o.student.id === sid); if (!L.length) return "";
    const fresh = L.filter((o) => (me === "tutor" ? o.status === "new" : o.fresh)).length, MAX = 6, more = L.length > MAX && !IV.all;
    return `<div class="card es es-list iv-list"><div class="es-h"><h3>${E(title)}</h3>${fresh ? `<span class="es-badge">${fresh} ${me === "tutor" ? pl(fresh, "ждёт оценки", "ждут оценки", "ждут оценки") : pl(fresh, "новая оценка", "новые оценки", "новых оценок")}</span>` : `<span class="mut">${L.length}</span>`}</div><div class="es-rows">${(more ? L.slice(0, MAX) : L).map((o) => recRow(o, me)).join("")}</div>${more ? `<button class="es-more" onclick="IV.all=1;render()">Показать все · ${L.length}</button>` : ""}</div>`;
  }
  /** блок для вкладки «ДЗ» */
  W.isCard = (sid) => { if (!IV.data) { load(); return ""; } return recList(IV.data.list || [], IV.data.role, "Итоговое собеседование", sid); };
  W.isOpen = async (id) => {
    const from = curTab(); IV.back = !from || from === "hw" ? "hw" : from; abort();
    IV.open = id; IV.cur = null; IV.edit = null; loadData();
    if (from !== "hw" && typeof W.navGo === "function") W.navGo("hw"); else rr(); scrollTo(0, 0);
    try { IV.cur = await api("GET", "/api/oral/" + id); initEdit(); load(true); } catch (e) { say(e.message || "Не открылось"); IV.open = ""; }
    rr();
  };
  W.isClose = () => { const b = IV.back; IV.open = ""; IV.cur = null; IV.edit = null; if (b && b !== "hw" && typeof W.navGo === "function") W.navGo(b); else rr(); scrollTo(0, 0); };
  function initEdit() { const c = IV.cur; if (!c || c.me !== "tutor") { IV.edit = null; return; } const s = {}, cm = {}; for (const [k, v] of Object.entries(c.scores || {})) { s[k] = v.s; cm[k] = v.c || ""; } IV.edit = { s, c: cm, comment: c.comment || "", skipped: c.skipped || 0, dirty: false }; }
  W.isSet = (id, v) => { const e = IV.edit; if (!e) return; e.s[id] = e.s[id] === v ? undefined : v; e.dirty = true; rr(); };
  W.isCm = (id, v) => { if (IV.edit) { IV.edit.c[id] = v; IV.edit.dirty = true; } };
  W.isComment = (v) => { if (IV.edit) { IV.edit.comment = v; IV.edit.dirty = true; } };
  W.isSkip = (v) => { if (IV.edit) { IV.edit.skipped = +v || 0; IV.edit.dirty = true; rr(); } };
  W.isSave = async () => {
    const c = IV.cur, e = IV.edit; if (!c || !e || IV.busy) return; const S = c.criteria;
    const miss = allCrit(S).find((x) => e.s[x.id] === undefined); if (miss) { say(`Поставьте балл по критерию ${miss.code}`); const el = document.getElementById("ivc-" + miss.id); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    IV.busy = "save"; rr();
    try { IV.cur = await api("POST", `/api/oral/${c.id}/score`, { scores: Object.fromEntries(allCrit(S).map((x) => [x.id, { s: e.s[x.id], c: e.c[x.id] || "" }])), comment: e.comment, skipped: e.skipped }); initEdit(); say("✅ Оценка сохранена — ученик её увидит"); load(true); }
    catch (x) { say(x.message || "Не сохранилось"); }
    IV.busy = ""; rr();
  };
  W.isDel = async () => { if (IV.arm !== "del") { IV.arm = "del"; rr(); return; } IV.arm = ""; try { await api("DELETE", "/api/oral/" + IV.cur.id); say("Запись удалена"); IV.open = ""; IV.cur = null; load(true); } catch (e) { say(e.message || "Не удалилось"); } rr(); };
  function refFor(c, task) { // что было в задании: текст, высказывание, вопросы, тема монолога
    const v = parseVar(c.variant), t = textOf(v.id), d = D(), card = d && (d.cards.find((x) => x.id === v.card) || cardFor(v.id)); if (!t || !card) return "";
    const S = c.criteria; let h = "";
    if (task.k === 1) h = `<div class="es-srct">${E(t.text)}</div>${t.hard ? `<div class="iv-hard">${t.hard.map((w) => `<span>${E(w)}</span>`).join("")}</div>` : ""}`;
    else if (task.k === 2 && S.year === 2026) h = `<div class="es-srct">${E(t.text)}</div><blockquote class="iv-quote"><small>Высказывание</small>${E(t.quote)}</blockquote>`;
    else if (task.k === 2) h = `<ol class="iv-ql">${t.q.map((q) => `<li>${E(q)}</li>`).join("")}</ol>`;
    else if (task.k === 3) h = v.topic >= 0 ? topicCard(card, v.topic, false) : "";
    else if (task.k === 4) h = `<ol class="iv-ql">${card.dialog.map((q) => `<li>${E(q)}</li>`).join("")}</ol>`;
    return h ? `<details class="es-src"><summary>Задание</summary>${h}</details>` : "";
  }
  function recView() {
    const c = IV.cur;
    if (!c) return `<div class="es-top"><button onclick="isClose()">← Назад</button></div><div class="card mut">Загружаю…</div>`;
    const S = c.criteria, tutor = c.me === "tutor", e = IV.edit, parts = Object.fromEntries((c.partList || []).map((p) => [p.k, p]));
    const headH = `<div class="card es es-head"><span class="es-kick"><span class="es-no">${svgI(MIC, 14)}</span> Итоговое собеседование · формат ${c.yr}${S.draft ? " (уточняются критерии)" : ""}</span><h2>${tutor ? E(c.student.name) : E(c.title || "Моё собеседование")}</h2>
      <div class="es-chips">${tutor ? `<span>${E(c.title)}</span>` : `<span>Проверяет: ${E(c.tutor.name)}</span>`}<span>${E(ft(c.sentAt || c.createdAt))}</span><span>${c.partList.length} ${pl(c.partList.length, "запись", "записи", "записей")}</span><span class="${c.status === "checked" ? "ok" : ""}">${c.status === "checked" ? `оценено · ${c.total}/${c.max}` : tutor ? "ждёт оценки" : "на проверке"}</span><span>хранится до ${E(ft(c.expiresAt))}</span></div></div>`;
    const sc = tutor ? e.s : Object.fromEntries(Object.entries(c.scores || {}).map(([k, v]) => [k, v.s]));
    const cmIn = (x) => tutor ? `<input class="es-cm" maxlength="400" placeholder="Комментарий к ${E(x.code)} (по желанию)" value="${E(e.c[x.id] || "")}" oninput="isCm('${x.id}',this.value)">` : (c.scores[x.id] && c.scores[x.id].c ? `<div class="iv-cmt">${E(c.scores[x.id].c)}</div>` : "");
    const selfH = (x) => c.self && c.self[x.id] !== undefined ? `<span class="es-aihint" title="Самопроверка ученика">ученик: ${c.self[x.id]}</span>` : "";
    const showScores = tutor || c.status === "checked";
    const tasks = S.tasks.map((t) => `<div class="card es iv-rt"><div class="iv-th"><span class="es-code">${t.k}</span><div><h3>${E(t.title)}</h3></div></div>
      ${parts[t.k] ? `<div class="iv-play"><small>Запись${parts[t.k].sec ? " · " + mmss(parts[t.k].sec) : ""}</small><audio controls preload="none" src="/api/oral/${c.id}/part/${t.k}"></audio></div>` : `<div class="mut" style="font-size:13px">Ответа на это задание нет.</div>`}
      ${refFor(c, t)}${showScores ? critRows(t.crit, sc, tutor ? "isSet" : "isNop", { pre: "ivc", need: tutor, cm: cmIn, hint: tutor ? selfH : null }) : ""}</div>`).join("");
    if (!tutor) {
      const res = c.status === "checked" ? `<div class="card es es-res"><div class="es-resh"><div class="es-big"><b>${c.total}</b><span>из ${c.max}</span></div><div style="flex:1;min-width:0"><b class="es-rt2">${c.total >= c.pass ? "Зачёт" : "Пока незачёт"}</b><div class="es-meter"><i style="width:${Math.round((c.total / c.max) * 100)}%"></i></div><div class="mut" style="font-size:13px">«Зачёт» — от ${c.pass} баллов</div></div></div>${c.notes && c.notes.length ? `<div class="es-rule">${c.notes.map(E).join("<br>")}</div>` : ""}${c.comment ? `<blockquote class="es-tc"><small>Комментарий репетитора</small>${E(c.comment)}</blockquote>` : ""}</div>`
        : `<div class="card es es-wait"><span class="es-ink">🎙</span><div><b>Записи на проверке</b><div class="mut">Репетитор послушает ответы и поставит баллы по критериям. Придёт уведомление.</div></div></div>`;
      const lit = c.status === "checked" ? `<div class="card es iv-rt"><div class="es-gh">Грамотность речи · по всей работе</div>${critRows(S.lit, sc, "isNop", { cm: cmIn })}</div>` : "";
      const del = c.status !== "checked" ? `<div class="row"><button class="del" onclick="isDel()">${IV.arm === "del" ? "Точно удалить?" : "Удалить записи"}</button></div>` : "";
      return `<div class="es-top"><button onclick="isClose()">← Назад</button></div>${headH}${res}${tasks}${lit}${del}`;
    }
    const tot = totalOf(S, e.s, e.skipped);
    const form = `<div class="card es es-form"><div class="es-gh">Грамотность речи · по всей работе</div>${critRows(S.lit, e.s, "isSet", { pre: "ivc", need: true, cm: cmIn, hint: selfH })}
      <label class="es-lab">Заданий, к которым ученик не приступал<select onchange="isSkip(this.value)">${Array.from({ length: S.tasks.length + 1 }, (_, i) => `<option value="${i}" ${e.skipped === i ? "selected" : ""}>${i}</option>`).join("")}</select></label>
      ${e.skipped >= 2 ? `<div class="es-rule">Не приступал к двум заданиям и более — за грамотность речи ставится 0.</div>` : ""}
      <label class="es-lab">Общий комментарий<textarea maxlength="2000" placeholder="Что получилось, над чем поработать" oninput="isComment(this.value)">${E(e.comment)}</textarea></label>
      <div class="es-bar"><span class="es-tot"><b>${tot}</b> из ${S.total} <small>· ${tot >= S.pass ? "зачёт" : "незачёт"}</small></span><button class="pri" ${IV.busy === "save" ? "disabled" : ""} onclick="isSave()">${IV.busy === "save" ? "Сохраняю…" : c.status === "checked" ? "Сохранить изменения" : "Сохранить оценку"}</button></div></div>`;
    return `<div class="es-top"><button onclick="isClose()">← Назад</button></div>${headH}${tasks}${form}`;
  }
  W.isNop = () => {};

  // ---------- встраиваемся во вкладку «ДЗ» (после essay.js) ----------
  function hookHw() {
    const old = W.vHw; if (typeof old !== "function" || old.__iv) return;
    W.vHw = function () {
      if (IV.open) return `<div class="hw es-page iv">${recView()}</div>`;
      if (!IV.data && !IV.loading && !IV.err) load();
      const html = old.apply(this, arguments), H = W.HW || {};
      if (!/^<div class="hw">/.test(html) || H.view === "hw" || !H.data) return html;
      const card = H.view === "student" && H.link ? W.isCard(H.link.other.id) : H.view === "list" ? W.isCard() : "";
      if (!card) return html;
      if (H.view === "student") return html.replace(/<\/div>$/, card + "</div>");
      return html.replace(/^<div class="hw">/, '<div class="hw">' + card);
    };
    Object.assign(W.vHw, old); W.vHw.__iv = 1;
  }
  hookHw(); addEventListener("load", () => setTimeout(hookHw, 0));
  (function hookAway() { if (typeof W.render !== "function" || W.render.__iv) { if (!W.render) addEventListener("load", hookAway); return; } const old = W.render;
    W.render = function () { try { if (IV.open && curTab() !== "hw") { IV.open = ""; IV.cur = null; IV.edit = null; } } catch (e) {} return old.apply(this, arguments); }; Object.assign(W.render, old); W.render.__iv = 1; })();
  W.ivLive = (ev) => {
    if (!ev || ev.t !== "oral") return;
    if (IV.data || curTab() === "hw") load(true);
    if (IV.cur && IV.cur.id === ev.id) {
      if (ev.what === "deleted") { IV.open = ""; IV.cur = null; rr(); return; }
      if (IV.edit && IV.edit.dirty) return;
      api("GET", "/api/oral/" + ev.id).then((r) => { IV.cur = r; initEdit(); rr(); }).catch(() => {});
    }
  };
  const kick = () => { if (curTab() === "hw" && !IV.data && !IV.loading) load(); };
  setTimeout(kick, 0); addEventListener("load", () => setTimeout(kick, 0)); document.addEventListener("plan", kick);
  document.addEventListener("visibilitychange", () => { if (document.hidden && IV.tm && IV.tm.ph === "prep") return; });

  const css = `
  .iv{display:grid;gap:14px;min-width:0}.iv>*{min-width:0}.iv .card{min-width:0}
  .iv-head{display:grid;gap:8px}.iv-hk{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.iv-head h2{margin:0;font-size:clamp(22px,5.5vw,28px)}.iv-head p{margin:0;font-size:14px;line-height:1.5}
  .iv-yr button{padding:6px 12px;font-size:13px}
  .iv-draft{font-size:12.5px;line-height:1.5;color:var(--mut);border-left:3px solid var(--es-gold,#A47A35);padding:4px 0 4px 10px}
  .iv-vars{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
  .iv-var{display:grid;gap:3px;text-align:left;align-content:start;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--card);min-width:0;animation:ivIn .4s calc(var(--i)*30ms) both}
  .iv-var:hover{border-color:var(--ac)}.iv-var b{font-size:14px;line-height:1.3}.iv-var small{color:var(--mut);font-size:12px}
  .iv-vn{font:600 12px var(--f-ser,serif);color:var(--ac)}
  @keyframes ivIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  .iv-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.iv-top .mut{font-size:13px}
  .iv-steps{display:flex;gap:6px;overflow-x:auto;padding:2px;scrollbar-width:none}.iv-steps::-webkit-scrollbar{display:none}
  .iv-st{flex:0 0 auto;display:flex;align-items:center;gap:7px;border-radius:999px;padding:6px 12px 6px 6px;font-size:13px;background:var(--card);border:1px solid var(--line);color:var(--mut)}
  .iv-st i{font-style:normal;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--bg);font:600 12.5px var(--f-ser,serif);color:var(--tx)}
  .iv .iv-st.on{border-color:var(--ac);color:var(--tx);font-weight:600;background:var(--card);box-shadow:0 2px 10px color-mix(in srgb,var(--ac) 18%,transparent)}.iv-st.on i{background:var(--ac);color:#fff}.iv-st.done i{background:var(--good,#2E8B6A);color:#fff}
  .iv-task,.iv-rt{display:grid;gap:12px}.iv-th{display:flex;gap:10px;align-items:flex-start}.iv-th h3{margin:0 0 6px;font-size:18px}.iv-th .es-code{line-height:28px;min-width:32px}
  .iv-what{margin:0;font-size:14.5px;line-height:1.5}
  .iv-hint{font-size:13.5px;line-height:1.5;color:var(--mut);background:var(--bg);border-radius:12px;padding:10px 12px}
  .iv-text{font:17px/1.65 var(--f-ser,Georgia,serif);color:var(--tx);background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;overflow-wrap:anywhere}
  .iv-text h4{margin:0 0 6px;font:600 17px var(--f-dis,serif);text-align:center}.iv-text p{margin:0 0 8px;text-indent:1.4em}.iv-text p:last-child{margin:0}
  .iv-hard{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:13px}.iv-hard span{font:15px var(--f-ser,serif);background:var(--acl);border-radius:8px;padding:2px 8px}
  .iv-quote{margin:0;border-left:3px solid var(--ac);background:var(--acl);border-radius:0 12px 12px 0;padding:10px 14px;font:italic 16px/1.5 var(--f-ser,serif)}.iv-quote small{display:block;font:600 11.5px var(--f-ui,inherit);letter-spacing:.06em;text-transform:uppercase;color:var(--ac);margin-bottom:4px;font-style:normal}
  .iv-notes{white-space:pre-wrap;font-size:14px;background:var(--bg);border-radius:12px;padding:10px 12px}.iv-notes small{display:block;color:var(--mut);font-size:12px;margin-bottom:2px}
  .iv-q{display:grid;gap:6px;padding:16px;border-radius:16px;background:linear-gradient(135deg,var(--acl),var(--card));border:1.5px solid color-mix(in srgb,var(--ac) 35%,var(--bd))}.iv-q b{font:600 19px/1.4 var(--f-ser,serif)}
  .iv-qn{font-size:12px;color:var(--ac);font-weight:600;letter-spacing:.04em;text-transform:uppercase}
  .iv-qb{flex-wrap:wrap}.iv-ql{margin:0;padding-left:22px;display:grid;gap:4px;font-size:14.5px;line-height:1.45}
  .iv-tt{justify-self:start;font-size:13px}
  .iv-topics{display:grid;gap:8px}.iv-tc{display:grid;gap:2px;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--card)}.iv-tc span{font-size:12px;color:var(--mut)}.iv-tc b{font-size:14.5px;font-weight:600}.iv .iv-tc.on{border-color:var(--ac);box-shadow:inset 3px 0 0 var(--ac);background:var(--acl);color:var(--tx)}.iv .iv-tc.on span{color:var(--ac)}
  .iv-topic{display:grid;gap:8px}.iv-topic ul{margin:0;padding-left:20px;font-size:14.5px;line-height:1.5}
  .iv-fig{margin:0;display:grid;gap:4px}.iv-fig svg{width:100%;max-width:520px;height:auto;border-radius:14px;border:1px solid var(--line);display:block}
  .iv-fig figcaption{font-size:12.5px;color:var(--mut)}.iv-fig summary{cursor:pointer;color:var(--ac)}
  .iv-clock{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px 12px;padding:12px 14px;border-radius:16px;background:var(--bg);border:1px solid var(--line)}
  .iv-clock small{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--mut);font-weight:600}.iv-clock b{font:700 34px/1.1 var(--f-ser,serif);font-variant-numeric:tabular-nums}
  .iv-clock.ans b{color:var(--bad,#B3261E)}.iv-bar{grid-column:1/-1;height:6px;border-radius:999px;background:var(--line);overflow:hidden}.iv-bar i{display:block;height:100%;background:var(--ac);transition:width .25s linear}
  .iv-dot{width:10px;height:10px;border-radius:50%;background:#E0362C;animation:ivBl 1.2s infinite}@keyframes ivBl{50%{opacity:.25}}
  .iv-lvl{width:90px;height:8px;border-radius:999px;background:var(--line);overflow:hidden}.iv-lvl i{display:block;height:100%;width:0;background:linear-gradient(90deg,#2E8B6A,#E0B03C,#E0362C);transition:width .08s}
  .iv-act{flex-wrap:wrap}.iv-act button{display:inline-flex;align-items:center;gap:6px}
  .iv-play{display:grid;gap:4px}.iv-play small{font-size:12.5px;color:var(--mut)}.iv-play audio{width:100%;max-width:520px;height:40px}
  .iv-foot{font-size:12.5px;display:flex;gap:12px;flex-wrap:wrap;align-items:center}.iv-foot label{display:inline-flex;gap:6px;align-items:center;width:auto}.iv-foot input{width:auto;min-width:0;height:auto;margin:0;flex:0 0 auto}
  .iv-pass{font-size:13px;font-weight:600;color:var(--mut)}.iv-pass.ok{color:var(--good,#2E8B6A)}
  .iv-send{display:grid;gap:10px}.iv-send h3{margin:0}.iv-link{border:0;background:none;color:var(--ac);font-weight:600;padding:0 4px;text-decoration:underline}
  .iv-cmt{font-size:13.5px;color:var(--mut);font-style:italic}
  @media (max-width:520px){.iv-text{font-size:16.5px;padding:12px}.iv-clock b{font-size:30px}.iv-q b{font-size:17.5px}.iv-vars{grid-template-columns:1fr 1fr}}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
