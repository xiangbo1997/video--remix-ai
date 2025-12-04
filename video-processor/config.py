from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    """Application settings"""
    
    # Environment
    ENVIRONMENT: str = "development"
    PORT: int = 8001
    
    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_PASSWORD: Optional[str] = None
    REDIS_DB: int = 0
    
    # Celery
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"
    
    # File Storage
    UPLOAD_DIR: str = "./uploads"
    PROCESSED_DIR: str = "./processed"
    MAX_FILE_SIZE: int = 2147483648  # 2GB
    
    # Video Processing
    FFMPEG_THREADS: int = 4
    MAX_RESOLUTION: tuple = (1920, 1080)
    SUPPORTED_FORMATS: list = ["mp4", "mov", "avi", "mkv"]
    
    # AI Service
    AI_SERVICE_URL: str = "http://localhost:8002"
    
    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
