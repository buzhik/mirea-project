// «Страница репетитора»: публичная страница /t/<slug>, которую репетитор отправляет родителям и ученикам, публикует на Авито
// и в соцсетях. Одна страница на репетитора (таблица tutor_pages). Редактор — public/js/tpage.js, стили — public/css/tpage.css.
// Страница — серверная разметка без скриптов, всё экранируется, строгая CSP (как «Отчёт для родителей», server/src/parent.js).
// Опубликованные страницы индексируются и попадают в /sitemap.xml; черновик и несуществующий адрес — 404.
// Фото: до 2 МБ, только JPEG/PNG/WebP (тип по первым байтам, а не по заголовку), метаданные (EXIF с геометкой и т. п.) вырезаются;
// лежит в data/tpage/<32 hex>.<ext> и отдаётся по /tp/<имя> — всем, если страница опубликована, иначе только владельцу.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, now } from "./db.js";
import { config } from "./config.js";
import { maskBad, hasBad } from "./profanity.js";
import { cleanName, validEmail, normEmail } from "./auth.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
export const PHOTO_DIR = path.resolve(config.dataDir, "tpage");
export const PHOTO_MAX = 2 * 1024 * 1024;
export const PHOTO_RX = /^([a-f0-9]{32})\.(jpg|png|webp)$/;
const PHOTO_TYPE = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// ---------- адрес страницы ----------
export const SLUG_RX = /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/;
/** слова, которые нельзя занять: служебные адреса сайта, роли, «официальные» названия */
export const RESERVED = new Set(("api admin administrator root login logout register signup signin auth reset password r t tp me my profile settings account "
  + "billing pay payment payments robokassa yookassa legal oferta offer privacy terms policy help support faq about contact contacts "
  + "welcome index home static assets public js css fonts img icons vendor blob _blob files file upload uploads sitemap robots manifest sw "
  + "app www mail email smtp news blog docs doc test demo null undefined new edit delete official moderator mod staff team "
  + "scorly myscorly tutor tutors teacher teachers student students parent parents report reports ege oge base kege board chat hw mock bank").split(/\s+/));
export function slugProblem(s) {
  s = String(s || "");
  if (s.length < 3 || s.length > 30) return "Адрес — от 3 до 30 символов";
  if (!SLUG_RX.test(s)) return "Адрес — только латинские буквы, цифры и дефис (не в начале и не в конце)";
  if (s.includes("--")) return "Адрес не может содержать два дефиса подряд";
  if (RESERVED.has(s) || RESERVED.has(s.replace(/-/g, ""))) return "Этот адрес зарезервирован — выберите другой";
  if (hasBad(s.replace(/-/g, " "))) return "Выберите другой адрес";
  return "";
}
const normSlug = (s) => String(s || "").trim().toLowerCase();

// ---------- предметы и экзамены (чипы) ----------
/** ключ → [предмет, подпись чипа] */
export const SUBJECTS = {
  m_egep: ["math", "ЕГЭ профиль"], m_egeb: ["math", "ЕГЭ база"], m_oge: ["math", "ОГЭ"],
  r_ege: ["rus", "ЕГЭ"], r_oge: ["rus", "ОГЭ"],
  i_ege: ["inf", "ЕГЭ"],
};
export const SUBJ_NAME = { math: "Математика", rus: "Русский язык", inf: "Информатика" };
const SUBJ_DAT = { math: "математике", rus: "русскому языку", inf: "информатике" }; // «репетитор по …»
export const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const LIMITS = { headline: 90, about: 1500, results: 8, result: 140, formats: 6, format: 120, reviews: 10, review: 600, who: 60, exp: 60 };

// ---------- проверка и очистка полей ----------
const oneLine = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s{2,}/g, " ").trim();
const multiLine = (s) => String(s ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]+/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
function text(v, max, label, multi = false) {
  const s = multi ? multiLine(v) : oneLine(v);
  if ([...s].length > max) throw Err(400, "too_long", `${label}: не длиннее ${max} символов`);
  return maskBad(s);
}
/** Telegram: «@user», «t.me/user», «https://t.me/user» → «user» */
export function normTg(v) {
  let s = oneLine(v).replace(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  if (!s) return "";
  if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(s)) throw Err(400, "bad_tg", "Telegram: имя пользователя — 5–32 латинских букв, цифр или «_», например @anna_math");
  return s;
}
/** телефон → «+79991234567»; российские 8XXXXXXXXXX и 9XXXXXXXXX приводятся к +7 */
export function normPhone(v) {
  const raw = oneLine(v); if (!raw) return "";
  if (/[^\d+\s()\-.]/.test(raw)) throw Err(400, "bad_phone", "Телефон: только цифры, пробелы, скобки и дефисы");
  let d = raw.replace(/\D/g, "");
  if (!raw.startsWith("+")) { if (d.length === 11 && d[0] === "8") d = "7" + d.slice(1); else if (d.length === 10 && d[0] === "9") d = "7" + d; }
  if (d.length < 10 || d.length > 15) throw Err(400, "bad_phone", "Телефон: проверьте номер, например +7 999 123-45-67");
  return "+" + d;
}
export const fmtPhone = (p) => { const d = String(p || "").replace(/\D/g, ""); return d.length === 11 && d[0] === "7" ? `+7 ${d.slice(1, 4)} ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9)}` : "+" + d; };
const DATE_RX = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/;

