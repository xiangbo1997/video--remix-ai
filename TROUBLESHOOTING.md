# 故障排查指南

## 登录后跳转不进去的问题

### 已修复的问题

1. **路由嵌套问题** ✅
   - 添加了 `ProtectedRoute` 组件
   - 修复了路由层级结构
   - 防止已登录用户访问登录页

2. **状态更新延迟** ✅
   - 添加了 100ms 延迟跳转
   - 确保 Zustand 状态已持久化

3. **调试工具** ✅
   - 添加了右下角的认证状态调试面板
   - 显示当前登录状态、用户信息、Token状态

### 如何测试

1. **清除浏览器缓存**
```
打开浏览器开发者工具 (F12)
→ Application/应用
→ Storage/存储
→ Clear site data/清除站点数据
```

2. **重新启动前端**
```bash
cd frontend
npm run dev
```

3. **测试登录流程**
- 访问: http://localhost:5173
- 应该自动跳转到登录页
- 输入账号: `admin@videoremix.ai`
- 输入密码: `admin123`
- 点击登录
- 观察右下角调试面板的状态变化
- 应该自动跳转到仪表盘

### 检查点

#### 1. 查看浏览器控制台
打开开发者工具 (F12)，查看 Console 标签：
- ✅ 应该看到 "登录成功:" 的日志
- ✅ 应该看到用户数据
- ❌ 不应该有错误信息

#### 2. 查看 LocalStorage
开发者工具 → Application → Local Storage → http://localhost:5173
- ✅ 应该有 `auth-storage` 键
- ✅ 值应该包含 `isAuthenticated: true`
- ✅ 值应该包含 `token` 和 `user` 信息

#### 3. 查看调试面板
右下角应该显示：
- ✅ 认证状态: ✓ 已登录
- ✅ 用户: admin
- ✅ 邮箱: admin@videoremix.ai
- ✅ Token: ✓ 存在
- ✅ 订阅: enterprise

### 常见问题

#### 问题1: 登录后立即跳回登录页
**原因**: Token 没有正确保存
**解决**:
```bash
# 清除浏览器缓存
# 检查 LocalStorage 是否有 auth-storage
# 查看控制台是否有错误
```

#### 问题2: 显示"未授权"错误
**原因**: 后端未启动或连接失败
**解决**:
```bash
# 确保后端正在运行
cd backend
npm run dev

# 确保MongoDB和Redis正在运行
docker-compose ps
```

#### 问题3: 页面空白
**原因**: 路由配置错误或组件加载失败
**解决**:
```bash
# 查看浏览器控制台错误
# 检查是否有 import 错误
# 重新安装依赖
cd frontend
rm -rf node_modules
npm install
```

### 调试命令

```bash
# 查看 Zustand 状态
# 在浏览器控制台执行:
localStorage.getItem('auth-storage')

# 清除认证状态
localStorage.removeItem('auth-storage')
location.reload()

# 手动设置认证状态（测试用）
localStorage.setItem('auth-storage', JSON.stringify({
  state: {
    isAuthenticated: true,
    token: 'test-token',
    user: { username: 'test' }
  },
  version: 0
}))
location.reload()
```

### 网络请求检查

1. 打开开发者工具 → Network 标签
2. 登录时应该看到：
   - `POST /api/v1/auth/login` → 200 OK
   - 响应包含 `user`, `token`, `refreshToken`

### 如果问题仍然存在

1. **完全重置**
```bash
# 停止所有服务
# 清除浏览器所有数据
# 重启数据库
docker-compose down
docker-compose up -d mongodb redis

# 重新初始化数据库
cd backend
npm run seed

# 重启后端
npm run dev

# 重启前端
cd ../frontend
npm run dev
```

2. **查看完整日志**
```bash
# 后端日志
cd backend
npm run dev

# 前端日志
cd frontend
npm run dev

# 浏览器控制台
F12 → Console
```

3. **联系支持**
如果以上方法都无效，请提供：
- 浏览器控制台截图
- Network 标签的请求详情
- LocalStorage 的内容
- 后端日志
