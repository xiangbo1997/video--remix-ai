# 🔧 前端代理配置说明

## ✅ 已完成配置

### 1. Vite 代理配置

`frontend/vite.config.ts` 已配置代理：

```typescript
server: {
  port: 5173,
  proxy: {
    '/api': {
      target: 'http://localhost:3000',
      changeOrigin: true,
    },
    '/socket.io': {
      target: 'http://localhost:3000',
      ws: true,
    },
  },
}
```

### 2. API 配置

`frontend/src/services/api.ts` 已修改为使用相对路径：

```typescript
// 开发环境: /api/v1 -> http://localhost:3000/api/v1 (通过 Vite 代理)
const API_BASE_URL = '/api/v1'
```

### 3. 后端 CORS 配置

`backend/src/server.ts` 已优化 CORS 配置，支持多个端口：
- `http://localhost:5173`
- `http://localhost:5174`
- `http://127.0.0.1:5173`
- `http://127.0.0.1:5174`

---

## 🎯 工作原理

### 开发环境

```
浏览器 (localhost:5174)
    ↓ 发送请求: /api/v1/auth/login
Vite Dev Server (localhost:5174)
    ↓ 代理转发: http://localhost:3000/api/v1/auth/login
后端 API (localhost:3000)
    ↓ 返回响应
浏览器
```

**优点**：
- ✅ 无跨域问题（同源请求）
- ✅ 无需配置 CORS
- ✅ 开发体验更好

### 生产环境

生产环境需要配置环境变量：

```bash
# .env.production
VITE_API_URL=https://api.yourdomain.com/api/v1
```

或者使用 Nginx 反向代理：

```nginx
location /api {
    proxy_pass http://backend:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
```

---

## 🧪 测试代理

### 1. 重启前端

前端代码已更新，需要重启：

```bash
# 停止前端 (Ctrl+C)
cd /Users/shamoyulvren/Documents/win/frontend
npm run dev
```

### 2. 测试登录

访问 http://localhost:5173 或 http://localhost:5174

使用默认账号：
- 📧 邮箱: `admin@videoremix.ai`
- 🔑 密码: `admin123`

### 3. 查看 Network

打开浏览器开发者工具 (F12) → Network 标签

登录时应该看到：
- 请求地址: `/api/v1/auth/login` (相对路径)
- 状态: `200 OK`
- 无 CORS 错误

---

## 📝 请求流程示例

### 登录请求

```javascript
// 前端代码
api.post('/auth/login', { email, password })

// 实际请求
// 浏览器发送: http://localhost:5174/api/v1/auth/login
// Vite 代理到: http://localhost:3000/api/v1/auth/login
```

### WebSocket 连接

```javascript
// 前端代码
const socket = io()

// 实际连接
// 浏览器连接: ws://localhost:5174/socket.io
// Vite 代理到: ws://localhost:3000/socket.io
```

---

## 🔍 调试技巧

### 查看代理日志

Vite 会在终端显示代理请求：

```
[vite] http proxy: /api/v1/auth/login -> http://localhost:3000/api/v1/auth/login
```

### 检查请求头

开发者工具 → Network → 选择请求 → Headers

应该看到：
- Request URL: `http://localhost:5174/api/v1/auth/login`
- Referer: `http://localhost:5174/`

### 后端日志

后端会记录所有请求：

```
2025-12-01 18:XX:XX [info]: POST /api/v1/auth/login 200 123ms
```

---

## ⚠️ 注意事项

### 1. 相对路径 vs 绝对路径

✅ **正确** (使用相对路径):
```typescript
const API_BASE_URL = '/api/v1'
```

❌ **错误** (使用绝对路径会跳过代理):
```typescript
const API_BASE_URL = 'http://localhost:3000/api/v1'
```

### 2. 代理只在开发环境生效

生产环境需要：
- 配置 `VITE_API_URL` 环境变量
- 或使用 Nginx 反向代理

### 3. WebSocket 代理

WebSocket 需要单独配置 `ws: true`：

```typescript
'/socket.io': {
  target: 'http://localhost:3000',
  ws: true,  // 启用 WebSocket 代理
}
```

---

## 🚀 生产环境配置

### 方式1: 环境变量

```bash
# .env.production
VITE_API_URL=https://api.yourdomain.com/api/v1
VITE_WS_URL=wss://api.yourdomain.com
```

### 方式2: Nginx 反向代理

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # 前端静态文件
    location / {
        root /var/www/frontend;
        try_files $uri $uri/ /index.html;
    }

    # API 代理
    location /api {
        proxy_pass http://backend:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket 代理
    location /socket.io {
        proxy_pass http://backend:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

---

## ✅ 验证清单

- [ ] 前端使用相对路径 `/api/v1`
- [ ] Vite 配置了 `/api` 代理
- [ ] 后端 CORS 允许前端端口
- [ ] 登录请求返回 200
- [ ] 无 CORS 错误
- [ ] Token 正常保存
- [ ] 页面跳转正常

---

现在重启前端，测试登录功能！
