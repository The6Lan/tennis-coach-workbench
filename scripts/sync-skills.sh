#!/bin/bash
# 从 GitHub 同步最新的两个教案 Skill 到 sidecars/skills/（教练版 / 学员版）
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/sidecars/skills"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
sync_one() {
  local repo="$1" dir="$2"
  echo "→ 克隆 $repo…"
  git clone --depth 1 "git@github.com:The6Lan/$repo.git" "$TMP/$dir" >/dev/null 2>&1
  rsync -a --delete --exclude='.git' --exclude='.gitignore' --exclude='.DS_Store' "$TMP/$dir/" "$DEST/$dir/"
  echo "  $dir @ $(git -C "$TMP/$dir" rev-parse --short HEAD) $(git -C "$TMP/$dir" log -1 --format=%ad --date=short)"
}
sync_one Tennis-coach-lesson-plan coach-lesson-plan
sync_one Tennis-student-lesson-plan student-lesson-plan
echo "✓ 已同步 sidecars/skills/（记得同步更新 manifest.json 里的 version/commit）"
