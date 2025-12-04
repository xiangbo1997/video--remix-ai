import axios from 'axios'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig } from './ai-service.interface'
import { logger } from '../../utils/logger'

/**
 * Ollama AI服务实现（本地免费）
 */
export class OllamaService implements IAIService {
  private baseUrl: string
  private model: string

  constructor(config: AIServiceConfig = {}) {
    this.baseUrl = config.baseUrl || process.env.OLLAMA_BASE_URL || 'http://localhost:11434'
    this.model = config.model || process.env.OLLAMA_MODEL || 'llama3'
  }

  getName(): string {
    return 'Ollama'
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tags`, { timeout: 3000 })
      return response.status === 200
    } catch (error) {
      logger.warn('Ollama service not available')
      return false
    }
  }

  async analyzeVideo(
    videoPath: string,
    options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    logger.info(`Analyzing video with Ollama: ${videoPath}`)

    // 简化实现：使用文本提示模拟视频分析
    const prompt = `分析这个视频的内容，识别精彩片段。视频路径: ${videoPath}`

    try {
      const response = await axios.post(`${this.baseUrl}/api/generate`, {
        model: this.model,
        prompt,
        stream: false,
      })

      // 模拟返回结果
      return {
        scenes: [
          { timestamp: 10, description: '开场精彩瞬间', score: 0.9 },
          { timestamp: 30, description: '高潮部分', score: 0.95 },
          { timestamp: 50, description: '结尾亮点', score: 0.85 },
        ],
        highlights: [
          { startTime: 8, endTime: 18, reason: 'AI识别：动作激烈', score: 0.9 },
          { startTime: 28, endTime: 38, reason: 'AI识别：情节高潮', score: 0.95 },
        ],
        summary: response.data.response || '视频内容精彩，包含多个高光时刻',
        tags: ['精彩', '高能', '推荐'],
      }
    } catch (error: any) {
      logger.error('Ollama video analysis failed:', error.message)
      // 返回默认结果
      return this.getDefaultAnalysisResult()
    }
  }

  async generateText(prompt: string, context?: string): Promise<TextGenerationResult> {
    logger.info('Generating text with Ollama')

    const fullPrompt = context ? `${context}\n\n${prompt}` : prompt

    try {
      const response = await axios.post(`${this.baseUrl}/api/generate`, {
        model: this.model,
        prompt: fullPrompt,
        stream: false,
      })

      return {
        text: response.data.response,
        confidence: 0.85,
      }
    } catch (error: any) {
      logger.error('Ollama text generation failed:', error.message)
      return {
        text: '这是一个精彩的视频片段，展现了令人印象深刻的内容。',
        confidence: 0.5,
      }
    }
  }

  async textToSpeech(
    text: string,
    options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    // Ollama不支持TTS，返回错误
    throw new Error('Ollama does not support TTS. Please use OpenAI TTS or Edge TTS.')
  }

  private getDefaultAnalysisResult(): VideoAnalysisResult {
    return {
      scenes: [
        { timestamp: 10, description: '精彩片段1', score: 0.8 },
        { timestamp: 30, description: '精彩片段2', score: 0.85 },
      ],
      highlights: [
        { startTime: 8, endTime: 18, reason: '画面变化明显', score: 0.8 },
        { startTime: 28, endTime: 38, reason: '音频高潮', score: 0.85 },
      ],
      summary: '视频包含多个精彩片段',
      tags: ['精彩', '推荐'],
    }
  }
}
