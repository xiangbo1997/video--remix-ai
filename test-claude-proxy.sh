#!/bin/bash

echo "🧪 测试 Claude 代理连接"
echo "================================"
echo ""

# 配置
PROVIDER="claude"
MODEL_ID="claude-3-5-haiku-20241022"  # Haiku 3.5 最新版本
BASE_URL="https://api.code-relay.com"

echo "📋 测试配置:"
echo "  提供商: $PROVIDER"
echo "  模型ID: $MODEL_ID"
echo "  Base URL: $BASE_URL"
echo ""

read -p "请输入你的 Claude API Key: " API_KEY

if [ -z "$API_KEY" ]; then
  echo "❌ API Key 不能为空"
  exit 1
fi

echo ""
echo "🚀 开始测试..."
echo ""

# 登录获取 token
echo "📝 正在登录..."
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@videoremix.ai",
    "password": "admin123"
  }')

TOKEN=$(echo $LOGIN_RESPONSE | grep -o '"token":"[^"]*' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "❌ 登录失败！"
  echo "响应: $LOGIN_RESPONSE"
  exit 1
fi

echo "✅ 登录成功"
echo ""

# 测试连接
echo "🔌 测试 Claude 代理连接..."
RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/ai-models/test-connection \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"provider\": \"$PROVIDER\",
    \"modelId\": \"$MODEL_ID\",
    \"apiKey\": \"$API_KEY\",
    \"baseUrl\": \"$BASE_URL\"
  }")

echo ""
echo "📊 测试结果:"
echo "================================"
echo "$RESPONSE" | python3 -m json.tool 2>/dev/null || echo "$RESPONSE"
echo "================================"
echo ""

# 解析结果
if echo "$RESPONSE" | grep -q '"success":true'; then
  echo "✅ Claude 代理连接测试成功！"
  echo ""
  echo "🎉 你现在可以在前端添加这个模型了："
  echo "  提供商: Claude (Anthropic)"
  echo "  模型ID: $MODEL_ID"
  echo "  API Key: [你的 API Key]"
  echo "  Base URL: $BASE_URL"
  exit 0
else
  echo "❌ 连接测试失败"
  echo ""
  echo "💡 可能的原因:"
  echo "  1. API Key 无效或过期"
  echo "  2. 代理服务器不可用"
  echo "  3. 网络连接问题"
  echo "  4. 模型ID 不正确"
  echo ""
  echo "🔍 请检查后端日志获取详细错误:"
  echo "  tail -f logs/backend.log"
  exit 1
fi
