#!/bin/bash

API_KEY="sk-odzrAk6d4Wp2oc5CWvLlfOZykHQL4ToGlzfmlF0xk5f1J5CL"
BASE_URL="https://c.cspok.cn/v1"
1
echo "Fetching available models from $BASE_URL..."
MODELS_JSON=$(curl -s -H "Authorization: Bearer $API_KEY" \
                  -H "Content-Type: application/json" \
                  "$BASE_URL/models")

# 输出原始 JSON 以便调试
echo "Raw response:"
echo "$MODELS_JSON"
echo ""

# 直接提取所有模型 ID
MODELS=$(echo "$MODELS_JSON" | jq -r '.data[].id')

if [ -z "$MODELS" ]; then
    echo "❌ No models available or failed to fetch models."
    exit 1
fi

echo "Testing models..."
echo ""

for model in $MODELS; do
    echo -n "Testing $model ... "
    RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "https://c.cspok.cn/chat/completions" \
        -H "Authorization: Bearer $API_KEY" \
        -H "Content-Type: application/json" \
        -d "{\"model\":\"$model\",\"messages\":[{\"role\":\"user\",\"content\":\"Hello\"}]}")

    if [ "$RESPONSE" == "200" ]; then
        echo "✅ Available"
    elif [ "$RESPONSE" == "401" ]; then
        echo "❌ Unauthorized (API Key issue)"
    elif [ "$RESPONSE" == "404" ]; then
        echo "❌ Not Found (model not supported)"
    else
        echo "❌ Error code $RESPONSE"
    fi
done

echo ""
echo "Test completed."
