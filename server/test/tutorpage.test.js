// «Страница репетитора» /t/<slug>: создание, правка, публикация и снятие, адрес (проверка и занятость), фото,
// экранирование, почта только если указана, ученик не может создать страницу, 404 у черновика, sitemap.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-tpage-"));
Object.assign(process.env, { DATA_DIR: dir, AI_PROVIDER: "mock", DEMO_BILLING: "1", PUBLIC_URL: "http://localhost", MAIL_PROVIDER: "log", REGISTER_VERIFY: "0", TPAGE_OWNERS: "@tpage-test.ru" });
const { createServer } = await import("../src/server.js");
const { db } = await import("../src/db.js");
const TP = await import("../src/tutorpage.js");
let srv, base;
before(async () => { srv = createServer(); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });

let n = 0;
async function user(role, first, last) {
  let cookie = "";
  const c = async (method, p, body, type) => {
    const h = { "x-requested-with": "tutor", "content-type": type || "application/json" }; if (cookie) h.cookie = cookie;
    const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : type ? body : JSON.stringify(body) });
    const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    const ct = r.headers.get("content-type") || ""; return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text(), headers: r.headers };
  };
  const email = `t${++n}x${Date.now() % 1e6}@tpage-test.ru`;
  const r = await c("POST", "/api/auth/register", { email, password: "password123", consent: true, role, firstName: first, lastName: last });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  c.email = email; c.cookie = () => cookie; return c;
}
const anon = async (p, h = {}) => { const r = await fetch(base + p, { headers: h }); return { status: r.status, body: await r.text(), headers: r.headers }; };
const page = (o = {}) => ({ slug: "anna-math", headline: "Готовлю к ЕГЭ профиль", about: "Опыт 9 лет.\n\nМехмат МГУ.", subjects: ["m_egep", "m_oge"], grades: [9, 10, 11], exp: 9,
  results: ["Ученица сдала ЕГЭ профиль на 94"], formats: ["Индивидуально онлайн · 60 мин · 2000 ₽"], reviews: [{ who: "Мама ученицы 11 кл.", text: "Спасибо!", date: "2026-07" }], tg: "@anna_math", ...o });
// крошечные настоящие картинки
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const JPG_EXIF = (() => { // JPEG с блоком EXIF (APP1), в котором «геометка»
  const soi = Buffer.from([0xff, 0xd8]), exifBody = Buffer.concat([Buffer.from("Exif\0\0GPS-SECRET-55.75,37.61", "latin1")]);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), Buffer.from([(exifBody.length + 2) >> 8, (exifBody.length + 2) & 255]), exifBody]);
  const app0b = Buffer.from("JFIF\0\x01\x01\0\0\x01\0\x01\0\0", "latin1"), app0 = Buffer.concat([Buffer.from([0xff, 0xe0, 0, app0b.length + 2]), app0b]);
  return Buffer.concat([soi, app0, app1, Buffer.from([0xff, 0xda, 0, 2]), Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), Buffer.from([0xff, 0xd9])]);
})();

