#!/bin/bash

echo "🧪 快速功能测试"
echo "================================"
echo ""

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# 测试计数
PASSED=0
FAILED=0

# 测试函数
test_endpoint() {
    local name=$1
    local url=$2
    local expected_code=$3
    local method=${4:-GET}
    
    echo -n "测试 $name... "
    
    if [ "$method" = "GET" ]; then
        response=$(curl -s -w "\n%{http_code}" "$url")
    else
        response=$(curl -s -w "\n%{http_code}" -X "$method" "$url" -H "Content-Type: application/json")
    fi
    
    http_code=$(echo "$response" | tail -n 1)
    
    if [ "$http_code" = "$expected_code" ]; then
        echo -e "${GREEN}✅ PASS${NC} (HTTP $http_code)"
        ((PASSED++))
    else
        echo -e "${RED}❌ FAIL${NC} (Expected $expected_code, got $http_code)"
        ((FAILED++))
    fi
}

echo "1️⃣ 后端服务测试"
echo "--------------------------------"

# 健康检查
test_endpoint "健康检查" "http://localhost:3000/health" "200"

# API端点测试
test_endpoint "获取提供商列表" "http://localhost:3000/api/v1/ai-models/providers" "401"
test_endpoint "登录接口" "http://localhost:3000/api/v1/auth/login" "400" "POST"

echo ""
echo "2️⃣ 前端服务测试"
echo "--------------------------------"

# 前端页面
test_endpoint "前端首页" "http://localhost:5173/" "200"
test_endpoint "登录页面" "http://localhost:5173/login" "200"

echo ""
echo "================================"
echo "测试结果汇总:"
echo -e "${GREEN}通过: $PASSED${NC}"
echo -e "${RED}失败: $FAILED${NC}"
echo "总计: $((PASSED + FAILED))"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 所有测试通过！${NC}"
    exit 0
else
    echo -e "${RED}⚠️  有测试失败${NC}"
    exit 1
fi
