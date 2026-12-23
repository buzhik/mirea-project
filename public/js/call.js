/* v116. Видеозвонок прямо на доске — без перехода на сторонние сайты.
   Одна кнопка 📞: звонок создаётся сразу, собеседнику приходит вызов «Ответить», и браузеры соединяются напрямую (WebRTC).
   Сервер Scorly пересылает только служебные сообщения для соединения; видео и звук идут между участниками напрямую,
   а если напрямую нельзя (строгий роутер, мобильный интернет) — через наш ретранслятор TURN. Поток всегда зашифрован (DTLS-SRTP).
   Схема «каждый с каждым» (до 6 человек): новичок сам предлагает соединение тем, кто уже в звонке. */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = (m, u, b) => window.tutorApi(m, u, b);
  const say = (m) => { if (typeof flash === "function") flash(m); };
  const BD = () => window.BD || {};
  const me = () => BD().me || (window.__plan && window.__plan.id) || "";
  const R = window.RTC = { call: null, joined: false, joining: false, local: null, cam: null, screen: null, pcs: new Map(), ice: [], mic: true, video: true, ping: 0, tick: 0, big: false, ring: null, incoming: null, names: {}, err: "" };
  const supported = () => !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  // ---------- имена участников ----------
  function nameOf(uid) {
    if (uid === me()) return "Вы";
    if (R.names[uid]) return R.names[uid];
    const ov = BD().ov || {}; const L = [ov.other, ...((ov.group && ov.group.members) || [])].filter(Boolean);
    const x = L.find((y) => y.id === uid); return (x && (x.name || x.email)) || "Участник";
  }
  const dur = (s) => { s = Math.max(0, s | 0); const m = Math.floor(s / 60); return (m >= 60 ? Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); };
  // время начала приходит в миллисекундах (старые записи — в секундах)
  const ms = (t) => (t > 1e12 ? t : t * 1000);
  const since = () => (R.call ? Math.floor((Date.now() - ms(R.call.startedAt)) / 1000) : 0);
  window.callSince = since;

  // ---------- звонок: начать, войти, выйти ----------
  async function start(boardId) {
    if (!supported()) { say("⚠️ Этот браузер не умеет видеозвонки. Откройте Scorly в Chrome, Яндекс Браузере, Edge или Safari"); return; }
    if (R.call) return join();
    try { const r = await api("POST", "/api/board/call/start/" + boardId); sync(r.call, boardId); await join(); }
    catch (e) { say("⚠️ " + (e.message || "Не удалось начать звонок")); }
  }
  async function getMedia() {
    const A = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    const V = { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 }, facingMode: "user" };
    R.err = "";
    try { return await navigator.mediaDevices.getUserMedia({ audio: A, video: V }); }
    catch (e1) {
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: A }); R.err = "Камера недоступна — вас слышно, но не видно"; return s; }
      catch (e2) {
        try { const s = await navigator.mediaDevices.getUserMedia({ video: V }); R.err = "Микрофон недоступен — вас видно, но не слышно"; return s; }
        catch (e3) { R.err = /denied|NotAllowed/i.test(String(e1 && (e1.name + e1.message))) ? "Вы запретили доступ к камере и микрофону. Разрешите его в настройках сайта (значок замка в адресной строке) и войдите в звонок заново" : "Камера и микрофон не найдены — вы видите и слышите собеседника, но вас не слышно"; return null; }
      }
    }
  }
  async function join() {
    if (!R.call || R.joined || R.joining) { paint(); return; }
    R.joining = true; stopRing(); R.incoming = null; paint();
    R.local = await getMedia(); R.cam = R.local && R.local.getVideoTracks()[0] || null;
    R.mic = !!(R.local && R.local.getAudioTracks().length); R.video = !!R.cam;
    try {
      const r = await api("POST", "/api/board/call/join/" + R.call.id);
      R.ice = r.ice || []; R.joined = true; R.call.peers = (r.call && r.call.peers) || R.call.peers;
      for (const uid of r.peers || []) peer(uid); // новичок предлагает соединение всем, кто уже в звонке
      clearInterval(R.ping); R.ping = setInterval(ping, 15000);
      if (R.err) say("⚠️ " + R.err);
    } catch (e) { stopLocal(); say("⚠️ " + (e.message || "Не удалось войти в звонок")); }
    R.joining = false; paint();
  }
  async function ping() {
    if (!R.joined || !R.call) return;
    try { const r = await api("POST", "/api/board/call/ping/" + R.call.id); if (r.ended) return ended(); if (r.peers && !r.peers.includes(me())) { R.joined = false; closeAll(); stopLocal(); await join(); } } /* сервер нас потерял (перезапуск) — входим заново */ catch (e) { if (e.status === 410 || e.status === 404) ended(); }
  }
  async function leave(all) {
    const c = R.call; if (!c) return;
    for (const uid of R.pcs.keys()) sig(uid, "bye"); closeAll(); stopLocal(); R.joined = false; clearInterval(R.ping);
    try { await api("POST", (all ? "/api/board/call/end/" : "/api/board/call/leave/") + c.id); } catch (e) {}
    if (all) { R.call = null; if (BD().call) BD().call = null; }
    paint(); repaintBoard();
  }
  function ended(by) {
    const had = R.joined || R.incoming; const d = since();
    closeAll(); stopLocal(); stopRing(); R.joined = false; R.incoming = null; R.call = null; clearInterval(R.ping);
    if (BD().call) BD().call = null; paint(); repaintBoard();
    if (had) say("Звонок завершён · " + dur(d));
  }
  function stopLocal() { for (const s of [R.local, R.screen]) if (s) s.getTracks().forEach((t) => t.stop()); R.local = null; R.cam = null; R.screen = null; }

  // ---------- соединение с одним участником (perfect negotiation) ----------
  function peer(uid) {
    let P = R.pcs.get(uid); if (P) return P;
    const pc = new RTCPeerConnection({ iceServers: R.ice, bundlePolicy: "max-bundle" });
    P = { uid, pc, stream: new MediaStream(), making: false, ignore: false, polite: me() > uid, ice: [], state: "connecting", restarts: 0 };
    R.pcs.set(uid, P);
    const vt = R.screen ? R.screen.getVideoTracks()[0] : R.cam;
    if (R.local) for (const t of R.local.getAudioTracks()) pc.addTrack(t, R.local);
    if (vt) pc.addTrack(vt, R.local || new MediaStream([vt]));
    // без своей камеры/микрофона всё равно просим принимать звук и видео собеседника
    if (!R.local || !R.local.getAudioTracks().length) pc.addTransceiver("audio", { direction: "recvonly" });
    if (!vt) pc.addTransceiver("video", { direction: "recvonly" });
    pc.ontrack = (ev) => { if (!P.stream.getTracks().includes(ev.track)) P.stream.addTrack(ev.track); ev.track.onunmute = () => paint(); paint(); };
    pc.onicecandidate = (ev) => { if (ev.candidate) sig(uid, "ice", ev.candidate.toJSON()); };
    pc.onnegotiationneeded = async () => { try { P.making = true; await pc.setLocalDescription(); sig(uid, "offer", { type: pc.localDescription.type, sdp: pc.localDescription.sdp }); } catch (e) {} finally { P.making = false; } };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState; P.state = s; paint();
      if (s === "failed" && P.restarts < 3) { P.restarts++; try { pc.restartIce(); } catch (e) {} }
      if (s === "disconnected") setTimeout(() => { if (pc.connectionState === "disconnected" && P.restarts < 3) { P.restarts++; try { pc.restartIce(); } catch (e) {} } }, 4000);
      if (s === "connected") P.restarts = 0;
    };
    return P;
  }
  function drop(uid) { const P = R.pcs.get(uid); if (!P) return; try { P.pc.close(); } catch (e) {} R.pcs.delete(uid); paint(); }
  function closeAll() { for (const uid of [...R.pcs.keys()]) drop(uid); }
  const sigQ = [];
  let sigBusy = false;
  function sig(to, kind, data) { if (!R.call) return; sigQ.push({ call: R.call.id, to, kind, data }); if (!sigBusy) flushSig(); }
  async function flushSig() { sigBusy = true; while (sigQ.length) { const m = sigQ.shift(); try { await api("POST", "/api/board/call/signal/" + m.call, { to: m.to, kind: m.kind, data: m.data }); } catch (e) { if (e.status === 429) { sigQ.unshift(m); await new Promise((r) => setTimeout(r, 1500)); } } } sigBusy = false; }
  async function onSignal(ev) {
    if (!R.call || ev.call !== R.call.id || !R.joined) return;
    const uid = ev.from; if (ev.kind === "bye") return drop(uid);
    const P = peer(uid), pc = P.pc;
    try {
      if (ev.kind === "offer" || ev.kind === "answer") {
        const d = ev.data; const collision = d.type === "offer" && (P.making || pc.signalingState !== "stable");
        P.ignore = !P.polite && collision; if (P.ignore) return;
        await pc.setRemoteDescription(d);
        for (const c of P.ice.splice(0)) { try { await pc.addIceCandidate(c); } catch (e) {} }
        if (d.type === "offer") { await pc.setLocalDescription(); sig(uid, "answer", { type: pc.localDescription.type, sdp: pc.localDescription.sdp }); }
      } else if (ev.kind === "ice") {
        if (!pc.remoteDescription) P.ice.push(ev.data); else { try { await pc.addIceCandidate(ev.data); } catch (e) { if (!P.ignore) {} } }
      }
    } catch (e) { console.warn("rtc", e); }
  }

  // ---------- микрофон, камера, экран ----------
  function setMic(on) { R.mic = on; if (R.local) R.local.getAudioTracks().forEach((t) => (t.enabled = on)); paint(); }
  function setCam(on) { R.video = on; if (R.cam) R.cam.enabled = on; paint(); }
  async function replaceVideo(track) {
    // у каждого соединения ровно один видеоканал: меняем в нём дорожку; если раньше было «только принимать» (не было камеры) — разрешаем отправку
    for (const P of R.pcs.values()) {
      const tr = P.pc.getTransceivers().find((t) => (t.sender.track && t.sender.track.kind === "video") || (t.receiver.track && t.receiver.track.kind === "video"));
      if (!tr) { if (track) P.pc.addTrack(track, new MediaStream([track])); continue; }
      try { await tr.sender.replaceTrack(track || null); } catch (e) {}
      if (track && tr.direction === "recvonly") tr.direction = "sendrecv"; // вызовет повторное согласование
    }
  }
  async function toggleScreen() {
    if (R.screen) { R.screen.getTracks().forEach((t) => t.stop()); R.screen = null; await replaceVideo(R.cam); paint(); return; }
    if (!navigator.mediaDevices.getDisplayMedia) { say("⚠️ Показ экрана в этом браузере не поддерживается"); return; }
    try { R.screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } }, audio: false }); }
    catch (e) { return; }
    const t = R.screen.getVideoTracks()[0]; t.onended = () => { if (R.screen) toggleScreen(); };
    await replaceVideo(t); paint();
  }

  // ---------- вызов: мелодия и баннер ----------
  function ring() {
    stopRing(); try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = new AC(); let n = 0;
      const beep = () => { if (n++ > 14 || !R.incoming) return stopRing(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.12, ac.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.6); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.65); };
      beep(); R.ring = { ac, t: setInterval(beep, 2200) }; } catch (e) {}
  }
  function stopRing() { if (R.ring) { clearInterval(R.ring.t); try { R.ring.ac.close(); } catch (e) {} R.ring = null; } }

  // ---------- события с сервера ----------
  function sync(call, boardId) {
    if (!call) { if (R.call && !R.joined) { R.call = null; R.incoming = null; stopRing(); paint(); } return; }
    if (!R.call || R.call.id !== call.id) { if (R.joined) { closeAll(); stopLocal(); R.joined = false; } R.call = { ...call, boardId: call.boardId || boardId }; }
    else Object.assign(R.call, call, { boardId: R.call.boardId || call.boardId || boardId });
    paint();
  }
  function onCall(ev) {
    if (ev.action === "start") {
      const fresh = !R.call || R.call.id !== ev.id; sync({ id: ev.id, startedBy: ev.by, startedAt: ev.at || Date.now(), peers: ev.peers || [], boardId: ev.boardId }, ev.boardId);
      if (fresh && ev.by !== me() && !R.joined) { R.incoming = { id: ev.id, by: ev.by, boardId: ev.boardId, kind: ev.kind || "pair" }; if (ev.byName) R.names[ev.by] = ev.byName; ring(); paint(); }
    } else if (ev.action === "peers") {
      if (!R.call || R.call.id !== ev.id) sync({ id: ev.id, startedBy: "", startedAt: Date.now(), peers: ev.peers, boardId: ev.boardId }, ev.boardId);
      R.call.peers = ev.peers || []; for (const uid of [...R.pcs.keys()]) if (!R.call.peers.includes(uid)) drop(uid);
      if (ev.joined && ev.joined !== me() && R.joined) say("📞 " + nameOf(ev.joined) + " в звонке");
      paint();
    } else if (ev.action === "end") { if (R.call && R.call.id === ev.id) ended(ev.by); }
    repaintBoard();
  }
  window.callEvent = (ev) => { if (!ev) return; if (ev.t === "rtc") onSignal(ev); else if (ev.t === "call") onCall(ev); };
  window.callSync = sync;
  window.callStart = start;
  window.callJoin = join;
  window.callActive = () => R.call;
  window.callAnswer = () => {
    const inc = R.incoming; if (!inc) return join();
    const b = BD(); const here = b.ov && b.ov.boardId === inc.boardId;
    if (!here) { // открыть ту же доску, что у звонящего: для пары — по человеку, для группы — по доске
      if (inc.kind === "group") { if (typeof window.bdGroup === "function" && inc.boardId) window.bdGroup(inc.boardId); }
      else if (typeof window.bdWith === "function") window.bdWith(inc.by);
    }
    join();
  };
  window.callDecline = () => { R.incoming = null; stopRing(); paint(); };
  window.callLeave = () => leave(false);
  window.callEnd = () => leave(true);
  window.callMic = () => setMic(!R.mic);
  window.callCam = () => { if (!R.cam) { say("⚠️ Камера недоступна"); return; } setCam(!R.video); };
  window.callScreen = toggleScreen;
  window.callBig = () => { R.big = !R.big; paint(); };
  addEventListener("pagehide", () => { if (R.joined && R.call) { try { fetch("/api/board/call/leave/" + R.call.id, { method: "POST", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: "{}", keepalive: true }); } catch (e) {} } });
  function repaintBoard() { try { if (typeof window.bdPaintTop === "function") window.bdPaintTop(); } catch (e) {} }

  // ---------- окно звонка ----------
  let box = null, drag = null;
  const ICON = {
    mic: '<path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
    micOff: '<path d="M9 9v3a3 3 0 005.1 2.1M15 9.3V6a3 3 0 00-5.9-.8"/><path d="M5 11a7 7 0 0011.9 5M19 11a7 7 0 01-.7 3M12 18v3M3 3l18 18"/>',
    cam: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
    camOff: '<path d="M16 16v1a1 1 0 01-1 1H5a2 2 0 01-2-2V8a2 2 0 012-2h1M10 6h5a1 1 0 011 1v3l5-3v10M3 3l18 18"/>',
    scr: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    big: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    end: '<path d="M3 14c5-5 13-5 18 0l-2.5 2.5-3-1.5v-3a9 9 0 00-7 0v3l-3 1.5z"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const stateText = (P) => ({ new: "Соединяю…", connecting: "Соединяю…", connected: "", disconnected: "Связь прервалась — восстанавливаю…", failed: "Не удаётся соединиться", closed: "" }[P.state] ?? "Соединяю…");
  function tileFor(P) {
    const hasV = P.stream.getVideoTracks().some((t) => t.readyState === "live" && !t.muted);
    return `<div class="vc-t" data-uid="${E(P.uid)}"><video autoplay playsinline data-remote="${E(P.uid)}"></video>${hasV ? "" : `<div class="vc-av">${E(nameOf(P.uid).slice(0, 1).toUpperCase())}</div>`}<div class="vc-n">${E(nameOf(P.uid))}${stateText(P) ? ` · <span class="vc-s">${E(stateText(P))}</span>` : ""}</div></div>`;
  }
  function paint() {
    paintIncoming();
    const show = R.joined || R.joining;
    if (!show) { if (box) { box.remove(); box = null; } return; }
    if (!box) { box = document.createElement("div"); box.id = "vcBox"; box.className = "vc"; document.body.appendChild(box); try { const p = JSON.parse(localStorage.getItem("vc_pos") || "null"); if (p) { box.style.left = p[0] + "px"; box.style.top = p[1] + "px"; box.style.right = "auto"; box.style.bottom = "auto"; } } catch (e) {} }
    box.classList.toggle("big", R.big);
    const peers = [...R.pcs.values()], waiting = R.joined && !peers.length;
    const others = (R.call && R.call.peers || []).filter((x) => x !== me());
    box.innerHTML = `<div class="vc-h" data-drag="1"><span class="vc-dot"></span><b>Звонок</b><span class="vc-time" id="vcTime">${dur(since())}</span><span class="vc-cnt">${peers.length + 1} уч.</span></div>
      <div class="vc-g n${Math.min(peers.length, 4)}">${R.joining ? `<div class="vc-wait">Подключаю камеру и микрофон…</div>` : waiting ? `<div class="vc-wait">${others.length ? "Соединяю…" : "Ждём собеседника — ему пришёл вызов"}</div>` : peers.map(tileFor).join("")}
        <div class="vc-me">${R.local && R.local.getVideoTracks().length || R.screen ? `<video autoplay playsinline muted data-local="1"${R.screen ? "" : ' class="mir"'}></video>` : `<div class="vc-av sm">Вы</div>`}${R.video && R.cam || R.screen ? "" : `<span class="vc-off">${svg("camOff")}</span>`}</div></div>
      ${R.err ? `<div class="vc-err">${E(R.err)}</div>` : ""}
      <div class="vc-c">
        <button type="button" class="${R.mic ? "" : "off"}" onclick="callMic()" title="${R.mic ? "Выключить микрофон" : "Включить микрофон"}" aria-pressed="${!R.mic}" ${R.local && R.local.getAudioTracks().length ? "" : "disabled"}>${svg(R.mic ? "mic" : "micOff")}</button>
        <button type="button" class="${R.video && R.cam ? "" : "off"}" onclick="callCam()" title="${R.video ? "Выключить камеру" : "Включить камеру"}" aria-pressed="${!R.video}" ${R.cam ? "" : "disabled"}>${svg(R.video && R.cam ? "cam" : "camOff")}</button>
        <button type="button" class="${R.screen ? "on" : ""}" onclick="callScreen()" title="${R.screen ? "Остановить показ экрана" : "Показать свой экран"}">${svg("scr")}</button>
        <button type="button" onclick="callBig()" title="${R.big ? "Уменьшить окно" : "Увеличить окно"}">${svg("big")}</button>
        <button type="button" class="vc-end" onclick="callLeave()" title="Выйти из звонка">${svg("end")}</button>
      </div><button type="button" class="vc-all" onclick="callEnd()">Завершить для всех</button>`;
    for (const v of box.querySelectorAll("video[data-remote]")) { const P = R.pcs.get(v.dataset.remote); if (P && v.srcObject !== P.stream) { v.srcObject = P.stream; v.play().catch(() => {}); } }
    const lv = box.querySelector("video[data-local]"); if (lv) { const s = R.screen || R.local; if (lv.srcObject !== s) lv.srcObject = s; lv.play().catch(() => {}); }
    clearInterval(R.tick); R.tick = setInterval(() => { const t = document.getElementById("vcTime"); if (t) t.textContent = dur(since()); const b2 = document.getElementById("bdCallTime2"); if (b2) b2.textContent = dur(since()); }, 1000);
  }
  function paintIncoming() {
    let el = document.getElementById("vcIn");
    if (!R.incoming || R.joined || R.joining) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "vcIn"; el.className = "vc-in"; el.setAttribute("role", "alertdialog"); document.body.appendChild(el); }
    el.innerHTML = `<div class="vc-ring">${svg("cam")}</div><div class="vc-it"><b>${E(nameOf(R.incoming.by))}</b><span>звонит вам на доске</span></div><button type="button" class="vc-no" onclick="callDecline()">Позже</button><button type="button" class="vc-yes" onclick="callAnswer()">Ответить</button>`;
  }
  // окно звонка можно перетаскивать за шапку
  addEventListener("pointerdown", (e) => { const h = e.target.closest && e.target.closest("#vcBox [data-drag]"); if (!h || !box) return; const r = box.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; e.preventDefault(); });
  addEventListener("pointermove", (e) => { if (!drag || !box) return; const x = Math.max(4, Math.min(innerWidth - box.offsetWidth - 4, e.clientX - drag.dx)), y = Math.max(4, Math.min(innerHeight - 60, e.clientY - drag.dy)); Object.assign(box.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" }); });
  addEventListener("pointerup", () => { if (drag && box) { try { localStorage.setItem("vc_pos", JSON.stringify([parseInt(box.style.left), parseInt(box.style.top)])); } catch (e) {} } drag = null; });

  const css = document.createElement("style");
  css.textContent = `
  .vc{position:fixed;right:16px;bottom:16px;z-index:9000;width:340px;background:#15162b;color:#eef0ff;border-radius:18px;box-shadow:0 18px 50px rgba(10,8,40,.45);overflow:hidden;font-family:"Golos Text",system-ui,-apple-system,"Segoe UI",sans-serif;font-size:14px;line-height:1.4;display:flex;flex-direction:column;user-select:none}
  .vc.big{width:min(760px,calc(100vw - 32px))}
  .vc-h{display:flex;align-items:center;gap:8px;padding:10px 14px;cursor:move;touch-action:none;background:#1d1f3a}
  .vc-h b{font-size:13.5px}.vc-time{font-variant-numeric:tabular-nums;color:#b7bbe6;font-size:13px}.vc-cnt{margin-left:auto;font-size:12px;color:#9ea3d4}
  .vc-dot{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 3px rgba(34,197,94,.25)}
  .vc-g{position:relative;display:grid;gap:4px;padding:4px;background:#0d0e1f;min-height:190px}
  .vc-g.n2{grid-template-columns:1fr 1fr}.vc-g.n3,.vc-g.n4{grid-template-columns:1fr 1fr}
  .vc-t{position:relative;background:#1b1c35;border-radius:12px;overflow:hidden;aspect-ratio:16/10;display:flex;align-items:center;justify-content:center}
  .vc-t video{width:100%;height:100%;object-fit:cover;background:#000}
  .vc-av{position:absolute;inset:0;margin:auto;width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#5a46de,#2f6bea);display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;color:#fff}
  .vc-av.sm{position:static;width:100%;height:100%;border-radius:0;font-size:13px;background:#2a2c4d}
  .vc-n{position:absolute;left:8px;bottom:6px;font-size:12px;background:rgba(10,10,30,.6);padding:2px 8px;border-radius:8px;max-width:calc(100% - 16px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vc-s{color:#ffd28a}
  .vc-me{position:absolute;right:10px;bottom:10px;width:96px;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:#2a2c4d;border:2px solid rgba(255,255,255,.18);box-shadow:0 4px 14px rgba(0,0,0,.4)}
  .vc.big .vc-me{width:150px}
  .vc-me video{width:100%;height:100%;object-fit:cover}.vc-me video.mir{transform:scaleX(-1)}
  .vc-off{position:absolute;right:4px;top:4px;color:#ff8a8a}
  .vc-wait{grid-column:1/-1;display:flex;align-items:center;justify-content:center;text-align:center;color:#b7bbe6;padding:20px 120px 20px 20px;min-height:180px}
  .vc-err{padding:8px 14px;font-size:12.5px;color:#ffd28a;background:#2a2410}
  .vc-c{display:flex;justify-content:center;gap:10px;padding:10px}
  .vc-c button{width:44px;height:44px;border-radius:50%;border:0;background:#2a2c4d;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background .15s}
  .vc-c button:hover{background:#383b66}.vc-c button.off{background:#fff;color:#1d1a33}.vc-c button.on{background:#2f6bea}.vc-c button:disabled{opacity:.4;cursor:default}
  .vc-c .vc-end{background:#e5484d;width:56px;border-radius:22px}.vc-c .vc-end:hover{background:#c93a3f}
  .vc-all{display:block;width:100%;border:0;border-top:1px solid #26284a;background:none;color:#9ea3d4;font-size:12.5px;padding:8px;cursor:pointer}.vc-all:hover{color:#fff}
  .vc-in{font-family:"Golos Text",system-ui,-apple-system,"Segoe UI",sans-serif;font-size:14px;position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:9001;display:flex;align-items:center;gap:12px;background:#15162b;color:#fff;padding:12px 14px;border-radius:18px;box-shadow:0 18px 50px rgba(10,8,40,.45);max-width:calc(100vw - 24px);animation:vc-drop .3s ease}
  .vc-it{display:flex;flex-direction:column;min-width:0}.vc-it b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vc-it span{font-size:12.5px;color:#b7bbe6}
  .vc-ring{width:42px;height:42px;flex:none;border-radius:50%;background:#22c55e;display:flex;align-items:center;justify-content:center;animation:vc-pulse 1.4s infinite}
  .vc-in button{border:0;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer;font-size:14px}
  .vc-yes{background:#22c55e;color:#fff}.vc-yes:hover{background:#16a34a}.vc-no{background:#2a2c4d;color:#dfe2ff}
  @keyframes vc-pulse{0%{box-shadow:0 0 0 0 rgba(34,197,94,.6)}100%{box-shadow:0 0 0 14px rgba(34,197,94,0)}}
  @keyframes vc-drop{from{opacity:0;transform:translate(-50%,-12px)}to{opacity:1;transform:translate(-50%,0)}}
  @media (max-width:640px){.vc{left:8px!important;right:8px!important;bottom:8px!important;top:auto!important;width:auto}.vc.big{width:auto}.vc-wait{padding-right:110px}}
  @media (prefers-reduced-motion:reduce){.vc-ring,.vc-in{animation:none}}`;
  document.head.appendChild(css);
})();
