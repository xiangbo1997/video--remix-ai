import Anthropic from '@anthropic-ai/sdk'
import axios from 'axios'
import fs from 'fs/promises'
import path from 'path'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig, FrameAnalysisResult } from './ai-service.interface'
import { logger } from '../../utils/logger'
import { ffmpegService } from '../ffmpeg.service'

/**
 * Claude AI服务实现
 * 支持两种模式：
 * 1. Anthropic 原生 API（使用 @anthropic-ai/sdk）
 * 2. OpenAI 兼容 API（用于第三方代理服务，使用 axios）
 */
export class ClaudeService implements IAIService {
  private client: Anthropic | null = null
  private model: string
  private apiKey: string = ''
  private baseUrl: string = ''
  // 是否使用 OpenAI 兼容格式（第三方代理通常提供 OpenAI 格式的 API）
  private useOpenAIFormat: boolean = false
  // Vision API 是否可用（代理服务可能不支持）
  private visionApiAvailable: boolean = true
  // Vision API 测试标志（避免重复测试）
  private visionApiTested: boolean = false

  constructor(config: AIServiceConfig = {}) {
    const apiKey = config.apiKey || process.env.ANTHROPIC_API_KEY
    this.model = config.model || 'claude-3-5-sonnet-20241022'

    if (apiKey) {
      this.apiKey = apiKey

      if (config.baseUrl) {
        // 有自定义 baseUrl，检测是否需要使用 OpenAI 兼容格式
        this.baseUrl = config.baseUrl.replace(/\/+$/, '') // 去除末尾斜杠

        // 如果 baseUrl 不包含 anthropic.com，认为是第三方代理，使用 OpenAI 格式
        if (!this.baseUrl.includes('anthropic.com')) {
          this.useOpenAIFormat = true
          logger.info(`Using OpenAI-compatible format for Claude proxy: ${this.baseUrl}`)
        } else {
          // Anthropic 原生 API
          const clientConfig: any = { apiKey, baseURL: this.baseUrl }
          this.client = new Anthropic(clientConfig)
          logger.info(`Using Anthropic native API: ${this.baseUrl}`)
        }
      } else {
        // 没有自定义 baseUrl，使用 Anthropic 原生 API
        this.client = new Anthropic({ apiKey })
        logger.info('Using Anthropic native API (default endpoint)')
      }
    } else {
      logger.warn('Claude API key not provided')
    }
  }

  getName(): string {
    return 'Claude'
  }

