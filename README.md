# 网球教练工作台 · tennis-coach-workbench

> 个人教学知识工作台（v1）——把「课后教案生产 → 反馈沉淀 → 知识库复核 → 学员台账」串成一条流水线。
> 当前进度：**M1 已接入真实 Obsidian 库（只读）**；README 里的截图仍用演示数据（公开仓库不出现真实学员信息）。
> 参考 Obsidian × Codex 自媒体工作台的「左菜单 + 右仪表盘 + 工作区三栏」形态，做成一个真正能打开的 Mac 桌面应用。

![首页](screenshots/home.png)

## 这是什么

- **给谁**：个人独立网球教练（学员 10–20 人，私教为主 + 周末团课，唯一使用者是教练本人）
- **解决什么**：
  1. **课次工作区**：一节课一个目录，贴素材 → 一键出「教练版 + 学员版 + 知识卡候选」→ 预览里对话改稿 → 确认落盘
  2. **知识库 + 复核窗口**：只列「待验证 / 待整理」的卡片，逐张过；确认有效前先写一句依据，状态与索引同步
  3. **写作规则 + 卡片检索**：生成前强制读生效规则、检索相关卡片；预览底部回执「本次遵守 R-00x / 参考卡片」
  4. **学员台账**：累计次数、最近一次课、状态等（团课 = 每位参与学员各多一条独立课次）
  5. **视频转化**（v1.5）：贴 B站/YouTube/抖音/小红书链接 → 本地转写 + DeepSeek 写稿 → 对话改稿 → 确认归档进 `网球知识收集/视频知识提取/`，同时抽 3–5 张知识卡候选进知识库复核
- **数据在哪**：本机 Obsidian 库（`网球🎾教学`）是唯一真源；Electron 壳启动时由主进程**只读**解析真实库（4 学员 / 5 课次 / 19 卡片），浏览器单独预览时退回内置演示数据（阿哲、小林…）
- **不做什么**：排期、课消收费、场地、多教练协作、账号体系

> **当前阶段（M1 · 只读）**：界面展示的是真实库内容（课次、学员、知识卡、写作规则、教练版/学员版/反馈记录）；复核、新建课次、对话改稿等操作只改内存状态，**不会写库**。写盘（M2）、模型 Provider（M3）、复核写入与目录迁移（M4）待做。架构见 `docs/ARCHITECTURE.md`。

## 截图

| 课次工作区（左素材 / 中对话改稿 / 右预览） | 复核窗口（逐张处理待验证） |
|---|---|
| ![课次工作区](screenshots/lesson.png) | ![复核窗口](screenshots/review.png) |

| 知识库 | 学员 |
|---|---|
| ![知识库](screenshots/library.png) | ![学员](screenshots/students.png) |

| 设置（库路径 / 模型 Provider / 技能包） | 知识采集 |

| 视频转化（v1.5：贴链接 → 审改 → 归档） |
|---|
| ![视频转化](screenshots/video.png) |
|---|---|
| ![设置](screenshots/settings.png) | ![知识采集](screenshots/capture.png) |

## 快速运行

```bash
npm install
npm run dev        # 浏览器预览：http://localhost:5173
npm run build      # 类型检查 + 打包到 dist/
npm run electron   # 以 Mac 桌面 App 启动（需先 npm run build）——只读加载 ~/Documents/Obsidian/网球🎾教学
npm run electron:dev  # 开发模式：Vite + Electron 同时启动
```

- 预览页支持 hash 直达：`#home` `#lessons` `#lesson` `#students` `#library` `#capture` `#settings`，以及独立复核窗口 `#review`
- 重新生成截图（本机已装依赖）：`node_modules/.bin/electron scripts/screenshot.cjs home=home`

## 页面与结构

```
桌面 App
├── 左侧导航（浅灰）  首页 / 课次 / 学员 / 知识库 ｜ 知识采集 / 设置（「待复核」不再单独占导航项，收进知识库页）
├── 顶部条          面包屑 · 搜索 · 待复核 N 张（点击去知识库的复核面板，或右上角独立窗口）
├── 首页            问候 + 4 个统计卡 + 最近课次卡（球场纹样封面）+ 今天重点 + 知识库分布 + 写作规则
├── 课次列表        日期 / 主题 / 学员 / 状态 / 标签，筛选：全部 · 私教 · 团课 · 待确认
├── 课次工作区      素材与产物 ｜ 对话改稿 ｜ 预览（学员版 / 教练版 / 知识卡）→ 确认落盘
├── 学员            台账表（水平/初学起点/状态/累计次数/最近一次课/首次上课）+ 右侧档案与时间线
├── 知识库          顶部深色「待复核」面板（大数字 / 分段点可点跳转 / 开始复核 · 独立窗口 / 跳着看）+ 五类 + 状态筛选 + 卡片详情
├── 复核（页内/独立窗口共用）  进度点可点跳转、依据必填（Tab 填入推荐）、确认有效 / 还不确定 / 不适用（键盘 1/2/3）
├── 知识采集        来源渠道 + 原文 → 初稿 → 确认入库
├── 设置            库路径 / 模型 Provider（Key 存钥匙串）/ 技能包 / 版本与备份
└── 新建课次弹窗    选学员（多选 = 团课，每人各一条课次）/ 日期 / 主题 / 素材 → 生成全套
```

### 设计语言（v1.1 改版：对齐参考视频的 Light Minimal 工作台）

