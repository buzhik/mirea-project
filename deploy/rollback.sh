#!/usr/bin/env bash
# Scorly: откат на последнюю резервную копию (или на указанную).
#   bash /opt/tutor-app/deploy/rollback.sh                       — последняя копия из /opt/backups
#   bash /opt/tutor-app/deploy/rollback.sh /opt/backups/scorly-tutor-v151-2026-11-24-1830.tgz
# ВНИМАНИЕ: возвращается и база — всё, что ученики сделали после копии, пропадёт.
# Текущая папка не удаляется, а переименовывается в /opt/tutor-app-failed-<дата>.
set -euo pipefail
APP=/opt/tutor-app; BK=/opt/backups; FILE="${1:-$(ls -t "$BK"/scorly-*.tgz 2>/dev/null | head -1)}"
[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "Нет резервных копий в $BK"; exit 1; }
echo "Откатываю на: $FILE"
tar tzf "$FILE" >/dev/null || { echo "Копия повреждена"; exit 1; }
cd "$APP" && docker compose stop app || true
STAMP=$(date +%F-%H%M); cd /opt && mv "$APP" "/opt/tutor-app-failed-$STAMP"
tar xzf "$FILE" -C /opt
cd "$APP" && docker compose up -d --build
echo "Версия: $(grep -o 'tutor-v[0-9.]*' public/sw.js | head -1)"
echo "ГОТОВО. Неудачная версия сохранена в /opt/tutor-app-failed-$STAMP (удалите её, когда убедитесь, что всё в порядке)."
