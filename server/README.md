# XTRACT Cloud Server Deployment (Docker + Cloudflare Tunnel)

[Back to Main README](../README.md) | [中文主说明](../README.zh-CN.md)

Render high-resolution X post & X Article cards on a Linux VPS with headless Chromium and expose HTTPS via **Cloudflare Tunnel**:

- **Zero public ports**: Does not touch ports 80/443, leaves existing Nginx untouched, and hides your VPS IP.
- **Adaptive output**:
  - Standard posts & nested quotes: **4× PNG (`1760px` wide)**, auto step-down if larger than `MAX_BYTES` (`10 MB`).
  - **Full X Articles**: `540px` editorial layout, auto scale selection (`1080–1620px` wide), and `quality=92` JPEG for long multi-chart articles.
- **Universal LLM translation**: Supports Google Gemini, OpenAI, DeepSeek, xAI Grok, Anthropic Claude, OpenRouter, Ollama/vLLM, and any OpenAI-compatible API with failover & cooldown.
- **1 GB RAM VPS friendly**: `700m` RAM + `2g` swap limits, serial render queue, and automatic Chromium recovery on timeout.

---

## 1. Create a Cloudflare Tunnel

1. Open the Cloudflare Dashboard → **Zero Trust** (free tier is enough).
2. Go to **Networks → Tunnels** → **Create a tunnel** → **Cloudflared** → name it `xtract` → Save.
3. Copy the long token string after `--token` for `CF_TUNNEL_TOKEN` in `.env`.
4. Under **Routes / Public Hostname**, click **Add a public hostname**:
   - **Subdomain**: e.g. `xtract` (select your domain).
   - **Service Type**: `HTTP`
   - **URL**: `xtract:8780` (Docker internal service name).
   - Save (remove any conflicting manual A record for the same subdomain first).

---

## 2. Launch with Docker Compose

```bash
# Install Docker if needed
curl -fsSL https://get.docker.com | sh

git clone https://github.com/gin063/XTRACT.git /opt/x-card
cd /opt/x-card/server
cp .env.example .env
nano .env
```

Fill in `.env`:

- `XTRACT_TOKEN`: Random secret string used to authenticate `/render`.
- `CF_TUNNEL_TOKEN`: Token copied in step 1.
- **Translation API** (choose one, or leave empty to fall back to FxTwitter):
  - **Gemini**: Set `GEMINI_API_KEY` (and optional `GEMINI_MODEL`).
  - **Any other LLM**: Set `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` (see examples in [`.env.example`](.env.example) and [main README](../README.md#configure-your-translation-api-key-any-llm)).

Build and start (first build installs Chromium & variable fonts, ~2–5 minutes):

```bash
docker compose up -d --build
```

Verify:

```bash
curl http://127.0.0.1:8780/health
curl https://your-domain/health
# {"ok":true}
```

Useful commands:

```bash
docker compose logs -f --tail=50 xtract   # Inspect render & translation timings
docker compose up -d --build xtract       # Rebuild after editing x-card.js or server.mjs
```

---

## 3. Configure iOS Shortcuts (Zero Extra Apps)

Create a new Shortcut named `XTRACT` on your iPhone:

1. Tap the top title dropdown → **Details**, enable **Show in Share Sheet**, and set accepted input types to **URLs** and **Text**.
2. Action 1: **Get Device Details** → set to **Current Appearance** (auto Light/Dark theme).
3. Action 2 *(optional language picker)*: Add **List** with `Original`, `简体中文`, `English`, `日本語`, `繁体中文`, followed by **Choose from List**.
4. Action 3: **Get Contents of URL**:
   - URL: `https://your-domain/render`
   - Method: **`POST`**, Request Body: **`JSON`**, fields:
     - `url`: `Shortcut Input`
     - `theme`: `Current Appearance`
     - `lang`: `Chosen Item` from step 3 (or hardcode `zh-cn` / `en`, or omit)
     - `token`: your `XTRACT_TOKEN` from `.env`
5. Action 4: **Save to Photo Album** ← `Contents of URL`.
6. *(Optional)* Action 5: **Show Notification** → `Saved to Photos`.

Usage: In the X app, tap **Share → Share via… → XTRACT**. The rendered card saves straight to Photos.
