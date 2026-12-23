// Отправка писем без внешних библиотек.
//   MAIL_PROVIDER=log       — письмо печатается в журнал сервера (для проверки)
//   MAIL_PROVIDER=unisender — Unisender Go по HTTPS (работает, даже если хостинг закрыл почтовые порты)
//   MAIL_PROVIDER=smtp      — любой SMTP: Яндекс 360, Mail.ru для бизнеса и т. п. (порт 465 или 587)
import net from "node:net";
import tls from "node:tls";
import { config } from "./config.js";

const b64 = (s) => Buffer.from(String(s), "utf8").toString("base64");
const encHeader = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const fromAddr = () => (config.mail.from.match(/<([^>]+)>/) || [0, config.mail.from])[1].trim();
const fromHeader = () => { const m = config.mail.from.match(/^(.*)<([^>]+)>\s*$/); return m ? `${encHeader(m[1].trim().replace(/^"|"$/g, ""))} <${m[2]}>` : config.mail.from; };

export const mailEnabled = () => ["log", "smtp", "unisender"].includes(config.mail.provider) && (config.mail.provider === "log" || !!config.mail.from);

function buildMessage(to, subject, text, html) {
  const bnd = "b" + Math.random().toString(36).slice(2);
  const wrap = (s) => b64(s).replace(/.{76}/g, "$&\r\n");
  const head = [`From: ${fromHeader()}`, `To: <${to}>`, `Subject: ${encHeader(subject)}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${Date.now()}.${Math.random().toString(36).slice(2)}@${fromAddr().split("@")[1] || "localhost"}>`, "MIME-Version: 1.0"];
  // v78: письмо без HTML-версии (уведомления админу, проверка почты) — только текст; раньше в HTML-части уходило слово «undefined»
  if (!html) return [...head, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", wrap(text), ""].join("\r\n");
  return [
    `From: ${fromHeader()}`, `To: <${to}>`, `Subject: ${encHeader(subject)}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${Date.now()}.${Math.random().toString(36).slice(2)}@${fromAddr().split("@")[1] || "localhost"}>`,
    "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${bnd}"`, "",
    `--${bnd}`, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", wrap(text),
    `--${bnd}`, "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: base64", "", wrap(html),
    `--${bnd}--`, "",
  ].join("\r\n");
}

/** Минимальный SMTP-клиент: SMTPS (465) или STARTTLS (587), AUTH LOGIN */
function smtpSend(to, raw) {
  const { host, port, secure, user, pass } = config.mail.smtp;
  return new Promise((resolve, reject) => {
    let sock, buf = "", waiting = null, done = false; const queue = [];
    const fail = (e) => { if (done) return; done = true; try { sock.destroy(); } catch {} reject(e instanceof Error ? e : new Error(String(e))); };
    const timer = setTimeout(() => fail(new Error("SMTP: нет ответа от сервера")), 20000);
    const onData = (d) => {
      buf += d.toString("utf8");
      const lines = buf.split("\r\n"); const last = lines.length >= 2 ? lines[lines.length - 2] : "";
      if (/^\d{3} /.test(last)) { const resp = buf; buf = ""; if (waiting) { const w = waiting; waiting = null; w(resp); } else queue.push(resp); }
    };
    const read = () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => (waiting = r)));
    const cmd = async (line, ok = /^[23]/) => { sock.write(line + "\r\n"); const r = await read(); if (!ok.test(r)) throw new Error(`SMTP: ${line.split(" ")[0]} → ${r.trim().split("\r\n").pop()}`); return r; };
    const attach = (s) => { sock = s; s.on("data", onData); s.on("error", fail); };
    const run = async () => {
      let r = await read(); if (!/^220/.test(r)) throw new Error("SMTP: " + r.trim());
      r = await cmd("EHLO tutor-journal");
      if (!secure && /STARTTLS/i.test(r)) {
        await cmd("STARTTLS");
        sock.removeAllListeners("data");
        await new Promise((ok, no) => { const t = tls.connect({ socket: sock, servername: host }, ok); t.on("error", no); attach(t); });
        await cmd("EHLO tutor-journal");
      }
      if (user) { await cmd("AUTH LOGIN", /^334/); await cmd(b64(user), /^334/); await cmd(b64(pass), /^235/); }
      await cmd(`MAIL FROM:<${fromAddr()}>`); await cmd(`RCPT TO:<${to}>`); await cmd("DATA", /^354/);
      await cmd(raw.replace(/\r\n\./g, "\r\n..") + "\r\n.");
      try { await cmd("QUIT", /^2/); } catch {}
      done = true; clearTimeout(timer); sock.end(); resolve();
    };
    const s = secure ? tls.connect({ host, port, servername: host }) : net.connect({ host, port });
    attach(s);
    s.once(secure ? "secureConnect" : "connect", () => run().catch(fail));
  });
}

async function unisenderSend(to, subject, text, html) {
  const r = await fetch(`https://${config.mail.unisender.host}/ru/transactional/api/v1/email/send.json`, {
    method: "POST", headers: { "content-type": "application/json", "x-api-key": config.mail.unisender.apiKey },
    body: JSON.stringify({ message: { recipients: [{ email: to }], subject, from_email: fromAddr(), from_name: (config.mail.from.match(/^(.*)</) || [0, ""])[1].trim().replace(/^"|"$/g, "") || undefined, body: { plaintext: text, html }, track_links: 0, track_read: 0 } }),
  });
  if (!r.ok) throw new Error(`Unisender: ${r.status} ${(await r.text()).slice(0, 200)}`);
}