/** приводит анкету из запроса к сохраняемому виду; ошибки — 400 с понятным текстом */
export function cleanData(b, acc, lenient = false) {
  // lenient — предпросмотр: поле с ошибкой просто не показываем (человек ещё печатает), остальное рисуем
  const o = {}, F = (k, fn, dflt) => { try { o[k] = fn(); } catch (e) { if (!lenient) throw e; o[k] = dflt; } };
  F("first", () => { const s = b.first === undefined ? acc.first_name || "" : oneLine(b.first); return nm(s); }, acc.first_name || "");
  F("last", () => { const s = b.last === undefined ? acc.last_name || "" : oneLine(b.last); return nm(s); }, "");
  o.firstOnly = !!b.firstOnly;
  F("headline", () => text(b.headline, LIMITS.headline, "Заголовок"), "");
  F("about", () => text(b.about, LIMITS.about, "«О себе»", true), "");
  const subs = Array.isArray(b.subjects) ? b.subjects.map(String) : [];
  o.subjects = Object.keys(SUBJECTS).filter((k) => subs.includes(k));
  const gr = Array.isArray(b.grades) ? b.grades.map(Number) : [];
  o.grades = GRADES.filter((g) => gr.includes(g));
  const mains = [...new Set(o.subjects.map((k) => SUBJECTS[k][0]))];
  o.main = SUBJ_NAME[b.main] && (!mains.length || mains.includes(b.main)) ? b.main : mains[0] || "math";
  F("exp", () => { if (b.exp === undefined || b.exp === null || b.exp === "") return null; const n = Number(b.exp); if (!Number.isInteger(n) || n < 0 || n > LIMITS.exp) throw Err(400, "bad_exp", `Опыт — целое число лет от 0 до ${LIMITS.exp}`); return n; }, null);
  const list = (v, maxN, maxL, label) => { const a = (Array.isArray(v) ? v : []).map((x) => text(x, maxL, label)).filter(Boolean); if (a.length > maxN) throw Err(400, "too_many", `${label}: не больше ${maxN}`); return a; };
  F("results", () => list(b.results, LIMITS.results, LIMITS.result, "Результаты"), []);
  F("formats", () => list(b.formats, LIMITS.formats, LIMITS.format, "Форматы и цены"), []);
  F("reviews", () => {
    const rv = (Array.isArray(b.reviews) ? b.reviews : []).filter((x) => x && typeof x === "object").map((x) => {
      const r = { who: text(x.who, LIMITS.who, "Подпись отзыва"), text: text(x.text, LIMITS.review, "Отзыв", true), date: oneLine(x.date) };
      if (r.date && !DATE_RX.test(r.date)) throw Err(400, "bad_date", "Дата отзыва — месяц и год");
      return { ...r, who: r.who || "Отзыв" };
    }).filter((r) => r.text);
    if (rv.length > LIMITS.reviews) throw Err(400, "too_many", `Отзывы: не больше ${LIMITS.reviews}`);
    return rv;
  }, []);
  F("tg", () => normTg(b.tg), ""); F("phone", () => normPhone(b.phone), ""); o.wa = !!(b.wa && o.phone);
  F("email", () => { const em = normEmail(oneLine(b.email)).slice(0, 254); if (em && !validEmail(em)) throw Err(400, "bad_email", "Проверьте адрес почты"); return em; }, "");
  return o;
}
function nm(s) {
  if (!s) return "";
  const v = cleanName(s); if (!v) throw Err(400, "bad_name", "Имя и фамилия — буквами (можно с дефисом), до 40 символов");
  if (hasBad(v)) throw Err(400, "bad_name", "Имя или фамилия содержит недопустимые слова");
  return v;
}
/** чего не хватает для публикации (пустой список — можно публиковать) */
export function missingFor(d) {
  const m = [];
  if (!d.first) m.push("имя");
  if (!d.subjects.length && !d.grades.length) m.push("хотя бы один предмет или класс");
  if (!d.tg && !d.phone && !d.email) m.push("хотя бы один контакт (Telegram, телефон или почта)");
  return m;
}
function parseData(row) { try { const d = JSON.parse(row.data || "{}"); return d && typeof d === "object" ? d : {}; } catch { return {}; } }

