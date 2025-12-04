#!/bin/bash

echo "🧪 实时测试输出"
echo "================"
echo ""

# 使用 unbuffer 或 script 强制实时输出
# 方法1: 使用 script 命令（macOS 自带）
script -q /dev/null npx playwright test --reporter=dot --workers=1
