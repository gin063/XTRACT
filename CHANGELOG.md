# CHANGELOG

## 2026-12-28 开源版完善：废弃 Scriptable、支持任意大模型 API、中英双语 README 与名人实机示例画廊

**做了什么**
- **移除已废弃的 Scriptable 运行时**：清理 `x-card.js` 中旧版 Scriptable `main()` / `loadLib()` / `notify()` 代码块及文档中的 Scriptable 安装指引，全面转向云端 Docker + Cloudflare Tunnel 渲染架构。
- **支持任意大模型翻译 API（`server/server.mjs`、`docker-compose.yml`、`.env.example`）**：
  - 保留原有 `GEMINI_API_KEY` / `GEMINI_MODEL` 完全向后兼容。
  - 新增通用环境变量 `LLM_PROVIDER`、`LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`、`LLM_API_FORMAT`，同时兼容 **Gemini 原生**、**OpenAI 兼容接口（OpenAI / DeepSeek / xAI Grok / OpenRouter / Ollama / vLLM 等）** 与 **Anthropic Claude 原生 Messages API**，统一支持多模型逗号容灾链、冷却缓存、`<think>` 块过滤与 JSON 容错解析。
- **内置多厂商 SVG 图标与双语翻译标注（`x-card.js`）**：
  - 抽离顶部 `PROVIDER_ICONS` 映射（内置 `gemini` / `grok` / `openai` / `claude` / `default`），方便用户替换任意自定义 SVG 图标。
  - `renderTransNote` 根据目标语言自动输出本地化标注（如 `en` 输出 `Translated from Chinese`，`zh` 输出 `翻译自英语`）。
- **中英双语 README 与 9 张名人推文实机渲染画廊**：
  - 编写英文主文档 `README.md` 与中文文档 `README.zh-CN.md`（顶部互链），更新 `server/README.md`，补充各类 API Key 与自定义 SVG 图标教程。
  - 在 VPS 实机渲染 9 张名人推文/长文样张存入 `docs/examples/`（Jack 第一条推文、Elon Musk 视频与引用英译中、Box CEO `@levie` 引用 X Article 英译中、SpaceX 5 图 `+1`、Andrej Karpathy 长推文英译中、3 层嵌套引用原文与中译英、Elad Gil 17,000 字 12 图 X Article 三联预览 + 未裁剪完整全文长图 `08_eladgil_article_zh_full.jpg`）。

**已验证**
- 语法检查通过（`x-card.js`、`server/server.mjs`），已部署至 VPS 并实机跑通全部 8 张示例渲染（含 `gemini-3.5-flash-lite` 遇 `503` 自动切换 `gemini-flash-lite-latest` 零中断完成 101/101 块 X Article 翻译）。
- 视觉逐张检查全部 8 张实机样张并通过全仓密钥/隐私脱敏扫描。

## 2026-12-20 新增 X Article 全文翻译与图表原位渲染 + Gemini 模型防下架容灾链

**做了什么**
- **X Article 全文结构渲染（`x-card.js`、`preview_server.py`、`preview.html`）**：
  - 主帖本身含 `article.content.blocks` 时启用长文模式（`#shot.long`，画布加宽至 `540px`），按 Draft.js 原始顺序完整还原封面图、文章标题、`h1/h2/h3` 小标题、段落、有序/无序列表、引用块、代码块、分割线、`Bold` 加粗样式以及 `atomic` 内嵌图表（按 `entityMap` + `mediaId` 精准还原全部文中图表位置）。
  - 被引用帖内的 X Article 保持现有紧凑预览卡，不破坏引用层次。
  - `#shot` 高度取整改为 4 的倍数，覆盖 `1.25x`~`5x` 全倍率，杜绝底部白边。
- **并发分段翻译 + 防漏翻/防回显补翻（`server/server.mjs`）**：
  - 长文按自然章节切块（每块上限 `~2600` 字 / `18` 块，优先在小标题前切分），并发 5 路调 Gemini 并与文中图表（并发限 6）同步下载。
  - 输入/输出字段隔离为 `source` → `translation`，并加入 `isEchoedUntranslated` 回显拦截与最多 2 轮自动补翻，杜绝快模型并发时偶发回显英文原文或漏项。
