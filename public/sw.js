/* Service worker: приложение открывается с главного экрана телефона и грузится быстрее.
   Данные (/api, /_blob) никогда не кэшируются — они всегда идут с сервера. */
const V = "tutor-v154";
const SHELL = ["/", "/index.html", "/welcome.html", "/level.html", "/login.html", "/billing.html", "/css/site.css", "/fonts/fonts.css", "/fonts/golos-text.woff", "/fonts/unbounded.woff", "/fonts/lora.woff", "/fonts/lora-italic.woff", "/js/blocked.js", "/js/host-shim.js", "/js/exams.js", "/js/cabinets.js", "/js/role.js", "/js/hw.js", "/js/chat.js", "/js/board.js", "/js/call.js","/js/track.js", "/js/cards-traps.js", "/js/cards.js", "/js/feedback.js", "/js/extras.js", "/js/ui.js", "/js/work.js", "/js/nav.js", "/css/app.css", "/js/mat/core.js", "/js/mat/g1-2.js", "/js/mat/g3-4.js", "/js/mat/g5-6.js", "/js/mat/g7.js", "/js/mat/g8.js", "/js/mat/g9.js", "/js/mat/g10-11.js", "/js/ege/oge15fig.js", "/js/ege/fipifig.js", "/js/ege/basefig.js", "/js/ege/figs.js", "/js/mat/figmap.js", "/js/ege/base-oge.js", "/js/ege/extra-th.js", "/js/ege/practice.js", "/js/ege/theory.js", "/js/news.js", "/js/help.js", "/js/bank.js", "/js/aisolve.js", "/js/live.js", "/js/profile.js", "/js/study.js", "/js/mock.js", "/js/theme.js", "/js/rus.js", "/js/inf.js", "/js/inf/data.js", "/js/inf/data-oge.js", "/js/whatsnew.js", "/js/invite.js", "/css/inf.css", "/fonts/dejavu-mono.woff", "/fonts/dejavu-mono-bold.woff", "/js/rus/lessons.js", "/css/rus.css", "/manifest.webmanifest", "/icons/icon.svg", "/icons/icon-192.png", "/css/bank150.css", "/css/progress150.css", "/css/onboard150.css", "/css/social151.css", "/css/parent151.css", "/css/plan151.css", "/css/find151.css", "/js/bank150.js", "/js/progress150.js", "/js/onboard150.js", "/js/social151.js", "/js/plan151.js", "/js/pwa151.js", "/js/find151.js", "/js/lazy151.js", "/css/survey-banner.css", "/js/survey-banner.js"];

self.addEventListener("install", (e) => {
  // файлы оболочки берём из сети, минуя кэш браузера, — чтобы новая версия приложения не собиралась из старых файлов
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.origin === location.origin && (u.pathname.startsWith("/api/") || u.pathname.startsWith("/_blob/") || u.pathname.startsWith("/r/"))) return; // /r/ — отчёт для родителей: не кэшируем
  const sameOrigin = u.origin === location.origin;
  const isCdn = /^(cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com)$/.test(u.hostname);
  if (!sameOrigin && !isCdn) return;
  // Сначала сеть (чтобы обновления приходили сразу), при отсутствии сети — копия из кэша.
  e.respondWith(
    // v151: файлы с ?v=<хеш> неизменны — их не перепроверяем
    fetch(sameOrigin && !(u.searchParams.has("v") && /\.(js|css)$/.test(u.pathname)) && /\.(js|css|html)$|\/$/.test(u.pathname) && e.request.mode !== "navigate" ? new Request(e.request, { cache: "no-cache" }) : e.request)
      .then((r) => { if (r.ok && (sameOrigin || r.type === "cors" || r.type === "opaque")) { const c = r.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: sameOrigin && /\.(html|js|css)$/.test(u.pathname) }).then((r) => r || caches.match("/index.html")))
  );
});

// v63: уведомления-напоминания (Web Push). Содержимое шифрует сервер; здесь только показываем и открываем нужную страницу.
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (er) { d = { title: "Scorly", body: e.data ? e.data.text() : "" }; }
  const url = typeof d.url === "string" && d.url.startsWith("/") ? d.url : "/";
  e.waitUntil(self.registration.showNotification(String(d.title || "Scorly").slice(0, 80), { body: String(d.body || "").slice(0, 240), icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: "remind", data: { url } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => { for (const c of cs) { if (new URL(c.url).origin === self.location.origin && "focus" in c) { c.navigate(url).catch(() => {}); return c.focus(); } } return self.clients.openWindow(url); }));
});
