#!/bin/bash

# Video Remix AI 开发环境启动脚本
# 支持 MongoDB (Docker/本地)、Redis、Backend、Frontend、Python 服务

set -e

# 颜色定义
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 获取项目根目录
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# 创建必要目录
mkdir -p "$PROJECT_ROOT/logs"
mkdir -p "$PROJECT_ROOT/backend/uploads"
mkdir -p "$PROJECT_ROOT/backend/outputs/videos"
mkdir -p "$PROJECT_ROOT/backend/outputs/thumbnails"
mkdir -p "$PROJECT_ROOT/backend/outputs/frames"

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}🚀 Video Remix AI 开发环境启动脚本${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# 保存启动的 PID
PIDS_FILE="$PROJECT_ROOT/.dev-pids"
echo "" > "$PIDS_FILE"

# 清理函数
cleanup() {
    echo ""
    echo -e "${YELLOW}🛑 正在停止所有服务...${NC}"

    if [ -f "$PIDS_FILE" ]; then
        while read pid name; do
            if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
                kill "$pid" 2>/dev/null || true
                echo -e "${GREEN}✅ 已停止 $name (PID: $pid)${NC}"
            fi
        done < "$PIDS_FILE"
        rm -f "$PIDS_FILE"
    fi

    echo -e "${GREEN}🎉 所有服务已停止${NC}"
    exit 0
}

trap cleanup INT TERM

# 检查端口是否被占用
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 0  # 端口被占用
    else
        return 1  # 端口空闲
    fi
}

# 等待端口就绪
wait_for_port() {
    local port=$1
    local name=$2
    local max_wait=${3:-30}
    local count=0

    echo -n "   等待 $name 就绪..."
    while ! check_port $port && [ $count -lt $max_wait ]; do
        sleep 1
        count=$((count + 1))
        echo -n "."
    done

    if check_port $port; then
        echo -e " ${GREEN}✓${NC}"
        return 0
    else
        echo -e " ${RED}✗${NC}"
        return 1
    fi
}

# 检查 MongoDB
check_mongodb() {
    echo -e "${BLUE}📦 检查 MongoDB...${NC}"

    # 方式1: 检查本地 MongoDB 服务
    if command -v mongod &> /dev/null; then
        if pgrep -x mongod > /dev/null; then
            echo -e "   ${GREEN}✅ MongoDB 正在运行 (本地服务)${NC}"
            return 0
        fi
    fi

    # 方式2: 检查 brew 服务
    if command -v brew &> /dev/null; then
        if brew services list 2>/dev/null | grep -q "mongodb.*started"; then
            echo -e "   ${GREEN}✅ MongoDB 正在运行 (Homebrew 服务)${NC}"
            return 0
        fi
    fi

    # 方式3: 检查 Docker 容器
    if command -v docker &> /dev/null && docker info > /dev/null 2>&1; then
        if docker ps --format '{{.Names}}' | grep -q '^mongodb$'; then
            echo -e "   ${GREEN}✅ MongoDB 正在运行 (Docker 容器)${NC}"
            return 0
        fi
    fi

    # 尝试启动 MongoDB
    echo -e "   ${YELLOW}⚠️  MongoDB 未运行，尝试启动...${NC}"

    # 优先使用 Homebrew
    if command -v brew &> /dev/null; then
        if brew services list 2>/dev/null | grep -q "mongodb-community"; then
            brew services start mongodb-community
            sleep 3
            echo -e "   ${GREEN}✅ MongoDB 已通过 Homebrew 启动${NC}"
            return 0
        fi
    fi

    # 其次使用 Docker
    if command -v docker &> /dev/null && docker info > /dev/null 2>&1; then
        if docker ps -a --format '{{.Names}}' | grep -q '^mongodb$'; then
            docker start mongodb > /dev/null 2>&1
        else
            echo -e "   ${YELLOW}创建 MongoDB Docker 容器...${NC}"
            docker run -d \
                --name mongodb \
                -p 27017:27017 \
                -v mongodb_data:/data/db \
                mongo:7.0 > /dev/null 2>&1
        fi
        sleep 3
        echo -e "   ${GREEN}✅ MongoDB 已通过 Docker 启动${NC}"
        return 0
    fi

    echo -e "   ${RED}❌ 无法启动 MongoDB${NC}"
    echo -e "   ${YELLOW}请手动安装并启动 MongoDB:${NC}"
    echo -e "      brew tap mongodb/brew"
    echo -e "      brew install mongodb-community"
    echo -e "      brew services start mongodb-community"
    return 1
}