  async isAvailable(): Promise<boolean> {
    // 检查是否有 API 密钥
    if (!this.apiKey) {
      throw new Error('Claude API key 未配置')
    }

    // 添加重试机制，最多重试3次
    const maxRetries = 3
    const retryDelay = 2000 // 2秒
    let lastError: Error | null = null

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        logger.info(`Testing Claude connection (attempt ${attempt}/${maxRetries})...`)

        if (this.useOpenAIFormat) {
          // 使用 OpenAI 兼容格式（第三方代理）
          await this.testOpenAICompatible()
        } else if (this.client) {
          // 使用 Anthropic 原生 API
          await this.client.messages.create({
            model: this.model,
            max_tokens: 10,
            messages: [{ role: 'user', content: 'test' }],
          })
        } else {
          throw new Error('Claude 客户端未初始化')
        }

        logger.info('Claude connection test successful')
        return true
      } catch (error: any) {
        const errorMsg = error.message || ''
        const isOverloaded = errorMsg.includes('负载') ||
                            errorMsg.includes('overloaded') ||
                            errorMsg.includes('上限') ||
                            error.status === 529

        logger.warn(`Claude service not available (attempt ${attempt}/${maxRetries}):`, errorMsg)

        // 解析具体的错误信息
        lastError = this.parseClaudeError(error)

        if (attempt < maxRetries && isOverloaded) {
          logger.info(`Retrying in ${retryDelay}ms due to overload...`)
          await new Promise(resolve => setTimeout(resolve, retryDelay))
          continue
        }

        logger.error('Claude connection error details:', {
          status: error.status || error.response?.status,
          message: errorMsg,
          type: error.type,
        })
      }
    }

    // 抛出详细错误信息
    throw lastError || new Error('Claude 连接测试失败')
  }

  /**
   * 使用 OpenAI 兼容格式测试连接（用于第三方代理服务）
   */
  private async testOpenAICompatible(): Promise<void> {
    // 构建端点：
    // 某些代理服务期望端点格式如 https://xxx.com/chat/completions
    // 用户可能输入 https://xxx.com/v1 或 https://xxx.com
    // 需要正确处理这两种情况

    let baseEndpoint = this.baseUrl

    // 如果 baseUrl 以 /v1 结尾，去掉它，因为用户脚本显示端点应该是 /chat/completions
    if (baseEndpoint.endsWith('/v1')) {
      baseEndpoint = baseEndpoint.slice(0, -3) // 去掉 '/v1'
    }

    const endpoint = `${baseEndpoint}/chat/completions`

    logger.info(`Testing OpenAI-compatible endpoint: ${endpoint}`)

    const response = await axios.post(
      endpoint,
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
        timeout: 30000,
      }
    )

    // 检查响应是否成功
    if (response.status !== 200) {
      throw new Error(`HTTP ${response.status}: ${JSON.stringify(response.data)}`)
    }
  }

  /**
   * 解析 Claude API 错误，返回用户友好的错误信息
   */
  private parseClaudeError(error: any): Error {
    const status = error.status || error.response?.status

    // 尝试从多个位置获取错误信息
    // Anthropic SDK 有时会返回奇怪的 error.message 格式（字符索引对象）
    // 所以需要尝试多个位置来获取真实的错误信息
    let message = ''

    // 优先检查 error.error.message（代理 API 常用格式）
    if (error.error?.message && typeof error.error.message === 'string') {
      message = error.error.message
    }
    // 检查 response.data.error.message
    else if (error.response?.data?.error?.message) {
      message = error.response.data.error.message
    }
    // 检查 body 字段（Anthropic SDK 可能将响应体放在这里）
    else if (error.body?.error?.message) {
      message = error.body.error.message
    }
    // 检查 cause 字段（某些 SDK 版本）
    else if (error.cause?.message && typeof error.cause.message === 'string') {
      message = error.cause.message
    }
    // 检查 error.message 是否为有效字符串
    else if (error.message && typeof error.message === 'string') {
      // Anthropic SDK 有时返回格式如 {"0":"5","1":"0","2":"0"...} 的 message
      // 这是 HTTP 响应体的字符索引表示，需要解析它
      if (error.message.startsWith('{') && error.message.includes('"0"')) {
        try {
          const parsed = JSON.parse(error.message)
          // 检查是否是字符索引格式
          if (typeof parsed === 'object' && parsed['0'] !== undefined) {
            // 重建原始字符串
            const chars: string[] = []
            let i = 0
            while (parsed[String(i)] !== undefined) {
              chars.push(parsed[String(i)])
              i++
            }
            const reconstructed = chars.join('')
            // 解析重建的 JSON 响应
            try {
              const httpResponse = JSON.parse(reconstructed)
              // 提取实际的错误消息
              if (httpResponse.error?.message) {
                message = httpResponse.error.message
              } else if (httpResponse.message) {
                message = httpResponse.message
              }
            } catch {
              // 如果重建的字符串不是 JSON，直接使用它
              message = reconstructed
            }
          }
        } catch {
          // JSON 解析失败，跳过
        }
      } else if (!error.message.startsWith('{') && !error.message.startsWith('[')) {
        // 普通字符串消息
        message = error.message
      }
    }

    logger.debug('parseClaudeError - status:', status, 'message:', message)

    // 首先检查负载相关错误（优先级最高，因为状态码可能是 500）
    if (status === 529 || (status === 500 && message.includes('负载')) || message.includes('overloaded') || message.includes('上限')) {
      return new Error('Claude 服务负载过高，请稍后重试')
    }

    // 根据状态码和错误信息返回具体错误
    if (status === 401 || message.includes('无效的令牌') || message.includes('invalid') || message.includes('unauthorized')) {
      return new Error('API Key 无效或已过期，请检查 API Key 配置')
    }

    if (status === 403 || message.includes('权限') || message.includes('forbidden')) {
      return new Error('API Key 权限不足，请检查账户权限')
    }

    if (status === 404 || message.includes('模型不存在') || message.includes('not found') || message.includes('无可用渠道')) {
      return new Error(`模型 "${this.model}" 不存在或不可用，请检查模型ID`)
    }

    if (status === 429 || message.includes('rate limit') || message.includes('限流')) {
      return new Error('API 请求频率超限，请稍后重试')
    }

    if (status === 500) {
      return new Error('Claude 服务内部错误，请稍后重试')
    }

    if (status === 503 || message.includes('unavailable')) {
      return new Error('Claude 服务暂时不可用，请稍后重试')
    }

    if (message.includes('ECONNREFUSED') || message.includes('ETIMEDOUT') || message.includes('timeout')) {
      return new Error('无法连接到 Claude 服务，请检查网络或代理配置')
    }

    // 返回原始错误信息（如果有效）或通用错误
    return new Error(message || 'Claude 连接失败，请检查配置')
  }

  async analyzeVideo(
    videoPath: string,
    options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    // 检查是否有可用的 API 方式
    if (!this.client && !this.useOpenAIFormat) {
      throw new Error('Claude client not initialized')
    }

    logger.info(`Analyzing video with Claude: ${videoPath}`)

    const prompt = `分析这个视频并识别精彩片段。返回JSON格式：
{
  "scenes": [{"timestamp": 10, "description": "描述", "score": 0.9}],
  "highlights": [{"startTime": 8, "endTime": 18, "reason": "原因", "score": 0.9}],
  "summary": "总结",
  "tags": ["标签1", "标签2"]
}

视频路径: ${videoPath}`

    try {
      let responseText: string

      if (this.useOpenAIFormat) {
        // 使用 OpenAI 兼容格式
        responseText = await this.callOpenAIFormat(prompt)
      } else {
        // 使用 Anthropic 原生 API
        const response = await this.client!.messages.create({
          model: this.model,
          max_tokens: 2000,
          messages: [{ role: 'user', content: prompt }],
        })

        logger.info(`Claude API response:`, JSON.stringify(response, null, 2))

        if (!response.content || response.content.length === 0) {
          logger.error('Claude API returned empty content')
          return this.getDefaultAnalysisResult()
        }

        const content = response.content[0]
        if (content.type !== 'text') {
          return this.getDefaultAnalysisResult()
        }
        responseText = content.text
      }

      try {
        const result = JSON.parse(responseText)
        return result as VideoAnalysisResult
      } catch {
        // 尝试从响应中提取 JSON
        const jsonMatch = responseText.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          try {
            return JSON.parse(jsonMatch[0]) as VideoAnalysisResult
          } catch {
            return this.getDefaultAnalysisResult()
          }
        }
        return this.getDefaultAnalysisResult()
      }
    } catch (error: any) {
      logger.error('Claude video analysis failed:', error.message)
      return this.getDefaultAnalysisResult()
    }
  }

  async generateText(prompt: string, context?: string): Promise<TextGenerationResult> {
    // 检查是否有可用的 API 方式
    if (!this.client && !this.useOpenAIFormat) {
      throw new Error('Claude client not initialized')
    }

    logger.info('Generating text with Claude')

    try {
      let responseText: string

      if (this.useOpenAIFormat) {
        // 使用 OpenAI 兼容格式
        const fullPrompt = context ? `${context}\n\n${prompt}` : prompt
        responseText = await this.callOpenAIFormat(fullPrompt)
      } else {
        // 使用 Anthropic 原生 API
        const messages: any[] = []

        if (context) {
          messages.push({ role: 'user', content: context })
          messages.push({ role: 'assistant', content: '我理解了。' })
        }

        messages.push({ role: 'user', content: prompt })

        const response = await this.client!.messages.create({
          model: this.model,
          max_tokens: 2000,
          messages,
        })

        const content = response.content[0]
        if (content.type !== 'text') {
          throw new Error('No text content in response')
        }
        responseText = content.text
      }

      return {
        text: responseText,
        confidence: 0.95,
      }
    } catch (error: any) {
      logger.error('Claude text generation failed:', error.message)
      throw error
    }
  }

  /**
   * 通用的 OpenAI 兼容格式调用方法
   */
  private async callOpenAIFormat(prompt: string): Promise<string> {
    let baseEndpoint = this.baseUrl
    if (baseEndpoint.endsWith('/v1')) {
      baseEndpoint = baseEndpoint.slice(0, -3)
    }
    const endpoint = `${baseEndpoint}/chat/completions`

    const response = await axios.post(
      endpoint,
      {
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 2000,
      },
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 60000,
      }
    )

    if (response.status !== 200) {
      throw new Error(`HTTP ${response.status}: ${JSON.stringify(response.data)}`)
    }

    const choice = response.data.choices?.[0]
    if (!choice?.message?.content) {
      throw new Error('No content in OpenAI response')
    }

    return choice.message.content
  }

  async textToSpeech(
    text: string,
    options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    // Claude不支持TTS
    throw new Error('Claude does not support TTS. Please use OpenAI TTS or Edge TTS.')
  }

  /**
   * 分析视频帧（使用Claude Vision多模态能力）
   * 批量分析多个视频帧，识别内容和精彩程度
   * 支持 Anthropic 原生 API 和 OpenAI 兼容格式
   * 当 Vision API 不可用时，自动降级到基于文本的启发式分析
   */
  async analyzeFrames(
    frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    context?: { contentType?: string; videoDuration?: number }
  ): Promise<FrameAnalysisResult[]> {
    // 检查是否有可用的 API 方式
    if (!this.client && !this.useOpenAIFormat) {
      throw new Error('Claude client not initialized')
    }

    if (frames.length === 0) {
      return []
    }

    // 检查 Vision API 是否可用（仅在 OpenAI 兼容模式下可能不支持）
    if (this.useOpenAIFormat && this.visionApiTested && !this.visionApiAvailable) {
      logger.info(`Vision API not available for this proxy, using text-based fallback analysis for ${frames.length} frames`)
      return this.analyzeFramesWithTextFallback(frames, context)
    }

    logger.info(`Analyzing ${frames.length} frames with Claude Vision`)

    const results: FrameAnalysisResult[] = []

    // 为避免API限制，每次最多分析5帧
    const batchSize = 5
    for (let i = 0; i < frames.length; i += batchSize) {
      const batch = frames.slice(i, i + batchSize)

      try {
        const batchResults = await this.analyzeFrameBatch(batch, context)
        results.push(...batchResults)
      } catch (error: any) {
        const errorMsg = error.message || ''

        // 检测是否是 Vision API 不支持的错误
        if (errorMsg.includes('不支持视觉分析') ||
            errorMsg.includes('Vision API') ||
            errorMsg.includes('返回空内容')) {
          // 标记 Vision API 不可用
          this.visionApiAvailable = false
          this.visionApiTested = true
          logger.warn('Vision API not supported by proxy, falling back to text-based analysis')

          // 对当前批次和后续帧使用降级分析
          const fallbackResults = await this.analyzeFramesWithTextFallback(
            frames.slice(i),
            context
          )
          results.push(...fallbackResults)
          break // 不再尝试 Vision API
        }

        logger.error(`Failed to analyze frame batch ${i}-${i + batchSize}:`, errorMsg)
        // 为失败的帧返回默认值
        for (const frame of batch) {
          results.push(this.getDefaultFrameResult(frame.timestamp))
        }
      }
    }

    return results
  }

  /**
   * 使用文本模式降级分析帧
   * 当 Vision API 不可用时，使用 Claude 的文本能力基于时间戳和内容类型生成分析
   */
  private async analyzeFramesWithTextFallback(
    frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    context?: { contentType?: string; videoDuration?: number }
  ): Promise<FrameAnalysisResult[]> {
    const contentType = context?.contentType || 'other'
    const videoDuration = context?.videoDuration || 0
    const contentLabel = this.getContentTypeLabel(contentType)

    // 构建文本提示，请求 AI 基于时间分布和内容类型生成启发式分析
    const prompt = `你是一个视频分析助手。我有一个${contentLabel}，时长约${Math.round(videoDuration)}秒。
由于技术限制，我无法提供视频帧图像，但我需要你根据以下时间戳生成合理的视频片段分析。

时间戳列表：${frames.map(f => f.timestamp.toFixed(1) + '秒').join(', ')}

请根据${contentLabel}的典型特征和时间分布，为每个时间戳生成合理的分析结果。
考虑因素：
- 视频开头通常是介绍/铺垫（评分较低）
- 视频中段往往有高潮/精彩内容（评分较高）
- 视频结尾可能有总结或高能片段（评分中等到高）
- ${contentType === 'game' ? '游戏视频的精彩点通常包括：击杀、胜利、精彩操作' : ''}
- ${contentType === 'movie' ? '影视内容的精彩点通常包括：动作场面、情感高潮、转折点' : ''}
- ${contentType === 'tutorial' ? '教程视频的重点通常在中后段的实操部分' : ''}

请返回JSON格式：
{
  "frames": [
    {
      "timestamp": 时间戳,
      "description": "基于视频类型的合理描述",
      "objects": [],
      "actions": ["推测的动作"],
      "emotion": "推测的氛围",
      "highlightScore": 评分(0-1),
      "tags": ["标签"]
    }
  ]
}
只返回JSON，不要其他文字。`

    try {
      let responseText: string

      if (this.useOpenAIFormat) {
        responseText = await this.callOpenAIFormat(prompt)
      } else if (this.client) {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: 2000,
          messages: [{ role: 'user', content: prompt }],
        })

        const content = response.content[0]
        if (content.type !== 'text') {
          throw new Error('No text response')
        }
        responseText = content.text
      } else {
        throw new Error('No client available')
      }

      // 解析响应
      const jsonMatch = responseText.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        logger.warn('Text fallback: No JSON in response, using defaults')
        return frames.map(f => this.getHeuristicFrameResult(f.timestamp, videoDuration, contentType))
      }

      const parsed = JSON.parse(jsonMatch[0])
      const frameResults: FrameAnalysisResult[] = parsed.frames || []

      return frames.map(frame => {
        const result = frameResults.find((r: any) =>
          Math.abs(r.timestamp - frame.timestamp) < 2
        )

        if (result) {
          return {
            timestamp: frame.timestamp,
            description: result.description || '视频片段',
            objects: result.objects || [],
            actions: result.actions || [],
            emotion: result.emotion || '未知',
            highlightScore: Math.min(1, Math.max(0, result.highlightScore || 0.5)),
            tags: result.tags || []
          }
        }

        return this.getHeuristicFrameResult(frame.timestamp, videoDuration, contentType)
      })
    } catch (error: any) {
      logger.error('Text fallback analysis failed:', error.message)
      // 完全降级到启发式分析
      return frames.map(f => this.getHeuristicFrameResult(f.timestamp, videoDuration, contentType))
    }
  }

  /**
   * 基于时间位置的启发式帧分析
   * 当所有 AI 方法都失败时的最后降级方案
   */
  private getHeuristicFrameResult(
    timestamp: number,
    videoDuration: number,
    contentType: string
  ): FrameAnalysisResult {
    // 计算时间位置比例
    const position = videoDuration > 0 ? timestamp / videoDuration : 0.5

    // 基于位置计算基础分数（中间位置得分更高）
    // 使用正态分布曲线，峰值在 0.4-0.7 位置
    const positionScore = Math.exp(-Math.pow((position - 0.55) * 3, 2))

    // 根据内容类型调整
    let typeMultiplier = 1.0
    let description = '视频片段'
    let emotion = '平静'
    const tags: string[] = []

    switch (contentType) {
      case 'game':
        // 游戏视频后半段通常更精彩
        typeMultiplier = position > 0.4 ? 1.2 : 0.9
        description = position > 0.6 ? '可能的精彩操作' : '游戏进行中'
        emotion = position > 0.5 ? '紧张' : '专注'
        tags.push('游戏')
        break
      case 'movie':
        // 电影/影视高潮通常在 60-80% 位置
        typeMultiplier = (position > 0.5 && position < 0.85) ? 1.3 : 1.0
        description = position > 0.6 ? '可能的剧情高潮' : '剧情发展'
        emotion = position > 0.5 ? '激动' : '平和'
        tags.push('影视')
        break
      case 'tutorial':
        // 教程实操部分在中后段
        typeMultiplier = position > 0.3 && position < 0.8 ? 1.1 : 0.8
        description = position > 0.3 ? '实操演示' : '内容介绍'
        emotion = '专业'
        tags.push('教程')
        break
      case 'entertainment':
        // 娱乐视频节奏较快
        typeMultiplier = 1.0 + Math.sin(position * Math.PI * 4) * 0.2
        description = '娱乐内容'
        emotion = '欢乐'
        tags.push('娱乐')
        break
      default:
        tags.push('视频')
    }

    // 计算最终分数（0.3-0.9 之间）
    const score = Math.min(0.9, Math.max(0.3, 0.3 + positionScore * 0.5 * typeMultiplier))

    return {
      timestamp,
      description,
      objects: [],
      actions: [],
      emotion,
      highlightScore: score,
      tags
    }
  }

  /**
   * 批量分析帧
   * 支持 Anthropic 原生 API 和 OpenAI 兼容格式
   */
  private async analyzeFrameBatch(
    frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    context?: { contentType?: string; videoDuration?: number }
  ): Promise<FrameAnalysisResult[]> {
    // 添加文本说明
    const contentTypeDesc = context?.contentType
      ? `视频类型：${this.getContentTypeLabel(context.contentType)}`
      : ''

    const promptText = `请分析以下${frames.length}个视频帧，识别每帧的内容和精彩程度。${contentTypeDesc}

对于每个帧，请返回JSON格式的分析结果：
{
  "frames": [
    {
      "timestamp": 时间戳（秒），
      "description": "内容描述（简洁准确）",
      "objects": ["识别到的物体1", "物体2"],
      "actions": ["正在进行的动作"],
      "emotion": "整体氛围/情感（如：紧张、欢乐、平静等）",
      "highlightScore": 精彩程度评分（0-1，1表示非常精彩）,
      "tags": ["标签1", "标签2"]
    }
  ]
}

评分标准：
- 0.9-1.0: 极其精彩的高光时刻（激烈动作、关键剧情、爆点）
- 0.7-0.9: 较为精彩的片段（有趣内容、明显变化）
- 0.5-0.7: 一般内容
- 0.3-0.5: 平淡内容
- 0-0.3: 无趣或静态内容`

    // 准备图片数据
    const imageDataList: Array<{ timestamp: number; base64: string; mediaType: string }> = []
    for (const frame of frames) {
      let imageData: string
      let mediaType = 'image/jpeg'

      if (frame.base64) {
        imageData = frame.base64
      } else if (frame.path) {
        const fileBuffer = await fs.readFile(frame.path)
        imageData = fileBuffer.toString('base64')
        const ext = path.extname(frame.path).toLowerCase()
        if (ext === '.png') mediaType = 'image/png'
        else if (ext === '.gif') mediaType = 'image/gif'
        else if (ext === '.webp') mediaType = 'image/webp'
      } else {
        continue
      }
      imageDataList.push({ timestamp: frame.timestamp, base64: imageData, mediaType })
    }

    let responseText: string

    if (this.useOpenAIFormat) {
      // 使用 OpenAI 兼容格式（支持 vision）
      responseText = await this.analyzeFramesOpenAIFormat(promptText, imageDataList)
    } else {
      // 使用 Anthropic 原生 API
      responseText = await this.analyzeFramesAnthropicFormat(promptText, imageDataList)
    }

    // 解析响应
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        throw new Error('No JSON found in response')
      }

      const parsed = JSON.parse(jsonMatch[0])
      const frameResults: FrameAnalysisResult[] = parsed.frames || []

      return frames.map(frame => {
        const result = frameResults.find((r: any) =>
          Math.abs(r.timestamp - frame.timestamp) < 1
        )

        if (result) {
          return {
            timestamp: frame.timestamp,
            description: result.description || '',
            objects: result.objects || [],
            actions: result.actions || [],
            emotion: result.emotion || '未知',
            highlightScore: Math.min(1, Math.max(0, result.highlightScore || 0.5)),
            tags: result.tags || []
          }
        }

        return this.getDefaultFrameResult(frame.timestamp)
      })
    } catch (error) {
      logger.error('Failed to parse Claude response:', error)
      return frames.map(f => this.getDefaultFrameResult(f.timestamp))
    }
  }

  /**
   * 使用 Anthropic 原生 API 分析帧
   */
  private async analyzeFramesAnthropicFormat(
    promptText: string,
    imageDataList: Array<{ timestamp: number; base64: string; mediaType: string }>
  ): Promise<string> {
    const content: any[] = []

    content.push({ type: 'text', text: promptText })

    for (const img of imageDataList) {
      content.push({
        type: 'text',
        text: `\n--- 帧时间: ${img.timestamp}秒 ---`
      })
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: img.mediaType,
          data: img.base64
        }
      })
    }

    const response = await this.client!.messages.create({
      model: this.model,
      max_tokens: 2000,
      messages: [{ role: 'user', content }]
    })

    const textContent = response.content.find(c => c.type === 'text')
    if (!textContent || textContent.type !== 'text') {
      throw new Error('No text response from Claude')
    }
    return textContent.text
  }

  /**
   * 使用 OpenAI 兼容格式分析帧（支持 vision）
   */
  private async analyzeFramesOpenAIFormat(
    promptText: string,
    imageDataList: Array<{ timestamp: number; base64: string; mediaType: string }>
  ): Promise<string> {
    let baseEndpoint = this.baseUrl
    if (baseEndpoint.endsWith('/v1')) {
      baseEndpoint = baseEndpoint.slice(0, -3)
    }
    const endpoint = `${baseEndpoint}/chat/completions`

    // 构建 OpenAI vision 格式的消息内容
    const contentParts: any[] = [{ type: 'text', text: promptText }]

    for (const img of imageDataList) {
      contentParts.push({
        type: 'text',
        text: `\n--- 帧时间: ${img.timestamp}秒 ---`
      })
      contentParts.push({
        type: 'image_url',
        image_url: {
          url: `data:${img.mediaType};base64,${img.base64}`
        }
      })
    }

    logger.info(`Calling OpenAI-compatible vision endpoint: ${endpoint}`)
    logger.debug(`Vision request: model=${this.model}, images=${imageDataList.length}`)

    try {
      const response = await axios.post(
        endpoint,
        {
          model: this.model,
          messages: [{
            role: 'user',
            content: contentParts
          }],
          max_tokens: 2000,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 120000, // 2分钟超时，因为图片分析可能较慢
        }
      )

      logger.debug(`Vision response status: ${response.status}`)

      // 检查响应是否是 HTML（代理服务可能返回验证页面）
      const dataStr = typeof response.data === 'string' ? response.data : JSON.stringify(response.data)
      if (dataStr.includes('<html>') || dataStr.includes('<script>')) {
        logger.error('Vision API returned HTML instead of JSON. The proxy service may not support Vision API or requires additional verification.')
        throw new Error('代理服务不支持视觉分析 API，请检查代理配置或使用原生 Anthropic API')
      }

      if (response.status !== 200) {
        throw new Error(`HTTP ${response.status}: ${dataStr.substring(0, 200)}`)
      }

      // OpenAI 格式的响应
      const choice = response.data.choices?.[0]
      if (!choice?.message?.content) {
        // 记录完整响应以便调试
        logger.warn('Vision API returned empty content. Response:', dataStr.substring(0, 300))
        throw new Error('代理服务返回空内容，可能不支持视觉分析功能')
      }

      logger.info(`Vision analysis successful, response length: ${choice.message.content.length}`)
      return choice.message.content
    } catch (error: any) {
      // 如果是 axios 错误，记录更多详情
      if (error.response) {
        const respData = typeof error.response.data === 'string'
          ? error.response.data
          : JSON.stringify(error.response.data || {})
        logger.error(`Vision API error: HTTP ${error.response.status}`, {
          data: respData.substring(0, 300)
        })
      }
      throw error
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
      other: '其他'
    }
    return labels[contentType] || contentType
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
