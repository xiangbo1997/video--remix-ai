#!/bin/bash

# Video Remix AI 数据库备份脚本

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
BACKUP_DIR="$PROJECT_ROOT/backups"
DB_NAME="${MONGODB_DB:-videoremix}"
MONGODB_URI="${MONGODB_URI:-mongodb://localhost:27017}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_NAME="backup_${DB_NAME}_${TIMESTAMP}"

# 保留备份数量
MAX_BACKUPS=${MAX_BACKUPS:-10}

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}💾 Video Remix AI 数据库备份${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# 创建备份目录
mkdir -p "$BACKUP_DIR"

# 检查 MongoDB 工具
check_mongo_tools() {
    echo -e "${BLUE}🔍 检查 MongoDB 工具...${NC}"

    if command -v mongodump &> /dev/null; then
        echo -e "   ${GREEN}✅ mongodump 已安装${NC}"
        return 0
    fi

    echo -e "   ${RED}❌ mongodump 未安装${NC}"
    echo ""
    echo -e "${YELLOW}请安装 MongoDB Database Tools:${NC}"
    echo "   brew tap mongodb/brew"
    echo "   brew install mongodb-database-tools"
    exit 1
}

# 检查 MongoDB 连接
check_mongodb() {
    echo -e "${BLUE}🔗 检查 MongoDB 连接...${NC}"

    if mongosh --eval "db.adminCommand('ping')" "$MONGODB_URI/$DB_NAME" --quiet > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ MongoDB 连接正常${NC}"
        return 0
    fi

    # 尝试旧版 mongo
    if command -v mongo &> /dev/null; then
        if mongo --eval "db.adminCommand('ping')" "$MONGODB_URI/$DB_NAME" --quiet > /dev/null 2>&1; then
            echo -e "   ${GREEN}✅ MongoDB 连接正常${NC}"
            return 0
        fi
    fi

    echo -e "   ${RED}❌ 无法连接到 MongoDB${NC}"
    echo -e "   ${YELLOW}请确保 MongoDB 正在运行${NC}"
    exit 1
}

# 执行备份
do_backup() {
    echo ""
    echo -e "${BLUE}📦 开始备份数据库...${NC}"
    echo -e "   数据库: $DB_NAME"
    echo -e "   备份位置: $BACKUP_DIR/$BACKUP_NAME"
    echo ""

    # 执行 mongodump
    mongodump \
        --uri="$MONGODB_URI" \
        --db="$DB_NAME" \
        --out="$BACKUP_DIR/$BACKUP_NAME" \
        --quiet

    if [ $? -eq 0 ]; then
        # 压缩备份
        echo -e "${BLUE}🗜️  压缩备份文件...${NC}"
        cd "$BACKUP_DIR"
        tar -czf "${BACKUP_NAME}.tar.gz" "$BACKUP_NAME"
        rm -rf "$BACKUP_NAME"

        # 计算文件大小
        local size=$(du -h "${BACKUP_NAME}.tar.gz" | cut -f1)

        echo ""
        echo -e "${GREEN}✅ 备份完成！${NC}"
        echo -e "   文件: ${BACKUP_NAME}.tar.gz"
        echo -e "   大小: $size"
    else
        echo -e "${RED}❌ 备份失败${NC}"
        exit 1
    fi
}

# 清理旧备份
cleanup_old_backups() {
    echo ""
    echo -e "${BLUE}🧹 清理旧备份 (保留最近 $MAX_BACKUPS 个)...${NC}"

    cd "$BACKUP_DIR"

    # 获取备份文件数量
    local count=$(ls -1 backup_*.tar.gz 2>/dev/null | wc -l | tr -d ' ')

    if [ "$count" -gt "$MAX_BACKUPS" ]; then
        local delete_count=$((count - MAX_BACKUPS))
        echo -e "   ${YELLOW}删除 $delete_count 个旧备份${NC}"

        ls -1t backup_*.tar.gz | tail -n "$delete_count" | while read file; do
            rm -f "$file"
            echo -e "   ${RED}删除: $file${NC}"
        done
    else
        echo -e "   ${GREEN}✅ 无需清理 (当前 $count 个备份)${NC}"
    fi
}

# 列出备份
list_backups() {
    echo ""
    echo -e "${BLUE}📋 现有备份:${NC}"

    if [ -d "$BACKUP_DIR" ]; then
        local count=$(ls -1 "$BACKUP_DIR"/backup_*.tar.gz 2>/dev/null | wc -l | tr -d ' ')

        if [ "$count" -gt 0 ]; then
            ls -lht "$BACKUP_DIR"/backup_*.tar.gz | head -20 | while read line; do
                echo "   $line"
            done
            echo ""
            echo -e "   总计: $count 个备份"
        else
            echo -e "   ${YELLOW}暂无备份${NC}"
        fi
    else
        echo -e "   ${YELLOW}备份目录不存在${NC}"
    fi
}

# 恢复备份
restore_backup() {
    local backup_file=$1

    if [ -z "$backup_file" ]; then
        echo -e "${RED}❌ 请指定备份文件${NC}"
        echo ""
        echo "用法: $0 restore <backup_file.tar.gz>"
        list_backups
        exit 1
    fi

    if [ ! -f "$BACKUP_DIR/$backup_file" ]; then
        echo -e "${RED}❌ 备份文件不存在: $backup_file${NC}"
        list_backups
        exit 1
    fi

    echo ""
    echo -e "${YELLOW}⚠️  警告: 恢复操作将覆盖当前数据库！${NC}"
    read -p "确定要恢复吗? [y/N]: " -n 1 -r
    echo ""

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${YELLOW}已取消${NC}"
        exit 0
    fi

    echo ""
    echo -e "${BLUE}📦 开始恢复数据库...${NC}"

    # 解压备份
    cd "$BACKUP_DIR"
    local backup_name="${backup_file%.tar.gz}"
    tar -xzf "$backup_file"

    # 执行恢复
    mongorestore \
        --uri="$MONGODB_URI" \
        --db="$DB_NAME" \
        --drop \
        "$BACKUP_DIR/$backup_name/$DB_NAME" \
        --quiet

    if [ $? -eq 0 ]; then
        rm -rf "$backup_name"
        echo ""
        echo -e "${GREEN}✅ 恢复完成！${NC}"
    else
        rm -rf "$backup_name"
        echo -e "${RED}❌ 恢复失败${NC}"
        exit 1
    fi
}

# 显示帮助
show_help() {
    echo "用法: $0 [命令]"
    echo ""
    echo "命令:"
    echo "  backup    创建新备份 (默认)"
    echo "  restore   恢复备份"
    echo "  list      列出所有备份"
    echo "  clean     清理旧备份"
    echo "  help      显示帮助"
    echo ""
    echo "示例:"
    echo "  $0                              # 创建备份"
    echo "  $0 backup                       # 创建备份"
    echo "  $0 restore backup_xxx.tar.gz   # 恢复指定备份"
    echo "  $0 list                         # 列出备份"
    echo ""
    echo "环境变量:"
    echo "  MONGODB_URI    MongoDB 连接字符串 (默认: mongodb://localhost:27017)"
    echo "  MONGODB_DB     数据库名称 (默认: videoremix)"
    echo "  MAX_BACKUPS    保留备份数量 (默认: 10)"
}

# ========== 主流程 ==========

case "${1:-backup}" in
    backup)
        check_mongo_tools
        check_mongodb
        do_backup
        cleanup_old_backups
        list_backups
        ;;
    restore)
        check_mongo_tools
        check_mongodb
        restore_backup "$2"
        ;;
    list)
        list_backups
        ;;
    clean)
        cleanup_old_backups
        list_backups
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

echo ""
