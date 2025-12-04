#!/bin/bash

echo "🧪 测试不同的 Claude 模型"
echo "================================"
echo ""

read -p "请输入你的 Claude API Key: " API_KEY

if [ -z "$API_KEY" ]; then
  echo "❌ API Key 不能为空"
  exit 1
fi

BASE_URL="https://c.cspok.cn"

# 要测试的模型列表
MODELS=(
  "opus"
  "claude-3-haiku-20240307"
  "claude-3-sonnet-20240229"
  "claude-3-opus-20240229"
  "claude-3-5-sonnet-20241022"
)

echo ""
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
  exit 1
fi

echo "✅ 登录成功"
echo ""

# 测试每个模型
for MODEL in "${MODELS[@]}"; do
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "🔌 测试模型: $MODEL"
  echo ""
  
  RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/ai-models/test-connection \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{
      \"provider\": \"claude\",
      \"modelId\": \"$MODEL\",
      \"apiKey\": \"$API_KEY\",
      \"baseUrl\": \"$BASE_URL\"
    }")
  
  if echo "$RESPONSE" | grep -q '"success":true'; then
    echo "✅ $MODEL - 连接成功！"
    echo ""
    echo "🎉 可用的模型配置:"
    echo "  模型ID: $MODEL"
    echo "  Base URL: $BASE_URL"
    echo ""
  else
    MESSAGE=$(echo "$RESPONSE" | grep -o '"message":"[^"]*' | cut -d'"' -f4)
    echo "❌ $MODEL - 失败"
    echo "   原因: $MESSAGE"
    echo ""
  fi
  
  # 等待一下避免请求太快
  sleep 2
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "测试完成！"