- **长文渲染性能与清晰度（`server/server.mjs`）**：
  - `renderImage` 先在 `1x` 测算长文总高度，按高度一次选定清晰度（`<=3500px` 用 `3x`，`<=7500px` 用 `2.5x`，`<=14000px` 用 `2x`，超长自动控制在 `<=28000px` 物理高度内防止爆 Chromium 32K 纹理上限/OOM）。
  - 长文超过 `5000px`（或 PNG 超 `10 MB`）自动输出 `quality=92` 高画质 JPEG，保住 `1080px+` 屏宽清晰度同时把 13 图长文体积压在 ~5 MB；普通推文保持 `4x` PNG 不变。
- **Gemini 模型防下架兜底（`server/server.mjs`、`server/docker-compose.yml`、`server/.env.example`）**：
  - 实测 `gemini-4-hydrogen` / `gemini-3.8-flash` / `gemini-flash-latest` 当前持续 12s 超时，而 `gemini-3.5-flash-lite`（1.8s）、`gemini-3.1-flash-lite`（1.0s）、`gemini-flash-lite-latest`（2.2s）稳定快速。
  - 默认链更新为 `gemini-3.5-flash-lite → gemini-flash-lite-latest → gemini-3.1-flash-lite → gemini-flash-latest`，且代码末尾强制兜底追加 Google 官方滚动别名（`gemini-flash-lite-latest`、`gemini-flash-latest`），配合单模型冷却缓存（`404/410` 模型下架冷却 24h，`503/429`/超时冷却 3m），确保未来任何固定版本模型退役时服务零中断。

**已验证**
- 已在远程 VPS 完成上传、更新 `.env` 模型链并重建 `xtract` 容器。
- 实机测试 Elad Gil 17,001 字 12 图长文（`eladgil/status/2133665154470683001`，`lang=zh-cn`，`theme=dark`）：`200 OK`，`1080×26080` 高画质 JPG（`5.1 MB`），**`101/101` 块 100% 译出**（`tr=5.2s / 9ch`，`media=167ms`，`render=4.3s`，全程 <10 秒），分段视觉抽检封面、列表、中段图表与底部页脚均正常无漏翻无白边。
- 回归测试普通推文（`@theo`）：`200 OK`，保持 `4x` PNG（`1760×3376`，`1064 KB`，`tr=1.35s`，`render=838ms`）。

## 2026-12-14 底部互动图标与数字同步加粗对齐 iOS 粗体文本风格

**做了什么**
- `x-card.js`：底部互动栏 `.act` 数字提升至 `14px` / `font-weight: 700`（补齐小字号下的视觉粗细），5 个 X 原生 SVG 图标追加同色圆角描边 `stroke: currentColor; stroke-width: .6; stroke-linejoin: round; stroke-linecap: round; overflow: visible`，在保持原版 24×24 轮廓比例不变的前提下整体加粗约 30%，对齐 iOS 粗体文本显示效果。

**已验证**
- 已上传至 VPS 并重建 `xtract` 容器。
- 实机渲染 `@theo` 测试帖并与 iPhone X 原生截图底部互动栏像素级对照（`compare_acts_bar.png`），图标线条粗细与数字字重均 1:1 对齐。

## 2026-11-23 X Article 标题/完整句摘要翻译 + 补齐 Inter / Noto CJK 全字重对齐 X 原生字体粗细

**做了什么**
- **X Article 标题与完整句摘要翻译（`server/server.mjs`、`x-card.js`）**：
  - 新增 `extractArticleExcerpt`，优先从 FxTwitter 返回的 `article.content.blocks` 提取开头完整句子（按句号边界截断在 320 字内），缺失时回退 `article.preview_text` 并提示 Gemini 丢弃末尾残缺半句，合并在同一次 Gemini 请求内同步翻译标题与摘要。
  - `x-card.js` 的 `renderArticle` 优先展示译文；对于无正文、仅含 X Article 的引用帖，自动在卡片上方补出 Gemini 翻译标注。
