# 🚀 Video Remix AI - 快速启动指南

## ✅ 当前状态

- ✅ **Docker Desktop**: 已安装
- ✅ **Redis**: 已安装并运行
- ⏳ **Docker**: 正在启动中

## 📋 启动步骤

### 1. 重新打开终端

Docker 命令需要重新加载环境变量，请：
1. 关闭当前终端
2. 重新打开终端
3. 进入项目目录

```bash
cd /Users/shamoyulvren/Documents/win
```

### 2. 验证 Docker 已启动

```bash
# 检查 Docker 状态
./scripts/check-docker.sh

# 应该看到:
# ✅ Docker Desktop 已安装
# ✅ Docker 正在运行
```

如果 Docker 未运行，等待约30秒后重试。

### 3. 一键启动所有服务

```bash
./scripts/start-dev.sh
```

这个脚本会自动：
- ✅ 检查 Docker 是否运行
- ✅ 启动 MongoDB 容器
- ✅ 检查 Redis 状态
- ✅ 初始化数据库（创建默认账号）
- ✅ 启动后端服务
- ✅ 启动前端服务

### 4. 访问应用

启动成功后，访问：
- 🌐 **前端**: http://localhost:5173
- 🔧 **后端**: http://localhost:3000

### 5. 登录测试

使用默认管理员账号：
- 📧 **邮箱**: `admin@videoremix.ai`
- 🔑 **密码**: `admin123`

---

## 🛑 停止服务

```bash
./scripts/stop-dev.sh
```

---

## 🔧 手动启动（如果自动脚本失败）

### 步骤1: 启动 MongoDB

```bash
# 启动 MongoDB 容器
docker run -d --name mongodb -p 27017:27017 mongo:7.0

# 验证
docker ps
```

### 步骤2: 初始化数据库

```bash
cd backend
npm install
npm run seed
```

### 步骤3: 启动后端

```bash
# 在 backend 目录
npm run dev
```

### 步骤4: 启动前端（新终端）

```bash
cd frontend
npm install
npm run dev
```

---

## ❓ 常见问题

### Q1: Docker 命令找不到

**解决**: 重新打开终端，或运行：
```bash
source ~/.zshrc
```

### Q2: Docker Desktop 未启动

**解决**: 
```bash
open -a Docker
# 等待30秒
```

### Q3: 端口被占用

**解决**: 
```bash
# 查看占用端口的进程
lsof -i :3000  # 后端
lsof -i :5173  # 前端
lsof -i :27017 # MongoDB

# 杀死进程
kill -9 <PID>
```

### Q4: MongoDB 连接失败

**解决**: 
```bash
# 检查 MongoDB 容器
docker ps

# 重启 MongoDB
docker restart mongodb
```

---

## 📚 更多文档

- `README.md` - 项目概述
- `SETUP.md` - 详细安装指南
- `TROUBLESHOOTING.md` - 故障排查
- `PROJECT_STRUCTURE.md` - 项目结构

---

## 🎯 下一步

1. ✅ 启动开发环境
2. ✅ 登录系统
3. 🔨 开始开发功能
4. 📝 查看开发文档

---

## 💡 提示

- 首次启动会自动安装依赖，可能需要几分钟
- 日志文件保存在 `logs/` 目录
- 使用 `Ctrl+C` 可以停止单个服务
- 使用 `./scripts/stop-dev.sh` 停止所有服务

---

**准备好了吗？重新打开终端，然后运行：**

```bash
cd /Users/shamoyulvren/Documents/win
./scripts/start-dev.sh
```

🎉 祝开发愉快！
