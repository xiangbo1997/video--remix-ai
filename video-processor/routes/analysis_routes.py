"""
视频内容分析路由
提供基于 OpenCV 的人脸检测信号，供后端精彩片段评分算法使用
"""
import os

import cv2
from fastapi import APIRouter, HTTPException
from loguru import logger
from pydantic import BaseModel, Field

router = APIRouter()

# Haar 级联分类器（OpenCV 自带模型，无需额外下载）
_FACE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)


class FaceDetectionRequest(BaseModel):
    """人脸检测请求"""
    video_path: str = Field(..., description="视频文件绝对路径（与后端共享文件系统）")
    interval: float = Field(2.0, ge=0.5, le=30, description="采样间隔（秒）")
    max_samples: int = Field(120, ge=1, le=600, description="最大采样帧数")


class FaceSample(BaseModel):
    """单帧人脸检测结果"""
    timestamp: float
    face_count: int
    face_area: float  # 人脸总面积占画面比例 (0-1)


class FaceDetectionResponse(BaseModel):
    samples: list[FaceSample]
    frames_scanned: int


@router.post("/faces", response_model=FaceDetectionResponse)
async def detect_faces(request: FaceDetectionRequest) -> FaceDetectionResponse:
    """
    按固定间隔抽帧检测人脸，返回逐时间点的人脸数量与画面占比。
    只返回检测到人脸的采样点，供评分曲线作为"人物出镜"信号。
    """
    if not os.path.isfile(request.video_path):
        raise HTTPException(status_code=404, detail=f"Video not found: {request.video_path}")

    if _FACE_CASCADE.empty():
        raise HTTPException(status_code=500, detail="Face cascade model failed to load")

    capture = cv2.VideoCapture(request.video_path)
    if not capture.isOpened():
        raise HTTPException(status_code=422, detail="Failed to open video file")

    try:
        fps = capture.get(cv2.CAP_PROP_FPS) or 30
        total_frames = int(capture.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        duration = total_frames / fps if fps > 0 else 0

        samples: list[FaceSample] = []
        frames_scanned = 0
        timestamp = 0.0

        while timestamp < duration and frames_scanned < request.max_samples:
            capture.set(cv2.CAP_PROP_POS_MSEC, timestamp * 1000)
            success, frame = capture.read()
            if not success:
                break

            frames_scanned += 1
            height, width = frame.shape[:2]

            # 缩小到最长边 480 提升检测速度（人脸占比不受缩放影响）
            scale = 480 / max(height, width) if max(height, width) > 480 else 1.0
            if scale < 1.0:
                frame = cv2.resize(frame, (int(width * scale), int(height * scale)))

            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            gray = cv2.equalizeHist(gray)

            faces = _FACE_CASCADE.detectMultiScale(
                gray,
                scaleFactor=1.1,
                minNeighbors=5,
                minSize=(24, 24),
            )

            if len(faces) > 0:
                frame_area = gray.shape[0] * gray.shape[1]
                face_area = sum(int(w) * int(h) for (_, _, w, h) in faces) / frame_area
                samples.append(
                    FaceSample(
                        timestamp=round(timestamp, 3),
                        face_count=len(faces),
                        face_area=round(min(1.0, face_area), 4),
                    )
                )

            timestamp += request.interval

        logger.info(
            f"Face detection: {len(samples)}/{frames_scanned} frames contain faces "
            f"({request.video_path})"
        )
        return FaceDetectionResponse(samples=samples, frames_scanned=frames_scanned)
    finally:
        capture.release()
