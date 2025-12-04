# 🚀 快速启动和测试指南

## ✅ 当前状态

**所有服务已经在运行！**

- ✅ **后端API**: http://localhost:3000
- ✅ **前端**: http://localhost:5173
- ✅ **MongoDB**: localhost:27017
- ✅ **Redis**: localhost:6379

---

## 🎯 立即开始测试

### 1. 打开浏览器
```
访问: http://localhost:5173
```

### 2. 登录系统
```
邮箱: admin@videoremix.ai
密码: admin123
```

### 3. 测试功能
按照以下顺序测试：

#### ✅ 步骤1: 登录测试
1. 打开 http://localhost:5173
2. 输入账号密码
3. 点击登录
4. 应该跳转到仪表盘

#### ✅ 步骤2: 浏览界面
1. 查看仪表盘统计
2. 点击左侧导航菜单
3. 浏览各个页面：
   - 📊 仪表盘
   - ➕ 创建任务
   - 📋 我的任务
   - 🎬 素材库
   - 🎨 模板市场
   - ⚙️ 设置

#### ✅ 步骤3: 模板市场
1. 点击"模板市场"
2. 查看6个模板
3. 使用搜索框搜索"游戏"
4. 点击分类筛选
5. 点击"使用模板"按钮

#### ✅ 步骤4: 创建任务
1. 点击"创建任务"
2. 查看4步流程
3. 点击"上传新素材"
4. 应该弹出文件选择框
5. 选择一个视频文件（MP4格式）
6. 观察上传进度

#### ✅ 步骤5: 设置页面
1. 点击"设置"
2. 切换不同标签：
   - 👤 个人资料
   - 🔒 安全设置
   - 🔔 通知设置
   - 💎 订阅管理
   - 🔑 API密钥
3. 测试通知开关

---

## 🧪 运行自动化测试

### 方式1: 运行所有测试
```bash
npm test
```

### 方式2: UI模式（推荐）
```bash
npm run test:ui
```

### 方式3: 运行特定测试
```bash
# 认证测试
npx playwright test tests/auth.spec.ts

# 模板市场测试
npx playwright test tests/template-market.spec.ts

# 端到端测试
npx playwright test tests/e2e-flow.spec.ts
```

---

## 🔄 如果服务未运行

### 检查服务状态
```bash
# 检查后端
curl http://localhost:3000/health

# 检查前端
curl http://localhost:5173
```

### 启动后端
```bash
cd backend
npm run dev
```

### 启动前端
```bash
cd frontend
npm run dev
```

### 启动MongoDB（如果需要）
```bash
docker start videoremix-mongodb
```

### 启动Redis（如果需要）
```bash
# Mac
brew services start redis

# 或使用Docker
docker start videoremix-redis
```

---

## 📝 测试清单

### 基础功能测试
- [ ] 登录成功
- [ ] 登出成功
- [ ] 页面导航正常
- [ ] 仪表盘显示正确

### 模板市场测试
- [ ] 显示所有模板
- [ ] 搜索功能正常
- [ ] 分类筛选正常
- [ ] 点击使用模板跳转

### 视频上传测试
- [ ] 打开上传对话框
- [ ] 文件选择框弹出
- [ ] 上传进度显示
- [ ] 上传成功提示

### 任务创建测试
- [ ] 4步流程显示
- [ ] 步骤切换正常
- [ ] 配置参数显示
- [ ] 提交任务成功

### 设置页面测试
- [ ] 5个标签显示
- [ ] 标签切换正常
- [ ] 表单显示正确
- [ ] 开关切换正常

---

## 🎨 测试账号

### 管理员账号
```
邮箱: admin@videoremix.ai
密码: admin123
权限: 企业版（无限配额）
```

### 测试账号
```
邮箱: test@example.com
密码: test123
权限: 免费版
```

---

## 🐛 常见问题

### Q1: 页面打不开
**A**: 检查服务是否运行
```bash
curl http://localhost:5173
curl http://localhost:3000/health
```

### Q2: 登录失败
**A**: 检查数据库是否初始化
```bash
cd backend
npm run seed
```

### Q3: 上传不弹窗
**A**: 
1. 刷新页面（Cmd+Shift+R）
2. 检查浏览器控制台错误
3. 已修复，应该正常工作

### Q4: 测试失败
**A**: 确保服务都在运行
```bash
# 检查进程
lsof -i :3000  # 后端
lsof -i :5173  # 前端
```

---

## 📊 性能测试

### 测试页面加载速度
```bash
# 使用curl测试
time curl http://localhost:5173

# 使用浏览器开发者工具
# F12 → Network → 刷新页面
```

### 测试API响应时间
```bash
# 健康检查
time curl http://localhost:3000/health

# 登录API
time curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@videoremix.ai","password":"admin123"}'
```

---

## 🎯 完整测试流程

### 1. 启动服务（已完成）
✅ 后端运行中
✅ 前端运行中
✅ 数据库连接正常

### 2. 浏览器测试（手动）
```
1. 打开 http://localhost:5173
2. 登录系统
3. 浏览所有页面
4. 测试各项功能
5. 检查是否有错误
```

### 3. 自动化测试
```bash
# 运行所有测试
npm test

# 查看测试报告
npm run test:report
```

### 4. 性能测试
```bash
# 使用浏览器开发者工具
# 查看Network、Performance标签
```

---

## 🎉 测试成功标准

### 功能测试
- ✅ 所有页面可访问
- ✅ 登录登出正常
- ✅ 导航切换流畅
- ✅ 表单交互正常

### 性能测试
- ✅ 页面加载 < 2秒
- ✅ API响应 < 500ms
- ✅ 无明显卡顿

### 自动化测试
- ✅ 测试通过率 > 90%
- ✅ 无阻塞性错误

---

## 📞 需要帮助？

### 查看日志
```bash
# 后端日志
cd backend
# 查看终端输出

# 前端日志
cd frontend
# 查看终端输出

# 浏览器控制台
# F12 → Console
```

### 重启服务
```bash
# 停止所有服务
./scripts/stop-dev.sh

# 重新启动
./scripts/start-dev.sh
```

---

**当前状态**: ✅ 所有服务运行中
**可以开始测试**: 🟢 是
**访问地址**: http://localhost:5173
**默认账号**: admin@videoremix.ai / admin123

**立即开始测试吧！** 🚀
