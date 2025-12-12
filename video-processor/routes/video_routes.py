"""
视频处理路由
提供视频分析、片段提取、渲染等 API 端点
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from loguru import logger

from models.schemas import (
    AnalyzeVideoRequest,
    AnalyzeVideoResponse,
    ExtractClipRequest,
    ExtractClipResponse,
    RenderVideoRequest,
    RenderVideoResponse,
    VideoMetadata,
    ClipSegment,
)
from services.ffmpeg_service import ffmpeg_service
from services.clip_analyzer_service import clip_analyzer_service

router = APIRouter()


@router.post("/analyze", response_model=AnalyzeVideoResponse)
async def analyze_video(request: AnalyzeVideoRequest):
    """
    分析视频内容
    返回视频元数据、场景变化、音频峰值和识别到的精彩片段
    """
    try:
        logger.info(f"Analyzing video: {request.video_path}")

        # 获取视频元数据
        metadata = await ffmpeg_service.get_metadata(request.video_path)

        # 分析选项
        options = request.options or {}
        scene_change = options.get("scene_change", True)
        audio_peak = options.get("audio_peak", True)

        # 场景变化检测
        scene_changes = []
        if scene_change:
            scene_changes = await ffmpeg_service.detect_scene_changes(
                request.video_path
            )

        # 音频峰值检测
        audio_peaks = []
        if audio_peak:
            audio_peaks = await ffmpeg_service.detect_audio_peaks(
                request.video_path
            )

        # 综合分析识别精彩片段
        clips = await clip_analyzer_service.analyze_video(
            request.video_path,
            options
        )

        return AnalyzeVideoResponse(
            metadata=metadata,
            scene_changes=scene_changes,
            audio_peaks=audio_peaks,
            clips=clips
        )

    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Video file not found")
    except Exception as e:
        logger.error(f"Video analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/extract-clip", response_model=ExtractClipResponse)
async def extract_clip(request: ExtractClipRequest):
    """
    提取视频片段
    """
    try:
        logger.info(
            f"Extracting clip from {request.video_path}: "
            f"{request.start_time}s - {request.start_time + request.duration}s"
        )

        output_path = await ffmpeg_service.extract_clip(
            request.video_path,
            request.output_filename,
            request.start_time,
            request.duration
        )

        # 获取实际时长
        metadata = await ffmpeg_service.get_metadata(output_path)

        return ExtractClipResponse(
            output_path=output_path,
            duration=metadata.duration
        )

    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Video file not found")
    except Exception as e:
        logger.error(f"Clip extraction failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/render", response_model=RenderVideoResponse)
async def render_video(request: RenderVideoRequest):
    """
    渲染视频（调整比例和分辨率）
    """
    try:
        logger.info(
            f"Rendering video: {request.input_path} -> {request.ratio}"
        )

        # 处理视频
        output_path = await ffmpeg_service.process_video(
            request.input_path,
            request.output_filename,
            request.ratio,
            request.max_duration
        )

        # 生成缩略图
        thumbnail_filename = request.output_filename.replace(".mp4", "_thumb.jpg")
        thumbnail_path = await ffmpeg_service.generate_thumbnail(
            output_path,
            thumbnail_filename
        )

        # 获取输出文件信息
        metadata = await ffmpeg_service.get_metadata(output_path)
        file_size = await ffmpeg_service.get_file_size(output_path)

        # 获取分辨率字符串
        resolution = f"{metadata.width}x{metadata.height}"

        return RenderVideoResponse(
            output_path=output_path,
            thumbnail_path=thumbnail_path,
            duration=metadata.duration,
            file_size=file_size,
            resolution=resolution
        )

    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Video file not found")
    except Exception as e:
        logger.error(f"Video rendering failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/metadata")
async def get_metadata(video_path: str):
    """
    获取视频元数据
    """
    try:
        metadata = await ffmpeg_service.get_metadata(video_path)
        return metadata
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Video file not found")
    except Exception as e:
        logger.error(f"Failed to get metadata: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/extract-frames")
async def extract_frames(
    video_path: str,
    interval: float = 5.0,
    max_frames: int = 20
):
    """
    提取视频关键帧
    """
    try:
        frames = await ffmpeg_service.extract_key_frames(
            video_path,
            interval,
            max_frames
        )
        return {"frames": frames, "count": len(frames)}
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Video file not found")
    except Exception as e:
        logger.error(f"Frame extraction failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/select-clips")
async def select_best_clips(
    video_path: str,
    target_duration: float = 60.0,
    max_clips: int = 10
):
    """
    分析视频并选择最佳片段组合
    """
    try:
        # 分析视频
        segments = await clip_analyzer_service.analyze_video(video_path)

        # 选择最佳片段
        selected = clip_analyzer_service.select_best_clips(
            segments,
            target_duration,
            max_clips
        )

        return {
            "total_segments": len(segments),
            "selected_clips": [
                {
                    "start": clip.start_time,
                    "end": clip.end_time,
                    "score": clip.score,
                    "reason": clip.reason,
                    "tags": clip.tags
                }
                for clip in selected
            ],
            "total_duration": sum(c.end_time - c.start_time for c in selected)
        }
    except Exception as e:
        logger.error(f"Clip selection failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
