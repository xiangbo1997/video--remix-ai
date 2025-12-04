# 项目结构说明

## 📁 目录结构

```
video-remix-ai/
├── frontend/                      # React前端应用
│   ├── src/
│   │   ├── components/           # 可复用组件
│   │   │   ├── ui/              # 基础UI组件 (Button, Input, Card等)
│   │   │   ├── layout/          # 布局组件 (Header, Sidebar等)
│   │   │   └── features/        # 功能组件 (VideoUpload, TaskCard等)
│   │   ├── pages/               # 页面组件
│   │   │   ├── Dashboard.tsx
│   │   │   ├── CreateTask.tsx
│   │   │   ├── TaskList.tsx
│   │   │   ├── TaskDetail.tsx
│   │   │   ├── VideoLibrary.tsx
│   │   │   ├── TemplateMarket.tsx
│   │   │   ├── Settings.tsx
│   │   │   └── auth/
│   │   │       ├── Login.tsx
│   │   │       └── Register.tsx
│   │   ├── layouts/             # 布局容器
│   │   │   ├── MainLayout.tsx
│   │   │   └── AuthLayout.tsx
│   │   ├── stores/              # Zustand状态管理
│   │   │   ├── authStore.ts
│   │   │   ├── taskStore.ts
│   │   │   └── uiStore.ts
│   │   ├── hooks/               # 自定义Hooks
│   │   │   ├── useAuth.ts
│   │   │   ├── useWebSocket.ts
│   │   │   └── useUpload.ts
│   │   ├── services/            # API服务
│   │   │   ├── api.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── video.service.ts
│   │   │   ├── task.service.ts
│   │   │   └── websocket.service.ts
│   │   ├── utils/               # 工具函数
│   │   │   ├── format.ts
│   │   │   ├── validation.ts
│   │   │   └── constants.ts
│   │   ├── types/               # TypeScript类型定义
│   │   │   ├── user.types.ts
│   │   │   ├── video.types.ts
│   │   │   └── task.types.ts
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── public/
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── tailwind.config.js
│
├── backend/                       # Node.js后端API
│   ├── src/
│   │   ├── config/               # 配置文件
│   │   │   ├── database.ts
│   │   │   ├── redis.ts
│   │   │   └── jwt.ts
│   │   ├── models/               # Mongoose数据模型
│   │   │   ├── User.model.ts
│   │   │   ├── Video.model.ts
│   │   │   ├── Task.model.ts
│   │   │   ├── Template.model.ts
│   │   │   ├── Music.model.ts
│   │   │   ├── Subscription.model.ts
│   │   │   └── Payment.model.ts
│   │   ├── routes/               # 路由定义
│   │   │   ├── auth.routes.ts
│   │   │   ├── user.routes.ts
│   │   │   ├── video.routes.ts
│   │   │   ├── task.routes.ts
│   │   │   ├── template.routes.ts
│   │   │   ├── music.routes.ts
│   │   │   ├── subscription.routes.ts
│   │   │   └── analytics.routes.ts
│   │   ├── controllers/          # 控制器
│   │   │   ├── auth.controller.ts
│   │   │   ├── user.controller.ts
│   │   │   ├── video.controller.ts
│   │   │   ├── task.controller.ts
│   │   │   └── ...
│   │   ├── services/             # 业务逻辑
│   │   │   ├── auth.service.ts
│   │   │   ├── video.service.ts
│   │   │   ├── task.service.ts
│   │   │   ├── payment.service.ts
│   │   │   └── ...
│   │   ├── middleware/           # 中间件
│   │   │   ├── auth.middleware.ts
│   │   │   ├── validation.middleware.ts
│   │   │   ├── rateLimit.middleware.ts
│   │   │   ├── errorHandler.ts
│   │   │   └── notFoundHandler.ts
│   │   ├── utils/                # 工具函数
│   │   │   ├── logger.ts
│   │   │   ├── jwt.ts
│   │   │   ├── encryption.ts
│   │   │   └── validators.ts
│   │   ├── types/                # TypeScript类型
│   │   │   └── index.ts
│   │   └── server.ts             # 入口文件
│   ├── package.json
│   └── tsconfig.json
│
├── video-processor/               # Python视频处理服务
│   ├── routes/                   # FastAPI路由
│   │   ├── video_routes.py
│   │   └── task_routes.py
│   ├── services/                 # 业务逻辑
│   │   ├── video_analyzer.py    # 视频分析
│   │   ├── clip_extractor.py    # 片段提取
│   │   ├── video_mixer.py       # 视频混剪
│   │   ├── effect_processor.py  # 特效处理
│   │   └── renderer.py          # 渲染输出
│   ├── tasks/                    # Celery任务
│   │   ├── __init__.py
│   │   ├── video_tasks.py
│   │   └── celery_app.py
│   ├── utils/                    # 工具函数
│   │   ├── ffmpeg_utils.py
│   │   ├── opencv_utils.py
│   │   └── file_utils.py
│   ├── models/                   # Pydantic模型
│   │   └── schemas.py
│   ├── main.py                   # 入口文件
│   ├── config.py                 # 配置
│   └── requirements.txt
│
├── ai-service/                    # Python AI服务
│   ├── routes/                   # FastAPI路由
│   │   └── ai_routes.py
│   ├── services/                 # AI服务集成
│   │   ├── openai_service.py
│   │   ├── claude_service.py
│   │   ├── ollama_service.py
│   │   ├── deepseek_service.py
│   │   ├── qwen_service.py
│   │   └── tts_service.py
│   ├── utils/                    # 工具函数
│   │   ├── prompt_builder.py
│   │   └── cost_calculator.py
│   ├── models/                   # Pydantic模型
│   │   └── schemas.py
│   ├── main.py                   # 入口文件
│   ├── config.py                 # 配置
│   └── requirements.txt
│
├── shared/                        # 共享代码
│   └── types/                    # 共享类型定义
│       ├── user.types.ts
│       ├── video.types.ts
│       └── task.types.ts
│
├── docker/                        # Docker配置
│   ├── backend/
│   │   └── Dockerfile
│   ├── frontend/
│   │   └── Dockerfile
│   ├── video-processor/
│   │   └── Dockerfile
│   ├── ai-service/
│   │   └── Dockerfile
│   └── nginx/
│       ├── nginx.conf
│       └── ssl/
│
├── scripts/                       # 脚本工具
│   ├── dev.sh                    # 开发环境启动
│   ├── build.sh                  # 构建脚本
│   ├── deploy.sh                 # 部署脚本
│   └── init-mongo.js             # MongoDB初始化
│
├── docs/                          # 文档
│   ├── 01-需求分析文档.md
│   ├── 02-产品设计补充文档.md
│   ├── 03-技术架构设计文档.md
│   ├── 04-数据库设计文档.md
│   ├── 05-API接口规范文档.md
│   └── 06-UI界面设计文档.md
│
├── .env.example                   # 环境变量模板
├── .gitignore
├── docker-compose.yml
├── README.md
└── PROJECT_STRUCTURE.md
```

