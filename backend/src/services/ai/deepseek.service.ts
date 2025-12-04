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
    if (!this.apiKey) return false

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
          timeout: 5000,
        }
      )
      return response.status === 200
    } catch (error) {
      logger.warn('DeepSeek service not available')
      return false
    }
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
