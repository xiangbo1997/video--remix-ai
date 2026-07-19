# 后端服务 Dockerfile
# 说明：tsc 的 ESM 产物缺少 .js 扩展名无法直接由 node 运行，
# 因此生产环境使用 tsx 直接运行 TypeScript 源码（与开发环境一致，行为可预期）。
# 基础镜像用 debian-slim 而非 alpine：@ffmpeg-installer 的 linux-x64 二进制依赖 glibc。
FROM node:20-bookworm-slim

WORKDIR /app

# edge-tts 提供免费 TTS 配音能力（可选依赖，缺失时代码自动降级）
# fontconfig + fonts-noto-cjk：字幕烧录走 libass/fontconfig，镜像内必须有中文字体，否则中文渲染为方框
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip \
    fontconfig fonts-noto-cjk \
    && pip3 install --no-cache-dir --break-system-packages edge-tts \
    && rm -rf /var/lib/apt/lists/*

# 先装依赖以利用构建缓存
COPY package*.json ./
RUN npm ci

# 复制源代码
COPY . .

# 创建运行时目录
RUN mkdir -p uploads/videos uploads/thumbnails uploads/music \
    outputs/videos outputs/thumbnails outputs/audio outputs/frames logs

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

# 健康检查（后端在根路径提供 /health）
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

CMD ["npx", "tsx", "src/server.ts"]
