# XTRACT 服务端部署（Docker + Cloudflare Tunnel）

在 Linux VPS 上用无头 Chromium 渲染高清卡片并返回图片，通过 **Cloudflare Tunnel** 提供 HTTPS：

- **零公网端口暴露**：不占用 80/443 端口、不改动宿主机 Nginx、不暴露服务器真实 IP。
- **双模式自适应输出**：
  - 普通推文与嵌套转帖：默认 **4× 分辨率（`1760px` 宽）** 无损 PNG，超过 `MAX_BYTES`（默认 `10 MB`）自动降档。
  - **X Article 长文**：自动切换 `540px` 宽长文版式，按高度一次选定清晰度（`1080~1620px` 宽），长文自动输出 `quality=92` 高画质 JPEG 保清晰度与体积平衡。
- **Gemini 全文翻译与容灾**：配置 `GEMINI_API_KEY` 后，推文与 X Article 全文按章节并发翻译，内置多模型回退、单模型冷却与滚动别名兜底。
- **小内存友好**：容器内置 `700m` 物理内存 + `2g` swap 限额、串行渲染队列与超时自动重启保护，1 GB RAM VPS 可稳定运行。

---

## 1. 在 Cloudflare 创建 Tunnel

1. 登录 Cloudflare 控制台，进入 **Zero Trust**（免费计划即可）。
2. 进入 **Networks → Tunnels** → **Create a tunnel** → 选择 **Cloudflared** → 命名 `xtract` → 保存。
3. 复制安装命令中 `--token` 后面的长字符串，留待填入 `.env` 的 `CF_TUNNEL_TOKEN`。
4. 在 **Routes / Public Hostname** 中点击 **Add a public hostname**：
   - **Subdomain**：填入子域名（如 `xtract`），选择你的域名。
   - **Service Type**：`HTTP`
   - **URL**：`xtract:8780`（Docker 内网服务名）
   - 保存（若 DNS 中存在同名旧 A 记录，请先删除）。

---

## 2. 启动容器

在 VPS 上拉取代码并配置环境变量（需已安装 Docker 与 Docker Compose）：

```bash
# 如尚未安装 Docker
curl -fsSL https://get.docker.com | sh

git clone https://github.com/gin063/XTRACT.git /opt/x-card
cd /opt/x-card/server
cp .env.example .env
nano .env
```

在 `.env` 中填入：

- `XTRACT_TOKEN`：自定义随机长密钥（用于接口鉴权）。
- `CF_TUNNEL_TOKEN`：步骤 1 复制的 Tunnel Token。
- `GEMINI_API_KEY`（可选）：Google AI Studio API Key；填入后开启翻译直连 Gemini，支持推文与 X Article 全文翻译。
- `GEMINI_MODEL`（可选）：逗号分隔的模型优先级链，默认 `gemini-3.5-flash-lite,gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest`。

构建并后台启动（首次构建含 Chromium 与中文字体，约 2~5 分钟）：

```bash
docker compose up -d --build
```

验证服务健康：

```bash
# 本机检查
curl http://127.0.0.1:8780/health

# 公网域名检查（返回 {"ok":true}）
curl https://你的域名/health
```

常用运维命令：

```bash
docker compose logs -f --tail=50 xtract   # 查看渲染与翻译耗时日志
docker compose up -d --build xtract       # 更新代码后重建生效
```

---

## 3. 配置 iOS 原生快捷指令（免 Scriptable）

在 iPhone「快捷指令」App 新建快捷指令 `XTRACT`：

1. 点顶部名称旁下拉箭头 → **详细信息**，开启 **「在共享表单中显示」**；接收类型勾选 **URL** 和 **文本**。
2. 动作 1：**「获取设备详细信息」** → 改为 **当前外观**（自动匹配浅色/深色主题）。
3. 动作 2（可选，语言选择菜单）：添加 **「列表」** 填入 `保留原文`、`简体中文`、`English`、`日本語`、`繁体中文`，接着添加 **「从列表中选择」**。
4. 动作 3：**「获取 URL 内容」**（`Get Contents of URL`）：
   - URL：`https://你的域名/render`
   - 方法：**`POST`**，请求体：**`JSON`**，添加字段：
     - `url`：`快捷指令输入`
     - `theme`：`当前外观`
     - `lang`：上一步的 `已选项目`（如不需要弹窗，可固定填 `zh-cn` 或留空）
     - `token`：`.env` 中设置的 `XTRACT_TOKEN`
5. 动作 4：**「保存到相簿」**，输入接上一步「URL 的内容」。
6. （可选）动作 5：**「显示通知」**，内容填 `已存入相册`。

使用：在 X App 打开任意帖子或 X Article → 点分享 → **通过…分享** → **XTRACT**，等待数秒自动存入相册。
