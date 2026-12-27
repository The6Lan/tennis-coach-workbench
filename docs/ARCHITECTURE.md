# 架构说明：前端 / 本地后端 / 数据流（M1 实际形态）

> 一句话：这是一个**本地桌面应用**，没有云服务器、没有账号体系。
> 你在界面上看到的（React 页面）是**前端**；Electron 主进程（Node.js）是**本地后端**，它直接读你电脑上的 Obsidian 库。

## 1. 三层角色

```
┌──────────────────────────── Electron 应用 ────────────────────────────┐
│                                                                      │
│  ① 渲染进程 Renderer = 前端（页面 / 交互 / 状态）                       │
│     React + TypeScript（Vite 打包到 dist/）                            │
│     src/App.tsx、src/components/*、src/data/store.ts                  │
│     —— 只认 store 里的 Dataset，不直接碰文件系统                        │
│                          ▲  window.workbench（contextBridge）         │
│                          │  IPC（ipcRenderer.invoke / ipcMain.handle）│
│                          ▼                                           │
│  ② 主进程 Main = 本地后端（文件读写 / 系统能力）                        │
│     electron/main.cjs、electron/preload.cjs                          │
│     electron/vault.cjs：只读解析 Obsidian 库 → Dataset                │
│     —— 负责：读库、打开目录、独立复核窗口、Keychain、日志等系统能力       │
│                                                                      │
│  ③ 侧车（后续里程碑）：Python 脚本（docx 渲染 build_student_docx.py）   │
│     以及模型 Provider 调用（OpenAI 兼容 HTTP，Key 存 Keychain）         │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
        ▲ 只读（M1）                        ▲ 写入（M2/M4 才接入）
        │                                   │
  ~/Documents/Obsidian/网球🎾教学       ~/Documents/Obsidian/网球🎾教学
  （唯一真源：课次、学员、知识库、规则）    （确认落盘时才写，M1 完全不写）
```

### 为什么不是「Web 前端 + 服务器后端」

| 常见形态 | 我们这版 |
|---|---|
| 浏览器前端 + 远程服务器后端 + 数据库 | 不用服务器：数据就在你家电脑的 Obsidian 库（本地文件夹）里 |
| 需要登录、云同步、部署 | 无登录、无云；一人使用 |
| 前端调 HTTP API | 前端调 `window.workbench.*`（Electron IPC），由主进程在本机完成读写 |

以后要做多设备/云同步时，才需要真正的服务端；v1 不需要。

## 2. M1 的数据流（只读）

```
启动电子壳 (electron .)
  → 主进程创建窗口，加载 dist/index.html（并挂 preload.cjs）
  → 前端启动：发现 window.workbench.loadVault 存在 → 先显示「正在读取本地库…」
  → IPC: wb:loadVault
        → 主进程 vault.cjs: readVault(~/Documents/Obsidian/网球🎾教学)
              知识卡片  ← 教学分析与改进/教练知识库/**/*.md（frontmatter + 列表正文）
              写作规则  ← 教学分析与改进/教练规则/写作规则.md（R-### 块）
              课次      ← 学员教案/<学员>/<学员>-<日期>教案.json + -原始素材.md
                          + 教学分析与改进/教练版教案/<学员>-<日期>-教练版教案.md / -反馈记录.md
              学员      ← 学员教案/ 子目录 + 可选的 学员档案/<姓名>.md
              回填      ← 卡片「来源 / 出现记录」提到该课次 → 挂到 lesson.cardIds
        ← { ok: true, readOnly: true, dataset }
  → 前端 store.setDataset(dataset)，页面全部换成真实数据
```

- 浏览器单独预览（`npm run dev`，没有 Electron 壳、没有 `window.workbench`）→ 自动退回内置演示数据（阿哲、小林等），**不会**读磁盘。
- M1 **只调用 fs 读取**；`vault.cjs` 里没有任何写文件操作。
- 复核/采集等界面上的改动目前只改内存里的 store（与演示版一样），刷新还原；写盘在 M2 / M4。

## 3. 关键文件

| 文件 | 职责 |
|---|---|
| `electron/main.cjs` | 主进程：窗口、菜单、IPC（`wb:info` / `wb:loadVault` / `wb:openReviewWindow` / `wb:closeSelf` 等） |
| `electron/preload.cjs` | 安全桥：只把少量方法挂到 `window.workbench` |
| `electron/vault.cjs` | 只读解析器（纯函数 + fs 读），可单独 `node electron/vault.cjs` 打印摘要 |
| `src/data/store.ts` | 数据源切换层：演示 ↔ 真实库 Dataset、全局查表（studentById / cardById） |
| `src/data/demo.ts` | 类型定义 + 演示数据（README 截图用） |
| `scripts/screenshot.cjs` | 验收截图（默认走真实库只读通道；`SHOT_DEMO=1` 用演示数据） |

## 4. 安全与隐私约定

- 真实学员/教案数据只存在你的 Obsidian 库与本机备份；**不进公开仓库**（README 截图固定用演示数据 `SHOT_DEMO=1`）。
- 模型 API Key 将只存 macOS Keychain，不写文件、不进日志。
- `vault.cjs` 只读；任何未来写操作都走「生成预览 → 你点确认 → 写盘」且先整库备份（见需求说明书）。


## 5. 视频转化模块（v1.5）接入方式

```
渲染层 VideoStudio.tsx ──(IPC wb:video*)──► electron/video.cjs
                                              ├─ sidecar: /usr/bin/python3 sidecars/video-studio/studio/server.py  (127.0.0.1:8765)
                                              │    · 复用 Video-Studio 任务 API；若独立 App 已在跑则直接复用
                                              ├─ LLM: electron/llm.cjs（DeepSeek；Key 读 ~/.openclaw/openclaw.json，K1）
                                              └─ 确认归档（唯一写盘）：
                                                   Obsidian/网球知识收集/视频知识提取/*.md (+ docx/抽帧可选)
                                                   Obsidian/教学分析与改进/教练知识库/<五类>/*.md + sync_index.py 更新索引
                                                   → 渲染层 wb:loadVault 重读库刷新知识库/复核/首页
```

- 与教案一样：**先草稿（`~/.tennis-workbench/video/`）、后归档**；归档按钮才写 Obsidian。
- 独立 App 仍可单独使用（同一份 `sidecars/video-studio` 源码与任务目录）。
- 详见 `docs/VIDEO_MODULE.md`。
