#!/bin/bash

# Video Remix AI 服务健康检查脚本

# 颜色定义
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}🏥 Video Remix AI 服务健康检查${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# 统计
TOTAL=0
HEALTHY=0
UNHEALTHY=0

# 检查服务函数
check_service() {
    local name=$1
    local url=$2
    local expected_status=${3:-200}

    TOTAL=$((TOTAL + 1))

    echo -n "   $name: "

    # 使用 curl 检查
    local response=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 5 "$url" 2>/dev/null)

    if [ "$response" = "$expected_status" ]; then
        echo -e "${GREEN}✅ 健康 (HTTP $response)${NC}"
        HEALTHY=$((HEALTHY + 1))
        return 0
    elif [ "$response" = "000" ]; then
        echo -e "${RED}❌ 无法连接${NC}"
        UNHEALTHY=$((UNHEALTHY + 1))
        return 1
    else
        echo -e "${YELLOW}⚠️  响应异常 (HTTP $response)${NC}"
        UNHEALTHY=$((UNHEALTHY + 1))
        return 1
    fi
}

# 检查端口函数
check_port() {
    local name=$1
    local port=$2

    TOTAL=$((TOTAL + 1))

    echo -n "   $name (端口 $port): "

    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo -e "${GREEN}✅ 运行中${NC}"
        HEALTHY=$((HEALTHY + 1))
        return 0
    else
        echo -e "${RED}❌ 未运行${NC}"
        UNHEALTHY=$((UNHEALTHY + 1))
        return 1
    fi
}

# 检查 MongoDB
check_mongodb() {
    TOTAL=$((TOTAL + 1))

    echo -n "   MongoDB: "

    # 方式1: 检查本地进程
    if pgrep -x mongod > /dev/null 2>&1; then
        echo -e "${GREEN}✅ 运行中 (本地服务)${NC}"
        HEALTHY=$((HEALTHY + 1))
        return 0
    fi

    # 方式2: 检查 Docker 容器
    if docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^mongodb$'; then
        echo -e "${GREEN}✅ 运行中 (Docker)${NC}"
        HEALTHY=$((HEALTHY + 1))
        return 0
    fi

    # 方式3: 尝试连接
    if command -v mongosh &> /dev/null; then
        if mongosh --eval "db.adminCommand('ping')" --quiet > /dev/null 2>&1; then
            echo -e "${GREEN}✅ 运行中${NC}"
            HEALTHY=$((HEALTHY + 1))
            return 0
        fi
    fi

    echo -e "${RED}❌ 未运行${NC}"
    UNHEALTHY=$((UNHEALTHY + 1))
    return 1
}

# 检查 Redis
check_redis() {
    TOTAL=$((TOTAL + 1))

    echo -n "   Redis: "

    if redis-cli ping > /dev/null 2>&1; then
        echo -e "${GREEN}✅ 运行中${NC}"
        HEALTHY=$((HEALTHY + 1))
        return 0
    fi

    # 检查 Docker 容器
    if docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^redis$'; then
        echo -e "${GREEN}✅ 运行中 (Docker)${NC}"
        HEALTHY=$((HEALTHY + 1))
        return 0
    fi

    echo -e "${RED}❌ 未运行${NC}"
    UNHEALTHY=$((UNHEALTHY + 1))
    return 1
}

# 检查磁盘空间
check_disk_space() {
    echo -n "   磁盘空间: "

    local usage=$(df -h . | awk 'NR==2 {print $5}' | sed 's/%//')

    if [ "$usage" -lt 80 ]; then
        echo -e "${GREEN}✅ 正常 (已用 $usage%)${NC}"
    elif [ "$usage" -lt 90 ]; then
        echo -e "${YELLOW}⚠️  警告 (已用 $usage%)${NC}"
    else
        echo -e "${RED}❌ 危险 (已用 $usage%)${NC}"
    fi
}

# 检查内存使用
check_memory() {
    echo -n "   内存使用: "

    if [ "$(uname)" = "Darwin" ]; then
        # macOS
        local mem_info=$(vm_stat | grep -E "Pages (free|active|inactive|wired)")
        local free=$(echo "$mem_info" | grep "free" | awk '{print $3}' | sed 's/\.//')
        local active=$(echo "$mem_info" | grep "active" | awk '{print $3}' | sed 's/\.//')
        local inactive=$(echo "$mem_info" | grep "inactive" | awk '{print $3}' | sed 's/\.//')
        local wired=$(echo "$mem_info" | grep "wired" | awk '{print $4}' | sed 's/\.//')

        local total=$((free + active + inactive + wired))
        local used=$((active + wired))
        local usage=$((used * 100 / total))

        echo -e "${GREEN}✅ 正常 (已用约 $usage%)${NC}"
    else
        # Linux
        local usage=$(free | grep Mem | awk '{printf "%.0f", $3/$2 * 100}')
        echo -e "${GREEN}✅ 正常 (已用 $usage%)${NC}"
    fi
}

# ========== 开始检查 ==========

echo -e "${BLUE}🗄️  数据库服务${NC}"
check_mongodb
check_redis

echo ""
echo -e "${BLUE}🔧 应用服务${NC}"
check_port "后端 API" 3000
check_port "前端" 5173
check_port "视频处理服务" 8001
check_port "AI 服务" 8002

echo ""
echo -e "${BLUE}🌐 HTTP 端点${NC}"

# 如果后端运行，检查健康端点
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null 2>&1; then
    check_service "后端健康检查" "http://localhost:3000/api/v1/health"
fi

# 如果前端运行，检查页面
if lsof -Pi :5173 -sTCP:LISTEN -t >/dev/null 2>&1; then
    check_service "前端页面" "http://localhost:5173"
fi

echo ""
echo -e "${BLUE}💻 系统资源${NC}"
check_disk_space
check_memory

# ========== 汇总 ==========

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}📊 检查汇总${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "   总计检查: $TOTAL"
echo -e "   ${GREEN}健康: $HEALTHY${NC}"
echo -e "   ${RED}异常: $UNHEALTHY${NC}"

if [ $UNHEALTHY -eq 0 ]; then
    echo ""
    echo -e "   ${GREEN}🎉 所有服务运行正常！${NC}"
else
    echo ""
    echo -e "   ${YELLOW}⚠️  存在 $UNHEALTHY 个服务异常${NC}"
    echo ""
    echo -e "${BLUE}建议操作:${NC}"
    echo "   1. 启动服务:    ./scripts/start-dev.sh"
    echo "   2. 查看日志:    tail -f logs/backend.log"
    echo "   3. 重启服务:    ./scripts/stop-dev.sh && ./scripts/start-dev.sh"
fi

echo ""

# 返回退出码
exit $UNHEALTHY
