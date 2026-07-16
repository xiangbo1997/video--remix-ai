from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger
import sys
from contextlib import asynccontextmanager

from config import settings
from routes import video_routes, task_routes, analysis_routes

# Configure logger
logger.remove()
logger.add(
    sys.stdout,
    format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | <level>{level: <8}</level> | <cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> - <level>{message}</level>",
    level="INFO"
)
logger.add(
    "logs/video-processor.log",
    rotation="500 MB",
    retention="10 days",
    level="INFO"
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan events"""
    logger.info("🚀 Video Processor Service starting...")
    logger.info(f"📝 Environment: {settings.ENVIRONMENT}")
    logger.info(f"🔧 Redis: {settings.REDIS_HOST}:{settings.REDIS_PORT}")
    
    yield
    
    logger.info("👋 Video Processor Service shutting down...")

# Create FastAPI app
app = FastAPI(
    title="Video Remix AI - Video Processor",
    description="Video processing service for Video Remix AI",
    version="1.0.0",
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Health check
@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "video-processor",
        "version": "1.0.0"
    }

# Include routes
app.include_router(video_routes.router, prefix="/api/v1/video", tags=["Video"])
app.include_router(task_routes.router, prefix="/api/v1/tasks", tags=["Tasks"])
app.include_router(analysis_routes.router, prefix="/api/v1/analysis", tags=["Analysis"])

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=settings.PORT,
        reload=settings.ENVIRONMENT == "development"
    )
