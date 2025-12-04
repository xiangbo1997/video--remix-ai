# 🚀 部署指南

## 📋 目录
- [环境要求](#环境要求)
- [本地部署](#本地部署)
- [Docker部署](#docker部署)
- [生产环境部署](#生产环境部署)
- [环境变量配置](#环境变量配置)
- [常见问题](#常见问题)

---

## 环境要求

### 最低要求
- **Node.js**: 18.x 或更高
- **MongoDB**: 6.0 或更高
- **Redis**: 6.0 或更高
- **Docker**: 20.10+ (可选)
- **Docker Compose**: 2.0+ (可选)

### 推荐配置
- **CPU**: 2核心或更多
- **内存**: 4GB或更多
- **存储**: 20GB或更多

---

## 本地部署

### 1. 克隆项目
```bash
git clone <repository-url>
cd video-remix-ai
```

### 2. 安装依赖
```bash
# 后端
cd backend
npm install

# 前端
cd ../frontend
npm install
```

### 3. 配置环境变量
```bash
# 复制环境变量模板
cp .env.example .env

# 编辑环境变量
nano .env
```

### 4. 启动MongoDB和Redis
```bash
# 使用Docker
docker-compose up -d mongodb redis

# 或手动启动
mongod --dbpath /path/to/data
redis-server
```

### 5. 初始化数据库
```bash
cd backend
npm run seed
```

### 6. 启动服务
```bash
# 终端1: 启动后端
cd backend
npm run dev

# 终端2: 启动前端
cd frontend
npm run dev
```

### 7. 访问应用
- 前端: http://localhost:5173
- 后端: http://localhost:3000
- 默认账号: admin@videoremix.ai / admin123

---

## Docker部署

### 开发环境
```bash
# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

### 生产环境
```bash
# 使用生产配置
docker-compose -f docker-compose.prod.yml up -d

# 查看状态
docker-compose -f docker-compose.prod.yml ps

# 查看日志
docker-compose -f docker-compose.prod.yml logs -f backend

# 停止服务
docker-compose -f docker-compose.prod.yml down
```

---

## 生产环境部署

### 方案1: Docker部署（推荐）

#### 1. 准备环境变量
```bash
# 复制生产环境配置
cp .env.production .env

# 编辑配置
nano .env
```

#### 2. 构建镜像
```bash
# 构建后端
cd backend
docker build -t videoremix-backend:latest .

# 构建前端
cd ../frontend
docker build -t videoremix-frontend:latest .
```

#### 3. 启动服务
```bash
docker-compose -f docker-compose.prod.yml up -d
```

#### 4. 初始化数据
```bash
docker-compose -f docker-compose.prod.yml exec backend npm run seed
```

#### 5. 配置SSL（可选）
```bash
# 使用Let's Encrypt
certbot --nginx -d yourdomain.com
```

### 方案2: 传统部署

#### 1. 安装依赖
```bash
# 后端
cd backend
npm ci --only=production

# 前端
cd ../frontend
npm ci
```

#### 2. 构建前端
```bash
cd frontend
npm run build
```

#### 3. 配置Nginx
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # 前端
    location / {
        root /path/to/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # API代理
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket
    location /socket.io {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

#### 4. 使用PM2管理进程
```bash
# 安装PM2
npm install -g pm2

# 启动后端
cd backend
pm2 start dist/server.js --name videoremix-backend

# 保存配置
pm2 save

# 设置开机启动
pm2 startup
```

---

## 环境变量配置

### 必需变量
```bash
# 数据库
MONGODB_URI=mongodb://username:password@host:27017/videoremix
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT密钥（必须修改）
JWT_SECRET=your_secret_key_min_32_characters
JWT_REFRESH_SECRET=your_refresh_secret_key_min_32_characters

# CORS
CORS_ORIGIN=https://yourdomain.com
```

### 可选变量
```bash
# 文件上传
MAX_FILE_SIZE=2147483648
UPLOAD_DIR=./uploads

# 日志
LOG_LEVEL=info

# 邮件
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_password

# 对象存储
OSS_ENDPOINT=
OSS_ACCESS_KEY_ID=
OSS_ACCESS_KEY_SECRET=
OSS_BUCKET=

# AI服务
OPENAI_API_KEY=
CLAUDE_API_KEY=
```

---

## 性能优化

### 1. 前端优化
```bash
# 启用生产构建
npm run build

# 启用Gzip压缩（Nginx）
gzip on;
gzip_types text/plain text/css application/json application/javascript;

# 启用缓存
location ~* \.(js|css|png|jpg|jpeg|gif|ico)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

### 2. 后端优化
```bash
# 使用集群模式
pm2 start dist/server.js -i max

# 启用Redis缓存
# 已在代码中实现

# 数据库索引
# 已在模型中定义
```

### 3. 数据库优化
```bash
# MongoDB索引
db.users.createIndex({ email: 1 }, { unique: true })
db.videos.createIndex({ userId: 1, createdAt: -1 })
db.tasks.createIndex({ userId: 1, status: 1 })

# Redis持久化
# 编辑redis.conf
save 900 1
save 300 10
save 60 10000
```

---

## 监控和日志

### 1. 应用监控
```bash
# 使用PM2监控
pm2 monit

# 查看日志
pm2 logs videoremix-backend

# 查看状态
pm2 status
```

### 2. Docker监控
```bash
# 查看容器状态
docker-compose ps

# 查看资源使用
docker stats

# 查看日志
docker-compose logs -f
```

### 3. 日志管理
```bash
# 日志位置
backend/logs/error.log
backend/logs/combined.log

# 日志轮转（使用logrotate）
/path/to/logs/*.log {
    daily
    rotate 7
    compress
    delaycompress
    notifempty
    create 0644 user group
}
```

---

## 备份策略

### 1. 数据库备份
```bash
# MongoDB备份
mongodump --uri="mongodb://user:pass@host:27017/videoremix" --out=/backup/mongo/$(date +%Y%m%d)

# 自动备份脚本
#!/bin/bash
BACKUP_DIR="/backup/mongo"
DATE=$(date +%Y%m%d)
mongodump --uri="$MONGODB_URI" --out="$BACKUP_DIR/$DATE"
find $BACKUP_DIR -type d -mtime +7 -exec rm -rf {} +
```

### 2. 文件备份
```bash
# 备份上传文件
tar -czf uploads_$(date +%Y%m%d).tar.gz backend/uploads/

# 同步到远程
rsync -avz backend/uploads/ user@backup-server:/backup/uploads/
```

### 3. Redis备份
```bash
# Redis持久化
redis-cli BGSAVE

# 复制RDB文件
cp /var/lib/redis/dump.rdb /backup/redis/dump_$(date +%Y%m%d).rdb
```

---

## 安全建议

### 1. 环境变量
- ✅ 使用强密码（至少32字符）
- ✅ 不要提交.env文件到Git
- ✅ 定期更换密钥

### 2. 网络安全
- ✅ 使用HTTPS（SSL证书）
- ✅ 配置防火墙
- ✅ 限制数据库访问

### 3. 应用安全
- ✅ 定期更新依赖
- ✅ 启用CORS限制
- ✅ 实现速率限制
- ✅ 定期备份数据

---

## 常见问题

### Q1: 端口被占用
```bash
# 查找占用端口的进程
lsof -i :3000
lsof -i :5173

# 杀死进程
kill -9 <PID>
```

### Q2: MongoDB连接失败
```bash
# 检查MongoDB状态
systemctl status mongod

# 检查连接字符串
mongo "mongodb://user:pass@host:27017/videoremix"

# 查看日志
tail -f /var/log/mongodb/mongod.log
```

### Q3: Redis连接失败
```bash
# 检查Redis状态
systemctl status redis

# 测试连接
redis-cli ping

# 查看日志
tail -f /var/log/redis/redis-server.log
```

### Q4: 前端构建失败
```bash
# 清除缓存
rm -rf node_modules package-lock.json
npm install

# 检查Node版本
node -v  # 应该 >= 18

# 增加内存限制
NODE_OPTIONS=--max_old_space_size=4096 npm run build
```

### Q5: Docker容器无法启动
```bash
# 查看容器日志
docker-compose logs backend

# 检查容器状态
docker-compose ps

# 重建容器
docker-compose down
docker-compose up -d --build
```

---

## 健康检查

### 1. 后端健康检查
```bash
curl http://localhost:3000/health
```

### 2. 前端健康检查
```bash
curl http://localhost:5173
```

### 3. 数据库健康检查
```bash
# MongoDB
mongo --eval "db.adminCommand('ping')"

# Redis
redis-cli ping
```

---

## 扩展部署

### 水平扩展
```bash
# 使用PM2集群
pm2 start dist/server.js -i 4

# 使用Docker Swarm
docker swarm init
docker stack deploy -c docker-compose.prod.yml videoremix
```

### 负载均衡
```nginx
upstream backend {
    server backend1:3000;
    server backend2:3000;
    server backend3:3000;
}

server {
    location /api {
        proxy_pass http://backend;
    }
}
```

---

## 联系支持

如有问题，请：
1. 查看文档
2. 检查日志
3. 提交Issue
4. 联系技术支持

---

**最后更新**: 2025-12-01
**版本**: v1.0.0
