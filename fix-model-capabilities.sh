#!/bin/bash

# 修复AI模型的视频分析能力
echo "=========================================="
echo "AI模型能力修复工具"
echo "=========================================="
echo ""

# 获取登录信息
read -p "Email: " EMAIL
read -sp "Password: " PASSWORD
echo ""
echo ""

# 登录
echo "正在登录..."
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")

TOKEN=$(echo $LOGIN_RESPONSE | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "❌ 登录失败"
  exit 1
fi

echo "✅ 登录成功"
echo ""

# 获取所有模型
echo "正在获取模型列表..."
MODELS=$(curl -s -X GET "http://localhost:3000/api/v1/ai-models" \
  -H "Authorization: Bearer $TOKEN" | jq -r '.data')

TOTAL=$(echo "$MODELS" | jq 'length')
echo "找到 $TOTAL 个模型"
echo ""

if [ "$TOTAL" -eq 0 ]; then
  echo "❌ 没有找到任何模型"
  echo "请先在AI模型管理页面添加模型"
  exit 1
fi

# 显示模型列表
echo "当前模型列表:"
echo "$MODELS" | jq -r '.[] | "[\(.status)] \(.name) - 视频分析: \(.capabilities.videoAnalysis)"'
echo ""

# 询问是否要启用所有模型的视频分析能力
read -p "是否要为所有模型启用'视频分析'能力? (y/N): " CONFIRM

if [ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ]; then
  echo "操作已取消"
  exit 0
fi

echo ""
echo "正在更新模型配置..."
echo ""

# 遍历所有模型并更新
echo "$MODELS" | jq -c '.[]' | while read -r model; do
  MODEL_ID=$(echo "$model" | jq -r '._id')
  MODEL_NAME=$(echo "$model" | jq -r '.name')
  
  # 获取完整的模型信息（包括apiKey）
  FULL_MODEL=$(curl -s -X GET "http://localhost:3000/api/v1/ai-models/$MODEL_ID" \
    -H "Authorization: Bearer $TOKEN" | jq '.data')
  
  # 更新capabilities
  UPDATED_MODEL=$(echo "$FULL_MODEL" | jq '.capabilities.videoAnalysis = true')
  
  # 发送更新请求
  UPDATE_RESPONSE=$(curl -s -X PUT "http://localhost:3000/api/v1/ai-models/$MODEL_ID" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "$UPDATED_MODEL")
  
  SUCCESS=$(echo "$UPDATE_RESPONSE" | jq -r '.success')
  
  if [ "$SUCCESS" = "true" ]; then
    echo "✅ 已更新: $MODEL_NAME"
  else
    echo "❌ 更新失败: $MODEL_NAME"
    echo "   错误: $(echo "$UPDATE_RESPONSE" | jq -r '.error.message')"
  fi
done

echo ""
echo "=========================================="
echo "✅ 更新完成！"
echo "=========================================="
echo ""
echo "请刷新浏览器页面查看效果"
