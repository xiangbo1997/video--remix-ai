#!/bin/bash

echo "🧪 Playwright 测试执行器"
echo "================================"
echo ""

# 颜色定义
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# 检查端口是否开放（使用nc而不是curl）
echo -e "${BLUE}📡 检查服务状态...${NC}"

if nc -z localhost 3000 2>/dev/null; then
    echo -e "${GREEN}✅ 后端服务运行中 (端口 3000)${NC}"
else
    echo -e "${RED}❌ 后端服务未运行${NC}"
    echo -e "${YELLOW}   启动命令: cd backend && npm run dev${NC}"
    exit 1
fi

if nc -z localhost 5173 2>/dev/null; then
    echo -e "${GREEN}✅ 前端服务运行中 (端口 5173)${NC}"
else
    echo -e "${RED}❌ 前端服务未运行${NC}"
    echo -e "${YELLOW}   启动命令: cd frontend && npm run dev${NC}"
    exit 1
fi

echo ""
echo -e "${BLUE}🚀 开始运行Playwright测试...${NC}"
echo ""

# 运行测试
if [ "$1" == "ui" ]; then
    echo "打开 Playwright UI..."
    npx playwright test --ui
elif [ "$1" == "debug" ]; then
    echo "调试模式..."
    npx playwright test --debug
elif [ "$1" == "headed" ]; then
    echo "有头模式（可见浏览器）..."
    npx playwright test --headed --reporter=list
elif [ "$1" == "verbose" ]; then
    echo "详细模式..."
    npx playwright test --reporter=list --workers=1
elif [ -n "$1" ]; then
    echo "运行特定测试: $1"
    echo -e "${YELLOW}💡 测试过程中会显示实时进度...${NC}"
    npx playwright test "$1" --reporter=list
else
    echo "运行所有测试..."
    echo -e "${YELLOW}💡 测试过程中会显示实时进度...${NC}"
    echo -e "${YELLOW}💡 这可能需要2-3分钟，请耐心等待${NC}"
    echo ""
    npx playwright test --reporter=list
fi

echo ""
echo -e "${GREEN}✅ 测试完成！${NC}"
echo ""
echo "查看报告: npx playwright show-report"
