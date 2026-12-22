#!/usr/bin/env bash
# Push otomatis saat file berubah (debounce). Linux: butuh inotifywait.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if ! command -v inotifywait >/dev/null 2>&1; then
  echo "Pasang inotify-tools dulu (contoh Fedora: sudo dnf install inotify-tools)"
  exit 1
fi
echo "Memantau perubahan di $ROOT (Ctrl+C untuk berhenti)..."
while true; do
  inotifywait -r -e modify,create,delete,move \
    --exclude '(\.git|node_modules|\.clasp)' \
    "$ROOT" >/dev/null 2>&1 || true
  sleep 30
  "$ROOT/scripts/push-github.sh" "Auto-sync $(date -Iseconds)" || true
done