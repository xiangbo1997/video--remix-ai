"""
Celery 异步任务定义
处理视频分析、片段提取、渲染等耗时操作
"""
import os
import asyncio
import httpx
from typing import Dict, Any, Optional, List
from loguru import logger
from celery import states
from celery.exceptions import SoftTimeLimitExceeded

from celery_app import celery_app
from config import settings
from services.ffmpeg_service import ffmpeg_service
from services.clip_analyzer_service import clip_analyzer_service
from models.schemas import (
    TaskStatus,
    ProcessingStage,
    ProcessingConfig,
    ClipSegment,
)


def run_async(coro):
    """在同步环境中运行异步函数"""
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


def send_progress_callback(callback_url: str, task_id: str, data: Dict[str, Any]):
    """发送进度回调到后端服务"""
    if not callback_url:
        return
    try:
        with httpx.Client(timeout=10.0) as client:
            client.post(callback_url, json={
                "task_id": task_id,
                **data
            })
    except Exception as e:
        logger.warning(f"Failed to send callback: {e}")


@celery_app.task(bind=True, name="tasks.process_video_task")
def process_video_task(
    self,
    task_id: str,
    video_path: str,
    config: Dict[str, Any],
    callback_url: Optional[str] = None
) -> Dict[str, Any]:
    """
    完整的视频处理任务
    包含：分析 -> 提取片段 -> 生成内容 -> 渲染 -> 最终化
    """
    logger.info(f"Starting video processing task: {task_id}")

    try:
        # 更新任务状态
        self.update_state(
            state=states.STARTED,
            meta={"stage": ProcessingStage.ANALYZING.value, "progress": 0}
        )

        # 阶段1：分析视频
        send_progress_callback(callback_url, task_id, {
            "status": TaskStatus.PROCESSING.value,
            "stage": ProcessingStage.ANALYZING.value,
            "progress": 0,
            "message": "正在分析视频内容..."
        })

        analysis_result = run_async(_analyze_video(video_path, config))

        self.update_state(
            state=states.STARTED,
            meta={"stage": ProcessingStage.EXTRACTING.value, "progress": 20}
        )

        # 阶段2：提取精彩片段
        send_progress_callback(callback_url, task_id, {
            "status": TaskStatus.PROCESSING.value,
            "stage": ProcessingStage.EXTRACTING.value,
            "progress": 20,
            "message": "正在提取精彩片段..."
        })

        clips = run_async(_extract_clips(
            video_path,
            analysis_result.get("clips", []),
            config
        ))

        self.update_state(
            state=states.STARTED,
            meta={"stage": ProcessingStage.RENDERING.value, "progress": 50}
        )

        # 阶段3：渲染视频
        send_progress_callback(callback_url, task_id, {
            "status": TaskStatus.PROCESSING.value,
            "stage": ProcessingStage.RENDERING.value,
            "progress": 50,
            "message": "正在渲染视频..."
        })

        render_results = run_async(_render_videos(
            task_id,
            video_path,
            clips,
            config
        ))

        self.update_state(
            state=states.STARTED,
            meta={"stage": ProcessingStage.FINALIZING.value, "progress": 90}
        )

        # 阶段4：最终化
        send_progress_callback(callback_url, task_id, {
            "status": TaskStatus.PROCESSING.value,
            "stage": ProcessingStage.FINALIZING.value,
            "progress": 90,
            "message": "正在完成处理..."
        })

        # 完成
        result = {
            "task_id": task_id,
            "status": TaskStatus.COMPLETED.value,
            "analysis": analysis_result,
            "clips": [
                {
                    "id": str(i + 1),
                    "start": c["start_time"],
                    "end": c["end_time"],
                    "score": c["score"],
                    "reason": c["reason"]
                }
                for i, c in enumerate(clips)
            ],
            "outputs": render_results
        }

        send_progress_callback(callback_url, task_id, {
            "status": TaskStatus.COMPLETED.value,
            "stage": ProcessingStage.COMPLETED.value,
            "progress": 100,
            "message": "处理完成",
            "results": result
        })

        logger.info(f"Video processing completed: {task_id}")
        return result

    except SoftTimeLimitExceeded:
        logger.error(f"Task {task_id} exceeded time limit")
        send_progress_callback(callback_url, task_id, {
            "status": TaskStatus.FAILED.value,
            "error": {"code": "TIMEOUT", "message": "任务处理超时"}
        })
        raise

    except Exception as e:
        logger.error(f"Task {task_id} failed: {e}")
        send_progress_callback(callback_url, task_id, {
            "status": TaskStatus.FAILED.value,
            "error": {"code": "PROCESSING_ERROR", "message": str(e)}
        })
        raise