// ---------- хранение ----------
const rowOf = (uid) => db.prepare("SELECT * FROM tutor_pages WHERE user_id=?").get(uid) || null;
const bySlug = (s) => db.prepare("SELECT * FROM tutor_pages WHERE slug=?").get(s) || null;
export const pageUrl = (slug) => config.publicUrl.replace(/\/$/, "") + "/t/" + slug;
const photoUrl = (row) => (row && row.photo ? "/tp/" + row.photo : "");
function pub(row) {
  if (!row) return null;
  return { slug: row.slug, url: pageUrl(row.slug), published: !!row.published, data: parseData(row), photo: photoUrl(row) || null, views: row.views, createdAt: row.created_at, updatedAt: row.updated_at, publishedAt: row.published_at || 0 };
}
// v132: страница репетитора — только у владельца платформы: почты из TPAGE_OWNERS (по умолчанию — ADMIN_EMAIL).
// Проверка по почте: адрес уникален, поэтому чужой аккаунт с ним не создать.
export const tpageAllowed = (u) => { if (!u || u.role === "student") return false; const list = String(process.env.TPAGE_OWNERS || config.adminEmail || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean); const em = String(u.email || "").toLowerCase(); return list.some((x) => (x[0] === "@" ? em.endsWith(x) : em === x)); }; // «@домен» — для тестов
const onlyTutor = (u) => { if (u.role === "student") throw Err(403, "forbidden", "Страницу репетитора может создать только репетитор"); if (!tpageAllowed(u)) throw Err(403, "forbidden", "Страница репетитора пока доступна только владельцу Scorly"); };
function dropPhoto(name) { if (name && PHOTO_RX.test(name)) fs.rmSync(path.join(PHOTO_DIR, name), { force: true }); }
/** удаление аккаунта: фото с диска (строка таблицы удалится каскадом) */
export function purgeTutorPage(uid) { const r = rowOf(uid); if (r) dropPhoto(r.photo); }

export function savePage(u, b) { return save(u, b); }
function save(u, b) {
  onlyTutor(u);
  const cur = rowOf(u.id), slug = normSlug(b.slug ?? (cur && cur.slug));
  const pr = slugProblem(slug); if (pr) throw Err(400, "bad_slug", pr);
  const other = bySlug(slug); if (other && other.user_id !== u.id) throw Err(409, "slug_taken", "Этот адрес уже занят — выберите другой");
  const d = cleanData(b, u), t = now();
  let published = cur ? cur.published : 0;
  if (b.published !== undefined) published = b.published ? 1 : 0;
  if (published) { const m = missingFor(d); if (m.length) throw Err(400, "incomplete", "Чтобы опубликовать страницу, заполните: " + m.join(", ")); }
  const pubAt = published ? (cur && cur.published && cur.published_at) || t : cur ? cur.published_at : 0;
  try {
    if (!cur) db.prepare("INSERT INTO tutor_pages(user_id,slug,data,published,created_at,updated_at,published_at) VALUES(?,?,?,?,?,?,?)").run(u.id, slug, JSON.stringify(d), published, t, t, pubAt);
    else db.prepare("UPDATE tutor_pages SET slug=?, data=?, published=?, updated_at=?, published_at=? WHERE user_id=?").run(slug, JSON.stringify(d), published, t, pubAt, u.id);
  } catch (e) { if (/UNIQUE/.test(String(e.message))) throw Err(409, "slug_taken", "Этот адрес уже занят — выберите другой"); throw e; }
  return { page: pub(rowOf(u.id)) };
}
function setPublished(u, on) {
  onlyTutor(u);
  const r = rowOf(u.id); if (!r) throw Err(404, "not_found", "Сначала сохраните страницу");
  if (on) { const m = missingFor(parseData(r)); if (m.length) throw Err(400, "incomplete", "Чтобы опубликовать страницу, заполните: " + m.join(", ")); }
  db.prepare("UPDATE tutor_pages SET published=?, published_at=?, updated_at=? WHERE user_id=?").run(on ? 1 : 0, on ? r.published_at || now() : r.published_at, now(), u.id);
  return { page: pub(rowOf(u.id)) };
}

