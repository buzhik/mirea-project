/* v48. Вкладка «Доска»: общая доска репетитора и ученика, по листу на занятие.
   Штрихи, фигуры и картинки рисуются на canvas; задания банка и текст с формулами — HTML-слой поверх (KaTeX).
   Изменения уходят на сервер пачками каждые 120 мс и приходят второму участнику потоком (SSE); при обрыве — повтор. */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // v102: экзамен по коду задания (E…, O…, B… — ЕГЭ база) и подпись
  const exOf = (id) => (typeof examOfId === "function" ? examOfId(id) : id[0] === "O" ? "oge" : id[0] === "B" ? "base" : "ege"); // v120: и русский (RE/RO)
  const XR = (e) => (typeof examShort === "function" ? examShort(e) : e === "oge" ? "ОГЭ" : e === "base" ? "ЕГЭ база" : "ЕГЭ");
  const api = (m, u, b) => window.tutorApi(m, u, b);
  const say = (m) => { if (typeof flash === "function") flash(m); toast(m); };
  // v87: доска на весь экран — шапки сайта нет, поэтому сообщения показываем поверх доски
  let toastT = 0;
  function toast(m) {
    const w = document.querySelector(".bd-full"); if (!w || !m) return;
    let t = w.querySelector(".bd-toast");
    if (!t) { t = document.createElement("div"); t.className = "bd-toast"; t.setAttribute("role", "status"); w.appendChild(t); }
    t.textContent = String(m); t.classList.add("on"); clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("on"), String(m).startsWith("⚠️") ? 6000 : 2500);
  }
  const STUD = () => typeof window.isStudent === "function" && window.isStudent();
  const rr = () => { if (typeof tab !== "undefined" && tab === "board" && typeof render === "function") render(); };
  const uid16 = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); return [...a].map((x) => x.toString(16).padStart(2, "0")).join(""); };
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GRID = 24;
  const COLORS = ["#1d1a33", "#e0493f", "#2f6bea", "#27a36d", "#f0a020", "#8e44ad"];
  const DARKC = { "#1d1a33": "#f1f0ff" }; // чёрная ручка на тёмной доске рисует белым
  const WIDTHS = [2, 4, 7];
  const SHAPES = [["line", "Отрезок"], ["arrow", "Стрелка"], ["rect", "Прямоугольник"], ["square", "Квадрат"], ["tri", "Треугольник"], ["rtri", "Прямоугольный треугольник"], ["para", "Параллелограмм"], ["trap", "Трапеция"], ["rhomb", "Ромб"], ["circle", "Окружность"], ["ellipse", "Эллипс"], ["axes", "Оси координат"],
    ["cube", "Куб"], ["box", "Параллелепипед"], ["pyr", "Пирамида"], ["pyr3", "Треугольная пирамида"], ["prism", "Призма"], ["cyl", "Цилиндр"], ["cone", "Конус"]];
  const BGS = [["grid", "Клетка"], ["dots", "Точки"], ["lines", "Линейка"], ["plain", "Чистый"], ["dark", "Тёмная"]];

  const h0 = location.hash.match(/^#\/?board\/(g\/)?([a-f0-9]{24})(?:\/([a-f0-9]{24}))?/) || [];
  const BD = window.BD = { with: h0[2] || "", kind: h0[1] ? "group" : "pair", wantSheet: h0[3] || "", soc: { fr: null, gr: null, code: "", gform: null, inv: null }, ov: null, sheet: null, objs: new Map(), seq: 0, online: [], err: "", loading: false,
    tool: "pen", color: COLORS[0], width: 4, shape: "rect", view: { x: 40, y: 40, s: 1 }, sel: null, undo: [], redo: [], queue: [], es: null, panel: "", drawing: null,
    bank: { exam: "ege", n: 0, q: "", ty: "", types: null, list: null, loading: false, page: 1 }, imgs: new Map(), dirty: true, ready: false, dragTask: null,
    call: null, callWin: null, callTimer: 0 };

  // ---------- сеть ----------
  async function loadOverview() {
    BD.loading = true; BD.err = ""; rr();
    try {
      // v137: ссылка на лист (#/board/<собеседник>/<лист>) — сначала узнаём предмет листа и открываем его кабинет, потом список листов этого предмета
      if (BD.wantSheet && BD.kind === "pair") { try { const r0 = await api("GET", `/api/board/sheet/${BD.wantSheet}?after=9007199254740991`); if (r0.subj && r0.subj !== SJ() && typeof window.subjSet === "function") { BD._keep = 1; window.subjSet(r0.subj, { quiet: true }); BD._keep = 0; } } catch (e) { BD._keep = 0; } }
      BD.ov = await api("GET", ovUrl()); if (typeof window.callSync === "function") window.callSync(BD.ov.call, BD.ov.boardId); if (BD.wantSheet && BD.ov.sheets.some((s) => s.id === BD.wantSheet)) openSheet(BD.wantSheet); BD.wantSheet = ""; if (BD.pending) afterOverview(); }
    catch (e) { BD.err = e.message || "Не загрузилось"; BD.with = ""; }
    BD.loading = false; rr();
  }
  // v94: общая доска (группа) или доска пары «репетитор–ученик»
  // v137: у пары своя доска в каждом предмете — доска информатики с учеником не та же, что по математике
  const SJ = () => { try { return typeof window.SUBJ === "function" ? window.SUBJ() : "math"; } catch (e) { return "math"; } };
  const inSj = (l) => (typeof window.linkInSubj === "function" ? window.linkInSubj(l) : true);
  const ovUrl = () => (BD.kind === "group" ? "/api/board/group/" + BD.with : "/api/board/with/" + BD.with + "?subj=" + SJ());
  async function openSheet(id) {
    closeStream(); BD.sheet = null; BD.objs.clear(); listDirty(); BD.seq = 0; BD.sel = null; BD.undo = []; BD.redo = []; BD.queue = []; BD.loading = true; BD.panel = BD.panel === "chat" ? "chat" : ""; CC.valid = false; rr(); // v151: чат при смене листа остаётся открытым
    try { const r = await api("GET", "/api/board/sheet/" + id); if (r.subj && r.subj !== SJ() && typeof window.subjSet === "function") { BD._keep = 1; window.subjSet(r.subj, { quiet: true }); BD._keep = 0; } BD.sheet = r.sheet; BD.linked = r.linked; BD.me = r.me; BD.online = r.online; apply(r.objs, true); BD.seq = r.seq; while (r.more) { const n = await api("GET", `/api/board/sheet/${id}?after=${BD.seq}`); apply(n.objs, true); BD.seq = n.seq; r.more = n.more; } BD.err = ""; }
    catch (e) { BD.err = e.message; }
    BD.loading = false; rr(); if (BD.sheet) { openStream(); bcSync(); placePending(); setTimeout(paintCallOverlay, 50); if (/^(Вариант · |Ответы$)/.test(BD.sheet.title || "")) setTimeout(fitSheet, 60); }
  }
  function apply(list, initial) {
    let ch = false, full = initial;
    for (const r of list || []) {
      if (r.del) { const old = BD.objs.get(r.id); if (old) { if (old._el) old._el.remove(); BD.objs.delete(r.id); ch = true; full = true; if (BD.sel === r.id) BD.sel = null; } }
      else if (r.o) { const o = r.o; o._by = r.by; const old = BD.objs.get(o.id);
        if (old && JSON.stringify(strip(old)) === JSON.stringify(strip(o))) continue;
        if (old) { if (old._el && old.k !== o.k) old._el.remove(); else o._el = old._el; full = true; }
        BD.objs.set(o.id, o); ch = true; listDirty(); if (!old && !initial) addToCache(o); } }
    if (ch) { listDirty(); overlayDirty(); } if (full && !initial) invalidate(); else if (ch) BD.dirty = true; return ch; }
  let esFails = 0, pollTimer = 0;
  function openStream() {
    closeStream(); if (!BD.sheet) return;
    try {
      const es = new EventSource(`/api/board/sheet/${BD.sheet.id}/stream?after=${BD.seq}`); BD.es = es;
      es.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } esFails = 0;
        if (m.t === "objs") { if (m.objs && m.objs.length) { const mine = m.objs.every((x) => x.by === BD.me); apply(m.objs); if (!mine) { BD.dirty = true; } } BD.seq = Math.max(BD.seq, m.seq || 0); }
        else if (m.t === "presence") { BD.online = m.users || []; paintOnline(); }
        else if (m.t === "ptr") { showPtr(m); }
        else if (m.t === "live") { liveIn(m); }
        else if (m.t === "pull") { pulledIn(m); }
        else if (m.t === "clear") { for (const o of BD.objs.values()) if (o._el) o._el.remove(); BD.objs.clear(); listDirty(); BD.sel = null; BD.seq = Math.max(BD.seq, m.seq || 0); invalidate(); overlayDirty(); }
        else if (m.t === "sheet") { if (m.sheet) { BD.sheet = m.sheet; const i = (BD.ov && BD.ov.sheets || []).findIndex((s) => s.id === m.sheet.id); if (i >= 0) BD.ov.sheets[i] = m.sheet; paintTop(); invalidate(); } }
        else if (m.t === "call") { handleCallEvent(m); }
        else if (m.t === "sheets") { sheetsIn(m); }
        else if (m.t === "gone") { if (m.kicked) { say("Вас убрали с этой доски"); bdBack(); return; } say("Лист удалён"); bdSheets(); } };
      es.onerror = () => { esFails++; closeStream(); if (BD.sheet) { pollTimer = setTimeout(openStream, Math.min(5000, 1000 * esFails)); } };
    } catch (e) { pollTimer = setTimeout(poll, 3000); }
  }
  async function poll() { if (!BD.sheet || BD.es) return; try { const r = await api("GET", `/api/board/sheet/${BD.sheet.id}?after=${BD.seq}`); apply(r.objs); BD.seq = r.seq; BD.online = r.online; paintOnline(); } catch (e) {} pollTimer = setTimeout(poll, 3000); }
  function closeStream() { if (BD.es) { try { BD.es.close(); } catch (e) {} BD.es = null; } clearTimeout(pollTimer); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && BD.sheet) { esFails = 0; openStream(); } });
  addEventListener("online", () => { if (BD.sheet) { esFails = 0; openStream(); if (BD.queue.length && !flushT) flushT = setTimeout(flush, 100); } }); // сеть вернулась — сразу переподключаемся и досылаем очередь

  // очередь изменений → сервер
  let flushT = 0, flushing = false;
  // изменения уходят почти сразу (30 мс — чтобы склеить серию из нескольких операций подряд, например отмену нескольких шагов)
  function send(op) { BD.queue.push(op); if (!flushT) flushT = setTimeout(flush, 30); }
  async function flush() {
    flushT = 0; if (flushing || !BD.queue.length || !BD.sheet) { if (BD.queue.length && !flushing) flushT = setTimeout(flush, 300); return; }
    // одна операция на объект (последняя побеждает)
    const last = new Map(); for (const op of BD.queue) last.set(op.t === "del" ? op.id : op.o.id, op); BD.queue = [];
    const ops = [...last.values()].slice(0, 100); const rest = [...last.values()].slice(100); if (rest.length) BD.queue.push(...rest);
    flushing = true;
    try { const r = await api("POST", `/api/board/sheet/${BD.sheet.id}/ops`, { ops: ops.map((o) => (o.t === "del" ? o : { t: "put", o: strip(o.o) })) }); BD.seq = Math.max(BD.seq, r.seq); for (const t of r.objs || []) { const o = BD.objs.get(t.id); if (o) { Object.assign(o, t); o._bbox = null; } } overlayDirty(); }
    catch (e) { say("⚠️ " + (e.message || "Не сохранилось"));
      const bad = e.body && e.body.id; const st = e.status || 0;
      if (bad) { const o = BD.objs.get(bad); if (o) { if (o._el) o._el.remove(); BD.objs.delete(bad); listDirty(); invalidate(); overlayDirty(); } BD.queue.unshift(...ops.filter((op) => (op.t === "del" ? op.id : op.o.id) !== bad)); flushT = setTimeout(flush, 200); } // отбракованный объект убираем, остальное шлём снова
      else if (st === 403 || (st >= 400 && st < 500 && st !== 429)) { /* не повторяем: связь разорвана или пачка целиком негодна */ }
      else { BD.queue.unshift(...ops); flushT = setTimeout(flush, st === 429 ? 6000 : 2500); } }
    flushing = false; if (BD.queue.length && !flushT) flushT = setTimeout(flush, 120);
  }
  const strip = (o) => { const c = {}; for (const k in o) if (k[0] !== "_") c[k] = o[k]; return c; };
  addEventListener("beforeunload", () => { if (BD.queue.length && BD.sheet) { try { navigator.sendBeacon && fetch(`/api/board/sheet/${BD.sheet.id}/ops`, { method: "POST", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: JSON.stringify({ ops: BD.queue.map((o) => (o.t === "del" ? o : { t: "put", o: strip(o.o) })) }), keepalive: true }); } catch (e) {} } });

  // ---------- v116: видеозвонок — модуль call.js (WebRTC прямо на доске, без сторонних сайтов) ----------
  function handleCallEvent(m) { if (typeof window.callEvent === "function") window.callEvent(m); }
  const callNow = () => (typeof window.callActive === "function" ? window.callActive() : null);
  function formatDur(s) { if (s < 0) s = 0; const m = Math.floor(s / 60), sec = s % 60; return m + ":" + String(sec).padStart(2, "0"); }
  window.bdCall = () => {
    if (!BD.linked && BD.kind !== "group") { say("⚠️ Нет активной связи с учеником"); return; }
    const id = BD.ov && BD.ov.boardId; if (!id) { say("⚠️ Сначала откройте лист доски"); return; }
    if (typeof window.callStart === "function") window.callStart(id); else say("⚠️ Звонок не загрузился — обновите страницу");
  };
  window.bdJoinCall = () => { if (typeof window.callJoin === "function") window.callJoin(); };
  window.bdPaintTop = () => { try { paintTop(); } catch (e) {} };
  function paintCallOverlay() {}

  // ---------- локальные операции с отменой ----------
  function put(o, record = true) { const old = BD.objs.get(o.id); if (record) { BD.undo.push(old ? { t: "put", o: strip(old) } : { t: "del", id: o.id }); BD.redo = []; if (BD.undo.length > 200) BD.undo.shift(); } if (old && old._el && old.k !== o.k) old._el.remove(); if (old) { o._el = old._el; } BD.objs.set(o.id, o); o._bbox = null; o._p2d = null; listDirty(); send({ t: "put", o }); if (old) invalidate(); else { addToCache(o); BD.dirty = true; } overlayDirty(); }
  function del(id, record = true) { const old = BD.objs.get(id); if (!old) return; if (old.lock && record) { say(old.k === "img" ? "Картинка закреплена — сначала нажмите «Открепить»" : "Карточка закреплена — сначала открепите её"); return; } if (record) { BD.undo.push({ t: "put", o: strip(old) }); BD.redo = []; } if (old._el) old._el.remove(); BD.objs.delete(id); listDirty(); send({ t: "del", id }); if (BD.sel === id) BD.sel = null; invalidate(); overlayDirty(); }
  window.bdUndo = () => { const op = BD.undo.pop(); if (!op) return; if (op.t === "del") { const cur = BD.objs.get(op.id); BD.redo.push(cur ? { t: "put", o: strip(cur) } : { t: "del", id: op.id }); del(op.id, false); } else { const cur = BD.objs.get(op.o.id); BD.redo.push(cur ? { t: "put", o: strip(cur) } : { t: "del", id: op.o.id }); put({ ...op.o }, false); } paintTools(); };
  window.bdRedo = () => { const op = BD.redo.pop(); if (!op) return; if (op.t === "del") { const cur = BD.objs.get(op.id); BD.undo.push(cur ? { t: "put", o: strip(cur) } : { t: "del", id: op.id }); del(op.id, false); } else { const cur = BD.objs.get(op.o.id); BD.undo.push(cur ? { t: "put", o: strip(cur) } : { t: "del", id: op.o.id }); put({ ...op.o }, false); } paintTools(); };

  // v117: «карточки» — HTML-слой поверх холста: задание банка, справочник, материалы 1–11 классов
  const CARD = (k) => k === "task" || k === "ref" || k === "mat";
  const PANEL_WIDE = () => BD.panel === "bank" || BD.panel === "ref" || BD.panel === "mat" || BD.panel === "var";
  // ---------- геометрия ----------
  const V = BD.view;
  const toWorld = (px, py) => [(px - V.x) / V.s, (py - V.y) / V.s];
  const toScreen = (x, y) => [x * V.s + V.x, y * V.s + V.y];
  function bbox(o) {
    if (o._bbox) return o._bbox; let b;
    if (o.k === "path") { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of o.pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; } const m = o.w / 2 + 1; b = [x0 - m, y0 - m, x1 + m, y1 + m]; }
    else if (o.k === "shape") { const d = /^(cube|box|pyr|pyr3|prism)$/.test(o.s) ? Math.abs(o.w) * 0.35 : 0; b = [Math.min(o.x, o.x + o.w) - 2, Math.min(o.y, o.y + o.h) - d - 2, Math.max(o.x, o.x + o.w) + d + 2, Math.max(o.y, o.y + o.h) + 2]; }
    else if (o.k === "img") b = [o.x, o.y, o.x + o.w, o.y + o.h];
    else if (CARD(o.k)) { const sc = o.sc || 1; const h = (o._el ? o._el.offsetHeight : 160) * sc; b = [o.x, o.y, o.x + o.w * sc, o.y + h]; }
    else if (o.k === "text") { const w = o._el ? o._el.offsetWidth : (o.w || o.text.length * o.size * 0.55), h = o._el ? o._el.offsetHeight : o.size * 1.4; b = [o.x, o.y, o.x + w, o.y + h]; }
    else b = [o.x || 0, o.y || 0, (o.x || 0) + 10, (o.y || 0) + 10];
    o._bbox = b; return b;
  }
  const inBox = (b, x, y) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
  function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); const x = ax + t * dx, y = ay + t * dy; return Math.hypot(px - x, py - y); }
  function hit(x, y, r, only) { // верхний объект под точкой (мировые координаты); only(o) — какие объекты учитывать
    const L = objList();
    for (const pass of [0, 1]) for (let i = L.length - 1; i >= 0; i--) { const o = L[i]; if (only && !only(o)) continue; if (((CARD(o.k) || o.k === "text")) !== (pass === 1)) continue; const b = bbox(o); if (!inBox(b, x, y) && !(o.k === "path" && inBox([b[0] - r, b[1] - r, b[2] + r, b[3] + r], x, y))) continue;
      if (o.k === "path") { const w = o.w / 2 + r; if (o.pts.length === 1) { if (Math.hypot(o.pts[0][0] - x, o.pts[0][1] - y) <= w) return o; continue; } for (let i = 1; i < o.pts.length; i++) if (distSeg(x, y, o.pts[i - 1][0], o.pts[i - 1][1], o.pts[i][0], o.pts[i][1]) <= w) return o; continue; }
      return o; }
    return null;
  }

  // ---------- рисование на canvas ----------
  let cv, ctx, ov, edl, wrap, raf = 0;
  const inkFor = (c) => (BD.sheet && BD.sheet.bg === "dark" && DARKC[c]) || c;
  function shapePath(o, g) { // рисует фигуру в мировых координатах
    const x = Math.min(o.x, o.x + o.w), y = Math.min(o.y, o.y + o.h), w = Math.abs(o.w), h = Math.abs(o.h), s = o.s;
    const L = (a, b, c, d, dash) => { g.beginPath(); if (dash) g.setLineDash([6, 5]); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); g.setLineDash([]); };
    const poly = (pts, dash, close = true) => { g.beginPath(); if (dash) g.setLineDash([6, 5]); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); g.stroke(); g.setLineDash([]); };
    const ell = (cx, cy, rx, ry, dashHalf) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.stroke(); void dashHalf; };
    const halfEll = (cx, cy, rx, ry, lower) => { g.beginPath(); if (!lower) g.setLineDash([6, 5]); g.ellipse(cx, cy, rx, ry, 0, lower ? 0 : Math.PI, lower ? Math.PI : Math.PI * 2); g.stroke(); g.setLineDash([]); };
    if (s === "line" || s === "arrow") { g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x + o.w, o.y + o.h); g.stroke(); if (s === "arrow") { const a = Math.atan2(o.h, o.w), n = 10 + o.lw * 1.5; g.beginPath(); g.moveTo(o.x + o.w, o.y + o.h); g.lineTo(o.x + o.w - n * Math.cos(a - 0.45), o.y + o.h - n * Math.sin(a - 0.45)); g.moveTo(o.x + o.w, o.y + o.h); g.lineTo(o.x + o.w - n * Math.cos(a + 0.45), o.y + o.h - n * Math.sin(a + 0.45)); g.stroke(); } return; }
    if (s === "rect" || s === "square") { g.strokeRect(x, y, w, h); return; }
    if (s === "ellipse" || s === "circle") { ell(x + w / 2, y + h / 2, w / 2, h / 2); return; }
    if (s === "tri") return poly([[x + w / 2, y], [x + w, y + h], [x, y + h]]);
    if (s === "rtri") { poly([[x, y], [x, y + h], [x + w, y + h]]); const m = Math.min(12, w / 4, h / 4); poly([[x, y + h - m], [x + m, y + h - m], [x + m, y + h]], false, false); return; }
    if (s === "para") return poly([[x + w * 0.25, y], [x + w, y], [x + w * 0.75, y + h], [x, y + h]]);
    if (s === "trap") return poly([[x + w * 0.22, y], [x + w * 0.78, y], [x + w, y + h], [x, y + h]]);
    if (s === "rhomb") return poly([[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]]);
    if (s === "axes") { const cx = x + w / 2, cy = y + h / 2; L(x, cy, x + w, cy); L(cx, y + h, cx, y); const n = 9; g.beginPath(); g.moveTo(x + w, cy); g.lineTo(x + w - n, cy - n * 0.5); g.moveTo(x + w, cy); g.lineTo(x + w - n, cy + n * 0.5); g.moveTo(cx, y); g.lineTo(cx - n * 0.5, y + n); g.moveTo(cx, y); g.lineTo(cx + n * 0.5, y + n); g.stroke(); return; }
    const d = w * 0.35, dy = h * 0.3; // глубина для объёмных
    if (s === "cube" || s === "box") { const fx = x, fy = y + dy, fw = w - d, fh = h - dy; // передняя грань
      g.strokeRect(fx, fy, fw, fh); L(fx, fy, fx + d, fy - dy); L(fx + fw, fy, fx + fw + d, fy - dy); L(fx + fw, fy + fh, fx + fw + d, fy + fh - dy);
      L(fx + d, fy - dy, fx + fw + d, fy - dy); L(fx + fw + d, fy - dy, fx + fw + d, fy + fh - dy);
      L(fx, fy + fh, fx + d, fy + fh - dy, true); L(fx + d, fy + fh - dy, fx + fw + d, fy + fh - dy, true); L(fx + d, fy - dy, fx + d, fy + fh - dy, true); return; }
    if (s === "pyr") { const ax = x + w / 2, ay = y; const A = [x, y + h], B = [x + w - d, y + h], C = [x + w, y + h - dy], D = [x + d, y + h - dy];
      poly([A, B], false, false); L(B[0], B[1], C[0], C[1]); L(A[0], A[1], D[0], D[1], true); L(D[0], D[1], C[0], C[1], true);
      [A, B, C].forEach((p) => L(ax, ay, p[0], p[1])); L(ax, ay, D[0], D[1], true); return; }
    if (s === "pyr3") { const ax = x + w / 2, ay = y; const A = [x, y + h], B = [x + w, y + h], C = [x + w * 0.62, y + h - dy]; L(A[0], A[1], B[0], B[1]); L(B[0], B[1], C[0], C[1]); L(A[0], A[1], C[0], C[1], true); L(ax, ay, A[0], A[1]); L(ax, ay, B[0], B[1]); L(ax, ay, C[0], C[1]); return; }
    if (s === "prism") { const A = [x, y + h], B = [x + w - d, y + h], C = [x + w * 0.3, y + h - dy], up = (p) => [p[0], p[1] - (h - dy)]; const A1 = up(A), B1 = up(B), C1 = up(C);
      L(A[0], A[1], B[0], B[1]); L(B[0], B[1], C[0], C[1], true); L(A[0], A[1], C[0], C[1], true); poly([A1, B1, C1]); L(A[0], A[1], A1[0], A1[1]); L(B[0], B[1], B1[0], B1[1]); L(C[0], C[1], C1[0], C1[1], true); return; }
    if (s === "cyl") { const ry = Math.min(h * 0.12, w * 0.3), cx = x + w / 2; ell(cx, y + ry, w / 2, ry); halfEll(cx, y + h - ry, w / 2, ry, true); halfEll(cx, y + h - ry, w / 2, ry, false); L(x, y + ry, x, y + h - ry); L(x + w, y + ry, x + w, y + h - ry); return; }
    if (s === "cone") { const ry = Math.min(h * 0.12, w * 0.3), cx = x + w / 2; halfEll(cx, y + h - ry, w / 2, ry, true); halfEll(cx, y + h - ry, w / 2, ry, false); L(x, y + h - ry, cx, y); L(x + w, y + h - ry, cx, y); L(cx, y, cx, y + h - ry, true); return; }
  }
  function drawObj(g, o) {
    if (o.k === "path") { g.strokeStyle = inkFor(o.c); g.lineWidth = o.w; g.globalAlpha = o.op || 1; g.lineCap = "round"; g.lineJoin = "round"; if (!o._p2d) { const p = new Path2D(); if (o.pts.length === 1) { p.moveTo(o.pts[0][0], o.pts[0][1]); p.lineTo(o.pts[0][0] + 0.1, o.pts[0][1]); } else { p.moveTo(o.pts[0][0], o.pts[0][1]); for (let i = 1; i < o.pts.length; i++) p.lineTo(o.pts[i][0], o.pts[i][1]); } o._p2d = p; } g.stroke(o._p2d); g.globalAlpha = 1; }
    else if (o.k === "shape") { g.strokeStyle = inkFor(o.c); g.lineWidth = o.lw; g.lineCap = "round"; g.lineJoin = "round"; shapePath(o, g); }
    else if (o.k === "img") { const im = image(o.file); if (im && im.complete && im.naturalWidth) g.drawImage(im, o.x, o.y, o.w, o.h); else { g.strokeStyle = "#9b98b8"; g.setLineDash([5, 4]); g.strokeRect(o.x, o.y, o.w, o.h); g.setLineDash([]); } }
  }
  function image(id) { let im = BD.imgs.get(id); if (!im) { im = new Image(); im.onload = () => invalidate(); im.src = "/api/board/img/" + id; BD.imgs.set(id, im); } return im; }
  // фон (клетка/точки/линейка) — CSS-градиентами на контейнере: холст прозрачный и лежит ПОВЕРХ карточек заданий, чтобы пометки были видны на чертеже
  function drawBg(g, W, H) {
    g.clearRect(0, 0, W, H); if (!wrap) return;
    const bg = (BD.sheet && BD.sheet.bg) || "grid", dark = bg === "dark", step = GRID * V.s, c = dark ? "#33415a" : "#e4e2f3";
    const img = step < 7 || bg === "plain" ? "none" : bg === "dots" ? `radial-gradient(${c} 1.2px,transparent 1.5px)` : bg === "lines" ? `linear-gradient(${c} 1px,transparent 1px)` : `linear-gradient(${c} 1px,transparent 1px),linear-gradient(90deg,${c} 1px,transparent 1px)`;
    const key = img + step + "|" + dark; if (wrap._bgKey !== key) { wrap._bgKey = key; wrap.style.backgroundColor = dark ? "#1f2a3a" : "#ffffff"; wrap.style.backgroundImage = img; wrap.style.backgroundSize = `${step}px ${step}px`; }
    wrap.style.backgroundPosition = `${Math.round(V.x)}px ${Math.round(V.y)}px`;
  }
  // Кэш слоя объектов: картинка в 1.5 экрана при текущем масштабе. При прокрутке только копируется,
  // новый штрих дорисовывается в него, а полная перерисовка нужна лишь при зуме, правке или удалении.
  const CC = { cv: null, g: null, x: 0, y: 0, s: 1, dpr: 1, w: 0, h: 0, valid: false };
  function invalidate() { BD.dirty = true; CC.valid = false; }
  // v133: z — порядок слоёв («На задний план» у картинки: z < 0 — под всеми штрихами); при равных z — порядок добавления
  function objList() { if (!BD._list) BD._list = [...BD.objs.values()].sort((a, b) => (a.z || 0) - (b.z || 0)); return BD._list; }
  // выделенный объект рисуется поверх кэша «вживую» (его двигают); закреплённый и картинка на заднем плане — на своём месте в слоях, пока их не тащат
  const liveSel = (o) => !!o && o.id === BD.sel && !o.lock && !((o.z || 0) < 0 && !(ptr && (ptr.mode === "move" || ptr.mode === "resize")));
  function listDirty() { BD._list = null; }
  function cacheOK(W, H, dpr) {
    if (!CC.valid || CC.s !== V.s || CC.dpr !== dpr) return false;
    const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(W, H), k = V.s * dpr;
    return x0 >= CC.x && y0 >= CC.y && x1 <= CC.x + CC.w / k && y1 <= CC.y + CC.h / k;
  }
  function buildCache(W, H, dpr) {
    const k = V.s * dpr, cw = Math.ceil(W * 1.5) * dpr, ch = Math.ceil(H * 1.5) * dpr;
    if (!CC.cv) { CC.cv = document.createElement("canvas"); CC.g = CC.cv.getContext("2d"); }
    if (CC.cv.width !== cw || CC.cv.height !== ch) { CC.cv.width = cw; CC.cv.height = ch; }
    CC.g.setTransform(1, 0, 0, 1, 0, 0); CC.g.clearRect(0, 0, cw, ch);
    const px = Math.round(W / 2 - cw / (2 * dpr)), py = Math.round(H / 2 - ch / (2 * dpr)); // экранная точка левого верхнего угла кэша
    [CC.x, CC.y] = toWorld(px, py); CC.s = V.s; CC.dpr = dpr; CC.w = cw; CC.h = ch;
    CC.g.setTransform(k, 0, 0, k, -CC.x * k, -CC.y * k);
    const vb = [CC.x, CC.y, CC.x + cw / k, CC.y + ch / k]; let n = 0;
    for (const o of objList()) { if ((CARD(o.k) || o.k === "text") || liveSel(o)) continue; const b = bbox(o); if (b[2] < vb[0] || b[0] > vb[2] || b[3] < vb[1] || b[1] > vb[3]) continue; drawObj(CC.g, o); n++; }
    CC.valid = true; BD._n = n;
  }
  function addToCache(o) { if (!CC.valid || (CARD(o.k) || o.k === "text") || liveSel(o)) return; if ((o.z || 0) < 0) { invalidate(); return; } const k = CC.s * CC.dpr; CC.g.setTransform(k, 0, 0, k, -CC.x * k, -CC.y * k); drawObj(CC.g, o); BD._n++; BD.dirty = true; }
  function paint() {
    if (!cv || !ctx) return; const dpr = Math.min(2, devicePixelRatio || 1); const W = wrap.clientWidth, H = wrap.clientHeight; if (W < 2 || H < 2) return; // v148.5: панель закрывается — холст на миг нулевой
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + "px"; cv.style.height = H + "px"; }
    const g = ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); drawBg(g, W, H);
    if (!cacheOK(W, H, dpr)) buildCache(W, H, dpr);
    const [sx, sy] = toScreen(CC.x, CC.y); g.drawImage(CC.cv, 0, 0, CC.w, CC.h, sx, sy, CC.w / dpr, CC.h / dpr);
    g.setTransform(dpr * V.s, 0, 0, dpr * V.s, dpr * V.x, dpr * V.y);
    const so = BD.sel && BD.objs.get(BD.sel); if (so && !(CARD(so.k) || so.k === "text") && liveSel(so)) drawObj(g, so);
    if (BD.drawing && BD.drawing.o) drawObj(g, BD.drawing.o);
    for (const L of LIVE.values()) if (L.o.pts.length && !BD.objs.has(L.o.id)) drawObj(g, L.o);
    if (so) { const b = bbox(so); g.setLineDash([6 / V.s, 4 / V.s]); g.lineWidth = 1.5 / V.s; g.strokeStyle = so.lock ? "#8a87a6" : "#5a46de"; g.strokeRect(b[0] - 4, b[1] - 4, b[2] - b[0] + 8, b[3] - b[1] + 8); g.setLineDash([]); if (!so.lock) { g.fillStyle = "#5a46de"; const r = 5 / V.s; g.fillRect(b[2] + 4 - r, b[3] + 4 - r, 2 * r, 2 * r); } }
    paintSelBar(so);
    BD.dirty = false;
    ov.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`; if (edl) edl.style.transform = ov.style.transform;
  }
  function loop() { raf = requestAnimationFrame(loop); if (!cv || !document.body.contains(cv)) { cancelAnimationFrame(raf); raf = 0; return; } if (BD.dirty || BD.drawing) paint(); }

  // ---------- HTML-слой: задания и текст ----------
  let ovDirty = false, kxTries = 0; function overlayDirty() { ovDirty = true; setTimeout(paintOverlay, 0); }
  function paintOverlay() {
    if (!ov || !ovDirty) return; ovDirty = false; const seen = new Set();
    for (const o of BD.objs.values()) { if (!(CARD(o.k) || o.k === "text")) continue; seen.add(o.id);
      let el = o._el; if (!el || !el.isConnected) { el = document.createElement("div"); el.className = "bd-o bd-" + o.k; el.dataset.id = o.id; ov.appendChild(el); o._el = el; el._sig = ""; }
      const sig = JSON.stringify(strip(o), (k2, v) => (k2 === "sc" ? undefined : v)); if (el._sig !== sig) { el._sig = sig; fillEl(el, o); o._bbox = null; } // sc (масштаб задания) применяем ниже через transform — без перестройки HTML
      el.style.left = o.x + "px"; el.style.top = o.y + "px"; if (CARD(o.k)) { el.style.transformOrigin = "0 0"; el.style.transform = o.sc && o.sc !== 1 ? "scale(" + o.sc + ")" : ""; } el.classList.toggle("sel", BD.sel === o.id); el.classList.toggle("locked", !!o.lock); }
    for (const el of [...ov.children]) if (el.classList.contains("bd-o") && !seen.has(el.dataset.id)) el.remove();
    try { if (window.renderMathInElement) renderMathInElement(ov, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); else if (typeof loadKX === "function" && kxTries < 4) { kxTries++; loadKX(); setTimeout(() => { ovDirty = true; paintOverlay(); }, 1200 * kxTries); } } catch (e) {}
  }
  function fillEl(el, o) {
    if (o.k === "text") { el.style.fontSize = o.size + "px"; el.style.color = inkFor(o.c); el.style.width = o.w ? o.w + "px" : ""; el.classList.toggle("bd-card", !!o.card); el.textContent = o.text; return; }
    el.style.width = o.w + "px";
    if (o.k === "ref") { fillRefEl(el, o); return; }
    if (o.k === "mat") { fillMatEl(el, o); return; }
    const fig = typeof figSVG === "function" && o.fig ? figSVG(o.fig) : "";
    el.innerHTML = `<div class="bd-th"><b>${XR(o.exam)} · № ${o.block ? "1–5" : o.n}</b><span class="mut">${E(o.bank)}</span><button type="button" class="bd-lk${o.lock ? " on" : ""}" onclick="bdLock('${o.id}')" title="${o.lock ? "Открепить карточку" : "Закрепить: не двигается и не удаляется случайно"}">${o.lock ? "🔒" : "🔓"}</button><button type="button" class="bd-sol" onclick="bdAnalogs('${E(o.bank)}')" title="Аналоги — задания этого же типа">≡</button>${!STUD() ? `<button type="button" class="bd-sol" onclick="bdSolution('${E(o.bank)}')" title="Ответ и решение">?</button>` : ""}</div><div class="bd-tt">${o.block ? blockHTML(o.block) : E(o.text)}</div>${!o.block && fig ? `<div class="bd-tf">${fig}</div>` : ""}${o.files && typeof infFiles === "function" ? infFiles(o.files, { compact: 1 }) : ""}`;
  }
  // v116: карточка справочника — шапка раздела + карточка в оформлении справочника (без второй рамки и звёздочки); idx = -1 — весь раздел сеткой
  function refBody(secId, idx) {
    const TH = window.EGETH; const sec = TH && TH.find((s) => s.id === secId); if (!sec) return "";
    if (typeof window.EGETILEAT === "function") { const h = window.EGETILEAT(secId, idx); if (h) return h; }
    const L = idx < 0 ? sec.items : [sec.items[idx]]; return L.filter(Boolean).map((it) => `<div class="et"><div class="et-h">${E(it.h)}</div>${refTileHTML(it)}</div>`).join("");
  }
  function fillRefEl(el, o) {
    const TH = window.EGETH; const sec = TH && TH.find((s) => s.id === o.sec);
    const all = o.idx < 0, body = sec && (all || sec.items[o.idx]) ? refBody(o.sec, o.idx) : "";
    const head = `<div class="bd-th"><span class="bd-rh"><span class="bd-rhi">${E(sec ? sec.ic : o.secIc || "")}</span>${E(sec ? sec.t : o.secT || "Справочник")}${all ? ` · весь раздел` : ""}</span><button type="button" class="bd-lk${o.lock ? " on" : ""}" onclick="bdLock('${o.id}')" title="${o.lock ? "Открепить карточку" : "Закрепить: не двигается и не удаляется случайно"}">${o.lock ? "🔒" : "🔓"}</button></div>`;
    el.innerHTML = head + (body ? `<div class="bd-ref-body${all ? " all" + (sec.items.length > 9 ? " c3" : "") : ""}">${body}</div>` : `<div class="bd-tt mut">Карточка «${E(o.itemH || "")}» не найдена в справочнике</div>`);
  }
  function refTileHTML(it) {
    const mth = (s) => `<span class="et-m">$${s}$</span>`;
    const TX = (s) => E(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
    const FIG = (k) => { try { return window.EGEFIG && window.EGEFIG[k] ? window.EGEFIG[k]() : ""; } catch (e) { return ""; } };
    const FL = (f, o) => `<ol class="et-f${o.n ? " num" : ""}"${o.cols ? ` style="--c:${o.cols}"` : ""}>${f.map((x) => `<li>${mth(E(x))}</li>`).join("")}</ol>`;
    let h = "";
    if (it.fig) h += `<div class="et-fig">${FIG(it.fig)}</div>`;
    if (it.fs) { let s = ""; try { s = typeof figSVG === "function" ? figSVG(it.fs) : ""; } catch (e) {} if (s) h += `<div class="et-fig et-fs">${s}</div>`; }
    if (it.t) h += `<div class="et-t">${TX(it.t)}</div>`;
    if (it.list) h += `<${it.n ? "ol" : "ul"} class="et-li">${it.list.map((x) => `<li>${TX(x)}</li>`).join("")}</${it.n ? "ol" : "ul"}>`;
    if (it.f) h += FL(it.f, it);
    if (it.ex) h += `<div class="et-ex"><span>пример</span>${it.ex.map((x) => `<div>${mth(E(x))}</div>`).join("")}</div>`;
    if (it.after) h += `<div class="et-t">${TX(it.after)}</div>`;
    if (it.table) h += `<div class="et-tb"><div class="et-th">Было</div><div class="et-th">Стало</div>${it.table.map(([a, b]) => `<div>${mth(E(a))}</div><div>${mth(E(b))}</div>`).join("")}</div>`;
    if (it.steps) h += it.steps.map((s, i) => `<div class="et-st"><b>${i + 1}</b><div><div class="et-t">${TX(s.t)}</div>${s.ex ? `<div class="et-ex"><span>пример</span>${s.ex.map((x) => `<div>${mth(E(x))}</div>`).join("")}${s.after ? `<div class="et-t">${TX(s.after)}</div>` : ""}${(s.ex2 || []).map((x) => `<div>${mth(E(x))}</div>`).join("")}</div>` : ""}</div></div>`).join("");
    return h;
  }
  // v107: блок ОГЭ 1–5 на доске целиком — сюжет, план/таблица и все пять заданий (без ответов)
  function blockHTML(b) { const F = (f) => (typeof figSVG === "function" && f ? figSVG(f) : "");
    return `<div class="bd-bctx">${E(b.context || "")}</div>${b.fig ? `<div class="bd-tf">${F(b.fig)}</div>` : ""}${(b.tasks || []).map((t) => `<div class="bd-bq"><span class="bd-bn">${t.n}</span><div style="flex:1;min-width:0"><div>${E(t.text || "")}</div>${t.fig ? `<div class="bd-tf">${F(t.fig)}</div>` : ""}</div></div>`).join("")}`; }
  // текст задания хранится как есть (с $формулами$) — HTML экранируется, KaTeX рендерит формулы поверх

  // ---------- указатель ----------
  let ptr = null; // {id, x, y, mode}
  function onDown(e) {
    if (!cv || (e.button !== 0 && e.button !== 1 && e.button !== 2 && e.pointerType === "mouse")) return; const r = cv.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top; const [x, y] = toWorld(px, py);
    const pan = BD.tool === "hand" || e.button === 1 || e.button === 2 || (e.pointerType !== "touch" && spaceDown) || (e.pointerType === "touch" && touches.size > 1);
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) { pinch = { d: dist2(), c: center(), v: { ...V } }; BD.drawing = null; ptr = null; return; }
    { const btn = domButtonUnder(e.clientX, e.clientY); if (btn) { touches.delete(e.pointerId); btn.click(); return; } }
    cv.setPointerCapture(e.pointerId); e.preventDefault();
    if (pan) { ptr = { mode: "pan", x: px, y: py, vx: V.x, vy: V.y }; return; }
    if (!BD.linked) { say("Связь разорвана — рисовать нельзя"); return; }
    const t = BD.tool;
    if (t === "pen" || t === "marker") { const o = { id: uid16(), k: "path", c: BD.color, w: t === "marker" ? BD.width * 3.5 : BD.width, pts: [[rnd(x), rnd(y)]] }; if (t === "marker") o.op = 0.35; BD.drawing = { o, last: [x, y] }; ptr = { mode: "draw" }; liveStart(); return; }
    if (t === "eraser") { ptr = { mode: "erase" }; erase(x, y); return; }
    if (t === "shape") { const o = { id: uid16(), k: "shape", s: BD.shape, x: rnd(x), y: rnd(y), w: 0, h: 0, c: BD.color, lw: BD.width }; BD.drawing = { o }; ptr = { mode: "shape", x, y }; return; }
    if (t === "text") { textAt(x, y); return; }
    if (t === "laser") { ptr = { mode: "pan", x: px, y: py, vx: V.x, vy: V.y }; return; }
    if (t === "select") { const o = hit(x, y, 6 / V.s); if (o) { if (BD.sel !== o.id) { BD.sel = o.id; invalidate(); } overlayDirty(); const b = bbox(o); const hs = 10 / V.s; if (o.lock) { ptr = null; if (!BD._lockHint) { say((o.k === "img" ? "Картинка" : "Карточка") + " закреплена — нажмите «Открепить», чтобы двигать"); BD._lockHint = 1; } } else if (Math.abs(x - (b[2] + 4)) < hs && Math.abs(y - (b[3] + 4)) < hs) ptr = { mode: "resize", o: strip(o), b, x, y }; else ptr = { mode: "move", o: strip(o), x, y, moved: false }; if (ptr && (o.z || 0) < 0) invalidate(); } else { if (BD.sel) { BD.sel = null; invalidate(); } overlayDirty(); ptr = { mode: "pan", x: px, y: py, vx: V.x, vy: V.y }; } }
  }
  const rnd = (v) => Math.round(v * 10) / 10;
  // кнопка карточки задания под курсором (холст лежит выше карточек, поэтому смотрим «сквозь» него)
  function domButtonUnder(cx, cy) { if (!cv) return null; cv.style.pointerEvents = "none"; const el = document.elementFromPoint(cx, cy); cv.style.pointerEvents = ""; const b = el && el.closest && el.closest(".bd-o button"); return b || null; }
  function onMove(e) {
    if (!cv) return; const r = cv.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top; const [x, y] = toWorld(px, py); lastPt = [x, y];
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && touches.size === 2) { const d = dist2(), c = center(); const s = Math.max(0.15, Math.min(6, pinch.v.s * d / pinch.d)); V.s = s; const r2 = cv.getBoundingClientRect(); const cx = c[0] - r2.left, cy = c[1] - r2.top, c0x = pinch.c[0] - r2.left, c0y = pinch.c[1] - r2.top; V.x = cx - (c0x - pinch.v.x) * (s / pinch.v.s); V.y = cy - (c0y - pinch.v.y) * (s / pinch.v.s); BD.dirty = true; return; }
    if (!ptr) { const ho = BD.tool === "select" && hit(x, y, 6 / V.s); cv.style.cursor = ho ? (ho.lock ? "pointer" : "move") : ""; return; }
    if (ptr.mode === "pan") { V.x = ptr.vx + (px - ptr.x); V.y = ptr.vy + (py - ptr.y); BD.dirty = true; return; }
    if (ptr.mode === "draw" && BD.drawing) { const d = BD.drawing; const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const q of ev) { const [qx, qy] = toWorld(q.clientX - r.left, q.clientY - r.top); if (Math.hypot(qx - d.last[0], qy - d.last[1]) * V.s >= 1.2) { d.o.pts.push([rnd(qx), rnd(qy)]); d.last = [qx, qy]; d.o._p2d = null; if (d.o.pts.length >= 2990) finishDraw(); } } return; }
    if (ptr.mode === "erase") { erase(x, y); return; }
    if (ptr.mode === "shape" && BD.drawing) { const o = BD.drawing.o; let w = x - ptr.x, h = y - ptr.y; if (e.shiftKey || o.s === "square" || o.s === "circle" || o.s === "cube") { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; } o.w = rnd(w); o.h = rnd(h); return; }
    if (ptr.mode === "move") { const o = BD.objs.get(BD.sel); if (!o) return; const dx = x - ptr.x, dy = y - ptr.y; if (Math.hypot(dx, dy) * V.s > 2) ptr.moved = true; moveTo(o, ptr.o, dx, dy); BD.dirty = true; overlayDirty(); return; }
    if (ptr.mode === "resize") { const o = BD.objs.get(BD.sel); if (!o) return; const b = ptr.b; const k = Math.max(0.1, Math.max((x - b[0]) / (b[2] - b[0] || 1), (y - b[1]) / (b[3] - b[1] || 1))); scaleTo(o, ptr.o, b, k); BD.dirty = true; overlayDirty(); }
  }
  function moveTo(o, base, dx, dy) { if (o.k === "path") { o.pts = base.pts.map((p) => [rnd(p[0] + dx), rnd(p[1] + dy)]); o._p2d = null; } else { o.x = rnd(base.x + dx); o.y = rnd(base.y + dy); } o._bbox = null; }
  function scaleTo(o, base, b, k) { const ox = b[0], oy = b[1]; const S = (v, o0) => rnd(o0 + (v - o0) * k);
    if (o.k === "path") { o.pts = base.pts.map((p) => [S(p[0], ox), S(p[1], oy)]); o.w = rnd(Math.max(0.5, Math.min(60, base.w * k))); o._p2d = null; }
    else if (o.k === "shape") { o.x = S(base.x, ox); o.y = S(base.y, oy); o.w = rnd(base.w * k); o.h = rnd(base.h * k); }
    else if (o.k === "img") { o.w = rnd(Math.max(4, base.w * k)); o.h = rnd(Math.max(4, base.h * k)); }
    else if (CARD(o.k)) o.sc = Math.round(Math.max(0.3, Math.min(5, (base.sc || 1) * k)) * 1000) / 1000;
    else if (o.k === "text") o.size = rnd(Math.max(8, Math.min(160, base.size * k)));
    o._bbox = null; }
  function onUp(e) {
    touches.delete(e.pointerId); if (touches.size < 2) pinch = null;
    if (!ptr) return; const m = ptr.mode; ptr = null;
    if (m === "draw") finishDraw();
    else if (m === "shape" && BD.drawing) { const o = BD.drawing.o; BD.drawing = null; if (Math.abs(o.w) < 3 && Math.abs(o.h) < 3) { o.w = 120; o.h = o.s === "line" || o.s === "arrow" ? 0 : 90; } put(o); }
    else if (m === "move" || m === "resize") { const o = BD.objs.get(BD.sel); if (o) put({ ...strip(o), _el: o._el }); }
    BD.dirty = true; paintTools();
  }
  function finishDraw() { const d = BD.drawing; if (!d) return; BD.drawing = null; liveEnd(d.o); if (d.o.pts.length > 1) d.o.pts = simplify(d.o.pts, 0.35 / V.s); put(d.o); }
  function simplify(pts, eps) { if (pts.length < 3) return pts; const out = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const a = out[out.length - 1], b = pts[i], c = pts[i + 1]; if (distSeg(b[0], b[1], a[0], a[1], c[0], c[1]) > eps) out.push(b); } out.push(pts[pts.length - 1]); return out; }
  // v133: ластик стирает только рисунок (линии, фигуры, текст) — картинки и карточки заданий «закреплены»:
  // удаляются только в режиме выделения клавишей Delete или крестиком. Под картинкой ластик находит штрихи поверх неё.
  const ERASABLE = (o) => !CARD(o.k) && o.k !== "img";
  function erase(x, y) { const o = hit(x, y, 8 / V.s, ERASABLE); if (o) { del(o.id); return; } const u = hit(x, y, 8 / V.s); if (u && !erase._warned) { say(u.k === "img" ? "Картинка закреплена — ластик её не стирает. Удалить: выделение (V) → Delete" : "Карточка удаляется в режиме выделения клавишей Delete или крестиком"); erase._warned = true; } }
  const touches = new Map(); let pinch = null, spaceDown = false, lastPt = null;
  const dist2 = () => { const a = [...touches.values()]; return Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1; };
  const center = () => { const a = [...touches.values()]; return [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]; };
  function onWheel(e) { if (!cv) return; e.preventDefault(); const r = cv.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top;
    if (e.ctrlKey || e.metaKey) { const k = Math.exp(-e.deltaY * 0.0015); zoomAt(px, py, k); } else { V.x -= e.deltaX; V.y -= e.deltaY; } BD.dirty = true; }
  function zoomAt(px, py, k) { const s = Math.max(0.15, Math.min(6, V.s * k)); const f = s / V.s; V.x = px - (px - V.x) * f; V.y = py - (py - V.y) * f; V.s = s; BD.dirty = true; paintZoom(); }
  window.bdZoom = (k) => { if (!wrap) return; zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, k); };
  window.bdHome = () => { V.x = 40; V.y = 40; V.s = 1; BD.dirty = true; paintZoom(); };
  function paintZoom() { const el = document.getElementById("bdZoom"); if (el) el.textContent = Math.round(V.s * 100) + "%"; }

  // ---------- «живой штрих» (v54): пока штрих ведётся, его точки уходят собеседнику каждые 80 мс и рисуются как временная линия ----------
  const LIVE = new Map(); // by → {o, at}
  let liveSent = 0, liveT = 0;
  function liveTick() { liveT = 0; const d = BD.drawing; if (!d || !d.o || d.o.k !== "path" || !BD.sheet || !BD.linked || !BD.online.some((u) => u !== BD.me)) return; const pts = d.o.pts; if (pts.length > liveSent) { const add = pts.slice(liveSent, liveSent + 400); const first = liveSent === 0; liveSent += add.length; api("POST", `/api/board/sheet/${BD.sheet.id}/ptr`, { live: { id: d.o.id, add, ...(first ? { c: d.o.c, w: d.o.w, op: d.o.op } : {}) } }).catch(() => {}); } if (BD.drawing === d) liveT = setTimeout(liveTick, 80); }
  function liveStart() { liveSent = 0; clearTimeout(liveT); liveT = setTimeout(liveTick, 60); }
  function liveEnd(o) { clearTimeout(liveT); liveT = 0; if (liveSent > 0 && BD.sheet) { const add = o.pts.slice(liveSent); liveSent = 0; api("POST", `/api/board/sheet/${BD.sheet.id}/ptr`, { live: { id: o.id, add, end: true } }).catch(() => {}); } }
  function liveIn(m) { let L = LIVE.get(m.by); if (!L || L.o.id !== m.id) { if (m.end && !L) return; L = { o: { id: m.id, k: "path", c: m.c || "#1d1a33", w: m.w || 3, op: m.op, pts: [] }, at: 0 }; LIVE.set(m.by, L); } if (m.c) L.o.c = m.c; if (m.w) L.o.w = m.w; for (const p of m.add || []) { if (L.o.pts.length >= 3000) break; L.o.pts.push(p); } L.o._p2d = null; L.at = Date.now(); if (m.end) L.end = Date.now(); BD.dirty = true; }
  // живая линия исчезает, когда пришёл настоящий объект с тем же id, или через 4 с тишины
  function liveSweep() { const t = Date.now(); for (const [by, L] of LIVE) if (BD.objs.has(L.o.id) || (L.end && t - L.end > 1500) || t - L.at > 4000) { LIVE.delete(by); BD.dirty = true; } }
  setInterval(liveSweep, 300);

  // ---------- указка (v49): пока выбран инструмент «Указка», положение курсора видит собеседник ----------
  let ptrT = 0; const PTRS = new Map(); // by → {el, hide}
  const PCOL = ["#e0493f", "#2f6bea", "#27a36d", "#f0a020", "#8e44ad", "#d6336c", "#0b8a9a"];
  function whoName(id) { const g = BD.ov && BD.ov.group; if (g) { const m = g.members.find((x) => x.id === id); return m ? m.name : "Участник"; } return partnerName(); }
  const whoCol = (id) => { const g = BD.ov && BD.ov.group; const i = g ? g.members.findIndex((x) => x.id === id) : 0; return PCOL[Math.max(0, i) % PCOL.length]; };
  // v99: обычный курсор (k:"c") виден участникам всегда, при любом инструменте; указка — яркая точка
  function sendPtr(x, y, off, k) { if (!BD.sheet || !BD.linked || !BD.online.some((u) => u !== BD.me)) return; const t = Date.now(); if (!off && t - ptrT < (k ? 110 : 70)) return; ptrT = t; api("POST", `/api/board/sheet/${BD.sheet.id}/ptr`, off ? { off: true } : k ? { x: rnd(x), y: rnd(y), k } : { x: rnd(x), y: rnd(y) }).catch(() => {}); }
  const CUR_SVG = `<svg viewBox="0 0 16 20" width="16" height="20" aria-hidden="true"><path d="M1 1 L1 16 L5 12.2 L7.6 18.4 L10.2 17.3 L7.6 11.2 L13 11.2 Z" fill="var(--pc,#5a46de)" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
  function showPtr(m) { if (!ov) return; let P = PTRS.get(m.by);
    if (!P || !P.el.isConnected) { const el = document.createElement("div"); el.className = "bd-ptr"; el.style.setProperty("--pc", whoCol(m.by)); el.innerHTML = `<i></i>${CUR_SVG}<span>${E(whoName(m.by))}</span>`; (edl || ov).appendChild(el); P = { el, hide: 0 }; PTRS.set(m.by, P); }
    clearTimeout(P.hide); if (m.off) { P.el.classList.remove("on"); return; } P.el.classList.toggle("cur", m.k === "c"); P.el.style.left = m.x + "px"; P.el.style.top = m.y + "px"; P.el.classList.add("on"); P.hide = setTimeout(() => P.el.classList.remove("on"), m.k === "c" ? 8000 : 2500); }

  // ---------- текст ----------
  function textAt(x, y, existing) {
    const ta = document.createElement("textarea"); ta.className = "bd-ta"; ta.placeholder = "Текст или формула: $x^2$…"; ta.maxLength = 2000; ta.rows = 1;
    const o = existing || { id: uid16(), k: "text", x: rnd(x), y: rnd(y), text: "", c: BD.color, size: 22 };
    ta.value = o.text; ta.style.left = o.x + "px"; ta.style.top = o.y + "px"; ta.style.fontSize = o.size + "px"; ta.style.color = inkFor(o.c);
    if (existing && existing._el) existing._el.style.visibility = "hidden";
    (edl || ov).appendChild(ta); setTimeout(() => ta.focus(), 0);
    // v111: ширину поля берём от карточки (o.w), иначе у многострочного текста scrollWidth схлопывается в узкую вертикальную колонку
    const grow = () => { ta.style.width = (o.w ? o.w : Math.max(120, Math.min(900, ta.scrollWidth + 8))) + "px"; ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 4 + "px"; }; grow(); ta.oninput = grow;
    let done = false; const finish = () => { if (done) return; done = true; const t = ta.value.trim(); if (ta.isConnected) ta.remove(); if (existing && existing._el) existing._el.style.visibility = ""; if (!t) { if (existing) del(existing.id); return; } if (existing && t === existing.text) return; put({ ...strip(o), text: t.slice(0, 2000) }); };
    ta.onblur = finish; ta.onkeydown = (ev) => { if (ev.key === "Escape") { if (!existing) ta.value = ""; finish(); } if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) finish(); ev.stopPropagation(); };
  }
  function onDbl(e) { if (!cv) return; const r = cv.getBoundingClientRect(); const [x, y] = toWorld(e.clientX - r.left, e.clientY - r.top); const o = hit(x, y, 4 / V.s); if (o && o.k === "text" && BD.linked) { BD.tool = "select"; textAt(x, y, o); } }

  // ---------- клавиатура ----------
  addEventListener("keydown", (e) => {
    if (typeof tab === "undefined" || tab !== "board" || !BD.sheet) return; const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.code === "Space") { spaceDown = true; if (cv) cv.style.cursor = "grab"; e.preventDefault(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) bdRedo(); else bdUndo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); bdRedo(); }
    else if ((e.key === "Delete" || e.key === "Backspace") && BD.sel) { e.preventDefault(); del(BD.sel); }
    else if (e.key === "Escape") { BD.sel = null; BD.panel = ""; BD.backPanel = ""; invalidate(); overlayDirty(); paintTools(); rr(); }
    else if (!e.ctrlKey && !e.metaKey && !e.altKey) { const k = { p: "pen", m: "marker", e: "eraser", v: "select", t: "text", h: "hand", s: "shape", l: "laser" }[e.key.toLowerCase()]; if (k) { bdTool(k); } }
  });
  addEventListener("keyup", (e) => { if (e.code === "Space") { spaceDown = false; if (cv) cv.style.cursor = ""; } });

  // ---------- действия панели ----------
  window.bdTool = (t) => { if (BD.tool === "laser" && t !== "laser") sendPtr(0, 0, true); BD.tool = t; if (BD.sel) { BD.sel = null; invalidate(); } overlayDirty(); paintTools(); const pp = BD.panel; if (t === "shape") { if (BD.panel === "bank") BD.backPanel = "bank"; BD.panel = BD.panel === "shapes" ? (BD.backPanel || "") : "shapes"; if (BD.panel !== "shapes") BD.backPanel = ""; } else if (BD.panel === "shapes" || BD.panel === "colors") { BD.panel = BD.backPanel || ""; BD.backPanel = ""; } if (BD.panel !== pp) paintPanel(); if (cv) cv.style.cursor = t === "hand" ? "grab" : t === "text" ? "text" : t === "eraser" ? "cell" : t === "laser" ? "none" : ""; drawMode(); };
  // в режимах рисования карточки заданий и текст пропускают курсор насквозь — можно черкать прямо по чертежу
  function drawMode() { if (wrap) wrap.classList.toggle("draw", ["pen", "marker", "shape", "hand", "laser"].includes(BD.tool)); }
  window.bdShape = (s) => { BD.shape = s; BD.tool = "shape"; BD.panel = BD.backPanel || ""; BD.backPanel = ""; paintTools(); paintPanel(); };
  window.bdColor = (c) => { BD.color = c; if (BD.sel) { const o = BD.objs.get(BD.sel); if (o && o.c) put({ ...strip(o), c, _el: o._el }); } paintTools(); };
  window.bdWidth = (w) => { BD.width = w; if (BD.sel) { const o = BD.objs.get(BD.sel); if (o && o.k === "path") put({ ...strip(o), w, _el: o._el }); if (o && o.k === "shape") put({ ...strip(o), lw: w, _el: o._el }); } paintTools(); };
  window.bdPanel = (p) => { const pWas = BD.panel; BD.backPanel = ""; BD.panel = BD.panel === p ? "" : p; if (p === "bank" && BD.panel === "bank" && !BD.bank.list && BD.bank.n) bankLoad(); paintPanel(); paintTools(); if (p === "chat") { paintChatBtn(); if (BD.panel === "chat") bcOpen(); } else if (pWas === "chat") paintChatBtn(); };
  window.bdDelSel = () => { if (BD.sel) del(BD.sel); };
  window.bdLock = (id) => { const o = BD.objs.get(id); if (!o || !BD.linked) return; const c = { ...strip(o), _el: o._el }; if (o.lock) delete c.lock; else c.lock = true; put(c); const w = o.k === "img" ? "Картинка" : "Карточка"; say(o.lock ? w + " откреплена" : w + " закреплена: не двигается, не меняет размер и не удаляется"); BD.dirty = true; paintTools(); };
  // v133: картинка «на задний план» — под всеми штрихами и фигурами (z меньше, чем у всех объектов листа)
  window.bdToBack = (id) => { const o = BD.objs.get(id); if (!o || !BD.linked || o.k !== "img") return; let z = 0; for (const x of BD.objs.values()) if (x.id !== id) z = Math.min(z, x.z || 0); put({ ...strip(o), z: z - 1, _el: o._el }); say("Картинка — на заднем плане: рисунок поверх неё виден"); };
  window.bdBg = async (bg) => { if (!BD.sheet) return; try { const r = await api("POST", "/api/board/sheet/" + BD.sheet.id, { bg }); BD.sheet = r.sheet; invalidate(); overlayDirty(); paintTop(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdRename = async () => { if (!BD.sheet) return; const t = prompt("Название листа:", BD.sheet.title); if (t === null || !t.trim()) return; try { const r = await api("POST", "/api/board/sheet/" + BD.sheet.id, { title: t.trim().slice(0, 80) }); BD.sheet = r.sheet; const i = BD.ov.sheets.findIndex((s) => s.id === r.sheet.id); if (i >= 0) BD.ov.sheets[i] = r.sheet; paintTop(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdClear = async () => { if (!BD.sheet) return; if (!armOk("bdclear", () => { paintTop(); setTimeout(() => { if (armed === "bdclear") { armed = null; paintTop(); } }, 4000); })) return; try { await api("POST", `/api/board/sheet/${BD.sheet.id}/clear`); for (const o of BD.objs.values()) if (o._el) o._el.remove(); BD.objs.clear(); listDirty(); BD.sel = null; BD.undo = []; BD.redo = []; invalidate(); overlayDirty(); paintTop(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdNewSheet = async () => { if (!BD.with) return; const t = prompt("Название листа (например, дата или тема):", new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long" })); if (t === null) return; try { const r = await api("POST", ovUrl(), { title: t }); BD.ov.sheets.unshift(r.sheet); openSheet(r.sheet.id); } catch (e) { say("⚠️ " + e.message); } };
  window.bdOpenSheet = (id) => openSheet(id);
  window.bdDelSheet = async (id) => { if (!armOk("bds" + id, () => { rr();  })) return; try { await api("DELETE", "/api/board/sheet/" + id); BD.ov.sheets = BD.ov.sheets.filter((s) => s.id !== id); rr(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdSheets = () => { closeStream(); BD.sheet = null; BD.objs.clear(); BD.sel = null; BD.panel = ""; if (BD.with) loadOverview(); rr(); };
  window.bdBack = () => { closeStream(); BD.sheet = null; BD.with = ""; BD.kind = "pair"; BD.ov = null; BD.objs.clear(); BD.soc.inv = null; socLoad(); rr(); };
  window.bdWith = (id) => { BD.with = id; BD.kind = "pair"; BD.sheet = null; BD.ov = null; if (typeof navGo === "function" && (typeof tab === "undefined" || tab !== "board")) navGo("board"); loadOverview(); };
  // v49: экспорт всего листа (не только видимой части): объекты холста, текст и карточки заданий с чертежами
  window.bdExport = async () => {
    if (!cv || !BD.sheet) return; const L = objList(); if (!L.length) { say("Лист пустой"); return; }
    try {
      let x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12; for (const o of L) { const b = bbox(o); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
      const pad = 40; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad; const W = x1 - x0, H = y1 - y0; const k = Math.min(2, 8000 / W, 8000 / H, 1); const dark = BD.sheet.bg === "dark";
      const c = document.createElement("canvas"); c.width = Math.ceil(W * k); c.height = Math.ceil(H * k); const g = c.getContext("2d");
      g.fillStyle = dark ? "#1f2a3a" : "#fff"; g.fillRect(0, 0, c.width, c.height);
      if (BD.sheet.bg !== "plain") { g.strokeStyle = dark ? "#33415a" : "#e4e2f3"; g.lineWidth = 1; g.beginPath(); const st = GRID * k; const gx = ((-x0 * k) % st + st) % st, gy = ((-y0 * k) % st + st) % st; if (BD.sheet.bg !== "lines") for (let x = gx; x < c.width; x += st) { g.moveTo(x, 0); g.lineTo(x, c.height); } for (let y = gy; y < c.height; y += st) { g.moveTo(0, y); g.lineTo(c.width, y); } g.stroke(); }
      g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      const waits = [];
      for (const o of L) {
        if (o.k === "text") { g.fillStyle = inkFor(o.c); g.font = `${o.size}px "Golos Text", system-ui, sans-serif`; g.textBaseline = "top"; wrapText(g, plainMath(o.text), o.x + 4, o.y + 2, o.w || (o._el ? o._el.offsetWidth : 900), o.size * 1.3); continue; }
        if (o.k === "task") { const sc = o.sc || 1; const h = (o._el ? o._el.offsetHeight : 160) * sc; g.fillStyle = dark ? "#191b45" : "#fff"; g.strokeStyle = dark ? "#2c2f66" : "#d9d6ee"; g.lineWidth = 1; rrect(g, o.x, o.y, o.w * sc, h, 12 * sc); g.fill(); g.stroke();
          g.fillStyle = "#5a46de"; g.font = `bold ${12 * sc}px system-ui, sans-serif`; g.textBaseline = "top"; g.fillText(`${XR(o.exam)} · № ${o.block ? "1–5" : o.n}`, o.x + 12 * sc, o.y + 10 * sc);
          g.fillStyle = dark ? "#eeeeff" : "#1c1e3f"; g.font = `${15 * sc}px "Golos Text", system-ui, sans-serif`; const ty = wrapText(g, plainMath(o.block ? [o.block.context || "", ...(o.block.tasks || []).map((q) => `${q.n}. ${q.text}`)].filter(Boolean).join("\n") : o.text), o.x + 12 * sc, o.y + 30 * sc, (o.w - 24) * sc, 22 * sc);
          const svgEl = o._el && o._el.querySelector(".bd-tf svg"); if (svgEl) { const svg = exportSVG(svgEl, dark); const im = new Image(); const url = URL.createObjectURL(new Blob([svg.xml], { type: "image/svg+xml;charset=utf-8" })); waits.push(new Promise((res) => { im.onload = () => { try { const iw = Math.min(o.w - 24, svg.w) * sc, ih = iw * svg.h / svg.w; g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); g.drawImage(im, o.x + 12 * sc, ty + 8 * sc, iw, ih); } catch (e) {} URL.revokeObjectURL(url); res(); }; im.onerror = () => res(); im.src = url; })); }
          continue; }
        if (o.k === "mat") { const sc = o.sc || 1; const h = (o._el ? o._el.offsetHeight : 160) * sc; g.fillStyle = dark ? "#16261f" : "#fff"; g.strokeStyle = dark ? "#2a4a3a" : "#c9e6d6"; g.lineWidth = 1; rrect(g, o.x, o.y, o.w * sc, h, 12 * sc); g.fill(); g.stroke();
          g.fillStyle = dark ? "#4fc28a" : "#1f8a5b"; g.fillRect(o.x, o.y + 12 * sc, 4, h - 24 * sc); g.font = `bold ${12 * sc}px system-ui, sans-serif`; g.textBaseline = "top"; g.fillText(`${o.g} кл. · ${o.lt || ""}`, o.x + 14 * sc, o.y + 12 * sc);
          g.font = `bold ${11.5 * sc}px system-ui, sans-serif`; g.fillText((PART[o.part] || "").replace(/^\S+\s/, "").toUpperCase(), o.x + 14 * sc, o.y + 32 * sc);
          // текст — из данных урока (формулы в виде $…$ превращаются в обычную запись), место и ширина каждого блока — как на доске
          const el = o._el, cr = el && el.getBoundingClientRect(), at = (e) => { const r = e.getBoundingClientRect(); return [o.x + (r.left - cr.left) / V.s, o.y + (r.top - cr.top) / V.s, r.width / V.s]; };
          const les = matLessonO(o), ink = dark ? "#e0ffee" : "#1c1e3f", ink2 = dark ? "#a9cdb9" : "#3b5a4a", fs = 15 * sc;
          const block = (e, text, color, size) => { if (!e) return; const [bx, by, bw] = at(e); g.fillStyle = color; g.font = `${size}px "Golos Text", system-ui, sans-serif`; g.textBaseline = "top"; wrapText(g, plainMath(text), bx, by + 2 * sc, bw, size * 1.45); };
          if (el && les) {
            if (o.part === "th") block(el.querySelector(".bd-mth"), les.th, ink, fs);
            else if (o.part === "ex") [...el.querySelectorAll(".bd-mex")].forEach((e, i) => { const x = (les.ex || [])[i]; if (!x) return; block(e.children[0], x[0], ink, fs); block(e.children[1], x[1], ink2, 14 * sc); });
            else [...el.querySelectorAll(".bd-mt > li")].forEach((li, i) => { const q = (o.qs || [])[i]; if (q == null) return; const d = li.children[0]; const [bx, by] = at(d); g.fillStyle = dark ? "#4fc28a" : "#1f8a5b"; g.font = `bold ${fs}px system-ui, sans-serif`; g.textBaseline = "top"; g.fillText((o.nums ? o.nums[i] : i + 1) + ".", bx - 24 * sc, by + 2 * sc); block(d, q, ink, fs); });
            for (const sv of el.querySelectorAll(".mt-fg svg")) { const [fx, fy, fw] = at(sv); const svx = exportSVG(sv, dark); const im = new Image(); const url = URL.createObjectURL(new Blob([svx.xml], { type: "image/svg+xml;charset=utf-8" }));
              waits.push(new Promise((res) => { im.onload = () => { try { g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); g.drawImage(im, fx, fy, fw, fw * svx.h / svx.w); } catch (e) {} URL.revokeObjectURL(url); res(); }; im.onerror = () => res(); im.src = url; })); }
          }
          continue; }
        if (o.k === "ref") { const sc = o.sc || 1; const h = (o._el ? o._el.offsetHeight : 160) * sc; g.fillStyle = dark ? "#191b33" : "#fff"; g.strokeStyle = dark ? "#2a3a5a" : "#c8ddf0"; g.lineWidth = 1; rrect(g, o.x, o.y, o.w * sc, h, 12 * sc); g.fill(); g.stroke();
          g.fillStyle = dark ? "#5a9aef" : "#2f7abf"; g.lineWidth = 4; g.fillRect(o.x, o.y + 12 * sc, 4, h - 24 * sc);
          g.font = `bold ${12 * sc}px system-ui, sans-serif`; g.textBaseline = "top"; g.fillText(`📚 ${o.secIc || ""} ${o.secT || "Справочник"}`, o.x + 12 * sc, o.y + 10 * sc);
          g.fillStyle = dark ? "#e0e4ff" : "#1c1e3f"; g.font = `${14 * sc}px "Golos Text", system-ui, sans-serif`; wrapText(g, o.itemH || "", o.x + 12 * sc, o.y + 28 * sc, (o.w - 24) * sc, 20 * sc);
          continue; }
        if (o.k === "img") { const im = image(o.file); if (!(im.complete && im.naturalWidth)) waits.push(new Promise((res) => { im.addEventListener("load", res, { once: true }); im.addEventListener("error", res, { once: true }); })); }
      }
      await Promise.all(waits);
      g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); for (const o of L) if (o.k !== "text" && o.k !== "task") drawObj(g, o);
      const blob = await new Promise((res) => c.toBlob(res, "image/png")); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "Доска — " + (BD.sheet.title || "лист").replace(/[\\/:*?"<>|]/g, "-") + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); say("Лист сохранён в PNG");
    } catch (e) { say("⚠️ Не удалось сохранить: " + e.message); }
  };
  // SVG чертежа для экспорта: явные размеры из viewBox и стили .efig внутри (внешний CSS в картинку не попадает)
  function exportSVG(el, dark) {
    const r = el.getBoundingClientRect(); const vb = (el.getAttribute("viewBox") || "0 0 300 200").split(/\s+/).map(Number); const W = Math.round(r.width / V.s) || Math.round(vb[2]) || 300, H = Math.round(r.height / V.s) || Math.round(vb[3]) || 200;
    const c = el.cloneNode(true); c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.setAttribute("width", W); c.setAttribute("height", H); c.removeAttribute("class");
    const tx = dark ? "#eeeeff" : "#1c1e3f", mut = dark ? "#9b98b8" : "#6b6a85", ac = "#5a46de", ac2 = "#2f6bea";
    const css = `<style>svg{color:${tx}}line,polygon,polyline,circle,path,ellipse{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}.main{stroke-width:1.8}.thin{stroke-width:1.1}.dash{stroke-dasharray:5 4;stroke-width:1.2;opacity:.7}.grid{stroke:${mut};stroke-width:.8;stroke-dasharray:2 3;opacity:.55}.ax{stroke-width:1.3}.arw{fill:currentColor;stroke:none}.h,.hs{stroke:${ac};stroke-width:2.2}.h2,.h2l{stroke:${ac2};stroke-width:2}.hw{stroke-width:3}.arc.h{stroke-width:1.6}.arc.h2{stroke-width:1.4}.mutd{stroke:${mut};opacity:.7}.soft{stroke:${ac2};stroke-width:1.4;opacity:.75}.soft2{stroke:${mut};opacity:.35}.fill{fill:${ac};fill-opacity:.13;stroke:none}.fill2{fill:${ac2};fill-opacity:.18;stroke:none}.nf{fill:none}.dot{fill:currentColor;stroke:none}.dot.h{fill:${ac}}text{fill:currentColor;stroke:none;font:14px "Times New Roman",Times,serif}</style>`;
    const st = document.createElementNS("http://www.w3.org/2000/svg", "style"); st.textContent = css.slice(7, -8); c.insertBefore(st, c.firstChild);
    return { xml: new XMLSerializer().serializeToString(c), w: W, h: H };
  }
  // формулы из $…$ в читаемый текст для картинки (без KaTeX)
  function plainMath(t) { return String(t || "").replace(/\$\$?([^$]*)\$\$?/g, (m, f) => f.replace(/\^\\circ/g, "°").replace(/\\cdot/g, "·").replace(/\\times/g, "×").replace(/\\(?:d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)").replace(/\\sqrt\{([^{}]*)\}/g, "√($1)").replace(/\\sqrt\s*(\w)/g, "√$1").replace(/\\(?:left|right|,|;|!|displaystyle)/g, "").replace(/\\(sin|cos|tg|ctg|tan|cot|ln|log|lg|arcsin|arccos|arctg)/g, "$1").replace(/\\(alpha|beta|gamma|pi|varphi|phi)/g, (q, n) => ({ alpha: "α", beta: "β", gamma: "γ", pi: "π", varphi: "φ", phi: "φ" }[n])).replace(/\\(le|leq)/g, "≤").replace(/\\(ge|geq)/g, "≥").replace(/\\ne/g, "≠").replace(/\\infty/g, "∞").replace(/\\pm/g, "±").replace(/[{}]/g, "").replace(/\s+/g, " ").trim()); }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrapText(g, text, x, y, maxW, lh) { for (const para of String(text).split("\n")) { let line = ""; for (const w of para.split(" ")) { const t = line ? line + " " + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t; } g.fillText(line, x, y); y += lh; } return y; }
  window.bdImage = () => { const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif"; inp.onchange = async () => { let f = inp.files[0]; if (!f || !BD.sheet) return; f = await shrinkImg(f); if (f.size > 4 * 1024 * 1024) { say("⚠️ Картинка больше 4 МБ"); return; }
      try { const r = await fetch(`/api/board/sheet/${BD.sheet.id}/img`, { method: "POST", credentials: "same-origin", headers: { "content-type": f.type, "x-requested-with": "tutor" }, body: f }); const j = await r.json(); if (!r.ok) throw new Error(j.message || "Ошибка");
        const im = new Image(); im.onload = () => { const k = Math.min(1, 600 / im.naturalWidth, 500 / im.naturalHeight), w = rnd(im.naturalWidth * k), h = rnd(im.naturalHeight * k), nid = uid16(), [x, y] = nearSpot(w, h, nid); put({ id: nid, k: "img", file: j.file, x, y, w, h }); }; /* v148.5: на свободное место */ im.src = URL.createObjectURL(f); BD.imgs.set(j.file, im); }
      catch (e) { say("⚠️ " + e.message); } }; inp.click(); };
  // v92: снимок экрана с Retina бывает 5–10 МБ — уменьшаем до 2400 px по большей стороне и при необходимости в JPEG
  function shrinkImg(f) { return new Promise((ok) => { if (f.size < 1.5 * 1024 * 1024 || f.type === "image/gif") return ok(f); const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { const k = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob((b) => { if (b && b.size <= 3.5 * 1024 * 1024) return ok(b); c.toBlob((j) => ok(j || f), "image/jpeg", 0.88); }, "image/png"); }; im.onerror = () => ok(f); im.src = u; }); }
  const insideView = (p) => { if (!wrap) return false; const a = toWorld(0, 0), b = toWorld(wrap.clientWidth, wrap.clientHeight); return p[0] > a[0] && p[0] < b[0] && p[1] > a[1] && p[1] < b[1]; };
  // v92: Ctrl+V / ⌘V — вставка снимка экрана или картинки из буфера; простой текст из буфера становится текстом на доске
  addEventListener("paste", (e) => {
    if (typeof tab === "undefined" || tab !== "board" || !BD.sheet) return; const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    const items = [...((e.clipboardData && e.clipboardData.items) || [])]; const img = items.find((i) => i.kind === "file" && /^image\//.test(i.type));
    if (img) { e.preventDefault(); const f = img.getAsFile(); if (f) { say("Вставляю картинку…"); bdImageFile(f, null); } return; }
    const txt = e.clipboardData && e.clipboardData.getData("text/plain"); if (txt && txt.trim() && BD.linked) { e.preventDefault(); const at = lastPt && insideView(lastPt) ? lastPt : viewCenter(); put({ id: uid16(), k: "text", x: rnd(at[0]), y: rnd(at[1]), text: txt.trim().slice(0, 2000), c: BD.color, size: 22 }); }
  });
  const viewCenter = () => (wrap ? toWorld(wrap.clientWidth / 2, wrap.clientHeight / 2) : [100, 100]);
  // перетаскивание картинок в окно
  function onDrop(e) { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f || !/^image\//.test(f.type)) return; const inp = { files: [f] }; void inp; bdImageFile(f, e); }
  async function bdImageFile(f, e) { if (!BD.sheet) return; if (!BD.linked) { say("Связь разорвана — добавлять нельзя"); return; } f = await shrinkImg(f); if (f.size > 4 * 1024 * 1024) { say("⚠️ Картинка больше 4 МБ"); return; } try { const r = await fetch(`/api/board/sheet/${BD.sheet.id}/img`, { method: "POST", credentials: "same-origin", headers: { "content-type": f.type, "x-requested-with": "tutor" }, body: f }); const j = await r.json(); if (!r.ok) throw new Error(j.message || "Ошибка"); const im = new Image(); im.onload = () => { const k = Math.min(1, 600 / im.naturalWidth, 500 / im.naturalHeight); const rc = cv.getBoundingClientRect(); const c = e && e.clientX != null ? toWorld(e.clientX - rc.left, e.clientY - rc.top) : null, at = c || (lastPt && insideView(lastPt) ? nearSpot(rnd(im.naturalWidth * k), rnd(im.naturalHeight * k), "__img__", lastPt[0], lastPt[1]) : nearSpot(rnd(im.naturalWidth * k), rnd(im.naturalHeight * k), "__img__")); const [x, y] = at; /* v148.5: вставка из буфера — на свободное место рядом с курсором; перетаскивание — туда, куда бросили */ put({ id: uid16(), k: "img", file: j.file, x: rnd(x), y: rnd(y), w: rnd(im.naturalWidth * k), h: rnd(im.naturalHeight * k) }); }; im.src = URL.createObjectURL(f); BD.imgs.set(j.file, im); } catch (er) { say("⚠️ " + er.message); } }

  // ---------- задания банка ----------
  async function bankLoad() {
    const b = BD.bank; if (!b.n) return; const ticket = (b.ticket = (b.ticket || 0) + 1); b.loading = true; paintBankList();
    try { const qs = new URLSearchParams({ exam: b.exam, n: b.n, page: b.page, per: 20, q: b.q, ty: b.ty }); const r = await api("GET", "/api/bank/list?" + qs); if (ticket !== b.ticket) return; b.list = r; b.err = ""; b.listKey = bkKey(); } catch (e) { if (ticket !== b.ticket) return; b.err = e.message; b.list = { items: [] }; }
    b.loading = false; paintBankList();
  }
  window.bdBankExam = (e) => { BD.bank.exam = e; BD.bank.n = 0; BD.bank.ty = ""; BD.bank.types = null; BD.bank.list = null; paintPanel(); };
  window.bdBankN = (n, ty) => { BD.bank.from = null; BD.bank.n = +n; BD.bank.page = 1; BD.bank.q = ""; BD.bank.ty = ty != null ? String(ty) : ""; BD.bank.types = null; BD.bank.typing = null; BD.bank.list = null; paintPanel(); if (n) { bankLoad(); typesLoad(); } };
  // v92: аналоги — задания того же типа (тип = прототип ФИПИ / наш тип); выбор типа в мини-банке доски
  async function typesLoad() { const b = BD.bank, key = b.exam + b.n; try { const r = await api("GET", `/api/bank/types?exam=${b.exam}&n=${b.n}`); if (b.exam + b.n !== key) return; b.types = r.types || []; paintPanel(); } catch (e) {} }
  window.bdBankTy = (ty) => { BD.bank.from = null; BD.bank.ty = String(ty); BD.bank.page = 1; BD.bank.q = ""; BD.bank.typing = null; paintPanel(); bankLoad(); const el = document.getElementById("bdBkList"); if (el) el.scrollTop = 0; };
  // «Аналоги» с карточки на холсте: открываем мини-банк на том же номере и типе
  window.bdAnalogs = async (bid) => { try { const t = await api("GET", "/api/board/task/" + bid); BD.bank.exam = t.exam; BD.panel = "bank"; paintTools(); bdBankN(t.n, t.ty ?? 0); BD.bank.from = t.id; paintPanel(); } catch (e) { say("⚠️ " + e.message); } };
  let qT; window.bdBankQ = (v) => { BD.bank.typing = v; clearTimeout(qT); qT = setTimeout(() => { BD.bank.typing = null; if (BD.bank.q === v.trim()) return; BD.bank.q = v.trim(); BD.bank.page = 1; bankLoad(); }, 450); };
  window.bdBankPage = (p) => { BD.bank.page = p; bankLoad(); };
  window.bdAddTask = (id) => { if (!BD.sheet || !BD.linked) { say("Откройте лист доски"); return; }
    const A = visArea(); let w = Math.min(520, Math.max(300, (A[2] - A[0]) * 0.55)); if (/^O01-/i.test(id)) w = Math.max(w, 640);
    // v150: карточка встаёт на ближайшее к центру экрана свободное место; после отрисовки (точная высота) settle при необходимости сдвинет её рядом
    const oid = uid16(), [x, y] = nearSpot(rnd(w), 300, oid);
    put({ id: oid, k: "task", bank: id, x, y, w: rnd(w), n: 0, exam: exOf(id), text: "…" }); BD.sel = oid; settle(oid); say("Задание добавлено на доску"); if (BD.panel === "bank") setTimeout(paintBankList, 50); if (innerWidth < 760) { BD.panel = ""; paintPanel(); } };
  window.bdSolution = async (bid) => { try { const t = await api("GET", "/api/board/task/" + bid); const el = document.getElementById("bdPop"); if (!el) return; el.innerHTML = `<div class="bd-popc"><div class="bd-th"><b>Ответ и решение · ${E(bid)}</b><button type="button" onclick="document.getElementById('bdPop').innerHTML=''">×</button></div>${t.block ? (t.block.tasks || []).map((q) => `<div class="bd-tt" style="margin-top:8px"><b>№${q.n}. Ответ:</b> ${E(q.answer || "—")}</div><div class="bd-tt" style="white-space:pre-wrap">${E(q.solution || "")}</div>`).join("") : `<div class="bd-tt"><b>Ответ:</b> ${E(t.answer || "—")}</div><div class="bd-tt" style="white-space:pre-wrap;margin-top:8px">${E(t.solution || "")}</div>`}<div class="row" style="margin-top:10px"><button class="pri" onclick="bdSolToBoard('${E(bid)}')">Отправить на доску</button><button onclick="document.getElementById('bdPop').innerHTML=''">Закрыть</button></div></div>`; el._t = t; try { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch (e) {} } catch (e) { say("⚠️ " + e.message); } };
  window.bdSolToBoard = (bid) => { const el = document.getElementById("bdPop"); const t = el && el._t; if (!t) return; const o = [...BD.objs.values()].find((x) => x.k === "task" && x.bank === bid); const nid = uid16(), w = o ? o.w : 480, ob = o ? bbox(o) : null; const body = (t.block ? (t.block.tasks || []).map((q) => `№${q.n}. Ответ: ${q.answer || "—"}\n${q.solution || ""}`).join("\n\n") : `Ответ: ${t.answer || "—"}\n${t.solution || ""}`), hEst = 60 + Math.ceil(body.length / Math.max(20, w / 9)) * 26; // v148.5: под карточкой, но на свободном месте
    const [x, y] = ob ? nearSpot(w, hEst, nid, (ob[0] + ob[2]) / 2, ob[3] + 30 + hEst / 2) : nearSpot(w, hEst, nid); put({ id: nid, k: "text", x, y, text: (t.block ? (t.block.tasks || []).map((q) => `№${q.n}. Ответ: ${q.answer || "—"}\n${q.solution || ""}`).join("\n\n") : `Ответ: ${t.answer || "—"}\n${t.solution || ""}`).slice(0, 4000), c: "#14855a", size: 18, w, card: true }); settle(nid); el.innerHTML = ""; };

  // ---------- v133: листы — переход ‹ › в шапке; новый лист сразу виден всем участникам доски ----------
  function sheetNav(d) {
    const L = (BD.ov && BD.ov.sheets) || [], i = BD.sheet ? L.findIndex((s) => s.id === BD.sheet.id) : -1;
    if (L.length < 2 || i < 0) return "";
    const j = i + d, ok = j >= 0 && j < L.length, nm = d < 0 ? "Предыдущий лист" : "Следующий лист";
    return `<button type="button" class="bd-shn" ${ok ? `onclick="bdSheetGo(${d})"` : "disabled"} title="${nm}${ok ? ": " + E(L[j].title) : ""}" aria-label="${nm}">${d < 0 ? "‹" : "›"}</button>`;
  }
  // v133: вписать содержимое листа по ширине экрана (лист варианта на телефоне — карточка целиком, а не её угол)
  function fitSheet() {
    const L = objList(); if (!L.length) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9;
    for (const o of L) { const b = CARD(o.k) ? [o.x, o.y, o.x + o.w * (o.sc || 1)] : bbox(o); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); }
    const el = document.getElementById("bdCv"), cw = el && el.clientWidth ? el.clientWidth : innerWidth - 56;
    V.s = Math.max(0.3, Math.min(1, (cw - 32) / Math.max(1, x1 - x0))); V.x = Math.round(16 - x0 * V.s); V.y = Math.round(16 - y0 * V.s); BD.dirty = true; paintZoom();
  }
  window.bdFit = fitSheet;
  window.bdSheetGo = (d) => { const L = (BD.ov && BD.ov.sheets) || [], i = BD.sheet ? L.findIndex((s) => s.id === BD.sheet.id) : -1, t = i >= 0 && L[i + d]; if (t) openSheet(t.id); };
  function sheetsIn(m) {
    if (!BD.ov) return; const L = BD.ov.sheets || (BD.ov.sheets = []);
    if (m.add && !L.some((s) => s.id === m.add.id)) { L.unshift(m.add); if (m.by !== BD.me) newSheetNote(m.add); }
    if (m.del) BD.ov.sheets = L.filter((s) => s.id !== m.del);
    paintTop();
  }
  function newSheetNote(sh) {
    if (!wrap) return; let el = document.getElementById("bdNewSh");
    if (!el) { el = document.createElement("div"); el.id = "bdNewSh"; el.className = "bd-pulled bd-newsh"; el.setAttribute("role", "status"); wrap.appendChild(el); }
    el.innerHTML = `<span>📄 Новый лист <b>«${E(sh.title)}»</b></span><button type="button" onclick="bdOpenSheet('${sh.id}')">Открыть</button><button type="button" class="x" onclick="this.parentNode.classList.remove('on')" aria-label="Скрыть">×</button>`;
    el.classList.add("on"); clearTimeout(newSheetNote.t); newSheetNote.t = setTimeout(() => el.classList.remove("on"), 12000);
  }

  // ---------- v133: панель выделения — «Закрепить / Открепить», «На задний план» (картинка), «Удалить» ----------
  let selBar = null;
  function paintSelBar(so) {
    if (!selBar || !wrap) return;
    const show = !!so && BD.tool === "select" && BD.linked && (so.k === "img" || CARD(so.k)) && !(ptr && (ptr.mode === "move" || ptr.mode === "resize"));
    if (!show) { if (selBar.classList.contains("on")) selBar.classList.remove("on"); return; }
    const sig = so.id + "|" + !!so.lock;
    if (selBar._sig !== sig) {
      selBar._sig = sig; const w = so.k === "img" ? "картинку" : "карточку";
      selBar.innerHTML = `<button type="button" class="bd-sbl${so.lock ? " on" : ""}" onclick="bdLock('${so.id}')" title="${so.lock ? `Открепить ${w}: снова можно двигать и удалять` : `Закрепить ${w}: не двигается, не меняет размер и не удаляется случайно`}">${so.lock ? "🔓 Открепить" : "📌 Закрепить"}</button>`
        + (so.k === "img" ? `<button type="button" onclick="bdToBack('${so.id}')" title="Картинка уйдёт под все линии и фигуры — рисунок поверх неё будет виден">На задний план</button>` : "")
        + (so.lock ? "" : `<button type="button" class="del" onclick="bdDelSel()" title="Удалить (Delete)">Удалить</button>`);
    }
    selBar.classList.add("on");
    const b = bbox(so), [sx, sy] = toScreen(b[0], b[1]), W = wrap.clientWidth, H = wrap.clientHeight, bw = selBar.offsetWidth || 240, bh = selBar.offsetHeight || 34;
    let x = Math.max(6, Math.min(W - bw - 6, sx - 4)), y = sy - bh - 12; if (y < 6) y = Math.max(6, Math.min(H - bh - 6, sy + 8));
    selBar.style.left = Math.round(x) + "px"; selBar.style.top = Math.round(y) + "px";
  }

  // ---------- v133: «Вариант на доску» — свой вариант из банка Scorly (чужие варианты не копируем) ----------
  // Номера и сколько заданий на номер → сервер подбирает задания (тариф — как в банке) → карточки раскладываются по новым листам «Вариант · №k»
  // сеткой по N на лист. Русский: №1–3 и №22–26 — по одному тексту; текст — одной карточкой в начале блока, в заданиях — только вопрос.
  if (!BD.vr) { let per = 1; try { per = +localStorage.getItem("bd_vr_per") || 1; } catch (e) {} BD.vr = { exam: "", cnt: null, per: Math.min(3, per), ans: false, busy: false, prog: "", err: "", warn: "", last: null, other: false, armU: 0 }; }
  const VEX = () => (typeof EXAMS !== "undefined" && EXAMS) || null;
  const vrNums = (e) => { const X = VEX() && VEX()[e]; return Array.from({ length: X ? X.nums : 20 }, (_, i) => i + 1); };
  const vrName = (e, n) => { try { const S = typeof GXS !== "undefined" && GXS[e], r = S && S.spec.find((x) => x[0] === n); return r ? r[1] : ""; } catch (x) { return ""; } };
  const vrP1 = (e, n) => (typeof isPart1 === "function" ? isPart1(e, n) : true);
  const vrRng = (ns) => (ns.length > 1 && ns[ns.length - 1] - ns[0] === ns.length - 1 ? `${ns[0]}–${ns[ns.length - 1]}` : ns.join(", "));
  function vrExam() { const v = BD.vr; if (!v.exam || !(VEX() && VEX()[v.exam])) { v.exam = typeof examFor === "function" ? examFor(BD.bank.exam || "ege") : "ege"; v.cnt = null; } if (!v.cnt) { v.cnt = {}; for (const n of vrNums(v.exam)) if (vrP1(v.exam, n)) v.cnt[n] = 1; } return v.exam; }
  function vrPreset(w) { const v = BD.vr, e = vrExam(); v.cnt = {}; if (w !== "none") for (const n of vrNums(e)) if (w === "all" || vrP1(e, n)) v.cnt[n] = 1; v.err = ""; v.warn = ""; paintVr(); }
  window.bdVrPreset = vrPreset;
  window.bdVrExam = (e) => { BD.vr.exam = e; BD.vr.cnt = null; BD.vr.err = ""; BD.vr.warn = ""; paintVr(true); };
  window.bdVrOther = () => { BD.vr.other = !BD.vr.other; paintVr(); };
  window.bdVrN = (n, d) => { const v = BD.vr, k = Math.max(0, Math.min(10, (v.cnt[n] || 0) + d)); if (k) v.cnt[n] = k; else delete v.cnt[n]; v.err = ""; paintVr(); };
  window.bdVrPer = (k) => { BD.vr.per = Math.max(1, Math.min(3, +k || 1)); try { localStorage.setItem("bd_vr_per", BD.vr.per); } catch (e) {} paintVr(); };
  window.bdVrAns = (on) => { BD.vr.ans = !!on; };
  function vrCount(e, cnt) { let t = 0, blk = 0; for (const [n, k] of Object.entries(cnt)) { if (e === "oge" && +n <= 5) blk = Math.max(blk, k); else t += k; } return t + blk; }
  function vrMode(e, cnt) { const all = vrNums(e), sel = all.filter((n) => cnt[n]); if (!sel.length) return ""; if (sel.some((n) => cnt[n] !== 1)) return "my"; if (sel.length === all.length) return "all"; const p1 = all.filter((n) => vrP1(e, n)); return p1.length !== all.length && sel.length === p1.length && p1.every((n) => cnt[n]) ? "p1" : "my"; }
  function paintVr(top) { const L = document.getElementById("bdVrList"), st = L && !top ? L.scrollTop : 0; paintPanel(); const L2 = document.getElementById("bdVrList"); if (L2) L2.scrollTop = st; }
  function paintVrProg() { const el = document.getElementById("bdVrProg"); if (el) el.textContent = BD.vr.prog; else paintPanel(); }
  function varPanelHTML() {
    const v = BD.vr, e = vrExam(), X = VEX() || {}, mine = typeof subjExams === "function" ? subjExams() : ["ege", "base", "oge"];
    const others = Object.keys(X).filter((k) => !mine.includes(k)), md = vrMode(e, v.cnt), total = vrCount(e, v.cnt), sheets = total ? Math.ceil(total / v.per) : 0;
    const exBtn = (k) => `<button type="button" class="${e === k ? "on" : ""}" onclick="bdVrExam('${k}')">${E(typeof examName === "function" ? examName(k) : k)}</button>`;
    const note = (n) => (e === "oge" && n <= 5 ? "блок 1–5 — одна карточка" : e === "rege" && (n <= 3 || (n >= 22 && n <= 26)) ? "общий текст" : "");
    const rows = vrNums(e).map((n) => { const k = v.cnt[n] || 0, nm = vrName(e, n), nt = note(n);
      return `<div class="bd-vrr${k ? " on" : ""}"><button type="button" class="bd-vrn" onclick="bdVrN(${n},${k ? -k : 1})" aria-pressed="${k ? "true" : "false"}" title="${k ? "Убрать" : "Добавить"} №${n}">№${n}</button><span class="bd-vrt">${E(nm) || "&nbsp;"}${!vrP1(e, n) ? ` <i>· часть 2</i>` : ""}${nt ? ` <i>· ${nt}</i>` : ""}</span><span class="bd-vrk"><button type="button" onclick="bdVrN(${n},-1)" ${k ? "" : "disabled"} aria-label="Меньше заданий №${n}">−</button><b>${k}</b><button type="button" onclick="bdVrN(${n},1)" ${k >= 10 ? "disabled" : ""} aria-label="Больше заданий №${n}">+</button></span></div>`; }).join("");
    const p1Btn = vrNums(e).some((n) => !vrP1(e, n)) ? `<button type="button" class="${md === "p1" ? "on" : ""}" onclick="bdVrPreset('p1')">${X[e] && X[e].subj === "rus" ? "Краткий ответ" : "Часть 1"}</button>` : "";
    const busy = v.busy, tut = !STUD();
    const last = v.last ? `<div class="bd-vrdone"><span>✅ ${E(v.last.msg)}</span><button type="button" onclick="bdVrUndo()">${v.armU ? "Точно убрать?" : "Отменить вариант"}</button></div>` : "";
    return `<div class="bd-bk bd-vr"><div class="bd-th"><b>Вариант на доску</b><button type="button" onclick="bdPanel('var')" aria-label="Закрыть">×</button></div>
      <div class="mut bd-vrh">Свой вариант из банка Scorly: задания лягут на этот лист — на свободное место рядом, ничего не перекрывая. Ответы на карточках скрыты.</div>
      <div class="seg bd-vrx">${mine.map(exBtn).join("")}</div>
      ${others.length ? `<button type="button" class="bd-vro" onclick="bdVrOther()" aria-expanded="${v.other ? "true" : "false"}">${v.other ? "▾" : "▸"} Другие экзамены</button>${v.other ? `<div class="seg bd-vrx">${others.map(exBtn).join("")}</div>` : ""}` : ""}
      <div class="seg bd-vrp">${p1Btn}<button type="button" class="${md === "all" ? "on" : ""}" onclick="bdVrPreset('all')">Все</button><button type="button" class="${md === "my" ? "on" : ""}" onclick="bdVrPreset('none')" title="Сбросить и выбрать номера вручную">Выбрать</button></div>
      <div class="bd-vrl" id="bdVrList">${rows}</div>
      <div class="bd-vrf"><label class="bd-vrs">В ряд <select onchange="bdVrPer(this.value)" aria-label="Заданий в ряд">${[1, 2, 3].map((k) => `<option value="${k}" ${v.per === k ? "selected" : ""}>${k} ${plural(k, "задание", "задания", "заданий")}</option>`).join("")}</select></label>
      ${tut ? `<label class="bd-vra"><input type="checkbox" ${v.ans ? "checked" : ""} onchange="bdVrAns(this.checked)"> Ответы — отдельным листом <span class="mut">(его видят все участники доски)</span></label>` : ""}
      ${v.err ? `<div class="bd-vre">⚠️ ${E(v.err)}</div>` : ""}${v.warn ? `<div class="bd-vrw">${E(v.warn)}</div>` : ""}
      <div class="bd-vrb"><span class="mut" id="bdVrProg">${busy ? E(v.prog) : total ? `Заданий: ${total}` : "Выберите номера"}</span><button type="button" class="pri" id="bdVrGo" onclick="bdVrBuild()" ${busy || !total ? "disabled" : ""}>${busy ? "Собираю…" : "Собрать"}</button></div>${last}</div></div>`;
  }
  // высота карточки — по настоящей вёрстке (тот же HTML, что на доске, невидимо), чтобы сетка не наезжала
  function vrMeasure(o) {
    const est = () => 70 + Math.ceil(String(o.text || "").length / Math.max(20, (o.w || 520) / 8.4)) * 23 + (o.fig ? 260 : 0) + (o.block ? 900 : 0);
    if (!ov) return est(); const el = document.createElement("div"); el.className = "bd-o bd-" + o.k; el.style.visibility = "hidden"; el.style.left = "-200000px"; el.style.top = "0"; ov.appendChild(el);
    try { fillEl(el, o); if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); return el.offsetHeight || est(); }
    catch (e) { return est(); } finally { el.remove(); }
  }
  /** раскладка: группы с общим текстом не разрываются между листами; на листе — до per заданий сеткой */
  function vrLayout(r, per) {
    const units = [], byG = new Map();
    for (const t of r.tasks) { if (t.g) { let u = byG.get(t.g); if (!u) { u = { src: "", tasks: [] }; byG.set(t.g, u); units.push(u); } if (t.src && !u.src) u.src = t.src; u.tasks.push(t); } else units.push({ src: "", tasks: [t] }); }
    const sheets = []; let cur = null;
    for (const u of units) { if (!cur || (cur.n > 0 && cur.n + u.tasks.length > per)) { cur = { units: [], n: 0 }; sheets.push(cur); } cur.units.push(u); cur.n += u.tasks.length; }
    const one = per >= 1e6, cols = one ? Math.max(1, Math.min(3, BD.vr.per || 1)) : per <= 1 ? 1 : per <= 4 ? 2 : 3, W = cols <= 1 ? 680 : 520, G = 40, full = cols * W + (cols - 1) * G;
    for (const sh of sheets) {
      const objs = []; let y = 0, col = 0, rowH = 0;
      const nl = () => { if (col) { y += rowH + G; col = 0; rowH = 0; } };
      for (const u of sh.units) {
        if (u.src) { nl(); const o = { id: uid16(), k: "text", x: 0, y, w: full, c: "#1d1a33", size: 17, card: true, text: (`Текст к заданиям ${vrRng(u.tasks.map((t) => t.n))}\n\n` + u.src).slice(0, 4900) }; const h = vrMeasure(o); objs.push(o); y += h + 24; }
        for (const t of u.tasks) {
          const wide = !!t.block && cols > 1; if (wide) nl();
          const o = { id: uid16(), k: "task", bank: t.id, x: wide ? 0 : col * (W + G), y, w: wide ? full : t.block ? Math.max(W, 640) : W, n: t.n, exam: r.exam, text: t.text || "" };
          if (t.fig) o.fig = t.fig; if (t.block) o.block = t.block; if (t.qo) o.qo = true;
          const h = vrMeasure(o); objs.push(o);
          if (wide || cols === 1) { y += h + G; continue; }
          rowH = Math.max(rowH, h); if (++col >= cols) nl();
        }
        if (u.src) nl();
      }
      // на сервер — только адрес карточки: условие, рисунок и блок сервер берёт из банка сам (с проверкой тарифа)
      sh.objs = objs.map((o) => (o.k === "task" ? { id: o.id, k: "task", bank: o.bank, x: o.x, y: o.y, w: o.w, n: 0, exam: o.exam, text: "…", ...(o.qo ? { qo: true } : {}) } : o));
      nl(); sh.w = full; sh.h = y; // v150: высота блока — для поиска свободного места
    }
    return sheets;
  }
  /** лист «Ответы»: заголовок и карточки по 30 строк в две колонки */
  function vrAnswers(r) {
    const lines = r.tasks.map((t, i) => `${i + 1}) №${t.block ? "1–5" : t.n} · ${t.id} — ${t.answer || "—"}`);
    const objs = [{ id: uid16(), k: "text", x: 0, y: 0, w: 1080, c: "#e0493f", size: 18, text: `Ответы · ${r.name}\nЭтот лист видят все участники доски. Если ученику ответы видеть рано — удалите лист: ← к списку листов → ×.` }];
    for (let i = 0, c = 0; i < lines.length; i += 30, c++) objs.push({ id: uid16(), k: "text", x: (c % 2) * 560, y: 110 + Math.floor(c / 2) * 1000, w: 520, c: "#14855a", size: 18, card: true, text: lines.slice(i, i + 30).join("\n").slice(0, 4900) });
    return objs;
  }
  window.bdVrBuild = async () => {
    const v = BD.vr, e = vrExam(); if (v.busy) return;
    if (!BD.sheet || !BD.linked || !BD.ov) { say("Откройте лист доски"); return; }
    const nums = Object.entries(v.cnt).map(([n, k]) => ({ n: +n, k })).filter((x) => x.k > 0).sort((a, b) => a.n - b.n);
    if (!nums.length) { v.err = "Выберите номера"; paintVr(); return; }
    v.busy = true; v.err = ""; v.warn = ""; v.prog = "Подбираю задания из банка…"; paintVr();
    const sheet = BD.sheet.id; let made = [];
    try {
      const r = await api("POST", "/api/board/variant", { exam: e, nums });
      if (!r.tasks || !r.tasks.length) throw new Error("В банке не нашлось заданий для этих номеров");
      // v150: весь вариант — одним блоком на ЭТОМ листе, на свободном месте рядом с тем, что сейчас на экране
      v.prog = "Раскладываю задания…"; paintVrProg();
      const blk = vrLayout(r, 1e6)[0], HD = 96;
      const head = { id: uid16(), k: "text", x: 0, y: 0, w: blk.w, c: "#5b3fe0", size: 26, text: `${r.name} · ${r.tasks.length} ${plural(r.tasks.length, "задание", "задания", "заданий")}` };
      const all = [head, ...blk.objs.map((o) => ({ ...o, y: o.y + HD }))], W = blk.w, H = blk.h + HD;
      const [bx, by] = nearSpot(W, H, "__vr__");
      for (const o of all) { o.x = rnd(o.x + bx); o.y = rnd(o.y + by); put(o, false); }
      made = all.map((o) => o.id);
      let ansId = null; const ans = v.ans && !STUD() && r.tasks.some((t) => t.answer !== undefined) ? vrAnswers(r) : null;
      if (ans) { // ответы — по желанию отдельным листом (на листе с заданиями ученик увидел бы их сразу); на него не переходим
        v.prog = "Создаю лист «Ответы»…"; paintVrProg();
        const sr = await api("POST", ovUrl(), { title: "Ответы · " + r.name }); ansId = sr.sheet.id;
        if (!BD.ov.sheets.some((s) => s.id === ansId)) BD.ov.sheets.unshift(sr.sheet);
        for (let j = 0; j < ans.length; j += 100) await api("POST", `/api/board/sheet/${ansId}/ops`, { ops: ans.slice(j, j + 100).map((o) => ({ t: "put", o })) });
      }
      v.last = { sheet, objs: made, ids: ansId ? [ansId] : [], back: sheet, msg: `${r.name}: ${r.tasks.length} ${plural(r.tasks.length, "задание", "задания", "заданий")} на этом листе${ansId ? " + лист «Ответы»" : ""}` };
      if (r.missing && r.missing.length) v.warn = `В банке не хватило заданий: №${r.missing.join(", №")}`;
      v.busy = false; v.prog = "";
      BD.undo.push(...made.map((id) => ({ t: "del", id }))); BD.redo = []; // Ctrl+Z убирает карточки по одной; «Отменить вариант» — все сразу
      BD.sel = head.id; paintPanel(); paintTools(); showObj(head);
      made.forEach((id) => settle(id, 1)); // после отрисовки формул и рисунков — если карточка всё же задела соседа, она сдвинется рядом
      say(`✅ Вариант на доске: ${r.tasks.length} ${plural(r.tasks.length, "задание", "задания", "заданий")}${ansId ? ", ответы — на отдельном листе" : ""}`);
    } catch (er) {
      v.busy = false; v.prog = ""; v.err = er.message || "Не получилось собрать вариант";
      if (made.length) v.last = { sheet, objs: made, ids: [], back: sheet, msg: "Вариант собран не полностью" };
      paintVr();
    }
  };
  window.bdVrUndo = async () => {
    const v = BD.vr, L = v.last; if (!L) return;
    if (!v.armU) { v.armU = 1; paintVr(); setTimeout(() => { if (v.armU) { v.armU = 0; paintVr(); } }, 4000); return; }
    v.armU = 0;
    if (L.objs) { // v148.5: карточки варианта убираем и с другого листа; из стека Ctrl+Z — тоже
      const set = new Set(L.objs); BD.undo = BD.undo.filter((op) => !(op.t === "del" && set.has(op.id))); BD.redo = [];
      if (BD.sheet && BD.sheet.id === L.sheet) for (const id of L.objs) del(id, false);
      else { try { for (let j = 0; j < L.objs.length; j += 100) await api("POST", `/api/board/sheet/${L.sheet}/ops`, { ops: L.objs.slice(j, j + 100).map((id) => ({ t: "del", id })) }); } catch (e) { say("⚠️ Не удалось убрать карточки варианта: " + e.message); return; } }
    }
    const onIt = !!BD.sheet && L.ids.includes(BD.sheet.id); if (onIt) closeStream(); let bad = 0;
    for (const id of L.ids) { try { await api("DELETE", "/api/board/sheet/" + id); } catch (e) { if (e.status !== 404) bad++; } if (BD.ov) BD.ov.sheets = BD.ov.sheets.filter((s) => s.id !== id); }
    v.last = null; say(bad ? "⚠️ Не все листы удалились — удалите их из списка листов" : "Вариант убран");
    if (onIt) { const S = (BD.ov && BD.ov.sheets) || [], to = S.some((s) => s.id === L.back) ? L.back : S[0] && S[0].id; if (to) { await openSheet(to); BD.panel = "var"; paintPanel(); paintTools(); } else bdSheets(); }
    else { paintVr(); paintTop(); }
  };

  // ---------- вид ----------
  function paintTools() { const el = document.getElementById("bdTools"); if (el) el.innerHTML = toolsHTML(); }
  /** перерисовать только список заданий банка: поле поиска и выбор номера не трогаем, чтобы не сбивался ввод */
  function paintBankList() { const el = document.getElementById("bdBkList"); if (!el || BD.panel !== "bank") { paintPanel(); return; } keepScroll(() => { el.innerHTML = bankListHTML(); }); try { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch (e) {} }
  const bkKey = () => { const b = BD.bank; return [b.exam, b.n, b.ty, b.page, b.q].join("|"); }, bkPos = new Map();
  // прокрутка мини-банка запоминается для каждого списка (экзамен, номер, тип, страница, поиск) и возвращается после любой перерисовки
  function keepScroll(fn) { const P = document.getElementById("bdPanel"), L = document.getElementById("bdBkList"); if (L && P && P.classList.contains("open") && document.getElementById("bdBkQ") && keepScroll.shown) bkPos.set(keepScroll.shown, [P.scrollTop, L.scrollTop]); fn(); const okList = BD.bank.listKey === bkKey() && !BD.bank.loading; keepScroll.shown = BD.panel === "bank" && !BD.bank.loading && BD.bank.listKey === bkKey() ? bkKey() : ""; const pos = okList && BD.panel === "bank" && bkPos.get(bkKey()); if (!pos) return; const put2 = () => { const P2 = document.getElementById("bdPanel"), L2 = document.getElementById("bdBkList"); if (P2) P2.scrollTop = pos[0]; if (L2) L2.scrollTop = pos[1]; }; put2(); requestAnimationFrame(put2); setTimeout(put2, 120); }
  function paintPanel() { keepScroll(paintPanel0); }
  function paintPanel0() { const el = document.getElementById("bdPanel"); if (el) { el.innerHTML = panelHTML(); el.className = "bd-panel" + (BD.panel ? " open" : ""); const w = document.querySelector(".bd-wrap"); if (w) w.classList.toggle("withPanel", PANEL_WIDE()); try { if (window.renderMathInElement && (PANEL_WIDE())) renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch (e) {} } }
  function paintTop() { const el = document.getElementById("bdTop"); if (el) el.innerHTML = topHTML(); paintZoom(); }
  function paintOnline() { const el = document.getElementById("bdOn"); if (el) el.outerHTML = onlineHTML(); }
  const I = { pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3"/>', marker: '<path d="M4 20h6"/><path d="M6 17l9-9 3 3-9 9H6z"/><path d="M13 10l3 3"/>', eraser: '<path d="M3 13l7-7 8 8-5 5H8z"/><path d="M9 21h12"/>', select: '<path d="M5 4l6 15 2-6 6-2z"/>', text: '<path d="M5 6h14M12 6v13M9 19h6"/>', hand: '<path d="M8 12V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v8a5 5 0 01-5 5h-1a5 5 0 01-4-2l-3-4a1.4 1.4 0 012.2-1.8L8 13"/>', shape: '<rect x="3.5" y="4" width="8" height="8" rx="1"/><circle cx="16" cy="16" r="4.5"/>',
    laser: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>', bank: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V5.5"/><path d="M4.5 12v6.5c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V12"/>', img: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-8 8"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    ref: '<path d="M4 4h5a3 3 0 013 3v13a2 2 0 00-2-2H4z"/><path d="M20 4h-5a3 3 0 00-3 3v13a2 2 0 012-2h6z"/>',
    var: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    mat: '<path d="M3 8l9-4 9 4-9 4z"/><path d="M7 10v5c0 1.5 2.2 3 5 3s5-1.5 5-3v-5"/><path d="M21 8v6"/>' };
  const svg = (k) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k] || ""}</svg>`;
  const shapeIcon = (s) => { const o = { s, x: 2, y: 3, w: 20, h: 16, c: "currentColor", lw: 1.6 }; const c = document.createElement("canvas"); void c; return `<span class="bd-si" data-s="${s}"></span>`; };
  function toolsHTML() {
    const tb = (k, title, key) => `<button type="button" class="bd-t${BD.tool === k ? " on" : ""}" onclick="bdTool('${k}')" title="${title} (${key})" aria-label="${title}">${svg(k)}</button>`;
    const lock = !BD.linked ? `<div class="bd-lock" title="Связь разорвана — только просмотр">🔒</div>` : "";
    return lock + tb("pen", "Ручка", "P") + tb("marker", "Маркер", "M") + tb("eraser", "Ластик", "E") + tb("shape", "Фигуры", "S") + tb("text", "Текст", "T") + tb("select", "Выделить и двигать", "V") + tb("hand", "Рука: двигать холст (или тяните правой кнопкой мыши при любом инструменте)", "H") + tb("laser", "Указка: другие участники видят ваш курсор", "L") +
      `<div class="bd-sep"></div><div class="bd-cols">${COLORS.map((c) => `<button type="button" class="bd-c${BD.color === c ? " on" : ""}" style="--c:${c}" onclick="bdColor('${c}')" aria-label="Цвет ${c}"></button>`).join("")}</div>
      <div class="bd-ws">${WIDTHS.map((w) => `<button type="button" class="bd-w${BD.width === w ? " on" : ""}" onclick="bdWidth(${w})" aria-label="Толщина ${w}"><i style="height:${w}px"></i></button>`).join("")}</div><div class="bd-sep"></div>
      <button type="button" class="bd-t" onclick="bdUndo()" title="Отменить (Ctrl+Z)" ${BD.undo.length ? "" : "disabled"}>${svg("undo")}</button><button type="button" class="bd-t" onclick="bdRedo()" title="Повторить (Ctrl+Y)" ${BD.redo.length ? "" : "disabled"}>${svg("redo")}</button>
      ${BD.sel ? `<button type="button" class="bd-t del" onclick="bdDelSel()" title="Удалить выделенное (Delete)">${svg("trash")}</button>` : ""}<div class="bd-sep"></div>
      <button type="button" class="bd-t${BD.panel === "bank" ? " on" : ""}" onclick="bdPanel('bank')" title="Задание из банка">${svg("bank")}</button><button type="button" class="bd-t${BD.panel === "ref" ? " on" : ""}" onclick="bdPanel('ref')" title="Справочник формул">${svg("ref")}</button><button type="button" class="bd-t${BD.panel === "mat" ? " on" : ""}" onclick="bdPanel('mat')" title="Материалы 1–11 классов: теория и задания уроков">${svg("mat")}</button>${STUD() ? "" : `<button type="button" class="bd-t${BD.panel === "var" ? " on" : ""}" onclick="bdPanel('var')" title="Вариант: собрать свой вариант из банка Scorly на листы доски" aria-label="Вариант">${svg("var")}</button>`}<button type="button" class="bd-t" onclick="bdImage()" title="Картинка: выбрать файл, перетащить на доску или вставить снимок экрана — Ctrl+V / ⌘V">${svg("img")}</button>`;
  }
  function bankListHTML() {
    const b = BD.bank;
    const items = (b.list && b.list.items || []).map((it) => it.block ? `<div class="bd-bi"><div class="bd-bt">${E(it.block.context || "").slice(0, 300)}…</div><div class="row"><span class="mut">${E(it.tyName || "")}</span>${String(b.ty) !== String(it.ty ?? 0) ? `<button type="button" onclick="bdBankTy('${E(String(it.ty ?? 0))}')">Аналоги</button>` : ""}<button type="button" class="pri" onclick="bdAddTask('${E(it.id)}')">На доску</button></div></div>` : `<div class="bd-bi"><div class="bd-bt">${E(it.text)}</div>${it.fig && typeof figSVG === "function" ? `<div class="bd-bf">${figSVG(it.fig)}</div>` : ""}<div class="row"><span class="mut">${E(it.id)}${it.type ? ` · тип ${it.type}` : ""}</span>${String(b.ty) !== String(it.ty ?? 0) ? `<button type="button" onclick="bdBankTy('${E(String(it.ty ?? 0))}')" title="Показать задания этого же типа">Аналоги</button>` : ""}<button type="button" class="pri" onclick="bdAddTask('${E(it.id)}')">${onBoard(it.id) ? "Ещё раз" : "На доску"}</button></div></div>`).join("");
    const pages = b.list && b.list.pages > 1 ? `<div class="row bd-pg"><button type="button" ${b.page <= 1 ? "disabled" : ""} onclick="bdBankPage(${b.page - 1})">←</button><span class="mut">${b.page} / ${b.list.pages}</span><button type="button" ${b.page >= b.list.pages ? "disabled" : ""} onclick="bdBankPage(${b.page + 1})">→</button></div>` : "";
    return `${b.loading ? `<div class="mut">Загружаю…</div>` : !b.n ? `<div class="mut">Выберите номер — появится список заданий. Нажмите «На доску», и условие с рисунком окажется на холсте.</div>` : b.err ? `<div style="color:var(--bad)">⚠️ ${E(b.err)}</div>` : items || `<div class="mut">${b.list && b.list.locked ? "На бесплатном тарифе доступны первые задания каждого номера." : "Ничего не найдено"}</div>`}${pages}`;
  }
  const onBoard = (id) => { for (const o of BD.objs.values()) if (o.k === "task" && o.bank === id) return true; return false; };
  function typeSel() { const b = BD.bank; if (!b.n) return ""; const T = b.types || []; if (!T.length) return "";
    return `<div class="row bd-tyr"><select onchange="bdBankTy(this.value)" aria-label="Тип задания"><option value="" ${b.ty === "" ? "selected" : ""}>Все типы (${T.reduce((a, x) => a + x.count, 0)})</option>${T.map((x) => `<option value="${E(String(x.ty))}" ${String(b.ty) === String(x.ty) ? "selected" : ""}>Тип ${x.no}${x.name ? " · " + E(x.name.slice(0, 40)) : ""} — ${x.count}</option>`).join("")}</select>${b.ty !== "" ? `<button type="button" onclick="bdBankTy('')" title="Показать все типы">Все</button>` : ""}</div>${b.ty !== "" ? `<div class="mut bd-tyh">Аналоги: задания этого типа${b.from ? " — как " + E(b.from) : ""}. Нажмите «На доску», чтобы добавить.</div>` : ""}`; }
  // ---------- v115: справочные материалы на доске ----------
  if (!BD.ref) BD.ref = { sec: "", g: "" };
  function refSections() { const TH = window.EGETH; if (!TH || !TH.length) return []; return BD.ref.g ? TH.filter((s) => s.g === BD.ref.g) : TH; }
  function refPanelHTML() {
    const TH = window.EGETH; if (!TH || !TH.length) return `<div class="bd-rf"><div class="bd-th"><b>Справочник</b><button type="button" onclick="bdPanel('ref')" aria-label="Закрыть">×</button></div><div class="mut">Справочные материалы не загружены.</div></div>`;
    const sec = BD.ref.sec && TH.find((s) => s.id === BD.ref.sec);
    if (sec) { // показываем содержимое раздела
      return `<div class="bd-rf"><div class="bd-th"><button type="button" onclick="bdRefBack()" title="Назад к разделам">←</button><b>${E(sec.ic)} ${E(sec.t)}</b><button type="button" onclick="bdPanel('ref')" aria-label="Закрыть">×</button></div>
        <button type="button" class="pri bd-rall" onclick="bdAddRefSec('${E(sec.id)}')">Весь раздел одной карточкой (${sec.items.length})</button>
        <div class="bd-rl">${sec.items.map((it, i) => `<div class="bd-ri"><div class="bd-rpv">${refBody(sec.id, i)}</div><div class="row">${refOnBoard(sec.id, i) ? `<span class="mut">✓ уже на доске</span>` : ""}<button type="button" class="pri" onclick="bdAddRef('${E(sec.id)}',${i})">${refOnBoard(sec.id, i) ? "Ещё раз" : "На доску"}</button></div></div>`).join("")}</div></div>`;
    }
    // список разделов
    const L = refSections();
    return `<div class="bd-rf"><div class="bd-th"><b>📚 Справочник</b><button type="button" onclick="bdPanel('ref')" aria-label="Закрыть">×</button></div>
      <div class="seg"><button type="button" class="${!BD.ref.g ? "on" : ""}" onclick="bdRefG('')">Все</button><button type="button" class="${BD.ref.g === "alg" ? "on" : ""}" onclick="bdRefG('alg')">Алгебра</button><button type="button" class="${BD.ref.g === "geo" ? "on" : ""}" onclick="bdRefG('geo')">Геометрия</button></div>
      <div class="bd-rl">${L.map((s) => `<button type="button" class="bd-rs" onclick="bdRefOpen('${E(s.id)}')"><span class="bd-rsi">${E(s.ic)}</span><span>${E(s.t)}<small class="mut">${s.items.length} карт.</small></span></button>`).join("")}</div></div>`;
  }
  window.bdRefG = (g) => { BD.ref.g = g; BD.ref.sec = ""; paintPanel(); };
  window.bdRefOpen = (id) => { BD.ref.sec = id; paintPanel(); };
  window.bdRefBack = () => { BD.ref.sec = ""; paintPanel(); };
  // v116: новая карточка встаёт на свободное место (не на другие карточки), и доска прокручивается к ней
  const GAP = 24;
  const solid = (o, id) => o.id !== id && o.k !== "path";
  const hits = (r, id) => { for (const o of BD.objs.values()) { if (!solid(o, id)) continue; const b = bbox(o); if (r[0] < b[2] + GAP && r[2] > b[0] - GAP && r[1] < b[3] + GAP && r[3] > b[1] - GAP) return b; } return null; };
  function visArea() { if (!wrap) return [0, 0, 800, 600]; const pw = BD.panel && innerWidth >= 760 ? 360 : 0; const a = toWorld(0, 0), b = toWorld(Math.max(200, wrap.clientWidth - pw), wrap.clientHeight); return [a[0], a[1], b[0], b[1]]; }
  // v150: свободное место как можно ближе к центру того, что видно на экране (или к точке cx, cy):
  // перебираем позиции кольцами вокруг центра, ближайшие — первыми; карточки не налезают друг на друга
  function nearSpot(w, h, id, cx, cy) {
    const A = visArea(); if (cx == null) { cx = (A[0] + A[2]) / 2; cy = A[1] + Math.min((A[3] - A[1]) / 2, h / 2 + 40); }
    const x0 = cx - w / 2, y0 = cy - h / 2, ST = Math.max(40, Math.min(120, Math.round(Math.min(w, h) / 6)));
    if (!hits([x0, y0, x0 + w, y0 + h], id)) return [rnd(x0), rnd(y0)];
    for (let r = 1; r <= 60; r++) {
      const cand = [];
      for (let i = -r; i <= r; i++) { cand.push([i, -r], [i, r]); if (i > -r && i < r) cand.push([-r, i], [r, i]); }
      cand.sort((a, b) => a[0] * a[0] * 1.4 + a[1] * a[1] - (b[0] * b[0] * 1.4 + b[1] * b[1])); // сбоку чуть «дороже», чем снизу/сверху
      for (const [i, j] of cand) { const x = x0 + i * ST, y = y0 + j * ST; if (!hits([x, y, x + w, y + h], id)) return [rnd(x), rnd(y)]; }
    }
    let y = y0, b; for (let i = 0; i < 400 && (b = hits([x0, y, x0 + w, y + h], id)); i++) y = b[3] + GAP; // запасной путь: ниже всего
    return [rnd(x0), rnd(y)];
  }
  function freeSpot(w, h, id) { return nearSpot(w, h, id); }
  function showObj(o) { if (!wrap) return; const b = bbox(o), A = visArea(); if (b[1] >= A[1] && b[1] + 120 <= A[3] && b[0] >= A[0] && b[2] <= A[2] + 40) return; const vw = (A[2] - A[0]) * V.s, cw = (b[2] - b[0]) * V.s; V.x = Math.max(20, (vw - cw) / 2) - b[0] * V.s; V.y = 70 - b[1] * V.s; BD.dirty = true; invalidate(); overlayDirty(); paintZoom(); }
  // после отрисовки формул высота карточки известна точно — если всё же задели соседа, переставляем
  function settle(id, n = 0) { setTimeout(() => { const o = BD.objs.get(id); if (!o || !o._el) { if (n < 10) settle(id, n + 1); return; } o._bbox = null; const b = bbox(o);
    if (hits(b, id)) { const [x, y] = nearSpot(b[2] - b[0], b[3] - b[1], id, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2); put({ ...strip(o), x, y }, false); } showObj(BD.objs.get(id)); }, n ? 120 : 260); }
  function addRefCard(secId, idx, w) {
    if (!BD.sheet || !BD.linked) { say("⚠️ Сначала откройте лист доски"); return; }
    const TH = window.EGETH; const sec = TH && TH.find((s) => s.id === secId); if (!sec || (idx >= 0 && !sec.items[idx])) { say("⚠️ Карточка не найдена"); return; }
    const A = visArea(); w = Math.min(w, Math.max(300, A[2] - A[0] - 50)); // на телефоне карточка не шире экрана
    const id = uid16(), hEst = idx < 0 ? 600 : 150; const [x, y] = freeSpot(w, hEst, id);
    put({ id, k: "ref", sec: secId, idx, x, y, w: rnd(w), secT: sec.t, secIc: sec.ic, itemH: idx < 0 ? "Весь раздел" : sec.items[idx].h });
    BD.sel = id; settle(id); paintPanel();
    say(idx < 0 ? `Раздел «${sec.t}» на доске` : "Карточка на доске");
    if (innerWidth < 760) { BD.panel = ""; paintPanel(); }
  }
  // ширина карточки по содержимому: формулы в 2–3 колонки и широкие карточки справочника получают больше места
  function refW(secId, idx) { const sec = (window.EGETH || []).find((s) => s.id === secId); if (!sec) return 440; if (idx < 0) return sec.items.length > 9 ? 1280 : 920;
    const it = sec.items[idx] || {}; const c = Math.max(it.cols || 1, it.w === 3 ? 3 : it.w === 2 ? 2 : 1, it.sqtab || it.powtab ? 3 : 1, it.pairs ? 2 : 1); return c >= 3 ? 780 : c === 2 ? 600 : 440; }
  window.bdAddRef = (secId, idx) => addRefCard(secId, idx, refW(secId, idx));
  window.bdAddRefSec = (secId) => addRefCard(secId, -1, refW(secId, -1));
  // для самопроверки: отрисовать карточку вне доски и вернуть, вылезает ли содержимое за края
  BD._refProbe = (secId, idx) => { const el = document.createElement("div"); el.className = "bd-o bd-ref"; el.style.cssText = "position:absolute;left:-5000px;top:0;width:" + refW(secId, idx) + "px"; document.body.appendChild(el);
    fillRefEl(el, { id: "probe", k: "ref", sec: secId, idx }); try { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch (e) {}
    const r = el.getBoundingClientRect(); let bad = 0; el.querySelectorAll("*").forEach((e) => { const q = e.getBoundingClientRect(); if (q.width && (q.right > r.right - 4 || q.left < r.left)) bad++; }); const raw = /\$[^$]+\$/.test(el.textContent), nf = /не найдена/.test(el.textContent); const h = r.height; el.remove(); return { bad, raw, nf, h }; };
  const refOnBoard = (secId, idx) => { for (const o of BD.objs.values()) if (o.k === "ref" && o.sec === secId && o.idx === idx) return true; return false; };

  // ---------- v117: «Материалы 1–11 классов» на доске ----------
  // Теория и разбор примеров берутся из уроков по адресу (класс + урок). Задания генерируются по «зерну»: их тексты сохраняем в карточке,
  // чтобы у всех участников было одно и то же, а рисунки к ним каждый рисует сам тем же кодом, что и во вкладке «Материалы».
  let matG0 = 5; try { matG0 = +localStorage.getItem("bd_mat_g") || 5; } catch (e) {}
  BD.mat = { g: Math.min(11, Math.max(1, matG0)), li: "", seeds: {}, ans: false };
  // v123: уроки русского (адрес «r…») — из адаптера RUSM (rus.js), математики — из MAT2; без адреса — по выбранному предмету
  const M2 = (li) => { const r = li != null ? String(li)[0] === "r" : typeof rusOn === "function" && rusOn(); return r ? window.RUSM : window.MAT2; };
  const matLessons = (g, li) => { try { const M = M2(li); return M && M.lessons ? M.lessons(g) : []; } catch (e) { return []; } };
  const matLesson = (g, li) => matLessons(g, li).find((l) => String(l.i) === String(li));
  // v148.1: карточки, положенные до исправления, хранятся без адреса урока — находим урок по сохранённому названию (lt)
  const matLessonO = (o) => { const les = o.li != null && o.li !== "" ? matLesson(o.g, o.li) : null; if (les || !o.lt) return les || null;
    for (const M of [window.MAT2, window.RUSM]) { try { if (!M || !M.lessons) continue; let k = 0; for (const l of M.lessons(o.g)) { if (!l.c) k++; if ((l.c ? l.t : `Урок ${k}. ${l.t}`) === o.lt || l.t === o.lt) return l; } } catch (e) {} }
    return null; };
  const matDay = () => Math.floor((Date.now() + 3 * 3600e3) / 864e5);
  const matSeed = (g, li) => { const k = g + "-" + li; if (BD.mat.seeds[k] == null) BD.mat.seeds[k] = ((matDay() * 131 + g * 100003 + [...String(li)].reduce((a, c) => a + c.charCodeAt(0), 0) * 977) >>> 0) % 2147483647; return BD.mat.seeds[k]; };
  /** задания урока по зерну — те же у всех; у контрольной — по 1–2 на каждую тему четверти */
  function matTasks(g, les, seed) {
    const M = M2(les && les.i); if (!M || !les) return [];
    try {
      if (!les.c || !(les.parts && les.parts.length)) return M.tasks(les, seed, les.n || (les.c ? 10 : 6)); // v148.5: у контрольных по русскому parts нет — задания даёт сам урок
      const r = M.LIB.rng(seed), per = les.parts.length >= les.n ? 1 : 2, out = [];
      les.parts.forEach((p, j) => out.push(...M.tasks(p, seed + j * 17 + 1, per).slice(0, per)));
      return r.s(out).slice(0, 10);
    } catch (e) { console.warn("mat", e); return []; }
  }
  const matTitle = (g, les) => { if (!les) return ""; if (les.c) return les.t; let k = 0; for (const l of matLessons(g, les.i)) { if (!l.c) k++; if (l === les || String(l.i) === String(les.i)) return `Урок ${k}. ${les.t}`; } return les.t; };
  const matFig = (t) => { try { const M = M2(t && t[4] && t[4].i); return M && M.figOf ? M.figOf(t) : ""; } catch (e) { return ""; } };
  const TXT = (s) => E(s).replace(/\n/g, "<br>");
  /** содержимое карточки «материалы» (одинаково в панели и на доске) */
  function matBody(o, forPanel) {
    const les = matLessonO(o);
    if (o.part === "th") return les ? `<div class="bd-mth">${les.md && typeof rsMd === "function" ? rsMd(les.th) : TXT(les.th)}</div>` : "";
    if (o.part === "ex") return les && les.ex && les.ex.length ? les.ex.map(([q, s]) => `<div class="bd-mex"><div>${TXT(q)}</div><div class="bd-msol">${les.md && typeof rsMd === "function" ? rsMd(s) : TXT(s)}</div></div>`).join("") : `<div class="mut">В этом уроке нет разобранных примеров</div>`;
    const gen = les ? matTasks(o.g, les, o.seed) : [];
    return `<ol class="bd-mt">${(o.qs || []).map((q, i) => { const t = gen.find((x) => x[0] === q) || [q, "", "", undefined, les, false];
      return `<li value="${o.nums ? o.nums[i] : i + 1}"><div>${TXT(q)}</div>${matFig(t)}</li>`; }).join("")}</ol>`;
  }
  const PART = { th: "📘 Теория", ex: "✍️ Разбор примеров", tasks: "🧩 Задания" };
  function fillMatEl(el, o) {
    const les = matLessonO(o), body = matBody(o);
    el.innerHTML = `<div class="bd-th"><span class="bd-rh"><span class="bd-rhi">${o.g} кл.</span>${E(les ? matTitle(o.g, les) : o.lt || "Урок")}</span><button type="button" class="bd-lk${o.lock ? " on" : ""}" onclick="bdLock('${o.id}')" title="${o.lock ? "Открепить карточку" : "Закрепить: не двигается и не удаляется случайно"}">${o.lock ? "🔒" : "🔓"}</button></div>
      <div class="bd-mp">${PART[o.part] || ""}${o.part === "tasks" && (o.qs || []).length > 1 ? ` <span class="mut">· ${o.qs.length}</span>` : ""}</div><div class="bd-mbody">${body || `<div class="mut">Урок не найден — обновите страницу</div>`}</div>`;
  }
  function matPanelHTML() {
    const M = M2(), close = `<button type="button" onclick="bdPanel('mat')" aria-label="Закрыть">×</button>`;
    if (!M || !M.CUR) return `<div class="bd-rf"><div class="bd-th"><b>Материалы</b>${close}</div><div class="mut">Материалы не загрузились — обновите страницу.</div></div>`;
    const g = BD.mat.g, les = BD.mat.li !== "" && matLesson(g, BD.mat.li);
    if (les) {
      const seed = matSeed(g, les.i), ts = matTasks(g, les, seed), tutor = !STUD();
      const on = (part) => { for (const o of BD.objs.values()) if (o.k === "mat" && o.g === g && String(o.li) === String(les.i) && o.part === part && (part !== "tasks" || o.seed === seed)) return true; return false; };
      return `<div class="bd-rf bd-mf"><div class="bd-th"><button type="button" onclick="bdMatBack()" title="К списку уроков">←</button><b title="${E(matTitle(g, les))}">${g} кл. · ${E(matTitle(g, les))}</b>${close}</div>
        <div class="bd-ma"><button type="button" class="pri" onclick="bdMatPut('th')">📘 Теория</button><button type="button" class="pri" onclick="bdMatPut('ex')" ${les.ex && les.ex.length ? "" : "disabled"}>✍️ Примеры</button><button type="button" class="pri" onclick="bdMatPut('tasks')">🧩 Все задания</button></div>
        <button type="button" class="bd-rall" onclick="bdMatPut('all')">Урок целиком: теория, примеры и задания</button>
        <div class="bd-rl">
          <details class="bd-ri"><summary class="bd-rit">📘 Теория${on("th") ? ' <span class="mut">✓ на доске</span>' : ""}</summary><div class="bd-rpv">${matBody({ g, li: les.i, part: "th" })}</div></details>
          ${les.ex && les.ex.length ? `<details class="bd-ri"><summary class="bd-rit">✍️ Разбор примеров${on("ex") ? ' <span class="mut">✓ на доске</span>' : ""}</summary><div class="bd-rpv">${matBody({ g, li: les.i, part: "ex" })}</div></details>` : ""}
          <div class="bd-mh"><b>🧩 Задания</b><span class="mut">${ts.length}</span><span style="flex:1"></span>${tutor ? `<label class="bd-mans"><input type="checkbox" ${BD.mat.ans ? "checked" : ""} onchange="bdMatAns(this.checked)"> ответы</label>` : ""}<button type="button" onclick="bdMatNew()" title="Другие задания того же урока">🔄 Другие</button></div>
          ${ts.length ? ts.map((t, i) => `<div class="bd-ri"><div class="bd-rpv"><b class="bd-mn">${i + 1}.</b> ${TXT(t[0])}${matFig(t)}${tutor && BD.mat.ans ? `<div class="bd-mans2">Ответ: <b>${E(t[1])}</b></div>` : ""}</div><div class="row"><button type="button" class="pri" onclick="bdMatPut('task',${i})">На доску</button></div></div>`).join("") : `<div class="mut">В этом уроке нет заданий</div>`}
        </div></div>`;
    }
    const L = matLessons(g); let k = 0; let q0 = 0; let list = "";
    for (const l of L) { if (l.q !== q0) { q0 = l.q; list += `<div class="bd-mq">${l.q} четверть</div>`; } const n = l.c ? "" : ++k;
      list += `<button type="button" class="bd-rs${l.c ? " bd-mc" : ""}" onclick="bdMatOpen('${E(String(l.i))}')"><span class="bd-rsi">${l.c ? "✓" : n}</span><span>${E(l.t)}</span></button>`; }
    return `<div class="bd-rf bd-mf"><div class="bd-th"><b>📗 Материалы · ${typeof rusOn === "function" && rusOn() ? "русский · " : ""}1–11 класс</b>${close}</div>
      <div class="bd-mg">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => `<button type="button" class="${x === g ? "on" : ""}" onclick="bdMatG(${x})" ${M.CUR[x] && M.CUR[x].length ? "" : "disabled"}>${x}</button>`).join("")}</div>
      <div class="mut bd-minfo">${E((M.INFO || {})[g] || "")}</div>
      <div class="bd-rl">${list || `<div class="mut">Для этого класса уроков пока нет</div>`}</div></div>`;
  }
  window.bdMatG = (g) => { BD.mat.g = g; BD.mat.li = ""; try { localStorage.setItem("bd_mat_g", g); } catch (e) {} paintPanel(); const p = document.getElementById("bdPanel"); if (p) p.scrollTop = 0; };
  window.bdMatOpen = (li) => { BD.mat.li = li; paintPanel(); const p = document.getElementById("bdPanel"); if (p) p.scrollTop = 0; };
  window.bdMatBack = () => { BD.mat.li = ""; paintPanel(); };
  document.addEventListener("subject", () => { BD.mat.li = ""; try { if (BD.panel === "mat") paintPanel(); } catch (e) {} }); // v123: сменили предмет — список уроков другого предмета
  window.bdMatAns = (v) => { BD.mat.ans = !!v; paintPanel(); };
  window.bdMatNew = () => { const g = BD.mat.g, li = BD.mat.li; const k = g + "-" + li; BD.mat.seeds[k] = (matSeed(g, li) * 48271 + 7919) % 2147483647; paintPanel(); };
  function matCard(part, extra) {
    const g = BD.mat.g, les = matLesson(g, BD.mat.li); if (!les) return null;
    const o = { id: uid16(), k: "mat", g, li: String(les.i), part, lt: matTitle(g, les).slice(0, 200), ...extra };
    return o;
  }
  function placeCard(o, hEst) {
    const A = visArea(); o.w = rnd(Math.min(o.w, Math.max(300, A[2] - A[0] - 50)));
    const [x, y] = freeSpot(o.w, hEst, o.id); o.x = x; o.y = y; put(o); BD.sel = o.id; settle(o.id);
  }
  window.bdMatPut = (what, i) => {
    if (!BD.sheet || !BD.linked) { say("⚠️ Сначала откройте лист доски"); return; }
    const g = BD.mat.g, les = matLesson(g, BD.mat.li); if (!les) { say("⚠️ Урок не найден"); return; }
    const seed = matSeed(g, les.i), ts = matTasks(g, les, seed);
    const tasksCard = (idx) => { const pick = idx == null ? ts.map((_, j) => j) : [idx]; if (!pick.length) return null;
      return matCard("tasks", { w: 600, seed, n: les.n || 6, qs: pick.map((j) => ts[j][0]), ...(idx == null ? {} : { nums: [idx + 1] }) }); };
    const out = [];
    if (what === "th" || what === "all") out.push([matCard("th", { w: 560 }), 260]);
    if ((what === "ex" || what === "all") && les.ex && les.ex.length) out.push([matCard("ex", { w: 560 }), 220]);
    if (what === "tasks" || what === "all") { const c = tasksCard(); if (c) out.push([c, 420]); }
    if (what === "task") { const c = tasksCard(i); if (c) out.push([c, 160]); }
    if (!out.length) { say("⚠️ Нечего добавить"); return; }
    // карточки урока — столбиком в порядке чтения: следующая встаёт под предыдущей, когда та уже отрисована и её высота известна
    const chain = (j, prev) => { if (j >= out.length) { if (prev) showObj(BD.objs.get(prev.id) || prev); if (BD.panel === "mat") paintPanel(); return; } const [o, h] = out[j];
      if (!prev) { placeCard(o, h); setTimeout(() => chain(j + 1, o), 450); return; }
      const P = BD.objs.get(prev.id); if (P) P._bbox = null; const b = P ? bbox(P) : null; const A = visArea(); o.w = rnd(Math.min(o.w, Math.max(300, A[2] - A[0] - 50)));
      if (b) { o.x = b[0]; o.y = rnd(b[3] + GAP); let hb; for (let k = 0; k < 100 && (hb = hits([o.x, o.y, o.x + o.w, o.y + h], o.id)); k++) o.y = rnd(hb[3] + GAP); put(o); BD.sel = o.id; settle(o.id); }
      else placeCard(o, h);
      setTimeout(() => chain(j + 1, o), 450); };
    chain(0, null);
    say(what === "all" ? "Урок на доске" : what === "th" ? "Теория на доске" : what === "ex" ? "Примеры на доске" : what === "tasks" ? `Задания на доске (${ts.length})` : `Задание ${i + 1} на доске`);
    paintPanel(); if (innerWidth < 760) { BD.panel = ""; paintPanel(); }
  };
  // для самопроверки: отрисовать карточку вне доски
  BD._matProbe = (o) => { const el = document.createElement("div"); el.className = "bd-o bd-mat"; el.style.cssText = "position:absolute;left:-6000px;top:0;width:" + (o.w || 600) + "px"; document.body.appendChild(el);
    fillMatEl(el, o); try { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch (e) {}
    const r = el.getBoundingClientRect(); let bad = 0; el.querySelectorAll("*").forEach((e) => { const q = e.getBoundingClientRect(); if (q.width && (q.right > r.right - 2 || q.left < r.left)) bad++; });
    const raw = /\$[^$\s][^$]*\$/.test(el.textContent), nf = /не найден/.test(el.textContent), figs = el.querySelectorAll("svg").length; el.remove(); return { bad, raw, nf, h: Math.round(r.height), figs }; };
  BD._matApi = { matTasks, matLesson, matLessons, matSeed };

  function panelHTML() {
    if (BD.panel === "shapes") return `<div class="bd-shapes">${SHAPES.map(([s, n]) => `<button type="button" class="${BD.shape === s ? "on" : ""}" onclick="bdShape('${s}')"><canvas class="bd-sc" data-s="${s}" width="44" height="36"></canvas><span>${n}</span></button>`).join("")}</div>`;
    if (BD.panel === "chat") return chatPanelHTML();
    if (BD.panel === "ref") return refPanelHTML();
    if (BD.panel === "mat") return matPanelHTML();
    if (BD.panel === "var") return varPanelHTML();
    if (BD.panel !== "bank") return "";
    const b = BD.bank, meta = typeof window.BK !== "undefined" && window.BK.meta;
    // номера берём из самого банка (meta), чтобы доска не отставала от него; запасной вариант — если meta ещё не загружена
    const metaNums = meta && meta[b.exam] ? Object.keys(meta[b.exam]).map(Number).filter((x) => x > 0).sort((a, c) => a - c) : null;
    if (typeof examFor === "function" && examFor(b.exam) !== b.exam) { b.exam = examFor(b.exam); b.n = 0; } // v120: экзамен текущего предмета
    const N = typeof EXAMS !== "undefined" && EXAMS[b.exam] ? EXAMS[b.exam].nums : b.exam === "oge" ? 25 : b.exam === "base" ? 21 : 20;
    const nums = metaNums && metaNums.length ? metaNums : Array.from({ length: N }, (_, i) => i + 1);
    return `<div class="bd-bk"><div class="bd-th"><b>Задание на доску</b><button type="button" onclick="bdPanel('bank')" aria-label="Закрыть">×</button></div>
      <div class="seg">${(typeof subjExams === "function" ? subjExams() : ["ege", "base", "oge"]).map((k) => `<button type="button" class="${b.exam === k ? "on" : ""}" onclick="bdBankExam('${k}')">${E(typeof examName === "function" ? examName(k) : k)}</button>`).join("")}</div>
      <div class="row"><select onchange="bdBankN(this.value)" aria-label="Номер задания"><option value="0">Номер…</option>${nums.map((n) => `<option value="${n}" ${b.n === n ? "selected" : ""}>№ ${n}</option>`).join("")}</select><input type="search" placeholder="Поиск по тексту или коду" id="bdBkQ" value="${E(b.typing != null ? b.typing : b.q)}" oninput="bdBankQ(this.value)" ${b.n ? "" : "disabled"}></div>${typeSel()}
      <div class="bd-bl" id="bdBkList">${bankListHTML()}</div></div>`;
  }
  function onlineHTML() { const oth = [...new Set(BD.online.filter((u) => u !== BD.me))], n = oth.length, grp = BD.kind === "group";
    let st;
    if (grp) { const names = oth.map(whoName); st = `<span class="bd-on${n ? " yes" : ""}" title="${n ? "Сейчас на листе: " + E(names.join(", ")) : "Кроме вас на листе никого"}"><i></i>${n ? "на листе: " + (n <= 2 ? E(names.join(", ")) : n + " чел.") : "вы одни"}</span>`; }
    else st = `<span class="bd-on${n ? " yes" : ""}" title="${n ? "Собеседник сейчас на этой доске" : "Собеседник не на доске"}"><i></i>${n ? "онлайн" : "не в сети"}</span>`;
    // v119: «Притянуть» — экран собеседника переезжает туда, куда смотрите вы
    const btn = n ? `<button type="button" class="bd-pull" onclick="bdPull()" title="Притянуть ${grp ? "участников" : "собеседника"} к своему экрану: у них откроется то же место доски и тот же масштаб" aria-label="Притянуть к себе">🧲<span> Притянуть</span></button>` : "";
    const menu = BD.pullMenu && n > 1 ? `<div class="bd-pullm" role="menu"><b>Притянуть к себе</b><button type="button" onclick="bdPull('all')">Всех · ${n}</button>${oth.map((id) => `<button type="button" onclick="bdPull('${id}')">${E(whoName(id))}</button>`).join("")}</div>` : "";
    return `<span id="bdOn" class="bd-onw">${st}${btn}${menu}</span>`; }
  window.bdPull = async (who) => {
    if (!BD.sheet || !wrap) return; const oth = [...new Set(BD.online.filter((u) => u !== BD.me))];
    if (!oth.length) { BD.pullMenu = false; paintOnline(); say("Сейчас на листе никого, кроме вас"); return; }
    if (who === undefined && BD.kind === "group" && oth.length > 1) { BD.pullMenu = !BD.pullMenu; paintOnline(); return; }
    BD.pullMenu = false; paintOnline();
    const c = viewCenter(), r = (v) => Math.round(v * 10) / 10, to = who && who !== "all" ? who : undefined;
    try { const res = await api("POST", `/api/board/sheet/${BD.sheet.id}/pull`, { x: r(Math.max(-1e5, Math.min(1e5, c[0]))), y: r(Math.max(-1e5, Math.min(1e5, c[1]))), s: r(V.s) >= 0.15 ? r(V.s) : 0.15, to });
      if (!res.n) say("Не получилось: собеседник уже ушёл с листа");
      else say(to ? `🧲 ${whoName(to)} теперь видит ваш экран` : BD.kind === "group" ? `🧲 Притянули к себе: ${res.n} ${plural(res.n, "участника", "участников", "участников")}` : "🧲 Собеседник теперь видит то же, что и вы"); }
    catch (e) { say("⚠️ " + e.message); }
  };
  // плавный переезд вида; f — функция «куда», вызывается в конце для точной подгонки
  let viewAnim = 0;
  function flyTo(tx, ty, ts) { cancelAnimationFrame(viewAnim); const fx = V.x, fy = V.y, fs = V.s, t0 = performance.now(), D = 450;
    const step = (now) => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3); V.s = fs + (ts - fs) * e; V.x = fx + (tx - fx) * e; V.y = fy + (ty - fy) * e; BD.dirty = true; paintZoom(); if (k < 1) viewAnim = requestAnimationFrame(step); };
    viewAnim = requestAnimationFrame(step); }
  function pulledIn(m) { if (!wrap || m.by === BD.me) return;
    if (!BD.pullBack) BD.pullBack = { x: V.x, y: V.y, s: V.s };
    const pw = BD.panel && innerWidth >= 760 ? 360 : 0, W = Math.max(200, wrap.clientWidth - pw), H = wrap.clientHeight, s = Math.max(0.15, Math.min(6, +m.s || 1));
    flyTo(W / 2 - m.x * s, H / 2 - m.y * s, s);
    let el = document.getElementById("bdPulled"); if (!el) { el = document.createElement("div"); el.id = "bdPulled"; el.className = "bd-pulled"; wrap.appendChild(el); }
    const nm = whoName(m.by); el.innerHTML = `<span title="${E(nm)} показывает вам это место">🧲 <b>${E(String(nm).split(" ")[0] || nm)}</b> показывает это место</span><button type="button" onclick="bdPullBack()">Вернуться</button><button type="button" class="x" onclick="bdPullHide()" aria-label="Скрыть">×</button>`;
    el.classList.add("on"); clearTimeout(pulledIn.t); pulledIn.t = setTimeout(() => { bdPullHide(); }, 8000); }
  window.bdPullHide = () => { const el = document.getElementById("bdPulled"); if (el) el.classList.remove("on"); BD.pullBack = null; };
  window.bdPullBack = () => { const b = BD.pullBack; bdPullHide(); if (b) flyTo(b.x, b.y, b.s); };
  function topHTML() {
    const s = BD.sheet, who = partnerName();
    return `<button type="button" class="bd-back" onclick="bdSheets()" title="К списку листов">←</button>${sheetNav(-1)}<div class="bd-tt1"><b>${E(who)}</b><span class="mut" onclick="bdRename()" title="Переименовать лист">${E(s ? s.title : "")}</span></div>${sheetNav(1)}${onlineHTML()}
      <div class="bd-zoom"><button type="button" onclick="bdZoom(0.8)" aria-label="Уменьшить">−</button><button type="button" id="bdZoom" onclick="bdHome()" title="В начало, 100%">${Math.round(V.s * 100)}%</button><button type="button" onclick="bdZoom(1.25)" aria-label="Увеличить">+</button></div>
      <select class="bd-bg" onchange="bdBg(this.value)" aria-label="Фон" title="Фон">${BGS.map(([k, n]) => `<option value="${k}" ${s && s.bg === k ? "selected" : ""}>${n}</option>`).join("")}</select>
      ${chatBtn()}${callBtn()}${fsBtn()}<button type="button" onclick="bdExport()" title="Сохранить лист картинкой">PNG</button><button type="button" class="del" onclick="bdClear()" title="Очистить лист">${typeof armed !== "undefined" && armed === "bdclear" ? "Точно очистить?" : "Очистить"}</button>`;
  }
  // v114: кнопка звонка в шапке доски
  function callBtn() {
    if (!BD.linked && BD.kind !== "group") return "";
    const c = callNow(), R = window.RTC;
    if (c) return `<button type="button" class="bd-call-btn active" onclick="bdJoinCall()" title="${R && R.joined ? "Вы в звонке" : "Идёт звонок — войти"}">📞 <span id="bdCallTime2">${formatDur(typeof window.callSince === "function" ? window.callSince() : 0)}</span></button>`;
    return `<button type="button" class="bd-call-btn" onclick="bdCall()" title="Позвонить: видеозвонок прямо на доске">📞</button>`;
  }
  // v87: кнопка «без рамки браузера» — браузер разрешает это только по нажатию
  function fsBtn() {
    if (!document.fullscreenEnabled) return "";
    const on = !!document.fullscreenElement;
    return `<button type="button" class="bd-fsb" onclick="bdFs()" title="${on ? "Выйти из полноэкранного режима (Esc)" : "Во весь экран — без рамки браузера"}" aria-label="Полноэкранный режим">${on ? "⤡" : "⛶"}</button>`;
  }
  window.bdFs = function () {
    try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => say("⚠️ Браузер не разрешил полноэкранный режим")); } catch (e) {}
  };
  document.addEventListener("fullscreenchange", () => { const t = document.getElementById("bdTop"); if (t) t.innerHTML = topHTML(); });
  function partnerName() { if (BD.ov && BD.ov.group) return BD.ov.group.title; const o = BD.ov && BD.ov.other; if (!o) return "…"; try { if (!STUD() && window.HW && HW.data) { const l = (HW.data.links || []).find((x) => x.other.id === o.id); const js = l && l.journalSid && typeof stu === "function" ? stu(l.journalSid) : null; if (js) return js.name; } } catch (e) {} return o.name || o.email || "Собеседник"; }

  function sheetsHTML() {
    const ov = BD.ov; if (!ov) return `<div class="card mut">${BD.err ? "⚠️ " + E(BD.err) : "Загружаю…"}</div>`;
    if (ov.group) return groupSheetsHTML(ov);
    const rows = ov.sheets.map((s) => `<div class="card bd-sh"><button type="button" class="bd-sho" onclick="bdOpenSheet('${s.id}')"><b>${E(s.title)}</b><span class="mut">${new Date(s.updated).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></button>${ov.linked ? `<button type="button" class="del" onclick="bdDelSheet('${s.id}')">${typeof armed !== "undefined" && armed === "bds" + s.id ? "Удалить?" : "×"}</button>` : ""}</div>`).join("");
    return `<button type="button" onclick="bdBack()">← Все доски</button><div class="card bd-stuh"><span class="ch-av">${E((partnerName()[0] || "?").toUpperCase())}</span><div style="flex:1"><b style="font-size:17px">${E(partnerName())}</b><div class="mut">${ov.linked ? "Листы доски — по одному на занятие" : "Связь разорвана: листы доступны только для просмотра"}</div></div>${ov.linked ? `<button type="button" class="pri" onclick="bdNewSheet()">+ Новый лист</button>` : ""}</div>
      ${rows || `<div class="card empty"><i>📐</i>Листов пока нет.${ov.linked ? " Создайте первый — например, с датой сегодняшнего занятия." : ""}</div>`}`;
  }
  // ---------- v94: друзья и общие доски ----------
  const AV = (nm, cls = "") => `<span class="ch-av${cls}">${E(((nm || "?")[0] || "?").toUpperCase())}</span>`;
  const ROLE = (r) => (r === "student" ? "ученик" : "репетитор");
  // v101: один список людей — ученики, репетиторы и друзья на одном уровне; у каждого кнопка доски
  function people() { const m = new Map();
    for (const l of (window.HW && HW.data && HW.data.links) || []) if (l.status === "active" && l.other && l.other.id && inSj(l)) { let nm = l.other.name || l.other.email; try { const js = l.journalSid && typeof stuAny === "function" ? stuAny(l.journalSid) : null; if (js) nm = js.name; } catch (e) {} m.set(l.other.id, { id: l.other.id, name: nm, role: l.other.role, code: l.other.code, link: l }); }
    for (const f of (BD.soc.fr && BD.soc.fr.friends) || []) { const o = m.get(f.user.id); if (o) o.fr = f; else m.set(f.user.id, { id: f.user.id, name: f.user.name, role: f.user.role, code: f.user.code, fr: f }); }
    const duo = new Map(); for (const g of BD.soc.gr || []) if (g.members.length === 2) for (const x of g.members) if (m.has(x.id) && !duo.has(x.id)) duo.set(x.id, g);
    return { list: [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")), duo }; }
  function listHTML() {
    if (window.HW && !HW.data && !BD._ll) { BD._ll = 1; api("GET", "/api/link").then((d) => { HW.data = d; BD._ll = 0; rr(); }).catch(() => { BD._ll = 0; }); }
    if (!BD.soc.fr && !BD.soc.busy && !BD.soc.err) socLoad();
    const F = BD.soc.fr, { list, duo } = people();
    const add = `<div class="card bd-add2"><div class="bd-add2h"><b>Доска для занятий</b><div class="mut">Рисуйте вместе с любым человеком из списка${F ? ` · ваш ID: <b class="bd-code">${E(F.me.code)}</b>` : ""}</div></div><input type="text" inputmode="numeric" id="bdFc" placeholder="ID человека: 1234-5678" aria-label="Добавить человека по ID, например 1234-5678" maxlength="9" value="${E(BD.soc.code)}" oninput="BD.soc.code=this.value" onkeydown="if(event.key==='Enter')bdFrAdd()"><button type="button" class="pri" onclick="bdFrAdd()">Добавить</button></div>`;
    const inc = F ? F.incoming.map((r) => `<div class="card bd-row bd-req">${AV(r.user.name)}<span class="bd-nm"><b>${E(r.user.name)}</b><div class="mut">хочет добавить вас · ID ${E(r.user.code)}</div></span><button type="button" class="pri" onclick="bdFr('accept','${r.id}')">Принять</button><button type="button" onclick="bdFr('remove','${r.id}')">Отклонить</button></div>`).join("") : "";
    const out = F ? F.outgoing.map((r) => `<div class="card bd-row bd-out">${AV(r.user.name)}<span class="bd-nm"><b>${E(r.user.name)}</b><div class="mut">заявка отправлена — ждём ответа</div></span><button type="button" onclick="bdFr('remove','${r.id}')">Отменить</button></div>`).join("") : "";
    const tag = (p) => p.role === "tutor" ? `<span class="bd-tag t2">репетитор</span>` : p.link ? `<span class="bd-tag">${STUD() ? "вы его ученик" : "ученик"}</span>` : "";
    const rows = list.map((p) => { const g = duo.get(p.id), open = p.link || g;
      const btn = p.link ? `<button type="button" class="pri" onclick="bdWith('${E(p.id)}')">Открыть доску</button>` : g ? `<button type="button" class="pri" onclick="bdGroup('${g.id}')">Открыть доску</button>` : `<button type="button" class="pri" onclick="bdDuo('${E(p.id)}')">Доска вдвоём</button>`;
      const mo = BD.soc.menu === p.id;
      const menu = mo ? `<div class="bd-menu">${p.link ? `<button type="button" onclick="navGo('hw')">📝 Домашние задания</button><button type="button" onclick="chatWith('${E(p.id)}')">💬 Написать</button>` : !STUD() && p.role === "student" && p.code ? `<button type="button" onclick="bdLinkStu('${E(p.code)}')">🔗 Связать как ученика (для ДЗ)</button>` : ""}${p.fr ? `<button type="button" class="del" onclick="bdFr('remove','${p.fr.id}',1)">${typeof armed !== "undefined" && armed === "bdfr" + p.fr.id ? "Точно убрать?" : "Убрать из списка"}</button>` : ""}${!p.fr && p.link ? `<span class="mut">Связь для ДЗ отключается во вкладке «ДЗ»</span>` : ""}</div>` : "";
      return `<div class="card bd-row${mo ? " on" : ""}">${AV(p.name)}<span class="bd-nm"><b>${E(p.name)}</b>${tag(p)}<div class="mut">ID ${E(p.code || "—")}${open ? "" : " · доски ещё не было"}</div></span>${btn}<button type="button" class="bd-more" onclick="bdMenu('${E(p.id)}')" aria-label="Ещё" title="Ещё">⋯</button>${menu}</div>`; }).join("");
    const empty = F || (window.HW && HW.data) ? `<div class="card empty"><i>👋</i>Пока никого нет. Попросите ученика или друга назвать свой ID и добавьте его в поле выше — он появится здесь, когда примет заявку.</div>` : `<div class="card mut">${BD.soc.err ? "⚠️ " + E(BD.soc.err) : "Загружаю…"}</div>`;
    return `${add}${inc}<div class="bd-sec"><h3>Мои люди</h3></div>${rows || (out ? "" : empty)}${out}${groupsHTML(new Set([...duo.values()].map((g) => g.id)))}`;
  }
  window.bdMenu = (id) => { BD.soc.menu = BD.soc.menu === id ? "" : id; rr(); };
  window.bdDuo = async (id) => { const p = people().list.find((x) => x.id === id); if (!p) return; try { const r = await api("POST", "/api/board/groups", { title: "Доска вдвоём", members: [id] }); BD.soc.gr = null; socLoad(); bdGroup(r.group.id); } catch (e) { say("⚠️ " + e.message); } };
  window.bdLinkStu = async (code) => { try { const r = await api("POST", "/api/link/request", { code: String(code).replace(/\D/g, ""), subj: SJ() }); say(r.accepted ? "✅ Аккаунты связаны — можно задавать ДЗ" : "✅ Заявка на связь отправлена — ученик подтвердит во вкладке «ДЗ»"); BD.soc.menu = ""; if (window.HW) HW.data = null; BD._ll = 0; rr(); } catch (e) { say("⚠️ " + e.message); } };
  async function socLoad() { if (BD.soc.busy) return; BD.soc.busy = 1; try { const [f, g] = await Promise.all([api("GET", "/api/friends"), api("GET", "/api/board/groups")]); BD.soc.fr = f; BD.soc.gr = g.groups; BD.soc.err = ""; } catch (e) { BD.soc.err = e.message; } BD.soc.busy = 0; rr(); }
  window.bdLive = (ev) => { if (ev && (ev.t === "call" || ev.t === "rtc")) { handleCallEvent(ev); return; } if (!ev || (ev.t !== "friend" && ev.t !== "board")) return; if (ev.t === "board" && ev.what === "removed" && BD.kind === "group" && BD.with === ev.id) { say("Вас убрали с этой доски"); bdBack(); return; } if (!BD.with) socLoad(); else if (BD.kind === "group" && !BD.sheet) loadOverview(); };
  /** кого можно позвать: друзья + связанные ученики/репетиторы (без повторов) */
  function candidates() { const m = new Map(); for (const f of (BD.soc.fr && BD.soc.fr.friends) || []) m.set(f.user.id, { id: f.user.id, name: f.user.name, role: f.user.role, tag: "друг" });
    for (const l of (window.HW && HW.data && HW.data.links) || []) if (l.status === "active" && l.other && l.other.id && !m.has(l.other.id)) m.set(l.other.id, { id: l.other.id, name: l.other.name || l.other.email, role: l.other.role, tag: l.other.role === "student" ? "ваш ученик" : "ваш репетитор" });
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")); }
  function pickHTML(list, sel, fn) { if (!list.length) return `<div class="mut">Пока некого позвать: добавьте друзей по ID ниже${STUD() ? "" : " или свяжите учеников во вкладке «ДЗ»"}.</div>`;
    return `<div class="bd-pick">${list.map((c) => `<label class="bd-pk${sel.has(c.id) ? " on" : ""}"><input type="checkbox" ${sel.has(c.id) ? "checked" : ""} onchange="${fn}('${E(c.id)}',this.checked)">${AV(c.name)}<span><b>${E(c.name)}</b><span class="mut">${E(c.tag)} · ${ROLE(c.role)}</span></span></label>`).join("")}</div>`; }
  function groupsHTML(skip) { const G = BD.soc.gr && BD.soc.gr.filter((g) => !(skip && skip.has(g.id))); const gf = BD.soc.gform;
    const form = gf ? `<div class="card bd-gf"><b>Новая доска на несколько человек</b><input type="text" id="bdGt" maxlength="80" placeholder="Название, например «Подготовка к ОГЭ, 9 Б»" value="${E(gf.title)}" oninput="BD.soc.gform.title=this.value"><div class="mut">Кого позвать (потом можно добавить ещё):</div>${pickHTML(candidates(), gf.sel, "bdGPick")}<div class="row"><button type="button" class="pri" onclick="bdGCreate()">Создать</button><button type="button" onclick="BD.soc.gform=null;bdRR()">Отмена</button></div></div>` : "";
    const rows = (G || []).map((g) => `<button type="button" class="card bd-pr" onclick="bdGroup('${g.id}')"><span class="bd-gav">${g.members.slice(0, 3).map((m) => AV(m.name)).join("")}</span><span style="flex:1;min-width:0"><b>${E(g.title)}</b><div class="mut">${g.members.length} ${plural(g.members.length, "участник", "участника", "участников")}${g.mine ? " · вы создатель" : ""}${g.sheets ? " · листов: " + g.sheets : ""}</div></span><span class="hw-go">›</span></button>`).join("");
    return `<div class="bd-sec"><h3>Доски на несколько человек</h3></div>${G == null ? "" : rows}${form}${gf ? "" : `<button type="button" class="card bd-newg" onclick="bdGForm()">＋ Новая доска на несколько человек</button>`}`; }
  function friendsHTML() { const F = BD.soc.fr; if (!F) return "";
    const inc = F.incoming.map((r) => `<div class="card bd-fr">${AV(r.user.name)}<span style="flex:1;min-width:0"><b>${E(r.user.name)}</b><div class="mut">${ROLE(r.user.role)} · ID ${E(r.user.code)} · хочет добавить вас в друзья</div></span><button type="button" class="pri" onclick="bdFr('accept','${r.id}')">Принять</button><button type="button" onclick="bdFr('remove','${r.id}')">Отклонить</button></div>`).join("");
    const out = F.outgoing.map((r) => `<div class="card bd-fr">${AV(r.user.name)}<span style="flex:1;min-width:0"><b>${E(r.user.name)}</b><div class="mut">заявка отправлена — ждём ответа</div></span><button type="button" onclick="bdFr('remove','${r.id}')">Отменить</button></div>`).join("");
    const fr = F.friends.map((r) => `<div class="card bd-fr">${AV(r.user.name)}<span style="flex:1;min-width:0"><b>${E(r.user.name)}</b><div class="mut">${ROLE(r.user.role)} · ID ${E(r.user.code)}</div></span><button type="button" class="del" onclick="bdFr('remove','${r.id}',1)">${typeof armed !== "undefined" && armed === "bdfr" + r.id ? "Удалить?" : "×"}</button></div>`).join("");
    return `<div class="bd-sec"><h3>Друзья</h3></div>
      <div class="card bd-add"><div class="mut">Ваш ID: <b class="bd-code">${E(F.me.code)}</b> — скажите его другу, чтобы он вас добавил. Или введите ID друга:</div><div class="row"><input type="text" inputmode="numeric" id="bdFc" placeholder="1234-5678" maxlength="9" value="${E(BD.soc.code)}" oninput="BD.soc.code=this.value" onkeydown="if(event.key==='Enter')bdFrAdd()"><button type="button" class="pri" onclick="bdFrAdd()">Добавить в друзья</button></div><div class="mut" style="font-size:12.5px">Человек появится в друзьях, когда примет заявку. Найти вас можно только по ID — по имени и почте поиска нет.</div></div>
      ${inc}${out}${fr || (inc || out ? "" : `<div class="mut" style="padding:4px 2px">Друзей пока нет.</div>`)}`; }
  function groupSheetsHTML(ov) { const g = ov.group, inv = BD.soc.inv, own = g.mine;
    const mem = g.members.map((m) => `<span class="bd-mb${m.owner ? " own" : ""}" title="${E(ROLE(m.role))}${m.owner ? " · создатель" : ""}">${AV(m.name)}${E(m.name)}${m.owner ? " ★" : ""}${own && !m.owner ? `<button type="button" onclick="bdGRemove('${m.id}')" aria-label="Убрать ${E(m.name)}" title="Убрать с доски">${typeof armed !== "undefined" && armed === "bdgr" + m.id ? "убрать?" : "×"}</button>` : ""}</span>`).join("");
    const left = candidates().filter((c) => !g.members.some((m) => m.id === c.id));
    const invHTML = inv ? `<div class="card bd-gf"><b>Позвать на доску</b>${pickHTML(left, inv, "bdIPick")}<div class="row"><button type="button" class="pri" onclick="bdGInvite()" ${inv.size ? "" : "disabled"}>Позвать${inv.size ? " (" + inv.size + ")" : ""}</button><button type="button" onclick="BD.soc.inv=null;bdRR()">Отмена</button></div></div>` : "";
    const rows = ov.sheets.map((s) => `<div class="card bd-sh"><button type="button" class="bd-sho" onclick="bdOpenSheet('${s.id}')"><b>${E(s.title)}</b><span class="mut">${new Date(s.updated).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></button><button type="button" class="del" onclick="bdDelSheet('${s.id}')">${typeof armed !== "undefined" && armed === "bds" + s.id ? "Удалить?" : "×"}</button></div>`).join("");
    return `<button type="button" onclick="bdBack()">← Все доски</button>
      <div class="card bd-stuh bd-gh"><span class="bd-gav">${g.members.slice(0, 3).map((m) => AV(m.name)).join("")}</span><div style="flex:1;min-width:0"><b style="font-size:17px">${E(g.title)}</b><div class="mut">Общая доска · ${g.members.length} ${plural(g.members.length, "участник", "участника", "участников")} · все рисуют одновременно</div></div><button type="button" class="pri" onclick="bdNewSheet()">+ Новый лист</button></div>
      <div class="card bd-mem"><div class="bd-mbs">${mem}</div><div class="row">${own ? `<button type="button" onclick="bdGInv()">+ Позвать</button><button type="button" onclick="bdGRename()">Переименовать</button><button type="button" class="del" onclick="bdGDelete()">${typeof armed !== "undefined" && armed === "bdgdel" ? "Удалить доску со всеми листами?" : "Удалить доску"}</button>` : `<button type="button" class="del" onclick="bdGLeave()">${typeof armed !== "undefined" && armed === "bdgleave" ? "Точно выйти?" : "Выйти из доски"}</button>`}</div></div>
      ${invHTML}${rows || `<div class="card empty"><i>📐</i>Листов пока нет. Создайте первый — его увидят все участники.</div>`}`; }
  const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c; };
  window.bdRR = () => rr();
  window.bdGroup = (id) => { closeStream(); BD.with = id; BD.kind = "group"; BD.sheet = null; BD.ov = null; BD.soc.inv = null; BD.objs.clear(); if (typeof navGo === "function" && (typeof tab === "undefined" || tab !== "board")) navGo("board"); loadOverview(); };
  window.bdGForm = () => { BD.soc.gform = { title: "", sel: new Set() }; rr(); setTimeout(() => { const el = document.getElementById("bdGt"); if (el) el.focus(); }, 0); };
  window.bdGPick = (id, on) => { const s = BD.soc.gform && BD.soc.gform.sel; if (!s) return; on ? s.add(id) : s.delete(id); rr(); };
  window.bdIPick = (id, on) => { const s = BD.soc.inv; if (!s) return; on ? s.add(id) : s.delete(id); rr(); };
  window.bdGCreate = async () => { const gf = BD.soc.gform; if (!gf) return; if (!gf.title.trim()) { say("Введите название доски"); return; } try { const r = await api("POST", "/api/board/groups", { title: gf.title.trim(), members: [...gf.sel] }); BD.soc.gform = null; say("Общая доска создана"); bdGroup(r.group.id); } catch (e) { say("⚠️ " + e.message); } };
  window.bdGInv = () => { if (!BD.soc.fr) socLoad(); BD.soc.inv = new Set(); rr(); };
  window.bdGInvite = async () => { const s = BD.soc.inv; if (!s || !s.size) return; try { BD.ov = { ...BD.ov, ...(await api("POST", `/api/board/group/${BD.with}/members`, { add: [...s] })) }; BD.soc.inv = null; say("Позвали на доску"); rr(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdGRemove = async (uid) => { if (!armOk("bdgr" + uid, rr)) return; try { BD.ov = { ...BD.ov, ...(await api("POST", `/api/board/group/${BD.with}/members`, { remove: uid })) }; rr(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdGRename = async () => { const t = prompt("Название общей доски:", BD.ov.group.title); if (t === null || !t.trim()) return; try { BD.ov = { ...BD.ov, ...(await api("POST", `/api/board/group/${BD.with}/title`, { title: t.trim().slice(0, 80) })) }; rr(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdGDelete = async () => { if (!armOk("bdgdel", rr)) return; try { await api("DELETE", "/api/board/group/" + BD.with); say("Доска удалена"); bdBack(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdGLeave = async () => { if (!armOk("bdgleave", rr)) return; try { await api("POST", `/api/board/group/${BD.with}/leave`); say("Вы вышли из доски"); bdBack(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdFrAdd = async () => { const c = BD.soc.code.replace(/\D/g, ""); if (c.length !== 8) { say("ID — это 8 цифр, например 1234-5678"); return; } try { const r = await api("POST", "/api/friends/request", { code: c }); BD.soc.code = ""; say(r.accepted ? "Теперь вы друзья" : "Заявка отправлена" + (r.user ? ": " + r.user.name : "")); socLoad(); } catch (e) { say("⚠️ " + e.message); } };
  window.bdFr = async (what, id, arm) => { if (arm && !armOk("bdfr" + id, rr)) return; try { await api("POST", "/api/friends/" + what, { id }); if (what === "accept") say("Теперь вы друзья"); socLoad(); if (typeof window.refreshPlan === "function") window.refreshPlan(); } catch (e) { say("⚠️ " + e.message); } };

  // v49: «На доску» из домашнего задания — открывает доску с этим собеседником и ставит задание на последний лист (или создаёт лист)
  window.bdFromHw = (taskId) => {
    const other = window.HW && HW.cur && HW.cur.other && HW.cur.other.id; if (!other || !taskId) { say("Не удалось определить собеседника"); return; }
    BD.pending = { bank: taskId, exam: exOf(taskId) }; bdWith(other);
  };
  async function afterOverview() {
    const pd = BD.pending; if (!pd || !BD.ov) return;
    if (!BD.ov.linked) { BD.pending = null; say("Связь разорвана — на доску поставить нельзя"); return; }
    try { let id = BD.ov.sheets[0] && BD.ov.sheets[0].id; if (!id) { const r = await api("POST", ovUrl(), { title: new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long" }) }); BD.ov.sheets.unshift(r.sheet); id = r.sheet.id; } await openSheet(id); }
    catch (e) { BD.pending = null; say("⚠️ " + e.message); }
  }
  function placePending() { const pd = BD.pending; if (!pd || !BD.sheet) return; BD.pending = null; BD.bank.exam = pd.exam; setTimeout(() => { bdAddTask(pd.bank); }, 50); }

  // строка в карточке ученика журнала («Ученики»): доска и чат, если аккаунт ученика связан
  window.bdJournalRow = function (sid) {
    if (STUD()) return "";
    if (!window.HW || !HW.data) { if (!BD._ll) { BD._ll = 1; api("GET", "/api/link").then((d) => { if (window.HW) HW.data = d; BD._ll = 0; if (typeof tab !== "undefined" && tab === "students" && typeof render === "function") render(); }).catch(() => { BD._ll = 0; }); } return ""; }
    const l = (HW.data.links || []).find((x) => x.status === "active" && x.journalSid === sid);
    if (!l) return `<div class="mut" style="margin-top:10px;font-size:13px">Доска и сообщения появятся, когда вы свяжете аккаунт ученика во вкладке «ДЗ» и привяжете его к этой карточке.</div>`;
    if (!inSj(l)) return `<div class="row" style="margin-top:10px;gap:6px;align-items:center"><span class="mut" style="font-size:13px">Аккаунт ученика ещё не записан на этот предмет — доски и ДЗ по нему нет.</span><button onclick="hwSubj('${E(l.id)}','${SJ()}',true)">Записать и сюда</button><button onclick="chatWith('${E(l.other.id)}')">💬 Написать</button></div>`;
    return `<div class="row" style="margin-top:10px;gap:6px"><button class="pri" onclick="bdWith('${E(l.other.id)}')">🖊 Доска</button><button onclick="chatWith('${E(l.other.id)}')">💬 Написать</button><button onclick="navGo('hw');setTimeout(()=>hwStudent('${E(l.id)}'),0)">📝 Домашние задания</button></div>`;
  };

  // ---------- v151: чат на доске ----------
  // Это не отдельная переписка, а окно в обычные «Сообщения» (/api/chat): всё, что написано на уроке, остаётся в общей ленте.
  // С кем чат: на доске пары — второй участник; на общей доске — те её участники, с кем у меня связь «репетитор–ученик» (если таких несколько — выбор сверху).
  // Права проверяет сервер чата: писать и читать можно только в своей переписке.
  const CU = window.chatUtil || { linkify: E, tm: (t) => new Date(t).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }), dayLabel: (t) => new Date(t).toLocaleDateString("ru-RU"), sameDay: (a, b) => new Date(a).toDateString() === new Date(b).toDateString() };
  const BC = BD.chat = { key: "", cands: null, partner: "", msgs: [], more: false, linked: true, loaded: false, loading: false, err: "", draft: "", sending: false, unread: 0, tick: 0 };
  const bcKey = () => BD.kind + ":" + BD.with;
  const bcLive = () => !!BD.sheet && typeof tab !== "undefined" && tab === "board";
  const bcShown = () => BD.panel === "chat" && bcLive();
  const bcCand = (id) => (BC.cands || []).find((c) => c.id === id) || null;
  const bcCount = () => { BC.unread = (BC.cands || []).reduce((n, c) => n + (c.unread || 0), 0); };
  const MOBI = () => /Mobi|Android/i.test(navigator.userAgent);
  function bcReset() { Object.assign(BC, { key: bcKey(), cands: null, partner: "", msgs: [], more: false, linked: true, loaded: false, loading: false, err: "", draft: "", unread: 0 }); }
  /** кто из участников доски — мой собеседник в «Сообщениях», и сколько от него непрочитанного */
  async function bcResolve() {
    if (BC.key !== bcKey()) bcReset();
    const key = BC.key;
    try {
      const r = await api("GET", "/api/chat"); if (key !== bcKey()) return;
      const ids = BD.kind === "group" ? ((BD.ov && BD.ov.group && BD.ov.group.members) || []).map((m) => m.id).filter((id) => id !== BD.me) : BD.with ? [BD.with] : [];
      const cands = [];
      for (const id of ids) { const d = (r.dialogs || []).find((x) => x.other.id === id); if (d) cands.push({ id, name: BD.kind === "pair" ? partnerName() : d.other.name || d.other.email || "Собеседник", role: d.other.role, linked: d.linked, unread: d.unread || 0 }); }
      const before = BC.unread, sig = JSON.stringify((BC.cands || []).map((c) => [c.id, c.unread, c.linked]));
      BC.cands = cands; BC.err0 = "";
      if (!bcCand(BC.partner)) { const p = cands.find((c) => c.unread) || cands.find((c) => c.linked) || cands[0]; if ((p ? p.id : "") !== BC.partner) { BC.partner = p ? p.id : ""; BC.msgs = []; BC.loaded = false; BC.more = false; } }
      if (bcShown() && !document.hidden) { const c = bcCand(BC.partner); if (c) c.unread = 0; } // открытую ленту читают — её счётчик не показываем
      bcCount(); paintChatBtn();
      if (BC.unread > before && !bcShown()) bcNotify(cands.filter((c) => c.unread));
      return sig !== JSON.stringify(cands.map((c) => [c.id, c.unread, c.linked]));
    } catch (e) { if (BC.cands === null) BC.err0 = e.message || "Не загрузилось"; }
  }
  function bcNotify(L) { if (!L.length) return; toast(`💬 ${L.length === 1 ? L[0].name : "Чат"}: новое сообщение`); }
  async function bcSync() { const fresh = BC.cands === null || BC.key !== bcKey(), ch = await bcResolve(); if (!bcShown()) return; if (BC.partner && !BC.loaded && !BC.loading) bcLoad(); else if (ch || fresh) bcPaint(); }
  async function bcLoad() {
    const id = BC.partner; if (!id) return; BC.loading = true; BC.err = ""; bcPaint();
    try { const r = await api("GET", "/api/chat/" + id); if (id !== BC.partner) return; BC.msgs = r.messages; BC.more = r.more; BC.linked = r.linked; BC.loaded = true; bcRead(id); }
    catch (e) { if (id !== BC.partner) return; BC.err = e.message || "Не загрузилось"; }
    BC.loading = false; bcPaint(); bcDown(true);
  }
  /** новые сообщения открытой ленты (по сигналу сервера и раз в 5 секунд — на случай обрыва потока) */
  async function bcPull() {
    const id = BC.partner; if (!id || !BC.loaded || BC.pulling) return; BC.pulling = true;
    try {
      const last = BC.msgs.length ? BC.msgs[BC.msgs.length - 1].id : 0, r = await api("GET", `/api/chat/${id}?after=${last}`);
      if (id === BC.partner) { const was = BC.linked; BC.linked = r.linked; if (bcAdd(r.messages)) { bcPaintMsgs(); bcDown(); } if (was !== r.linked) bcPaint(); bcRead(id); }
    } catch (e) {}
    BC.pulling = false;
  }
  function bcAdd(list) { const have = new Set(BC.msgs.map((m) => m.id)); const add = (list || []).filter((m) => !have.has(m.id)); if (!add.length) return false; BC.msgs.push(...add); BC.msgs.sort((a, b) => a.id - b.id); return true; }
  function bcRead(id) { const c = bcCand(id); if (c && c.unread) { c.unread = 0; bcCount(); paintChatBtn(); bcPaintWho(); } if (typeof window.refreshPlan === "function" && !(document.activeElement && document.activeElement.id === "bcIn")) window.refreshPlan(); }
  async function bcOpen() {
    bcAvoidCall(); await bcResolve(); if (!bcShown()) return;
    if (BC.partner && !BC.loaded) await bcLoad(); else { bcPaint(); bcDown(true); bcPull(); }
    const t = document.getElementById("bcIn"); if (t && bcShown() && !MOBI()) t.focus({ preventScroll: true });
  }
  // сигнал сервера (live.js): { t: "chat", what: "msg" | "del", from, id? } — без текста
  window.bdChatLive = (ev) => {
    if (!ev || ev.t !== "chat" || !bcLive()) return;
    if (ev.what === "del") { if (BC.msgs.some((m) => m.id === ev.id)) { BC.msgs = BC.msgs.filter((m) => m.id !== ev.id); bcPaintMsgs(); } else if (!bcShown()) bcSync(); return; }
    const c = bcCand(ev.from); if (!c) { if (BC.cands === null || BD.kind === "group") bcSync(); return; }
    if (bcShown() && BC.partner === ev.from && !document.hidden) { bcPull(); return; }
    c.unread = (c.unread || 0) + 1; bcCount(); paintChatBtn(); if (bcShown()) bcPaintWho(); else bcNotify([c]);
  };
  setInterval(() => { if (!bcLive() || document.hidden) return; BC.tick++; if (bcShown() && BC.partner) bcPull(); if (BC.tick % 6 === 0 && (!bcShown() || (BC.cands || []).length !== 1)) bcSync(); }, 5000);
  document.addEventListener("visibilitychange", () => { if (document.hidden || !bcLive()) return; if (bcShown() && BC.partner) bcPull(); else bcSync(); });

  // действия
  window.bdChat = () => bdPanel("chat");
  window.bdChatWho = (id) => { if (id === BC.partner || !bcCand(id)) return; const t = document.getElementById("bcIn"); if (t) t.value = ""; Object.assign(BC, { partner: id, msgs: [], more: false, loaded: false, draft: "", err: "" }); bcLoad().then(() => { const n = document.getElementById("bcIn"); if (n && !MOBI()) n.focus({ preventScroll: true }); }); };
  window.bdChatDraft = (t) => { BC.draft = t.value; bcGrow(t); };
  // Enter — отправить, Shift+Enter — новая строка (на телефоне Enter — новая строка, отправка кнопкой — как в «Сообщениях»). Клавиши до доски не доходят: «p», «e», пробел и Delete остаются текстом.
  window.bdChatKey = (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter" && !ev.isComposing && ((!ev.shiftKey && !MOBI()) || ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); bdChatSend(); }
    else if (ev.key === "Escape") { ev.preventDefault(); bdPanel("chat"); }
  };
  window.bdChatSend = async () => {
    const t = document.getElementById("bcIn"), text = (t ? t.value : BC.draft || "").trim(), id = BC.partner; if (!text || BC.sending || !id) { if (t) t.focus(); return; }
    BC.sending = true; const b = document.getElementById("bcSend"); if (b) b.disabled = true;
    try {
      const r = await api("POST", "/api/chat/" + id, { text });
      if (id === BC.partner) { bcAdd([r.message]); BC.draft = ""; const n = document.getElementById("bcIn"); if (n) { n.value = ""; bcGrow(n); } bcPaintMsgs(); bcDown(true); }
    } catch (e) { toast("⚠️ " + (e.message || "Не отправилось")); if (e.status === 403) bcPull(); }
    BC.sending = false; const b2 = document.getElementById("bcSend"); if (b2) b2.disabled = false; const n = document.getElementById("bcIn"); if (n && bcShown()) n.focus({ preventScroll: true });
  };
  window.bdChatMore = async () => { const id = BC.partner; if (!id || !BC.msgs.length) return; try { const r = await api("GET", `/api/chat/${id}?before=${BC.msgs[0].id}`); if (id !== BC.partner) return; const el = document.getElementById("bcMsgs"), at = el ? el.scrollHeight - el.scrollTop : 0; bcAdd(r.messages); BC.more = r.more; bcPaintMsgs(); if (el) el.scrollTop = el.scrollHeight - at; } catch (e) { toast("⚠️ " + (e.message || "Не загрузилось")); } };

  // вид
  const CHAT_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.5a8 8 0 01-11.9 7L4 20l1.4-4.3A8 8 0 1120.5 11.5z"/></svg>';
  function chatBtn() { const n = BC.key === bcKey() ? BC.unread : 0, on = BD.panel === "chat"; return `<button type="button" id="bdChatBtn" class="bd-chat-btn${on ? " on" : ""}${n ? " un" : ""}" onclick="bdChat()" title="${on ? "Закрыть чат" : "Чат: написать сообщение или отправить ссылку"}" aria-label="Чат${n ? ", непрочитанных: " + n : ""}" aria-pressed="${on}">${CHAT_SVG}<span>Чат</span>${n ? `<b class="bc-n">${n > 99 ? "99+" : n}</b>` : ""}</button>`; }
  function paintChatBtn() { const el = document.getElementById("bdChatBtn"); if (el) el.outerHTML = chatBtn(); }
  function bcGrow(t) { t.style.height = "auto"; t.style.height = Math.min(120, t.scrollHeight + 2) + "px"; }
  function bcDown(force) { const el = document.getElementById("bcMsgs"); if (!el) return; if (force || el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight; }
  function bcMsgsHTML() {
    if (BC.loading || (BC.partner && !BC.loaded && !BC.err)) return `<div class="mut bc-note">Загружаю…</div>`;
    if (BC.err) return `<div class="bc-note" style="color:var(--bad)">⚠️ ${E(BC.err)} <button type="button" onclick="bdChatRetry()">Повторить</button></div>`;
    if (!BC.msgs.length) return `<div class="ch-empty"><i>👋</i>Сообщений пока нет. Напишите первым — например, отправьте ссылку на материал.</div>`;
    let out = BC.more ? `<div class="ch-moreb"><button type="button" onclick="bdChatMore()">Показать более ранние</button></div>` : "", prev = 0;
    for (const m of BC.msgs) {
      if (!prev || !CU.sameDay(prev, m.at)) out += `<div class="ch-day"><span>${E(CU.dayLabel(m.at))}</span></div>`; prev = m.at;
      out += `<div class="ch-m${m.mine ? " me" : ""}"><div class="ch-b">${CU.linkify(m.text)}${m.hw ? `<a class="ch-hw" href="#/hw/${E(m.hw)}">📝 к заданию</a>` : ""}<span class="ch-t">${E(CU.tm(m.at))}</span></div></div>`;
    }
    return out;
  }
  window.bdChatRetry = () => { bcLoad(); };
  function bcWhoHTML() { const L = BC.cands || []; return L.length > 1 ? L.map((c) => `<button type="button" class="${c.id === BC.partner ? "on" : ""}" onclick="bdChatWho('${E(c.id)}')">${E(c.name)}${c.unread && c.id !== BC.partner ? `<b class="bc-n">${c.unread}</b>` : ""}</button>`).join("") : ""; }
  function bcPaintWho() { const el = document.getElementById("bcWho"); if (el) el.innerHTML = bcWhoHTML(); }
  function chatPanelHTML() {
    if (BC.key !== bcKey()) bcReset();
    setTimeout(() => { const t = document.getElementById("bcIn"); if (t) bcGrow(t); bcDown(true); bcAvoidCall(); }, 0);
    const x = `<button type="button" class="bc-x" onclick="bdChat()" aria-label="Закрыть чат" title="Закрыть чат (Esc)">×</button>`;
    if (BC.cands === null) return `<div class="bd-chat"><div class="bc-h"><div class="bc-ht"><b>Чат</b></div>${x}</div><div class="${BC.err0 ? "bc-note" : "mut bc-note"}">${BC.err0 ? "⚠️ " + E(BC.err0) : "Загружаю…"}</div></div>`;
    if (!BC.cands.length) {
      const why = BD.kind === "group" ? (STUD() ? "На этой доске нет вашего репетитора." : "На этой доске нет ваших учеников.") + " Чат работает между репетитором и его учеником — на доске с ним он появится сам." : "Связь с собеседником разорвана, переписки с ним нет. Свяжите аккаунты во вкладке «ДЗ» — и чат заработает.";
      return `<div class="bd-chat"><div class="bc-h"><div class="bc-ht"><b>Чат</b></div>${x}</div><div class="ch-empty"><i>💬</i><b>Здесь писать некому</b>${why}</div></div>`;
    }
    const c = bcCand(BC.partner) || BC.cands[0], linked = BC.loaded ? BC.linked : c.linked;
    const head = `<div class="bc-h"><span class="ch-av">${E((c.name[0] || "?").toUpperCase())}</span><div class="bc-ht"><b>${E(c.name)}</b><span class="mut">${c.role === "student" ? "Ученик" : "Репетитор"}${linked ? "" : " · связь разорвана"}</span></div>${x}</div>`;
    const who = BC.cands.length > 1 ? `<div class="bc-who" id="bcWho">${bcWhoHTML()}</div>` : "";
    const foot = linked ? `<div class="ch-in bc-in"><textarea id="bcIn" rows="1" maxlength="4000" placeholder="Сообщение или ссылка…" aria-label="Сообщение" oninput="bdChatDraft(this)" onkeydown="bdChatKey(event)" onkeyup="event.stopPropagation()">${E(BC.draft || "")}</textarea><button type="button" class="pri ch-send" id="bcSend" onclick="bdChatSend()" aria-label="Отправить" title="Отправить (Enter)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12L20 4l-4 16-4-7z"/></svg></button></div><div class="ch-hint bc-hint mut">Enter — отправить, Shift+Enter — новая строка. Переписка сохранится в «Сообщениях».</div>`
      : `<div class="ch-in off mut">Связь разорвана — писать нельзя. Свяжите аккаунты заново во вкладке «ДЗ».</div>`;
    return `<div class="bd-chat">${head}${who}<div class="ch-msgs bc-msgs" id="bcMsgs" aria-live="polite">${bcMsgsHTML()}</div>${foot}</div>`;
  }
  function bcPaintMsgs() { const el = document.getElementById("bcMsgs"); if (el) el.innerHTML = bcMsgsHTML(); else bcPaint(); }
  /** перерисовать панель чата целиком, не теряя набранный текст, курсор и фокус */
  function bcPaint() {
    const el = document.getElementById("bdPanel"); if (!el || BD.panel !== "chat") return;
    const t = document.getElementById("bcIn"), foc = !!t && document.activeElement === t, sel = t ? [t.selectionStart, t.selectionEnd] : null; if (t) BC.draft = t.value;
    const m = document.getElementById("bcMsgs"), near = !m || m.scrollHeight - m.scrollTop - m.clientHeight < 160, top = m ? m.scrollTop : 0;
    el.innerHTML = chatPanelHTML();
    const n = document.getElementById("bcIn"); if (n) { bcGrow(n); if (foc) { n.focus({ preventScroll: true }); try { n.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
    const m2 = document.getElementById("bcMsgs"); if (m2) m2.scrollTop = near ? m2.scrollHeight : top;
  }
  // окно звонка (call.js) на телефоне прижато к низу экрана — поднимаем над ним низ панели чата, чтобы поле ввода не оказалось под видео
  function bcAvoidCall() {
    const p = document.getElementById("bdPanel"); if (!p) return; const v = document.getElementById("vcBox"); let lift = 0;
    if (v && BD.panel === "chat" && innerWidth <= 640) { const b = p.parentElement.getBoundingClientRect().bottom, r = v.getBoundingClientRect(); if (r.height && r.top < b) lift = Math.round(b - r.top + 8); }
    p.style.bottom = lift ? lift + "px" : "";
  }
  new MutationObserver(() => { if (document.getElementById("bdPanel")) bcAvoidCall(); }).observe(document.body, { childList: true });
  addEventListener("resize", () => { if (bcLive()) bcAvoidCall(); });

  window.vBoard = function () {
    if (!BD.with) return listHTML();
    if (!BD.sheet) { if (!BD.ov && !BD.loading && !BD.err) loadOverview(); return sheetsHTML(); }
    setTimeout(mount, 0);
    return `<div class="bd-wrap bd-full${PANEL_WIDE() ? " withPanel" : ""}"><div class="bd-top" id="bdTop">${topHTML()}</div><div class="bd-body"><div class="bd-tools" id="bdTools">${toolsHTML()}</div><div class="bd-cv" id="bdCv"><div class="bd-ov" id="bdOv"></div><div id="bdPop"></div></div><div class="bd-panel${BD.panel ? " open" : ""}" id="bdPanel">${panelHTML()}</div></div></div>`;
  };
  function mount() {
    wrap = document.getElementById("bdCv"); if (!wrap || cv && wrap.contains(cv)) { if (cv) BD.dirty = true; return; }
    cv = document.createElement("canvas"); cv.className = "bd-canvas"; wrap.prepend(cv); ctx = cv.getContext("2d"); ov = document.getElementById("bdOv");
    edl = document.createElement("div"); edl.className = "bd-edit"; wrap.appendChild(edl);
    selBar = document.createElement("div"); selBar.className = "bd-selbar"; selBar.id = "bdSelBar"; wrap.appendChild(selBar);
    for (const o of BD.objs.values()) o._el = null; ovDirty = true; paintOverlay();
    cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp); cv.addEventListener("wheel", onWheel, { passive: false }); cv.addEventListener("dblclick", onDbl); cv.addEventListener("contextmenu", (e) => e.preventDefault()); wrap.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); const [x, y] = toWorld(e.clientX - r.left, e.clientY - r.top); sendPtr(x, y, false, BD.tool === "laser" ? undefined : "c"); }); wrap.addEventListener("pointerleave", () => sendPtr(0, 0, true));
    wrap.addEventListener("dragover", (e) => e.preventDefault()); wrap.addEventListener("drop", onDrop);
    cv.style.touchAction = "none"; invalidate(); if (!raf) loop(); paintShapeIcons(); drawMode();
    new ResizeObserver(() => { BD.dirty = true; }).observe(wrap);
  }
  function paintShapeIcons() { document.querySelectorAll("canvas.bd-sc").forEach((c) => { const g = c.getContext("2d"); g.clearRect(0, 0, 44, 36); g.strokeStyle = getComputedStyle(c).color; g.lineWidth = 1.5; g.lineCap = "round"; g.lineJoin = "round"; shapePath({ s: c.dataset.s, x: 5, y: 5, w: 34, h: 26, lw: 1.5 }, g); }); }
  const _pp = paintPanel; paintPanel = function () { _pp(); paintShapeIcons(); }; void shapeIcon;
  // открытие по адресу: при загрузке и при переходе по ссылке вида #/board/<собеседник>/<лист> внутри приложения
  if (BD.with) loadOverview();
  // v137: смена предмета на открытой доске пары — открываем доску этого же ученика по новому предмету (или список, если он сюда не записан)
  document.addEventListener("subject", () => {
    if (BD._keep || !BD.with || BD.kind !== "pair") { if (!BD.with) rr(); return; }
    const l = ((window.HW && HW.data && HW.data.links) || []).find((x) => x.other && x.other.id === BD.with);
    closeStream(); BD.sheet = null; BD.ov = null; BD.objs.clear(); BD.sel = null; BD.panel = ""; listDirty();
    if (l && !inSj(l)) { BD.with = ""; socLoad(); rr(); return; }
    loadOverview();
  });
  addEventListener("hashchange", (e) => { let h = location.hash; try { if (e && e.newURL) h = new URL(e.newURL).hash; } catch (x) {} const m = h.match(/^#\/?board\/(g\/)?([a-f0-9]{24})(?:\/([a-f0-9]{24}))?/); if (!m) return; const kind = m[1] ? "group" : "pair"; if (m[2] !== BD.with || kind !== BD.kind || (m[3] && !(BD.sheet && BD.sheet.id === m[3]))) { closeStream(); BD.with = m[2]; BD.kind = kind; BD.wantSheet = m[3] || ""; BD.sheet = null; BD.ov = null; BD.objs.clear(); listDirty(); loadOverview(); } });

  const css = `
  .bd-add2{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.bd-add2h{flex:1 1 260px;min-width:0}.bd-add2 input{flex:2 1 240px;min-width:0}
  .bd-row{display:flex;align-items:center;gap:12px;padding:12px 14px;flex-wrap:wrap;margin-bottom:10px}.bd-row .ch-av{width:42px;height:42px;font-size:17px}.bd-nm{flex:1 1 180px;min-width:0}.bd-nm b{font-size:16px}
  .bd-tag{display:inline-block;font-size:12px;font-weight:600;border-radius:8px;padding:1px 8px;margin-left:8px;vertical-align:2px;background:var(--acl);color:var(--ac)}.bd-tag.t2{background:color-mix(in srgb,#2F6BEA 14%,var(--card));color:#2F6BEA}
  .bd-req{background:color-mix(in srgb,#F4B740 12%,var(--card));border-color:color-mix(in srgb,#F4B740 45%,var(--bd))}.bd-out{opacity:.8}
  .bd-more{padding:7px 12px;font-weight:700}.bd-menu{flex-basis:100%;display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding-top:6px;border-top:1px dashed var(--bd)}
  .bd-newg{width:100%;text-align:center;border-style:dashed;box-shadow:none;background:transparent;font-weight:600;color:var(--ac);padding:12px}
  .bd-sec{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:18px 2px 8px}.bd-sec h3{margin:0;font-size:16px}
  .bd-gav{display:flex;flex:none}.bd-gav .ch-av{margin-left:-8px;border:2px solid var(--card)}.bd-gav .ch-av:first-child{margin-left:0}
  .bd-gf{display:flex;flex-direction:column;gap:10px}.bd-gf input[type=text]{width:100%}
  .bd-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;max-height:300px;overflow:auto}
  .bd-pk input{width:auto!important;flex:none;margin:0;min-width:0;padding:0}.bd-pk b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bd-pk{display:flex;align-items:center;justify-content:flex-start;gap:8px;border:1px solid var(--line);border-radius:12px;padding:7px 10px;cursor:pointer}.bd-pk.on{border-color:var(--ac)}.bd-pk>span{display:flex;flex-direction:column;min-width:0}.bd-pk .mut{font-size:12px}
  .bd-fr{display:flex;align-items:center;gap:10px;padding:10px 12px;flex-wrap:wrap}.bd-add{display:flex;flex-direction:column;gap:8px}.bd-add .row{flex-wrap:wrap}.bd-add input{flex:1;min-width:140px}.bd-code{font-variant-numeric:tabular-nums;letter-spacing:.04em;user-select:all}
  .bd-mem{display:flex;flex-direction:column;gap:10px}.bd-mbs{display:flex;flex-wrap:wrap;gap:6px}.bd-mb{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:999px;padding:3px 8px 3px 3px;font-size:13.5px}.bd-mb .ch-av{width:24px;height:24px;font-size:12px}.bd-mb.own{border-color:var(--ac)}.bd-mb button{padding:0 6px;font-size:12px;border:0;background:none;color:var(--bad)}
  .bd-mem .row{flex-wrap:wrap;gap:6px}
  .bd-intro .mut{margin-top:6px;line-height:1.5}
  .bd-pr{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px}.bd-pr:hover{border-color:var(--ac)}
  .bd-stuh{display:flex;align-items:center;gap:12px;margin-top:10px}
  .bd-sh{display:flex;align-items:center;gap:8px;padding:6px 8px 6px 14px}.bd-sho{flex:1;display:flex;justify-content:space-between;align-items:baseline;gap:10px;text-align:left;border:0!important;background:none!important;box-shadow:none!important;padding:8px 0;color:var(--tx);font-size:15px}.bd-sho b{color:var(--tx)}.bd-sho:hover b{color:var(--ac)}
  .bd-wrap{display:flex;flex-direction:column;height:calc(100vh - 120px);min-height:460px;background:var(--card);border:1px solid var(--bd);border-radius:18px;box-shadow:var(--sh);overflow:hidden}
  .bd-wrap.bd-full{position:fixed;inset:0;z-index:60;height:100vh;height:100dvh;min-height:0;border:0;border-radius:0;box-shadow:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
  body.bd-fs{overflow:hidden}body.bd-fs .fbk-fab{display:none}
  .bd-fsb{min-width:34px;font-size:15px!important;line-height:1}
  .bd-toast{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translate(-50%,12px);max-width:min(560px,calc(100% - 32px));background:#1d1a33;color:#fff;padding:10px 16px;border-radius:12px;font-size:14px;line-height:1.35;box-shadow:0 10px 30px rgba(0,0,0,.25);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:20;text-align:center}.bd-toast.on{opacity:1;transform:translate(-50%,0)}
  .bd-top{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--line);font-size:13.5px;flex-wrap:wrap}.bd-top button,.bd-top select{padding:5px 9px;font-size:12.5px;border-radius:9px;width:auto;flex:0 0 auto}
  .bd-back{width:34px;padding:0!important}.bd-tt1{display:flex;flex-direction:column;min-width:0;flex:1}.bd-tt1 b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bd-tt1 span{cursor:pointer;font-size:12px}
  .bd-on{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--mut)}.bd-on i{width:8px;height:8px;border-radius:50%;background:#b9b7cf}.bd-on.yes i{background:#27a36d;box-shadow:0 0 0 3px rgba(39,163,109,.18)}
  .bd-onw{position:relative;display:inline-flex;align-items:center;gap:8px}.bd-pull{padding:5px 10px!important;font-size:12.5px;border-radius:999px!important;white-space:nowrap}
  .bd-pullm{position:absolute;top:calc(100% + 6px);left:0;z-index:60;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(30,20,90,.18);padding:8px;display:flex;flex-direction:column;gap:4px;min-width:190px}.bd-pullm b{font-size:12px;color:var(--mut);padding:2px 6px}.bd-pullm button{text-align:left;padding:7px 10px;font-size:13.5px}
  .bd-pulled{position:absolute;left:50%;top:12px;transform:translate(-50%,-140%);transition:transform .25s;z-index:40;display:flex;align-items:center;gap:8px;background:#1d1a33;color:#fff;border-radius:999px;padding:6px 6px 6px 14px;font-size:13.5px;box-shadow:0 8px 24px rgba(20,10,60,.3);max-width:calc(100% - 24px)}.bd-pulled.on{transform:translate(-50%,0)}.bd-pulled span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .bd-pulled button{background:#5a46de;color:#fff;border:0;border-radius:999px;padding:5px 12px;font-size:13px;cursor:pointer}.bd-pulled button.x{background:transparent;padding:4px 8px;font-size:16px}
  @media (max-width:560px){.bd-pull span{display:none}}
  .bd-zoom{display:flex;gap:2px}.bd-zoom button{min-width:34px}#bdZoom{min-width:54px;font-variant-numeric:tabular-nums}
  .bd-body{flex:1;display:flex;min-height:0;position:relative}
  .bd-tools{display:flex;flex-direction:column;gap:4px;padding:8px 6px;border-right:1px solid var(--line);width:52px;flex:none;overflow-y:auto;align-items:center}
  .bd-t{width:38px;height:38px;padding:0;display:grid;place-items:center;border-radius:10px;border:1px solid transparent;background:transparent;box-shadow:none;color:var(--tx)}.bd-t:hover{background:var(--acl)}.bd-t.on{background:var(--ac);color:#fff}.bd-t.del{color:var(--bad)}.bd-t:disabled{opacity:.35}
  .bd-sep{height:1px;width:30px;background:var(--line);margin:3px 0}
  .bd-cols{display:grid;grid-template-columns:1fr 1fr;gap:5px}.bd-c{width:16px;height:16px;border-radius:50%;background:var(--c);border:2px solid var(--card);box-shadow:0 0 0 1px var(--bd);padding:0}.bd-c.on{box-shadow:0 0 0 2px var(--ac)}
  .bd-ws{display:flex;flex-direction:column;gap:4px;margin-top:4px}.bd-w{width:34px;height:18px;padding:0 6px;border-radius:7px;border:1px solid transparent;background:transparent;box-shadow:none;display:flex;align-items:center}.bd-w i{display:block;width:100%;border-radius:4px;background:var(--tx)}.bd-w.on{background:var(--acl);border-color:var(--ac)}
  .bd-lock{font-size:16px;margin-bottom:2px}
  .bd-cv{flex:1;position:relative;overflow:hidden;min-width:0;background:#fff}.bd-canvas{position:absolute;inset:0;display:block;touch-action:none;cursor:crosshair;z-index:2}
  .bd-ov{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;z-index:1}.bd-o{position:absolute;pointer-events:none;box-sizing:border-box}.bd-o button{pointer-events:auto}
  .bd-edit{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;z-index:3}.bd-edit>*{pointer-events:auto}
  .bd-task{background:#fff;color:#1c1e3f;border:1px solid #d9d6ee;border-radius:12px;padding:10px 12px;font-size:15px;line-height:1.45;box-shadow:0 4px 16px rgba(60,40,140,.1);cursor:move}.bd-task.sel{outline:2px dashed #5a46de;outline-offset:3px}
  .bd-th{display:flex;align-items:center;gap:8px;font-size:12px;margin-bottom:4px}.bd-th b{color:#5a46de}.bd-th .mut{flex:1}.bd-lk{width:24px;height:24px;border-radius:50%;padding:0;font-size:12px;border:1px solid #d9d6ee;background:#f4f3fd;cursor:pointer;line-height:1}.bd-lk.on{background:#5a46de;border-color:#5a46de}.bd-task.locked{cursor:default}.bd-sol{width:24px;height:24px;border-radius:50%;padding:0;font-size:13px;font-weight:700;border:1px solid #d9d6ee;background:#f4f3fd;color:#5a46de;cursor:pointer}
  .bd-tt{white-space:pre-wrap;overflow-wrap:anywhere}.bd-tf{margin-top:8px}.bd-tf svg{max-width:100%;height:auto}
  .bd-bctx{white-space:pre-wrap;margin-bottom:6px}.bd-bq{display:flex;gap:10px;align-items:flex-start;margin-top:10px;padding-top:8px;border-top:1px dashed #d9d6ee}.bd-bn{flex:none;min-width:26px;height:26px;border:1.5px solid currentColor;border-radius:6px;display:grid;place-items:center;font-weight:700;font-size:13px}.bd-text.bd-card{background:#fff;border:1px solid #cfe9dc;border-left:4px solid #14855a;border-radius:12px;padding:10px 12px;box-shadow:0 4px 16px rgba(20,80,60,.08)}.bd-text{white-space:pre-wrap;line-height:1.3;font-family:"Golos Text",system-ui,sans-serif;padding:2px 4px;min-width:20px;max-width:900px;width:max-content;cursor:move}.bd-text.sel{outline:2px dashed #5a46de;outline-offset:2px}
  .bd-ta{position:absolute;font:inherit;line-height:1.3;padding:2px 4px;border:1px dashed #5a46de;background:rgba(255,255,255,.92);border-radius:4px;resize:none;overflow:hidden;min-width:120px;z-index:3;font-family:"Golos Text",system-ui,sans-serif}
  .bd-panel{width:0;flex:none;border-left:1px solid var(--line);overflow:hidden auto;transition:width .2s;background:var(--card)}.bd-panel.open{width:340px}.bd-shapes{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:10px;width:340px}.bd-shapes button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;font-size:11.5px;border-radius:10px}.bd-shapes button.on{background:var(--acl);border-color:var(--ac)}.bd-sc{display:block;color:var(--tx)}
  .bd-bk{display:flex;flex-direction:column;height:100%;padding:10px;gap:8px;width:340px}.bd-bk .row{gap:6px}.bd-bk select{flex:0 0 100px}.bd-bk input{flex:1;min-width:0}.bd-bl{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;font-size:13.5px}
  .bd-tyr select{flex:1;min-width:0}.bd-tyh{font-size:12.5px}.bd-bi .row{flex-wrap:wrap;gap:6px}.bd-bi .row .mut{flex:1;min-width:0}.bd-bi{border:1px solid var(--line);border-radius:12px;padding:8px 10px;display:flex;flex-direction:column;gap:6px}.bd-bt{white-space:pre-wrap;overflow-wrap:anywhere;max-height:150px;overflow:hidden}.bd-bf svg{max-width:100%;height:auto;max-height:140px}.bd-bi .row{justify-content:space-between;align-items:center}.bd-bi button{padding:5px 10px;font-size:12.5px}
  .bd-pg{justify-content:center;align-items:center}
  .bd-ptr{position:absolute;pointer-events:none;opacity:0;transition:opacity .25s,left .08s linear,top .08s linear;z-index:5}.bd-ptr.on{opacity:1}.bd-ptr i{display:block;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:var(--pc,#e0493f);box-shadow:0 0 0 4px rgba(224,73,63,.25),0 0 12px rgba(224,73,63,.6)}.bd-ptr svg{display:none}.bd-ptr.cur i{display:none}.bd-ptr.cur svg{display:block;margin:-1px 0 0 -1px;filter:drop-shadow(0 1px 2px rgba(20,16,60,.35))}.bd-ptr.cur span{left:14px;top:17px;font-weight:600;box-shadow:0 2px 6px rgba(20,16,60,.2)}.bd-ptr span{position:absolute;left:10px;top:6px;font-size:11px;background:var(--pc,#e0493f);color:#fff;padding:1px 6px;border-radius:6px;white-space:nowrap}
  #bdPop:empty{display:none}#bdPop{position:absolute;right:12px;bottom:12px;max-width:min(520px,calc(100% - 24px));max-height:70%;overflow:auto;background:var(--card);border:1px solid var(--bd);border-radius:14px;box-shadow:var(--sh);padding:12px 14px;font-size:14px;z-index:4}#bdPop .bd-th button{width:26px;height:26px;padding:0;border-radius:8px}
  :root[data-theme="dark"] .bd-task{background:#191b45;color:#eeeeff;border-color:#2c2f66}:root[data-theme="dark"] .bd-text.bd-card{background:#191b45;border-color:#2c2f66;border-left-color:#3fbf8a;color:#7fe0b4!important}:root[data-theme="dark"] .bd-ta{background:rgba(25,27,69,.95);color:#eeeeff}:root[data-theme="dark"] .bd-sol{background:#29285f;border-color:#2c2f66;color:#c9c0ff}
  .bd-rf{display:flex;flex-direction:column;height:100%;padding:10px;gap:8px;width:340px}.bd-rf .bd-th{display:flex;align-items:center;gap:8px}.bd-rf .bd-th b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .bd-rl{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:6px}
  .bd-rs{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--card);cursor:pointer;font-size:14px;transition:border-color .15s}.bd-rs:hover{border-color:var(--ac)}.bd-rsi{flex:none;min-width:44px;height:36px;padding:0 6px;border-radius:10px;background:var(--acl);color:var(--ac);display:inline-flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;white-space:nowrap}.bd-rs>span:last-child{flex:1;min-width:0;line-height:1.3}.bd-rs small{display:block;font-size:12px;margin-top:2px}
  .bd-rl{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}.bd-rall{width:100%}
  .bd-ri{border:1px solid var(--line);border-radius:12px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;background:var(--card)}.bd-ri .row{justify-content:flex-end;align-items:center;gap:8px}.bd-ri .row .mut{font-size:12.5px;margin-right:auto}
  .bd-rpv{font-size:13px;line-height:1.4;overflow:hidden}.bd-rpv .et,.bd-ref-body .et{border:0;padding:0;background:none;box-shadow:none;transform:none;gap:6px}.bd-rpv .et:hover,.bd-ref-body .et:hover{transform:none;box-shadow:none}.bd-rpv .et-fig svg{max-width:100%;max-height:150px}.bd-rpv .et-f{grid-template-columns:1fr!important}.bd-rpv .et-pairs,.bd-rpv .et-pw,.bd-rpv .et-sq{overflow-x:auto}
  .bd-ref .bd-th{display:flex;align-items:center;gap:8px;margin-bottom:6px}.bd-rh{flex:1;min-width:0;display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#2f7abf;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bd-rhi{flex:none;padding:2px 7px;border-radius:7px;background:#e8f1fb;font-size:12px}
  .bd-ref-body.all{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row dense;gap:14px 18px}.bd-ref-body.all .et{padding-top:10px;border-top:1px solid #e3ecf6}.bd-ref-body.all.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.bd-ref-body.all .et.w2,.bd-ref-body.all .et.w3{grid-column:1/-1}.bd-ref-body.all.c3 .et.w2{grid-column:span 2}.bd-ref-body .et-ht table,.bd-ref-body .et-sq table{border-collapse:collapse;font-size:12.5px}.bd-ref-body td,.bd-ref-body th{border:1px solid #dde6f0;padding:2px 5px}
  .bd-mat{background:#fff;color:#1c1e3f;border:1px solid #c9e6d6;border-left:4px solid #1f8a5b;border-radius:12px;padding:10px 14px 12px;font-size:15px;line-height:1.5;box-shadow:0 4px 16px rgba(30,110,70,.1);cursor:move}.bd-mat.sel{outline:2px dashed #1f8a5b;outline-offset:3px}.bd-mat.locked{cursor:default}
  .bd-mat .bd-th{display:flex;align-items:center;gap:8px;margin-bottom:4px}.bd-mat .bd-rh{color:#1f8a5b}.bd-mat .bd-rhi{background:#e3f4ea;color:#1f8a5b}.bd-mat .bd-lk.on{background:#1f8a5b;border-color:#1f8a5b}
  .bd-mp{font-size:12.5px;font-weight:800;letter-spacing:.03em;text-transform:uppercase;color:#1f8a5b;margin:2px 0 6px}
  .bd-mth{white-space:normal}.bd-mex{padding:6px 0;border-top:1px solid #e3efe8}.bd-mex:first-child{border-top:0}.bd-msol{color:#3b5a4a;font-size:14px;margin-top:2px;padding-left:12px;border-left:3px solid #cfe9db}
  .bd-mt{margin:0;padding-left:26px;display:flex;flex-direction:column;gap:10px}.bd-mt li{padding-left:2px}.bd-mt li::marker{font-weight:700;color:#1f8a5b}
  .bd-mat .mt-fg,.bd-rpv .mt-fg{margin:6px 0 2px}.bd-mat .mt-fg svg{max-width:100%;max-height:260px;height:auto}.bd-rpv .mt-fg svg{max-width:100%;max-height:170px;height:auto}
  .bd-mg{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}.bd-mg button{padding:8px 0;border-radius:10px;border:1px solid var(--line);background:var(--card);font-weight:700;cursor:pointer}.bd-mg button.on{background:#1f8a5b;border-color:#1f8a5b;color:#fff}.bd-mg button:disabled{opacity:.4}
  .bd-minfo{font-size:12.5px;line-height:1.4}.bd-mq{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#888);margin:6px 2px 0}
  .bd-mf .bd-rsi{background:#e3f4ea;color:#1f8a5b;min-width:36px;height:30px;font-size:13px}.bd-mf .bd-mc .bd-rsi{background:#fff3d6;color:#a86a00}.bd-mf .bd-rs{padding:8px 10px;font-size:13.5px}
  .bd-ma{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.bd-ma button{padding:8px 4px;font-size:13px}.bd-mf .pri{background:#1f8a5b;border-color:#1f8a5b}.bd-mf .bd-rall{border:1px dashed #1f8a5b;background:#f1faf5;color:#1f8a5b;border-radius:10px;padding:8px;font-weight:600;cursor:pointer}
  .bd-mf details.bd-ri summary{cursor:pointer;list-style:none}.bd-mf details.bd-ri summary::-webkit-details-marker{display:none}.bd-mf details.bd-ri[open] summary{margin-bottom:6px}
  .bd-mh{display:flex;align-items:center;gap:8px;margin-top:4px}.bd-mh button{padding:5px 10px;font-size:12.5px}.bd-mans{font-size:12.5px;display:flex;align-items:center;gap:4px;cursor:pointer}.bd-mans2{margin-top:4px;font-size:13px;color:#1f8a5b}.bd-mn{color:#1f8a5b}
  :root[data-theme="dark"] .bd-mat{background:#14251d;color:#e2f5ea;border-color:#244a36;border-left-color:#4fc28a}:root[data-theme="dark"] .bd-mat .bd-rhi{background:#1e3a2c;color:#7fdcac}:root[data-theme="dark"] .bd-msol{color:#a9cdb9;border-left-color:#2c5a43}:root[data-theme="dark"] .bd-mf .bd-rall{background:#14251d}
  :root[data-theme="dark"] .bd-rhi{background:#22304a}:root[data-theme="dark"] .bd-ref-body.all .et{border-top-color:#2a3a5a}
  .bd-ref{background:#fff;color:#1c1e3f;border:1px solid #c8ddf0;border-left:4px solid #2f7abf;border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.45;box-shadow:0 4px 16px rgba(40,80,140,.1);cursor:move}.bd-ref.sel{outline:2px dashed #2f7abf;outline-offset:3px}.bd-ref.locked{cursor:default}
  .bd-ref .bd-th b{color:#2f7abf}.bd-ref .bd-lk.on{background:#2f7abf;border-color:#2f7abf}
  .bd-ref-body{margin-top:4px}.bd-ref-body .et-fig{padding:6px 0;text-align:center}.bd-ref-body .et-fig svg{max-width:100%;max-height:200px;overflow:visible}.bd-ref-body .et-f{list-style:none;padding:0;display:grid;grid-template-columns:repeat(var(--c,1),1fr);gap:2px 10px}.bd-ref-body .et-f.num{list-style:decimal;padding-left:20px}.bd-ref-body .et-t{margin:4px 0}.bd-ref-body .et-ex>span{font-weight:700;font-size:11px;display:block}.bd-ref-body .et-tb{display:grid;grid-template-columns:1fr 1fr}.bd-ref-body .et-tb>div{border-bottom:1px solid #ddd;padding:3px}.bd-ref-body .et-th{font-weight:700}.bd-ref-body .et-st{display:flex;gap:6px}.bd-ref-body .et-li{margin:4px 0;padding-left:20px}.bd-ref-body .et-m{font-size:1.05em}
  :root[data-theme="dark"] .bd-ref{background:#191b33;color:#e0e4ff;border-color:#2a3a5a;border-left-color:#5a9aef}  .bd-call-btn{background:#22c55e!important;color:#fff!important;font-weight:600;display:flex;align-items:center;gap:4px;cursor:pointer;border:0;transition:background .15s}.bd-call-btn:hover{background:#16a34a!important}.bd-call-btn.active{background:#ef4444!important;animation:bd-pulse 2s infinite}.bd-call-btn.active:hover{background:#dc2626!important}
  @keyframes bd-pulse{0%,100%{opacity:1}50%{opacity:.7}}
  #bdCallOv{position:absolute;bottom:72px;right:16px;z-index:50;pointer-events:auto}
  .bd-call-float{background:var(--bg,#1a1a24);border:1px solid var(--line,#2a2a3a);border-radius:14px;padding:12px 16px;box-shadow:0 8px 32px rgba(0,0,0,.4);min-width:200px;display:flex;flex-direction:column;gap:8px}
  .bd-call-hdr{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--fg,#e0e0ea)}
  .bd-call-dot{width:8px;height:8px;border-radius:50%;background:#22c55e;animation:bd-pulse 2s infinite;flex:none}
  .bd-call-label{color:var(--muted,#8888a0);font-size:12px;margin-left:auto}
  .bd-call-btns{display:flex;gap:8px}
  .bd-call-join{flex:1;padding:8px 14px;background:#22c55e;color:#fff;border:0;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer}.bd-call-join:hover{background:#16a34a}
  .bd-call-end{width:36px;height:36px;border-radius:50%;background:#ef4444;color:#fff;border:0;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center}.bd-call-end:hover{background:#dc2626}
  @media (max-width:760px){.bd-wrap{height:calc(100vh - 110px);border-radius:12px}.bd-wrap.bd-full{height:100vh;height:100dvh;border-radius:0}.bd-tools{width:46px;padding:6px 4px}.bd-t{width:36px;height:36px}.bd-panel.open{position:absolute;right:0;top:0;bottom:0;width:min(340px,calc(100% - 48px));z-index:5;box-shadow:-8px 0 24px rgba(0,0,0,.15)}.bd-top .bd-bg,.bd-top .bd-zoom{display:none}#bdCallOv{bottom:64px;right:8px}}
  /* v133: вариант на доску, переход по листам, панель выделения (закрепить / на задний план) */
  .bd-top .bd-shn{width:28px;height:30px;padding:0;border-radius:9px;font-size:20px;line-height:1;flex:none}.bd-shn:disabled{opacity:.35}.bd-tt1 span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .bd-selbar{position:absolute;z-index:4;display:none;gap:4px;padding:4px;border-radius:12px;background:var(--card);border:1px solid var(--bd,#d9d6ee);box-shadow:0 6px 20px rgba(20,16,60,.18);white-space:nowrap}.bd-selbar.on{display:flex}
  .bd-selbar button{padding:5px 10px;font-size:13px;border-radius:9px}.bd-selbar .bd-sbl.on{background:#5a46de;border-color:#5a46de;color:#fff}.bd-selbar .del{color:var(--bad,#e0493f)}
  .bd-vr{gap:7px}.bd-vrh{font-size:12.5px;line-height:1.4}.bd-vrx,.bd-vrp{flex-wrap:wrap}.bd-vro{align-self:flex-start;padding:3px 8px;font-size:12.5px;border:0;background:transparent;color:var(--ac);box-shadow:none}
  .bd-vrl{flex:1;min-height:120px;overflow-y:auto;display:flex;flex-direction:column;gap:3px;padding-right:2px}
  .bd-vrr{display:flex;align-items:center;gap:8px;padding:3px 4px;border-radius:10px;font-size:13px}.bd-vrr.on{background:var(--acl)}
  .bd-vrn{flex:none;min-width:46px;padding:4px 6px;border-radius:8px;font-weight:700;font-size:13px}.bd-vrr.on .bd-vrn{background:var(--ac);border-color:var(--ac);color:#fff}
  .bd-vrt{flex:1;min-width:0;line-height:1.25;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.bd-vrt i{color:var(--muted,#888);font-style:normal;font-size:12px}
  .bd-vrk{flex:none;display:flex;align-items:center;gap:2px}.bd-vrk button{width:26px;height:26px;padding:0;border-radius:8px;font-size:15px}.bd-vrk b{min-width:18px;text-align:center}
  .bd-vrf{display:flex;flex-direction:column;gap:7px;border-top:1px solid var(--line);padding-top:8px}.bd-vrs{display:flex;align-items:center;gap:8px;font-size:13.5px}.bd-vrs select{flex:1}
  .bd-vra{font-size:13px;line-height:1.35;display:block}.bd-vra input{width:auto;display:inline-block;margin:0 6px 0 0;vertical-align:-2px}.bd-vra .mut{font-size:12px}.bd-vre{color:var(--bad,#e0493f);font-size:13px}.bd-vrw{color:#a86a00;font-size:13px}
  .bd-vrb{display:flex;align-items:center;gap:8px}.bd-vrb .mut{flex:1;min-width:0;font-size:13px}.bd-vrb .pri{padding:8px 18px}
  .bd-vrdone{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;background:color-mix(in srgb,#27a36d 12%,var(--card));border-radius:10px;padding:7px 9px}.bd-vrdone span{flex:1;min-width:0}.bd-vrdone button{padding:4px 10px;font-size:12.5px}
  .bd-newsh b{font-weight:700}
  @media (max-width:560px){.bd-top .bd-shn{width:24px;height:28px;font-size:18px}.bd-tt1{min-width:96px}}
  .bd-top .bd-chat-btn{position:relative;display:inline-flex;align-items:center;gap:5px;font-weight:600}.bd-chat-btn svg{flex:none}
  .bd-top .bd-chat-btn.on{background:var(--acl);border-color:var(--ac);color:var(--ac)}
  .bc-n{min-width:18px;height:18px;border-radius:999px;padding:0 5px;display:inline-grid;place-items:center;font-size:11px;font-weight:700;line-height:1;color:#fff;background:#e0493f;box-sizing:border-box}
  .bd-chat-btn .bc-n{position:absolute;top:-6px;right:-6px;box-shadow:0 0 0 2px var(--card)}
  .bd-chat{width:340px;height:100%;display:flex;flex-direction:column;min-height:0}
  .bc-h{display:flex;gap:10px;align-items:center;padding:10px 10px 10px 14px;border-bottom:1px solid var(--line);flex:none}.bc-h .ch-av{width:34px;height:34px;border-radius:11px}
  .bc-ht{flex:1;min-width:0}.bc-ht b{display:block;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bc-ht span{font-size:12px}
  .bc-x{width:32px;height:32px;padding:0;border-radius:10px;font-size:20px;line-height:1;flex:none;border-color:transparent;background:transparent;color:var(--mut);box-shadow:none}.bc-x:hover{background:var(--acl);color:var(--ac)}
  .bc-who{display:flex;gap:6px;padding:8px 12px;border-bottom:1px solid var(--line);overflow-x:auto;flex:none}.bc-who button{flex:none;display:inline-flex;align-items:center;gap:6px;padding:5px 10px;font-size:12.5px;border-radius:999px;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bc-who button.on{background:var(--acl);border-color:var(--ac);color:var(--ac);font-weight:600}
  .bc-msgs{padding:12px 12px 6px}.bc-msgs .ch-m{max-width:88%}.bc-msgs .ch-b{font-size:14px}.bc-msgs .ch-b a{color:var(--ac);text-decoration:underline;text-underline-offset:2px}.bc-msgs .ch-m.me .ch-b a{color:#fff}
  .bd-chat .ch-empty b{color:var(--tx);font-size:15px}.bc-note{padding:14px;font-size:13.5px}.bc-note button{margin-left:6px;padding:4px 10px;font-size:12.5px}
  .bc-in{padding:10px 10px 4px;flex:none}.bc-in textarea{min-height:42px;max-height:120px;font-size:14.5px}.bc-hint{flex:none;padding:0 12px 8px;line-height:1.35}
  @media (min-width:761px){body:has(.bd-panel.open>.bd-chat) .vc:not([style*="left"]){right:356px}}
  @media (max-width:760px){.bd-chat{width:100%}.bc-in{padding-bottom:10px}.bc-in textarea{font-size:16px}}
  @media (max-width:560px){.bd-chat-btn>span{display:none}.bd-top .bd-chat-btn{padding:5px 8px}}
  @media (prefers-reduced-motion:reduce){.bd-panel{transition:none}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  // v87: открыт лист доски — режим на весь экран; ушли с доски — всё возвращаем
  function syncFs() {
    const on = !!document.querySelector(".bd-full");
    document.body.classList.toggle("bd-fs", on);
    if (!on && document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) {} }
  }
  (function hookFs() { const wrapR = () => { if (typeof window.render !== "function" || window.render.__bdfs) return; const old = window.render;
    window.render = function () { const r = old.apply(this, arguments); try { syncFs(); } catch (e) {} return r; };
    Object.assign(window.render, old); window.render.__bdfs = 1; }; wrapR(); setTimeout(wrapR, 0); })();
  void RM;
})();