test("страница: создание, правка, публикация, снятие с публикации; черновик — 404", async () => {
  const T = await user("tutor", "Анна", "Смирнова");
  let r = await T("GET", "/api/tpage"); assert.equal(r.status, 200); assert.equal(r.body.page, null);
  assert.deepEqual(r.body.account, { first: "Анна", last: "Смирнова" }); assert.equal(r.body.base, "http://localhost/t/");
  r = await T("POST", "/api/tpage", page()); assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.page.slug, "anna-math"); assert.equal(r.body.page.published, false); assert.equal(r.body.page.url, "http://localhost/t/anna-math");
  assert.equal(r.body.page.data.first, "Анна", "имя взято из аккаунта"); assert.equal(r.body.page.data.tg, "anna_math", "@ убран");
  assert.equal((await anon("/t/anna-math")).status, 404, "черновик не открывается");
  const nf = await anon("/t/anna-math"); assert.match(nf.body, /Страница не найдена/); assert.match(nf.headers.get("x-robots-tag"), /noindex/);
  // публикация
  r = await T("POST", "/api/tpage/publish", { on: true }); assert.equal(r.status, 200); assert.equal(r.body.page.published, true);
  let p = await anon("/t/anna-math"); assert.equal(p.status, 200);
  assert.match(p.body, /<h1>Анна Смирнова<\/h1>/); assert.match(p.body, /Готовлю к ЕГЭ профиль/); assert.match(p.body, /Мама ученицы 11 кл\./);
  assert.match(p.body, /href="https:\/\/t\.me\/anna_math"/); assert.match(p.body, /Написать в Telegram/); assert.doesNotMatch(p.body, /Позвонить/, "без телефона нет «Позвонить»");
  assert.match(p.body, /Как проходят занятия/); assert.match(p.body, /Занятия проходят в Scorly/); assert.match(p.body, /Страница создана в Scorly/); assert.match(p.body, /href="\/welcome\.html"/);
  assert.match(p.body, /data-subj="math"/);
  // SEO и безопасность
  assert.match(p.body, /<meta name="robots" content="index,follow/); assert.equal(p.headers.get("x-robots-tag"), null);
  assert.match(p.body, /<link rel="canonical" href="http:\/\/localhost\/t\/anna-math">/);
  assert.match(p.body, /<meta property="og:title" content="Анна Смирнова — репетитор по математике/); assert.match(p.body, /<meta property="og:image" content="http:\/\/localhost\/img\/og-tutor\.jpg">/);
  assert.match(p.body, /<meta name="twitter:card" content="summary_large_image">/); assert.match(p.body, /<meta name="description" content="Готовлю к ЕГЭ профиль/);
  assert.ok(!/<script/i.test(p.body), "на странице нет скриптов"); assert.ok(!/ style="/i.test(p.body), "нет встроенных стилей"); assert.ok(!/https?:\/\/(?!t\.me|localhost|wa\.me)/.test(p.body.replace(/xmlns="[^"]+"/g, "")), "нет внешних ресурсов");
  const csp = p.headers.get("content-security-policy"); assert.match(csp, /default-src 'none'/); assert.match(csp, /frame-ancestors 'none'/); assert.doesNotMatch(csp, /script-src/);
  assert.ok(fs.existsSync(path.resolve("../public/img/og-tutor.jpg")) || fs.existsSync(path.resolve("public/img/og-tutor.jpg")), "картинка по умолчанию на месте");
  // правка (опубликованная остаётся опубликованной), смена адреса — старый перестаёт работать
  r = await T("POST", "/api/tpage", page({ slug: "anna-smirnova", headline: "Новый заголовок", firstOnly: true }));
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.page.published, true);
  assert.equal((await anon("/t/anna-math")).status, 404);
  p = await anon("/t/Anna-Smirnova/"); assert.equal(p.status, 200, "адрес без учёта регистра"); assert.match(p.body, /Новый заголовок/); assert.match(p.body, /<h1>Анна<\/h1>/, "только имя"); assert.doesNotMatch(p.body, /Смирнова/);
  // снять с публикации
  r = await T("POST", "/api/tpage/publish", { on: false }); assert.equal(r.body.page.published, false);
  assert.equal((await anon("/t/anna-smirnova")).status, 404);
  // счётчик просмотров
  assert.ok((await T("GET", "/api/tpage")).body.page.views >= 2);
});

test("адрес: формат, зарезервированные слова, занятость", async () => {
  const A = await user("tutor", "Ольга", "Первая"), B = await user("tutor", "Ольга", "Вторая");
  for (const bad of ["ab", "a".repeat(31), "-anna", "anna-", "an--na", "анна", "an na", "an_na", "api", "admin", "login", "r", "t", "sitemap", "scorly", "welcome"]) {
    const r = await A("POST", "/api/tpage", page({ slug: bad })); assert.equal(r.status, 400, "принят адрес " + bad); assert.equal(r.body.code, "bad_slug");
  }
  assert.equal((await A("POST", "/api/tpage", page({ slug: "Olga-Math" }))).body.page.slug, "olga-math", "приводится к нижнему регистру");
  let r = await B("POST", "/api/tpage", page({ slug: "olga-math" })); assert.equal(r.status, 409); assert.equal(r.body.code, "slug_taken");
  r = await B("GET", "/api/tpage/slug?s=olga-math"); assert.equal(r.body.ok, false); assert.match(r.body.reason, /занят/);
  r = await A("GET", "/api/tpage/slug?s=olga-math"); assert.equal(r.body.ok, true, "свой адрес — свободен");
  r = await B("GET", "/api/tpage/slug?s=api"); assert.equal(r.body.ok, false); assert.match(r.body.reason, /зарезервирован/);
  r = await B("GET", "/api/tpage/slug?s=olga-2"); assert.equal(r.body.ok, true);
  assert.equal((await B("POST", "/api/tpage", page({ slug: "olga-2" }))).status, 200);
  // одна страница на репетитора: повторный POST меняет ту же
  assert.equal(db.prepare("SELECT COUNT(*) n FROM tutor_pages WHERE user_id IN (SELECT id FROM users WHERE email IN (?,?))").get(A.email, B.email).n, 2);
});

