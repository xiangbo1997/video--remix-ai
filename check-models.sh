#!/bin/bash

# 检查AI模型配置
echo "正在检查AI模型配置..."
echo ""

# 获取token（需要先登录）
echo "请输入你的登录信息："
read -p "Email: " EMAIL
read -sp "Password: " PASSWORD
echo ""

# 登录获取token
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")

TOKEN=$(echo $LOGIN_RESPONSE | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "❌ 登录失败"
  echo "响应: $LOGIN_RESPONSE"
  exit 1
fi

echo "✅ 登录成功"
echo ""

# 获取AI模型列表
echo "正在获取AI模型列表..."
MODELS_RESPONSE=$(curl -s -X GET "http://localhost:3000/api/v1/ai-models?status=active" \
  -H "Authorization: Bearer $TOKEN")

echo "API响应:"
echo "$MODELS_RESPONSE" | jq '.'
echo ""

# 解析并显示模型信息
echo "=========================================="
echo "模型配置详情:"
echo "=========================================="
echo "$MODELS_RESPONSE" | jq -r '.data[] | "
模型名称: \(.name)
提供商: \(.provider)
模型ID: \(.modelId)
状态: \(.status)
默认: \(.isDefault)
能力:
  - 文本生成: \(.capabilities.textGeneration)
  - 图像生成: \(.capabilities.imageGeneration)
  - 视频分析: \(.capabilities.videoAnalysis)
  - 语音合成: \(.capabilities.tts)
------------------------------------------"'

# 统计支持视频分析的模型
VIDEO_ANALYSIS_COUNT=$(echo "$MODELS_RESPONSE" | jq '[.data[] | select(.capabilities.videoAnalysis == true)] | length')
TOTAL_COUNT=$(echo "$MODELS_RESPONSE" | jq '.data | length')

echo ""
echo "=========================================="
echo "统计信息:"
echo "=========================================="
echo "总模型数: $TOTAL_COUNT"
echo "支持视频分析的模型数: $VIDEO_ANALYSIS_COUNT"
echo ""

if [ "$VIDEO_ANALYSIS_COUNT" -eq 0 ] && [ "$TOTAL_COUNT" -gt 0 ]; then
  echo "⚠️  问题发现："
  echo "   你有 $TOTAL_COUNT 个模型，但没有一个启用了'视频分析'能力"
  echo ""
  echo "💡 解决方案："
  echo "   1. 访问 http://localhost:5173/ai-models"
  echo "   2. 编辑你的模型"
  echo "   3. 勾选 '视频分析' 能力"
  echo "   4. 保存配置"
elif [ "$TOTAL_COUNT" -eq 0 ]; then
  echo "⚠️  问题发现："
  echo "   你还没有配置任何AI模型"
  echo ""
  echo "💡 解决方案："
  echo "   1. 访问 http://localhost:5173/ai-models"
  echo "   2. 点击 '添加模型'"
  echo "   3. 配置模型并勾选 '视频分析' 能力"
else
  echo "✅ 配置正确！你有 $VIDEO_ANALYSIS_COUNT 个支持视频分析的模型"
fi
