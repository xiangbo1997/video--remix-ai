/**
 * Python 视频处理服务客户端
 * 用于与 video-processor 微服务通信
 */
import axios, { AxiosInstance } from 'axios'
import { logger } from '../utils/logger'

// 视频处理服务配置
const VIDEO_PROCESSOR_URL = process.env.VIDEO_PROCESSOR_URL || 'http://localhost:8001'

// 请求和响应类型定义
interface VideoMetadata {
  duration: number
  width: number
  height: number
  size: number
  codec: string
  bitrate: number
  fps?: number
}

interface SceneChange {
  timestamp: number
  score: number
}

interface AudioPeak {
  timestamp: number
  volume: number
  duration: number
}

interface ClipSegment {
  start_time: number
  end_time: number
  score: number
  reason: string
  tags: string[]
}

interface AnalyzeVideoResponse {
  metadata: VideoMetadata
  scene_changes: SceneChange[]
  audio_peaks: AudioPeak[]
  clips: ClipSegment[]
}

interface ProcessingConfig {
  output_ratios: string[]
  max_duration: number
  ai_service: string
  ai_model_id?: string
  content_type: string
  highlight_count: number
  transition_style?: string
  music_enabled: boolean
  subtitle_enabled: boolean
  watermark_enabled: boolean
}

interface ProcessVideoRequest {
  task_id: string
  video_path: string
  config: ProcessingConfig
  callback_url?: string
}

interface ProcessVideoResponse {
  task_id: string
  status: string
  message: string
}

interface TaskResult {
  ratio: string
  output_path: string
  download_url: string
  thumbnail_path: string
  duration: number
  file_size: number
  resolution: string
}

interface TaskStatusResponse {
  task_id: string
  status: string
  progress: {
    current: number
    total: number
    stage: string
    message?: string
  }
  results?: TaskResult[]
  error?: {
    code: string
    message: string
  }
}

interface RenderVideoRequest {
  input_path: string
  output_filename: string
  ratio: string
  max_duration?: number
}

interface RenderVideoResponse {
  output_path: string
  thumbnail_path: string
  duration: number
  file_size: number
  resolution: string
}

interface ExtractClipRequest {
  video_path: string
  output_filename: string
  start_time: number
  duration: number
}

interface ExtractClipResponse {
  output_path: string
  duration: number
}

/** 单帧人脸检测结果 */
export interface FaceSample {
  timestamp: number
  face_count: number
  face_area: number
}

interface FaceDetectionResponse {
  samples: FaceSample[]
  frames_scanned: number
}

/**
 * Python 视频处理服务客户端
 */
class VideoProcessorClient {
  private client: AxiosInstance
  private baseUrl: string

