"""
FFmpeg 视频处理服务
封装 FFmpeg 操作，提供视频元数据提取、片段剪切、格式转换等功能
"""
import os
import json
import asyncio
import subprocess
from pathlib import Path
from typing import Optional, List, Callable, Dict, Any
from loguru import logger

from config import settings
from models.schemas import (
    VideoMetadata,
    SceneChange,
    AudioPeak,
)


class FFmpegService:
    """FFmpeg 视频处理服务"""

    def __init__(self):
        self.output_dir = Path(settings.PROCESSED_DIR)
        self.upload_dir = Path(settings.UPLOAD_DIR)
        self._ensure_directories()

    def _ensure_directories(self):
        """确保输出目录存在"""
        directories = [
            self.output_dir,
            self.output_dir / "videos",
            self.output_dir / "thumbnails",
            self.output_dir / "frames",
        ]
        for directory in directories:
            directory.mkdir(parents=True, exist_ok=True)

    async def get_metadata(self, input_path: str) -> VideoMetadata:
        """
        获取视频元数据
        使用 ffprobe 提取视频信息
        """
        cmd = [
            "ffprobe",
            "-v", "quiet",
            "-print_format", "json",
            "-show_format",
            "-show_streams",
            input_path
        ]

        try:
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout, stderr = await process.communicate()

            if process.returncode != 0:
                raise Exception(f"ffprobe failed: {stderr.decode()}")

            data = json.loads(stdout.decode())

            # 查找视频流
            video_stream = None
            for stream in data.get("streams", []):
                if stream.get("codec_type") == "video":
                    video_stream = stream
                    break

            if not video_stream:
                raise Exception("No video stream found")

            format_info = data.get("format", {})

            # 计算帧率
            fps = None
            if "r_frame_rate" in video_stream:
                fps_parts = video_stream["r_frame_rate"].split("/")
                if len(fps_parts) == 2 and int(fps_parts[1]) > 0:
                    fps = float(fps_parts[0]) / float(fps_parts[1])

            return VideoMetadata(
                duration=float(format_info.get("duration", 0)),
                width=int(video_stream.get("width", 0)),
                height=int(video_stream.get("height", 0)),
                size=int(format_info.get("size", 0)),
                codec=video_stream.get("codec_name", "unknown"),
                bitrate=int(format_info.get("bit_rate", 0)),
                fps=fps
            )
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse ffprobe output: {e}")
            raise
        except Exception as e:
            logger.error(f"Failed to get metadata: {e}")
            raise

    async def process_video(
        self,
        input_path: str,
        output_filename: str,
        ratio: str = "9:16",
        max_duration: Optional[int] = None,
        on_progress: Optional[Callable[[int], None]] = None
    ) -> str:
        """
        处理视频 - 调整比例和分辨率
        """
        output_path = self.output_dir / "videos" / output_filename
        width, height = self._get_ratio_dimensions(ratio)

        cmd = [
            "ffmpeg",
            "-y",  # 覆盖输出文件
            "-i", input_path,
            "-vf", f"scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2",
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "23",
            "-c:a", "aac",
            "-movflags", "+faststart",
        ]

        if max_duration:
            cmd.extend(["-t", str(max_duration)])

        cmd.append(str(output_path))

        logger.info(f"Processing video: {' '.join(cmd)}")

        try:
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )

            stdout, stderr = await process.communicate()

            if process.returncode != 0:
                raise Exception(f"FFmpeg failed: {stderr.decode()}")

            logger.info(f"Video processed successfully: {output_path}")
            return str(output_path)
        except Exception as e:
            logger.error(f"Video processing failed: {e}")
            raise

    async def generate_thumbnail(
        self,
        input_path: str,
        output_filename: str,
        timestamp: float = 1.0
    ) -> str:
        """
        生成视频缩略图
        """
        output_path = self.output_dir / "thumbnails" / output_filename

        cmd = [
            "ffmpeg",
            "-y",
            "-i", input_path,
            "-ss", str(timestamp),
            "-vframes", "1",
            "-vf", "scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2",
            "-q:v", "2",
            str(output_path)
        ]

        try:
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout, stderr = await process.communicate()

            if process.returncode != 0:
                raise Exception(f"Thumbnail generation failed: {stderr.decode()}")

            logger.info(f"Thumbnail generated: {output_path}")
            return str(output_path)
        except Exception as e:
            logger.error(f"Thumbnail generation failed: {e}")
            raise

    async def extract_clip(
        self,
        input_path: str,
        output_filename: str,
        start_time: float,
        duration: float
    ) -> str:
        """
        提取视频片段
        """
        output_path = self.output_dir / "videos" / output_filename

        cmd = [
            "ffmpeg",
            "-y",
            "-ss", str(start_time),
            "-i", input_path,
            "-t", str(duration),
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "23",
            "-c:a", "aac",
            str(output_path)
        ]

        try:
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout, stderr = await process.communicate()

            if process.returncode != 0:
                raise Exception(f"Clip extraction failed: {stderr.decode()}")

            logger.info(f"Clip extracted: {output_path}")
            return str(output_path)
        except Exception as e:
            logger.error(f"Clip extraction failed: {e}")
            raise

    async def merge_clips(
        self,
        input_paths: List[str],
        output_filename: str
    ) -> str:
        """
        合并多个视频片段
        """
        if not input_paths:
            raise ValueError("No input paths provided")

        output_path = self.output_dir / "videos" / output_filename
        list_file = self.output_dir / "temp_list.txt"

        try:
            # 创建文件列表
            with open(list_file, "w") as f:
                for path in input_paths:
                    f.write(f"file '{path}'\n")

            cmd = [
                "ffmpeg",
                "-y",
                "-f", "concat",
                "-safe", "0",
                "-i", str(list_file),
                "-c", "copy",
                str(output_path)
            ]

            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout, stderr = await process.communicate()

            if process.returncode != 0:
                raise Exception(f"Merge failed: {stderr.decode()}")

            logger.info(f"Clips merged: {output_path}")
            return str(output_path)
        finally:
            # 清理临时文件
            if list_file.exists():
                list_file.unlink()

    async def merge_and_process_clips(
        self,
        clip_paths: List[str],
        output_filename: str,
        ratio: str = "9:16",
        max_duration: Optional[int] = None,
        on_progress: Optional[Callable[[int], None]] = None
    ) -> str:
        """
        合并多个片段并应用比例转换
        """
        if not clip_paths:
            raise ValueError("No clips to merge")

        # 如果只有一个片段，直接处理
        if len(clip_paths) == 1:
            return await self.process_video(
                clip_paths[0],
                output_filename,
                ratio,
                max_duration,
                on_progress
            )

        # 先合并所有片段
        merged_filename = f"temp_merged_{os.getpid()}.mp4"
        merged_path = await self.merge_clips(clip_paths, merged_filename)

        try:
            # 然后应用比例转换
            output_path = await self.process_video(
                merged_path,
                output_filename,
                ratio,
                max_duration,
                on_progress
            )
            return output_path
        finally:
            # 删除临时合并文件
            await self.delete_file(merged_path)

    async def detect_scene_changes(
        self,
        input_path: str,
        threshold: float = 0.3
    ) -> List[SceneChange]:
        """
        检测场景变化
        使用 FFmpeg 的 scene 滤镜分析视频中的场景切换点
        """
        cmd = [
            "ffmpeg",
            "-i", input_path,
            "-vf", f"select='gt(scene,{threshold})',showinfo",
            "-f", "null",
            "-"
        ]

        scene_changes: List[SceneChange] = []

        try:
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout, stderr = await process.communicate()

            # 解析 stderr 输出
            stderr_text = stderr.decode()
            for line in stderr_text.split("\n"):
                if "pts_time:" in line:
                    import re
                    pts_match = re.search(r"pts_time:(\d+\.?\d*)", line)
                    if pts_match:
                        timestamp = float(pts_match.group(1))
                        scene_changes.append(SceneChange(
                            timestamp=timestamp,
                            score=min(threshold + 0.1, 1.0)
                        ))

            # 去重
            scene_changes = self._deduplicate_scene_changes(scene_changes)
            logger.info(f"Detected {len(scene_changes)} scene changes")
            return scene_changes
        except Exception as e:
            logger.error(f"Scene detection failed: {e}")
            return []

    async def detect_audio_peaks(
        self,
        input_path: str,
        segment_duration: float = 5.0,
        peak_threshold: float = -20.0
    ) -> List[AudioPeak]:
        """
        检测音频峰值
        分析音频波形，识别音量突变和高能片段
        """
        try:
            metadata = await self.get_metadata(input_path)
            duration = metadata.duration
            peaks: List[AudioPeak] = []

            # 分段分析
            current_time = 0.0
            while current_time < duration:
                segment_end = min(current_time + segment_duration, duration)

                volume_info = await self._analyze_segment_volume(
                    input_path,
                    current_time,
                    segment_end - current_time
                )

                if volume_info["max_volume"] > peak_threshold:
                    peaks.append(AudioPeak(
                        timestamp=current_time + segment_duration / 2,
                        volume=volume_info["max_volume"],
                        duration=segment_duration
                    ))

                current_time = segment_end

            logger.info(f"Detected {len(peaks)} audio peaks")
            return peaks
        except Exception as e:
            logger.error(f"Audio peak detection failed: {e}")
            return []

    async def _analyze_segment_volume(
        self,
        input_path: str,
        start_time: float,
        duration: float
    ) -> Dict[str, float]:
        """分析视频片段的音量"""
        cmd = [
            "ffmpeg",
            "-ss", str(start_time),
            "-t", str(duration),
            "-i", input_path,
            "-af", "volumedetect",
            "-f", "null",
            "-"
        ]

        try:
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            stdout, stderr = await process.communicate()

            stderr_text = stderr.decode()

            import re
            max_match = re.search(r"max_volume:\s*([-\d.]+)\s*dB", stderr_text)
            mean_match = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", stderr_text)

            return {
                "max_volume": float(max_match.group(1)) if max_match else -100.0,
                "mean_volume": float(mean_match.group(1)) if mean_match else -100.0
            }
        except Exception as e:
            logger.error(f"Volume analysis failed: {e}")
            return {"max_volume": -100.0, "mean_volume": -100.0}

    async def extract_key_frames(
        self,
        input_path: str,
        interval: float = 5.0,
        max_frames: int = 20
    ) -> List[Dict[str, Any]]:
        """
        提取视频关键帧用于 AI 分析
        """
        frames_dir = self.output_dir / "frames" / f"{os.getpid()}_{id(self)}"
        frames_dir.mkdir(parents=True, exist_ok=True)

        try:
            metadata = await self.get_metadata(input_path)
            frame_count = min(int(metadata.duration / interval), max_frames)

            if frame_count == 0:
                logger.warn("Video too short for frame extraction")
                return []

            cmd = [
                "ffmpeg",
                "-i", input_path,
                "-vf", f"fps=1/{interval}",
                "-frames:v", str(max_frames),
                "-q:v", "2",
                str(frames_dir / "frame_%03d.jpg")
            ]

            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            await process.communicate()

            frames = []
            for i, frame_file in enumerate(sorted(frames_dir.glob("*.jpg"))):
                frames.append({
                    "timestamp": i * interval,
                    "path": str(frame_file),
                    "width": metadata.width,
                    "height": metadata.height
                })

            logger.info(f"Extracted {len(frames)} key frames")
            return frames
        except Exception as e:
            logger.error(f"Frame extraction failed: {e}")
            return []

    async def get_file_size(self, file_path: str) -> int:
        """获取文件大小"""
        try:
            return os.path.getsize(file_path)
        except Exception:
            return 0

    async def delete_file(self, file_path: str) -> None:
        """删除文件"""
        try:
            if os.path.exists(file_path):
                os.unlink(file_path)
                logger.info(f"Deleted file: {file_path}")
        except Exception as e:
            logger.error(f"Failed to delete file: {e}")

    def _get_ratio_dimensions(self, ratio: str) -> tuple:
        """根据比例获取分辨率"""
        dimensions = {
            "9:16": (1080, 1920),
            "16:9": (1920, 1080),
            "1:1": (1080, 1080),
            "4:5": (1080, 1350),
            "4:3": (1440, 1080),
        }
        return dimensions.get(ratio, (1920, 1080))

    def _deduplicate_scene_changes(
        self,
        changes: List[SceneChange],
        min_interval: float = 2.0
    ) -> List[SceneChange]:
        """去除过于接近的场景变化点"""
        if not changes:
            return []

        sorted_changes = sorted(changes, key=lambda x: x.timestamp)
        result = [sorted_changes[0]]

        for current in sorted_changes[1:]:
            last = result[-1]
            if current.timestamp - last.timestamp >= min_interval:
                result.append(current)
            elif current.score > last.score:
                result[-1] = current

        return result


# 创建全局实例
ffmpeg_service = FFmpegService()
