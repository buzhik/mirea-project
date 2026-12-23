/* v146. «Аналитика группы» — вкладка репетитора в каждом кабинете предмета (#/grp).
   Таблица «ученики × номера экзамена» (доля решённых заданий ДЗ), среднее и динамика за 4 недели, слабые номера ученика
   и группы, очередь «Работа над ошибками» с выдачей ДЗ одной кнопкой, средние по каждому ДЗ; фильтр по экзамену и периоду;
   выгрузка таблицы группы, одного ДЗ и истории ученика в CSV (Excel в русской локали) и .xlsx.
   Данные — GET /api/analytics (server/src/analytics.js). Оформление — только переменные темы; на телефоне прокручивается
   вбок только таблица (первый столбец закреплён). */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y > 1 && y < 5 ? b : y === 1 ? a : c; };
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const SUBJ = () => { try { return typeof W.SUBJ === "function" ? W.SUBJ() : "math"; } catch (e) { return "math"; } };
  const api = (m, u, b) => W.tutorApi(m, u, b);
  const say = (m) => { if (typeof W.flash === "function") W.flash(m); };
  const PER = [["7", "7 дней"], ["30", "30 дней"], ["90", "90 дней"], ["all", "Всё время"]];
  const GA = (W.GA = { d: null, key: "", busy: false, err: "", all: false, assigning: "" });
  const exKey = (s) => "ga_ex_" + s;
  const perOf = () => { const p = ls.get("ga_per"); return PER.some((x) => x[0] === p) ? p : "90"; };
  const keyOf = () => `${SUBJ()}|${ls.get(exKey(SUBJ())) || ""}|${perOf()}`;
  const qs = (extra) => { const q = new URLSearchParams({ subj: SUBJ(), period: perOf() }); const ex = ls.get(exKey(SUBJ())); if (ex) q.set("exam", ex); for (const [k, v] of Object.entries(extra || {})) q.set(k, v); return q.toString(); };
  const rr = () => { if (typeof tab !== "undefined" && tab === "grp" && typeof W.render === "function") W.render(); };

  async function load(force) {
    const k = keyOf(); if (GA.busy || (!force && GA.key === k && (GA.d || GA.err))) return;
    GA.busy = true; GA.key = k;
    try { const d = await api("GET", "/api/analytics?" + qs()); if (k === keyOf()) { GA.d = d; GA.err = ""; } } catch (e) { GA.err = e.message || "Не загрузилось"; }
    GA.busy = false; rr();
  }
  W.gaExam = (ex) => { ls.set(exKey(SUBJ()), ex); GA.all = false; load(true); rr(); };
  W.gaPer = (p) => { ls.set("ga_per", p); load(true); rr(); };
  W.gaAll = () => { GA.all = !GA.all; rr(); };
  W.gaAssign = async (sid, name) => {
    if (GA.assigning) return; GA.assigning = sid; rr();
    try { const h = await api("POST", "/api/review/assign", { student_id: sid, subj: SUBJ() }); say(`✅ ${name}: выдано ДЗ «Работа над ошибками» — ${h.items.length} ${pl(h.items.length, "задание", "задания", "заданий")}`); if (W.HW) W.HW.list = null; await load(true); }
    catch (e) { say("⚠️ " + (e.message || e)); }
    GA.assigning = ""; rr();
  };
  W.gaOpenHw = (id) => { if (typeof W.hwOpen === "function") { if (typeof W.navGo === "function") W.navGo("hw"); W.hwOpen(id); } else location.hash = "#/hw/" + id; };
  document.addEventListener("live", (e) => { const t = e.detail && e.detail.t; if (t === "hw" && typeof tab !== "undefined" && tab === "grp") load(true); });

  // ---------- вид ----------
  const lvl = (p) => (p === null || p === undefined ? "nd" : p >= 75 ? "hi" : p >= 50 ? "md" : "lo");
  const pc = (p) => (p === null || p === undefined ? "—" : p + "%");
  const dl = (what, id, extra) => { const u = (fmt) => "/api/analytics/export?" + qs({ what, fmt, ...(id ? { id } : {}), ...(extra || {}) });
    return `<span class="ga-dl" role="group" aria-label="Скачать"><a href="${E(u("csv"))}" download title="Скачать CSV (Excel, разделитель «;»)">CSV</a><a href="${E(u("xlsx"))}" download title="Скачать таблицу Excel (.xlsx)">XLSX</a></span>`; };
  function spark(tr) {
    const pts = tr.map((v, i) => (v === null ? null : [6 + i * 20, 22 - (v / 100) * 18])), ok = pts.filter(Boolean);
    if (!ok.length) return `<span class="mut">—</span>`;
    const last = tr.filter((v) => v !== null), d = last.length > 1 ? last[last.length - 1] - last[0] : 0;
    const path = ok.map((p, i) => (i ? "L" : "M") + p[0] + " " + p[1].toFixed(1)).join(" ");
    return `<span class="ga-sp ${d > 4 ? "up" : d < -4 ? "dn" : ""}" title="По неделям: ${tr.map(pc).join(" → ")}"><svg viewBox="0 0 72 26" width="72" height="26" aria-hidden="true"><path d="M2 22.5H70" class="ga-sb"/>${ok.length > 1 ? `<path d="${path}" class="ga-sl"/>` : ""}${ok.map((p) => `<circle cx="${p[0]}" cy="${p[1].toFixed(1)}" r="2.6"/>`).join("")}</svg><b>${d > 4 ? "↑" : d < -4 ? "↓" : "→"}</b></span>`;
  }
  function kpis(d) {
    const g = d.group;
    return `<div class="ga-k">
      <div class="ga-kt"><span>Среднее по группе</span><b class="${lvl(g.avg)}">${pc(g.avg)}</b><em>${g.ok} из ${g.tot} ${pl(g.tot, "задания", "заданий", "заданий")} решено</em></div>
      <div class="ga-kt"><span>Учеников</span><b>${d.students.length}</b><em>${d.hws.length} ${pl(d.hws.length, "ДЗ", "ДЗ", "ДЗ")} за период</em></div>
      <div class="ga-kt"><span>Слабые номера группы</span>${g.weak.length ? `<b class="ga-wk">${g.weak.map((n) => `<i>№${n}</i>`).join("")}</b><em>решено меньше половины</em>` : `<b class="hi">нет</b><em>все номера ≥ 50%</em>`}</div>
      <div class="ga-kt"><span>Ошибки к повтору</span><b>${g.queue}</b><em>в очередях учеников сегодня</em></div></div>`;
  }
  function table(d) {
    const N = d.nums, gw = new Set(d.group.weak);
    const th = N.map((n) => `<th scope="col" class="ga-n${gw.has(n) ? " gw" : ""}" title="${gw.has(n) ? "Слабый номер группы" : ""}">${n}</th>`).join("");
    const cell = (x, n, wk) => { const c = x.cells[n]; return `<td class="ga-c ${lvl(c && c.pct)}${wk && wk.has(n) ? " wk" : ""}" title="№${n}: ${c ? `решено ${c.ok} из ${c.tot}` : "нет проверенных заданий"}">${c ? c.pct : "·"}</td>`; };
    const rows = d.students.map((s) => { const wk = new Set(s.weak), busy = GA.assigning === s.id;
      return `<tr data-sid="${E(s.id)}"><th scope="row" class="ga-s"><span class="ga-av" aria-hidden="true">${E((s.name || "?")[0].toUpperCase())}</span><span class="ga-nm"><b>${E(s.name)}</b>${s.weak.length ? `<em>слабые: ${s.weak.map((n) => "№" + n).join(", ")}</em>` : s.tot ? `<em class="ok">без провалов</em>` : `<em>нет данных</em>`}</span></th>
        ${N.map((n) => cell(s, n, wk)).join("")}<td class="ga-avg ${lvl(s.avg)}">${pc(s.avg)}</td><td class="ga-tr">${spark(s.trend)}</td>
        <td class="ga-q">${s.queue.total ? `<span class="ga-qn" title="К повтору сегодня ${s.queue.due} из ${s.queue.total}"><b>${s.queue.due}</b>/${s.queue.total}</span><button class="ga-as" ${busy ? "disabled" : ""} onclick="gaAssign('${E(s.id)}','${E(s.name).replace(/'/g, "")}')" title="Выдать ДЗ из ошибок ученика">${busy ? "…" : "Задать"}</button>` : `<span class="mut">—</span>`}</td>
        <td class="ga-h">${dl("student", s.id)}</td></tr>`; }).join("");
    const g = d.group;
    const foot = `<tr class="ga-g"><th scope="row" class="ga-s"><span class="ga-av g" aria-hidden="true">Σ</span><span class="ga-nm"><b>Вся группа</b><em>${g.tot} ${pl(g.tot, "задание", "задания", "заданий")}</em></span></th>${N.map((n) => cell(g, n, gw)).join("")}<td class="ga-avg ${lvl(g.avg)}">${pc(g.avg)}</td><td class="ga-tr">${spark(g.trend)}</td><td class="ga-q">${g.queue ? `<span class="ga-qn"><b>${g.queue}</b></span>` : ""}</td><td></td></tr>`;
    return `<div class="ga-tw" tabindex="0" role="region" aria-label="Таблица: ученики и номера"><table class="ga-t"><thead><tr><th scope="col" class="ga-s">Ученик</th>${th}<th scope="col">Среднее</th><th scope="col">4 недели</th><th scope="col">Ошибки</th><th scope="col">История</th></tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
      <div class="ga-lg"><span><i class="hi"></i>≥ 75%</span><span><i class="md"></i>50–74%</span><span><i class="lo"></i>&lt; 50%</span><span><i class="nd"></i>нет данных</span><span><i class="wk"></i>слабый номер ученика</span></div>`;
  }
  function hwList(d) {
    if (!d.hws.length) return "";
    const L = GA.all ? d.hws : d.hws.slice(0, 8), ft = (t) => { try { return new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", ""); } catch (e) { return ""; } };
    return `<div class="card ga-hw"><div class="ga-ht"><b>Средние по ДЗ</b><span class="mut">${d.hws.length} ${pl(d.hws.length, "работа", "работы", "работ")} · ${E(d.examName)}</span></div>
      ${L.map((h) => `<div class="ga-hr"><button class="ga-hn" onclick="gaOpenHw('${E(h.id)}')"><b>${E(h.title)}</b><span class="mut">${E(h.student)} · ${ft(h.createdAt)}${h.finishedAt ? "" : " · не сдано"}</span></button>
        <span class="ga-hb ${lvl(h.pct)}" title="Решено ${h.ok} из ${h.tot}"><i style="width:${h.pct || 0}%"></i></span><b class="ga-hp">${pc(h.pct)}</b>${dl("hw", h.id)}</div>`).join("")}
      ${d.hws.length > 8 ? `<button class="ga-more" onclick="gaAll()">${GA.all ? "Свернуть" : `Показать все (${d.hws.length})`}</button>` : ""}</div>`;
  }
  W.vGrp = function () {
    const k = keyOf(); if (GA.key !== k || (!GA.d && !GA.err)) setTimeout(() => load(), 0);
    const d = GA.d && GA.key === k ? GA.d : GA.d && GA.d.subj === SUBJ() ? GA.d : null;
    const head = `<div class="ga-hd"><div><h2>Аналитика группы</h2><p class="mut">Доля решённых заданий ДЗ по номерам экзамена${d ? ` · ${E(d.subjName)}` : ""}. Слабые места ученика и группы, динамика и ошибки к повтору.</p></div>${d && d.students.length ? `<div class="ga-ex">Таблица группы ${dl("group")}</div>` : ""}</div>`;
    if (!d) return `<div class="ga">${head}<div class="card mut">${GA.err ? "⚠️ " + E(GA.err) + ` <button onclick="GA.key='';render()">Повторить</button>` : "Загружаю аналитику…"}</div></div>`;
    const filt = `<div class="ga-f"><div class="ga-seg" role="group" aria-label="Экзамен">${d.exams.map((x) => `<button class="${x.id === d.exam ? "on" : ""}" aria-pressed="${x.id === d.exam}" onclick="gaExam('${x.id}')">${E(x.name)}${x.count ? `<small>${x.count}</small>` : ""}</button>`).join("")}</div>
      <div class="ga-seg" role="group" aria-label="Период">${PER.map(([p, n]) => `<button class="${p === d.period ? "on" : ""}" aria-pressed="${p === d.period}" onclick="gaPer('${p}')">${n}</button>`).join("")}</div>${GA.busy ? `<span class="ga-ld mut">обновляю…</span>` : ""}</div>`;
    if (!d.students.length) return `<div class="ga">${head}${typeof W.sjLinksEmpty === "function" && W.HW && W.HW.data ? W.sjLinksEmpty(W.HW.data.links, "tutor") || "" : ""}<div class="card ga-e"><div class="ga-ei" aria-hidden="true">👥</div><b>В этом предмете пока нет связанных учеников</b><div class="mut">Свяжитесь с учеником по ID во вкладке «ДЗ» и отметьте предмет — его результаты появятся здесь.</div><button class="pri" onclick="navGo('hw')">Открыть «ДЗ»</button></div></div>`;
    const body = d.nums.length ? kpis(d) + table(d) + hwList(d)
      : `<div class="card ga-e"><div class="ga-ei" aria-hidden="true">📊</div><b>Нет проверенных ДЗ: ${E(d.examName)}, ${E((PER.find((x) => x[0] === d.period) || PER[3])[1].toLowerCase())}</b><div class="mut">Выдайте ДЗ во вкладке «ДЗ» — после сдачи здесь появится таблица по номерам.${d.exams.some((x) => x.count) ? " Или выберите другой экзамен или период." : ""}</div><button class="pri" onclick="navGo('hw')">Выдать ДЗ</button></div>${hwList(d)}`;
    return `<div class="ga">${head}${filt}${body}</div>`;
  };

  const css = `
  .ga{display:grid;gap:14px;min-width:0;max-width:1180px}
  .ga-hd{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 16px}.ga-hd>div:first-child{flex:1 1 320px;min-width:0}
  .ga-hd h2{margin:0;font-size:24px;letter-spacing:-.01em}.ga-hd p{margin:4px 0 0;font-size:13.5px;max-width:640px}
  .ga-ex{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--mut)}
  .ga-dl{display:inline-flex;border:1.5px solid var(--bd);border-radius:10px;overflow:hidden;background:var(--card);flex:0 0 auto}
  .ga-dl a{padding:5px 9px;font:700 11.5px/1.2 var(--f-ui,inherit);letter-spacing:.03em;color:var(--ac);text-decoration:none;white-space:nowrap}
  .ga-dl a+a{border-left:1.5px solid var(--bd)}.ga-dl a:hover{background:var(--acl)}.ga-dl a:focus-visible{outline:2px solid var(--ac);outline-offset:-2px}
  .ga-f{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
  .ga-seg{display:inline-flex;flex-wrap:wrap;gap:3px;padding:3px;border-radius:13px;background:var(--acl);max-width:100%}
  .ga-seg button{border:0;box-shadow:none;background:transparent;color:var(--ac);font-weight:600;font-size:13.5px;padding:7px 12px;border-radius:10px;display:inline-flex;gap:6px;align-items:center}
  .ga-seg button.on{background:var(--card);color:var(--tx);box-shadow:0 2px 8px rgba(0,0,0,.12)}
  .ga-seg small{font-size:11px;font-weight:700;padding:1px 6px;border-radius:99px;background:color-mix(in srgb,var(--ac) 14%,transparent);color:var(--ac)}
  .ga-ld{font-size:12.5px}
  .ga-k{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
  .ga-kt{display:grid;gap:2px;align-content:start;padding:12px 14px;border-radius:16px;background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh);min-width:0}
  .ga-kt span{font-size:12px;font-weight:650;color:var(--mut)}.ga-kt b{font-size:24px;line-height:1.2;font-variant-numeric:tabular-nums}.ga-kt em{font-style:normal;font-size:12px;color:var(--mut)}
  .ga-kt b.hi{color:var(--good)}.ga-kt b.md{color:var(--warn)}.ga-kt b.lo{color:var(--bad)}
  .ga-wk{display:flex;flex-wrap:wrap;gap:4px}.ga-wk i{font-style:normal;font-size:14px;padding:1px 8px;border-radius:8px;background:var(--badl);color:var(--bad)}
  .ga-tw{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;border:1px solid var(--bd);border-radius:18px;background:var(--card);box-shadow:var(--sh)}
  .ga-tw:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
  .ga-t{border-collapse:separate;border-spacing:0;width:100%;font-variant-numeric:tabular-nums;font-size:13.5px}
  .ga-t th,.ga-t td{padding:7px 6px;text-align:center;white-space:nowrap;border-bottom:1px solid var(--line,var(--bd))}
  .ga-t thead th{position:sticky;top:0;background:var(--card);font-size:12px;font-weight:700;color:var(--mut);z-index:1}
  .ga-t .ga-n{min-width:34px}.ga-t .ga-n.gw{color:var(--bad)}.ga-t .ga-n.gw::after{content:"";display:block;height:3px;border-radius:2px;margin:3px auto 0;width:16px;background:var(--bad)}
  .ga-t .ga-s{position:sticky;left:0;z-index:2;background:var(--card);text-align:left;min-width:150px;max-width:210px;box-shadow:1px 0 0 var(--bd)}
  .ga-t thead .ga-s{z-index:3}
  .ga-s{display:table-cell}.ga-s>.ga-av,.ga-s>.ga-nm{vertical-align:middle}
  .ga-av{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--ac);color:#fff;font-weight:700;font-size:13px;margin-right:8px}.ga-av.g{background:var(--tx);color:var(--card)}
  .ga-nm{display:inline-grid;max-width:150px;text-align:left}.ga-nm b{overflow:hidden;text-overflow:ellipsis;font-size:13.5px}.ga-nm em{font-style:normal;font-size:11.5px;color:var(--bad);overflow:hidden;text-overflow:ellipsis}.ga-nm em.ok{color:var(--good)}
  .ga-c{font-weight:650;min-width:34px;border-left:2px solid var(--card)}
  .ga-c.hi{background:color-mix(in srgb,var(--good) 20%,var(--card))}.ga-c.md{background:color-mix(in srgb,var(--warn) 22%,var(--card))}.ga-c.lo{background:color-mix(in srgb,var(--bad) 22%,var(--card))}.ga-c.nd{color:var(--mut);opacity:.6}
  .ga-c.wk{box-shadow:inset 0 0 0 2px var(--bad);border-radius:6px}
  .ga-avg{font-weight:800}.ga-avg.hi{color:var(--good)}.ga-avg.md{color:var(--warn)}.ga-avg.lo{color:var(--bad)}
  .ga-sp{display:inline-flex;align-items:center;gap:4px;color:var(--ac)}.ga-sp svg{display:block}.ga-sp .ga-sl{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.ga-sp .ga-sb{stroke:var(--bd);stroke-width:1}.ga-sp circle{fill:currentColor}
  .ga-sp.up{color:var(--good)}.ga-sp.dn{color:var(--bad)}.ga-sp b{font-size:13px}
  .ga-q{min-width:110px}.ga-qn{font-size:12.5px;color:var(--mut);margin-right:6px}.ga-qn b{color:var(--bad);font-size:14px}
  .ga-as{padding:4px 10px;font-size:12.5px;border-radius:9px}
  .ga-g th,.ga-g td{border-bottom:0;border-top:2px solid var(--bd);background:color-mix(in srgb,var(--acl) 40%,var(--card))}.ga-g .ga-s{background:color-mix(in srgb,var(--acl) 40%,var(--card))}
  .ga-lg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--mut)}.ga-lg span{display:inline-flex;align-items:center;gap:5px}.ga-lg i{width:12px;height:12px;border-radius:4px;display:inline-block}
  .ga-lg i.hi{background:color-mix(in srgb,var(--good) 35%,var(--card))}.ga-lg i.md{background:color-mix(in srgb,var(--warn) 38%,var(--card))}.ga-lg i.lo{background:color-mix(in srgb,var(--bad) 38%,var(--card))}.ga-lg i.nd{border:1px solid var(--bd)}.ga-lg i.wk{box-shadow:inset 0 0 0 2px var(--bad)}
  .ga-hw{display:grid;gap:4px}.ga-ht{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin-bottom:4px}.ga-ht .mut{font-size:12.5px}
  .ga-hr{display:grid;grid-template-columns:minmax(0,1fr) 120px 44px auto;align-items:center;gap:10px;padding:6px 0;border-top:1px solid var(--line,var(--bd))}
  .ga-hn{display:grid;text-align:left;border:0;box-shadow:none;background:none;padding:2px 0;min-width:0;color:var(--tx)}.ga-hn b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.ga-hn .mut{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ga-hn:hover b{color:var(--ac)}
  .ga-hb{height:8px;border-radius:99px;background:var(--acl);overflow:hidden}.ga-hb i{display:block;height:100%;border-radius:inherit}.ga-hb.hi i{background:var(--good)}.ga-hb.md i{background:var(--warn)}.ga-hb.lo i{background:var(--bad)}
  .ga-hp{font-size:13px;text-align:right;font-variant-numeric:tabular-nums}
  .ga-more{justify-self:start;margin-top:6px}
  .ga-e{text-align:center;display:grid;justify-items:center;gap:6px;padding:26px 18px}.ga-e>.mut{max-width:460px}.ga-ei{font-size:30px}
  @media (max-width:900px){.ga-k{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media (max-width:560px){.ga-hd h2{font-size:21px}.ga-kt{padding:10px 12px}.ga-kt b{font-size:20px}.ga-t .ga-s{min-width:126px;max-width:150px}.ga-nm{max-width:96px}.ga-av{display:none}
    .ga-hr{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px}.ga-hb{grid-column:1/-1;grid-row:2}.ga-hr .ga-dl{grid-column:2;grid-row:1}.ga-hp{grid-column:2;grid-row:2;display:none}
    .ga-seg button{padding:6px 9px;font-size:13px}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  // модуль подключается после track.js (последней перерисовки) — открыта #/grp, значит, дорисовываем
  try { if (typeof tab !== "undefined" && tab === "grp" && typeof READY !== "undefined" && READY) render(); } catch (e) {}
})();
