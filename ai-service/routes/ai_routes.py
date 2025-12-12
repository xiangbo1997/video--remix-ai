"""
AI 服务路由
提供视频分析、文本生成、语音合成等 API 端点
"""
from fastapi import APIRouter, HTTPException
from loguru import logger

from models.schemas import (
    AnalyzeVideoRequest,
    AnalyzeVideoResponse,
    AnalyzeFramesRequest,
    AnalyzeFramesResponse,
    GenerateTextRequest,
    GenerateTextResponse,
    TTSRequest,
    TTSResponse,
    CheckAvailabilityRequest,
    CheckAvailabilityResponse,
    VideoAnalysisResult,
)
from services.ai_factory import AIServiceFactory

router = APIRouter()


@router.post("/analyze-video", response_model=AnalyzeVideoResponse)
async def analyze_video(request: AnalyzeVideoRequest):
    """
    分析视频内容
    注意：需要先提取视频帧，然后调用 analyze-frames 接口
    """
    try:
        logger.info(f"Analyzing video with provider: {request.provider.value}")

        service = AIServiceFactory.get_service(
            request.provider.value,
            api_key=request.api_key,
            base_url=request.base_url,
            model=request.model
        )

        result = await service.analyze_video(
            request.video_path,
            request.options
        )

        return AnalyzeVideoResponse(
            success=True,
            result=result,
            provider=service.get_name(),
            tokens_used=service.get_tokens_used()
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Video analysis failed: {e}")
        return AnalyzeVideoResponse(
            success=False,
            error=str(e),
            provider=request.provider.value,
            tokens_used=0
        )


@router.post("/analyze-frames", response_model=AnalyzeFramesResponse)
async def analyze_frames(request: AnalyzeFramesRequest):
    """
    分析视频帧
    使用多模态 AI 分析视频帧内容
    """
    try:
        logger.info(
            f"Analyzing {len(request.frames)} frames "
            f"with provider: {request.provider.value}"
        )

        service = AIServiceFactory.get_service(
            request.provider.value,
            api_key=request.api_key,
            base_url=request.base_url,
            model=request.model
        )

        results = await service.analyze_frames(
            request.frames,
            request.context
        )

        return AnalyzeFramesResponse(
            success=True,
            results=results,
            provider=service.get_name(),
            tokens_used=service.get_tokens_used()
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Frame analysis failed: {e}")
        return AnalyzeFramesResponse(
            success=False,
            error=str(e),
            provider=request.provider.value,
            tokens_used=0
        )


@router.post("/generate-text", response_model=GenerateTextResponse)
async def generate_text(request: GenerateTextRequest):
    """
    生成文本内容
    可用于生成视频标题、描述、字幕等
    """
    try:
        logger.info(f"Generating text with provider: {request.provider.value}")

        service = AIServiceFactory.get_service(
            request.provider.value,
            api_key=request.api_key,
            base_url=request.base_url,
            model=request.model
        )

        result = await service.generate_text(
            request.prompt,
            request.context,
            request.temperature,
            request.max_tokens
        )

        return GenerateTextResponse(
            success=True,
            result=result,
            provider=service.get_name(),
            tokens_used=service.get_tokens_used()
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Text generation failed: {e}")
        return GenerateTextResponse(
            success=False,
            error=str(e),
            provider=request.provider.value,
            tokens_used=0
        )


@router.post("/tts", response_model=TTSResponse)
async def text_to_speech(request: TTSRequest):
    """
    语音合成
    将文本转换为语音
    """
    try:
        logger.info(f"TTS with provider: {request.provider.value}")

        service = AIServiceFactory.get_service(
            request.provider.value,
            api_key=request.api_key
        )

        result = await service.text_to_speech(
            request.text,
            request.voice,
            request.speed,
            request.language
        )

        return TTSResponse(
            success=True,
            result=result,
            provider=service.get_name()
        )

    except NotImplementedError as e:
        return TTSResponse(
            success=False,
            error=str(e),
            provider=request.provider.value
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"TTS failed: {e}")
        return TTSResponse(
            success=False,
            error=str(e),
            provider=request.provider.value
        )


@router.post("/check-availability", response_model=CheckAvailabilityResponse)
async def check_availability(request: CheckAvailabilityRequest):
    """
    检查 AI 服务可用性
    """
    try:
        available = await AIServiceFactory.check_availability(
            request.provider.value,
            api_key=request.api_key,
            base_url=request.base_url
        )

        return CheckAvailabilityResponse(
            available=available,
            provider=request.provider.value,
            message="服务可用" if available else "服务不可用"
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Availability check failed: {e}")
        return CheckAvailabilityResponse(
            available=False,
            provider=request.provider.value,
            message=str(e)
        )


@router.get("/providers")
async def list_providers():
    """
    列出所有支持的 AI 提供商
    """
    providers = AIServiceFactory.get_available_providers()
    return {
        "providers": providers,
        "count": len(providers)
    }


@router.post("/analyze-video-with-frames")
async def analyze_video_with_frames(request: AnalyzeFramesRequest):
    """
    综合分析视频帧，返回完整的视频分析结果
    包含场景、精彩片段、摘要和标签
    """
    try:
        logger.info(
            f"Comprehensive video analysis with {len(request.frames)} frames "
            f"using provider: {request.provider.value}"
        )

        service = AIServiceFactory.get_service(
            request.provider.value,
            api_key=request.api_key,
            base_url=request.base_url,
            model=request.model
        )

        # 检查是否是 Claude 服务（有专门的方法）
        if hasattr(service, 'analyze_video_with_frames'):
            result = await service.analyze_video_with_frames(
                request.frames,
                request.context
            )
        else:
            # 其他服务使用帧分析结果构建
            frame_results = await service.analyze_frames(
                request.frames,
                request.context
            )

            # 从帧分析结果构建视频分析结果
            highlights = []
            for fr in frame_results:
                if fr.highlight_score > 0.6:
                    highlights.append({
                        "start_time": max(0, fr.timestamp - 2),
                        "end_time": fr.timestamp + 3,
                        "reason": fr.description,
                        "score": fr.highlight_score,
                        "tags": fr.tags
                    })

            result = VideoAnalysisResult(
                scenes=[
                    {"timestamp": fr.timestamp, "description": fr.description, "score": fr.highlight_score}
                    for fr in frame_results
                ],
                highlights=highlights,
                summary=f"视频包含 {len(frame_results)} 个分析帧",
                tags=list(set(tag for fr in frame_results for tag in fr.tags))
            )

        return AnalyzeVideoResponse(
            success=True,
            result=result,
            provider=service.get_name(),
            tokens_used=service.get_tokens_used()
        )

    except Exception as e:
        logger.error(f"Video analysis failed: {e}")
        return AnalyzeVideoResponse(
            success=False,
            error=str(e),
            provider=request.provider.value,
            tokens_used=0
        )


@router.get("/models/{provider}")
async def list_provider_models(provider: str):
    """
    列出指定提供商的可用模型
    目前仅支持 Ollama
    """
    try:
        if provider.lower() == "ollama":
            from services.ollama_service import OllamaService
            service = OllamaService()
            models = await service.list_models()
            return {"provider": provider, "models": models}
        else:
            return {"provider": provider, "models": [], "message": "该提供商不支持模型列表"}

    except Exception as e:
        logger.error(f"Failed to list models: {e}")
        raise HTTPException(status_code=500, detail=str(e))