## 🔧 技术栈

### 前端
- **框架**: React 18 + TypeScript
- **构建工具**: Vite
- **样式**: TailwindCSS + shadcn/ui
- **状态管理**: Zustand
- **数据获取**: React Query
- **路由**: React Router v6
- **实时通信**: Socket.IO Client
- **图标**: Lucide React
- **图表**: Recharts
- **动画**: Lottie React

### 后端
- **运行时**: Node.js 18+
- **框架**: Express + TypeScript
- **数据库**: MongoDB + Mongoose
- **缓存**: Redis + ioredis
- **认证**: JWT + bcryptjs
- **验证**: Joi
- **WebSocket**: Socket.IO
- **日志**: Winston
- **任务队列**: Bull

### 视频处理
- **语言**: Python 3.10+
- **框架**: FastAPI
- **视频处理**: FFmpeg, MoviePy, OpenCV
- **任务队列**: Celery + Redis
- **日志**: Loguru

### AI服务
- **语言**: Python 3.10+
- **框架**: FastAPI
- **AI集成**: OpenAI, Claude, Ollama, DeepSeek, Qwen
- **HTTP客户端**: httpx, aiohttp

## 🚀 快速开始

### 1. 克隆项目
```bash
git clone <repository-url>
cd video-remix-ai
```

### 2. 配置环境变量
```bash
cp .env.example .env
# 编辑.env文件，填入必要配置
```

### 3. 启动开发环境
```bash
# 方式1: 使用启动脚本 (推荐)
chmod +x scripts/dev.sh
./scripts/dev.sh

# 方式2: 使用Docker Compose
docker-compose up -d

# 方式3: 手动启动各服务
# 启动数据库
docker-compose up -d mongodb redis

# 启动后端
cd backend && npm install && npm run dev

# 启动视频处理服务
cd video-processor && pip install -r requirements.txt && python main.py

# 启动Celery Worker
cd video-processor && celery -A tasks worker --loglevel=info

# 启动AI服务
cd ai-service && pip install -r requirements.txt && python main.py

# 启动前端
cd frontend && npm install && npm run dev
```

### 4. 访问应用
- 前端: http://localhost:5173
- 后端API: http://localhost:3000
- 视频处理服务: http://localhost:8001
- AI服务: http://localhost:8002

## 📦 部署

### Docker部署
```bash
# 构建镜像
docker-compose build

# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f
```

### 生产环境部署
参考 `scripts/deploy.sh`

## 🧪 测试

```bash
# 前端测试
cd frontend && npm run test

# 后端测试
cd backend && npm run test

# Python服务测试
cd video-processor && pytest
cd ai-service && pytest
```

## 📝 开发规范

- **代码风格**: ESLint + Prettier (JS/TS), Black + isort (Python)
- **Git提交**: Conventional Commits
- **分支策略**: Git Flow
- **代码审查**: Pull Request必须经过审查

## 🔐 安全

- JWT认证
- 密码bcrypt加密
- API密钥加密存储
- CORS配置
- Helmet安全头
- 限流保护

## 📊 监控

- 日志: Winston (Node.js), Loguru (Python)
- 错误追踪: Sentry (可选)
- 性能监控: (待实现)

## 🤝 贡献

欢迎贡献！请阅读 CONTRIBUTING.md

## 📄 许可证

MIT License
