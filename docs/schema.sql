-- Схема БД Scorly (SQLite). Снимок реальной схемы чистой базы, без данных.
-- Генерируется: node --disable-warning=ExperimentalWarning server/scripts/dump_schema.mjs
-- Не править вручную: изменения схемы вносятся в код модулей и в server/src/migrations.js.

CREATE TABLE IF NOT EXISTS abuse_keys(
  key TEXT NOT NULL,
  kind TEXT NOT NULL,
  month TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  PRIMARY KEY(key, kind, month)
);

CREATE TABLE IF NOT EXISTS achieve(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY(user_id, badge)
);

CREATE TABLE IF NOT EXISTS activity(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  sec TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  last_at INTEGER NOT NULL,
  PRIMARY KEY(user_id, day, sec)
);

CREATE TABLE IF NOT EXISTS admin_log(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  admin TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  details TEXT
);

CREATE TABLE IF NOT EXISTS bank_done(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  exam TEXT NOT NULL,
  n INTEGER NOT NULL,
  ok INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0,
  fails INTEGER NOT NULL DEFAULT 0,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  ok_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, task_id)
);

CREATE TABLE IF NOT EXISTS board_calls(
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  link TEXT NOT NULL,
  started_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  ended_by TEXT
);

CREATE TABLE IF NOT EXISTS board_files(
  id TEXT PRIMARY KEY,
  sheet_id TEXT NOT NULL REFERENCES board_sheets(id) ON DELETE CASCADE,
  by_id TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS board_members(
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  added_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  PRIMARY KEY(board_id, user_id)
);

CREATE TABLE IF NOT EXISTS board_objs(
  sheet_id TEXT NOT NULL REFERENCES board_sheets(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  by_id TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  body BLOB,
  PRIMARY KEY(sheet_id, id)
);

CREATE TABLE IF NOT EXISTS board_sheets(
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  seq INTEGER NOT NULL DEFAULT 0,
  bg TEXT NOT NULL DEFAULT 'grid'
);

CREATE TABLE IF NOT EXISTS boards(
  id TEXT PRIMARY KEY,
  pair TEXT NOT NULL UNIQUE,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'pair',
  title TEXT NOT NULL DEFAULT '',
  subj TEXT NOT NULL DEFAULT 'math'
);

CREATE TABLE IF NOT EXISTS card_srs(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  deck TEXT NOT NULL,
  k INTEGER NOT NULL,
  box INTEGER NOT NULL DEFAULT 0,
  state INTEGER NOT NULL DEFAULT 0,
  s REAL NOT NULL DEFAULT 0,
  d REAL NOT NULL DEFAULT 0,
  due INTEGER NOT NULL DEFAULT 0,
  last INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, deck, k)
);

CREATE TABLE IF NOT EXISTS card_srs_meta(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, imported_at INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS chat_msgs(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pair TEXT NOT NULL,
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  body BLOB NOT NULL,
  read_at INTEGER NOT NULL DEFAULT 0,
  hw_id TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS code_lookups(user_id TEXT NOT NULL, at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS essay_ai_log(
  id INTEGER PRIMARY KEY AUTOINCREMENT, essay_id TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, ms INTEGER NOT NULL,
  model TEXT NOT NULL DEFAULT '', tokens_in INTEGER NOT NULL DEFAULT 0, tokens_out INTEGER NOT NULL DEFAULT 0, ok INTEGER NOT NULL DEFAULT 1, err TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS essays(
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  words INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new',
  scores TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  total INTEGER,
  joint INTEGER,
  off_text INTEGER NOT NULL DEFAULT 0,
  ai TEXT NOT NULL DEFAULT '',
  ai_by TEXT NOT NULL DEFAULT '',
  ai_n INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  checked_at INTEGER NOT NULL DEFAULT 0,
  seen_tutor INTEGER NOT NULL DEFAULT 0,
  seen_student INTEGER NOT NULL DEFAULT 1,
  yr INTEGER NOT NULL DEFAULT 0,
  izl_words INTEGER
);

CREATE TABLE IF NOT EXISTS ext_sources(id TEXT PRIMARY KEY, checked_at INTEGER NOT NULL DEFAULT 0, ok_at INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT '');

CREATE TABLE IF NOT EXISTS ext_variants(
  source TEXT NOT NULL,
  n INTEGER NOT NULL,
  title TEXT NOT NULL,
  pdf TEXT NOT NULL,
  video TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  found_at INTEGER NOT NULL,
  PRIMARY KEY(source, n)
);

CREATE TABLE IF NOT EXISTS favs(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', ref TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, PRIMARY KEY(user_id, key));

CREATE TABLE IF NOT EXISTS feedback(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'bug',
  text TEXT NOT NULL,
  page TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  answer TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS files(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS friends(
  id TEXT PRIMARY KEY,
  pair TEXT NOT NULL UNIQUE,
  a_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  accepted_at INTEGER
);

CREATE TABLE IF NOT EXISTS gen_log(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL,
  exam TEXT NOT NULL,
  mode TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS gen_usage(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day));

CREATE TABLE IF NOT EXISTS help_sessions(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, task TEXT NOT NULL, day TEXT NOT NULL, msgs TEXT NOT NULL DEFAULT '', calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, task, day));

CREATE TABLE IF NOT EXISTS help_usage(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day));

CREATE TABLE IF NOT EXISTS hw(
  id TEXT PRIMARY KEY,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  exam TEXT NOT NULL DEFAULT 'ege',
  due TEXT NOT NULL DEFAULT '',
  answers TEXT NOT NULL DEFAULT 'after',
  created_at INTEGER NOT NULL,
  closed_at INTEGER NOT NULL DEFAULT 0,
  seen_student INTEGER NOT NULL DEFAULT 0,
  seen_tutor INTEGER NOT NULL DEFAULT 0,
  started_at INTEGER NOT NULL DEFAULT 0,
  finished_at INTEGER NOT NULL DEFAULT 0,
  spent INTEGER NOT NULL DEFAULT 0,
  due_reminded INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS hw_comments(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hw_id TEXT NOT NULL REFERENCES hw(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL DEFAULT '',
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  role TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hw_items(
  id TEXT PRIMARY KEY,
  hw_id TEXT NOT NULL REFERENCES hw(id) ON DELETE CASCADE,
  pos INTEGER NOT NULL,
  exam TEXT NOT NULL,
  n INTEGER NOT NULL,
  task_id TEXT NOT NULL DEFAULT '',
  grp TEXT NOT NULL DEFAULT '',
  ctx TEXT NOT NULL DEFAULT '',
  cfig TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  solution TEXT NOT NULL DEFAULT '',
  fig TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER NOT NULL DEFAULT 0,
  hard INTEGER NOT NULL DEFAULT 0,
  result TEXT NOT NULL DEFAULT '',
  student_answer TEXT NOT NULL DEFAULT '',
  auto TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS invites(
  tutor_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  joins INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS invites_subj(
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subj TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  joins INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(tutor_id, subj)
);

CREATE TABLE IF NOT EXISTS ip_blocks(
  ip TEXT PRIMARY KEY,
  reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  user_id TEXT,
  admin TEXT
);

CREATE TABLE IF NOT EXISTS kv(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  k TEXT NOT NULL,
  v TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(user_id, k)
);

CREATE TABLE IF NOT EXISTS links(
  id TEXT PRIMARY KEY,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  from_role TEXT NOT NULL DEFAULT 'tutor',
  created_at INTEGER NOT NULL,
  accepted_at INTEGER,
  journal_sid TEXT NOT NULL DEFAULT '', subjs TEXT NOT NULL DEFAULT '',
  UNIQUE(tutor_id, student_id)
);

CREATE TABLE IF NOT EXISTS migrations(id TEXT PRIMARY KEY, at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS mocks(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam TEXT NOT NULL DEFAULT 'ege',
  kim TEXT NOT NULL,
  tasks TEXT NOT NULL,
  b1 TEXT NOT NULL DEFAULT '{}',
  repl TEXT NOT NULL DEFAULT '[]',
  b2 TEXT NOT NULL DEFAULT '["",""]',
  self TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  started_at INTEGER NOT NULL DEFAULT 0,
  finished_at INTEGER NOT NULL DEFAULT 0,
  p1 INTEGER NOT NULL DEFAULT 0,
  res TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS news(
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  link TEXT NOT NULL,
  src TEXT NOT NULL,
  ts INTEGER NOT NULL,
  tags TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  added INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS oral(
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  yr INTEGER NOT NULL,
  variant TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  parts TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft',
  self TEXT NOT NULL DEFAULT '',
  scores TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  total INTEGER,
  created_at INTEGER NOT NULL,
  sent_at INTEGER NOT NULL DEFAULT 0,
  checked_at INTEGER NOT NULL DEFAULT 0,
  seen_tutor INTEGER NOT NULL DEFAULT 0,
  seen_student INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS parent_reports(
  id TEXT PRIMARY KEY,
  tutor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skey TEXT NOT NULL,
  journal_sid TEXT NOT NULL DEFAULT '',
  student_id TEXT NOT NULL DEFAULT '',
  token_hash TEXT UNIQUE,
  sections TEXT NOT NULL DEFAULT '{}',
  comment TEXT NOT NULL DEFAULT '',
  exam TEXT NOT NULL DEFAULT '',
  days INTEGER NOT NULL DEFAULT 90,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL DEFAULT 0,
  revoked_at INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  last_view INTEGER NOT NULL DEFAULT 0,
  UNIQUE(tutor_id, skey)
);

CREATE TABLE IF NOT EXISTS payments(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id TEXT UNIQUE,
  plan TEXT NOT NULL,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  applied_at INTEGER,
  promo TEXT NOT NULL DEFAULT '',
  full_amount INTEGER NOT NULL DEFAULT 0,
  inv INTEGER
);

CREATE TABLE IF NOT EXISTS pro_requests(
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  tier TEXT NOT NULL DEFAULT 'pro',
  decided_at INTEGER,
  answer TEXT
);

CREATE TABLE IF NOT EXISTS promo_groups(
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  survey_id TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  created_by TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS promo_uses(
  code TEXT NOT NULL REFERENCES promos(code) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  payment_id TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(code, user_id)
);

CREATE TABLE IF NOT EXISTS promos(
  code TEXT PRIMARY KEY,
  kind TEXT NOT NULL,              -- days | discount
  tier TEXT NOT NULL DEFAULT '',   -- pro | ultima | max (для days)
  days INTEGER NOT NULL DEFAULT 0,
  percent INTEGER NOT NULL DEFAULT 0,
  plans TEXT NOT NULL DEFAULT '',  -- для discount: month,year,umonth,uyear; пусто — все
  max_uses INTEGER NOT NULL DEFAULT 1,
  used INTEGER NOT NULL DEFAULT 0,
  until INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  batch TEXT NOT NULL DEFAULT '',
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  created_by TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS push_subs(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS resets(
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS review(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subj TEXT NOT NULL,
  exam TEXT NOT NULL,
  task_id TEXT NOT NULL,
  n INTEGER NOT NULL,
  src TEXT NOT NULL DEFAULT 'hw',
  state INTEGER NOT NULL DEFAULT 0,
  s REAL NOT NULL DEFAULT 0,
  d REAL NOT NULL DEFAULT 0,
  due INTEGER NOT NULL,
  last INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  added_at INTEGER NOT NULL,
  UNIQUE(user_id, task_id, n)
);

CREATE TABLE IF NOT EXISTS schema_migrations(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, applied_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS signups(
  email TEXT PRIMARY KEY,
  pass_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER NOT NULL,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'tutor'
);

CREATE TABLE IF NOT EXISTS study(
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  exam TEXT NOT NULL DEFAULT 'ege',
  exam_date TEXT NOT NULL DEFAULT '',
  goal INTEGER NOT NULL DEFAULT 0,
  daily INTEGER NOT NULL DEFAULT 10,
  notify TEXT NOT NULL DEFAULT '{}',
  unsub TEXT NOT NULL DEFAULT '',
  remind_at INTEGER NOT NULL DEFAULT 0,
  remind_n INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS study_days(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, sec INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day));

CREATE TABLE IF NOT EXISTS survey_codes(
  survey_id TEXT NOT NULL, code TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'free',           -- free | issued | bad; дата выдачи и «кому» не хранятся
  PRIMARY KEY(survey_id, code)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS survey_marks(
  survey_id TEXT NOT NULL, kind TEXT NOT NULL,  -- u аккаунт | d устройство | i IP
  mark TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(survey_id, kind, mark)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS survey_responses(
  id TEXT PRIMARY KEY,
  survey_id TEXT NOT NULL,
  day TEXT NOT NULL,                           -- ГГГГ-ММ-ДД по Москве, без времени
  role TEXT NOT NULL DEFAULT '',               -- tutor | student | guest | ''
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,  -- только режим account (NULL в anon); аккаунт удалён — ответы удалены
  consent_at TEXT NOT NULL DEFAULT '',
  answers TEXT NOT NULL
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS surveys(
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '', intro TEXT NOT NULL DEFAULT '',
  audience TEXT NOT NULL DEFAULT 'all',        -- tutor | student | all
  privacy TEXT NOT NULL DEFAULT 'anon',        -- anon | account
  store_role INTEGER NOT NULL DEFAULT 1,
  consent_text TEXT NOT NULL DEFAULT '', privacy_note TEXT NOT NULL DEFAULT '',
  retention_days INTEGER NOT NULL DEFAULT 90,
  answers_retention_days INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',        -- draft | open | closed
  closes_at INTEGER NOT NULL DEFAULT 0,
  max_responses INTEGER NOT NULL DEFAULT 0,
  banner_on INTEGER NOT NULL DEFAULT 0, banner_text TEXT NOT NULL DEFAULT '', banner_text_nopromo TEXT NOT NULL DEFAULT '',
  promo_enabled INTEGER NOT NULL DEFAULT 0, promo_tier TEXT NOT NULL DEFAULT 'pro', promo_days INTEGER NOT NULL DEFAULT 5,
  promo_per_ip INTEGER NOT NULL DEFAULT 1,
  thanks_text TEXT NOT NULL DEFAULT '',
  questions TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, opened_at INTEGER NOT NULL DEFAULT 0, closed_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tutor_pages(
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  data TEXT NOT NULL DEFAULT '{}',
  photo TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS usage(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  kind TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, month, kind)
);

CREATE TABLE IF NOT EXISTS user_ips(
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip TEXT NOT NULL,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(user_id, ip)
);

CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  plan_until INTEGER NOT NULL DEFAULT 0,
  trial_used INTEGER NOT NULL DEFAULT 0,
  consent_at INTEGER,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  tier TEXT NOT NULL DEFAULT 'pro',
  blocked_at INTEGER NOT NULL DEFAULT 0,
  blocked_reason TEXT NOT NULL DEFAULT '',
  last_seen INTEGER NOT NULL DEFAULT 0,
  email_verified INTEGER NOT NULL DEFAULT 0,
  role TEXT NOT NULL DEFAULT 'tutor',
  email_key TEXT,
  totp_secret TEXT,
  totp_pending TEXT,
  totp_on INTEGER NOT NULL DEFAULT 0,
  totp_backup TEXT NOT NULL DEFAULT '[]',
  totp_last INTEGER NOT NULL DEFAULT 0,
  code TEXT
);

CREATE INDEX IF NOT EXISTS activity_day ON activity(day);

CREATE INDEX IF NOT EXISTS bank_done_num ON bank_done(user_id, exam, n);

CREATE INDEX IF NOT EXISTS bank_done_ok ON bank_done(user_id, ok_at);

CREATE INDEX IF NOT EXISTS board_calls_b ON board_calls(board_id);

CREATE INDEX IF NOT EXISTS board_calls_u ON board_calls(started_by);

CREATE INDEX IF NOT EXISTS board_files_s ON board_files(sheet_id);

CREATE INDEX IF NOT EXISTS board_members_u ON board_members(user_id);

CREATE INDEX IF NOT EXISTS board_objs_seq ON board_objs(sheet_id, seq);

CREATE INDEX IF NOT EXISTS board_sheets_b ON board_sheets(board_id, created_at);

CREATE INDEX IF NOT EXISTS boards_student ON boards(student_id);

CREATE INDEX IF NOT EXISTS boards_tutor ON boards(tutor_id, kind);

CREATE INDEX IF NOT EXISTS chat_from ON chat_msgs(from_id, created_at);

CREATE INDEX IF NOT EXISTS chat_pair ON chat_msgs(pair, id);

CREATE INDEX IF NOT EXISTS chat_to ON chat_msgs(to_id, read_at);

CREATE INDEX IF NOT EXISTS code_lookups_u ON code_lookups(user_id, at);

CREATE INDEX IF NOT EXISTS essay_ai_log_at ON essay_ai_log(at);

CREATE INDEX IF NOT EXISTS essays_student ON essays(student_id, created_at);

CREATE INDEX IF NOT EXISTS essays_tutor ON essays(tutor_id, created_at);

CREATE INDEX IF NOT EXISTS feedback_user ON feedback(user_id, created_at);

CREATE INDEX IF NOT EXISTS files_user ON files(user_id);

CREATE INDEX IF NOT EXISTS friends_a ON friends(a_id);

CREATE INDEX IF NOT EXISTS friends_b ON friends(b_id);

CREATE INDEX IF NOT EXISTS gen_log_user ON gen_log(user_id, ts);

CREATE INDEX IF NOT EXISTS hw_student ON hw(student_id, created_at);

CREATE INDEX IF NOT EXISTS hw_tutor ON hw(tutor_id, student_id, created_at);

CREATE INDEX IF NOT EXISTS hw_tutor_time ON hw(tutor_id, created_at);

CREATE INDEX IF NOT EXISTS hw_comments_hw ON hw_comments(hw_id, created_at);

CREATE INDEX IF NOT EXISTS hw_comments_user ON hw_comments(user_id, created_at);

CREATE INDEX IF NOT EXISTS hw_items_exam ON hw_items(hw_id, exam, n);

CREATE INDEX IF NOT EXISTS hw_items_hw ON hw_items(hw_id, pos);

CREATE INDEX IF NOT EXISTS links_student ON links(student_id);

CREATE INDEX IF NOT EXISTS mocks_user ON mocks(user_id, created_at);

CREATE INDEX IF NOT EXISTS news_ts ON news(ts);

CREATE INDEX IF NOT EXISTS oral_student ON oral(student_id, created_at);

CREATE INDEX IF NOT EXISTS oral_tutor ON oral(tutor_id, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS payments_inv ON payments(inv) WHERE inv IS NOT NULL;

CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id, created_at);

CREATE INDEX IF NOT EXISTS pro_requests_user ON pro_requests(user_id);

CREATE INDEX IF NOT EXISTS push_subs_user ON push_subs(user_id, created_at);

CREATE INDEX IF NOT EXISTS resets_user ON resets(user_id);

CREATE INDEX IF NOT EXISTS review_due ON review(user_id, subj, due);

CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE INDEX IF NOT EXISTS study_days_day ON study_days(day, n);

CREATE INDEX IF NOT EXISTS survey_codes_code ON survey_codes(code);

CREATE INDEX IF NOT EXISTS survey_responses_s ON survey_responses(survey_id, day);

CREATE INDEX IF NOT EXISTS tutor_pages_pub ON tutor_pages(published, updated_at);

CREATE INDEX IF NOT EXISTS user_ips_ip ON user_ips(ip);

CREATE UNIQUE INDEX IF NOT EXISTS users_code ON users(code);

CREATE INDEX IF NOT EXISTS users_email_key ON users(email_key);
