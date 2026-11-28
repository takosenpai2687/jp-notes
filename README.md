# tako-jp · 日语学习的小小世界

一个轻松、有趣的日语学习网站，也是我的日语笔记与测验资料库。以天蓝色天空和浮空岛屿为主题，把阅读笔记、语法练习和学习记录放进同一个小世界。

**线上体验：[https://tako-jp.netlify.app/](https://tako-jp.netlify.app/)**

> [!TIP]
> **🎉 真题远征现已全等级开放！** 完整收录 **JLPT N5–N1 全部 5 个难度 × 2012 & 2018 官方试题集（共 10 套 · 1,001 题）**，含全量插图、听解音频、听解原稿、分段计时、仿真涂卡与中途存档续考 → [立即前往真题远征](https://tako-jp.netlify.app/exams)

[![tako-jp 真题远征答题界面预览（1920px）：插图题、听解播放器与メモ便签、右侧仿真答题卡](./web/docs/images/exams-desktop-20261129.png)](https://tako-jp.netlify.app/exams)

[![tako-jp 首页大屏预览（1920px）](./web/docs/images/home-desktop-20261129.png)](https://tako-jp.netlify.app/)

## 可以做什么

- **笔记森林**：阅读美化后的 Markdown 日语笔记，支持课程搜索、目录导航和关联测验。进入笔记森林后会异步加载全部笔记，后续切换在前端完成；浏览器通过 ETag 条件校验复用缓存，内容更新时自动拉取新版本。电脑端采用紧凑目录与正文分栏，手机端独立阅读；不再手动标记已读，已有历史阅读记录保留。
- **语法试炼**：按 JLPT 等级选择测验，支持即时解析、译文与提示、上一题 / 下一题、跳题、点阵选题和草稿续答。
- **学习足迹**：查看历史成绩、最佳纪录、最近学习活动和笔记阅读记录，并导出记录备份。
- **游客与账号**：不注册也能学习，游客记录保存在当前浏览器；注册时需输入两次密码确认，登录后可合并当前浏览器的已完成记录，并将账号记录保存在云端。
- **单词花园**：开放 N5–N1，通过清音 / 浊音 / 半浊音三个标签共用的五十音目录按首音浏览（默认「あ」），支持搜索和查看全部，每页 20 词并连续编号。展示假名读音、罗马音、英文释义与例句，动词按 1／2／3 类标注。词库以内容版本化 JSON 一次加载并长缓存，选词、筛选和翻页都在前端完成；每轮随机抽背 10 词，支持上一个 / 下一个及显示 / 隐藏读音，不记录自评结果。
- **真题远征（已全等级开放）**：现已完整上线 **N5–N1 全部 5 个难度 × 2012 / 2018 两版官方试题集（共 10 套 · 1,001 题）**，支持**全真远征**（官方分段计时、仿真涂卡答题卡、★ 排句词块拼装、双栏读解与 A/B 对比/竖排切换/脚注弹窗、听解广播与メモ便签、中途保存进度退出与续考、180 分制估算成绩单与明信片导出）以及**分部训练**（任选科目、听解变速精听与原稿对照）。

网站提供 **N5–N1** 等级入口，实际可学习内容以各等级已有资料为准；没有内容的等级会明确显示待更新。

> 测验第一次选择后会展示解析并锁定答案；可以回看已答题，也可以返回补答跳过的题。提交时，留白题按未答对计分。

## 技术栈

- **前端**：Next.js App Router、React、TypeScript、Tailwind CSS、Motion
- **笔记渲染**：react-markdown、GFM、HTML 安全过滤与自定义阅读样式
- **账号存储**：Netlify Database / PostgreSQL
- **部署**：Netlify、OpenNext adapter
- **统计**：可选 Google Analytics 4，未配置时不加载统计脚本

## 仓库结构

| 目录 | 内容 |
| --- | --- |
| [web](./web/) | tako-jp 网站代码、测试及部署配置 |
| [notes/raw](./notes/raw/) | 原始 Markdown 日语笔记 |
| [quiz](./quiz/) | 测验资料；网站使用 JSON，HTML 保留给本地单独打开 |
| [exams/jlpt](./exams/jlpt/) | N5–N1（2012 / 2018）全 10 套结构化真题 JSON 与轻量化 WebP 插图（已接入网站） |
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
