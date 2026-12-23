// v64. Обновляемая база тренировочных вариантов со сторонних сайтов.
// Сервер сам раз в 6 часов заходит на страницу источника, находит новые варианты и добавляет их в список
// вкладки «ЕГЭ → Тренировочные варианты». Мы храним только ССЫЛКИ (PDF у источника и видеоразбор) — файлы
// не копируются и не перезаливаются, задание открывается на сайте автора.
import { db, now } from "./db.js";

db.exec(`CREATE TABLE IF NOT EXISTS ext_variants(
  source TEXT NOT NULL,
  n INTEGER NOT NULL,
  title TEXT NOT NULL,
  pdf TEXT NOT NULL,
  video TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  found_at INTEGER NOT NULL,
  PRIMARY KEY(source, n)
);
CREATE TABLE IF NOT EXISTS ext_sources(id TEXT PRIMARY KEY, checked_at INTEGER NOT NULL DEFAULT 0, ok_at INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT '');`);

/** Источники. Чтобы добавить ещё одну страницу onvid.org (или похожую), достаточно дописать сюда строку. */
export const SOURCES = [
  { id: "pifagor27", exam: "ege", name: "Школа Пифагора · onvid.org", note: "ответы, решения и видеоразбор", page: "https://onvid.org/page/math/math328.htm", pdf: /shkola_Pifagora-var(\d+)\.pdf/i,
    // что уже есть на странице (на случай, если сайт временно недоступен при первом запуске)
    seed: [[1, "06.09.2026", "456241571", "b855348c1abf55d9"], [2, "13.09.2026", "456241572", "969475baaf975771"], [3, "20.09.2026", "456241573", "d14ca4a72fb7e2f1"], [4, "27.09.2026", "456241574", "4d30abd99d5e0283"],
      [5, "04.10.2026", "456241575", "315bc10a856affe9"], [6, "11.10.2026", "456241576", "b0d9350b7d94eb03"], [7, "18.10.2026", "456241577", "278d0d9467f1fc3e"]]
      .map(([n, date, vid]) => ({ n, date, pdf: `https://onvid.org/d_ar/ege/ege2027_var/math_Pifagor/ege-2027_Mat_prof_shkola_Pifagora-var${String(n).padStart(2, "0")}.pdf`, video: `https://vkvideo.ru/video-40691695_${vid}` })) },
];

const titleOf = (n) => "Вариант " + String(n).padStart(2, "0");
const save = (src, v, t = now()) => db.prepare(`INSERT INTO ext_variants(source,n,title,pdf,video,date,found_at) VALUES(?,?,?,?,?,?,?)
  ON CONFLICT(source,n) DO UPDATE SET pdf=excluded.pdf, video=CASE WHEN excluded.video<>'' THEN excluded.video ELSE ext_variants.video END, date=CASE WHEN excluded.date<>'' THEN excluded.date ELSE ext_variants.date END`)
  .run(src.id, v.n, titleOf(v.n), v.pdf, v.video || "", v.date || "", t);
for (const s of SOURCES) if (s.seed && !db.prepare("SELECT 1 FROM ext_variants WHERE source=? LIMIT 1").get(s.id)) for (const v of s.seed) save(s, v, 0);

/** Разбор страницы: ссылки на PDF вариантов, рядом — видео ВК и дата публикации.
 *  Кодировка страницы не важна: всё, что ищем (ссылки и даты), — латиница и цифры. */
