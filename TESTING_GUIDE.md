# 🧪 测试指南

## 问题解决

### ❌ 原问题
`run-tests.sh` 脚本使用 `curl` 检查服务时会卡住，因为：
1. `curl` 命令没有设置超时
2. 后端服务可能响应慢或卡住

### ✅ 解决方案
创建了新的测试脚本 `run-playwright.sh`，使用 `nc` (netcat) 检查端口而不是 `curl`

---

## 🚀 快速开始

### 1. 启动服务
```bash
./scripts/start-dev.sh
```

### 2. 运行测试

#### 方式A: 使用新脚本（推荐）
```bash
# 运行所有测试
./run-playwright.sh

# 运行特定测试
./run-playwright.sh quick-check.spec.ts
./run-playwright.sh ai-models.spec.ts

# UI模式
./run-playwright.sh ui

# 调试模式
./run-playwright.sh debug

# 有头模式（可见浏览器）
./run-playwright.sh headed
```

#### 方式B: 直接使用Playwright
```bash
# 运行所有测试
npx playwright test

# 运行特定测试
npx playwright test tests/quick-check.spec.ts

# UI模式
npx playwright test --ui

# 调试模式
npx playwright test --debug
```

#### 方式C: 简单测试
```bash
./simple-test.sh
```

---

## 📊 测试文件

### 核心测试
- `tests/auth.spec.ts` - 用户认证
- `tests/navigation.spec.ts` - 页面导航
- `tests/dashboard.spec.ts` - 仪表盘
- `tests/task-creation.spec.ts` - 任务创建
- `tests/video-upload.spec.ts` - 视频上传
- `tests/template-market.spec.ts` - 模板市场
- `tests/settings.spec.ts` - 设置页面
- `tests/e2e-flow.spec.ts` - 端到端流程

### 新增测试
- `tests/ai-models.spec.ts` - AI模型管理 🆕
- `tests/quick-check.spec.ts` - 快速检查 🆕

---

## 🔧 测试脚本对比

| 脚本 | 检查方式 | 优点 | 缺点 |
|------|---------|------|------|
| `run-tests.sh` | curl | 检查HTTP响应 | 可能卡住 ❌ |
| `run-playwright.sh` | nc (netcat) | 快速检查端口 | 不检查HTTP ✅ |
| `simple-test.sh` | nc + 直接测试 | 最简单 | 信息较少 ✅ |

---

## 📈 测试覆盖

### 前端页面
- ✅ 登录/注册
- ✅ 仪表盘
- ✅ 任务管理
- ✅ 素材库
- ✅ 模板市场
- ✅ 设置页面
- 🆕 AI模型管理

### 后端API
- ✅ 认证接口
- ✅ 用户接口
- ✅ 视频接口
- ✅ 任务接口
- 🆕 AI模型接口

### 功能场景
- ✅ 完整用户流程
- ✅ 错误处理
- ✅ 响应式设计
- ✅ 页面导航

---

## 🎯 测试结果

### 历史测试
- **总测试数**: 44个
- **通过率**: 95.5%
- **状态**: ✅ 完成

### 新增测试
- **AI模型管理**: 10个测试
- **快速检查**: 5个测试
- **状态**: 🔄 进行中

---

## 📝 常见问题

### Q: 测试卡住怎么办？
A: 使用新脚本 `./run-playwright.sh` 而不是 `./run-tests.sh`

### Q: 如何查看测试报告？
A: 运行 `npx playwright show-report`

### Q: 如何调试失败的测试？
A: 运行 `./run-playwright.sh debug`

### Q: 服务没启动怎么办？
A: 运行 `./scripts/start-dev.sh`

### Q: 如何停止服务？
A: 运行 `./scripts/stop-dev.sh`

---

## 🎉 总结

### 推荐使用
```bash
# 1. 启动服务
./scripts/start-dev.sh

# 2. 运行测试
./run-playwright.sh

# 3. 查看报告
npx playwright show-report
```

### 服务地址
- 前端: http://localhost:5173
- 后端: http://localhost:3000
- 默认账号: admin@videoremix.ai / admin123

---

**最后更新**: 2025-12-02 13:30  
**状态**: ✅ 测试脚本已优化
