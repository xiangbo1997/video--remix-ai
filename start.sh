#!/bin/bash

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Video Remix AI - 一键启动脚本
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# 项目根目录
PROJECT_ROOT="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="$PROJECT_ROOT/logs"
PID_DIR="$PROJECT_ROOT/.pids"

# 存储所有子进程 PID
declare -a PIDS=()

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 工具函数
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[⚠]${NC} $1"
}

log_error() {
    echo -e "${RED}[✗]${NC} $1"
}

log_step() {
    echo ""
    echo -e "${CYAN}━━━ $1 ━━━${NC}"
}

# 检查命令是否存在
check_command() {
    if ! command -v "$1" &> /dev/null; then
        log_error "$1 未安装"
        return 1
    fi
    return 0
}

# 等待端口可用
wait_for_port() {
    local port=$1
    local name=$2
    local max_wait=${3:-30}
    local count=0

    while ! nc -z localhost "$port" 2>/dev/null; do
        if [ $count -ge $max_wait ]; then
            log_error "$name 启动超时 (端口 $port)"
            return 1
        fi
        sleep 1
        ((count++))
    done
    return 0
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 清理函数
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

cleanup() {
    echo ""
    log_step "停止所有服务"

    # 停止所有子进程
    for pid in "${PIDS[@]}"; do
        if kill -0 "$pid" 2>/dev/null; then
            kill "$pid" 2>/dev/null || true
        fi
    done

    # 停止 Docker 容器
    if [ "$USE_DOCKER_DB" = true ]; then
        log_info "停止 Docker 容器..."
        docker-compose stop mongodb redis 2>/dev/null || true
    fi

    # 清理 PID 文件
    rm -rf "$PID_DIR"

    log_success "所有服务已停止"
    exit 0
}

trap cleanup INT TERM

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 环境检查
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

check_environment() {
    log_step "检查环境"

    local missing=()

    # 检查必要命令
    check_command "node" || missing+=("node")
    check_command "npm" || missing+=("npm")
    check_command "docker" || missing+=("docker")

    # 检查 Python (可选)
    if check_command "python3"; then
        PYTHON_CMD="python3"
    elif check_command "python"; then
        PYTHON_CMD="python"
    else
        log_warn "Python 未安装，将跳过 Python 服务"
        PYTHON_CMD=""
    fi

    if [ ${#missing[@]} -ne 0 ]; then
        log_error "缺少必要依赖: ${missing[*]}"
        exit 1
    fi

    # 检查 Docker 是否运行
    if ! docker info &> /dev/null; then
        log_error "Docker 未运行，请先启动 Docker"
        exit 1
    fi

    log_success "环境检查通过"
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 启动数据库
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

start_databases() {
    log_step "启动数据库"

    USE_DOCKER_DB=true

    cd "$PROJECT_ROOT"

    # 启动 MongoDB 和 Redis
    log_info "启动 MongoDB 和 Redis..."
    docker-compose up -d mongodb redis

    # 等待 MongoDB
    log_info "等待 MongoDB 就绪..."
    if wait_for_port 27017 "MongoDB" 30; then
        log_success "MongoDB 已就绪 (端口 27017)"
    else
        exit 1
    fi

    # 等待 Redis
    log_info "等待 Redis 就绪..."
    if wait_for_port 6379 "Redis" 30; then
        log_success "Redis 已就绪 (端口 6379)"
    else
        exit 1
    fi
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 启动后端
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

start_backend() {
    log_step "启动后端服务"

    cd "$PROJECT_ROOT/backend"

    # 安装依赖
    if [ ! -d "node_modules" ]; then
        log_info "安装后端依赖..."
        npm install
    fi

    # 初始化数据库（首次运行）
    if [ ! -f ".db_initialized" ]; then
        log_info "初始化数据库..."
        npm run seed 2>/dev/null || log_warn "数据库 seed 跳过（可能已初始化）"
        touch .db_initialized
    fi

    # 启动服务
    log_info "启动后端 API..."
    npm run dev > "$LOG_DIR/backend.log" 2>&1 &
    local pid=$!
    PIDS+=($pid)
    echo $pid > "$PID_DIR/backend.pid"

    # 等待服务就绪
    if wait_for_port 3000 "Backend" 30; then
        log_success "后端已启动 (端口 3000, PID: $pid)"
    else
        exit 1
    fi
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 启动前端
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

start_frontend() {
    log_step "启动前端服务"

    cd "$PROJECT_ROOT/frontend"

    # 安装依赖
    if [ ! -d "node_modules" ]; then
        log_info "安装前端依赖..."
        npm install
    fi

    # 启动服务
    log_info "启动前端开发服务器..."
    npm run dev > "$LOG_DIR/frontend.log" 2>&1 &
    local pid=$!
    PIDS+=($pid)
    echo $pid > "$PID_DIR/frontend.pid"

    # 等待服务就绪
    if wait_for_port 5173 "Frontend" 30; then
        log_success "前端已启动 (端口 5173, PID: $pid)"
    else
        exit 1
    fi
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 启动 Python 服务（可选）
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

start_python_services() {
    if [ -z "$PYTHON_CMD" ]; then
        log_warn "跳过 Python 服务（Python 未安装）"
        return
    fi

    # 启动视频处理服务
    if [ -d "$PROJECT_ROOT/video-processor" ] && [ -f "$PROJECT_ROOT/video-processor/main.py" ]; then
        log_step "启动视频处理服务"

        cd "$PROJECT_ROOT/video-processor"

        # 安装依赖
        if [ -f "requirements.txt" ]; then
            log_info "安装 video-processor 依赖..."
            $PYTHON_CMD -m pip install -r requirements.txt -q 2>/dev/null || true
        fi

        # 启动服务
        log_info "启动 video-processor..."
        $PYTHON_CMD main.py > "$LOG_DIR/video-processor.log" 2>&1 &
        local pid=$!
        PIDS+=($pid)
        echo $pid > "$PID_DIR/video-processor.pid"

        if wait_for_port 8001 "Video Processor" 30; then
            log_success "视频处理服务已启动 (端口 8001, PID: $pid)"
        else
            log_warn "视频处理服务启动失败"
        fi

        # 启动 Celery Worker
        log_info "启动 Celery Worker..."
        celery -A tasks worker --loglevel=info > "$LOG_DIR/celery.log" 2>&1 &
        local celery_pid=$!
        PIDS+=($celery_pid)
        echo $celery_pid > "$PID_DIR/celery.pid"
        log_success "Celery Worker 已启动 (PID: $celery_pid)"
    fi

    # 启动 AI 服务
    if [ -d "$PROJECT_ROOT/ai-service" ] && [ -f "$PROJECT_ROOT/ai-service/main.py" ]; then
        log_step "启动 AI 服务"

        cd "$PROJECT_ROOT/ai-service"

        # 安装依赖
        if [ -f "requirements.txt" ]; then
            log_info "安装 ai-service 依赖..."
            $PYTHON_CMD -m pip install -r requirements.txt -q 2>/dev/null || true
        fi

        # 启动服务
        log_info "启动 ai-service..."
        $PYTHON_CMD main.py > "$LOG_DIR/ai-service.log" 2>&1 &
        local pid=$!
        PIDS+=($pid)
        echo $pid > "$PID_DIR/ai-service.pid"

        if wait_for_port 8002 "AI Service" 30; then
            log_success "AI 服务已启动 (端口 8002, PID: $pid)"
        else
            log_warn "AI 服务启动失败"
        fi
    fi
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 显示启动信息
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

show_banner() {
    echo ""
    echo -e "${CYAN}"
    echo "╔═══════════════════════════════════════════════════════════════╗"
    echo "║                                                               ║"
    echo "║              🎬  Video Remix AI  🎬                           ║"
    echo "║                                                               ║"
    echo "╚═══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

show_status() {
    echo ""
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}  🎉 所有服务已启动！${NC}"
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "  ${CYAN}服务地址:${NC}"
    echo "    📱 前端:           http://localhost:5173"
    echo "    🔧 后端 API:       http://localhost:3000"
    echo "    🎬 视频处理:       http://localhost:8001"
    echo "    🤖 AI 服务:        http://localhost:8002"
    echo ""
    echo -e "  ${CYAN}数据库:${NC}"
    echo "    🗄️  MongoDB:        mongodb://localhost:27017"
    echo "    📦 Redis:          redis://localhost:6379"
    echo ""
    echo -e "  ${CYAN}默认账号:${NC}"
    echo "    📧 邮箱: admin@videoremix.ai"
    echo "    🔑 密码: admin123"
    echo ""
    echo -e "  ${CYAN}日志文件:${NC}"
    echo "    📝 logs/backend.log"
    echo "    📝 logs/frontend.log"
    echo "    📝 logs/video-processor.log"
    echo "    📝 logs/ai-service.log"
    echo ""
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "  ${YELLOW}按 Ctrl+C 停止所有服务${NC}"
    echo ""
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 主流程
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

main() {
    show_banner

    # 创建必要目录
    mkdir -p "$LOG_DIR" "$PID_DIR"

    # 检查环境
    check_environment

    # 启动各服务
    start_databases
    start_backend
    start_frontend
    start_python_services

    # 显示状态
    show_status

    # 保持脚本运行
    wait
}

main "$@"