- **字体族与字重对齐 X 原生（`server/Dockerfile`、`x-card.js`）**：
  - 排查发现用户 iPhone 开启了粗体显示风格（视觉等效 `600 SemiBold` 正文 / `800 ExtraBold` 标题），而静态 `fonts-noto-cjk-extra` 缺少 `600` 与 `800` 字重。
  - 在 `Dockerfile` 补装 `fonts-inter-variable` 与 Google Fonts 官方 **`NotoSansSC[wght].ttf`** 可变字体（提供连续 `100..900` 字重），`x-card.js` 去掉 `-webkit-font-smoothing: antialiased`，字体栈优先 `"Inter"` + `"Noto Sans SC"`；正文 / `@handle` / 时间戳 / 互动数字 / 摘要统一使用 **`600 SemiBold`**，作者昵称 / 查看数 / Article 标题 / 品牌字使用 **`800 ExtraBold`**。
- **Gemini 图标尺寸与垂直对齐校准（`x-card.js`）**：
  - 修复此前 `14px` 图标大于 `13px / 12.5px` 文字且引用帖内偏下的问题，改为 `.grok.gem { width: .88em; height: .88em; transform: translateY(-.11em); }`，主帖与引用帖均按字高 1:1 严格上下齐平。

**已验证**
- 已在 VPS 完成镜像重建、字体缓存核验（`Noto Sans SC:weight=[0 210]`）及实机渲染验收。
- 与用户 iPhone X 原生截图做像素级并排对比（`compare_iphone_vs_v2.png`）及 6 倍放大核验主帖/引用帖 Gemini 图标对齐（`zoom_tr_notes.png`），字重粗细与图标齐平度均达标。

## 2026-11-23 翻译全量切换为 Gemini API（`gemini-4-hydrogen`）并换用 Google 官方 Gemini 图标

**做了什么**
- **原因**：实测 FxTwitter 公共接口的英文 Grok 翻译池频繁失效（对 `@theo`、`@yuvadm`、`@poteto` 多语种均返回 `translation: null`），重试无法根治。
- **全量切换 Gemini 翻译（`server/server.mjs`）**：
  - 配置 `GEMINI_API_KEY` 后，开启翻译时跳过 FxTwitter 的语言后缀（不再等 Grok 静默超时），直接把主帖 + 最多 3 层嵌套转帖合并为一次 Gemini REST `generateContent` JSON 调用，并与媒体下载并发执行。
  - 默认模型容灾链 `gemini-4-hydrogen,gemini-3.5-flash-lite,gemini-3.1-flash-lite`（通过 `GEMINI_MODEL` 可在 `.env` 随时调整顺序或单选）；实测 `gemini-4-hydrogen` 高峰期会返回 `503` 拥堵，单模型失败自动切换下一模型（单次超时 10s/20s），针对 Gemini 3/4 自动设 `thinkingConfig.thinkingLevel: "low"` 并过滤 `part.thought` 块。
  - 启动日志打印当前翻译链（`translate=gemini-4-hydrogen -> gemini-3.5-flash-lite -> gemini-3.1-flash-lite`），单次请求日志补充 `tr=xxms(<model>:N)`。
- **Docker 与环境变量**：`server/docker-compose.yml` 透传 `GEMINI_API_KEY` 与 `GEMINI_MODEL`，`server/.env.example` 补充配置项。
- **官方 Gemini 图标（`x-card.js`）**：按 `tr.provider === "gemini"` 渲染 Google 官方四角星 SVG（`viewBox="0 0 296 298"`，`fill: currentColor`），保留 `grok` 路径兼容旧链路。