# 检查 Redis
check_redis() {
    echo -e "${BLUE}📦 检查 Redis...${NC}"

    if redis-cli ping > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ Redis 正在运行${NC}"
        return 0
    fi

    echo -e "   ${YELLOW}⚠️  Redis 未运行，尝试启动...${NC}"

    # 使用 Homebrew 启动
    if command -v brew &> /dev/null; then
        brew services start redis 2>/dev/null || true
        sleep 2
        if redis-cli ping > /dev/null 2>&1; then
            echo -e "   ${GREEN}✅ Redis 已启动${NC}"
            return 0
        fi
    fi

    # 使用 Docker 启动
    if command -v docker &> /dev/null && docker info > /dev/null 2>&1; then
        if docker ps -a --format '{{.Names}}' | grep -q '^redis$'; then
            docker start redis > /dev/null 2>&1
        else
            docker run -d --name redis -p 6379:6379 redis:7-alpine > /dev/null 2>&1
        fi
        sleep 2
        if redis-cli ping > /dev/null 2>&1; then
            echo -e "   ${GREEN}✅ Redis 已通过 Docker 启动${NC}"
            return 0
        fi
    fi

    echo -e "   ${YELLOW}⚠️  Redis 未能启动，某些功能可能受限${NC}"
    return 0  # Redis 不是必须的，继续运行
}

# 检查 .env 文件
check_env() {
    echo -e "${BLUE}📄 检查环境配置...${NC}"

    # 检查后端 .env
    if [ ! -f "$PROJECT_ROOT/backend/.env" ]; then
        if [ -f "$PROJECT_ROOT/backend/.env.example" ]; then
            cp "$PROJECT_ROOT/backend/.env.example" "$PROJECT_ROOT/backend/.env"
            echo -e "   ${YELLOW}⚠️  已创建 backend/.env，请检查配置${NC}"
        fi
    else
        echo -e "   ${GREEN}✅ backend/.env 已存在${NC}"
    fi

    # 检查前端 .env
    if [ ! -f "$PROJECT_ROOT/frontend/.env" ]; then
        if [ -f "$PROJECT_ROOT/frontend/.env.example" ]; then
            cp "$PROJECT_ROOT/frontend/.env.example" "$PROJECT_ROOT/frontend/.env"
            echo -e "   ${YELLOW}⚠️  已创建 frontend/.env，请检查配置${NC}"
        fi
    else
        echo -e "   ${GREEN}✅ frontend/.env 已存在${NC}"
    fi
}

# 安装依赖
install_deps() {
    echo -e "${BLUE}📦 检查依赖...${NC}"

    # 后端依赖
    if [ ! -d "$PROJECT_ROOT/backend/node_modules" ]; then
        echo -e "   ${YELLOW}安装后端依赖...${NC}"
        cd "$PROJECT_ROOT/backend"
        npm install
    else
        echo -e "   ${GREEN}✅ 后端依赖已安装${NC}"
    fi

    # 前端依赖
    if [ ! -d "$PROJECT_ROOT/frontend/node_modules" ]; then
        echo -e "   ${YELLOW}安装前端依赖...${NC}"
        cd "$PROJECT_ROOT/frontend"
        npm install
    else
        echo -e "   ${GREEN}✅ 前端依赖已安装${NC}"
    fi
}

# 初始化数据库
init_database() {
    echo -e "${BLUE}🗄️  初始化数据库...${NC}"

    if [ -f "$PROJECT_ROOT/backend/.db_initialized" ]; then
        echo -e "   ${GREEN}✅ 数据库已初始化${NC}"
        return 0
    fi

    cd "$PROJECT_ROOT/backend"

    # 运行种子脚本
    if npm run seed 2>/dev/null; then
        touch "$PROJECT_ROOT/backend/.db_initialized"
        echo -e "   ${GREEN}✅ 数据库初始化完成${NC}"
    else
        echo -e "   ${YELLOW}⚠️  数据库初始化跳过（可能已有数据）${NC}"
    fi
}

# 启动后端
start_backend() {
    echo -e "${BLUE}🔧 启动后端服务...${NC}"

    if check_port 3000; then
        echo -e "   ${YELLOW}⚠️  端口 3000 已被占用，跳过启动${NC}"
        return 0
    fi

    cd "$PROJECT_ROOT/backend"
    npm run dev > "$PROJECT_ROOT/logs/backend.log" 2>&1 &
    local pid=$!
    echo "$pid backend" >> "$PIDS_FILE"

    if wait_for_port 3000 "后端" 30; then
        echo -e "   ${GREEN}✅ 后端已启动 (PID: $pid, 端口: 3000)${NC}"
    else
        echo -e "   ${RED}❌ 后端启动失败，请检查日志: logs/backend.log${NC}"
        return 1
    fi
}

# 启动前端
start_frontend() {
    echo -e "${BLUE}🎨 启动前端服务...${NC}"

    if check_port 5173; then
        echo -e "   ${YELLOW}⚠️  端口 5173 已被占用，跳过启动${NC}"
        return 0
    fi

    cd "$PROJECT_ROOT/frontend"
    npm run dev > "$PROJECT_ROOT/logs/frontend.log" 2>&1 &
    local pid=$!
    echo "$pid frontend" >> "$PIDS_FILE"

    if wait_for_port 5173 "前端" 30; then
        echo -e "   ${GREEN}✅ 前端已启动 (PID: $pid, 端口: 5173)${NC}"
    else
        echo -e "   ${RED}❌ 前端启动失败，请检查日志: logs/frontend.log${NC}"
        return 1
    fi
}

