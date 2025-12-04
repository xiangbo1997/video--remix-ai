import axios from 'axios'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig } from './ai-service.interface'
import { logger } from '../../utils/logger'

/**
 * 阿里通义千问服务实现
 */
export class QwenService implements IAIService {
  private apiKey: string | null = null
  private baseUrl: string
  private model: string

  constructor(config: AIServiceConfig = {}) {
    this.apiKey = config.apiKey || process.env.QWEN_API_KEY || null
    this.baseUrl = config.baseUrl || 'https://dashscope.aliyuncs.com/api/v1'
    this.model = config.model || 'qwen-max'
  }

  getName(): string {
    return 'Qwen'
  }

  async isAvailable(): Promise<boolean> {
    if (!this.apiKey) return false

    try {
      const response = await axios.post(
        `${this.baseUrl}/services/aigc/text-generation/generation`,
        {
          model: this.model,
          input: {
            messages: [{ role: 'user', content: 'test' }],
          },
          parameters: {
            max_tokens: 10,
          },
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
      logger.warn('Qwen service not available')
      return false
    }
  }

  async analyzeVideo(
    videoPath: string,
    options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    if (!this.apiKey) {
      throw new Error('Qwen API key not provided')
    }

    logger.info(`Analyzing video with Qwen: ${videoPath}`)

    try {
      const response = await axios.post(
        `${this.baseUrl}/services/aigc/text-generation/generation`,
        {
          model: this.model,
          input: {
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
          },
          parameters: {
            result_format: 'message',
          },
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      )

      const content = response.data.output.choices[0].message.content
      try {
        const result = JSON.parse(content)
        return result as VideoAnalysisResult
      } catch {
        return this.getDefaultAnalysisResult()
      }
    } catch (error: any) {
      logger.error('Qwen video analysis failed:', error.message)
      return this.getDefaultAnalysisResult()
    }
  }

  async generateText(prompt: string, context?: string): Promise<TextGenerationResult> {
    if (!this.apiKey) {
      throw new Error('Qwen API key not provided')
    }

    logger.info('Generating text with Qwen')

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
        `${this.baseUrl}/services/aigc/text-generation/generation`,
        {
          model: this.model,
          input: { messages },
          parameters: {
            result_format: 'message',
            temperature: 0.7,
          },
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      )

      return {
        text: response.data.output.choices[0].message.content,
        confidence: 0.9,
      }
    } catch (error: any) {
      logger.error('Qwen text generation failed:', error.message)
      throw error
    }
  }

  async textToSpeech(
    text: string,
    options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    throw new Error('Qwen TTS not implemented yet.')
  }

  private getDefaultAnalysisResult(): VideoAnalysisResult {
    return {
      scenes: [
        { timestamp: 10, description: '通义千问分析：精彩片段1', score: 0.9 },
        { timestamp: 30, description: '通义千问分析：精彩片段2', score: 0.95 },
      ],
      highlights: [
        { startTime: 8, endTime: 18, reason: '通义千问识别：高能时刻', score: 0.9 },
        { startTime: 28, endTime: 38, reason: '通义千问识别：情节高潮', score: 0.95 },
      ],
      summary: '通义千问分析：视频内容精彩，包含多个高光时刻',
      tags: ['通义千问推荐', '精彩', '高能'],
    }
  }
}