@celery_app.task(bind=True, name="tasks.analyze_video_task")
def analyze_video_task(
    self,
    task_id: str,
    video_path: str,
    options: Dict[str, Any] = None
) -> Dict[str, Any]:
    """单独的视频分析任务"""
    logger.info(f"Starting video analysis task: {task_id}")

    try:
        result = run_async(_analyze_video(video_path, options or {}))
        logger.info(f"Video analysis completed: {task_id}")
        return result
    except Exception as e:
        logger.error(f"Video analysis failed: {e}")
        raise


@celery_app.task(bind=True, name="tasks.render_video_task")
def render_video_task(
    self,
    task_id: str,
    video_path: str,
    output_filename: str,
    ratio: str = "9:16",
    max_duration: Optional[int] = None
) -> Dict[str, Any]:
    """单独的视频渲染任务"""
    logger.info(f"Starting video render task: {task_id}")

    try:
        output_path = run_async(ffmpeg_service.process_video(
            video_path,
            output_filename,
            ratio,
            max_duration
        ))

        thumbnail_filename = output_filename.replace(".mp4", "_thumb.jpg")
        thumbnail_path = run_async(ffmpeg_service.generate_thumbnail(
            output_path,
            thumbnail_filename
        ))

        metadata = run_async(ffmpeg_service.get_metadata(output_path))
        file_size = run_async(ffmpeg_service.get_file_size(output_path))

        result = {
            "task_id": task_id,
            "output_path": output_path,
            "thumbnail_path": thumbnail_path,
            "duration": metadata.duration,
            "file_size": file_size,
            "resolution": f"{metadata.width}x{metadata.height}"
        }

        logger.info(f"Video render completed: {task_id}")
        return result

    except Exception as e:
        logger.error(f"Video render failed: {e}")
        raise


async def _analyze_video(video_path: str, config: Dict[str, Any]) -> Dict[str, Any]:
    """分析视频内容"""
    # 获取元数据
    metadata = await ffmpeg_service.get_metadata(video_path)

    # 场景变化检测
    scene_changes = await ffmpeg_service.detect_scene_changes(video_path)

    # 音频峰值检测
    audio_peaks = await ffmpeg_service.detect_audio_peaks(video_path)

    # 综合分析识别精彩片段
    options = {
        "scene_change": True,
        "audio_peak": True,
        "content_type": config.get("content_type", "other")
    }
    clips = await clip_analyzer_service.analyze_video(video_path, options)

    return {
        "metadata": {
            "duration": metadata.duration,
            "width": metadata.width,
            "height": metadata.height,
            "size": metadata.size,
            "codec": metadata.codec,
            "fps": metadata.fps
        },
        "scene_changes": [
            {"timestamp": sc.timestamp, "score": sc.score}
            for sc in scene_changes
        ],
        "audio_peaks": [
            {"timestamp": ap.timestamp, "volume": ap.volume, "duration": ap.duration}
            for ap in audio_peaks
        ],
        "clips": [
            {
                "start_time": c.start_time,
                "end_time": c.end_time,
                "score": c.score,
                "reason": c.reason,
                "tags": c.tags
            }
            for c in clips
        ]
    }


