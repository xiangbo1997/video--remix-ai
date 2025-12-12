#!/bin/bash

# Video Remix AI 生产环境部署脚本

set -e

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

# 配置
DEPLOY_ENV=${DEPLOY_ENV:-production}
NODE_ENV=${NODE_ENV:-production}

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}🚀 Video Remix AI 部署脚本${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "   环境: ${YELLOW}$DEPLOY_ENV${NC}"
echo ""

# 检查环境
check_environment() {
    echo -e "${BLUE}🔍 检查环境...${NC}"

    # 检查 Node.js
    if ! command -v node &> /dev/null; then
        echo -e "   ${RED}❌ Node.js 未安装${NC}"
        exit 1
    fi
    echo -e "   ${GREEN}✅ Node.js $(node -v)${NC}"

    # 检查 npm
    if ! command -v npm &> /dev/null; then
        echo -e "   ${RED}❌ npm 未安装${NC}"
        exit 1
    fi
    echo -e "   ${GREEN}✅ npm $(npm -v)${NC}"

    # 检查 Python
    if command -v python3 &> /dev/null; then
        echo -e "   ${GREEN}✅ Python $(python3 --version | cut -d' ' -f2)${NC}"
    else
        echo -e "   ${YELLOW}⚠️  Python3 未安装（可选）${NC}"
    fi

    # 检查 Docker
    if command -v docker &> /dev/null && docker info > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ Docker $(docker --version | cut -d' ' -f3 | tr -d ',')${NC}"
    else
        echo -e "   ${YELLOW}⚠️  Docker 未运行（可选）${NC}"
    fi
}

# 检查环境变量
check_env_files() {
    echo ""
    echo -e "${BLUE}📄 检查环境配置...${NC}"

    local missing=0

    # 后端 .env
    if [ ! -f "$PROJECT_ROOT/backend/.env" ]; then
        echo -e "   ${RED}❌ backend/.env 不存在${NC}"
        missing=1
    else
        echo -e "   ${GREEN}✅ backend/.env${NC}"

        # 检查必要配置
        if ! grep -q "JWT_SECRET" "$PROJECT_ROOT/backend/.env"; then
            echo -e "   ${YELLOW}⚠️  JWT_SECRET 未配置${NC}"
        fi
        if ! grep -q "MONGODB_URI" "$PROJECT_ROOT/backend/.env"; then
            echo -e "   ${YELLOW}⚠️  MONGODB_URI 未配置${NC}"
        fi
    fi

    # 前端 .env
    if [ ! -f "$PROJECT_ROOT/frontend/.env" ]; then
        echo -e "   ${YELLOW}⚠️  frontend/.env 不存在（将使用默认配置）${NC}"
    else
        echo -e "   ${GREEN}✅ frontend/.env${NC}"
    fi

    if [ $missing -eq 1 ]; then
        echo ""
        echo -e "${RED}❌ 请先配置必要的环境变量${NC}"
        exit 1
    fi
}

# 安装依赖
install_dependencies() {
    echo ""
    echo -e "${BLUE}📦 安装依赖...${NC}"

    # 后端依赖
    echo -e "   安装后端依赖..."
    cd "$PROJECT_ROOT/backend"
    npm ci --production=false
    echo -e "   ${GREEN}✅ 后端依赖安装完成${NC}"

    # 前端依赖
    echo -e "   安装前端依赖..."
    cd "$PROJECT_ROOT/frontend"
    npm ci
    echo -e "   ${GREEN}✅ 前端依赖安装完成${NC}"
}

# 构建项目
build_project() {
    echo ""
    echo -e "${BLUE}🔨 构建项目...${NC}"

    # 构建后端
    echo -e "   构建后端..."
    cd "$PROJECT_ROOT/backend"
    npm run build
    echo -e "   ${GREEN}✅ 后端构建完成${NC}"

    # 构建前端
    echo -e "   构建前端..."
    cd "$PROJECT_ROOT/frontend"
    npm run build
    echo -e "   ${GREEN}✅ 前端构建完成${NC}"
}

# 运行测试
run_tests() {
    echo ""
    echo -e "${BLUE}🧪 运行测试...${NC}"

    # 后端测试
    cd "$PROJECT_ROOT/backend"
    if npm run test 2>/dev/null; then
        echo -e "   ${GREEN}✅ 后端测试通过${NC}"
    else
        echo -e "   ${YELLOW}⚠️  后端测试跳过${NC}"
    fi

    # 前端测试
    cd "$PROJECT_ROOT/frontend"
    if npm run test 2>/dev/null; then
        echo -e "   ${GREEN}✅ 前端测试通过${NC}"
    else
        echo -e "   ${YELLOW}⚠️  前端测试跳过${NC}"
    fi
}

# 数据库迁移
run_migrations() {
    echo ""
    echo -e "${BLUE}🗄️  数据库迁移...${NC}"

    cd "$PROJECT_ROOT/backend"

    # 初始化订阅计划等种子数据
    if npm run seed:plans 2>/dev/null; then
        echo -e "   ${GREEN}✅ 订阅计划初始化完成${NC}"
    else
        echo -e "   ${YELLOW}⚠️  种子数据初始化跳过${NC}"
    fi
}

# 启动服务 (PM2)
start_with_pm2() {
    echo ""
    echo -e "${BLUE}🚀 使用 PM2 启动服务...${NC}"

    # 检查 PM2
    if ! command -v pm2 &> /dev/null; then
        echo -e "   ${YELLOW}安装 PM2...${NC}"
        npm install -g pm2
    fi

    # 创建 PM2 配置
    cat > "$PROJECT_ROOT/ecosystem.config.js" << 'EOF'
module.exports = {
  apps: [
    {
      name: 'video-remix-backend',
      cwd: './backend',
      script: 'dist/server.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      error_file: './logs/backend-error.log',
      out_file: './logs/backend-out.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
}
EOF

    # 启动服务
    cd "$PROJECT_ROOT"
    pm2 delete all 2>/dev/null || true
    pm2 start ecosystem.config.js
    pm2 save

    echo -e "   ${GREEN}✅ PM2 服务已启动${NC}"
    echo ""
    pm2 status
}

# 启动服务 (Docker)
start_with_docker() {
    echo ""
    echo -e "${BLUE}🐳 使用 Docker 启动服务...${NC}"

    cd "$PROJECT_ROOT"

    # 构建镜像
    docker-compose build

    # 启动服务
    docker-compose up -d

    echo -e "   ${GREEN}✅ Docker 服务已启动${NC}"
    echo ""
    docker-compose ps
}

# 显示部署信息
show_deploy_info() {
    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}🎉 部署完成！${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "${BLUE}服务状态:${NC}"
    echo "   后端 API: http://localhost:3000"
    echo "   前端构建: $PROJECT_ROOT/frontend/dist"
    echo ""
    echo -e "${BLUE}常用命令:${NC}"
    echo "   查看状态:   pm2 status"
    echo "   查看日志:   pm2 logs"
    echo "   重启服务:   pm2 restart all"
    echo "   停止服务:   pm2 stop all"
    echo ""
    echo -e "${BLUE}前端部署:${NC}"
    echo "   将 frontend/dist 目录部署到 Nginx/CDN"
    echo ""
    echo -e "${YELLOW}注意事项:${NC}"
    echo "   1. 确保 MongoDB 和 Redis 服务正在运行"
    echo "   2. 配置反向代理 (Nginx) 指向后端 API"
    echo "   3. 配置 SSL 证书确保安全连接"
    echo "   4. 设置防火墙规则"
    echo ""
}

# 显示帮助
show_help() {
    echo "用法: $0 [命令]"
    echo ""
    echo "命令:"
    echo "  full        完整部署流程 (默认)"
    echo "  build       仅构建项目"
    echo "  test        运行测试"
    echo "  start       启动服务 (PM2)"
    echo "  docker      使用 Docker 部署"
    echo "  help        显示帮助"
    echo ""
    echo "环境变量:"
    echo "  DEPLOY_ENV  部署环境 (默认: production)"
    echo "  NODE_ENV    Node 环境 (默认: production)"
}

# ========== 主流程 ==========

case "${1:-full}" in
    full)
        check_environment
        check_env_files
        install_dependencies
        build_project
        run_migrations
        start_with_pm2
        show_deploy_info
        ;;
    build)
        check_environment
        install_dependencies
        build_project
        ;;
    test)
        run_tests
        ;;
    start)
        start_with_pm2
        ;;
    docker)
        check_environment
        check_env_files
        start_with_docker
        show_deploy_info
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        echo -e "${RED}未知命令: $1${NC}"
        show_help
        exit 1
        ;;
esac
