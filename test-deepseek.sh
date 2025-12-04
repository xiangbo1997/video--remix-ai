#!/bin/bash

echo "🧪 测试 DeepSeek 连接"
echo "================================"
echo ""

# 配置
PROVIDER="deepseek"
MODEL_ID="deepseek-chat"  # DeepSeek 默认模型
BASE_URL="https://api.deepseek.com/v1"

echo "📋 测试配置:"
echo "  提供商: $PROVIDER"
echo "  模型ID: $MODEL_ID"
echo "  Base URL: $BASE_URL"
echo ""

read -p "请输入你的 DeepSeek API Key: " API_KEY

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
echo "🔌 测试 DeepSeek 连接..."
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
  echo "✅ DeepSeek 连接测试成功！"
  echo ""
  echo "🎉 你现在可以在前端添加这个模型了："
  echo "  提供商: DeepSeek"
  echo "  模型ID: $MODEL_ID"
  echo "  API Key: [你的 API Key]"
  echo "  Base URL: $BASE_URL"
  echo ""
  echo "💡 其他可用的 DeepSeek 模型："
  echo "  - deepseek-chat (对话模型)"
  echo "  - deepseek-coder (代码模型)"
  exit 0
else
  echo "❌ 连接测试失败"
  echo ""
  echo "💡 可能的原因:"
  echo "  1. API Key 无效或过期"
  echo "  2. 多次认证失败，需要等待1分钟"
  echo "  3. DeepSeek 服务不可用"
  echo "  4. 网络连接问题"
  echo "  5. 模型ID 不正确"
  echo ""
  echo "🔍 请检查后端日志获取详细错误:"
  echo "  tail -f logs/backend.log | grep -i deepseek"
  exit 1
fi
