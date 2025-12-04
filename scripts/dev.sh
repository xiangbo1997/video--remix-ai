#!/bin/bash

# Video Remix AI - 开发环境启动脚本

echo "🚀 Starting Video Remix AI Development Environment..."

# 检查环境变量文件
if [ ! -f .env ]; then
    echo "⚠️  .env file not found, copying from .env.example..."
    cp .env.example .env
    echo "✅ Please edit .env file with your configuration"
    exit 1
fi

# 启动MongoDB和Redis (使用Docker)
echo "📦 Starting MongoDB and Redis..."
docker-compose up -d mongodb redis

# 等待数据库启动
echo "⏳ Waiting for databases to be ready..."
sleep 5

# 启动后端API
echo "🔧 Starting Backend API..."
cd backend
npm install
npm run dev &
BACKEND_PID=$!
cd ..

# 启动视频处理服务
echo "🎬 Starting Video Processor Service..."
cd video-processor
pip install -r requirements.txt
python main.py &
VIDEO_PROCESSOR_PID=$!
cd ..

# 启动Celery Worker
echo "⚙️  Starting Celery Worker..."
cd video-processor
celery -A tasks worker --loglevel=info &
CELERY_PID=$!
cd ..

# 启动AI服务
echo "🤖 Starting AI Service..."
cd ai-service
pip install -r requirements.txt
python main.py &
AI_SERVICE_PID=$!
cd ..

# 启动前端
echo "🎨 Starting Frontend..."
cd frontend
npm install
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "✅ All services started!"
echo ""
echo "📝 Service URLs:"
echo "   Frontend:         http://localhost:5173"
echo "   Backend API:      http://localhost:3000"
echo "   Video Processor:  http://localhost:8001"
echo "   AI Service:       http://localhost:8002"
echo ""
echo "Press Ctrl+C to stop all services"

# 等待中断信号
trap "echo ''; echo '🛑 Stopping all services...'; kill $BACKEND_PID $VIDEO_PROCESSOR_PID $CELERY_PID $AI_SERVICE_PID $FRONTEND_PID; docker-compose stop mongodb redis; echo '✅ All services stopped'; exit 0" INT

wait
