"""
OpenAI 服务实现
支持 GPT-4 Vision 进行视频帧分析
"""
import base64
import os
from typing import List, Dict, Any, Optional
from loguru import logger

try:
    from openai import AsyncOpenAI
    HAS_OPENAI = True
except ImportError:
    HAS_OPENAI = False
    logger.warning("OpenAI SDK not installed")

from config import settings
from models.schemas import (
    VideoAnalysisResult,
    FrameAnalysisResult,
    TextGenerationResult,
    TTSResult,
    SceneInfo,
    HighlightInfo,
)
from .base_ai_service import BaseAIService


class OpenAIService(BaseAIService):
    """OpenAI 服务实现"""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None
    ):
        super().__init__(api_key, base_url, model)

        self.api_key = api_key or settings.OPENAI_API_KEY
        self.base_url = base_url or settings.OPENAI_BASE_URL
        self.model = model or settings.OPENAI_MODEL

        if HAS_OPENAI and self.api_key:
            self.client = AsyncOpenAI(
                api_key=self.api_key,
                base_url=self.base_url if self.base_url != "https://api.openai.com/v1" else None
            )
        else:
            self.client = None

    def get_name(self) -> str:
        return "OpenAI"

    async def is_available(self) -> bool:
        """检查 OpenAI 服务是否可用"""
        if not HAS_OPENAI or not self.client:
            return False

        try:
            # 发送一个简单请求检查连接
            response = await self.client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": "ping"}],
                max_tokens=5
            )
            return True
        except Exception as e:
            logger.error(f"OpenAI availability check failed: {e}")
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
            raise RuntimeError("OpenAI client not initialized")

        options = options or {}

        # 这里需要先提取帧，然后分析
        # 实际使用时会由调用方提供帧
        logger.info(f"Analyzing video: {video_path}")

        # 返回默认结果（实际分析需要帧数据）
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
        使用 GPT-4 Vision 分析视频帧
        """
        if not self.client:
            raise RuntimeError("OpenAI client not initialized")

        if not frames:
            return []

        try:
            # 构建消息
            content = [{"type": "text", "text": self._build_frame_analysis_prompt(context)}]

            # 添加图片
            for frame in frames[:10]:  # 限制最多 10 帧
                if "base64" in frame:
                    content.append({
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{frame['base64']}"
                        }
                    })
                elif "path" in frame and os.path.exists(frame["path"]):
                    with open(frame["path"], "rb") as f:
                        image_data = base64.b64encode(f.read()).decode("utf-8")
                    content.append({
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{image_data}"
                        }
                    })

            # 调用 API
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": content}],
                max_tokens=2000
            )

            self._tokens_used += response.usage.total_tokens if response.usage else 0

            # 解析响应
            result_text = response.choices[0].message.content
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
        使用 GPT 生成文本
        """
        if not self.client:
            raise RuntimeError("OpenAI client not initialized")

        try:
            full_prompt = self._build_text_generation_prompt(prompt, context)

            response = await self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": full_prompt}],
                temperature=temperature,
                max_tokens=max_tokens
            )

            self._tokens_used += response.usage.total_tokens if response.usage else 0

            return TextGenerationResult(
                text=response.choices[0].message.content,
                confidence=1.0
            )

        except Exception as e:
            logger.error(f"Text generation failed: {e}")
            raise

    async def text_to_speech(
        self,
        text: str,
        voice: str = "alloy",
        speed: float = 1.0,
        language: str = "zh-CN"
    ) -> TTSResult:
        """
        使用 OpenAI TTS 合成语音
        """
        if not self.client:
            raise RuntimeError("OpenAI client not initialized")

        try:
            response = await self.client.audio.speech.create(
                model="tts-1",
                voice=voice,
                input=text,
                speed=speed
            )

            # 保存音频文件
            output_dir = os.path.join(os.path.dirname(__file__), "../../outputs/audio")
            os.makedirs(output_dir, exist_ok=True)

            import time
            output_path = os.path.join(output_dir, f"tts_{int(time.time())}.mp3")

            with open(output_path, "wb") as f:
                f.write(response.content)

            # 估算时长（粗略计算）
            duration = len(text) * 0.1 / speed

            return TTSResult(
                audio_path=output_path,
                duration=duration
            )

        except Exception as e:
            logger.error(f"TTS failed: {e}")
            raise
