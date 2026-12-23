/* v153. Страница опроса /survey.html?id=ID.
   Данные — GET /api/survey/get?id=ID, отправка — POST /api/survey/submit {id, answers, consent}.
   Один вопрос на экран, прогресс «Вопрос N из M», условные вопросы (showIf), черновик в sessionStorage (на сервер не уходит).
   Всё, что пришло с сервера, вставляется как текст (textContent) — innerHTML для данных не используется. */
(function () {
  "use strict";
  const qs = new URLSearchParams(location.search);
  const ID = String(qs.get("id") || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16);
  const PREVIEW = qs.get("preview") === "1";
  const root = document.getElementById("sv"), live = document.getElementById("svLive");
  const RM = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const SS = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} }, del: (k) => { try { sessionStorage.removeItem(k); } catch (e) {} } };
  const DK = "sv_draft_" + ID + (PREVIEW ? "_p" : ""), DONE = "sv_done_" + ID, CODE = "sv_code_" + ID;

  // ---------- безопасное построение DOM ----------
  function h(tag, a, ...kids) {
    const e = document.createElement(tag);
    for (const k in a || {}) {
      const v = a[k]; if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k[0] === ".") e[k.slice(1)] = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const x of kids.flat(2)) if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(String(x)));
    return e;
  }
  const svg = (inner, cls) => { const t = document.createElement("template"); t.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : "") + ">" + inner + "</svg>"; return t.content.firstChild; }; // только константы
  const IC = { shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="m9 12 2 2 4-4"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', warn: '<path d="M12 4 3 20h18z"/><path d="M12 10v4M12 17h.01"/>' };
  const say = (s) => { live.textContent = ""; setTimeout(() => { live.textContent = s; }, 30); };
  const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };

  // ---------- состояние ----------
  const S = { d: null, ans: {}, step: -1, consent: false, bad: {}, busy: false, err: "", sent: false };
  let uid = 0;

  function show(node, focus) {
    root.setAttribute("aria-busy", "false");
    root.replaceChildren(node);
    root.classList.remove("sv-fade"); if (!RM()) { void root.offsetWidth; root.classList.add("sv-fade"); }
    if (focus) { const t = root.querySelector("[data-focus]"); if (t) { t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true }); try { const r = t.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * 0.6) scrollTo({ top: Math.max(0, scrollY + r.top - 90), behavior: RM() ? "auto" : "smooth" }); } catch (e) {} } }
  }

  // ---------- вопросы: видимость, значения ----------
  const Q = () => (S.d && S.d.questions) || [];
  function visible() {
    const out = [], vis = {};
    for (const q of Q()) {
      let ok = true;
      const c = q.showIf;
      if (c && c.q) {
        const a = S.ans[c.q], list = Array.isArray(c.in) ? c.in : [];
        ok = !!vis[c.q] && (Array.isArray(a) ? a.some((x) => list.includes(x)) : list.includes(a));
      }
      vis[q.id] = ok; if (ok) out.push(q);
    }
    return out;
  }
  const empty = (q, v) => v == null || v === "" || (Array.isArray(v) && !v.length) || (q.type === "matrix" && (!v || typeof v !== "object" || !Object.keys(v).length));
  function setAns(q, v) {
    if (empty(q, v)) delete S.ans[q.id]; else S.ans[q.id] = v;
    saveDraft();
  }
  function saveDraft() {
    if (S.sent) return;
    const v = visible(), cur = S.step >= 0 && S.step < v.length ? v[S.step].id : S.step >= v.length ? "*end" : "";
    SS.set(DK, JSON.stringify({ a: S.ans, q: cur, c: S.consent ? 1 : 0, s: S.step >= 0 ? 1 : 0 }));
  }
  function loadDraft() {
    let j = null; try { j = JSON.parse(SS.get(DK) || "null"); } catch (e) {}
    if (!j || typeof j !== "object" || !j.a || typeof j.a !== "object") return;
    const ids = new Set(Q().map((q) => q.id));
    for (const k in j.a) if (ids.has(k)) S.ans[k] = j.a[k];
    S.consent = !!j.c;
    if (j.s) { const v = visible(); const i = j.q === "*end" ? v.length : v.findIndex((q) => q.id === j.q); S.step = i >= 0 ? i : 0; }
  }
  const lim = (q) => q.maxLen > 0 ? q.maxLen : q.type === "long" ? 2000 : 300;
  const nrange = (q) => { const lo = Number.isFinite(+q.min) && q.min !== "" && q.min != null ? Math.trunc(+q.min) : null, hi = Number.isFinite(+q.max) && q.max !== "" && q.max != null ? Math.trunc(+q.max) : null; return [lo, hi]; };
  function numMsg(q) { const [lo, hi] = nrange(q); return lo != null && hi != null ? "Введите целое число от " + lo + " до " + hi : lo != null ? "Введите целое число не меньше " + lo : hi != null ? "Введите целое число не больше " + hi : "Введите целое число"; }
  function check(q) {
    if (S.bad[q.id]) return S.bad[q.id];
    const v = S.ans[q.id];
    if (q.required) {
      if (empty(q, v)) return q.type === "matrix" ? "Оцените все пункты" : "Этот вопрос обязательный — ответьте на него";
      if (q.type === "matrix" && (q.rows || []).some((_, i) => v[i] == null)) return "Оцените все пункты";
    }
    return "";
  }

  // ---------- загрузка ----------
  async function api(method, url, body) {
    let r;
    try { r = await fetch(url, { method, credentials: "same-origin", headers: method === "POST" ? { "content-type": "application/json", "x-requested-with": "tutor" } : { "x-requested-with": "tutor" }, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { const er = new Error("Нет связи с сервером. Проверьте интернет и попробуйте ещё раз."); er.code = "network"; throw er; }
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const er = new Error((j && j.message) || "Ошибка сервера (" + r.status + ")"); er.status = r.status; er.code = (j && j.code) || "http_" + r.status; throw er; }
    return j || {};
  }
  async function load() {
    if (!ID) return fail("Ссылка на опрос неполная", "В адресе нет номера опроса. Проверьте ссылку или откройте её заново.");
    try {
      S.d = await api("GET", "/api/survey/get?id=" + encodeURIComponent(ID) + (PREVIEW ? "&preview=1" : ""));
    } catch (e) {
      if (e.status === 404) return fail("Опрос не найден", "Возможно, ссылка устарела или опрос ещё не опубликован.");
      return fail("Не получилось загрузить опрос", e.message, true);
    }
    const d = S.d;
    document.title = (d.title ? d.title + " — " : "") + "Опрос · Scorly";
    if (PREVIEW) document.getElementById("svPrev").hidden = false;
    S.sent = false;
    if (d.done && !PREVIEW) return doneScreen();
    if (d.closed || d.status === "closed") return closedScreen();
    loadDraft();
    if (d.requireLogin && !d.loggedIn) { S.step = -1; return startScreen(); }
    S.step < 0 ? startScreen() : stepScreen(false);
  }

  // ---------- служебные экраны ----------
  function icon(name, tone) { return h("div", { class: "sv-ico " + (tone || "") }, svg(IC[name], "sv-ico-i")); }
  function msgScreen(ic, tone, title, text, ...extra) {
    show(h("div", { class: "sv-msg" }, icon(ic, tone), h("h1", { "data-focus": true, text: title }), text ? h("p", { class: "sv-lead", text }) : null, ...extra), true);
  }
  function fail(title, text, retry) {
    msgScreen("warn", "bad", title, text, h("div", { class: "sv-actions" }, retry ? h("button", { type: "button", onclick: () => { root.setAttribute("aria-busy", "true"); load(); } }, "Повторить") : null, h("a", { class: "btn sec", href: "/" }, "На главную")));
  }
  function closedScreen() {
    msgScreen("clock", "", "Опрос завершён", "Приём ответов закончился. Спасибо всем, кто принял участие!", h("div", { class: "sv-actions" }, h("a", { class: "btn", href: "/" }, "На главную")));
  }
  function doneScreen() {
    const c = LS.get(CODE);
    const kids = [h("div", { class: "sv-actions" }, h("a", { class: "btn", href: "/" }, "На главную"))];
    if (c) kids.unshift(promoBlock({ code: c }, "Ваш промокод, который мы выдали ранее:"));
    msgScreen("check", "ok", "Вы уже прошли этот опрос", "Повторно участвовать не нужно — ваши ответы учтены. Спасибо!", ...kids);
  }
  const REASON = {
    soldout: "Промокоды за этот опрос закончились — но ваши ответы очень важны для нас. Спасибо!",
    ip_limit: "С вашего адреса промокод за этот опрос уже выдан. Ответы всё равно учтены — спасибо!",
    already: "Промокод за этот опрос вы уже получали ранее. Ответы учтены — спасибо!",
    bad: "Ответы приняты, но промокод выдать не удалось. Напишите нам в поддержку (ссылка внизу сайта) — мы разберёмся и пришлём код.",
  };
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise((ok, no) => { const ta = h("textarea", { ".value": t, readonly: true, class: "sv-sr" }); document.body.append(ta); ta.select(); let r = false; try { r = document.execCommand("copy"); } catch (e) {} ta.remove(); r ? ok() : no(new Error("copy")); });
  }
  function promoBlock(p, label) {
    const code = String(p.code || "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const url = "/billing.html?promo=" + encodeURIComponent(code); // адрес собираем сами: на чужой сайт код не уйдёт
    const codeEl = h("div", { class: "sv-code", id: "svCode", "aria-label": "Промокод " + code, text: code });
    const st = h("span", { class: "sv-copied", role: "status" });
    const cb = h("button", { type: "button", class: "sec", onclick: async () => { try { await copyText(code); st.textContent = "Скопировано"; cb.classList.add("on"); } catch (e) { st.textContent = "Выделите код и скопируйте вручную"; const r = document.createRange(); r.selectNodeContents(codeEl); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } setTimeout(() => { st.textContent = ""; cb.classList.remove("on"); }, 2600); } }, "Скопировать");
    return h("div", { class: "sv-promo" },
      h("div", { class: "sv-promo-h" }, svg(IC.gift), h("span", { text: label || "Ваш промокод" + (p.text ? ": " + p.text : "") })),
      codeEl,
      h("div", { class: "sv-actions sv-actions-c" }, cb, h("a", { class: "btn", href: url }, "Активировать"), st),
      h("p", { class: "sv-small" }, "Нажмите «Активировать» — откроется страница тарифа с уже подставленным кодом. Чтобы код сработал, войдите в Scorly или зарегистрируйтесь, затем нажмите «Применить». Код одноразовый: сохраните его, пока не активировали."));
  }
  function thanksScreen(r) {
    const d = S.d, txt = (r && r.thanksText) || d.thanksText || "";
    const kids = [];
    if (r && r.promo && r.promo.code) {
      LS.set(CODE, String(r.promo.code));
      kids.push(promoBlock(r.promo, "Ваш промокод" + (r.promo.text ? ": " + r.promo.text : "")));
    } else {
      const m = REASON[r && r.promoReason];
      if (m) kids.push(h("p", { class: "sv-note" }, svg(IC.info), h("span", { text: m })));
    }
    kids.push(h("div", { class: "sv-actions" }, h("a", { class: "btn" + (kids.length ? " sec" : ""), href: "/" }, "На главную")));
    msgScreen("check", "ok", "Спасибо за ответы!", txt || "Ваше мнение поможет сделать Scorly лучше.", ...kids);
  }

  // ---------- стартовый экран ----------
  function startScreen(focus) {
    const d = S.d, v = visible(), n = v.length;
    const acc = d.privacy === "account", needLogin = d.requireLogin && !d.loggedIn;
    const reqAny = Q().some((q) => q.required);
    const facts = h("ul", { class: "sv-facts" },
      h("li", { text: n + " " + plural(n, "вопрос", "вопроса", "вопросов") }),
      h("li", { text: "≈ " + Math.max(1, Math.round(n * 0.4)) + " мин" }),
      h("li", { text: reqAny ? "Часть вопросов обязательна" : "Любой вопрос можно пропустить" }),
      h("li", { text: acc ? "Ответы связаны с аккаунтом" : "Анонимно" }));
    const notice = (d.notice || []).filter((x) => String(x || "").trim());
    const pol = typeof d.privacyUrl === "string" && /^\/[^/\\]/.test(d.privacyUrl) ? d.privacyUrl : "/legal/privacy.html";
    const nb = h("details", { class: "sv-notice" },
      h("summary", { id: "svNh" }, svg(IC.shield), "Что будет с вашими данными"),
      notice.length ? h("ul", null, notice.map((x) => h("li", { text: x }))) : null,
      h("p", { class: "sv-small" }, h("a", { href: pol, target: "_blank", rel: "noopener" }, "Политика обработки персональных данных"), d.support ? " · Вопросы: " + d.support : ""));
    if (acc || window.innerWidth >= 700) nb.open = true; // v153: на телефоне в анонимном режиме текст свёрнут, чтобы «Начать» было видно сразу
    if (d.privacyNote || d.privacy_note) nb.append(h("p", { class: "sv-small", text: d.privacyNote || d.privacy_note }));
    // что за участие
    let gift = null; const pr = d.promo || {};
    if (pr.available) gift = h("p", { class: "sv-gift" }, svg(IC.gift), h("span", null, "За участие — промокод: ", h("b", { text: pr.text || "подарок" }), "."));
    else if (pr.reason === "soldout") gift = h("p", { class: "sv-note" }, svg(IC.info), h("span", { text: "Промокоды за этот опрос закончились, но ваши ответы всё равно очень важны." }));
    else if (pr.reason === "ip_limit") gift = h("p", { class: "sv-note" }, svg(IC.info), h("span", { text: "С вашего адреса промокод за этот опрос уже выдан. Ответы всё равно будут учтены." }));
    const actions = h("div", { class: "sv-actions" });
    let chk = null;
    if (needLogin) {
      const next = location.pathname + location.search;
      actions.append(h("a", { class: "btn sv-go", href: "/login.html?next=" + encodeURIComponent(next) }, "Войти и пройти опрос"));
      chk = h("p", { class: "sv-note" }, svg(IC.lock), h("span", { text: "Для этого опроса нужен вход в Scorly: ответы связываются с аккаунтом. Согласие на обработку данных вы дадите после входа." }));
    } else {
      const go = h("button", { type: "button", class: "sv-go" }, "Начать опрос");
      let cb = null, err = null;
      if (acc) {
        const id = "svC" + ++uid;
        err = h("p", { class: "sv-err", role: "alert", hidden: true, text: "Чтобы начать, отметьте согласие" });
        cb = h("input", { type: "checkbox", id, class: "sv-vh", ".checked": S.consent, "aria-describedby": "svCe", onchange: (e) => { S.consent = e.target.checked; go.setAttribute("aria-disabled", S.consent ? "false" : "true"); if (S.consent) err.hidden = true; saveDraft(); } });
        err.id = "svCe";
        chk = h("div", { class: "sv-consent" }, h("label", { class: "sv-chk", for: id }, cb, h("span", { class: "sv-mk sv-mk-c", "aria-hidden": "true" }), h("span", { text: d.consentText || "Согласен(на) на обработку моих персональных данных для целей опроса" })), err);
        go.setAttribute("aria-disabled", S.consent ? "false" : "true");
      }
      go.addEventListener("click", () => { if (acc && !S.consent) { err.hidden = false; cb.focus(); return; } S.step = 0; saveDraft(); stepScreen(true); });
      actions.append(go);
    }
    show(h("div", { class: "sv-start" },
      h("p", { class: "sv-eyebrow" }, "Опрос Scorly"),
      h("h1", { "data-focus": true, text: d.title || "Опрос" }),
      d.intro ? h("p", { class: "sv-intro", text: d.intro }) : null,
      facts, gift, nb, chk, actions), !!focus);
  }

  // ---------- вопросы ----------
  function sectionOf(v, i) { for (let k = i; k >= 0; k--) if (v[k].section) return v[k].section; return ""; }

  function qField(q) {
    const nm = "q" + ++uid, cur = S.ans[q.id];
    const upd = (v) => { setAns(q, v); S.err = ""; errBox.hidden = true; };
    let f;
    if (q.type === "single" || q.type === "multi") {
      const multi = q.type === "multi", sel = new Set(multi ? (Array.isArray(cur) ? cur : []) : cur != null ? [cur] : []);
      f = h("div", { class: "sv-opts", role: multi ? "group" : "radiogroup", "aria-labelledby": "svT" });
      (q.options || []).forEach((o) => {
        const inp = h("input", { type: multi ? "checkbox" : "radio", name: nm, class: "sv-vh", ".checked": sel.has(o) });
        const lab = h("label", { class: "sv-opt" + (sel.has(o) ? " on" : "") }, inp, h("span", { class: "sv-mk" + (multi ? " sv-mk-c" : ""), "aria-hidden": "true" }), h("span", { class: "sv-tx", text: o }));
        inp.addEventListener("change", () => {
          if (multi) { inp.checked ? sel.add(o) : sel.delete(o); lab.classList.toggle("on", inp.checked); upd((q.options || []).filter((x) => sel.has(x))); }
          else { f.querySelectorAll(".sv-opt").forEach((l) => l.classList.remove("on")); lab.classList.add("on"); upd(o); }
          paintNav();
        });
        f.append(lab);
      });
    } else if (q.type === "scale") {
      f = scaleRow(q, nm, cur, (n) => { upd(n); paintNav(); }, "svT");
      const wide = (q.max != null ? +q.max : 5) - (q.min != null ? +q.min : 1) >= 5; // длинная шкала переносится на 2 строки — подписи концов выносим наверх
      f = h("div", { class: "sv-scalewrap" }, wide ? endsLegend(q) : null, f, wide ? null : endsRow(q));
    } else if (q.type === "matrix") {
      const mv = Object.assign({}, cur && typeof cur === "object" ? cur : {});
      f = h("div", { class: "sv-matrix" }, endsLegend(q), (q.rows || []).map((r, i) => {
        const lid = "svR" + ++uid;
        const row = h("div", { class: "sv-mrow", role: "group", "aria-labelledby": lid }, h("div", { class: "sv-mlab", id: lid, text: r }),
          scaleRow(q, nm + "_" + i, mv[i], (n) => { mv[i] = n; upd(Object.assign({}, mv)); paintNav(); }, lid));
        return row;
      }));
    } else if (q.type === "number") {
      const [lo, hi] = nrange(q);
      const inp = h("input", { type: "number", inputmode: "numeric", step: "1", min: lo != null ? lo : null, max: hi != null ? hi : null, class: "sv-in", id: "svIn", "aria-describedby": "svH", ".value": cur != null ? String(cur) : "", autocomplete: "off", enterkeyhint: "next" });
      inp.addEventListener("keydown", (e) => { if (["e", "E", "+", ".", ","].includes(e.key) || (e.key === "-" && lo != null && lo >= 0)) e.preventDefault(); if (e.key === "Enter") { e.preventDefault(); go(1); } });
      inp.addEventListener("input", () => {
        const raw = inp.value.trim(); delete S.bad[q.id];
        if (raw === "") { if (inp.validity.badInput) S.bad[q.id] = numMsg(q); upd(null); }
        else { const n = Number(raw); if (!Number.isInteger(n) || (lo != null && n < lo) || (hi != null && n > hi)) { S.bad[q.id] = numMsg(q); setAns(q, null); } else upd(n); }
        paintNav();
      });
      f = h("div", { class: "sv-numwrap" }, inp, q.unit ? h("span", { class: "sv-unit", text: q.unit }) : null);
      f.dataset.num = "1";
    } else { // text | long
      const L = lim(q), long = q.type === "long";
      const cnt = h("span", { class: "sv-cnt", "aria-hidden": "true" });
      const inp = h(long ? "textarea" : "input", { class: "sv-in", id: "svIn", maxlength: L, "aria-describedby": "svH", ".value": cur || "", rows: long ? 6 : null, type: long ? null : "text", autocomplete: "off", enterkeyhint: "next" });
      const paint = () => { cnt.textContent = inp.value.length + " / " + L; cnt.classList.toggle("warn", inp.value.length > L * 0.9); };
      inp.addEventListener("input", () => { upd(inp.value.trim() ? inp.value.slice(0, L) : null); paint(); paintNav(); });
      if (!long) inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(1); } });
      paint(); f = h("div", { class: "sv-textwrap" }, inp, cnt);
    }
    const errBox = h("p", { class: "sv-err", role: "alert", hidden: true });
    f._err = errBox;
    return f;
  }
  function scaleRow(q, nm, cur, onPick, labelledby) {
    const lo = Number.isFinite(+q.min) && q.min != null ? Math.trunc(+q.min) : 1, hi = Math.min(10, Number.isFinite(+q.max) && q.max != null ? Math.trunc(+q.max) : 5), cells = [];
    for (let n = lo; n <= hi; n++) {
      const inp = h("input", { type: "radio", name: nm, value: n, class: "sv-vh", ".checked": cur === n });
      const sp = h("span", { class: "sv-sc-n", text: n });
      const lab = h("label", { class: "sv-sc" + (cur === n ? " on" : ""), title: n + (n === lo && q.minLabel ? " — " + q.minLabel : n === hi && q.maxLabel ? " — " + q.maxLabel : "") }, inp, sp);
      inp.addEventListener("change", () => { row.querySelectorAll(".sv-sc").forEach((l) => l.classList.remove("on")); lab.classList.add("on"); onPick(n); });
      cells.push(lab);
    }
    const row = h("div", { class: "sv-scale", role: "radiogroup", "aria-labelledby": labelledby, style: "--n:" + cells.length }, cells);
    return row;
  }
  const endsRow = (q) => (q.minLabel || q.maxLabel) ? h("div", { class: "sv-ends" }, h("span", { text: q.minLabel || "" }), h("span", { text: q.maxLabel || "" })) : null;
  function endsLegend(q) {
    const lo = Number.isFinite(+q.min) && q.min != null ? Math.trunc(+q.min) : 1, hi = Math.min(10, Number.isFinite(+q.max) && q.max != null ? Math.trunc(+q.max) : 5);
    if (!q.minLabel && !q.maxLabel) return h("p", { class: "sv-legend", text: "Оценка от " + lo + " до " + hi });
    return h("p", { class: "sv-legend" }, h("b", { text: lo }), " — " + (q.minLabel || "минимум"), "  ·  ", h("b", { text: hi }), " — " + (q.maxLabel || "максимум"));
  }

  let navNext = null, navBack = null, curQ = null, curErr = null;
  function paintNav() {
    if (!navNext || !curQ) return;
    const has = !empty(curQ, S.ans[curQ.id]) && !(curQ.type === "matrix" && curQ.required && (curQ.rows || []).some((_, i) => S.ans[curQ.id][i] == null));
    const v = visible(), last = S.step >= v.length - 1;
    navNext.textContent = has ? (last ? "К отправке" : "Далее") : curQ.required ? (last ? "К отправке" : "Далее") : "Пропустить";
    navNext.classList.toggle("sv-skip-b", !has && !curQ.required);
    const reset = document.getElementById("svReset"); if (reset) reset.hidden = !has;
  }
  function go(dir) {
    const v = visible();
    if (dir > 0 && curQ) {
      const e = check(curQ);
      if (e) { curErr.textContent = e; curErr.hidden = false; const f = root.querySelector(".sv-vh,.sv-in"); if (f) f.focus(); return; }
    }
    S.step = Math.max(0, Math.min(v.length, S.step + dir));
    saveDraft();
    S.step >= v.length ? endScreen(true) : stepScreen(true);
  }

  function progress(v, i, fin) {
    const n = v.length, pct = fin ? 100 : Math.round((i / Math.max(1, n)) * 100);
    return h("div", { class: "sv-prog" },
      h("div", { class: "sv-prog-t" }, h("span", { id: "svCount", text: fin ? "Все вопросы позади" : "Вопрос " + (i + 1) + " из " + n }), h("span", { class: "sv-prog-p", text: pct + "%" })),
      h("div", { class: "sv-bar", role: "progressbar", "aria-label": "Прогресс опроса", "aria-valuemin": 0, "aria-valuemax": n, "aria-valuenow": fin ? n : i }, h("i", { style: "width:" + pct + "%" })));
  }

  function stepScreen(focus) {
    const v = visible(); if (S.step >= v.length) return endScreen(focus);
    if (S.step < 0) S.step = 0;
    const q = v[S.step], sec = sectionOf(v, S.step);
    curQ = q;
    const fld = qField(q); curErr = fld._err;
    const hint = q.hint ? h("p", { class: "sv-hint", id: "svH", text: q.hint }) : h("span", { id: "svH", class: "sv-sr", text: q.required ? "Обязательный вопрос" : "Можно пропустить" });
    navBack = h("button", { type: "button", class: "sec sv-back", onclick: () => { if (S.step === 0) { S.step = -1; saveDraft(); startScreen(true); } else go(-1); } }, "← Назад");
    navNext = h("button", { type: "button", class: "sv-next", onclick: () => go(1) }, "Далее");
    const reset = h("button", { type: "button", class: "sv-link", id: "svReset", hidden: true, onclick: () => { delete S.ans[q.id]; delete S.bad[q.id]; saveDraft(); stepScreen(false); const f = root.querySelector(".sv-vh,.sv-in"); if (f) f.focus(); } }, "Сбросить ответ");
    show(h("form", { class: "sv-q", novalidate: true, onsubmit: (e) => { e.preventDefault(); go(1); } },
      progress(v, S.step),
      sec ? h("p", { class: "sv-sec", text: sec }) : null,
      h("h1", { class: "sv-qt", id: "svT", "data-focus": true }, q.text, q.required ? h("span", { class: "sv-req", title: "Обязательный вопрос", "aria-hidden": "true" }, " *") : null),
      hint, fld, fld._err,
      h("div", { class: "sv-nav" }, navBack, navNext),
      h("div", { class: "sv-below" }, reset, q.required ? h("span", { class: "sv-small", text: "* обязательный вопрос" }) : h("span", { class: "sv-small", text: "Можно пропустить" }))), focus);
    paintNav();
    if (focus) say("Вопрос " + (S.step + 1) + " из " + v.length);
  }

  function countAnswered() { return visible().filter((q) => !empty(q, S.ans[q.id])).length; }
  function endScreen(focus) {
    const v = visible(), n = countAnswered(); curQ = null;
    const err = h("p", { class: "sv-err", role: "alert", hidden: !S.err, text: S.err });
    const btn = h("button", { type: "button", class: "sv-go", onclick: () => submit(btn, err) }, PREVIEW ? "Завершить (предпросмотр)" : "Отправить ответы");
    show(h("div", { class: "sv-end" },
      progress(v, v.length, true),
      h("h1", { class: "sv-qt", "data-focus": true, text: "Готово к отправке" }),
      h("p", { class: "sv-lead", text: n ? "Вы ответили на " + n + " из " + v.length + " " + plural(v.length, "вопроса", "вопросов", "вопросов") + ". Пропущенные вопросы можно оставить — или вернуться и дополнить." : "Вы пока не ответили ни на один вопрос. Вернитесь назад и ответьте хотя бы на один." }),
      S.d.privacy === "account" ? h("p", { class: "sv-note" }, svg(IC.lock), h("span", { text: "Ответы будут связаны с вашим аккаунтом (вы дали согласие на первом экране)." })) : h("p", { class: "sv-note" }, svg(IC.shield), h("span", { text: "Ответы анонимны: мы не сохраняем ни ваше имя, ни почту, ни адрес." })),
      err,
      h("div", { class: "sv-nav" }, h("button", { type: "button", class: "sec sv-back", onclick: () => go(-1) }, "← Назад"), btn)), focus);
    if (focus) say("Все вопросы пройдены. Можно отправлять.");
  }

  function pack() {
    const out = {};
    for (const q of visible()) {
      const v = S.ans[q.id]; if (empty(q, v)) continue;
      if (q.type === "matrix") { const o = {}; for (const k in v) if (v[k] != null) o[k] = v[k]; if (Object.keys(o).length) out[q.id] = o; }
      else out[q.id] = v;
    }
    return out;
  }
  async function submit(btn, err) {
    if (S.busy) return;
    const ans = pack();
    const fail1 = (m) => { S.err = m; err.textContent = m; err.hidden = false; err.scrollIntoView({ block: "nearest" }); };
    if (!Object.keys(ans).length) return fail1("Ответьте хотя бы на один вопрос");
    // обязательные вопросы проверяем ещё раз (можно было дойти кнопкой «Назад»)
    const v = visible(); for (let i = 0; i < v.length; i++) { const e = check(v[i]); if (e) { S.step = i; saveDraft(); stepScreen(true); curErr.textContent = e; curErr.hidden = false; return; } }
    S.busy = true; btn.disabled = true; btn.textContent = "Отправляю…"; err.hidden = true;
    try {
      if (PREVIEW) { S.sent = true; SS.del(DK); return thanksScreen({ ok: true, promo: S.d.promo && S.d.promo.available ? { code: "DEMO-0000-0000", text: S.d.promo.text } : null, promoReason: "" }); }
      const r = await api("POST", "/api/survey/submit", { id: ID, answers: ans, consent: S.d.privacy === "account" ? !!S.consent : undefined });
      S.sent = true; SS.del(DK); LS.set(DONE, String(Date.now()));
      thanksScreen(r);
    } catch (e) {
      btn.disabled = false; btn.textContent = "Отправить ответы";
      if (e.code === "done" || e.status === 409) { S.sent = true; SS.del(DK); LS.set(DONE, String(Date.now())); return doneScreen(); }
      if (e.code === "need_login") { S.d.loggedIn = false; S.step = -1; return startScreen(true); }
      if (e.code === "no_consent") { S.consent = false; S.step = -1; saveDraft(); return startScreen(true); }
      if (e.status === 403 && /closed|заверш|закрыт/i.test(e.code + " " + e.message)) return closedScreen();
      if (e.status === 429) return fail1("Слишком много попыток. Подождите минуту и нажмите «Отправить» ещё раз.");
      if (e.code === "network") return fail1("Нет связи с сервером. Ответы сохранены на этой странице — проверьте интернет и нажмите «Отправить» ещё раз.");
      fail1(e.message || "Не удалось отправить ответы");
    } finally { S.busy = false; }
  }

  // «назад» браузера не должен терять введённое: черновик уже в sessionStorage; при возврате на вкладку — ничего не перезагружаем
  load();
})();
