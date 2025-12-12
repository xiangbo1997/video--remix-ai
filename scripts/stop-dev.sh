#!/bin/bash

# Video Remix AI 开发环境停止脚本

# 颜色定义
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# 获取项目根目录
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}🛑 Video Remix AI 开发环境停止脚本${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# 停止函数
stop_process() {
    local name=$1
    local port=$2

    # 通过 PID 文件停止
    local pid_file="$PROJECT_ROOT/$name/.${name}.pid"
    if [ -f "$pid_file" ]; then
        local pid=$(cat "$pid_file")
        if kill -0 "$pid" 2>/dev/null; then
            kill "$pid" 2>/dev/null
            echo -e "${GREEN}✅ 已停止 $name (PID: $pid)${NC}"
        fi
        rm -f "$pid_file"
    fi

    # 通过端口停止（备用方案）
    if [ -n "$port" ]; then
        local pids=$(lsof -ti :$port 2>/dev/null)
        if [ -n "$pids" ]; then
            echo "$pids" | xargs kill 2>/dev/null || true
            echo -e "${GREEN}✅ 已停止端口 $port 上的进程${NC}"
        fi
    fi
}

# 停止 dev-pids 文件中记录的进程
stop_from_pids_file() {
    local pids_file="$PROJECT_ROOT/.dev-pids"
    if [ -f "$pids_file" ]; then
        echo -e "${BLUE}📋 停止已记录的进程...${NC}"
        while read pid name; do
            if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
                kill "$pid" 2>/dev/null || true
                echo -e "   ${GREEN}✅ 已停止 $name (PID: $pid)${NC}"
            fi
        done < "$pids_file"
        rm -f "$pids_file"
    fi
}

# 停止 Node.js 开发服务器
stop_node_servers() {
    echo -e "${BLUE}🔧 停止 Node.js 服务...${NC}"

    # 停止后端 (端口 3000)
    local backend_pids=$(lsof -ti :3000 2>/dev/null)
    if [ -n "$backend_pids" ]; then
        echo "$backend_pids" | xargs kill 2>/dev/null || true
        echo -e "   ${GREEN}✅ 已停止后端服务 (端口 3000)${NC}"
    else
        echo -e "   ${YELLOW}⚠️  后端服务未运行${NC}"
    fi

    # 停止前端 (端口 5173)
    local frontend_pids=$(lsof -ti :5173 2>/dev/null)
    if [ -n "$frontend_pids" ]; then
        echo "$frontend_pids" | xargs kill 2>/dev/null || true
        echo -e "   ${GREEN}✅ 已停止前端服务 (端口 5173)${NC}"
    else
        echo -e "   ${YELLOW}⚠️  前端服务未运行${NC}"
    fi
}

# 停止 Python 服务
stop_python_servers() {
    echo -e "${BLUE}🐍 停止 Python 服务...${NC}"

    # 停止视频处理服务 (端口 8001)
    local video_pids=$(lsof -ti :8001 2>/dev/null)
    if [ -n "$video_pids" ]; then
        echo "$video_pids" | xargs kill 2>/dev/null || true
        echo -e "   ${GREEN}✅ 已停止视频处理服务 (端口 8001)${NC}"
    else
        echo -e "   ${YELLOW}⚠️  视频处理服务未运行${NC}"
    fi

    # 停止 AI 服务 (端口 8002)
    local ai_pids=$(lsof -ti :8002 2>/dev/null)
    if [ -n "$ai_pids" ]; then
        echo "$ai_pids" | xargs kill 2>/dev/null || true
        echo -e "   ${GREEN}✅ 已停止 AI 服务 (端口 8002)${NC}"
    else
        echo -e "   ${YELLOW}⚠️  AI 服务未运行${NC}"
    fi

    # 停止 Celery Worker
    local celery_pids=$(pgrep -f "celery.*worker" 2>/dev/null)
    if [ -n "$celery_pids" ]; then
        echo "$celery_pids" | xargs kill 2>/dev/null || true
        echo -e "   ${GREEN}✅ 已停止 Celery Worker${NC}"
    fi
}

# 清理 PID 文件
cleanup_pid_files() {
    echo -e "${BLUE}🧹 清理 PID 文件...${NC}"

    rm -f "$PROJECT_ROOT/backend/.backend.pid" 2>/dev/null
    rm -f "$PROJECT_ROOT/frontend/.frontend.pid" 2>/dev/null
    rm -f "$PROJECT_ROOT/.dev-pids" 2>/dev/null

    echo -e "   ${GREEN}✅ PID 文件已清理${NC}"
}

# 询问是否停止数据库
stop_databases() {
    echo ""
    echo -e "${BLUE}🗄️  数据库服务${NC}"

    # 检查 MongoDB
    local mongo_running=false
    if pgrep -x mongod > /dev/null 2>&1; then
        mongo_running=true
    elif docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^mongodb$'; then
        mongo_running=true
    fi

    # 检查 Redis
    local redis_running=false
    if redis-cli ping > /dev/null 2>&1; then
        redis_running=true
    fi

    if [ "$mongo_running" = true ] || [ "$redis_running" = true ]; then
        echo ""
        read -p "是否停止数据库服务 (MongoDB/Redis)? [y/N]: " -n 1 -r
        echo ""

        if [[ $REPLY =~ ^[Yy]$ ]]; then
            # 停止 MongoDB Docker 容器
            if docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^mongodb$'; then
                docker stop mongodb > /dev/null 2>&1
                echo -e "   ${GREEN}✅ 已停止 MongoDB (Docker)${NC}"
            fi

            # 停止 Homebrew MongoDB
            if command -v brew &> /dev/null; then
                brew services stop mongodb-community 2>/dev/null || true
            fi

            # 停止 Redis Docker 容器
            if docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^redis$'; then
                docker stop redis > /dev/null 2>&1
                echo -e "   ${GREEN}✅ 已停止 Redis (Docker)${NC}"
            fi

            # 停止 Homebrew Redis
            if command -v brew &> /dev/null; then
                brew services stop redis 2>/dev/null || true
            fi
        else
            echo -e "   ${YELLOW}⚠️  数据库服务保持运行${NC}"
        fi
    else
        echo -e "   ${YELLOW}⚠️  数据库服务未运行${NC}"
    fi
}

# 显示状态
show_status() {
    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}🎉 所有开发服务已停止${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "${BLUE}当前端口状态:${NC}"

    for port in 3000 5173 8001 8002; do
        if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
            echo -e "   端口 $port: ${RED}占用${NC}"
        else
            echo -e "   端口 $port: ${GREEN}空闲${NC}"
        fi
    done

    echo ""
    echo -e "${BLUE}重新启动:${NC}"
    echo "   ./scripts/start-dev.sh"
    echo ""
}

# ========== 主流程 ==========

stop_from_pids_file
stop_node_servers
stop_python_servers
cleanup_pid_files
stop_databases
show_status