async def _extract_clips(
    video_path: str,
    analyzed_clips: List[Dict[str, Any]],
    config: Dict[str, Any]
) -> List[Dict[str, Any]]:
    """提取精彩片段"""
    # 如果有用户选择的片段，优先使用
    selected_clips = config.get("selected_clips", [])
    if selected_clips:
        return selected_clips

    # 否则使用分析结果
    if analyzed_clips:
        target_duration = config.get("max_duration", 60)
        max_clips = config.get("highlight_count", 10)

        # 转换为 ClipSegment 对象
        segments = [
            ClipSegment(
                start_time=c["start_time"],
                end_time=c["end_time"],
                score=c.get("score", 0.5),
                reason=c.get("reason", ""),
                tags=c.get("tags", [])
            )
            for c in analyzed_clips
        ]

        # 选择最佳片段
        best_clips = clip_analyzer_service.select_best_clips(
            segments,
            target_duration,
            max_clips
        )

        return [
            {
                "start_time": c.start_time,
                "end_time": c.end_time,
                "score": c.score,
                "reason": c.reason
            }
            for c in best_clips
        ]

    # 降级：使用默认片段
    metadata = await ffmpeg_service.get_metadata(video_path)
    duration = metadata.duration
    clip_duration = min(20, config.get("max_duration", 60) / 3)

    return [
        {"start_time": 0, "end_time": clip_duration, "score": 0.7, "reason": "视频开头"},
        {"start_time": max(0, duration / 2 - clip_duration / 2),
         "end_time": min(duration, duration / 2 + clip_duration / 2),
         "score": 0.6, "reason": "视频中间"},
        {"start_time": max(0, duration - clip_duration),
         "end_time": duration, "score": 0.5, "reason": "视频结尾"}
    ]


async def _render_videos(
    task_id: str,
    video_path: str,
    clips: List[Dict[str, Any]],
    config: Dict[str, Any]
) -> List[Dict[str, Any]]:
    """渲染视频到多个比例"""
    output_ratios = config.get("output_ratios", ["9:16"])
    max_duration = config.get("max_duration")
    results = []

    # 如果有精彩片段，先提取并合并
    clip_paths = []
    if clips:
        for i, clip in enumerate(clips):
            clip_filename = f"{task_id}_clip_{i}.mp4"
            clip_path = await ffmpeg_service.extract_clip(
                video_path,
                clip_filename,
                clip["start_time"],
                clip["end_time"] - clip["start_time"]
            )
            clip_paths.append(clip_path)

    for ratio in output_ratios:
        output_filename = f"{task_id}_{ratio.replace(':', '-')}.mp4"
        thumbnail_filename = f"{task_id}_{ratio.replace(':', '-')}_thumb.jpg"

        try:
            if clip_paths:
                # 合并片段并处理
                output_path = await ffmpeg_service.merge_and_process_clips(
                    clip_paths,
                    output_filename,
                    ratio,
                    max_duration
                )
            else:
                # 直接处理整个视频
                output_path = await ffmpeg_service.process_video(
                    video_path,
                    output_filename,
                    ratio,
                    max_duration
                )

            # 生成缩略图
            thumbnail_path = await ffmpeg_service.generate_thumbnail(
                output_path,
                thumbnail_filename
            )

            # 获取文件信息
            metadata = await ffmpeg_service.get_metadata(output_path)
            file_size = await ffmpeg_service.get_file_size(output_path)

            results.append({
                "ratio": ratio,
                "output_path": f"/api/v1/outputs/videos/{output_filename}",
                "download_url": f"/api/v1/outputs/videos/{output_filename}?download=true",
                "thumbnail_path": f"/api/v1/outputs/thumbnails/{thumbnail_filename}",
                "duration": int(metadata.duration),
                "file_size": file_size,
                "resolution": f"{metadata.width}x{metadata.height}"
            })

        except Exception as e:
            logger.error(f"Failed to render video for ratio {ratio}: {e}")

    # 清理临时片段文件
    for clip_path in clip_paths:
        try:
            await ffmpeg_service.delete_file(clip_path)
        except Exception:
            pass

    return results
