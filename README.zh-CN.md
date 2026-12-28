<div align="center">

# XTRACT

**把任意 X（Twitter）推文、3 层嵌套转帖与 X Article 长文（含内嵌图表）一键渲染为高清分享长图，支持接入任意大模型 API 进行全文翻译。**

[English](README.md) | [简体中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

```text
X 分享菜单 → iOS 原生快捷指令（POST /render）→ Cloudflare Tunnel（HTTPS）
  → 云端 Docker 服务（Node 22 + 无头 Chromium）
    ├── FxTwitter 接口（推文 / 3 层嵌套转帖 / X Article 正文与图表）
    └── 任意大模型 API（Gemini / OpenAI / DeepSeek / Grok / Claude / OpenRouter / Ollama）
  → 高清卡片（4× PNG / 长文高画质 JPEG）→ 自动存入相册
```

> 全面采用云端服务器渲染架构（Docker + Cloudflare Tunnel，零公网端口暴露，1 GB 内存小鸡可稳定运行），配合 iPhone 原生「快捷指令」实现零切 App 无感存图。

---

## 实机渲染示例

以下全部样张均由部署在 1 GB RAM VPS 上的 XTRACT 服务端直接渲染生成。

### 短推文 · 视频推文 · 多图四宫格（`+N`）· 长推文（英译中）

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/examples/01_jack_short.jpg" alt="Jack Dorsey 第一条推文" width="100%" /><br />
      <sub><b>短推文（浅色模式）</b>· <a href="https://x.com/jack/status/20">@jack</a> — Twitter 历史上第一条推文</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/examples/02_elon_video.jpg" alt="Elon Musk 洗手池视频推文" width="100%" /><br />
      <sub><b>视频推文（深色模式）</b>· <a href="https://x.com/elonmusk/status/1585341984679469056">@elonmusk</a> — "let that sink in!"</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/examples/03_spacex_photos.jpg" alt="SpaceX 星舰回收 5 图" width="100%" /><br />
      <sub><b>多图 2×2 + <code>+N</code> 角标</b>· <a href="https://x.com/SpaceX/status/2135780924340228108">@SpaceX</a>（共 5 张图）</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/examples/04_karpathy_long_zh.jpg" alt="Andrej Karpathy vibe coding 长推文英译中" width="100%" /><br />
      <sub><b>长推文 + 英译中</b>· <a href="https://x.com/karpathy/status/1886192184808149383">@karpathy</a> — "vibe coding"</sub>
    </td>
  </tr>
</table>

### 引用视频 · 引用 X Article · 3 层嵌套引用 · 中译英

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/examples/05_elon_quote_zh.jpg" alt="Elon Musk 引用推文英译中" width="100%" /><br />
      <sub><b>引用 + 视频（英译中）</b>· <a href="https://x.com/elonmusk/status/2137416651914317937">@elonmusk</a></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/examples/09_quote_article_zh.jpg" alt="Aaron Levie 引用 X Article 英译中" width="100%" /><br />
      <sub><b>引用 X Article（英译中）</b>· <a href="https://x.com/levie/status/2135987909261930531">@levie</a> 引用 <a href="https://x.com/JayaGup10">@JayaGup10</a>（封面 + 标题与摘要翻译）</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/examples/06_nested_3level.jpg" alt="3 层嵌套引用" width="100%" /><br />
      <sub><b>3 层嵌套引用（原文）</b>· <a href="https://x.com/Hinkinstan/status/2123223566246383839">@Hinkinstan</a></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/examples/07_zh_to_en.jpg" alt="3 层嵌套引用中译英" width="100%" /><br />
      <sub><b>3 层引用（中译英 · 浅色）</b>· <a href="https://x.com/Hinkinstan/status/2123223566246383839">@Hinkinstan</a></sub>
    </td>
  </tr>
</table>

### X Article 全文翻译与图表原位渲染（17,000+ 字符 · 12 张文中图表）

<div align="center">
  <a href="docs/examples/08_eladgil_article_zh_full.jpg">
    <img src="docs/examples/08_eladgil_article_zh.jpg" alt="Elad Gil X Article 全文翻译预览（点击查看完整全文长图）" width="100%" />
  </a><br />
  <sub>
    <b>X Article 全文预览（顶部 · 中段图表 · 底部）</b>· <a href="https://x.com/eladgil/status/2133665154470683001">@eladgil</a> — <i>AI 10X acceleration in 2027</i>（111 块 / 12 图，1 GB VPS 实机耗时约 10 秒）<br />
    👉 <a href="docs/examples/08_eladgil_article_zh_full.jpg"><b>点击上方图片或此处查看未裁剪完整全文长图（880×21,080）</b></a>
  </sub>
</div>

---

## 核心特性

- **X 原生视觉还原**：精确对齐 X 官方 `24×24` 互动矢量图标、认证徽章、深/浅双主题与头像主色渐变外框，容器预装 `Inter` 与 `Noto Sans SC` 可变字体。
- **3 层嵌套转帖**：自动补抓被转帖，还原「主帖 → 2 层卡片 → 3 层左竖线缩进引用」原生结构。
- **X Article 全文翻译与图表还原**：
  - 主帖为 X Article 时自动切入 `540px` 宽长文版式，按 Draft.js 原顺序还原封面、多级标题、段落、有序/无序列表、加粗、引用、代码块与全部内嵌图表。
  - 按自然章节并发分段翻译，带防回显校验与自动漏项补翻；渲染前先探测总高，自动选最优倍率并切换 `quality=92` 高画质 JPEG，兼顾清晰度、体积与 1 GB 内存安全。
  - 被引用帖内附带的 X Article 保持紧凑预览卡（标题 + 完整句摘要翻译）。
- **任意大模型 API 接入与容灾**：原生兼容 **Google Gemini**、**OpenAI**、**DeepSeek**、**xAI Grok**、**Anthropic Claude**、**OpenRouter**、**Ollama / vLLM** 等任意模型接口，内置多模型故障切换与自动冷却（`404/410` 模型下架冷却 24h，`503/429`/超时冷却 3m）。
- **多图与竖图优化**：单张竖图支持至 `2.2` 高宽比（完整保留手机竖屏截图）；超过 4 张图按 X 原生 `2×2` 四宫格排版并在第 4 格叠加 `+N` 蒙层角标。

---

## 快速部署（云端服务端 + iOS 快捷指令）

完整 Cloudflare Tunnel 配置与 iPhone 快捷指令教程见 [server/README.md](server/README.md)。

```bash
git clone https://github.com/gin063/XTRACT.git /opt/x-card
cd /opt/x-card/server
cp .env.example .env
nano .env   # 填入 XTRACT_TOKEN、CF_TUNNEL_TOKEN 与你的大模型 API Key
docker compose up -d --build
```

健康检查：

```bash
curl http://127.0.0.1:8780/health
# 返回 {"ok":true}
```

### 渲染接口（`POST /render`）

```bash
curl -X POST https://你的域名/render \
  -H "Content-Type: application/json" \
  -H "X-Token: 你的XTRACT_TOKEN" \
  -d '{"url":"https://x.com/jack/status/20","theme":"dark","lang":"zh-cn"}' \
  --output card.png
```

| 参数 | 是否必填 | 说明 |
|---|---|---|
| `url` | 必填 | 任意 `x.com` / `twitter.com` 帖子或 X Article 链接 |
| `token` | 若服务端设置了 `XTRACT_TOKEN` | 也可放在请求头 `X-Token` 或 `Authorization: Bearer ...` |
| `theme` | 选填 | `light`（默认）或 `dark`（传入 iOS 的「深色」也能自动识别） |
| `lang` | 选填 | 留空保留原文；支持 `zh-cn` / `zh-tw` / `en` / `ja` / `ko` 及中文别名（如 `简体中文`） |

---

## 配置自己的翻译 API Key（支持任意模型）

修改 `server/.env` 后执行 `docker compose up -d --build xtract` 即可生效。若未填任何密钥，则自动回退 FxTwitter 内置翻译。

### 方式 A：Google Gemini API（推荐，内置防下架滚动别名兜底）

```ini
GEMINI_API_KEY=你的_Google_AI_Studio_Key
GEMINI_MODEL=gemini-3.5-flash-lite,gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest
```

> 代码会在队尾自动追加 Google 官方滚动别名 `gemini-flash-lite-latest` 与 `gemini-flash-latest`，即使某个固定版本号日后下架，服务也能零中断切换。

### 方式 B：接入任意其他大模型 API（OpenAI / DeepSeek / Grok / Claude / OpenRouter / 本地 Ollama）

只要在 `server/.env` 中配置了 `LLM_API_KEY`，服务端就会优先使用该模型（覆盖上方的 `GEMINI_API_KEY`）。按你使用的服务商直接复制对应片段：

<details>
<summary><b>OpenAI（GPT-4o-mini / GPT-4.1-mini / GPT-5-mini）</b></summary>

```ini
LLM_PROVIDER=openai
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=sk-...
LLM_MODEL=gpt-4o-mini
```

</details>

<details>
<summary><b>DeepSeek</b></summary>

```ini
LLM_PROVIDER=deepseek
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_API_KEY=sk-...
LLM_MODEL=deepseek-chat
```

</details>

<details>
<summary><b>xAI Grok</b></summary>

```ini
LLM_PROVIDER=grok
LLM_BASE_URL=https://api.x.ai/v1
LLM_API_KEY=xai-...
LLM_MODEL=grok-3-mini
```

</details>

<details>
<summary><b>Anthropic Claude（原生 Messages 协议）</b></summary>

```ini
LLM_PROVIDER=claude
LLM_BASE_URL=https://api.anthropic.com/v1
LLM_API_KEY=sk-ant-...
LLM_MODEL=claude-haiku-4-5-20251001
```

</details>

<details>
<summary><b>OpenRouter / 通义千问 / 硅基流动 / Ollama / 任意 OpenAI 兼容中转站</b></summary>

```ini
LLM_PROVIDER=custom
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_API_KEY=sk-or-...
LLM_MODEL=google/gemini-2.5-flash,openai/gpt-4o-mini
# 可选协议覆盖：auto（默认自动识别）| openai | anthropic | gemini
LLM_API_FORMAT=auto
```

</details>

> `LLM_MODEL` 同样支持用英文逗号串联多个模型（例如 `model-a,model-b`），主模型限流或超时时自动顺位切换。

---

## 自定义翻译来源 SVG 图标

卡片正文中上方的翻译标注（如 `✦ 翻译自英语` / `✦ Translated from Chinese`）会根据 `LLM_PROVIDER` 自动从 [x-card.js](x-card.js) 顶部的 `PROVIDER_ICONS` 匹配图标：

```js
// x-card.js（第 11–18 行）
const PROVIDER_ICONS = {
  gemini: `<svg class="grok gem" viewBox="0 0 296 298"><path d="..."/></svg>`,
  grok: `<svg class="grok" viewBox="0 0 24 24"><path d="..."/></svg>`,
  openai: `<svg class="grok" viewBox="0 0 24 24"><path d="..."/></svg>`,
  claude: `<svg class="grok" viewBox="0 0 24 24"><path d="..."/></svg>`,
  default: `<svg class="grok gem" viewBox="0 0 24 24"><path d="..."/></svg>`,
};
```

替换或新增图标（例如为 `deepseek` 或自定义模型换上专属图标）只需 3 步：

1. 在 [x-card.js](x-card.js) 的 `PROVIDER_ICONS` 中新增或修改对应键名，粘贴单色 `<svg class="grok" viewBox="0 0 24 24"><path d="..."/></svg>`（**不要写死 `fill="#..."`**，保留继承 `currentColor` 即可自动适配浅色与深色主题）。
2. 在 `server/.env` 中将 `LLM_PROVIDER` 设为相同的键名（如 `LLM_PROVIDER=deepseek`）。
3. 重建容器生效：
   ```bash
   cd /opt/x-card/server && docker compose up -d --build xtract
   ```

---

## 本地调试预览

```bash
python preview_server.py
# 浏览器打开 http://localhost:8765/preview.html
```

| 路径 | 作用 |
|---|---|
| `x-card.js` | 卡片 HTML/CSS 渲染模板（`buildCardHTML`、`PROVIDER_ICONS`、`normalizeLang`） |
| `server/server.mjs` | HTTP 服务、FxTwitter 抓取、多模型翻译引擎与 Playwright 渲染器 |
| `server/Dockerfile` / `docker-compose.yml` | 容器镜像（Node 22 + Chromium + Inter / Noto Sans SC 可变字体）与 Cloudflare Tunnel |
| `preview.html` / `preview_server.py` | 本地浏览器模板预览工具 |
| `docs/examples/` | README 实机渲染示例图 |

---

## 致谢与开源协议

- 推文与 X Article 数据解析依赖公共接口 [FxTwitter / FixTweet](https://github.com/FixTweet/FxTwitter)。
- 本地预览导出使用 [modern-screenshot](https://github.com/qq15725/modern-screenshot)（MIT）。
- 本项目以 **MIT License** 开源，详见 [LICENSE](LICENSE)。
