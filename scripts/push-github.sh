#!/usr/bin/env bash
# Push perubahan repo FO Inspection ke GitHub (frontend + docs + apps-script).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
MSG="${1:-Update FO Inspection}"
if ! git rev-parse --git-dir >/dev/null 2>&1; then
  echo "Git belum di-init. Jalankan: git init && git remote add origin <url>"
  exit 1
fi
if ! git remote get-url origin >/dev/null 2>&1; then
  echo "Remote 'origin' belum diset."
  exit 1
fi
git add -A
if git diff --cached --quiet; then
  echo "Tidak ada perubahan untuk di-commit."
  exit 0
fi
git commit -m "$(cat <<EOF
$MSG

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
git push origin "$(git branch --show-current)"
echo "Selesai push ke origin."