export const sentLog = []; // последние письма в режиме log (для автотестов)

export async function sendMail(to, subject, text, html) {
  const p = config.mail.provider;
  if (p === "log") { console.log(`[письмо] кому: ${to}\nтема: ${subject}\n${text}\n`); sentLog.push({ to, subject, text }); if (sentLog.length > 50) sentLog.shift(); return; }
  if (p === "unisender") return unisenderSend(to, subject, text, html);
  if (p === "smtp") return smtpSend(to, buildMessage(to, subject, text, html));
  throw new Error("Почта не настроена (MAIL_PROVIDER)");
}

export function resetLetter(link) {
  const text = `Здравствуйте!\n\nКто-то (надеемся, вы) запросил восстановление пароля в Scorly.\nЧтобы задать новый пароль, откройте ссылку (она действует 1 час):\n${link}\n\nЕсли вы не запрашивали восстановление, просто проигнорируйте это письмо — пароль не изменится.`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#1C1E3F;max-width:520px">
<p>Здравствуйте!</p><p>Кто-то (надеемся, вы) запросил восстановление пароля в Scorly.</p>
<p><a href="${link}" style="display:inline-block;background:#5A46DE;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold">Задать новый пароль</a></p>
<p style="color:#5F6388;font-size:14px">Ссылка действует 1 час. Если кнопка не работает, скопируйте адрес: <br>${link}</p>
<p style="color:#5F6388;font-size:14px">Если вы не запрашивали восстановление, просто проигнорируйте письмо — пароль не изменится.</p></div>`;
  return { subject: "Восстановление пароля — Scorly", text, html };
}

const box = (inner) => `<div style="font:16px/1.5 Arial,sans-serif;color:#1C1E3F;max-width:520px">${inner}</div>`;
const btn = (href, label) => `<p><a href="${href}" style="display:inline-block;background:#5A46DE;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold">${label}</a></p>`;
const muted = (s) => `<p style="color:#5F6388;font-size:14px">${s}</p>`;

/** Код подтверждения почты */
export function codeLetter(code) {
  const text = `Ваш код для регистрации в Scorly: ${code}\n\nКод действует 15 минут. Если вы не регистрировались, просто проигнорируйте это письмо.`;
  const html = box(`<p>Ваш код для регистрации в Scorly:</p><p style="font:700 34px/1.2 Arial,sans-serif;letter-spacing:8px;color:#5A46DE;margin:14px 0">${code}</p>${muted("Код действует 15 минут. Если вы не регистрировались, просто проигнорируйте это письмо.")}`);
  return { subject: `${code} — код подтверждения почты`, text, html };
}

/** Письмо после регистрации */
export function welcomeLetter(site, role = "tutor") {
  const what = role === "student"
    ? "Здесь собраны справочник формул ОГЭ и ЕГЭ, уроки с 1 по 11 класс, тренажёр «Прорешай сам», банк заданий по номерам и генератор вариантов с ответами и решениями."
    : "Здесь можно вести учеников, расписание и оплаты, а также составлять задания и варианты ОГЭ и ЕГЭ с ответами и решениями.";
  const text = `Здравствуйте!\n\nВы зарегистрировались в Scorly. ${what}\n\nВойти: ${site}/login.html\n\nЕсли забудете пароль, его можно восстановить на странице входа по этой почте.\nЕсли вы не регистрировались, просто проигнорируйте это письмо.`;
  const html = box(`<p>Здравствуйте!</p><p>Вы зарегистрировались в Scorly. ${what}</p>${btn(site + "/", role === "student" ? "Начать подготовку" : "Открыть журнал")}${muted("Если забудете пароль, его можно восстановить на странице входа по этой почте.")}${muted("Если вы не регистрировались, просто проигнорируйте это письмо.")}`);
  return { subject: "Добро пожаловать в Scorly", text, html };
}

/** Уведомление о смене пароля (в настройках или по ссылке восстановления) */
export function passwordChangedLetter(site, how) {
  const when = new Date().toLocaleString("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "long", timeStyle: "short" });
  const way = how === "reset" ? "по ссылке восстановления" : "в настройках аккаунта";
  const text = `Здравствуйте!\n\nПароль от вашего аккаунта в Scorly был изменён ${way} (${when} МСК). На всех остальных устройствах выполнен выход.\n\nЕсли это были не вы, сразу восстановите доступ: ${site}/login.html#forgot — и напишите нам в поддержку.`;
  const html = box(`<p>Здравствуйте!</p><p>Пароль от вашего аккаунта в Scorly был изменён ${way} <b>${when} МСК</b>. На всех остальных устройствах выполнен выход.</p>${muted("Если это были не вы, сразу восстановите доступ и напишите нам в поддержку:")}${btn(site + "/login.html#forgot", "Восстановить доступ")}`);
  return { subject: "Пароль изменён — Scorly", text, html };
}

