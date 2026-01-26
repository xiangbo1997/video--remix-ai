"""
任务处理路由
提供视频处理任务的提交、状态查询、取消等 API 端点
支持两种模式：
1. BackgroundTasks 模式（默认，适合开发环境）
2. Celery 模式（生产环境，需要启动 Celery Worker）
"""
import asyncio
import os
from typing import Dict, Any, Optional
from fastapi import APIRouter, HTTPException, BackgroundTasks, Query
from loguru import logger
import httpx

from config import settings
from models.schemas import (
    ProcessVideoRequest,
    ProcessVideoResponse,
    TaskStatusResponse,
    TaskStatus,
    ProcessingProgress,
    ProcessingStage,
    TaskResult,
    HighlightClip,
)
from services.ffmpeg_service import ffmpeg_service
from services.clip_analyzer_service import clip_analyzer_service

# 尝试导入 Celery 任务（可选）
try:
    from tasks import process_video_task as celery_process_task
    from celery_app import celery_app
    CELERY_AVAILABLE = True
    logger.info("Celery tasks loaded successfully")
except ImportError:
    CELERY_AVAILABLE = False
    logger.warning("Celery not available, using BackgroundTasks mode")

# 是否使用 Celery（可通过环境变量控制）
USE_CELERY = os.getenv("USE_CELERY", "false").lower() == "true" and CELERY_AVAILABLE

router = APIRouter()

# 内存中的任务状态存储（生产环境应使用 Redis）
task_store: Dict[str, Dict[str, Any]] = {}


