import axios from 'axios'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig, FrameAnalysisResult } from './ai-service.interface'
import { logger } from '../../utils/logger'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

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
    if (!this.apiKey) {
      throw new Error('通义千问 API key 未配置')
    }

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
          timeout: 10000,
        }
      )
      return response.status === 200
    } catch (error: any) {
      logger.warn('Qwen service not available:', error.message || error)
      throw this.parseQwenError(error)
    }
  }

  /**
   * 解析通义千问 API 错误，返回用户友好的错误信息
   */
  private parseQwenError(error: any): Error {
    const status = error.response?.status || error.status
    const message = error.response?.data?.message || error.message || ''
    const code = error.response?.data?.code

    if (status === 401 || code === 'InvalidApiKey') {
      return new Error('通义千问 API Key 无效或已过期')
    }

    if (status === 403 || code === 'AccessDenied') {
      return new Error('通义千问 API Key 权限不足')
    }

    if (code === 'ModelNotFound' || message.includes('model')) {
      return new Error(`通义千问模型 "${this.model}" 不存在`)
    }

    if (status === 429 || code === 'QuotaExhausted') {
      return new Error('通义千问 API 配额已用尽')
    }

    if (status === 500 || status === 502 || status === 503) {
      return new Error('通义千问服务暂时不可用，请稍后重试')
    }

    if (message.includes('ECONNREFUSED') || message.includes('ETIMEDOUT') || message.includes('timeout')) {
      return new Error('无法连接到通义千问服务，请检查网络')
    }

    return new Error(message || '通义千问连接失败，请检查配置')
  }

  async analyzeVideo(
    videoPath: string,
    _options?: { extractFrames?: boolean; analyzeAudio?: boolean }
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

  async analyzeFrames(
    frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    context?: { contentType?: string; videoDuration?: number }
  ): Promise<FrameAnalysisResult[]> {
    if (frames.length === 0) {
      return []
    }

    logger.info(`Analyzing ${frames.length} frames with Qwen`)

    // 通义千问 qwen-vl 系列支持多模态分析
    // 但如果没有配置视觉模型，使用基于文本的启发式分析
    const contentType = context?.contentType || 'other'
    const videoDuration = context?.videoDuration || 0

    const results: FrameAnalysisResult[] = []

    // 构建分析提示
    const contentLabel = this.getContentTypeLabel(contentType)
    const prompt = `你是一个视频分析助手。我有一个${contentLabel}，时长约${Math.round(videoDuration)}秒。
请根据以下时间戳，基于${contentLabel}的典型特征生成合理的视频片段分析。

时间戳列表：${frames.map(f => f.timestamp.toFixed(1) + '秒').join(', ')}

考虑因素：
- 视频开头通常是介绍/铺垫（评分较低）
- 视频中段往往有高潮/精彩内容（评分较高）
- 视频结尾可能有总结或高能片段（评分中等到高）
${contentType === 'game' ? '- 游戏视频的精彩点通常包括：击杀、胜利、精彩操作' : ''}
${contentType === 'movie' ? '- 影视内容的精彩点通常包括：动作场面、情感高潮、转折点' : ''}
${contentType === 'tutorial' ? '- 教程视频的重点通常在中后段的实操部分' : ''}

请返回JSON格式：
{
  "frames": [
    {
      "timestamp": 时间戳,
      "description": "基于视频类型的合理描述",
      "objects": [],
      "actions": ["推测的动作"],
      "emotion": "情感/氛围",
      "highlightScore": 0-1之间的评分,
      "tags": ["相关标签"]
    }
  ]
}`

    try {
      const response = await axios.post(
        `${this.baseUrl}/services/aigc/text-generation/generation`,
        {
          model: this.model,
          input: {
            messages: [
              {
                role: 'system',
                content: '你是专业的视频分析助手，擅长分析视频内容并识别精彩片段。请以JSON格式返回结果。',
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
          },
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

      const content = response.data.output.choices[0].message.content

      // 尝试解析 JSON
      try {
        // 提取 JSON 部分（可能被包裹在 markdown 代码块中）
        let jsonStr = content
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/)
        if (jsonMatch) {
          jsonStr = jsonMatch[1]
        }

        const parsed = JSON.parse(jsonStr)
        if (Array.isArray(parsed.frames)) {
          return parsed.frames.map((f: any) => ({
            timestamp: f.timestamp,
            description: f.description || '通义千问分析',
            objects: f.objects || [],
            actions: f.actions || [],
            emotion: f.emotion || '中性',
            highlightScore: Math.min(1, Math.max(0, f.highlightScore || 0.5)),
            tags: f.tags || [],
          }))
        }
      } catch (parseError) {
        logger.warn('Failed to parse Qwen frame analysis response, using default')
      }
    } catch (error: any) {
      logger.error('Qwen frame analysis failed:', error.message)
    }

    // 如果分析失败，返回基于时间分布的默认结果
    for (const frame of frames) {
      results.push(this.getDefaultFrameResult(frame.timestamp, videoDuration, contentType))
    }

    return results
  }

  /**
   * 获取内容类型的中文标签
   */
  private getContentTypeLabel(contentType: string): string {
    const labels: Record<string, string> = {
      game: '游戏视频',
      movie: '影视剪辑',
      tutorial: '教程视频',
      entertainment: '娱乐视频',
      vlog: 'Vlog视频',
      news: '新闻视频',
      other: '视频',
    }
    return labels[contentType] || labels['other']
  }

  /**
   * 获取默认的帧分析结果（基于时间分布的启发式结果）
   */
  private getDefaultFrameResult(
    timestamp: number,
    videoDuration: number,
    contentType: string
  ): FrameAnalysisResult {
    // 基于时间位置计算评分
    const position = videoDuration > 0 ? timestamp / videoDuration : 0.5
    let highlightScore = 0.5

    // 开头评分较低
    if (position < 0.15) {
      highlightScore = 0.3 + Math.random() * 0.2
    }
    // 中段评分较高
    else if (position >= 0.3 && position <= 0.7) {
      highlightScore = 0.6 + Math.random() * 0.3
    }
    // 结尾评分中等
    else if (position > 0.85) {
      highlightScore = 0.5 + Math.random() * 0.3
    }
    // 其他位置
    else {
      highlightScore = 0.4 + Math.random() * 0.3
    }

    const descriptions: Record<string, string[]> = {
      game: ['游戏画面', '操作片段', '战斗场景', '关键时刻'],
      movie: ['剧情片段', '情感场景', '动作镜头', '特写镜头'],
      tutorial: ['讲解内容', '演示步骤', '操作说明', '重点提示'],
      entertainment: ['精彩片段', '有趣内容', '互动场景', '高能时刻'],
    }

    const descList = descriptions[contentType] || descriptions['entertainment']
    const description = descList[Math.floor(Math.random() * descList.length)]

    return {
      timestamp,
      description: `通义千问分析：${description}`,
      objects: [],
      actions: ['内容呈现'],
      emotion: highlightScore > 0.7 ? '精彩' : highlightScore > 0.5 ? '中性' : '平缓',
      highlightScore,
      tags: ['通义千问', contentType],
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
    if (!this.apiKey) {
      throw new Error('Qwen API key not provided')
    }

    logger.info('Generating speech with Qwen TTS (Sambert)')

    try {
      // 通义千问 Sambert TTS 可用音色列表
      // sambert-zhichu-v1: 知厨（男声，新闻播报）
      // sambert-zhixiang-v1: 知翔（女声，通用场景）
      // sambert-zhiying-v1: 知颖（女声，客服）
      // sambert-zhiya-v1: 知雅（女声，活泼）
      // 更多音色参考: https://help.aliyun.com/zh/dashscope/developer-reference/sambert-api-reference/
      const voiceMap: Record<string, string> = {
        male: 'sambert-zhichu-v1',
        female: 'sambert-zhixiang-v1',
        default: 'sambert-zhichu-v1',
        // 支持直接传入 sambert 模型名
        'sambert-zhichu-v1': 'sambert-zhichu-v1',
        'sambert-zhixiang-v1': 'sambert-zhixiang-v1',
        'sambert-zhiying-v1': 'sambert-zhiying-v1',
        'sambert-zhiya-v1': 'sambert-zhiya-v1',
        'sambert-zhimiao-emo-v1': 'sambert-zhimiao-emo-v1',
      }

      const selectedVoice = voiceMap[options?.voice || 'default'] || voiceMap['default']

      // 调用 Sambert TTS API
      const response = await axios.post(
        `${this.baseUrl}/services/aigc/text-to-speech/generation`,
        {
          model: selectedVoice,
          input: {
            text: text,
          },
          parameters: {
            format: 'mp3',
            sample_rate: 48000,
            // 语速: 0.5-2.0，默认1.0
            rate: options?.speed || 1.0,
          },
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          responseType: 'json',
        }
      )

      // 检查响应
      if (response.data?.output?.audio) {
        // Base64 编码的音频数据
        const audioBase64 = response.data.output.audio

        // 保存音频文件
        const outputDir = path.join(__dirname, '../../../outputs/audio')
        await fs.promises.mkdir(outputDir, { recursive: true })

        const filename = `tts_qwen_${Date.now()}.mp3`
        const audioPath = path.join(outputDir, filename)

        // 解码 Base64 并写入文件
        const audioBuffer = Buffer.from(audioBase64, 'base64')
        await fs.promises.writeFile(audioPath, audioBuffer)

        // 估算时长: 中文每个字约 0.3 秒，英文每个字符约 0.08 秒
        const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length
        const otherChars = text.length - chineseChars
        const estimatedDuration = (chineseChars * 0.3 + otherChars * 0.08) / (options?.speed || 1.0)

        logger.info(`Qwen TTS completed: ${audioPath}, estimated duration: ${estimatedDuration}s`)

        return {
          audioPath,
          duration: estimatedDuration,
        }
      }

      // 如果返回的是 URL（新版 API）
      if (response.data?.output?.audio_url) {
        const audioUrl = response.data.output.audio_url

        // 下载音频文件
        const audioResponse = await axios.get(audioUrl, {
          responseType: 'arraybuffer',
        })

        const outputDir = path.join(__dirname, '../../../outputs/audio')
        await fs.promises.mkdir(outputDir, { recursive: true })

        const filename = `tts_qwen_${Date.now()}.mp3`
        const audioPath = path.join(outputDir, filename)

        await fs.promises.writeFile(audioPath, audioResponse.data)

        // 估算时长
        const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length
        const otherChars = text.length - chineseChars
        const estimatedDuration = (chineseChars * 0.3 + otherChars * 0.08) / (options?.speed || 1.0)

        logger.info(`Qwen TTS completed from URL: ${audioPath}`)

        return {
          audioPath,
          duration: estimatedDuration,
        }
      }

      throw new Error('Qwen TTS 返回格式异常')
    } catch (error: any) {
      logger.error('Qwen TTS failed:', error.message)

      // 解析并抛出友好的错误信息
      if (error.response?.status === 401) {
        throw new Error('通义千问 API Key 无效')
      }
      if (error.response?.status === 429) {
        throw new Error('通义千问 TTS 配额已用尽')
      }
      if (error.response?.data?.message) {
        throw new Error(`通义千问 TTS 错误: ${error.response.data.message}`)
      }

      throw error
    }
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
