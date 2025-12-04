#!/bin/bash

echo "测试注册接口..."
echo ""

# 生成随机用户
RANDOM_NUM=$RANDOM
USERNAME="testuser${RANDOM_NUM}"
EMAIL="test${RANDOM_NUM}@test.com"

echo "测试数据:"
echo "  用户名: $USERNAME"
echo "  邮箱: $EMAIL"
echo "  密码: test123456"
echo ""

# 测试注册
echo "发送注册请求..."
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"${USERNAME}\",\"email\":\"${EMAIL}\",\"password\":\"test123456\"}")

# 分离响应体和状态码
HTTP_BODY=$(echo "$RESPONSE" | head -n -1)
HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)

echo "HTTP 状态码: $HTTP_CODE"
echo ""
echo "响应内容:"
echo "$HTTP_BODY" | jq '.' 2>/dev/null || echo "$HTTP_BODY"
echo ""

if [ "$HTTP_CODE" = "201" ]; then
    echo "✅ 注册成功！"
else
    echo "❌ 注册失败！"
fi