/** Уведомление о безопасности аккаунта */
/** Простое письмо-уведомление: заголовок, строки текста и кнопка (v34: заявки репетитор–ученик, ДЗ) */
export function noteLetter(subject, lines, href, label) {
  const L = (Array.isArray(lines) ? lines : [lines]).filter(Boolean);
  const text = `Здравствуйте!\n\n${L.join("\n\n")}${href ? `\n\n${label || "Открыть"}: ${href}` : ""}\n\n— Scorly`;
  const html = box(`<p>Здравствуйте!</p>${L.map((s) => `<p>${esc(s)}</p>`).join("")}${href ? btn(href, label || "Открыть") : ""}`);
  return { subject: subject + " — Scorly", text, html };
}

export function securityLetter(title, line) {
  const when = new Date().toLocaleString("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "long", timeStyle: "short" });
  const text = `Здравствуйте!\n\n${line}\n\nВремя: ${when} МСК.\n\n— Scorly`;
  const html = box(`<p>Здравствуйте!</p><p>${line.replace(/</g, "&lt;")}</p><p style="color:#6E6C8E">Время: ${when} МСК.</p>`);
  return { subject: title + " — Scorly", text, html };
}

/** Отправить письмо «в фоне»: ошибка почты не должна ломать основное действие */
export function notify(to, L) {
  if (!mailEnabled()) return;
  sendMail(to, L.subject, L.text, L.html).catch((e) => console.error(new Date().toISOString(), "mail", e.message));
}

const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const dateRu = (t) => new Date(t).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "long", year: "numeric" });

