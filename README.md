<div align="center">

<img src="./assets/images/icon-transparency.png" width="96" height="96" alt="词迹" />

# 词迹

基于 Material Design 3 的跨平台背词应用

<p>
  <a href="https://github.com/chenyurong0806/Recite-words/releases">
    <img src="https://img.shields.io/badge/Version-v2.20.0-0061A4?style=flat-square" alt="Version" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-34A853?style=flat-square" alt="License" />
  </a>
  <img src="https://img.shields.io/badge/Web%20%7C%20Windows%20%7C%20Android%20%7C%20Bilibili%20Toy-4285F4?style=flat-square" alt="Platforms" />
</p>

</div>

## 功能

- **背词与复习**：艾宾浩斯遗忘曲线复习计划、单人刷词、听写/默写、错词本、熟词与回收站，支持按首字母或词书分类筛选。
- **对战与挑战**：实时联机对战、排位人机对战、本地双人对战、每日 Wordle、「危机合约：溯迹行动」。
- **词币与统计**：段位与升段奖励、词币商店、每日任务与签到、学习时长统计、成绩海报生成与分享。
- **多端与同步**：桌面/网页端通过 Supabase 同步账号与进度；B 站 Toy 端接入 Toy 云存档与官方排行榜。本地缓存词书后可离线使用。

## 内置词书

共 18 本，按词阶与词组占比评定难度星级（1.0–5.0★），支持导入自建词书。

| 分类 | 词书（词数） |
| :--- | :--- |
| **高中** | 高中考纲（6,481）、高中考纲词组（1,200）、高考真题高频（799）、高考阅读高频（688）、高中518词组（570）、高三翻译（414）、SSP翻译（107）、高中翻译（107） |
| **初中** | 初中考纲词汇（1,741）、初中考纲词组（347） |
| **大学** | 考研红宝书（6,705）、红宝书(2027)（3,121）、四级词汇（2,607）、六级词汇（2,345）、考研高频词组（488） |
| **实词** | 高中300实词（300）、初中150实词（150） |
| **其他** | 基础词汇（2,991） |

## 下载与体验

| 平台 | 入口 | 说明 |
| :--- | :--- | :--- |
| **Android** | [GitHub Releases](https://github.com/chenyurong0806/Recite-words/releases) | 下载 `Recite-Words-v2.20.0.apk`（推荐 Android 7.0+） |
| **Windows** | [GitHub Releases](https://github.com/chenyurong0806/Recite-words/releases) | 下载 `Recite-Words-Setup-2.20.0.exe`（x64，支持自动更新） |
| **Web / PWA** | 直接部署项目根目录 | 支持添加到手机主屏幕 |
| **B 站 Toy** | [在线打开](https://www.bilibili.com/toy/cyr/index.html) | 含「危机合约：溯迹行动」与官方排行榜 |

## 开发与打包

需要 Node.js 20+；打包 Android APK 另需 JDK 17 与 Android SDK。

```bash
npm install

npm start               # 启动 Electron 桌面端
npm run bundle          # 合并前端模块
npm run build           # 打包 Windows 安装包 -> dist/
npm run android:build   # 同步资源并打包 Android APK -> dist/
npm run pack:toy        # 打包 B 站 Toy 上传包 -> dist-toy/
```

Android 正式签名会读取 `android/keystore.properties`（已 gitignore）或环境变量 `ANDROID_KEYSTORE_FILE`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`。

## License

[MIT](./LICENSE) © 2026 chenyurong0806
