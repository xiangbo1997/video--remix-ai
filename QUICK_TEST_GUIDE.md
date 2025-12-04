# 🚀 快速测试指南

## 最简单的方式（推荐）

```bash
# 1. 启动服务
./scripts/start-dev.sh

# 2. 运行测试（有实时反馈）
chmod +x test-with-feedback.sh
./test-with-feedback.sh
```

---

## 📊 实时反馈效果

运行测试时会看到：

```
🧪 Playwright 测试 - 实时反馈模式
========================================

📡 检查服务状态...
✅ 后端服务运行中
✅ 前端服务运行中

🚀 开始运行测试...
💡 提示: 测试过程中会显示详细进度

Running 10 tests using 1 worker

  ✓ [chromium] › quick-check.spec.ts:4:3 › 前端页面可访问 (1.2s)
  ✓ [chromium] › quick-check.spec.ts:9:3 › 登录页面可访问 (0.8s)
  ✓ [chromium] › quick-check.spec.ts:14:3 › 注册页面可访问 (0.7s)
  ✓ [chromium] › quick-check.spec.ts:19:3 › 后端健康检查 (0.3s)
  ✓ [chromium] › quick-check.spec.ts:26:3 › AI模型提供商列表API (0.4s)

  5 passed (3.4s)

========================================
✅ 所有测试通过！
========================================
```

---

## 🎯 其他测试方式

### UI模式（可视化界面）
```bash
./run-playwright.sh ui
```

### 查看浏览器操作
```bash
./run-playwright.sh headed
```

### 运行特定测试
```bash
./run-playwright.sh quick-check.spec.ts
```

### 实时监控
```bash
# 终端1: 运行测试
./run-playwright.sh

# 终端2: 监控进度
./watch-test.sh
```

---

## 📝 查看结果

```bash
# HTML报告
npx playwright show-report

# 检查测试状态
./check-test-status.sh
```

---

## ✅ 已解决的问题

- ✅ 测试有实时反馈
- ✅ 知道测试进度
- ✅ 不会卡住
- ✅ 多种查看方式

---

**现在就试试吧！** 🎉
