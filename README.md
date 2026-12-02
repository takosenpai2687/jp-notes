# tako-jp · 日语学习的小小世界

一个轻松、有趣的日语学习网站，也是我的日语笔记与测验资料库。以天蓝色天空和浮空岛屿为主题，把阅读笔记、语法练习和学习记录放进同一个小世界。

**线上体验：[https://tako-jp.netlify.app/](https://tako-jp.netlify.app/)**

> [!TIP]
> **🎉 真题远征现已全等级开放！** 完整收录 **JLPT N5–N1 全部 5 个难度（2012 & 2018 官方试题集 10 套 + N4 2021.07 / 2024.07 历年真题 2 套，共 12 套 · 1,171 题）**，含全量插图、听解音频、听解原稿、分段计时、仿真涂卡与中途存档续考 → [立即前往真题远征](https://tako-jp.netlify.app/exams)

![tako-jp 真题远征答题界面预览：插图题、听解播放器与メモ便签、右侧仿真答题卡](./web/docs/images/exams-desktop-20261202.jpg)

![tako-jp 首页大屏预览](./web/docs/images/home-desktop-20261202.jpg)

## 可以做什么

- **笔记森林**：阅读美化后的 Markdown 日语笔记，支持课程搜索、目录导航和关联测验。进入笔记森林后会异步加载全部笔记，后续切换在前端完成；浏览器通过 ETag 条件校验复用缓存，内容更新时自动拉取新版本。电脑端采用紧凑目录与正文分栏，手机端独立阅读；不再手动标记已读，已有历史阅读记录保留。
- **语法试炼**：按 JLPT 等级选择测验，支持即时解析、译文与提示、上一题 / 下一题、跳题、点阵选题和草稿续答。
- **学习足迹**：查看历史成绩、最佳纪录、最近学习活动和笔记阅读记录，并导出记录备份。
- **游客与账号**：不注册也能学习，游客记录保存在当前浏览器；注册时需输入两次密码确认，登录后可合并当前浏览器的已完成记录，并将账号记录保存在云端。
- **单词花园**：开放 N5–N1，通过清音 / 浊音 / 半浊音三个标签共用的五十音目录按首音浏览（默认「あ」），支持搜索和查看全部，每页 20 词并连续编号。展示假名读音、罗马音、英文释义与例句，动词按 1／2／3 类标注。词库以内容版本化 JSON 一次加载并长缓存，选词、筛选和翻页都在前端完成；每轮随机抽背 10 词，支持上一个 / 下一个及显示 / 隐藏读音，不记录自评结果。
- **真题远征（已全等级开放）**：现已上线 **N5–N1 共 12 套 · 1,171 题**（含 N5–N1 2012 / 2018 官方试题集与 N4 2021.07 / 2024.07 历年真题），支持**全真远征**与**分部训练**：官方分段计时、仿真涂卡答题卡、★ 排句词块拼装、双栏读解（A/B 对比、竖排切换、脚注弹窗）、波形听解播放器（变速、进度拖拽、定位本题与原稿对照）、メモ便签、中途存档续考，以及仿官方成绩通知书与明信片导出。

网站提供 **N5–N1** 等级入口，实际可学习内容以各等级已有资料为准；没有内容的等级会明确显示待更新。

> 测验第一次选择后会展示解析并锁定答案；可以回看已答题，也可以返回补答跳过的题。提交时，留白题按未答对计分。

## 技术栈

- **前端**：Next.js 16 (App Router)、React 19、TypeScript、Tailwind CSS v4、Motion、Radix UI、Lucide Icons、`html-to-image`（成绩明信片导出）
- **笔记渲染**：`react-markdown`、`remark-gfm`、`rehype-raw` + `rehype-sanitize` 安全过滤与自定义阅读样式
- **双 CDN 与静态资源分发**：阿里云 OSS（中国大陆）+ Cloudflare R2（海外），结合 Netlify 地理路由（`x-nf-geo`）自动分流真题音频、词库离线语音（`edge-tts` 预生成 MP3）与版本化笔记 JSON；推送 `main` 时由 GitHub Actions 自动同步笔记至双 CDN
- **账号与进度存储**：Netlify Database / PostgreSQL（支持游客本地草稿与登录后云端合并）
- **部署**：Netlify、`@netlify/plugin-nextjs`（OpenNext adapter），并通过 `web/netlify.toml` 忽略仅修改 README / 文档截图的构建触发
- **统计**：可选 Google Analytics 4，未配置时不加载统计脚本

## 真题数据处理方式

- **原始归档（只读）**：官方 PDF 试题册、答案与原始 MP3 保存在 `raw/jlpt/`，仅作为离线加工源，不直接暴露给前端。
- **结构化录入与校验**：将题干、下划线/空栏、★ 排句词块、读解长文（含双文 A/B 对比与脚注）、答案及评分规则整理为统一的 `exams/jlpt/<level>/<year>/exam.json`，并进行题量、题号与答案完整性核验。
- **插图轻量化**：从原始 PDF 裁切题目配图与图表并转为 WebP，存放在对应试卷的 `assets/` 目录随构建打包。
- **听解切片、转码与时间戳**：按大题（もんだい 1–4）切分并转码为 48kbps 单声道 MP3 上传至双 CDN（不入 Git 仓库）；同步整理完整听解原稿与逐题时间戳（`cueStart` / `cueEnd`），支撑波形拖拽、变速精听与「定位本题」。
- **内容指纹防缓存错位**：服务端为每套 `exam.json` 生成内容版本指纹，前端拉取试卷时自动校验版本一致，避免 CDN / 浏览器强缓存返回旧题导致存档或判分偏差。

## 仓库结构

| 目录 | 内容 |
| --- | --- |
| [web](./web/) | tako-jp 网站代码、测试及部署配置 |
| [notes/raw](./notes/raw/) | 原始 Markdown 日语笔记 |
| [quiz](./quiz/) | 测验资料；网站使用 JSON，HTML 保留给本地单独打开 |
| [exams/jlpt](./exams/jlpt/) | N5–N1 共 12 套结构化真题 JSON（2012 / 2018 官方试题集 + N4 历年真题）与轻量化 WebP 插图 |
| [raw/jlpt](./raw/jlpt/) | JLPT 官方真题原始 PDF / MP3 资料（只读归档，已预处理接入网站） |

网站应用独立放在 `web` 中，不修改上层学习资料。生产构建会将所需笔记、JSON 题库和图片打包后部署。

词库位于 [web/data/vocabulary](./web/data/vocabulary/)，使用 [OpenJLPT](https://github.com/evanclan/OpenJLPT) 的 N5–N1 原版英文 JSON，基于 Jonathan Waller 的非官方 JLPT 词表、JMdict（EDRDG）和 Tatoeba。词库按 **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)** 共享，原例句为 CC BY 2.0 FR，详见词库内的 [NOTICE](./web/data/vocabulary/NOTICE.md) 和 [LICENSE](./web/data/vocabulary/LICENSE)。

## 本地运行

需要 **Node.js 24+**。请保留完整仓库结构，不要只下载 `web` 目录。

在仓库根目录运行：

```shell
cd web
npm install
npm run dev
```

打开 **[http://localhost:3107](http://localhost:3107)**。

本地数据库自动启动，无需额外安装。
