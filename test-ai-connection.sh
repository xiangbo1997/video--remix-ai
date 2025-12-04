#!/bin/bash

# AI 模型连接测试脚本

echo "🧪 AI 模型连接测试工具"
echo "================================"
echo ""

# 读取用户输入
read -p "请输入提供商 (openai/claude/deepseek/gemini/ollama): " PROVIDER
read -p "请输入模型ID (如 gpt-3.5-turbo): " MODEL_ID
read -p "请输入API Key (可选，按回车跳过): " API_KEY
read -p "请输入Base URL (可选，按回车跳过): " BASE_URL

echo ""
echo "📋 测试配置:"
echo "  提供商: $PROVIDER"
echo "  模型ID: $MODEL_ID"
echo "  API Key: ${API_KEY:0:10}..." # 只显示前10个字符
echo "  Base URL: ${BASE_URL:-默认}"
echo ""

# 构建 JSON 请求体
JSON_DATA=$(cat <<EOF
{
  "provider": "$PROVIDER",
  "modelId": "$MODEL_ID"
EOF
)

# 添加可选字段
if [ -n "$API_KEY" ]; then
  JSON_DATA="${JSON_DATA},
  \"apiKey\": \"$API_KEY\""
fi

if [ -n "$BASE_URL" ]; then
  JSON_DATA="${JSON_DATA},
  \"baseUrl\": \"$BASE_URL\""
fi

JSON_DATA="${JSON_DATA}
}"

echo "🚀 发送测试请求..."
echo ""

# 获取 token（需要先登录）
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

# 发送测试连接请求
echo "🔌 测试连接..."
RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/ai-models/test-connection \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "$JSON_DATA")

echo ""
echo "📊 测试结果:"
echo "================================"
echo "$RESPONSE" | python3 -m json.tool 2>/dev/null || echo "$RESPONSE"
echo "================================"
echo ""

# 解析结果
if echo "$RESPONSE" | grep -q '"success":true'; then
  echo "✅ 连接测试成功！"
  exit 0
else
  echo "❌ 连接测试失败"
  echo ""
  echo "💡 可能的原因:"
  echo "  1. API Key 无效或过期"
  echo "  2. 模型ID 不正确"
  echo "  3. 网络连接问题"
  echo "  4. 提供商服务不可用"
  echo ""
  echo "🔍 详细错误信息请查看上方响应"
  exit 1
fi