test("проверка полей: длина, контакты, публикация без контакта, ограничения списков", async () => {
  const T = await user("tutor", "Пётр", "Полей");
  const bad = async (o, code) => { const r = await T("POST", "/api/tpage", page({ slug: "petr-f", ...o })); assert.equal(r.status, 400, JSON.stringify(o).slice(0, 80)); if (code) assert.equal(r.body.code, code); return r; };
  await bad({ headline: "x".repeat(91) }, "too_long"); await bad({ about: "x".repeat(1501) }, "too_long");
  await bad({ results: Array(9).fill("р") }, "too_many"); await bad({ formats: Array(7).fill("ф") }, "too_many");
  await bad({ reviews: Array(11).fill({ who: "Мама", text: "Хорошо" }) }, "too_many"); await bad({ reviews: [{ who: "Мама", text: "x".repeat(601) }] }, "too_long");
  await bad({ reviews: [{ who: "Мама", text: "Ок", date: "вчера" }] }, "bad_date");
  await bad({ tg: "ab" }, "bad_tg"); await bad({ phone: "12" }, "bad_phone"); await bad({ phone: "+7 999 abc" }, "bad_phone"); await bad({ email: "not-an-email" }, "bad_email");
  await bad({ exp: 99 }, "bad_exp"); await bad({ exp: 2.5 }, "bad_exp"); await bad({ first: "<b>" }, "bad_name");
  // ровно на границе — можно
  let r = await T("POST", "/api/tpage", page({ slug: "petr-f", headline: "я".repeat(90), about: "я".repeat(1500), tg: "", phone: "8 (999) 123-45-67", wa: true, results: Array(8).fill("р"), formats: Array(6).fill("ф"), reviews: Array(10).fill({ who: "Мама", text: "Хорошо" }) }));
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.page.data.phone, "+79991234567"); assert.equal(r.body.page.data.wa, true);
  r = await T("POST", "/api/tpage/publish", { on: true }); assert.equal(r.status, 200);
  const p = await anon("/t/petr-f"); assert.match(p.body, /href="tel:\+79991234567"/); assert.match(p.body, /Позвонить/); assert.match(p.body, /https:\/\/wa\.me\/79991234567/); assert.match(p.body, /\+7 999 123-45-67/);
  // без контактов опубликовать нельзя (и опубликованную нельзя сохранить без контактов)
  r = await T("POST", "/api/tpage", page({ slug: "petr-f", tg: "", phone: "", email: "" })); assert.equal(r.status, 400); assert.equal(r.body.code, "incomplete");
  r = await T("POST", "/api/tpage", page({ slug: "petr-f", tg: "", phone: "", email: "", published: false })); assert.equal(r.status, 200);
  r = await T("POST", "/api/tpage/publish", { on: true }); assert.equal(r.status, 400); assert.match(r.body.message, /контакт/);
  // ссылка t.me тоже понимается
  r = await T("POST", "/api/tpage", page({ slug: "petr-f", tg: "https://t.me/petr_teacher" })); assert.equal(r.body.page.data.tg, "petr_teacher");
});

test("почта на странице — только если репетитор её указал", async () => {
  const T = await user("tutor", "Мария", "Почтова");
  await T("POST", "/api/tpage", page({ slug: "maria-p", published: true }));
  let p = await anon("/t/maria-p"); assert.equal(p.status, 200);
  assert.ok(!p.body.includes(T.email), "почта аккаунта не показывается"); assert.ok(!p.body.includes("@tpage-test.ru")); assert.doesNotMatch(p.body, /mailto:/);
  await T("POST", "/api/tpage", page({ slug: "maria-p", email: "Maria.Public@Mail.ru" }));
  p = await anon("/t/maria-p"); assert.match(p.body, /href="mailto:maria\.public@mail\.ru"/); assert.ok(!p.body.includes(T.email), "почта аккаунта по-прежнему скрыта");
});

