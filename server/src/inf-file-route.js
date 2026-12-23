// v139: файлы к заданиям информатики «как на экзамене» — GET /api/inf/file/:taskId/:name (например /api/inf/file/IE17-0085/17.txt).
// Файл строится генератором (server/src/inf-files) по ключу fg из каталога и кэшируется на диске: DATA_DIR/inf-files/v<версия>/<fg>/<имя>.
// Доступ — как к самому заданию: администратор; задание доступно по тарифу в банке (plan.bankItem — на бесплатном тарифе первые
// задания номера); задание есть в ДЗ человека (ученик или репетитор этого ДЗ). Пробник КЕГЭ прячет коды заданий, поэтому там адрес
// другой: /api/inf/file/m-<id пробника>-<номер>/<имя> — только владельцу начатого пробника.
// Ответ: attachment с «экзаменационным» именем (17.txt, 9.ods, 27_A.txt), ETag, Cache-Control: private; лимит — 40 файлов в минуту
// и 400 в сутки на аккаунт.
// v141: к каждой таблице *.ods (КЕГЭ №3, 9, 18, 22; ОГЭ №14) можно скачать копию для Excel — то же имя с .xlsx (3.xlsx):
// её нет в files задания, она строится из тех же данных (filesWithAlts) и кэшируется рядом.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "./config.js";
import { db } from "./db.js";
import { bankById } from "./bank/index.js";
import { filesWithAlts, altName, GEN_VERSION, MIME } from "./inf-files/index.js";

const Err = (status, code, message) => Object.assign(new Error(message), { status, code });
export const INF_FILE_LIM = { perMinute: 40, perDay: 400 };
const RX = /^\/api\/inf\/file\/([A-Za-z0-9-]{4,40})\/([^/]{1,80})$/;
export const isInfFile = (p) => RX.test(p);
const minute = new Map(), day = new Map();
function limit(uid) {
  const t = Date.now(), w = (minute.get(uid) || []).filter((x) => t - x < 60e3); w.push(t); minute.set(uid, w); if (minute.size > 20000) minute.clear();
  const k = uid + ":" + new Date(t).toISOString().slice(0, 10); day.set(k, (day.get(k) || 0) + 1); if (day.size > 20000) day.clear();
  if (w.length > INF_FILE_LIM.perMinute || day.get(k) > INF_FILE_LIM.perDay) throw Err(429, "rate_limited", "Слишком много скачиваний подряд. Подождите минуту.");
}
let HW = null; // запрос готовим при первом обращении: модуль импортируется раньше, чем hw.js создаёт таблицы
const inHw = { get: (...a) => (HW || (HW = db.prepare("SELECT 1 FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE (h.tutor_id=? OR h.student_id=?) AND i.task_id=? LIMIT 1"))).get(...a) };
/** Ссылки на файлы задания для ответа API: [{ name, size, url }] (url — для обычного кода задания или для пробника) */
export function fileLinks(it, mock) {
  if (!it || !Array.isArray(it.files) || !it.files.length) return null;
  const ref = mock ? `m-${mock.id}-${mock.n}` : it.id;
  return it.files.map((f) => ({ name: f.name, size: f.size, url: `/api/inf/file/${ref}/${encodeURIComponent(f.name)}` }));
}
const ETAG = new Map();
/** Байты файла: из кэша на диске или заново из генератора (запись атомарная: временный файл → rename) */
export function fileBytes(it, name) {
  const dir = path.resolve(config.dataDir, "inf-files", "v" + GEN_VERSION, it.fg.replace(/\//g, "-")), f = path.join(dir, name);
  try { return fs.readFileSync(f); } catch {}
  const all = filesWithAlts(it.fg); if (!all) throw Err(404, "not_found", "Файл не найден");
  fs.mkdirSync(dir, { recursive: true });
  let out = null;
  for (const x of all) { const tmp = path.join(dir, `.${x.name}.${process.pid}.${crypto.randomBytes(3).toString("hex")}`); fs.writeFileSync(tmp, x.buf); fs.renameSync(tmp, path.join(dir, x.name)); if (x.name === name) out = x.buf; }
  if (!out) throw Err(404, "not_found", "Файл не найден");
  return out;
}
/** Обработчик. plan.bankItem(id) — задание по тарифу (как в банке); admin — без ограничений. Возвращает true, если ответ отправлен */
export function infFileRoute(req, res, u, plan, { admin = false, hsts = "" } = {}) {
  const m = req.method, p = new URL(req.url, "http://x").pathname, mm = p.match(RX);
  if (!mm) return false;
  if (m !== "GET" && m !== "HEAD") throw Err(405, "method", "Только GET");
  let ref = mm[1], name; try { name = decodeURIComponent(mm[2]); } catch { throw Err(400, "bad_input", "Неверное имя файла"); }
  let it = null;
  const mk = ref.match(/^m-([a-f0-9]{16})-(\d{1,2})$/);
  if (mk) { // пробник: только владельцу, только после старта
    const row = db.prepare("SELECT tasks, started_at FROM mocks WHERE id=? AND user_id=?").get(mk[1], u.id);
    let tasks = []; try { tasks = JSON.parse(row ? row.tasks : "[]"); } catch {}
    const t = row && row.started_at > 0 ? tasks.find((x) => x.n === +mk[2]) : null;
    it = t ? bankById(t.id) : null;
  } else {
    const b = bankById(ref);
    if (b && b.files) it = admin || plan.bankItem(b.id) || inHw.get(u.id, u.id, b.id) ? b : null;
    if (b && b.files && !it) throw Err(403, "forbidden", "Задание недоступно на вашем тарифе. Откройте его в банке или в домашнем задании.");
  }
  if (!it || !it.files || !it.fg) throw Err(404, "not_found", "Файл не найден");
  const meta = it.files.find((f) => f.name === name || altName(f.name) === name); if (!meta) throw Err(404, "not_found", "Файл не найден");
  if (!admin) limit(u.id);
  const buf = fileBytes(it, name);
  const key = it.fg + "/" + name + ":" + buf.length; let etag = ETAG.get(key);
  if (!etag) { etag = '"' + crypto.createHash("sha1").update(buf).digest("base64url").slice(0, 27) + '"'; ETAG.set(key, etag); if (ETAG.size > 5000) ETAG.clear(); }
  const H = { etag, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff", "referrer-policy": "same-origin", ...(hsts ? { "strict-transport-security": hsts } : {}) };
  if (String(req.headers["if-none-match"] || "") === etag) { res.writeHead(304, H); res.end(); return true; }
  const ascii = /^[\x20-\x7e]+$/.test(name) ? name.replace(/"/g, "") : "file" + path.extname(name);
  res.writeHead(200, { ...H, "content-type": MIME[path.extname(name).toLowerCase()] || "application/octet-stream", "content-length": buf.length,
    "content-disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}` });
  res.end(m === "HEAD" ? undefined : buf);
  return true;
}
