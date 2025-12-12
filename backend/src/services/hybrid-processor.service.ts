/**
 * 混合处理服务
 * 协调 Node.js 本地处理和 Python 微服务
 * 支持降级策略：Python 服务不可用时回退到本地处理
 */
import { logger } from '../utils/logger'
import { videoProcessorClient } from './video-processor-client.service'
import { aiServiceClient } from './ai-service-client.service'
import { clipAnalyzerService } from './clip-analyzer.service'
import { AIServiceFactory } from './ai/ai-factory.service'

// 处理模式配置
const PROCESSING_MODE = process.env.PROCESSING_MODE || 'hybrid' // 'local' | 'remote' | 'hybrid'
const PREFER_REMOTE = process.env.PREFER_REMOTE === 'true'

interface ProcessingResult {
  success: boolean
  data?: any
  error?: string
  mode: 'local' | 'remote'
}

/**
 * 混合处理服务
 * 智能选择本地或远程处理，支持故障转移
 */
class HybridProcessorService {
  private pythonVideoServiceAvailable: boolean = false
  private pythonAIServiceAvailable: boolean = false
  private lastHealthCheck: number = 0
  private healthCheckInterval: number = 60000 // 1 分钟检查一次

  constructor() {
    // 启动时检查服务可用性
    this.checkServicesHealth()
  }

  /**
   * 检查 Python 服务健康状态
   */
  async checkServicesHealth(): Promise<void> {
    const now = Date.now()
    if (now - this.lastHealthCheck < this.healthCheckInterval) {
      return
    }

    this.lastHealthCheck = now

    try {
      this.pythonVideoServiceAvailable = await videoProcessorClient.healthCheck()
      logger.info(`[Hybrid] Video processor service: ${this.pythonVideoServiceAvailable ? 'available' : 'unavailable'}`)
    } catch (error) {
      this.pythonVideoServiceAvailable = false
    }

    try {
      this.pythonAIServiceAvailable = await aiServiceClient.healthCheck()
      logger.info(`[Hybrid] AI service: ${this.pythonAIServiceAvailable ? 'available' : 'unavailable'}`)
    } catch (error) {
      this.pythonAIServiceAvailable = false
    }
  }

  /**
   * 判断是否使用远程服务
   */
  private shouldUseRemote(serviceType: 'video' | 'ai'): boolean {
    if (PROCESSING_MODE === 'local') {
      return false
    }
    if (PROCESSING_MODE === 'remote') {
      return true
    }
    // hybrid 模式：优先检查可用性
    if (serviceType === 'video') {
      return PREFER_REMOTE && this.pythonVideoServiceAvailable
    }
    return PREFER_REMOTE && this.pythonAIServiceAvailable
  }

  /**
   * 分析视频
   * 优先使用 Python 服务，失败时回退到本地
   */
  async analyzeVideo(
    videoPath: string,
    options: { sceneChange?: boolean; audioPeak?: boolean } = {}
  ): Promise<ProcessingResult> {
    await this.checkServicesHealth()

    // 尝试使用远程服务
    if (this.shouldUseRemote('video')) {
      try {
        logger.info('[Hybrid] Using remote video processor for analysis')
        const result = await videoProcessorClient.analyzeVideo(videoPath, options)
        return {
          success: true,
          data: {
            metadata: result.metadata,
            sceneChanges: result.scene_changes,
            audioPeaks: result.audio_peaks,
            clips: result.clips.map(c => ({
              startTime: c.start_time,
              endTime: c.end_time,
              score: c.score,
              reason: c.reason,
              tags: c.tags,
            })),
          },
          mode: 'remote',
        }
      } catch (error: any) {
        logger.warn(`[Hybrid] Remote analysis failed, falling back to local: ${error.message}`)
      }
    }

    // 本地处理
    try {
      logger.info('[Hybrid] Using local processing for analysis')
      const clips = await clipAnalyzerService.analyzeVideo(videoPath, {
        sceneChange: options.sceneChange ?? true,
        audioPeak: options.audioPeak ?? true,
      })

      return {
        success: true,
        data: { clips },
        mode: 'local',
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        mode: 'local',
      }
    }
  }

