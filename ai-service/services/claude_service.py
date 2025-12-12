"""
Claude (Anthropic) 服务实现
支持 Claude 3 Vision 进行视频帧分析
"""
import base64
import os
from typing import List, Dict, Any, Optional
from loguru import logger

try:
    from anthropic import AsyncAnthropic
    HAS_ANTHROPIC = True
except ImportError:
    HAS_ANTHROPIC = False
    logger.warning("Anthropic SDK not installed")

from config import settings
from models.schemas import (
    VideoAnalysisResult,
    FrameAnalysisResult,
    TextGenerationResult,
    SceneInfo,
    HighlightInfo,
)
from .base_ai_service import BaseAIService


class ClaudeService(BaseAIService):
    """Claude 服务实现"""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None
    ):
        super().__init__(api_key, base_url, model)

        self.api_key = api_key or settings.ANTHROPIC_API_KEY
        self.model = model or settings.ANTHROPIC_MODEL

        if HAS_ANTHROPIC and self.api_key:
            self.client = AsyncAnthropic(api_key=self.api_key)
        else:
            self.client = None

    def get_name(self) -> str:
        return "Claude"

    async def is_available(self) -> bool:
        """检查 Claude 服务是否可用"""
        if not HAS_ANTHROPIC or not self.client:
            return False

        try:
            response = await self.client.messages.create(
                model="claude-3-haiku-20240307",
                max_tokens=10,
                messages=[{"role": "user", "content": "ping"}]
            )
            return True
        except Exception as e:
            logger.error(f"Claude availability check failed: {e}")
            return False

    async def analyze_video(
        self,
        video_path: str,
        options: Optional[Dict[str, Any]] = None
    ) -> VideoAnalysisResult:
        """
        分析视频（通过提取关键帧进行分析）
        """
        if not self.client:
            raise RuntimeError("Claude client not initialized")

        options = options or {}
        logger.info(f"Analyzing video: {video_path}")

        return VideoAnalysisResult(
            scenes=[],
            highlights=[],
            summary="需要提供视频帧进行分析",
            tags=[]
        )

    async def analyze_frames(
        self,
        frames: List[Dict[str, Any]],
        context: Optional[Dict[str, Any]] = None
    ) -> List[FrameAnalysisResult]:
        """
        使用 Claude Vision 分析视频帧
        """
        if not self.client:
            raise RuntimeError("Claude client not initialized")

        if not frames:
            return []

        try:
            # 构建消息内容
            content = []

            # 添加图片
            for frame in frames[:10]:  # 限制最多 10 帧
                if "base64" in frame:
                    content.append({
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": frame["base64"]
                        }
                    })
                elif "path" in frame and os.path.exists(frame["path"]):
                    with open(frame["path"], "rb") as f:
                        image_data = base64.b64encode(f.read()).decode("utf-8")
                    content.append({
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": image_data
                        }
                    })

            # 添加分析提示
            content.append({
                "type": "text",
                "text": self._build_frame_analysis_prompt(context)
            })

            # 调用 API
            response = await self.client.messages.create(
                model=self.model,
                max_tokens=2000,
                messages=[{"role": "user", "content": content}]
            )

            # 计算 token 使用量
            self._tokens_used += response.usage.input_tokens + response.usage.output_tokens

            # 解析响应
            result_text = response.content[0].text
            result_data = self._parse_json_response(result_text)

            results = []
            for i, frame_data in enumerate(result_data.get("frames", [])):
                results.append(FrameAnalysisResult(
                    timestamp=frame_data.get("timestamp", frames[i].get("timestamp", i * 5)),
                    description=frame_data.get("description", ""),
                    objects=frame_data.get("objects", []),
                    actions=frame_data.get("actions", []),
                    emotion=frame_data.get("emotion", "neutral"),
                    highlight_score=frame_data.get("highlight_score", 0.5),
                    tags=frame_data.get("tags", [])
                ))

            return results

        except Exception as e:
            logger.error(f"Frame analysis failed: {e}")
            raise

    async def generate_text(
        self,
        prompt: str,
        context: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 1000
    ) -> TextGenerationResult:
        """
        使用 Claude 生成文本
        """
        if not self.client:
            raise RuntimeError("Claude client not initialized")

        try:
            full_prompt = self._build_text_generation_prompt(prompt, context)

            response = await self.client.messages.create(
                model=self.model,
                max_tokens=max_tokens,
                temperature=temperature,
                messages=[{"role": "user", "content": full_prompt}]
            )

            self._tokens_used += response.usage.input_tokens + response.usage.output_tokens

            return TextGenerationResult(
                text=response.content[0].text,
                confidence=1.0
            )

        except Exception as e:
            logger.error(f"Text generation failed: {e}")
            raise

    async def analyze_video_with_frames(
        self,
        frames: List[Dict[str, Any]],
        context: Optional[Dict[str, Any]] = None
    ) -> VideoAnalysisResult:
        """
        综合分析视频帧，返回完整的视频分析结果
        """
        if not self.client:
            raise RuntimeError("Claude client not initialized")

        if not frames:
            return VideoAnalysisResult(scenes=[], highlights=[], summary="", tags=[])

        try:
            # 构建消息内容
            content = []

            # 添加图片
            for frame in frames[:15]:
                if "base64" in frame:
                    content.append({
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": frame["base64"]
                        }
                    })
                elif "path" in frame and os.path.exists(frame["path"]):
                    with open(frame["path"], "rb") as f:
                        image_data = base64.b64encode(f.read()).decode("utf-8")
                    content.append({
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": image_data
                        }
                    })

            content_type = context.get("content_type", "general") if context else "general"

            # 添加视频分析提示
            content.append({
                "type": "text",
                "text": self._build_video_analysis_prompt(content_type)
            })

            response = await self.client.messages.create(
                model=self.model,
                max_tokens=3000,
                messages=[{"role": "user", "content": content}]
            )

            self._tokens_used += response.usage.input_tokens + response.usage.output_tokens

            result_text = response.content[0].text
            result_data = self._parse_json_response(result_text)

            scenes = [
                SceneInfo(
                    timestamp=s.get("timestamp", 0),
                    description=s.get("description", ""),
                    score=s.get("score", 0.5)
                )
                for s in result_data.get("scenes", [])
            ]

            highlights = [
                HighlightInfo(
                    start_time=h.get("start_time", 0),
                    end_time=h.get("end_time", 0),
                    reason=h.get("reason", ""),
                    score=h.get("score", 0.5),
                    tags=h.get("tags", [])
                )
                for h in result_data.get("highlights", [])
            ]

            return VideoAnalysisResult(
                scenes=scenes,
                highlights=highlights,
                summary=result_data.get("summary", ""),
                tags=result_data.get("tags", [])
            )

        except Exception as e:
            logger.error(f"Video analysis failed: {e}")
            raise