// ---------- фото ----------
/** тип по первым байтам: jpg | png | webp | "" */
export function sniff(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 33 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 20 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "webp";
  return "";
}
/** вырезает метаданные (EXIF с геометкой, XMP, IPTC, комментарии); null — файл повреждён */
export function stripMeta(buf, kind) {
  try {
    if (kind === "jpg") {
      const out = [buf.subarray(0, 2)]; let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) return null;
        const mk = buf[i + 1];
        if (mk === 0xd9) { out.push(buf.subarray(i, i + 2)); break; }
        if (mk === 0xda) { out.push(buf.subarray(i)); break; } // дальше — сами данные картинки
        if (mk === 0x01 || (mk >= 0xd0 && mk <= 0xd7)) { out.push(buf.subarray(i, i + 2)); i += 2; continue; }
        const len = buf.readUInt16BE(i + 2); if (len < 2 || i + 2 + len > buf.length) return null;
        if (!(mk === 0xe1 || mk === 0xed || mk === 0xfe)) out.push(buf.subarray(i, i + 2 + len)); // APP1 (EXIF/XMP), APP13 (IPTC), COM — убираем
        i += 2 + len;
      }
      return Buffer.concat(out);
    }
    if (kind === "png") {
      const out = [buf.subarray(0, 8)]; let i = 8, end = false;
      while (i + 12 <= buf.length) {
        const len = buf.readUInt32BE(i), type = buf.toString("latin1", i + 4, i + 8); if (i + 12 + len > buf.length) return null;
        if (!["eXIf", "tEXt", "zTXt", "iTXt", "tIME"].includes(type)) out.push(buf.subarray(i, i + 12 + len));
        i += 12 + len; if (type === "IEND") { end = true; break; }
      }
      return end ? Buffer.concat(out) : null;
    }
    if (kind === "webp") {
      const out = []; let i = 12;
      while (i + 8 <= buf.length) {
        const type = buf.toString("latin1", i, i + 4), len = buf.readUInt32LE(i + 4), full = 8 + len + (len & 1);
        if (i + 8 + len > buf.length) return null;
        if (type !== "EXIF" && type !== "XMP ") { const c = Buffer.from(buf.subarray(i, Math.min(buf.length, i + full))); if (type === "VP8X" && len >= 1) c[8] &= ~0x0c; out.push(c); }
        i += full;
      }
      const body = Buffer.concat(out), head = Buffer.alloc(12); head.write("RIFF", 0, "latin1"); head.writeUInt32LE(body.length + 4, 4); head.write("WEBP", 8, "latin1");
      return body.length ? Buffer.concat([head, body]) : null;
    }
  } catch { return null; }
  return null;
}
export function savePhoto(u, type, buf) {
  onlyTutor(u);
  const r = rowOf(u.id); if (!r) throw Err(404, "not_found", "Сначала сохраните страницу (адрес), затем добавьте фото");
  if (!buf.length) throw Err(400, "empty", "Файл пустой");
  if (buf.length > PHOTO_MAX) throw Err(413, "too_large", "Фото — не больше 2 МБ");
  const kind = sniff(buf);
  if (!kind || PHOTO_TYPE[kind] !== type) throw Err(415, "bad_type", "Фото — только JPEG, PNG или WebP");
  const clean = stripMeta(buf, kind); if (!clean) throw Err(415, "bad_type", "Файл повреждён или это не изображение");
  const name = crypto.randomBytes(16).toString("hex") + "." + kind;
  fs.writeFileSync(path.join(PHOTO_DIR, name), clean);
  db.prepare("UPDATE tutor_pages SET photo=?, updated_at=? WHERE user_id=?").run(name, now(), u.id);
  dropPhoto(r.photo);
  return { page: pub(rowOf(u.id)) };
}
function removePhoto(u) {
  onlyTutor(u); const r = rowOf(u.id); if (!r) return { page: null };
  db.prepare("UPDATE tutor_pages SET photo='', updated_at=? WHERE user_id=?").run(now(), u.id); dropPhoto(r.photo);
  return { page: pub(rowOf(u.id)) };
}
/** файл фото для /tp/<имя>: { buf, type, public } или null. Черновик — только владельцу. */
export function photoFor(name, viewer) {
  if (!PHOTO_RX.test(String(name || ""))) return null;
  const r = db.prepare("SELECT user_id, published FROM tutor_pages WHERE photo=?").get(name); if (!r) return null;
  if (!r.published && !(viewer && viewer.id === r.user_id)) return null;
  const f = path.join(PHOTO_DIR, name); if (!fs.existsSync(f)) return null;
  return { buf: fs.readFileSync(f), type: PHOTO_TYPE[name.split(".")[1]], public: !!r.published };
}

/** маршруты редактора (после входа). undefined — адрес не наш. Фото (сырое тело) и предпросмотр — в server.js */
export function tpageRoute(m, p, url, b, u) {
  if (!(p === "/api/tpage" || p.startsWith("/api/tpage/"))) return undefined;
  onlyTutor(u);
  if (m !== "GET") _oc = { at: 0, v: null }; // карточка в меню учеников обновится сразу
  if (p === "/api/tpage" && m === "GET") return { page: pub(rowOf(u.id)), account: { first: u.first_name || "", last: u.last_name || "" }, base: config.publicUrl.replace(/\/$/, "") + "/t/", limits: LIMITS, subjects: SUBJECTS, grades: GRADES };
  if (p === "/api/tpage" && m === "POST") return save(u, b);
  if (p === "/api/tpage" && m === "DELETE") { const r = rowOf(u.id); if (r) { dropPhoto(r.photo); db.prepare("DELETE FROM tutor_pages WHERE user_id=?").run(u.id); } return { page: null }; }
  if (p === "/api/tpage/publish" && m === "POST") return setPublished(u, !!b.on);
  if (p === "/api/tpage/photo" && m === "DELETE") return removePhoto(u);
  if (p === "/api/tpage/slug" && m === "GET") {
    const s = normSlug(url.searchParams.get("s")), pr = slugProblem(s), o = pr ? null : bySlug(s);
    return { slug: s, ok: !pr && (!o || o.user_id === u.id), reason: pr || (o && o.user_id !== u.id ? "Этот адрес уже занят" : "") };
  }
  if (p === "/api/tpage/preview" && m === "POST") { // предпросмотр несохранённой анкеты — та же разметка, что увидят посетители
    const d = cleanData(b, u, true), r = rowOf(u.id), slug = normSlug(b.slug) || (r && r.slug) || "preview";
    return { html: page({ slug: SLUG_RX.test(slug) ? slug : "preview", d, photo: photoUrl(r) }, { preview: true }) };
  }
  return undefined;
}

