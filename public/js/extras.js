/* Дополнения самостоятельной версии: тариф в шапке, остаток лимитов, офлайн-кэш. */
(function () {
  "use strict";
  const fmt = (t) => new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  const css = `
  .acct{display:flex;gap:8px;align-items:center;flex:0 0 auto}
  .acct a{color:#fff;text-decoration:none;font-size:12.5px;font-weight:600;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.24);border-radius:999px;padding:5px 11px;white-space:nowrap}
  .acct a.pro{background:#fff;color:var(--ac)}
  .usage{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;background:var(--acl);border:1px solid color-mix(in srgb,var(--ac) 25%,var(--bd));border-radius:16px;padding:12px 16px;margin-bottom:14px;font-size:14px}
  .usage b{color:var(--ac)}
  .usage a{color:var(--on);background:var(--ac);text-decoration:none;font-weight:700;border-radius:10px;padding:7px 12px;white-space:nowrap}
  @media (max-width:420px){.acct a.mail{display:none}}
  .acct.fit1 a.mail,.acct.fit2{display:none!important}
  /* телефон: шапка не должна расползаться, иначе страница «прыгает» и кнопка аккаунта уезжает за край */
  html,body{max-width:100%;overflow-x:hidden}
  .brand{flex-wrap:nowrap;min-width:0}
  .brand h1{flex:1 1 auto;min-width:0}
  .brand h1 .ttl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
  .brand h1 svg{flex:0 0 auto}
  #st{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .acct{flex:0 0 auto}
  nav{scroll-behavior:auto}
  nav::after{content:"";flex:0 0 10px}
  @media (max-width:640px){
    #st{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:90;max-width:calc(100vw - 32px);width:max-content;
      background:#1C1E3F;color:#fff;border:0;font-size:14px;line-height:1.35;padding:10px 16px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.3);white-space:normal;text-align:center;display:none;pointer-events:none}
    #st.fl{display:block}
    input,select,textarea{font-size:16px!important} /* меньше 16px — iPhone приближает страницу при вводе */
    #app .row > select{flex:1 1 100%;min-width:0}
    .acct a{padding:5px 9px}
  }
  @media (max-width:370px){.brand h1{font-size:16px}.acct a{font-size:12px;padding:4px 8px}}
  /* окно «Доступно в Pro» */
  .pw-back{position:fixed;inset:0;z-index:100;background:rgba(13,14,34,.55);display:grid;place-items:center;padding:16px;backdrop-filter:blur(3px)}
  .pw{background:var(--card);color:var(--tx);border-radius:22px;max-width:440px;width:100%;padding:24px;box-shadow:0 30px 80px rgba(20,10,80,.35);max-height:calc(100vh - 32px);overflow:auto}
  .pw h3{font:600 20px/1.25 var(--f-dis,inherit);margin:6px 0 8px}
  .pw .tag{display:inline-block;background:linear-gradient(120deg,var(--ac),var(--ac2));color:#fff;font-weight:700;font-size:12px;border-radius:999px;padding:3px 10px}
  .pw ul{margin:12px 0;padding-left:0;list-style:none}
  .pw li{padding:5px 0 5px 28px;position:relative}
  .pw li:before{content:"✓";position:absolute;left:4px;color:var(--ac);font-weight:800}
  .pw .price{font-size:14px;color:var(--mut);margin:6px 0 14px}
  .pw .price b{font-size:22px;color:var(--tx)}
  .pw .acts{display:flex;flex-direction:column;gap:8px}
  .pw .acts button{width:100%;padding:12px;border-radius:13px;font-weight:700;cursor:pointer;border:0}
  .pw .acts .p1{background:linear-gradient(120deg,var(--ac),var(--ac2));color:#fff}
  .pw .acts .p2{background:var(--acl);color:var(--ac)}
  .pw .acts .p3{background:none;color:var(--mut);font-weight:600}
  .pw .ok{background:color-mix(in srgb,var(--good,#16825D) 14%,var(--card));color:var(--good,#16825D);border-radius:12px;padding:10px 12px;margin:10px 0;font-size:14px}
  .pw textarea{width:100%;min-height:64px;margin:4px 0 10px;font:inherit;border-radius:11px;border:1px solid var(--bd);background:var(--bg);color:inherit;padding:9px 11px}
  .lockbox{position:relative;margin-top:14px;border-radius:18px;overflow:hidden}
  .lockbox .blur{filter:blur(5px);pointer-events:none;user-select:none;opacity:.85}
  .lockbox .over{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(180deg,rgba(255,255,255,0) 0%,color-mix(in srgb,var(--bg) 85%,transparent) 55%)}
  .lockbox .over > div{background:var(--card);border:1px solid var(--bd);border-radius:18px;padding:18px 20px;text-align:center;max-width:320px;box-shadow:var(--sh)}
  .lockbox .over b{display:block;font-size:17px;margin-bottom:6px}
  .lockbox .over button{margin-top:12px;background:linear-gradient(120deg,var(--ac),var(--ac2));color:#fff;border:0;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer}
  .likephoto{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:8px}
  .likephoto button{background:var(--acl);color:var(--ac);border:1px dashed color-mix(in srgb,var(--ac) 45%,transparent);border-radius:12px;padding:9px 14px;font-weight:700;cursor:pointer}
  .likephoto img{height:54px;border-radius:8px;border:1px solid var(--bd)}
  .likephoto .st{font-size:14px;color:var(--mut)}
  .likephoto .st.err{color:var(--bad)}
  .likepv{margin-top:10px;padding:12px 14px;border:1px solid var(--bd);border-radius:12px;background:var(--card)}
  .likepv .lh{display:block;font-size:13px;color:var(--mut);margin-bottom:6px}
  .likepv .lt{white-space:pre-wrap;line-height:1.6;font-size:16px}
  .pw .alt{font-size:14px;text-align:center;margin-top:4px}
  .pw .alt a{color:var(--ac);font-weight:700;cursor:pointer}
  .probadge{display:inline-block;margin-left:6px;font-size:11px;font-weight:800;color:#fff;background:linear-gradient(120deg,var(--ac),var(--ac2));border-radius:999px;padding:1px 7px;vertical-align:middle}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function pill(m) {
    const brand = document.querySelector(".brand"); if (!brand) return;
    let box = document.getElementById("acct");
    if (!box) { box = document.createElement("div"); box.id = "acct"; box.className = "acct"; brand.appendChild(box); }
    const pro = m.plan === "pro";
    box.innerHTML = `<a href="/billing.html" class="${pro ? "pro" : ""}" title="Тариф и оплата">${m.unlimited ? "∞ Безлимит" : pro ? (m.tierName || "Pro") + " до " + fmt(m.planUntil) : "Бесплатно · Pro"}</a><a href="/billing.html#account" class="mail" title="Аккаунт">👤</a>`;
  }

  function banner() {
    const m = window.__plan, app = document.getElementById("app");
    const cur = typeof tab !== "undefined" ? tab : null; // глобальная переменная приложения
    if (!m || !app || !["gen", "mat"].includes(cur)) return;
    document.getElementById("usage")?.remove();
    const L = m.limits, U = m.usage, left = (k) => Math.max(0, L[k] - (U[k] || 0)), stu = m.role === "student"; // v63: ученику счётчик уроков с ИИ не нужен
    const les = (pro) => (stu ? "" : pro ? ` и <b>${left("lessons")}</b> уроков` : ` и <b>${left("lessons")}</b> из ${L.lessons} уроков`);
    const d = document.createElement("div"); d.id = "usage"; d.className = "usage";
    d.innerHTML = m.unlimited ? `<span>Администратор: генерации${stu ? "" : ", уроки"} и распознавание фото — <b>без ограничений</b> (в этом месяце заданий: ${U.tasks || 0})</span>` : m.plan === "pro"
      ? `<span>${m.tierName || "Pro"}: в этом месяце осталось <b>${left("tasks")}</b> заданий генератора${les(1)}</span>${m.tier === "pro" ? `<a href="/billing.html" onclick="if(window.paywall){event.preventDefault();paywall('ultima')}">ИИ-поиск по банку — Ultima</a>` : m.tier === "ultima" ? `<a href="/billing.html" onclick="if(window.paywall){event.preventDefault();paywall('max')}">ИИ решает и объясняет — Максимум</a>` : ""}`
      : `<span>Бесплатный тариф: осталось <b>${left("tasks")}</b> из ${L.tasks} заданий${les(0)} в этом месяце</span><a href="/billing.html" onclick="if(window.paywall){event.preventDefault();paywall('pro')}">Получить Pro</a>`;
    app.prepend(d);
  }


  // ---------- бесплатный тариф: окно «Доступно в Pro» ----------
  const isFree = () => window.__plan && window.__plan.plan !== "pro";
  const REASON = {
    students: ["Больше 5 учеников — в Pro", "На бесплатном тарифе можно вести до 5 учеников. Все уже добавленные остаются с вами."],
    tasks: ["Бесплатные задания закончились", "В этом месяце вы использовали 20 бесплатных заданий генератора. Лимит обновится 1-го числа — или откройте Pro."],
    lessons: ["Уроки и план с ИИ — в «Максимуме» и «Ультиме»", "Нейросеть составит план уроков на год и материал к уроку: теорию, разобранные примеры, задания с ответами и домашнее задание."],
    variant: ["Полный вариант ОГЭ/ЕГЭ — в Pro", "Вариант целиком по спецификации ФИПИ 2027: все номера, рисунки, ответы и решения, готовый к печати."],
    like: ["Похожие задачи — в «Решении с ИИ»", "Сфотографируйте задачу — ИИ найдёт такие же в банке."],
    search: ["Определение номера нейросетью — в «Максимуме»", "Найти задачу в банке и подобрать такие же можно бесплатно. В «Максимуме» и «Ультиме» нейросеть сама определит номер даже по фото, решит задачу и объяснит."],
    solve: ["Решение своих задач с ИИ — в «Максимуме» и «Ультиме»", "ИИ решает любую задачу 5–11 класса, ОГЭ и ЕГЭ по шагам — даже по фото, объясняет простыми словами, отвечает на вопросы и сам составляет похожие задачи."],
    max: ["Scorly Максимум", "Всё из Pro плюс сильная нейросеть: решает ваши задачи и фото по шагам, объясняет и составляет похожие — 5 раз в день."],
    print: ["Печать вариантов — в Pro", "Скачайте задания одним файлом для печати: условия на одних страницах, ответы и решения — на других."],
    storage: ["Место для файлов закончилось", "На бесплатном тарифе — 50 МБ под файлы, в Pro — 1 ГБ."],
    pro: ["Scorly Pro", "Всё без ограничений для тех, кто готовит к экзаменам."],
    ultima: ["Scorly Ультима", "Самый полный тариф: сильная нейросеть 10 раз в день, помощник 40 раз в день, больше заданий генератора и места под файлы."],
    spro: ["Pro для подготовки к экзамену", "Полные варианты ОГЭ и ЕГЭ, весь банк заданий, доска и пробный ЕГЭ — всё, чтобы готовиться без ограничений."],
    bank: ["Весь банк заданий — в Pro", "На бесплатном тарифе в каждом номере открыты первые 40 заданий. В платных тарифах — весь банк ЕГЭ и ОГЭ: больше 15 000 заданий с ответами, решениями и рисунками."],
    photos: ["Фото задачи — в «Максимуме» и «Ультиме»", "Фото читает нейросеть: она поймёт условие и рисунок, определит номер, найдёт такие же задания и решит задачу по шагам."],
  };
  const T = () => (window.__plan && window.__plan.tiers) || {};
  const stu = () => !!(window.__plan && window.__plan.role === "student");
  const perks = (tier) => { const L = T()[tier] || {}; const r = (n) => Number(n || 0).toLocaleString("ru-RU");
    const ai = (t) => [`Сильная нейросеть: ${r(L.genDay)} в день (до ${r(L.genMonth)} в месяц) — решение ваших задач и фото по шагам, похожие задачи${stu() ? "" : ", уроки (урок = 3)"}`, `Помощник к задачам банка и ДЗ: ${r(L.helpDay)} в день — «Где ошибка?», «Объясни проще», вопросы`];
    if (tier === "ultima") return [...ai("ultima"), `${r(L.tasks || 5000)} заданий генератора в месяц, ${r(L.storageMb || 10000)} МБ под файлы`, "Всё, что есть в Pro"];
    if (tier === "max") return [...ai("max"), `${r(L.tasks || 3000)} заданий генератора в месяц`, "Всё, что есть в Pro"];
    const help = `Помощник к задачам банка и ДЗ: ${r(L.helpDay || 20)} в день — «Где ошибка?», «Объясни проще»`;
    return stu() ? ["Весь банк заданий: больше 15 000 задач с проверкой ответа", help, "Полные варианты ОГЭ и ЕГЭ с рисунками и решениями", "Доска, пробный ЕГЭ, печать вариантов"]
      : ["До " + r(L.students || 1000) + " учеников", "Весь банк заданий: больше 15 000 задач", help, `${r(L.tasks || 500)} заданий генератора в месяц`, "Доска, общие доски, ДЗ, печать вариантов с ответами"]; };
  const RANK = { free: 0, pro: 1, max: 2, ultima: 3 }, NAMES = { pro: "Pro", max: "Максимум", ultima: "Ультима" }; // v98: Ультима — верхний
  const priceOf = (P0, t) => (t === "max" ? { month: P0.mmonth || 749, year: P0.myear || 7490 } : t === "ultima" ? { month: P0.umonth, year: P0.uyear } : { month: P0.month, year: P0.year });
  /** На какой тариф вести: явный тариф, тариф функции или следующий после текущего */
  function targetTier(reason, m) {
    const cur = m.plan === "pro" ? m.tier || "pro" : "free";
    if (NAMES[reason]) return reason;
    if (reason === "solve" || reason === "like") return "max";
    const kind = { search: "search", photos: "photos", lessons: "lessons", tasks: "tasks", storage: "storageMb", students: "students" }[reason];
    if (kind) { const have = (m.limits && m.limits[kind]) || 0; for (const t of ["pro", "max", "ultima"]) if (RANK[t] > RANK[cur] && ((T()[t] || {})[kind] || 0) > have) return t; return null; }
    return ["pro", "max", "ultima"].find((t) => RANK[t] > RANK[cur]) || null;
  }
  const rub = (n) => Number(n).toLocaleString("ru-RU");
  async function api(method, url, body) {
    const r = await fetch(url, { method, credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Ошибка " + r.status); return j;
  }
  function closePw() { document.getElementById("pw")?.remove(); }
  window.paywall = function (reason = "pro") {
    const m = window.__plan || {}; closePw();
    if (m.unlimited) return;
    const tier = targetTier(reason, m);
    if (!tier) { typeof flash === "function" && flash("Лимит этого месяца исчерпан — он обновится 1-го числа"); return; }
    const nm = NAMES[tier];
    const [title, text] = (stu() && reason === "pro" ? REASON.spro : null) || REASON[reason] || REASON[tier];
    const P0 = m.prices || { month: 449, year: 4490, mmonth: 749, myear: 7490, umonth: 999, uyear: 9990 }; const pr = { ...priceOf(P0, tier), trialDays: P0.trialDays };
    const up = ["max", "ultima"].find((t) => RANK[t] > RANK[tier]);
    const req = m.proRequest && m.proRequest.status === "new" && (m.proRequest.tier || "pro") === tier;
    const d = document.createElement("div"); d.id = "pw"; d.className = "pw-back";
    d.innerHTML = `<div class="pw" role="dialog" aria-modal="true" aria-label="${title}"><span class="tag">${nm}</span><h3>${title}</h3><div class="mut" style="color:var(--mut)">${text}</div>
      <ul>${perks(tier).map((x) => `<li>${x}</li>`).join("")}</ul>
      <div class="price"><b>${rub(pr.month)} ₽</b> в месяц или <b>${rub(pr.year)} ₽</b> в год</div>
      <div id="pwbody">${req ? `<div class="ok">Заявка на ${nm} отправлена ${new Date(m.proRequest.at).toLocaleDateString("ru-RU")}. Мы откроем доступ и сообщим вам.</div>` : ""}</div>
      <div class="acts">
        ${m.billing ? `<button class="p1" data-a="buy">Оформить ${nm}</button>` : req ? "" : `<button class="p1" data-a="req">Получить доступ к ${nm}</button>`}
        ${m.trialAvailable && tier === "pro" ? `<button class="p2" data-a="trial">Попробовать бесплатно ${pr.trialDays || 7} дней</button>` : ""}
        <button class="p2" data-a="more">Сравнить тарифы</button>
        <button class="p3" data-a="close">Не сейчас</button>
      </div>${up ? `<div class="alt">${up === "max" ? "Нужно, чтобы ИИ решал ваши задачи и объяснял?" : "Нужно больше решений нейросетью — 10 в день?"} <a data-a="${up}">${NAMES[up]} — ${rub(priceOf(P0, up).month)} ₽ в месяц</a></div>` : ""}</div>`;
    d.addEventListener("click", async (e) => {
      if (e.target === d) return closePw();
      const a = e.target.closest("button,a[data-a]")?.dataset.a; if (!a) return;
      if (a === "close") return closePw();
      if (a === "ultima" || a === "max") return window.paywall(a);
      if (a === "more" || a === "buy") { location.href = "/billing.html"; return; }
      if (a === "trial") { try { const me = await api("POST", "/api/billing/trial"); window.__plan = me; document.dispatchEvent(new CustomEvent("plan", { detail: me })); closePw(); typeof flash === "function" && flash("✅ Pro включён на " + (pr.trialDays || 7) + " дней"); } catch (er) { alert(er.message); } return; }
      if (a === "req") {
        const body = d.querySelector("#pwbody");
        if (!body.querySelector("textarea")) { body.innerHTML = `<div style="font-size:14px;margin:6px 0">${stu() ? "Расскажите в двух словах, к какому экзамену готовитесь" : "Расскажите в двух словах, кого и к чему готовите"} — так мы быстрее откроем доступ (необязательно):</div><textarea maxlength="500" placeholder="${stu() ? "Например: ОГЭ в этом году, хочу на «5»" : "Например: 6 учеников, ОГЭ и ЕГЭ профиль"}"></textarea>`; e.target.textContent = "Отправить заявку"; return; }
        e.target.disabled = true;
        try { const me = await api("POST", "/api/billing/request", { note: body.querySelector("textarea").value, tier }); window.__plan = me; document.dispatchEvent(new CustomEvent("plan", { detail: me }));
          body.innerHTML = `<div class="ok">Заявка отправлена! Мы откроем доступ к ${nm} и сообщим вам${m.support ? " (" + m.support + ")" : ""}.</div>`; e.target.remove(); }
        catch (er) { const d = document.createElement("div"); d.style.color = "var(--bad)"; d.textContent = er.message; body.appendChild(d); e.target.disabled = false; }
      }
    });
    document.body.appendChild(d);
    d.querySelector("button")?.focus();
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePw(); });

  // закрываем Pro-функции на бесплатном тарифе
  function gate() {
    if (typeof window.gxRun === "function" && !window.gxRun.__g) {
      const run = window.gxRun; window.gxRun = function (kind) { if (isFree() && (kind === "var" || kind === "like")) return window.paywall(kind === "var" ? "variant" : "like"); return run.apply(this, arguments); }; window.gxRun.__g = 1;
    }
    if (typeof window.gxDownload === "function" && !window.gxDownload.__g) {
      const dl = window.gxDownload; window.gxDownload = function () { if (isFree()) return window.paywall("print"); return dl.apply(this, arguments); }; window.gxDownload.__g = 1;
    }
  }
  let modeSet = false;
  function decorate() {
    const free = isFree(); const cur = typeof tab !== "undefined" ? tab : null;
    if (cur !== "gen" || !window.__plan) return;
    if (free && !modeSet && typeof GX !== "undefined") { modeSet = true; if (GX.mode === "var" && !GX.busy && !GX.cur) { GX.mode = "pr"; return window.render(); } }
    if (!free) { try { photoRow(); } catch (e) { console.warn(e); } return; }
    document.querySelectorAll("#app select option").forEach((o) => { if ((o.value === "var" || o.value === "like") && !o.textContent.includes("Pro")) o.textContent += " · Pro"; });
    if (typeof GX !== "undefined" && (GX.mode === "var" || GX.mode === "like") && !document.getElementById("lockbox")) {
      const card = [...document.querySelectorAll("#app .card")].find((c) => c.textContent.includes("Генератор по спецификации"));
      if (!card) return;
      card.querySelectorAll("button.pri").forEach((b) => { if (!b.querySelector(".probadge")) b.insertAdjacentHTML("beforeend", '<span class="probadge">Pro</span>'); });
      const sample = [["1", "В треугольнике ABC угол C равен 90°, AC = 12, BC = 5. Найдите AB."], ["2", "Даны векторы a(3; −4) и b(2; 5). Найдите скалярное произведение векторов."], ["3", "Объём конуса равен 96. Через середину высоты проведено сечение. Найдите объём меньшего конуса."], ["4", "В сборнике 25 билетов, в 7 из них есть вопрос по геометрии. Найдите вероятность…"]];
      const box = document.createElement("div"); box.id = "lockbox"; box.className = "lockbox";
      box.innerHTML = `<div class="blur">${sample.map(([n, t]) => `<div class="card gx" style="margin-bottom:10px"><div class="gxh"><span class="gxn">${n}</span><span class="mut">ответ подтверждён</span></div><div class="gxt">${t}</div></div>`).join("")}</div>
        <div class="over"><div><b>${GX.mode === "var" ? "Вариант целиком — в Pro" : "Похожие на образец — в Pro"}</b><span style="color:var(--mut);font-size:14px">${GX.mode === "var" ? "Все номера ОГЭ или ЕГЭ с рисунками, ответами и решениями — за пару секунд." : "Новые задания того же типа по вашему образцу."}</span><br><button onclick="paywall('${GX.mode === "var" ? "variant" : "like"}')">Открыть Pro</button><div style="font-size:13px;color:var(--mut);margin-top:8px">Тренажёр по номерам доступен бесплатно</div></div></div>`;
      card.after(box);
    }
  }

  // ---------- «похожие на образец»: фото задачи → текст ----------
  const LP = { img: "", st: "", err: false, busy: false };
  function shrink(file) { // уменьшаем фото до 1600 px — быстрее загрузка, достаточно для распознавания
    return new Promise((ok, no) => { const im = new Image(); const url = URL.createObjectURL(file);
      im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.88)); };
      im.onerror = () => { URL.revokeObjectURL(url); no(new Error("Не удалось открыть фото. Подойдут JPEG, PNG или снимок экрана.")); }; im.src = url; }); }
  async function recognize(file) {
    if (LP.busy || !file) return; LP.busy = true; LP.err = false; LP.st = "Распознаю задачу на фото…"; paintPhoto();
    try { const img = await shrink(file); LP.img = img; paintPhoto();
      const r = await api("POST", "/api/ocr", { image: img }); if (window.trackUse) trackUse("photo"); GX.like = r.text; LP.st = `Готово: проверьте текст и нажмите «Сделать похожие»${r.left != null ? ` (осталось распознаваний: ${r.left})` : ""}.`;
      const ta = document.querySelector("#app textarea"); if (ta) ta.value = r.text; likePreview();
      if (window.__plan) { window.__plan.usage.photos = (window.__plan.usage.photos || 0) + 1; } }
    catch (e) { LP.err = true; LP.st = e.message; }
    LP.busy = false; paintPhoto(); }
  function paintPhoto() { const b = document.getElementById("likephoto"); if (!b) return;
    b.querySelector(".pv").innerHTML = LP.img ? `<img src="${LP.img}" alt="Фото задачи">` : "";
    const st = b.querySelector(".st"); st.textContent = LP.st; st.className = "st" + (LP.err ? " err" : ""); b.querySelector("button").disabled = LP.busy; }
  function photoRow() {
    if (typeof GX === "undefined" || GX.mode !== "like") return;
    const ta = document.querySelector("#app textarea"); if (!ta || document.getElementById("likephoto")) return;
    const m = window.__plan || {};
    const row = document.createElement("div"); row.id = "likephoto"; row.className = "likephoto";
    row.innerHTML = `<button type="button">📷 Загрузить фото задачи</button><input type="file" accept="image/*" hidden><span class="pv"></span><span class="st"></span>`;
    ta.after(row);
    const inp = row.querySelector("input");
    row.querySelector("button").onclick = () => { if (m.vision === false) { LP.err = true; LP.st = "Распознавание фото пока не подключено — вставьте текст задачи вручную."; return paintPhoto(); } inp.click(); };
    inp.onchange = () => { recognize(inp.files[0]); inp.value = ""; };
    ta.addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); recognize(f); } });
    if (!LP.st) LP.st = "Можно сфотографировать задачу из учебника или вставить скриншот (Ctrl+V).";
    // v69: под полем — как задача выглядит с нормальными формулами (в самом поле они в виде $\\log_2 x$ — так их понимает генератор)
    const pv = document.createElement("div"); pv.id = "likepv"; pv.className = "likepv"; row.after(pv);
    let tm = 0; ta.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(likePreview, 350); });
    likePreview(); paintPhoto();
  }
  function likePreview() {
    const pv = document.getElementById("likepv"), ta = document.querySelector("#app textarea"); if (!pv || !ta) return;
    const v = ta.value.trim(); if (!v || !/[$\\]/.test(v)) { pv.hidden = true; return; }
    pv.hidden = false; pv.innerHTML = `<span class="lh">Так задача выглядит с формулами:</span><div class="lt"></div>`;
    pv.querySelector(".lt").textContent = v;
    try { if (typeof loadKX === "function") loadKX(); } catch {}
    let n = 0; const go = () => { if (window.renderMathInElement) { try { renderMathInElement(pv.querySelector(".lt"), { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], output: "mathml", throwOnError: false }); } catch {} } else if (n++ < 20) setTimeout(go, 250); };
    go();
  }

  function hook() {
    if (typeof window.render !== "function" || window.render.__x) return;
    const orig = window.render;
    window.render = function () {
      const nav = document.getElementById("nav"), x = nav ? nav.scrollLeft : 0;
      const r = orig.apply(this, arguments);
      try { banner(); } catch {}
      try { gate(); decorate(); } catch (e) { console.warn(e); }
      try { // вкладки не «отскакивают» в начало: сохраняем прокрутку и держим активную вкладку на виду
        if (nav) { nav.scrollLeft = x; const on = nav.querySelector("button.on");
          if (on && (on.offsetLeft < nav.scrollLeft || on.offsetLeft + on.offsetWidth > nav.scrollLeft + nav.clientWidth)) nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2; }
        const acct = document.getElementById("acct"), brand = document.querySelector(".brand");
        if (acct && brand && acct.parentNode !== brand) brand.appendChild(acct);
        if (!acct && window.__plan) pill(window.__plan);
        fitHdr();
      } catch {}
      return r;
    };
    window.render.__x = 1;
    // v152: шапка не уезжает за край на любом телефоне (на iPhone 17 Pro Max «Pro до …» обрезалось справа):
    // если не помещается — прячем сначала почту, потом плашку тарифа (она есть в меню)
    function fitHdr() {
      const a = document.getElementById("acct"); if (!a) return;
      a.classList.remove("fit1", "fit2"); const W = document.documentElement.clientWidth;
      const over = () => a.getBoundingClientRect().right > W - 4 || [...a.parentNode.children].some((c) => c.getBoundingClientRect().right > W - 4);
      if (over()) a.classList.add("fit1"); if (over()) a.classList.add("fit2");
    }
    window.fitHdr = fitHdr; addEventListener("resize", () => { clearTimeout(fitHdr.t); fitHdr.t = setTimeout(fitHdr, 120); });
  }

  // ---------- v74: после регистрации — главная, приветствие и промокод, введённый при регистрации ----------
  function welcome() {
    if (!/[?&]welcome=1/.test(location.search)) return;
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
    const run = async (m) => {
      const st = m && m.role === "student";
      let html = st ? "<b>Аккаунт создан!</b> Начните со справочника ЕГЭ или ОГЭ — или сфотографируйте задачу во вкладке «Решение с ИИ»." : "<b>Аккаунт создан!</b> Начните с вкладки «Ученики» — добавьте первого ученика.";
      let code = ""; try { code = localStorage.getItem("promo") || ""; } catch (e) {}
      if (code) {
        try { const r = await api("POST", "/api/promo/redeem", { code });
          if (r.applied) { try { localStorage.removeItem("promo"); } catch (e) {} window.__plan = r.me; document.dispatchEvent(new CustomEvent("plan", { detail: r.me })); html = `<b>🎉 Аккаунт создан!</b> ${escH(r.message)}`; }
          else html += ` <br>Промокод сохранён: ${escH(r.message)} Скидка применится при оплате.`; }
        catch (e) { try { localStorage.removeItem("promo"); } catch (x) {} html += ` <br>Промокод не подошёл: ${escH(e.message)}`; }
      }
      const t = document.createElement("div"); t.className = "wl-toast"; t.setAttribute("role", "status");
      t.innerHTML = `<div>${html}</div><button type="button" aria-label="Закрыть">×</button>`; document.body.appendChild(t);
      const close = () => { t.classList.add("out"); setTimeout(() => t.remove(), 350); }; t.querySelector("button").onclick = close; setTimeout(close, 14000);
    };
    if (window.__plan) run(window.__plan); else document.addEventListener("plan", (e) => run(e.detail), { once: true });
  }
  const escH = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  { const st = document.createElement("style"); st.textContent = `.wl-toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9999;display:flex;gap:12px;align-items:flex-start;max-width:min(560px,calc(100vw - 32px));padding:14px 16px;border-radius:16px;color:#fff;background:linear-gradient(120deg,#4630CF,#5A46DE 50%,#2F6BEA);box-shadow:0 18px 44px rgba(40,30,140,.35);font-size:15px;line-height:1.45;animation:wlIn .45s cubic-bezier(.2,.8,.2,1) both}
  .wl-toast button{flex:0 0 auto;background:rgba(255,255,255,.18);border:0;color:#fff;width:28px;height:28px;border-radius:9px;font-size:18px;line-height:1;cursor:pointer}
  .wl-toast.out{opacity:0;transform:translate(-50%,12px);transition:.3s}@keyframes wlIn{from{opacity:0;transform:translate(-50%,16px)}to{opacity:1;transform:translate(-50%,0)}}`; document.head.appendChild(st); }
  welcome();
  document.addEventListener("plan", (e) => { pill(e.detail); banner(); });
  hook();
  window.addEventListener("load", hook);
  if (window.__plan) { pill(window.__plan); banner(); }

  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
})();
