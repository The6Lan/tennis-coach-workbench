# sidecars · 外部能力来源

## sidecars/video-studio/  ←  The6Lan/Video-Studio

- 上游仓库：https://github.com/The6Lan/Video-Studio
- 同步基线 commit：`f88cd56`（2026-12-16）
- 同步方式：完整复制（不含 .git）。本机 macOS 自带 git 未安装 `git subtree`，所以用「整份纳入 + 记录上游 commit + 同步脚本」等价实现 B1。
- 同步命令：`./scripts/sync-video-studio.sh`（会重新克隆上游并按 `git diff` 前先备份提示覆盖本目录）
- 使用范围：只取 `studio/server.py`、`studio/scripts/`（vd.py / article.py / comments.py / crop_images.py / check_doc.py / ocr.swift / layout.swift）与 `skill/`；网球工作台的新页面**不使用** `studio/index.html` 与 `studio/assets`（那是独立 App 的旧界面）；`app/`（Swift 壳）保留给独立 App 重打包用。

## sidecars/knowledge/sync_index.py  ←  tennis-knowledge-capture

- 来源：`~/Projects/tennis-knowledge-capture/scripts/sync_index.py`
- 作用：视频归档写出的知识卡 → 校验 frontmatter 并同步到 `教学分析与改进/教练知识库/00-知识库索引.md`