  /**
   * AI 分析视频帧
   */
  async analyzeFramesWithAI(
    frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    provider: string,
    config: { apiKey?: string; baseUrl?: string; model?: string; contentType?: string }
  ): Promise<ProcessingResult> {
    await this.checkServicesHealth()

    // 尝试使用远程 AI 服务
    if (this.shouldUseRemote('ai')) {
      try {
        logger.info(`[Hybrid] Using remote AI service (${provider}) for frame analysis`)
        const result = await aiServiceClient.analyzeVideoWithFrames({
          frames,
          provider: provider as any,
          api_key: config.apiKey,
          base_url: config.baseUrl,
          model: config.model,
          context: { content_type: config.contentType },
        })

        if (result.success && result.result) {
          return {
            success: true,
            data: {
              scenes: result.result.scenes,
              highlights: result.result.highlights.map(h => ({
                startTime: h.start_time,
                endTime: h.end_time,
                reason: h.reason,
                score: h.score,
                tags: h.tags,
              })),
              summary: result.result.summary,
              tags: result.result.tags,
              tokensUsed: result.tokens_used,
            },
            mode: 'remote',
          }
        }
      } catch (error: any) {
        logger.warn(`[Hybrid] Remote AI analysis failed, falling back to local: ${error.message}`)
      }
    }

    // 本地 AI 处理
    try {
      logger.info(`[Hybrid] Using local AI service (${provider}) for frame analysis`)
      const aiService = AIServiceFactory.getService(provider, {
        apiKey: config.apiKey,
        baseUrl: config.baseUrl,
        model: config.model,
      })

      if (!aiService) {
        throw new Error(`AI service ${provider} not available`)
      }

      const result = await aiService.analyzeVideo('', { extractFrames: false })
      return {
        success: true,
        data: result,
        mode: 'local',
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        mode: 'local',
      }
    }
  }

  /**
   * 生成文本
   */
  async generateText(
    prompt: string,
    context: string | undefined,
    provider: string,
    config: { apiKey?: string; baseUrl?: string; model?: string; temperature?: number; maxTokens?: number }
  ): Promise<ProcessingResult> {
    await this.checkServicesHealth()

    // 尝试使用远程 AI 服务
    if (this.shouldUseRemote('ai')) {
      try {
        logger.info(`[Hybrid] Using remote AI service (${provider}) for text generation`)
        const result = await aiServiceClient.generateText({
          prompt,
          context,
          provider: provider as any,
          api_key: config.apiKey,
          base_url: config.baseUrl,
          model: config.model,
          temperature: config.temperature,
          max_tokens: config.maxTokens,
        })

        if (result.success && result.result) {
          return {
            success: true,
            data: {
              text: result.result.text,
              confidence: result.result.confidence,
              tokensUsed: result.tokens_used,
            },
            mode: 'remote',
          }
        }
      } catch (error: any) {
        logger.warn(`[Hybrid] Remote text generation failed, falling back to local: ${error.message}`)
      }
    }

    // 本地 AI 处理
    try {
      logger.info(`[Hybrid] Using local AI service (${provider}) for text generation`)
      const aiService = AIServiceFactory.getService(provider, {
        apiKey: config.apiKey,
        baseUrl: config.baseUrl,
        model: config.model,
      })

      if (!aiService) {
        throw new Error(`AI service ${provider} not available`)
      }

      const result = await aiService.generateText(prompt, context)
      return {
        success: true,
        data: result,
        mode: 'local',
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        mode: 'local',
      }
    }
  }

  /**
   * 提交处理任务到 Python 服务
   * 仅在远程模式下可用
   */
  async submitRemoteTask(
    taskId: string,
    videoPath: string,
    config: any,
    callbackUrl?: string
  ): Promise<ProcessingResult> {
    await this.checkServicesHealth()

    if (!this.pythonVideoServiceAvailable) {
      return {
        success: false,
        error: 'Python video processor service is not available',
        mode: 'local',
      }
    }

    try {
      const result = await videoProcessorClient.submitProcessingTask({
        task_id: taskId,
        video_path: videoPath,
        config: {
          output_ratios: config.outputRatios || ['9:16'],
          max_duration: config.maxDuration || 60,
          ai_service: config.aiService || 'claude',
          ai_model_id: config.aiModelId,
          content_type: config.contentType || 'other',
          highlight_count: config.highlightCount || 10,
          transition_style: config.transitionStyle,
          music_enabled: config.musicEnabled || false,
          subtitle_enabled: config.subtitleEnabled || true,
          watermark_enabled: config.watermarkEnabled || false,
        },
        callback_url: callbackUrl,
      })

      return {
        success: true,
        data: result,
        mode: 'remote',
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        mode: 'remote',
      }
    }
  }

  /**
   * 获取远程任务状态
   */
  async getRemoteTaskStatus(taskId: string): Promise<ProcessingResult> {
    try {
      const result = await videoProcessorClient.getTaskStatus(taskId)
      return {
        success: true,
        data: result,
        mode: 'remote',
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        mode: 'remote',
      }
    }
  }

  /**
   * 获取服务状态
   */
  getServiceStatus(): {
    videoProcessor: boolean
    aiService: boolean
    mode: string
  } {
    return {
      videoProcessor: this.pythonVideoServiceAvailable,
      aiService: this.pythonAIServiceAvailable,
      mode: PROCESSING_MODE,
    }
  }
}

// 导出单例
export const hybridProcessorService = new HybridProcessorService()
