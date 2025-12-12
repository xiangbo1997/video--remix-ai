/**
 * Python AI 服务客户端
 * 用于与 ai-service 微服务通信
 */
import axios, { AxiosInstance } from 'axios'
import { logger } from '../utils/logger'

// AI 服务配置
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8002'

// 类型定义
type AIProvider = 'openai' | 'claude' | 'ollama' | 'deepseek' | 'qwen' | 'gemini'

interface FrameAnalysisResult {
  timestamp: number
  description: string
  objects: string[]
  actions: string[]
  emotion: string
  highlight_score: number
  tags: string[]
}

interface SceneInfo {
  timestamp: number
  description: string
  score: number
}

interface HighlightInfo {
  start_time: number
  end_time: number
  reason: string
  score: number
  tags: string[]
}

interface VideoAnalysisResult {
  scenes: SceneInfo[]
  highlights: HighlightInfo[]
  summary: string
  tags: string[]
}

interface TextGenerationResult {
  text: string
  confidence: number
}

interface TTSResult {
  audio_path: string
  duration: number
}

interface AnalyzeVideoRequest {
  video_path: string
  provider: AIProvider
  model?: string
  api_key?: string
  base_url?: string
  options?: Record<string, any>
}

interface AnalyzeFramesRequest {
  frames: Array<{ timestamp: number; path?: string; base64?: string }>
  provider: AIProvider
  model?: string
  api_key?: string
  base_url?: string
  context?: Record<string, any>
}

interface GenerateTextRequest {
  prompt: string
  context?: string
  provider: AIProvider
  model?: string
  api_key?: string
  base_url?: string
  temperature?: number
  max_tokens?: number
}

interface TTSRequest {
  text: string
  voice?: string
  speed?: number
  language?: string
  provider: AIProvider
  api_key?: string
}

interface CheckAvailabilityRequest {
  provider: AIProvider
  api_key?: string
  base_url?: string
}

interface APIResponse<T> {
  success: boolean
  result?: T
  error?: string
  provider: string
  tokens_used: number
}

/**
 * Python AI 服务客户端
 */
class AIServiceClient {
  private client: AxiosInstance
  private baseUrl: string

  constructor() {
    this.baseUrl = AI_SERVICE_URL
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 180000, // 3 分钟超时（AI 分析可能较慢）
      headers: {
        'Content-Type': 'application/json',
      },
    })

    // 请求拦截器
    this.client.interceptors.request.use(
      (config) => {
        logger.debug(`[AIService] ${config.method?.toUpperCase()} ${config.url}`)
        return config
      },
      (error) => {
        logger.error('[AIService] Request error:', error)
        return Promise.reject(error)
      }
    )

    // 响应拦截器
    this.client.interceptors.response.use(
      (response) => {
        return response
      },
      (error) => {
        logger.error('[AIService] Response error:', error.message)
        return Promise.reject(error)
      }
    )
  }

  /**
   * 检查服务健康状态
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/health')
      return response.data.status === 'ok'
    } catch (error) {
      logger.error('[AIService] Health check failed:', error)
      return false
    }
  }

  /**
   * 获取支持的 AI 提供商列表
   */
  async getProviders(): Promise<string[]> {
    try {
      const response = await this.client.get('/api/v1/ai/providers')
      return response.data.providers
    } catch (error: any) {
      logger.error('[AIService] Get providers failed:', error.message)
      return []
    }
  }

  /**
   * 检查 AI 提供商可用性
   */
  async checkAvailability(request: CheckAvailabilityRequest): Promise<boolean> {
    try {
      const response = await this.client.post('/api/v1/ai/check-availability', request)
      return response.data.available
    } catch (error: any) {
      logger.error('[AIService] Check availability failed:', error.message)
      return false
    }
  }

  /**
   * 分析视频
   */
  async analyzeVideo(request: AnalyzeVideoRequest): Promise<APIResponse<VideoAnalysisResult>> {
    try {
      const response = await this.client.post('/api/v1/ai/analyze-video', request)
      return response.data
    } catch (error: any) {
      logger.error('[AIService] Analyze video failed:', error.message)
      return {
        success: false,
        error: error.message,
        provider: request.provider,
        tokens_used: 0,
      }
    }
  }

  /**
   * 分析视频帧
   */
  async analyzeFrames(request: AnalyzeFramesRequest): Promise<APIResponse<FrameAnalysisResult[]>> {
    try {
      const response = await this.client.post('/api/v1/ai/analyze-frames', request)
      return {
        success: response.data.success,
        result: response.data.results,
        error: response.data.error,
        provider: response.data.provider,
        tokens_used: response.data.tokens_used,
      }
    } catch (error: any) {
      logger.error('[AIService] Analyze frames failed:', error.message)
      return {
        success: false,
        error: error.message,
        provider: request.provider,
        tokens_used: 0,
      }
    }
  }

  /**
   * 综合分析视频帧（返回完整视频分析结果）
   */
  async analyzeVideoWithFrames(request: AnalyzeFramesRequest): Promise<APIResponse<VideoAnalysisResult>> {
    try {
      const response = await this.client.post('/api/v1/ai/analyze-video-with-frames', request)
      return response.data
    } catch (error: any) {
      logger.error('[AIService] Analyze video with frames failed:', error.message)
      return {
        success: false,
        error: error.message,
        provider: request.provider,
        tokens_used: 0,
      }
    }
  }

  /**
   * 生成文本
   */
  async generateText(request: GenerateTextRequest): Promise<APIResponse<TextGenerationResult>> {
    try {
      const response = await this.client.post('/api/v1/ai/generate-text', request)
      return response.data
    } catch (error: any) {
      logger.error('[AIService] Generate text failed:', error.message)
      return {
        success: false,
        error: error.message,
        provider: request.provider,
        tokens_used: 0,
      }
    }
  }

  /**
   * 语音合成
   */
  async textToSpeech(request: TTSRequest): Promise<APIResponse<TTSResult>> {
    try {
      const response = await this.client.post('/api/v1/ai/tts', request)
      return {
        success: response.data.success,
        result: response.data.result,
        error: response.data.error,
        provider: response.data.provider,
        tokens_used: 0,
      }
    } catch (error: any) {
      logger.error('[AIService] TTS failed:', error.message)
      return {
        success: false,
        error: error.message,
        provider: request.provider,
        tokens_used: 0,
      }
    }
  }

  /**
   * 列出指定提供商的可用模型
   */
  async listModels(provider: AIProvider): Promise<string[]> {
    try {
      const response = await this.client.get(`/api/v1/ai/models/${provider}`)
      return response.data.models || []
    } catch (error: any) {
      logger.error('[AIService] List models failed:', error.message)
      return []
    }
  }
}

// 导出单例
export const aiServiceClient = new AIServiceClient()
