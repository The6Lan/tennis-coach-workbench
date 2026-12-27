#!/bin/bash
# 把当前代码打包成可双击的 macOS App（网球教练工作台.app）
# 用法：./scripts/build-mac-app.sh [目标目录，默认 release/]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET_DIR="${1:-$ROOT/release}"
APP_NAME="网球教练工作台"
APP="$TARGET_DIR/$APP_NAME.app"
PLIST="$APP/Contents/Info.plist"
VERSION="$(node -p "require('$ROOT/package.json').version")"

echo "→ 构建前端（vite build）…"
(cd "$ROOT" && npm run build >/dev/null)

if [ ! -d "$ROOT/node_modules/electron/dist/Electron.app" ]; then
  echo "找不到 Electron.app：先在目录里 npm install"; exit 1
fi
if [ ! -f "$ROOT/assets/icon.icns" ]; then
  echo "缺少 assets/icon.icns（可用 scripts/make_icon.swift 重新生成）"; exit 1
fi
if [ ! -d "$ROOT/dist" ]; then echo "缺少 dist/"; exit 1; fi

echo "→ 组装 $APP …"
mkdir -p "$TARGET_DIR"
rm -rf "$APP"
cp -R "$ROOT/node_modules/electron/dist/Electron.app" "$APP"
rm -f "$APP/Contents/Resources/default_app.asar"
mv "$APP/Contents/MacOS/Electron" "$APP/Contents/MacOS/$APP_NAME"

plutil -replace CFBundleExecutable -string "$APP_NAME" "$PLIST"
plutil -replace CFBundleName -string "$APP_NAME" "$PLIST"
plutil -replace CFBundleDisplayName -string "$APP_NAME" "$PLIST"
plutil -replace CFBundleIdentifier -string "com.the6lan.tennis-coach-workbench" "$PLIST"
plutil -replace CFBundleShortVersionString -string "$VERSION" "$PLIST"
plutil -replace CFBundleVersion -string "$VERSION" "$PLIST"
plutil -replace CFBundleIconFile -string "icon.icns" "$PLIST"
cp "$ROOT/assets/icon.icns" "$APP/Contents/Resources/icon.icns"

# 应用代码：只带运行必需（package.json / electron 主进程 / dist 前端 / sidecars 侧车与技能包）
APP_RES="$APP/Contents/Resources/app"
mkdir -p "$APP_RES"
cp "$ROOT/package.json" "$APP_RES/package.json"
rsync -a --exclude='.DS_Store' "$ROOT/electron/" "$APP_RES/electron/"
rsync -a --exclude='.DS_Store' "$ROOT/dist/" "$APP_RES/dist/"
rsync -a --exclude='.DS_Store' "$ROOT/sidecars/" "$APP_RES/sidecars/"
cp "$ROOT/LICENSE" "$APP_RES/LICENSE"

# 改过 Info.plist / 二进制名后旧签名失效：重新做 ad-hoc 签名
if command -v codesign >/dev/null 2>&1; then
  codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || echo "⚠️ codesign 失败（可能影响首次打开，可在弹窗右键→打开）"
fi
echo "✓ 已生成：${APP} （版本 v${VERSION}）"