/** Тариф выдан администратором */
export function planGrantedLetter(site, tierName, until) {
  const text = `Здравствуйте!\n\nВам подключён тариф ${tierName} в Scorly. Он действует до ${dateRu(until)} включительно.\n\nОткрыть журнал: ${site}/`;
  const html = box(`<p>Здравствуйте!</p><p>Вам подключён тариф <b>${esc(tierName)}</b> в Scorly. Он действует до <b>${dateRu(until)}</b> включительно.</p>${btn(site + "/", "Открыть журнал")}`);
  return { subject: `Тариф ${tierName} подключён — Scorly`, text, html };
}
/** Платный тариф отключён */
export function planRevokedLetter(site) {
  const text = `Здравствуйте!\n\nПлатный тариф в Scorly отключён, аккаунт переведён на бесплатный тариф «Старт». Все ваши данные сохранены.\n\nПодключить тариф снова: ${site}/billing.html`;
  const html = box(`<p>Здравствуйте!</p><p>Платный тариф в Scorly отключён, аккаунт переведён на бесплатный тариф «Старт». Все ваши данные сохранены.</p>${btn(site + "/billing.html", "Тарифы")}`);
  return { subject: "Платный тариф отключён — Scorly", text, html };
}
/** Заявка на тариф отклонена */
export function requestDeclinedLetter(site, tierName, answer) {
  const text = `Здравствуйте!\n\nЗаявка на тариф ${tierName} в Scorly отклонена.${answer ? "\nКомментарий: " + answer : ""}\n\nЕсли остались вопросы — ответьте на это письмо или напишите в поддержку.`;
  const html = box(`<p>Здравствуйте!</p><p>Заявка на тариф <b>${esc(tierName)}</b> в Scorly отклонена.</p>${answer ? `<p>Комментарий: ${esc(answer)}</p>` : ""}${muted("Если остались вопросы — ответьте на это письмо или напишите в поддержку.")}`);
  return { subject: `Заявка на ${tierName} — Scorly`, text, html };
}
/** Аккаунт заблокирован / разблокирован */
export function blockedLetter(site, reason, support) {
  const text = `Здравствуйте!\n\nВаш аккаунт в Scorly заблокирован администратором.${reason ? "\nПричина: " + reason : ""}\n\nЕсли вы считаете, что это ошибка, ${support ? "напишите в поддержку: " + support : "ответьте на это письмо"}.\nПравила сервиса: ${site}/legal/offer.html`;
  const html = box(`<p>Здравствуйте!</p><p>Ваш аккаунт в Scorly <b>заблокирован</b> администратором.</p>${reason ? `<p style="padding:12px 14px;border-radius:10px;background:#FDECEF;color:#A3263D">Причина: ${esc(reason)}</p>` : ""}${muted(`Если вы считаете, что это ошибка, ${support ? "напишите в поддержку: " + esc(support) : "ответьте на это письмо"}.`)}`);
  return { subject: "Аккаунт заблокирован — Scorly", text, html };
}
export function unblockedLetter(site) {
  const text = `Здравствуйте!\n\nДоступ к вашему аккаунту в Scorly восстановлен. Все данные на месте.\n\nОткрыть журнал: ${site}/`;
  const html = box(`<p>Здравствуйте!</p><p>Доступ к вашему аккаунту в Scorly восстановлен. Все данные на месте.</p>${btn(site + "/", "Открыть журнал")}`);
  return { subject: "Доступ восстановлен — Scorly", text, html };
}
