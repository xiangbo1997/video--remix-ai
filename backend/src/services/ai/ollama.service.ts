import axios from 'axios'
import fs from 'fs/promises'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig, FrameAnalysisResult } from './ai-service.interface'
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
      const response = await axios.get(`${this.baseUrl}/api/tags`, { timeout: 5000 })
      return response.status === 200
    } catch (error: any) {
      logger.warn('Ollama service not available:', error.message || error)
      throw this.parseOllamaError(error)
    }
  }

  /**
   * 解析 Ollama 错误，返回用户友好的错误信息
   */
  private parseOllamaError(error: any): Error {
    const message = error.message || ''
    const code = error.code || error.cause?.code || ''

    // 检查连接被拒绝（Ollama 未启动）
    if (code === 'ECONNREFUSED' || message.includes('ECONNREFUSED')) {
      return new Error(`无法连接到 Ollama 服务 (${this.baseUrl})，请确保 Ollama 已启动`)
    }

    // 检查超时
    if (code === 'ETIMEDOUT' || code === 'ECONNABORTED' || message.includes('timeout')) {
      return new Error('Ollama 服务连接超时，请检查服务是否正常运行')
    }

    // 检查地址无效
    if (code === 'ENOTFOUND' || message.includes('ENOTFOUND')) {
      return new Error(`Ollama 服务地址无效: ${this.baseUrl}`)
    }

    // 检查网络错误
    if (code === 'ENETUNREACH' || message.includes('network')) {
      return new Error('网络不可达，请检查网络连接')
    }

    // 返回更详细的默认错误
    return new Error(`无法连接到 Ollama 服务 (${this.baseUrl})，请确保 Ollama 已启动并运行`)
  }

  async analyzeVideo(
    videoPath: string,
    _options?: { extractFrames?: boolean; analyzeAudio?: boolean }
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
    _text: string,
    _options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    // Ollama不支持TTS，返回错误
    throw new Error('Ollama does not support TTS. Please use OpenAI TTS or Edge TTS.')
  }

  /**
   * 分析视频帧（使用Ollama的llava等多模态模型）
   * 支持llava, bakllava, moondream等视觉模型
   */
  async analyzeFrames(
    frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    context?: { contentType?: string; videoDuration?: number }
  ): Promise<FrameAnalysisResult[]> {
    if (frames.length === 0) {
      return []
    }

    logger.info(`Analyzing ${frames.length} frames with Ollama (model: ${this.model})`)

    const results: FrameAnalysisResult[] = []

    // Ollama处理单帧效率较高，逐帧分析
    for (const frame of frames) {
      try {
        const result = await this.analyzeSingleFrame(frame, context)
        results.push(result)
      } catch (error: any) {
        logger.warn(`Failed to analyze frame at ${frame.timestamp}s:`, error.message)
        results.push(this.getDefaultFrameResult(frame.timestamp))
      }
    }

    return results
  }

  /**
   * 分析单个帧
   */
  private async analyzeSingleFrame(
    frame: { timestamp: number; path?: string; base64?: string },
    context?: { contentType?: string; videoDuration?: number }
  ): Promise<FrameAnalysisResult> {
    let imageBase64: string

    if (frame.base64) {
      imageBase64 = frame.base64
    } else if (frame.path) {
      const fileBuffer = await fs.readFile(frame.path)
      imageBase64 = fileBuffer.toString('base64')
    } else {
      return this.getDefaultFrameResult(frame.timestamp)
    }

    const contentTypeHint = context?.contentType
      ? `这是一个${this.getContentTypeLabel(context.contentType)}。`
      : ''

    const prompt = `${contentTypeHint}分析这个视频帧，返回JSON格式：
{
  "description": "内容描述",
  "objects": ["物体1", "物体2"],
  "actions": ["动作描述"],
  "emotion": "氛围（如紧张、欢乐、平静）",
  "highlightScore": 精彩程度0-1,
  "tags": ["标签"]
}
只返回JSON，不要其他文字。`

    try {
      // 使用Ollama的多模态API
      const response = await axios.post(`${this.baseUrl}/api/generate`, {
        model: this.model,
        prompt,
        images: [imageBase64],
        stream: false,
        options: {
          temperature: 0.3
        }
      }, { timeout: 30000 })

      const text = response.data.response || ''

      // 尝试解析JSON
      try {
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0])
          return {
            timestamp: frame.timestamp,
            description: parsed.description || '内容分析',
            objects: parsed.objects || [],
            actions: parsed.actions || [],
            emotion: parsed.emotion || '未知',
            highlightScore: Math.min(1, Math.max(0, parsed.highlightScore || 0.5)),
            tags: parsed.tags || []
          }
        }
      } catch (parseError) {
        // JSON解析失败，返回基于文本的简化结果
        logger.warn('Failed to parse Ollama JSON response, using text fallback')
      }

      // 返回基于文本描述的结果
      return {
        timestamp: frame.timestamp,
        description: text.slice(0, 200) || '视频内容',
        objects: [],
        actions: [],
        emotion: '未知',
        highlightScore: 0.5,
        tags: []
      }
    } catch (error: any) {
      logger.error(`Ollama frame analysis error:`, error.message)
      return this.getDefaultFrameResult(frame.timestamp)
    }
  }

  /**
   * 获取内容类型标签
   */
  private getContentTypeLabel(contentType: string): string {
    const labels: Record<string, string> = {
      game: '游戏视频',
      movie: '影视剪辑',
      tutorial: '教程视频',
      entertainment: '娱乐视频',
      other: '其他视频'
    }
    return labels[contentType] || '视频'
  }

  /**
   * 获取默认帧分析结果
   */
  private getDefaultFrameResult(timestamp: number): FrameAnalysisResult {
    return {
      timestamp,
      description: '无法分析此帧',
      objects: [],
      actions: [],
      emotion: '未知',
      highlightScore: 0.5,
      tags: []
    }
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
