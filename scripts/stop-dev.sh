#!/bin/bash

# Video Remix AI 开发环境停止脚本

echo "🛑 停止 Video Remix AI 开发环境..."

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

# 停止后端
if [ -f "$(dirname "$0")/../backend/.backend.pid" ]; then
    BACKEND_PID=$(cat "$(dirname "$0")/../backend/.backend.pid")
    if kill -0 $BACKEND_PID 2>/dev/null; then
        kill $BACKEND_PID
        echo -e "${GREEN}✅ 后端已停止${NC}"
    fi
    rm "$(dirname "$0")/../backend/.backend.pid"
fi

# 停止前端
if [ -f "$(dirname "$0")/../frontend/.frontend.pid" ]; then
    FRONTEND_PID=$(cat "$(dirname "$0")/../frontend/.frontend.pid")
    if kill -0 $FRONTEND_PID 2>/dev/null; then
        kill $FRONTEND_PID
        echo -e "${GREEN}✅ 前端已停止${NC}"
    fi
    rm "$(dirname "$0")/../frontend/.frontend.pid"
fi

# 停止 MongoDB 容器（可选）
read -p "是否停止 MongoDB 容器? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    docker stop mongodb
    echo -e "${GREEN}✅ MongoDB 已停止${NC}"
fi

echo ""
echo "🎉 所有服务已停止"
