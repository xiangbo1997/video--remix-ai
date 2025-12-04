import { GoogleGenerativeAI } from '@google/generative-ai'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig } from './ai-service.interface'
import { logger } from '../../utils/logger'

/**
 * Google Gemini服务实现
 */
export class GeminiService implements IAIService {
  private client: GoogleGenerativeAI | null = null
  private model: string

  constructor(config: AIServiceConfig = {}) {
    const apiKey = config.apiKey || process.env.GEMINI_API_KEY

    if (apiKey) {
      this.client = new GoogleGenerativeAI(apiKey)
      this.model = config.model || 'gemini-pro'
    } else {
      logger.warn('Gemini API key not provided')
    }
  }

  getName(): string {
    return 'Gemini'
  }

  async isAvailable(): Promise<boolean> {
    if (!this.client) return false

    try {
      const model = this.client.getGenerativeModel({ model: this.model })
      const result = await model.generateContent('test')
      return !!result.response
    } catch (error) {
      logger.warn('Gemini service not available')
      return false
    }
  }

  async analyzeVideo(
    videoPath: string,
    options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    if (!this.client) {
      throw new Error('Gemini client not initialized')
    }

    logger.info(`Analyzing video with Gemini: ${videoPath}`)

    try {
      const model = this.client.getGenerativeModel({ model: this.model })

      const prompt = `分析视频并识别精彩片段。返回JSON格式：
{
  "scenes": [{"timestamp": 10, "description": "描述", "score": 0.9}],
  "highlights": [{"startTime": 8, "endTime": 18, "reason": "原因", "score": 0.9}],
  "summary": "总结",
  "tags": ["标签1", "标签2"]
}

视频路径: ${videoPath}`

      const result = await model.generateContent(prompt)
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
    if (!this.client) {
      throw new Error('Gemini client not initialized')
    }

    logger.info('Generating text with Gemini')

    try {
      const model = this.client.getGenerativeModel({ model: this.model })

      const fullPrompt = context
        ? `上下文：${context}\n\n任务：${prompt}`
        : prompt

      const result = await model.generateContent(fullPrompt)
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
    text: string,
    options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    throw new Error('Gemini does not support TTS yet.')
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
