"""
视频处理服务的数据模型定义
"""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from enum import Enum


class TaskStatus(str, Enum):
    """任务状态枚举"""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class ProcessingStage(str, Enum):
    """处理阶段枚举"""
    ANALYZING = "analyzing"
    EXTRACTING = "extracting"
    GENERATING = "generating"
    RENDERING = "rendering"
    FINALIZING = "finalizing"
    COMPLETED = "completed"


class VideoMetadata(BaseModel):
    """视频元数据"""
    duration: float = Field(..., description="视频时长（秒）")
    width: int = Field(..., description="视频宽度")
    height: int = Field(..., description="视频高度")
    size: int = Field(..., description="文件大小（字节）")
    codec: str = Field(default="unknown", description="视频编码格式")
    bitrate: int = Field(default=0, description="比特率")
    fps: Optional[float] = Field(None, description="帧率")


class SceneChange(BaseModel):
    """场景变化检测结果"""
    timestamp: float = Field(..., description="场景变化时间点（秒）")
    score: float = Field(..., ge=0, le=1, description="变化强度评分")


class AudioPeak(BaseModel):
    """音频峰值检测结果"""
    timestamp: float = Field(..., description="峰值时间点（秒）")
    volume: float = Field(..., description="音量级别（dB）")
    duration: float = Field(..., description="峰值持续时间（秒）")


class ClipSegment(BaseModel):
    """视频片段"""
    start_time: float = Field(..., description="开始时间（秒）")
    end_time: float = Field(..., description="结束时间（秒）")
    score: float = Field(default=0.5, ge=0, le=1, description="片段评分")
    reason: str = Field(default="", description="识别原因")
    tags: List[str] = Field(default_factory=list, description="标签")


class HighlightClip(BaseModel):
    """精彩片段"""
    id: str = Field(..., description="片段ID")
    start: float = Field(..., description="开始时间")
    end: float = Field(..., description="结束时间")
    score: float = Field(..., description="评分")
    reason: str = Field(..., description="原因")


class ProcessingProgress(BaseModel):
    """处理进度"""
    current: int = Field(default=0, ge=0, le=100, description="当前进度")
    total: int = Field(default=100, description="总进度")
    stage: ProcessingStage = Field(default=ProcessingStage.ANALYZING, description="当前阶段")
    message: Optional[str] = Field(None, description="进度消息")


class ProcessingConfig(BaseModel):
    """处理配置"""
    output_ratios: List[str] = Field(default=["9:16"], description="输出比例列表")
    max_duration: int = Field(default=60, description="最大时长（秒）")
    ai_service: str = Field(default="claude", description="AI服务名称")
    ai_model_id: Optional[str] = Field(None, description="AI模型ID")
    content_type: str = Field(default="other", description="内容类型")
    highlight_count: int = Field(default=10, description="精彩片段数量")
    transition_style: Optional[str] = Field(None, description="转场风格")
    music_enabled: bool = Field(default=False, description="是否启用音乐")
    subtitle_enabled: bool = Field(default=True, description="是否启用字幕")
    watermark_enabled: bool = Field(default=False, description="是否启用水印")


class ProcessVideoRequest(BaseModel):
    """视频处理请求"""
    task_id: str = Field(..., description="任务ID")
    video_path: str = Field(..., description="视频文件路径")
    config: ProcessingConfig = Field(..., description="处理配置")
    callback_url: Optional[str] = Field(None, description="回调URL")


class ProcessVideoResponse(BaseModel):
    """视频处理响应"""
    task_id: str = Field(..., description="任务ID")
    status: TaskStatus = Field(..., description="任务状态")
    message: str = Field(..., description="状态消息")


class AnalyzeVideoRequest(BaseModel):
    """视频分析请求"""
    video_path: str = Field(..., description="视频文件路径")
    options: Dict[str, Any] = Field(default_factory=dict, description="分析选项")


class AnalyzeVideoResponse(BaseModel):
    """视频分析响应"""
    metadata: VideoMetadata = Field(..., description="视频元数据")
    scene_changes: List[SceneChange] = Field(default_factory=list, description="场景变化列表")
    audio_peaks: List[AudioPeak] = Field(default_factory=list, description="音频峰值列表")
    clips: List[ClipSegment] = Field(default_factory=list, description="识别到的片段")


class ExtractClipRequest(BaseModel):
    """片段提取请求"""
    video_path: str = Field(..., description="视频文件路径")
    output_filename: str = Field(..., description="输出文件名")
    start_time: float = Field(..., ge=0, description="开始时间（秒）")
    duration: float = Field(..., gt=0, description="时长（秒）")


class ExtractClipResponse(BaseModel):
    """片段提取响应"""
    output_path: str = Field(..., description="输出文件路径")
    duration: float = Field(..., description="实际时长")


class RenderVideoRequest(BaseModel):
    """视频渲染请求"""
    input_path: str = Field(..., description="输入视频路径")
    output_filename: str = Field(..., description="输出文件名")
    ratio: str = Field(default="9:16", description="输出比例")
    max_duration: Optional[int] = Field(None, description="最大时长")


class RenderVideoResponse(BaseModel):
    """视频渲染响应"""
    output_path: str = Field(..., description="输出文件路径")
    thumbnail_path: str = Field(..., description="缩略图路径")
    duration: float = Field(..., description="视频时长")
    file_size: int = Field(..., description="文件大小")
    resolution: str = Field(..., description="分辨率")


class TaskResult(BaseModel):
    """任务结果"""
    ratio: str = Field(..., description="输出比例")
    output_path: str = Field(..., description="输出路径")
    download_url: str = Field(..., description="下载URL")
    thumbnail_path: str = Field(..., description="缩略图路径")
    duration: int = Field(..., description="时长")
    file_size: int = Field(..., description="文件大小")
    resolution: str = Field(..., description="分辨率")


class TaskStatusResponse(BaseModel):
    """任务状态响应"""
    task_id: str = Field(..., description="任务ID")
    status: TaskStatus = Field(..., description="任务状态")
    progress: ProcessingProgress = Field(..., description="处理进度")
    results: Optional[List[TaskResult]] = Field(None, description="处理结果")
    error: Optional[Dict[str, Any]] = Field(None, description="错误信息")


class HealthResponse(BaseModel):
    """健康检查响应"""
    status: str = Field(default="ok", description="服务状态")
    service: str = Field(default="video-processor", description="服务名称")
    version: str = Field(default="1.0.0", description="版本号")
