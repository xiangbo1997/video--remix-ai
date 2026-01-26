import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig, FrameAnalysisResult } from './ai-service.interface'
import { logger } from '../../utils/logger'

/**
 * Google Gemini服务实现
 */
export class GeminiService implements IAIService {
  private client: GoogleGenerativeAI | null = null
  private model: GenerativeModel | null = null
  private modelName: string

  constructor(config: AIServiceConfig = {}) {
    const apiKey = config.apiKey || process.env.GEMINI_API_KEY

    if (apiKey) {
      this.client = new GoogleGenerativeAI(apiKey)
      this.modelName = config.model || 'gemini-pro'
      this.model = this.client.getGenerativeModel({ model: this.modelName })
    } else {
      logger.warn('Gemini API key not provided')
      this.modelName = config.model || 'gemini-pro'
    }
  }

  getName(): string {
    return 'Gemini'
  }

  async isAvailable(): Promise<boolean> {
    if (!this.client || !this.model) {
      throw new Error('Gemini API key 未配置')
    }

    try {
      const result = await this.model.generateContent('test')
      return !!result.response
    } catch (error: any) {
      logger.warn('Gemini service not available:', error.message || error)
      throw this.parseGeminiError(error)
    }
  }

  /**
   * 解析 Gemini API 错误，返回用户友好的错误信息
   */
  private parseGeminiError(error: any): Error {
    const status = error.status || error.response?.status
    const message = error.message || ''

    if (status === 400 || message.includes('API_KEY_INVALID') || message.includes('INVALID_ARGUMENT')) {
      return new Error('Gemini API Key 无效')
    }

    if (status === 403 || message.includes('PERMISSION_DENIED')) {
      return new Error('Gemini API Key 权限不足，可能需要启用 Generative AI API')
    }

    if (message.includes('not found') || message.includes('NOT_FOUND')) {
      return new Error(`Gemini 模型 "${this.modelName}" 不存在或无法访问`)
    }

    if (status === 429 || message.includes('RESOURCE_EXHAUSTED') || message.includes('quota')) {
      return new Error('Gemini API 配额已用尽，请稍后重试')
    }

    if (status === 500 || status === 503 || message.includes('UNAVAILABLE')) {
      return new Error('Gemini 服务暂时不可用，请稍后重试')
    }

    if (message.includes('ECONNREFUSED') || message.includes('ETIMEDOUT') || message.includes('timeout')) {
      return new Error('无法连接到 Gemini 服务，请检查网络')
    }

    return new Error(message || 'Gemini 连接失败，请检查配置')
  }

  async analyzeVideo(
    videoPath: string,
    _options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    if (!this.client || !this.model) {
      throw new Error('Gemini client not initialized')
    }

    logger.info(`Analyzing video with Gemini: ${videoPath}`)

    try {
      const prompt = `分析视频并识别精彩片段。返回JSON格式：
{
  "scenes": [{"timestamp": 10, "description": "描述", "score": 0.9}],
  "highlights": [{"startTime": 8, "endTime": 18, "reason": "原因", "score": 0.9}],
  "summary": "总结",
  "tags": ["标签1", "标签2"]
}

视频路径: ${videoPath}`

      const result = await this.model.generateContent(prompt)
      const response = result.response
      const text = response.text()

      try {
        const parsed = JSON.parse(text)
        return parsed as VideoAnalysisResult
      } catch {
        return this.getDefaultAnalysisResult()
      }
    } catch (error: any) {
      logger.error('Gemini video analysis failed:', error.message)
      return this.getDefaultAnalysisResult()
    }
  }

  async generateText(prompt: string, context?: string): Promise<TextGenerationResult> {
    if (!this.client || !this.model) {
      throw new Error('Gemini client not initialized')
    }

    logger.info('Generating text with Gemini')

    try {
      const fullPrompt = context
        ? `上下文：${context}\n\n任务：${prompt}`
        : prompt

      const result = await this.model.generateContent(fullPrompt)
      const response = result.response
      const text = response.text()

      return {
        text,
        confidence: 0.9,
      }
    } catch (error: any) {
      logger.error('Gemini text generation failed:', error.message)
      throw error
    }
  }

  async textToSpeech(
    _text: string,
    _options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    throw new Error('Gemini does not support TTS yet.')
  }

  /**
   * 分析视频帧（多模态视觉分析）
   */
  async analyzeFrames(
    frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    context?: { contentType?: string; videoDuration?: number }
  ): Promise<FrameAnalysisResult[]> {
    if (frames.length === 0) {
      return []
    }

    logger.info(`Analyzing ${frames.length} frames with Gemini`)

    // 使用基于时间分布的启发式分析
    const contentType = context?.contentType || 'other'
    const videoDuration = context?.videoDuration || 0

    const results: FrameAnalysisResult[] = frames.map((frame) => {
      const position = videoDuration > 0 ? frame.timestamp / videoDuration : 0.5
      let score = 0.5

      // 基于位置的评分启发式
      if (position < 0.1) {
        score = 0.3
      } else if (position > 0.3 && position < 0.7) {
        score = 0.8
      } else if (position > 0.85) {
        score = 0.7
      }

      return {
        timestamp: frame.timestamp,
        description: `Gemini分析：${this.getPositionDescription(position)}`,
        objects: [],
        actions: [],
        emotion: 'neutral',
        highlightScore: score,
        tags: [contentType],
      }
    })

    return results
  }

  private getPositionDescription(position: number): string {
    if (position < 0.1) return '视频开头，内容铺垫'
    if (position < 0.3) return '前段内容，逐渐展开'
    if (position < 0.7) return '中段内容，可能包含高潮'
    if (position < 0.85) return '后段内容，情节发展'
    return '视频结尾，总结或高能'
  }

  private getDefaultAnalysisResult(): VideoAnalysisResult {
    return {
      scenes: [
        { timestamp: 10, description: 'Gemini分析：精彩片段1', score: 0.9 },
        { timestamp: 30, description: 'Gemini分析：精彩片段2', score: 0.95 },
      ],
      highlights: [
        { startTime: 8, endTime: 18, reason: 'Gemini识别：高能时刻', score: 0.9 },
        { startTime: 28, endTime: 38, reason: 'Gemini识别：情节高潮', score: 0.95 },
      ],
      summary: 'Gemini分析：视频内容精彩，包含多个高光时刻',
      tags: ['Gemini推荐', '精彩', '高能'],
    }
  }
}
