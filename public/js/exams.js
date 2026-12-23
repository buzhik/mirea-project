/* v120: предметы и экзамены. Математика — ege / base / oge, русский язык — rege (ЕГЭ) / roge (ОГЭ).
   Предмет выбирается переключателем в шапке (и в меню разделов); хранится в браузере и в аккаунте (kv "subject").
   Серверная копия списка — server/src/exams.js. */
(function () {
  "use strict";
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const SUBJECTS = { math: { name: "Математика", short: "Математика", sym: "∑", kick: "Подготовка к ОГЭ и ЕГЭ" }, rus: { name: "Русский язык", short: "Русский", sym: "Аа", kick: "Русский язык · ОГЭ и ЕГЭ" }, inf: { name: "Информатика", short: "Информатика", sym: "</>", kick: "Информатика · ОГЭ и ЕГЭ" } };
  const EXAMS = {
    ege: { subj: "math", name: "ЕГЭ профиль", short: "ЕГЭ", nums: 19, part1: (n) => n <= 12, idp: "E", grade: 11 }, // v149: структура ФИПИ 2027 (= 2026)
    base: { subj: "math", name: "ЕГЭ база", short: "ЕГЭ база", nums: 21, part1: () => true, idp: "B", grade: 11 },
    oge: { subj: "math", name: "ОГЭ", short: "ОГЭ", nums: 25, part1: (n) => n <= 19, idp: "O", grade: 9 },
    rege: { subj: "rus", name: "ЕГЭ русский", short: "ЕГЭ", nums: 27, part1: (n) => n <= 26, idp: "RE", grade: 11, essay: [27], time: "3 ч 30 мин", max: 50 },
    iege: { subj: "inf", name: "ЕГЭ информатика", short: "ЕГЭ", nums: 27, part1: () => true, idp: "IE", grade: 11, time: "3 ч 55 мин", max: 29 },
    ioge: { subj: "inf", name: "ОГЭ информатика", short: "ОГЭ", nums: 16, part1: (n) => n <= 12, idp: "IO", grade: 9, time: "2 ч 30 мин", max: 21 }, // v133
    roge: { subj: "rus", name: "ОГЭ русский", short: "ОГЭ", nums: 13, part1: (n) => n >= 2 && n <= 12, idp: "RO", grade: 9, essay: [1, 13], time: "3 ч 55 мин", max: 37 },
  };
  const IDS = Object.keys(EXAMS);
  const SUBJ_OK = (s) => (s === "rus" || s === "inf" ? s : "math");
  let subj = SUBJ_OK(ls.get("tj_subj"));
  const examsOf = (s) => IDS.filter((k) => EXAMS[k].subj === s);
  const dflt = (s) => (s === "rus" ? "rege" : s === "inf" ? "iege" : "ege");
  const W = window;
  W.EXAMS = EXAMS; W.SUBJECTS = SUBJECTS;
  W.SUBJ = () => subj;
  W.rusOn = () => subj === "rus";
  W.infOn = () => subj === "inf";
  W.subjExams = () => examsOf(subj);
  /** Экзамен текущего предмета: cur, если он подходит, иначе экзамен по умолчанию (ЕГЭ профиль / ЕГЭ русский) */
  W.examFor = (cur) => (EXAMS[cur] && EXAMS[cur].subj === subj ? cur : dflt(subj));
  W.examName = (e) => (EXAMS[e] || EXAMS.ege).name;
  W.examShort = (e) => (EXAMS[e] || EXAMS.ege).short;
  W.examOfId = (id) => { const s = String(id || "").toUpperCase(); return s.startsWith("IO") ? "ioge" : s.startsWith("IE") ? "iege" : s.startsWith("RE") ? "rege" : s.startsWith("RO") ? "roge" : s[0] === "O" ? "oge" : s[0] === "B" ? "base" : "ege"; };
  W.examSubj = (e) => (EXAMS[e] || EXAMS.ege).subj;
  W.isPart1 = (e, n) => (EXAMS[e] || EXAMS.ege).part1(+n);

  function applyAttr() { document.documentElement.dataset.subj = subj; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = subj === "rus" ? "#7A1F2B" : subj === "inf" ? "#0B2A1D" : "#5A46DE"; }
  applyAttr();
  async function save(s) { ls.set("tj_subj", s); try { if (typeof kvSet === "function") await kvSet("subject", s); } catch (e) {} }
  /** Переключить предмет; перерисовывает текущий раздел */
  // v127: переход между предметами — «алфавит»: по экрану рассыпаются буквы А–Я (в русский) или цифры и знаки (в математику),
  // в середине меняется предмет, затем буквы осыпаются и открывается новая «вселенная».
  let fxBusy = false;
  const RM = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  function swap(s) {
    subj = s; applyAttr(); save(s);
    try { document.dispatchEvent(new CustomEvent("subject", { detail: { subj } })); } catch (e) {}
    try { W.render(); } catch (e) {}
    try { scrollTo({ top: 0 }); } catch (e) {}
  }
  // информатика — «терминал»: печатаются команды и бежит строка загрузки
  async function terminal() {
    const ov = document.createElement("div"); ov.className = "sj-fx sj-term"; ov.setAttribute("aria-hidden", "true");
    ov.innerHTML = `<div class="tm"><div class="tm-bar"><i></i><i></i><i></i><span>scorly — bash</span></div><pre class="tm-b"></pre></div>`;
    document.body.appendChild(ov);
    const pre = ov.querySelector(".tm-b"), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: "forwards" }).finished;
    const type = async (pfx, txt, sp) => { const line = document.createElement("div"); line.innerHTML = `<b>${pfx}</b><span></span><u></u>`; pre.appendChild(line); const t = line.querySelector("span"); for (const ch of txt) { t.textContent += ch; await wait(sp); } line.querySelector("u").remove(); };
    await type("scorly@ege:~$ ", "cd informatika", 22);
    await type("scorly@ege:~/informatika$ ", "python3 start.py", 20);
    const bar = document.createElement("div"); bar.className = "tm-p"; pre.appendChild(bar);
    for (let k = 0; k <= 20; k++) { bar.textContent = "[" + "█".repeat(k) + "·".repeat(20 - k) + "] " + k * 5 + "%"; await wait(14); }
    const ok = document.createElement("div"); ok.className = "tm-ok"; ok.textContent = "✓ Информатика готова. Удачи на КЕГЭ!"; pre.appendChild(ok);
    await wait(160); swap("inf");
    await ov.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.03)" }], { duration: 360, easing: "ease-in", fill: "forwards" }).finished;
    ov.remove();
  }
  async function alphabet(s) {
    if (s === "inf") return terminal();
    const dark = document.documentElement.dataset.theme === "dark", R = s === "rus";
    const ov = document.createElement("div"); ov.className = "sj-fx"; ov.setAttribute("aria-hidden", "true");
    ov.style.background = R ? (dark ? "repeating-linear-gradient(transparent 0 27px,rgba(217,182,118,.08) 27px 28px),#17110F" : "repeating-linear-gradient(transparent 0 27px,rgba(122,31,43,.11) 27px 28px),#F7F1E6") : "linear-gradient(160deg,#5A46DE,#3E6BE3)";
    ov.style.color = R ? (dark ? "#E3A08F" : "#7A1F2B") : "#fff";
    const L = R ? "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ" : "0123456789+−×÷=√π∑∫∞<>%≈≠°xyz∠△";
    ov.innerHTML = `<div class="lt${R ? "" : " m"}">${[...L].slice(0, 35).map((c) => `<span>${c}</span>`).join("")}</div>`;
    document.body.appendChild(ov);
    const sp = [...ov.querySelectorAll("span")];
    ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: "forwards" });
    await Promise.all(sp.map((e, k) => e.animate([{ opacity: 0, transform: "translateY(-34px) rotate(-12deg)" }, { opacity: 1, transform: "none" }], { duration: 340, delay: k * 13, easing: "cubic-bezier(.2,.9,.3,1.3)", fill: "backwards" }).finished));
    swap(s);
    sp.forEach((e, k) => e.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(44px) scale(.6)" }], { duration: 320, delay: (k % 7) * 18, easing: "ease-in", fill: "forwards" }));
    await ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 90, fill: "forwards" }).finished;
    ov.remove();
  }
  W.subjSet = function (s, opts) {
    s = SUBJ_OK(s); if (s === subj && !(opts && opts.force)) return;
    if ((opts && opts.quiet) || RM() || !document.body || !document.body.animate) return swap(s);
    if (fxBusy) return; fxBusy = true;
    alphabet(s).catch(() => { if (subj !== s) swap(s); document.querySelectorAll(".sj-fx").forEach((x) => x.remove()); }).finally(() => { fxBusy = false; });
  };
  // предмет из аккаунта (если на другом устройстве выбрали другой)
  addEventListener("load", async () => { try { if (typeof kvGet !== "function") return; const v = await kvGet("subject"); if ((v === "rus" || v === "math" || v === "inf") && v !== subj) W.subjSet(v, { quiet: true }); } catch (e) {} });

  // ---------- переключатель в шапке ----------
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  W.subjSwitchHTML = (cls) => `<div class="${cls || "sj"}" role="radiogroup" aria-label="Предмет">${Object.entries(SUBJECTS).map(([k, v]) => `<button type="button" role="radio" aria-checked="${k === subj}" class="${k === subj ? "on" : ""}" onclick="subjSet('${k}')" title="${E(v.name)}"><i>${E(v.sym)}</i><span>${E(v.short)}</span></button>`).join("")}</div>`;
  function mount() {
    const brand = document.querySelector(".brand"); if (!brand) return;
    let el = document.getElementById("sjw");
    if (!el) { el = document.createElement("div"); el.id = "sjw"; const acct = document.getElementById("acct"); if (acct) brand.insertBefore(el, acct); else brand.appendChild(el); }
    const html = W.subjSwitchHTML("sj"); if (el.innerHTML !== html) el.innerHTML = html;
  }
  function hook() {
    if (typeof W.render !== "function" || W.render.__sj) return;
    const old = W.render; W.render = function () { const x = old.apply(this, arguments); try { mount(); } catch (e) {} return x; }; Object.assign(W.render, old); W.render.__sj = 1;
  }
  hook(); addEventListener("load", () => { hook(); mount(); });
  try { mount(); } catch (e) {}

  const css = `
  .sj{display:inline-flex;align-items:center;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:3px;backdrop-filter:blur(6px);margin-left:auto;flex:0 0 auto}
  .sj button{border:0;background:transparent;color:#fff;opacity:.85;padding:5px 12px;border-radius:999px;font:650 13px/1.2 var(--f-ui);display:inline-flex;align-items:center;gap:6px;cursor:pointer;transition:background .25s var(--ease),color .25s,opacity .25s,transform .25s var(--spring)}
  .sj button i{font-style:normal;font-family:Georgia,"Times New Roman",serif;font-size:13px;opacity:.9}
  .sj button:hover{opacity:1;background:rgba(255,255,255,.12)}
  .sj button.on{background:#fff;color:var(--ac);opacity:1;box-shadow:0 4px 14px rgba(0,0,0,.18)}
  .sj button.on i{opacity:1}
  .brand{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  #sjw{display:contents}
  @media (max-width:640px){.sj button span{display:none}.sj button{padding:6px 10px}.sj button i{font-size:14px}}
  /* v126: на телефоне надпись раздела («Обзор ⌄») не помещается рядом с переключателем — убираем её, разделы открываются кнопкой меню */
  @media (max-width:560px){#crumb{display:none!important}.brand h1{flex:0 0 auto}.sj{margin-left:auto}}
  @media (max-width:380px){.sj button{padding:5px 7px}.sj button i{font-size:12.5px}.brand{gap:5px}#mnb{width:38px;height:38px}#thm{width:32px;height:32px}.acct a{font-size:11.5px;padding:4px 7px;letter-spacing:-.01em}}
  /* переключатель в меню разделов */
  .mn-sj{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 10px 4px}
  .mn-sj button{border:1.5px solid var(--bd);background:var(--card);color:var(--tx);border-radius:12px;padding:9px 10px;font:600 13px var(--f-ui);display:flex;align-items:center;gap:8px;cursor:pointer;transition:border-color .2s,background .2s}
  .mn-sj button i{font-style:normal;font-family:Georgia,serif;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;background:var(--acl);color:var(--ac);font-size:12px}
  .mn-sj button.on{border-color:var(--ac);background:var(--acl)}
  .mn-sj button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .mn-sj button{flex-direction:column;justify-content:center;gap:5px;padding:9px 2px;text-align:center}.mn-sj button span{font-size:11px;letter-spacing:-.02em;max-width:100%}
  .sj button i{white-space:nowrap}
  .sj-term{background:radial-gradient(900px 500px at 50% 40%,#0E3B2A,#06100B 70%)}
  .tm{width:min(560px,92vw);border-radius:14px;background:#0A1611;border:1px solid rgba(61,220,151,.28);box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 60px rgba(61,220,151,.12);overflow:hidden}
  .tm-bar{display:flex;align-items:center;gap:7px;padding:10px 14px;background:#0F1F18;border-bottom:1px solid rgba(61,220,151,.15);font:12px "DejaVu Sans Mono",ui-monospace,monospace;color:#7FA894}
  .tm-bar i{width:11px;height:11px;border-radius:50%;background:#FF5F57}.tm-bar i:nth-child(2){background:#FEBC2E}.tm-bar i:nth-child(3){background:#28C840}.tm-bar span{margin-left:8px}
  .tm-b{margin:0;padding:16px 18px 20px;min-height:150px;white-space:pre-wrap;word-break:break-word;font:clamp(12px,3.4vw,15px)/1.65 "DejaVu Sans Mono",ui-monospace,monospace;color:#CFF5E1}
  .tm-b b{color:#3DDC97;font-weight:700}.tm-p{color:#FFC857}.tm-ok{color:#3DDC97;font-weight:700;margin-top:4px}
  .tm-b u{display:inline-block;width:.6em;height:1.1em;background:#3DDC97;vertical-align:-.2em;text-decoration:none;animation:tmBl .8s steps(1) infinite}
  @keyframes tmBl{50%{opacity:0}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
