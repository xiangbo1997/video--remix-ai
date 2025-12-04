#!/bin/bash

echo "🧪 运行测试（实时输出）"
echo "========================"
echo ""

# 直接运行，使用line reporter，单线程，确保实时输出
npx playwright test --reporter=line --workers=1
