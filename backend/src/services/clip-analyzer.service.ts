import { ffmpegService, SceneChange, AudioPeak } from './ffmpeg.service'
import { AIServiceFactory } from './ai/ai-factory.service'
import { FrameAnalysisResult, AIServiceConfig } from './ai/ai-service.interface'
import { logger } from '../utils/logger'
import path from 'path'

/**
 * 精彩片段信息
 */
export interface ClipSegment {
  startTime: number       // 片段开始时间（秒）
  endTime: number         // 片段结束时间（秒）
  duration: number        // 片段时长（秒）
  score: number           // 精彩程度评分 (0-1)
  reason: string          // 识别原因
  source: 'scene' | 'audio' | 'ai' | 'custom'  // 来源
  description?: string    // 内容描述
  tags?: string[]         // 标签
}

/**
 * 分析选项
 */
export interface AnalysisOptions {
  sceneChange?: boolean           // 是否启用场景变化检测
  audioPeak?: boolean             // 是否启用音频高潮检测
  aiAnalysis?: boolean            // 是否启用AI视觉分析
  aiService?: string              // AI服务名称 (ollama/claude/openai)
  aiConfig?: AIServiceConfig      // AI服务配置
  contentType?: string            // 视频内容类型
  sceneThreshold?: number         // 场景检测阈值 (0-1)
  audioThreshold?: number         // 音频峰值阈值 (dB)
  frameInterval?: number          // 帧提取间隔（秒）
  maxFrames?: number              // 最大分析帧数
  customRules?: Array<{           // 自定义规则
    startTime: number
    endTime: number
    weight: number
  }>
}

/**
 * 完整分析结果
 */
export interface AnalysisResult {
  segments: ClipSegment[]         // 所有识别的片段
  sceneChanges: SceneChange[]     // 场景变化点
  audioPeaks: AudioPeak[]         // 音频峰值点
  frameAnalysis: FrameAnalysisResult[]  // AI帧分析结果
  duration: number                // 视频总时长
  summary?: string                // AI生成的视频摘要
  tags?: string[]                 // 整体标签
}

/**
 * 智能片段分析服务
 * 综合使用FFmpeg和AI服务分析视频，识别精彩片段
 */
export class ClipAnalyzerService {
  /**
   * 分析视频并提取精彩片段
   * @param videoPath 视频文件路径
   * @param options 分析选项
   */
  async analyzeVideo(
    videoPath: string,
    options: AnalysisOptions = {}
  ): Promise<ClipSegment[]> {
    logger.info(`Starting video analysis: ${videoPath}`)

    const result = await this.analyzeVideoFull(videoPath, options)
    return result.segments
  }

