# 本地错题靶向特训 (`drills/`)

本目录存放由 `weakness-drill` 生成的**本地离线可交互 HTML 练习**（样式与交互逻辑对齐 `tako-jp` 网页端 Quiz），不参与 `web/` 构建与线上部署，可直接在浏览器中双击打开（`file://`）使用，并随仓库一起提交到 GitHub 管理。

## 目录结构

```text
drills/
├── README.md
├── n5/
├── n4/
│   ├── 2026-12-05-mock-weakness-drill.html         # 模考错题靶向特训
│   ├── 2026-12-05-topic-souda-youda-mitaida.html   # 专项：そうだ・ようだ・みたいだ
│   └── 2026-12-05-topic-juju-shieki-juju.html      # 专项：授受动词・使役授受（含敬语）
├── n3/
├── n2/
└── n1/
```

## 命名规范

- 按等级分目录：`n5/`、`n4/`、`n3/`、`n2/`、`n1/`
- 文件名格式：`<YYYY-MM-DD>-<主题slug>.html`（例如 `2026-12-05-mock-weakness-drill.html`）
- 不来源于错题的语法专项训练用 `topic-` 前缀（例如 `2026-12-05-topic-souda-youda-mitaida.html`），并在 drill JSON 中设置 `eyebrow` 覆盖页眉的「错题靶向特训」字样。
- 浏览器会按每份练习的 `id` 自动把答题草稿保存在本地 `localStorage`，下次打开可断点续做。
