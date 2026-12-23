/* v150. Первый вход ученика: три коротких шага — экзамен, цель, сколько заданий в день.
   Если до регистрации пройден тест уровня (/level.html, localStorage «tj_level»), подставляем экзамен, показываем результат
   и предлагаем цель чуть выше ориентира. Настройки сохраняются в «Мою подготовку» (POST /api/study/settings).
   Показывается один раз: новому ученику (аккаунт моложе 14 дней), у которого цель ещё не задана. */
(function () {
  "use strict";
  const W = window, KEY = "tj_onb150";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const EXAMS = [
    ["math", "Математика", [["ege", "ЕГЭ профиль", "11 класс"], ["base", "ЕГЭ база", "11 класс"], ["oge", "ОГЭ", "9 класс"]]],
    ["rus", "Русский язык", [["rege", "ЕГЭ", "11 класс"], ["roge", "ОГЭ", "9 класс"]]],
    ["inf", "Информатика", [["iege", "ЕГЭ (КЕГЭ)", "11 класс"], ["ioge", "ОГЭ", "9 класс"]]],
  ];
  const SUBJ = {}; for (const [s, , L] of EXAMS) for (const [e] of L) SUBJ[e] = s;
  const isOge = (e) => /oge$/.test(e) || e === "base"; // цель — отметка, а не баллы из 100
  const DAILY = [[5, "Спокойно", "≈ 15 минут в день"], [10, "В ритме", "≈ 30 минут в день"], [20, "Интенсив", "≈ 1 час в день"]];
  const pl = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  let O = null;

  function level() { try { const x = JSON.parse(ls.get("tj_level") || "null"); return x && SUBJ[x.exam] && Date.now() - (x.at || 0) < 60 * 864e5 ? x : null; } catch (e) { return null; } }
  function goalFrom(L, exam) {
    if (isOge(exam)) return L && L.estimate && L.estimate.mark ? Math.min(5, L.estimate.mark + 1) : 4;
    const t = L && L.estimate && L.estimate.test; return t ? Math.min(100, Math.max(50, Math.ceil((t + 15) / 5) * 5)) : 70;
  }
  function levelCard(L) {
    if (!L) return "";
    const x = L.estimate || {}, est = x.test ? `≈ ${x.test} ${pl(x.test, "балл", "балла", "баллов")}` : x.mark ? `отметка «${x.mark}»` : `${x.primary || 0} из ${x.max || 0}`;
    return `<div class="ob-lv"><div class="ob-lvh"><b>Твой тест уровня</b><span>${E(L.name || "")}</span></div><div class="ob-lvr"><span class="ob-big">${L.right}/${L.total}</span><span>верно · ${E(est)}</span></div>
      ${L.weak && L.weak.length ? `<div class="ob-lvw">Начнём с номеров: ${L.weak.slice(0, 6).map((n) => `<i>№${E(n)}</i>`).join("")}</div>` : `<div class="ob-lvw">Ошибок не было — сразу берёмся за сложные номера.</div>`}</div>`;
  }
  function stepHTML() {
    const L = O.lv, ex = O.exam;
    if (O.step === 0) return `<h2 id="obT">Какой экзамен сдаёшь?</h2><p class="ob-sub">Под него подберём задания, справочник и пробники. Поменять можно в любой момент.</p>${levelCard(L)}
      ${EXAMS.map(([s, name, list]) => `<div class="ob-g"><span class="ob-gl">${name}</span><div class="ob-opts">${list.map(([e, t, sub]) => `<button type="button" class="ob-o${ex === e ? " on" : ""}" aria-pressed="${ex === e}" onclick="obPick('exam','${e}')"><b>${t}</b><small>${sub}</small></button>`).join("")}</div></div>`).join("")}`;
    if (O.step === 1) {
      if (isOge(ex)) return `<h2 id="obT">На какую отметку целишься?</h2><p class="ob-sub">Цель видна на главной и в пробниках — по ней считаем, сколько осталось.</p>
        <div class="ob-marks">${[3, 4, 5].map((m) => `<button type="button" class="ob-o ob-m${O.goal === m ? " on" : ""}" aria-pressed="${O.goal === m}" onclick="obPick('goal',${m})"><b>«${m}»</b><small>${m === 3 ? "сдать уверенно" : m === 4 ? "хороший аттестат" : "профильный класс"}</small></button>`).join("")}</div>`;
      const g = O.goal;
      return `<h2 id="obT">Сколько баллов хочешь набрать?</h2><p class="ob-sub">${L && L.estimate && L.estimate.test ? `По тесту уровня сейчас ≈ ${L.estimate.test}. Ставим цель с запасом — её всегда можно поменять.` : "Цель видна на главной и в пробниках — по ней считаем, сколько осталось."}</p>
        <div class="ob-goal"><output id="obGv">${g}</output><span>баллов из 100</span></div>
        <input class="ob-range" type="range" min="40" max="100" step="5" value="${g}" aria-label="Цель, баллов" oninput="obGoal(this.value)">
        <div class="ob-ticks"><span>40</span><span>70</span><span>100</span></div>
        <div class="ob-presets">${[70, 80, 90].map((v) => `<button type="button" class="ob-chip${g === v ? " on" : ""}" onclick="obPick('goal',${v})">${v}+</button>`).join("")}</div>`;
    }
    return `<h2 id="obT">Сколько заданий в день?</h2><p class="ob-sub">Каждый день понемногу — надёжнее, чем рывок перед экзаменом. Серия дней видна на главной.</p>
      <div class="ob-daily">${DAILY.map(([n, t, sub]) => `<button type="button" class="ob-o ob-d${O.daily === n ? " on" : ""}" aria-pressed="${O.daily === n}" onclick="obPick('daily',${n})"><span class="ob-dn">${n}</span><span><b>${t}</b><small>${n} ${pl(n, "задание", "задания", "заданий")} · ${sub}</small></span></button>`).join("")}</div>`;
  }
  function paint() {
    let el = document.getElementById("ob150");
    if (!O) { if (el) el.remove(); document.documentElement.classList.remove("ob-lock"); return; }
    if (!el) { el = document.createElement("div"); el.id = "ob150"; el.className = "ob-back"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "obT"); document.body.appendChild(el); document.documentElement.classList.add("ob-lock"); }
    const last = O.step === 2;
    el.innerHTML = `<div class="ob-card"><div class="ob-top"><div class="ob-dots" aria-label="Шаг ${O.step + 1} из 3">${[0, 1, 2].map((i) => `<i class="${i <= O.step ? "on" : ""}"></i>`).join("")}</div><button type="button" class="ob-skip" onclick="obSkip()">Позже</button></div>
      <div class="ob-body">${stepHTML()}</div>
      <div class="ob-foot">${O.step ? `<button type="button" class="ob-back-b" onclick="obStep(-1)">Назад</button>` : `<span></span>`}<button type="button" class="ob-next" ${O.busy ? "disabled" : ""} onclick="${last ? "obDone()" : "obStep(1)"}">${last ? (O.busy ? "Сохраняю…" : "Готово — начать") : "Дальше"}</button></div></div>`;
  }
  W.obPick = (k, v) => { O[k] = v; if (k === "exam") O.goal = goalFrom(O.lv && O.lv.exam === v ? O.lv : null, v); paint(); };
  W.obGoal = (v) => { O.goal = +v; const o = document.getElementById("obGv"); if (o) o.textContent = v; document.querySelectorAll("#ob150 .ob-chip").forEach((b) => b.classList.toggle("on", b.textContent === v + "+")); };
  W.obStep = (d) => { O.step = Math.max(0, Math.min(2, O.step + d)); paint(); const b = document.querySelector("#ob150 .ob-body"); if (b) b.scrollTop = 0; };
  W.obSkip = () => { ls.set(KEY + ":" + O.uid, "skip"); O = null; paint(); };
  W.obDone = async () => {
    if (O.busy) return; O.busy = true; paint();
    try {
      await W.tutorApi("POST", "/api/study/settings", { exam: O.exam, goal: O.goal, daily: O.daily });
      ls.set(KEY + ":" + O.uid, "done");
      if (O.lv) { O.lv.used = 1; ls.set("tj_level", JSON.stringify(O.lv)); }
      const s = SUBJ[O.exam]; if (typeof W.subjSet === "function" && typeof W.SUBJ === "function" && W.SUBJ() !== s) try { W.subjSet(s, { quiet: true }); } catch (e) {}
      const weak = O.lv && O.lv.exam === O.exam && O.lv.weak && O.lv.weak.length ? O.lv.weak : null;
      O = null; paint();
      if (typeof W.flash === "function") W.flash(weak ? `План готов: начинаем с №${weak.slice(0, 3).join(", №")}` : "Готово! Цель и дневная норма — на главной");
      if (typeof W.refreshPlan === "function") W.refreshPlan();
      if (typeof W.navGo === "function") W.navGo("home");
    } catch (e) { O.busy = false; paint(); if (typeof W.flash === "function") W.flash("⚠️ " + (e.message || "Не получилось сохранить")); }
  };
  W.obOpen = (me) => { // открыть вручную (и для проверки): obOpen(window.__plan)
    const L = level(), exam = L ? L.exam : "ege";
    O = { uid: (me && me.id) || "x", step: 0, lv: L, exam, goal: goalFrom(L, exam), daily: 10, busy: false }; paint();
  };
  async function maybe(me) {
    if (!me || me.role !== "student" || O || document.getElementById("ob150")) return;
    if (ls.get(KEY + ":" + me.id)) return;
    if (me.createdAt && Date.now() - me.createdAt > 14 * 864e5) return; // старые аккаунты не трогаем
    try { const st = await W.tutorApi("GET", "/api/study"); if (st.goal || st.mock || (st.days || []).some((d) => d[1] > 0)) { ls.set(KEY + ":" + me.id, "had"); return; } /* уже занимается — не мешаем */ } catch (e) { return; }
    W.obOpen(me);
  }
  // v152: не открываем поверх окна «Как вас зовут?» — ждём, пока человек его закроет (раньше два окна было одно на другом)
  const busy = () => document.querySelector(".nm-ov");
  function later(fn) {
    setTimeout(() => {
      if (!busy()) return fn();
      const mo = new MutationObserver(() => { if (!busy()) { mo.disconnect(); setTimeout(fn, 400); } });
      mo.observe(document.body, { childList: true });
    }, 700);
  }
  document.addEventListener("plan", (e) => later(() => maybe(e.detail)));
  if (W.__plan) later(() => maybe(W.__plan));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && O) W.obSkip(); });
})();
