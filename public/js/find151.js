/* v151. Быстрый поиск по всему приложению: кнопка-лупа в шапке, «/» и Ctrl+K (⌘K); на экранах уже 360 px — пункт «Поиск» в меню разделов.
   Ищет номера банка, задания по коду и по условию (через /api/bank/list — пауза 300 мс, от 2 символов, не больше двух номеров за раз —
   чтобы не упираться в лимит банка), разделы справочника и разделы приложения. Телефон — во весь экран, ПК — панель по центру.
   Здесь же общие помощники v151 для банка и справочника: bkGo (открыть номер / «Решать подряд»), bkTheory и bkThLink («Теория к №X»),
   bkProCard («что внутри Pro» вместо замка — банк bank.js и информатика inf.js). Стили — public/css/find151.css. */
(function () {
  "use strict";
  const W = window, D = document;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s || "").toLowerCase().replace(/ё/g, "е").replace(/[«»"“”().,:;!?\\{}^_$]/g, " ").replace(/\s+/g, " ").trim();
  const stem = (t) => (t.length > 6 ? t.slice(0, t.length - 2) : t.length > 4 ? t.slice(0, t.length - 1) : t); // «логарифмы» ~ «логарифмические»
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const num = (n) => Number(n).toLocaleString("ru-RU");
  const SUBJ = () => (typeof W.SUBJ === "function" ? W.SUBJ() : "math");
  const STUD = () => typeof W.isStudent === "function" && W.isStudent();
  const RUS = () => typeof W.rusOn === "function" && W.rusOn();
  const SE = () => (typeof W.subjExams === "function" ? W.subjExams() : ["ege", "base", "oge"]);
  const XN = (e) => (typeof W.examName === "function" ? W.examName(e) : e);
  const specOf = (e) => { try { const G = typeof GXS !== "undefined" ? GXS : W.GXS; return (G && G[e] && G[e].spec) || []; } catch (x) { return []; } }; // GXS — const главного скрипта, не свойство window
  const BANKX = ["ege", "base", "oge", "rege", "roge"]; // банк bank.js; у информатики свой банк в inf.js
  const CODE = { E: "ege", O: "oge", B: "base", RE: "rege", RO: "roge", IE: "iege", IO: "ioge" };

  // =================== помощники банка и справочника ===================
  /** Открыть номер банка: run — сразу «Решать подряд»; q — код задания или слова для поиска внутри номера */
  W.bkGo = (e, n, run, q) => {
    const B = W.BK; if (!B) { if (W.navGo) W.navGo("bank"); return; }
    Object.assign(B, { exam: e || B.exam, n: +n || 0, ty: "", q: q ? String(q).trim().slice(0, 100) : "", typing: null, page: 1, list: null, run: null, showTypes: false, keep: true });
    if (q) B.my = "";
    try { localStorage.setItem("bk_pos", JSON.stringify({ exam: B.exam, open: B.open })); } catch (x) {}
    if (typeof W.navGo === "function") W.navGo("bank"); else { W.tab = "bank"; W.render(); }
    if (run && B.n && typeof W.bkRun === "function") W.bkRun(); scrollTo(0, 0);
  };
  const THB = { ege: "prof", oge: "oge" };
  const thSecs = (e, n) => { try { const B = e === "ege" ? W.EGETH : e === "oge" ? (W.EGEBOOKS_X || {}).oge && W.EGEBOOKS_X.oge.sec : null; return (B || []).filter((s) => (s.n || []).includes(+n)); } catch (er) { return []; } };
  const thHas = (e, n) => (e === "rege" || e === "roge" ? typeof W.rsGoRef === "function" : !!THB[e] && typeof W.etOpenN === "function" && thSecs(e, n).length > 0);
  W.bkTheory = (e, n) => { if (e === "rege" || e === "roge") return W.rsGoRef(e, n); if (THB[e] && W.etOpenN) W.etOpenN(THB[e], n); };
  /** «📖 Теория к №X» — разделы справочника с этим номером (математика) или правило номера (русский); cls: hd | tc */
  W.bkThLink = (e, n, cls) => (thHas(e, n) ? `<button type="button" class="bk-thl${cls ? " " + cls : ""}" onclick="bkTheory('${e}',${+n})" title="${E(RUS() ? "Правило и алгоритм к номеру" : thSecs(e, n).map((s) => s.t).join(", "))}"><span aria-hidden="true">📖</span> Теория к №${+n}</button>` : "");
  /** «Что даёт Pro» вместо замка: следующие закрытые задания размыты (виден только тип), что даёт Pro и цена */
  // v154: цена Pro — из настроек сервера (config.js → /api/me → __plan.prices.month), а не зашита в тексте (старая зашитая сумма противоречила тарифу).
  // Пока цена не пришла, показываем текст без числа — неверную цифру не выводим.
  const proPriceHtml = () => { const p = Number(((W.__plan || {}).prices || {}).month); return p > 0 ? `<b>${num(p)} ₽</b> в месяц` : "<b>Pro</b> — подписка на месяц"; };
  W.bkProCard = (o) => {
    const unit = o.unit || ["задание", "задания", "заданий"], P = (o.preview || []).slice(0, 3);
    const pv = P.length ? `<div class="bk-pro-pv" aria-hidden="true">${P.map((x) => `<div class="bk-pro-t"><div class="bk-pro-h"><span class="bk-pro-ty">${x.type ? "Тип " + x.type : "Задание"}</span>${x.tyName ? `<span class="bk-pro-nm">${E(x.tyName)}</span>` : ""}</div><div class="bk-pro-bl">${x.line ? E(String(x.line).replace(/\$/g, "").slice(0, 110)) : ""}<i></i><i></i></div></div>`).join("")}<span class="bk-pro-lk"><span aria-hidden="true">🔒</span> ещё ${num(o.hidden)}</span></div>` : "";
    const L = [`Весь банк №${o.n} — <b>${num(o.total)}</b> ${pl(o.total, unit[0], unit[1], unit[2])} с ${o.inf ? "разборами и кодом решения" : RUS() ? "ответами и пояснениями" : "ответами и решениями"}`,
      o.types > 1 ? `Все <b>${num(o.types)}</b> ${pl(o.types, "тип", "типа", "типов")} заданий этого номера` : "",
      o.inf ? "Файлы к задачам и проверка ответа" : "«Решать подряд» без ограничений", o.inf ? "Все номера ЕГЭ и ОГЭ по информатике" : "Полные варианты из всего банка"].filter(Boolean);
    return `<div class="card bk-pro" role="region" aria-label="Что даёт Pro"><div class="bk-pro-k">Pro · ${E(o.label || "")}</div><h3>Дальше — ещё ${num(o.hidden)} ${pl(o.hidden, unit[0], unit[1], unit[2])} №${o.n}</h3><p class="mut">Бесплатно открыты первые ${num(o.free)}. Вот что ждёт дальше:</p>${pv}
      <ul class="bk-pro-l">${L.map((x) => `<li>${x}</li>`).join("")}</ul>
      <div class="bk-pro-f"><div class="bk-pro-p"><span>${proPriceHtml()}</span><small>дешевле одного урока с репетитором</small></div><button class="pri" onclick="${o.pay || "bkPay()"}">Подключить Pro</button></div></div>`;
  };

  // =================== поиск: сопоставление ===================
  const toks = (q) => norm(q).split(" ").filter(Boolean);
  function score(T, hay) {
    if (!T.length) return 0; const h = " " + norm(hay); let sc = 0;
    for (const t of T) { const s = stem(t); if (h.startsWith(" " + t)) sc += 6; else if (h.includes(" " + t)) sc += 4; else if (h.includes(" " + s)) sc += 3; else if (s.length >= 3 && h.includes(s)) sc += 1; else return 0; }
    return sc;
  }
  function mark(text, T) {
    let out = E(text); const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/е/g, "[её]");
    for (const t of [...new Set(T)].sort((a, b) => b.length - a.length)) for (const w of [t, stem(t)]) { if (w.length < 2) continue;
      const rx = new RegExp("(^|[^<\\wа-яё])(" + esc(w) + "[а-яёa-z]*)", "i"); if (rx.test(out)) { out = out.replace(rx, "$1<mark>$2</mark>"); break; } }
    return out;
  }
  const plain = (s) => String(s || "").replace(/\\(?:d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)").replace(/\\sqrt\{([^{}]*)\}/g, "√($1)").replace(/\\(cdot|times)/g, "·").replace(/\\operatorname\{(\w+)\}/g, "$1").replace(/\\(log|ln|sin|cos|tg|ctg|lg|max|min)(?![a-zA-Z])/g, "$1").replace(/\\pi(?![a-zA-Z])/g, "π").replace(/\\(le|leqslant)(?![a-zA-Z])/g, "≤").replace(/\\(ge|geqslant)(?![a-zA-Z])/g, "≥").replace(/\\infty(?![a-zA-Z])/g, "∞").replace(/\\[a-zA-Z]+/g, " ").replace(/_\{?(\d)\}?/g, (m, c) => "₀₁₂₃₄₅₆₇₈₉"[c]).replace(/[${}]/g, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  const TEXQ = [["логарифм", "log"], ["синус", "sin"], ["косинус", "cos"], ["тангенс", "tg"], ["котангенс", "ctg"], ["корн", "sqrt"], ["корен", "sqrt"]]; // в условиях формулы — в LaTeX
  const numQ = (q) => { const m = String(q).trim().toLowerCase().match(/^(?:№|n|номер|задани[ея]|задача)?\s*(\d{1,2})(?:\s|$)/); return m ? +m[1] : 0; };

  // =================== поиск: источники ===================
  const TABKW = { home: "главная домой начало", hw: "дз домашка домашнее задание от репетитора", chat: "сообщения чат написать репетитору", board: "доска занятие урок онлайн", mock: "пробный пробник вариант экзамен бланки таймер",
    ege: "справочник теория формулы егэ", oge: "справочник теория формулы огэ", fav: "избранное звездочка сохраненное", cards: "карточки ударения словарные слова повторение", mat: "материалы уроки классы школа",
    bank: "банк задания номера ответы решения", ai: "ии решение с ии нейросеть фото задачи помощник", gen: "генератор тренажер варианты", news: "новости аналитика баллы поступление", dash: "обзор главная", cal: "календарь расписание",
    students: "ученики", lessons: "уроки занятия", pay: "оплаты деньги", plan: "программа темы", grp: "аналитика группы ученики номера" };
  const TABSUB = { mock: "КИМ, бланки и таймер", hw: "Домашние задания", bank: "Все задания по номерам", cards: "Повторение по карточкам", ai: "Фото или текст задачи → решение", fav: "Сохранённые формулы и задания" };
  function appItems() {
    const L = [];
    try { (typeof TABS !== "undefined" ? TABS : []).forEach(([k, name]) => L.push({ g: "app", title: name, sub: TABSUB[k] || "", kw: TABKW[k] || "", ic: typeof ico === "function" ? ico(k) : "", go: () => { if (typeof W.navGo === "function") W.navGo(k); } })); } catch (e) {}
    if (STUD() && typeof W.rvStart === "function") L.push({ g: "app", title: "Работа над ошибками", sub: "Повторить задания, где была ошибка", kw: "ошибки повтор работа над ошибками", ic: "↺", go: () => W.rvStart(SUBJ()) });
    L.push({ g: "app", title: "Тариф и аккаунт", sub: "Pro — весь банк и полные варианты", kw: "тариф pro про подписка оплата аккаунт профиль", ic: "★", go: () => { location.href = "/billing.html"; } });
    L.push({ g: "app", title: "Сменить тему", sub: "Светлая / ночная", kw: "тема ночная темная светлая", ic: "◐", go: () => { const b = D.getElementById("thm"); if (b) b.click(); } });
    return L;
  }
  function infBank(e, n) { const ex = e === "ioge" ? "oge" : "ege"; try { if (W.infEx) W.infEx(ex); if (W.navGo) W.navGo("bank"); setTimeout(() => { if (W.infBankN) W.infBankN(n, ex); }, 30); } catch (x) {} }
  function numItems(T, nq) {
    const out = [], cur = W.BK && W.BK.exam, ex = SE().slice().sort((a, b) => (a === cur ? -1 : b === cur ? 1 : 0)), meta = (W.BK && W.BK.meta) || {};
    for (const e of ex) for (const [n, t] of specOf(e).map((x) => [x[0], x[1]])) {
      let sc = 0; if (nq && +n === nq) sc = 20 + (T.length ? score(T, t) : 0); else if (!nq && T.length) sc = score(T, t); if (!sc) continue;
      const m = (meta[e] || {})[n], bank = BANKX.includes(e);
      out.push({ g: "num", sc: sc + (e === cur ? 1 : 0), title: String(t).replace(/\s*\(развёрнутое\)/, ""), T, sub: XN(e) + (m ? ` · ${num(m.count)} ${pl(m.count, "задание", "задания", "заданий")}` : ""), badge: "№" + n, e, n,
        go: () => (bank ? W.bkGo(e, n) : infBank(e, n)) });
    }
    return out.sort((a, b) => b.sc - a.sc);
  }
  function openRef(bk, sid) { if (typeof W.etOpenN !== "function") return; W.etOpenN(bk, 0); setTimeout(() => { if (W.etGo) W.etGo(sid); const el = D.getElementById("et-" + sid); if (el) { el.classList.remove("fs-flash"); void el.offsetWidth; el.classList.add("fs-flash"); } }, 80); }
  function refItems(T, nq) {
    const out = [], s = SUBJ();
    if (s === "math") {
      const X = W.EGEBOOKS_X || {}, books = [["prof", "ЕГЭ профиль", W.EGETH], ["oge", "ОГЭ", X.oge && X.oge.sec], ["base", "ЕГЭ база", X.base && X.base.sec]];
      for (const [bk, bn, sec] of books) for (const sc0 of sec || []) {
        let sc = 0, hit = ""; if (nq) { if ((sc0.n || []).includes(nq) && bk !== "base") sc = 10; } else { sc = score(T, sc0.t) * 2; if (!sc) for (const it of sc0.items || []) { const v = it.h ? score(T, it.h) : 0; if (v > sc) { sc = v; hit = it.h; } } }
        if (!sc) continue; const ns = (sc0.n || []).filter((x) => x >= 1); if (W.BK && ({ prof: "ege", oge: "oge", base: "base" })[bk] === W.BK.exam) sc += 1; // книга «своего» экзамена — выше
        out.push({ g: "ref", sc, title: sc0.t, T, sub: bn + (hit ? ` · «${hit}»` : "") + (ns.length && bk !== "base" ? ` · № ${ns.join(", ")}` : ""), ic: sc0.ic, ex: bk === "prof" ? "ege" : bk === "oge" ? "oge" : "", ns, go: () => openRef(bk, sc0.id) });
      }
    } else if (s === "rus") {
      for (const e of ["rege", "roge"]) for (const [n, t] of specOf(e).map((x) => [x[0], x[1]])) {
        const th = W.RUS_TH && W.RUS_TH[e] && W.RUS_TH[e][String(n)]; const sc = nq ? (+n === nq ? 10 : 0) : score(T, t) * 2 || (th && th.rule ? score(T, String(th.rule).slice(0, 400)) : 0);
        if (!sc) continue; out.push({ g: "ref", sc, title: `№${n}. ${String(t).replace(/\s*\(развёрнутое\)/, "")}`, T, sub: "Справочник " + XN(e) + " · правило и алгоритм", ic: "Аа", go: () => W.rsGoRef && W.rsGoRef(e, n) });
      }
    } else if (s === "inf") {
      for (const e of ["iege", "ioge"]) for (const [n, t] of specOf(e).map((x) => [x[0], x[1]])) {
        const sc = nq ? (+n === nq ? 10 : 0) : score(T, t) * 2; if (!sc) continue;
        out.push({ g: "ref", sc, title: `№${n}. ${t}`, T, sub: "Теория " + XN(e), ic: "</>", go: () => W.infGo && W.infGo(e === "ioge" ? "oge" : "ege", n) });
      }
    }
    return out.sort((a, b) => b.sc - a.sc);
  }

  // =================== поиск: запросы к банку ===================
  const api = { seq: 0, tm: 0, res: [], busy: false, err: "" };
  async function bankGet(e, n, q) {
    const r = await fetch("/api/bank/list?" + new URLSearchParams({ exam: e, n, q, page: 1 }), { credentials: "same-origin" });
    if (r.status === 429) throw new Error("rate"); if (!r.ok) throw new Error("http"); return r.json();
  }
  function parseCode(q) { const m = String(q).trim().toUpperCase().replace(/\s+/g, "").match(/^(RE|RO|IE|IO|E|O|B)(\d{1,2})(?:-(\d{0,4}|F[\d.]{0,6}))?$/); if (!m) return null;
    const e = CODE[m[1]], n = +m[2]; if (!e || !n) return null; const full = m[3] !== undefined && m[2].length === 2 ? `${m[1]}${m[2]}-${m[3]}` : null; return { e, n, q: full || (m[2].length === 2 ? `${m[1]}${m[2]}` : "") }; }
  function schedule(q) {
    clearTimeout(api.tm); const my = ++api.seq; api.res = []; api.err = ""; api.busy = false;
    const t = String(q || "").trim(); if (t.length < 2) return;
    const code = parseCode(t), nq = numQ(t), T = toks(nq ? t.replace(/^\s*(?:№|n|номер|задани[ея]|задача)?\s*\d{1,2}/i, "") : t);
    let jobs = [];
    if (code) { if (!BANKX.includes(code.e) || !code.q) return; jobs = [{ e: code.e, n: code.n, q: code.q, code: 1 }]; }
    else { const words = T.filter((x) => x.length >= 3); if (!words.length) return;
      const cand = nq ? SE().filter((e) => BANKX.includes(e) && specOf(e).some((x) => x[0] == nq)).slice(0, 1).map((e) => ({ e, n: nq }))
        : numItems(T, 0).filter((x) => BANKX.includes(x.e)).concat(refItems(T, 0).flatMap((r) => (r.ex && SE().includes(r.ex) ? (r.ns || []).map((n) => ({ e: r.ex, n })) : [])));
      const q2 = words.map((w) => { for (const [k, v] of TEXQ) if (w.startsWith(k)) return v; return w; }).join(" ");
      const seen = new Set(); for (const c of cand) { const k = c.e + c.n; if (seen.has(k) || !c.n) continue; seen.add(k); jobs.push({ e: c.e, n: c.n, q: q2, label: words.join(" ") }); if (jobs.length >= 2) break; } }
    if (!jobs.length) return;
    api.busy = true;
    api.tm = setTimeout(async () => {
      const out = []; let err = "";
      for (const j of jobs) { if (my !== api.seq) return; try { out.push({ ...j, L: await bankGet(j.e, j.n, j.q) }); } catch (x) { err = x.message === "rate" ? "Поиск по заданиям отдыхает минуту — слишком много запросов подряд." : "Не удалось поискать в заданиях."; break; } }
      if (my !== api.seq) return; api.busy = false; api.err = err;
      api.res = out.flatMap((j) => { const it = j.L.items || [], rows = it.slice(0, j.code ? 5 : 3).map((x) => ({ g: "task", title: plain(x.text || (x.block && x.block.context) || "").slice(0, 110) || "Задание", T: j.code ? [] : toks(j.label || j.q), sub: `${XN(j.e)} · №${j.n}${x.type ? " · тип " + x.type : ""}`, badge: x.id, code: 1, go: () => W.bkGo(j.e, j.n, false, x.id) }));
        if (!j.code && (j.L.total || 0) > rows.length) rows.push({ g: "task", title: `Все ${num(j.L.total)} ${pl(j.L.total, "задание", "задания", "заданий")} по запросу «${j.label || j.q}» в №${j.n}`, sub: XN(j.e) + " · открыть номер с поиском", badge: "→", go: () => W.bkGo(j.e, j.n, false, j.q) });
        if (!it.length && j.L.hidden) rows.push({ g: "task", title: `Нашлось в Pro: ${num(j.L.hidden)} ${pl(j.L.hidden, "задание", "задания", "заданий")}`, sub: `${XN(j.e)} · №${j.n} · на бесплатном тарифе открыты первые задания номера`, badge: "Pro", go: () => W.bkGo(j.e, j.n, false, j.q) });
        return rows; });
      paint();
    }, 300);
  }

  // =================== окно поиска ===================
  const ST = { open: false, q: "", act: 0, items: [], back: null };
  const GN = { num: "Номера банка", task: "Задания", ref: "Разделы справочника", app: "Разделы приложения" };
  const SEARCH_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  function collect() {
    const q = ST.q.trim(), T0 = toks(q), nq = numQ(q), code = parseCode(q), T = nq ? toks(q.replace(/^\s*(?:№|n|номер|задани[ея]|задача)?\s*\d{1,2}/i, "")) : T0;
    if (!q) return { groups: [["app", appItems().slice(0, 9)]], hint: true };
    const app = code ? [] : appItems().map((x) => ({ ...x, T: T0, sc: score(T0, x.title) * 2 || score(T0, x.kw) })).filter((x) => x.sc).sort((a, b) => b.sc - a.sc).slice(0, 5);
    const nums = code ? numItems([], code.n).filter((x) => x.e === code.e) : numItems(T, nq).slice(0, nq ? 6 : 5);
    const refs = code ? [] : refItems(T, nq).slice(0, 6);
    const order = code ? [["task", api.res], ["num", nums]] : [["num", nums], ["ref", refs], ["task", api.res], ["app", app]];
    if (!code && !nq && app.length && app[0].sc >= 12) order.unshift(order.splice(3, 1)[0]); // «дз», «пробный» — разделы приложения первыми
    return { groups: order.filter(([, L]) => L.length) };
  }
  function itemHTML(x, k) {
    const lead = x.badge ? `<span class="fs-bd${x.code ? " code" : ""}">${E(x.badge)}</span>` : `<span class="fs-ic" aria-hidden="true">${x.g === "app" && /^</.test(x.ic || "") ? x.ic : E(x.ic || "•")}</span>`;
    return `<div role="option" id="fs-o${k}" class="fs-it${k === ST.act ? " on" : ""}" data-k="${k}" aria-selected="${k === ST.act}">${lead}<span class="fs-tx"><b>${x.T && x.T.length ? mark(x.title, x.T) : E(x.title)}</b>${x.sub ? `<small>${E(x.sub)}</small>` : ""}</span><span class="fs-go" aria-hidden="true">↵</span></div>`;
  }
  function paint() {
    const box = D.getElementById("fsL"); if (!box || !ST.open) return;
    const { groups, hint } = collect(); ST.items = groups.flatMap(([, L]) => L); if (ST.act >= ST.items.length) ST.act = Math.max(0, ST.items.length - 1);
    let k = 0, h = "";
    if (hint) h += `<div class="fs-hint">Например: ${(SUBJ() === "rus" ? ["ударение", "№9", "RE04-0001", "сочинение"] : SUBJ() === "inf" ? ["№7", "звукозапись", "файлы", "пробный"] : ["логарифм", "№12", "E06-0014", "производная"]).map((x) => `<button type="button" data-q="${E(x)}">${E(x)}</button>`).join("")}</div>`;
    for (const [g, L] of groups) h += `<div class="fs-g" role="group" aria-label="${E(GN[g])}"><div class="fs-gh">${E(GN[g])}</div>${L.map((x) => itemHTML(x, k++)).join("")}</div>`;
    if (api.busy) h += `<div class="fs-st" role="status"><i class="fs-sp" aria-hidden="true"></i>Ищу в заданиях банка…</div>`;
    if (api.err) h += `<div class="fs-st">${E(api.err)}</div>`;
    if (!ST.items.length && !api.busy && ST.q.trim()) h += `<div class="fs-none"><b>Ничего не нашлось</b><span>Попробуйте другое слово, номер (№12) или код задания (E06-0014). Поиск по условию работает внутри номеров банка.</span></div>`;
    box.innerHTML = h; const inp = D.getElementById("fsIn"); if (inp) inp.setAttribute("aria-activedescendant", ST.items.length ? "fs-o" + ST.act : "");
  }
  function setAct(i, scroll) { if (!ST.items.length) return; ST.act = (i + ST.items.length) % ST.items.length; D.querySelectorAll("#fsL .fs-it").forEach((el) => { const on = +el.dataset.k === ST.act; el.classList.toggle("on", on); el.setAttribute("aria-selected", on); if (on && scroll) el.scrollIntoView({ block: "nearest" }); }); const inp = D.getElementById("fsIn"); if (inp) inp.setAttribute("aria-activedescendant", "fs-o" + ST.act); }
  function go(i) { const x = ST.items[i]; if (!x) return; close(true); try { x.go(); } catch (e) { console.warn(e); } }
  function input(v) { ST.q = v; ST.act = 0; schedule(v); paint(); }
  function open() {
    if (ST.open) return; ST.open = true; ST.back = D.activeElement; ST.q = ""; ST.act = 0; api.res = []; api.err = ""; api.busy = false;
    if (SUBJ() === "rus" && W.lazy151 && W.lazy151.rus) W.lazy151.rus(); // правила русского — для поиска по справочнику
    let el = D.getElementById("fs151"); if (!el) { el = D.createElement("div"); el.id = "fs151"; D.body.appendChild(el); }
    el.innerHTML = `<div class="fs-bg" data-x="1"></div><div class="fs-pn" role="dialog" aria-modal="true" aria-label="Поиск по приложению">
      <div class="fs-top">${SEARCH_SVG}<input id="fsIn" type="search" role="combobox" aria-expanded="true" aria-controls="fsL" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" maxlength="80" placeholder="Тема, №, код задания или раздел" aria-label="Что найти"><button type="button" class="fs-x" data-x="1">Закрыть</button></div>
      <div id="fsL" class="fs-l" role="listbox" aria-label="Результаты поиска"></div>
      <div class="fs-ft" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> выбрать</span><span><kbd>Enter</kbd> открыть</span><span><kbd>Esc</kbd> закрыть</span></div></div>`;
    el.className = "show"; D.documentElement.classList.add("fs-lock"); requestAnimationFrame(() => el.classList.add("in"));
    const inp = D.getElementById("fsIn"); inp.addEventListener("input", () => input(inp.value)); inp.focus({ preventScroll: true }); paint();
    const b = D.getElementById("fsb"); if (b) b.setAttribute("aria-expanded", "true");
  }
  function close(nav) {
    if (!ST.open) return; ST.open = false; clearTimeout(api.tm); api.seq++; const el = D.getElementById("fs151"); D.documentElement.classList.remove("fs-lock");
    if (el) { el.classList.remove("in"); setTimeout(() => { if (!ST.open) { el.className = ""; el.innerHTML = ""; } }, 200); }
    const b = D.getElementById("fsb"); if (b) b.setAttribute("aria-expanded", "false");
    if (!nav && ST.back && ST.back.focus) try { ST.back.focus({ preventScroll: true }); } catch (e) {}
  }
  W.fsOpen = open; W.fsClose = close;

  D.addEventListener("click", (ev) => {
    const t = ev.target; if (!t.closest) return;
    if (t.closest("#fsb")) { ev.preventDefault(); open(); return; }
    if (!ST.open) return;
    if (t.closest("[data-x]")) { close(); return; }
    const q = t.closest("[data-q]"); if (q) { const inp = D.getElementById("fsIn"); inp.value = q.dataset.q; input(inp.value); inp.focus(); return; }
    const it = t.closest(".fs-it"); if (it) go(+it.dataset.k);
  });
  D.addEventListener("mousemove", (ev) => { if (!ST.open || !ev.target.closest) return; const it = ev.target.closest(".fs-it"); if (it && +it.dataset.k !== ST.act) setAct(+it.dataset.k); });
  const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  // фаза перехвата: Ctrl+K раньше открывал меню разделов (nav.js) — теперь поиск, в котором есть и все разделы
  addEventListener("keydown", (e) => {
    if (ST.open) {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAct(ST.act + (e.key === "ArrowDown" ? 1 : -1), true); }
      else if (e.key === "Enter" && !e.isComposing) { if (D.activeElement && D.activeElement.closest && D.activeElement.closest("[data-x],[data-q]")) return; e.preventDefault(); go(ST.act); }
      else if (e.key === "Tab") { e.preventDefault(); const a = D.getElementById("fsIn"), x = D.querySelector("#fs151 .fs-x"); (D.activeElement === a ? x : a).focus(); }
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      return;
    }
    if (!D.querySelector(".hdr .brand")) return; // не кабинет
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); e.stopImmediatePropagation(); if (typeof W.navMenu === "function" && D.querySelector("#mnu.show")) W.navMenu(0); open(); }
    else if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(D.activeElement) && !D.querySelector("#mnu.show, [aria-modal=true]")) { e.preventDefault(); open(); }
  }, true);

  // =================== кнопка в шапке и пункт меню ===================
  function button() {
    const brand = D.querySelector(".hdr .brand") || D.querySelector(".brand"); if (!brand) return;
    let b = D.getElementById("fsb");
    if (!b) { b = D.createElement("button"); b.id = "fsb"; b.type = "button"; b.className = "thm fs-b"; b.title = "Поиск ( / или Ctrl+K )"; b.setAttribute("aria-label", "Поиск по приложению"); b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-expanded", "false"); b.innerHTML = SEARCH_SVG; }
    // порядок: … предмет · поиск · тема · тариф (кнопка темы и плашка тарифа появляются в разное время — держим тему перед тарифом)
    const thm = D.getElementById("thm"), acct = D.getElementById("acct"), ref = acct && acct.parentNode === brand ? acct : null;
    if (thm && thm.parentNode === brand) { if (ref && thm.compareDocumentPosition(ref) & Node.DOCUMENT_POSITION_PRECEDING) brand.insertBefore(thm, ref); if (b.nextSibling !== thm) brand.insertBefore(b, thm); }
    else if (ref) { if (b.nextSibling !== ref) brand.insertBefore(b, ref); } else if (b.parentNode !== brand) brand.appendChild(b);
    const m = D.getElementById("mnb"); if (m && /Ctrl\+K/.test(m.title)) m.title = "Разделы";
  }
  function menuItem() { const nav = D.querySelector("#mnu .mn-side"); if (!nav || nav.querySelector(".fs-mi")) return; const first = nav.querySelector(".mn-cap"); if (!first) return;
    const b = D.createElement("button"); b.type = "button"; b.className = "mn-i fs-mi"; b.innerHTML = `<span class="mn-ic">${SEARCH_SVG}</span><span class="mn-l">Поиск</span><kbd>/</kbd>`;
    b.onclick = () => { if (typeof W.navMenu === "function") W.navMenu(0); setTimeout(open, 0); }; first.parentNode.insertBefore(b, first); }
  function menuHook() { const f = W.navMenu; if (typeof f !== "function" || f.__fs) return; W.navMenu = function () { const x = f.apply(this, arguments); try { if (D.querySelector("#mnu.show")) menuItem(); } catch (e) {} return x; }; W.navMenu.__fs = 1; }
  function hook() { if (typeof W.render !== "function" || W.render.__fs) return; const old = W.render;
    W.render = function () { const x = old.apply(this, arguments); try { button(); } catch (e) {} return x; }; Object.assign(W.render, old); W.render.__fs = 1; }
  hook(); button(); menuHook(); addEventListener("load", () => { hook(); button(); menuHook(); setTimeout(button, 0); });
})();
