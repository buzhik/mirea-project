/* v135. «Прогноз балла»: виджет на главной ученика (по каждому предмету) и в карточке ученика у репетитора.
   Сервер (/api/forecast, server/src/forecast.js) считает прогноз по ДЗ, пробникам, сочинениям и разборам в банке;
   здесь — только отрисовка. Блок обновляет сам себя (без перерисовки всей страницы), поэтому главная не «моргает».
   Оформление — только переменными темы (--ac, --card, --bd…), поэтому одинаково живёт в «математике», «Словаре» и «Терминале». */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };
  const nf = (x) => String(Math.round(x * 10) / 10).replace(".", ",");
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const STUD = () => typeof W.isStudent === "function" && W.isStudent();
  const SUBJ = () => { try { return typeof W.SUBJ === "function" ? W.SUBJ() : "math"; } catch (e) { return "math"; } };
  const F = { d: {}, busy: {}, err: {}, sel: {} }; // ключ — «кто|предмет|экзамен»
  W.FC = F;
  const MOCKS = { ege: 1, rege: 1, roge: 1, iege: 1 };
  // пороги на шкале: ЕГЭ — минимумы (как в пробниках), ОГЭ и база — границы отметок
  const TICKS = { ege: [[27, "аттестат"], [40, "вуз"]], rege: [[24, "аттестат"], [36, "вуз"]], iege: [[40, "минимум"], [46, "вузы"]] };
  const MARKS = { oge: [8, 15, 22], ioge: [5, 11, 17], base: [7, 12, 17], roge: [15, 26, 33] };
  const title = (ex, n) => { try { const G = typeof GXS !== "undefined" ? GXS : W.GXS, s = (G && G[ex] && G[ex].spec) || []; const x = s.find((y) => y[0] == n); if (!x) return "Задание " + n; let t = String(x[1]).replace(/\s*\(развёрнутое\)/, ""); if (t.length > 56) t = t.split(":")[0]; return t; } catch (e) { return "Задание " + n; } };

  const key = (who, subj, ex) => (who || "me") + "|" + subj + "|" + (ex || "");
  async function load(who, subj, ex) {
    const k = key(who, subj, ex); if (F.busy[k]) return; F.busy[k] = 1;
    const q = new URLSearchParams({ subj }); if (ex) q.set("exam", ex); if (who) q.set("student", who);
    try { const r = await fetch("/api/forecast?" + q, { credentials: "same-origin", headers: { "x-requested-with": "tutor" } }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || "Ошибка " + r.status);
      F.d[k] = j; F.err[k] = ""; if (!ex) F.d[key(who, subj, j.exam)] = j; } catch (e) { F.err[k] = e.message || "Ошибка"; }
    F.busy[k] = 0; repaint(who, subj);
  }
  const boxId = (who, subj) => "fcBox-" + (who ? "s" + String(who).replace(/\W/g, "") : "me") + "-" + subj;
  function repaint(who, subj) {
    const el = document.getElementById(boxId(who, subj)); if (!el) return;
    const t = document.createElement("template"); t.innerHTML = html(who, subj); const n = t.content.firstElementChild; if (!n || el.isEqualNode(n)) return;
    el.replaceWith(n);
  }
  // через минуту после сдачи пробника или ДЗ прогноз должен обновиться — сбрасываем кэш при возврате на главную
  let lastHome = 0;
  function cur(who, subj) {
    const ex = F.sel[(who || "me") + "|" + subj] || "", k = key(who, subj, ex);
    if (!F.d[k] && !F.busy[k] && !F.err[k]) load(who, subj, ex);
    return { d: F.d[k], err: F.err[k], busy: !!F.busy[k] };
  }

  // ---------- отрисовка ----------
  const CONF = { low: ["мало данных", 1], mid: ["средняя точность", 2], high: ["высокая точность", 3] };
  function gauge(d) {
    const test = d.kind === "test", max = test ? 100 : d.max, S = d.score, P = d.primary;
    const pos = (v) => Math.max(0, Math.min(100, (v / max) * 100));
    // ЕГЭ — шкала тестовых баллов; ОГЭ и база — шкала первичных баллов с границами отметок
    const lo = test ? S.lo : P.lo, hi = test ? S.hi : P.hi, mid = test ? S.mean : P.mean;
    const ticks = test ? (TICKS[d.exam] || []).map(([v, s], i, A) => `<i class="${i && v - A[i - 1][0] < 15 ? "up" : ""}" style="left:${pos(v)}%"><em>${v} · ${E(s)}</em></i>`).join("")
      : (MARKS[d.exam] || []).map((v, i) => `<i style="left:${pos(v)}%"><em>«${i + 3}» ${v}</em></i>`).join("");
    return `<div class="pf-g" aria-hidden="true"><div class="pf-gt"><span class="pf-band" style="left:${pos(lo)}%;width:${Math.max(1.5, pos(hi) - pos(lo))}%"></span><span class="pf-dot" style="left:${pos(mid)}%"></span>${ticks}</div>
      <div class="pf-gl"><span>0</span><span>${max}</span></div></div>`;
  }
  function bars(d) {
    return `<div class="pf-nums" role="img" aria-label="Уровень по номерам">${d.nums.map((x) => { const pc = Math.round(x.p * 100), cl = !x.obs ? "nd" : x.p >= 0.75 ? "hi" : x.p >= 0.45 ? "md" : "lo";
      return `<span class="pf-nb ${cl}" title="№${x.n}: ${x.obs ? "≈" + pc + "% баллов · " + x.obs + " " + pl(x.obs, "задание", "задания", "заданий") : "нет данных — оценка по общему уровню"}"><i style="height:${Math.max(8, pc)}%"></i><b>${x.n}</b></span>`; }).join("")}</div>
      <div class="pf-lg"><span><i class="hi"></i>получается</span><span><i class="md"></i>через раз</span><span><i class="lo"></i>слабо</span><span><i class="nd"></i>нет данных</span></div>`;
  }
  function srcLine(d) {
    const s = d.sources || {}, a = [];
    if (s.hw) a.push(`${s.hw} ${pl(s.hw, "задание", "задания", "заданий")} из ДЗ`);
    if (s.mock) a.push(`${s.mock} ${pl(s.mock, "пробник", "пробника", "пробников")}`);
    if (s.essay) a.push(`${s.essay} ${pl(s.essay, "сочинение", "сочинения", "сочинений")}`);
    if (s.help) a.push(`${s.help} ${pl(s.help, "разбор", "разбора", "разборов")} в банке`);
    return a.length ? "По данным: " + a.join(" · ") : "Пока нет решённых работ по этому экзамену";
  }
  function topHTML(d, who) {
    if (!d.top || !d.top.length) return "";
    const test = d.kind === "test", stu = !who;
    return `<div class="pf-top"><div class="pf-th">Где больше всего баллов</div><div class="pf-tl">${d.top.map((x, i) => {
      const gain = test && x.gainScore > 0 ? `+${x.gainScore} ${pl(x.gainScore, "балл", "балла", "баллов")}` : `+${nf(x.gain)} перв.`;
      return `<div class="pf-t" style="--i:${i}"><span class="pf-tn">${x.n}</span><div class="pf-tb"><b>${E(title(d.exam, x.n))}</b><span>${x.obs ? `сейчас ≈ ${Math.round(x.p * 100)}% · ${x.obs} ${pl(x.obs, "задание", "задания", "заданий")}` : stu ? "ещё не решал — проверь себя" : "нет данных — оценка по общему уровню"}</span></div><span class="pf-gain">${gain}</span>
        ${stu ? `<div class="pf-ta"><button onclick="fcTheory('${d.exam}',${x.n})">Теория</button><button class="pri" onclick="fcBank('${d.exam}',${x.n})">Решать задания</button></div>` : ""}</div>`; }).join("")}</div></div>`;
  }
  function html(who, subj) {
    const id = boxId(who, subj), { d, err, busy } = cur(who, subj), stu = !who;
    const head = `<div class="pf-h"><div><span class="pf-k">${svgI}Прогноз балла</span>${d ? `<div class="pf-sub">${E(d.name)} · ${srcLine(d)}</div>` : ""}</div>${d ? exSw(d, who, subj) : ""}</div>`;
    if (!d) return `<section class="pf card${err ? "" : " pf-sk"}" id="${id}" aria-busy="${!err}">${head}${err ? `<div class="mut">⚠️ ${E(err)} <button onclick="fcRetry('${who || ""}','${subj}')">Повторить</button></div>` : `<div class="pf-skb"></div>`}</section>`;
    const test = d.kind === "test", S = d.score, [ct, cl] = CONF[d.confidence] || CONF.low, low = d.confidence === "low";
    const big = test ? `<b class="pf-num">${S.mean}</b><span class="pf-of">из 100</span>` : `<b class="pf-num m${S.mean}">«${S.mean}»</b><span class="pf-of">${nf(d.primary.mean)} из ${d.max} перв.</span>`;
    const rng = test ? (S.lo === S.hi ? `около ${S.mean}` : `от ${S.lo} до ${S.hi}`) : S.lo === S.hi ? `скорее всего «${S.mean}»` : `от «${S.lo}» до «${S.hi}»`;
    const note = low ? `<div class="pf-low"><b>Мало данных — диапазон широкий.</b> ${stu ? "Реши пробник или пару ДЗ по этому экзамену — прогноз станет точнее." : "Прогноз уточнится, когда ученик решит ДЗ или пробник по этому экзамену."}${stu && MOCKS[d.exam] ? ` <button class="pri" onclick="fcMock('${d.exam}')">Пройти пробник</button>` : ""}</div>` : "";
    return `<section class="pf card${low ? " is-low" : ""}" id="${id}" data-ex="${d.exam}">${head}
      <div class="pf-main"><div class="pf-score"><span class="pf-lab">ожидаемый ${test ? "балл" : "результат"}</span><div class="pf-big">${big}</div><div class="pf-rng">${rng}<span class="pf-c c${cl}" title="Чем больше решённых заданий и пробников, тем точнее">${"<i></i>".repeat(3)}${ct}</span></div></div>
        <div class="pf-viz">${gauge(d)}${bars(d)}</div></div>
      ${note}${topHTML(d, who)}
      <div class="pf-foot">${test ? "Диапазон — где окажется балл с вероятностью около 80%." : "Диапазон — где окажется первичный балл с вероятностью около 80%."} ${d.exam === "roge" ? "Для «4» и «5» нужна ещё и грамотность (ГК1–ГК4)." : d.exam === "oge" ? "Для «3» нужно не меньше 2 баллов за геометрию." : ""} Ответы в тренажёрах и банке, проверенные в браузере, в прогноз не попадают — только ДЗ, пробники, сочинения и разборы с помощником.</div></section>`;
  }
  function exSw(d, who, subj) {
    const L = d.exams || []; if (L.length < 2) return "";
    return `<div class="pf-sw" role="group" aria-label="Экзамен">${L.map((x) => `<button class="${x.exam === d.exam ? "on" : ""}" aria-pressed="${x.exam === d.exam}" onclick="fcEx('${who || ""}','${subj}','${x.exam}')">${E(short(x.exam))}${x.obs ? "" : ""}</button>`).join("")}</div>`;
  }
  const short = (ex) => ({ ege: "Профиль", base: "База", oge: "ОГЭ", rege: "ЕГЭ", roge: "ОГЭ", iege: "ЕГЭ", ioge: "ОГЭ" })[ex] || ex;
  const svgI = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/></svg>`;

  W.fcEx = (who, subj, ex) => { F.sel[(who || "me") + "|" + subj] = ex; if (!who) ls.set("fc_ex_" + subj, ex); repaint(who, subj); };
  W.fcRetry = (who, subj) => { for (const k of Object.keys(F.err)) if (k.startsWith((who || "me") + "|" + subj)) delete F.err[k]; repaint(who, subj); };
  const go = (fn) => { setTimeout(() => { try { fn(); } catch (e) {} }, 80); };
  W.fcTheory = (ex, n) => {
    if (ex === "rege" || ex === "roge") { if (W.rsGoRef) W.rsGoRef(ex, n); return; }
    if (ex === "iege" || ex === "ioge") { if (W.infGo) W.infGo(ex === "ioge" ? "oge" : "ege", n); return; }
    W.navGo(ex === "oge" ? "oge" : "ege"); go(() => { if (W.etB) W.etB(ex === "oge" ? "oge" : ex === "base" ? "base" : "prof"); if (W.etN) W.etN(n); });
  };
  W.fcBank = (ex, n) => {
    if (ex === "rege" || ex === "roge") { if (W.rsGoBank) W.rsGoBank(ex, n); return; }
    if (ex === "iege" || ex === "ioge") { if (W.infEx) W.infEx(ex === "ioge" ? "oge" : "ege"); if (W.infGo) W.infGo("bank"); return; }
    W.navGo("bank"); go(() => { if (W.bkExam) W.bkExam(ex); if (W.bkOpen) W.bkOpen(n); });
  };
  W.fcMock = (ex) => { if (ex === "roge" || ex === "rege") ls.set("mk_rus", ex); W.navGo("mock"); };

  /** главная ученика: блок прогноза по текущему предмету */
  W.fcHomeHTML = function (subj) {
    subj = subj || SUBJ(); if (!STUD()) return "";
    const t = Date.now(); if (t - lastHome > 60e3) { if (lastHome) for (const k of Object.keys(F.d)) if (k.startsWith("me|")) { delete F.d[k]; } lastHome = t; }
    const sk = "me|" + subj; if (F.sel[sk] === undefined) F.sel[sk] = ls.get("fc_ex_" + subj) || "";
    return html("", subj);
  };
  /** карточка ученика у репетитора: прогноз по связанному аккаунту (по журналу — id карточки) */
  W.fcCard = function (sid) {
    if (STUD()) return "";
    const H = W.HW && W.HW.data; if (!H) return "";
    const l = (H.links || []).find((x) => x.status === "active" && x.journalSid === sid); if (!l) return "";
    const who = l.other.id, subj = F.sel["t|" + who] || SUBJ();
    return `<div class="pf-tw"><div class="pf-subj" role="group" aria-label="Предмет">${[["math", "Математика"], ["rus", "Русский"], ["inf", "Информатика"]].map(([k, n]) => `<button class="${k === subj ? "on" : ""}" onclick="fcSubj('${E(who)}','${k}','${E(sid)}')">${n}</button>`).join("")}</div>${html(who, subj)}</div>`;
  };
  W.fcSubj = (who, subj) => { F.sel["t|" + who] = subj; if (typeof W.render === "function") W.render(); };
  // новое ДЗ проверено или пробник сдан — прогноз пересчитается при следующем показе
  document.addEventListener("live", () => { F.d = {}; });

  const css = `
  .pf{position:relative;overflow:hidden;display:grid;gap:14px;margin:0;border-radius:22px;padding:18px 20px 16px;isolation:isolate}
  .pf::before{content:"";position:absolute;inset:-40% -10% auto auto;width:320px;height:320px;border-radius:50%;background:radial-gradient(circle,var(--glow1,rgba(106,76,240,.18)),transparent 65%);z-index:-1;pointer-events:none}
  .pf-h{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-start;justify-content:space-between}.pf-h>div:first-child{flex:1 1 220px;min-width:0}.pf-k{white-space:nowrap}.pf-top{display:block}
  .pf-k{display:inline-flex;align-items:center;gap:7px;font:700 16px var(--f-dis,inherit);color:var(--tx)}.pf-k svg{color:var(--ac)}
  .pf-sub{font-size:12.5px;color:var(--mut);margin-top:3px;line-height:1.35}
  .pf-sw,.pf-subj{display:inline-flex;background:var(--acl);border-radius:12px;padding:3px;gap:2px;flex:0 0 auto}
  .pf-sw button,.pf-subj button{border:0;background:transparent;padding:5px 11px;border-radius:9px;font-weight:650;font-size:13px;color:var(--ac);cursor:pointer}
  .pf-sw button.on,.pf-subj button.on{background:var(--card);box-shadow:0 2px 8px rgba(0,0,0,.12)}
  .pf-main{display:grid;grid-template-columns:minmax(150px,auto) minmax(0,1fr);gap:18px 24px;align-items:center}
  .pf-score{display:grid;gap:2px}.pf-lab{font-size:12px;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
  .pf-big{display:flex;align-items:baseline;gap:8px}.pf-num{font:800 52px/1 var(--f-dis,inherit);letter-spacing:-.02em;background:linear-gradient(120deg,var(--ac),var(--ac2,var(--ac)));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
  .pf-num.m5{background:none;-webkit-text-fill-color:var(--good)}.pf-num.m2{background:none;-webkit-text-fill-color:var(--bad)}
  .pf-of{color:var(--mut);font-size:13.5px}.pf-rng{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-weight:600;font-size:14.5px;color:var(--tx)}
  .pf-c{display:inline-flex;align-items:center;gap:3px;font-size:12px;font-weight:600;color:var(--mut);background:var(--acl);padding:3px 9px 3px 7px;border-radius:99px}
  .pf-c i{width:5px;height:11px;border-radius:2px;background:var(--bd)}.pf-c i:last-of-type{margin-right:4px}
  .pf-c.c1 i:nth-child(-n+1),.pf-c.c2 i:nth-child(-n+2),.pf-c.c3 i{background:var(--ac)}.pf-c.c1{color:var(--warn,#9A5B00)}.pf-c.c1 i:first-child{background:var(--warn,#B7791F)}
  .pf-viz{display:grid;gap:10px;min-width:0}
  .pf-g{padding:2px 0 16px}.pf-gt{position:relative;height:12px;border-radius:99px;background:var(--line,var(--bd))}
  .pf-band{position:absolute;top:0;bottom:0;border-radius:99px;background:linear-gradient(90deg,var(--b1,var(--ac)),var(--b2,var(--ac2,var(--ac))));opacity:.85;transition:left .5s cubic-bezier(.2,.8,.2,1),width .5s cubic-bezier(.2,.8,.2,1)}
  .is-low .pf-band{opacity:.38;background:repeating-linear-gradient(135deg,var(--ac) 0 6px,transparent 6px 11px)}
  .pf-dot{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:var(--card);border:4px solid var(--ac);box-shadow:0 3px 10px rgba(0,0,0,.2)}
  .pf-gt i{position:absolute;top:-3px;width:2px;height:18px;background:var(--tx);opacity:.45}.pf-gt i em{position:absolute;top:19px;left:50%;transform:translateX(-50%);font-size:10.5px;font-style:normal;white-space:nowrap;color:var(--mut)}
  .pf-gt i:last-of-type em{transform:translateX(-85%)}.pf-gt i.up em{top:-17px;transform:translateX(-15%)}.pf-g{padding-top:16px}
  .pf-gl{display:none}
  .pf-nums{display:flex;gap:3px;align-items:flex-end;height:58px}.pf-nb{flex:1;min-width:0;display:grid;grid-template-rows:1fr auto;gap:2px;height:100%;cursor:default}
  .pf-nb i{align-self:end;display:block;border-radius:4px 4px 2px 2px;background:var(--ac);min-height:4px;transition:height .5s}.pf-nb b{font:600 9.5px/1 var(--f-ui,inherit);color:var(--mut);text-align:center;overflow:hidden}
  .pf-nb.hi i{background:var(--good)}.pf-nb.md i{background:var(--warn,#D9A21B)}.pf-nb.lo i{background:var(--bad)}.pf-nb.nd i{background:repeating-linear-gradient(135deg,var(--bd) 0 3px,transparent 3px 6px);border:1px dashed var(--bd)}
  .pf-lg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11.5px;color:var(--mut)}.pf-lg i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:4px;vertical-align:-1px}.pf-lg .hi{background:var(--good)}.pf-lg .md{background:var(--warn,#D9A21B)}.pf-lg .lo{background:var(--bad)}.pf-lg .nd{border:1px dashed var(--mut)}
  .pf-low{background:var(--acl2,var(--acl));border-radius:14px;padding:10px 12px;font-size:13.5px;line-height:1.45;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}
  .pf-low button,.pf-ta button,.pf-skb+button{border-radius:10px;padding:7px 12px;font-weight:650;font-size:13px}
  .pf .pri{background:var(--ac);color:var(--on,#fff);border-color:var(--ac)}
  .pf-th{font-weight:700;font-size:14px;margin-bottom:8px}
  .pf-tl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px}
  .pf-t{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto auto;gap:8px 10px;align-items:start;border:1px solid var(--bd);border-radius:16px;padding:12px;background:var(--card);animation:fcUp .5s calc(var(--i)*80ms + .1s) cubic-bezier(.2,.8,.2,1) both}
  .pf-tn{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;font:800 15px var(--f-dis,inherit);color:var(--on,#fff);background:linear-gradient(135deg,var(--ac),var(--ac2,var(--ac)))}
  .pf-tb{display:grid;gap:2px;min-width:0}.pf-tb b{font-size:14px;line-height:1.3;overflow-wrap:anywhere}.pf-tb span{font-size:12px;color:var(--mut)}
  .pf-gain{font:800 14px var(--f-dis,inherit);color:var(--good);background:var(--goodl,var(--acl));border-radius:99px;padding:4px 9px;white-space:nowrap}
  .pf-ta{grid-column:1/-1;display:flex;gap:6px;flex-wrap:wrap}.pf-ta button{flex:1}
  .pf-foot{font-size:11.5px;color:var(--mut);line-height:1.45}
  .pf-sk{min-height:220px}.pf-skb{height:150px;border-radius:14px;background:linear-gradient(90deg,var(--acl),var(--bd),var(--acl));background-size:200% 100%;animation:fcSh 1.4s linear infinite;opacity:.6}
  .pf-tw{margin-top:12px;display:grid;gap:8px}.pf-tw .pf{border:1px solid var(--bd);box-shadow:none}
  @keyframes fcSh{to{background-position:-200% 0}}@keyframes fcUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  :root[data-subj="inf"] .pf-num{font-family:var(--f-mono,monospace);letter-spacing:0}:root[data-subj="inf"] .pf,:root[data-subj="inf"] .pf-t{border-radius:10px}:root[data-subj="inf"] .pf-tn{border-radius:6px}
  :root[data-subj="inf"] .pf-k::after{content:"_";animation:fcBl 1s steps(1) infinite;color:var(--ac)}@keyframes fcBl{50%{opacity:0}}
  :root[data-subj="rus"] .pf-num{font-family:var(--f-ser,serif);font-style:italic}
  @media (max-width:640px){.pf{padding:16px 14px 14px;border-radius:18px}.pf-main{grid-template-columns:1fr;gap:12px}.pf-num{font-size:44px}.pf-nums{height:48px;gap:2px}.pf-nb b{font-size:8.5px}.pf-h .pf-sw{order:2}.pf-gt i em{font-size:9.5px}}
  @media (prefers-reduced-motion:reduce){.pf-t,.pf-skb,:root[data-subj="inf"] .pf-k::after{animation:none!important}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  // модуль грузится последним: если главная уже нарисована без него — дорисуем блок
  try { if (typeof tab !== "undefined" && (tab === "home" || tab === "students") && typeof render === "function") render(); } catch (e) {}
})();