async def process_video_task(
    task_id: str,
    video_path: str,
    config: Dict[str, Any],
    callback_url: str = None
):
    """
    后台处理视频任务
    """
    try:
        logger.info(f"Starting task {task_id}")

        # 初始化任务状态
        task_store[task_id] = {
            "status": TaskStatus.PROCESSING,
            "progress": ProcessingProgress(
                current=0,
                total=100,
                stage=ProcessingStage.ANALYZING,
                message="开始分析视频..."
            ),
            "results": [],
            "error": None
        }

        # 阶段 1: 分析视频 (0-20%)
        await update_progress(task_id, ProcessingStage.ANALYZING, 0, "分析视频内容...")

        segments = await clip_analyzer_service.analyze_video(video_path, {
            "scene_change": True,
            "audio_peak": True
        })

        await update_progress(task_id, ProcessingStage.ANALYZING, 20, f"识别到 {len(segments)} 个片段")

        # 阶段 2: 提取精彩片段 (20-40%)
        await update_progress(task_id, ProcessingStage.EXTRACTING, 20, "提取精彩片段...")

        target_duration = config.get("max_duration", 60)
        max_clips = config.get("highlight_count", 10)

        best_clips = clip_analyzer_service.select_best_clips(
            segments,
            target_duration,
            max_clips
        )

        await update_progress(task_id, ProcessingStage.EXTRACTING, 40, f"选中 {len(best_clips)} 个精彩片段")

        # 保存精彩片段信息
        task_store[task_id]["clips"] = [
            HighlightClip(
                id=str(i + 1),
                start=clip.start_time,
                end=clip.end_time,
                score=clip.score,
                reason=clip.reason
            )
            for i, clip in enumerate(best_clips)
        ]

        # 阶段 3: 生成内容（预留给 AI 服务）(40-60%)
        await update_progress(task_id, ProcessingStage.GENERATING, 40, "AI 生成内容...")

        # 模拟 AI 生成过程
        for i in range(5):
            await asyncio.sleep(0.5)
            await update_progress(
                task_id,
                ProcessingStage.GENERATING,
                40 + (i + 1) * 4,
                f"AI 处理中 {(i + 1) * 20}%..."
            )

        # 阶段 4: 渲染视频 (60-90%)
        await update_progress(task_id, ProcessingStage.RENDERING, 60, "渲染视频...")

        output_ratios = config.get("output_ratios", ["9:16"])
        results = []

        for i, ratio in enumerate(output_ratios):
            ratio_progress = 60 + int((i / len(output_ratios)) * 30)
            await update_progress(
                task_id,
                ProcessingStage.RENDERING,
                ratio_progress,
                f"渲染 {ratio} 格式..."
            )

            output_filename = f"{task_id}_{ratio.replace(':', '-')}.mp4"
            thumbnail_filename = f"{task_id}_{ratio.replace(':', '-')}_thumb.jpg"

            try:
                # 如果有精彩片段，提取并合并
                if best_clips:
                    clip_paths = []
                    for j, clip in enumerate(best_clips):
                        clip_filename = f"{task_id}_clip_{j}.mp4"
                        clip_path = await ffmpeg_service.extract_clip(
                            video_path,
                            clip_filename,
                            clip.start_time,
                            clip.end_time - clip.start_time
                        )
                        clip_paths.append(clip_path)

                    # 合并并处理
                    output_path = await ffmpeg_service.merge_and_process_clips(
                        clip_paths,
                        output_filename,
                        ratio,
                        config.get("max_duration")
                    )

                    # 清理临时文件
                    for clip_path in clip_paths:
                        await ffmpeg_service.delete_file(clip_path)
                else:
                    # 没有精彩片段，直接处理整个视频
                    output_path = await ffmpeg_service.process_video(
                        video_path,
                        output_filename,
                        ratio,
                        config.get("max_duration")
                    )

                # 生成缩略图
                thumbnail_path = await ffmpeg_service.generate_thumbnail(
                    output_path,
                    thumbnail_filename
                )

                # 获取文件信息
                metadata = await ffmpeg_service.get_metadata(output_path)
                file_size = await ffmpeg_service.get_file_size(output_path)

                results.append(TaskResult(
                    ratio=ratio,
                    output_path=f"/api/v1/outputs/videos/{output_filename}",
                    download_url=f"/api/v1/outputs/videos/{output_filename}?download=true",
                    thumbnail_path=f"/api/v1/outputs/thumbnails/{thumbnail_filename}",
                    duration=int(metadata.duration),
                    file_size=file_size,
                    resolution=f"{metadata.width}x{metadata.height}"
                ))

            except Exception as e:
                logger.error(f"Failed to render {ratio}: {e}")
                continue

        # 阶段 5: 最终处理 (90-100%)
        await update_progress(task_id, ProcessingStage.FINALIZING, 90, "最终处理...")

        await asyncio.sleep(1)  # 模拟最终处理

        # 完成任务
        task_store[task_id]["status"] = TaskStatus.COMPLETED
        task_store[task_id]["results"] = results
        task_store[task_id]["progress"] = ProcessingProgress(
            current=100,
            total=100,
            stage=ProcessingStage.COMPLETED,
            message="处理完成"
        )

        logger.info(f"Task {task_id} completed with {len(results)} outputs")

        # 回调通知
        if callback_url:
            await notify_callback(callback_url, task_id, "completed", results)

    except Exception as e:
        logger.error(f"Task {task_id} failed: {e}")
        task_store[task_id]["status"] = TaskStatus.FAILED
        task_store[task_id]["error"] = {
            "code": "PROCESSING_ERROR",
            "message": str(e)
        }

        if callback_url:
            await notify_callback(callback_url, task_id, "failed", None, str(e))


async def update_progress(
    task_id: str,
    stage: ProcessingStage,
    progress: int,
    message: str
):
    """更新任务进度"""
    if task_id in task_store:
        task_store[task_id]["progress"] = ProcessingProgress(
            current=progress,
            total=100,
            stage=stage,
            message=message
        )
        logger.debug(f"Task {task_id}: {stage.value} - {progress}% - {message}")


async def notify_callback(
    callback_url: str,
    task_id: str,
    status: str,
    results: list = None,
    error: str = None
):
    """通知回调 URL"""
    try:
        async with httpx.AsyncClient() as client:
            await client.post(callback_url, json={
                "task_id": task_id,
                "status": status,
                "results": [r.model_dump() for r in results] if results else None,
                "error": error
            }, timeout=10.0)
    except Exception as e:
        logger.error(f"Callback notification failed: {e}")


