/* Работа репетитора: замена заданий в варианте, прогресс учеников по темам, программа с привязкой тем к ученикам. */
(function () {
  "use strict";
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fd = (d) => (d ? d.split("-").reverse().join(".") : "");
  const td = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  // ================= 3. Замена задания в варианте / наборе =================
  let SW = -1;
  function limitHit() { const PL = window.__plan; if (PL && PL.limits && (PL.usage.tasks || 0) >= PL.limits.tasks) { if (window.paywall) paywall("tasks"); else flash("Лимит заданий на этот месяц исчерпан"); return true; } return false; }
  window.gxSwap = async function (i) {
    const c = GX.cur; if (!c || GX.busy || SW >= 0) return; const t = c.tasks[i]; if (!t || t.grp) return; if (limitHit()) return;
    const e = c.meta.exam, sp = GXS[e].spec.find((x) => x[0] == t.n); SW = i; render();
    try {
      const r = await gxAI(`${gxRule(e)}\n\nСоставь 1 новое задание на номер ${sp ? gxSpecLine(e, t.n) : "того же типа, что и это: " + JSON.stringify(t.text)}.`);
      const cand = asArr(r).find((x) => x && x.text && x.text !== t.text); if (!cand) throw new Error("не удалось составить новое задание");
      const nt = mkTask(cand, t.n); nt.n = t.n;
      if (GX.check) { try { const v = await gxVerify([nt]); if (ansEq(nt.answer, v[0])) nt.check = "ok"; else { nt.check = "warn"; nt.alt = v[0] || "—"; } } catch (er) {} }
      c.tasks[i] = nt; await kvSet("var_" + c.meta.id, c.tasks); flash("🔄 Задание №" + t.n + " заменено");
    } catch (er) { flash("⚠️ " + (er.message || er.code || er)); }
    SW = -1; render();
  };
  window.gxDropTask = async function (i) {
    const c = GX.cur; if (!c || GX.busy) return; const t = c.tasks[i]; if (!t) return;
    const k = "drop" + i; if (armed !== k) { armed = k; render(); return; } armed = null;
    c.tasks.splice(i, 1); await kvSet("var_" + c.meta.id, c.tasks); flash("Задание убрано из набора"); render();
  };
  function hookGx() {
    if (typeof window.gxAns !== "function" || window.gxAns.__w) return;
    const old = window.gxAns;
    window.gxAns = function (t) {
      const h = old.apply(this, arguments), c = GX.cur; if (!c || t.grp) return h; const i = c.tasks.indexOf(t); if (i < 0) return h;
      const busy = SW === i;
      return h + `<div class="gx-act"><button ${GX.busy || SW >= 0 ? "disabled" : ""} onclick="gxSwap(${i})" title="Ученик это знает — дать другое задание этого же номера">${busy ? '<span class="spin"></span> Подбираю…' : "🔄 Заменить задание"}</button><button class="del" ${GX.busy ? "disabled" : ""} onclick="gxDropTask(${i})">${armed === "drop" + i ? "Точно убрать?" : "✕ Убрать"}</button></div>`;
    };
    window.gxAns.__w = 1;
  }

  // ================= 4. Прогресс по темам =================
  // S.td[sid][topicId] = дата, когда репетитор отметил тему выполненной вручную
  const lessonDone = (sid, tid) => { const L = S.lessons.filter((l) => l.sid == sid && (l.topics || []).includes(tid)).sort((a, b) => a.date.localeCompare(b.date)); return L[0] ? L[0].date : ""; };
  window.tdTog = function (sid, tid) {
    S.td = S.td || {}; const m = (S.td[sid] = S.td[sid] || {});
    if (m[tid]) delete m[tid]; else m[tid] = td();
    upd();
  };
  function topicsCard(s) {
    const T = tp(s.id), tot = T.length, n = T.filter((t) => done(s.id).has(t.id)).length, pc = tot ? Math.round((n / tot) * 100) : 0;
    const row = (t) => { const ld = lessonDone(s.id, t.id), md = ((S.td || {})[s.id] || {})[t.id], ok = !!(ld || md);
      return `<div class="pt-row${ok ? " ok" : ""}"><button class="pt-chk" ${ld ? "disabled" : ""} onclick="tdTog('${s.id}','${t.id}')" aria-label="${ok ? "Снять отметку" : "Отметить выполненной"}">${ok ? "✓" : ""}</button>
        <div class="pt-t"><div>${E(t.title)}</div><div class="mut">${ld ? "пройдено на уроке " + fd(ld) : md ? "отмечено " + fd(md) : t.sids && t.sids.length ? "назначено лично" : t.g ? t.g + " класс" : "для всех классов"}</div></div></div>`; };
    const open = T.filter((t) => !done(s.id).has(t.id)), cl = T.filter((t) => done(s.id).has(t.id));
    return `<div class="card pt-card"><div class="top"><b>Темы программы</b><span class="mut">${n} из ${tot} · ${pc}%</span></div><div class="bar"><i style="width:${pc}%"></i></div>
      ${!s.grade ? `<div class="pt-hint">Укажите класс ученика ниже в «Редактировать» — тогда здесь останутся только темы его класса.</div>` : ""}
      ${tot ? `${open.length ? `<div class="pt-h">Нужно сделать · ${open.length}</div>${open.map(row).join("")}` : ""}${cl.length ? `<div class="pt-h">Выполнено · ${cl.length}</div>${cl.map(row).join("")}` : ""}` : `<div class="mut" style="margin-top:8px">${s.grade ? `Для ${s.grade} класса тем пока нет.` : "Тем пока нет."} Добавьте их во вкладке «Программа» или в «Материалах» кнопкой «+ в программу».</div>`}
      <div style="margin-top:10px"><button onclick="planFor('${s.id}')">+ Назначить тему ученику</button></div></div>`;
  }
  window.planFor = (sid) => { PS.who = "s:" + sid; PS.f = "s:" + sid; tab = "plan"; sel = null; render(); scrollTo(0, 0); };
  function hookStu() {
    if (typeof window.vStudents !== "function" || window.vStudents.__w) return;
    const old = window.vStudents;
    window.vStudents = function () {
      let h = old.apply(this, arguments);
      if (sel && stu(sel)) h = h.replace(/<div class="card"><b>Темы<\/b>[\s\S]*?<\/div>(?=\s*<div class="card"><div class="top"><b>Расписание)/, topicsCard(stu(sel)));
      return h;
    };
    window.vStudents.__w = 1;
  }

  // ================= 4. Программа: темы по классам и ученикам =================
  const PS = { f: "", who: "", open: "" };
  const forWho = (t) => (t.sids && t.sids.length ? t.sids.map((id) => stu(id)).filter(Boolean) : null);
  const audience = (t) => S.students.filter((s) => tp(s.id).includes(t));
  window.plF = (f) => { PS.f = f; render(); };
  window.plOpen = (id) => { PS.open = PS.open === id ? "" : id; render(); };
  window.plWho = (v) => { PS.who = v; };
  window.plAssign = (tid, sid, on) => { const t = S.topics.find((x) => x.id == tid); if (!t) return; const L = new Set(t.sids || []); on ? L.add(sid) : L.delete(sid); t.sids = [...L]; if (!t.sids.length) delete t.sids; upd(); };
  window.plAll = (tid) => { const t = S.topics.find((x) => x.id == tid); if (!t) return; delete t.sids; upd(); };
  window.plGrade = (tid, g) => { const t = S.topics.find((x) => x.id == tid); if (!t) return; t.g = +g || 0; upd(); };
  window.plAdd = () => {
    const L = v("tt").split("\n").map((x) => x.trim()).filter(Boolean); if (!L.length) return flash("Впишите хотя бы одну тему");
    const w = document.getElementById("tw").value, g = +document.getElementById("tg").value || 0;
    L.forEach((x) => { const t = { id: uid(), title: x, g }; if (w.startsWith("s:")) { const s = stu(w.slice(2)); t.sids = [w.slice(2)]; if (!g && s && s.grade) t.g = +s.grade; } S.topics.push(t); });
    upd(); flash(`✅ Добавлено тем: ${L.length}`);
  };
  // v109: удалить сразу все темы (или все темы выбранного фильтра) — с подтверждением «Точно?»
  window.plDelAll = () => {
    const ids = new Set(S.topics.filter(PS.flt || (() => true)).map((t) => t.id)); if (!ids.size || !arm("pldelall")) return;
    S.topics = S.topics.filter((t) => !ids.has(t.id)); S.lessons.forEach((l) => (l.topics = (l.topics || []).filter((x) => !ids.has(x))));
    Object.values(S.td || {}).forEach((m) => ids.forEach((id) => delete m[id])); PS.open = ""; upd(); flash(`🗑 Удалено тем: ${ids.size}`);
  };
  function vPlan2() {
    const grades = [...new Set(S.topics.map((t) => t.g || 0))].sort((a, b) => a - b);
    const flt = (t) => !PS.f || (PS.f === "g0" ? !t.g : PS.f.startsWith("g") ? t.g == +PS.f.slice(1) : PS.f.startsWith("s:") ? tp(PS.f.slice(2)).includes(t) : true);
    PS.flt = flt;
    const L = S.topics.map((t, i) => ({ t, i })).filter(({ t }) => flt(t));
    const fs = PS.f.startsWith("s:") ? stu(PS.f.slice(2)) : null;
    const head = `<div class="card pl-add"><b>Добавить темы</b><div class="mut" style="margin:4px 0 8px">Каждая тема — отдельная строка. Можно вставить сразу весь список. Готовые темы с теорией и заданиями — во вкладке «Материалы», кнопка «+ в программу».</div>
      <textarea id="tt" rows="3" placeholder="Квадратные уравнения&#10;Теорема Пифагора&#10;Производная"></textarea>
      <div class="row" style="margin-top:8px"><select id="tg" aria-label="Класс"><option value="">Для всех классов</option>${GR.map((g) => `<option value="${g}">${g} класс</option>`).join("")}</select>
      <select id="tw" aria-label="Кому" onchange="plWho(this.value)"><option value="">Всем ученикам этого класса</option>${S.students.map((s) => `<option value="s:${s.id}" ${PS.who === "s:" + s.id ? "selected" : ""}>Только ученику: ${E(s.name)}${s.grade ? " (" + s.grade + " кл.)" : ""}</option>`).join("")}</select>
      <button class="pri" onclick="plAdd()">Добавить</button></div></div>`;
    const chips = `<div class="pl-f"><button class="${!PS.f ? "on" : ""}" onclick="plF('')">Все темы · ${S.topics.length}</button>${grades.map((g) => `<button class="${PS.f === "g" + g ? "on" : ""}" onclick="plF('g${g}')">${g ? g + " класс" : "Для всех"} · ${S.topics.filter((t) => (t.g || 0) == g).length}</button>`).join("")}
      ${S.students.length ? `<select onchange="plF(this.value)" aria-label="Темы ученика"><option value="">Темы ученика…</option>${S.students.map((s) => `<option value="s:${s.id}" ${PS.f === "s:" + s.id ? "selected" : ""}>${E(s.name)}</option>`).join("")}</select>` : ""}
      ${L.length ? `<button class="del pl-da" onclick="plDelAll()">${typeof armed !== "undefined" && armed === "pldelall" ? `Точно? Удалить ${L.length} ${PS.f ? "(только показанные)" : "— всю программу"}` : PS.f ? `🗑 Удалить показанные · ${L.length}` : "🗑 Удалить всю программу"}</button>` : ""}</div>`;
    const rows = L.map(({ t, i }) => {
      const who = forWho(t), aud = audience(t), dn = aud.filter((s) => done(s.id).has(t.id)).length, op = PS.open === t.id;
      const tag = who ? who.map((s) => `<span class="pl-who">👤 ${E(s.name)}</span>`).join("") : `<span class="pl-who all">${t.g ? "все ученики " + t.g + " класса" : "все ученики"}</span>`;
      return `<div class="card pl-row${op ? " open" : ""}"><div class="top"><div class="pl-m"><div><span class="pl-n">${i + 1}</span>${t.g ? `<span class="tag">${t.g} кл.</span> ` : ""}<b>${E(t.title)}</b></div>
        <div class="pl-sub">${tag}<span class="mut">выполнили ${dn} из ${aud.length}</span>${fs ? (done(fs.id).has(t.id) ? `<span class="pl-ok">✓ ${E(fs.name)}: выполнено</span>` : `<button class="pl-mk" onclick="tdTog('${fs.id}','${t.id}')">✓ Отметить выполненной у ${E(fs.name)}</button>`) : ""}</div></div>
        <span class="pl-b"><button title="Назначить ученикам" onclick="plOpen('${t.id}')">👤 Кому</button><button onclick="mv(${i},-1)" aria-label="Выше">↑</button><button onclick="mv(${i},1)" aria-label="Ниже">↓</button><button class="del" onclick="delTopic('${t.id}')">✕</button></span></div>
        ${op ? `<div class="pl-as"><div class="row"><label class="mut">Класс темы</label><select onchange="plGrade('${t.id}',this.value)"><option value="0">для всех классов</option>${GR.map((g) => `<option value="${g}" ${t.g == g ? "selected" : ""}>${g} класс</option>`).join("")}</select></div>
          <div class="mut" style="margin:8px 0 6px">Отметьте учеников, которым нужна эта тема. Если не отмечен никто — тема для всех учеников ${t.g ? t.g + " класса" : ""}.</div>
          <div class="pl-st">${S.students.map((s) => { const on = (t.sids || []).includes(s.id), dn2 = done(s.id).has(t.id); return `<label class="pl-s${on ? " on" : ""}"><input type="checkbox" ${on ? "checked" : ""} onchange="plAssign('${t.id}','${s.id}',this.checked)"><span>${E(s.name)}${s.grade ? ` <small>${s.grade} кл.</small>` : ""}</span>${on || !t.sids ? `<button class="pl-d${dn2 ? " ok" : ""}" onclick="event.preventDefault();tdTog('${s.id}','${t.id}')">${dn2 ? "✓ выполнено" : "отметить"}</button>` : ""}</label>`; }).join("") || '<span class="mut">Сначала добавьте учеников.</span>'}</div>
          ${t.sids ? `<button style="margin-top:8px" onclick="plAll('${t.id}')">Снять привязку — тема для всего класса</button>` : ""}</div>` : ""}</div>`;
    }).join("");
    return head + chips + (fs ? `<div class="card pl-sum"><b>${E(fs.name)}</b><span class="mut">${fs.grade ? fs.grade + " класс · " : ""}тем: ${tp(fs.id).length}, выполнено: ${tp(fs.id).filter((t) => done(fs.id).has(t.id)).length}</span><button onclick="sel='${fs.id}';tab='students';render()">Карточка ученика →</button></div>` : "") + (rows || '<div class="mut card">Тем пока нет.</div>');
  }
  function hookPlan() { if (typeof window.vPlan !== "function" || window.vPlan.__w) return; window.vPlan = vPlan2; window.vPlan.__w = 1; }

  function hookDel() { if (typeof window.delStu !== "function" || window.delStu.__w) return; const old = window.delStu;
    window.delStu = function (id) { old.apply(this, arguments); if (!stu(id)) { let ch = false; S.topics.forEach((t) => { if (t.sids && t.sids.includes(id)) { t.sids = t.sids.filter((x) => x != id); if (!t.sids.length) delete t.sids; ch = true; } }); if (S.td && S.td[id]) { delete S.td[id]; ch = true; } if (ch) upd(); } };
    window.delStu.__w = 1; }
  function hook() { hookGx(); hookStu(); hookPlan(); hookDel(); }
  hook(); addEventListener("load", () => { hook(); try { if (["plan", "students", "gen"].includes(tab)) render(); } catch (e) {} });
})();
