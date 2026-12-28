<div align="center">

# XTRACT

**Turn any X (Twitter) post, 3-level nested quote, or full X Article (with inline charts) into a high-resolution share card — with optional AI translation from any LLM.**

[English](README.md) | [简体中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

```text
X Share Sheet → iOS Shortcut (POST /render) → Cloudflare Tunnel (HTTPS)
  → Docker Server (Node 22 + Headless Chromium)
    ├── FxTwitter API (tweet / 3-level quotes / X Article Draft.js + media)
    └── Any LLM API (Gemini / OpenAI / DeepSeek / Grok / Claude / OpenRouter / Ollama)
  → High-Res Card (4x PNG / Smart High-Quality JPEG) → Saved to Photos
```

> Cloud-server rendering architecture (self-hosted Docker + Cloudflare Tunnel, zero open ports, 1 GB RAM VPS friendly). Works natively with iOS Shortcuts without leaving the X app.

---

## Showcase (Live Server Renders)

All cards below were rendered directly on a 1 GB RAM VPS running XTRACT.

### Short Post · Video · Multi-Photo (`+N`) · Long Post (EN → ZH)

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/examples/01_jack_short.jpg" alt="Jack Dorsey first tweet" width="100%" /><br />
      <sub><b>Short Post (Light)</b> · <a href="https://x.com/jack/status/20">@jack</a> — the first tweet ever</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/examples/02_elon_video.jpg" alt="Elon Musk sink video" width="100%" /><br />
      <sub><b>Video Post (Dark)</b> · <a href="https://x.com/elonmusk/status/1585341984679469056">@elonmusk</a> — "let that sink in!"</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/examples/03_spacex_photos.jpg" alt="SpaceX Starship 5 photos" width="100%" /><br />
      <sub><b>Multi-Photo 2×2 + <code>+N</code> Overlay</b> · <a href="https://x.com/SpaceX/status/2135780924340228108">@SpaceX</a> (5 photos)</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/examples/04_karpathy_long_zh.jpg" alt="Andrej Karpathy vibe coding EN to ZH" width="100%" /><br />
      <sub><b>Long Note Post + EN → ZH</b> · <a href="https://x.com/karpathy/status/1886192184808149383">@karpathy</a> — "vibe coding"</sub>
    </td>
  </tr>
</table>

### Quote + Video · Quote X Article · 3-Level Nested Quote · ZH → EN Translation

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/examples/05_elon_quote_zh.jpg" alt="Elon Musk quote tweet translated" width="100%" /><br />
      <sub><b>Quote + Video (EN → ZH)</b> · <a href="https://x.com/elonmusk/status/2137416651914317937">@elonmusk</a></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/examples/09_quote_article_zh.jpg" alt="Aaron Levie quoting an X Article translated" width="100%" /><br />
      <sub><b>Quote an X Article (EN → ZH)</b> · <a href="https://x.com/levie/status/2135987909261930531">@levie</a> quoting <a href="https://x.com/JayaGup10">@JayaGup10</a> (compact cover + translated title &amp; excerpt)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/examples/06_nested_3level.jpg" alt="3-level nested quote" width="100%" /><br />
      <sub><b>3-Level Nested Quote (Original)</b> · <a href="https://x.com/Hinkinstan/status/2123223566246383839">@Hinkinstan</a></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/examples/07_zh_to_en.jpg" alt="3-level nested quote ZH to EN" width="100%" /><br />
      <sub><b>3-Level Quote (ZH → EN · Light)</b> · <a href="https://x.com/Hinkinstan/status/2123223566246383839">@Hinkinstan</a></sub>
    </td>
  </tr>
</table>

### Full X Article (17,000+ chars · 12 Inline Charts · Parallel EN → ZH Translation)

<div align="center">
  <a href="docs/examples/08_eladgil_article_zh_full.jpg">
    <img src="docs/examples/08_eladgil_article_zh.jpg" alt="Elad Gil X Article full translation preview (click for complete full-length image)" width="100%" />
  </a><br />
  <sub>
    <b>Full X Article Preview (Top · Mid Chart · Bottom)</b> · <a href="https://x.com/eladgil/status/2133665154470683001">@eladgil</a> — <i>AI 10X acceleration in 2027</i> (111 blocks, 12 charts, rendered in ~10s on 1 GB RAM VPS)<br />
    👉 <a href="docs/examples/08_eladgil_article_zh_full.jpg"><b>Click here or the image above to view the complete uncropped full-length image (880×21,080)</b></a>
  </sub>
</div>

---

## Features

- **X-Native Visual Fidelity**: Official X `24×24` action icons, verified badges, avatar-extracted gradient frame, light/dark themes, and variable `Inter` + `Noto Sans SC` typography.
- **3-Level Nested Quote Tweets**: Automatically fetches nested quotes to reconstruct `Main Post → Level 2 Card → Level 3 Vertical-Bar Quote`.
- **Full X Article Rendering & Translation**:
  - When the main post is an X Article, switches to a `540px` editorial layout restoring cover image, title, headings, lists, bold spans, quotes, code blocks, and all inline charts in exact original order.
  - Splits long articles by section headings and translates chunks in parallel, with automatic echo-rejection and missed-item repair.
  - Measures article height before capture to pick optimal scale (`1080–1620px` wide) and switches long multi-chart articles to `quality=92` JPEG to stay crisp and under `10 MB` on 1 GB RAM servers.
  - X Articles attached inside quoted tweets stay compact (cover + translated title + complete-sentence preview).
- **Any LLM API Supported**: Works natively with **Google Gemini**, **OpenAI**, **DeepSeek**, **xAI Grok**, **Anthropic Claude**, **OpenRouter**, **Ollama / vLLM**, or any OpenAI-compatible endpoint — with multi-model failover chains and automatic per-model cooldown (`404/410` retired model → 24h cooldown; `503/429`/timeout → 3m cooldown).
- **Smart Media Layouts**: Single portrait photos preserve up to `2.2` aspect ratio (full phone screenshots without cropping); `>4` photos render as a native `2×2` grid with a `+N` overlay badge on the 4th tile.

---

## Quick Start (Cloud Server + iOS Shortcut)

For full Cloudflare Tunnel and iOS Shortcut setup steps, see [server/README.md](server/README.md).

```bash
git clone https://github.com/gin063/XTRACT.git /opt/x-card
cd /opt/x-card/server
cp .env.example .env
nano .env   # set XTRACT_TOKEN, CF_TUNNEL_TOKEN, and your LLM API key
docker compose up -d --build
```

Verify health:

```bash
curl http://127.0.0.1:8780/health
# {"ok":true}
```

### API Reference (`POST /render`)

```bash
curl -X POST https://your-domain/render \
  -H "Content-Type: application/json" \
  -H "X-Token: YOUR_XTRACT_TOKEN" \
  -d '{"url":"https://x.com/jack/status/20","theme":"dark","lang":"zh-cn"}' \
  --output card.png
```

| Parameter | Required | Values / Notes |
|---|---|---|
| `url` | Yes | Any `x.com` / `twitter.com` status URL (including X Articles) |
| `token` | If `XTRACT_TOKEN` is set | Can also be sent via `X-Token` or `Authorization: Bearer ...` |
| `theme` | No | `light` (default) or `dark` |
| `lang` | No | Empty (keep original), `zh-cn`, `zh-tw`, `en`, `ja`, `ko`, etc. |

---

## Configure Your Translation API Key (Any LLM)

Edit `server/.env` and restart with `docker compose up -d --build xtract`. If neither key is set, XTRACT falls back to FxTwitter's built-in translation.

### Option A — Google Gemini API (Recommended)

Supports native Gemini REST API, comma-separated failover chains, and automatic rolling-alias fallback (`gemini-flash-lite-latest`, `gemini-flash-latest`) so retired model IDs never break your server:

```ini
GEMINI_API_KEY=your-google-ai-studio-key
GEMINI_MODEL=gemini-3.5-flash-lite,gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest
```

### Option B — Any Other LLM API (OpenAI / DeepSeek / Grok / Claude / OpenRouter / Local)

Whenever `LLM_API_KEY` is set, it takes precedence over `GEMINI_API_KEY`. Copy one preset into `server/.env`:

<details>
<summary><b>OpenAI (GPT-4o-mini / GPT-4.1-mini / GPT-5-mini)</b></summary>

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
<summary><b>Anthropic Claude (Native Messages API)</b></summary>

```ini
LLM_PROVIDER=claude
LLM_BASE_URL=https://api.anthropic.com/v1
LLM_API_KEY=sk-ant-...
LLM_MODEL=claude-haiku-4-5-20251001
```

</details>

<details>
<summary><b>OpenRouter / Qwen / SiliconFlow / Ollama / Any OpenAI-Compatible Endpoint</b></summary>

```ini
LLM_PROVIDER=custom
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_API_KEY=sk-or-...
LLM_MODEL=google/gemini-2.5-flash,openai/gpt-4o-mini
# Optional protocol override: auto (default) | openai | anthropic | gemini
LLM_API_FORMAT=auto
```

</details>

> Multiple models can be comma-separated in `LLM_MODEL` (e.g. `model-a,model-b`) to enable automatic failover and cooldown.

---

## Customize the Translation Badge SVG Icon

The translation note (`✦ Translated from English` / `✦ 翻译自英语`) automatically picks its SVG icon from `PROVIDER_ICONS` at the top of [x-card.js](x-card.js) using `LLM_PROVIDER`:

```js
// x-card.js (lines 11–18)
const PROVIDER_ICONS = {
  gemini: `<svg class="grok gem" viewBox="0 0 296 298"><path d="..."/></svg>`,
  grok: `<svg class="grok" viewBox="0 0 24 24"><path d="..."/></svg>`,
  openai: `<svg class="grok" viewBox="0 0 24 24"><path d="..."/></svg>`,
  claude: `<svg class="grok" viewBox="0 0 24 24"><path d="..."/></svg>`,
  default: `<svg class="grok gem" viewBox="0 0 24 24"><path d="..."/></svg>`,
};
```

To add or replace an icon (for example, `deepseek` or your own custom brand):

1. Add a monochrome `<svg class="grok" viewBox="0 0 24 24"><path d="..."/></svg>` entry under `PROVIDER_ICONS` in [x-card.js](x-card.js) (do not hardcode `fill="#..."` — `.grok` inherits `fill: currentColor` so it adapts to both Light and Dark themes).
2. Set `LLM_PROVIDER=deepseek` (matching the key you added) in `server/.env`.
3. Rebuild the container:
   ```bash
   cd /opt/x-card/server && docker compose up -d --build xtract
   ```

---

## Local Preview & Development

```bash
python preview_server.py
# Open http://localhost:8765/preview.html
```

| Path | Description |
|---|---|
| `x-card.js` | Single source of truth for card HTML/CSS (`buildCardHTML`, `PROVIDER_ICONS`, `normalizeLang`) |
| `server/server.mjs` | HTTP server, FxTwitter fetcher, universal multi-LLM translator, Playwright renderer |
| `server/Dockerfile` & `docker-compose.yml` | Docker image (Node 22 + Chromium + Inter & Noto Sans SC variable fonts) + Cloudflare Tunnel |
| `preview.html` & `preview_server.py` | Local browser preview for rapid template iteration |
| `docs/examples/` | Live server-rendered showcase images |

---

## Credits & License

- Post & X Article data powered by [FxTwitter / FixTweet](https://github.com/FixTweet/FxTwitter).
- Local preview export uses [modern-screenshot](https://github.com/qq15725/modern-screenshot) (MIT).
- Released under the **MIT License** — see [LICENSE](LICENSE).
