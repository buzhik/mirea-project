#!/usr/bin/env bash
# v154: повтор проверки нейросети ОДНОЙ командой (нужна сеть и ключи в server/.env; тратит деньги — примерно 100–150 ₽).
#   bash server/src/aicheck/rerun.sh            — ai-check (40 проверок) + ai-photos (39 снимков)
#   bash server/src/aicheck/rerun.sh check      — только ai-check;   bash server/src/aicheck/rerun.sh photos — только фото
# Отчёты: server/data (или DATA_DIR) → ai-check.txt, ai-photos.txt, а копии — в docs/audit-154/ai-rerun/ с датой.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; SERVER="$(cd "$HERE/../.." && pwd)"; ROOT="$(cd "$SERVER/.." && pwd)"
OUTDIR="$ROOT/docs/audit-154/ai-rerun"; DAY="$(date +%F)"; mkdir -p "$OUTDIR"
export DATA_DIR="${DATA_DIR:-$SERVER/data}"
cd "$SERVER"
run() { node --env-file-if-exists=.env --disable-warning=ExperimentalWarning src/cli.js "$@"; }
what="${1:-all}"
if [[ "$what" == all || "$what" == check ]]; then run ai-check | tee "$OUTDIR/ai-check-$DAY.log" >/dev/null; cp "$DATA_DIR/ai-check.txt" "$OUTDIR/ai-check-$DAY.txt"; grep -c "^OK " "$OUTDIR/ai-check-$DAY.txt" | sed 's/^/ai-check: OK-строк в своде: /'; fi
if [[ "$what" == all || "$what" == photos ]]; then run ai-photos | tee "$OUTDIR/ai-photos-$DAY.log" >/dev/null; cp "$DATA_DIR/ai-photos.txt" "$OUTDIR/ai-photos-$DAY.txt"; grep "^ИТОГО" "$OUTDIR/ai-photos-$DAY.txt"; fi
echo "Готово. Отчёты: $OUTDIR"
