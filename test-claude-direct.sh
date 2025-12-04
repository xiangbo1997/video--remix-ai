#!/bin/bash

echo "🧪 测试 Claude 直连（不使用代理）"
echo "================================"
echo ""

# 配置
PROVIDER="claude"
MODEL_ID="claude-3-5-sonnet-20241022"  # 使用最新的 Sonnet
# 不设置 BASE_URL，使用官方 API

echo "📋 测试配置:"
echo "  提供商: $PROVIDER"
echo "  模型ID: $MODEL_ID"
echo "  Base URL: 官方 API (https://api.anthropic.com)"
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

# 测试连接（不传 baseUrl）
echo "🔌 测试 Claude 直连..."
RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/ai-models/test-connection \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"provider\": \"$PROVIDER\",
    \"modelId\": \"$MODEL_ID\",
    \"apiKey\": \"$API_KEY\"
  }")

echo ""
echo "📊 测试结果:"
echo "================================"
echo "$RESPONSE" | python3 -m json.tool 2>/dev/null || echo "$RESPONSE"
echo "================================"
echo ""

# 解析结果
if echo "$RESPONSE" | grep -q '"success":true'; then
  echo "✅ Claude 直连测试成功！"
  echo ""
  echo "🎉 你可以在前端添加这个模型："
  echo "  提供商: Claude (Anthropic)"
  echo "  模型ID: $MODEL_ID"
  echo "  API Key: [你的 API Key]"
  echo "  Base URL: 留空（使用官方 API）"
  exit 0
else
  echo "❌ 连接测试失败"
  echo ""
  echo "💡 可能的原因:"
  echo "  1. 需要科学上网访问 Claude 官方 API"
  echo "  2. API Key 配额不足"
  echo "  3. 网络连接问题"
  echo ""
  echo "🔍 请检查后端日志获取详细错误:"
  echo "  tail -f logs/backend.log"
  exit 1
fi
