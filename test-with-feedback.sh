#!/bin/bash

echo "🧪 Playwright 测试 - 实时反馈模式"
echo "========================================"
echo ""

# 颜色定义
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# 检查服务
echo -e "${BLUE}📡 检查服务状态...${NC}"
if nc -z localhost 3000 2>/dev/null; then
    echo -e "${GREEN}✅ 后端服务运行中${NC}"
else
    echo -e "${RED}❌ 后端服务未运行${NC}"
    exit 1
fi

if nc -z localhost 5174 2>/dev/null || nc -z localhost 5173 2>/dev/null; then
    echo -e "${GREEN}✅ 前端服务运行中${NC}"
else
    echo -e "${RED}❌ 前端服务未运行${NC}"
    exit 1
fi

echo ""
echo -e "${BLUE}🚀 开始运行测试...${NC}"
echo -e "${YELLOW}💡 提示: 测试过程中会显示详细进度${NC}"
echo ""

# 使用 --reporter=line 显示简洁进度（更好的实时输出）
# 使用 stdbuf 强制行缓冲，确保实时输出
npx playwright test --reporter=line --workers=1 2>&1 | while IFS= read -r line; do
    echo "$line"
done

# 保存退出码
EXIT_CODE=$?

echo ""
echo "========================================"
if [ $EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}✅ 所有测试通过！${NC}"
else
    echo -e "${RED}❌ 部分测试失败${NC}"
    echo -e "${YELLOW}💡 查看详细报告: npx playwright show-report${NC}"
fi
echo "========================================"

exit $EXIT_CODE