- 浅灰侧栏（`#F0F0ED`）+ 暖白背景（`#F5F5F3`）+ 纯白卡片；黑色主按钮，极少状态色（绿=已验证/已落盘，琥珀=待验证）
- 首页结构对齐参考截图：问候 → 大输入框「今天想做点什么？」→ 数字统计条（在训学员 / 已落盘课次 / 知识卡片 / 待复核）→ 左「最近课次」表格 + 右「今天的重点」环形进度卡 → 知识库分布 + 写作规则
- 全站系统无衬线（苹方），小字号、细描边、12–15px 圆角、极轻投影；无外部图片/字体依赖
- 其余页面（课次工作区 / 复核窗口 / 知识库 / 学员 / 设置 / 采集）同一语言：白底卡片 + 细线分隔 + 黑色强调

## 目录

```
tennis-coach-workbench/
├── electron/main.cjs        主进程：窗口、IPC（打开库目录 / 选择库目录 / 独立复核窗口）
├── electron/preload.cjs     preload 桥：window.workbench
├── src/App.tsx              外壳与页面：首页 / 课次 / 学员 / 知识库 / 采集 / 设置 / 新建课次
├── src/components/LessonWorkspace.tsx  三栏课次工作区
├── src/components/Review.tsx           复核窗口（键盘 1/2/3、依据必填）
├── src/components/ui.tsx               Icon / Avatar / CourtArt / Toast 等
├── src/data/demo.ts         虚构演示数据（学员、8 课次、14 张知识卡、写作规则）
├── src/styles.css           设计系统与全部样式
├── scripts/screenshot.cjs   Electron 离屏截图（生成 screenshots/）
├── docs/PRODUCT_v1.md       产品说明（范围、数据契约、阶段计划）
└── screenshots/             界面截图
```

## 与真实工作台的衔接（下一阶段）

| 原型里的演示 | 接入真实后 |
|---|---|
| `src/data/demo.ts` 内置样例 | 主进程读取 `~/Documents/Obsidian/网球🎾教学`：`学员教案/<学员>/<日期>/`、`教练规则/`、`教练知识库/` |
| 生成 / 对话改稿为本地模拟 | 统一 Provider 接口（OpenAI 兼容 Base URL + 模型名 + Key 存 macOS Keychain）；生成前注入生效写作规则、检索 3–5 张卡片，产出后程序校验并回执 |
| 「确认落盘」仅改内存状态 | 写 `教练版教案.md` / `教案.json` / 渲染 `.docx`（复用现有 Python 脚本，后续作为 sidecar）/ 同步知识卡与索引 / 更新学员台账；只留最终 json（不存 vN 快照） |
| 复核窗口状态存在内存 | 写回卡片 `验证状态 / 判断依据 / 修订记录 / 更新日期`，重跑 `sync_index.py`，索引同步；不适用 → `暂不适用`（卡片保留） |
| 无 Git | Obsidian 库可选本地 git（每次「确认落盘」自动 commit，推送到私有仓库 `tennis-teaching-vault`） |

## 关联仓库

- 本仓库（App 与文档）：`The6Lan/tennis-coach-workbench`
- 教学库（**私有**，含真实学员数据）：`The6Lan/tennis-teaching-vault`
- 已有技能包仓库：`Tennis-coach-lesson-plan` · `tennis-student-lesson-plan` · `tennis-feedback-system` · `tennis-knowledge-capture` · `Video-Studio`

## License

MIT


## M1 只读接入（v1.4.0）

- `electron/vault.cjs` 解析真实库 → Dataset；主进程 `wb:loadVault` → preload `window.workbench.loadVault()` → 前端 `src/data/store.ts`
- 解析覆盖：知识卡片（`---` / `***` 元信息 + 列表正文）、写作规则 `R-###`、教练版教案（元信息 + 章节 + 表格）、学员版底稿 json（含要点表格/说明）、原始素材摘录、反馈记录 `FB-…`、学员（目录 + 可选 `学员档案/<姓名>.md`）
- 卡片按「来源 / 出现记录」自动挂回课次；学员的累计次数 / 最近一次课 / 首次上课自动统计
- 启动时先读库再渲染页面；浏览器预览自动退回演示数据
- 截图：`SHOT_DEMO=1 node_modules/.bin/electron scripts/screenshot.cjs "home=home"` 生成演示数据截图（仓库内为演示数据）；不带该变量则通过同一只读通道截真实数据，仅存本地


## 视频转化模块（v1.5，2026-12-27）

- 入口：侧栏「视频转化」；`#video` / `#video/<jobId>`
- 流程：贴链接（B站 / YouTube / 抖音 / 小红书）→ 下载 / 本地 whisper 转写 / DeepSeek 写稿 → 三栏审核改稿（对话改稿 + 知识卡候选勾选修改）→「确认归档」
- 归档：文稿 → `网球知识收集/视频知识提取/<日期>-<标题>.md`；勾选卡片 → `教学分析与改进/教练知识库/<五类>/`（待验证）+ `00-知识库索引.md` 同步 + 复核面板；可选「另存 docx」「带上抽帧图」
- 源码：`sidecars/video-studio/`（来自 `The6Lan/Video-Studio`，同步脚本 `scripts/sync-video-studio.sh`）+ `electron/video.cjs` + `electron/llm.cjs` + `src/components/VideoStudio.tsx`
- 文档：`docs/VIDEO_MODULE.md`；模型 Key 沿用 `~/.openclaw/openclaw.json`（K1）


## Skill 同步（v1.5.2，2026-12-27）

- `sidecars/skills/` 内置最新两套教案 Skill：教练版 `v1.0.1`（`3324f15`）、学员版 `v1.1.2`（`bdcc39d`）；`scripts/sync-skills.sh` 可重新同步，`manifest.json` 记版本
- 新建教案弹窗支持**新建学员**（含近似名确认）与**同日已有教案**时的「改已有 / 新写第 2 节」选择；第 2 节起文件名自动带 `（二）`
- 读库支持同日多节序号文件；设置页显示 Skill 版本与环境检查结果
- 详细改动与待确认项见 `docs/SKILL_UPDATES.md`
