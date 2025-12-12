"""
视频片段分析服务
结合场景变化和音频峰值检测，识别视频中的精彩片段
"""
from typing import List, Optional, Dict, Any
from loguru import logger

from models.schemas import ClipSegment, SceneChange, AudioPeak
from .ffmpeg_service import ffmpeg_service


class ClipAnalyzerService:
    """视频片段分析服务"""

    def __init__(self):
        self.ffmpeg = ffmpeg_service

    async def analyze_video(
        self,
        video_path: str,
        options: Optional[Dict[str, Any]] = None
    ) -> List[ClipSegment]:
        """
        分析视频并识别精彩片段

        Args:
            video_path: 视频文件路径
            options: 分析选项
                - scene_change: 是否检测场景变化
                - audio_peak: 是否检测音频峰值
                - face_detection: 是否检测人脸（预留）

        Returns:
            识别到的精彩片段列表
        """
        options = options or {}
        scene_change = options.get("scene_change", True)
        audio_peak = options.get("audio_peak", True)

        segments: List[ClipSegment] = []

        try:
            # 获取视频元数据
            metadata = await self.ffmpeg.get_metadata(video_path)
            duration = metadata.duration

            # 1. 场景变化检测
            if scene_change:
                logger.info("Detecting scene changes...")
                scene_changes = await self.ffmpeg.detect_scene_changes(video_path)
                scene_segments = self._scene_changes_to_segments(
                    scene_changes,
                    duration
                )
                segments.extend(scene_segments)

            # 2. 音频峰值检测
            if audio_peak:
                logger.info("Detecting audio peaks...")
                audio_peaks = await self.ffmpeg.detect_audio_peaks(video_path)
                audio_segments = self._audio_peaks_to_segments(audio_peaks)
                segments.extend(audio_segments)

            # 3. 合并重叠片段
            merged_segments = self._merge_overlapping_segments(segments)

            # 4. 按评分排序
            merged_segments.sort(key=lambda x: x.score, reverse=True)

            logger.info(f"Analyzed video: {len(merged_segments)} segments found")
            return merged_segments

        except Exception as e:
            logger.error(f"Video analysis failed: {e}")
            return []

    def _scene_changes_to_segments(
        self,
        scene_changes: List[SceneChange],
        duration: float
    ) -> List[ClipSegment]:
        """
        将场景变化点转换为片段
        每个场景变化点创建一个前后各延伸的片段
        """
        segments = []
        segment_duration = 5.0  # 每个片段5秒

        for sc in scene_changes:
            start = max(0, sc.timestamp - segment_duration / 2)
            end = min(duration, sc.timestamp + segment_duration / 2)

            segments.append(ClipSegment(
                start_time=start,
                end_time=end,
                score=sc.score * 0.7,  # 场景变化权重 70%
                reason="场景变化",
                tags=["场景"]
            ))

        return segments

    def _audio_peaks_to_segments(
        self,
        audio_peaks: List[AudioPeak]
    ) -> List[ClipSegment]:
        """
        将音频峰值转换为片段
        """
        segments = []

        for peak in audio_peaks:
            # 根据音量计算评分（-20dB 以上为高能片段）
            # 音量范围大约 -60dB 到 0dB
            normalized_volume = min(1.0, max(0.0, (peak.volume + 60) / 60))

            segments.append(ClipSegment(
                start_time=peak.timestamp - peak.duration / 2,
                end_time=peak.timestamp + peak.duration / 2,
                score=normalized_volume * 0.3,  # 音频权重 30%
                reason="音频高潮",
                tags=["音频"]
            ))

        return segments

    def _merge_overlapping_segments(
        self,
        segments: List[ClipSegment]
    ) -> List[ClipSegment]:
        """
        合并重叠的片段
        重叠片段会提高评分
        """
        if not segments:
            return []

        # 按开始时间排序
        sorted_segments = sorted(segments, key=lambda x: x.start_time)
        merged = []
        current = sorted_segments[0]

        for next_seg in sorted_segments[1:]:
            # 检查是否重叠
            if next_seg.start_time <= current.end_time:
                # 合并片段
                current = ClipSegment(
                    start_time=current.start_time,
                    end_time=max(current.end_time, next_seg.end_time),
                    score=min(1.0, max(current.score, next_seg.score) + 0.1),
                    reason=f"{current.reason} + {next_seg.reason}",
                    tags=list(set(current.tags + next_seg.tags))
                )
            else:
                merged.append(current)
                current = next_seg

        merged.append(current)
        return merged

    def select_best_clips(
        self,
        segments: List[ClipSegment],
        target_duration: float,
        max_clips: int = 10
    ) -> List[ClipSegment]:
        """
        选择最佳片段组合

        Args:
            segments: 所有识别到的片段
            target_duration: 目标总时长
            max_clips: 最大片段数量

        Returns:
            选中的最佳片段列表
        """
        if not segments:
            return []

        # 按评分排序
        sorted_segments = sorted(segments, key=lambda x: x.score, reverse=True)

        selected = []
        total_duration = 0.0

        for segment in sorted_segments:
            if len(selected) >= max_clips:
                break

            segment_duration = segment.end_time - segment.start_time

            # 检查是否与已选片段重叠
            overlaps = False
            for sel in selected:
                if self._segments_overlap(segment, sel):
                    overlaps = True
                    break

            if overlaps:
                continue

            # 检查是否超出目标时长
            if total_duration + segment_duration > target_duration:
                continue

            selected.append(segment)
            total_duration += segment_duration

        # 按时间顺序排序
        selected.sort(key=lambda x: x.start_time)

        logger.info(
            f"Selected {len(selected)} clips, "
            f"total duration: {total_duration:.1f}s"
        )
        return selected

    def _segments_overlap(
        self,
        seg1: ClipSegment,
        seg2: ClipSegment,
        threshold: float = 0.5
    ) -> bool:
        """
        检查两个片段是否重叠
        threshold: 重叠比例阈值
        """
        overlap_start = max(seg1.start_time, seg2.start_time)
        overlap_end = min(seg1.end_time, seg2.end_time)

        if overlap_start >= overlap_end:
            return False

        overlap_duration = overlap_end - overlap_start
        seg1_duration = seg1.end_time - seg1.start_time
        seg2_duration = seg2.end_time - seg2.start_time

        overlap_ratio = overlap_duration / min(seg1_duration, seg2_duration)
        return overlap_ratio > threshold


# 创建全局实例
clip_analyzer_service = ClipAnalyzerService()