**已验证**
- 已在 VPS 完成部署并重建 `xtract` 容器。
- 实机调用 VPS `POST /render` 渲染 `@theo` 测试帖（`lang=zh-cn`，`theme=dark`）返回 `200 OK`（`1044 KB`，`scale=4`，`api=278ms`，`media=44ms`，`render=1367ms`）；日志确认 `gemini-4-hydrogen` 高峰 `503` 后自动切换 `gemini-3.5-flash-lite` 成功译出内外两层，抓回成图视觉验收通过。

## 2026-11-19 翻译漏翻自动重试 + 底部互动图标替换为 X 原生矢量路径

**做了什么**
- **修复内外层偶发漏翻**：实测 FxTwitter 上游调 Grok 翻译会偶发静默超时（仍返回 `code: 200` 但 `translation: null`），且主帖与被转帖分两次请求，导致随机只翻其中一层。在 `x-card.js`、`server/server.mjs`、`preview_server.py` 新增 `needsTranslation` 判断，当目标语种与原帖不同、存在可翻译正文且返回 `translation: null` 时自动间隔 `450ms` 补试最多 2 次；并在 `enrichQuote` 中保留已有译文兜底。
- **替换为 X 原生互动图标**：将 `x-card.js` 底部 5 个手写描边图标（评论 / 转发 / 喜欢 / 收藏 / 分享）全部替换为 X 官方 `24×24` 矢量路径（`fill: currentColor`，`19px`），修正收藏图标此前偏瘦长（`11:17`）等比例失真问题。

**已验证**
- `node --check server/server.mjs`、`py_compile preview_server.py` 与 Playwright 渲染实测（`verify_icons_bar.png`、`verify_icons_full.png`）全部通过，底部白像素为 `0`。

## 2026-11-19 支持 3 层嵌套转帖、修复转帖翻译遗漏与 X Article 封面卡渲染

**做了什么**
- **3 层嵌套转帖**：FxTwitter 外层接口只返回 1 层 `tweet.quote`。`x-card.js`、`server/server.mjs`、`preview_server.py` 改为对被转帖再请求一次 FxTwitter，递归渲染至第 3 层（主帖 → 2 层卡片 → 3 层左竖线缩进引用 `.quote.nested`，与 X 原生一致）。
- **转帖翻译修复**：将 `LANG_ALIAS` 中简体中文目标语种从 `"zh"` 改为 `"zh-cn"`（实测 FxTwitter 对部分英文帖传 `/zh` 返回 `translation: null`，传 `/zh-cn` 正常返回 Grok 译文）；配合被转帖二次抓取，被转帖与 3 层外文转帖均能正常拉取翻译。
- **X Article 长文卡片**：主帖与转帖均支持渲染 `tweet.article`（封面图 `article.cover_media.media_info.original_img_url` + 标题 + 3 行摘要），并自动剔除正文末尾冗余的 `x.com/i/article/{id}` 链接。
- **修复底部细长白边 bug**：带 X Article 封面或非常规比例图片时，图片自适应产生小数 CSS 高度（实测 `718.48px`），Playwright 按 `ceil` 裁切导致底部多出 `4px` 白色默认画布；在 `window.__longshotReady` 内将 `#shot` 高度向上取偶整数（`Math.ceil(h / 2) * 2`），保证 `1.5x / 2x / 2.5x / 3x / 4x / 5x` 均为整物理像素，实测全倍率底部 `white_px = 0`。
- **取消外框圆角，恢复直角平铺**：实测微信 iOS 即使勾选「原图」也会将相册 PNG 强制转为 JPG 并对透明四角补白；移除 `#shot` 的 `border-radius: 30px` 与 `server.mjs` 的 `omitBackground: true`，保留内部卡片 `20px` 圆角，确保全平台无白角。
- **服务端超时保护与耗时日志**：`server/server.mjs` 为渲染阶段加入 `15s/25s` 超时兜底（超时自动重启 Chromium 实例防止串行队列卡死），并输出单行分段耗时日志（`api` / `media` / `render`）便于定位偶发卡顿。

