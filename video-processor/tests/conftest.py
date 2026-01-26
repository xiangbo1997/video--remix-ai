"""
Pytest 配置文件
"""
import pytest
import sys
from pathlib import Path

# 添加项目根目录到 Python 路径
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))


@pytest.fixture
def sample_video_metadata():
    """示例视频元数据"""
    return {
        "duration": 120.5,
        "width": 1920,
        "height": 1080,
        "size": 50000000,
        "codec": "h264",
        "bitrate": 3000000,
        "fps": 30.0
    }


@pytest.fixture
def sample_clips():
    """示例精彩片段"""
    return [
        {"start_time": 10.0, "end_time": 20.0, "score": 0.9, "reason": "精彩时刻"},
        {"start_time": 45.0, "end_time": 55.0, "score": 0.8, "reason": "高潮片段"},
        {"start_time": 90.0, "end_time": 100.0, "score": 0.7, "reason": "结尾亮点"},
    ]


@pytest.fixture
def sample_processing_config():
    """示例处理配置"""
    return {
        "output_ratios": ["9:16", "16:9"],
        "max_duration": 60,
        "ai_service": "ollama",
        "content_type": "game",
        "highlight_count": 5,
        "subtitle_enabled": True
    }
