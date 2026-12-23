/* v137. Три отдельных кабинета: математика, русский и информатика.
   Ученик записан на один или несколько предметов (карточка ученика → «Предметы ученика»); в каждом предмете репетитор видит
   только своих учеников этого предмета, их уроки, оплаты, календарь, программу, ДЗ и доски. Ученик видит в предмете только
   репетиторов этого предмета. Сам журнал хранится целиком (src/tutor.html: RAW и «окно» S), предметы связи с аккаунтом
   ученика — на сервере (links.subjs, POST /api/link/subjects). Чат общий — без предметов.
   Подключается сразу после exams.js. */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const IDS = ["math", "rus", "inf"];
  const NAME = { math: "Математика", rus: "Русский язык", inf: "Информатика" };
  const SHORT = { math: "Математика", rus: "Русский", inf: "Информатика" };
  const SYM = { math: "∑", rus: "Аа", inf: "</>" };
  const IN = { math: "В математике", rus: "В русском", inf: "В информатике" };
  const TO = { math: "в математику", rus: "в русский", inf: "в информатику" };
  const cur = () => { try { return typeof W.SUBJ === "function" ? W.SUBJ() : "math"; } catch (e) { return "math"; } };
  const list = (a) => { const x = Array.isArray(a) ? IDS.filter((k) => a.includes(k)) : []; return x.length ? x : ["math"]; };
  const same = (a, b) => list(a).join() === list(b).join();
  const say = (m) => { try { if (typeof W.flash === "function") W.flash(m); } catch (e) {} };
  const api = (m, u, b) => W.tutorApi(m, u, b);
  const raw = () => (typeof W.jRaw === "function" ? W.jRaw() : { students: [] });
  const bump = () => { try { W.jBump(); } catch (e) {} };
  const redraw = () => { try { if (typeof W.upd === "function") W.upd(); else W.render(); } catch (e) {} };
  W.SUBJ_IN = IN; W.SUBJ_SHORT = SHORT;

  /** связь с аккаунтом ученика (или репетитора) записана на текущий предмет */
  W.linkInSubj = (l, s) => list(l && l.subjs).includes(s || cur());
  /** связи текущего предмета */
  W.linksInSubj = (links) => (links || []).filter((l) => W.linkInSubj(l));

  // ---------- синхронизация «карточка журнала ↔ связь с аккаунтом» ----------
  async function linksData() { if (W.HW && W.HW.data) return W.HW.data; try { const d = await api("GET", "/api/link"); if (W.HW && !W.HW.data) W.HW.data = d; return d; } catch (e) { return null; } }
  /** предметы карточки → предметы привязанной связи (если она есть) */
  W.sjSync = async (s) => {
    if (!s) return; const d = await linksData(); if (!d) return;
    for (const l of (d.links || []).filter((x) => x.journalSid === s.id && x.status === "active")) {
      if (same(l.subjs, s.subjs)) continue;
      try { const r = await api("POST", "/api/link/subjects", { id: l.id, subjs: list(s.subjs) }); l.subjs = r.subjs; } catch (e) { say("⚠️ " + (e.message || e)); }
    }
  };
  /** отметить / снять предмет у ученика журнала */
  W.stuSubj = (id, k, on) => {
    const s = (raw().students || []).find((x) => x.id == id); if (!s || !IDS.includes(k)) return;
    const L = list(s.subjs), next = on ? list([...L, k]) : L.filter((x) => x !== k);
    if (!next.length) { say("⚠️ У ученика должен остаться хотя бы один предмет"); redraw(); return; }
    s.subjs = next; bump(); W.sjSync(s);
    if (!next.includes(cur())) { try { sel = null; } catch (e) {} say(`${s.name} — больше не в разделе «${SHORT[cur()]}». Уроки и оплаты по этому предмету сохранены: отметьте предмет снова, чтобы вернуть.`); }
    else say(on ? `✅ ${s.name}: добавлен(а) ${TO[k]}` : `${s.name}: убран(а) из предмета «${SHORT[k]}»`);
    redraw();
  };
  /** ученик из другого кабинета → и в текущий */
  W.sjAddTo = (id) => { const s = (raw().students || []).find((x) => x.id == id); if (!s) return; W.stuSubj(id, cur(), true); };

  // ---------- вид ----------
  const chip = (k, on, only, fn) => `<label class="sjp-c${on ? " on" : ""}${only ? " lock" : ""}" title="${only ? "Последний предмет снять нельзя" : on ? "Убрать из предмета" : "Добавить в предмет"}"><input type="checkbox" ${on ? "checked" : ""} ${only ? "disabled" : ""} onchange="${fn}('${k}',this.checked)"><i aria-hidden="true">${E(SYM[k])}</i><span>${E(NAME[k])}</span><b aria-hidden="true">${on ? "✓" : "+"}</b></label>`;
  /** «Предметы ученика» в карточке журнала */
  W.sjPick = (s) => {
    if (!s) return ""; const L = list(s.subjs), id = E(String(s.id)).replace(/'/g, "");
    return `<div class="sjp" role="group" aria-label="Предметы ученика"><div class="sjp-h"><b>Предметы ученика</b><span class="mut">в каждом — свои уроки, оплаты, доска и ДЗ</span></div>
      <div class="sjp-l">${IDS.map((k) => chip(k, L.includes(k), L.includes(k) && L.length === 1, `((k,on)=>stuSubj('${id}',k,on))`)).join("")}</div></div>`;
  };
  /** то же для связи с аккаунтом во вкладке «ДЗ» (если карточки в журнале нет — или вместе с ней) */
  W.sjLinkPick = (l) => {
    if (!l) return ""; const L = list(l.subjs);
    return `<div class="sjp sjp-in" role="group" aria-label="Предметы ученика"><div class="sjp-h"><b>Предметы ученика</b></div><div class="sjp-l">${IDS.map((k) => chip(k, L.includes(k), L.includes(k) && L.length === 1, `((k,on)=>hwSubj('${E(l.id)}',k,on))`)).join("")}</div></div>`;
  };
  W.hwSubj = async (lid, k, on) => {
    const d = W.HW && W.HW.data, l = d && (d.links || []).find((x) => x.id === lid); if (!l) return;
    const L = list(l.subjs), next = on ? list([...L, k]) : L.filter((x) => x !== k);
    if (!next.length) { say("⚠️ У ученика должен остаться хотя бы один предмет"); redraw(); return; }
    try { const r = await api("POST", "/api/link/subjects", { id: l.id, subjs: next }); l.subjs = r.subjs; } catch (e) { say("⚠️ " + (e.message || e)); redraw(); return; }
    const s = l.journalSid && (raw().students || []).find((x) => x.id == l.journalSid); if (s) { s.subjs = list(l.subjs); bump(); }
    if (!list(l.subjs).includes(cur()) && W.HW) { W.HW.view = "list"; W.HW.link = null; say("Ученик убран из этого предмета — его ДЗ и доска по нему сохранены"); }
    else say(on ? `✅ Добавлен(а) ${TO[k]}` : `Убран(а) из предмета «${SHORT[k]}»`);
    redraw();
  };
  /** метки «также в …» в списке учеников */
  W.sjTags = (s) => { const o = list(s && s.subjs).filter((k) => k !== cur()); return o.length ? `<span class="sjt">${o.map((k) => `<i title="${E(NAME[k])}">${E(SYM[k])} ${E(SHORT[k])}</i>`).join("")}</span>` : ""; };
  /** ученики журнала из других предметов (кандидаты «добавить сюда») */
  const others = () => (raw().students || []).filter((s) => s && !list(s.subjs).includes(cur()));
  /** пустой предмет: «В русском у вас пока нет учеников…» + ученики других предметов с кнопкой «+ в русский» */
  W.sjEmpty = (kind) => {
    const k = cur(), O = others();
    if (!O.length && !(raw().students || []).length) return kind === "students" ? `<div class="card sje"><div class="sje-i" aria-hidden="true">👥</div><b>Пока нет учеников</b><div class="mut">Добавьте первого — в форме выше. Он появится в разделе «${E(SHORT[k])}».</div></div>`
      : `<div class="card sje"><div class="sje-i" aria-hidden="true">👥</div><b>Сначала добавьте ученика</b><div class="mut">Уроки и оплаты ведутся по ученикам.</div><button class="pri" onclick="tab='students';sel=null;render()">Добавить ученика</button></div>`;
    const rows = O.slice(0, 12).map((s) => `<div class="sje-r"><span class="sje-av" aria-hidden="true">${E((s.name || "?")[0].toUpperCase())}</span><span class="sje-n"><b>${E(s.name)}</b><span class="mut">${list(s.subjs).map((x) => E(SHORT[x])).join(", ")}</span></span><button class="pri" onclick="sjAddTo('${E(String(s.id)).replace(/'/g, "")}')">+ ${E(TO[k])}</button></div>`).join("");
    return `<div class="card sje" data-sje="${E(k)}"><div class="sje-i" aria-hidden="true">${E(SYM[k])}</div><b>${E(IN[k])} у вас пока нет учеников</b><div class="mut">Добавьте ученика или отметьте предмет в карточке существующего.</div>
      ${kind === "students" ? "" : `<button onclick="tab='students';sel=null;render()">Открыть «Учеников»</button>`}
      ${rows ? `<div class="sje-l"><div class="sje-c">Ученики из других предметов</div>${rows}${O.length > 12 ? `<div class="mut">…и ещё ${O.length - 12}</div>` : ""}</div>` : ""}</div>`;
  };
  /** пустой список связанных аккаунтов в предмете («ДЗ», «Доска»); others — связи других предметов */
  W.sjLinksEmpty = (all, role) => {
    const k = cur(), O = (all || []).filter((l) => l.status === "active" && !W.linkInSubj(l));
    if (role === "student") return O.length ? `<div class="card empty sje-s"><i>${E(SYM[k])}</i>${E(IN[k])} у вас пока нет репетитора.<br><span class="mut">Ваши репетиторы занимаются с вами по другим предметам — переключите предмет вверху. Новому репетитору сообщите свой ID.</span></div>` : "";
    if (!O.length) return "";
    const nm = (l) => { try { const s = l.journalSid && (raw().students || []).find((x) => x.id == l.journalSid); return s ? s.name : l.other.name || l.other.email; } catch (e) { return l.other.name || l.other.email; } };
    return `<div class="card sje"><div class="sje-i" aria-hidden="true">${E(SYM[k])}</div><b>${E(IN[k])} у вас пока нет учеников</b><div class="mut">Добавьте ученика или отметьте предмет в карточке существующего.</div>
      <div class="sje-l"><div class="sje-c">Связанные ученики из других предметов</div>${O.slice(0, 12).map((l) => `<div class="sje-r"><span class="sje-av" aria-hidden="true">${E((nm(l) || "?")[0].toUpperCase())}</span><span class="sje-n"><b>${E(nm(l))}</b><span class="mut">${list(l.subjs).map((x) => E(SHORT[x])).join(", ")}</span></span><button class="pri" onclick="hwSubj('${E(l.id)}','${k}',true)">+ ${E(TO[k])}</button></div>`).join("")}</div></div>`;
  };

  const css = `
  .sjp{margin-top:12px;padding:12px;border:1.5px solid var(--bd);border-radius:14px;background:color-mix(in srgb,var(--acl) 45%,transparent)}
  .sjp-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin-bottom:8px}.sjp-h .mut{font-size:12.5px}
  .sjp-l{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .sjp-c{position:relative;display:flex;align-items:center;gap:8px;min-width:0;padding:9px 10px;border:1.5px solid var(--bd);border-radius:12px;background:var(--card);color:var(--tx);cursor:pointer;font:600 13.5px var(--f-ui,inherit);transition:border-color .2s,background .2s,transform .2s}
  .sjp-c:hover{border-color:var(--ac)}.sjp-c:active{transform:scale(.98)}
  .sjp-c input{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}
  .sjp-c:focus-within{outline:2px solid var(--ac);outline-offset:2px}
  .sjp-c i{flex:0 0 auto;font-style:normal;font-family:Georgia,"Times New Roman",serif;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;background:var(--acl);color:var(--ac);font-size:12px;white-space:nowrap}
  .sjp-c span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sjp-c b{flex:0 0 auto;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:12px;border:1.5px solid var(--bd);color:var(--mut,var(--tx))}
  .sjp-c.on{border-color:var(--ac);background:var(--acl)}.sjp-c.on b{background:var(--ac);border-color:var(--ac);color:#fff}
  .sjp-c.lock{cursor:default}.sjp-c.lock:hover{border-color:var(--ac)}
  .sjp-in{margin-top:10px}
  .sjt{display:inline-flex;flex-wrap:wrap;gap:4px;margin-left:8px;vertical-align:2px}.sjt i{font-style:normal;font-size:11px;font-weight:650;padding:2px 7px;border-radius:999px;background:var(--acl);color:var(--ac);white-space:nowrap}
  .sje{text-align:center;padding:26px 18px;display:grid;justify-items:center;gap:6px}
  .sje>b{font-size:16.5px}.sje>.mut{max-width:440px}
  .sje-i{width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:var(--acl);color:var(--ac);font:700 20px Georgia,"Times New Roman",serif;margin-bottom:4px;white-space:nowrap}
  .sje>button{margin-top:6px}
  .sje-l{width:100%;max-width:520px;margin-top:12px;display:grid;gap:8px;text-align:left}
  .sje-c{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--mut,var(--tx));opacity:.75}
  .sje-r{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1.5px solid var(--bd);border-radius:12px;background:var(--card)}
  .sje-av{flex:0 0 auto;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--ac);color:#fff;font-weight:700}
  .sje-n{flex:1;min-width:0;display:grid}.sje-n b,.sje-n .mut{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sje-n .mut{font-size:12.5px}
  .sje-r button{flex:0 0 auto;white-space:nowrap}
  .sje-s i{font-style:normal;font-family:Georgia,"Times New Roman",serif}
  @media (max-width:560px){.sjp-l{grid-template-columns:minmax(0,1fr)}.sjp-c{padding:10px 12px}.sje-r{flex-wrap:wrap}.sje-n{flex:1 1 calc(100% - 44px)}.sje-r button{margin-left:42px}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