**已验证**
- 电脑端语法检查通过（`x-card.js`、`server/server.mjs`、`preview_server.py`）。
- Playwright 实测渲染真实 3 层嵌套帖（`@Hinkinstan → @kingluffywang → @skywind3000`，深色 + `zh-cn`）、真实 X Article 帖（`@poteto`，深色 + `zh-cn`）、转帖嵌套 X Article 及直角平铺模式均通过。

**待办**
- 将最新 `x-card.js` 与 `server/server.mjs` 上传至 VPS 并重建 `xtract` 容器后实机复测。

## 2026-11-19 多图超过 4 张加 `+N` 蒙层角标、单张竖图上限放宽至 2.2

**做了什么**
- `x-card.js`：多图超过 4 张时仍保持 X 原生 2×2 四宫格（16:9），在第 4 格叠加半透明暗色蒙层与居中 `+N`（总张数 − 4）；主帖与引用帖均支持。
- 单张图高宽比上限从 `1.25`（4:5）放宽至 `2.2`（完整兼容 9:16 及 iPhone 19.5:9 竖屏截图），2~4 张多图保持 X 原生 16:9。
- `x-card.js`、`server/server.mjs`、`preview_server.py` 均改为只下载前 4 张媒体，避免 18 图长帖白白下载多余图片拖慢响应。

**已验证**
- 电脑端语法检查（`x-card.js`、`server/server.mjs`、`preview_server.py`）与 Playwright 实测渲染模拟 18 图帖（第 4 格显示 `+14`）及 9:16 单张竖图均通过。

## 2026-11-19 外框截图改为圆角（透明背景）

**做了什么**
- `x-card.js` 给最外层 `#shot` 添加 `border-radius: 30px`。
- `server/server.mjs` 的 Playwright 截图开启 `omitBackground: true`，确保圆角外侧四角为真透明 PNG（不留白边）。

**已验证**
- 电脑端：`node --check server/server.mjs`、`x-card.js` 语法检查、`snap_test.py`（`1320×2541`）与 Playwright 4 倍 `omit_background=True`（`1760×6300`）均确认导出 PNG 为 RGBA 且四角 `(0,0)` alpha 为 `0`、视觉圆角自然无裁切。

## 2026-11-19 VPS 方案切换为 Cloudflare Tunnel 并补充内存限额

**做了什么**
- 因宿主机 `80` 端口已被已有 `nginx` 占用，将 `server/docker-compose.yml` 中的 `caddy` 替换为 `cloudflare/cloudflared`，零公网端口暴露且隐藏服务器真实 IP；移除未再使用的 `server/Caddyfile`。
- 为 `xtract` 增加 `mem_limit: 700m` / `memswap_limit: 2g`、为 `cloudflared` 增加 `mem_limit: 128m`，配合主机自带 3G swap 保护同机服务。
- 更新 `server/.env.example` 与 `server/README.md`（补充 Cloudflare Tunnel 创建与含语种选择的原生快捷指令步骤）。

**已验证**
- 检查更新后的 `docker-compose.yml`、`.env.example` 与 `server.mjs` 配置匹配；实机 Docker 构建与 Tunnel 连通待在 VPS 部署验证。

## 2026-11-18 调整翻译标注位置到头像与正文之间

**做了什么**
- 将 `x-card.js` 主帖与引用帖的 `Grok 图标 + 翻译自{语言}` 标注移至头像栏与正文之间，并微调与正文的垂直间距。

**已验证**
- `x-card.js` 语法检查与 `snap_test.py` 实测渲染 `tr_quote_zh_top.png`（1320×1261）及 `tr_barret_en_top.png`（1320×9970）通过。

## 2026-11-18 第三版：接入 Grok 自动翻译与语种选择

