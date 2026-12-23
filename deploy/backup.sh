#!/bin/sh
# Резервная копия базы и файлов. Добавьте в cron, например раз в сутки:
#   15 3 * * * /opt/tutor/deploy/backup.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p deploy/backups
STAMP=$(date +%Y%m%d-%H%M)
# Копия SQLite «на лету» без остановки приложения
docker compose exec -T app node -e "const {DatabaseSync}=require('node:sqlite');new DatabaseSync('/data/tutor.db').exec(\"VACUUM INTO '/data/backup.db'\")"
tar czf "deploy/backups/tutor-$STAMP.tgz" -C data backup.db files
rm -f data/backup.db
# Храним 14 последних копий
ls -1t deploy/backups/tutor-*.tgz | tail -n +15 | xargs -r rm -f
echo "Готово: deploy/backups/tutor-$STAMP.tgz"
