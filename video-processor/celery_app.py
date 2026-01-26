"""
Celery 应用配置
用于异步视频处理任务队列
"""
from celery import Celery
from config import settings

# 创建 Celery 应用
celery_app = Celery(
    "video_processor",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["tasks"]
)

# Celery 配置
celery_app.conf.update(
    # 任务序列化
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",

    # 时区
    timezone="Asia/Shanghai",
    enable_utc=True,

    # 任务配置
    task_track_started=True,
    task_time_limit=3600,  # 任务最大执行时间 1 小时
    task_soft_time_limit=3000,  # 软超时 50 分钟

    # 结果配置
    result_expires=86400,  # 结果保留 24 小时

    # Worker 配置
    worker_prefetch_multiplier=1,  # 每次只取一个任务
    worker_concurrency=2,  # 并发数

    # 任务路由
    task_routes={
        "tasks.process_video_task": {"queue": "video"},
        "tasks.analyze_video_task": {"queue": "video"},
        "tasks.render_video_task": {"queue": "video"},
    },

    # 任务默认队列
    task_default_queue="video",

    # 重试配置
    task_acks_late=True,
    task_reject_on_worker_lost=True,
)
