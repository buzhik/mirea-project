// Все настройки берутся из переменных окружения (см. .env.example).
const env = process.env;
const num = (v, d) => (v === undefined || v === "" ? d : Number(v));
const bool = (v, d = false) => (v === undefined || v === "" ? d : ["1", "true", "yes", "on"].includes(String(v).toLowerCase()));

// v113: название почтового сервиса для политики/согласия — определяем по реальным настройкам почты,
// чтобы документы всегда совпадали с тем, через кого на самом деле уходят письма (можно переопределить LEGAL_MAIL_SERVICE)
function mailServiceName() {
  const p = (env.MAIL_PROVIDER || "").toLowerCase(), h = (env.SMTP_HOST || "").toLowerCase();
  if (p === "unisender") return "Unisender Go (Россия)";
  if (/mail\.ru|vk\.(com|team)/.test(h)) return "Mail.ru, ООО «ВК» (Россия)";
  if (/yandex/.test(h)) return "Яндекс Почта, ООО «Яндекс» (Россия)";
  return "почтовый сервис, через который Оператор отправляет письма (Россия)";
}

export const config = {
  port: num(env.PORT, 8080),
  host: env.HOST || "0.0.0.0",
  publicUrl: (env.PUBLIC_URL || "http://localhost:8080").replace(/\/$/, ""),
  dataDir: env.DATA_DIR || "./data",
  // v146: год критериев ОГЭ по русскому (сочинение 13.1–13.3, пробный ОГЭ, проверка ИИ, справочник). 2026 — действующие;
  // 2027 — по проекту демоверсии ФИПИ (fipi.ru, «Проекты 2027», ru_9_2027.zip; разбор — mel.fm 26–27.08.2026): СК2 до 4 баллов,
  // сочинение до 8, всего 38. Переключить на 2027 — RUS_OGE_YEAR=2027 в server/.env, когда ФИПИ опубликует окончательные документы.
  rusOgeYear: String(env.RUS_OGE_YEAR || "").trim() === "2027" ? 2027 : 2026,
  // за обратным прокси (Caddy/Nginx) — доверять X-Forwarded-For / X-Forwarded-Proto
  trustProxy: bool(env.TRUST_PROXY, true),

  // ---- v116: видеозвонок на доске (WebRTC). STUN — узнать свой внешний адрес; TURN — ретранслятор, когда напрямую не соединиться.
  // TURN_URLS например "turn:myscorly.ru:3478?transport=udp,turn:myscorly.ru:3478?transport=tcp"; TURN_SECRET — тот же, что static-auth-secret у coturn.
  stunUrls: env.STUN_URLS ?? "stun:stun.l.google.com:19302,stun:stun.cloudflare.com:3478",
  turnUrls: env.TURN_URLS || "",
  turnSecret: env.TURN_SECRET || "",

  // ---- тарифы (v98): Pro 449 → Максимум 749 → Ультима 999 ₽/мес; год = 10 месяцев ----
  priceMonth: num(env.PRICE_MONTH, 449),
  priceYear: num(env.PRICE_YEAR, 4490),
  priceMaxMonth: num(env.PRICE_MAX_MONTH, 749),
  priceMaxYear: num(env.PRICE_MAX_YEAR, 7490),
  priceUltimaMonth: num(env.PRICE_ULTIMA_MONTH, 999),
  priceUltimaYear: num(env.PRICE_ULTIMA_YEAR, 9990),
  trialDays: num(env.TRIAL_DAYS, 7),
  // v98: Pro — без сильной нейросети (банк, доска, ДЗ, генератор из банка, помощник на лёгкой модели);
  // Максимум и Ультима — сильная нейросеть: решение своих задач и фото, аналоги, уроки. Её лимит — «генерации» в день и в месяц (genPerDay/genPerMonth):
  // решение или аналоги = 1, урок = 3; вопросы к готовому решению — лёгкая модель, из лимита помощника.
  // photos/search/solve/lessons ниже — месячные потолки по видам (страховка), основное ограничение — генерации.
  limits: {
    free: { students: 5, lessons: 0, tasks: 20, aux: 60, storageMb: 50, photos: 0, search: 0, solve: 0 },
    pro: { students: 1000, lessons: 0, tasks: num(env.PRO_TASKS, 500), aux: 1500, storageMb: 1000, photos: 0, search: 0, solve: 0 },
    max: { students: 1000, lessons: 50, tasks: num(env.MAX_TASKS, 3000), aux: 8000, storageMb: 5000, photos: 150, search: 300, solve: 100 },
    ultima: { students: 1000, lessons: 75, tasks: num(env.ULTIMA_TASKS, 5000), aux: 8000, storageMb: 10000, photos: 250, search: 450, solve: 150 },
  },
  genPerDay: { free: 0, pro: 0, max: num(env.GEN_MAX_DAY, 5), ultima: num(env.GEN_ULTIMA_DAY, 10) },
  genPerMonth: { free: 0, pro: 0, max: num(env.GEN_MAX_MONTH, 100), ultima: num(env.GEN_ULTIMA_MONTH, 150) },
  // «Помощник» (лёгкая модель): подсказки и разбор задач банка и ДЗ, вопросы к решению — запросов в день и в месяц
  helpPerDay: { free: num(env.HELP_FREE, 3), pro: num(env.HELP_PRO, 20), max: num(env.HELP_MAX, 30), ultima: num(env.HELP_ULTIMA, 40) },
  helpPerMonth: { free: num(env.HELP_FREE_MONTH, 30), pro: num(env.HELP_PRO_MONTH, 300), max: num(env.HELP_MAX_MONTH, 450), ultima: num(env.HELP_ULTIMA_MONTH, 500) },
  // защита от «потока» запросов к ИИ (на пользователя)
  // откуда брать задания генератора: bank — собственный банк шаблонов (без ИИ, бесплатно), ai — модель
  tasksSource: env.TASKS_SOURCE || "bank",
  // «Банк заданий» на бесплатном тарифе: сколько первых страниц (по 20 заданий) каждого списка доступно
  bankFreePages: Math.max(0, +(env.BANK_FREE_PAGES ?? 2)),
  newsRefreshMin: num(env.NEWS_REFRESH_MIN, 120), // лента новостей: как часто читать RSS (минуты), 0 — выключить
  // куда присылать уведомления о заявках на Pro и что показывать как контакт поддержки
  adminEmail: env.ADMIN_EMAIL || "",
  // подтверждать почту кодом при регистрации (работает, когда настроена почта)
  registerVerify: bool(env.REGISTER_VERIFY, true),
  supportContact: env.SUPPORT_CONTACT || "Telegram @nnyakimov",
  // v78: реквизиты для оферты и политики конфиденциальности (страницы /legal/*.html)
  legal: { name: env.LEGAL_NAME || "", inn: env.LEGAL_INN || "", status: env.LEGAL_STATUS || "плательщик налога на профессиональный доход (самозанятый)", date: env.LEGAL_DATE || "",
    email: env.SUPPORT_EMAIL || "", hosting: env.LEGAL_HOSTING || "", mailService: env.LEGAL_MAIL_SERVICE || mailServiceName(), payService: env.LEGAL_PAY_SERVICE || "Робокасса, ООО «Робокасса»" },
  // почта для восстановления пароля
  mail: {
    provider: env.MAIL_PROVIDER || "",
    from: env.MAIL_FROM || "",
    smtp: { host: env.SMTP_HOST || "", port: num(env.SMTP_PORT, 465), secure: bool(env.SMTP_SECURE, num(env.SMTP_PORT, 465) === 465), user: env.SMTP_USER || "", pass: env.SMTP_PASS || "" },
    unisender: { apiKey: env.UNISENDER_API_KEY || "", host: env.UNISENDER_HOST || "go1.unisender.ru" },
  },
  aiPerMinute: num(env.AI_PER_MINUTE, 20),
  aiConcurrent: num(env.AI_CONCURRENT, 2),

  // ---- ИИ ----
  // mock | anthropic | yandexgpt | gigachat | openai
  aiProvider: env.AI_PROVIDER || "mock",
  aiTimeoutMs: num(env.AI_TIMEOUT_MS, 180000),
  // v154: распознавание фото — у каждой попытки свой срок, чтобы зависшая модель не съедала время запасного пути (Vision OCR).
  // Было: один общий таймер 90 с на всё; по его истечении запасной путь не запускался (ЕГЭ №18 в прогоне 25.11.2026).
  visionModelMs: num(env.VISION_MODEL_MS, 50000),   // модель, которая сама видит фото
  visionOcrMs: num(env.VISION_OCR_MS, 30000),       // Yandex Vision OCR
  visionRestoreMs: num(env.VISION_RESTORE_MS, 60000), // модель восстанавливает формулы по тексту OCR
  visionTotalMs: num(env.VISION_TOTAL_MS, 150000),  // потолок на всё распознавание (≥ сумма попыток)
  // v154: урок делится на две части и просится параллельно (теория+примеры / задания+ДЗ); 0 — одним запросом, как раньше
  lessonSplit: env.LESSON_SPLIT !== "0",
  lessonPartMaxTokens: num(env.LESSON_PART_MAX_TOKENS, 10000), // лимит ответа одной части (с рассуждением); целый урок был 16 000
  // v154: тарифы моделей Yandex AI Studio. usd — за 1000 токенов, без НДС (aistudio.yandex.ru/docs/en/ai-studio/pricing, 25.11.2026).
  // Цены в рублях страница не показывает (TODO: взять рублёвые цены с русской страницы тарифов),
  // поэтому рубли — по курсу USD_RUB (если задан) или по общей оценке rubPer1kFlat (прежние 0,3 ₽/1000 токенов).
  aiPrice: {
    rubPer1kFlat: num(env.AI_RUB_PER_1K, 0.3),
    usdRub: num(env.USD_RUB, 0),
    usdPer1k: {
      "deepseek-v4.1-flash": { in: 0.002459016, out: 0.00409836 },
      "qwen3.6-35b-a3b": { in: 0.001639344, out: 0.002459016 },
      "aliceai-llm-flash": { in: 0.000819672, out: 0.001639344 },
      "aliceai-llm": { in: 0.00409836, out: 0.009836064 },
      "yandexgpt-5.1": { in: 0.006557376, out: 0.006557376 },
    },
  },
  // распознавание фото задач: по умолчанию тот же провайдер, что и AI_PROVIDER
  // (yandexgpt → Yandex Vision OCR + YandexGPT; gigachat → GigaChat-Max; anthropic, openai — модели с изображениями)
  visionProvider: env.VISION_PROVIDER || env.AI_PROVIDER || "mock",
  openaiVisionModel: env.OPENAI_VISION_MODEL || "",
  anthropic: {
    key: env.ANTHROPIC_API_KEY || "",
    modelComplex: env.ANTHROPIC_MODEL_COMPLEX || "claude-opus-5-5",
    modelDefault: env.ANTHROPIC_MODEL_DEFAULT || "claude-sonnet-5-5",
    baseUrl: env.ANTHROPIC_BASE_URL || "https://api.anthropic.com",
  },
  yandex: {
    apiKey: env.YANDEX_API_KEY || "",
    folderId: env.YANDEX_FOLDER_ID || "",
    modelComplex: env.YANDEX_MODEL_COMPLEX || "deepseek-v4.1-flash", // v152: gpt-oss снята Яндексом 30.10.2026
    modelDefault: env.YANDEX_MODEL_DEFAULT || "deepseek-v4.1-flash",
    modelLight: env.YANDEX_MODEL_LIGHT || "qwen3.6-35b-a3b", // v97: дешёвая модель для подсказок и объяснений к задачам банка
    reasoning: ["low", "medium", "high"].includes(env.YANDEX_REASONING_EFFORT) ? env.YANDEX_REASONING_EFFORT : "", // глубина рассуждений gpt-oss; пусто — задания medium, остальное low
    deepseekEffort: ["low", "medium", "high"].includes(env.YANDEX_DEEPSEEK_EFFORT) ? env.YANDEX_DEEPSEEK_EFFORT : "", // v154: reasoning_effort для DeepSeek; пусто — не слать (поддержка не подтверждена документацией)
    visionModel: env.YANDEX_VISION_MODEL || "", // v70: модель AI Studio, которая сама видит фото; пусто — qwen3.6-35b-a3b, «ocr» — только Vision OCR + текстовая модель
  },
  gigachat: {
    authKey: env.GIGACHAT_AUTH_KEY || "", // «Authorization key» из личного кабинета (base64 client_id:secret)
    scope: env.GIGACHAT_SCOPE || "GIGACHAT_API_PERS",
    modelComplex: env.GIGACHAT_MODEL_COMPLEX || "GigaChat-Max",
    modelDefault: env.GIGACHAT_MODEL_DEFAULT || "GigaChat-Pro",
  },
  openai: {
    baseUrl: (env.OPENAI_BASE_URL || "").replace(/\/$/, ""),
    key: env.OPENAI_API_KEY || "",
    project: env.OPENAI_PROJECT || "", // для Yandex AI Studio через OpenAI-совместимый API — ID каталога
    modelComplex: env.OPENAI_MODEL_COMPLEX || "",
    modelDefault: env.OPENAI_MODEL_DEFAULT || "",
  },

  // ---- оплата: Робокасса (основная, v96) ----
  robokassa: {
    login: env.ROBOKASSA_LOGIN || "",           // идентификатор магазина
    pass1: env.ROBOKASSA_PASS1 || "",           // пароль №1 — подпись ссылки на оплату
    pass2: env.ROBOKASSA_PASS2 || "",           // пароль №2 — проверка уведомления об оплате (Result URL)
    test: bool(env.ROBOKASSA_TEST, false),      // тестовый режим (с тестовыми паролями из кабинета)
    hash: (env.ROBOKASSA_HASH || "md5").toLowerCase(), // алгоритм подписи как в кабинете: md5, sha256, sha512…
    receipt: bool(env.ROBOKASSA_RECEIPT, false), // передавать позицию чека (54-ФЗ) в ссылке
    sno: env.ROBOKASSA_SNO || "",               // система налогообложения для чека (пусто — из кабинета)
    tax: env.ROBOKASSA_TAX || "none",           // НДС позиции: none — без НДС
  },
  // ---- оплата: ЮKassa (запасной вариант) ----
  yookassa: {
    shopId: env.YOOKASSA_SHOP_ID || "",
    secretKey: env.YOOKASSA_SECRET_KEY || "",
    receipt: bool(env.YOOKASSA_RECEIPT, true), // чек по 54-ФЗ через ЮKassa
    vatCode: num(env.YOOKASSA_VAT_CODE, 1), // 1 — без НДС
  },
  // Демо-оплата: кнопка «Оплатить» сразу включает Pro. ТОЛЬКО для разработки.
  demoBilling: bool(env.DEMO_BILLING, false),
};

export function assertProductionSafe() {
  const problems = [];
  let host = ""; try { host = new URL(config.publicUrl).hostname; } catch {}
  const local = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost") || host.endsWith(".test");
  if (config.demoBilling && !local) problems.push("DEMO_BILLING включён на настоящем адресе — он игнорируется, Pro без оплаты не выдаётся. Уберите DEMO_BILLING из .env");
  if (config.aiProvider === "mock" && config.publicUrl.startsWith("https://")) problems.push("AI_PROVIDER=mock на боевом адресе — задания будут тестовыми");
  return problems;
}
