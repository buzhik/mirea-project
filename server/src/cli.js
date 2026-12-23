// Служебные команды администратора:
//   node src/cli.js users                      — список пользователей
//   node src/cli.js grant-pro <email> <дней>   — выдать Pro вручную
//   node src/cli.js grant-ultima <email> <дней> — выдать Ultima вручную (остаток Pro пересчитается по цене)
//   node src/cli.js grant-max <email> <дней>    — выдать «Максимум» вручную
//   node src/cli.js set-password <email> <пароль>
//   node src/cli.js requests                   — заявки на Pro
//   node src/cli.js revoke-pro <email>         — отключить платный тариф (Pro или Ultima)
//   node src/cli.js stats                      — сводка: пользователи, платящие, генерации за месяц
//   node src/cli.js bank-stats [--json]        — v154: размер банка: записей (блок ОГЭ №1–5 = 1) и заданий (блок = 5), видимых и скрытых, по предметам
//   node src/cli.js metrics [дней] [--include-admin] — v151: обезличенная статистика (DAU/WAU/MAU, удержание, воронка, разделы) в data/metrics-<дата>.json;
//                                                v154: администратор, заблокированные и тестовые аккаунты не считаются нигде (--include-admin — только для отладки)
//   node src/cli.js news                       — обновить ленту новостей сейчас и показать последние заголовки
//   node src/cli.js add-user <email> <пароль>    — создать аккаунт с подтверждённой почтой (например, администратора, когда почта не настроена)
//   node src/cli.js verify <email>             — отметить почту подтверждённой (права администратора даются только с подтверждённой почтой)
//   node src/cli.js block <email> [причина]   — заблокировать аккаунт (то же можно на сайте: /admin.html)
//   node src/cli.js unblock <email>            — снять блокировку аккаунта
//   node src/cli.js unblock-ip <ip>            — снять блокировку IP-адреса
//   node src/cli.js ai-test [модель]           — проверить, что нейросеть подключена (задаёт задачу и показывает ответ)
//   node src/cli.js ai-check                   — прогнать все функции с нейросетью и сохранить отчёт в data/ai-check.txt
//   node src/cli.js ai-photos [ege|oge] [№]    — фото → номер по всем номерам банка (отчёт в data/ai-photos.txt)
//   node src/cli.js ai-final [grades|part2]    — задания уроков 1–11 класс и решение второй части с рисунками (отчёт в data/ai-final.txt)
//   node src/cli.js usage-stats [2026-11]     — v98: расход нейросети по тарифам за месяц
//   node src/cli.js ai-try "x - 5 = 10"       — v98: любая задача через сильную модель: распознавание и решение
//   node src/cli.js ai-bench 30               — v98: сильная модель решает вслепую N задач ФИПИ, сверка с ответами
//   node src/cli.js ai-help-try O21-F1.0      — v98: лёгкая модель помощника: «Где ошибка?» и вопрос
//   node src/cli.js ai-oge15                  — банк ОГЭ 1–5: нейросеть решает задания 2–5, сверка с ответами (отчёт в data/ai-oge15.txt)
//   node src/cli.js mail-test <почта>          — отправить тестовое письмо через настроенную почту (SMTP)
//   node src/cli.js gens [ГГГГ-ММ]             — кто сколько запросов генерации ЕГЭ/ОГЭ сделал (за месяц и всего)
//   node src/cli.js tpages                     — v131: опубликованные «Страницы репетитора» (адрес, почта автора, просмотры)
//   node src/cli.js tpage-import <почта> <файл.json> [фото] — v132: заполнить страницу репетитора из файла (deploy/tutorpage)
//   node src/cli.js tpage-off <адрес>          — v131: снять страницу /t/<адрес> с публикации (жалоба, модерация)
//   node src/cli.js survey-seed [--tutors-codes=файл] [--students-codes=файл] — v153: создать (если ещё нет) черновики опросов repetitor и uchenik из deploy/surveys/*.json и загрузить коды в пулы
//   node src/cli.js surveys                    — v153: список опросов (статус, ответов, кодов свободно)
//   node src/cli.js survey-codes <id> <файл>   — v153: добавить промокоды из файла в пул опроса
//   node src/cli.js survey-stats <id>          — v153: краткая сводка по опросу
import { db, month } from "./db.js";
import { hashPassword, normEmail, dropAllSessions } from "./auth.js";
import { extendPlan, TIER_NAME, paidTier } from "./plans.js";

const [cmd, a, b] = process.argv.slice(2);
const user = (e) => { const u = db.prepare("SELECT * FROM users WHERE email=?").get(normEmail(e)); if (!u) { console.error("Нет такого пользователя"); process.exit(1); } return u; };
const d = (t) => (t ? new Date(t).toISOString().slice(0, 10) : "—");

