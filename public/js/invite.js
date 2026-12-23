/* v133: приглашение по ссылке. Ученик: после входа или регистрации по ссылке /j/<токен> (токен сохранён на странице входа
   или пришёл в ?join=) журнал сам связывает его с репетитором. Репетитор: окно «Ссылка-приглашение» (ivOpen) — копировать,
   поделиться, перевыпустить (старая ссылка перестаёт работать), сколько учеников присоединилось. */
(function () {
  "use strict";
  const W = window;
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = async (m, p, b) => { const r = await fetch(p, { method: m, credentials: "same-origin", headers: { "content-type": "application/json", "x-requested-with": "tutor" }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.message || j.error || "Ошибка"), { status: r.status }); return j; };
  const say = (m) => { try { if (typeof W.flash === "function") W.flash(m); } catch (e) {} };
  // ---------- ученик: присоединиться ----------
  async function tryJoin() {
    let tok = null; try { tok = new URLSearchParams(location.search).get("join"); } catch (e) {}
    if (tok) { ls.set("join_token", tok); try { const u = new URL(location.href); u.searchParams.delete("join"); history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (e) {} }
    tok = ls.get("join_token"); if (!tok || !/^[A-Za-z0-9_-]{22}$/.test(tok)) return;
    const me = await fetch("/api/me", { credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!me) return; // не вошли — токен дождётся входа
    ls.set("join_token", null);
    if (me.role !== "student") { say("⚠️ Это ссылка-приглашение для ученика. Вы вошли как репетитор."); return; }
    try { const r = await api("POST", "/api/invite/join", { token: tok }); const SN = { math: "Математика", rus: "Русский язык", inf: "Информатика" };
      // v137: ссылка из кабинета предмета — ученик попадает в этот предмет; открываем его
      if (r.subj && typeof W.SUBJ === "function" && W.SUBJ() !== r.subj && typeof W.subjSet === "function") W.subjSet(r.subj, { quiet: true });
      say(r.already ? `Вы уже связаны с репетитором ${r.tutor}` : r.added ? `🎉 Репетитор ${r.tutor} теперь занимается с вами и по предмету «${SN[r.subj] || r.subj}»` : `🎉 Готово! Вы связаны с репетитором ${r.tutor}${r.subj && r.subj !== "math" ? ` (${SN[r.subj]})` : ""}. Задания от него появятся в «ДЗ».`); if (typeof W.navGo === "function") setTimeout(() => W.navGo("hw"), 400); }
    catch (e) { say("⚠️ " + e.message); }
  }
  addEventListener("load", () => setTimeout(tryJoin, 1200));
  // ---------- репетитор: окно со ссылкой ----------
  let el = null;
  const close = () => { if (el) { el.remove(); el = null; } };
  W.ivOpen = async function () {
    // v137: у каждого кабинета своя ссылка — ученик попадёт в предмет, из которого она выдана
    const sj = typeof W.SUBJ === "function" ? W.SUBJ() : "math", SN = { math: "математику", rus: "русский язык", inf: "информатику" };
    close(); let d; try { d = await api("GET", "/api/invite?subj=" + sj); } catch (e) { say("⚠️ " + e.message); return; }
    el = document.createElement("div"); el.className = "iv-m"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Ссылка-приглашение");
    const paint = () => { el.innerHTML = `<div class="iv-bg"></div><div class="iv-box"><div class="iv-hd"><b>🔗 Ссылка-приглашение</b><button class="iv-x" aria-label="Закрыть">✕</button></div>
      <p class="mut">Отправьте её ученику в мессенджер. Он откроет, зарегистрируется (или войдёт) — и сразу окажется у вас в «ДЗ». Вводить ID не нужно.</p>
      <p class="iv-sj">Ссылка на <b>${E(SN[sj] || sj)}</b> — ученик попадёт в этот предмет. Для другого предмета переключите его вверху и откройте ссылку там.</p>
      <div class="iv-url"><input readonly value="${E(d.url)}" aria-label="Ссылка"><button class="pri iv-cp">Скопировать</button></div>
      <div class="iv-row">${navigator.share ? `<button class="iv-sh">Поделиться…</button>` : ""}<button class="iv-rs">Новая ссылка</button><span class="mut">Присоединились: <b>${d.joins || 0}</b></span></div>
      <p class="mut iv-note">«Новая ссылка» отключает старую — если ссылка попала не тем людям. Уже присоединившиеся ученики останутся.</p></div>`;
      el.querySelector(".iv-bg").onclick = close; el.querySelector(".iv-x").onclick = close;
      el.querySelector(".iv-cp").onclick = async (ev) => { const inp = el.querySelector("input"); try { await navigator.clipboard.writeText(d.url); ev.target.textContent = "Скопировано ✓"; } catch (e) { inp.select(); } };
      const sh = el.querySelector(".iv-sh"); if (sh) sh.onclick = () => navigator.share({ title: "Приглашение в Scorly", text: "Присоединяйся к занятиям в Scorly:", url: d.url }).catch(() => {});
      el.querySelector(".iv-rs").onclick = async (ev) => { if (ev.target.dataset.arm !== "1") { ev.target.dataset.arm = "1"; ev.target.textContent = "Точно? Старая перестанет работать"; return; } try { d = await api("POST", "/api/invite/reset", { subj: sj }); paint(); say("Новая ссылка готова"); } catch (e) { say("⚠️ " + e.message); } };
    };
    paint(); document.body.appendChild(el);
  };
  addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  const css = `.hw-inv{margin-top:10px;border:0;background:var(--acl);color:var(--ac);border-radius:10px;padding:8px 12px;font-weight:650;cursor:pointer;text-align:left}
  .iv-m{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;padding:16px}.iv-bg{position:absolute;inset:0;background:rgba(10,8,25,.45);backdrop-filter:blur(3px)}
  .iv-box{position:relative;width:min(520px,100%);background:var(--card);color:var(--tx);border:1px solid var(--bd);border-radius:22px;padding:18px 18px 16px;box-shadow:0 30px 80px rgba(0,0,0,.35);display:grid;gap:10px}
  .iv-hd{display:flex;align-items:center;justify-content:space-between;gap:10px}.iv-hd b{font:700 18px var(--f-dis)}.iv-x{border:0;background:var(--acl);color:var(--ac);width:32px;height:32px;border-radius:50%;cursor:pointer}
  .iv-box p{margin:0}.iv-url{display:flex;gap:8px}.iv-url input{flex:1;min-width:0;font:600 13.5px var(--f-ui);padding:10px 12px;border-radius:12px;border:1.5px solid var(--bd);background:var(--bg);color:var(--tx)}
  .iv-sj{font-size:13.5px;padding:8px 12px;border-radius:12px;background:var(--acl);color:var(--tx)}.iv-sj b{color:var(--ac)}
  .iv-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.iv-row .mut{margin-left:auto}.iv-note{font-size:12.5px}
  @media (max-width:560px){.iv-m{place-items:end stretch;padding:0}.iv-box{border-radius:20px 20px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}.iv-url{flex-direction:column}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
