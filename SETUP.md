# 项目启动指南

## 📋 前置要求

- Node.js 18+
- Python 3.10+
- MongoDB 7.0+
- Redis 7.0+
- Docker (可选)

## 🚀 快速启动

### 1. 克隆项目并安装依赖

```bash
cd /Users/shamoyulvren/Documents/win

# 安装前端依赖
cd frontend
npm install

# 安装后端依赖
cd ../backend
npm install

# 安装Python依赖
cd ../video-processor
pip install -r requirements.txt

cd ../ai-service
pip install -r requirements.txt
```

### 2. 配置环境变量

```bash
cd /Users/shamoyulvren/Documents/win

# 复制环境变量模板
cp .env.example .env

# 编辑.env文件（可选，使用默认配置即可）
```

### 3. 启动数据库

```bash
# 使用Docker启动MongoDB和Redis
docker-compose up -d mongodb redis

# 等待数据库启动
sleep 5
```

### 4. 初始化数据库（创建默认账号）

```bash
cd backend
npm run seed
```

**默认账号**：
- 👤 **管理员**: `admin@videoremix.ai` / `admin123`
- 👤 **测试用户**: `test@example.com` / `test123`

### 5. 启动服务

#### 方式1: 使用启动脚本（推荐）

```bash
cd /Users/shamoyulvren/Documents/win
chmod +x scripts/dev.sh
./scripts/dev.sh
```

#### 方式2: 手动启动各服务

```bash
# 终端1: 启动后端
cd backend
npm run dev

# 终端2: 启动前端
cd frontend
npm run dev

# 终端3: 启动视频处理服务（可选）
cd video-processor
python main.py

# 终端4: 启动AI服务（可选）
cd ai-service
python main.py
```

### 6. 访问应用

- 🌐 **前端**: http://localhost:5173
- 🔧 **后端API**: http://localhost:3000
- 🎬 **视频处理服务**: http://localhost:8001
- 🤖 **AI服务**: http://localhost:8002

## 🧪 测试登录

1. 打开浏览器访问 http://localhost:5173
2. 点击"立即登录"
3. 使用默认账号登录：
   - 邮箱: `admin@videoremix.ai`
   - 密码: `admin123`

## 📝 开发说明

### 后端开发

```bash
cd backend

# 开发模式（热重载）
npm run dev

# 构建
npm run build

# 生产模式
npm start

# 重新初始化数据库
npm run seed
```

### 前端开发

```bash
cd frontend

# 开发模式
npm run dev

# 构建
npm run build

# 预览构建结果
npm run preview
```

### Python服务开发

```bash
# 视频处理服务
cd video-processor
python main.py

# AI服务
cd ai-service
python main.py
```

## 🐳 Docker部署

```bash
# 构建并启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

## 🔧 常见问题

### 1. MongoDB连接失败

确保MongoDB正在运行：
```bash
docker-compose ps mongodb
```

### 2. Redis连接失败

确保Redis正在运行：
```bash
docker-compose ps redis
```

### 3. 端口被占用

修改`.env`文件中的端口配置：
```
BACKEND_PORT=3001
FRONTEND_PORT=5174
```

### 4. 忘记默认密码

重新运行种子脚本：
```bash
cd backend
npm run seed
```

## 📚 API文档

启动后端后，访问：
- Swagger文档: http://localhost:3000/api-docs (待实现)
- 健康检查: http://localhost:3000/health

## 🎯 下一步

1. 登录系统
2. 上传测试视频
3. 创建第一个任务
4. 查看处理结果

## 💡 提示

- 开发环境使用免费的Ollama作为默认AI服务
- 管理员账号拥有无限配额
- 测试用户为免费版，每月3次任务
