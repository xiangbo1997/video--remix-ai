#!/bin/bash

echo "🧪 Video Remix AI - Playwright 测试套件"
echo "========================================"
echo ""

# 颜色定义
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查服务是否运行
echo -e "${BLUE}📡 检查服务状态...${NC}"

# 检查后端（添加3秒超时）
if curl -s --max-time 3 http://localhost:3000/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 后端服务运行中 (http://localhost:3000)${NC}"
else
    echo -e "${YELLOW}⚠️  后端服务未运行或无响应${NC}"
    echo -e "${YELLOW}   请检查: tail -20 logs/backend.log${NC}"
    exit 1
fi

# 检查前端（添加3秒超时）
if curl -s --max-time 3 http://localhost:5173 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 前端服务运行中 (http://localhost:5173)${NC}"
else
    echo -e "${YELLOW}⚠️  前端服务未运行或无响应${NC}"
    echo -e "${YELLOW}   请检查: tail -20 logs/frontend.log${NC}"
    exit 1
fi

echo ""
echo -e "${BLUE}🚀 开始运行测试...${NC}"
echo ""

# 运行测试
if [ "$1" == "ui" ]; then
    echo "打开 Playwright UI..."
    npx playwright test --ui
elif [ "$1" == "debug" ]; then
    echo "调试模式..."
    npx playwright test --debug
elif [ "$1" == "headed" ]; then
    echo "有头模式运行..."
    npx playwright test --headed
elif [ "$1" == "auth" ]; then
    echo "运行认证测试..."
    npx playwright test tests/auth.spec.ts
elif [ "$1" == "e2e" ]; then
    echo "运行端到端测试..."
    npx playwright test tests/e2e-flow.spec.ts
else
    echo "运行所有测试..."
    npx playwright test
fi

# 检查测试结果
if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✅ 所有测试通过！${NC}"
    echo ""
    echo "查看详细报告: npx playwright show-report"
else
    echo ""
    echo -e "${YELLOW}⚠️  部分测试失败${NC}"
    echo "查看详细报告: npx playwright show-report"
    exit 1
fi