  constructor() {
    this.baseUrl = VIDEO_PROCESSOR_URL
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 120000, // 2 分钟超时（视频处理可能较慢）
      headers: {
        'Content-Type': 'application/json',
      },
    })

    // 请求拦截器
    this.client.interceptors.request.use(
      (config) => {
        logger.debug(`[VideoProcessor] ${config.method?.toUpperCase()} ${config.url}`)
        return config
      },
      (error) => {
        logger.error('[VideoProcessor] Request error:', error)
        return Promise.reject(error)
      }
    )

    // 响应拦截器
    this.client.interceptors.response.use(
      (response) => {
        return response
      },
      (error) => {
        logger.error('[VideoProcessor] Response error:', error.message)
        return Promise.reject(error)
      }
    )
  }

  /**
   * 检查服务健康状态
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/health', { timeout: 3000 })
      return response.data.status === 'ok'
    } catch (error) {
      logger.error('[VideoProcessor] Health check failed:', error)
      return false
    }
  }

  /**
   * 人脸检测（OpenCV）
   * 服务不可用或检测失败时返回空数组，不阻断分析流程
   */
  async detectFaces(
    videoPath: string,
    options: { interval?: number; maxSamples?: number } = {}
  ): Promise<FaceSample[]> {
    try {
      const response = await this.client.post<FaceDetectionResponse>(
        '/api/v1/analysis/faces',
        {
          video_path: videoPath,
          interval: options.interval ?? 2,
          max_samples: options.maxSamples ?? 120,
        },
        { timeout: 60000 }
      )
      logger.info(
        `[VideoProcessor] Face detection: ${response.data.samples.length} samples ` +
        `from ${response.data.frames_scanned} frames`
      )
      return response.data.samples
    } catch (error: any) {
      logger.warn(`[VideoProcessor] Face detection unavailable: ${error.message}`)
      return []
    }
  }

  /**
   * 分析视频
   */
  async analyzeVideo(
    videoPath: string,
    options: { sceneChange?: boolean; audioPeak?: boolean } = {}
  ): Promise<AnalyzeVideoResponse> {
    try {
      const response = await this.client.post('/api/v1/video/analyze', {
        video_path: videoPath,
        options: {
          scene_change: options.sceneChange ?? true,
          audio_peak: options.audioPeak ?? true,
        },
      })
      return response.data
    } catch (error: any) {
      logger.error('[VideoProcessor] Analyze video failed:', error.message)
      throw new Error(`视频分析失败: ${error.message}`)
    }
  }

  /**
   * 获取视频元数据
   */
  async getMetadata(videoPath: string): Promise<VideoMetadata> {
    try {
      const response = await this.client.get('/api/v1/video/metadata', {
        params: { video_path: videoPath },
      })
      return response.data
    } catch (error: any) {
      logger.error('[VideoProcessor] Get metadata failed:', error.message)
      throw new Error(`获取元数据失败: ${error.message}`)
    }
  }

  /**
   * 提交视频处理任务
   */
  async submitProcessingTask(request: ProcessVideoRequest): Promise<ProcessVideoResponse> {
    try {
      const response = await this.client.post('/api/v1/tasks/process', request)
      return response.data
    } catch (error: any) {
      logger.error('[VideoProcessor] Submit task failed:', error.message)
      throw new Error(`提交任务失败: ${error.message}`)
    }
  }

  /**
   * 获取任务状态
   */
  async getTaskStatus(taskId: string): Promise<TaskStatusResponse> {
    try {
      const response = await this.client.get(`/api/v1/tasks/status/${taskId}`)
      return response.data
    } catch (error: any) {
      logger.error('[VideoProcessor] Get task status failed:', error.message)
      throw new Error(`获取任务状态失败: ${error.message}`)
    }
  }

  /**
   * 取消任务
   */
  async cancelTask(taskId: string): Promise<void> {
    try {
      await this.client.post(`/api/v1/tasks/cancel/${taskId}`)
    } catch (error: any) {
      logger.error('[VideoProcessor] Cancel task failed:', error.message)
      throw new Error(`取消任务失败: ${error.message}`)
    }
  }

  /**
   * 渲染视频（调整比例）
   */
  async renderVideo(request: RenderVideoRequest): Promise<RenderVideoResponse> {
    try {
      const response = await this.client.post('/api/v1/video/render', request)
      return response.data
    } catch (error: any) {
      logger.error('[VideoProcessor] Render video failed:', error.message)
      throw new Error(`视频渲染失败: ${error.message}`)
    }
  }

  /**
   * 提取视频片段
   */
  async extractClip(request: ExtractClipRequest): Promise<ExtractClipResponse> {
    try {
      const response = await this.client.post('/api/v1/video/extract-clip', request)
      return response.data
    } catch (error: any) {
      logger.error('[VideoProcessor] Extract clip failed:', error.message)
      throw new Error(`提取片段失败: ${error.message}`)
    }
  }

  /**
   * 提取视频关键帧
   */
  async extractFrames(
    videoPath: string,
    interval: number = 5,
    maxFrames: number = 20
  ): Promise<{ frames: any[]; count: number }> {
    try {
      const response = await this.client.post('/api/v1/video/extract-frames', null, {
        params: {
          video_path: videoPath,
          interval,
          max_frames: maxFrames,
        },
      })
      return response.data
    } catch (error: any) {
      logger.error('[VideoProcessor] Extract frames failed:', error.message)
      throw new Error(`提取关键帧失败: ${error.message}`)
    }
  }

  /**
   * 选择最佳片段
   */
  async selectBestClips(
    videoPath: string,
    targetDuration: number = 60,
    maxClips: number = 10
  ): Promise<{
    total_segments: number
    selected_clips: Array<{
      start: number
      end: number
      score: number
      reason: string
      tags: string[]
    }>
    total_duration: number
  }> {
    try {
      const response = await this.client.post('/api/v1/video/select-clips', null, {
        params: {
          video_path: videoPath,
          target_duration: targetDuration,
          max_clips: maxClips,
        },
      })
      return response.data
    } catch (error: any) {
      logger.error('[VideoProcessor] Select clips failed:', error.message)
      throw new Error(`选择片段失败: ${error.message}`)
    }
  }
}

// 导出单例
export const videoProcessorClient = new VideoProcessorClient()
