"""
AI 服务的数据模型定义
"""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from enum import Enum


class AIProvider(str, Enum):
    """AI 提供商枚举"""
    OPENAI = "openai"
    CLAUDE = "claude"
    OLLAMA = "ollama"
    DEEPSEEK = "deepseek"
    QWEN = "qwen"
    GEMINI = "gemini"


class FrameAnalysisResult(BaseModel):
    """帧分析结果"""
    timestamp: float = Field(..., description="帧时间点")
    description: str = Field(..., description="内容描述")
    objects: List[str] = Field(default_factory=list, description="识别到的物体")
    actions: List[str] = Field(default_factory=list, description="识别到的动作")
    emotion: str = Field(default="neutral", description="情感/氛围")
    highlight_score: float = Field(default=0.5, ge=0, le=1, description="精彩程度评分")
    tags: List[str] = Field(default_factory=list, description="标签")


class SceneInfo(BaseModel):
    """场景信息"""
    timestamp: float = Field(..., description="时间点")
    description: str = Field(..., description="场景描述")
    score: float = Field(default=0.5, ge=0, le=1, description="评分")


class HighlightInfo(BaseModel):
    """精彩片段信息"""
    start_time: float = Field(..., description="开始时间")
    end_time: float = Field(..., description="结束时间")
    reason: str = Field(..., description="原因")
    score: float = Field(default=0.5, ge=0, le=1, description="评分")
    tags: List[str] = Field(default_factory=list, description="标签")


class VideoAnalysisResult(BaseModel):
    """视频分析结果"""
    scenes: List[SceneInfo] = Field(default_factory=list, description="场景列表")
    highlights: List[HighlightInfo] = Field(default_factory=list, description="精彩片段")
    summary: str = Field(default="", description="视频摘要")
    tags: List[str] = Field(default_factory=list, description="标签")


class TextGenerationResult(BaseModel):
    """文本生成结果"""
    text: str = Field(..., description="生成的文本")
    confidence: float = Field(default=1.0, ge=0, le=1, description="置信度")


class TTSResult(BaseModel):
    """语音合成结果"""
    audio_path: str = Field(..., description="音频文件路径")
    duration: float = Field(..., description="音频时长")


class AnalyzeVideoRequest(BaseModel):
    """视频分析请求"""
    video_path: str = Field(..., description="视频文件路径")
    provider: AIProvider = Field(default=AIProvider.CLAUDE, description="AI 提供商")
    model: Optional[str] = Field(None, description="模型名称")
    api_key: Optional[str] = Field(None, description="API Key")
    base_url: Optional[str] = Field(None, description="API Base URL")
    options: Dict[str, Any] = Field(default_factory=dict, description="分析选项")


class AnalyzeVideoResponse(BaseModel):
    """视频分析响应"""
    success: bool = Field(..., description="是否成功")
    result: Optional[VideoAnalysisResult] = Field(None, description="分析结果")
    error: Optional[str] = Field(None, description="错误信息")
    provider: str = Field(..., description="使用的 AI 提供商")
    tokens_used: int = Field(default=0, description="使用的 token 数")


class AnalyzeFramesRequest(BaseModel):
    """帧分析请求"""
    frames: List[Dict[str, Any]] = Field(..., description="帧列表")
    provider: AIProvider = Field(default=AIProvider.CLAUDE, description="AI 提供商")
    model: Optional[str] = Field(None, description="模型名称")
    api_key: Optional[str] = Field(None, description="API Key")
    base_url: Optional[str] = Field(None, description="API Base URL")
    context: Dict[str, Any] = Field(default_factory=dict, description="上下文信息")


class AnalyzeFramesResponse(BaseModel):
    """帧分析响应"""
    success: bool = Field(..., description="是否成功")
    results: List[FrameAnalysisResult] = Field(default_factory=list, description="分析结果")
    error: Optional[str] = Field(None, description="错误信息")
    provider: str = Field(..., description="使用的 AI 提供商")
    tokens_used: int = Field(default=0, description="使用的 token 数")


class GenerateTextRequest(BaseModel):
    """文本生成请求"""
    prompt: str = Field(..., description="提示词")
    context: Optional[str] = Field(None, description="上下文")
    provider: AIProvider = Field(default=AIProvider.CLAUDE, description="AI 提供商")
    model: Optional[str] = Field(None, description="模型名称")
    api_key: Optional[str] = Field(None, description="API Key")
    base_url: Optional[str] = Field(None, description="API Base URL")
    temperature: float = Field(default=0.7, ge=0, le=2, description="温度参数")
    max_tokens: int = Field(default=1000, description="最大 token 数")


class GenerateTextResponse(BaseModel):
    """文本生成响应"""
    success: bool = Field(..., description="是否成功")
    result: Optional[TextGenerationResult] = Field(None, description="生成结果")
    error: Optional[str] = Field(None, description="错误信息")
    provider: str = Field(..., description="使用的 AI 提供商")
    tokens_used: int = Field(default=0, description="使用的 token 数")


class TTSRequest(BaseModel):
    """语音合成请求"""
    text: str = Field(..., description="要合成的文本")
    voice: str = Field(default="alloy", description="声音类型")
    speed: float = Field(default=1.0, ge=0.25, le=4.0, description="语速")
    language: str = Field(default="zh-CN", description="语言")
    provider: AIProvider = Field(default=AIProvider.OPENAI, description="AI 提供商")
    api_key: Optional[str] = Field(None, description="API Key")


class TTSResponse(BaseModel):
    """语音合成响应"""
    success: bool = Field(..., description="是否成功")
    result: Optional[TTSResult] = Field(None, description="合成结果")
    error: Optional[str] = Field(None, description="错误信息")
    provider: str = Field(..., description="使用的 AI 提供商")


class CheckAvailabilityRequest(BaseModel):
    """检查可用性请求"""
    provider: AIProvider = Field(..., description="AI 提供商")
    api_key: Optional[str] = Field(None, description="API Key")
    base_url: Optional[str] = Field(None, description="API Base URL")


class CheckAvailabilityResponse(BaseModel):
    """检查可用性响应"""
    available: bool = Field(..., description="是否可用")
    provider: str = Field(..., description="AI 提供商")
    message: str = Field(default="", description="状态消息")


class HealthResponse(BaseModel):
    """健康检查响应"""
    status: str = Field(default="ok", description="服务状态")
    service: str = Field(default="ai-service", description="服务名称")
    version: str = Field(default="1.0.0", description="版本号")
    providers: List[str] = Field(default_factory=list, description="支持的提供商")