test("экранирование: HTML и кавычки в любом поле не попадают на страницу как разметка", async () => {
  const T = await user("tutor", "Ирина", "Безопасная");
  const X = `<script>alert(1)</script><img src=x onerror=alert(2)>"'&`;
  const r = await T("POST", "/api/tpage", page({ slug: "irina-x", published: true, headline: X.slice(0, 80), about: X + "\n\n" + X, results: [X], formats: [X + " · 60 мин · <b>1</b> ₽"], reviews: [{ who: X.slice(0, 50), text: X }] }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const p = await anon("/t/irina-x"); assert.equal(p.status, 200);
  assert.ok(!/<script/i.test(p.body), "тег script"); assert.ok(!/<img src=x/i.test(p.body), "тег img"); assert.match(p.body, /&lt;b&gt;1&lt;\/b&gt; ₽/, "цена экранирована");
  assert.ok(!/<[^>]*onerror/i.test(p.body.replace(/="[^"]*"/g, '=""')), "атрибут onerror у тега (текст внутри значений атрибутов не в счёт — он экранирован)");
  assert.match(p.body, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/); assert.match(p.body, /&quot;&#39;&amp;/);
  // в <title> и meta — тоже экранировано
  const head = p.body.slice(0, p.body.indexOf("</head>")); assert.ok(!/<script/i.test(head)); assert.match(head, /content="&lt;script&gt;/);
  // предпросмотр в редакторе — та же экранированная разметка
  const pv = await T("POST", "/api/tpage/preview", page({ slug: "irina-x", headline: X.slice(0, 80) })); assert.equal(pv.status, 200);
  assert.ok(!/<script/i.test(pv.body.html)); assert.match(pv.body.html, /noindex/);
  // предпросмотр терпит недописанные поля
  const pv2 = await T("POST", "/api/tpage/preview", page({ slug: "irina-x", tg: "ab", headline: "x".repeat(200) })); assert.equal(pv2.status, 200); assert.doesNotMatch(pv2.body.html, /t\.me\/ab"/);
});

test("ученик не может создать страницу; без входа — 401", async () => {
  const S = await user("student", "Петя", "Учеников");
  for (const [m, p, b] of [["GET", "/api/tpage"], ["POST", "/api/tpage", page({ slug: "petya-st" })], ["POST", "/api/tpage/publish", { on: true }], ["GET", "/api/tpage/slug?s=petya"], ["POST", "/api/tpage/preview", page()]]) {
    const r = await S(m, p, b); assert.equal(r.status, 403, m + " " + p);
  }
  assert.equal((await S("POST", "/api/tpage/photo", PNG, "image/png")).status, 403);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM tutor_pages WHERE slug='petya-st'").get().n, 0);
  const r = await fetch(base + "/api/tpage", { method: "POST", headers: { "x-requested-with": "tutor", "content-type": "application/json" }, body: JSON.stringify(page({ slug: "nobody" })) });
  assert.equal(r.status, 401);
  const csrf = await fetch(base + "/api/tpage", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); assert.equal(csrf.status, 403, "без заголовка CSRF");
});

test("фото: только JPEG/PNG/WebP по содержимому, до 2 МБ, без EXIF; черновик видно только владельцу", async () => {
  const T = await user("tutor", "Фёдор", "Фотов"), O = await user("tutor", "Чужой", "Репетитор");
  assert.equal((await T("POST", "/api/tpage/photo", PNG, "image/png")).status, 404, "сначала страница");
  await T("POST", "/api/tpage", page({ slug: "fedor-ph" }));
  let r = await T("POST", "/api/tpage/photo", Buffer.from("<svg onload=alert(1)>"), "image/svg+xml"); assert.equal(r.status, 415);
  r = await T("POST", "/api/tpage/photo", Buffer.from("<html>not an image</html>".repeat(3)), "image/png"); assert.equal(r.status, 415, "тип по содержимому, а не по заголовку");
  r = await T("POST", "/api/tpage/photo", PNG, "image/jpeg"); assert.equal(r.status, 415, "заголовок не совпадает с содержимым");
  r = await T("POST", "/api/tpage/photo", Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]), "image/png"); assert.equal(r.status, 413);
  r = await T("POST", "/api/tpage/photo", JPG_EXIF, "image/jpeg"); assert.equal(r.status, 200, JSON.stringify(r.body));
  const url = r.body.page.photo; assert.match(url, /^\/tp\/[a-f0-9]{32}\.jpg$/);
  const file = path.join(dir, "tpage", url.slice(4)); assert.ok(fs.existsSync(file));
  const saved = fs.readFileSync(file); assert.ok(!saved.includes("GPS-SECRET"), "EXIF вырезан"); assert.ok(saved.includes("JFIF"), "остальное на месте");
  // черновик: фото видит только владелец
  assert.equal((await anon(url)).status, 404);
  assert.equal((await anon(url, { cookie: O.cookie() })).status, 404, "чужой репетитор не видит");
  const own = await anon(url, { cookie: T.cookie() }); assert.equal(own.status, 200); assert.equal(own.headers.get("content-type"), "image/jpeg"); assert.match(own.headers.get("cache-control"), /no-store/);
  // опубликовали — фото видно всем и попадает в og:image
  await T("POST", "/api/tpage/publish", { on: true });
  const pub = await anon(url); assert.equal(pub.status, 200); assert.equal(pub.headers.get("x-content-type-options"), "nosniff"); assert.match(pub.headers.get("content-security-policy"), /sandbox/);
  const p = await anon("/t/fedor-ph"); assert.match(p.body, new RegExp(`<meta property="og:image" content="http://localhost${url}">`)); assert.match(p.body, /<meta name="twitter:card" content="summary">/); assert.match(p.body, new RegExp(`<img src="${url}"`));
  // замена: старый файл удаляется; PNG тоже принимается
  r = await T("POST", "/api/tpage/photo", PNG, "image/png"); assert.equal(r.status, 200); assert.ok(!fs.existsSync(file), "старое фото удалено");
  assert.match(r.body.page.photo, /\.png$/); assert.equal((await anon(url)).status, 404);
  r = await T("DELETE", "/api/tpage/photo"); assert.equal(r.body.page.photo, null);
  assert.ok(TP.stripMeta(Buffer.from([0xff, 0xd8, 0x00, 0x00]), "jpg") === null, "битый JPEG отклоняется");
  // WebP: блоки EXIF/XMP вырезаются, флаги VP8X сбрасываются, размер RIFF пересчитан
  const ch = (t, d) => { const h = Buffer.alloc(8); h.write(t, 0, "latin1"); h.writeUInt32LE(d.length, 4); return Buffer.concat([h, d, d.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
  const vp8x = Buffer.alloc(10); vp8x[0] = 0x08 | 0x04;
  const chunks = Buffer.concat([ch("VP8X", vp8x), ch("VP8L", Buffer.from([0x2f, 1, 2, 3, 4])), ch("EXIF", Buffer.from("GPS-SECRET")), ch("XMP ", Buffer.from("<x/>"))]);
  const riff = Buffer.alloc(12); riff.write("RIFF", 0, "latin1"); riff.writeUInt32LE(chunks.length + 4, 4); riff.write("WEBP", 8, "latin1");
  const w = Buffer.concat([riff, chunks]); assert.equal(TP.sniff(w), "webp");
  const ws = TP.stripMeta(w, "webp"); assert.ok(ws && !ws.includes("GPS-SECRET") && !ws.includes("XMP ")); assert.equal(ws[20] & 0x0c, 0); assert.equal(ws.readUInt32LE(4), ws.length - 8);
});

test("sitemap.xml и robots.txt: только опубликованные страницы", async () => {
  const A = await user("tutor", "Сайт", "Первый"), B = await user("tutor", "Сайт", "Второй");
  await A("POST", "/api/tpage", page({ slug: "site-public", published: true }));
  await B("POST", "/api/tpage", page({ slug: "site-draft" }));
  let r = await anon("/sitemap.xml"); assert.equal(r.status, 200); assert.match(r.headers.get("content-type"), /xml/);
  assert.match(r.body, /^<\?xml/); assert.match(r.body, /<loc>http:\/\/localhost\/t\/site-public<\/loc>/); assert.doesNotMatch(r.body, /site-draft/); assert.match(r.body, /welcome\.html/);
  await A("POST", "/api/tpage/publish", { on: false });
  r = await anon("/sitemap.xml"); assert.doesNotMatch(r.body, /site-public/);
  for (const row of db.prepare("SELECT slug FROM tutor_pages WHERE published=0").all()) assert.ok(!r.body.includes("/t/" + row.slug + "<"), "черновик в sitemap: " + row.slug);
  const rb = await anon("/robots.txt"); assert.equal(rb.status, 200); assert.match(rb.body, /Sitemap: http:\/\/localhost\/sitemap\.xml/); assert.match(rb.body, /Disallow: \/api\//);
});

test("лимит запросов к /t/ с одного адреса; удаление аккаунта убирает страницу и фото", async () => {
  const T = await user("tutor", "Лимит", "Тестов");
  await T("POST", "/api/tpage", page({ slug: "limit-t", published: true }));
  const ph = (await T("POST", "/api/tpage/photo", PNG, "image/png")).body.page.photo, file = path.join(dir, "tpage", ph.slice(4));
  let last = 0; for (let i = 0; i < 130; i++) last = (await anon("/t/limit-t")).status;
  assert.equal(last, 429, "после 120 открытий за 15 минут — 429");
  const r = await T("DELETE", "/api/me", { password: "password123" }); assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM tutor_pages WHERE slug='limit-t'").get().n, 0); assert.ok(!fs.existsSync(file), "фото удалено с диска");
});

test("v132: страница — только у владельца платформы (TPAGE_OWNERS); у остальных репетиторов — нет", async () => {
  const X = await (async () => { let cookie = ""; const c = async (method, p, body) => { const h = { "x-requested-with": "tutor", "content-type": "application/json" }; if (cookie) h.cookie = cookie; const r = await fetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0]; const ct = r.headers.get("content-type") || ""; return { status: r.status, body: ct.includes("json") ? await r.json() : await r.text() }; };
    const r = await c("POST", "/api/auth/register", { email: `other${Date.now() % 1e6}@other-tutor.ru`, password: "password123", consent: true, pd: true, role: "tutor", firstName: "Олег", lastName: "Другой" }); assert.equal(r.status, 200); return c; })();
  assert.equal((await X("GET", "/api/me")).body.tpage, false, "в /api/me — флаг выключен");
  assert.equal((await X("GET", "/api/tpage")).status, 403, "редактор закрыт");
  assert.equal((await X("POST", "/api/tpage", { slug: "oleg-x", headline: "Тест", subjects: ["m_oge"], tg: "oleg" })).status, 403, "создать нельзя");
  // страница, созданная раньше (до ограничения), не открывается и не попадает в sitemap
  const { db } = await import("../src/db.js"); const u = db.prepare("SELECT id FROM users WHERE email LIKE '%@other-tutor.ru'").get();
  db.prepare("INSERT INTO tutor_pages(user_id,slug,data,published,created_at,updated_at,published_at) VALUES(?,?,?,?,?,?,?)").run(u.id, "oleg-old", JSON.stringify({ first: "Олег", subjects: ["m_oge"], tg: "oleg" }), 1, Date.now(), Date.now(), Date.now());
  assert.equal((await anon("/t/oleg-old", { "x-forwarded-for": "10.77.0.1" })).status, 404, "чужая старая страница не открывается");
  assert.ok(!(await anon("/sitemap.xml", { "x-forwarded-for": "10.77.0.2" })).body.includes("oleg-old"), "и не в карте сайта");
});

test("v136: карточка репетитора-владельца — в /api/me у учеников (только опубликованная), у репетиторов её нет", async () => {
  TP.ownerCardReset();
  const S = await user("student", "Петя", "Учеников");
  let me = (await S("GET", "/api/me")).body;
  // в этом файле страница anna-math уже опубликована и снята; публикуем заново — карточка появляется
  const T = await user("tutor", "Вера", "Карточкина");
  let r = await T("POST", "/api/tpage", page({ slug: "vera-card", headline: "Готовлю к ОГЭ" })); assert.equal(r.status, 200, JSON.stringify(r.body));
  r = await T("POST", "/api/tpage/publish", { on: true }); assert.equal(r.status, 200);
  TP.ownerCardReset();
  me = (await S("GET", "/api/me")).body;
  assert.ok(me.tutorCard, "у ученика есть карточка"); assert.match(me.tutorCard.url, /^\/t\/[\w-]+$/); assert.match(me.tutorCard.name, /^[А-ЯЁ][а-яё]+ [А-ЯЁ][а-яё]+$/, "имя и фамилия — из аккаунта");
  assert.equal(typeof me.tutorCard.reviews, "number");
  assert.equal((await T("GET", "/api/me")).body.tutorCard, undefined, "репетитору карточка в меню не нужна");
  // снятие с публикации — карточка исчезает (если других опубликованных страниц нет)
  db.prepare("UPDATE tutor_pages SET published=0").run(); TP.ownerCardReset();
  assert.equal((await S("GET", "/api/me")).body.tutorCard, null, "нет опубликованной страницы — нет карточки");
});
