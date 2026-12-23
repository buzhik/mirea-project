#!/usr/bin/env bash
# Scorly: выкладка нового релиза одной командой (v152).
#   bash release.sh /opt/tutor-app-v152.zip
# Что делает:
#   1) проверяет архив; 2) останавливает приложение; 3) делает ПОЛНУЮ копию /opt/tutor-app
#      (код + база + файлы + .env + ключи) в /opt/backups; 4) распаковывает новый релиз
#      (.env, data и ключи не затираются — их нет в архиве); 5) собирает и запускает;
#   6) проверяет: версия, приложение отвечает, сайт открывается снаружи, нейросеть отвечает;
#   7) оставляет 7 последних копий и чистит старые образы Docker.
# Если что-то пошло не так — откат: bash /opt/tutor-app/deploy/rollback.sh
set -euo pipefail
APP=/opt/tutor-app; BK=/opt/backups; ZIP="${1:-$(ls -t /opt/tutor-app-v*.zip 2>/dev/null | head -1)}"
say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
fail() { printf '\n\033[31mОШИБКА: %s\033[0m\n' "$*"; exit 1; }

[ -n "$ZIP" ] && [ -f "$ZIP" ] || fail "не найден архив релиза (ожидаю /opt/tutor-app-vXXX.zip)"
say "1/7 Проверяю архив $ZIP"
unzip -tq "$ZIP" >/dev/null || fail "архив повреждён — загрузите его заново"
NEW=$(unzip -p "$ZIP" tutor-app/public/sw.js | grep -o 'tutor-v[0-9.]*' | head -1)
OLD=$(grep -o 'tutor-v[0-9.]*' "$APP/public/sw.js" 2>/dev/null | head -1 || true); OLD=${OLD:-unknown}
echo "Сейчас на сайте: $OLD → ставим: $NEW"

say "2/7 Останавливаю приложение (сайт недоступен ~1–2 минуты)"
cd "$APP" && docker compose stop app

say "3/7 Полная резервная копия"
mkdir -p "$BK"; STAMP=$(date +%F-%H%M); FILE="$BK/scorly-$OLD-$STAMP.tgz"
FREE=$(df -Pk /opt | awk 'NR==2{print $4}'); NEED=$(du -sk "$APP" | awk '{print $1}')
if [ "$FREE" -lt "$NEED" ]; then docker compose up -d app; fail "мало места на диске для копии (нужно ~$((NEED/1024)) МБ) — сайт запущен обратно"; fi
tar czf "$FILE" -C /opt tutor-app || { docker compose up -d app; fail "копия не сделана — сайт запущен обратно на старой версии"; }
echo "Копия: $FILE ($(du -h "$FILE" | cut -f1))"

say "4/7 Распаковываю новый релиз"
cd /opt && unzip -oq "$ZIP"

say "5/7 Собираю и запускаю"
cd "$APP" && docker compose up -d --build

say "6/7 Проверяю"
GOT=$(grep -o 'tutor-v[0-9.]*' public/sw.js | head -1); echo "Версия на диске: $GOT"
ok=""; for i in $(seq 1 40); do
  if docker compose exec -T app node -e "fetch('http://localhost:8080/api/auth/config').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then ok=1; break; fi; sleep 2; done
[ -n "$ok" ] && echo "Приложение отвечает: да" || { echo "Приложение не отвечает. Последние строки лога:"; docker compose logs --tail 40 app; fail "запуск не удался — откат: bash $APP/deploy/rollback.sh"; }
DOM=$(grep -s '^DOMAIN=' .env | cut -d= -f2- | cut -d, -f1 | tr -d '" ' || true) # в DOMAIN может быть список через запятую
if [ -n "$DOM" ]; then echo "Сайт снаружи (https://$DOM/): $(curl -s -o /dev/null -m 20 -w '%{http_code}' "https://$DOM/" || echo нет ответа)"; fi
echo "Ошибки в логе после запуска:"; docker compose logs --since 3m app 2>&1 | grep -iE "error|ошибк" | tail -5 || echo "  нет"
echo "Нейросеть:"; docker compose exec -T app node src/cli.js ai-test || echo "  ИИ не ответил — сайт работает, но проверьте ключ/счёт Яндекса (строка «Подробно» выше)"

say "7/7 Уборка"
{ ls -1t "$BK"/scorly-*.tgz 2>/dev/null | tail -n +8 | xargs -r rm -f --; } || true
docker image prune -f >/dev/null 2>&1 || true
echo "Копий в $BK: $(ls -1 "$BK"/scorly-*.tgz | wc -l), свободно на диске: $(df -h /opt | awk 'NR==2{print $4}')"
printf '\n\033[32mГОТОВО: %s → %s\033[0m\n' "$OLD" "$GOT"
