# Video Remix AI - 视频二次剪辑AI工具

一个基于AI的智能视频二次剪辑工具，帮助内容创作者快速生成高质量的短视频内容。

## 🚀 项目特性

- **智能精彩片段识别**: 基于AI的场景分析、音频高潮检测
- **一键混剪**: 自动混剪多个视频的精彩片段
- **二创效果**: 调色滤镜、转场效果、背景音乐、AI配音
- **多比例输出**: 支持9:16、16:9、1:1等多种比例
- **实时进度**: WebSocket实时推送处理进度
- **模板市场**: 预设模板，快速创建
- **成本控制**: 多AI服务支持，成本透明

## 📁 项目结构

```
video-remix-ai/
├── frontend/              # React + TypeScript 前端
├── backend/               # Node.js + Express 后端API
├── video-processor/       # Python + FastAPI 视频处理服务
├── ai-service/            # Python + FastAPI AI服务
├── shared/                # 共享类型定义
├── docs/                  # 文档
├── docker/                # Docker配置
└── scripts/               # 部署和工具脚本
```

## 🛠️ 技术栈

### 前端
- React 18 + TypeScript
- Vite
- TailwindCSS + shadcn/ui
- Zustand (状态管理)
- React Query (数据获取)
- Socket.IO Client (实时通信)

### 后端
- Node.js + Express + TypeScript
- MongoDB + Mongoose
- Redis
- JWT认证
- Socket.IO (WebSocket)

### 视频处理
- Python + FastAPI
- FFmpeg
- MoviePy
- OpenCV
- Celery + Redis

### AI服务
- OpenAI GPT-4
- Claude
- Ollama (本地)
- DeepSeek
- Qwen

## 🚦 快速开始

### 前置要求

- Node.js 18+
- Python 3.10+
- MongoDB 7.0+
- Redis 7.0+
- FFmpeg
- Docker (可选)

### 安装依赖

```bash
# 安装前端依赖
cd frontend
npm install

# 安装后端依赖
cd ../backend
npm install

# 安装Python服务依赖
cd ../video-processor
pip install -r requirements.txt

cd ../ai-service
pip install -r requirements.txt
```

### 配置环境变量

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑.env文件，填入必要的配置
```

### 启动开发环境

```bash
# 启动MongoDB和Redis (使用Docker)
docker-compose up -d mongodb redis

# 启动后端API
cd backend
npm run dev

# 启动视频处理服务
cd video-processor
uvicorn main:app --reload --port 8001

# 启动AI服务
cd ai-service
uvicorn main:app --reload --port 8002

# 启动前端
cd frontend
npm run dev
```

访问 http://localhost:5173

## 📚 文档

- [需求分析文档](./01-需求分析文档.md)
- [产品设计补充文档](./02-产品设计补充文档.md)
- [技术架构设计文档](./03-技术架构设计文档.md)
- [数据库设计文档](./04-数据库设计文档.md)
- [API接口规范文档](./05-API接口规范文档.md)
- [UI界面设计文档](./06-UI界面设计文档.md)

## 🐳 Docker部署

```bash
# 构建镜像
docker-compose build

# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f
```

## 📝 开发规范

- 代码风格: ESLint + Prettier
- Git提交: Conventional Commits
- 分支策略: Git Flow
- 代码审查: Pull Request

## 🧪 测试

```bash
# 前端测试
cd frontend
npm run test

# 后端测试
cd backend
npm run test

# Python服务测试
cd video-processor
pytest
```

## 📄 License

MIT License

## 👥 贡献者

欢迎贡献代码！请阅读 [CONTRIBUTING.md](./CONTRIBUTING.md)

## 📞 联系方式

- 官网: https://videoremix.ai
- 邮箱: support@videoremix.ai
- Discord: https://discord.gg/videoremix

# video--remix-ai