  /**
   * 完整分析视频，返回所有分析结果
   */
  async analyzeVideoFull(
    videoPath: string,
    options: AnalysisOptions = {}
  ): Promise<AnalysisResult> {
    const {
      sceneChange = true,
      audioPeak = true,
      aiAnalysis = false,
      aiService = 'ollama',
      aiConfig,
      contentType = 'other',
      sceneThreshold = 0.3,
      audioThreshold = -20,
      frameInterval = 5,
      maxFrames = 20,
      customRules = []
    } = options

    // 获取视频元数据
    const metadata = await ffmpegService.getMetadata(videoPath)
    const duration = metadata.duration

    logger.info(`Video duration: ${duration}s, analyzing with options:`, {
      sceneChange,
      audioPeak,
      aiAnalysis,
      contentType
    })

    const segments: ClipSegment[] = []
    let sceneChanges: SceneChange[] = []
    let audioPeaks: AudioPeak[] = []
    let frameAnalysis: FrameAnalysisResult[] = []

    // 1. 场景变化检测
    if (sceneChange) {
      logger.info('Detecting scene changes...')
      sceneChanges = await ffmpegService.detectSceneChanges(videoPath, sceneThreshold)
      const sceneSegments = this.sceneChangesToSegments(sceneChanges, duration)
      segments.push(...sceneSegments)
      logger.info(`Found ${sceneChanges.length} scene changes`)
    }

    // 2. 音频峰值检测
    if (audioPeak) {
      logger.info('Detecting audio peaks...')
      audioPeaks = await ffmpegService.detectAudioPeaks(videoPath, 5, audioThreshold)
      const audioSegments = this.audioPeaksToSegments(audioPeaks)
      segments.push(...audioSegments)
      logger.info(`Found ${audioPeaks.length} audio peaks`)
    }

    // 3. AI视觉分析
    if (aiAnalysis) {
      logger.info(`Performing AI analysis with ${aiService}...`)
      try {
        const aiServiceInstance = AIServiceFactory.getService(aiService, aiConfig)

        // 提取关键帧
        const frames = await ffmpegService.extractKeyFrames(videoPath, frameInterval, maxFrames)

        if (frames.length > 0) {
          // 使用AI分析帧
          frameAnalysis = await aiServiceInstance.analyzeFrames(
            frames.map(f => ({ timestamp: f.timestamp, path: f.path })),
            { contentType, videoDuration: duration }
          )

          // 转换为片段
          const aiSegments = this.frameAnalysisToSegments(frameAnalysis, frameInterval)
          segments.push(...aiSegments)
          logger.info(`AI analyzed ${frameAnalysis.length} frames`)

          // 清理临时帧文件
          if (frames.length > 0) {
            const framesDir = path.dirname(frames[0].path)
            await ffmpegService.cleanupFrames(framesDir)
          }
        }
      } catch (error: any) {
        logger.error('AI analysis failed:', error.message)
        // AI分析失败不影响其他分析结果
      }
    }

    // 4. 添加自定义规则
    if (customRules.length > 0) {
      const customSegments = customRules.map(rule => ({
        startTime: rule.startTime,
        endTime: rule.endTime,
        duration: rule.endTime - rule.startTime,
        score: rule.weight,
        reason: '用户自定义片段',
        source: 'custom' as const
      }))
      segments.push(...customSegments)
    }

    // 5. 合并和优化片段
    const mergedSegments = this.mergeAndOptimizeSegments(segments)

    // 6. 生成摘要和标签
    let summary: string | undefined
    let tags: string[] = []

    if (frameAnalysis.length > 0) {
      // 从AI分析结果中提取标签
      const allTags = frameAnalysis.flatMap(f => f.tags || [])
      tags = [...new Set(allTags)].slice(0, 10)

      // 生成简单摘要
      const topFrames = frameAnalysis
        .sort((a, b) => b.highlightScore - a.highlightScore)
        .slice(0, 3)
      summary = topFrames.map(f => f.description).filter(Boolean).join('；')
    }

    logger.info(`Analysis complete: ${mergedSegments.length} highlight segments found`)

    return {
      segments: mergedSegments,
      sceneChanges,
      audioPeaks,
      frameAnalysis,
      duration,
      summary,
      tags
    }
  }

  /**
   * 将场景变化点转换为片段
   */
  private sceneChangesToSegments(
    changes: SceneChange[],
    totalDuration: number
  ): ClipSegment[] {
    if (changes.length === 0) return []

    const segments: ClipSegment[] = []
    const segmentDuration = 8 // 每个场景片段取8秒

    for (const change of changes) {
      // 以场景变化点为中心，前后各取一半
      const halfDuration = segmentDuration / 2
      const startTime = Math.max(0, change.timestamp - halfDuration)
      const endTime = Math.min(totalDuration, change.timestamp + halfDuration)

      segments.push({
        startTime,
        endTime,
        duration: endTime - startTime,
        score: 0.3 + change.score * 0.4, // 基础分0.3，加上变化强度分
        reason: '场景变化',
        source: 'scene'
      })
    }

    return segments
  }

  /**
   * 将音频峰值转换为片段
   */
  private audioPeaksToSegments(peaks: AudioPeak[]): ClipSegment[] {
    return peaks.map(peak => {
      // 将音量从dB转换为评分（-10dB以上为高分，-30dB以下为低分）
      const normalizedVolume = Math.min(1, Math.max(0, (peak.volume + 30) / 20))

      return {
        startTime: Math.max(0, peak.timestamp - peak.duration / 2),
        endTime: peak.timestamp + peak.duration / 2,
        duration: peak.duration,
        score: 0.4 + normalizedVolume * 0.5, // 基础分0.4，加上音量分
        reason: '音频高潮',
        source: 'audio' as const
      }
    })
  }

