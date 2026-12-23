/* v151. Соревнование и динамика:
   1) «Неделя среди друзей» — рейтинг решённых заданий с понедельника (GET /api/friends/week), карточка над списком
      «Мои люди» во вкладке «Доска» (только у учеников);
   2) «Прогресс между попытками» в результате пробника (GET /api/mock/<id>/progress): столбики тестового балла по всем
      попыткам и сравнение с прошлой по номерам. Вызывается из public/js/mock.js: window.mp151(c). */
(function () {
  "use strict";
  const W = window;
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const api = (m, u) => (typeof W.tutorApi === "function" ? W.tutorApi(m, u) : fetch(u, { credentials: "same-origin", headers: { "x-requested-with": "tutor" } }).then((r) => r.json()));
  const stud = () => !!(W.__plan && W.__plan.role === "student");
  const fmtD = (t) => { try { return new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", ""); } catch (e) { return ""; } };

  // ---------- 1. рейтинг недели ----------
  const WK = { d: null, at: 0, busy: false, err: "" };
  function wkLoad(force) {
    if (WK.busy || (!force && WK.d && Date.now() - WK.at < 60e3)) return;
    WK.busy = true; api("GET", "/api/friends/week").then((d) => { WK.d = d; WK.err = ""; }).catch((e) => { WK.err = (e && e.message) || "Не загрузилось"; })
      .finally(() => { WK.busy = false; WK.at = Date.now(); wkPaint(); });
  }
  function wkHTML() {
    const d = WK.d;
    if (!d) return `<div class="wk-h"><b>Неделя среди друзей</b></div><div class="mut">${WK.err ? "⚠️ " + E(WK.err) : "Загружаю…"}</div>`;
    const max = Math.max(1, ...d.items.map((x) => x.n)), me = d.me || { place: 1, n: 0, of: 1 };
    const head = `<div class="wk-h"><span class="wk-ic" aria-hidden="true">🏆</span><span><b>Неделя среди друзей</b><span class="mut">решено заданий с понедельника</span></span>${d.friends ? `<span class="wk-me">${me.place} место из ${me.of}</span>` : ""}</div>`;
    if (!d.friends) return head + `<p class="wk-empty">Добавь друзей по ID в поле выше — здесь появится рейтинг: кто больше решит за неделю. Ты уже решил(а) <b>${me.n}</b> ${pl(me.n, "задание", "задания", "заданий")}.</p>`;
    const rows = d.items.slice(0, 10).map((x) => `<li class="${x.me ? "me" : ""}"><span class="wk-p${x.place <= 3 ? " t" + x.place : ""}">${x.place}</span><span class="wk-n">${E(x.name)}</span><span class="wk-bar" aria-hidden="true"><i class="wk-w${Math.round((x.n / max) * 20)}"></i></span><b class="wk-v">${x.n}</b></li>`).join("");
    const tip = me.place === 1 && me.n > 0 ? "Ты лидер недели — держи темп!" : me.toLead ? `До первого места — ${me.toLead} ${pl(me.toLead, "задание", "задания", "заданий")}.` : "Реши пару заданий — и ты в игре.";
    return head + `<ol class="wk-l">${rows}</ol><div class="wk-f"><span>${E(tip)}</span><span class="mut">Обновляется в понедельник</span></div>`;
  }
  function wkPaint() {
    const anchor = document.querySelector("#app .bd-add2"); if (!anchor || !stud()) return;
    let el = document.querySelector("#app .wk151");
    if (!el) { el = document.createElement("section"); el.className = "card wk151"; el.setAttribute("aria-label", "Рейтинг недели среди друзей"); anchor.insertAdjacentElement("afterend", el); }
    const h = wkHTML(); if (el._h !== h) { el.innerHTML = h; el._h = h; }
  }
  // вкладка перерисовывается целиком (innerHTML) — после каждой перерисовки возвращаем карточку на место
  let q = 0;
  const obs = new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; if (document.querySelector("#app .bd-add2") && stud()) { wkPaint(); wkLoad(); } }); });
  function boot() { const app = document.getElementById("app"); if (app) obs.observe(app, { childList: true, subtree: true }); else setTimeout(boot, 300); }
  boot();
  W.wk151 = { reload: () => wkLoad(true) };

  // ---------- 2. прогресс между попытками пробника ----------
  const MP = new Map();
  // ключ кэша — пробник и его первичный балл: после самопроверки второй части данные перезапрашиваются
  function mpLoad(id, mock) {
    if (MP.has(id)) return; MP.set(id, null);
    api("GET", `/api/mock/${mock}/progress`).then((d) => MP.set(id, d)).catch((e) => MP.set(id, { err: (e && e.message) || "Не загрузилось" }))
      .finally(() => { document.querySelectorAll(`.mp151[data-id="${id}"]`).forEach((el) => { el.outerHTML = mpHTML(id); }); });
  }
  function chart(d) {
    const A = d.attempts, H = 120, bw = 34, gap = 14, w = A.length * (bw + gap) + gap, top = d.grade ? 5 : 100;
    const bars = A.map((a, i) => { const v = Math.max(0, a.test || 0), h = Math.max(3, Math.round((v / top) * (H - 26))), x = gap + i * (bw + gap), y = H - h;
      return `<g class="${a.cur ? "cur" : ""}"><title>${E(fmtD(a.at))}: ${d.grade ? "отметка " + v : v + " " + pl(v, "балл", "балла", "баллов")} (первичный ${a.primary} из ${a.max})</title><rect class="mp-hit" x="${x - gap / 2}" y="0" width="${bw + gap}" height="${H}"/><rect class="mp-b" x="${x}" y="${y}" width="${bw}" height="${h}" rx="4"/><text class="mp-v" x="${x + bw / 2}" y="${y - 6}">${v}</text></g>`; }).join("");
    const labels = A.map((a) => `<span class="${a.cur ? "cur" : ""}">${a.cur ? "эта" : E(fmtD(a.at))}</span>`).join("");
    return `<div class="mp-ch"><svg viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" role="img" aria-label="Тестовый балл по попыткам: ${A.map((a) => a.test).join(", ")}"><line class="mp-base" x1="0" y1="${H - 0.5}" x2="${w}" y2="${H - 0.5}"/>${bars}</svg><div class="mp-xl">${labels}</div></div>`;
  }
  function mpHTML(id) {
    const d = MP.get(id);
    if (!d) return `<div class="card mp151" data-id="${E(id)}"><b>Прогресс между попытками</b><div class="mut">Загружаю…</div></div>`;
    if (d.err) return `<div class="card mp151" data-id="${E(id)}"><b>Прогресс между попытками</b><div class="mut">⚠️ ${E(d.err)}</div></div>`;
    const unit = (n) => (d.grade ? "" : " " + pl(Math.abs(n), "балл", "балла", "баллов"));
    let h = `<div class="card mp151" data-id="${E(id)}"><div class="mp-h"><b>Прогресс между попытками</b><span class="mut">${d.attempts.length} ${pl(d.attempts.length, "попытка", "попытки", "попыток")}</span></div>`;
    if (!d.prev) return h + (d.attempts.length > 1 ? chart(d) : "") + `<p class="mp-first">Это ${d.attempts.length > 1 ? "самая ранняя попытка" : "первая попытка"}. Реши ещё один пробник — здесь появится сравнение по каждому номеру.</p></div>`;
    const dt = d.deltaTest, cls = dt > 0 ? "up" : dt < 0 ? "down" : "flat";
    h += `<div class="mp-top"><div class="mp-delta ${cls}"><span aria-hidden="true">${dt > 0 ? "↑" : dt < 0 ? "↓" : "→"}</span><b>${dt > 0 ? "+" : ""}${dt}${unit(dt)}</b><span>${d.grade ? "к отметке" : "к прошлой попытке"} (${d.prev.test} → ${d.cur.test})</span></div>${chart(d)}</div>`;
    const chips = (a, c) => a.map((n) => { const it = d.nums.find((x) => x.n === n); return `<span class="mp-c ${c}">№${n}<small>${it.prev}→${it.cur}</small></span>`; }).join("");
    h += `<div class="mp-cmp">${d.better.length ? `<div><h4 class="up">↑ Стало лучше</h4><div class="mp-cs">${chips(d.better, "up")}</div></div>` : ""}${d.worse.length ? `<div><h4 class="down">↓ Просело</h4><div class="mp-cs">${chips(d.worse, "down")}</div></div>` : ""}</div>`;
    if (!d.better.length && !d.worse.length) h += `<p class="mp-first">По номерам — без изменений (${d.same} ${pl(d.same, "номер", "номера", "номеров")} с тем же результатом).</p>`;
    else h += `<p class="mut mp-note">Сравниваются номера, у которых есть баллы в обеих попытках${d.same ? `; без изменений — ${d.same}` : ""}. Номера второй части — только оценённые самопроверкой.</p>`;
    return h + `</div>`;
  }
  W.mp151 = (c) => { if (!c || !/^[a-f0-9]{16}$/.test(String(c.id || "")) || !c.finished) return ""; const k = c.id + "-" + (c.result ? c.result.primary : 0);
    if (!MP.has(k) || (MP.get(k) && MP.get(k).err)) { MP.delete(k); mpLoad(k, c.id); } return mpHTML(k); };
  W.mp151reset = (id) => { if (id) MP.delete(id); else MP.clear(); };
})();
