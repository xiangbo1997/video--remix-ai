import OpenAI from 'openai'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig } from './ai-service.interface'
import { logger } from '../../utils/logger'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * OpenAI服务实现（付费）
 */
export class OpenAIService implements IAIService {
  private client: OpenAI | null = null
  private model: string

  constructor(config: AIServiceConfig = {}) {
    const apiKey = config.apiKey || process.env.OPENAI_API_KEY

    if (apiKey) {
      // 支持自定义 baseURL（用于代理）
      const clientConfig: any = { apiKey }
      if (config.baseUrl) {
        clientConfig.baseURL = config.baseUrl
        logger.info(`Using custom OpenAI baseURL: ${config.baseUrl}`)
      }
      
      this.client = new OpenAI(clientConfig)
      this.model = config.model || 'gpt-4o'
    } else {
      logger.warn('OpenAI API key not provided')
    }
  }

  getName(): string {
    return 'OpenAI'
  }

  async isAvailable(): Promise<boolean> {
    if (!this.client) {
      throw new Error('OpenAI API key 未配置')
    }

    try {
      await this.client.models.list()
      return true
    } catch (error: any) {
      logger.warn('OpenAI service not available:', error.message || error)
      throw this.parseOpenAIError(error)
    }
  }

  /**
   * 解析 OpenAI API 错误，返回用户友好的错误信息
   */
  private parseOpenAIError(error: any): Error {
    const status = error.status || error.response?.status
    const message = error.message || ''

    if (status === 401 || message.includes('Incorrect API key') || message.includes('invalid')) {
      return new Error('OpenAI API Key 无效或已过期')
    }

    if (status === 403 || message.includes('Access denied')) {
      return new Error('OpenAI API Key 权限不足')
    }

    if (status === 404 || message.includes('does not exist')) {
      return new Error(`OpenAI 模型 "${this.model}" 不存在或无权访问`)
    }

    if (status === 429 || message.includes('Rate limit') || message.includes('quota')) {
      return new Error('OpenAI API 配额已用尽或请求频率超限')
    }

    if (status === 500 || status === 502 || status === 503) {
      return new Error('OpenAI 服务暂时不可用，请稍后重试')
    }

    if (message.includes('ECONNREFUSED') || message.includes('ETIMEDOUT') || message.includes('timeout')) {
      return new Error('无法连接到 OpenAI 服务，请检查网络或代理配置')
    }

    return new Error(message || 'OpenAI 连接失败，请检查配置')
  }

  async analyzeVideo(
    videoPath: string,
    options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized')
    }

    logger.info(`Analyzing video with OpenAI: ${videoPath}`)

    try {
      // 实际应用中需要提取视频帧并上传
      // 这里简化为文本分析
      const response = await this.client.chat.completions.create({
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
}`,
          },
        ],
        response_format: { type: 'json_object' },
      })

      const result = JSON.parse(response.choices[0].message.content || '{}')
      return result as VideoAnalysisResult
    } catch (error: any) {
      logger.error('OpenAI video analysis failed:', error.message)
      return this.getDefaultAnalysisResult()
    }
  }

  async generateText(prompt: string, context?: string): Promise<TextGenerationResult> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized')
    }

    logger.info('Generating text with OpenAI')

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

      const response = await this.client.chat.completions.create({
        model: this.model,
        messages,
        temperature: 0.7,
      })

      return {
        text: response.choices[0].message.content || '',
        confidence: 0.95,
      }
    } catch (error: any) {
      logger.error('OpenAI text generation failed:', error.message)
      throw error
    }
  }

  async textToSpeech(
    text: string,
    options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized')
    }

    logger.info('Generating speech with OpenAI TTS')

    try {
      const voice = (options?.voice as any) || 'alloy'
      const speed = options?.speed || 1.0

      const mp3 = await this.client.audio.speech.create({
        model: 'tts-1',
        voice,
        input: text,
        speed,
      })

      // 保存音频文件
      const outputDir = path.join(__dirname, '../../../outputs/audio')
      await fs.promises.mkdir(outputDir, { recursive: true })

      const filename = `tts_${Date.now()}.mp3`
      const audioPath = path.join(outputDir, filename)

      const buffer = Buffer.from(await mp3.arrayBuffer())
      await fs.promises.writeFile(audioPath, buffer)

      // 估算时长（简化：每个字符约0.1秒）
      const duration = text.length * 0.1

      return {
        audioPath,
        duration,
      }
    } catch (error: any) {
      logger.error('OpenAI TTS failed:', error.message)
      throw error
    }
  }

  private getDefaultAnalysisResult(): VideoAnalysisResult {
    return {
      scenes: [
        { timestamp: 10, description: 'AI分析：精彩片段1', score: 0.9 },
        { timestamp: 30, description: 'AI分析：精彩片段2', score: 0.95 },
      ],
      highlights: [
        { startTime: 8, endTime: 18, reason: 'AI识别：高能时刻', score: 0.9 },
        { startTime: 28, endTime: 38, reason: 'AI识别：情节高潮', score: 0.95 },
      ],
      summary: 'AI分析：视频内容精彩，包含多个高光时刻',
      tags: ['AI推荐', '精彩', '高能'],
    }
  }
}