// v151: обезличенная статистика — только агрегаты (числа по дням/неделям/ролям), без почт, имён, ID и IP.
//   node src/cli.js metrics [дней=90]  → data/metrics-ГГГГ-ММ-ДД.json (этот файл можно пересылать)
// Администратор, заблокированные и тестовые аккаунты не считаются. Группы меньше 3 человек в разрезах не раскрываются.
// v154: фильтр применяется ко ВСЕМ показателям (пользователи, активность, разделы, ДЗ, банк, пробники, сочинения, чат, доска,
// значки, друзья, помощник, usage, генератор, заявки на Pro, оплаты, связи). Раньше он стоял только у первых трёх групп.
// Флаг --include-admin (для отладки) считает всех подряд. Формат JSON: format=2; старые ключи (mocks.started, ai.*) оставлены
// алиасами на один релиз — удалить в v155.
if (cmd === "metrics") {
  const { config } = await import("./config.js");
  const fs = await import("node:fs"), path = await import("node:path");
  const flags = process.argv.slice(3).filter((x) => x.startsWith("--")), includeAdmin = flags.includes("--include-admin");
  const daysArg = process.argv.slice(3).find((x) => /^\d+$/.test(x));
  const D = Math.min(365, Math.max(7, +daysArg || 90)), T = Date.now(), DAY = 864e5;
  const day = (t) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10); // сутки по Москве
  const from = day(T - (D - 1) * DAY), fromTs = T - D * DAY;
  const adm = String(config.adminEmail || "").toLowerCase();
  // v154: тестовые аккаунты — по почте: домены e2e.ru, example.*, test.*, localhost, invalid; свои шаблоны — METRICS_TEST_EMAILS=«подстрока1,подстрока2»
  const testRe = /@(e2e\.ru|example\.[a-z.]+|test\.[a-z.]+|localhost|invalid)$/i;
  const testSub = String(process.env.METRICS_TEST_EMAILS || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
  const isTestMail = (e) => testRe.test(e) || testSub.some((x) => e.includes(x));
  // временная таблица «кого считаем»: без администратора, заблокированных и тестовых (с --include-admin — все)
  db.exec("DROP TABLE IF EXISTS temp.mu; CREATE TEMP TABLE mu(id TEXT PRIMARY KEY, role TEXT, created_at INTEGER, plan_until INTEGER, last_seen INTEGER)");
  const insMu = db.prepare("INSERT INTO temp.mu VALUES(?,?,?,?,?)"); let excl = { admin: 0, blocked: 0, test: 0 };
  for (const u of db.prepare("SELECT id, email, role, created_at, plan_until, COALESCE(last_seen,0) last_seen, COALESCE(blocked_at,0) blocked_at FROM users").all()) {
    const e = String(u.email || "").toLowerCase(), isAdm = !!adm && e === adm, isBlk = u.blocked_at > 0, isTst = !isAdm && isTestMail(e);
    if (!includeAdmin && (isAdm || isBlk || isTst)) { if (isAdm) excl.admin++; else if (isBlk) excl.blocked++; else excl.test++; continue; }
    insMu.run(u.id, u.role === "tutor" ? "tutor" : "student", u.created_at, u.plan_until, u.last_seen);
  }
  // «свой» пользователь / пара — для всех таблиц с user_id (подстановка в SQL)
  const U = (col) => `${col} IN (SELECT id FROM temp.mu)`, UU = (a, b) => `${U(a)} AND ${U(b)}`;
  const q = (sql, ...p) => { try { return db.prepare(sql).all(...p); } catch (e) { return { error: String(e.message).slice(0, 120) }; } };
  const one = (sql, ...p) => { const r = q(sql, ...p); return Array.isArray(r) ? (r[0] ? Object.values(r[0])[0] ?? 0 : 0) : r; };
  // v154: медиана и p95 длительности вызова провайдера при ИИ-проверке сочинения (метод «ближайший ранг»), по моделям
  const pctl = (a, p) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[Math.min(v.length - 1, Math.max(0, Math.ceil(p * v.length) - 1))] : null; };
  const essayAiStats = (since) => { const r = q("SELECT ms, model, tokens_in ti, tokens_out to_, ok FROM essay_ai_log WHERE at>=?", since); if (!Array.isArray(r)) return r;
    const ok = r.filter((x) => x.ok), ms = ok.map((x) => x.ms), by = {}; for (const x of ok) (by[x.model || "?"] ||= []).push(x.ms);
    return { n: r.length, failed: r.length - ok.length, median_ms: pctl(ms, 0.5), p95_ms: pctl(ms, 0.95), min_ms: ms.length ? Math.min(...ms) : null, max_ms: ms.length ? Math.max(...ms) : null,
      tokens_in: ok.reduce((a, x) => a + x.ti, 0), tokens_out: ok.reduce((a, x) => a + x.to_, 0),
      by_model: Object.entries(by).map(([model, a]) => ({ model, n: a.length, median_ms: pctl(a, 0.5), p95_ms: pctl(a, 0.95) })) }; };
  const byRole = (rows) => { if (!Array.isArray(rows)) return rows; const o = { student: 0, tutor: 0 }; for (const r of rows) o[r.role] = r.n; return o; };
  const hasSD = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='study_days'").get(); // старая база — только activity
  const SD = (sel) => (hasSD ? " UNION " + sel : "");
  const k3 = (n) => (n > 0 && n < 3 ? "<3" : n); // маленькие группы не раскрываем
  const weekOf = (t) => { const x = new Date(t + 3 * 3600e3); x.setUTCHours(0, 0, 0, 0); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };

  // активность по дням: «активен» = открыл раздел (activity) или решал (study_days)
  const act = q(`SELECT day, role, COUNT(DISTINCT id) n FROM (SELECT a.day, m.id, m.role FROM activity a JOIN temp.mu m ON m.id=a.user_id WHERE a.day>=?${SD("SELECT s.day, m.id, m.role FROM study_days s JOIN temp.mu m ON m.id=s.user_id WHERE s.day>='" + from + "' AND s.n>0")}) GROUP BY day, role`, from);
  const regs = q("SELECT date((created_at+10800000)/1000,'unixepoch') day, role, COUNT(*) n FROM temp.mu WHERE created_at>=? GROUP BY day, role", fromTs);
  const series = []; for (let i = D - 1; i >= 0; i--) { const dd = day(T - i * DAY), r = { day: dd, dau_student: 0, dau_tutor: 0, reg_student: 0, reg_tutor: 0 };
    for (const x of Array.isArray(act) ? act : []) if (x.day === dd) r["dau_" + x.role] = x.n;
    for (const x of Array.isArray(regs) ? regs : []) if (x.day === dd) r["reg_" + x.role] = x.n; series.push(r); }
  const activeIn = (days) => byRole(q(`SELECT role, COUNT(DISTINCT id) n FROM (SELECT m.id, m.role FROM activity a JOIN temp.mu m ON m.id=a.user_id WHERE a.day>=?${SD("SELECT m.id, m.role FROM study_days s JOIN temp.mu m ON m.id=s.user_id WHERE s.day>='" + day(T - (days - 1) * DAY) + "' AND s.n>0")}) GROUP BY role`, day(T - (days - 1) * DAY)));

  // удержание по недельным когортам регистрации: доля учеников, активных на неделе 1..8 после регистрации
  const studs = q("SELECT id, created_at FROM temp.mu WHERE role='student' AND created_at>=?", T - 12 * 7 * DAY);
  const arr = (x) => (Array.isArray(x) ? x : []);
  const actDays = new Map(); for (const r of arr(q(`SELECT user_id id, day FROM activity WHERE day>=?${SD("SELECT user_id, day FROM study_days WHERE day>='" + day(T - 13 * 7 * DAY) + "' AND n>0")}`, day(T - 13 * 7 * DAY)))) (actDays.get(r.id) || actDays.set(r.id, []).get(r.id)).push(Date.parse(r.day + "T12:00:00Z"));
  const coh = {}; for (const s of Array.isArray(studs) ? studs : []) { const w = weekOf(s.created_at), c = (coh[w] ||= { size: 0, w: Array(9).fill(0) }); c.size++;
    const seen = new Set(); for (const t of actDays.get(s.id) || []) { const k = Math.floor((t - Date.parse(day(s.created_at) + "T00:00:00Z")) / (7 * DAY)); if (k >= 0 && k <= 8) seen.add(k); } for (const k of seen) c.w[k]++; }
  const cohorts = Object.keys(coh).sort().map((w) => { const c = coh[w], weeksPassed = Math.floor((T - Date.parse(w + "T00:00:00Z")) / (7 * DAY));
    return { week: w, size: k3(c.size), retention: c.size < 3 ? null : c.w.slice(0, Math.min(9, weeksPassed + 1)).map((n) => Math.round((100 * n) / c.size)) }; });

  // воронка ученика (за всё время): регистрация → первое действие → первое решённое задание → 3+ дня активности → платный тариф
  const funnel = {
    registered: one("SELECT COUNT(*) FROM temp.mu WHERE role='student'"),
    any_activity: one("SELECT COUNT(DISTINCT m.id) FROM temp.mu m JOIN activity a ON a.user_id=m.id WHERE m.role='student'"),
    solved_task: one("SELECT COUNT(DISTINCT m.id) FROM temp.mu m WHERE m.role='student' AND (EXISTS(SELECT 1 FROM study_days s WHERE s.user_id=m.id AND s.n>0) OR EXISTS(SELECT 1 FROM bank_done b WHERE b.user_id=m.id AND b.ok=1))"),
    active_3_days: one("SELECT COUNT(*) FROM (SELECT m.id FROM temp.mu m JOIN study_days s ON s.user_id=m.id AND s.n>0 WHERE m.role='student' GROUP BY m.id HAVING COUNT(*)>=3)"),
    has_tutor: one(`SELECT COUNT(DISTINCT l.student_id) FROM links l JOIN temp.mu m ON m.id=l.student_id WHERE l.status='active' AND ${U("l.tutor_id")}`),
    paid_now: one("SELECT COUNT(*) FROM temp.mu WHERE role='student' AND plan_until>?", T),
  };
  const sections = q(`SELECT a.sec section, m.role, COUNT(DISTINCT a.user_id) users, SUM(a.n) opens FROM activity a JOIN temp.mu m ON m.id=a.user_id WHERE a.day>=? GROUP BY a.sec, m.role ORDER BY users DESC`, from);
  const USAGE_NOTE = "Счётчики лимитов тарифа (таблица usage), а не число обращений к нейросети: растут и при ответе из банка, и при создании пробника. Для реальных вызовов моделей — журналы ИИ.";
  const mocksCreated = one(`SELECT COUNT(*) FROM mocks WHERE created_at>=? AND ${U("user_id")}`, fromTs);
  const MOCK_OLD = { ege20: "старый формат математики (20 заданий)", oge: "устаревший ключ (в MOCK_EXAMS его нет; записи сохранены, v154)" };
  const mocksByExam = (q(`SELECT exam, COUNT(*) n, SUM(finished_at>0) finished FROM mocks WHERE created_at>=? AND ${U("user_id")} GROUP BY exam`, fromTs));
  if (Array.isArray(mocksByExam)) for (const r of mocksByExam) { r.created = r.n; if (MOCK_OLD[r.exam]) r.legacy = MOCK_OLD[r.exam]; } // created — новое имя, n — алиас
  const usageRows = q(`SELECT month, kind, SUM(n) n FROM usage WHERE month>=? AND ${U("user_id")} GROUP BY month, kind ORDER BY month, kind`, from.slice(0, 7));
  const genRows = q(`SELECT exam, mode, COUNT(*) req FROM gen_log WHERE ts>=? AND ${U("user_id")} GROUP BY exam, mode ORDER BY req DESC`, fromTs);
  const out = {
    format: 2, generated: new Date(T).toISOString(), period_days: D, from,
    filter: includeAdmin ? { include_admin: true, note: "ОТЛАДКА: администратор, заблокированные и тестовые аккаунты ВКЛЮЧЕНЫ — файл не для публикации" } : { include_admin: false, excluded_accounts: excl },
    note: includeAdmin ? "ОТЛАДОЧНЫЙ режим --include-admin: считаются все аккаунты. Группы < 3 не раскрываются."
      : "Обезличенные агрегаты Scorly. Без почт, имён, ID и IP; администратор, заблокированные и тестовые аккаунты не считаются ни в одном показателе; группы < 3 не раскрываются.",
    users: { total: byRole(q("SELECT role, COUNT(*) n FROM temp.mu GROUP BY role")), new_in_period: byRole(q("SELECT role, COUNT(*) n FROM temp.mu WHERE created_at>=? GROUP BY role", fromTs)),
      dau: activeIn(1), wau: activeIn(7), mau: activeIn(30), paid_now: byRole(q("SELECT role, COUNT(*) n FROM temp.mu WHERE plan_until>? GROUP BY role", T)) },
    links: { active_tutor_student: one(`SELECT COUNT(*) FROM links WHERE status='active' AND ${UU("tutor_id", "student_id")}`), tutors_with_students: one(`SELECT COUNT(DISTINCT tutor_id) FROM links WHERE status='active' AND ${UU("tutor_id", "student_id")}`),
      avg_students_per_tutor: one(`SELECT ROUND(AVG(c),1) FROM (SELECT COUNT(*) c FROM links WHERE status='active' AND ${UU("tutor_id", "student_id")} GROUP BY tutor_id)`) },
    funnel_student: funnel,
    retention_cohorts_student: cohorts,
    daily: series,
    sections: Array.isArray(sections) ? sections.map((s) => ({ ...s, users: k3(s.users) })) : sections,
    homework: { issued: one(`SELECT COUNT(*) FROM hw WHERE created_at>=? AND ${UU("tutor_id", "student_id")}`, fromTs), finished: one(`SELECT COUNT(*) FROM hw WHERE created_at>=? AND finished_at>0 AND ${UU("tutor_id", "student_id")}`, fromTs),
      items: one(`SELECT COUNT(*) FROM hw_items i JOIN hw h ON h.id=i.hw_id WHERE h.created_at>=? AND ${UU("h.tutor_id", "h.student_id")}`, fromTs),
      by_exam: q(`SELECT exam, COUNT(*) n FROM hw WHERE created_at>=? AND ${UU("tutor_id", "student_id")} GROUP BY exam ORDER BY n DESC`, fromTs) },
    bank: { tasks_tried: one(`SELECT COUNT(*) FROM bank_done WHERE last_at>=? AND ${U("user_id")}`, fromTs), solved_ok: one(`SELECT COUNT(*) FROM bank_done WHERE ok_at>=? AND ${U("user_id")}`, fromTs),
      solvers: k3(one(`SELECT COUNT(DISTINCT user_id) FROM bank_done WHERE last_at>=? AND ${U("user_id")}`, fromTs)),
      by_exam: q(`SELECT exam, COUNT(*) tried, SUM(ok) ok FROM bank_done WHERE last_at>=? AND ${U("user_id")} GROUP BY exam ORDER BY tried DESC`, fromTs),
      hardest_numbers: q(`SELECT exam, n, COUNT(*) tried, ROUND(100.0*SUM(ok)/COUNT(*)) ok_pct FROM bank_done WHERE last_at>=? AND ${U("user_id")} GROUP BY exam, n HAVING COUNT(*)>=20 ORDER BY ok_pct ASC LIMIT 10`, fromTs) },
    solved_per_day: q(`SELECT day, SUM(n) tasks, COUNT(*) users FROM study_days WHERE day>=? AND n>0 AND ${U("user_id")} GROUP BY day ORDER BY day`, from),
    // v154: created = все созданные пробники (COUNT(*)), а не «начатые»: начатые — это started_at>0 (см. opened). started — алиас created на один релиз.
    mocks: { created: mocksCreated, started: mocksCreated, opened: one(`SELECT COUNT(*) FROM mocks WHERE created_at>=? AND started_at>0 AND ${U("user_id")}`, fromTs),
      finished: one(`SELECT COUNT(*) FROM mocks WHERE created_at>=? AND finished_at>0 AND ${U("user_id")}`, fromTs),
      by_exam: mocksByExam },
    engagement: { essays: one(`SELECT COUNT(*) FROM essays WHERE created_at>=? AND ${U("student_id")}`, fromTs), chat_messages: one(`SELECT COUNT(*) FROM chat_msgs WHERE created_at>=? AND ${UU("from_id", "to_id")}`, fromTs),
      board_calls: one(`SELECT COUNT(*) FROM board_calls WHERE started_at>=? AND ${U("started_by")}`, fromTs), badges_earned: one(`SELECT COUNT(*) FROM achieve WHERE at>=? AND ${U("user_id")}`, fromTs),
      friendships: one(`SELECT COUNT(*) FROM friends WHERE status='active' AND ${UU("a_id", "b_id")}`), help_questions: one(`SELECT COALESCE(SUM(n),0) FROM help_usage WHERE day>=? AND ${U("user_id")}`, from) },
    // v154: бывший блок «ai.by_kind_month» — это НЕ число обращений к нейросети, а счётчики лимитов тарифа (таблица usage): они растут и когда
    // ответ взят из банка без нейросети, и при создании пробника (kind=mocks). Реальные вызовы моделей см. в журналах ИИ (essay_ai_log и др.).
    usage: { note: USAGE_NOTE, by_kind_month: usageRows },
    generator: genRows, // запросы генерации ЕГЭ/ОГЭ (gen_log): exam, mode, число запросов
    // v154: время ИИ-проверки сочинения (essay_ai_log: замер вокруг вызова провайдера). Текстов работ в журнале нет.
    essay_ai_check: essayAiStats(fromTs),
    ai: { _deprecated: "v154: алиас на один релиз, удалить в v155 — используйте usage.by_kind_month и generator", by_kind_month: usageRows, generator: genRows },
    money: { pro_requests: q(`SELECT status, COUNT(*) n FROM pro_requests WHERE created_at>=? AND ${U("user_id")} GROUP BY status`, fromTs),
      payments: q(`SELECT plan, status, COUNT(*) n, SUM(amount) sum FROM payments WHERE created_at>=? AND ${U("user_id")} GROUP BY plan, status`, fromTs) },
  };
  db.exec("DROP TABLE IF EXISTS temp.mu");
  const file = path.join(process.env.DATA_DIR || "data", `metrics-${day(T)}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  const u = out.users;
  console.log(`Готово: ${file}\nУчеников ${u.total.student}, репетиторов ${u.total.tutor}; новых за ${D} дн.: ${u.new_in_period.student}/${u.new_in_period.tutor}`);
  console.log(`Активны: сегодня ${u.dau.student}/${u.dau.tutor}, за 7 дней ${u.wau.student}/${u.wau.tutor}, за 30 дней ${u.mau.student}/${u.mau.tutor} (ученики/репетиторы); платят сейчас: ${u.paid_now.student}/${u.paid_now.tutor}`);
  process.exit(0);
}

if (cmd === "news") {
  const { refreshNews, listNews } = await import("./news.js");
  const r = await refreshNews(); console.log("Источники:", r.ok.join(", ") || "—", r.fail.length ? "\nОшибки: " + r.fail.join("; ") : "", "\nНовых записей:", r.added);
  for (const x of listNews(15).items) console.log(new Date(x.ts).toISOString().slice(0, 10), x.src, "—", x.title);
} else if (cmd === "users") {
  for (const u of db.prepare("SELECT email,created_at,plan_until,tier FROM users ORDER BY created_at DESC").all())
    console.log(`${u.email}\tс ${d(u.created_at)}\t${u.plan_until > Date.now() ? TIER_NAME[paidTier(u.tier)] + " до " + d(u.plan_until) : "бесплатно"}`);
} else if (cmd === "grant-pro" || cmd === "grant-ultima" || cmd === "grant-max") {
  const tier = paidTier(cmd.slice(6));
  const u = user(a); console.log(TIER_NAME[tier] + " до", d(extendPlan(u.id, Number(b) || 30, tier)));
  db.prepare("UPDATE pro_requests SET status='done' WHERE user_id=? AND status='new'").run(u.id);
} else if (cmd === "revoke-pro") {
  const u = user(a); db.prepare("UPDATE users SET plan_until=0, tier='pro' WHERE id=?").run(u.id); console.log("Платный тариф отключён, теперь бесплатно:", u.email);
} else if (cmd === "requests") {
  const rows = db.prepare("SELECT r.created_at, r.status, r.note, r.tier, u.email FROM pro_requests r JOIN users u ON u.id=r.user_id WHERE r.status!='replaced' ORDER BY r.created_at DESC LIMIT 100").all();
  if (!rows.length) console.log("Заявок нет");
  for (const r of rows) console.log(`${d(r.created_at)}\t${r.status === "new" ? "НОВАЯ" : "выдано"}\t${TIER_NAME[r.tier] || "Pro"}\t${r.email}${r.note ? "\t" + r.note : ""}${r.status === "new" ? `\t→ grant-${r.tier || "pro"} ${r.email} 30` : ""}`);
} else if (cmd === "verify") {
  const u = user(a); db.prepare("UPDATE users SET email_verified=1 WHERE id=?").run(u.id); console.log("Почта подтверждена:", u.email);
} else if (cmd === "add-user") {
  const { createUser, validEmail } = await import("./auth.js"); const e = normEmail(a);
  if (!validEmail(e) || !b || b.length < 8) { console.error("Нужны почта и пароль от 8 символов"); process.exit(1); }
  if (db.prepare("SELECT 1 FROM users WHERE email=?").get(e)) { console.error("Такой аккаунт уже есть — используйте verify или set-password"); process.exit(1); }
  createUser(e, b, null, true); console.log("Аккаунт создан, почта подтверждена:", e);
} else if (cmd === "block") {
  const u = user(a), reason = process.argv.slice(4).join(" ") || "Нарушение правил сервиса";
  db.prepare("UPDATE users SET blocked_at=?, blocked_reason=? WHERE id=?").run(Date.now(), reason, u.id);
  db.prepare("INSERT INTO admin_log(ts,admin,action,target,details) VALUES(?,?,?,?,?)").run(Date.now(), "консоль", "block", u.email, JSON.stringify({ reason }));
  console.log("Заблокирован:", u.email, "—", reason);
} else if (cmd === "unblock") {
  const u = user(a); db.prepare("UPDATE users SET blocked_at=0, blocked_reason='' WHERE id=?").run(u.id); db.prepare("DELETE FROM ip_blocks WHERE user_id=?").run(u.id);
  db.prepare("INSERT INTO admin_log(ts,admin,action,target,details) VALUES(?,?,?,?,?)").run(Date.now(), "консоль", "unblock", u.email, "");
  console.log("Разблокирован:", u.email);
} else if (cmd === "unblock-ip") {
  console.log(db.prepare("DELETE FROM ip_blocks WHERE ip=?").run(String(a || "").trim()).changes ? "Адрес разблокирован — заработает в течение минуты" : "Такой блокировки нет");
} else if (cmd === "set-password") {
  const u = user(a); if (!b || b.length < 8) { console.error("Пароль от 8 символов"); process.exit(1); }
  db.prepare("UPDATE users SET pass_hash=? WHERE id=?").run(hashPassword(b), u.id); dropAllSessions(u.id); console.log("Пароль изменён");
} else if (cmd === "stats") {
  const t = Date.now();
  const total = db.prepare("SELECT COUNT(*) n FROM users").get().n;
  const pro = db.prepare("SELECT COUNT(*) n FROM users WHERE plan_until>? AND tier NOT IN ('ultima','max')").get(t).n;
  const ultima = db.prepare("SELECT COUNT(*) n FROM users WHERE plan_until>? AND tier='ultima'").get(t).n;
  const max = db.prepare("SELECT COUNT(*) n FROM users WHERE plan_until>? AND tier='max'").get(t).n;
  const rev = db.prepare("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE status='succeeded' AND substr(datetime(created_at/1000,'unixepoch'),1,7)=?").get(month()).s;
  const use = db.prepare("SELECT kind,SUM(n) n FROM usage WHERE month=? GROUP BY kind").all(month());
  console.log({ пользователей: total, pro, ultima, максимум: max, выручка_за_месяц: rev, генерации: Object.fromEntries(use.map((r) => [r.kind, r.n])) });
} else if (cmd === "bank-stats") {
  // v154: размер банка в ДВУХ подписанных единицах: ЗАПИСЬ (строка каталога; блок ОГЭ №1–5 = 1) и ЗАДАНИЕ (что решает ученик; блок = 5). Определения — bank/units.js.
  const { bankUnits, unitsReport } = await import("./bank/units.js"); const U = bankUnits();
  if (process.argv.includes("--json")) console.log(JSON.stringify(U, null, 1)); else console.log("Банк заданий (каталог):\n" + unitsReport(U));
} else if (cmd === "gens") {
  const mon = a || month(), [y, mo] = mon.split("-").map(Number), from = Date.UTC(y, mo - 1, 1), to = Date.UTC(y, mo, 1);
  const rows = db.prepare(`SELECT u.email,
      SUM(CASE WHEN g.exam='ege' AND g.ts>=? AND g.ts<? THEN 1 ELSE 0 END) ege_m, SUM(CASE WHEN g.exam='ege' AND g.ts>=? AND g.ts<? THEN g.n ELSE 0 END) ege_mn,
      SUM(CASE WHEN g.exam='oge' AND g.ts>=? AND g.ts<? THEN 1 ELSE 0 END) oge_m, SUM(CASE WHEN g.exam='oge' AND g.ts>=? AND g.ts<? THEN g.n ELSE 0 END) oge_mn,
      SUM(CASE WHEN g.exam='ege' THEN 1 ELSE 0 END) ege_all, SUM(CASE WHEN g.exam='oge' THEN 1 ELSE 0 END) oge_all, MAX(g.ts) last
    FROM users u LEFT JOIN gen_log g ON g.user_id=u.id GROUP BY u.id ORDER BY (ege_m+oge_m) DESC, last DESC`).all(from, to, from, to, from, to, from, to);
  console.log(`Генерации за ${mon} (запросов / заданий), и всего запросов:`);
  console.log("почта\tЕГЭ месяц\tОГЭ месяц\tЕГЭ всего\tОГЭ всего\tпоследняя");
  for (const r of rows) console.log(`${r.email}\t${r.ege_m || 0} / ${r.ege_mn || 0}\t${r.oge_m || 0} / ${r.oge_mn || 0}\t${r.ege_all || 0}\t${r.oge_all || 0}\t${d(r.last)}`);
} else if (cmd === "ai-test") {
  // v68: проверка подключения нейросети. Пример: node src/cli.js ai-test   или   node src/cli.js ai-test deepseek-v4.1-flash
  const { config } = await import("./config.js"); const { askRaw, visionReady, yaModel } = await import("./ai.js");
  if (a) { if (config.aiProvider === "yandexgpt") config.yandex.modelComplex = a; else if (config.aiProvider === "openai") config.openai.modelComplex = a; else if (config.aiProvider === "gigachat") config.gigachat.modelComplex = a; }
  const m = { yandexgpt: config.yandex.modelComplex, openai: config.openai.modelComplex, gigachat: config.gigachat.modelComplex, anthropic: config.anthropic.modelComplex }[config.aiProvider] || "—";
  console.log("Провайдер:", config.aiProvider, "| модель:", config.aiProvider === "yandexgpt" ? yaModel(m) : m, "| фото задач:", visionReady() ? "подключено" : "не подключено");
  if (config.aiProvider === "mock") { console.log("Сейчас стоит AI_PROVIDER=mock — тестовые ответы. Впишите ключи в server/.env и перезапустите."); process.exit(1); }
  const t0 = Date.now();
  try {
    const out = await askRaw("Реши задачу и коротко объясни решение (2–3 предложения). Найдите корень уравнения log_2(x+3)=5. Последней строкой напиши «Ответ: …».", "complex");
    console.log(`Ответ получен за ${((Date.now() - t0) / 1000).toFixed(1)} с:\n` + String(out).trim().slice(0, 1200));
    console.log(/29/.test(String(out)) ? "\nГОТОВО: нейросеть подключена и решила верно (ответ 29)." : "\nНейросеть ответила, но ответ не 29 — проверьте модель.");
  } catch (e) { console.log("ОШИБКА:", e.message); if (e.detail) console.log("Подробно:", e.detail); process.exit(1); }
} else if (cmd === "ai-check") {
  // v69: прогон всех мест, где работает нейросеть; отчёт — в DATA_DIR/ai-check.txt
  const { runAiCheck } = await import("./aicheck/run.js");
  console.log("Проверяю нейросеть по всем функциям сайта, это займёт 2–5 минут…");
  const r = await runAiCheck();
  console.log(r.summary.map((x) => `${x.ok ? "OK      " : "ПРОБЛЕМА"} ${x.title}${x.note ? " — " + x.note : ""}`).join("\n"));
  console.log(`\nПолный отчёт: ${r.file}  (на сервере это /opt/tutor-app/data/ai-check.txt)`);
} else if (cmd === "mail-test") {
  // v78: проверка почты после смены ящика — письмо уходит тем же способом, что коды регистрации и восстановление пароля
  const to = String(process.argv[3] || "").trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) { console.log("Укажите почту: node src/cli.js mail-test you@mail.ru"); process.exit(1); }
  const { sendMail, mailEnabled } = await import("./mail.js"), { config } = await import("./config.js");
  console.log(`Способ отправки: ${config.mail.provider || "не задан (MAIL_PROVIDER)"} · отправитель: ${config.mail.from || "не задан (MAIL_FROM)"} · сервер: ${config.mail.smtp.host || "—"}:${config.mail.smtp.port}`);
  if (!mailEnabled()) { console.log("ОШИБКА: почта не настроена. В server/.env нужны MAIL_PROVIDER=smtp, MAIL_FROM, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS."); process.exit(1); }
  try { await sendMail(to, "Scorly: проверка почты", `Это тестовое письмо Scorly.\nЕсли вы его получили — коды регистрации и восстановление пароля тоже дойдут.\nСайт: ${config.publicUrl}`);
    console.log(`ГОТОВО: письмо отправлено на ${to}. Проверьте «Входящие» и «Спам».`); }
  catch (e) { console.log("ОШИБКА отправки: " + e.message + "\nЧастые причины: обычный пароль вместо пароля приложения, не включён доступ по IMAP в настройках ящика, неверный SMTP_HOST/SMTP_PORT."); process.exit(1); }
} else if (cmd === "ai-photos") {
  // v77: по картинке на каждый номер ЕГЭ и ОГЭ — нейросеть читает фото и определяет номер, как на сайте
  const { runPhotoCheck } = await import("./aicheck/photos.js");
  const ex = ["ege", "oge"].includes(process.argv[3]) ? process.argv[3] : "", n = +process.argv[4] || 0;
  console.log("Проверяю фото заданий по всем номерам, это займёт 3–8 минут…");
  const r = await runPhotoCheck(ex, n);
  console.log(`\nПолный отчёт: ${r.file}  (на сервере это /opt/tutor-app/data/ai-photos.txt)`);
} else if (cmd === "ai-final") {
  // v84: задания уроков 1–11 класс (второй решатель) и вторая часть ЕГЭ/ОГЭ с фото (сверка с банком)
  const { runFinalCheck } = await import("./aicheck/final.js");
  const part = ["grades", "part2"].includes(process.argv[3]) ? process.argv[3] : "";
  console.log("Финальная проверка нейросети, это займёт 10–20 минут…");
  const r = await runFinalCheck(part, () => {});
  console.log(r.res.map((x) => `${x.ok ? "OK      " : "ПРОБЛЕМА"} ${x.title}${x.note ? " — " + x.note : ""}`).join("\n"));
  console.log(`\nПолный отчёт: ${r.file}  (на сервере это /opt/tutor-app/data/ai-final.txt)`);
} else if (cmd === "ai-oge15") {
  // v88: банк ОГЭ 1–5 — нейросеть решает задания 2–5 каждого сюжета, ответы сверяются с банком
  const { runOge15Check } = await import("./aicheck/oge15.js");
  console.log("Проверка банка ОГЭ 1–5 нейросетью, это займёт 3–6 минут…");
  const r = await runOge15Check(() => {});
  console.log(`Нейросеть согласна с банком в ${r.right} из ${r.total} заданий.`);
  if (r.bad.length) console.log("Расхождения:\n" + r.bad.join("\n"));
  console.log(`\nПолный отчёт: ${r.file}  (на сервере это /opt/tutor-app/data/ai-oge15.txt)`);
} else if (cmd === "investor") {
  // v145: цифры для инвесторов — только чтение. Каждая метрика отдельно: нет таблицы/колонки → «—»
  const t = Date.now(), D = 864e5, q = (sql, ...a) => { try { const r = db.prepare(sql).get(...a); return r ? Object.values(r)[0] : 0; } catch { return "—"; } };
  const ago = (d) => t - d * D, ym = new Date(t + 3 * 3600e3).toISOString().slice(0, 7);
  const out = {
    "Пользователей всего": q("SELECT COUNT(*) FROM users"),
    "  из них учеников": q("SELECT COUNT(*) FROM users WHERE role='student'"),
    "  из них репетиторов": q("SELECT COUNT(*) FROM users WHERE role<>'student'"),
    "Новых за 7 дней": q("SELECT COUNT(*) FROM users WHERE created_at>?", ago(7)),
    "Новых за 30 дней": q("SELECT COUNT(*) FROM users WHERE created_at>?", ago(30)),
    "Активных за сутки (DAU)": q("SELECT COUNT(*) FROM users WHERE last_seen>?", ago(1)),
    "Активных за 7 дней (WAU)": q("SELECT COUNT(*) FROM users WHERE last_seen>?", ago(7)),
    "Активных за 30 дней (MAU)": q("SELECT COUNT(*) FROM users WHERE last_seen>?", ago(30)),
    "Платных тарифов сейчас": q("SELECT COUNT(*) FROM users WHERE plan_until>?", t),
    "Выручка за месяц, ₽": q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='succeeded' AND substr(datetime(created_at/1000,'unixepoch'),1,7)=?", ym),
    "Выручка всего, ₽": q("SELECT COALESCE(SUM(amount),0) FROM payments WHERE status='succeeded'"),
    "Связок репетитор–ученик": q("SELECT COUNT(*) FROM links WHERE status='active'"),
    "Домашних заданий всего": q("SELECT COUNT(*) FROM hw"),
    "Домашних за 30 дней": q("SELECT COUNT(*) FROM hw WHERE created_at>?", ago(30)),
    "Заданий в домашках": q("SELECT COUNT(*) FROM hw_items"),
    "Пробников начато": q("SELECT COUNT(*) FROM mocks"),
    "Онлайн-досок": q("SELECT COUNT(*) FROM boards"),
    "Сочинений отправлено": q("SELECT COUNT(*) FROM essays"),
    "Учеников, занимавшихся за 7 дней": q("SELECT COUNT(DISTINCT user_id) FROM study_days WHERE day>=?", new Date(ago(7) + 3 * 3600e3).toISOString().slice(0, 10)),
  };
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(36, " ") + v);
} else if (cmd === "usage-stats") {
  // v98: расход нейросети по тарифам за текущий месяц — чтобы через месяц поправить лимиты по фактам
  const { tierOf, isPro } = await import("./plans.js"); const { config } = await import("./config.js");
  const m = (a && /^\d{4}-\d{2}$/.test(a)) ? a : new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 7);
  const users = db.prepare("SELECT * FROM users").all(), by = {};
  const gen = new Map(db.prepare("SELECT user_id, SUM(n) s FROM gen_usage WHERE day LIKE ? GROUP BY user_id").all(m + "%").map((r) => [r.user_id, r.s]));
  const help = new Map(db.prepare("SELECT user_id, SUM(n) s FROM help_usage WHERE day LIKE ? GROUP BY user_id").all(m + "%").map((r) => [r.user_id, r.s]));
  for (const u of users) { const t = tierOf(u); const o = (by[t] = by[t] || { n: 0, g: [], h: [] }); o.n++; o.g.push(gen.get(u.id) || 0); o.h.push(help.get(u.id) || 0); }
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), mx = (a) => (a.length ? Math.max(...a) : 0);
  console.log(`Месяц ${m}. Цена: генерация ≈2,25 ₽, запрос помощника ≈0,3 ₽ (ориентировочные оценки по тарифу, см. docs/ai-providers.md)\n`);
  for (const t of ["free", "pro", "max", "ultima"]) { const o = by[t]; if (!o) continue;
    const cost = (avg(o.g) * 2.25 + avg(o.h) * 0.3);
    console.log(`${t.padEnd(7)} людей ${String(o.n).padStart(5)} | генерации: в среднем ${avg(o.g).toFixed(1)}, максимум ${mx(o.g)} из ${config.genPerMonth[t] || 0} | помощник: в среднем ${avg(o.h).toFixed(1)}, максимум ${mx(o.h)} из ${config.helpPerMonth[t] || 0} | ≈ ${cost.toFixed(0)} ₽ на человека`); }
  void isPro;
} else if (cmd === "ai-try") {
  // v98: любая задача через «Решение с ИИ» (сильная модель): что распознано и решение по шагам
  const text = process.argv.slice(3).join(" ").trim(); if (text.length < 5) { console.log('Пример: node src/cli.js ai-try "x - 5 = 10"'); process.exit(1); }
  const { runSolve } = await import("./solve.js"); const { USAGE } = await import("./ai.js"); const { config } = await import("./config.js");
  console.log(`Провайдер: ${config.aiProvider}, модель: ${config.yandex?.modelComplex || "-"}`);
  const t0 = Date.now(); const f = await runSolve({ action: "find", text, ai: true }); const v = f.value;
  console.log(`Распознано: ${v.label || "—"}${v.topic ? " · " + v.topic : ""}${v.bank ? ` · банк: ${v.bank.ty == null ? "такого типа нет" : "тип " + v.bank.no + ", заданий " + v.bank.count}` : ""}`);
  const L = { level: v.level, n: v.n, grade: v.grade }; const s = (await runSolve({ action: "solve", text, ...L })).value;
  console.log("\nИдея: " + (s.idea || "—")); s.steps.forEach((x, i) => console.log(`${i + 1}. ${x}`)); console.log(`Ответ: ${s.answer}\nПроверка: ${s.check || "—"}\nЧастая ошибка: ${s.mistake || "—"}`);
  console.log(`\nВремя: ${((Date.now() - t0) / 1000).toFixed(1)} с · токенов ${USAGE.in + USAGE.out} · примерно ${(((USAGE.in + USAGE.out) / 1000) * 0.8).toFixed(2)} ₽ по цене YandexGPT Pro (у gpt-oss-120b — в 2,7 раза дешевле)`);
} else if (cmd === "ai-bench") {
  // v98: сильная модель решает вслепую N случайных задач ФИПИ (часть 1, числовой ответ) — сверка с ответами ФИПИ
  const N = Math.max(5, Math.min(200, +a || 30)); const { runSolve } = await import("./solve.js"); const { USAGE } = await import("./ai.js"); const { sameAnswer } = await import("./hw.js");
  const fs = await import("node:fs"); const cat = JSON.parse(fs.readFileSync(new URL("./bank/catalog.json", import.meta.url), "utf8")).filter((x) => x.src === "fipi" && x.n >= 6 && x.n <= 19 && x.n !== 19 && /^-?\d+(,\d+)?$/.test(x.answer));
  const pick = []; while (pick.length < N && cat.length) pick.push(...cat.splice(Math.floor(Math.random() * cat.length), 1));
  let ok = 0; const bad = []; const t0 = Date.now();
  for (const [i, t] of pick.entries()) {
    try { const s = (await runSolve({ action: "solve", text: t.text.replace(/\$/g, ""), level: "oge", n: t.n, grade: 9 })).value; const bare = String(s.answer || "").replace(/^\$?\s*[a-zA-Z]\s*=\s*(-?[\d.,]+)\s*\$?$/, "$1").replace(/^\$\s*([^$]*)\s*\$$/, "$1").replace("{,}", ","); const good = sameAnswer(s.answer, t.answer) || sameAnswer(bare, t.answer); if (good) ok++; else bad.push(`${t.id}: ФИПИ ${t.answer}, нейросеть ${s.answer}`); process.stdout.write(good ? "✓" : "✗"); }
    catch (e) { bad.push(`${t.id}: ошибка ${e.message}`); process.stdout.write("!"); }
    if ((i + 1) % 10 === 0) process.stdout.write(` ${i + 1}\n`);
  }
  console.log(`\n\nВерно: ${ok} из ${pick.length} (${Math.round((ok / pick.length) * 100)}%) · ${((Date.now() - t0) / 60000).toFixed(1)} мин · токенов ${USAGE.in + USAGE.out}`);
  if (bad.length) console.log("Расхождения (смотрим, кто прав):\n" + bad.join("\n"));
} else if (cmd === "ai-help-try") {
  // v98: лёгкая модель «Помощника» на задаче банка: «Где ошибка?» + вопрос
  const { askModelJSON, USAGE } = await import("./ai.js"); const { config } = await import("./config.js"); const fs = await import("node:fs");
  const cat = JSON.parse(fs.readFileSync(new URL("./bank/catalog.json", import.meta.url), "utf8")); const t = cat.find((x) => x.id === (a || "O21-F1.0")) || cat.find((x) => x.id === "O21-F1.0");
  console.log(`Лёгкая модель: ${config.yandex?.modelLight}\nЗадача ${t.id}: ${t.text}\nВерный ответ: ${t.answer}\n`);
  const head = `Задача: """${t.text}"""\nПроверенное решение: """${t.solution}"""\nВерный ответ: """${t.answer}"""`;
  const r1 = await askModelJSON(`Ты репетитор по математике. Ученик получил неверный ответ. Объясни, как решать правильно, по шагам (до 8 коротких строк), и где в таких задачах чаще ошибаются. Формулы — в $...$. Верни ТОЛЬКО JSON {"reply": "..."}.\n${head}`, { tier: "light", reasoning: "low" });
  console.log("🧭 Где ошибка?\n" + (r1 && r1.reply) + "\n");
  const q = b || "а почему мы вычитаем именно так?";
  const r2 = await askModelJSON(`Ты репетитор по математике. Ответь на вопрос ученика по этой задаче коротко (до 6 предложений). Формулы — в $...$. Верни ТОЛЬКО JSON {"reply": "..."}.\nВопрос: """${q}"""\n${head}`, { tier: "light", reasoning: "low" });
  const LM = (await import("./config.js")).config.yandex.modelLight || "gpt-oss-20b"; console.log("Вопрос: " + q + "\n" + (r2 && r2.reply) + `\n\nТокенов ${USAGE.in + USAGE.out} · примерно ${(((USAGE.in + USAGE.out) / 1000) * (/120b/.test(LM) ? 0.3 : 0.1)).toFixed(2)} ₽ по цене ${LM}`);
} else if (cmd === "tpages") {
  for (const r of db.prepare("SELECT p.slug, p.published, p.views, p.updated_at, u.email FROM tutor_pages p JOIN users u ON u.id=p.user_id ORDER BY p.updated_at DESC").all())
    console.log(`${r.published ? "✅" : "· "} /t/${r.slug}  ${r.email}  просмотров ${r.views}  изменена ${d(r.updated_at)}`);
} else if (cmd === "tpage-import") {
  // v132: заполнить «Страницу репетитора» из файла: node src/cli.js tpage-import <почта> <файл.json> [фото.jpg]
  const [email, file, photo] = [a, b, process.argv[5]];
  if (!email || !file) { console.log("Как: node src/cli.js tpage-import <почта репетитора> <файл.json> [фото.jpg]"); process.exit(1); }
  const fs = await import("node:fs"), T = await import("./tutorpage.js");
  const u = db.prepare("SELECT * FROM users WHERE lower(email)=lower(?)").get(String(email).trim());
  if (!u) { console.log("Нет пользователя с почтой " + email); process.exit(1); }
  if (u.role === "student") { console.log("Это аккаунт ученика — страница бывает только у репетитора"); process.exit(1); }
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  const about = [j.quote ? "«" + j.quote + "»" : "", j.about || "", (j.approach || []).length ? "Мой подход:\n" + j.approach.slice(0, 3).map((x) => "— " + x).join("\n") : ""].filter(Boolean).join("\n\n").slice(0, T.LIMITS.about);
  const body = { slug: j.slug, first: j.firstName, last: j.lastName, firstOnly: !!j.firstOnly, headline: j.headline, about,
    subjects: j.subjectKeys || ["m_egep", "m_egeb", "m_oge"], grades: j.grades || [], main: j.main || "math", exp: j.experience,
    results: j.results || [], formats: j.prices || [], reviews: (j.reviews || []).map((r) => ({ who: r.author || r.who, text: r.text, date: r.date || "" })),
    tg: (j.contacts || {}).telegram || "", phone: (j.contacts || {}).phone || "", email: (j.contacts || {}).email || "", published: false };
  T.savePage(u, body);
  if (photo) { const buf = fs.readFileSync(photo); const type = /\.png$/i.test(photo) ? "image/png" : /\.webp$/i.test(photo) ? "image/webp" : "image/jpeg"; T.savePhoto(u, type, buf); }
  if (j.published !== false) T.savePage(u, { ...body, published: true });
  console.log(`Готово: ${(process.env.PUBLIC_URL || "https://myscorly.ru").replace(/\/$/, "")}/t/${body.slug}${j.published !== false ? " (опубликована)" : " (черновик)"}`);
} else if (cmd === "tpage-off") {
  const r = db.prepare("UPDATE tutor_pages SET published=0, updated_at=? WHERE slug=?").run(Date.now(), String(a || "").toLowerCase());
  console.log(r.changes ? `Страница /t/${a} снята с публикации` : "Нет такой страницы");
} else if (cmd === "survey-seed" || cmd === "surveys" || cmd === "survey-codes" || cmd === "survey-stats") {
  // v153: опросы. Коды в репозиторий не кладём — файлы с ними передаются аргументами (или лежат в deploy/surveys/codes-*.txt, они в .gitignore)
  const fs = await import("node:fs"), path = await import("node:path"), { fileURLToPath } = await import("node:url");
  const SV = await import("./survey.js"), cli = { email: "cli" };
  const site = (process.env.PUBLIC_URL || "https://myscorly.ru").replace(/\/$/, "");
  const sdir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../deploy/surveys");
  const arg = (n) => { const x = process.argv.slice(2).find((v) => v.startsWith("--" + n + "=")); return x ? x.slice(n.length + 3) : ""; };
  if (cmd === "survey-seed") {
    for (const [file, key, codesDefault] of [["tutors.json", "tutors-codes", "codes-tutors.txt"], ["students.json", "students-codes", "codes-students.txt"]]) {
      const def = JSON.parse(fs.readFileSync(path.join(sdir, file), "utf8"));
      let s = db.prepare("SELECT id FROM surveys WHERE title=? OR id=?").get(def.title, def.id), created = false;
      if (!s) { SV.createSurvey(cli, def, def.id); s = { id: def.id }; created = true; }
      console.log(`${created ? "Создан черновик" : "Уже есть"}: «${def.title}» (${s.id})`);
      const cf = arg(key) || (fs.existsSync(path.join(sdir, codesDefault)) ? path.join(sdir, codesDefault) : "");
      if (cf) { const r = SV.importCodes(cli, s.id, fs.readFileSync(cf, "utf8")); console.log(`  коды из ${cf}: добавлено ${r.added} (новых ${r.created}, уже были ${r.existed}), дублей ${r.skipped}, отклонено ${r.bad.length}`); for (const x of r.bad.slice(0, 10)) console.log("    ! " + x); for (const g of SV.surveyGroups(s.id)) console.log(`  группа кодов (раздел «Промокоды»): «${g.name}», кодов ${g.count}, активировано ${g.activated}`); }
      else console.log("  кодов нет: передайте --" + key + "=<файл>");
      console.log(`  ссылка: ${site}/survey.html?id=${s.id}  (короткая ${site}/s/${s.id}); откройте опрос в админке: ${site}/admin.html#surveys`);
    }
  } else if (cmd === "surveys") {
    const L = SV.listSurveys().surveys;
    if (!L.length) console.log("Опросов нет. Создайте черновики: node src/cli.js survey-seed");
    for (const s of L) console.log(`${s.id.padEnd(12)} ${s.status.padEnd(7)} ответов ${String(s.responses).padStart(4)}  кодов свободно ${s.promo.free}/${s.promo.total}  ${s.privacy}  «${s.title}»`);
  } else if (cmd === "survey-codes") {
    if (!a || !b) { console.log("Как: node src/cli.js survey-codes <id опроса> <файл с кодами>"); process.exit(1); }
    const r = SV.importCodes(cli, a, fs.readFileSync(b, "utf8"));
    console.log(`Добавлено ${r.added} (новых ${r.created}, уже были ${r.existed}), дублей ${r.skipped}, отклонено ${r.bad.length}`); for (const x of r.bad.slice(0, 20)) console.log("  ! " + x);
    for (const g of SV.surveyGroups(a)) console.log(`Группа кодов: «${g.name}», кодов ${g.count}, активировано ${g.activated}, можно выдать ${g.free}`);
  } else {
    if (!a) { console.log("Как: node src/cli.js survey-stats <id опроса>"); process.exit(1); }
    const st = SV.statsOf(a), s = db.prepare("SELECT title, status FROM surveys WHERE id=?").get(a);
    console.log(`«${s.title}» (${s.status}): ответов ${st.total}; репетиторы ${st.byRole.tutor}, ученики ${st.byRole.student}, гости ${st.byRole.guest}`);
    console.log(`Коды: всего ${st.promo.total}, свободно ${st.promo.free}, выдано ${st.promo.issued}, активировано ${st.promo.activated}`);
    for (const g of st.promo.groups) console.log(`  группа «${g.name}»: кодов ${g.count}, активировано ${g.activated}/${g.count}`);
    for (const q of st.questions) {
      const top = q.dist ? q.dist.filter((x) => x.n).sort((x, y) => y.n - x.n).slice(0, 3).map((x) => `${x.label}: ${x.n}`).join("; ") : q.rows ? q.rows.map((x) => x.avg).join(" / ") : q.texts ? `текстов ${q.texts.length}` : "";
      console.log(`  ${q.id} [${q.type}] ответили ${q.answered}${q.avg != null ? `, n ${q.n}, среднее ${q.avg}, медиана ${q.median}, p95 ${q.p95}, min ${q.min}, max ${q.max}` : ""}${top ? " — " + top : ""}`); // v154: n, p95, min/max
    }
  }
} else {
  console.log("Команды: survey-seed [--tutors-codes=файл --students-codes=файл] | surveys | survey-codes <id> <файл> | survey-stats <id> | tpages | tpage-off <адрес> | usage-stats [месяц] | ai-try \"задача\" | ai-bench [N] | ai-help-try [id] [вопрос] | ai-test [модель] | ai-check | ai-photos [ege|oge] [№] | ai-final [grades|part2] | ai-oge15 | mail-test <почта> | users | requests | add-user <email> <пароль> | verify <email> | block <email> [причина] | unblock <email> | unblock-ip <ip> | gens [ГГГГ-ММ] | grant-pro <email> <дней> | grant-ultima <email> <дней> | grant-max <email> <дней> | revoke-pro <email> | set-password <email> <пароль> | stats");
}
