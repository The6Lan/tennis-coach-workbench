#!/bin/bash
# 把上游 The6Lan/Video-Studio 同步进 sidecars/video-studio/（等价 git subtree，本机 git 未安装 subtree）
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/sidecars/video-studio"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
echo "→ 克隆上游 The6Lan/Video-Studio…"
git clone --depth 1 git@github.com:The6Lan/Video-Studio.git "$TMP/vs" >/dev/null 2>&1
echo "  上游 commit: $(git -C "$TMP/vs" rev-parse --short HEAD) ($(git -C "$TMP/vs" log -1 --format=%ad --date=short))"
rsync -a --delete --exclude='.git' --exclude='.DS_Store' "$TMP/vs/" "$DEST/"
echo "✓ 已同步到 sidecars/video-studio/（本工作台只用 studio/server.py、studio/scripts、skill/；不要动 studio/index.html 用于独立 App）"