**做了什么**
- 实测确认 `api.fxtwitter.com/:user/status/:id/:lang` 底层调用 X 的 Grok 翻译，可翻译长帖全文及引用帖（同语种时返回为空、异语种返回译文）。
- `x-card.js` 新增 `normalizeLang()` 与 `renderTransNote()`：有译文时用纯译文替换原文，并在正文（及引用框）下方按 X 原生样式显示 `[Grok 图标] 翻译自{语言}`；支持从快捷指令 `Texts`（可填「保留原文 / 简体中文 / 繁体中文 / English / 日本語 / 韩语」或代码 `zh / en / ja`）或对象入参解析目标语种。
- `preview_server.py`、`preview.html`、`snap_test.py` 及 `server/server.mjs` 同步支持 `lang` 参数透传。

**已验证**
- 电脑端 `AsyncFunction` 语法检查、Node 模拟快捷指令 `Texts` 语言解析、`snap_test.py` 实测真实引用帖（`sanahat472285/status/2122722541718450614` 翻译 `zh`，引用框内 `twttr` 替换为译文并显示 Grok 标注）以及 `Barret_China` 长帖翻英文均通过。

**未验证**
- 手机端快捷指令新增「列表 + 从列表中选择」弹窗及替换 `x-card.js` 后实机重测尚待用户确认。

## 2026-11-18 新增 VPS 云端渲染方案（4 倍高清 + 10MB 自适应上限）

**做了什么**
- 新增 `server/`（`server.mjs`、`Dockerfile`、`docker-compose.yml`、`Caddyfile`、`.env.example`、`README.md`），基于 Node 22 + Playwright Chromium + Caddy 自动 HTTPS 部署到 Debian 1G VPS。
- 服务端直接加载根目录 `x-card.js` 的 `buildCardHTML()`（零模板重复），补充 Linux 中文字体与彩色 Emoji 回退链并暴露 `window.__longshotReady`，容器固定 `TZ=Asia/Shanghai`。
- 支持 `GET /render` 与 `POST /render`（JSON 入参），默认按 4 倍分辨率（宽 1760px、配图 `?name=large`）出图；超过 10 MB 时自动按 `3 → 2.5 → 2 → 1.5` 降档保体积；1 GB RAM 下采用串行渲染队列防 OOM。

**已验证**
- 电脑端调用本地 Chrome 验证 `server.mjs`：`/health`、`401` 鉴权、`GET` 4 倍出图（`jack/status/20` 为 `1760×1176` / 467.6 KB，`Barret_China` 长帖为 `1760×8416` / 2.35 MB）、`POST` JSON 出图及 `MAX_BYTES` 强制降档（`scale=2.5`）均通过。
- `x-card.js` 语法检查通过。

**未验证**
- Debian 1G VPS Docker 实际构建与域名 Caddy HTTPS 证书签发尚待用户在服务器部署实测。

## 2026-11-18 成功提示统一为顶部系统通知（去掉 Scriptable 成功弹窗）

**做了什么**
- 移除 `x-card.js` 在 `config.runsInApp` 下成功保存后的阻塞式 `Alert` 弹窗，统一只发系统通知（`@账号 · 宽×高`）。
- 定位截图中的 `Run Script ✓ [完成]` 卡片为 iOS 快捷指令动作本身的 SiriKit 结果面板（非 JS `Alert`），需在快捷指令里关闭「运行时显示」并在末尾追加「停止此快捷指令 / 无」动作收尾。

**已验证**
- 电脑端 `AsyncFunction` 语法检查与 Node 模拟流程（`runsInApp=true/false` 均只触发 `notify` 且不弹 `Alert`）通过。

## 2026-11-18 第二版：支持引用帖（Quote Tweet）渲染

**做了什么**
- `x-card.js` 新增引用帖渲染：复用 `renderBadge()`、`renderMedia()` 和 `richText()`，在主帖正文/媒体下方以原生圆角框展示被引用帖的头像、昵称、认证标、`@账号`、日期、正文与 1~4 张配图/视频封面，并自动剥离主帖末尾冗余的被引用帖 URL。
- 兼容 FxTwitter 的失效引用占位（`type === "tombstone"`），展示灰色不可用提示；`main()` 并行拉取主帖与引用帖媒体。
- `preview_server.py`、`preview.html`、`make_sample.py` 同步支持 `quote` 数据透传与 `sample-quote` 离线引用示例。

