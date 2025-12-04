# MongoDB 安装指南

由于 Command Line Tools 版本问题，有以下几种安装 MongoDB 的方法：

## 方法1: 更新 Command Line Tools（推荐）

```bash
# 1. 删除旧版本
sudo rm -rf /Library/Developer/CommandLineTools

# 2. 重新安装
sudo xcode-select --install

# 3. 等待安装完成后，重新安装 MongoDB
brew install mongodb-community@7.0

# 4. 启动 MongoDB
brew services start mongodb-community@7.0
```

## 方法2: 安装 Docker Desktop

```bash
# 1. 使用 Homebrew 安装 Docker Desktop
brew install --cask docker

# 2. 打开 Docker Desktop 应用
open -a Docker

# 3. 等待 Docker 启动完成

# 4. 使用 Docker 启动 MongoDB
docker run -d \
  --name mongodb \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  mongo:7.0

# 5. 验证 MongoDB 运行
docker ps
```

## 方法3: 手动下载安装

1. 访问 MongoDB 官网: https://www.mongodb.com/try/download/community
2. 选择 macOS 版本
3. 下载并安装
4. 手动启动 MongoDB

## 方法4: 使用在线 MongoDB（临时方案）

可以使用 MongoDB Atlas（免费）：
1. 访问: https://www.mongodb.com/cloud/atlas
2. 创建免费账号
3. 创建免费集群
4. 获取连接字符串
5. 在 `.env` 文件中配置连接字符串

## 当前状态

✅ **Redis**: 已安装并运行
❌ **MongoDB**: 需要安装

## 临时解决方案：修改后端使用 SQLite

如果暂时无法安装 MongoDB，可以临时使用 SQLite：

```bash
cd backend
npm install better-sqlite3
```

然后修改数据库配置使用 SQLite。

## 推荐方案

**最简单**: 安装 Docker Desktop（方法2）
- 优点：一键启动、易于管理、隔离环境
- 缺点：需要下载约 500MB

**最稳定**: 更新 Command Line Tools（方法1）
- 优点：原生安装、性能最好
- 缺点：需要 sudo 权限