export function parsePage(html, src) {
  const base = new URL(src.page), out = new Map();
  const hrefs = [...html.matchAll(/href\s*=\s*["']?([^"'\s>]+)/gi)].map((m) => ({ url: m[1].replace(/&amp;/g, "&"), at: m.index }));
  const pdfs = hrefs.filter((h) => src.pdf.test(h.url)).map((h) => ({ ...h, n: +h.url.match(src.pdf)[1] }));
  const vids = [...html.matchAll(/video_ext\.php\?oid=(-?\d+)&(?:amp;)?id=(\d+)/gi)].map((m) => ({ url: `https://vkvideo.ru/video${m[1]}_${m[2]}`, at: m.index }));
  const dates = [...html.matchAll(/\b(\d{2}\.\d{2}\.20\d{2})\b/g)].map((m) => ({ d: m[1], at: m.index }));
  // на странице у каждого варианта сначала дата и видео, потом ссылка на PDF: берём то, что стоит между предыдущим PDF и этим
  // (если перед PDF ничего нет — то, что сразу после него, до следующего PDF)
  const ps = pdfs.slice().sort((a, b) => a.at - b.at);
  const pick = (list, lo, at, hi) => { const before = list.filter((x) => x.at > lo && x.at < at); if (before.length) return before[before.length - 1]; return list.find((x) => x.at > at && x.at < hi) || null; };
  ps.forEach((p, k) => {
    if (!(p.n > 0 && p.n < 1000) || out.has(p.n)) return;
    let url; try { url = new URL(p.url, base); } catch { return; }
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    const lo = k ? ps[k - 1].at : -1, hi = k + 1 < ps.length ? ps[k + 1].at : Infinity, v = pick(vids, lo, p.at, hi), d = pick(dates, lo, p.at, hi);
    out.set(p.n, { n: p.n, pdf: url.href, video: v ? v.url : "", date: d ? d.d : "" });
  });
  // если видео оказалось ближе к другому варианту — не приписываем одно видео двум вариантам
  const seen = new Set(); for (const v of [...out.values()].sort((a, b) => a.n - b.n)) if (v.video) { if (seen.has(v.video)) v.video = ""; else seen.add(v.video); }
  return [...out.values()].sort((a, b) => a.n - b.n);
}

async function check(src) {
  const t = now();
  try {
    const r = await fetch(src.page, { headers: { "user-agent": "Mozilla/5.0 (tutor-journal; variants checker)" }, signal: AbortSignal.timeout(20e3) });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const html = Buffer.from(await r.arrayBuffer()).toString("latin1").slice(0, 3e6);
    const list = parsePage(html, src); if (!list.length) throw new Error("на странице не нашлось вариантов (изменилась вёрстка?)");
    let added = 0; for (const v of list) { const had = db.prepare("SELECT 1 FROM ext_variants WHERE source=? AND n=?").get(src.id, v.n); save(src, v); if (!had) added++; }
    db.prepare("INSERT INTO ext_sources(id,checked_at,ok_at,error) VALUES(?,?,?,'') ON CONFLICT(id) DO UPDATE SET checked_at=excluded.checked_at, ok_at=excluded.ok_at, error=''").run(src.id, t, t);
    return { id: src.id, found: list.length, added };
  } catch (e) {
    db.prepare("INSERT INTO ext_sources(id,checked_at,error) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET checked_at=excluded.checked_at, error=excluded.error").run(src.id, t, String(e.message || e).slice(0, 200));
    return { id: src.id, error: String(e.message || e) };
  }
}
export const refreshVariants = () => Promise.all(SOURCES.map(check));
export function startVariants() { setTimeout(() => refreshVariants().catch(() => {}), 15e3).unref?.(); setInterval(() => refreshVariants().catch(() => {}), 6 * 3600e3).unref?.(); }

/** Для вкладки «ЕГЭ → Тренировочные варианты»: группы по источникам, новые варианты сверху */
export function listVariants() {
  return { sources: SOURCES.map((s) => { const st = db.prepare("SELECT * FROM ext_sources WHERE id=?").get(s.id) || {};
    return { id: s.id, exam: s.exam, name: s.name, note: s.note, page: s.page, checkedAt: st.ok_at || 0, error: st.error || "",
      items: db.prepare("SELECT n,title,pdf,video,date,found_at FROM ext_variants WHERE source=? ORDER BY n DESC").all(s.id).map((r) => ({ n: r.n, title: r.title, pdf: r.pdf, video: r.video, date: r.date, isNew: r.found_at > now() - 7 * 864e5 })) }; }) };
}