@router.post("/process", response_model=ProcessVideoResponse)
async def process_video(
    request: ProcessVideoRequest,
    background_tasks: BackgroundTasks,
    use_celery: bool = Query(default=None, description="强制使用 Celery 模式")
):
    """
    提交视频处理任务
    任务将在后台异步执行

    支持两种执行模式：
    - BackgroundTasks: 适合开发环境，任务在 FastAPI 进程内执行
    - Celery: 适合生产环境，任务由独立的 Worker 进程执行
    """
    try:
        task_id = request.task_id

        # 检查任务是否已存在
        if task_id in task_store:
            existing = task_store[task_id]
            if existing["status"] == TaskStatus.PROCESSING:
                raise HTTPException(
                    status_code=409,
                    detail="Task is already processing"
                )

        # 初始化任务
        task_store[task_id] = {
            "status": TaskStatus.PENDING,
            "progress": ProcessingProgress(
                current=0,
                total=100,
                stage=ProcessingStage.ANALYZING
            ),
            "results": [],
            "error": None
        }

        # 决定使用哪种模式
        should_use_celery = use_celery if use_celery is not None else USE_CELERY

        if should_use_celery and CELERY_AVAILABLE:
            # 使用 Celery 异步任务
            celery_task = celery_process_task.delay(
                task_id,
                request.video_path,
                request.config.model_dump(),
                request.callback_url
            )
            task_store[task_id]["celery_task_id"] = celery_task.id
            logger.info(f"Task {task_id} submitted to Celery (celery_id: {celery_task.id})")
            message = "Task submitted to Celery worker"
        else:
            # 使用 FastAPI BackgroundTasks
            background_tasks.add_task(
                process_video_task,
                task_id,
                request.video_path,
                request.config.model_dump(),
                request.callback_url
            )
            logger.info(f"Task {task_id} submitted to BackgroundTasks")
            message = "Task submitted successfully"

        return ProcessVideoResponse(
            task_id=task_id,
            status=TaskStatus.PENDING,
            message=message
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to submit task: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status/{task_id}", response_model=TaskStatusResponse)
async def get_task_status(task_id: str):
    """
    获取任务状态
    """
    if task_id not in task_store:
        raise HTTPException(status_code=404, detail="Task not found")

    task = task_store[task_id]

    return TaskStatusResponse(
        task_id=task_id,
        status=task["status"],
        progress=task["progress"],
        results=task.get("results"),
        error=task.get("error")
    )


@router.post("/cancel/{task_id}")
async def cancel_task(task_id: str):
    """
    取消任务
    注意：已在处理中的任务可能无法立即停止
    """
    if task_id not in task_store:
        raise HTTPException(status_code=404, detail="Task not found")

    task = task_store[task_id]

    if task["status"] == TaskStatus.COMPLETED:
        raise HTTPException(status_code=400, detail="Task already completed")

    if task["status"] == TaskStatus.CANCELLED:
        raise HTTPException(status_code=400, detail="Task already cancelled")

    task_store[task_id]["status"] = TaskStatus.CANCELLED
    logger.info(f"Task {task_id} cancelled")

    return {"message": "Task cancelled", "task_id": task_id}


@router.get("/list")
async def list_tasks(status: str = None, limit: int = 20):
    """
    列出任务
    """
    tasks = []

    for task_id, task in task_store.items():
        if status and task["status"].value != status:
            continue

        tasks.append({
            "task_id": task_id,
            "status": task["status"].value,
            "progress": task["progress"].current if task["progress"] else 0
        })

        if len(tasks) >= limit:
            break

    return {"tasks": tasks, "total": len(tasks)}


@router.delete("/clear")
async def clear_completed_tasks():
    """
    清理已完成的任务记录
    """
    to_remove = [
        task_id
        for task_id, task in task_store.items()
        if task["status"] in [TaskStatus.COMPLETED, TaskStatus.FAILED, TaskStatus.CANCELLED]
    ]

    for task_id in to_remove:
        del task_store[task_id]

    return {"message": f"Cleared {len(to_remove)} tasks"}
