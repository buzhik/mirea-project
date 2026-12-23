/* Вкладка «Банк заданий»: полный список заданий каждого номера ЕГЭ (профиль, v102: и база) и ОГЭ (то, из чего берёт генератор).
   Номер → типы заданий, поиск, ответы и решения, подборка → вариант в генераторе (печать, выдача ученику). */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => Number(n).toLocaleString("ru-RU");
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem("bk_" + k) || "null"); localStorage.setItem("bk_" + k, JSON.stringify(v)); } catch (e) { return null; } };
  const saved = LS("pos") || {};
  const BK = window.BK = { exam: typeof EXAMS !== "undefined" && EXAMS[saved.exam] ? saved.exam : "ege", n: 0, // v74: открытый номер не запоминается — после ухода из банка снова все номера ty: "", q: "", page: 1, per: 20, open: !!saved.open, showTypes: false,
    meta: null, full: false, freePages: 2, types: {}, list: null, loading: false, err: "", sel: new Map((LS("sel") || []).map((x) => [x.id, x])) };
  const keep = () => { LS("pos", { exam: BK.exam, open: BK.open }); LS("sel", [...BK.sel.values()]); };
  const spec = (e) => (typeof GXS !== "undefined" ? GXS[e].spec : []);
  const title = (e, n) => { const s = spec(e).find((x) => x[0] == n); if (!s) return ""; let t = s[1].replace(/\s*\(развёрнутое\)/, ""); if (t.length > 60) t = t.split(":")[0]; return t; };
  const part = (e, n) => { const s = spec(e).find((x) => x[0] == n); return s ? s[2] : 1; };
  // v102: три экзамена — ЕГЭ профиль, ЕГЭ база, ОГЭ
  const XR = (e) => (typeof examShort === "function" ? examShort(e) : e === "oge" ? "ОГЭ" : e === "base" ? "ЕГЭ база" : "ЕГЭ");
  const RUS = () => typeof rusOn === "function" && rusOn(); // v120: русский язык
  const SOL = () => (RUS() ? "Пояснение" : "Решение");
  const ex = () => XR(BK.exam);
  // перерисовка не должна сбивать набор в поле поиска: запоминаем фокус и курсор, после render() возвращаем
  const rerender = () => {
    if (typeof tab === "undefined" || tab !== "bank" || typeof render !== "function") return;
    const ae = document.activeElement, was = ae && ae.matches && ae.matches(".bk-tools input[type=search]") ? { v: ae.value, s: ae.selectionStart, e: ae.selectionEnd } : null;
    render();
    if (was) { const inp = document.querySelector(".bk-tools input[type=search]"); if (inp) { inp.value = was.v; inp.focus({ preventScroll: true }); try { inp.setSelectionRange(was.s, was.e); } catch (e) {} } }
  };

  async function get(url) {
    const r = await fetch(url, { credentials: "same-origin" });
    if (r.status === 401) { location.replace("/login.html?next=" + encodeURIComponent("/#/bank")); throw new Error("Войдите"); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Ошибка " + r.status); return j;
  }
  async function loadMeta() {
    if (BK.meta || BK.loading) return; BK.loading = true;
    try { const j = await get("/api/bank/meta"); BK.meta = j.meta; BK.full = j.full; BK.freePages = j.freePages; BK.err = ""; } catch (e) { BK.err = e.message; }
    BK.loading = false; if (BK.n) loadList(); rerender();
  }
  let seq = 0;
  async function loadList() {
    const my = ++seq, e = BK.exam, n = BK.n; BK.list = null; BK.fetching = true; rerender();
    const qs = new URLSearchParams({ exam: e, n, page: BK.page, per: BK.per, ty: BK.ty, q: BK.q, my: BK.my || "" }); // v150: my — фильтр по прогрессу (bank150.js)
    try {
      const [L, T] = await Promise.all([get("/api/bank/list?" + qs), BK.types[e + n] ? null : get(`/api/bank/types?exam=${e}&n=${n}`)]);
      if (my !== seq) return; if (T) BK.types[e + n] = T.types; BK.list = L; BK.full = L.full; BK.err = "";
    } catch (er) { if (my === seq) { BK.err = er.message; BK.list = { items: [], total: 0, pages: 1, page: 1 }; } }
    if (my === seq) BK.fetching = false; rerender();
  }

  // ---------- действия ----------
  window.bkExam = (e) => { if (BK.exam === e) return; BK.exam = e; BK.n = 0; BK.ty = ""; BK.q = ""; BK.typing = null; BK.page = 1; keep(); rerender(); };
  window.bkOpen = (n) => { BK.n = n; BK.ty = ""; BK.q = ""; BK.typing = null; BK.page = 1; BK.showTypes = false; keep(); loadList(); scrollTo(0, 0); };
  window.bkBack = () => { BK.n = 0; keep(); rerender(); scrollTo(0, 0); };
  window.bkTy = (ty) => { BK.ty = String(ty); BK.page = 1; BK.showTypes = false; loadList(); };
  window.bkPage = (p) => { BK.page = p; loadList(); const el = document.getElementById("bkTop"); if (el) el.scrollIntoView({ block: "start" }); };
  window.bkPer = (p) => { BK.per = +p; BK.page = 1; loadList(); };
  window.bkAns = () => { BK.open = !BK.open; keep(); document.querySelectorAll(".bk-list details.gxd").forEach((d) => (d.open = BK.open)); const b = document.getElementById("bkAnsBtn"); if (b) b.classList.toggle("on", BK.open); };
  window.bkTypes = () => { BK.showTypes = !BK.showTypes; rerender(); };
  let tm; window.bkSearch = (v, now) => { BK.typing = v; clearTimeout(tm); tm = setTimeout(() => { BK.typing = null; if (BK.q === v.trim()) return; BK.q = v.trim(); BK.page = 1; loadList(); }, now ? 0 : 450); };
  window.bkPick = (id) => {
    const it = (BK.list && BK.list.items.find((x) => x.id === id)); if (!it) return;
    if (BK.sel.has(id)) BK.sel.delete(id);
    else { const other = [...BK.sel.values()].find((x) => x.exam !== BK.exam); if (other) { typeof flash === "function" && flash(`В подборке задания ${XR(other.exam)} — сначала соберите или очистите её`); rerender(); return; }
      BK.sel.set(id, { ...it, exam: BK.exam }); }
    keep(); rerender();
  };
  window.bkNoQ = () => { BK.q = ""; BK.typing = null; BK.page = 1; loadList(); };
  window.bkClear = () => { BK.sel.clear(); keep(); rerender(); };
  window.bkMake = async () => {
    const L = [...BK.sel.values()]; if (!L.length) return; const e = L[0].exam;
    L.sort((a, b) => a.n - b.n || a.id.localeCompare(b.id));
    const tasks = []; for (const x of L) {
      if (x.block) x.block.tasks.forEach((q) => tasks.push({ n: q.n, text: q.text, answer: q.answer, solution: q.solution, fig: q.fig, grp: x.id, ctx: x.block.context, cfig: x.block.fig, check: "ok" }));
      else tasks.push({ n: x.n, text: x.text, answer: x.answer, solution: x.solution, fig: x.fig, check: "ok" }); }
    const nums = [...new Set(L.map((x) => x.n))];
    const meta = { id: uid(), exam: e, kind: "pr", date: ds(new Date()), n: null, nums, title: `${GXS[e].name}: подборка из банка (${tasks.length} ${pl(tasks.length, "задание", "задания", "заданий")})`, src: "bank" };
    try {
      if (!GX.list) GX.list = (await kvGet("var_list")) || [];
      GX.exam = e; GX.cur = { meta, tasks }; GX.show = 40; await gxSave(meta);
      BK.sel.clear(); keep(); typeof flash === "function" && flash("✅ Подборка сохранена в «Генераторе»");
      if (typeof navGo === "function") navGo("gen"); else { tab = "gen"; render(); }
    } catch (er) { typeof flash === "function" && flash("⚠️ " + (er.message || er)); }
  };
  window.bkPay = () => { if (typeof paywall === "function") paywall("bank"); };

  // ---------- вид ----------
  function pickHint() { const pf = window.HW && HW.pickFor; return pf ? `<div class="card bk-pickhint">📝 Выбираете задания для ДЗ: <b>${E(pf.name)}</b>. Отмечайте «В подборку» — внизу появится кнопка «Выдать как ДЗ». <button onclick="HW.pickFor=null;render()">Отмена</button></div>` : ""; }
  function hero() {
    const M = BK.meta && BK.meta[BK.exam]; const total = M ? Object.values(M).reduce((s, x) => s + x.tasks, 0) : 0;
    const all = BK.meta ? Object.values(BK.meta).flatMap((o) => Object.values(o)).reduce((s, x) => s + x.tasks, 0) : 0;
    const SE = typeof subjExams === "function" ? subjExams() : ["ege", "base", "oge"]; // v120: экзамены текущего предмета
    const allS = BK.meta ? SE.reduce((s, k) => s + Object.values(BK.meta[k] || {}).reduce((a, x) => a + x.tasks, 0), 0) : 0;
    const sub = RUS() ? (allS ? `${num(allS)} заданий ЕГЭ и ОГЭ по русскому языку с ответами и пояснениями — по номерам КИМ.` : "Задания по номерам ЕГЭ и ОГЭ по русскому языку с ответами и пояснениями. Банк наполняется — структура по номерам уже готова.") : all ? `${num(all)} заданий ЕГЭ (профиль и база) и ОГЭ с ответами и решениями — все, из которых генератор собирает варианты и тренировки.` : "Все задания по номерам ЕГЭ (профиль и база) и ОГЭ с ответами и решениями.";
    return `<div class="card bk-hero"><div class="bk-hero-t"><div><h2>Банк заданий${RUS() ? " · Русский язык" : ""}</h2><div class="mut">${sub}</div></div>
      <div class="seg bk-seg" role="tablist">${SE.map((k) => `<button role="tab" class="${BK.exam === k ? "on" : ""}" onclick="bkExam('${k}')">${E(typeof examName === "function" ? examName(k) : k)}</button>`).join("")}</div></div>
      ${M && !total && spec(BK.exam).length ? `<div class="bk-stats"><span><b>${spec(BK.exam).length}</b> номеров КИМ</span><span class="bk-free">Задания наполняются — ответы и пояснения появятся в ближайших обновлениях</span></div>` : M ? `<div class="bk-stats"><span><b>${num(total)}</b> ${pl(total, "задание", "задания", "заданий")} ${ex()}</span><span><b>${BK.exam === "oge" && Object.keys(M).length === 21 ? 25 : Object.keys(M).length}</b> ${pl(Object.keys(M).length, "номер", "номера", "номеров")}</span><span><b>${num(Object.values(M).reduce((s, x) => s + x.types, 0))}</b> типов заданий</span>${BK.full ? "" : `<span class="bk-free">Бесплатно: первые ${BK.freePages * 20} заданий каждого номера · <a href="#" onclick="bkPay();return false">весь банк — в Pro</a></span>`}</div>` : ""}</div>`;
  }
  function tiles() {
    const M = BK.meta[BK.exam] || {}, e = BK.exam; let ns = Object.keys(M).map(Number).sort((a, b) => a - b);
    // v120: номера без заданий (русский язык, пока банк наполняется) — плитка по спецификации с пометкой «скоро»
    const SP = spec(e).map((x) => x[0]); if (SP.length && ns.length < SP.length) ns = SP.slice();
    const tile = (n) => { const m = M[n]; const blk = e === "oge" && n === 1; const picked = [...BK.sel.values()].filter((x) => x.n === n && x.exam === e).length;
      if (!m) return `<button class="bk-tile${part(e, n) === 2 ? " p2" : ""} bk-soon" onclick="bkOpen(${n})"><span class="bk-no">№${n}</span><span class="bk-nm">${E(title(e, n))}</span><span class="bk-ct">задания скоро</span></button>`;
      return `<button class="bk-tile${part(e, n) === 2 ? " p2" : ""}" onclick="bkOpen(${n})"><span class="bk-no">${blk ? "1–5" : "№" + n}</span><span class="bk-nm">${E(blk ? "Практико-ориентированные задания (общий сюжет)" : title(e, n))}</span>
        <span class="bk-ct">${blk ? `${num(m.count)} сюжетов · ${num(m.tasks)} заданий` : `${num(m.count)} ${pl(m.count, "задание", "задания", "заданий")} · ${m.types} ${pl(m.types, "тип", "типа", "типов")}`}</span>${picked ? `<span class="bk-picked">${picked} в подборке</span>` : ""}${window.bkTileProg ? bkTileProg(e, n) : ""}</button>`; };
    if (!ns.length) return `<div class="card mut">Задания ${E(XR(e))} скоро появятся в банке.</div>`; // v102: каталог базы пока пуст
    const p1 = ns.filter((n) => part(e, n) === 1), p2 = ns.filter((n) => part(e, n) === 2);
    return `<h3 class="bk-h">${RUS() ? "Краткий ответ" : "Часть 1 · краткий ответ"}</h3><div class="bk-grid">${p1.map(tile).join("")}</div>${p2.length ? `<h3 class="bk-h">${RUS() ? "Развёрнутый ответ: " + (e === "roge" ? "изложение и сочинение" : "сочинение") : "Часть 2 · развёрнутый ответ"}</h3><div class="bk-grid">${p2.map(tile).join("")}</div>` : ""}`;
  }
  function card(t) {
    const on = BK.sel.has(t.id), op = BK.open ? " open" : "";
    const pick = `<button class="bk-rep" title="Сообщить об ошибке в задании" aria-label="Сообщить об ошибке в задании" onclick="feedback({task:'${t.id}'})">⚑</button><label class="bk-pick${on ? " on" : ""}"><input type="checkbox" ${on ? "checked" : ""} onchange="bkPick('${t.id}')"><span>${on ? "В подборке" : "В подборку"}</span></label>`;
    if (t.block) { const b = t.block;
      return `<div class="card gx gxb bk-card${on ? " on" : ""}"><div class="gxh"><span class="bk-id">${t.id}</span>${window.bkMyTag ? bkMyTag(t) : ""}<span class="mut">Задания 1–5${t.tyName ? " · " + E(t.tyName) : " · общий сюжет"}</span>${pick}</div><div class="gxt">${esc(b.context)}</div>${(b.fig || []).map(figSVG).join("")}
        ${b.tasks.map((q) => `<div class="gxq"><div class="gxh"><span class="gxn">${q.n}</span></div><div class="gxt">${esc(q.text)}</div>${figSVG(q.fig)}${typeof helpCard === "function" ? helpCard(t.id, q.n) : ""}<details class="gxd"${op}><summary>Ответ</summary><div class="gxa">${esc(q.answer)}</div></details>${q.solution ? `<details class="gxd"${op}><summary>${SOL()}</summary><div class="gxs">${esc(q.solution)}</div></details>` : ""}</div>`).join("")}</div>`; }
    return `<div class="card gx bk-card${on ? " on" : ""}"><div class="gxh"><span class="bk-id">${t.id}</span>${window.bkMyTag ? bkMyTag(t) : ""}${t.type ? `<button class="bk-ty" title="Показать все задания этого типа" onclick="bkTy(${(BK.types[BK.exam + BK.n] || []).find((x) => x.no === t.type)?.ty ?? 0})">Тип ${t.type}</button>` : ""}${typeof window.favStar === "function" ? favStar("task", "task:" + t.id, XR(BK.exam) + " №" + BK.n + " · " + t.id, t.id) : ""}${pick}</div>
      <div class="gxt">${esc(t.text)}</div>${figSVG(t.fig)}${typeof helpCard === "function" ? helpCard(t.id, 0) : ""}<details class="gxd"${op}><summary>Ответ</summary><div class="gxa">${esc(t.answer)}</div></details>${t.solution ? `<details class="gxd"${op}><summary>${SOL()}</summary><div class="gxs">${RUS() && typeof rsMd === "function" ? rsMd(t.solution) : esc(t.solution)}</div></details>` : ""}${window.bkThLink ? bkThLink(BK.exam, BK.n, "tc") : ""}</div>`;
  }
  function pager(L) {
    if (L.pages <= 1) return ""; const p = L.page, P = L.pages, lock = () => false;
    const set = new Set([1, P, p - 2, p - 1, p, p + 1, p + 2].filter((i) => i >= 1 && i <= P)); const arr = [...set].sort((a, b) => a - b);
    let out = "", prev = 0; for (const i of arr) { if (i - prev > 1) out += `<span class="bk-gap">…</span>`; out += `<button class="${i === p ? "on" : ""}${lock(i) ? " lk" : ""}" ${i === p ? 'aria-current="page"' : ""} onclick="bkPage(${i})">${i}${lock(i) ? " 🔒" : ""}</button>`; prev = i; }
    return `<div class="bk-pager" role="navigation" aria-label="Страницы"><button ${p <= 1 ? "disabled" : ""} onclick="bkPage(${p - 1})" aria-label="Назад">←</button>${out}<button ${p >= P ? "disabled" : ""} onclick="bkPage(${p + 1})" aria-label="Вперёд">→</button></div>`;
  }
  function numberView() {
    const e = BK.exam, n = BK.n, m = (BK.meta[e] || {})[n];
    if (!m) { if (!spec(e).some((x) => x[0] === n)) { BK.n = 0; return tiles(); } // v120: номер есть в КИМ, заданий пока нет
      return `<div class="card bk-num" id="bkTop"><div class="bk-nav"><button class="bk-back" onclick="bkBack()">← Все номера</button></div><div class="bk-tt"><span class="bk-no big">№${n}</span><div><h2>${ex()} · ${E(title(e, n))}</h2><div class="mut">часть ${part(e, n)} · заданий пока нет</div></div></div></div>
        <div class="card mut" style="text-align:center;padding:26px"><div style="font-size:28px">✒️</div><b style="display:block;margin:8px 0 4px;color:var(--tx)">Задания №${n} наполняются</b>Задания с ответами и пояснениями появятся здесь в ближайших обновлениях.${RUS() ? ` Правило и алгоритм к этому номеру — в справочнике.<div style="margin-top:12px"><button onclick="rsGoRef('${e}',${n})">Открыть в справочнике</button></div>` : ""}</div>`; }
    if (BK.run && window.bkRunView) return bkRunView(card); // v150: «Решать подряд»
    const ns = Object.keys(BK.meta[e]).map(Number).sort((a, b) => a - b), i = ns.indexOf(n), T = BK.types[e + n] || [], L = BK.list, blk = e === "oge" && n === 1;
    const head = `<div class="card bk-num" id="bkTop"><div class="bk-nav"><button class="bk-back" onclick="bkBack()">← Все номера</button><span class="bk-arr">${i > 0 ? `<button onclick="bkOpen(${ns[i - 1]})" aria-label="Предыдущий номер">‹ №${e === "oge" && ns[i - 1] === 1 ? "1–5" : ns[i - 1]}</button>` : ""}${i < ns.length - 1 ? `<button onclick="bkOpen(${ns[i + 1]})" aria-label="Следующий номер">№${ns[i + 1]} ›</button>` : ""}</span></div>
      <div class="bk-tt"><span class="bk-no big">${blk ? "1–5" : "№" + n}</span><div><h2>${ex()} · ${E(blk ? "Практико-ориентированные задания" : title(e, n))}</h2><div class="mut">${blk ? `${num(m.count)} сюжетов, в каждом 5 заданий` : `${num(m.count)} ${pl(m.count, "задание", "задания", "заданий")} · ${m.types} ${pl(m.types, "тип", "типа", "типов")} · часть ${part(e, n)}`}</div>${window.bkThLink ? bkThLink(e, n, "hd") : ""}</div></div>
      <div class="bk-tools"><input type="search" placeholder="Поиск по условию или коду (например, ${e === "oge" ? "O15-0012" : e === "base" ? "B01-F1.0" : e === "rege" ? "RE04-0001" : e === "roge" ? "RO02-0001" : "E01-0037"})" value="${E(BK.typing != null ? BK.typing : BK.q)}" oninput="bkSearch(this.value)" onkeydown="if(event.key==='Enter')bkSearch(this.value,1)" aria-label="Поиск заданий">
        ${T.length > 1 && !blk ? `<select onchange="bkTy(this.value)" aria-label="Тип задания"><option value="">Все типы (${T.length})</option>${T.map((x) => `<option value="${x.ty}" ${String(x.ty) === BK.ty ? "selected" : ""}>Тип ${x.no}${x.name ? " · " + E(x.name) : ""} — ${x.count} шт.</option>`).join("")}</select>
        <button class="${BK.showTypes ? "on" : ""}" onclick="bkTypes()">Каталог типов</button>` : ""}
        <button id="bkAnsBtn" class="${BK.open ? "on" : ""}" onclick="bkAns()">Ответы открыты</button>
        ${BK.full ? `<select onchange="bkPer(this.value)" aria-label="Заданий на странице">${[10, 20, 50].map((v) => `<option value="${v}" ${v === BK.per ? "selected" : ""}>по ${v}</option>`).join("")}</select>` : ""}</div>
      ${blk && T.length > 1 ? `<div class="bk-kinds" role="tablist" aria-label="Тип сюжета"><button role="tab" class="${BK.ty === "" ? "on" : ""}" onclick="bkTy('')">Все сюжеты <b>${T.reduce((s, x) => s + x.count, 0)}</b></button>${T.map((x) => `<button role="tab" class="${String(x.ty) === BK.ty ? "on" : ""}" onclick="bkTy(${x.ty})">${E(x.name || "Тип " + x.no)} <b>${x.count}</b></button>`).join("")}</div>` : ""}
      ${BK.showTypes ? `<div class="bk-types">${T.map((x) => `<button class="bk-trow${String(x.ty) === BK.ty ? " on" : ""}" onclick="bkTy(${x.ty})" title="${E(x.plain)}"><span class="bk-tn">Тип ${x.no}${x.name ? `<br><small>${E(x.name)}</small>` : ""}</span><span class="bk-ts">${x.sample ? esc(x.sample) : E(x.plain)}</span><span class="bk-tc">${x.count}</span></button>`).join("")}</div>` : ""}
      ${(BK.ty !== "" && !blk) || BK.q ? `<div class="bk-filt">${BK.ty !== "" && !blk ? `<span>Тип ${(T.find((x) => String(x.ty) === BK.ty) || {}).no || ""} <button onclick="bkTy('')" aria-label="Сбросить тип">×</button></span>` : ""}${BK.q ? `<span>«${E(BK.q)}» <button onclick="bkNoQ()" aria-label="Сбросить поиск">×</button></span>` : ""}</div>` : ""}${window.bkMyBar ? bkMyBar() : ""}</div>`;
    if (!L) return head + (typeof window.skelHTML === "function" ? window.skelHTML("text", 3, "Загружаю задания…") : `<div class="card mut">Загружаю задания…</div>`); // v152: скелетон
    const info = `<div class="bk-info">${L.total ? `Найдено ${num(L.total)} · страница ${L.page} из ${L.pages}` : L.hidden ? "На бесплатном тарифе подходящих заданий нет" : "Ничего не нашлось — измените запрос или сбросьте фильтр."}${L.hidden ? ` · ещё ${num(L.hidden)} — в Pro` : ""}</div>`;
    const TP = new Map(T.map((x) => [x.ty, x])); // v151: «что внутри Pro» (find151.js); первая строка — образец типа из открытого каталога типов, условия закрытых заданий сервер не присылает
    const lock = L.hidden && L.page >= L.pages ? (window.bkProCard ? bkProCard({ n: blk ? "1–5" : n, label: `${ex()} · №${blk ? "1–5" : n}`, hidden: L.hidden, total: blk ? m.tasks : m.count, types: m.types, free: BK.freePages * 20, unit: blk ? ["сюжет", "сюжета", "сюжетов"] : null, preview: (L.preview || []).map((x) => ({ ...x, line: (TP.get(x.ty) || {}).plain || "" })) }) : `<div class="card bk-lock"><div class="bk-lock-i">🔒</div><h3>Ещё ${num(L.hidden)} ${pl(L.hidden, "задание", "задания", "заданий")} — в тарифе Pro</h3><p class="mut">На бесплатном тарифе в каждом номере открыты первые ${BK.freePages * 20} заданий. В Pro и Ultima — все ${BK.meta ? num(Object.values(BK.meta).flatMap((o) => Object.values(o)).reduce((s, x) => s + x.tasks, 0)) : ""} заданий ЕГЭ и ОГЭ с ответами и решениями.</p><div class="bk-lock-b"><button class="pri" onclick="bkPay()">Подключить Pro</button></div></div>`) : "";
    return head + info + `<div class="bk-list">${L.items.map(card).join("")}</div>` + lock + pager(L);
  }
  function selBar() {
    if (!BK.sel.size) return ""; const L = [...BK.sel.values()]; const cnt = L.reduce((s, x) => s + (x.block ? x.block.tasks.length : 1), 0);
    const pf = window.HW && HW.pickFor; // v37: пришли из карточки ученика — отдаём выбранное как ДЗ
    return `<div class="bk-bar" role="region" aria-label="Подборка"><span><b>${cnt}</b> ${pl(cnt, "задание", "задания", "заданий")} в подборке <span class="mut">(${[...new Set(L.map((x) => x.n))].sort((a, b) => a - b).map((n) => "№" + n).join(", ")})</span></span>${pf ? `<button class="pri" onclick="hwFromBank()">📝 Выдать как ДЗ: ${E(pf.name)}</button><button onclick="bkMake()">Собрать вариант</button>` : `<button class="pri" onclick="bkMake()">Собрать вариант</button>${window.HW && !(typeof isStudent === "function" && isStudent()) ? `<button onclick="hwFromBank()">📝 В домашнее задание</button>` : ""}`}<button onclick="bkClear()">Очистить</button></div>`;
  }
  // v74: ушли из банка в другой раздел — при возвращении показываем все номера (кроме переходов, которые открывают номер сами: BK.keep)
  (function hook() { const wrap = () => { if (typeof window.render !== "function" || window.render.__bk) return; const old = window.render;
    window.render = function () { try { if (typeof tab !== "undefined" && tab !== "bank") BK.away = true; } catch (e) {} return old.apply(this, arguments); }; Object.assign(window.render, old); window.render.__bk = 1; };
    wrap(); addEventListener("load", wrap); })();
  window.vBank = function () {
    if (typeof examFor === "function" && examFor(BK.exam) !== BK.exam) { BK.exam = examFor(BK.exam); BK.n = 0; BK.list = null; keep(); } // v120: экзамен текущего предмета
    if (BK.away) { BK.away = false; if (BK.keep) BK.keep = false; else if (BK.n && !(window.HW && HW.pickFor)) { BK.n = 0; BK.ty = ""; BK.q = ""; BK.typing = null; BK.page = 1; BK.list = null; } }
    if (!BK.meta) { loadMeta(); return hero() + (BK.err ? `<div class="card" style="color:var(--bad)">⚠️ ${E(BK.err)}</div>` : (typeof window.skelHTML === "function" ? window.skelHTML("tiles", 12, "Загружаю банк…") : `<div class="card mut">Загружаю банк…</div>`)); }
    if (BK.n && !BK.list && !BK.fetching) loadList();
    return `<div class="bk">${pickHint()}${BK.n ? numberView() : hero() + tiles()}${BK.err ? `<div class="card" style="color:var(--bad)">⚠️ ${E(BK.err)}</div>` : ""}${selBar()}</div>`;
  };
  if (typeof tab !== "undefined" && tab === "bank") rerender();
})();
