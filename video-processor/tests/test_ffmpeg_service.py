"""
FFmpeg 服务单元测试
"""
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
import asyncio

from services.ffmpeg_service import FFmpegService
from models.schemas import VideoMetadata, SceneChange, AudioPeak


@pytest.fixture
def ffmpeg_service():
    """创建 FFmpegService 实例"""
    return FFmpegService()


class TestFFmpegServiceDimensions:
    """测试分辨率计算"""

    def test_get_ratio_dimensions_9_16(self, ffmpeg_service):
        """9:16 比例应该返回 1080x1920"""
        width, height = ffmpeg_service._get_ratio_dimensions("9:16")
        assert width == 1080
        assert height == 1920

    def test_get_ratio_dimensions_16_9(self, ffmpeg_service):
        """16:9 比例应该返回 1920x1080"""
        width, height = ffmpeg_service._get_ratio_dimensions("16:9")
        assert width == 1920
        assert height == 1080

    def test_get_ratio_dimensions_1_1(self, ffmpeg_service):
        """1:1 比例应该返回 1080x1080"""
        width, height = ffmpeg_service._get_ratio_dimensions("1:1")
        assert width == 1080
        assert height == 1080

    def test_get_ratio_dimensions_4_3(self, ffmpeg_service):
        """4:3 比例应该返回 1440x1080"""
        width, height = ffmpeg_service._get_ratio_dimensions("4:3")
        assert width == 1440
        assert height == 1080

    def test_get_ratio_dimensions_unknown(self, ffmpeg_service):
        """未知比例应该返回默认 1920x1080"""
        width, height = ffmpeg_service._get_ratio_dimensions("unknown")
        assert width == 1920
        assert height == 1080


class TestSceneChangeDeduplication:
    """测试场景变化去重"""

    def test_deduplicate_empty_list(self, ffmpeg_service):
        """空列表应该返回空列表"""
        result = ffmpeg_service._deduplicate_scene_changes([])
        assert result == []

    def test_deduplicate_single_item(self, ffmpeg_service):
        """单个元素应该保留"""
        changes = [SceneChange(timestamp=10.0, score=0.5)]
        result = ffmpeg_service._deduplicate_scene_changes(changes)
        assert len(result) == 1
        assert result[0].timestamp == 10.0

    def test_deduplicate_removes_close_items(self, ffmpeg_service):
        """应该去除过于接近的场景变化点"""
        changes = [
            SceneChange(timestamp=10.0, score=0.5),
            SceneChange(timestamp=11.0, score=0.7),  # 太近，但评分更高
            SceneChange(timestamp=20.0, score=0.6),
        ]
        result = ffmpeg_service._deduplicate_scene_changes(changes, min_interval=2.0)
        assert len(result) == 2
        assert result[0].timestamp == 11.0  # 保留评分更高的
        assert result[0].score == 0.7
        assert result[1].timestamp == 20.0

    def test_deduplicate_keeps_distant_items(self, ffmpeg_service):
        """间隔足够大的元素应该全部保留"""
        changes = [
            SceneChange(timestamp=0.0, score=0.5),
            SceneChange(timestamp=10.0, score=0.6),
            SceneChange(timestamp=20.0, score=0.7),
        ]
        result = ffmpeg_service._deduplicate_scene_changes(changes, min_interval=2.0)
        assert len(result) == 3


class TestFFmpegServiceAsync:
    """测试异步方法"""

    @pytest.mark.asyncio
    async def test_get_file_size_nonexistent(self, ffmpeg_service):
        """不存在的文件应该返回 0"""
        size = await ffmpeg_service.get_file_size("/nonexistent/file.mp4")
        assert size == 0

    @pytest.mark.asyncio
    async def test_delete_file_nonexistent(self, ffmpeg_service):
        """删除不存在的文件不应该抛出异常"""
        # 不应该抛出异常
        await ffmpeg_service.delete_file("/nonexistent/file.mp4")


class TestVolumeAnalysis:
    """测试音量分析结果解析"""

    def test_parse_volume_output(self):
        """测试音量输出解析"""
        import re

        stderr_text = """
        [Parsed_volumedetect_0 @ 0x7f8b8c004a00] n_samples: 441000
        [Parsed_volumedetect_0 @ 0x7f8b8c004a00] mean_volume: -20.5 dB
        [Parsed_volumedetect_0 @ 0x7f8b8c004a00] max_volume: -5.2 dB
        """

        max_match = re.search(r"max_volume:\s*([-\d.]+)\s*dB", stderr_text)
        mean_match = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", stderr_text)

        assert max_match is not None
        assert float(max_match.group(1)) == -5.2

        assert mean_match is not None
        assert float(mean_match.group(1)) == -20.5


class TestFrameRateCalculation:
    """测试帧率计算"""

    def test_calculate_fps_from_fraction(self):
        """测试从分数计算帧率"""
        fps_str = "30000/1001"
        fps_parts = fps_str.split("/")
        fps = float(fps_parts[0]) / float(fps_parts[1])
        assert abs(fps - 29.97) < 0.01

    def test_calculate_fps_simple(self):
        """测试简单帧率"""
        fps_str = "30/1"
        fps_parts = fps_str.split("/")
        fps = float(fps_parts[0]) / float(fps_parts[1])
        assert fps == 30.0

    def test_calculate_fps_24(self):
        """测试 24fps"""
        fps_str = "24000/1001"
        fps_parts = fps_str.split("/")
        fps = float(fps_parts[0]) / float(fps_parts[1])
        assert abs(fps - 23.976) < 0.01
