/* v153: вкладка «Опросы» в админке (список, редактор, конструктор вопросов, результаты).
   Использует глобальные помощники admin.html: $, $$, E, api, toast, ask, d, dt, S, TAB.
   Контракт сервера — SURVEY_SPEC §4. Стили — admin-surveys.css (префикс .sv-). */
(function () {
  "use strict";

  const TYPES = { single: "Один вариант", multi: "Несколько вариантов", scale: "Шкала", matrix: "Матрица (оценка по строкам)", number: "Число", text: "Короткий ответ", long: "Развёрнутый ответ" };
  const TYPE_SHORT = { single: "один", multi: "несколько", scale: "шкала", matrix: "матрица", number: "число", text: "текст", long: "длинный текст" };
  const AUD = { tutor: "Репетиторы", student: "Ученики", all: "Все" };
  const STA = { draft: ["Черновик", ""], open: ["Открыт", "ok"], closed: ["Закрыт", "free"] };
  const ROLE_RU = { tutor: "репетитор", student: "ученик", guest: "гость", "": "—" };
  const TIERS = { pro: "Pro", ultima: "Ultima", max: "Максимум" };
  const RW_TIERS = { pro: "Pro", ultima: "Ultima" }; // тарифы для новых групп кодов (контракт §9)
  const TEMPLATES = [{ id: "repetitor", name: "Репетиторы" }, { id: "uchenik", name: "Ученики" }];
  const PAGE = 20;

  // состояние модуля: режим (list | edit | results), редактируемый опрос, служебное
  const SV = { mode: "list", list: [], cur: null, snap: "", nresp: 0, open: new Set(), codes: null, links: null, tpl: "", tplKey: "", codeF: "all", codeMore: 100, res: null, off: 0, importRes: null, rw: null, pasteOpen: false };

  /* ---------- мелочи ---------- */
  const pick = (o, ...ks) => { for (const k of ks) if (o[k] != null) return o[k]; return undefined };
  const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const k = n % 10; return n > 10 && n < 20 ? c : k > 1 && k < 5 ? b : k === 1 ? a : c };
  const url = (id) => (SV.links && SV.cur && SV.cur.id === id && SV.links.shortAbs) || location.origin + "/s/" + id;
  const root = () => $("#view");
  const copy = (t, ok) => (navigator.clipboard ? navigator.clipboard.writeText(t).then(() => toast(ok), () => toast("Не удалось скопировать", 1)) : Promise.resolve(toast("Не удалось скопировать", 1)));
  const pill = (t, cls) => `<span class="pill ${cls || ""}">${E(t)}</span>`;
  const msk = (ms) => { const x = new Date(ms - new Date(ms).getTimezoneOffset() * 6e4); return x.toISOString().slice(0, 16) };
  const pad = (n) => String(n).padStart(2, "0");
  const dayRu = (s) => (s ? s.slice(8, 10) + "." + s.slice(5, 7) + "." + s.slice(0, 4) : "—");
  const num = (n) => (n == null || n === "" || isNaN(n) ? "—" : String(Math.round(n * 100) / 100).replace(".", ","));

  function badge(n) {
    try { S.surveyAlerts = n || 0 } catch (e) { /* S ещё не создан */ }
    const c = $("#cSv"); if (c) { c.hidden = !n; c.textContent = n || "!" }
  }

  /* ---------- нормализация определения опроса (camelCase; snake_case тоже принимаем) ---------- */
  const FIELDS = [
    ["title", "title", ""], ["intro", "intro", ""], ["audience", "audience", "tutor"], ["privacy", "privacy", "anon"],
    ["storeRole", "store_role", true], ["consentText", "consent_text", ""], ["privacyNote", "privacy_note", ""],
    ["retentionDays", "retention_days", 90], ["answersRetentionDays", "answers_retention_days", 0], ["status", "status", "draft"],
    ["closesAt", "closes_at", 0], ["maxResponses", "max_responses", 0], ["bannerOn", "banner_on", false],
    ["bannerText", "banner_text", ""], ["bannerTextNopromo", "banner_text_nopromo", ""], ["promoEnabled", "promo_enabled", false],
    ["promoTier", "promo_tier", "pro"], ["promoDays", "promo_days", 5], ["promoPerIp", "promo_per_ip", 1], ["thanksText", "thanks_text", ""],
  ];
  const BOOLS = new Set(["storeRole", "bannerOn", "promoEnabled"]);

  function normQ(q) {
    const o = Object.assign({ id: "", type: "single", text: "", hint: "", required: false, options: [], rows: [], min: 1, max: 5, minLabel: "", maxLabel: "", unit: "", maxLen: 0, showIf: null, section: "" }, q || {});
    o.options = (o.options || []).map(String); o.rows = (o.rows || []).map(String);
    if (o.type === "number") { if (q.min == null) o.min = 0; if (q.max == null) o.max = 1000 }
    if (o.showIf && !(o.showIf.q && Array.isArray(o.showIf.in))) o.showIf = null;
    if (o.showIf) o.showIf = { q: o.showIf.q, in: o.showIf.in.slice() };
    return o;
  }
  function norm(j) {
    j = j.survey || j;
    const o = { id: j.id || "" };
    for (const [k, sk, def] of FIELDS) { let v = pick(j, k, sk); if (v == null) v = def; o[k] = BOOLS.has(k) ? !!v : v }
    o.questions = (Array.isArray(j.questions) ? j.questions : []).map(normQ);
    o.rewardGroups = Array.isArray(j.rewardGroups) ? j.rewardGroups : []; // v153: привязанные группы кодов (не часть payload)
    return o;
  }
  const blank = () => norm({ audience: "tutor", privacy: "anon", thanksText: "Спасибо за ответы!", bannerText: "Пройдите короткий опрос и получите Pro на 5 дней", bannerTextNopromo: "Пройдите короткий опрос — это поможет сделать Scorly лучше", questions: [] });

  const optsOf = (q) => q.options.map((x) => x.trim()).filter(Boolean);
  const rowsOf = (q) => q.rows.map((x) => x.trim()).filter(Boolean);

  // что уходит на сервер: у каждого типа вопроса — только его поля
  function payload(c) {
    const p = {};
    for (const [k] of FIELDS) p[k] = c[k];
    p.title = String(c.title || "").trim();
    for (const k of ["retentionDays", "answersRetentionDays", "closesAt", "maxResponses", "promoDays", "promoPerIp"]) p[k] = Math.max(0, Math.round(Number(c[k]) || 0));
    p.questions = c.questions.map((q) => {
      const o = { id: q.id, type: q.type, text: q.text.trim(), required: !!q.required };
      if (q.hint.trim()) o.hint = q.hint.trim();
      if (q.section.trim()) o.section = q.section.trim();
      if (q.type === "single" || q.type === "multi") o.options = optsOf(q);
      if (q.type === "scale" || q.type === "matrix") { o.min = +q.min; o.max = +q.max; if (q.minLabel.trim()) o.minLabel = q.minLabel.trim(); if (q.maxLabel.trim()) o.maxLabel = q.maxLabel.trim() }
      if (q.type === "matrix") o.rows = rowsOf(q);
      if (q.type === "number") { o.min = +q.min; o.max = +q.max; if (q.unit.trim()) o.unit = q.unit.trim() }
      if ((q.type === "text" || q.type === "long") && Number(q.maxLen) > 0) o.maxLen = Math.round(+q.maxLen);
      o.showIf = q.showIf && q.showIf.q ? { q: q.showIf.q, in: q.showIf.in.slice() } : null;
      return o;
    });
    return p;
  }
  const sig = () => { const p = payload(SV.cur); delete p.bannerOn; delete p.status; return JSON.stringify(p) };
  const dirty = () => SV.mode === "edit" && SV.cur && sig() !== SV.snap;

  window.addEventListener("beforeunload", (e) => { if (dirty()) { e.preventDefault(); e.returnValue = "" } });
  window.addEventListener("hashchange", () => { if (location.hash !== "#surveys" && !dirty()) SV.mode = "list" });

  /* ---------- вход ---------- */
  window.vSurveys = async function () {
    if (SV.mode === "edit" && SV.cur) return showEditor();
    if (SV.mode === "results" && SV.cur) return showResults();
    return showList();
  };

  async function goList() {
    if (dirty() && !(await ask({ title: "Выйти без сохранения?", text: "В опросе есть несохранённые изменения — они пропадут.", ok: "Выйти", danger: true }))) return;
    SV.mode = "list"; SV.cur = null; return showList();
  }

  /* =====================================================================
     СПИСОК
     ===================================================================== */
  async function showList() {
    SV.mode = "list";
    const j = await api("/api/admin/surveys");
    if (TAB !== "surveys") return;
    SV.list = j.surveys || [];
    badge(j.alerts);
    const L = SV.list, have = new Set(L.map((x) => x.id));
    root().innerHTML = `<div class="sv">
      <div class="sv-head"><div class="sv-ht"><h2>Опросы</h2><p class="mut">Анонимные опросы репетиторов и учеников. Открытый опрос можно показать плашкой в приложении, за ответ — выдать промокод.</p></div>
        <div class="sv-newbox"><button type="button" class="b pr" id="svNew" aria-haspopup="true" aria-expanded="false">+ Новый опрос</button>
          <div class="sv-menu" id="svMenu" hidden role="menu">
            <button type="button" class="b gh" role="menuitem" data-new="blank">Пустой опрос</button>
            ${TEMPLATES.map((t) => `<button type="button" class="b gh" role="menuitem" data-new="${t.id}">Из шаблона «${E(t.name)}»${have.has(t.id) ? "" : ' <small class="mut">нет на сервере</small>'}</button>`).join("")}
          </div></div></div>
      ${j.alerts ? `<div class="sv-warn" role="alert"><b>Заканчиваются промокоды.</b> Есть открытые опросы, где свободных кодов осталось 5 или меньше — добавьте коды в пул, иначе респонденты будут получать «промокоды закончились».</div>` : ""}
      ${L.length ? `<div class="sv-grid">${L.map(cardHTML).join("")}</div>` : `<div class="empty"><b>Опросов пока нет</b>Создайте пустой опрос или начните с шаблона «Репетиторы» / «Ученики». Шаблоны появляются после команды <code>node src/cli.js survey-seed</code> на сервере.</div>`}
      </div>`;
    bindList();
  }

  function cardHTML(s) {
    const st = STA[s.status] || [s.status, ""], pr = s.promo || {}, hasCodes = (pr.total || 0) > 0, low = hasCodes && (pr.free || 0) <= 5 && s.status === "open";
    const lim = s.maxResponses ? ` из ${s.maxResponses}` : "";
    const close = s.closesAt ? `закрытие ${d(s.closesAt)}` : "";
    return `<article class="sv-card" data-id="${E(s.id)}">
      <div class="sv-ct"><h3 class="sv-title">${E(s.title || "Без названия")}</h3>
        <div class="sv-pills">${pill(st[0], st[1])}${pill(AUD[s.audience] || s.audience, "tu")}${pill(s.privacy === "account" ? "с аккаунтом" : "анонимно", s.privacy === "account" ? "bad" : "")}</div></div>
      <div class="sv-kv"><div><b>${s.responses || 0}</b><span>ответов${lim}</span></div>
        <div class="${low ? "sv-low" : ""}"><b>${hasCodes ? (pr.free || 0) + " / " + pr.total : "—"}</b><span>кодов осталось${hasCodes ? "" : " (нет пула)"}</span></div>
        ${hasCodes ? `<div><b>${pr.issued || 0} / ${pr.activated || 0}</b><span>выдано / активировано</span></div>` : ""}</div>
      ${rewardLine(s)}
      ${low ? `<div class="sv-warn sm">Кодов почти не осталось — добавьте новые.</div>` : ""}
      <div class="sv-bn"><div><b>Плашка на сайте</b><small>${s.status !== "open" ? "Покажется только когда опрос открыт" : s.bannerOn ? "Сейчас показывается в приложении" : "Выключена"}</small></div>${sw("bn", s.id, !!s.bannerOn)}</div>
      ${close ? `<div class="sv-sub">${E(close)}</div>` : ""}
      <div class="sv-acts">
        ${s.status === "open" ? `<button type="button" class="b sm sc" data-a="close">Закрыть</button>` : `<button type="button" class="b sm pr" data-a="open">${s.status === "closed" ? "Открыть снова" : "Открыть"}</button>`}
        <button type="button" class="b sm gh" data-a="edit">Редактировать</button>
        <button type="button" class="b sm gh" data-a="res">Результаты</button>
        <button type="button" class="b sm gh" data-a="link">Ссылка</button>
        <a class="b sm gh" href="/survey.html?id=${encodeURIComponent(s.id)}&preview=1" target="_blank" rel="noopener">Предпросмотр</a>
        <button type="button" class="b sm gh" data-a="dup">Дублировать</button>
        <button type="button" class="b sm dn" data-a="del">Удалить</button></div>
    </article>`;
  }
  // краткая строка награды на карточке: «награда: Pro 5 дн., свободно F/N»
  function rewardLine(s) {
    const pr = s.promo || {}, tot = pr.total || 0, free = pr.free || 0, on = pick(s, "promoEnabled", "promo_enabled");
    if (!tot || on === false) return `<div class="sv-rwl none"><b>награда:</b> нет${tot && on === false ? " (выдача выключена)" : ""}${s.status === "open" ? " — промокод не выдаётся" : ""}</div>`;
    const tier = pick(s, "promoTier", "promo_tier"), days = pick(s, "promoDays", "promo_days");
    const what = tier || days ? `${TIERS[tier] || tier || ""}${days ? " " + days + " дн." : ""}`.trim() : "промокод";
    return `<div class="sv-rwl ${free <= 5 && s.status === "open" ? "low" : ""}"><b>награда:</b> ${E(what)}, свободно ${free}/${tot}</div>`;
  }
  const sw = (kind, id, on, label) => `<button type="button" class="sv-sw" role="switch" aria-checked="${on}" aria-label="${E(label || "Плашка на сайте")}" data-sw="${kind}" data-id="${E(id)}"><i></i></button>`;

  function bindList() {
    const v = root(), menu = $("#svMenu", v), nb = $("#svNew", v);
    nb.onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; nb.setAttribute("aria-expanded", String(!menu.hidden)) };
    const close = (e) => { if (!menu.isConnected) { document.removeEventListener("click", close); return } if (!e.target.closest(".sv-newbox")) { menu.hidden = true; nb.setAttribute("aria-expanded", "false") } };
    document.addEventListener("click", close);
    $$("[data-new]", menu).forEach((b) => (b.onclick = () => { menu.hidden = true; newSurvey(b.dataset.new).catch((e) => toast(e.message, 1)) }));
    $$(".sv-card", v).forEach((c) => {
      const id = c.dataset.id, s = SV.list.find((x) => x.id === id);
      $$("[data-a]", c).forEach((b) => (b.onclick = () => action(b.dataset.a, s, b).catch((e) => toast(e.message, 1))));
      $("[data-sw]", c).onclick = (e) => toggleBanner(e.currentTarget, s);
    });
  }

  async function toggleBanner(b, s) {
    const on = b.getAttribute("aria-checked") !== "true";
    b.disabled = true;
    try {
      await api("/api/admin/survey-banner", { id: s.id, on });
      s.bannerOn = on; b.setAttribute("aria-checked", String(on));
      const sm = b.closest(".sv-bn").querySelector("small"); if (sm) sm.textContent = s.status !== "open" ? "Покажется только когда опрос открыт" : on ? "Сейчас показывается в приложении" : "Выключена";
      toast(on ? (s.status === "open" ? "Плашка включена" : "Плашка включена — она появится, когда опрос откроется") : "Плашка выключена");
    } catch (e) { toast(e.message, 1) }
    b.disabled = false;
  }

  // мягкое предупреждение при открытии опроса без награды / без свободных кодов
  async function confirmNoReward(total, free, off) {
    if (total > 0 && free > 0 && !off) return true;
    const why = !total ? "<b>Награды нет:</b> промокод выдаваться не будет." : off ? "<b>Выдача промокодов выключена:</b> награда не будет выдаваться." : "<b>Свободных кодов не осталось:</b> респонденты получат ответ «Промокоды закончились».";
    return !!(await ask({ title: "Открыть опрос без награды?", text: why + " Опрос можно открыть и так — респонденты увидят только «Спасибо». Или сначала назначьте награду в редакторе опроса.", ok: "Всё равно открыть" }));
  }
  async function setStatus(id, status) {
    await api("/api/admin/survey-status", { id, status });
  }

  async function action(a, s, btn) {
    if (a === "open" || a === "close") {
      if (a === "open" && !(await confirmNoReward((s.promo || {}).total || 0, (s.promo || {}).free || 0, pick(s, "promoEnabled", "promo_enabled") === false))) return;
      btn.disabled = true;
      try { await setStatus(s.id, a === "open" ? "open" : "closed"); toast(a === "open" ? "Опрос открыт" : "Опрос закрыт"); } finally { btn.disabled = false }
      return showList();
    }
    if (a === "edit") return openEditor(s.id);
    if (a === "res") return openResults(s.id);
    if (a === "link") return copy(url(s.id), "Ссылка скопирована: " + url(s.id));
    if (a === "dup") {
      const r = await api("/api/admin/survey-duplicate", { id: s.id });
      toast("Создана копия (черновик)"); return r && r.id ? openEditor(r.id) : showList();
    }
    if (a === "del") return deleteSurvey(s);
  }

  async function deleteSurvey(s) {
    const word = await ask({
      title: "Удалить опрос?",
      text: `Опрос «${E(s.title || s.id)}» будет удалён вместе с <b>${s.responses || 0}</b> ${plural(s.responses || 0, "ответом", "ответами", "ответами")}, метками участия и пулом кодов. Группы кодов и сами промокоды в разделе «Промокоды» останутся (группы отвяжутся от опроса). Отменить нельзя.<br><br>Для подтверждения введите слово <b>удалить</b>.`,
      input: "удалить", ok: "Удалить навсегда", danger: true,
    });
    if (word == null) return;
    if (String(word).trim().toLowerCase() !== "удалить" && String(word).trim() !== (s.title || "")) { toast("Слово не совпало — опрос не удалён", 1); return }
    const r = await api("/api/admin/survey-delete", { id: s.id });
    const dl = r && r.deleted;
    toast(dl ? `Опрос удалён (ответов: ${dl.responses}, меток: ${dl.marks}, кодов: ${dl.codes})` : "Опрос удалён");
    SV.mode = "list"; SV.cur = null;
    return showList();
  }

  async function newSurvey(kind) {
    if (kind === "blank") { SV.cur = blank(); SV.nresp = 0; return startEditor(true) }
    if (!SV.list.some((x) => x.id === kind)) {
      toast("Шаблон ещё не загружен на сервер (node src/cli.js survey-seed) — создан пустой опрос", 1);
      SV.cur = blank(); SV.nresp = 0; return startEditor(true);
    }
    const j = await api("/api/admin/survey?id=" + encodeURIComponent(kind));
    const c = norm(j); c.id = ""; c.status = "draft"; c.bannerOn = false;
    c.questions.forEach((q) => { q._old = false });
    SV.cur = c; SV.nresp = 0;
    toast("Шаблон загружен — проверьте тексты и сохраните");
    return startEditor(true, true);
  }

  /* =====================================================================
     РЕДАКТОР
     ===================================================================== */
  async function openEditor(id) {
    const j = await api("/api/admin/survey?id=" + encodeURIComponent(id));
    const c = norm(j);
    SV.nresp = Number(pick(j.stats || {}, "total", "responses") ?? pick(j, "responses", "responseCount") ?? 0) || 0;
    c.questions.forEach((q) => { q._old = SV.nresp > 0 });
    SV.cur = c; keepSrv(j);
    return startEditor(false);
  }
  // серверный шаблон согласия и готовые ссылки (приходят вместе с определением)
  function keepSrv(j) { SV.links = j.links || null; SV.tpl = j.consentTemplate || ""; SV.tplKey = SV.cur.audience + "|" + SV.cur.answersRetentionDays }
  async function startEditor(isNew, asDirty) {
    if (isNew) { SV.links = null; SV.tpl = ""; }
    SV.mode = "edit"; SV.codes = null; SV.importRes = null; SV.codeF = "all"; SV.codeMore = 100; SV.pasteOpen = false;
    rwInit(isNew);
    SV.open = new Set(SV.cur.questions.length <= 6 ? SV.cur.questions.map((q) => q.id) : []);
    SV.snap = asDirty ? "" : sig();
    if (SV.cur.id) loadCodes().catch(() => {});
    return showEditor();
  }

  const fld = (label, html, hint, cls) => `<div class="sv-fld ${cls || ""}"><label>${label}</label>${html}${hint ? `<small class="sv-hint">${hint}</small>` : ""}</div>`;
  const inp = (k, v, o = {}) => `<input class="sv-in" data-k="${k}" ${o.t ? `data-t="${o.t}"` : ""} type="${o.type || "text"}" value="${E(v)}" ${o.ph ? `placeholder="${E(o.ph)}"` : ""} ${o.min != null ? `min="${o.min}"` : ""} ${o.max != null ? `max="${o.max}"` : ""} ${o.ml ? `maxlength="${o.ml}"` : ""} ${o.aria ? `aria-label="${E(o.aria)}"` : ""}>`;
  const area = (k, v, rows, ph) => `<textarea class="sv-in" data-k="${k}" rows="${rows || 3}" ${ph ? `placeholder="${E(ph)}"` : ""}>${E(v)}</textarea>`;

  function secHTML(n, title, sub, body, extra) {
    return `<section class="sv-sec" id="svS${n}"><h3><span class="sv-n">${n}</span>${title}</h3>${sub ? `<p class="mut sv-sub2">${sub}</p>` : ""}${body}${extra || ""}</section>`;
  }

  function showEditor() {
    const c = SV.cur, st = STA[c.status] || ["", ""], isNew = !c.id;
    const locked = SV.nresp > 0;
    root().innerHTML = `<div class="sv" id="svEd">
      <div class="sv-top"><button type="button" class="b sm gh" id="svBack">← Все опросы</button>
        <div class="sv-topr">${isNew ? pill("Новый, не сохранён", "") : pill(st[0], st[1])}
          ${isNew ? "" : `<button type="button" class="b sm gh" id="svToRes">Результаты${SV.nresp ? " (" + SV.nresp + ")" : ""}</button>`}</div></div>
      <h2 class="sv-h2">${isNew ? "Новый опрос" : E(c.title || "Опрос")}</h2>
      ${isNew ? "" : `<div class="sv-link"><span class="mut">Ссылка:</span> <code>${E(url(c.id))}</code> <button type="button" class="b sm gh" id="svCp">Скопировать</button></div>`}
      ${locked ? `<div class="sv-warn" role="note"><b>В опросе уже ${SV.nresp} ${plural(SV.nresp, "ответ", "ответа", "ответов")}.</b> Нельзя менять тип, варианты, шкалу, строки и границы существующих вопросов, а также удалять и переставлять их, и менять режим приватности. Можно править тексты, подсказки, обязательность, условия показа и добавлять новые вопросы в конец. Нужна другая структура — продублируйте опрос.</div>` : ""}

      ${secHTML(1, "Основное", "", `
        ${fld("Название опроса", inp("title", c.title, { ml: 120, ph: "Например: Опрос репетиторов" }), "Видно респондентам и в списке.")}
        ${fld("Вступление", area("intro", c.intro, 3, "Коротко: зачем опрос, сколько займёт времени"), "Показывается перед первым вопросом.")}
        ${fld("Для кого", `<select class="sv-in" data-k="audience">${Object.entries(AUD).map(([k, n]) => `<option value="${k}" ${c.audience === k ? "selected" : ""}>${n}</option>`).join("")}</select>`, "Плашка в приложении показывается только вошедшим пользователям выбранной роли.")}
        ${fld("Текст после отправки", area("thanksText", c.thanksText, 2, "Спасибо за ответы!"), "Экран «Спасибо». Промокод, если он есть, показывается под этим текстом.")}`)}

      ${secHTML(2, "Приватность и согласие", "Это главное решение по опросу. Меняйте его до публикации.", `
        <div class="sv-radios" role="radiogroup" aria-label="Режим приватности">
          <label class="sv-rad ${c.privacy === "anon" ? "on" : ""}"><input type="radio" name="svPriv" data-k="privacy" value="anon" ${locked ? "disabled" : ""} ${c.privacy === "anon" ? "checked" : ""}><span><b>Анонимно <em>рекомендуется</em></b>
            <small>Ответ хранится без аккаунта, IP и устройства, дата — только до дня. Отдельно лежат обезличенные метки (хэш), чтобы не пройти опрос дважды и выдать один промокод. Вход и согласие не нужны — проходят и гости.</small>
            <small class="sv-cons">Нельзя узнать, кто что ответил, и нельзя удалить ответ конкретного человека по его просьбе.</small></span></label>
          <label class="sv-rad ${c.privacy === "account" ? "on" : ""}"><input type="radio" name="svPriv" data-k="privacy" value="account" ${locked ? "disabled" : ""} ${c.privacy === "account" ? "checked" : ""}><span><b>С привязкой к аккаунту</b>
            <small>Ответ связан с пользователем, в результатах виден e-mail. Нужен вход и отдельная галочка согласия на обработку персональных данных.</small>
            <small class="sv-cons">Это персональные данные по 152-ФЗ: нужны текст согласия, срок хранения и возможность отозвать согласие и удалить ответ. Выбирайте, только если без привязки нельзя.</small></span></label></div>
        <div class="sv-warn" id="svAccWarn" ${c.privacy === "account" ? "" : "hidden"} role="note"><b>152-ФЗ.</b> Для режима с аккаунтом проверьте текст согласия, укажите срок хранения ответов и убедитесь, что в Политике конфиденциальности (/legal/privacy.html) описаны опросы. Для учеников добавьте формулировку про 14+ или ведома родителей.</div>
        <div id="svAnon" ${c.privacy === "anon" ? "" : "hidden"}>
          <label class="sv-chk"><input type="checkbox" data-k="storeRole" ${c.storeRole ? "checked" : ""}> <span>Сохранять роль респондента (репетитор / ученик / гость)<small class="sv-hint">Только для статистики по группам. Роль — не персональные данные в анонимном режиме, но делает группу «гости» заметнее при малом числе ответов.</small></span></label></div>
        <div class="sv-g2">
          ${fld("Хранить метки участия, дней после закрытия", inp("retentionDays", c.retentionDays, { type: "number", t: "n", min: 0, max: 3650 }), "Обезличенные метки (аккаунт / устройство / IP — только хэши). По умолчанию 90.")}
          ${fld("Хранить ответы, дней после закрытия", inp("answersRetentionDays", c.answersRetentionDays, { type: "number", t: "n", min: 0, max: 3650 }), "0 — пока вы не удалите опрос. Для режима с аккаунтом разумно 365.")}</div>
        <div id="svAcc" ${c.privacy === "account" ? "" : "hidden"}>
          ${fld("Текст согласия на обработку персональных данных", area("consentText", c.consentText, 6, "Появится рядом с обязательной галочкой"), `<button type="button" class="b sm sc" id="svConsTpl">Вставить шаблон</button> Шаблон учитывает аудиторию и срок хранения; перед использованием проверьте его.`)}
        </div>
        ${fld("Пометка для респондентов (необязательно)", area("privacyNote", c.privacyNote, 2, "Например: ответы увидит только команда Scorly"), "Добавляется к стандартному уведомлению о данных, которое сервер формирует из настроек.")}`)}

      ${secHTML(3, "Когда закрыть", "Опрос закроется сам по дате или по числу ответов — что наступит раньше. Можно закрыть и вручную.", `
        <div class="sv-g2">
          ${fld("Закрыть по дате и времени", `<div class="sv-inline"><input class="sv-in" type="datetime-local" data-k="closesAt" data-t="dt" value="${c.closesAt ? E(msk(c.closesAt)) : ""}"><button type="button" class="b sm gh" id="svClrDate">Сбросить</button></div>`, "Пусто — без даты. Время — по вашему часовому поясу.")}
          ${fld("Закрыть после N ответов", inp("maxResponses", c.maxResponses, { type: "number", t: "n", min: 0 }), "0 — без лимита.")}</div>`)}

      ${secHTML(4, "Плашка в приложении", "Показывается вошедшим пользователям выбранной роли, пока опрос открыт и человек его не прошёл.", `
        <div class="sv-bn sv-bn-ed"><div><b>Плашка включена</b><small>${isNew ? "Включится после сохранения и открытия опроса" : "Переключается сразу, без кнопки «Сохранить»"}</small></div>${sw("ed", c.id, c.bannerOn)}</div>
        ${fld("Текст, когда есть промокод", inp("bannerText", c.bannerText, { ml: 160 }), "Например: «Пройдите опрос — получите Pro на 5 дней».")}
        ${fld("Текст, когда промокодов нет или они закончились", inp("bannerTextNopromo", c.bannerTextNopromo, { ml: 160 }), "Показывается вместо первого.")}
        <div class="sv-bprev" aria-label="Как выглядит плашка"><span class="sv-bi">★</span><span class="sv-bt" id="svBt"></span><span class="sv-bb">Пройти опрос</span><span class="sv-bx">×</span></div>`)}

      ${secHTML(5, "Награда за участие", "Промокод выдаётся респонденту после прохождения. Коды хранятся в разделе «Промокоды» группой; здесь группа привязывается к опросу.", `<div id="svRw">${rewardHTML()}</div>`)}

      ${secHTML(6, "Вопросы", "Респондент вправе пропустить любой вопрос. «Обязательный» используйте редко.", `
        <div class="sv-qtools"><span class="mut" id="svQCnt"></span><span class="sv-qt-r"><button type="button" class="b sm gh" id="svExp">Развернуть все</button><button type="button" class="b sm gh" id="svCol">Свернуть все</button></span></div>
        <div id="svQs">${qsHTML()}</div>
        <div class="sv-addq"><select class="sv-in" id="svAddT" aria-label="Тип нового вопроса">${Object.entries(TYPES).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select><button type="button" class="b pr" id="svAddQ">+ Добавить вопрос</button></div>`)}

      <div class="sv-bar" id="svBar"><div class="sv-barl"><span class="sv-dirty" id="svDirty" hidden>Есть несохранённые изменения</span></div>
        <div class="sv-barr">
          ${isNew ? "" : `<a class="b gh" href="/survey.html?id=${encodeURIComponent(c.id)}&preview=1" target="_blank" rel="noopener">Предпросмотр</a>`}
          ${isNew ? "" : (c.status === "open" ? `<button type="button" class="b sc" id="svSt" data-s="closed">Закрыть опрос</button>` : `<button type="button" class="b sc" id="svSt" data-s="open">${c.status === "closed" ? "Открыть снова" : "Открыть опрос"}</button>`)}
          <button type="button" class="b pr" id="svSave">Сохранить</button></div></div>
    </div>`;
    bindEditor();
    syncEditor();
  }

  /* ---------- пул кодов: «Добавить коды списком» ---------- */
  function promoBoxHTML() {
    const c = SV.cur;
    if (!c.id) return "";
    const j = SV.codes;
    const free = j ? j.free : null;
    const paste = `<details class="sv-paste" id="svPaste" ${SV.pasteOpen || SV.importRes ? "open" : ""}><summary>Добавить коды списком</summary>
      <div class="sv-g2">
        ${fld("Тариф новых кодов", `<select class="sv-in" data-k="promoTier">${Object.entries(TIERS).map(([k, n]) => `<option value="${k}" ${c.promoTier === k ? "selected" : ""}>${n}</option>`).join("")}</select>`, "Для кодов, которых ещё нет в «Промокодах».")}
        ${fld("На сколько дней", inp("promoDays", c.promoDays, { type: "number", t: "n", min: 1, max: 3660 }), "Для новых кодов.")}</div>
      ${fld("Вставьте коды", `<textarea class="sv-in" id="svCodesTx" rows="4" placeholder="Любой текст: сервер сам найдёт коды вида ABC-1234-WXYZ"></textarea>`, `Новые коды будут созданы как «${E(TIERS[c.promoTier] || c.promoTier)} на ${E(c.promoDays)} дн.», по одной активации, и попадут в группу опроса. Уже существующие в «Промокодах» подключатся как есть. Тариф и дни сохраните заранее — они берутся с сервера.`)}
      <div><button type="button" class="b sc" id="svImp">Добавить в пул</button></div>
      ${SV.importRes ? importResHTML(SV.importRes) : ""}</details>`;
    return `<h4 class="sv-h4">Пул кодов опроса</h4>
      <div class="sv-codes-sum">${j ? `<div><b>${j.total}</b><span>всего</span></div><div class="${free <= 5 && c.promoEnabled ? "sv-low" : ""}"><b>${j.free}</b><span>осталось</span></div><div><b>${j.issued}</b><span>выдано</span></div><div><b>${j.activated}</b><span>активировано</span></div>` : `<div class="mut">Загружаю пул…</div>`}</div>
      ${j && c.promoEnabled && j.free <= 5 ? `<div class="sv-warn sm" role="alert"><b>${j.free === 0 ? "Свободных кодов нет." : "Осталось всего " + j.free + " " + plural(j.free, "код", "кода", "кодов") + "."}</b> Назначьте ещё одну награду или добавьте коды, иначе респонденты получат ответ «Промокоды закончились».</div>` : ""}
      ${paste}
      ${j && j.codes && j.codes.length ? codesTableHTML(j) : j ? `<p class="mut sv-sub2">Пул пока пуст.</p>` : ""}`;
  }
  function importResHTML(r) {
    const bad = r.bad && r.bad.length;
    return `<div class="sv-note" role="status">Добавлено в пул: <b>${r.added || 0}</b> · уже были в пуле: ${r.existed || 0} · создано в «Промокодах»: ${r.created || 0} · пропущено: ${r.skipped || 0}${bad ? `<br>Не подошли: <code>${r.bad.slice(0, 20).map(E).join(", ")}</code>${r.bad.length > 20 ? " …" : ""}` : ""}</div>`;
  }
  const CODE_ST = { free: ["свободен", "ok"], issued: ["выдан", "tu"], bad: ["недействителен", "bad"] };
  function codesTableHTML(j) {
    const f = SV.codeF, all = j.codes, L = all.filter((x) => f === "all" || x.state === f);
    return `<div class="sv-codes"><div class="sv-codes-h"><div class="seg" role="group" aria-label="Фильтр кодов">${[["all", "Все"], ["free", "Свободные"], ["issued", "Выданные"], ["bad", "Недейств."]].map(([k, n]) => `<button type="button" data-cf="${k}" class="${f === k ? "on" : ""}">${n}</button>`).join("")}</div></div>
      ${L.length ? `<div class="tw"><table class="sv-tbl"><thead><tr><th>Код</th><th>Статус</th><th></th></tr></thead><tbody>${L.slice(0, SV.codeMore).map((x) => {
        const s = CODE_ST[x.state] || [x.state, ""];
        return `<tr><td><code>${E(x.code)}</code></td><td>${pill(s[0], s[1])}${x.state === "issued" ? " " + (x.activated ? pill("активирован", "ok") : pill("не активирован", "free")) : ""}${x.disabled ? " " + pill("отключён", "bad") : ""}</td><td class="n">${x.state === "free" ? `<button type="button" class="b sm gh" data-cdel="${E(x.code)}" aria-label="Убрать код ${E(x.code)} из пула">Убрать</button>` : ""}</td></tr>`;
      }).join("")}</tbody></table></div>${L.length > SV.codeMore ? `<button type="button" class="b sm gh" id="svCodeMore">Показать ещё (${L.length - SV.codeMore})</button>` : ""}` : `<p class="mut sv-sub2">В этой категории кодов нет.</p>`}</div>`;
  }
  async function loadCodes() {
    const id = SV.cur && SV.cur.id; if (!id) return;
    const j = await api("/api/admin/survey-codes?id=" + encodeURIComponent(id));
    if (!SV.cur || SV.cur.id !== id) return;
    SV.codes = j; refreshPromo();
  }
  function refreshPromo() { const b = $("#svPromoBox"); if (b) { b.innerHTML = promoBoxHTML(); bindPromo() } }

  /* =====================================================================
     НАГРАДА (v153, SURVEY_SPEC §9): группа кодов, привязанная к опросу
     ===================================================================== */
  function rwInit(isNew) {
    const c = SV.cur;
    SV.rw = {
      mode: "create", tier: RW_TIERS[c.promoTier] ? c.promoTier : "pro", days: Number(c.promoDays) > 0 ? Number(c.promoDays) : 5, count: 50, prefix: "", name: "",
      groupId: "", groups: null, gLoading: false, gErr: "", open: false, busy: false, err: "", codes: null, note: "",
    };
    if (isNew) { c.promoEnabled = true; rwSync() }
  }
  // новый опрос: поля награды определяют promoEnabled/тариф/дни, которые уйдут при первом сохранении
  function rwSync() {
    const c = SV.cur, w = SV.rw; if (!c || c.id || !w) return;
    c.promoEnabled = w.mode !== "none";
    if (w.mode === "create") { c.promoTier = w.tier; c.promoDays = Math.max(1, Math.round(Number(w.days)) || 5) }
  }
  function rwValidate() {
    const w = SV.rw;
    if (w.mode === "create") {
      const n = Number(w.count), dd = Number(w.days);
      if (!Number.isInteger(n) || n < 1 || n > 200) return "Сколько кодов создать: целое число от 1 до 200";
      if (!Number.isInteger(dd) || dd < 1 || dd > 3660) return "На сколько дней: целое число от 1 до 3660";
      if (!RW_TIERS[w.tier]) return "Выберите тариф награды";
      if (!/^[A-Za-z0-9]{0,8}$/.test(w.prefix.trim())) return "Префикс: только латиница и цифры, до 8 символов";
    } else if (w.mode === "existing" && !w.groupId) return "Выберите группу кодов или переключите награду на «Без награды»";
    return "";
  }
  const rin = (k, v, o = {}) => `<input class="sv-in" data-rk="${k}" type="${o.type || "text"}" value="${E(v)}" ${o.ph ? `placeholder="${E(o.ph)}"` : ""} ${o.min != null ? `min="${o.min}"` : ""} ${o.max != null ? `max="${o.max}"` : ""} ${o.ml ? `maxlength="${o.ml}"` : ""} ${o.im ? `inputmode="${o.im}"` : ""} ${SV.rw.busy ? "disabled" : ""} ${o.aria ? `aria-label="${E(o.aria)}"` : ""}>`;
  const grpTxt = (g) => g.text || ((RW_TIERS[g.tier] || g.tier || "") + (g.days ? " на " + g.days + " дн." : "")).trim() || "коды";

  // форма «что давать»: радио + поля выбранного варианта
  function rwFormHTML(withNone) {
    const w = SV.rw, dis = w.busy ? "disabled" : "";
    const opt = (v, t, sub) => `<label class="sv-rad ${w.mode === v ? "on" : ""}"><input type="radio" name="svRwMode" data-rk="mode" value="${v}" ${w.mode === v ? "checked" : ""} ${dis}><span><b>${t}</b><small>${sub}</small></span></label>`;
    let body = "";
    if (w.mode === "create") {
      body = `<div class="sv-g3">
        ${fld("Тариф", `<select class="sv-in" data-rk="tier" ${dis}>${Object.entries(RW_TIERS).map(([k, n]) => `<option value="${k}" ${w.tier === k ? "selected" : ""}>${n}</option>`).join("")}</select>`)}
        ${fld("На сколько дней", rin("days", w.days, { type: "number", min: 1, max: 3660, im: "numeric" }), "1–3660.")}
        ${fld("Сколько кодов", rin("count", w.count, { type: "number", min: 1, max: 200, im: "numeric" }), "1–200. Один код — один человек.")}</div>
        <div class="sv-g2">
        ${fld("Префикс кодов (необязательно)", rin("prefix", w.prefix, { ml: 8, ph: "например OPROS" }), "Латиница и цифры, до 8 символов.")}
        ${fld("Название группы (необязательно)", rin("name", w.name, { ml: 80, ph: "по умолчанию «Опрос: название опроса»" }), "Так группа будет называться в «Промокодах».")}</div>`;
    } else if (w.mode === "existing") {
      if (w.gLoading) body = `<div class="sv-note" role="status">Загружаю группы кодов…</div>`;
      else if (w.gErr) body = `<div class="sv-warn sm" role="alert"><b>Не удалось загрузить группы.</b> ${E(w.gErr)} <button type="button" class="b sm gh" data-rw="reload">Повторить</button></div>`;
      else if (w.groups && !w.groups.length) body = `<div class="sv-note">Подходящих групп нет: нужна группа кодов на дни со свободными кодами, не привязанная к другому опросу. Создайте группу в «Промокодах» или выберите «Создать группу кодов сейчас».</div>`;
      else if (w.groups) body = fld("Группа кодов", `<select class="sv-in" data-rk="groupId" ${dis}><option value="">— выберите группу —</option>${w.groups.map((g) => `<option value="${E(g.id)}" ${w.groupId === g.id ? "selected" : ""}>${E(g.name || g.id)} · ${E(grpTxt(g))} · свободно ${g.free} из ${g.count}</option>`).join("")}</select>`, "Свободные коды группы попадут в пул опроса. Уже использованные и отключённые пропускаются.");
    }
    return `<div class="sv-radios" role="radiogroup" aria-label="Награда за опрос">
      ${withNone ? opt("none", "Без награды", "Респонденты получат только экран «Спасибо». Награду можно назначить позже.") : ""}
      ${opt("create", "Создать группу кодов сейчас", "Новые коды Scorly создаст сами и сразу положит в пул опроса. Группа появится в «Промокодах».")}
      ${opt("existing", "Выбрать существующую группу", "Привязать уже созданную пачку кодов из «Промокодов».")}</div>${body}`;
  }

  function rwGroupsHTML() {
    const c = SV.cur, G = c.rewardGroups || [], w = SV.rw;
    if (!G.length) return `<div class="sv-warn soft" role="note"><b>Награды нет:</b> промокод выдаваться не будет. ${(SV.codes && SV.codes.total) ? "В пуле опроса есть коды, добавленные списком — они будут выдаваться." : "Назначьте награду или добавьте коды списком."}</div>`;
    return `<div class="sv-rgs">${G.map((g) => {
      const n = g.count || 0, a = g.activated || 0, f = g.free || 0, low = c.promoEnabled && c.status === "open" && f <= 5;
      return `<div class="sv-rg" data-gid="${E(g.id)}"><div class="sv-rgh"><b class="sv-rgn">${E(g.name || "Группа " + g.id)}</b><em class="sv-tag">${E(grpTxt(g))}</em></div>
        <div class="sv-rgc"><span>активировано <b>${a}/${n}</b></span><span class="${low ? "sv-lowtx" : ""}">свободно <b>${f}</b></span>${g.disabled ? `<span>отключено <b>${g.disabled}</b></span>` : ""}${g.expired ? `<span>истекло <b>${g.expired}</b></span>` : ""}</div>
        <div class="sv-bt2" role="img" aria-label="Активировано ${a} из ${n}"><i style="width:${n ? Math.round((a / n) * 100) : 0}%"></i></div>
        <div class="sv-rga"><a class="b sm gh" href="/admin.html#promos:${encodeURIComponent(g.id)}">Открыть в промокодах</a><button type="button" class="b sm dn" data-rw="detach" data-g="${E(g.id)}" ${w.busy ? "disabled" : ""}>Отвязать</button></div></div>`;
    }).join("")}</div>`;
  }

  function rwCodesHTML() {
    const w = SV.rw, k = w.codes; if (!k) return "";
    return `<div class="sv-rwc" role="status"><div class="sv-rwch"><b>Группа создана${k.name ? ": " + E(k.name) : ""}</b><span class="mut">кодов: ${k.codes.length}</span></div>
      <p class="sv-hint">Сохраните коды — они же всегда доступны в «Промокодах». Один код — один человек.</p>
      <div class="sv-rwa"><button type="button" class="b sm pr" data-rw="copy">Скопировать все</button><button type="button" class="b sm gh" data-rw="hide">Скрыть</button></div>
      <details open><summary>Показать коды</summary><textarea class="sv-in sv-mono" readonly rows="${Math.min(8, Math.max(2, k.codes.length))}" aria-label="Созданные коды">${E(k.codes.join("\n"))}</textarea></details></div>`;
  }

  function rewardHTML() {
    const c = SV.cur, w = SV.rw;
    const perIp = fld("Кодов на один IP", inp("promoPerIp", c.promoPerIp, { type: "number", t: "n", min: 1, max: 1000 }), "1 — один код на адрес. Для школьной сети можно поднять.");
    if (!c.id) {
      return `${rwFormHTML(true)}
        ${w.err ? `<div class="sv-warn sm" role="alert">${E(w.err)}</div>` : ""}
        ${w.mode === "none" ? `<div class="sv-warn soft" role="note"><b>Награды нет:</b> промокод выдаваться не будет.</div>` : `<div class="sv-note">${w.mode === "create" ? "Группа кодов создаётся сразу после первого сохранения опроса." : "Выбранная группа привяжется сразу после первого сохранения опроса."}</div>${perIp}`}`;
    }
    return `<label class="sv-chk"><input type="checkbox" data-k="promoEnabled" ${c.promoEnabled ? "checked" : ""}> <span>Выдавать промокод после прохождения<small class="sv-hint">${c.promoEnabled ? "" : "Сейчас выключено: респонденты получат только «Спасибо», даже если группа привязана."}</small></span></label>
      <div id="svPerIp" ${c.promoEnabled ? "" : "hidden"}>${perIp}</div>
      <h4 class="sv-h4">Группы кодов этого опроса</h4>
      ${rwGroupsHTML()}
      ${w.err ? `<div class="sv-warn sm" role="alert">${E(w.err)}</div>` : ""}
      ${w.note ? `<div class="sv-note" role="status">${w.note}</div>` : ""}
      ${rwCodesHTML()}
      ${w.open ? `<div class="sv-rwf"><h4 class="sv-h4">Назначить награду</h4>${rwFormHTML(false)}
        <div class="sv-rwa"><button type="button" class="b pr" data-rw="go" ${w.busy ? "disabled" : ""}>${w.busy ? "Выполняю…" : w.mode === "create" ? "Создать группу и привязать" : "Привязать группу"}</button><button type="button" class="b gh" data-rw="cancel" ${w.busy ? "disabled" : ""}>Отмена</button></div></div>`
        : `<div class="sv-rwa"><button type="button" class="b sc" data-rw="open">Назначить награду</button></div>`}
      <div id="svPromoBox">${promoBoxHTML()}</div>`;
  }

  function refreshReward() {
    const b = $("#svRw"); if (!b) return;
    b.innerHTML = rewardHTML();
    if (SV.cur.id) bindPromo();
    syncEditor();
  }

  async function loadGroups() {
    const w = SV.rw, id = SV.cur && SV.cur.id; w.gLoading = true; w.gErr = ""; refreshReward();
    try {
      const j = await api("/api/admin/survey-groups" + (id ? "?id=" + encodeURIComponent(id) : ""));
      if (SV.rw !== w) return;
      const mine = new Set((SV.cur.rewardGroups || []).map((g) => g.id));
      w.groups = (j.groups || []).filter((g) => (g.free || 0) > 0 && !mine.has(g.id) && !(id && g.surveyId === id)); // уже привязанные к этому опросу не предлагаем
      if (!w.groups.some((g) => g.id === w.groupId)) w.groupId = "";
    } catch (e) { if (SV.rw !== w) return; w.gErr = e.message; w.groups = null }
    w.gLoading = false; refreshReward();
  }

  // создать/привязать группу для уже сохранённого опроса
  async function rwApply(id) {
    const w = SV.rw;
    if (w.mode === "create") {
      const body = { id, mode: "create", count: Number(w.count), tier: w.tier, days: Number(w.days) };
      if (w.prefix.trim()) body.prefix = w.prefix.trim().toUpperCase();
      if (w.name.trim()) body.name = w.name.trim();
      const r = await api("/api/admin/survey-reward", body);
      const codes = (r.codes || []).map(String);
      w.codes = { codes, name: (r.group && r.group.name) || w.name.trim(), added: r.added };
      w.note = ""; w.open = false;
      return "Группа кодов создана: " + (r.added != null ? r.added : codes.length) + " " + plural(r.added != null ? r.added : codes.length, "код", "кода", "кодов");
    }
    const r = await api("/api/admin/survey-reward", { id, mode: "attach", groupId: w.groupId });
    const bad = r.bad && r.bad.length;
    w.note = `Группа привязана. В пул добавлено кодов: <b>${r.added || 0}</b>${r.skipped ? ` · пропущено: ${r.skipped}` : ""}${bad ? `<br>Не подошли: <code>${r.bad.slice(0, 20).map(E).join(", ")}</code>${r.bad.length > 20 ? " …" : ""}` : ""}`;
    w.codes = null; w.open = false; w.groupId = ""; w.groups = null;
    return "Группа привязана: в пул добавлено " + (r.added || 0);
  }
  // подтянуть с сервера привязанные группы и поля награды (tier/days/enabled), не затирая правки формы
  async function rwReload() {
    const id = SV.cur.id, was = dirty();
    const j = await api("/api/admin/survey?id=" + encodeURIComponent(id));
    if (!SV.cur || SV.cur.id !== id) return;
    const n = norm(j);
    SV.cur.rewardGroups = n.rewardGroups; SV.cur.promoEnabled = n.promoEnabled; SV.cur.promoTier = n.promoTier; SV.cur.promoDays = n.promoDays;
    if (!was) SV.snap = sig();
    await loadCodes().catch(() => {});
    refreshReward();
  }

  async function rwGo() {
    const w = SV.rw, bad = rwValidate();
    if (bad) { toast(bad, 1); return }
    w.busy = true; w.err = ""; refreshReward();
    try {
      if (dirty()) await save(true);   // сначала сохраняем правки опроса
      const msg = await rwApply(SV.cur.id);
      toast(msg);
      await rwReload();
    } catch (e) { w.err = e.message; toast(e.message, 1) }
    w.busy = false; refreshReward();
  }

  async function rwDetach(gid) {
    const g = (SV.cur.rewardGroups || []).find((x) => x.id === gid); if (!g) return;
    const ok = await ask({
      title: "Отвязать группу от опроса?",
      text: `Группа «${E(g.name || g.id)}» перестанет быть наградой этого опроса. Свободные коды (<b>${g.free || 0}</b>) будут убраны из пула — респонденты их больше не получат. Уже выданные коды останутся рабочими, сама группа и её коды остаются в «Промокодах».`,
      ok: "Отвязать", danger: true,
    });
    if (!ok) return;
    const w = SV.rw; w.busy = true; w.err = ""; refreshReward();
    try {
      const r = await api("/api/admin/survey-reward", { id: SV.cur.id, mode: "detach", groupId: gid });
      w.note = ""; toast("Группа отвязана. Убрано из пула кодов: " + (r.removed || 0));
      await rwReload();
    } catch (e) { w.err = e.message; toast(e.message, 1) }
    w.busy = false; refreshReward();
  }

  function bindReward() {
    const r = $("#svRw"); if (!r) return;
    const w = SV.rw;
    r.addEventListener("input", (e) => {
      const el = e.target.closest("[data-rk]"); if (!el || el.type === "radio" || el.tagName === "SELECT") return;
      w[el.dataset.rk] = el.value; rwSync(); touch();
    });
    r.addEventListener("change", (e) => {
      const el = e.target.closest("[data-rk]"); if (!el) return;
      const k = el.dataset.rk;
      if (el.type === "radio" && !el.checked) return;
      w[k] = el.value; w.err = ""; rwSync();
      if (k === "mode") { refreshReward(); if (w.mode === "existing" && w.groups == null && !w.gLoading) loadGroups() }
      touch();
    });
    r.addEventListener("click", (e) => {
      const b = e.target.closest("[data-rw]"); if (!b) return;
      const a = b.dataset.rw;
      if (a === "open") { w.open = true; w.err = ""; refreshReward(); const f = $("#svRw .sv-rwf"); if (f) f.scrollIntoView({ block: "nearest", behavior: "smooth" }) }
      else if (a === "cancel") { w.open = false; w.err = ""; refreshReward() }
      else if (a === "go") rwGo().catch((x) => toast(x.message, 1));
      else if (a === "reload") loadGroups();
      else if (a === "detach") rwDetach(b.dataset.g).catch((x) => toast(x.message, 1));
      else if (a === "copy") copy(w.codes.codes.join("\n"), "Скопировано кодов: " + w.codes.codes.length);
      else if (a === "hide") { w.codes = null; refreshReward() }
    });
    r.addEventListener("toggle", (e) => { if (e.target.id === "svPaste") SV.pasteOpen = e.target.open }, true);
  }

  /* ---------- конструктор вопросов ---------- */
  function qsHTML() {
    const c = SV.cur;
    if (!c.questions.length) return `<div class="empty sv-empty"><b>Вопросов пока нет</b>Добавьте первый вопрос кнопкой ниже.</div>`;
    return c.questions.map((q, i) => qHTML(q, i)).join("");
  }
  function qHTML(q, i) {
    const c = SV.cur, lock = SV.nresp > 0 && q._old, open = SV.open.has(q.id), last = i === c.questions.length - 1, L = c.questions;
    // при наличии ответов старые вопросы не переставляются; новые двигаются только среди новых
    const noUp = i === 0 || (SV.nresp > 0 && (q._old || L[i - 1]._old)), noDown = last || (SV.nresp > 0 && (q._old || L[i + 1]._old));
    const head = `<div class="sv-qh"><button type="button" class="sv-qt" data-qa="tog" aria-expanded="${open}"><b class="sv-qn">${i + 1}</b><span class="sv-qtx">${E(q.text || "Новый вопрос")}</span><em class="sv-tag">${E(TYPE_SHORT[q.type] || q.type)}</em>${q.required ? '<em class="sv-tag req">обяз.</em>' : ""}</button>
      <span class="sv-qb"><button type="button" class="sv-ib" data-qa="up" title="Вверх" aria-label="Переместить вверх" ${noUp ? "disabled" : ""}>↑</button><button type="button" class="sv-ib" data-qa="down" title="Вниз" aria-label="Переместить вниз" ${noDown ? "disabled" : ""}>↓</button><button type="button" class="sv-ib" data-qa="dup" title="Дублировать" aria-label="Дублировать вопрос">⧉</button><button type="button" class="sv-ib dn" data-qa="del" title="${lock ? "Нельзя удалить: есть ответы" : "Удалить"}" aria-label="Удалить вопрос" ${lock ? "disabled" : ""}>✕</button></span></div>`;
    return `<div class="sv-q ${open ? "open" : ""}" data-i="${i}" data-id="${E(q.id)}">${head}${open ? qBody(q, i, lock) : ""}</div>`;
  }
  const qin = (k, v, o = {}) => `<input class="sv-in" data-qk="${k}" ${o.t ? `data-t="${o.t}"` : ""} type="${o.type || "text"}" value="${E(v)}" ${o.ph ? `placeholder="${E(o.ph)}"` : ""} ${o.min != null ? `min="${o.min}"` : ""} ${o.max != null ? `max="${o.max}"` : ""} ${o.dis ? "disabled" : ""} ${o.aria ? `aria-label="${E(o.aria)}"` : ""}>`;

  function qBody(q, i, lock) {
    const dis = lock ? "disabled" : "";
    let spec = "";
    if (q.type === "single" || q.type === "multi") {
      spec = fld("Варианты ответа — по одному в строке", `<textarea class="sv-in" data-qk="options" data-t="lines" rows="${Math.min(10, Math.max(4, q.options.length + 1))}" ${dis} placeholder="Вариант 1&#10;Вариант 2&#10;Другое">${E(optsOf(q).join("\n"))}</textarea>`, "Последний вариант может быть «Другое» — для сервера это обычный текст.");
    } else if (q.type === "scale" || q.type === "matrix") {
      spec = `<div class="sv-g4">${fld("От", `<select class="sv-in" data-qk="min" data-t="n" ${dis} aria-label="Начало шкалы"><option value="1" ${+q.min === 1 ? "selected" : ""}>1</option><option value="0" ${+q.min === 0 ? "selected" : ""}>0</option></select>`)}${fld("До (от 2 до 10)", qin("max", q.max, { type: "number", t: "n", min: 2, max: 10, dis: lock, aria: "Конец шкалы" }))}${fld("Подпись слева", qin("minLabel", q.minLabel, { ph: "совсем не…" }))}${fld("Подпись справа", qin("maxLabel", q.maxLabel, { ph: "очень…" }))}</div>`;
      if (q.type === "matrix") spec += fld("Строки (критерии) — по одной в строке", `<textarea class="sv-in" data-qk="rows" data-t="lines" rows="${Math.min(10, Math.max(4, q.rows.length + 1))}" ${dis} placeholder="Критерий 1&#10;Критерий 2">${E(rowsOf(q).join("\n"))}</textarea>`, "Каждую строку респондент оценивает по шкале выше.");
    } else if (q.type === "number") {
      spec = `<div class="sv-g3">${fld("Минимум", qin("min", q.min, { type: "number", t: "n", dis: lock }))}${fld("Максимум", qin("max", q.max, { type: "number", t: "n", dis: lock }))}${fld("Подпись единиц", qin("unit", q.unit, { ph: "мин, ₽, ч…" }))}</div>`;
    } else {
      spec = fld("Максимальная длина ответа", qin("maxLen", q.maxLen || (q.type === "text" ? 300 : 2000), { type: "number", t: "n", min: 10, max: 5000 }), q.type === "text" ? "По умолчанию 300 символов." : "По умолчанию 2000 символов.");
    }
    return `<div class="sv-qbody">
      ${lock ? `<div class="sv-note">Есть ответы: тип и структура этого вопроса зафиксированы.</div>` : ""}
      ${fld("Заголовок раздела перед вопросом (необязательно)", qin("section", q.section, { ph: "Блок А. О вас" }))}
      ${fld("Текст вопроса", `<textarea class="sv-in" data-qk="text" rows="2" placeholder="Сформулируйте вопрос">${E(q.text)}</textarea>`)}
      ${fld("Подсказка (необязательно)", qin("hint", q.hint, { ph: "Мелким шрифтом под вопросом" }))}
      <div class="sv-g2">${fld("Тип вопроса", `<select class="sv-in" data-qk="type" ${dis}>${Object.entries(TYPES).map(([k, n]) => `<option value="${k}" ${q.type === k ? "selected" : ""}>${n}</option>`).join("")}</select>`)}
        <div class="sv-fld"><label>&nbsp;</label><label class="sv-chk"><input type="checkbox" data-qk="required" ${q.required ? "checked" : ""}> <span>Обязательный вопрос</span></label></div></div>
      ${spec}
      ${showIfHTML(q, i)}</div>`;
  }
  function showIfHTML(q, i) {
    const prev = SV.cur.questions.slice(0, i).map((p, k) => [p, k]).filter(([p]) => p.type === "single" || p.type === "multi");
    const ref = q.showIf && SV.cur.questions.slice(0, i).find((p) => p.id === q.showIf.q);
    const sel = `<select class="sv-in" data-qk="showq" aria-label="Условие показа"><option value="">Показывать всегда</option>${prev.map(([p, k]) => `<option value="${E(p.id)}" ${q.showIf && q.showIf.q === p.id ? "selected" : ""}>${k + 1}. ${E((p.text || "Новый вопрос").slice(0, 70))}</option>`).join("")}</select>`;
    const vals = ref ? `<div class="sv-sif">${optsOf(ref).length ? optsOf(ref).map((o, k) => `<label class="sv-chk"><input type="checkbox" data-qk="showin" value="${E(o)}" ${q.showIf.in.includes(o) ? "checked" : ""}> <span>${E(o)}</span></label>`).join("") : `<span class="mut">У выбранного вопроса нет вариантов.</span>`}</div>` : "";
    return fld("Условие показа", sel + vals, prev.length ? (ref ? "Вопрос виден, только если выбран один из отмеченных ответов." : "Можно показывать вопрос только после определённого ответа на вопрос выше.") : "Условия доступны, когда выше есть вопросы с вариантами ответа.", "sv-showif");
  }

  const nextId = () => { let m = 0; SV.cur.questions.forEach((q) => { const r = /^q(\d+)$/.exec(q.id); if (r) m = Math.max(m, +r[1]) }); return "q" + (m + 1) };
  function fixShowIf() {
    const L = SV.cur.questions;
    L.forEach((q, i) => {
      if (!q.showIf) return;
      const ref = L.slice(0, i).find((p) => p.id === q.showIf.q);
      if (!ref || (ref.type !== "single" && ref.type !== "multi")) { q.showIf = null; return }
      const o = optsOf(ref); q.showIf.in = q.showIf.in.filter((x) => o.includes(x));
    });
  }
  function renderQs(focusId) {
    fixShowIf();
    $("#svQs").innerHTML = qsHTML();
    updCount(); touch();
    if (focusId) { const el = $(`.sv-q[data-id="${focusId}"]`); if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" }) }
  }
  function rerenderQ(i) {
    fixShowIf();
    const q = SV.cur.questions[i], el = $(`.sv-q[data-i="${i}"]`); if (!el) return;
    const t = document.createElement("div"); t.innerHTML = qHTML(q, i); el.replaceWith(t.firstChild);
  }
  const updCount = () => { const n = SV.cur.questions.length; const e = $("#svQCnt"); if (e) e.textContent = n + " " + plural(n, "вопрос", "вопроса", "вопросов") };

  /* ---------- привязка событий редактора ---------- */
  function readVal(el) {
    if (el.type === "checkbox") return el.checked;
    const t = el.dataset.t;
    if (t === "n") return el.value === "" ? "" : Number(el.value);
    if (t === "dt") return el.value ? new Date(el.value).getTime() : 0;
    return el.value;
  }
  function touch() { const f = $("#svDirty"); if (f) f.hidden = !dirty() }

  function bindEditor() {
    const r = $("#svEd"), c = SV.cur;
    $("#svBack").onclick = () => goList().catch((e) => toast(e.message, 1));
    const tr = $("#svToRes"); if (tr) tr.onclick = async () => { if (dirty() && !(await ask({ title: "Перейти к результатам?", text: "Несохранённые изменения останутся в редакторе, но не сохранятся.", ok: "Перейти" }))) return; openResults(c.id).catch((e) => toast(e.message, 1)) };
    const cp = $("#svCp"); if (cp) cp.onclick = () => copy(url(c.id), "Ссылка скопирована");
    updCount();

    // общие поля опроса
    const onField = (e) => {
      const el = e.target.closest("[data-k]"); if (!el) return;
      if (el.type === "radio" && !el.checked) return;
      if (el.dataset.k === "closesAt" && e.type === "input") return;
      const k = el.dataset.k; c[k] = readVal(el);
      if (k === "promoEnabled" && c.id) { refreshReward(); return }
      if (k === "privacy") $$(".sv-rad", r).forEach((x) => x.classList.toggle("on", $("input", x).checked));
      syncEditor(); touch();
    };
    r.addEventListener("input", onField); r.addEventListener("change", onField);
    $("#svClrDate").onclick = () => { c.closesAt = 0; $('[data-k="closesAt"]', r).value = ""; touch() };
    const sw = $('[data-sw="ed"]', r);
    sw.onclick = async () => {
      const on = sw.getAttribute("aria-checked") !== "true";
      if (!c.id) { c.bannerOn = on; sw.setAttribute("aria-checked", String(on)); return }
      sw.disabled = true;
      try { await api("/api/admin/survey-banner", { id: c.id, on }); c.bannerOn = on; sw.setAttribute("aria-checked", String(on)); toast(on ? "Плашка включена" : "Плашка выключена") } catch (e) { toast(e.message, 1) }
      sw.disabled = false;
    };
    $("#svConsTpl").onclick = () => { c.consentText = SV.tpl && SV.tplKey === c.audience + "|" + c.answersRetentionDays ? SV.tpl : consentTpl(c); $('[data-k="consentText"]', r).value = c.consentText; touch(); toast("Шаблон вставлен — проверьте текст") };

    // вопросы
    $("#svAddQ").onclick = () => {
      const type = $("#svAddT").value, q = normQ({ id: nextId(), type });
      if (type === "single" || type === "multi") q.options = ["", ""];
      if (type === "matrix") q.rows = ["", ""];
      if (type === "text") q.maxLen = 300; if (type === "long") q.maxLen = 2000;
      c.questions.push(q); SV.open.add(q.id); renderQs(q.id);
      const ta = $(`.sv-q[data-id="${q.id}"] [data-qk="text"]`); if (ta) ta.focus();
    };
    $("#svExp").onclick = () => { c.questions.forEach((q) => SV.open.add(q.id)); renderQs() };
    $("#svCol").onclick = () => { SV.open.clear(); renderQs() };
    const qs = $("#svQs");
    qs.addEventListener("click", (e) => {
      const b = e.target.closest("[data-qa]"); if (!b) return;
      const card = b.closest(".sv-q"), i = +card.dataset.i, L = c.questions, q = L[i], a = b.dataset.qa;
      if (a === "tog") { SV.open.has(q.id) ? SV.open.delete(q.id) : SV.open.add(q.id); rerenderQ(i); }
      else if (a === "up" && i > 0) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; renderQs(q.id) }
      else if (a === "down" && i < L.length - 1) { [L[i + 1], L[i]] = [L[i], L[i + 1]]; renderQs(q.id) }
      else if (a === "dup") { const n = normQ(JSON.parse(JSON.stringify(q))); n.id = nextId(); n._old = false; L.splice(SV.nresp > 0 ? L.length : i + 1, 0, n); SV.open.add(n.id); renderQs(n.id) }
      else if (a === "del") {
        const dep = L.slice(i + 1).filter((x) => x.showIf && x.showIf.q === q.id).length;
        L.splice(i, 1); SV.open.delete(q.id); renderQs();
        toast("Вопрос удалён" + (dep ? "; условия показа, зависевшие от него, сброшены" : "") + " — сохраните опрос, чтобы изменения вступили в силу");
      }
    });
    const onQ = (e) => {
      const el = e.target.closest("[data-qk]"); if (!el) return;
      const card = el.closest(".sv-q"), i = +card.dataset.i, q = c.questions[i], k = el.dataset.qk;
      if (k === "type") {
        q.type = el.value;
        if ((q.type === "single" || q.type === "multi") && !q.options.length) q.options = ["", ""];
        if (q.type === "matrix" && !q.rows.length) q.rows = ["", ""];
        if (q.type === "number" && (q.min === 1 && q.max === 5)) { q.min = 0; q.max = 1000 }
        if ((q.type === "scale" || q.type === "matrix") && (q.max > 10 || q.max < 2 || q.min > 1 || q.min < 0)) { q.min = 1; q.max = 5 }
        renderQs(q.id); return;
      }
      if (k === "showq") { q.showIf = el.value ? { q: el.value, in: [] } : null; rerenderQ(i); touch(); return }
      if (k === "showin") { q.showIf.in = $$('[data-qk="showin"]', card).filter((x) => x.checked).map((x) => x.value); touch(); return }
      if (el.dataset.t === "lines") q[k === "rows" ? "rows" : "options"] = el.value.split("\n");
      else q[k] = readVal(el);
      if (k === "text") {
        $(".sv-qtx", card).textContent = q.text || "Новый вопрос";
        $$(`select[data-qk="showq"] option[value="${q.id}"]`, qs).forEach((o) => { o.textContent = (c.questions.indexOf(q) + 1) + ". " + (q.text || "Новый вопрос").slice(0, 70) });
      }
      if (k === "required") { const t = $(".sv-qt", card); const m = $(".sv-tag.req", t); if (q.required && !m) t.insertAdjacentHTML("beforeend", '<em class="sv-tag req">обяз.</em>'); else if (!q.required && m) m.remove() }
      touch();
    };
    qs.addEventListener("input", (e) => { if (e.target.dataset.qk !== "type" && e.target.dataset.qk !== "showq" && e.target.dataset.qk !== "showin") onQ(e) });
    qs.addEventListener("change", (e) => { if (["type", "showq", "showin", "required"].includes(e.target.dataset.qk)) onQ(e) });

    $("#svSave").onclick = () => save().catch((e) => toast(e.message, 1));
    const st = $("#svSt"); if (st) st.onclick = () => changeStatus(st.dataset.s).catch((e) => toast(e.message, 1));
    bindReward();
    bindPromo();
  }

  function bindPromo() {
    const r = $("#svPromoBox"); if (!r) return;
    const imp = $("#svImp", r);
    if (imp) imp.onclick = async () => {
      const text = $("#svCodesTx", r).value.trim(); if (!text) { toast("Вставьте коды в поле", 1); return }
      imp.disabled = true;
      try {
        if (dirty()) await save(true);
        SV.importRes = await api("/api/admin/survey-codes", { id: SV.cur.id, text });
        toast("Коды добавлены: " + (SV.importRes.added || 0));
        await loadCodes();
      } catch (e) { toast(e.message, 1); imp.disabled = false }
    };
    $$("[data-cf]", r).forEach((b) => (b.onclick = () => { SV.codeF = b.dataset.cf; SV.codeMore = 100; refreshPromo() }));
    const more = $("#svCodeMore", r); if (more) more.onclick = () => { SV.codeMore += 200; refreshPromo() };
    $$("[data-cdel]", r).forEach((b) => (b.onclick = async () => {
      try { await api("/api/admin/survey-code-del", { id: SV.cur.id, code: b.dataset.cdel }); toast("Код убран из пула"); await loadCodes() } catch (e) { toast(e.message, 1) }
    }));
  }

  // видимость зависимых блоков и подпись плашки
  function syncEditor() {
    const c = SV.cur, r = $("#svEd"); if (!r) return;
    $("#svAcc").hidden = c.privacy !== "account"; $("#svAccWarn").hidden = c.privacy !== "account"; $("#svAnon").hidden = c.privacy !== "anon";
    const pi = $("#svPerIp"); if (pi) pi.hidden = !c.promoEnabled;
    const free = SV.codes ? SV.codes.free : null;
    $("#svBt").textContent = (c.promoEnabled && (free == null || free > 0) ? c.bannerText : c.bannerTextNopromo || c.bannerText) || "Текст плашки";
    touch();
  }

  function consentTpl(c) {
    const days = Number(c.answersRetentionDays) || 0;
    const store = days ? `Ответы хранятся ${days} ${plural(days, "день", "дня", "дней")} после закрытия опроса, затем удаляются.` : "Ответы хранятся до удаления опроса администратором или до отзыва моего согласия.";
    const kid = c.audience === "student" || c.audience === "all" ? " Мне исполнилось 14 лет, либо мои родители (законные представители) знают о моём участии в опросе и не возражают." : "";
    return `Я даю согласие оператору сервиса Scorly (myscorly.ru) на обработку моих персональных данных — адреса электронной почты аккаунта и ответов на вопросы этого опроса — в целях изучения мнения пользователей и улучшения сервиса. ${store} Согласие можно отозвать в любой момент, написав в поддержку; подробности — в Политике конфиденциальности (/legal/privacy.html).${kid}`;
  }

  /* ---------- сохранение / статус ---------- */
  function validate() {
    const c = SV.cur, L = c.questions, bad = [];
    if (!c.title.trim()) bad.push(["#svS1", "Укажите название опроса"]);
    if (c.privacy === "account" && !c.consentText.trim()) bad.push(["#svS2", "Для режима с аккаунтом нужен текст согласия"]);
    if (!c.id) { const e = rwValidate(); if (e) bad.push(["#svS5", e]) }
    if (L.length > 60) bad.push(["#svS6", "Не больше 60 вопросов"]);
    L.forEach((q, i) => {
      const at = `.sv-q[data-i="${i}"]`, n = "Вопрос " + (i + 1) + ": ";
      if (!q.text.trim()) bad.push([at, n + "нет текста"]);
      else if ((q.type === "single" || q.type === "multi") && optsOf(q).length < 2) bad.push([at, n + "нужно хотя бы два варианта ответа"]);
      else if ((q.type === "single" || q.type === "multi") && (optsOf(q).length > 30 || new Set(optsOf(q)).size !== optsOf(q).length)) bad.push([at, n + "не больше 30 вариантов, и они не должны повторяться"]);
      else if (q.type === "matrix" && !rowsOf(q).length) bad.push([at, n + "добавьте строки матрицы"]);
      else if ((q.type === "scale" || q.type === "matrix") && !(+q.max > +q.min && +q.max <= 10)) bad.push([at, n + "шкала: «до» должно быть больше «от» и не больше 10"]);
      else if (q.type === "matrix" && rowsOf(q).length > 20) bad.push([at, n + "не больше 20 строк матрицы"]);
      else if (q.type === "number" && !(+q.max >= +q.min)) bad.push([at, n + "максимум меньше минимума"]);
      else if (q.showIf && !q.showIf.in.length) bad.push([at, n + "в условии показа отметьте хотя бы один ответ"]);
    });
    return bad;
  }
  async function save(quiet) {
    const c = SV.cur;
    fixShowIf();
    const bad = validate();
    if (bad.length) {
      const [sel, msg] = bad[0];
      const m = /^\.sv-q\[data-i="(\d+)"\]/.exec(sel); if (m) { SV.open.add(c.questions[+m[1]].id); rerenderQ(+m[1]) }
      const el = $(sel); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
      toast(msg, 1); throw new Error(msg);
    }
    const btn = $("#svSave"); if (btn) btn.disabled = true;
    try {
      const wasNew = !c.id;
      if (wasNew) rwSync();
      const body = payload(c); if (c.id) body.id = c.id;
      const r = await api("/api/admin/survey-save", body);
      const id = r.id || c.id;
      // v153: новый опрос — награду (создать группу / привязать) делаем сразу после первого сохранения
      let rwMsg = "", rwErr = "";
      if (wasNew && SV.rw && SV.rw.mode !== "none") {
        try { rwMsg = await rwApply(id) } catch (e) { rwErr = e.message; SV.rw.err = "Опрос сохранён, но награду назначить не удалось: " + e.message; SV.rw.open = true }
      } else if (wasNew && SV.rw) SV.rw.mode = "create";
      const y = window.scrollY;
      const j = await api("/api/admin/survey?id=" + encodeURIComponent(id));
      const n = norm(j); SV.nresp = Number(pick(j.stats || {}, "total", "responses") ?? pick(j, "responses", "responseCount") ?? 0) || 0;
      n.questions.forEach((q) => { q._old = SV.nresp > 0 });
      SV.cur = n; keepSrv(j); SV.snap = sig();
      if (wasNew) SV.codes = null;
      if (rwErr) toast("Опрос сохранён, но награду назначить не удалось: " + rwErr, 1);
      else if (rwMsg) toast("Сохранено. " + rwMsg);
      else if (!quiet) toast("Сохранено");
      showEditor(); window.scrollTo(0, y);
      if (SV.cur.id) loadCodes().catch(() => {});
    } finally { const b = $("#svSave"); if (b) b.disabled = false }
  }
  async function changeStatus(status) {
    const c = SV.cur;
    if (status === "open" && !c.questions.length) { toast("Сначала добавьте хотя бы один вопрос", 1); return }
    if (status === "open") {
      if (!SV.codes) await loadCodes().catch(() => {});
      const cd = SV.codes || { total: 0, free: 0 };
      if (!(await confirmNoReward(cd.total, cd.free, !c.promoEnabled))) return;
    }
    if (dirty()) await save(true);
    await setStatus(SV.cur.id, status);
    SV.cur.status = status;
    toast(status === "open" ? "Опрос открыт" : "Опрос закрыт");
    showEditor();
  }

  /* =====================================================================
     РЕЗУЛЬТАТЫ
     ===================================================================== */
  async function openResults(id) {
    if (!SV.cur || SV.cur.id !== id || SV.mode !== "results") {
      const j = await api("/api/admin/survey?id=" + encodeURIComponent(id));
      SV.cur = norm(j); SV.nresp = Number(pick(j.stats || {}, "total", "responses") ?? 0) || 0;
    }
    SV.off = 0; SV.mode = "results";
    return showResults();
  }
  async function showResults() {
    SV.mode = "results";
    const c = SV.cur, id = c.id;
    const [st, rs] = await Promise.all([api("/api/admin/survey-stats?id=" + encodeURIComponent(id)), api(`/api/admin/survey-results?id=${encodeURIComponent(id)}&limit=${PAGE}&offset=${SV.off}`)]);
    if (TAB !== "surveys") return;
    SV.res = { st, rs };
    root().innerHTML = `<div class="sv" id="svRes">
      <div class="sv-top"><button type="button" class="b sm gh" id="rBack">← Все опросы</button><div class="sv-topr"><button type="button" class="b sm gh" id="rEdit">Редактор</button>
        <a class="b sm sc" href="/api/admin/survey-export?id=${encodeURIComponent(id)}" download>Скачать CSV</a>
        <a class="b sm sc" href="/api/admin/survey-export?id=${encodeURIComponent(id)}&format=json" download>Скачать JSON</a></div></div>
      <h2 class="sv-h2">Результаты: ${E(c.title)}</h2>
      <div class="sv-pills sv-pl2">${pill((STA[c.status] || [c.status])[0], (STA[c.status] || ["", ""])[1])}${pill(AUD[c.audience] || c.audience, "tu")}${pill(c.privacy === "account" ? "с аккаунтом" : "анонимно", c.privacy === "account" ? "bad" : "")}</div>
      ${summaryHTML(st)}
      <h3 class="sv-h3">Ответы по вопросам</h3>
      ${st.total ? (st.questions || []).map((q, i) => qStatHTML(q, i)).join("") : `<div class="empty"><b>Ответов пока нет</b>Когда респонденты начнут отвечать, здесь появится статистика.</div>`}
      <h3 class="sv-h3">Все ответы <span class="mut sv-cnt">${rs.total || 0}</span></h3>
      ${respListHTML(rs)}
    </div>`;
    bindResults(st, rs);
  }

  function pluralBar(n, tot) { return tot ? Math.round((n / tot) * 100) : 0 }

  function summaryHTML(st) {
    const bt = st.byRole || {}, pr = st.promo || {}, tot = st.total || 0;
    const roleBits = [["tutor", "репетиторы"], ["student", "ученики"], ["guest", "гости"]].filter(([k]) => bt[k]);
    return `<div class="sv-kp"><div class="hot"><span>Ответов</span><b>${tot}</b></div>
      ${roleBits.map(([k, n]) => `<div><span>${n}</span><b>${bt[k]}</b></div>`).join("")}
      ${pr.total ? `<div><span>Промокодов осталось</span><b>${pr.free} <small>из ${pr.total}</small></b></div><div><span>Выдано / активировано</span><b>${pr.issued} / ${pr.activated}</b></div>` : ""}</div>
      ${tot && pr.issued ? `<p class="mut sv-sub2">Из выданных промокодов активировано ${pr.activated} (${pluralBar(pr.activated, pr.issued)}%).</p>` : ""}
      <div class="sv-chartbox"><h3 class="sv-h3">Ответы по дням</h3>${chartHTML(st.byDay || [])}</div>`;
  }

  function chartHTML(byDay) {
    if (!byDay.length) return `<p class="mut sv-sub2">Пока нет данных.</p>`;
    const map = new Map(byDay.map((x) => [x.d, x.n]));
    const last = byDay[byDay.length - 1].d;
    const end = new Date(last + "T00:00:00Z"); let start = new Date(byDay[0].d + "T00:00:00Z");
    if ((end - start) / 864e5 > 59) start = new Date(end.getTime() - 59 * 864e5);
    const days = []; for (let t = start.getTime(); t <= end.getTime(); t += 864e5) { const x = new Date(t), k = x.getUTCFullYear() + "-" + pad(x.getUTCMonth() + 1) + "-" + pad(x.getUTCDate()); days.push([k, map.get(k) || 0]) }
    const W = Math.max(260, Math.min(720, (root() ? root().clientWidth : 640) - 56)), H = 150, P = 26, n = days.length, bw = (W - P) / n, mx = Math.max(1, ...days.map((x) => x[1]));
    const step = mx <= 4 ? 1 : Math.ceil(mx / 4), top = Math.ceil(mx / step) * step, y = (v) => H - 18 - (v / top) * (H - 30);
    let g = "";
    for (let v = 0; v <= top; v += step) g += `<line class="gl" x1="${P}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${P - 5}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    const every = Math.ceil(n / Math.max(2, Math.floor(W / 64)));
    const bars = days.map(([k, v], i) => `<rect x="${(P + i * bw + bw * 0.14).toFixed(1)}" y="${y(v).toFixed(1)}" width="${Math.max(1, bw * 0.72).toFixed(1)}" height="${Math.max(0, H - 18 - y(v)).toFixed(1)}" rx="2"><title>${dayRu(k)}: ${v}</title></rect>${i % every === 0 ? `<text x="${(P + i * bw + bw / 2).toFixed(1)}" y="${H - 3}" text-anchor="middle">${k.slice(8, 10)}.${k.slice(5, 7)}</text>` : ""}`).join("");
    return `<svg class="sv-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ответов по дням">${g}${bars}</svg>`;
  }

  function barRows(dist, tot, o = {}) {
    const mx = Math.max(1, ...dist.map((x) => x.n));
    return `<div class="sv-bars">${dist.map((x) => `<div class="sv-br"><div class="sv-brl"><span>${E(x.label)}</span><b>${x.n} <small>${pluralBar(x.n, tot)}%</small></b></div><div class="sv-bt2"><i style="width:${(x.n / mx) * 100}%"></i></div></div>`).join("")}</div>`;
  }
  function chips(items) { return `<div class="sv-chips">${items.filter(([, v]) => v != null && v !== "").map(([k, v]) => `<span>${k}: <b>${num(v)}</b></span>`).join("")}</div>` }

  function qStatHTML(q, i) {
    const t = TYPES[q.type] || q.type; let body = "";
    const dq = (SV.cur.questions.find((x) => x.id === q.id)) || {};
    if (q.type === "single" || q.type === "multi") body = barRows(q.dist || [], q.answered);
    else if (q.type === "scale") {
      const d2 = (q.dist || []).map((x, k, a) => ({ label: x.label + (k === 0 && dq.minLabel ? " — " + dq.minLabel : k === a.length - 1 && dq.maxLabel ? " — " + dq.maxLabel : ""), n: x.n }));
      body = chips([["n", q.n], ["Среднее", q.avg], ["Медиана", q.median], ["p95", q.p95], ["Мин", q.min], ["Макс", q.max]]) + barRows(d2, q.answered);
    } else if (q.type === "number") body = chips([["n", q.n], ["Среднее", q.avg], ["Медиана", q.median], ["p95", q.p95], ["Мин", q.min], ["Макс", q.max]]);
    else if (q.type === "matrix") {
      const hi = Number(dq.max) || 5, lo = Number(dq.min) || 1;
      body = `<div class="sv-mx">${(q.rows || []).map((r) => {
        const tot = (r.dist || []).reduce((a, b) => a + b, 0), w = r.avg != null ? Math.max(0, Math.min(100, ((r.avg - lo) / Math.max(1, hi - lo)) * 100)) : 0;
        return `<div class="sv-mxr"><div class="sv-brl"><span>${E(r.label)}</span><b>${num(r.avg)} <small>n=${r.n}</small></b></div><div class="sv-bt2"><i style="width:${w}%"></i></div>${tot ? `<div class="sv-mxd" aria-label="Распределение оценок">${(r.dist || []).map((n, k) => `<span title="Оценка ${lo + k}: ${n}"><em>${lo + k}</em>${n}</span>`).join("")}</div>` : ""}</div>`;
      }).join("")}</div>`;
    } else {
      const T = q.texts || [];
      body = T.length ? `<ul class="sv-texts">${T.slice(0, 8).map((x) => `<li>${E(x)}</li>`).join("")}</ul>${T.length > 8 ? `<details class="sv-more"><summary>Показать все (${T.length})</summary><ul class="sv-texts">${T.slice(8).map((x) => `<li>${E(x)}</li>`).join("")}</ul></details>` : ""}` : `<p class="mut">Текстовых ответов нет.</p>`;
    }
    return `<div class="sv-qs"><div class="sv-qsh"><b class="sv-qn">${i + 1}</b><div><div class="sv-qst">${E(q.text)}</div><div class="sv-qss mut">${E(t)} · ответили: ${q.answered || 0}</div></div></div>${body}</div>`;
  }

  function ansText(q, v) {
    if (v == null) return "";
    if (q.type === "matrix" && typeof v === "object") return rowsOf(q).map((r, k) => (v[k] != null ? `${E(r)}: <b>${E(v[k])}</b>` : "")).filter(Boolean).join("<br>");
    if (Array.isArray(v)) return v.map(E).join(", ");
    return E(v);
  }
  function respListHTML(rs) {
    const L = rs.rows || [], Q = SV.cur.questions, tot = rs.total || 0;
    if (!L.length) return `<p class="mut sv-sub2">Ответов пока нет.</p>`;
    const from = SV.off + 1, to = SV.off + L.length;
    return `<div class="sv-resp">${L.map((r) => `<article class="sv-ra"><div class="sv-rah"><span>${dayRu(r.day)}</span>${r.role ? pill(ROLE_RU[r.role] || r.role, "tu") : ""}${r.email ? `<span class="sv-em">${E(r.email)}</span>` : ""}</div>
      <dl>${Q.map((q) => { const v = (r.answers || {})[q.id]; const t = ansText(q, v); return t === "" ? "" : `<dt>${E(q.text)}</dt><dd>${t}</dd>` }).join("")}</dl></article>`).join("")}</div>
      <div class="sv-pg"><button type="button" class="b sm gh" id="rPrev" ${SV.off ? "" : "disabled"}>← Назад</button><span class="mut">${from}–${to} из ${tot}</span><button type="button" class="b sm gh" id="rNext" ${to >= tot ? "disabled" : ""}>Дальше →</button></div>`;
  }
  function bindResults() {
    $("#rBack").onclick = () => { SV.mode = "list"; SV.cur = null; showList().catch((e) => toast(e.message, 1)) };
    $("#rEdit").onclick = () => openEditor(SV.cur.id).catch((e) => toast(e.message, 1));
    const go = (d2) => { SV.off = Math.max(0, SV.off + d2 * PAGE); showResults().then(() => { const h = $(".sv-h3 .sv-cnt"); if (h) h.scrollIntoView({ block: "start" }) }).catch((e) => toast(e.message, 1)) };
    const p = $("#rPrev"), n = $("#rNext"); if (p) p.onclick = () => go(-1); if (n) n.onclick = () => go(1);
  }
})();
