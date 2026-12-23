// Лента новостей об экзаменах и поступлении: раз в несколько часов сервер читает RSS официальных и крупных
// новостных сайтов, оставляет только записи про ЕГЭ/ОГЭ/поступление и хранит заголовки со ссылками на источник.
import crypto from "node:crypto";
import { db } from "./db.js";
import { config } from "./config.js";

db.exec(`CREATE TABLE IF NOT EXISTS news(
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  link TEXT NOT NULL,
  src TEXT NOT NULL,
  ts INTEGER NOT NULL,
  tags TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  added INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS news_ts ON news(ts);`);

// all — брать все записи (лента целиком про образование), иначе только по ключевым словам
export const SOURCES = [
  { id: "obrnadzor", name: "Рособрнадзор", url: "https://obrnadzor.gov.ru/feed/", all: true },
  { id: "ria", name: "РИА Новости", url: "https://ria.ru/export/rss2/archive/index.xml" },
  { id: "tass", name: "ТАСС", url: "https://tass.ru/rss/v2.xml" },
  { id: "rg", name: "Российская газета", url: "https://rg.ru/xml/index.xml" },
  { id: "interfax", name: "Интерфакс", url: "https://www.interfax.ru/rss.asp" },
];

const KEY = /(?<![А-ЯЁа-яё])(ЕГЭ|ОГЭ|ГИА|ФИПИ|КИМ)(?![А-ЯЁа-яё])|Рособрнадзор|стобалльник|выпускник|абитуриент|приёмн[а-я]* кампани|приемн[а-я]* кампани|поступлени[а-я]* в вуз|проходн[а-я]* балл|бюджетн[а-я]* мест|олимпиад[а-я]* школьник|профильн[а-я]* математик/i;
const SKIP = /НСИ|национальн[а-я]* сопоставительн|колледж|аккредитац|лицензи|(?<![А-ЯЁа-яё])ВПР(?![А-ЯЁа-яё])|итогов[а-я]* собеседован|киберат|выпускник[а-я]* (?:военн|академии МВД)/i;
export const TAGS = [
  ["ЕГЭ", /(?<![А-ЯЁа-яё])ЕГЭ(?![А-ЯЁа-яё])|единый государственный/i], ["ОГЭ", /(?<![А-ЯЁа-яё])ОГЭ(?![А-ЯЁа-яё])|основной государственный|9[- ]?х? класс/i], ["Математика", /математик/i],
  ["Поступление", /вуз|поступ|абитуриент|приёмн|приемн|проходн|бюджетн[а-я]* мест/i], ["Расписание", /расписани|сроки|даты|досрочн/i], ["Олимпиады", /олимпиад/i],
];
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", laquo: "«", raquo: "»", mdash: "—", ndash: "–", hellip: "…" };
const decode = (s) => String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ")
  .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m))
  .replace(/\s+/g, " ").trim();
const tag = (x, name) => { const m = x.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i")); return m ? m[1] : ""; };

/** Разбор RSS 2.0: заголовок, ссылка, дата, краткое описание */
export function parseRss(xml) {
  const out = [];
  for (const m of String(xml).matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const x = m[0], title = decode(tag(x, "title")), link = decode(tag(x, "link")) || decode(tag(x, "guid"));
    const d = Date.parse(decode(tag(x, "pubDate")) || decode(tag(x, "dc:date"))); const summary = decode(tag(x, "description")).slice(0, 400);
    if (title && /^https?:\/\//.test(link)) out.push({ title, link, ts: isFinite(d) ? d : Date.now(), summary });
  }
  return out;
}
/** Подходит ли запись для ленты (только экзамены, поступление, олимпиады) */
export function relevant(it, src) {
  const text = it.title + " " + it.summary;
  if (SKIP.test(it.title)) return false;
  return src.all ? KEY.test(text) || /экзамен/i.test(text) : KEY.test(it.title) || (KEY.test(it.summary) && /ЕГЭ|ОГЭ|вуз|экзамен/i.test(it.title));
}
const tagsOf = (it) => TAGS.filter(([, re]) => re.test(it.title + " " + it.summary)).map(([n]) => n).join(",");

let last = { at: 0, ok: [], fail: [] };
/** Обновляет ленту из всех источников; fetchImpl можно подменить в тестах */
export async function refreshNews(fetchImpl = fetch, sources = SOURCES) {
  const ins = db.prepare("INSERT OR IGNORE INTO news(id,title,link,src,ts,tags,summary,added) VALUES(?,?,?,?,?,?,?,?)");
  const ok = [], fail = []; let added = 0;
  for (const s of sources) {
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
      const r = await fetchImpl(s.url, { signal: ctl.signal, headers: { "user-agent": "TutorJournalNews/1.0 (+" + config.publicUrl + ")", accept: "application/rss+xml, application/xml, text/xml" } }).finally(() => clearTimeout(timer));
      if (!r.ok) throw new Error("HTTP " + r.status);
      const items = parseRss(await r.text()).filter((it) => relevant(it, s) && it.ts > Date.now() - 120 * 864e5 && it.ts < Date.now() + 864e5);
      for (const it of items) { const id = crypto.createHash("sha1").update(it.link).digest("hex").slice(0, 16); added += ins.run(id, it.title.slice(0, 300), it.link, s.name, it.ts, tagsOf(it), it.summary, Date.now()).changes; }
      ok.push(s.id);
    } catch (e) { fail.push(s.id + ": " + (e.name === "AbortError" ? "таймаут" : e.message)); }
  }
  db.prepare("DELETE FROM news WHERE ts < ?").run(Date.now() - 180 * 864e5);
  db.prepare("DELETE FROM news WHERE id NOT IN (SELECT id FROM news ORDER BY ts DESC LIMIT 400)").run();
  last = { at: Date.now(), ok, fail, added };
  if (fail.length) console.warn("Новости: не удалось обновить", fail.join("; "));
  return last;
}
export function listNews(limit = 80) {
  const rows = db.prepare("SELECT title,link,src,ts,tags,summary FROM news ORDER BY ts DESC LIMIT ?").all(limit);
  return { items: rows.map((r) => ({ ...r, tags: r.tags ? r.tags.split(",") : [] })), updatedAt: last.at, sources: SOURCES.map((s) => s.name) };
}
/** Запускает периодическое обновление (NEWS_REFRESH_MIN минут, 0 — выключено) */
export function startNews() {
  const min = config.newsRefreshMin; if (!min) return;
  setTimeout(() => refreshNews().catch(() => {}), 20e3).unref?.();
  setInterval(() => refreshNews().catch(() => {}), min * 60e3).unref?.();
}
