"""
通义千问 (Qwen) 服务实现
使用阿里云 DashScope API
"""
from typing import List, Dict, Any, Optional
from loguru import logger
import httpx
import base64
import os

from config import settings
from models.schemas import (
    VideoAnalysisResult,
    FrameAnalysisResult,
    TextGenerationResult,
    SceneInfo,
    HighlightInfo,
)
from .base_ai_service import BaseAIService


class QwenService(BaseAIService):
    """通义千问服务实现"""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None
    ):
        super().__init__(api_key, base_url, model)

        self.api_key = api_key or settings.QWEN_API_KEY
        self.base_url = base_url or settings.QWEN_BASE_URL
        self.model = model or settings.QWEN_MODEL

    def get_name(self) -> str:
        return "Qwen"

    async def is_available(self) -> bool:
        """检查 Qwen 服务是否可用"""
        if not self.api_key:
            return False

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}/services/aigc/text-generation/generation",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json"
                    },
                    json={
                        "model": self.model,
                        "input": {"messages": [{"role": "user", "content": "ping"}]},
                        "parameters": {"max_tokens": 5}
                    },
                    timeout=10.0
                )
                return response.status_code == 200
        except Exception as e:
            logger.error(f"Qwen availability check failed: {e}")
            return False

    async def analyze_video(
        self,
        video_path: str,
        options: Optional[Dict[str, Any]] = None
    ) -> VideoAnalysisResult:
        """
        分析视频
        """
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
        使用 Qwen-VL 分析视频帧
        """
        if not self.api_key:
            raise RuntimeError("Qwen API key not configured")

        if not frames:
            return []

        # 使用 qwen-vl 模型
        vision_model = "qwen-vl-plus"

        try:
            results = []

            for frame in frames[:5]:  # 限制帧数
                content = []

                # 添加图片
                if "base64" in frame:
                    content.append({
                        "image": f"data:image/jpeg;base64,{frame['base64']}"
                    })
                elif "path" in frame and os.path.exists(frame["path"]):
                    with open(frame["path"], "rb") as f:
                        image_data = base64.b64encode(f.read()).decode("utf-8")
                    content.append({
                        "image": f"data:image/jpeg;base64,{image_data}"
                    })

                content.append({
                    "text": self._build_frame_analysis_prompt(context)
                })

                async with httpx.AsyncClient() as client:
                    response = await client.post(
                        f"{self.base_url}/services/aigc/multimodal-generation/generation",
                        headers={
                            "Authorization": f"Bearer {self.api_key}",
                            "Content-Type": "application/json"
                        },
                        json={
                            "model": vision_model,
                            "input": {
                                "messages": [{
                                    "role": "user",
                                    "content": content
                                }]
                            }
                        },
                        timeout=60.0
                    )

                    if response.status_code == 200:
                        result = response.json()
                        output = result.get("output", {})
                        result_text = output.get("text", "")
                        result_data = self._parse_json_response(result_text)

                        frame_info = result_data.get("frames", [{}])[0] if result_data.get("frames") else {}

                        results.append(FrameAnalysisResult(
                            timestamp=frame.get("timestamp", 0),
                            description=frame_info.get("description", result_text[:200]),
                            objects=frame_info.get("objects", []),
                            actions=frame_info.get("actions", []),
                            emotion=frame_info.get("emotion", "neutral"),
                            highlight_score=frame_info.get("highlight_score", 0.5),
                            tags=frame_info.get("tags", [])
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
        使用 Qwen 生成文本
        """
        if not self.api_key:
            raise RuntimeError("Qwen API key not configured")

        try:
            full_prompt = self._build_text_generation_prompt(prompt, context)

            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}/services/aigc/text-generation/generation",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json"
                    },
                    json={
                        "model": self.model,
                        "input": {
                            "messages": [{"role": "user", "content": full_prompt}]
                        },
                        "parameters": {
                            "temperature": temperature,
                            "max_tokens": max_tokens
                        }
                    },
                    timeout=60.0
                )

                if response.status_code == 200:
                    result = response.json()
                    output = result.get("output", {})
                    usage = result.get("usage", {})
                    self._tokens_used += usage.get("total_tokens", 0)

                    return TextGenerationResult(
                        text=output.get("text", ""),
                        confidence=1.0
                    )
                else:
                    raise Exception(f"Qwen API error: {response.status_code} - {response.text}")

        except Exception as e:
            logger.error(f"Text generation failed: {e}")
            raise
