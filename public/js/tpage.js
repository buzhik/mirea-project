/* v131. «Моя страница» — редактор публичной страницы репетитора (/t/<адрес>).
   Открывается из меню разделов (блок аккаунта → «Моя страница репетитора») и из «Что нового»: window.tpageOpen().
   Слева анкета, справа живой предпросмотр — та же разметка, что увидят посетители (сервер рисует её по несохранённой анкете,
   iframe без скриптов). Сервер — server/src/tutorpage.js, стили страницы — public/css/tpage.css. */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = (m, u, b) => W.tutorApi(m, u, b);
  const say = (m) => { if (typeof flash === "function") flash(m); };
  const SUBJ = [["math", "∑ Математика", [["m_egep", "ЕГЭ профиль"], ["m_egeb", "ЕГЭ база"], ["m_oge", "ОГЭ"]]], ["rus", "Аа Русский язык", [["r_ege", "ЕГЭ"], ["r_oge", "ОГЭ"]]], ["inf", "</> Информатика", [["i_ege", "ЕГЭ (КЕГЭ)"]]]];
  const SUBJ_RU = { math: "Математика", rus: "Русский язык", inf: "Информатика" };
  const GRADES = [5, 6, 7, 8, 9, 10, 11];
  const LIM = { headline: 90, about: 1500, results: 8, result: 140, formats: 6, format: 120, reviews: 10, review: 600, who: 60 };
  const TR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
  const translit = (s) => String(s || "").toLowerCase().split("").map((c) => (TR[c] !== undefined ? TR[c] : c)).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-").slice(0, 30).replace(/-+$/, "");

  const P = { open: false, page: null, base: "", D: null, dirty: false, busy: false, err: "", slugMsg: "", slugOk: true, pvT: 0, slT: 0, pvSeq: 0, view: "form", lastFocus: null };

  function blank(acc) {
    return { slug: "", first: acc.first || "", last: acc.last || "", firstOnly: false, headline: "", about: "", subjects: [], grades: [], main: "", exp: "", results: [""], formats: [""], reviews: [], tg: "", phone: "", wa: false, email: "", published: false };
  }
  function fromPage(pg) {
    const d = pg.data || {};
    return { slug: pg.slug, first: d.first || "", last: d.last || "", firstOnly: !!d.firstOnly, headline: d.headline || "", about: d.about || "", subjects: d.subjects || [], grades: d.grades || [], main: d.main || "",
      exp: d.exp === null || d.exp === undefined ? "" : String(d.exp), results: (d.results || []).length ? d.results.slice() : [""], formats: (d.formats || []).length ? d.formats.slice() : [""],
      reviews: (d.reviews || []).map((r) => ({ ...r })), tg: d.tg ? "@" + d.tg : "", phone: d.phone || "", wa: !!d.wa, email: d.email || "", published: !!pg.published };
  }
  const body = () => { const D = P.D; return { ...D, exp: D.exp === "" ? null : Number(D.exp), results: D.results.filter((x) => x.trim()), formats: D.formats.filter((x) => x.trim()), reviews: D.reviews.filter((r) => r.text.trim()) }; };
  const url = () => (P.page ? P.page.url : P.base + (P.D.slug || "…"));

  function css() {
    if (document.getElementById("tpm-css")) return;
    const s = document.createElement("style"); s.id = "tpm-css";
    s.textContent = `.tpm-ov{position:fixed;inset:0;z-index:80;display:flex;align-items:flex-start;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px 12px;background:rgba(13,14,34,.55);overflow-y:auto;-webkit-overflow-scrolling:touch;animation:tpmIn .2s ease both}
@keyframes tpmIn{from{opacity:0}}@keyframes tpmUp{from{transform:translateY(14px);opacity:0}}
.tpm{width:100%;max-width:1220px;margin:auto 0;background:var(--card,#fff);color:var(--tx,#1C1E3F);border-radius:22px;box-shadow:0 30px 80px rgba(0,0,0,.35);padding:18px 16px 16px;animation:tpmUp .28s cubic-bezier(.2,.8,.2,1) both;min-width:0}
.tpm-h{display:flex;align-items:flex-start;gap:10px}.tpm-hd{flex:1;min-width:0}.tpm-hd h3{margin:0;font:600 19px/1.25 var(--f-dis,inherit)}.tpm-hd .tpm-sub{margin:4px 0 0;font:400 13.5px/1.45 var(--f-body,inherit);color:var(--mut)}
.tpm .btn{display:inline-flex;align-items:center;gap:6px;background:var(--card);color:var(--tx);border:1px solid var(--bd);border-radius:11px;padding:8px 14px;cursor:pointer;text-decoration:none;font-weight:550;position:relative}.tpm .btn:hover{border-color:var(--ac)}.tpm .btn:focus-within{outline:3px solid var(--ac);outline-offset:2px}
.tpm-x{flex:0 0 auto;width:38px;height:38px;border-radius:50%;font-size:20px;line-height:1;padding:0}
.tpm-top{margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:12px 14px;border-radius:16px;background:var(--acl,#EEEBFD)}
.tpm-st{display:flex;align-items:center;gap:8px;font-weight:600}.tpm-st i{width:9px;height:9px;border-radius:50%;background:var(--good,#14855A);box-shadow:0 0 0 4px color-mix(in srgb,var(--good,#14855A) 20%,transparent)}.tpm-st.off i{background:var(--mut);box-shadow:none}
.tpm-url{flex:1 1 260px;min-width:0;font:13px/1.3 ui-monospace,Menlo,Consolas,monospace;color:var(--mut);overflow-wrap:anywhere}.tpm-url a{color:var(--ac)}
.tpm-top .btns{display:flex;flex-wrap:wrap;gap:6px}
.tpm-sw{display:inline-flex;align-items:center;gap:10px;font-weight:600;cursor:pointer;user-select:none}
.tpm-sw input{position:absolute;opacity:0;width:1px;height:1px}.tpm-sw b{position:relative;width:46px;height:28px;border-radius:99px;background:var(--bd,#d6d3ee);transition:background .2s}
.tpm-sw b:after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .2s}
.tpm-sw input:checked+b{background:var(--good,#14855A)}.tpm-sw input:checked+b:after{transform:translateX(18px)}.tpm-sw input:focus-visible+b{outline:3px solid var(--ac);outline-offset:2px}
.tpm-tabs{display:none;gap:4px;margin-top:12px;padding:4px;border-radius:12px;background:var(--bg,#F4F3FD)}.tpm-tabs button{flex:1;border:0;background:transparent;padding:8px;border-radius:9px;font-weight:600;color:var(--mut)}.tpm-tabs button[aria-pressed="true"]{background:var(--card,#fff);color:var(--tx);box-shadow:0 1px 3px rgba(0,0,0,.1)}
.tpm-g{display:grid;gap:18px;margin-top:14px;min-width:0}@media(min-width:980px){.tpm-g{grid-template-columns:minmax(0,1fr) minmax(0,470px)}}
.tpm-f{min-width:0}
.tpm-box{border:1px solid var(--bd,#E4E2F5);border-radius:16px;padding:14px;margin-bottom:12px;min-width:0}
.tpm-box>h4{margin:0 0 10px;font-size:15.5px;display:flex;align-items:center;gap:8px}.tpm-box>h4 small{font-weight:400;color:var(--mut);font-size:12.5px}
.tpm label.l{display:block;font-weight:600;font-size:13.5px;margin:10px 0 4px}.tpm label.l:first-of-type{margin-top:0}
.tpm input[type=text],.tpm input[type=tel],.tpm input[type=email],.tpm input[type=number],.tpm input[type=month],.tpm textarea,.tpm select{width:100%;box-sizing:border-box;min-width:0}
.tpm textarea{min-height:120px;resize:vertical}
.tpm-slug{display:flex;align-items:stretch;border:1.5px solid var(--bd,#dcdcf0);border-radius:12px;overflow:hidden;background:var(--bg,#fff)}.tpm-slug span{display:flex;align-items:center;padding:0 4px 0 10px;color:var(--mut);font:13px ui-monospace,Menlo,monospace;white-space:nowrap}
.tpm-slug input{border:0!important;box-shadow:none!important;padding-left:0!important;font-family:ui-monospace,Menlo,monospace;background:transparent}
.tpm-hint{font-size:12.5px;color:var(--mut);margin-top:4px;line-height:1.4}.tpm-hint.bad{color:var(--bad,#D2344F)}.tpm-hint.ok{color:var(--good,#14855A)}
.tpm-cnt{float:right;font-weight:400;color:var(--mut);font-size:12px}
.tpm-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tpm-ck{display:flex;gap:8px;align-items:center;margin-top:8px;font-size:14px;cursor:pointer}.tpm-ck input{width:18px;height:18px;accent-color:var(--ac)}
.tpm-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px}.tpm-chips b{font-size:13px;min-width:120px;color:var(--mut);font-weight:600}
.tpm-chip{border:1.5px solid var(--bd,#dcdcf0);background:var(--card,#fff);color:var(--tx);border-radius:99px;padding:6px 12px;font-weight:600;font-size:13.5px;cursor:pointer}
.tpm-chip[aria-pressed="true"]{background:var(--ac,#5A46DE);border-color:var(--ac,#5A46DE);color:#fff}
.tpm-row{display:flex;gap:6px;align-items:flex-start;margin-bottom:6px}.tpm-row>input{flex:1}
.tpm-del{flex:0 0 auto;width:38px;height:38px;padding:0;border-radius:10px}
.tpm-add{margin-top:4px}
.tpm-rv{border:1px dashed var(--bd,#dcdcf0);border-radius:14px;padding:10px;margin-bottom:8px;display:grid;gap:6px}.tpm-rv .tpm-two{grid-template-columns:minmax(0,1fr) 160px auto;align-items:center}
.tpm-rv textarea{min-height:76px}
.tpm-note{font-size:13px;color:var(--mut);margin:0 0 10px;line-height:1.45;padding:8px 10px;border-radius:10px;background:var(--bg,#F4F3FD)}.tpm-note.warn{color:var(--warn,#B86E0C);background:color-mix(in srgb,var(--warn,#B86E0C) 10%,transparent)}
.tpm-photo{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.tpm-photo .pv{width:84px;height:84px;border-radius:22px;background:var(--acl,#EEEBFD) center/cover no-repeat;display:grid;place-items:center;font:600 28px var(--f-dis,inherit);color:var(--ac);flex:0 0 auto;overflow:hidden}.tpm-photo .pv img{width:100%;height:100%;object-fit:cover}
.tpm-pvw{position:sticky;top:12px;min-width:0}
.tpm-pvh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.tpm-pvh b{font-size:15px}.tpm-pvh small{color:var(--mut);font-size:12.5px}
.tpm-phone{border:1px solid var(--bd,#E4E2F5);border-radius:26px;overflow:hidden;background:var(--bg,#F4F3FD);box-shadow:0 12px 34px rgba(30,20,90,.12)}
.tpm-phone iframe{display:block;width:100%;height:min(78vh,760px);border:0;background:transparent}
.tpm-err{margin:10px 0;padding:10px 12px;border-radius:12px;background:var(--badl,#FDECEF);color:var(--bad,#D2344F);font-size:14px}
.tpm-bar{position:sticky;bottom:0;z-index:2;display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap;margin:6px -16px -16px;padding:12px 16px;background:color-mix(in srgb,var(--card,#fff) 92%,transparent);backdrop-filter:blur(8px);border-top:1px solid var(--bd,#E4E2F5);border-radius:0 0 22px 22px}
.tpm-svt{margin-right:auto;font-size:13px;color:var(--mut)}
@media(max-width:979px){.tpm-tabs{display:flex}.tpm-g[data-v="form"] .tpm-pvw{display:none}.tpm-g[data-v="pv"] .tpm-f{display:none}.tpm-pvw{position:static}}
@media(max-width:560px){.tpm{padding:16px 12px 12px;border-radius:18px}.tpm-two{grid-template-columns:1fr}.tpm-rv .tpm-two{grid-template-columns:1fr 1fr}.tpm-rv .tpm-two input:first-child{grid-column:1/-1}.tpm-chips b{min-width:100%}.tpm-bar{margin:6px -12px -12px;padding:10px 12px}.tpm-svt{display:none}.tpm-bar .btn,.tpm-bar button{flex:1;justify-content:center}.tpm-top .btns button{flex:1}.tpm-top .btns{flex:1 1 100%}.tpm-phone iframe{height:640px}}
.mn-tp{display:flex;align-items:center;gap:10px;margin:0 0 8px;padding:10px 12px;border-radius:14px;border:1px solid var(--bd);background:linear-gradient(135deg,var(--acl),transparent);color:var(--tx);text-decoration:none;cursor:pointer;width:100%;text-align:left;font:inherit}
.mn-tp:hover{border-color:var(--ac)}.mn-tp>i{flex:0 0 auto;width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:linear-gradient(135deg,var(--ac),var(--ac2,var(--ac)));color:#fff;font-style:normal}
.mn-tp span{display:grid;min-width:0;flex:1}.mn-tp b{font-size:14px}.mn-tp small{font-size:12px;color:var(--mut)}`;
    document.head.appendChild(s);
  }

  // ---------- разметка ----------
  const cnt = (v, max) => `<span class="tpm-cnt" data-cnt-max="${max}">${[...String(v || "")].length} / ${max}</span>`;
  function listHTML(k, max, ml, ph) {
    const a = P.D[k];
    return `<div data-list="${k}">${a.map((x, i) => `<div class="tpm-row"><input type="text" data-li="${k}" data-i="${i}" maxlength="${ml}" value="${E(x)}" placeholder="${E(ph)}" aria-label="${k === "results" ? "Результат" : "Формат"} ${i + 1}"><button type="button" class="tpm-del" data-del="${k}" data-i="${i}" aria-label="Удалить строку" title="Удалить">✕</button></div>`).join("")}
      ${a.length < max ? `<button type="button" class="tpm-add" data-add="${k}">+ Добавить строку</button>` : `<div class="tpm-hint">Не больше ${max} строк.</div>`}</div>`;
  }
  function revHTML() {
    const a = P.D.reviews;
    return `<div data-list="reviews">${a.map((r, i) => `<div class="tpm-rv"><div class="tpm-two"><input type="text" data-rv="who" data-i="${i}" maxlength="${LIM.who}" value="${E(r.who)}" placeholder="Мама ученицы 11 кл." aria-label="Кто оставил отзыв ${i + 1}"><input type="month" data-rv="date" data-i="${i}" value="${E((r.date || "").slice(0, 7))}" aria-label="Месяц отзыва ${i + 1}"><button type="button" class="tpm-del" data-del="reviews" data-i="${i}" aria-label="Удалить отзыв" title="Удалить">✕</button></div>
      <textarea data-rv="text" data-i="${i}" maxlength="${LIM.review}" placeholder="Текст отзыва" aria-label="Текст отзыва ${i + 1}">${E(r.text)}</textarea></div>`).join("")}
      ${a.length < LIM.reviews ? `<button type="button" class="tpm-add" data-add="reviews">+ Добавить отзыв</button>` : `<div class="tpm-hint">Не больше ${LIM.reviews} отзывов.</div>`}</div>`;
  }
  function photoHTML() {
    const ph = P.page && P.page.photo, D = P.D, ini = ((D.first || "")[0] || "") + (!D.firstOnly && D.last ? D.last[0] : "");
    return `<div class="tpm-photo" id="tpPh"><div class="pv">${ph ? `<img src="${E(ph)}" alt="">` : E(ini.toUpperCase() || "?")}</div><div>
      <label class="btn" style="display:inline-flex;cursor:pointer">${ph ? "Заменить фото" : "Загрузить фото"}<input type="file" id="tpPhoto" accept="image/jpeg,image/png,image/webp" style="position:absolute;opacity:0;width:1px;height:1px"></label>
      ${ph ? `<button type="button" id="tpPhDel">Убрать</button>` : ""}<div class="tpm-hint">JPEG, PNG или WebP, до 2 МБ. Квадратное фото лица смотрится лучше всего.${P.page ? "" : " Фото можно добавить после первого сохранения."}</div></div></div>`;
  }
  function topHTML() {
    const pg = P.page, on = !!(pg && pg.published);
    return `<div class="tpm-top"><span class="tpm-st${on ? "" : " off"}"><i></i>${on ? "Опубликована" : pg ? "Черновик" : "Ещё не создана"}</span>
      <span class="tpm-url">${pg ? (on ? `<a href="${E(pg.url)}" target="_blank" rel="noopener">${E(pg.url)}</a>` : E(pg.url)) : E(url())}${pg && on ? ` · просмотров: ${pg.views}` : ""}</span>
      <span class="btns"><button type="button" id="tpCopy"${pg ? "" : " disabled"}>Скопировать ссылку</button><button type="button" id="tpShare"${pg ? "" : " disabled"}>Поделиться</button></span>
      <label class="tpm-sw"><input type="checkbox" id="tpPub"${P.D.published ? " checked" : ""}><b aria-hidden="true"></b>Опубликовать</label></div>`;
  }
  function formHTML() {
    const D = P.D;
    const chips = SUBJ.map(([s, lab, items]) => `<div class="tpm-chips"><b>${E(lab)}</b>${items.map(([k, l]) => `<button type="button" class="tpm-chip" data-sub="${k}" aria-pressed="${D.subjects.includes(k)}">${E(l)}</button>`).join("")}</div>`).join("")
      + `<div class="tpm-chips"><b>Классы</b>${GRADES.map((g) => `<button type="button" class="tpm-chip" data-gr="${g}" aria-pressed="${D.grades.includes(g)}">${g}</button>`).join("")}</div>`;
    const mains = [...new Set(D.subjects.map((k) => SUBJ.find((x) => x[2].some((y) => y[0] === k))[0]))];
    return `<div class="tpm-box"><h4>Адрес страницы</h4>
      <div class="tpm-slug"><span>${E(P.base.replace(/^https?:\/\//, ""))}</span><input type="text" id="tpSlug" value="${E(D.slug)}" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="anna-math" aria-label="Адрес страницы"></div>
      <div class="tpm-hint${P.slugMsg ? (P.slugOk ? " ok" : " bad") : ""}" id="tpSlugMsg">${E(P.slugMsg || "Латинские буквы, цифры и дефис, 3–30 символов. Если поменять адрес, старая ссылка перестанет работать.")}</div></div>
    <div class="tpm-box"><h4>Кто вы</h4>${photoHTML()}
      <div class="tpm-two" style="margin-top:12px"><div><label class="l" for="tpFirst">Имя</label><input type="text" id="tpFirst" maxlength="40" value="${E(D.first)}" autocomplete="given-name"></div><div><label class="l" for="tpLast">Фамилия</label><input type="text" id="tpLast" maxlength="40" value="${E(D.last)}" autocomplete="family-name"></div></div>
      <label class="tpm-ck"><input type="checkbox" id="tpFirstOnly"${D.firstOnly ? " checked" : ""}>Показывать только имя</label>
      <label class="l" for="tpHead">Заголовок ${cnt(D.headline, LIM.headline)}</label><input type="text" id="tpHead" maxlength="${LIM.headline}" value="${E(D.headline)}" placeholder="Готовлю к ЕГЭ профиль и ОГЭ через понимание">
      <label class="l" for="tpAbout">О себе ${cnt(D.about, LIM.about)}</label><textarea id="tpAbout" maxlength="${LIM.about}" placeholder="Образование, опыт, как вы строите занятия. Пустая строка — новый абзац.">${E(D.about)}</textarea>
      <label class="l" for="tpExp">Опыт преподавания, лет</label><input type="number" id="tpExp" min="0" max="60" step="1" inputmode="numeric" value="${E(D.exp)}" style="max-width:140px"></div>
    <div class="tpm-box"><h4>Предметы и экзамены</h4>${chips}
      <label class="l" for="tpMain">Основной предмет <small style="font-weight:400;color:var(--mut)">— задаёт оформление страницы</small></label><select id="tpMain">${(mains.length ? mains : ["math", "rus", "inf"]).map((s) => `<option value="${s}"${(D.main || mains[0]) === s ? " selected" : ""}>${SUBJ_RU[s]}</option>`).join("")}</select></div>
    <div class="tpm-box"><h4>Результаты учеников <small>до ${LIM.results}</small></h4>${listHTML("results", LIM.results, LIM.result, "Ученица сдала ЕГЭ профиль на 94")}</div>
    <div class="tpm-box"><h4>Форматы и цены <small>до ${LIM.formats}</small></h4><p class="tpm-hint" style="margin:0 0 8px">Части строки разделяйте точкой «·» — цена выделится сама.</p>${listHTML("formats", LIM.formats, LIM.format, "Индивидуально онлайн · 60 мин · 2000 ₽")}</div>
    <div class="tpm-box"><h4>Отзывы <small>до ${LIM.reviews}</small></h4><p class="tpm-note warn">Публикуйте отзыв, только если автор разрешил. Не указывайте фамилии и контакты учеников и родителей.</p>${revHTML()}</div>
    <div class="tpm-box"><h4>Контакты</h4>
      <label class="l" for="tpTg">Telegram</label><input type="text" id="tpTg" maxlength="45" value="${E(D.tg)}" placeholder="@username" autocapitalize="off" spellcheck="false">
      <label class="l" for="tpPhone">Телефон / WhatsApp <small style="font-weight:400;color:var(--mut)">— необязательно</small></label><input type="tel" id="tpPhone" maxlength="24" value="${E(D.phone)}" placeholder="+7 999 123-45-67" autocomplete="tel">
      <label class="tpm-ck"><input type="checkbox" id="tpWa"${D.wa ? " checked" : ""}>Есть WhatsApp на этом номере</label>
      <p class="tpm-note warn" id="tpPhWarn"${D.phone ? "" : " hidden"}>Номер увидят все, кто откроет страницу, — в том числе на Авито и в соцсетях.</p>
      <label class="l" for="tpEmail">Почта <small style="font-weight:400;color:var(--mut)">— необязательно, тоже будет видна всем</small></label><input type="email" id="tpEmail" maxlength="254" value="${E(D.email)}" placeholder="name@mail.ru" autocomplete="email">
      <p class="tpm-hint">Кнопка «Записаться» ведёт в Telegram, а если его нет — к контактам. Формы заявки на странице нет: личные данные посетителей не собираются.</p></div>`;
  }
  function draw() {
    const ov = document.getElementById("tpm"); if (!ov) return;
    ov.innerHTML = `<div class="tpm"><div class="tpm-h"><div class="tpm-hd"><h3 id="tpmT">Моя страница репетитора</h3><p class="tpm-sub">Публичная страница для родителей и учеников — отправьте ссылку или разместите на Авито и в соцсетях.</p></div><button type="button" class="tpm-x" aria-label="Закрыть">×</button></div>
      ${P.D ? topHTML() + `<div class="tpm-tabs" role="group" aria-label="Вид"><button type="button" data-v="form" aria-pressed="${P.view === "form"}">Анкета</button><button type="button" data-v="pv" aria-pressed="${P.view === "pv"}">Предпросмотр</button></div>
      <div class="tpm-g" data-v="${P.view}"><form class="tpm-f" novalidate>${formHTML()}</form><div class="tpm-pvw"><div class="tpm-pvh"><b>Так увидят посетители</b><small>обновляется сразу</small></div><div class="tpm-phone"><iframe id="tpFrame" title="Предпросмотр страницы" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe></div></div></div>
      <div id="tpErr">${P.err ? `<div class="tpm-err" role="alert">${E(P.err)}</div>` : ""}</div>
      <div class="tpm-bar"><span class="tpm-svt" id="tpSv">${P.dirty ? "Есть несохранённые изменения" : P.page ? "Все изменения сохранены" : ""}</span>${P.page ? `<a class="btn" href="${E(P.page.url)}" target="_blank" rel="noopener"${P.page.published ? "" : " hidden"}>Открыть страницу</a>` : ""}<button type="button" class="pri" id="tpSave"${P.busy ? " disabled" : ""}>${P.busy ? "Сохраняю…" : "Сохранить"}</button></div>`
      : `<div class="tpm-box" style="margin-top:14px">${P.err ? `<div class="tpm-err">${E(P.err)}</div>` : "Загружаю…"}</div>`}</div>`;
    bind(); if (P.D) preview(0);
  }
  const setSv = () => { const s = document.getElementById("tpSv"); if (s) s.textContent = P.dirty ? "Есть несохранённые изменения" : P.page ? "Все изменения сохранены" : ""; };
  const setErr = (m) => { P.err = m || ""; const e = document.getElementById("tpErr"); if (e) e.innerHTML = P.err ? `<div class="tpm-err" role="alert">${E(P.err)}</div>` : ""; if (P.err && e) e.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
  function touch() { P.dirty = true; setSv(); preview(); }

  // ---------- события ----------
  function bind() {
    const ov = document.getElementById("tpm"), $ = (s) => ov.querySelector(s);
    $(".tpm-x").onclick = close;
    if (!P.D) return;
    ov.querySelectorAll(".tpm-tabs button").forEach((b) => (b.onclick = () => { P.view = b.dataset.v; ov.querySelector(".tpm-g").dataset.v = P.view; ov.querySelectorAll(".tpm-tabs button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); if (P.view === "pv") preview(0); }));
    const f = $("form"); f.onsubmit = (e) => { e.preventDefault(); save(); };
    const D = P.D, val = { tpFirst: "first", tpLast: "last", tpHead: "headline", tpAbout: "about", tpExp: "exp", tpTg: "tg", tpPhone: "phone", tpEmail: "email" };
    for (const [id, k] of Object.entries(val)) { const el = $("#" + id); el.oninput = () => { D[k] = el.value; const c = el.previousElementSibling && el.previousElementSibling.querySelector && el.previousElementSibling.querySelector(".tpm-cnt"); if (c) c.textContent = `${[...el.value].length} / ${c.dataset.cntMax}`; if (k === "phone") $("#tpPhWarn").hidden = !el.value.trim(); if ((k === "first" || k === "last") && !P.page && !P.slugTouched) { D.slug = translit(D.first + " " + (D.last || "")); $("#tpSlug").value = D.slug; checkSlug(); } touch(); }; }
    $("#tpFirstOnly").onchange = (e) => { D.firstOnly = e.target.checked; touch(); };
    $("#tpWa").onchange = (e) => { D.wa = e.target.checked; touch(); };
    $("#tpMain").onchange = (e) => { D.main = e.target.value; touch(); };
    $("#tpSlug").oninput = (e) => { P.slugTouched = true; const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); if (v !== e.target.value) e.target.value = v; D.slug = v; checkSlug(); touch(); };
    ov.querySelectorAll("[data-sub]").forEach((b) => (b.onclick = () => { const k = b.dataset.sub, on = !D.subjects.includes(k); D.subjects = on ? D.subjects.concat(k) : D.subjects.filter((x) => x !== k); b.setAttribute("aria-pressed", String(on)); redrawMain(); touch(); }));
    ov.querySelectorAll("[data-gr]").forEach((b) => (b.onclick = () => { const g = +b.dataset.gr, on = !D.grades.includes(g); D.grades = on ? D.grades.concat(g).sort((a, c) => a - c) : D.grades.filter((x) => x !== g); b.setAttribute("aria-pressed", String(on)); touch(); }));
    f.addEventListener("input", (e) => { const t = e.target;
      if (t.dataset.li) { D[t.dataset.li][+t.dataset.i] = t.value; touch(); }
      if (t.dataset.rv) { D.reviews[+t.dataset.i][t.dataset.rv] = t.value; touch(); } });
    f.addEventListener("click", (e) => { const a = e.target.closest("[data-add],[data-del]"); if (!a) return; e.preventDefault();
      const k = a.dataset.add || a.dataset.del;
      if (a.dataset.add) D[k].push(k === "reviews" ? { who: "", text: "", date: "" } : "");
      else { D[k].splice(+a.dataset.i, 1); if (k !== "reviews" && !D[k].length) D[k].push(""); }
      const box = f.querySelector(`[data-list="${k}"]`), tmp = document.createElement("div");
      tmp.innerHTML = k === "reviews" ? revHTML() : listHTML(k, LIM[k], k === "results" ? LIM.result : LIM.format, k === "results" ? "Ученица сдала ЕГЭ профиль на 94" : "Индивидуально онлайн · 60 мин · 2000 ₽");
      box.replaceWith(tmp.firstElementChild);
      if (a.dataset.add) { const ins = f.querySelectorAll(`[data-list="${k}"] ${k === "reviews" ? "[data-rv=who]" : "input"}`); const last = ins[ins.length - 1]; if (last) last.focus(); }
      touch(); });
    $("#tpPub").onchange = (e) => { D.published = e.target.checked; save(e.target.checked ? "Страница опубликована" : "Страница снята с публикации"); };
    $("#tpSave").onclick = () => save();
    const cp = $("#tpCopy"); if (cp) cp.onclick = copy;
    const sh = $("#tpShare"); if (sh) sh.onclick = share;
    bindPhoto();
  }
  function bindPhoto() {
    const ov = document.getElementById("tpm"), inp = ov.querySelector("#tpPhoto"), del = ov.querySelector("#tpPhDel");
    if (inp) inp.onchange = () => { const f = inp.files && inp.files[0]; inp.value = ""; if (f) upload(f); };
    if (del) del.onclick = async () => { try { const r = await api("DELETE", "/api/tpage/photo"); P.page = r.page; redrawPhoto(); preview(0); say("Фото убрано"); } catch (e) { setErr(e.message); } };
  }
  function redrawPhoto() { const el = document.getElementById("tpPh"); if (!el) return; const t = document.createElement("div"); t.innerHTML = photoHTML(); el.replaceWith(t.firstElementChild); bindPhoto(); }
  function redrawMain() {
    const sel = document.getElementById("tpMain"); if (!sel) return; const D = P.D;
    const mains = [...new Set(D.subjects.map((k) => SUBJ.find((x) => x[2].some((y) => y[0] === k))[0]))];
    if (mains.length && !mains.includes(D.main)) D.main = mains[0];
    sel.innerHTML = (mains.length ? mains : ["math", "rus", "inf"]).map((s) => `<option value="${s}"${(D.main || mains[0]) === s ? " selected" : ""}>${SUBJ_RU[s]}</option>`).join("");
  }
  function checkSlug() {
    clearTimeout(P.slT); const s = P.D.slug, msg = document.getElementById("tpSlugMsg");
    const show = (t, ok) => { P.slugMsg = t; P.slugOk = ok; if (msg) { msg.textContent = t; msg.className = "tpm-hint " + (ok ? "ok" : "bad"); } };
    if (s.length < 3) return show("Адрес — от 3 до 30 символов", false);
    P.slT = setTimeout(async () => { try { const r = await api("GET", "/api/tpage/slug?s=" + encodeURIComponent(s)); if (r.slug !== P.D.slug) return; show(r.ok ? "Адрес свободен: " + P.base + r.slug : r.reason, r.ok); } catch (e) {} }, 350);
  }

  // ---------- предпросмотр ----------
  function preview(delay = 450) {
    clearTimeout(P.pvT);
    P.pvT = setTimeout(async () => {
      const fr = document.getElementById("tpFrame"); if (!fr || !P.D) return;
      const seq = ++P.pvSeq;
      try { const r = await api("POST", "/api/tpage/preview", body()); if (seq !== P.pvSeq) return;
        const y = (() => { try { return fr.contentWindow.scrollY; } catch (e) { return 0; } })();
        fr.srcdoc = r.html; fr.onload = () => { try { fr.contentWindow.scrollTo(0, y); } catch (e) {} };
      } catch (e) {}
    }, delay);
  }

  // ---------- сохранение, фото, ссылка ----------
  async function save(okMsg) {
    if (P.busy) return; P.busy = true; setErr("");
    const b = document.getElementById("tpSave"); if (b) { b.disabled = true; b.textContent = "Сохраняю…"; }
    try {
      const r = await api("POST", "/api/tpage", body()); P.page = r.page; P.D.published = !!r.page.published; P.dirty = false; P.slugTouched = true;
      P.busy = false; draw(); say(okMsg || "Страница сохранена");
      if (typeof W.render === "function") try { W.render(); } catch (e) {}
    } catch (e) {
      P.busy = false; if (b) { b.disabled = false; b.textContent = "Сохранить"; }
      const pub = document.getElementById("tpPub"); if (pub && P.page) { P.D.published = !!P.page.published; pub.checked = P.D.published; } else if (pub) { P.D.published = false; pub.checked = false; }
      setErr(e.message || "Не сохранилось");
    }
  }
  /** уменьшаем фото до 800 px и пересохраняем — так убираются метаданные (геометка) и файл весит меньше */
  async function shrink(file) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      const k = Math.min(1, 800 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((res) => c.toBlob(res, "image/webp", 0.86));
      if (blob && blob.type === "image/webp") return blob;
      return await new Promise((res) => c.toBlob(res, "image/jpeg", 0.88));
    } catch (e) { return file; }
  }
  async function upload(file) {
    setErr("");
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setErr("Фото — только JPEG, PNG или WebP");
    if (!P.page || P.dirty) { await save("Страница сохранена"); if (!P.page || P.err) return; }
    const blob = await shrink(file);
    if (blob.size > 2 * 1024 * 1024) return setErr("Фото — не больше 2 МБ");
    try {
      const r = await fetch("/api/tpage/photo", { method: "POST", credentials: "same-origin", headers: { "content-type": blob.type, "x-requested-with": "tutor" }, body: blob });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Фото не загрузилось");
      P.page = j.page; redrawPhoto(); preview(0); say("Фото загружено");
    } catch (e) { setErr(e.message); }
  }
  async function copy() {
    if (!P.page) return; const u = P.page.url;
    try { await navigator.clipboard.writeText(u); say("Ссылка скопирована"); }
    catch (e) { const t = document.createElement("textarea"); t.value = u; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); say("Ссылка скопирована"); } catch (x) { prompt("Скопируйте ссылку:", u); } t.remove(); }
    if (!P.page.published) say("Ссылка скопирована. Страница ещё не опубликована — включите «Опубликовать».");
  }
  async function share() {
    if (!P.page) return; const D = P.D, name = D.firstOnly || !D.last ? D.first : D.first + " " + D.last;
    if (navigator.share) { try { await navigator.share({ title: name + " — репетитор", text: D.headline || "Моя страница репетитора", url: P.page.url }); } catch (e) {} }
    else copy();
  }

  // ---------- открыть / закрыть ----------
  function onKey(e) { if (e.key === "Escape" && P.open) close(); }
  function close() {
    if (P.dirty && !confirm("Есть несохранённые изменения. Закрыть без сохранения?")) return;
    P.open = false; const ov = document.getElementById("tpm"); if (ov) ov.remove(); document.removeEventListener("keydown", onKey);
    document.documentElement.style.overflow = ""; if (P.lastFocus && P.lastFocus.focus) try { P.lastFocus.focus(); } catch (e) {}
  }
  W.tpageOpen = async function () {
    if (typeof W.isStudent === "function" && W.isStudent()) { say("Страница репетитора — для аккаунтов репетиторов"); return; }
    if (typeof W.navMenu === "function") try { W.navMenu(0); } catch (e) {}
    if (typeof W.wnMark === "function") W.wnMark("tpage");
    css(); P.open = true; P.err = ""; P.view = "form"; P.lastFocus = document.activeElement;
    let ov = document.getElementById("tpm");
    if (!ov) { ov = document.createElement("div"); ov.id = "tpm"; ov.className = "tpm-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "tpmT"); document.body.appendChild(ov);
      ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); }); document.addEventListener("keydown", onKey); }
    document.documentElement.style.overflow = "hidden";
    if (!P.D) { draw(); }
    try {
      const r = await api("GET", "/api/tpage"); P.base = r.base; P.page = r.page;
      if (!P.D || !P.dirty) { P.D = r.page ? fromPage(r.page) : blank(r.account); P.dirty = false; P.slugMsg = ""; P.slugTouched = !!r.page; if (!r.page) P.D.slug = translit(P.D.first + " " + P.D.last); }
    } catch (e) { P.err = e.message || "Не загрузилось"; }
    draw(); const x = ov.querySelector(P.D ? "#tpSlug" : ".tpm-x"); if (x && !P.page) x.focus(); else { const c = ov.querySelector(".tpm-x"); if (c) c.focus(); }
    if (P.D && !P.page && P.D.slug) checkSlug();
  };
  css();
})();