/** публичная страница: html или null (нет такой или не опубликована) */
export function publicPage(slug) {
  slug = normSlug(slug); if (!SLUG_RX.test(slug)) return null;
  const r = bySlug(slug); if (!r || !r.published) return null;
  const owner = db.prepare("SELECT * FROM users WHERE id=?").get(r.user_id); if (!tpageAllowed(owner)) return null; // v132: только владелец
  db.prepare("UPDATE tutor_pages SET views=views+1 WHERE user_id=?").run(r.user_id);
  return page({ slug: r.slug, d: parseData(r), photo: photoUrl(r), updatedAt: r.updated_at }, {});
}
/** /sitemap.xml: лендинг и опубликованные страницы репетиторов */
export function sitemapXml() {
  const B = config.publicUrl.replace(/\/$/, ""), day = (t) => new Date(t).toISOString().slice(0, 10);
  const rows = db.prepare("SELECT p.slug, p.updated_at, u.email, u.role FROM tutor_pages p JOIN users u ON u.id=p.user_id WHERE p.published=1 ORDER BY p.published_at LIMIT 45000").all().filter((r) => tpageAllowed(r));
  const u = (loc, mod, pr) => `<url><loc>${esc(loc)}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ""}${pr ? `<priority>${pr}</priority>` : ""}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[u(B + "/welcome.html", "", "1.0"), u(B + "/level.html", "", "0.9"), ...rows.map((r) => u(pageUrl(r.slug), day(r.updated_at), "0.7"))].join("\n")}\n</urlset>\n`;
}
export const robotsTxt = () => `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /r/\nDisallow: /_blob/\nDisallow: /survey.html\nDisallow: /s/\n\nSitemap: ${config.publicUrl.replace(/\/$/, "")}/sitemap.xml\n`;

// ---------- разметка ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pl = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
const MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const MONTHS_G = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
function fmtDate(s) { const m = DATE_RX.exec(String(s || "")); if (!m) return ""; return m[3] ? `${+m[3]} ${MONTHS_G[+m[2] - 1]} ${m[1]}` : `${MONTHS[+m[2] - 1]} ${m[1]}`; }
/** «5–11 классы», «9 и 11 классы», «10 класс» */
function gradesLabel(g) {
  if (!g.length) return "";
  const parts = []; let a = g[0], b = g[0];
  for (const x of g.slice(1).concat([null])) { if (x === b + 1) { b = x; continue; } parts.push(a === b ? String(a) : `${a}–${b}`); a = b = x; }
  const s = parts.length > 1 ? parts.slice(0, -1).join(", ") + " и " + parts[parts.length - 1] : parts[0];
  return s + (g.length === 1 ? " класс" : " классы");
}
const nameOf = (d) => (d.firstOnly || !d.last ? d.first : `${d.first} ${d.last}`) || "Репетитор";
function subjGroups(d) {
  const g = {}; for (const k of d.subjects || []) { const [s, lab] = SUBJECTS[k] || []; if (s) (g[s] ||= []).push(lab); }
  return Object.entries(g).sort((a, b) => (a[0] === d.main ? -1 : b[0] === d.main ? 1 : 0));
}
function roleLine(d) {
  const G = subjGroups(d).map(([s]) => SUBJ_DAT[s]);
  if (!G.length) G.push(SUBJ_DAT[d.main] || SUBJ_DAT.math);
  return "Репетитор по " + (G.length > 1 ? G.slice(0, -1).join(", ") + " и " + G[G.length - 1] : G[0]);
}
function examsShort(d) { const s = new Set(); for (const k of d.subjects || []) s.add(/egep|egeb|_ege/.test(k) ? "ЕГЭ" : "ОГЭ"); return [...s].sort().join(" и "); }
/** подсвечиваем балл в строке результата: «… на 94» → 94 */
function scoreOf(s) {
  const x = String(s).match(/(?:^|\D)(\d{1,3})\s*из\s*(\d{1,3})(?!\d)/); // «29 из 31»
  if (x && +x[1] <= +x[2]) return { n: +x[1], sub: "из " + x[2] };
  // v132: сначала явное «92 балла» и «на 94», затем первое число-балл; проценты, диапазоны («20–30%») и годы не берём
  const t = String(s), ok = (v) => v >= 30 && v <= 100;
  const a = t.match(/(?:^|\D)(\d{2,3})\s*балл/); if (a && ok(+a[1])) return { n: +a[1], sub: pl(+a[1], "балл", "балла", "баллов") };
  const b = t.match(/(?:^|\s)на\s+(\d{2,3})(?![\d%])/); if (b && ok(+b[1])) return { n: +b[1], sub: pl(+b[1], "балл", "балла", "баллов") };
  for (const m of t.matchAll(/(?:^|[^\d–—-])(\d{2,3})(?![\d%–—-])(?!\s*%)/g)) { const v = +m[1]; if (ok(v)) return { n: v, sub: pl(v, "балл", "балла", "баллов") }; }
  return null;
}
/** строка формата: «Индивидуально онлайн · 60 мин · 2000 ₽» → название, детали и цена */
function fmtLine(s) {
  const parts = String(s).split(/\s*[·|•]\s*/).filter(Boolean);
  const pi = parts.findIndex((x, i) => i > 0 && /(₽|руб|\d\s*р\.?$|бесплатн)/i.test(x));
  const price = pi >= 0 ? parts.splice(pi, 1)[0] : "";
  return { title: parts[0] || s, details: parts.slice(1), price };
}
const paras = (s) => String(s || "").split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
const clip = (s, n) => { const a = [...String(s)]; return a.length > n ? a.slice(0, n - 1).join("").replace(/\s+\S*$/, "") + "…" : String(s); };

