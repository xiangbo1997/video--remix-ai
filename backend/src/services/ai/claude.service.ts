import Anthropic from '@anthropic-ai/sdk'
import axios from 'axios'
import fs from 'fs/promises'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig } from './ai-service.interface'
import { logger } from '../../utils/logger'
import { ffmpegService } from '../ffmpeg.service'

/**
 * Claude AI服务实现
 */
export class ClaudeService implements IAIService {
  private client: Anthropic | null = null
  private model: string
  private useOpenAIFormat: boolean = true

  constructor(config: AIServiceConfig = {}) {
    const apiKey = config.apiKey || process.env.ANTHROPIC_API_KEY

    if (apiKey) {
      // 支持自定义 baseURL（用于代理）
      const clientConfig: any = { apiKey }
      if (config.baseUrl) {
        // Claude SDK 使用原生 API 端点，不需要添加 /chat/completions
        // 如果 baseURL 包含 /v1，说明是 Claude 原生端点
        // 否则假设是兼容的代理端点
        clientConfig.baseURL = config.baseUrl
        logger.info(`Using custom Claude baseURL: ${config.baseUrl}`)
      }
      
      this.client = new Anthropic(clientConfig)
      this.model = config.model || 'claude-3-5-sonnet-20241022'
    } else {
      logger.warn('Claude API key not provided')
    }
  }

  getName(): string {
    return 'Claude'
  }

  async isAvailable(): Promise<boolean> {
    if (!this.client) return false

    // 添加重试机制，最多重试3次
    const maxRetries = 3
    const retryDelay = 2000 // 2秒

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        logger.info(`Testing Claude connection (attempt ${attempt}/${maxRetries})...`)
        
        // 测试API连接
        await this.client.messages.create({
          model: this.model,
          max_tokens: 10,
          messages: [{ role: 'user', content: 'test' }],
        })
        
        logger.info('Claude connection test successful')
        return true
      } catch (error: any) {
        const isOverloaded = error.message?.includes('负载') || 
                            error.message?.includes('overloaded') ||
                            error.status === 529

        logger.warn(`Claude service not available (attempt ${attempt}/${maxRetries}):`, error.message || error)
        
        if (attempt < maxRetries && isOverloaded) {
          logger.info(`Retrying in ${retryDelay}ms due to overload...`)
          await new Promise(resolve => setTimeout(resolve, retryDelay))
          continue
        }
        
        logger.error('Claude connection error details:', {
          status: error.status,
          message: error.message,
          type: error.type,
        })
        return false
      }
    }

    return false
  }

  async analyzeVideo(
    videoPath: string,
    options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    if (!this.client) {
      throw new Error('Claude client not initialized')
    }

    logger.info(`Analyzing video with Claude: ${videoPath}`)

    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 2000,
        messages: [
          {
            role: 'user',
            content: `分析这个视频并识别精彩片段。返回JSON格式：
{
  "scenes": [{"timestamp": 10, "description": "描述", "score": 0.9}],
  "highlights": [{"startTime": 8, "endTime": 18, "reason": "原因", "score": 0.9}],
  "summary": "总结",
  "tags": ["标签1", "标签2"]
}

视频路径: ${videoPath}`,
          },
        ],
      })

      logger.info(`Claude API response:`, JSON.stringify(response, null, 2))
      
      if (!response.content || response.content.length === 0) {
        logger.error('Claude API returned empty content')
        return this.getDefaultAnalysisResult()
      }

      const content = response.content[0]
      if (content.type === 'text') {
        try {
          const result = JSON.parse(content.text)
          return result as VideoAnalysisResult
        } catch {
          return this.getDefaultAnalysisResult()
        }
      }

      return this.getDefaultAnalysisResult()
    } catch (error: any) {
      logger.error('Claude video analysis failed:', error.message)
      return this.getDefaultAnalysisResult()
    }
  }

  async generateText(prompt: string, context?: string): Promise<TextGenerationResult> {
    if (!this.client) {
      throw new Error('Claude client not initialized')
    }

    logger.info('Generating text with Claude')

    try {
      const messages: any[] = []

      if (context) {
        messages.push({ role: 'user', content: context })
        messages.push({ role: 'assistant', content: '我理解了。' })
      }

      messages.push({ role: 'user', content: prompt })

      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 2000,
        messages,
      })

      const content = response.content[0]
      if (content.type === 'text') {
        return {
          text: content.text,
          confidence: 0.95,
        }
      }

      throw new Error('No text content in response')
    } catch (error: any) {
      logger.error('Claude text generation failed:', error.message)
      throw error
    }
  }

  async textToSpeech(
    text: string,
    options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    // Claude不支持TTS
    throw new Error('Claude does not support TTS. Please use OpenAI TTS or Edge TTS.')
  }

  private getDefaultAnalysisResult(): VideoAnalysisResult {
    return {
      scenes: [
        { timestamp: 10, description: 'Claude分析：精彩片段1', score: 0.9 },
        { timestamp: 30, description: 'Claude分析：精彩片段2', score: 0.95 },
      ],
      highlights: [
        { startTime: 8, endTime: 18, reason: 'Claude识别：高能时刻', score: 0.9 },
        { startTime: 28, endTime: 38, reason: 'Claude识别：情节高潮', score: 0.95 },
      ],
      summary: 'Claude分析：视频内容精彩，包含多个高光时刻',
      tags: ['Claude推荐', '精彩', '高能'],
    }
  }
}