  /**
   * 将AI帧分析结果转换为片段
   */
  private frameAnalysisToSegments(
    analysis: FrameAnalysisResult[],
    interval: number
  ): ClipSegment[] {
    // 只提取评分较高的帧作为精彩片段
    const highlightFrames = analysis.filter(f => f.highlightScore >= 0.6)

    return highlightFrames.map(frame => ({
      startTime: Math.max(0, frame.timestamp - interval / 2),
      endTime: frame.timestamp + interval / 2,
      duration: interval,
      score: frame.highlightScore,
      reason: frame.emotion || 'AI识别精彩',
      source: 'ai' as const,
      description: frame.description,
      tags: frame.tags
    }))
  }

  /**
   * 合并重叠片段并优化评分
   */
  private mergeAndOptimizeSegments(segments: ClipSegment[]): ClipSegment[] {
    if (segments.length === 0) return []

    // 按开始时间排序
    const sorted = [...segments].sort((a, b) => a.startTime - b.startTime)
    const merged: ClipSegment[] = []

    let current = { ...sorted[0] }

    for (let i = 1; i < sorted.length; i++) {
      const next = sorted[i]

      // 如果片段重叠或间隔小于2秒，合并它们
      if (next.startTime <= current.endTime + 2) {
        // 扩展结束时间
        current.endTime = Math.max(current.endTime, next.endTime)
        current.duration = current.endTime - current.startTime

        // 提高评分（多个来源识别的片段更可能是精彩片段）
        current.score = Math.min(1, current.score + next.score * 0.3)

        // 合并原因
        if (!current.reason.includes(next.reason)) {
          current.reason = `${current.reason} + ${next.reason}`
        }

        // 合并标签
        if (next.tags) {
          current.tags = [...new Set([...(current.tags || []), ...next.tags])]
        }

        // 如果有描述，使用评分更高的
        if (next.description && next.score > current.score) {
          current.description = next.description
        }
      } else {
        merged.push(current)
        current = { ...next }
      }
    }

    merged.push(current)

    // 按评分排序
    merged.sort((a, b) => b.score - a.score)

    return merged
  }

  /**
   * 选择最佳片段组合
   * @param segments 所有片段
   * @param targetDuration 目标总时长
   * @param maxClips 最大片段数
   */
  selectBestClips(
    segments: ClipSegment[],
    targetDuration: number,
    maxClips: number = 10
  ): ClipSegment[] {
    // 按评分排序
    const sorted = [...segments].sort((a, b) => b.score - a.score)

    const selected: ClipSegment[] = []
    let totalDuration = 0

    for (const segment of sorted) {
      if (selected.length >= maxClips) break
      if (totalDuration + segment.duration > targetDuration) continue

      // 检查是否与已选片段重叠
      const overlaps = selected.some(s =>
        (segment.startTime >= s.startTime && segment.startTime < s.endTime) ||
        (segment.endTime > s.startTime && segment.endTime <= s.endTime) ||
        (segment.startTime <= s.startTime && segment.endTime >= s.endTime)
      )

      if (!overlaps) {
        selected.push(segment)
        totalDuration += segment.duration
      }
    }

    // 按时间顺序排序（便于后续剪辑）
    selected.sort((a, b) => a.startTime - b.startTime)

    logger.info(`Selected ${selected.length} clips, total duration: ${totalDuration}s`)

    return selected
  }

  /**
   * 快速分析（仅使用FFmpeg，不调用AI）
   * 适用于需要快速获取结果的场景
   */
  async quickAnalyze(
    videoPath: string,
    sceneThreshold: number = 0.3
  ): Promise<ClipSegment[]> {
    return this.analyzeVideo(videoPath, {
      sceneChange: true,
      audioPeak: true,
      aiAnalysis: false,
      sceneThreshold
    })
  }

  /**
   * 深度分析（使用AI视觉分析）
   * 适用于需要高质量识别的场景
   */
  async deepAnalyze(
    videoPath: string,
    aiService: string = 'claude',
    aiConfig?: AIServiceConfig,
    contentType?: string
  ): Promise<AnalysisResult> {
    return this.analyzeVideoFull(videoPath, {
      sceneChange: true,
      audioPeak: true,
      aiAnalysis: true,
      aiService,
      aiConfig,
      contentType,
      frameInterval: 3,  // 更密集的帧提取
      maxFrames: 30      // 更多帧分析
    })
  }
}

export const clipAnalyzerService = new ClipAnalyzerService()