const I = { // значки (inline SVG — разметка, не скрипт)
  tg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M21.9 4.3 18.7 19.5c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.2l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 3c.9-.3 1.6.2 1.4 1.3z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5h3.2l1.6 4.3-2.2 1.4a11.5 11.5 0 0 0 7.2 7.2l1.4-2.2 4.3 1.6V19a2 2 0 0 1-2.2 2A17.5 17.5 0 0 1 3 5.7 2 2 0 0 1 5 3.5z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.1A8.3 8.3 0 1 1 8.4 19z"/><path d="M9 8.6c0 3.3 3 6.4 6.4 6.4l1-1.3-2-1-1 .8a5 5 0 0 1-2.9-2.9l.8-1-1-2z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  hw: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="m8.5 12 2.3 2.3 4.7-4.8M8 7.5h8"/></svg>',
  board: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4M7 12l3-3 2 2 4-4"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/></svg>',
  chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V4M4 20h16"/><path d="m7.5 15 3.5-4 3 2.5L19 8"/></svg>',
  logo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18 10 12l4 4 6-8"/></svg>',
};
const GLYPH = { math: "∑", rus: "Аа", inf: "&lt;/&gt;" };
const DECO = { math: "∑ π √x ∫", rus: "А Ё Я", inf: "{ } &lt;/&gt;" };

function head(P, M, preview) {
  const d = M.d, name = nameOf(d), role = roleLine(d), canon = pageUrl(M.slug), B = config.publicUrl.replace(/\/$/, "");
  const title = `${name} — ${role.replace(/^Р/, "р")}${examsShort(d) ? " (" + examsShort(d) + ")" : ""}`;
  const desc = clip([d.headline, d.about].filter(Boolean).join(". ").replace(/\s+/g, " ") || `${role}. ${gradesLabel(d.grades)}`.trim(), 180);
  const img = M.photo ? B + M.photo : B + "/img/og-tutor.jpg", imgAlt = M.photo ? `Фото: ${name}` : "Scorly — страница репетитора";
  const robots = preview ? "noindex,nofollow" : "index,follow,max-image-preview:large";
  const theme = { math: ["#5A46DE", "#120E35"], rus: ["#7A1F2B", "#17110F"], inf: ["#0B7A54", "#080D0B"] }[P] || ["#5A46DE", "#120E35"];
  return `<!doctype html><html lang="ru" data-subj="${P}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)} · Scorly</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}">
<link rel="canonical" href="${esc(canon)}"><meta name="color-scheme" content="light dark">
<meta name="theme-color" content="${theme[0]}" media="(prefers-color-scheme: light)"><meta name="theme-color" content="${theme[1]}" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="profile"><meta property="og:site_name" content="Scorly"><meta property="og:locale" content="ru_RU">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canon)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:alt" content="${esc(imgAlt)}">${M.photo ? "" : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}
<meta property="profile:first_name" content="${esc(d.first)}">${d.last && !d.firstOnly ? `<meta property="profile:last_name" content="${esc(d.last)}">` : ""}
<meta name="twitter:card" content="${M.photo ? "summary" : "summary_large_image"}"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icons/icon-180.png">
<link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/css/tpage.css"></head>`;
}

