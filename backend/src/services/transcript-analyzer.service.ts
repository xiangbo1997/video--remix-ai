/**
 * 转录分析服务
 * 基于语音转文字结果，使用 AI 分析内容并识别精彩片段
 */

import { logger } from '../utils/logger'
import { AIServiceFactory } from './ai/ai-factory.service'
import { AIServiceConfig, IAIService } from './ai/ai-service.interface'
import { TranscriptionResult, TranscriptSegment } from './speech-to-text.service'

/**
 * 转录分析选项
 */
export interface TranscriptAnalysisOptions {
  aiService: string                 // AI 服务名称
  aiConfig?: AIServiceConfig        // AI 配置
  contentType?: string              // 内容类型
  highlightCount?: number           // 期望的精彩片段数量
  minHighlightDuration?: number     // 最小精彩片段时长（秒）
  maxHighlightDuration?: number     // 最大精彩片段时长（秒）
}

/**
 * 基于文本的精彩片段
 */
export interface TextBasedHighlight {
  startTime: number
  endTime: number
  score: number           // 0-1
  reason: string          // 为什么这段是精彩的
  category: string        // 分类：'funny' | 'exciting' | 'informative' | 'emotional' | 'climax'
  text: string            // 对应的文字内容
  keywords: string[]      // 关键词
}

/**
 * 转录分析结果
 */
export interface TranscriptAnalysisResult {
  summary: string                     // 内容摘要
  highlights: TextBasedHighlight[]    // 精彩片段
  topics: string[]                    // 主题/话题
  sentimentFlow: Array<{              // 情感走势
    time: number
    sentiment: 'positive' | 'negative' | 'neutral'
    intensity: number
  }>
  keyMoments: Array<{                 // 关键时刻（转折点、高潮等）
    time: number
    type: 'turning_point' | 'climax' | 'opening' | 'closing'
    description: string
  }>
}

class TranscriptAnalyzerService {

  /**
   * 分析转录结果
   * @param transcription 转录结果
   * @param options 分析选项
   */
  async analyze(
    transcription: TranscriptionResult,
    options: TranscriptAnalysisOptions
  ): Promise<TranscriptAnalysisResult> {
    const {
      aiService,
      aiConfig,
      contentType = 'general',
      highlightCount = 5,
      minHighlightDuration = 5,
      maxHighlightDuration = 30,
    } = options

    logger.info(`Analyzing transcript with ${aiService}, content type: ${contentType}`)

    // 获取 AI 服务
    const service = AIServiceFactory.getService(aiService, aiConfig)
    if (!service) {
      throw new Error(`AI service ${aiService} not available`)
    }

    // 准备带时间戳的文本
    const timedText = this.formatTimedText(transcription.segments)

    // 1. 生成内容摘要和主题
    const summaryResult = await this.generateSummary(service, timedText, contentType)

    // 2. 识别精彩片段
    const highlights = await this.identifyHighlights(
      service,
      transcription,
      contentType,
      highlightCount,
      minHighlightDuration,
      maxHighlightDuration
    )

    // 3. 分析情感走势（基于片段）
    const sentimentFlow = this.analyzeSentimentFlow(transcription.segments)

    // 4. 识别关键时刻
    const keyMoments = await this.identifyKeyMoments(service, transcription, contentType)

    return {
      summary: summaryResult.summary,
      highlights,
      topics: summaryResult.topics,
      sentimentFlow,
      keyMoments,
    }
  }

  /**
   * 格式化带时间戳的文本
   */
  private formatTimedText(segments: TranscriptSegment[]): string {
    return segments.map(seg => {
      const timeStr = this.formatTime(seg.startTime)
      return `[${timeStr}] ${seg.text}`
    }).join('\n')
  }