**已验证**
- 电脑端 `AsyncFunction` 语法检查、Node 模拟引用帖（含 `tombstone` 失效占位）与 `snap_test.py` 渲染 `sample-quote`（浅色/深色）及 `sample` 均通过。

**未验证**
- 尚待用户更新手机脚本并在真实引用帖及 Shadowrocket 分流规则（`api.fxtwitter.com`）下实机验证。

## 2026-11-18 品牌更名为 XTRACT 并启用方案 A Logo

**做了什么**
- 将品牌字从 `LONGSHOT` 更名为 `XTRACT`（`x-card.js`、`preview.html`、`preview_server.py`、`README.md`），异常提示标题统一读取 `CONFIG.brand`。
- 底栏 Logo 更换为方案 A（取景框反转 X + 中心锁定圆点）。

**已验证**
- `x-card.js` 语法加载与 `snap_test.py` 实测出图（示例浅色 + 真实帖深色）正常，底栏已更新为新 Logo 与 `XTRACT`。

## 2026-11-17 修复相册首次不入库、二次出两张及通知延迟问题

**做了什么**
- 定位实机「第一次运行相册无图、第二次才弹窗并出两张图」的原因：Scriptable 的 `Photos.save(img)` 返回 `void`（底层异步写入相册），原代码 `await Photos.save(img)` 立即返回并触发 `Script.complete()` 挂起扩展；同时 `Notification` 未设置 `setTriggerDate`，在后台扩展挂起或前台运行时不会即时弹出。
- 修复 `x-card.js`：调用 `Photos.save(img)` 后等待 2 秒（`Timer.schedule`）确保系统完成落盘再退出；新增 `notify()` 为通知加上 `setTriggerDate(+200ms)` 并等待 400ms；前台运行（`config.runsInApp`）时改用 `Alert` 反馈，避免系统屏蔽前台横幅。
- 更新 `README.md` 说明如何清除已有变量切换「剪贴板」（以及保持「输入快捷指令的信息」即可）。

**已验证**
- 电脑端 `AsyncFunction` 语法加载、模拟 `config.runsInApp` 前台/后台分支与 `Timer.schedule` / `Notification.setTriggerDate` 流程测试、以及 `snap_test.py` 截图均通过。

**未验证**
- 尚待用户在 iPhone 替换 `x-card.js` 后实机验证单次运行是否即刻存入 1 张并提示。

## 2026-11-17 兼容快捷指令临时文件入参 & 修复实机同步说明

**做了什么**
- 实机从 X 分享调用时收到 `file:///var/mobile/tmp/com....` 导致未找到链接：在 `x-card.js` 增加 `readLocal()` 与全数组遍历（`shortcutParameter` / `urls` / `plainTexts` / `fileURLs`），支持读取本地临时文件（含纯文本、`.webloc` XML 及 ≤64KB 二进制 plist 中的 ASCII 链接）。
- 定位实机出图顶部出现 `< img class="avatar" id="evater"` 且作者昵称/账号消失的原因：手机端代码副本在传输或识别过程中将 `<img` 变为了 `< img`、`id="avatar"` 变为了 `id="evater"`，导致未解析为图片标签且 base64 长串撑宽 flex 头栏把 `.names` 挤出右侧裁切区。
- 更新 `README.md`，改为推荐用 iCloud 云盘或 `.txt` 文件传输完整代码，并建议快捷指令 `Parameter` 传「剪贴板」且保持「在 App 中运行」开启。

**已验证**
- 电脑端 `AsyncFunction` 语法加载、模拟 `file://` 临时文件（含二进制字节串）读取单测、`snap_test.py` 渲染真实长帖 `Barret_China` 及示例帖均通过。

**未验证**
- 尚待用户在 iPhone 上替换无损 `x-card.js` 后，从 X 分享菜单一键跑通到相册。