/** «Записаться» и кнопки связи */
function contacts(d) {
  const tg = d.tg ? `https://t.me/${encodeURIComponent(d.tg)}` : "", tel = d.phone ? "tel:" + d.phone : "", wa = d.phone && d.wa ? "https://wa.me/" + d.phone.replace(/\D/g, "") : "";
  const mail = d.email ? "mailto:" + d.email : "";
  return { tg, tel, wa, mail, book: tg || "#contacts" };
}
function page(M, { preview }) {
  const d = M.d, P = SUBJ_NAME[d.main] ? d.main : "math", name = nameOf(d), C = contacts(d), ext = 'target="_blank" rel="noopener noreferrer nofollow"';
  const G = subjGroups(d), initials = (d.first[0] || "") + (!d.firstOnly && d.last ? d.last[0] : "");
  let h = `<body${preview ? ' class="preview"' : ""}><div class="bg" aria-hidden="true"></div>
<header class="bar"><a class="logo" href="/welcome.html" ${preview ? ext : ""}>${I.logo}Scorly</a><span>страница репетитора</span></header>
<main class="tp" id="top">
<section class="hero"><div class="deco" aria-hidden="true">${DECO[P]}</div><div class="hero-in">
<div class="ph${M.photo ? "" : " ph-none"}">${M.photo ? `<img src="${esc(M.photo)}" alt="${esc(name)}" width="320" height="320" decoding="async">` : `<span aria-hidden="true">${esc(initials.toUpperCase() || "Р")}</span>`}</div>
<div class="hx"><p class="role">${esc(roleLine(d))}</p><h1>${esc(name)}</h1>${d.headline ? `<p class="lead">${esc(d.headline)}</p>` : ""}
${G.length || d.grades.length ? `<ul class="chips" aria-label="Предметы и экзамены">${G.map(([s, labs]) => labs.map((l) => `<li class="c-${s}"><i aria-hidden="true">${GLYPH[s]}</i><span class="vh">${esc(SUBJ_NAME[s])}: </span>${esc(l)}</li>`).join("")).join("")}${d.grades.length ? `<li class="c-gr">${esc(gradesLabel(d.grades))}</li>` : ""}</ul>` : ""}
<div class="cta">${C.tg ? `<a class="btn pri" href="${esc(C.tg)}" ${ext}>${I.tg}Написать в Telegram</a>` : ""}${C.tel ? `<a class="btn sec" href="${esc(C.tel)}">${I.phone}Позвонить</a>` : ""}${!C.tg && !C.tel ? `<a class="btn pri" href="#contacts">Записаться${I.arrow}</a>` : ""}</div></div></div>`;
  const facts = [];
  if (d.exp !== null && d.exp !== undefined) facts.push([d.exp ? `${d.exp} ${pl(d.exp, "год", "года", "лет")}` : "меньше года", "опыт преподавания"]);
  if (examsShort(d)) facts.push([examsShort(d), "подготовка к экзаменам"]);
  if (d.grades.length) facts.push([gradesLabel(d.grades).replace(/ класс(ы)?$/, ""), d.grades.length > 1 ? "классы" : "класс"]);
  if (d.results.length) facts.push([String(d.results.length), pl(d.results.length, "результат", "результата", "результатов") + " учеников"]);
  if (d.reviews.length) facts.push([String(d.reviews.length), pl(d.reviews.length, "отзыв", "отзыва", "отзывов")]);
  if (facts.length) h += `<ul class="facts">${facts.slice(0, 4).map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join("")}</ul>`;
  h += `</section>`;

  if (d.about) h += `<section class="card about" aria-labelledby="h-about"><h2 id="h-about">О себе</h2><div class="txt">${paras(d.about)}</div></section>`;
  if (d.results.length) h += `<section class="sec" aria-labelledby="h-res"><h2 id="h-res">Результаты учеников</h2><ul class="res">${d.results.map((r) => { const n = scoreOf(r); return `<li class="card">${n ? `<b class="score">${n.n}<small>${esc(n.sub)}</small></b>` : `<b class="score ic">${I.star}</b>`}<p>${esc(r)}</p></li>`; }).join("")}</ul></section>`;
  if (d.formats.length) h += `<section class="card" aria-labelledby="h-fmt"><h2 id="h-fmt">Форматы и цены</h2><ul class="fmt">${d.formats.map((f) => { const x = fmtLine(f); return `<li><div><b>${esc(x.title)}</b>${x.details.length ? `<span>${x.details.map(esc).join(" · ")}</span>` : ""}</div>${x.price ? `<em>${esc(x.price)}</em>` : ""}</li>`; }).join("")}</ul><p class="note"><a href="${esc(C.book)}" ${C.tg ? ext : ""}>Записаться на занятие${I.arrow}</a></p></section>`;
  if (d.reviews.length) h += `<section class="sec" aria-labelledby="h-rev"><h2 id="h-rev">Отзывы</h2><ul class="rev">${d.reviews.map((r) => `<li class="card"><blockquote>${paras(r.text)}</blockquote><p class="who"><b>${esc(r.who)}</b>${r.date && fmtDate(r.date) ? `<time datetime="${esc(r.date)}">${esc(fmtDate(r.date))}</time>` : ""}</p></li>`).join("")}</ul></section>`;

  const steps = [["Знакомство", "Первое занятие — знакомство: определяем уровень, цель и сроки, составляем план подготовки."],
    ["Занятия онлайн", "Работаем на общей онлайн-доске: формулы, рисунки и задания из банка видны обоим, как в тетради."],
    ["Домашние задания", "После урока — домашнее задание с автоматической проверкой: ученик сразу видит, где ошибся."],
    ["Прогресс", "Родители получают отчёт по ссылке: занятия, домашние задания, что получается и над чем работаем."]];
  h += `<section class="card how" aria-labelledby="h-how"><h2 id="h-how">Как проходят занятия</h2><ol>${steps.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join("")}</ol></section>`;

  const feat = [[I.hw, "Домашние задания с автопроверкой", "Задания в формате ЕГЭ и ОГЭ, ответ проверяется сразу."], [I.board, "Онлайн-доска", "Общая доска для занятий — с телефона и компьютера."],
    [I.book, "Справочник", "Теория и разбор каждого номера экзамена."], [I.chart, "Прогресс для родителей", "Понятный отчёт без логинов и паролей."]];
  h += `<section class="scorly" aria-labelledby="h-sc"><div class="sc-hd"><span class="logo">${I.logo}Scorly</span><h2 id="h-sc">Занятия проходят в Scorly</h2><p>Платформа подготовки к ОГЭ и ЕГЭ. Ученику не нужно ничего устанавливать — всё работает в браузере.</p></div>
<ul>${feat.map(([ic, a, b]) => `<li><i>${ic}</i><div><b>${esc(a)}</b><span>${esc(b)}</span></div></li>`).join("")}</ul><a class="more" href="/welcome.html" ${preview ? ext : ""}>Подробнее о Scorly${I.arrow}</a></section>`;

  const rows = [];
  if (C.tg) rows.push(`<a class="ct" href="${esc(C.tg)}" ${ext}><i>${I.tg}</i><span><b>Telegram</b>@${esc(d.tg)}</span></a>`);
  if (C.wa) rows.push(`<a class="ct" href="${esc(C.wa)}" ${ext}><i>${I.wa}</i><span><b>WhatsApp</b>${esc(fmtPhone(d.phone))}</span></a>`);
  if (C.tel) rows.push(`<a class="ct" href="${esc(C.tel)}"><i>${I.phone}</i><span><b>Телефон</b>${esc(fmtPhone(d.phone))}</span></a>`);
  if (C.mail) rows.push(`<a class="ct" href="${esc(C.mail)}"><i>${I.mail}</i><span><b>Почта</b>${esc(d.email)}</span></a>`);
  h += `<section class="card contacts" id="contacts" aria-labelledby="h-ct"><h2 id="h-ct">Записаться на занятие</h2><p class="muted">Напишите, в каком вы классе и к какому экзамену готовитесь — договоримся о первом занятии.</p>${rows.length ? `<div class="cts">${rows.join("")}</div>` : `<p class="muted">Контакты появятся здесь, когда репетитор их добавит.</p>`}</section>`;

  h += `<footer class="foot"><a class="made" href="/welcome.html" ${preview ? ext : ""}>${I.logo}Страница создана в Scorly</a><span>Вы репетитор? <a href="/welcome.html" ${preview ? ext : ""}>Сделайте такую же страницу</a></span></footer></main>
<nav class="dock" aria-label="Записаться"><a class="btn pri" href="${esc(C.book)}" ${C.tg ? ext : ""}>${C.tg ? I.tg : ""}Записаться</a>${C.tel ? `<a class="btn sec ic" href="${esc(C.tel)}" aria-label="Позвонить">${I.phone}</a>` : ""}</nav></body></html>`;
  return head(P, M, preview) + h;
}

