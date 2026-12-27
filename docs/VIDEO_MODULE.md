# 视频转化模块（v1.5）

把「懒大王视频工作台」的能力搬进网球工作台：**贴链接 → 本地转写/DeepSeek 写稿 → 审核改稿 → 确认归档进 Obsidian（文稿 + 知识卡候选）**。
独立 App「懒大王视频工作台.app」继续保留（后端同一套源码）。

## 1. 目录与来源

| 位置 | 说明 |
|---|---|
| `sidecars/video-studio/` | 上游 `The6Lan/Video-Studio` 的完整副本（UI 不用它的 `studio/index.html`；用它的 `studio/server.py` + `studio/scripts/*`）；同步方式见 `sidecars/UPSTREAM.md` + `scripts/sync-video-studio.sh` |
| `sidecars/knowledge/sync_index.py` | 来自 `tennis-knowledge-capture`：校验知识卡 frontmatter 并把卡片行写进 `00-知识库索引.md` |
| `electron/video.cjs` | 主进程模块：sidecar 管理 + 任务 API 代理 + 草稿 + LLM 抽卡/改稿 + 归档写库 |
| `electron/llm.cjs` | OpenAI 兼容 Chat 客户端（DeepSeek）。Key 读取顺序：`DEEPSEEK_API_KEY` → `~/.openclaw/openclaw.json` 的 `custom-api-deepseek-com`（K1，与独立 App 共用；M3 再切设置页/Keychain） |
| `src/components/VideoStudio.tsx` | 统一风格的「视频转化」页面（任务列表 + 审核改稿三栏工作区） |

## 2. 运行依赖（本机）

- Python：`/usr/bin/python3`（3.9，已装 `python-docx / Pillow / numpy`；可用 `WB_PYTHON` 覆盖）
- `yt-dlp`（`~/Library/Python/3.9/bin`）、`ffmpeg`（`~/bin`）、`whisper-cli`（`~/.local/bin`）与模型 `~/.local/share/whisper-models/`
- `~/venvs/feedgrab/bin/feedgrab`（小红书图文，需要登录态）
- 代理：`vd.py` 默认用 `VD_PROXY=http://127.0.0.1:7897`（可在环境变量覆盖）
- Electron 主进程启动 sidecar 时会自动把以上 bin 目录补进 `PATH`，并清掉 `PYTHONPATH/PYTHONSTARTUP`

## 3. 启动与任务 API

- 主进程 `ensureServer()`：先探 `http://127.0.0.1:8765/api/version`，已运行（比如独立 App 开着）就直接复用；否则 `spawn /usr/bin/python3 studio/server.py`（`STUDIO_PARENT_WATCH=1`，App 退出后自动退出）
- 复用 Video-Studio 现有 API：`POST /api/jobs`（url 一行一个）、`GET /api/jobs`、`GET /api/jobs/:id`、`GET /api/preview/:id`、`POST /api/retry`；任务状态与历史产物与独立 App 共享（`~/.local/share/video-to-doc/studio/jobs`、`~/Documents/video-digests`）
- 渲染层只能通过 `window.workbench.video*`（preload → IPC），不直接打 HTTP

## 4. 审核改稿（草稿，不写库）

- 草稿与候选缓存：`~/.tennis-workbench/video/<jobId>.md` / `<jobId>.candidates.json`
- 打开已完成任务：读取文稿（优先草稿，否则流水线原 md）→ 若无候选卡缓存则自动调用 LLM 抽 3–5 张候选（约 30–90 秒）
- 对话改稿：`wb:videoEdit` → DeepSeek 只按指令修改并返回全文；主进程存草稿；改稿后提示候选卡可能过期（可点「重新生成」）
- 候选卡可：勾选入库 / 改标题、类别、核心问题、标签、内容说明、教学方法、适用条件、判断依据 / 删除 / 重新生成

## 5. 确认归档（唯一写库动作）

- 目标：`<vault>/网球知识收集/视频知识提取/<YYYY-MM-DD>-<标题>.md`（带 frontmatter：类型/标题/来源链接/平台/作者/时长秒/收录日期/归档文件）
- 勾选「另存 docx」：文稿未改 → 直接复制流水线 docx；改过稿 → 用 `vd.py build --md --output --name` 按改后 md 重排（约 30–60 秒）
- 勾选「带上抽帧图」：复制 `<原名>_frames/` 并改写 md 里的图片路径；不勾则删掉图片行与「画面」说明行
- 勾选的知识卡：写入 `教学分析与改进/教练知识库/<类别>/<标题>.md`（`验证状态: 待验证`，`来源` 指向文稿+URL），并逐个调用 `sync_index.py` 同步 `00-知识库索引.md`
- 归档后回执列出所有写入文件；渲染层调用 `wb:loadVault` 重新读库，新卡片立刻出现在知识库、复核面板与首页计数里
- 冲突与幂等：同名文件自动加 `-2` 后缀；重复归档不会覆盖已有文件

## 6. 已知边界

- 改稿只作用于 md 草稿；若勾选 docx 且改过稿会重新排版（较慢）；如重排失败会回退复制原 docx 并给出警告
- 视频与图文抓取依赖 wy 的网络/登录态；B站/YT/抖音需代理
- 知识卡候选来自 LLM，写库前务必在预览里改/删；入库后状态为「待验证」，复核窗口照常走
- 独立 App 不新增网球预设（用户选择 P2）；它在设置/存档界面仍是原来的保存目录逻辑
