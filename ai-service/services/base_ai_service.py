"""
AI 服务基类
定义 AI 服务的统一接口
"""
from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
from loguru import logger

from models.schemas import (
    VideoAnalysisResult,
    FrameAnalysisResult,
    TextGenerationResult,
    TTSResult,
)


class BaseAIService(ABC):
    """AI 服务基类"""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None
    ):
        self.api_key = api_key
        self.base_url = base_url
        self.model = model
        self._tokens_used = 0

    @abstractmethod
    def get_name(self) -> str:
        """获取服务名称"""
        pass

    @abstractmethod
    async def is_available(self) -> bool:
        """检查服务是否可用"""
        pass

    @abstractmethod
    async def analyze_video(
        self,
        video_path: str,
        options: Optional[Dict[str, Any]] = None
    ) -> VideoAnalysisResult:
        """
        分析视频内容

        Args:
            video_path: 视频文件路径
            options: 分析选项

        Returns:
            视频分析结果
        """
        pass

    @abstractmethod
    async def analyze_frames(
        self,
        frames: List[Dict[str, Any]],
        context: Optional[Dict[str, Any]] = None
    ) -> List[FrameAnalysisResult]:
        """
        分析视频帧

        Args:
            frames: 帧列表，每个帧包含 timestamp, path 或 base64
            context: 上下文信息

        Returns:
            帧分析结果列表
        """
        pass

    @abstractmethod
    async def generate_text(
        self,
        prompt: str,
        context: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 1000
    ) -> TextGenerationResult:
        """
        生成文本

        Args:
            prompt: 提示词
            context: 上下文
            temperature: 温度参数
            max_tokens: 最大 token 数

        Returns:
            文本生成结果
        """
        pass

    async def text_to_speech(
        self,
        text: str,
        voice: str = "alloy",
        speed: float = 1.0,
        language: str = "zh-CN"
    ) -> TTSResult:
        """
        语音合成（默认实现抛出未支持异常）

        Args:
            text: 要合成的文本
            voice: 声音类型
            speed: 语速
            language: 语言

        Returns:
            语音合成结果
        """
        raise NotImplementedError(f"{self.get_name()} does not support TTS")

    def get_tokens_used(self) -> int:
        """获取已使用的 token 数"""
        return self._tokens_used

    def reset_tokens(self):
        """重置 token 计数"""
        self._tokens_used = 0

    def _build_video_analysis_prompt(self, content_type: str = "general") -> str:
        """构建视频分析提示词"""
        return f"""请分析这段视频内容，并以JSON格式返回分析结果。

视频类型: {content_type}

请返回以下格式的JSON:
{{
    "scenes": [
        {{"timestamp": 0, "description": "场景描述", "score": 0.8}}
    ],
    "highlights": [
        {{"start_time": 10, "end_time": 20, "reason": "精彩原因", "score": 0.9, "tags": ["标签"]}}
    ],
    "summary": "视频整体摘要",
    "tags": ["视频标签1", "视频标签2"]
}}

注意:
- timestamp/start_time/end_time 单位为秒
- score 范围 0-1，表示精彩程度
- 识别出尽可能多的精彩片段
- 标签要具体、有意义
"""

    def _build_frame_analysis_prompt(self, context: Optional[Dict] = None) -> str:
        """构建帧分析提示词"""
        content_type = context.get("content_type", "general") if context else "general"

        return f"""请分析这些视频帧，识别其中的内容、动作和情感。

视频类型: {content_type}

请为每一帧返回以下格式的JSON:
{{
    "frames": [
        {{
            "timestamp": 0,
            "description": "帧内容描述",
            "objects": ["物体1", "物体2"],
            "actions": ["动作1", "动作2"],
            "emotion": "情感/氛围",
            "highlight_score": 0.8,
            "tags": ["标签1", "标签2"]
        }}
    ]
}}

注意:
- 仔细观察每一帧的细节
- highlight_score 范围 0-1，表示这一帧的精彩程度
- 识别画面中的人物、物体、动作、场景
"""

    def _build_text_generation_prompt(
        self,
        prompt: str,
        context: Optional[str] = None
    ) -> str:
        """构建文本生成提示词"""
        if context:
            return f"""背景信息:
{context}

用户请求:
{prompt}

请根据以上信息生成高质量的内容。"""
        return prompt

    def _parse_json_response(self, text: str) -> Dict[str, Any]:
        """解析 JSON 响应"""
        import json
        import re

        # 尝试直接解析
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass

        # 尝试从 markdown 代码块中提取
        json_match = re.search(r'```(?:json)?\s*([\s\S]*?)\s*```', text)
        if json_match:
            try:
                return json.loads(json_match.group(1))
            except json.JSONDecodeError:
                pass

        # 尝试找到 JSON 对象
        json_match = re.search(r'\{[\s\S]*\}', text)
        if json_match:
            try:
                return json.loads(json_match.group())
            except json.JSONDecodeError:
                pass

        logger.warning(f"Failed to parse JSON response: {text[:200]}...")
        return {}