export function notFoundHtml() {
  return `<!doctype html><html lang="ru" data-subj="math"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark">
<title>Страница не найдена · Scorly</title><link rel="icon" href="/icons/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/css/tpage.css"></head>
<body><div class="bg" aria-hidden="true"></div><main class="tp nf"><div class="card"><a class="logo" href="/welcome.html">${I.logo}Scorly</a><h1>Страница не найдена</h1><p>Возможно, репетитор ещё не опубликовал её или изменил адрес. Попросите у него новую ссылку.</p><a class="btn pri" href="/welcome.html">О Scorly${I.arrow}</a></div></main></body></html>`;
}

/** v136: карточка репетитора-владельца в меню у всех учеников — опубликованная страница владельца (первая по дате публикации).
 *  Только то, что и так видно на публичной странице: имя, фото, заголовок, стаж, число отзывов. Кэш на минуту. */
let _oc = { at: 0, v: null };
export function ownerCard() {
  if (Date.now() - _oc.at < 60e3) return _oc.v;
  let v = null;
  try {
    const rows = db.prepare("SELECT p.*, u.email, u.role, u.first_name AS uf, u.last_name AS ul FROM tutor_pages p JOIN users u ON u.id=p.user_id WHERE p.published=1 AND COALESCE(u.blocked_at,0)=0 ORDER BY p.published_at LIMIT 50").all();
    const r = rows.find((x) => tpageAllowed(x));
    if (r) { const d = parseData(r), name = [d.first || d.firstName || r.uf, d.last || d.lastName || r.ul].map((x) => String(x || "").trim()).filter(Boolean).join(" ");
      v = { slug: r.slug, url: "/t/" + r.slug, name: name || "Репетитор", headline: String(d.headline || "").slice(0, 140), photo: photoUrl(r) || null,
        exp: +(d.exp || d.experience) || 0, reviews: Array.isArray(d.reviews) ? d.reviews.length : 0 }; }
  } catch (e) { v = null; }
  _oc = { at: Date.now(), v }; return v;
}
export const ownerCardReset = () => { _oc = { at: 0, v: null }; };
