/* Прослойка между журналом и сервером: интерфейс window.hostApi.use(...).
   Возможности реализованы через собственный сервер:
   db → /api/kv, user → сессия, sample → /api/ai, assets → /api/files, downloads → скачивание в браузере. */
(function () {
  "use strict";
  const H = { "x-requested-with": "tutor" };
  const never = new Promise(() => {});

  function fail(code, message, status) { const e = new Error(message); e.code = code; e.status = status; return e; }

  async function req(method, url, body, opt = {}) {
    const h = { ...H, ...(opt.headers || {}) }; let b = body;
    if (body instanceof Blob) h["content-type"] = opt.type || body.type || "application/octet-stream";
    else if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    let r;
    try { r = await fetch(url, { method, headers: h, body: b, credentials: "same-origin", signal: opt.signal }); }
    catch (e) {
      if (e && e.name === "AbortError") throw fail("cancelled", "Отменено");
      throw fail("network", "Нет связи с сервером. Проверьте интернет.");
    }
    let j = null; try { j = await r.json(); } catch {}
    if (r.status === 401 && !opt.noRedirect) { toLogin(); await never; }
    if (r.status === 403 && j && (j.code === "blocked" || j.code === "ip_blocked")) { if (window.showBlocked) window.showBlocked(j); await never; }
    if (r.status === 402 && j && typeof window.paywall === "function") {
      const R = { plan_required: /урок|план/i.test(j.message || "") ? "lessons" : "max", plan_limit: "students", pro_only: /образец/.test(j.message || "") ? "like" : "variant", storage_full: "storage", quota_exceeded: /урок/.test(j.message || "") ? "lessons" : "tasks" };
      const aiQuota = j.code === "quota_exceeded" && /^\/api\/(help|solve|ai|essay)/.test(String(url).replace(/^https?:\/\/[^/]+/, "")); // v148.5: лимит ИИ — текст сервера показывает сам раздел
      if (R[j.code] && !aiQuota) setTimeout(() => window.paywall(R[j.code]), 50);
    }
    if (!r.ok) { const e = fail((j && j.code) || "http_" + r.status, (j && j.message) || "Ошибка сервера (" + r.status + ")", r.status); e.body = j; throw e; }
    return j;
  }
  function toLogin() { location.replace(location.pathname === "/" || location.pathname === "/index.html" ? "/welcome.html" : "/login.html?next=" + encodeURIComponent(location.pathname + location.hash)); }

  function offline() {
    if (document.getElementById("offline")) return;
    const d = document.createElement("div"); d.id = "offline";
    d.innerHTML = '<div><b>Нет связи с сервером</b><p>Данные не загружены, чтобы ничего не потерять. Проверьте интернет и обновите страницу.</p><button onclick="location.reload()">Обновить</button></div>';
    d.style.cssText = "position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:rgba(13,14,34,.6);padding:16px";
    d.firstChild.style.cssText = "background:#fff;color:#1C1E3F;border-radius:18px;padding:22px;max-width:360px;font:15px/1.5 system-ui,sans-serif";
    (document.body || document.documentElement).appendChild(d);
  }

  // ---- кто вошёл и какой тариф ----
  let ME = null;
  function setMe(m) { ME = m; window.__plan = m; document.dispatchEvent(new CustomEvent("plan", { detail: m })); return m; }
  const meP = req("GET", "/api/me").then(setMe).catch((e) => { if (e.code === "network") offline(); throw e; });
  let t = 0;
  window.refreshPlan = () => { clearTimeout(t); t = setTimeout(() => req("GET", "/api/me").then(setMe).catch(() => {}), 800); };

  // ---- возможности ----
  const docRef = (k) => {
    const u = "/api/kv/" + encodeURIComponent(k);
    return {
      get: async () => { const r = await req("GET", u); return { exists: !!r.exists, data: () => r.data, rev: r.rev || 0 }; },
      set: async (d, opt = {}) => { const h = opt.rev !== undefined ? { "x-kv-rev": String(opt.rev) } : {}; const r = await req("PUT", u, d, { headers: h }); return r; },
      delete: async () => { await req("DELETE", u); },
    };
  };
  const db = { collection: () => ({ doc: docRef }), doc: (p) => docRef(String(p).split("/").pop()) };

  const user = {
    id: async () => (await meP).id,
    me: async () => { const m = await meP; return { id: m.id, name: m.email }; },
    isOwner: () => true, canEdit: () => true, can: () => true,
    profiles: async () => ({}), search: async () => [],
  };

  const sample = async () => ({ text: "" });
  sample.json = async (input, o = {}) => {
    const prompt = typeof input === "string" ? input : (input || []).map((m) => m.content).join("\n\n");
    try {
      const r = await req("POST", "/api/ai", { prompt, tier: o.modelTier }, { signal: o.signal });
      return r.value;
    } finally { window.refreshPlan(); }
  };
  sample.limits = async () => ({ images: false });

  const assets = {
    upload: async (blob, o = {}) => { const r = await req("POST", "/api/files?name=" + encodeURIComponent(blob.name || ""), blob, { type: o.type || blob.type }); window.refreshPlan(); return r; },
    delete: async (id) => { const r = await req("DELETE", "/api/files/" + id); window.refreshPlan(); return r; },
    list: async () => req("GET", "/api/files"),
  };

  const downloads = {
    save: async ({ filename, data }) => {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = filename || "file"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return {};
    },
  };

  const caps = { db, user, sample, assets, downloads };
  window.hostApi = {
    use: async (name) => { try { await meP; } catch { await never; } return caps[name] || null; },
  };
  window.tutorApi = req;
})();
