#!/bin/bash

# Video Remix AI 开发环境启动脚本

set -e

echo "🚀 启动 Video Remix AI 开发环境..."
echo ""

# 颜色定义
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# 检查 Docker 是否运行
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        echo -e "${RED}❌ Docker 未运行${NC}"
        echo "请先启动 Docker Desktop:"
        echo "  open -a Docker"
        echo ""
        echo "等待 Docker 启动后，重新运行此脚本"
        exit 1
    fi
    echo -e "${GREEN}✅ Docker 正在运行${NC}"
}

# 启动 MongoDB
start_mongodb() {
    echo ""
    echo "📦 启动 MongoDB..."
    
    # 检查容器是否已存在
    if docker ps -a --format '{{.Names}}' | grep -q '^mongodb$'; then
        echo "MongoDB 容器已存在，正在启动..."
        docker start mongodb > /dev/null 2>&1 || true
    else
        echo "创建新的 MongoDB 容器..."
        docker run -d \
            --name mongodb \
            -p 27017:27017 \
            -v mongodb_data:/data/db \
            mongo:7.0
    fi
    
    # 等待 MongoDB 就绪
    echo "等待 MongoDB 就绪..."
    sleep 3
    echo -e "${GREEN}✅ MongoDB 已启动 (端口 27017)${NC}"
}

# 检查 Redis
check_redis() {
    echo ""
    echo "📦 检查 Redis..."
    if redis-cli ping > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Redis 正在运行 (端口 6379)${NC}"
    else
        echo -e "${YELLOW}⚠️  Redis 未运行，正在启动...${NC}"
        brew services start redis
        sleep 2
        echo -e "${GREEN}✅ Redis 已启动${NC}"
    fi
}

# 获取项目根目录
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# 初始化数据库
init_database() {
    echo ""
    echo "🗄️  初始化数据库..."
    cd "$PROJECT_ROOT/backend"
    
    # 检查是否已初始化
    if [ -f ".db_initialized" ]; then
        echo -e "${YELLOW}数据库已初始化，跳过...${NC}"
    else
        npm run seed
        touch .db_initialized
        echo -e "${GREEN}✅ 数据库初始化完成${NC}"
    fi
}

# 启动后端
start_backend() {
    echo ""
    echo "🔧 启动后端服务..."
    cd "$PROJECT_ROOT/backend"
    
    # 检查依赖
    if [ ! -d "node_modules" ]; then
        echo "安装后端依赖..."
        npm install
    fi
    
    # 后台启动
    npm run dev > "$PROJECT_ROOT/logs/backend.log" 2>&1 &
    BACKEND_PID=$!
    echo $BACKEND_PID > .backend.pid
    echo -e "${GREEN}✅ 后端已启动 (PID: $BACKEND_PID, 端口: 3000)${NC}"
}

# 启动前端
start_frontend() {
    echo ""
    echo "🎨 启动前端服务..."
    cd "$PROJECT_ROOT/frontend"
    
    # 检查依赖
    if [ ! -d "node_modules" ]; then
        echo "安装前端依赖..."
        npm install
    fi
    
    # 后台启动
    npm run dev > "$PROJECT_ROOT/logs/frontend.log" 2>&1 &
    FRONTEND_PID=$!
    echo $FRONTEND_PID > .frontend.pid
    echo -e "${GREEN}✅ 前端已启动 (PID: $FRONTEND_PID, 端口: 5173)${NC}"
}

# 显示访问信息
show_info() {
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo -e "${GREEN}🎉 所有服务已启动！${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "📱 前端地址: http://localhost:5173"
    echo "🔧 后端API:  http://localhost:3000"
    echo "🗄️  MongoDB:  mongodb://localhost:27017"
    echo "📦 Redis:    redis://localhost:6379"
    echo ""
    echo "👤 默认账号:"
    echo "   邮箱: admin@videoremix.ai"
    echo "   密码: admin123"
    echo ""
    echo "📝 日志文件:"
    echo "   后端: logs/backend.log"
    echo "   前端: logs/frontend.log"
    echo ""
    echo "🛑 停止服务:"
    echo "   ./scripts/stop-dev.sh"
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
}

# 创建日志目录
mkdir -p "$PROJECT_ROOT/logs"

# 主流程
check_docker
start_mongodb
check_redis
init_database
start_backend
sleep 3
start_frontend
sleep 2
show_info

echo ""
echo "按 Ctrl+C 停止所有服务..."
echo ""

# 等待用户中断
wait
