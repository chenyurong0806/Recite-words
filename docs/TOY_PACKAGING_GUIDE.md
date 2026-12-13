# 词迹 (Recite-Words) B 站 Toy 打包指南

本指南说明词迹打包上传至 **B 站 Toy** 时的最小必需文件清单、可选文件说明以及一键打包命令。

---

## 1. 一键打包命令

项目已内置零依赖打包脚本 `scripts/pack-toy.js`，执行后会自动解析 `index.html` 中引用的所有脚本，校验完整性并生成可直接上传的目录与标准 ZIP 压缩包（输出在 `dist-toy/`，已加入 `.gitignore`）：

| 命令 | 说明 | 产物 |
| :--- | :--- | :--- |
| `npm run pack:toy` | **推荐（标准 Toy 包）**：核心运行文件 + PDF 导出懒加载库 (`html2pdf`) | `dist-toy/recite-words-toy-v<ver>.zip` |
| `npm run pack:toy:min` | **极简 Toy 包**：绝对最小运行集合（不含 `html2pdf` 与 `icon.jpg`） | `dist-toy/recite-words-toy-minimal-v<ver>.zip` |
| `npm run pack:toy:full` | **完整兜底包**：额外附带 5.3MB 完整图标字库 + 内嵌 `crisis-contract/` | `dist-toy/recite-words-toy-full-v<ver>.zip` |
| `npm run pack:toy:crisis` | **危机合约独立 Toy 包**：单独打包 `crisis-contract/` | `dist-toy/crisis-contract-toy-v<ver>.zip` |

---

## 2. 词迹 Toy 至少需要包含的文件

### A. 绝对最小必需（缺一不可，原始约 4.0 MB / ZIP 约 0.9 MB）

1. `index.html` —— 应用主入口页面
2. `assets/css/style.css` —— 主样式表
3. `assets/fonts/material-symbols-rounded-subset.woff2` —— 精简图标字体子集（仅 ~98 KB，覆盖全站图标）
4. `assets/images/icon-transparency.png` —— 站点 favicon、首屏加载 Logo、海报水印兜底图
5. `assets/js/` 下被 `index.html` 加载的全部 **42 个模块化 JS 文件**（**排除** `index.bundle.js`）：
   - `assets/js/app.js`
   - `assets/js/core/`（7 个：`supabase.client.js`, `env.js`, `xmeta.js`, `supabase.js`, `storage.js`, `audio.js`, `state.js`）
   - `assets/js/managers/`（11 个：`sync-manager.js`, `multiplayer-transport.js`, `book-manager.js`, `electron-manager.js`, `tracker.js`, `ebbinghaus.js`, `level-manager.js`, `item-manager.js`, `coin-manager.js`, `activity-manager.js`, `mail-manager.js`）
   - `assets/js/components/`（6 个：`virtual-keyboard.js`, `md3-select.js`, `md3-slider.js`, `version-card.js`, `avatar-cropper.js`, `poster-generator.js`）
   - `assets/js/views/`（17 个：`auth.js`, `hub.js`, `book-selector.js`, `leaderboard.js`, `riddle.js`, `single.js`, `words-engine.js`, `profile.js`, `duel.js`, `ai-duel.js`, `mistakes.js`, `local-duel.js`, `dictation.js`, `shici.js`, `settings.js`, `search.js`, `export-data.js`）

### B. 推荐一并包含（按功能按需加载）

- `assets/lib/html2pdf.bundle.min.js`（885 KB）：仅在用户导出 PDF 单词本/报告时动态加载。不包含则仅影响 PDF 导出，其余功能正常。
- `assets/images/icon.jpg`（28 KB）：`<link rel="apple-touch-icon">` 图标。

### C. 不需要打包进词迹主 Toy 的目录与文件

- `books/`：在 B 站 Toy 环境下，`BookManager` 会跳过本地词书路径，直接从 jsDelivr / GitHub Raw 拉取（Doris 词书从 Supabase 拉取）。
- `assets/fonts/material-symbols-rounded.woff2`（5.3 MB）：完整兜底字库，日常使用 98 KB 子集即可，大幅减小上传包体积。
- `assets/js/index.bundle.js`（2.7 MB）：合并备份文件，`index.html` 并未加载。
- `crisis-contract/`：在 B 站 Toy 中通过 `toy.navigate` 跳转至独立 Toy（`slug: crisis-contract`），无需塞入词迹主包。
- `manifest.json`：`index.html` 在 B 站 Toy 环境下已自动跳过 PWA manifest 注入。
- `main.js`、`preload.js`、`package.json`、`package-lock.json`、`assets/images/icon.ico`、`build/`、`docs/`、`scripts/`、`dist/`、`promo/`、`node_modules/`：桌面端 Electron / 开发构建 / 宣传素材文件。
