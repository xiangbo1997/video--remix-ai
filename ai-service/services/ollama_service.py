"""
Ollama 本地模型服务实现
支持本地部署的 LLM 模型
"""
from typing import List, Dict, Any, Optional
from loguru import logger
import httpx

from config import settings
from models.schemas import (
    VideoAnalysisResult,
    FrameAnalysisResult,
    TextGenerationResult,
    SceneInfo,
    HighlightInfo,
)
from .base_ai_service import BaseAIService


class OllamaService(BaseAIService):
    """Ollama 本地模型服务实现"""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None
    ):
        super().__init__(api_key, base_url, model)

        self.base_url = base_url or settings.OLLAMA_BASE_URL
        self.model = model or settings.OLLAMA_MODEL

    def get_name(self) -> str:
        return "Ollama"

    async def is_available(self) -> bool:
        """检查 Ollama 服务是否可用"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}/api/tags",
                    timeout=5.0
                )
                return response.status_code == 200
        except Exception as e:
            logger.error(f"Ollama availability check failed: {e}")
            return False

    async def analyze_video(
        self,
        video_path: str,
        options: Optional[Dict[str, Any]] = None
    ) -> VideoAnalysisResult:
        """
        分析视频（Ollama 暂不支持视觉模型，返回空结果）
        """
        logger.info(f"Analyzing video: {video_path}")
        return VideoAnalysisResult(
            scenes=[],
            highlights=[],
            summary="Ollama 本地模型暂不支持视频分析",
            tags=[]
        )

    async def analyze_frames(
        self,
        frames: List[Dict[str, Any]],
        context: Optional[Dict[str, Any]] = None
    ) -> List[FrameAnalysisResult]:
        """
        分析视频帧（需要支持视觉的模型如 llava）
        """
        if not frames:
            return []

        # 检查是否使用支持视觉的模型
        vision_models = ["llava", "bakllava", "llava-llama3"]
        is_vision_model = any(vm in self.model.lower() for vm in vision_models)

        if not is_vision_model:
            logger.warning(f"Model {self.model} may not support vision")
            return []

        try:
            results = []

            for frame in frames[:5]:  # 限制帧数
                content = self._build_frame_analysis_prompt(context)

                # 构建请求
                request_data = {
                    "model": self.model,
                    "prompt": content,
                    "stream": False
                }

                # 添加图片
                if "base64" in frame:
                    request_data["images"] = [frame["base64"]]
                elif "path" in frame:
                    import base64
                    with open(frame["path"], "rb") as f:
                        image_data = base64.b64encode(f.read()).decode("utf-8")
                    request_data["images"] = [image_data]

                async with httpx.AsyncClient() as client:
                    response = await client.post(
                        f"{self.base_url}/api/generate",
                        json=request_data,
                        timeout=60.0
                    )

                    if response.status_code == 200:
                        result = response.json()
                        result_text = result.get("response", "")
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
        使用 Ollama 生成文本
        """
        try:
            full_prompt = self._build_text_generation_prompt(prompt, context)

            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}/api/generate",
                    json={
                        "model": self.model,
                        "prompt": full_prompt,
                        "stream": False,
                        "options": {
                            "temperature": temperature,
                            "num_predict": max_tokens
                        }
                    },
                    timeout=120.0
                )

                if response.status_code == 200:
                    result = response.json()
                    return TextGenerationResult(
                        text=result.get("response", ""),
                        confidence=1.0
                    )
                else:
                    raise Exception(f"Ollama API error: {response.status_code}")

        except Exception as e:
            logger.error(f"Text generation failed: {e}")
            raise

    async def list_models(self) -> List[str]:
        """列出可用的模型"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}/api/tags",
                    timeout=10.0
                )

                if response.status_code == 200:
                    data = response.json()
                    return [model["name"] for model in data.get("models", [])]

        except Exception as e:
            logger.error(f"Failed to list models: {e}")

        return []