# 启动 Python 视频处理服务（可选）
start_video_processor() {
    echo -e "${BLUE}🎬 检查视频处理服务...${NC}"

    if [ ! -d "$PROJECT_ROOT/video-processor" ]; then
        echo -e "   ${YELLOW}⚠️  video-processor 目录不存在，跳过${NC}"
        return 0
    fi

    if [ ! -f "$PROJECT_ROOT/video-processor/main.py" ]; then
        echo -e "   ${YELLOW}⚠️  video-processor/main.py 不存在，跳过${NC}"
        return 0
    fi

    if check_port 8001; then
        echo -e "   ${YELLOW}⚠️  端口 8001 已被占用，跳过启动${NC}"
        return 0
    fi

    cd "$PROJECT_ROOT/video-processor"

    # 检查 Python 虚拟环境
    if [ ! -d "venv" ]; then
        echo -e "   ${YELLOW}创建 Python 虚拟环境...${NC}"
        python3 -m venv venv
    fi

    source venv/bin/activate

    # 检查依赖
    if [ -f "requirements.txt" ]; then
        echo -e "   ${YELLOW}安装 Python 依赖 (video-processor)...${NC}"
        pip install -r requirements.txt --progress-bar on 2>&1 | while read line; do
            echo -e "   $line"
        done
    fi

    python main.py > "$PROJECT_ROOT/logs/video-processor.log" 2>&1 &
    local pid=$!
    echo "$pid video-processor" >> "$PIDS_FILE"

    deactivate 2>/dev/null || true

    if wait_for_port 8001 "视频处理服务" 30; then
        echo -e "   ${GREEN}✅ 视频处理服务已启动 (PID: $pid, 端口: 8001)${NC}"
    else
        echo -e "   ${YELLOW}⚠️  视频处理服务启动超时${NC}"
    fi
}

# 启动 AI 服务（可选）
start_ai_service() {
    echo -e "${BLUE}🤖 检查 AI 服务...${NC}"

    if [ ! -d "$PROJECT_ROOT/ai-service" ]; then
        echo -e "   ${YELLOW}⚠️  ai-service 目录不存在，跳过${NC}"
        return 0
    fi

    if [ ! -f "$PROJECT_ROOT/ai-service/main.py" ]; then
        echo -e "   ${YELLOW}⚠️  ai-service/main.py 不存在，跳过${NC}"
        return 0
    fi

    if check_port 8002; then
        echo -e "   ${YELLOW}⚠️  端口 8002 已被占用，跳过启动${NC}"
        return 0
    fi

    cd "$PROJECT_ROOT/ai-service"

    # 检查 Python 虚拟环境
    if [ ! -d "venv" ]; then
        echo -e "   ${YELLOW}创建 Python 虚拟环境...${NC}"
        python3 -m venv venv
    fi

    source venv/bin/activate

    # 检查依赖
    if [ -f "requirements.txt" ]; then
        echo -e "   ${YELLOW}安装 Python 依赖 (ai-service)...${NC}"
        pip install -r requirements.txt --progress-bar on 2>&1 | while read line; do
            echo -e "   $line"
        done
    fi

    python main.py > "$PROJECT_ROOT/logs/ai-service.log" 2>&1 &
    local pid=$!
    echo "$pid ai-service" >> "$PIDS_FILE"

    deactivate 2>/dev/null || true

    if wait_for_port 8002 "AI 服务" 30; then
        echo -e "   ${GREEN}✅ AI 服务已启动 (PID: $pid, 端口: 8002)${NC}"
    else
        echo -e "   ${YELLOW}⚠️  AI 服务启动超时${NC}"
    fi
}

# 显示启动信息
show_info() {
    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}🎉 所有服务已启动！${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "${BLUE}📱 服务地址:${NC}"
    echo "   前端:     http://localhost:5173"
    echo "   后端 API: http://localhost:3000"
    echo "   MongoDB:  mongodb://localhost:27017/videoremix"
    echo "   Redis:    redis://localhost:6379"

    if check_port 8001; then
        echo "   视频处理: http://localhost:8001"
    fi
    if check_port 8002; then
        echo "   AI 服务:  http://localhost:8002"
    fi

    echo ""
    echo -e "${BLUE}👤 默认账号:${NC}"
    echo "   管理员: admin@videoremix.ai / admin123"
    echo "   测试:   test@example.com / test123"
    echo ""
    echo -e "${BLUE}📝 日志文件:${NC}"
    echo "   后端:       logs/backend.log"
    echo "   前端:       logs/frontend.log"
    echo "   视频处理:   logs/video-processor.log"
    echo "   AI 服务:    logs/ai-service.log"
    echo ""
    echo -e "${BLUE}🔧 常用命令:${NC}"
    echo "   停止服务:   ./scripts/stop-dev.sh"
    echo "   查看日志:   tail -f logs/backend.log"
    echo "   健康检查:   ./scripts/health-check.sh"
    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "${YELLOW}按 Ctrl+C 停止所有服务${NC}"
    echo ""
}

# ========== 主流程 ==========

check_env
check_mongodb || exit 1
check_redis
install_deps
init_database
start_backend
start_frontend
start_video_processor
start_ai_service
show_info

# 等待中断信号
while true; do
    sleep 1
done
