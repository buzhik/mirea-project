/* v63. Пробный ЕГЭ «как настоящий».
   Экран устроен как парта на экзамене: слева КИМ (условия, как в печатном варианте ФИПИ), справа бланки ответов.
   Ответы первой части засчитываются только из БЛАНКА ОТВЕТОВ № 1 (как на ЕГЭ: записи в КИМ не проверяются),
   по одному символу в клеточку, с полями «Замена ошибочных ответов». Решения второй части — в БЛАНКЕ ОТВЕТОВ № 2.
   Время (3 ч 55 мин) идёт на сервере: закрыл вкладку — время всё равно идёт. В конце — автопроверка первой части
   и самопроверка второй по критериям, первичные и тестовые баллы. */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fig = (f) => { try { return typeof figSVG === "function" && f ? figSVG(f) : ""; } catch (e) { return ""; } };
  const say = (m) => { try { if (typeof flash === "function") flash(m); } catch (e) {} };
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  async function api(m, p, b) {
    const r = await fetch(p, { method: m, credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: b === undefined ? undefined : JSON.stringify(b) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.message || "Ошибка " + r.status), { status: r.status }); return j;
  }
  const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };
  const hms = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 3600) + ":" + String(Math.floor((s % 3600) / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };
  const dt = (t) => { try { return new Date(t).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };

  const M = { list: null, cur: null, err: "", pane: "kim", busy: false, skew: 0, saveT: 0, saved: 0, saving: false, warned: {}, open: {}, loading: false };
  window.MK = M;
  const NCELL = 17, NREPL = 6;
  // v130: пробник по трём экзаменам — математика (ege), русский (rege), информатика (iege). Экзамен — по текущему предмету.
  const EX = {
    ege: { subj: "МАТЕМАТИКА ПРОФИЛЬНАЯ", code: "02", dat: "по МАТЕМАТИКЕ", lvl: "Профильный уровень", run: "Математика. Профильный уровень", kick: "ЕГЭ · профиль · формат 2027", name: "Пробный ЕГЭ", nums: 19, time: "3:55", timeTxt: "3 часа 55 минут (235 минут)", timeShort: "3 ч 55 мин", pts: 32, ptsW: "первичных балла" },
    rege: { subj: "РУССКИЙ ЯЗЫК", code: "01", dat: "по РУССКОМУ ЯЗЫКУ", lvl: "", run: "Русский язык", kick: "ЕГЭ · русский язык · формат 2026", name: "Пробный ЕГЭ по русскому", nums: 27, time: "3:30", timeTxt: "3 часа 30 минут (210 минут)", timeShort: "3 ч 30 мин", pts: 50, ptsW: "первичных баллов" },
    iege: { subj: "ИНФОРМАТИКА (КЕГЭ)", code: "25", dat: "по ИНФОРМАТИКЕ", lvl: "Компьютерная форма (КЕГЭ)", run: "Информатика. КЕГЭ", kick: "КЕГЭ · информатика · формат 2026", name: "Пробный КЕГЭ", nums: 27, time: "3:55", timeTxt: "3 часа 55 минут (235 минут)", timeShort: "3 ч 55 мин", pts: 29, ptsW: "первичных баллов" },
    // v135: ОГЭ по русскому — изложение, тест №2–12, сочинение; результат — отметка «2»–«5»
    roge: { subj: "РУССКИЙ ЯЗЫК", code: "01", dat: "по РУССКОМУ ЯЗЫКУ", lvl: "9 класс", run: "Русский язык. ОГЭ", kick: "ОГЭ · русский язык · формат 2026", name: "Пробный ОГЭ по русскому", nums: 13, time: "3:55", timeTxt: "3 часа 55 минут (235 минут)", timeShort: "3 ч 55 мин", pts: 37, ptsW: "первичных баллов", oge: true },
  };
  // v146: формат ОГЭ по русскому — по году критериев на сервере (RUS_OGE_YEAR; 2027 по проекту ФИПИ — 38 баллов)
  const rogeYear = () => { const y = (window.__plan || {}).rusOgeYear; if (y === 2027) { EX.roge.pts = 38; EX.roge.kick = "ОГЭ · русский язык · формат 2027"; } };
  rogeYear(); document.addEventListener("plan", rogeYear);
  // русский: ЕГЭ или ОГЭ — выбор запоминается (по умолчанию — как в справочнике русского)
  const rusExam = () => { const v = ls.get("mk_rus") || ls.get("rs_ex"); return v === "roge" ? "roge" : "rege"; };
  const subjExam = () => { try { const s = typeof window.SUBJ === "function" ? window.SUBJ() : "math"; return s === "rus" ? rusExam() : s === "inf" ? "iege" : "ege"; } catch (e) { return "ege"; } };
  window.mkExam = (e) => { if (e !== "rege" && e !== "roge") return; ls.set("mk_rus", e); if (M.cur && !M.cur.started) M.cur = null; paint(); };
  const exOf = (c) => (c && EX[c.exam] ? c.exam : "ege");
  const X = (c) => EX[exOf(c)];
  /** номер с автопроверкой по бланку № 1 (у ОГЭ по русскому — №2–12) */
  const isA = (c, n) => (c && Array.isArray(c.auto) && c.auto.length ? c.auto.includes(+n) : +n <= c.short);
  const shortMax = (c) => (c.spec || []).filter(([n]) => isA(c, n)).reduce((s, x) => s + x[1], 0);
  const maxOf = (c, n) => ((c.spec || []).find((x) => x[0] === n) || [0, 1])[1];

  // ---------- данные ----------
  async function loadList() { M.loading = true; try { M.list = await api("GET", "/api/mock"); M.err = ""; } catch (e) { M.err = e.message; } M.loading = false; paint(); }
  function take(j) { M.cur = j; M.skew = (j.now || Date.now()) - Date.now(); M.warned = {}; }
  async function openMock(id) { try { take(await api("GET", "/api/mock/" + id)); M.pane = M.cur.finished ? "res" : "kim"; M.err = ""; } catch (e) { say("⚠️ " + e.message); } paint(); scrollTo(0, 0); }
  const left = () => (M.cur && M.cur.deadline ? M.cur.deadline - (Date.now() + M.skew) : 0);
  const live = () => !!(M.cur && M.cur.started && !M.cur.finished);

  window.mkNew = async () => { if (M.busy) return; M.busy = true; paint(); try { take(await api("POST", "/api/mock/new", { exam: subjExam() })); M.pane = "kim"; } catch (e) { say("⚠️ " + e.message); } M.busy = false; paint(); scrollTo(0, 0); };
  // сменили предмет — показываем пробники нового предмета
  document.addEventListener("subject", () => { if (M.cur && exOf(M.cur) !== subjExam()) { flush(); M.cur = null; } M.list = null; });
  window.mkOpen = (id) => openMock(id);
  window.mkBack = () => { flush(); M.cur = null; loadList(); scrollTo(0, 0); };
  window.mkStart = async () => { const c = M.cur; if (!c) return; try { take(await api("POST", `/api/mock/${c.id}/start`)); M.pane = "kim"; say("Время пошло. Удачи!"); } catch (e) { say("⚠️ " + e.message); } paint(); scrollTo(0, 0); };
  window.mkPane = (p) => { M.pane = p; paint(); const el = document.querySelector(".mk-desk"); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" }); };
  window.mkDel = async (id) => { if (typeof armOk === "function" && !armOk("mkdel" + id, paint)) return; try { await api("DELETE", "/api/mock/" + id); say("Пробник удалён"); } catch (e) { say("⚠️ " + e.message); } loadList(); };

  // автосохранение бланков: через секунду после последнего изменения, при уходе со страницы и перед сдачей
  function dirty() { clearTimeout(M.saveT); M.saveT = setTimeout(flush, 1000); const s = document.getElementById("mkSaved"); if (s) s.textContent = "сохраняю…"; }
  async function flush() {
    clearTimeout(M.saveT); M.saveT = 0; const c = M.cur; if (!live() || M.saving) return;
    M.saving = true; try { await api("POST", `/api/mock/${c.id}/save`, { b1: c.b1, repl: c.repl, b2: c.b2 }); M.saved = Date.now(); } catch (e) { if (e.status === 409) { await openMock(c.id); } else say("⚠️ Не сохранилось: " + e.message); }
    M.saving = false; const s = document.getElementById("mkSaved"); if (s) s.textContent = M.saved ? "сохранено " + new Date(M.saved).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : "";
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && M.saveT) flush(); });
  addEventListener("pagehide", () => { if (M.saveT && live()) flush(); });

  // «Сдать работу»: как организатор, напоминаем про пустые поля бланка, где в КИМ ответ уже записан
  window.mkFinish = async (auto) => {
    const c = M.cur; if (!c || !live()) return;
    if (!auto) {
      const miss = []; const dr = drafts(); for (let n = 1; n <= c.short; n++) if (isA(c, n) && (dr[n] || "").trim() && !finalOf(n)) miss.push(n);
      if (typeof armOk === "function" && !armOk("mkfin", paint)) { if (miss.length) say(exOf(c) === "iege" ? `⚠️ В заданиях есть ответы на ${miss.join(", ")}, но в форме ответов их нет. Засчитывается только форма!` : `⚠️ В КИМ есть ответы на ${miss.join(", ")}, но в бланке № 1 их нет. Засчитывается только бланк!`); return; }
    }
    await flush(); M.busy = true; paint();
    try { take(await api("POST", `/api/mock/${c.id}/finish`)); M.pane = "res"; const n = Object.values(c.b1 || {}).filter(Boolean).length; if (n) api("POST", "/api/study/act", { n: Math.min(20, n) }).catch(() => {}); say(auto ? "Время вышло — работа сдана" : "Работа сдана"); } catch (e) { say("⚠️ " + e.message); }
    M.busy = false; paint(); scrollTo(0, 0);
  };
  window.mkSelf = async (n, pts, k) => { const c = M.cur; if (!c) return; try { take(await api("POST", `/api/mock/${c.id}/self`, k ? { n, k, points: pts } : { n, points: pts })); } catch (e) { say("⚠️ " + e.message); } paint(); };
  window.mkToggle = (k) => { M.open[k] = !M.open[k]; paint(); };

  // ---------- таймер ----------
  setInterval(() => {
    if (!live()) return; const l = left(), el = document.getElementById("mkTimer");
    if (el) { el.textContent = hms(l); const b = el.closest(".mk-time"); if (b) { b.classList.toggle("warn", l < 30 * 60e3); b.classList.toggle("crit", l < 5 * 60e3); } }
    for (const [mins, txt] of [[30, "До окончания экзамена осталось 30 минут. Не забудьте перенести ответы в бланки!"], [5, "До окончания экзамена осталось 5 минут."]]) if (l < mins * 60e3 && l > (mins - 1) * 60e3 && !M.warned[mins]) { M.warned[mins] = 1; say("⏰ " + txt); }
    if (l <= 0 && !M.busy && !M.warned.end) { M.warned.end = 1; mkFinish(true); }
  }, 1000);

  // ---------- черновые ответы в КИМ (не проверяются, хранятся только в этом браузере) ----------
  const dkey = () => "mk_draft_" + (M.cur ? M.cur.id : "");
  const drafts = () => { try { return JSON.parse(ls.get(dkey()) || "{}"); } catch (e) { return {}; } };
  window.mkDraft = (n, v) => { const d = drafts(); d[n] = String(v).slice(0, 40); ls.set(dkey(), JSON.stringify(d)); };

  // ---------- бланк № 1: клеточки ----------
  const finalOf = (n) => { const c = M.cur; let a = (c.b1 || {})[n] || ""; if ((c.four || []).includes(n)) a = [a, (c.b1 || {})[n + "b"], (c.b1 || {})[n + "c"], (c.b1 || {})[n + "d"]].filter(Boolean).join(" "); else if ((c.two || []).includes(n)) a = [a, (c.b1 || {})[n + "b"]].filter(Boolean).join(" "); if (c.hasRepl !== false) for (const r of c.repl || []) if (+r.n === n && r.a) a = r.a; return a; };
  // что можно писать в клеточку: математика — цифры, запятая и минус; русский — буквы и цифры; информатика — цифры, буквы, запятая, минус
  const clean = (s) => { const ex = exOf(M.cur); const t = String(s || "").toUpperCase().replace(/[−–—]/g, "-");
    if (ex === "rege" || ex === "roge") return t.replace(/[^0-9А-ЯЁ]/g, "");
    if (ex === "iege") return t.replace(/\./g, ",").replace(/[^0-9A-ZА-ЯЁ,\-]/g, "");
    return t.replace(/\./g, ",").replace(/[^0-9,\-]/g, ""); };
  function cells(kind, key, val, n, dis) {
    const v = String(val || ""), im = kind === "rn" ? "numeric" : "text"; let h = "";
    for (let i = 0; i < n; i++) h += `<input class="mk-c" id="mk-${kind}-${key}-${i}" data-k="${kind}" data-r="${key}" data-i="${i}" maxlength="1" inputmode="${im}" autocapitalize="${exOf(M.cur) === "ege" || kind === "rn" ? "off" : "characters"}" autocomplete="off" spellcheck="false" aria-label="${kind === "rn" ? "Номер задания, клетка " : "Клетка "}${i + 1}" value="${E(v[i] && v[i] !== " " ? v[i] : "")}"${dis ? " disabled" : ""}>`;
    return h;
  }
  function readRow(kind, key) { let s = ""; for (let i = 0; ; i++) { const el = document.getElementById(`mk-${kind}-${key}-${i}`); if (!el) break; s += el.value || " "; } return s.replace(/\s+$/, ""); }
  window.mkLong = (n, v) => { const c = M.cur; if (!c || !live()) return; c.b1 = c.b1 || {}; const s = String(v || "").replace(/[^0-9\-\s]/g, "").trim().replace(/\s+/g, " "); if (s) c.b1[n] = s; else delete c.b1[n]; dirty(); };
  function store(kind, key) {
    const c = M.cur; if (!live()) return; const s = readRow(kind, key);
    // информатика: пустая клеточка между символами — пробел (несколько чисел в одном поле)
    if (kind === "b1") { c.b1 = c.b1 || {}; const v = exOf(c) === "iege" ? s.trim().replace(/\s+/g, " ") : s.replace(/\s/g, ""); if (v) c.b1[key] = v; else delete c.b1[key]; }
    else { const i = +key; c.repl = c.repl || []; while (c.repl.length <= i) c.repl.push({ n: "", a: "" }); if (kind === "rn") c.repl[i].n = s.replace(/\s/g, ""); else c.repl[i].a = s.replace(/\s/g, ""); }
    dirty(); const cnt = document.getElementById("mkRc"); if (cnt) cnt.textContent = replCount() || "X";
  }
  const replCount = () => ((M.cur && M.cur.repl) || []).filter((r) => r.n && r.a).length;
  function cellEl(el, d) { return document.getElementById(`mk-${el.dataset.k}-${el.dataset.r}-${+el.dataset.i + d}`); }
  document.addEventListener("input", (e) => {
    const el = e.target; if (!el.classList || !el.classList.contains("mk-c")) return;
    const ch = el.dataset.k === "rn" ? el.value.replace(/\D/g, "") : clean(el.value);
    el.value = ch.slice(-1); if (el.value) { const nx = cellEl(el, 1) || (el.dataset.k === "rn" ? document.getElementById(`mk-ra-${el.dataset.r}-0`) : null); if (nx) nx.focus(); }
    store(el.dataset.k, el.dataset.r);
  });
  document.addEventListener("keydown", (e) => {
    const el = e.target; if (!el.classList || !el.classList.contains("mk-c")) return;
    if (e.key === "Backspace" && !el.value) { const pv = cellEl(el, -1); if (pv) { pv.value = ""; pv.focus(); store(el.dataset.k, el.dataset.r); } e.preventDefault(); }
    else if (e.key === "ArrowLeft") { const pv = cellEl(el, -1); if (pv) { pv.focus(); e.preventDefault(); } }
    else if (e.key === "ArrowRight") { const nx = cellEl(el, 1); if (nx) { nx.focus(); e.preventDefault(); } }
    else if (e.key === "Enter") { e.preventDefault(); const nx = document.getElementById(`mk-${el.dataset.k}-${+el.dataset.r + 1}-0`); if (nx) nx.focus(); }
    else if (e.key.length === 1 && el.value && !e.ctrlKey && !e.metaKey && (el.dataset.k === "rn" ? /\d/.test(e.key) : clean(e.key) !== "")) { el.value = ""; } // печать поверх занятой клетки — заменяет символ
  });
  document.addEventListener("paste", (e) => {
    const el = e.target; if (!el.classList || !el.classList.contains("mk-c")) return; e.preventDefault();
    let t = (e.clipboardData || window.clipboardData).getData("text"); t = el.dataset.k === "rn" ? t.replace(/\D/g, "") : clean(t);
    let cur = el; for (const ch of t) { if (!cur) break; cur.value = ch; cur = cellEl(cur, 1); } (cur || el).focus(); store(el.dataset.k, el.dataset.r);
  });
  document.addEventListener("focusin", (e) => { const el = e.target; if (el.classList && el.classList.contains("mk-c")) { setTimeout(() => { try { if (document.activeElement === el) el.select(); } catch (er) {} }, 0); } });
  window.mkB2 = (i, v) => { const c = M.cur; if (!live()) return; c.b2 = c.b2 || ["", ""]; c.b2[i] = v; dirty();
    if (exOf(c) === "roge") { const wc = document.getElementById("mkWc" + i); if (wc) { const w = words(v); wc.textContent = w + " " + plural(w, "слово", "слова", "слов"); wc.classList.toggle("low", w < 70); } return; } // ОГЭ: изложение и сочинение — каждое от 70 слов
    const wc = document.getElementById("mkWc"); if (wc) { const w = words(c.b2.join(" ")); wc.textContent = w + " " + plural(w, "слово", "слова", "слов"); wc.classList.toggle("low", w < 150); } };
  // ОГЭ, изложение: текст «звучит» — читает голос браузера (два раза, как на экзамене); можно показать текст для самопроверки
  const LS_ = (k) => "mk_listen_" + (M.cur ? M.cur.id : "") + k;
  window.mkListen = () => {
    const c = M.cur, t = c && (c.tasks || []).find((x) => x.n === 1); if (!t || !t.listen) return;
    const n = +(ls.get(LS_("n")) || 0); if (n >= 2 && live()) { say("Текст уже прозвучал два раза — как на экзамене"); return; }
    try { const S = window.speechSynthesis; if (!S || typeof SpeechSynthesisUtterance === "undefined") throw 0; S.cancel();
      const u = new SpeechSynthesisUtterance(t.listen); u.lang = "ru-RU"; u.rate = 0.9; const v = (S.getVoices() || []).find((x) => /^ru/i.test(x.lang)); if (v) u.voice = v;
      u.onend = () => { M.speaking = false; paint(); }; M.speaking = true; S.speak(u); ls.set(LS_("n"), String(n + 1)); paint();
    } catch (e) { say("Браузер не умеет читать вслух — откройте текст и прочитайте его дважды, затем скройте"); }
  };
  window.mkListenStop = () => { try { window.speechSynthesis.cancel(); } catch (e) {} M.speaking = false; paint(); };
  window.mkShowText = () => { M.open.listen = !M.open.listen; paint(); };

  // ---------- декоративные штрихкод и QR (по номеру варианта) ----------
  function rnd(seed) { let x = 0; for (const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function qr(seed) {
    const R = rnd(seed), N = 21; let s = ""; const fin = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#111"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#111"/>`;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const inF = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12); if (!inF && R() > 0.52) s += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }
    return `<svg class="mk-qr" viewBox="-1 -1 23 23" aria-hidden="true"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/><g fill="#111">${s}</g>${fin(0, 0)}${fin(14, 0)}${fin(0, 14)}</svg>`;
  }
  function bar(seed) { const R = rnd(seed + "b"); let x = 0, s = ""; while (x < 150) { const w = 1 + Math.floor(R() * 3); if (R() > 0.45) s += `<rect x="${x}" y="0" width="${w}" height="34"/>`; x += w + 1; } return `<svg class="mk-bar" viewBox="0 0 150 34" preserveAspectRatio="none" aria-hidden="true"><g fill="#111">${s}</g></svg>`; }
  const code = (kim, sheet) => String(2700000000000 + (+kim || 0) * 10 + sheet).slice(0, 13);

  // ---------- КИМ ----------
  const REF = `<div class="mk-ref"><h4>Справочные материалы</h4><div class="mk-refg">
    <div>sin<sup>2</sup><i>α</i> + cos<sup>2</sup><i>α</i> = 1</div><div>sin 2<i>α</i> = 2 sin <i>α</i> · cos <i>α</i></div><div>cos 2<i>α</i> = cos<sup>2</sup><i>α</i> − sin<sup>2</sup><i>α</i></div>
    <div>sin(<i>α</i> + <i>β</i>) = sin <i>α</i> · cos <i>β</i> + cos <i>α</i> · sin <i>β</i></div><div>cos(<i>α</i> + <i>β</i>) = cos <i>α</i> · cos <i>β</i> − sin <i>α</i> · sin <i>β</i></div></div></div>`;
  const exRow = (cells0) => `<span class="mk-exr"><b>1</b>${cells0.map((x) => `<i>${x}</i>`).join("")}</span>`;
  // инструкции к обложке — по экзамену (по образцу демоверсий ФИПИ, в нашем изложении)
  function instr(c) {
    const ex = exOf(c), x = X(c);
    if (ex === "roge") return `
        <p>Экзаменационная работа состоит из трёх частей, включающих в себя 13 заданий.</p>
        <p>Часть 1 включает одно задание и представляет собой небольшую письменную работу по тексту (сжатое изложение). Исходный текст для сжатого изложения прослушивается два раза. Задание 1 выполняется на бланке ответов № 2.</p>
        <p>Часть 2 (задания 2–12) выполняется на основе прочитанного текста. Ответами к заданиям 2–12 являются цифра (число), последовательность цифр или слово (несколько слов). Ответ запишите в поле ответа в тексте работы, а затем перенесите в бланк ответов № 1 справа от номера задания, начиная с первой клеточки, без пробелов, запятых и других дополнительных символов.</p>
        <div class="mk-ex"><div class="mk-exk">КИМ<span>Ответ: <u>&nbsp;235&nbsp;</u>.</span></div><div class="mk-exb">Бланк${exRow(["2", "3", "5", "", "", "", ""])}</div></div>
        <p>Часть 3 включает одно задание — сочинение-рассуждение по прочитанному тексту (13.1, 13.2 или 13.3). Задание 13 выполняется на бланке ответов № 2. Объём изложения и сочинения — не менее 70 слов каждое.</p>
        <p>На выполнение экзаменационной работы по русскому языку отводится <b>${x.timeTxt}</b>. Можно пользоваться орфографическим словарём.</p>
        <p>Баллы за изложение, тест и сочинение, а также за грамотность (ГК1–ГК4) и фактическую точность (ФК1) суммируются. <b>Записи в черновике, а также в тексте КИМ не учитываются при оценивании работы.</b></p>
        <p class="mk-luck">Желаем успеха!</p>`;
    if (ex === "rege") return `
        <p>Экзаменационная работа состоит из двух частей, включающих в себя 27 заданий. Часть 1 содержит 26 заданий с кратким ответом. Часть 2 содержит 1 задание с развёрнутым ответом (сочинение).</p>
        <p>На выполнение экзаменационной работы по русскому языку отводится <b>${x.timeTxt}</b>.</p>
        <p>Ответами к заданиям 1–26 являются цифра (число), последовательность цифр или слово (несколько слов). Ответ запишите в поле ответа в тексте работы, а затем перенесите в бланк ответов № 1 справа от номера задания, начиная с первой клеточки, без пробелов, запятых и других дополнительных символов. Каждую букву или цифру пишите в отдельной клеточке.</p>
        <div class="mk-ex"><div class="mk-exk">КИМ<span>Ответ: <u>&nbsp;ЗВОНИТ&nbsp;</u>.</span></div><div class="mk-exb">Бланк${exRow(["З", "В", "О", "Н", "И", "Т", ""])}</div></div>
        <p>Задание 27 выполняется на бланке ответов № 2. Объём сочинения — не менее 150 слов; работа меньше 150 слов оценивается 0 баллов.</p>
        <p>При выполнении заданий можно пользоваться черновиком и орфографическим словарём. <b>Записи в черновике, а также в тексте КИМ не учитываются при оценивании работы.</b></p>
        <p>Баллы, полученные за выполненные задания, суммируются. Постарайтесь выполнить как можно больше заданий и набрать наибольшее количество баллов.</p>
        <p class="mk-luck">Желаем успеха!</p>`;
    if (ex === "iege") return `
        <p>Экзаменационная работа выполняется на компьютере и состоит из 27 заданий с кратким ответом. Ответы вводятся в поля для ответа.</p>
        <p>На выполнение экзаменационной работы по информатике отводится <b>${x.timeTxt}</b>.</p>
        <p>Ответом к заданиям является число, последовательность символов (букв или цифр) или несколько чисел. В заданиях 26 и 27 ответ — два числа: впишите их по порядку, как в условии (в два поля или в одно через пробел). Если в одном поле нужно записать несколько чисел, оставьте между ними пустую клеточку.</p>
        <div class="mk-ex"><div class="mk-exk">Ответ<span><u>&nbsp;12&nbsp;</u> <u>&nbsp;345&nbsp;</u></span></div><div class="mk-exb">Поле${exRow(["1", "2", "", "3", "4", "5", ""])}</div></div>
        <p>На экзамене можно пользоваться установленными на компьютере средами программирования, редакторами и электронными таблицами. Файлы к заданиям в тренировочном варианте не прилагаются — для таких заданий в условии дан пример данных.</p>
        <p>Баллы, полученные за выполненные задания, суммируются. Постарайтесь выполнить как можно больше заданий и набрать наибольшее количество баллов.</p>
        <p class="mk-luck">Желаем успеха!</p>`;
    return `
        <p>Экзаменационная работа состоит из двух частей и включает в себя ${(c.spec || []).length || 19} заданий. Часть 1 содержит ${c.short || 12} заданий с кратким ответом базового и повышенного уровней сложности. Часть 2 содержит ${((c.spec || []).length || 19) - (c.short || 12)} заданий с развёрнутым ответом повышенного и высокого уровней сложности.</p>
        <p>На выполнение экзаменационной работы по математике отводится <b>3 часа 55 минут (235 минут)</b>.</p>
        <p>Ответы к заданиям 1–${c.short || 12} записываются в виде целого числа или конечной десятичной дроби. Числа запишите в поля ответов в тексте работы, а затем перенесите в бланк ответов № 1 справа от номера задания, начиная с первой клеточки. Каждую цифру, знак «минус» и запятую пишите в отдельной клеточке. Единицы измерения писать не нужно.</p>
        <div class="mk-ex"><div class="mk-exk">КИМ<span>Ответ: <u>&nbsp;−0,8&nbsp;</u>.</span></div><div class="mk-exb">Бланк${exRow(["-", "0", ",", "8", "", "", ""])}</div></div>
        <p>При выполнении заданий ${(c.short || 12) + 1}–${(c.spec || []).length || 19} требуется записать полное решение и ответ в бланке ответов № 2.</p>
        <p>При выполнении работы разрешается использовать линейку.</p>
        <p>Все бланки ЕГЭ заполняются яркими чёрными чернилами. Допускается использование гелевой или капиллярной ручки.</p>
        <p>При выполнении заданий можно пользоваться черновиком. <b>Записи в черновике, а также в тексте КИМ не учитываются при оценивании работы.</b></p>
        <p>Баллы, полученные за выполненные задания, суммируются. Постарайтесь выполнить как можно больше заданий и набрать наибольшее количество баллов.</p>
        <p>После завершения работы проверьте, что ответ на каждое задание в бланках ответов № 1 и № 2 записан под правильным номером.</p>
        <p class="mk-luck">Желаем успеха!</p>`;
  }
  function cover(c) {
    const x = X(c), ex = exOf(c);
    return `<article class="mk-paper mk-cover mk-x-${ex}">
      <div class="mk-runh"><span>Тренировочный вариант</span><span>${E(x.run)}</span></div>
      <div class="mk-ctitle"><div class="mk-c1">${x.oge ? "Основной государственный экзамен" : "Единый государственный экзамен"}</div><div class="mk-c2">${E(x.dat)}</div>${x.lvl ? `<div class="mk-c3">${E(x.lvl)}</div>` : ""}
        <div class="mk-var">Вариант № <b>${E(c.kim)}</b></div><div class="mk-note">Тренировочный вариант в формате ${ex === "ege" ? (c.legacy ? "проекта ЕГЭ-2027 (20 заданий)" : "ЕГЭ-2027") : x.oge ? "ОГЭ-2026" : "ЕГЭ-2026"} · составлен из заданий банка · не является официальным материалом ФИПИ</div></div>
      <h3 class="mk-h">Инструкция по выполнению работы</h3>
      <div class="mk-instr">${instr(c)}</div>
      ${ex === "ege" ? REF : ""}${filesAll(c)}
    </article>`;
  }
  // v139: КЕГЭ — как на экзамене: перед заданиями список всех файлов (у каждого задания — свой блок «Скачать» ниже)
  const filesAll = (c) => { const L = (c.tasks || []).filter((t) => t.files && t.files.length); if (!L.length || typeof infFiles !== "function") return "";
    return `<h3 class="mk-h">Файлы к заданиям</h3><div class="mk-files">${L.map((t) => `<div class="mk-frow"><a class="mk-fn" href="#mkT${t.n}">№ ${t.n}</a>${infFiles(t.files, { compact: 1 })}</div>`).join("")}</div>`; };
  // условие: у информатики — разметка с кодом (inf.js), у остальных — текст с формулами
  const body = (c, s) => (exOf(c) === "iege" && typeof window.infMd === "function" ? `<div class="mk-md">${window.infMd(s)}</div>` : `<div class="mk-tt">${E(s)}</div>`);
  function taskHTML(t, c, fin, own) {
    const short = isA(c, t.n), d = drafts(), two = (c.two || []).includes(t.n);
    const line = short ? (fin ? "" : `<div class="mk-ans">Ответ: <input class="mk-draft" value="${E(d[t.n] || "")}" oninput="mkDraft(${t.n},this.value)" aria-label="Ответ на задание ${t.n} в КИМ (черновик)" autocomplete="off" placeholder="${two ? "два числа через пробел" : ""}">.</div>`) : "";
    const txt = own != null ? own : t.text;
    return `<section class="mk-task" id="mkT${t.n}"><div class="mk-no">${t.n}</div><div class="mk-tbd">${body(c, txt)}${t.fig ? `<div class="mk-fig">${fig(t.fig)}</div>` : ""}${t.files && typeof infFiles === "function" ? infFiles(t.files) : ""}${line}</div></section>`;
  }
  const rng = (a) => (a.length > 1 ? `${a[0]}–${a[a.length - 1]}` : String(a[0]));
  /** русский: общий исходный текст печатается один раз перед заданиями своего блока (№1–3, №22–26 и сочинение) */
  function rusTasks(list, c, fin) {
    let h = "", prev = null;
    for (const t of list) {
      if (t.src != null) {
        const g = t.g || "n" + t.n, grp = list.filter((x) => (x.g || "n" + x.n) === g && x.src != null).map((x) => x.n);
        if (g !== prev) {
          const seenAbove = t.n === c.essay && c.tasks.some((x) => x.g && x.g === t.g && x.n < t.n);
          h += seenAbove ? `<div class="mk-pi">Сочинение пишется по тексту, приведённому выше (задания ${rng(c.tasks.filter((x) => x.g === t.g && x.n < t.n).map((x) => x.n))}).</div>`
            : `<div class="mk-src"><div class="mk-srch">Прочитайте текст и выполните ${grp.length > 1 ? `задания ${rng(grp)}` : `задание ${grp[0]}`}.</div><div class="mk-srct">${E(t.src)}</div></div>`;
        }
        prev = g; h += taskHTML(t, c, fin, t.q || ""); continue;
      }
      prev = null; h += taskHTML(t, c, fin);
    }
    return h;
  }
  /** ОГЭ, задание 1: «аудиозапись» (голос браузера), текст — только по кнопке */
  function listenHTML(t, c, fin) {
    const n = +(ls.get(LS_("n")) || 0), show = fin || M.open.listen, can = typeof window.speechSynthesis !== "undefined";
    return `<section class="mk-task mk-izl" id="mkT1"><div class="mk-no">1</div><div class="mk-tbd"><div class="mk-tt">${E(t.q || "Прослушайте текст и напишите сжатое изложение.")}</div>
      <div class="mk-aud"><div class="mk-audh"><span class="mk-wave${M.speaking ? " on" : ""}" aria-hidden="true">${"<i></i>".repeat(14)}</span><div><b>Аудиозапись исходного текста</b><div class="mk-auds">${fin ? "Текст изложения — ниже" : M.speaking ? "Звучит… Слушайте и записывайте ключевые слова в черновик" : `Прослушано: ${Math.min(n, 2)} из 2${can ? "" : " · браузер не умеет читать вслух — откройте текст"}`}</div></div></div>
        ${fin ? "" : `<div class="mk-audb">${M.speaking ? `<button onclick="mkListenStop()">■ Остановить</button>` : `<button class="pri" onclick="mkListen()" ${n >= 2 || !can ? "disabled" : ""}>▶ ${n ? "Прослушать ещё раз" : "Прослушать"}</button>`}<button onclick="mkShowText()">${M.open.listen ? "Скрыть текст" : "Показать текст"}</button></div>
        <div class="mk-auds">На экзамене текст не показывают — он звучит два раза. Показывайте его, только если нечем слушать.</div>`}
        ${show ? `<div class="mk-srct mk-ltxt">${E(t.listen || "")}</div>` : ""}</div>
      <div class="mk-pi" style="margin:12px 0 0">Изложение пишите на <b>БЛАНКЕ ОТВЕТОВ № 2</b>, лист «Изложение». Объём — не менее 70 слов.</div></div></section>`;
  }
  function kim(c, fin) {
    const ex = exOf(c), x = X(c), p1 = c.tasks.filter((t) => isA(c, t.n)), p2 = c.tasks.filter((t) => !isA(c, t.n));
    const run = `<div class="mk-runh"><span>Тренировочный вариант № ${E(c.kim)}</span><span>${E(x.run)}</span></div>`;
    if (ex === "roge") { const t1 = c.tasks.find((t) => t.n === 1), t13 = c.tasks.filter((t) => t.n === 13);
      return `<article class="mk-paper mk-kim mk-x-roge">${run}
      <h3 class="mk-part">Часть 1</h3>
      <div class="mk-pi">Прослушайте текст и выполните задание 1 на <b>БЛАНКЕ ОТВЕТОВ № 2</b>. Сначала запишите номер задания, а затем текст сжатого изложения.</div>
      ${t1 ? listenHTML(t1, c, fin) : ""}
      <h3 class="mk-part">Часть 2</h3>
      <div class="mk-pi">Ответами к заданиям 2–12 являются цифра (число), последовательность цифр или слово (несколько слов). Запишите ответ в поле ответа в тексте работы, а затем перенесите в <b>БЛАНК ОТВЕТОВ № 1</b> справа от номера задания, начиная с первой клеточки, без пробелов, запятых и других дополнительных символов.</div>
      ${rusTasks(p1, c, fin)}
      <div class="mk-remind">Не забудьте перенести все ответы в бланк ответов № 1 в соответствии с инструкцией по выполнению работы.</div>
      <h3 class="mk-part">Часть 3</h3>
      <div class="mk-pi">Используя прочитанный текст из части 2, выполните задание 13 на <b>БЛАНКЕ ОТВЕТОВ № 2</b>, лист «Сочинение». Объём сочинения — не менее 70 слов. Работа, написанная без опоры на прочитанный текст, не оценивается.</div>
      ${rusTasks(t13, c, fin)}</article>`; }
    if (ex === "iege") return `<article class="mk-paper mk-kim mk-x-iege">${run}
      <div class="mk-pi">Ответы к заданиям 1–27 вводятся в <b>ФОРМУ ОТВЕТОВ</b> (вкладка «Ответы»). Ответ — число, последовательность символов или несколько чисел; в заданиях 26 и 27 — два числа по порядку, как в условии.</div>
      ${p1.map((t) => taskHTML(t, c, fin)).join("")}
      <div class="mk-remind">Проверьте, что все ответы перенесены в форму ответов под правильными номерами.</div></article>`;
    if (ex === "rege") return `<article class="mk-paper mk-kim mk-x-rege">${run}
      <h3 class="mk-part">Часть 1</h3>
      <div class="mk-pi">Ответами к заданиям 1–26 являются цифра (число), последовательность цифр или слово (несколько слов). Запишите ответ в поле ответа в тексте работы, а затем перенесите в <b>БЛАНК ОТВЕТОВ № 1</b> справа от номера задания, начиная с первой клеточки, без пробелов, запятых и других дополнительных символов.</div>
      ${rusTasks(p1, c, fin)}
      <div class="mk-remind">Не забудьте перенести все ответы в бланк ответов № 1 в соответствии с инструкцией по выполнению работы.</div>
      <h3 class="mk-part">Часть 2</h3>
      <div class="mk-pi">Для ответа на задание 27 используйте <b>БЛАНК ОТВЕТОВ № 2</b>. Объём сочинения — не менее 150 слов. Сочинение пишите разборчиво.</div>
      ${rusTasks(p2, c, fin)}</article>`;
    return `<article class="mk-paper mk-kim">${run}
      <h3 class="mk-part">Часть 1</h3>
      <div class="mk-pi">Ответом к заданиям 1–${c.short || 12} является целое число или конечная десятичная дробь. Запишите число в поле ответа в тексте работы, затем перенесите его в <b>БЛАНК ОТВЕТОВ № 1</b> справа от номера соответствующего задания, начиная с первой клеточки. Каждую цифру, знак «минус» и запятую пишите в отдельной клеточке в соответствии с приведёнными в бланке образцами. Единицы измерения писать не нужно.</div>
      ${p1.map((t) => taskHTML(t, c, fin)).join("")}
      <div class="mk-remind">Не забудьте перенести все ответы в бланк ответов № 1 в соответствии с инструкцией по выполнению работы. Проверьте, чтобы каждый ответ был записан в строке с номером соответствующего задания.</div>
      <h3 class="mk-part">Часть 2</h3>
      <div class="mk-pi">Для записи решений и ответов на задания ${(c.short || 12) + 1}–${(c.spec || []).length || 19} используйте <b>БЛАНК ОТВЕТОВ № 2</b>. Запишите сначала номер выполняемого задания (${(c.short || 12) + 1}, ${(c.short || 12) + 2} и т. д.), а затем полное обоснованное решение и ответ. Ответы записывайте чётко и разборчиво.</div>
      ${p2.map((t) => taskHTML(t, c, fin)).join("")}
      <div class="mk-remind">Проверьте, что каждый ответ записан рядом с номером соответствующего задания.</div>
      ${REF}
    </article>`;
  }

  // ---------- бланки ----------
  const SAMPLE = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ".split("").concat("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""), "0123456789".split(""), [",", "-"]);
  function head(c, title, sheet) {
    return `<div class="bl-top">${qr(c.kim + sheet)}<div class="bl-tt"><div class="bl-ege">${X(c).oge ? "Основной государственный экзамен" : "Единый государственный экзамен"}</div><div class="bl-name">${title}</div><div class="bl-train">тренировочный бланк · не является официальным документом</div></div>
      <div class="bl-bc">${bar(c.kim + sheet)}<span>${code(c.kim, sheet)}</span></div></div>
      <div class="bl-meta"><label>Код региона<span class="bl-box">${"<i></i>".repeat(2)}</span></label><label>Код предмета<span class="bl-box">${X(c).code.split("").map((d) => `<i>${d}</i>`).join("")}</span></label>
        <label class="bl-wide">Название предмета<span class="bl-subj">${E(X(c).subj)}</span></label>${sheet ? `<label>Лист<span class="bl-box"><i>${sheet}</i></span></label>` : `<label>Номер варианта<span class="bl-box">${String(c.kim).split("").map((x) => `<i>${x}</i>`).join("")}</span></label>`}</div>`;
  }
  function blank1(c, fin) {
    const dis = !live(), b1 = c.b1 || {}, repl = c.repl || [], res = fin && c.result;
    const ex = exOf(c), two = c.two || [], last = (c.spec || []).length || 20;
    const mark = (n) => { if (!res || !isA(c, n)) return ""; const p = res.auto[n] || 0, mx = maxOf(c, n); return p >= mx ? " ok" : p > 0 ? " part" : " bad"; };
    const row = (n) => { const act = isA(c, n);
      if (ex === "iege" && n === 25) return `<div class="bl-r bl-long-r${mark(n)}"><span class="bl-n">25</span><input class="bl-long" id="mk-long-25" value="${E(b1[25] || "")}" maxlength="200" inputmode="numeric" placeholder="таблица: числа по строкам через пробел" oninput="mkLong(25,this.value)" ${dis ? "disabled" : ""} aria-label="Ответ на задание 25"></div>`;
      if ((c.four || []).includes(n)) return `<div class="bl-r bl-two bl-four${mark(n)}"><span class="bl-n">${n}</span><span class="bl-tw">${[["", "А: 1-е число"], ["b", "А: 2-е число"], ["c", "Б: 1-е число"], ["d", "Б: 2-е число"]].map(([k, l]) => `<span class="bl-tl">${l}</span><span class="bl-cells">${cells("b1", n + k, b1[n + k], NCELL, dis)}</span>`).join("")}</span></div>`; // v139: №27 — файлы А и Б
      if (two.includes(n)) return `<div class="bl-r bl-two${mark(n)}"><span class="bl-n">${n}</span><span class="bl-tw"><span class="bl-tl">1-е число</span><span class="bl-cells">${cells("b1", n, b1[n], NCELL, dis)}</span><span class="bl-tl">2-е число</span><span class="bl-cells">${cells("b1", n + "b", b1[n + "b"], NCELL, dis)}</span></span></div>`;
      return `<div class="bl-r${act ? "" : " off"}${mark(n)}"><span class="bl-n">${n}</span><span class="bl-cells">${cells("b1", n, b1[n], NCELL, dis || !act)}</span></div>`; };
    const col = (a, b) => { let h = ""; for (let n = a; n <= b; n++) h += row(n); return `<div class="bl-col">${h}</div>`; };
    const rp = (i) => { const r = repl[i] || {}; return `<div class="bl-r bl-rp"><span class="bl-cells bl-rn">${cells("rn", i, r.n, 2, dis)}</span><span class="bl-dash">–</span><span class="bl-cells">${cells("ra", i, r.a, NCELL, dis)}</span></div>`; };
    let rh = ""; for (let i = 0; i < NREPL; i++) rh += rp(i);
    const sig = window.__plan && (window.__plan.lastName || window.__plan.firstName) ? E(window.__plan.lastName || window.__plan.firstName) : "";
    if (ex === "iege") return `<div class="bl bl1 bl-kege">${head(c, "Форма ответов КЕГЭ", 0)}
      <div class="bl-h">Ответы на задания 1–27</div>
      <div class="bl-hint">${dis ? "" : "На КЕГЭ ответы вводятся в программу на компьютере. Здесь — по символу в клеточку; несколько чисел в одном поле разделяй пустой клеточкой. В заданиях 26 и 27 — два числа по порядку, как в условии (в №27 — одной строкой)."}</div>
      <div class="bl-cols">${col(1, 14)}${col(15, last)}</div></div>`;
    return `<div class="bl bl1">${head(c, "Бланк ответов № 1", 0)}
      <div class="bl-sample"><span class="bl-lab">Образец написания символов:</span><span class="bl-sym">${SAMPLE.map((x) => `<i>${x}</i>`).join("")}</span></div>
      <div class="bl-who"><label>Подпись участника ${X(c).oge ? "ОГЭ" : "ЕГЭ"} строго внутри окошка<span class="bl-sign">${sig}</span></label><span class="bl-res">Резерв-4 <i></i></span><span class="bl-res">Резерв-5 <i></i></span></div>
      <div class="bl-h">Результаты выполнения заданий с КРАТКИМ ОТВЕТОМ</div>
      <div class="bl-hint">${dis ? "" : ex === "roge" ? "Пиши по одной букве или цифре в клеточку, начиная с первой, без пробелов и запятых. Заполняются поля 2–12; изложение (1) и сочинение (13) — в бланке № 2." : (ex === "rege" ? "Пиши по одной букве или цифре в клеточку, начиная с первой, без пробелов и запятых. Заполняются поля 1–26; сочинение — в бланке № 2." : "Пиши по одному символу в клеточку, начиная с первой. Знак «минус» и запятая — в отдельных клеточках. Для профильной математики заполняются поля 1–13.")}</div>
      <div class="bl-cols">${col(1, 20)}${col(21, 40)}</div>
      <div class="bl-h">Замена ошибочных ответов на задания с КРАТКИМ ОТВЕТОМ</div>
      <div class="bl-hint">${dis ? "" : "Ошибся в бланке? Ничего не зачёркивай: впиши номер задания в две левые клеточки, а после тире — верный ответ. Засчитается последняя замена."}</div>
      <div class="bl-cols bl-rcols"><div class="bl-col">${rh}</div></div>
      <div class="bl-foot"><label>Количество заполненных полей «Замена ошибочных ответов»<span class="bl-box"><i id="mkRc">${replCount() || "X"}</i></span></label><label>Подпись организатора<span class="bl-sign"></span></label></div>
    </div>`;
  }
  const words = (s) => (String(s || "").match(/[A-Za-zА-Яа-яЁё0-9]+(?:[-’'][A-Za-zА-Яа-яЁё0-9]+)*/g) || []).length;
  function blank2(c) {
    const dis = !live(), b2 = c.b2 || ["", ""], rus = exOf(c) === "rege";
    if (exOf(c) === "roge") { // ОГЭ: лист 1 — изложение (задание 1), лист 2 — сочинение (задание 13); у каждого свой счётчик слов
      const sh = (i, n, name, ph) => { const w = words(b2[i]); return `<div class="bl bl2">${head(c, "Бланк ответов № 2", i + 1)}
        <div class="bl-hint bl-b2h"><b>${name}</b> · запишите номер задания <b>${n})</b>, затем текст. Пишите аккуратно и разборчиво. <span class="mk-wc${w < 70 ? " low" : ""}" id="mkWc${i}">${w} ${plural(w, "слово", "слова", "слов")}</span></div>
        <textarea class="bl-lines" id="mkB2${i}" spellcheck="false" ${dis ? "readonly" : ""} oninput="mkB2(${i},this.value)" aria-label="Бланк ответов № 2: ${name}" placeholder="${dis ? "" : ph}">${E(b2[i] || "")}</textarea></div>`; };
      return `<div class="bl-note">Изложение и сочинение — не меньше 70 слов каждое. После сдачи оценишь их сам: изложение по ИК1–ИК3, сочинение по СК1–СК4, грамотность по ГК1–ГК4 и ФК1. Сочинение можно отправить репетитору.</div>${sh(0, 1, "Изложение", "1) …")}${sh(1, 13, "Сочинение", "13.3) …")}`;
    }
    const sheet = (i) => `<div class="bl bl2">${head(c, "Бланк ответов № 2", i + 1)}
      <div class="bl-hint bl-b2h">${rus ? "Запишите номер задания <b>27)</b> и напишите сочинение по прочитанному тексту. Пишите аккуратно и разборчиво, соблюдая разметку страницы." : "Отвечая на задания с РАЗВЁРНУТЫМ ОТВЕТОМ, пишите аккуратно и разборчиво, соблюдая разметку страницы. Не забудьте указать номер задания, на которое вы отвечаете, например <b>14)</b>."}</div>
      <textarea class="bl-lines" id="mkB2${i}" spellcheck="false" ${dis ? "readonly" : ""} oninput="mkB2(${i},this.value)" aria-label="Бланк ответов № 2, лист ${i + 1}" placeholder="${i === 0 && !dis ? (rus ? "27) …" : "14) …") : ""}">${E(b2[i] || "")}</textarea>
      <div class="bl-b2f">${i === 0 ? "При недостатке места для ответа используйте лист 2 бланка ответов № 2" : `Дополнительный бланк ответов № 2 <span class="bl-box">${"<i></i>".repeat(13)}</span>`}</div></div>`;
    if (rus) { const w = words(b2.join(" ")); return `<div class="bl-note">Сочинение (задание 27) — не меньше 150 слов. После сдачи оценишь его сам по критериям К1–К10. <span class="mk-wc${w < 150 ? " low" : ""}" id="mkWc">${w} ${plural(w, "слово", "слова", "слов")}</span></div>${sheet(0)}${sheet(1)}`; }
    return `<div class="bl-note">Можно решать на бумаге, как на экзамене, а здесь записать ход решения и ответы — после сдачи сравнишь с эталоном по критериям.</div>${sheet(0)}${sheet(1)}`;
  }

  // ---------- экраны ----------
  // что рассказать на первом экране — по экзамену
  const HERO = {
    ege: { h: "Пробный ЕГЭ — как настоящий", p: "КИМ из 19 заданий, бланк ответов № 1 с клеточками, бланк № 2 для решений и таймер на 3 часа 55 минут. В конце — первичные и тестовые баллы.", btn: "Начать пробный ЕГЭ",
      how: [["Открой КИМ", "Сначала обложка и инструкция, как на экзамене. Время пойдёт, когда нажмёшь «Начать»."], ["Перенеси ответы в бланк", "Засчитывается только бланк № 1 — по символу в клеточку. Ошибся — поле «Замена ошибочных ответов»."], ["Сдай и проверь", "Первая часть проверяется сразу, вторую оценишь сам по критериям рядом с эталонным решением."]],
      foot: "* Ориентировочно: по шкале перевода ЕГЭ-2026 (32 первичных балла). Структура ЕГЭ-2027 утверждена и совпадает с 2026 годом, шкалу 2027 года публикуют ближе к экзамену." },
    rege: { h: "Пробный ЕГЭ по русскому — как настоящий", p: "27 заданий по структуре КИМ: тексты для заданий 1–3 и 22–26, бланк ответов № 1 с клеточками, сочинение на бланке № 2 и таймер на 3 часа 30 минут.", btn: "Начать пробный ЕГЭ",
      how: [["Прочитай текст и задания", "Исходный текст печатается один раз перед своими заданиями — как в настоящем КИМ."], ["Перенеси ответы в бланк", "Слова и цифры — по букве в клеточку, без пробелов и запятых. Ошибся — поле «Замена ошибочных ответов»."], ["Сдай и проверь", "Задания 1–26 проверяются сразу (за №8 и №22 — частичный балл), сочинение оценишь сам по критериям К1–К10."]],
      foot: "* По шкале перевода баллов ЕГЭ по русскому языку 2026 года (Рособрнадзор). Шкала 2027 года может отличаться." },
    iege: { h: "Пробный КЕГЭ — как настоящий", p: "27 заданий с кратким ответом, форма ответов как в программе КЕГЭ и таймер на 3 часа 55 минут. Условия с кодом на Python, в №26 и №27 — ответ из двух чисел.", btn: "Начать пробный КЕГЭ",
      how: [["Открой вариант", "Сначала инструкция, как на экзамене. Время пойдёт, когда нажмёшь «Начать»."], ["Введи ответы", "По символу в клеточку. Несколько чисел в одном поле — через пустую клеточку; в №26 и №27 — два числа по порядку, можно через пробел в одной строке."], ["Сдай и проверь", "Всё проверяется автоматически. За №26 и №27 два верных числа — 2 балла; 1 балл ставится, если верно только одно число на своём месте или числа верны, но переставлены (как в спецификации КИМ ЕГЭ 2027)."]],
      foot: "* По шкале перевода баллов ЕГЭ по информатике 2026 года (Рособрнадзор). Шкала 2027 года может отличаться." },
    roge: { h: "Пробный ОГЭ по русскому — как настоящий", p: "Изложение по прослушанному тексту, 11 заданий с кратким ответом, сочинение 13.1–13.3, бланки ответов и таймер на 3 часа 55 минут. В конце — отметка по шкале 2026 года.", btn: "Начать пробный ОГЭ",
      how: [["Прослушай и напиши изложение", "Текст читает голос — два раза, как на экзамене. Изложение — на бланке № 2."], ["Тест и бланк № 1", "Задания 10–12 и сочинение — по одному тексту. Ответы — по букве в клеточку, с полем «Замена ошибочных ответов»."], ["Сдай и проверь", "Задания 2–12 проверяются сразу, изложение и сочинение оценишь сам по критериям ФИПИ (ИК, СК, ГК, ФК) — и получишь отметку."]],
      foot: "* Отметка по шкале ОГЭ по русскому языку 2026 года (письмо Рособрнадзора от 25.02.2026 № 02-20): «3» — от 15 первичных баллов, «4» — от 26 (и не меньше 6 за грамотность ГК1–ГК4), «5» — от 33 (и не меньше 9 за грамотность)." },
  };
  function listView() {
    const L = M.list; if (!L) { if (!M.loading) loadList(); return `<div class="card mut">Загружаю…</div>`; }
    const ex = subjExam(), x = EX[ex], H = HERO[ex], mine = L.items.filter((i) => (i.exam || "ege") === ex);
    const open = mine.find((i) => !i.finished);
    const sw = ex === "rege" || ex === "roge" ? `<div class="mk-exsw" role="group" aria-label="Экзамен"><button class="${ex === "rege" ? "on" : ""}" onclick="mkExam('rege')" aria-pressed="${ex === "rege"}">ЕГЭ · 11 класс</button><button class="${ex === "roge" ? "on" : ""}" onclick="mkExam('roge')" aria-pressed="${ex === "roge"}">ОГЭ · 9 класс</button></div>` : "";
    const hero = `<section class="mk-hero mk-x-${ex}"><div class="mk-hin">${sw}<span class="mk-kick">${E(x.kick)}</span><h2>${E(H.h)}</h2>
      <p>${E(H.p)}</p>
      <div class="mk-facts"><span><b>${x.nums}</b> заданий</span><span><b>${x.time}</b> на работу</span><span><b>${x.pts}</b> ${x.ptsW}</span></div>
      <div class="mk-cta">${open ? `<button class="mk-b1" onclick="mkOpen('${open.id}')">${open.started ? "Вернуться к экзамену" : "Открыть вариант"}</button>` : `<button class="mk-b1" onclick="mkNew()" ${M.busy ? "disabled" : ""}>${H.btn}</button>`}
        ${L.unlimited ? "" : `<span class="mk-lim">На тарифе «Старт»: осталось ${L.left} из ${L.limit} в этом месяце (по всем предметам) · <a href="/billing.html">Pro — без ограничений</a></span>`}</div></div>
      <div class="mk-hart" aria-hidden="true"><div class="mk-mini">${(ex === "roge" ? ["2", "3", "5", "9", "11", "12"] : ex === "rege" ? ["1", "2", "3", "8", "22", "26"] : ex === "iege" ? ["1", "5", "17", "25", "26", "27"] : ["1", "2", "3", "4", "5", "6"]).map((n, i) => `<span><b>${n}</b>${"<i></i>".repeat(i % 3 + 2)}</span>`).join("")}</div></div></section>`;
    const how = `<div class="mk-how">${H.how.map(([t, s], i) => `<div class="card"><span class="mk-step">${i + 1}</span><b>${t}</b><div class="mut">${s}</div></div>`).join("")}</div>`;
    const rows = mine.map((i) => `<tr><td>${dt(i.createdAt)}</td><td>${E(i.kim)}</td><td>${i.finished ? `<b>${i.primary}</b> из ${i.max || L.max}` : "—"}</td><td>${i.finished ? `<b class="mk-ts">${i.grade ? "«" + i.test + "»" : i.test}</b>${i.selfDone ? "" : `<small class="mut"> без ${ex === "roge" ? "изложения и сочинения" : ex === "rege" ? "сочинения" : "2-й части"}</small>`}` : "—"}</td>
      <td>${i.finished ? "сдан" : i.started ? `<span class="mk-run">идёт</span>` : "не начат"}</td><td class="mk-act"><button onclick="mkOpen('${i.id}')">${i.finished ? "Результат" : "Открыть"}</button>${i.finished || !i.started ? `<button class="del" onclick="mkDel('${i.id}')">${typeof armed !== "undefined" && armed === "mkdel" + i.id ? "Точно?" : "Удалить"}</button>` : ""}</td></tr>`).join("");
    const other = L.items.length - mine.length;
    const hist = mine.length ? `<div class="card"><b>Мои пробники</b><div class="mk-tw"><table class="mk-tb"><thead><tr><th>Дата</th><th>Вариант</th><th>Первичный</th><th>${ex === "roge" ? "Отметка*" : "Тестовый*"}</th><th>Статус</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="mut mk-sm">${H.foot}${other ? ` Пробники по другим предметам — в их разделах (переключатель предмета вверху).` : ""}</div></div>` : "";
    return `${hero}${how}${M.err ? `<div class="card" style="color:var(--bad)">⚠️ ${E(M.err)}</div>` : ""}${hist}`;
  }
  const paneNames = (c) => (exOf(c) === "iege" ? [["kim", "Задания"], ["b1", "Ответы"]] : [["kim", "КИМ"], ["b1", "Бланк № 1"], ["b2", "Бланк № 2"]]);
  function bar0(c) {
    const fin = !!c.finished, panes = fin ? [["res", "Результат"], ...paneNames(c)] : paneNames(c);
    return `<div class="mk-bar0${live() ? " live" : ""}"><button class="mk-back" onclick="mkBack()" aria-label="К списку пробников">←</button><div class="mk-bt"><b>${E(X(c).name)}</b><span>вариант ${E(c.kim)}</span></div>
      ${c.started ? `<div class="mk-tabs" role="tablist">${panes.map(([k, n]) => `<button role="tab" aria-selected="${M.pane === k}" class="${M.pane === k ? "on" : ""} mk-p-${k}" onclick="mkPane('${k}')">${n}</button>`).join("")}</div>` : ""}
      ${live() ? `<div class="mk-time" title="Осталось времени"><span>осталось</span><b id="mkTimer">${hms(left())}</b></div><span class="mk-saved" id="mkSaved">${M.saved ? "сохранено" : ""}</span>
        <button class="mk-fin${typeof armed !== "undefined" && armed === "mkfin" ? " armed" : ""}" onclick="mkFinish()" ${M.busy ? "disabled" : ""}>${typeof armed !== "undefined" && armed === "mkfin" ? "Точно сдать?" : "Сдать работу"}</button>` : ""}</div>`;
  }
  function examView(c) {
    if (!c.started) return `<div class="mk-wrap mk-x-${exOf(c)}">${bar0(c)}${cover(c)}<div class="mk-go"><div><b>Готов?</b><div class="mut">После нажатия откроются задания и пойдёт время — ${X(c).timeShort}. Время не останавливается, даже если закрыть вкладку, как на настоящем экзамене.</div></div><button class="mk-b1" onclick="mkStart()">Начать экзамен</button></div></div>`;
    const fin = !!c.finished, ex = exOf(c);
    if (fin && M.pane === "res") return `<div class="mk-wrap mk-x-${ex}">${bar0(c)}${resultView(c)}</div>`;
    const pane = M.pane === "b2" && ex !== "iege" ? blank2(c) : blank1(c, fin);
    const sw = ex === "iege" ? `<button class="on" onclick="mkPane('b1')">Форма ответов</button>` : `<button class="${M.pane !== "b2" ? "on" : ""}" onclick="mkPane('b1')">Бланк № 1</button><button class="${M.pane === "b2" ? "on" : ""}" onclick="mkPane('b2')">Бланк № 2</button>`;
    return `<div class="mk-wrap mk-x-${ex}">${bar0(c)}<div class="mk-desk pane-${M.pane}"><div class="mk-left">${kim(c, fin)}</div><div class="mk-right"><div class="mk-sw">${sw}</div>${pane}</div></div></div>`;
  }
  const FOOT = {
    ege: "* Ориентировочно: по шкале перевода ЕГЭ-2026 — 32 первичных балла (структура 2027 года та же). Минимум для аттестата — 27 баллов, для поступления в вуз — 40.",
    rege: "* По шкале перевода ЕГЭ по русскому языку 2026 года: 50 первичных баллов → 100 тестовых. Минимум для аттестата — 24 балла, для поступления в вуз — 36 (в вузы Минобрнауки — 40).",
    iege: "* По шкале перевода ЕГЭ по информатике 2026 года: 29 первичных баллов → 100 тестовых. Минимум для поступления — 40 баллов, в вузы Минобрнауки — 46.",
  };
  const showAns = (s) => E(String(s || "").replace(/\$/g, ""));
  function essayCrit(c, t) {
    const cr = ((c.crit || {})[t.n] || {}).multi || [], sel = (c.self && c.self[t.n]) || {}, oge = exOf(c) === "roge";
    const title = !oge ? "Оцени сочинение по критериям К1–К10 — как эксперт на ЕГЭ" : t.n === 1 ? "Оцени изложение по критериям ИК1–ИК3 — как эксперт на ОГЭ" : "Оцени сочинение (СК1–СК4) и грамотность обеих работ (ГК1–ГК4, ФК1)";
    let grp = "";
    const rows = cr.map((q) => { const gh = q.group && q.group !== grp ? `<div class="mk-kg">${E(q.group)}</div>` : ""; grp = q.group || grp;
      return gh + `<fieldset class="mk-k"><legend><b>${E(q.k)}</b> ${E(q.name)} <span class="mut">· до ${q.max}</span></legend>${q.levels.map(([p, s]) => `<label class="${sel[q.k] !== undefined && +sel[q.k] === p ? "on" : ""}"><input type="radio" name="mkc${t.n}${E(q.k)}" ${sel[q.k] !== undefined && +sel[q.k] === p ? "checked" : ""} onchange="mkSelf(${t.n},${p},'${E(q.k)}')"><b>${p}</b><span>${E(s)}</span></label>`).join("")}</fieldset>`; }).join("");
    const note = !oge ? "Если К1 — 0 баллов, К2 и К3 тоже не засчитываются (правило ФИПИ). Сочинение меньше 150 слов — 0 баллов за всё задание."
      : t.n === 1 ? "Изложение меньше 70 слов оценивается 0 баллов по ИК1–ИК3." : "Сочинение меньше 70 слов, пересказ или работа не по тексту — 0 по СК1–СК4. Ошибки по ГК1–ГК4 и ФК1 считай по изложению и сочинению вместе. Для «4» нужно не меньше 6 баллов по ГК1–ГК4, для «5» — не меньше 9.";
    return `<div class="mk-crit mk-ess"><b>${title}</b>${rows}<div class="mut mk-sm">${note}</div></div>`;
  }
  // ОГЭ: отправить сочинение репетитору на проверку (как во вкладке «ДЗ» → «Сочинения»)
  window.mkSendEssay = async () => {
    const c = M.cur; if (!c || M.sending) return; const t = (c.tasks || []).find((x) => x.n === 13), body = String((c.b2 || [])[1] || "").trim();
    if (!body) { say("⚠️ Лист «Сочинение» в бланке № 2 пустой — отправлять нечего"); return; }
    const sel = document.getElementById("mkTutor"), tid = sel ? sel.value : "";
    M.sending = true; paint();
    try { await api("POST", "/api/essay", { exam: "roge", topic: (t && t.topic) || "13.3", source: (t && t.src) || "", body, ...(tid ? { tutor_id: tid } : {}) }); M.sent = c.id; say("✅ Сочинение отправлено репетитору — оценка появится во вкладке «ДЗ»"); }
    catch (e) { say("⚠️ " + e.message); }
    M.sending = false; paint();
  };
  function tutorsLoad() { if (M.tutors !== undefined) return; M.tutors = null; api("GET", "/api/link").then((d) => { M.tutors = (d.links || []).filter((l) => l.status === "active").sort((a, b) => ((b.subjs || []).includes("rus") ? 1 : 0) - ((a.subjs || []).includes("rus") ? 1 : 0)).map((l) => ({ id: l.other.id, name: l.other.name || l.other.email || "Репетитор" })); paint(); }).catch(() => { M.tutors = []; }); }
  function sendBox(c) {
    const isStu = typeof window.isStudent === "function" && window.isStudent(); if (!isStu) return "";
    tutorsLoad(); const T = M.tutors || [], has = String((c.b2 || [])[1] || "").trim();
    if (M.sent === c.id) return `<div class="mk-send ok"><b>✓ Сочинение отправлено репетитору</b><span class="mut">Оценка по критериям ФИПИ появится во вкладке «ДЗ» → «Сочинения».</span></div>`;
    if (M.tutors === null) return "";
    if (!T.length) return `<div class="mk-send"><b>Проверка у репетитора</b><span class="mut">Свяжись с репетитором во вкладке «ДЗ» — тогда сочинение можно будет отправить ему на проверку одной кнопкой.</span></div>`;
    return `<div class="mk-send"><div><b>Проверка у репетитора</b><span class="mut">Репетитор оценит сочинение по критериям ФИПИ и напишет комментарий.</span></div>
      <div class="mk-sendb">${T.length > 1 ? `<select id="mkTutor" aria-label="Кому отправить">${T.map((x) => `<option value="${E(x.id)}">${E(x.name)}</option>`).join("")}</select>` : ""}<button class="pri" onclick="mkSendEssay()" ${has && !M.sending ? "" : "disabled"}>${M.sending ? "Отправляю…" : "Отправить сочинение"}</button></div></div>`;
  }
  /** ОГЭ: «шапка» результата — отметка, части работы, грамотность */
  function rogeHead(c, r, spent) {
    const sp = r.self || {}, s1 = sp[1] || 0, sel13 = (c.self && c.self[13]) || {}, sk = ["СК1", "СК2", "СК3", "СК4"].reduce((a, k) => a + (+sel13[k] || 0), 0), fk = +sel13["ФК1"] || 0, gk = r.gk || 0;
    // v146: максимумы СК и ГК/ФК — из критериев пробника (ОГЭ-2027 по проекту: СК до 8)
    const M13 = ((c.crit || {})[13] || {}).multi || [], skMax = M13.filter((x) => !x.group).reduce((a, x) => a + x.max, 0) || 7, jMax = M13.filter((x) => x.group).reduce((a, x) => a + x.max, 0) || 13;
    const byP = [[33, 5], [26, 4], [15, 3], [0, 2]].find(([v]) => r.primary >= v)[1], cut = byP > r.test;
    const pc = Math.round((r.primary / c.max) * 100), marks = [[15, "«3»"], [26, "«4»"], [33, "«5»"]];
    return `<section class="mk-score mk-og"><div class="mk-big mk-mk m${r.test}" style="--p:${pc}"><span class="mk-bl">отметка*</span><b>${r.test}</b><span class="mk-bl">${r.primary} из ${c.max}</span></div>
      <div class="mk-sd"><div class="mk-pr"><span>Изложение · ИК</span><b>${s1} из 6</b></div><div class="mk-pr"><span>Задания 2–12</span><b>${r.p1} из 11</b></div><div class="mk-pr"><span>Сочинение · СК</span><b>${sk} из ${skMax}</b></div><div class="mk-pr"><span>Грамотность · ГК + ФК</span><b>${gk + fk} из ${jMax}</b></div><div class="mk-pr"><span>Время</span><b>${hms(spent)}</b></div>
      <div class="mk-scale">${`<div class="mk-sc-b" style="width:${Math.max(0, Math.min(100, pc))}%"></div>`}${marks.map(([v, s]) => `<i style="left:${(v / c.max) * 100}%" title="${s} — от ${v} баллов"><em>${s} ${v}</em></i>`).join("")}</div>
      ${cut ? `<div class="mk-warn">По первичному баллу — «${byP}», но для «${byP}» нужно не меньше ${byP === 5 ? 9 : 6} баллов за грамотность ГК1–ГК4 (у тебя ${gk}). Поэтому — «${r.test}».</div>` : ""}
      ${r.selfDone ? "" : `<div class="mk-warn">Оцени изложение и сочинение по критериям ниже — без них отметка посчитана только по заданиям 2–12.</div>`}</div></section>`;
  }
  /** слабые номера: где потеряны баллы — со ссылками на правило и задания банка */
  function weakBox(c, r) {
    const lost = c.tasks.map((t) => { const mx = maxOf(c, t.n), p = isA(c, t.n) ? r.auto[t.n] || 0 : (r.self || {})[t.n]; return { n: t.n, mx, p: p == null ? null : +p }; }).filter((x) => x.p !== null && x.p < x.mx).sort((a, b) => (b.mx - b.p) - (a.mx - a.p) || a.n - b.n).slice(0, 6);
    if (!lost.length) return `<div class="card mk-weak"><b>Над чем поработать</b><div class="mut mk-sm">${r.selfDone ? "Все задания выполнены без потерь — отличный результат!" : "Ошибок в заданиях 2–12 нет. Оцени изложение и сочинение — и увидишь полную картину."}</div></div>`;
    const ex = exOf(c), go = (fn, n) => `${fn}('${ex}',${n})`;
    return `<div class="card mk-weak"><b>Над чем поработать</b><div class="mut mk-sm">Номера, где потеряно больше всего баллов. Открой правило и прорешай задания этого номера в банке.</div>
      <div class="mk-wl">${lost.map((x) => `<div class="mk-wi"><span class="mk-rn">${x.n}</span><span class="mk-wt">${E(numTitle(ex, x.n))}<small>${x.p} из ${x.mx} · −${x.mx - x.p}</small></span><span class="mk-wb">${typeof window.rsGoRef === "function" ? `<button onclick="${go("rsGoRef", x.n)}">Правило</button>` : ""}${typeof window.rsGoBank === "function" && isA(c, x.n) ? `<button onclick="${go("rsGoBank", x.n)}">Задания</button>` : ""}</span></div>`).join("")}</div></div>`;
  }
  const numTitle = (ex, n) => { try { const G = typeof GXS !== "undefined" ? GXS : window.GXS, s = (G && G[ex] && G[ex].spec) || []; const x = s.find((y) => y[0] == n); return x ? String(x[1]).replace(/\s*\(развёрнутое\)/, "").split(":")[0] : "Задание " + n; } catch (e) { return "Задание " + n; } };
  const W151 = (c) => (typeof window.mp151 === "function" ? window.mp151(c) : ""); // v151: прогресс между попытками (social151.js)
  function resultView(c) {
    const r = c.result, ex = exOf(c), sm = shortMax(c), max2 = c.max - sm, spent = Math.max(0, (c.finished || 0) - (c.started || 0));
    const goal = window.ST_GOAL && window.ST_GOAL.goal ? window.ST_GOAL.goal : 0, marks = c.marks || [[27, "аттестат"], [40, "вуз"]];
    const head = ex === "roge" ? rogeHead(c, r, spent) + `<div class="mut mk-sm">${HERO.roge.foot}</div>` : `<section class="mk-score"><div class="mk-big" style="--p:${r.test}"><span class="mk-bl">тестовый балл*</span><b>${r.test}</b><span class="mk-bl">из 100</span></div>
      <div class="mk-sd"><div class="mk-pr"><span>Первичный балл</span><b>${r.primary} из ${c.max}</b></div>${max2 ? `<div class="mk-pr"><span>Часть 1 (автопроверка)</span><b>${r.p1} из ${sm}</b></div><div class="mk-pr"><span>${ex === "rege" ? "Сочинение (самопроверка)" : "Часть 2 (самопроверка)"}</span><b>${r.p2} из ${max2}</b></div>` : `<div class="mk-pr"><span>Верно заданий</span><b>${c.tasks.filter((t) => (r.auto[t.n] || 0) > 0).length} из ${c.tasks.length}</b></div>`}<div class="mk-pr"><span>Время</span><b>${hms(spent)}</b></div>
      <div class="mk-scale"><div class="mk-sc-b" style="width:${Math.max(0, Math.min(100, r.test))}%"></div>${marks.map(([v, s], i) => `<i class="${i && v - marks[i - 1][0] < 12 ? "up" : ""}" style="left:${v}%" title="Минимум: ${E(s)}"><em>${v}</em></i>`).join("")}${goal ? `<i class="g" style="left:${goal}%" title="Твоя цель"><em>цель ${goal}</em></i>` : ""}</div>
      ${r.selfDone ? "" : `<div class="mk-warn">${ex === "rege" ? "Оцени сочинение по критериям ниже — без него тестовый балл посчитан только по заданиям 1–26." : "Оцени задания второй части ниже — без них тестовый балл посчитан только по первой части."}</div>`}</div></section>
      <div class="mut mk-sm">${FOOT[ex]}</div>`;
    // таблица по номерам: сколько баллов из скольких
    const multi = (n) => !!(((c.crit || {})[n] || {}).multi);
    const grid = `<div class="mk-grid" aria-label="Баллы по номерам">${c.tasks.map((t) => { const mx = maxOf(c, t.n), auto = isA(c, t.n), sv = c.self && c.self[t.n];
      const p = auto ? r.auto[t.n] || 0 : multi(t.n) ? (sv && Object.keys(sv).length ? (r.self ? r.self[t.n] : r.p2) : null) : sv !== undefined ? +sv : null;
      const cl = p === null ? "" : p >= mx ? "ok" : p > 0 ? "part" : "bad"; return `<a href="#mkR${t.n}" class="${cl}" onclick="event.preventDefault();mkJump(${t.n})"><b>${t.n}</b><span>${p === null ? "—" : p}/${mx}</span></a>`; }).join("")}</div>`;
    const p1 = c.tasks.filter((t) => isA(c, t.n)).map((t) => { const pts = r.auto[t.n] || 0, mx = maxOf(c, t.n), mine = r.final[t.n] || "", k = "r" + t.n, cl = pts >= mx ? "ok" : pts > 0 ? "part" : "bad";
      return `<div class="mk-rr ${cl}" id="mkR${t.n}"><button class="mk-rh" onclick="mkToggle('${k}')" aria-expanded="${!!M.open[k]}"><span class="mk-rn">${t.n}</span><span class="mk-rm">${pts >= mx ? "✓" : pts > 0 ? "½" : "✗"}</span>${mx > 1 ? `<span class="mk-pts">${pts} из ${mx}</span>` : ""}<span>Твой ответ: <b>${mine ? E(mine) : "пусто"}</b></span><span>Верный: <b>${showAns(t.answer)}</b></span><span class="mk-chev">${M.open[k] ? "▴" : "▾"}</span></button>
        ${M.open[k] ? `<div class="mk-rb">${body(c, t.text)}${t.fig ? `<div class="mk-fig">${fig(t.fig)}</div>` : ""}${t.files && typeof infFiles === "function" ? infFiles(t.files, { compact: 1 }) : ""}${t.solution ? `<div class="mk-sol"><b>Решение</b>${body(c, t.solution)}</div>` : ""}</div>` : ""}</div>`; }).join("");
    const b2 = (c.b2 || []).filter((x) => String(x || "").trim()).join("\n\n— лист 2 —\n\n");
    const p2 = c.tasks.filter((t) => !isA(c, t.n)).map((t) => {
      const k = "s" + t.n, k1 = "s" + t.n;
      if (multi(t.n)) { const sel = (c.self && c.self[t.n]) || {}, nk = Object.keys(sel).length, all = ((c.crit[t.n] || {}).multi || []).length, mx = maxOf(c, t.n), pts = r.self ? r.self[t.n] || 0 : r.p2, dn = nk >= all;
        const lab = ex === "roge" ? (t.n === 1 ? "Изложение" : "Сочинение и грамотность") : "";
        const mine = ex === "roge" ? String((c.b2 || [])[t.n === 1 ? 0 : 1] || "").trim() : "";
        return `<div class="mk-rr s ${dn ? "done" : ""}" id="mkR${t.n}"><button class="mk-rh" onclick="mkToggle('${k1}')" aria-expanded="${!!M.open[k1]}"><span class="mk-rn">${t.n}</span>${lab ? `<span><b>${lab}</b></span>` : ""}<span>${nk ? `<b>${pts}</b> из ${mx}${dn ? "" : ` · оценено ${nk} из ${all} критериев`}` : "не оценено"}</span><span class="mk-chev">${M.open[k1] ? "▴" : "▾"}</span></button>
          ${M.open[k1] ? `<div class="mk-rb">${t.listen ? `<details class="mk-myb2"><summary>Исходный текст изложения</summary><div class="mk-tt">${E(t.listen)}</div></details>` : ""}${t.src ? `<details class="mk-myb2"><summary>Исходный текст</summary><div class="mk-tt">${E(t.src)}</div></details>` : ""}<div class="mk-tt">${E(t.q || t.text)}</div>
            ${mine ? `<details class="mk-myb2" open><summary>Моя работа · ${words(mine)} ${plural(words(mine), "слово", "слова", "слов")}</summary><pre>${E(mine)}</pre></details>` : ""}
            ${t.solution ? `<details class="mk-myb2"><summary>${t.n === 1 ? "Образец сжатого изложения" : "Пример сочинения"}</summary><div class="mk-tt">${E(t.solution.replace(/\n*Ответ:\s*(сочинение|изложение)\s*$/i, ""))}</div></details>` : ""}
            ${essayCrit(c, t)}${ex === "roge" && t.n === 13 ? sendBox(c) : ""}</div>` : ""}</div>`; }
      const cr = (c.crit || {})[t.n] || [], sel = c.self ? c.self[t.n] : undefined, max = cr.length ? cr[0][0] : 0;
      return `<div class="mk-rr s ${sel === undefined ? "" : "done"}" id="mkR${t.n}"><button class="mk-rh" onclick="mkToggle('${k}')" aria-expanded="${!!M.open[k]}"><span class="mk-rn">${t.n}</span><span>${sel === undefined ? "не оценено" : `<b>${sel}</b> из ${max}`}</span><span class="mk-chev">${M.open[k] ? "▴" : "▾"}</span></button>
        ${M.open[k] ? `<div class="mk-rb"><div class="mk-tt">${E(t.text)}</div>${t.fig ? `<div class="mk-fig">${fig(t.fig)}</div>` : ""}<div class="mk-sol"><b>Эталонное решение</b><div class="mk-tt">${E(t.solution || "—")}</div>${/Ответ/.test(t.solution || "") ? "" : `<div class="mk-tt"><b>Ответ:</b> ${E(t.answer || "")}</div>`}</div>
          <div class="mk-crit"><b>Критерии — сколько баллов поставил бы эксперт?</b>${cr.map(([p, s]) => `<label class="${+sel === p ? "on" : ""}"><input type="radio" name="mkc${t.n}" ${+sel === p && sel !== undefined ? "checked" : ""} onchange="mkSelf(${t.n},${p})"><b>${p}</b><span>${E(s)}</span></label>`).join("")}</div></div>` : ""}</div>`; }).join("");
    if (ex === "roge") return `<div class="mk-res">${head}<div class="card"><b>Баллы по номерам</b>${grid}</div>${W151(c)}${weakBox(c, r)}
      <div class="card"><b>Задания 2–12 — проверено автоматически по бланку № 1</b><div class="mut mk-sm">Засчитывается ответ из бланка с учётом замен. Нажми на строку — откроется условие и разбор.</div><div class="mk-rl">${p1}</div></div>
      <div class="card"><b>Изложение и сочинение — самопроверка по критериям ФИПИ</b><div class="mut mk-sm">Открой работу, перечитай её и честно выставь баллы по каждому критерию. Сочинение можно отправить репетитору.</div><div class="mk-rl">${p2}</div></div>
      <div class="mk-cta2"><button class="mk-b1" onclick="mkBack()">Ко всем пробникам</button></div></div>`;
    const t1 = ex === "iege" ? "Все задания — проверено автоматически" : ex === "rege" ? "Задания 1–26 — проверено автоматически по бланку № 1" : "Часть 1 — проверено автоматически по бланку № 1";
    const n1 = ex === "iege" ? "За №26 и №27 — 2 балла, если оба числа верны и стоят на своих местах. 1 балл ставится, если верно одно число на своём месте или оба числа верны, но стоят в другом порядке (так сказано в спецификации КИМ ЕГЭ 2027). Нажми на строку — откроется условие и решение." : ex === "rege" ? "Засчитывается ответ из бланка с учётом замен. За №8 и №22 — 2 балла, если всё верно, и 1 балл, если неверны одна-две позиции." : "Засчитывается ответ из бланка с учётом замен. Нажми на строку — откроется условие и решение.";
    return `<div class="mk-res">${head}<div class="card"><b>Баллы по номерам</b>${grid}</div>${W151(c)}<div class="card"><b>${t1}</b><div class="mut mk-sm">${n1}</div><div class="mk-rl">${p1}</div></div>
      ${max2 ? `<div class="card"><b>${ex === "rege" ? "Сочинение — самопроверка по критериям" : "Часть 2 — самопроверка по критериям"}</b><div class="mut mk-sm">${ex === "rege" ? "Перечитай своё сочинение и честно выставь баллы по каждому критерию. Репетитор может проверить его отдельно." : "Открой задание, сравни своё решение с эталоном и выбери балл по критериям — как эксперт на ЕГЭ."}</div>
        ${b2 ? `<details class="mk-myb2"${ex === "rege" ? " open" : ""}><summary>Мой бланк ответов № 2${ex === "rege" ? ` · ${words(b2)} ${plural(words(b2), "слово", "слова", "слов")}` : ""}</summary><pre>${E(b2)}</pre></details>` : ""}<div class="mk-rl">${p2}</div></div>` : ""}
      <div class="mk-cta2"><button class="mk-b1" onclick="mkBack()">Ко всем пробникам</button></div></div>`;
  }
  window.mkJump = (n) => { const c = M.cur; if (!c) return; M.open[(isA(c, n) ? "r" : "s") + n] = true; paint(); const el = document.getElementById("mkR" + n); if (el) el.scrollIntoView({ block: "center" }); };

  // ---------- отрисовка без потери фокуса ----------
  function html() { return `<div class="mk" id="mk">${M.cur ? examView(M.cur) : listView()}</div>`; }
  function typeset(el) { try { if (typeof loadKX === "function") loadKX(); } catch (e) {} let n = 0; const go = () => { if (window.renderMathInElement) { try { renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false, ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "option", "select", "input"] }); } catch (e) {} } else if (n++ < 40) setTimeout(go, 150); }; go(); }
  function paint() {
    if (typeof tab === "undefined" || tab !== "mock") return; const el = document.getElementById("mk"); if (!el) { if (typeof render === "function") render(); return; }
    const a = document.activeElement, id = a && a.id, st = a && a.selectionStart, sx = scrollX, sy = scrollY, kimEl = document.querySelector(".mk-left"), ks = kimEl ? kimEl.scrollTop : 0;
    el.outerHTML = html(); const nw = document.getElementById("mk"); typeset(nw); fitTop();
    const k2 = document.querySelector(".mk-left"); if (k2) k2.scrollTop = ks;
    if (id) { const b = document.getElementById(id); if (b) { b.focus({ preventScroll: true }); try { if (st != null) b.setSelectionRange(st, st); } catch (e) {} } } scrollTo(sx, sy);
  }
  // липкая полоса с таймером встаёт под шапкой сайта (у шапки своя липкость и высота на телефоне и компьютере)
  function fitTop() { try { const h = document.querySelector(".hdr"), b = document.querySelector(".mk-bar0"), r = document.documentElement.style; r.setProperty("--mkHdr", (h && getComputedStyle(h).position === "sticky" ? h.offsetHeight : 0) + "px"); if (b) r.setProperty("--mkBar", b.offsetHeight + "px"); } catch (e) {} }
  addEventListener("resize", fitTop);
  window.vMock = function () { setTimeout(() => { const el = document.getElementById("mk"); if (el) typeset(el); fitTop(); }, 0); return html(); };
  // переход на вкладку — обновим список (вдруг пробник сдался по времени на другом устройстве)
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[onclick*=\"'mock'\"]"); if (b && !M.cur) { M.list = null; } }, true);

  const css = `
  .mk{display:grid;gap:16px}
  .mk-hero{position:relative;overflow:hidden;border-radius:24px;padding:30px 28px;color:#fff;background:var(--hero,linear-gradient(120deg,#3B27B8,#5A46DE 45%,#2F6BEA));box-shadow:var(--sh2,0 18px 44px rgba(60,40,190,.3));display:grid;grid-template-columns:1fr auto;gap:20px;align-items:center}
  .mk-kick{display:inline-block;font:600 12px/1 var(--f-ui);letter-spacing:.08em;text-transform:uppercase;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);padding:6px 11px;border-radius:999px}
  .mk-hero h2{font:650 clamp(24px,4vw,34px)/1.15 var(--f-dis);margin:14px 0 8px;letter-spacing:-.015em;text-wrap:balance}.mk-hero p{margin:0;opacity:.92;max-width:560px;font-size:16px}
  .mk-facts{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.mk-facts span{background:rgba(255,255,255,.14);border-radius:12px;padding:7px 12px;font-size:14px}.mk-facts b{font:700 17px var(--f-dis);margin-right:4px}
  .mk-cta{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:20px}.mk-lim a{color:#fff}
  .mk-b1{background:#fff;color:var(--ac,#4630CF);border:0;border-radius:14px;padding:12px 20px;font-weight:700;font-size:15px;cursor:pointer;box-shadow:0 8px 22px rgba(20,10,90,.25)}.mk-b1:disabled{opacity:.6}
  .mk-hero .mk-lim{font-size:13.5px;opacity:.9}
  .mk-hart{width:190px}.mk-mini{background:#fff;border-radius:12px;padding:12px;transform:rotate(4deg);box-shadow:0 12px 30px rgba(10,5,60,.35);display:grid;gap:6px}
  .mk-mini span{display:flex;gap:3px;align-items:center}.mk-mini b{font:700 11px Arial,sans-serif;color:#111;width:14px}.mk-mini i{width:14px;height:17px;border:1.2px solid #111;font:600 12px/15px "Courier New",monospace;color:#111;text-align:center}
  .mk-how{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px}.mk-how .card{display:grid;gap:4px;margin:0}
  .mk-step{width:28px;height:28px;border-radius:9px;background:var(--acl);color:var(--ac);font:700 15px/28px var(--f-dis);text-align:center}
  .mk-tw{overflow-x:auto;margin-top:10px}.mk-tb{width:100%;border-collapse:collapse;font-size:14px;min-width:560px}.mk-tb th{text-align:left;font-weight:600;color:var(--mut);font-size:12.5px;padding:6px 8px;border-bottom:1px solid var(--bd)}
  .mk-tb td{padding:9px 8px;border-bottom:1px solid var(--line)}.mk-ts{color:var(--ac);font-size:16px}.mk-act{white-space:nowrap;text-align:right}.mk-act button{margin-left:6px}.mk-run{color:var(--ac);font-weight:600}.mk-sm{font-size:13px;margin-top:8px}
  .mk-bar0{position:sticky;top:calc(var(--mkHdr,0px) + 8px);z-index:20;display:flex;flex-wrap:wrap;align-items:center;gap:10px;background:var(--card);border:1px solid var(--bd);border-radius:16px;padding:8px 10px;box-shadow:var(--sh)}
  .mk-back{width:36px;height:36px;border-radius:10px;padding:0;font-size:18px}.mk-bt{display:grid;line-height:1.2}.mk-bt span{font-size:12.5px;color:var(--mut)}
  .mk-tabs{display:flex;gap:4px;background:var(--acl);border-radius:12px;padding:3px}.mk-tabs button{border:0;background:transparent;border-radius:9px;padding:7px 12px;font-weight:600;color:var(--tx);cursor:pointer;font-size:14px}.mk-tabs button.on{background:var(--card);color:var(--ac);box-shadow:0 1px 4px rgba(0,0,0,.15)}
  .mk-time{display:grid;text-align:center;line-height:1.1;padding:4px 12px;border-radius:12px;background:var(--acl);margin-left:auto}.mk-time span{font-size:11px;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}.mk-time b{font:700 20px var(--f-dis);font-variant-numeric:tabular-nums;color:var(--ac)}
  .mk-time.warn{background:#FFF3D6}.mk-time.warn b{color:#9A5B00}.mk-time.crit{background:var(--badl)}.mk-time.crit b{color:var(--bad)}
  .mk-saved{font-size:12px;color:var(--mut);min-width:70px}.mk-fin{background:var(--ac);color:#fff;border:0;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer}.mk-fin.armed{background:var(--bad)}
  .mk-desk{display:grid;gap:16px;margin-top:14px}.mk-tbd{min-width:0}.mk-sw{display:none}
  @media (min-width:1280px){.mk-desk{grid-template-columns:minmax(0,1fr) 478px;align-items:start}.mk-right{position:sticky;top:calc(var(--mkHdr,0px) + var(--mkBar,64px) + 18px);max-height:calc(100vh - var(--mkHdr,0px) - var(--mkBar,64px) - 30px);overflow:auto;border-radius:6px}.mk-sw{display:flex;gap:4px;padding-bottom:8px;position:sticky;top:0;z-index:3;background:var(--bg)}.mk-sw button{flex:1;border-radius:10px;padding:7px;font-weight:600}.mk-sw button.on{background:var(--ac);color:#fff;border-color:var(--ac)}.mk-p-b1,.mk-p-b2{display:none}.mk-bar0.live .mk-tabs{display:none}}
  @media (max-width:1279.98px){.mk-desk.pane-kim .mk-right,.mk-desk.pane-b1 .mk-left,.mk-desk.pane-b2 .mk-left{display:none}}
  .mk-paper{background:#fff;color:#111;border-radius:4px;box-shadow:0 1px 2px rgba(0,0,0,.08),0 10px 30px rgba(30,20,90,.12);padding:34px clamp(16px,5vw,56px) 40px;font:17px/1.55 "Times New Roman",Times,"Liberation Serif",serif;max-width:900px;margin:14px auto 0;width:100%;box-sizing:border-box}
  .mk-runh{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #111;padding-bottom:4px;margin-bottom:22px;font-size:13px;font-style:italic;flex-wrap:wrap}
  .mk-ctitle{text-align:center;margin:26px 0 30px}.mk-c1{font-size:19px}.mk-c2{font:700 26px/1.3 "Times New Roman",serif;letter-spacing:.02em;margin-top:2px}.mk-c3{font-size:20px;margin-top:4px}
  .mk-var{display:inline-block;margin-top:20px;border:1.5px solid #111;padding:6px 18px;font-size:19px}.mk-note{font-size:13px;color:#555;margin-top:12px;font-style:italic}
  .mk-h{text-align:center;font:700 19px "Times New Roman",serif;margin:8px 0 12px}.mk-instr p{margin:0 0 10px;text-indent:1.25em;text-align:justify;hyphens:auto}.mk-luck{text-align:center!important;text-indent:0!important;font-weight:700;font-size:19px;margin-top:16px!important}
  .mk-ex{display:flex;flex-wrap:wrap;gap:24px;justify-content:center;margin:6px 0 14px;font-size:15px}.mk-ex>div{display:flex;align-items:center;gap:10px}.mk-exk span,.mk-exb span{font-style:normal}
  .mk-exr{display:inline-flex;align-items:center;gap:2px}.mk-exr b{font:700 12px Arial,sans-serif;margin-right:4px}.mk-exr i{width:20px;height:24px;border:1.3px solid #111;display:inline-block;text-align:center;font:600 16px/22px "Courier New",monospace;font-style:normal}
  .mk-ref{border:1.5px solid #111;padding:10px 16px 12px;margin-top:22px}.mk-ref h4{margin:0 0 6px;text-align:center;font:700 16px "Times New Roman",serif}.mk-refg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:4px 26px;font-size:16.5px}
  .mk-part{font:700 20px "Times New Roman",serif;text-align:center;margin:26px 0 10px}.mk-pi{border:1.5px solid #111;padding:10px 14px;font-size:15.5px;margin-bottom:16px;text-align:justify}
  .mk-task{display:grid;grid-template-columns:40px minmax(0,1fr);gap:14px;padding:14px 0 16px;border-bottom:1px solid #d6d6d6}.mk-task:last-of-type{border-bottom:0}
  .mk-no{width:32px;height:32px;border:2px solid #111;display:flex;align-items:center;justify-content:center;font:700 17px Arial,sans-serif;margin-top:2px}
  .mk-tt{white-space:pre-line;overflow-wrap:anywhere}.mk-tt math{font-size:1.05em}
  .mk-fig{margin:10px 0;max-width:100%;overflow-x:auto;color:#111}.mk-fig svg{max-width:100%;height:auto}
  .mk-ans{margin-top:12px;display:flex;align-items:baseline;gap:6px;justify-content:flex-end}.mk-draft{border:0;border-bottom:1.3px solid #111;background:transparent;font:17px "Times New Roman",serif;color:#111;width:200px;max-width:55vw;padding:2px 4px;outline:0;border-radius:0}.mk-draft:focus{border-bottom-color:var(--ac);background:var(--acl)}
  .mk-remind{border:1.5px dashed #111;padding:8px 12px;font-size:15px;font-style:italic;margin:12px 0}
  .mk-go{display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between;background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:16px 18px;margin:16px auto 0;max-width:900px;box-sizing:border-box;width:100%}.mk-go .mk-b1{background:var(--ac);color:#fff}
  /* ---- бланки: печать на белой бумаге, как в ППЭ ---- */
  .bl{background:#fff;color:#111;font:12px/1.3 Arial,"Helvetica Neue",sans-serif;padding:14px 14px 16px;border-radius:3px;box-shadow:0 1px 2px rgba(0,0,0,.08),0 8px 24px rgba(30,20,90,.12);margin:0 auto 14px;max-width:900px;box-sizing:border-box}
  .bl-top{display:grid;grid-template-columns:56px minmax(0,1fr) 150px;gap:10px;align-items:center;border-bottom:2px solid #111;padding-bottom:8px}.mk-qr{width:56px;height:56px;display:block}
  .bl-tt{text-align:center}.bl-ege{font-size:11px;letter-spacing:.12em;text-transform:uppercase}.bl-name{font:800 19px/1.2 Arial,sans-serif;text-transform:uppercase;letter-spacing:.02em}.bl-train{font-size:9.5px;color:#666;margin-top:2px}
  .bl-bc{display:grid;justify-items:center;gap:2px}.mk-bar{width:150px;height:34px}.bl-bc span{font:10px "Courier New",monospace;letter-spacing:.12em}
  .bl-meta{display:flex;flex-wrap:wrap;gap:8px 14px;padding:8px 0;border-bottom:1px solid #111}.bl-meta label,.bl-foot label,.bl-who label{display:grid;gap:3px;font-size:10px;text-transform:none}.bl-wide{flex:1;min-width:150px}
  .bl-long-r{grid-column:1/-1}.bl-long{flex:1;min-width:0;width:100%;font:600 15px "Courier New",monospace;padding:6px 8px;border:1.2px solid #111;background:#fff;color:#111;border-radius:2px}.bl-box{display:flex;gap:0}.bl-box i,.bl-res i{width:17px;height:21px;border:1px solid #111;margin-left:-1px;font:600 14px/20px "Courier New",monospace;text-align:center;font-style:normal;background:#eee}.bl-box i:first-child{margin-left:0}
  .bl-subj{border:1px solid #111;height:21px;line-height:21px;padding:0 6px;font:700 12px Arial,sans-serif;background:#eee;white-space:nowrap;overflow:hidden}
  .bl-sample{display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid #111;overflow:hidden}.bl-lab{font-size:10px;white-space:nowrap}.bl-sym{display:flex;flex-wrap:wrap;gap:1px}.bl-sym i{width:12px;height:15px;border:1px solid #999;font:600 10.5px/14px "Courier New",monospace;text-align:center;font-style:normal}
  .bl-who{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:end;padding:8px 0;border-bottom:1px solid #111}.bl-sign{display:block;width:170px;height:26px;border:1.3px solid #111;font:italic 600 17px/26px "Segoe Script","Brush Script MT","Comic Sans MS",cursive;padding:0 8px;color:#1a1a1a;overflow:hidden;white-space:nowrap}
  .bl-res{display:flex;gap:6px;align-items:center;font-size:10px}
  .bl-h{font:700 12.5px Arial,sans-serif;text-transform:none;text-align:center;background:#111;color:#fff;padding:4px 6px;margin:10px 0 6px;letter-spacing:.02em}
  .bl-hint{font-size:11.5px;color:#444;margin:0 0 8px;text-align:center}
  .bl-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,410px),1fr));gap:4px 16px}.bl-col{display:grid;gap:4px}
  .bl-r{display:flex;align-items:center;gap:6px;border-radius:3px}.bl-n{width:22px;text-align:right;font:700 13px Arial,sans-serif}.bl-cells{display:flex}
  .mk-c{width:21px;height:27px;border:1.3px solid #111;margin-left:-1.3px;padding:0;text-align:center;font:600 17px/1 "Courier New",monospace;color:#111;background:#fff;border-radius:0;outline:0;caret-color:var(--ac);-webkit-appearance:none;appearance:none}
  .mk-c:first-child{margin-left:0}.mk-c:focus{background:var(--acl);box-shadow:inset 0 0 0 2px var(--ac);position:relative;z-index:1}.mk-c:disabled{background:#fff;opacity:1;color:#111;-webkit-text-fill-color:#111}
  .bl-r.off .mk-c{background:repeating-linear-gradient(135deg,#fff 0 4px,#efefef 4px 5px)}.bl-r.off .bl-n{color:#999}
  .bl-r.ok{background:#E3F6EC;box-shadow:0 0 0 3px #E3F6EC}.bl-r.bad{background:#FDE7EB;box-shadow:0 0 0 3px #FDE7EB}
  .bl-rp .bl-rn .mk-c{background:#f6f6f6}.bl-dash{font:700 16px Arial;padding:0 2px}
  .bl-rcols{grid-template-columns:1fr}.bl-rcols .bl-col{grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr));gap:4px 16px}
  .bl-foot{display:flex;flex-wrap:wrap;gap:10px 22px;justify-content:space-between;align-items:end;border-top:1px solid #111;margin-top:10px;padding-top:8px}
  .bl-lines{display:block;width:100%;box-sizing:border-box;min-height:560px;resize:vertical;border:1.3px solid #111;border-radius:0;padding:4px 10px;font:16px/28px "Segoe Print","Comic Sans MS","Courier New",cursive;color:#111;background:#fff repeating-linear-gradient(#fff 0 27px,#9fb3d9 27px 28px);background-attachment:local;outline:0}
  .bl-lines:focus{box-shadow:0 0 0 2px var(--ac)}.bl-b2h{text-align:left;margin:8px 0}.bl-b2f{font-size:11px;margin-top:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .bl-note{font-size:13.5px;color:var(--mut);margin:0 auto 10px;max-width:900px}
  /* ---- результат ---- */
  .mk-res{display:grid;gap:14px;margin-top:14px}.mk-res .card{margin:0}
  .mk-score{display:grid;grid-template-columns:auto minmax(0,1fr);gap:24px;align-items:center;background:var(--card);border:1px solid var(--bd);border-radius:22px;padding:22px;box-shadow:var(--sh)}
  .mk-big{display:grid;justify-items:center;width:150px;height:150px;border-radius:50%;align-content:center;background:conic-gradient(var(--ac) calc(var(--p,0)*1%),var(--acl) 0);position:relative;color:var(--tx);isolation:isolate}.mk-big::before{content:"";position:absolute;inset:11px;border-radius:50%;background:var(--card);z-index:-1}
  .mk-big b{font:800 48px/1 var(--f-dis);color:var(--ac)}.mk-bl{font-size:12px;color:var(--mut)}
  .mk-sd{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.mk-pr{display:grid;background:var(--acl);border-radius:12px;padding:8px 12px}.mk-pr span{font-size:12.5px;color:var(--mut)}.mk-pr b{font:700 18px var(--f-dis)}
  .mk-scale{grid-column:1/-1;position:relative;height:12px;border-radius:99px;background:var(--line);margin:18px 0 18px}.mk-sc-b{height:100%;border-radius:99px;background:linear-gradient(90deg,var(--b1,#6A4CF0),var(--b2,#2F6BEA))}
  .mk-scale i{position:absolute;top:-4px;width:2px;height:20px;background:var(--tx);opacity:.55}.mk-scale i em{position:absolute;top:22px;left:50%;transform:translateX(-50%);font-size:11px;font-style:normal;white-space:nowrap;color:var(--mut)}.mk-scale i.g{background:var(--good);opacity:1}.mk-scale i.g em{color:var(--good);top:-17px}
  .mk-warn{grid-column:1/-1;background:#FFF3D6;color:#7A4A00;border-radius:12px;padding:8px 12px;font-size:14px}
  .mk-rl{display:grid;gap:6px;margin-top:10px}.mk-rr{border:1px solid var(--bd);border-radius:12px;overflow:hidden}.mk-rr.ok{border-left:4px solid var(--good)}.mk-rr.bad{border-left:4px solid var(--bad)}.mk-rr.s.done{border-left:4px solid var(--ac)}
  .mk-rh{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;width:100%;text-align:left;background:transparent;border:0;border-radius:0;padding:9px 12px;cursor:pointer;color:var(--tx);font-size:14.5px}
  .mk-rn{width:28px;height:28px;border:2px solid currentColor;display:inline-flex;align-items:center;justify-content:center;font:700 14px Arial,sans-serif;border-radius:4px}.mk-rm{font-weight:800;font-size:17px}.mk-rr.ok .mk-rm{color:var(--good)}.mk-rr.bad .mk-rm{color:var(--bad)}.mk-chev{margin-left:auto;color:var(--mut)}
  .mk-rb{padding:4px 14px 14px;border-top:1px solid var(--line);display:grid;gap:10px}.mk-sol{background:var(--acl);border-radius:12px;padding:10px 12px}
  .mk-crit{display:grid;gap:6px}.mk-crit label{display:grid;grid-template-columns:auto 26px minmax(0,1fr);gap:8px;align-items:start;border:1px solid var(--bd);border-radius:10px;padding:8px 10px;cursor:pointer;font-size:14px}.mk-crit label.on{border-color:var(--ac);background:var(--acl)}.mk-crit label>b{font:800 17px var(--f-dis);color:var(--ac)}
  .mk-myb2 pre{white-space:pre-wrap;font:15px/1.5 var(--f-ui);background:var(--acl);border-radius:12px;padding:10px 12px;max-height:340px;overflow:auto}.mk-myb2 summary{cursor:pointer;font-weight:600;margin-top:10px}
  .mk-cta2{display:flex;justify-content:center}.mk-cta2 .mk-b1{background:var(--ac);color:var(--on,#fff)}
  /* ---- v130: русский и информатика ---- */
  .bl-r.part{background:#FFF3D6;box-shadow:0 0 0 3px #FFF3D6}.mk-rr.part{border-left:4px solid var(--warn,#B7791F)}.mk-rr.part .mk-rm{color:var(--warn,#B7791F)}
  .mk-scale i.up em{top:-17px}.mk-tabs button{white-space:nowrap}
  .mk-pts{font-size:12.5px;font-weight:700;border-radius:99px;padding:2px 8px;background:var(--acl);color:var(--ac)}
  .bl-two{align-items:flex-start}.bl-tw{display:grid;gap:3px}.bl-tl{font-size:10px;color:#555}
  .mk-src{border:1.5px solid #111;padding:12px 16px 14px;margin:18px 0 8px;background:#fcfbf8}.mk-srch{font-weight:700;font-style:italic;margin-bottom:8px;text-align:center}.mk-srct{white-space:pre-line;text-align:justify;hyphens:auto;text-indent:1.25em}
  .mk-md{overflow-wrap:anywhere}.mk-md p{margin:0 0 8px}.mk-md .if-code{margin:8px 0}.mk-md pre{white-space:pre;overflow-x:auto;font:14px/1.45 var(--f-mono,"DejaVu Sans Mono",monospace)}
  .mk-md table{border-collapse:collapse;font-size:15px}.mk-md td,.mk-md th{border:1px solid #999;padding:3px 8px}.mk-md code{font:.92em var(--f-mono,monospace);background:#f1f1f1;padding:0 4px;border-radius:3px}
  .mk-wc{display:inline-block;margin-left:6px;font-weight:700;color:var(--good);background:var(--goodl,#E3F6EC);border-radius:99px;padding:1px 9px}.mk-wc.low{color:var(--warn,#9A5B00);background:var(--acl2,#FFF3D6)}
  .mk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:6px;margin-top:10px}.mk-grid a{display:grid;justify-items:center;gap:1px;border:1px solid var(--bd);border-radius:10px;padding:5px 2px;color:var(--tx);text-decoration:none;font-size:12px}
  .mk-grid a b{font:700 15px var(--f-dis)}.mk-grid a.ok{background:var(--goodl,#E3F6EC);border-color:var(--good)}.mk-grid a.bad{background:var(--badl);border-color:var(--bad)}.mk-grid a.part{background:#FFF3D6;border-color:var(--warn,#B7791F)}
  .mk-ess{gap:10px}.mk-k{border:1px solid var(--bd);border-radius:12px;padding:8px 10px 10px;margin:0;display:grid;gap:6px}.mk-k legend{padding:0 6px;font-size:14.5px}.mk-k legend b{color:var(--ac)}
  .mk-myb2 .mk-tt{background:var(--acl);border-radius:12px;padding:10px 12px;margin-top:6px}
  /* русский — бумажный КИМ с книжным шрифтом темы «Словарь»; информатика — форма ответов, как экран станции КЕГЭ */
  .mk-x-rege .mk-paper{font-family:var(--f-ser,"Times New Roman",serif)}.mk-x-rege .mk-c2{font-family:var(--f-ser,"Times New Roman",serif)}
  .mk-x-iege .mk-paper{font-family:var(--f-ui,Arial,sans-serif);font-size:16px}.mk-x-iege .mk-c2,.mk-x-iege .mk-h,.mk-x-iege .mk-part{font-family:var(--f-dis,Arial,sans-serif)}
  .bl-kege{font-family:var(--f-ui,Arial,sans-serif)}.bl-kege .bl-h{background:var(--ac);color:var(--on,#fff)}.bl-kege .mk-c{font-family:var(--f-mono,"Courier New",monospace)}
  /* ---- v135: ОГЭ по русскому ---- */
  .mk-x-roge .mk-paper{font-family:var(--f-ser,"Times New Roman",serif)}.mk-x-roge .mk-c2{font-family:var(--f-ser,"Times New Roman",serif)}
  .mk-exsw{display:inline-flex;gap:3px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);border-radius:13px;padding:3px;margin:0 10px 10px 0;vertical-align:middle}
  .mk-exsw button{border:0;background:transparent;color:#fff;border-radius:10px;padding:6px 12px;font-weight:650;font-size:13.5px;cursor:pointer;opacity:.85}.mk-exsw button.on{background:#fff;color:var(--ac,#4630CF);opacity:1;box-shadow:0 4px 12px rgba(0,0,0,.15)}
  .mk-aud{border:1.5px solid #111;border-radius:4px;padding:12px 14px;margin-top:12px;background:#fcfbf8;display:grid;gap:10px}
  .mk-audh{display:flex;gap:12px;align-items:center}.mk-auds{font-size:14px;color:#555;font-style:italic}
  .mk-wave{display:inline-flex;align-items:center;gap:2px;height:30px;flex:0 0 auto}.mk-wave i{width:3px;height:30%;background:#111;border-radius:2px;opacity:.55}
  .mk-wave.on i{animation:mkWave 1s ease-in-out infinite;opacity:.9}.mk-wave i:nth-child(3n){animation-delay:-.3s}.mk-wave i:nth-child(3n+1){animation-delay:-.6s}.mk-wave i:nth-child(4n){height:55%}.mk-wave i:nth-child(5n){height:80%}
  @keyframes mkWave{0%,100%{transform:scaleY(.5)}50%{transform:scaleY(1.6)}}
  .mk-audb{display:flex;flex-wrap:wrap;gap:8px}.mk-audb button{font:600 14px var(--f-ui,Arial,sans-serif);border-radius:10px;padding:8px 14px}.mk-audb .pri{background:var(--ac);color:var(--on,#fff);border-color:var(--ac)}
  .mk-ltxt{border-top:1px dashed #999;padding-top:10px}
  .mk-kg{font:700 13px var(--f-ui,Arial,sans-serif);text-transform:uppercase;letter-spacing:.05em;color:var(--mut);margin:8px 0 0}
  .mk-big.mk-mk{background:conic-gradient(var(--mkc,var(--ac)) calc(var(--p,0)*1%),var(--acl) 0)}.mk-big.mk-mk b{font-size:60px;color:var(--mkc,var(--ac))}
  .mk-big.m5{--mkc:var(--good,#14855A)}.mk-big.m4{--mkc:var(--ac)}.mk-big.m3{--mkc:var(--warn,#B7791F)}.mk-big.m2{--mkc:var(--bad,#C2334D)}
  .mk-og .mk-scale i em{top:22px}
  .mk-weak .mk-wl{display:grid;gap:8px;margin-top:10px}.mk-wi{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;border:1px solid var(--bd);border-radius:12px;padding:8px 10px}
  .mk-wt{display:grid;font-size:14.5px;line-height:1.3}.mk-wt small{color:var(--bad);font-weight:600;font-size:12.5px}.mk-wb{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.mk-wb button{font-size:13px;padding:6px 10px;border-radius:9px}
  .mk-send{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;border:1.5px dashed var(--ac);border-radius:14px;padding:12px 14px;background:var(--acl)}.mk-send>div:first-child,.mk-send.ok{display:grid;gap:2px}.mk-send .mut{font-size:13.5px}
  .mk-sendb{display:flex;gap:8px;flex-wrap:wrap}.mk-sendb .pri{background:var(--ac);color:var(--on,#fff);border-color:var(--ac)}.mk-send.ok{border-style:solid;border-color:var(--good)}
  @media (max-width:720px){.mk-wi{grid-template-columns:auto minmax(0,1fr)}.mk-wb{grid-column:1/-1;justify-content:flex-start}.mk-exsw{display:flex;width:max-content;max-width:100%}}
  @media (max-width:720px){.bl-two .bl-tw .bl-cells{flex-wrap:nowrap}.mk-src{padding:10px 10px 12px}.mk-grid{grid-template-columns:repeat(auto-fill,minmax(44px,1fr))}}
  @media (max-width:720px){.mk-hero{grid-template-columns:1fr;padding:24px 20px}.mk-hart{display:none}.mk-score{grid-template-columns:1fr;justify-items:center}.mk-tabs{order:3;width:100%}.mk-bt{display:none}.mk-time{padding:3px 10px}.mk-time b{font-size:18px}.mk-fin{padding:9px 12px}.mk-tabs button{flex:1;padding:7px 6px;font-size:13px}.mk-saved{display:none}.mk-paper{font-size:16px;padding-top:22px}.mk-task{grid-template-columns:32px minmax(0,1fr);gap:10px}.mk-no{width:28px;height:28px;font-size:15px}.bl-top{grid-template-columns:44px minmax(0,1fr)}.bl-bc{display:none}.mk-qr{width:44px;height:44px}.bl-name{font-size:16px}.mk-c{width:19px;height:25px;font-size:15px}.bl{padding:10px 8px}}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  // файл грузится последним: если страницу открыли сразу на этой вкладке, первая отрисовка прошла без него
  try { if (typeof tab !== "undefined" && tab === "mock" && typeof READY !== "undefined" && READY) render(); } catch (e) {}
})();
