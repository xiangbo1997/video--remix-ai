#!/bin/bash

# Video Remix AI 清理脚本
# 清理临时文件、日志、缓存等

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
LOG_RETENTION_DAYS=${LOG_RETENTION_DAYS:-7}
TEMP_RETENTION_DAYS=${TEMP_RETENTION_DAYS:-1}

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}🧹 Video Remix AI 清理脚本${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# 统计
TOTAL_FREED=0

# 获取目录大小
get_dir_size() {
    local dir=$1
    if [ -d "$dir" ]; then
        du -sh "$dir" 2>/dev/null | cut -f1
    else
        echo "0"
    fi
}

# 清理日志文件
clean_logs() {
    echo -e "${BLUE}📝 清理日志文件 (保留 $LOG_RETENTION_DAYS 天)...${NC}"

    local log_dirs=(
        "$PROJECT_ROOT/logs"
        "$PROJECT_ROOT/backend/logs"
        "$PROJECT_ROOT/frontend/logs"
        "$PROJECT_ROOT/video-processor/logs"
        "$PROJECT_ROOT/ai-service/logs"
    )

    local count=0

    for dir in "${log_dirs[@]}"; do
        if [ -d "$dir" ]; then
            local before_size=$(get_dir_size "$dir")

            # 删除旧日志
            find "$dir" -name "*.log" -type f -mtime +$LOG_RETENTION_DAYS -delete 2>/dev/null
            find "$dir" -name "*.log.*" -type f -mtime +$LOG_RETENTION_DAYS -delete 2>/dev/null

            local after_size=$(get_dir_size "$dir")
            count=$((count + 1))
        fi
    done

    echo -e "   ${GREEN}✅ 已清理 $count 个日志目录${NC}"
}

# 清理临时文件
clean_temp() {
    echo -e "${BLUE}🗑️  清理临时文件 (保留 $TEMP_RETENTION_DAYS 天)...${NC}"

    local temp_dirs=(
        "$PROJECT_ROOT/backend/outputs/temp"
        "$PROJECT_ROOT/backend/outputs/frames"
        "$PROJECT_ROOT/backend/tmp"
        "$PROJECT_ROOT/video-processor/temp"
        "$PROJECT_ROOT/ai-service/temp"
    )

    local count=0

    for dir in "${temp_dirs[@]}"; do
        if [ -d "$dir" ]; then
            local before=$(find "$dir" -type f 2>/dev/null | wc -l | tr -d ' ')

            # 删除旧临时文件
            find "$dir" -type f -mtime +$TEMP_RETENTION_DAYS -delete 2>/dev/null

            # 删除空目录
            find "$dir" -type d -empty -delete 2>/dev/null

            local after=$(find "$dir" -type f 2>/dev/null | wc -l | tr -d ' ')
            local deleted=$((before - after))

            if [ $deleted -gt 0 ]; then
                echo -e "   已删除 $deleted 个文件: $dir"
                count=$((count + deleted))
            fi
        fi
    done

    echo -e "   ${GREEN}✅ 共删除 $count 个临时文件${NC}"
}

# 清理 Node.js 缓存
clean_node_cache() {
    echo -e "${BLUE}📦 清理 Node.js 缓存...${NC}"

    # 清理 npm 缓存
    if command -v npm &> /dev/null; then
        npm cache clean --force 2>/dev/null || true
        echo -e "   ${GREEN}✅ npm 缓存已清理${NC}"
    fi

    # 清理 .cache 目录
    local cache_dirs=(
        "$PROJECT_ROOT/frontend/.cache"
        "$PROJECT_ROOT/frontend/node_modules/.cache"
        "$PROJECT_ROOT/backend/node_modules/.cache"
    )

    for dir in "${cache_dirs[@]}"; do
        if [ -d "$dir" ]; then
            rm -rf "$dir"
            echo -e "   已删除: $dir"
        fi
    done
}

# 清理 Python 缓存
clean_python_cache() {
    echo -e "${BLUE}🐍 清理 Python 缓存...${NC}"

    local python_dirs=(
        "$PROJECT_ROOT/video-processor"
        "$PROJECT_ROOT/ai-service"
    )

    local count=0

    for dir in "${python_dirs[@]}"; do
        if [ -d "$dir" ]; then
            # 删除 __pycache__
            find "$dir" -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true

            # 删除 .pyc 文件
            find "$dir" -type f -name "*.pyc" -delete 2>/dev/null || true

            # 删除 .pyo 文件
            find "$dir" -type f -name "*.pyo" -delete 2>/dev/null || true

            count=$((count + 1))
        fi
    done

    echo -e "   ${GREEN}✅ 已清理 $count 个 Python 项目${NC}"
}

# 清理构建产物
clean_build() {
    echo -e "${BLUE}🔨 清理构建产物...${NC}"

    # 前端构建产物
    if [ -d "$PROJECT_ROOT/frontend/dist" ]; then
        local size=$(get_dir_size "$PROJECT_ROOT/frontend/dist")
        rm -rf "$PROJECT_ROOT/frontend/dist"
        echo -e "   已删除 frontend/dist ($size)"
    fi

    # 后端构建产物
    if [ -d "$PROJECT_ROOT/backend/dist" ]; then
        local size=$(get_dir_size "$PROJECT_ROOT/backend/dist")
        rm -rf "$PROJECT_ROOT/backend/dist"
        echo -e "   已删除 backend/dist ($size)"
    fi

    echo -e "   ${GREEN}✅ 构建产物已清理${NC}"
}

# 清理上传文件（可选）
clean_uploads() {
    echo -e "${BLUE}📁 检查上传文件...${NC}"

    local uploads_dir="$PROJECT_ROOT/backend/uploads"

    if [ -d "$uploads_dir" ]; then
        local count=$(find "$uploads_dir" -type f 2>/dev/null | wc -l | tr -d ' ')
        local size=$(get_dir_size "$uploads_dir")

        echo -e "   上传文件: $count 个 ($size)"

        if [ "$count" -gt 0 ]; then
            echo ""
            read -p "是否清理所有上传文件? [y/N]: " -n 1 -r
            echo ""

            if [[ $REPLY =~ ^[Yy]$ ]]; then
                rm -rf "$uploads_dir"/*
                echo -e "   ${GREEN}✅ 上传文件已清理${NC}"
            else
                echo -e "   ${YELLOW}⚠️  保留上传文件${NC}"
            fi
        fi
    else
        echo -e "   ${YELLOW}上传目录不存在${NC}"
    fi
}

# 清理输出文件（可选）
clean_outputs() {
    echo -e "${BLUE}🎬 检查输出文件...${NC}"

    local outputs_dir="$PROJECT_ROOT/backend/outputs"

    if [ -d "$outputs_dir" ]; then
        local video_count=$(find "$outputs_dir/videos" -type f 2>/dev/null | wc -l | tr -d ' ')
        local thumb_count=$(find "$outputs_dir/thumbnails" -type f 2>/dev/null | wc -l | tr -d ' ')
        local size=$(get_dir_size "$outputs_dir")

        echo -e "   输出视频: $video_count 个"
        echo -e "   缩略图: $thumb_count 个"
        echo -e "   总大小: $size"

        local total=$((video_count + thumb_count))

        if [ "$total" -gt 0 ]; then
            echo ""
            read -p "是否清理所有输出文件? [y/N]: " -n 1 -r
            echo ""

            if [[ $REPLY =~ ^[Yy]$ ]]; then
                rm -rf "$outputs_dir/videos"/*
                rm -rf "$outputs_dir/thumbnails"/*
                echo -e "   ${GREEN}✅ 输出文件已清理${NC}"
            else
                echo -e "   ${YELLOW}⚠️  保留输出文件${NC}"
            fi
        fi
    else
        echo -e "   ${YELLOW}输出目录不存在${NC}"
    fi
}

# 显示磁盘使用情况
show_disk_usage() {
    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}💾 项目磁盘使用情况${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""

    echo -e "   项目总大小:    $(get_dir_size "$PROJECT_ROOT")"
    echo -e "   后端:          $(get_dir_size "$PROJECT_ROOT/backend")"
    echo -e "   前端:          $(get_dir_size "$PROJECT_ROOT/frontend")"
    echo -e "   上传文件:      $(get_dir_size "$PROJECT_ROOT/backend/uploads")"
    echo -e "   输出文件:      $(get_dir_size "$PROJECT_ROOT/backend/outputs")"
    echo -e "   日志:          $(get_dir_size "$PROJECT_ROOT/logs")"
    echo -e "   备份:          $(get_dir_size "$PROJECT_ROOT/backups")"
    echo -e "   node_modules:  $(get_dir_size "$PROJECT_ROOT/backend/node_modules") + $(get_dir_size "$PROJECT_ROOT/frontend/node_modules")"
}

# 显示帮助
show_help() {
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  --all           清理所有（包括上传和输出）"
    echo "  --logs          仅清理日志"
    echo "  --temp          仅清理临时文件"
    echo "  --cache         仅清理缓存"
    echo "  --build         仅清理构建产物"
    echo "  --uploads       清理上传文件"
    echo "  --outputs       清理输出文件"
    echo "  --disk          显示磁盘使用情况"
    echo "  --help          显示帮助"
    echo ""
    echo "环境变量:"
    echo "  LOG_RETENTION_DAYS   日志保留天数 (默认: 7)"
    echo "  TEMP_RETENTION_DAYS  临时文件保留天数 (默认: 1)"
}

# ========== 主流程 ==========

case "${1:-}" in
    --all)
        clean_logs
        clean_temp
        clean_node_cache
        clean_python_cache
        clean_build
        clean_uploads
        clean_outputs
        show_disk_usage
        ;;
    --logs)
        clean_logs
        ;;
    --temp)
        clean_temp
        ;;
    --cache)
        clean_node_cache
        clean_python_cache
        ;;
    --build)
        clean_build
        ;;
    --uploads)
        clean_uploads
        ;;
    --outputs)
        clean_outputs
        ;;
    --disk)
        show_disk_usage
        ;;
    --help|-h)
        show_help
        ;;
    "")
        # 默认清理
        clean_logs
        clean_temp
        clean_node_cache
        clean_python_cache
        show_disk_usage
        ;;
    *)
        echo -e "${RED}未知选项: $1${NC}"
        show_help
        exit 1
        ;;
esac

echo ""
echo -e "${GREEN}🎉 清理完成！${NC}"
echo ""
