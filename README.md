# XTRACT

将任意 X（Twitter）帖子、3 层嵌套转帖与 **X Article 长文（含内嵌图表）** 一键渲染为带头像取色渐变边框的高清分享长图，并支持基于 Gemini API 的全文翻译。

支持两种运行方式：

1. **VPS 自托管服务端（推荐）**：Docker + 无头 Chromium + Cloudflare Tunnel，iPhone 原生「快捷指令」直连出图存相册，免 Scriptable、不切 App、不占公网端口，支持 X Article 全文翻译与 4× 高清出图。详见 [server/README.md](server/README.md)。
2. **纯手机本地（Scriptable）**：零服务器成本，把 `x-card.js` 放进 iOS Scriptable 即可在本地 WebView 渲染出图。

---

## 核心特性

- **X 原生视觉还原**：精确对齐 X 官方 `24×24` 互动矢量图标、认证徽章、引用排版与深/浅双主题，自动提取作者头像主色生成外框渐变。
- **3 层嵌套转帖**：自动补抓被转帖，还原「主帖 → 2 层卡片 → 3 层左竖线引用」原生层次。
- **X Article 全文渲染与翻译**：
  - 主帖为 X Article 时自动切入 `540px` 宽长文版式，按原顺序还原封面、多级标题、列表、加粗、引用、代码块与全部内嵌图表。
  - 按自然章节并发分段调 Gemini 翻译，带防回显校验与自动补翻；超长图按高度自动选最优倍率并切换高画质 JPEG，1 GB 内存 VPS 也能在 ~10 秒内出图。
  - 被引用帖内附带的 X Article 保持紧凑预览卡（标题 + 完整句摘要翻译）。
- **模型防下架容灾链**：内置 Gemini 多模型回退与单模型冷却机制（`404/410` 冷却 24 小时、`503/429`/超时冷却 3 分钟），队尾自动兜底 Google 官方滚动别名（`gemini-flash-lite-latest`、`gemini-flash-latest`）。
- **多图与竖图优化**：单张竖图支持至 `2.2` 高宽比（完整展示手机竖屏截图），超过 4 张图自动按 X 原生四宫格并在第 4 格叠加 `+N` 角标。

---

## 目录结构

| 路径 | 作用 |
|---|---|
| `x-card.js` | **唯一渲染模板**（`buildCardHTML`），服务端、电脑预览与 Scriptable 共用同一份代码 |
| `server/` | Docker 服务端（Node 22 + Playwright Chromium + Cloudflare Tunnel），含部署与快捷指令教程 |
| `preview.html` + `preview_server.py` | 电脑端本地预览与调试服务 |
| `snap_test.py` | 本地无头浏览器截图自测脚本 |
| `make_sample.py` / `sample/` | 离线示例数据与图片生成脚本 |
| `vendor/modern-screenshot.js` | `modern-screenshot` 4.7.0（MIT），供本地预览使用 |

---

## 快速开始

### 方式一：VPS 服务端 + iOS 原生快捷指令（推荐）

见 [server/README.md](server/README.md)，全程约 5 分钟完成 Docker 启动、Cloudflare Tunnel 绑定与 iPhone 快捷指令配置。

### 方式二：电脑端本地预览

```bash
python preview_server.py
# 浏览器打开 http://localhost:8765/preview.html，粘贴任意 X 帖子链接即可预览
```

无头自测导出 PNG（需已安装 `playwright`）：

```bash
python snap_test.py out.png [帖子链接|sample] [light|dark] [语言代码]
```

### 方式三：纯手机本地运行（Scriptable，免服务器）

1. App Store 安装 **Scriptable**（免费）。
2. 将 `x-card.js` 完整放入 iCloud `Scriptable` 目录，命名为 `XTRACT.js`。
3. 在 iPhone「快捷指令」新建快捷指令 `XTRACT`：
   - 打开详细信息中的 **「在共享表单中显示」**，接收类型选 **URL** 和 **文本**。
   - 动作 1：「拷贝到剪贴板」→ 快捷指令输入。
   - 动作 2（可选）：「列表」填入 `保留原文`、`简体中文`、`English`、`日本語`、`繁体中文` →「从列表中选择」。
   - 动作 3：Scriptable 的「运行脚本」（`XTRACT`），`Parameter` 选「快捷指令输入」，`Texts` 选上一步「已选项目」，关闭「运行时显示」。
4. 首次运行允许网络、相册与通知权限。

---

## 自定义设计

全部样式位于 `x-card.js` 的 `buildCardHTML()`：

- **品牌字与图标**：`CONFIG.brand` 与 `.brand svg`。
- **默认主题**：`CONFIG.theme`（`auto` / `light` / `dark`）。
- **边框渐变取色**：见页面内联脚本 `tint()`（灰度头像默认使用深灰）。
- **字体**：服务端容器预装 `Inter` 与 `Noto Sans SC` 可变字体，可在 CSS 中自由调整字重（`100~900`）。

---

## 致谢与许可

- 推文与长文数据解析依赖公共接口 [FxTwitter / FixTweet](https://github.com/FixTweet/FxTwitter)。
- Scriptable 端截图使用 [modern-screenshot](https://github.com/qq15725/modern-screenshot)（MIT）。
- 本项目以 **MIT License** 开源，详见 [LICENSE](LICENSE)。
