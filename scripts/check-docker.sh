#!/bin/bash

# 检查 Docker 安装状态

echo "🔍 检查 Docker 安装状态..."
echo ""

# 检查 Docker Desktop 是否已安装
if [ -d "/Applications/Docker.app" ]; then
    echo "✅ Docker Desktop 已安装"
    
    # 检查 Docker 是否运行
    if docker info > /dev/null 2>&1; then
        echo "✅ Docker 正在运行"
        docker --version
        echo ""
        echo "🎉 Docker 已就绪！"
        echo ""
        echo "下一步: 启动开发环境"
        echo "  ./scripts/start-dev.sh"
    else
        echo "⚠️  Docker 未运行"
        echo ""
        echo "请启动 Docker Desktop:"
        echo "  open -a Docker"
        echo ""
        echo "等待 Docker 启动后（约30秒），重新运行此脚本"
    fi
else
    echo "❌ Docker Desktop 未安装"
    echo ""
    echo "正在安装中，请检查终端是否需要输入密码..."
    echo ""
    echo "或手动安装:"
    echo "  brew install --cask docker"
fi
