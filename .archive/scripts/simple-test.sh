#!/bin/bash

echo "🧪 简单服务测试"
echo "===================="
echo ""

# 测试后端
echo "测试后端..."
nc -z localhost 3000 && echo "✅ 端口3000开放" || echo "❌ 端口3000关闭"

# 测试前端  
echo "测试前端..."
nc -z localhost 5173 && echo "✅ 端口5173开放" || echo "❌ 端口5173关闭"

echo ""
echo "进程信息:"
ps aux | grep -E "tsx watch|vite" | grep -v grep | head -5

echo ""
echo "端口监听:"
lsof -i:3000 -i:5173 | grep LISTEN

echo ""
echo "现在直接运行Playwright测试（跳过curl检查）..."
npx playwright test quick-check.spec.ts --reporter=line