  /**
   * 格式化时间
   */
  private formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${String(s).padStart(2, '0')}`
  }

  /**
   * 生成内容摘要
   */
  private async generateSummary(
    service: IAIService,
    timedText: string,
    contentType: string
  ): Promise<{ summary: string; topics: string[] }> {
    const contentLabels: Record<string, string> = {
      game: '游戏视频',
      movie: '影视剪辑',
      tutorial: '教程视频',
      entertainment: '娱乐视频',
      other: '视频',
    }
    const label = contentLabels[contentType] || '视频'

    const prompt = `分析以下${label}的转录文本，提供：
1. 一个50-100字的内容摘要
2. 3-5个主要话题/关键词

转录文本：
${timedText.slice(0, 4000)}${timedText.length > 4000 ? '\n...(内容过长已截断)' : ''}

请按以下 JSON 格式返回：
{
  "summary": "内容摘要",
  "topics": ["话题1", "话题2", "话题3"]
}

只返回 JSON，不要其他内容。`

    try {
      const result = await service.generateText(prompt)
      const jsonMatch = result.text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        return {
          summary: parsed.summary || '无法生成摘要',
          topics: parsed.topics || [],
        }
      }
    } catch (error: any) {
      logger.error(`Summary generation error: ${error.message}`)
    }

    return {
      summary: '视频内容分析中',
      topics: [],
    }
  }

  /**
   * 识别精彩片段
   */
  private async identifyHighlights(
    service: IAIService,
    transcription: TranscriptionResult,
    contentType: string,
    highlightCount: number,
    minDuration: number,
    maxDuration: number
  ): Promise<TextBasedHighlight[]> {
    const { segments } = transcription

    // 将片段按时间分组（每组约30秒）
    const groupedSegments = this.groupSegments(segments, 30)

    const contentPrompts: Record<string, string> = {
      game: '游戏精彩时刻，如：击杀、胜利、搞笑失误、精彩操作',
      movie: '影视高光时刻，如：经典台词、情感高潮、精彩片段',
      tutorial: '教程重点，如：核心知识点、实操演示、总结要点',
      entertainment: '娱乐亮点，如：搞笑片段、精彩反应、名场面',
    }
    const criteria = contentPrompts[contentType] || '精彩、有趣或重要的内容'

    const prompt = `分析以下视频转录文本，识别 ${highlightCount} 个最精彩的片段。

评判标准：${criteria}

片段要求：
- 每个片段时长 ${minDuration}-${maxDuration} 秒
- 按精彩程度从高到低排序
- 片段之间不要重叠

转录内容（带时间戳）：
${groupedSegments.map(g =>
  `[${this.formatTime(g.startTime)} - ${this.formatTime(g.endTime)}]\n${g.text}`
).join('\n\n').slice(0, 6000)}

请按以下 JSON 格式返回：
[
  {
    "startTime": 开始秒数,
    "endTime": 结束秒数,
    "score": 0.0-1.0的评分,
    "reason": "为什么这段精彩",
    "category": "funny/exciting/informative/emotional/climax",
    "keywords": ["关键词1", "关键词2"]
  }
]

只返回 JSON 数组，不要其他内容。`

    try {
      const result = await service.generateText(prompt)
      const jsonMatch = result.text.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        return parsed.map((h: any) => ({
          startTime: h.startTime,
          endTime: Math.min(h.endTime, h.startTime + maxDuration),
          score: Math.min(1, Math.max(0, h.score || 0.8)),
          reason: h.reason || '精彩片段',
          category: h.category || 'exciting',
          text: this.getTextInRange(segments, h.startTime, h.endTime),
          keywords: h.keywords || [],
        }))
      }
    } catch (error: any) {
      logger.error(`Highlight identification error: ${error.message}`)
    }

    // 降级：基于简单规则识别
    return this.fallbackHighlightDetection(segments, highlightCount, minDuration, maxDuration)
  }

  /**
   * 将片段按时间分组
   */
  private groupSegments(segments: TranscriptSegment[], groupDuration: number): Array<{
    startTime: number
    endTime: number
    text: string
  }> {
    if (segments.length === 0) return []

    const groups: Array<{ startTime: number; endTime: number; text: string }> = []
    let currentGroup = {
      startTime: segments[0].startTime,
      endTime: segments[0].endTime,
      texts: [segments[0].text],
    }

    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i]
      if (seg.startTime - currentGroup.startTime < groupDuration) {
        currentGroup.endTime = seg.endTime
        currentGroup.texts.push(seg.text)
      } else {
        groups.push({
          startTime: currentGroup.startTime,
          endTime: currentGroup.endTime,
          text: currentGroup.texts.join(' '),
        })
        currentGroup = {
          startTime: seg.startTime,
          endTime: seg.endTime,
          texts: [seg.text],
        }
      }
    }

    groups.push({
      startTime: currentGroup.startTime,
      endTime: currentGroup.endTime,
      text: currentGroup.texts.join(' '),
    })

    return groups
  }

  /**
   * 获取指定时间范围内的文本
   */
  private getTextInRange(segments: TranscriptSegment[], startTime: number, endTime: number): string {
    return segments
      .filter(s => s.startTime >= startTime && s.endTime <= endTime)
      .map(s => s.text)
      .join(' ')
  }

  /**
   * 降级的精彩片段检测
   */
  private fallbackHighlightDetection(
    segments: TranscriptSegment[],
    count: number,
    minDuration: number,
    maxDuration: number
  ): TextBasedHighlight[] {
    // 基于简单规则：较长的句子、包含感叹词等
    const highlights: TextBasedHighlight[] = []
    const excitingPatterns = [
      /[！!]{2,}/,        // 多个感叹号
      /哈哈|哇|太棒了|厉害|牛|666/,  // 感叹词
      /但是|然而|突然|没想到/,        // 转折词
      /最后|终于|成功了/,              // 结果词
    ]

    for (const seg of segments) {
      let score = 0.5

      // 检查是否包含兴奋模式
      for (const pattern of excitingPatterns) {
        if (pattern.test(seg.text)) {
          score += 0.15
        }
      }

      // 较长的句子可能更重要
      if (seg.text.length > 50) {
        score += 0.1
      }

      if (score >= 0.7) {
        const duration = seg.endTime - seg.startTime
        if (duration >= minDuration) {
          highlights.push({
            startTime: seg.startTime,
            endTime: Math.min(seg.endTime, seg.startTime + maxDuration),
            score,
            reason: '包含精彩内容',
            category: 'exciting',
            text: seg.text,
            keywords: [],
          })
        }
      }
    }

    // 按评分排序并返回前 N 个
    return highlights
      .sort((a, b) => b.score - a.score)
      .slice(0, count)
  }

  /**
   * 分析情感走势
   */
  private analyzeSentimentFlow(segments: TranscriptSegment[]): Array<{
    time: number
    sentiment: 'positive' | 'negative' | 'neutral'
    intensity: number
  }> {
    const positivePatterns = /好|棒|赞|喜欢|开心|高兴|成功|厉害|优秀|完美/
    const negativePatterns = /差|糟|烂|讨厌|难过|失败|可惜|遗憾|问题|错误/

    return segments.map(seg => {
      const text = seg.text
      let sentiment: 'positive' | 'negative' | 'neutral' = 'neutral'
      let intensity = 0.5

      if (positivePatterns.test(text)) {
        sentiment = 'positive'
        intensity = 0.7
      } else if (negativePatterns.test(text)) {
        sentiment = 'negative'
        intensity = 0.7
      }

      // 感叹号增加强度
      const exclamations = (text.match(/[！!]/g) || []).length
      intensity = Math.min(1, intensity + exclamations * 0.1)

      return {
        time: seg.startTime,
        sentiment,
        intensity,
      }
    })
  }

  /**
   * 识别关键时刻
   */
  private async identifyKeyMoments(
    _service: IAIService,
    transcription: TranscriptionResult,
    _contentType: string
  ): Promise<Array<{
    time: number
    type: 'turning_point' | 'climax' | 'opening' | 'closing'
    description: string
  }>> {
    const { segments, duration } = transcription

    if (segments.length === 0) return []

    // 简单实现：开头、结尾、中间高潮
    const keyMoments: Array<{
      time: number
      type: 'turning_point' | 'climax' | 'opening' | 'closing'
      description: string
    }> = []

    // 开头
    if (segments.length > 0) {
      keyMoments.push({
        time: segments[0].startTime,
        type: 'opening',
        description: '视频开始',
      })
    }

    // 结尾
    if (segments.length > 1) {
      const lastSeg = segments[segments.length - 1]
      keyMoments.push({
        time: lastSeg.startTime,
        type: 'closing',
        description: '视频结尾',
      })
    }

    // 中间高潮（简单取中点）
    if (duration > 60 && segments.length > 2) {
      const midIndex = Math.floor(segments.length / 2)
      keyMoments.push({
        time: segments[midIndex].startTime,
        type: 'climax',
        description: '内容中段',
      })
    }

    return keyMoments
  }
}

export const transcriptAnalyzerService = new TranscriptAnalyzerService()
