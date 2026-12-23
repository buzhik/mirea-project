// v62. Живые обновления: у каждого вошедшего пользователя открыт поток событий (SSE) /api/events.
// Сервер шлёт короткие сигналы («пришла заявка», «новое ДЗ», «ученик сдал работу»…), клиент сам подтягивает свежие данные.
// В событиях нет содержимого — только тип и id, поэтому утечь через поток нечему.
const streams = new Map(); // userId → Set<res>
const MAX_PER_USER = 12;

export function eventStream(u, req, res) {
  const S = streams.get(u.id) || new Set();
  if (S.size >= MAX_PER_USER) { const old = S.values().next().value; try { old.end(); } catch {} S.delete(old); } // самое старое окно уступает место новому
  res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", connection: "keep-alive", "x-accel-buffering": "no", "x-content-type-options": "nosniff" });
  res.write(`retry: 3000\ndata: {"t":"hello"}\n\n`);
  S.add(res); streams.set(u.id, S);
  const ping = setInterval(() => { try { res.write(": ping\n\n"); } catch {} }, 25e3);
  const bye = () => { clearInterval(ping); const s = streams.get(u.id); if (s) { s.delete(res); if (!s.size) streams.delete(u.id); } };
  req.on("close", bye); res.on("close", bye); res.on("error", bye);
}

/** Отправить событие всем окнам пользователя (если он сейчас на сайте) */
export function emit(userId, ev) {
  const S = userId && streams.get(userId); if (!S) return;
  const line = `data: ${JSON.stringify(ev)}\n\n`;
  for (const res of S) { try { res.write(line); } catch {} }
}
export const onlineStreams = () => [...streams.values()].reduce((n, s) => n + s.size, 0);
