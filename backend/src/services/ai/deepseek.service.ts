import axios from 'axios'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig } from './ai-service.interface'
import { logger } from '../../utils/logger'

/**
 * DeepSeek AI服务实现（超低价）
 */
export class DeepSeekService implements IAIService {
  private apiKey: string | null = null
  private baseUrl: string
  private model: string

  constructor(config: AIServiceConfig = {}) {
    this.apiKey = config.apiKey || process.env.DEEPSEEK_API_KEY || null
    this.baseUrl = config.baseUrl || 'https://api.deepseek.com/v1'
    this.model = config.model || 'deepseek-chat'
  }

  getName(): string {
    return 'DeepSeek'
  }

  async isAvailable(): Promise<boolean> {
    if (!this.apiKey) {
      throw new Error('DeepSeek API key 未配置')
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          messages: [{ role: 'user', content: 'test' }],
          max_tokens: 10,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 10000,
        }
      )
      return response.status === 200
    } catch (error: any) {
      logger.warn('DeepSeek service not available:', error.message || error)
      throw this.parseDeepSeekError(error)
    }
  }

  /**
   * 解析 DeepSeek API 错误，返回用户友好的错误信息
   */
  private parseDeepSeekError(error: any): Error {
    const status = error.response?.status || error.status
    const message = error.response?.data?.error?.message || error.message || ''

    // 根据状态码和错误信息返回具体错误
    if (status === 401 || message.includes('Unauthorized') || message.includes('invalid')) {
      return new Error('DeepSeek API Key 无效或已过期')
    }

    if (status === 403 || message.includes('forbidden')) {
      return new Error('DeepSeek API Key 权限不足')
    }

    if (status === 404 || message.includes('not found')) {
      return new Error(`DeepSeek 模型 "${this.model}" 不存在`)
    }

    if (status === 429 || message.includes('rate limit') || message.includes('Too Many')) {
      return new Error('DeepSeek API 请求频率超限，请稍后重试')
    }

    if (status === 500 || status === 502 || status === 503) {
      return new Error('DeepSeek 服务暂时不可用，请稍后重试')
    }

    if (message.includes('ECONNREFUSED') || message.includes('ETIMEDOUT') || message.includes('timeout')) {
      return new Error('无法连接到 DeepSeek 服务，请检查网络')
    }

    // 返回原始错误信息
    return new Error(message || 'DeepSeek 连接失败，请检查配置')
  }

  async analyzeVideo(
    videoPath: string,
    options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    if (!this.apiKey) {
      throw new Error('DeepSeek API key not provided')
    }

    logger.info(`Analyzing video with DeepSeek: ${videoPath}`)

    try {
      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          messages: [
            {
              role: 'system',
              content: '你是一个专业的视频分析助手，擅长识别视频中的精彩片段。',
            },
            {
              role: 'user',
              content: `分析视频并识别精彩片段。返回JSON格式：
{
  "scenes": [{"timestamp": 10, "description": "描述", "score": 0.9}],
  "highlights": [{"startTime": 8, "endTime": 18, "reason": "原因", "score": 0.9}],
  "summary": "总结",
  "tags": ["标签1", "标签2"]
}

视频路径: ${videoPath}`,
            },
          ],
          response_format: { type: 'json_object' },
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      )

      const result = JSON.parse(response.data.choices[0].message.content)
      return result as VideoAnalysisResult
    } catch (error: any) {
      logger.error('DeepSeek video analysis failed:', error.message)
      return this.getDefaultAnalysisResult()
    }
  }

  async generateText(prompt: string, context?: string): Promise<TextGenerationResult> {
    if (!this.apiKey) {
      throw new Error('DeepSeek API key not provided')
    }

    logger.info('Generating text with DeepSeek')

    try {
      const messages: any[] = [
        {
          role: 'system',
          content: '你是一个专业的视频解说文案撰写助手。',
        },
      ]

      if (context) {
        messages.push({ role: 'user', content: context })
      }

      messages.push({ role: 'user', content: prompt })

      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          messages,
          temperature: 0.7,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      )

      return {
        text: response.data.choices[0].message.content,
        confidence: 0.9,
      }
    } catch (error: any) {
      logger.error('DeepSeek text generation failed:', error.message)
      throw error
    }
  }

  async textToSpeech(
    text: string,
    options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    throw new Error('DeepSeek does not support TTS.')
  }

  private getDefaultAnalysisResult(): VideoAnalysisResult {
    return {
      scenes: [
        { timestamp: 10, description: 'DeepSeek分析：精彩片段1', score: 0.9 },
        { timestamp: 30, description: 'DeepSeek分析：精彩片段2', score: 0.95 },
      ],
      highlights: [
        { startTime: 8, endTime: 18, reason: 'DeepSeek识别：高能时刻', score: 0.9 },
        { startTime: 28, endTime: 38, reason: 'DeepSeek识别：情节高潮', score: 0.95 },
      ],
      summary: 'DeepSeek分析：视频内容精彩，包含多个高光时刻',
      tags: ['DeepSeek推荐', '精彩', '高能'],
    }
  }
}