## 2026-11-17 修复 WKWebView 评估脚本报「返回结果的类型不受支持」

**做了什么**
- 定位实机报错 `Failed evaluating JavaScript with error: 执行 JavaScript 返回结果的类型不受支持`：原 `wv.evaluateJavaScript("window.__longshotSnap().then(...).catch(...)", true)` 末尾表达式返回 `Promise`，iOS `WKWebView` 无法序列化 `Promise` 对象。
- 改为包在 IIFE 中同步 `return 0`，异步结果通过 `completion(...)` 传回字符串，并校验图片 `data:image/` 格式与解码。
- 在模板就绪阶段补充 `im.decode()`（容错捕获）确保图片在截图前完成解码。

**已验证**
- 电脑端 `AsyncFunction` 语法加载、模拟 `evaluateJavaScript` 同步返回 `0` 且 `completion` 收到 PNG dataURL、以及 `snap_test.py` 截图均通过。

**未验证**
- 尚待用户在 iPhone 上替换更新 `x-card.js` 后实机重测到相册保存完成。

## 2026-11-17 修复快捷指令后台报错掩盖真因 & 参数读取顺序

**做了什么**
- 修复 `x-card.js` 在快捷指令后台（`Run In App` 关闭）异常分支调用 `new Alert()` 导致报 `Error on line 268:25: Alerts are not supported in Siri.` 并掩盖真实错误的问题：非 App 前台运行时改用系统通知 + 重新抛出原异常给快捷指令展示。
- 改为按序惰性检查 `args.shortcutParameter`、`args.urls[0]`、`args.plainTexts[0]`、`Pasteboard.paste()`，优先取真正包含 X 链接的项，且前面命中时不再触发剪贴板读取弹窗；补充支持 `mobile.x.com` / `mobile.twitter.com`。
- 更新 `README.md` 快捷指令配置说明，明确开启「在 App 中运行」及不要误加「共享」动作。

**已验证**
- 电脑端：`AsyncFunction` 语法加载、模拟 Scriptable 后台异常/参数分支单测、`snap_test.py` 示例长帖截图（`verify_light.png`）全部通过。

**未验证**
- 修复后尚待用户在 iPhone 实机更新脚本并从 X 分享菜单重测。

## 2026-11-17 第一版（纯文字长帖 + 配图）

**做了什么**
- 路线：快捷指令 + Scriptable，全部在手机上完成，不用服务器（用户 11-17 选定）。
- 数据：FxTwitter 公共接口。实测会返回作者、认证、时间戳、回复/转帖/喜欢/书签/浏览数，以及 `is_note_tweet`。
- 渲染：HTML/CSS 仿 X 详情页，外加品牌边框（渐变色取自头像主色 + 四角取景框 + 底部 LONGSHOT 标识与 x.com/账号）。品牌是占位设计，用户之后会自己改。
- 截图：modern-screenshot 4.7.0（MIT）。按 3 倍出图，超长时按面积自动降倍率。
- 图片先转成 base64 再内嵌，这样画布不会因跨域被污染，导不出图。
- 视频和 GIF 只显示封面加播放按钮。

**已验证**（Windows + 无头 Chrome，跑的是同一个 `__longshotSnap()`）
- 示例长帖（646 字，2 张图）浅色：1320×4720。
- 真实帖子 jack/status/20 深色（走 FxTwitter 实时接口）：1320×877。

**未验证**
- Scriptable 实机（WKWebView）。重点看三项：modern-screenshot 在 Safari 内核下图片会不会空白；共享表单扩展会不会因内存不足闪退；Run Script 能不能收到参数（已用剪贴板兜底）。
- 真实的长帖（note tweet）和真实的多图帖：FxTwitter 的 `media.all` 字段结构没实测过。
- 快捷指令打开 Run In App 后，参数还能不能传进脚本。

**待办**
- 引用帖（quote）渲染，第二版做。
- 超长帖切成多张图（目前只靠降倍率）。
- 二维码跳转原帖（要引入二维码库，需用户确认）。
