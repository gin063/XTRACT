FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    TZ=Asia/Shanghai

# 安装中文字体、彩色 Emoji 以及 Chromium 运行依赖
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-noto-cjk \
    fonts-noto-color-emoji \
    ca-certificates \
    tzdata \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY server/package.json ./
RUN npm install --omit=dev && npx playwright install chromium --with-deps

# 补齐 Inter 可变字体与 Noto CJK 全字重，再装 Noto Sans SC 可变字体（提供真正的 600 SemiBold / 800 ExtraBold）
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-inter-variable \
    fonts-noto-cjk-extra \
    curl \
    && mkdir -p /usr/local/share/fonts/noto \
    && curl -fsSL "https://github.com/google/fonts/raw/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf" -o /usr/local/share/fonts/noto/NotoSansSC-VF.ttf \
    && fc-cache -f \
    && rm -rf /var/lib/apt/lists/*

COPY server/server.mjs ./
COPY x-card.js ./

EXPOSE 8780
CMD ["node", "server.mjs"]
