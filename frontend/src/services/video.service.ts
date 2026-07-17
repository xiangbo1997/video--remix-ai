import api from './api'

export interface Video {
  _id: string
  filename: string
  originalFilename: string
  name?: string              // 用户自定义名称
  fileSize: number
  duration: number
  resolution: {
    width: number
    height: number
  }
  format: string
  contentType: string
  thumbnail?: string
  thumbnails: string[]
  tags: string[]
  status: string
  createdAt: string
}

export interface UploadProgress {
  loaded: number
  total: number
  percentage: number
}

/**
 * 精彩片段信息
 */
export interface ClipSegment {
  startTime: number
  endTime: number
  duration: number
  score: number
  reason: string
  source: 'scene' | 'audio' | 'ai' | 'face' | 'custom'
  description?: string
  tags?: string[]
}

/**
 * 场景变化点
 */
export interface SceneChange {
  timestamp: number
  score: number
}

/**
 * 音频峰值点
 */
export interface AudioPeak {
  timestamp: number
  volume: number
  duration: number
}

/**
 * 帧分析结果
 */
export interface FrameAnalysis {
  timestamp: number
  description: string
  highlightScore: number
  emotion: string
  tags: string[]
}

/**
 * 视频分析结果
 */
export interface VideoAnalysisResult {
  videoId: string
  duration: number
  segments: ClipSegment[]
  sceneChanges: SceneChange[]
  audioPeaks: AudioPeak[]
  summary?: string
  tags?: string[]
  frameAnalysis: FrameAnalysis[]
}

/**
 * 分析选项
 */
export interface AnalyzeOptions {
  sceneChange?: boolean
  audioPeak?: boolean
  aiAnalysis?: boolean
  aiModelId?: string
  contentType?: string
  sceneThreshold?: number
  frameInterval?: number
}

export const videoService = {
  // 获取视频列表
  async getVideos(params?: {
    page?: number
    limit?: number
    contentType?: string
    search?: string
  }): Promise<{ videos: Video[]; pagination: any }> {
    const response = await api.get('/videos', { params })
    return response.data
  },

  // 获取视频详情
  async getVideo(id: string): Promise<Video> {
    const response = await api.get(`/videos/${id}`)
    return response.data
  },

  // 上传视频
  async uploadVideo(
    file: File,
    onProgress?: (progress: UploadProgress) => void
  ): Promise<Video> {
    const formData = new FormData()
    formData.append('video', file)

    const response = await api.post('/videos', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentage = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          )
          onProgress({
            loaded: progressEvent.loaded,
            total: progressEvent.total,
            percentage,
          })
        }
      },
    })

    return response.data
  },

  // 更新视频信息
  async updateVideo(
    id: string,
    data: { name?: string; contentType?: string; tags?: string[] }
  ): Promise<Video> {
    const response = await api.patch(`/videos/${id}`, data)
    return response.data
  },

  // 删除视频
  async deleteVideo(id: string): Promise<void> {
    await api.delete(`/videos/${id}`)
  },

  // 获取视频统计
  async getVideoStats(): Promise<any> {
    const response = await api.get('/videos/stats')
    return response.data
  },

  /**
   * 分析视频精彩片段
   * @param videoId 视频ID
   * @param options 分析选项
   */
  async analyzeVideo(
    videoId: string,
    options: AnalyzeOptions = {}
  ): Promise<VideoAnalysisResult> {
    // AI 视觉分析需抽帧并调用视觉大模型，耗时可达 1-2 分钟，单独放宽超时到 3 分钟
    const response = await api.post(`/videos/${videoId}/analyze`, options, {
      timeout: 180000,
    })
    // api 拦截器已返回 response.data，所以这里直接取 data 字段
    return response.data
  },

  /**
   * 快速分析视频（仅FFmpeg，不使用AI）
   * @param videoId 视频ID
   * @param threshold 场景检测阈值
   */
  async quickAnalyzeVideo(
    videoId: string,
    threshold: number = 0.3
  ): Promise<{ videoId: string; duration: number; segments: ClipSegment[] }> {
    const response = await api.get(`/videos/${videoId}/quick-analyze`, {
      params: { threshold },
      timeout: 120000, // FFmpeg 场景/音频分析也可能较慢
    })
    // api 拦截器已返回 response.data，所以这里直接取 data 字段
    return response.data
  },

  /**
   * 获取视频帧图片URL
   * @param videoId 视频ID
   * @param timestamp 时间点（秒）
   */
  getFrameUrl(videoId: string, timestamp: number): string {
    // 返回带认证的帧URL
    const token = localStorage.getItem('token')
    return `/api/v1/videos/${videoId}/frame?timestamp=${timestamp}&token=${token}`
  },

  /**
   * 获取视频流URL（用于 <video> 标签预览）
   * <video> 无法设置请求头，故通过 query 传 token
   */
  getStreamUrl(videoId: string): string {
    const token = localStorage.getItem('token')
    return `/api/v1/videos/${videoId}/stream?token=${token}`
  },
}
