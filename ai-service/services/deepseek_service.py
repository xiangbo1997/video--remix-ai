"""
DeepSeek 服务实现
使用 OpenAI 兼容接口
"""
from typing import List, Dict, Any, Optional
from loguru import logger
import httpx

from config import settings
from models.schemas import (
    VideoAnalysisResult,
    FrameAnalysisResult,
    TextGenerationResult,
)
from .base_ai_service import BaseAIService


class DeepSeekService(BaseAIService):
    """DeepSeek 服务实现"""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None
    ):
        super().__init__(api_key, base_url, model)

        self.api_key = api_key or settings.DEEPSEEK_API_KEY
        self.base_url = base_url or settings.DEEPSEEK_BASE_URL
        self.model = model or settings.DEEPSEEK_MODEL

    def get_name(self) -> str:
        return "DeepSeek"

    async def is_available(self) -> bool:
        """检查 DeepSeek 服务是否可用"""
        if not self.api_key:
            return False

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}/chat/completions",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json={
                        "model": self.model,
                        "messages": [{"role": "user", "content": "ping"}],
                        "max_tokens": 5
                    },
                    timeout=10.0
                )
                return response.status_code == 200
        except Exception as e:
            logger.error(f"DeepSeek availability check failed: {e}")
            return False

    async def analyze_video(
        self,
        video_path: str,
        options: Optional[Dict[str, Any]] = None
    ) -> VideoAnalysisResult:
        """
        分析视频（DeepSeek 暂不支持视觉模型）
        """
        logger.info(f"Analyzing video: {video_path}")
        return VideoAnalysisResult(
            scenes=[],
            highlights=[],
            summary="DeepSeek 暂不支持视觉分析",
            tags=[]
        )

    async def analyze_frames(
        self,
        frames: List[Dict[str, Any]],
        context: Optional[Dict[str, Any]] = None
    ) -> List[FrameAnalysisResult]:
        """
        分析视频帧（DeepSeek 暂不支持视觉模型）
        """
        logger.warning("DeepSeek does not support vision analysis")
        return []

    async def generate_text(
        self,
        prompt: str,
        context: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 1000
    ) -> TextGenerationResult:
        """
        使用 DeepSeek 生成文本
        """
        if not self.api_key:
            raise RuntimeError("DeepSeek API key not configured")

        try:
            full_prompt = self._build_text_generation_prompt(prompt, context)

            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json"
                    },
                    json={
                        "model": self.model,
                        "messages": [{"role": "user", "content": full_prompt}],
                        "temperature": temperature,
                        "max_tokens": max_tokens
                    },
                    timeout=60.0
                )

                if response.status_code == 200:
                    result = response.json()
                    usage = result.get("usage", {})
                    self._tokens_used += usage.get("total_tokens", 0)

                    return TextGenerationResult(
                        text=result["choices"][0]["message"]["content"],
                        confidence=1.0
                    )
                else:
                    raise Exception(f"DeepSeek API error: {response.status_code} - {response.text}")

        except Exception as e:
            logger.error(f"Text generation failed: {e}")
            raise
