#!/bin/bash

echo "🔍 检查测试状态"
echo "===================="
echo ""

# 检查Playwright进程
PLAYWRIGHT_COUNT=$(ps aux | grep "playwright test" | grep -v grep | wc -l | tr -d ' ')
echo "Playwright进程数: $PLAYWRIGHT_COUNT"

if [ "$PLAYWRIGHT_COUNT" -gt 0 ]; then
    echo "✅ 测试正在运行中..."
    echo ""
    echo "进程详情:"
    ps aux | grep "playwright test" | grep -v grep | awk '{print "  PID:", $2, "- 运行时间:", $10}'
    echo ""
    echo "💡 测试可能需要1-3分钟完成"
    echo "💡 请耐心等待或按 Ctrl+C 取消"
else
    echo "❌ 没有测试在运行"
fi

echo ""
echo "浏览器进程数: $(ps aux | grep -E "chromium|chrome" | grep -v grep | wc -l | tr -d ' ')"

echo ""
echo "📊 最近的测试文件:"
find . -name "*.spec.ts" -type f | head -5
