#!/bin/bash

echo "👀 实时监控测试进度"
echo "===================="
echo "按 Ctrl+C 停止监控"
echo ""

while true; do
    clear
    echo "🔄 测试状态监控 - $(date '+%H:%M:%S')"
    echo "========================================"
    echo ""
    
    # 检查Playwright进程
    PLAYWRIGHT_COUNT=$(ps aux | grep "playwright test" | grep -v grep | wc -l | tr -d ' ')
    
    if [ "$PLAYWRIGHT_COUNT" -gt 0 ]; then
        echo "✅ 测试正在运行..."
        echo ""
        
        # 显示进程信息
        echo "📊 进程信息:"
        ps aux | grep "playwright test" | grep -v grep | awk '{
            cmd = ""
            for(i=11; i<=NF; i++) cmd = cmd " " $i
            printf "  PID %s - CPU: %s%% - 内存: %s%% - 时间: %s\n", $2, $3, $4, $10
        }'
        
        echo ""
        echo "🌐 浏览器进程: $(ps aux | grep -E "chromium|chrome" | grep -v grep | wc -l | tr -d ' ')个"
        
        # 检查是否有测试结果文件
        if [ -d "test-results" ]; then
            RESULT_COUNT=$(find test-results -name "*.xml" -o -name "*.json" 2>/dev/null | wc -l | tr -d ' ')
            if [ "$RESULT_COUNT" -gt 0 ]; then
                echo "📝 已生成 $RESULT_COUNT 个结果文件"
            fi
        fi
        
        echo ""
        echo "💡 提示: 测试通常需要1-3分钟"
        echo "💡 请耐心等待或在另一个终端查看详细输出"
        
    else
        echo "❌ 没有测试在运行"
        echo ""
        echo "启动测试:"
        echo "  ./run-playwright.sh"
        echo "  ./test-with-feedback.sh"
        break
    fi
    
    echo ""
    echo "========================================"
    echo "刷新间隔: 3秒"
    
    sleep 3
done
