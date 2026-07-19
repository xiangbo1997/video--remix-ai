import { ffmpegService, SceneChange, AudioPeak } from './ffmpeg.service'
import { videoProcessorClient, FaceSample } from './video-processor-client.service'
import { AIServiceFactory } from './ai/ai-factory.service'
import { FrameAnalysisResult, AIServiceConfig } from './ai/ai-service.interface'
import {
  buildScoreCurve,
  extractHighlightSegments,
  computeAudioPeaks,
  HighlightWindow,
  SignalSample,
} from '../utils/highlight-timeline'
import { logger } from '../utils/logger'
import path from 'path'

// 人脸检测采样间隔（秒）
const FACE_SAMPLE_INTERVAL = 2

/**
 * 精彩片段信息
 */
export interface ClipSegment {
  startTime: number       // 片段开始时间（秒）
  endTime: number         // 片段结束时间（秒）
  duration: number        // 片段时长（秒）
  score: number           // 精彩程度评分 (0-1)
  reason: string          // 识别原因
  source: 'scene' | 'audio' | 'ai' | 'face' | 'custom'  // 来源
  description?: string    // 内容描述
  tags?: string[]         // 标签
}

/**
 * 分析选项
 */
export interface AnalysisOptions {
  sceneChange?: boolean           // 是否启用画面运动/场景变化检测
  audioPeak?: boolean             // 是否启用音频高潮检测
  faceDetection?: boolean         // 是否启用人脸检测（依赖 video-processor 服务，不可用时自动跳过）
  aiAnalysis?: boolean            // 是否启用AI视觉分析
  aiService?: string              // AI服务名称 (ollama/claude/openai)
  aiConfig?: AIServiceConfig      // AI服务配置
  contentType?: string            // 视频内容类型
  sceneThreshold?: number         // 场景检测阈值 (0-1)
  audioThreshold?: number         // 音频峰值阈值 (dB)，保留兼容旧接口，现采用相对阈值
  frameInterval?: number          // 帧提取间隔（秒）
  maxFrames?: number              // 最大分析帧数
  maxSegments?: number            // 最多提取的片段数
  minSegmentDuration?: number     // 单片段最短时长（秒），随剪辑风格调整节奏
  maxSegmentDuration?: number     // 单片段最长时长（秒），爆款风格用短片段快节奏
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
 * 单遍收集画面运动、音频能量、AI 视觉三路真实信号，
 * 融合成每秒评分曲线后提取精彩片段（算法见 utils/highlight-timeline.ts）
 */
export class ClipAnalyzerService {
  /**
   * 分析视频并提取精彩片段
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
      faceDetection = true,
      aiAnalysis = false,
      aiService = 'ollama',
      aiConfig,
      contentType = 'other',
      sceneThreshold = 0.3,
      frameInterval = 5,
      maxFrames = 20,
      maxSegments = 12,
      minSegmentDuration,
      maxSegmentDuration,
      customRules = []
    } = options

    // 获取视频元数据
    const metadata = await ffmpegService.getMetadata(videoPath)
    const duration = metadata.duration

    logger.info(`Video duration: ${duration}s, analyzing with options:`, {
      sceneChange,
      audioPeak,
      faceDetection,
      aiAnalysis,
      contentType
    })

    // 1. 并行收集真实信号（ffmpeg 扫描 + OpenCV 人脸检测，人脸服务不可用时自动降级为空）
    const [motionSamples, audioEnergySamples, faceSamples] = await Promise.all([
      sceneChange ? ffmpegService.analyzeMotion(videoPath) : Promise.resolve([]),
      audioPeak ? ffmpegService.analyzeAudioEnergy(videoPath) : Promise.resolve([]),
      faceDetection
        ? videoProcessorClient.detectFaces(videoPath, { interval: FACE_SAMPLE_INTERVAL })
        : Promise.resolve([]),
    ])

    // 2. 从运动信号中派生场景切换点（真实 scene_score，供边界吸附与前端展示）
    const sceneChanges = this.deriveSceneChanges(motionSamples, sceneThreshold)
    logger.info(`Found ${sceneChanges.length} scene changes, ${motionSamples.length} motion samples`)

    const audioRmsSamples: SignalSample[] = audioEnergySamples.map(s => ({
      timestamp: s.timestamp,
      value: s.rmsDb,
    }))
    const audioPeaks: AudioPeak[] = computeAudioPeaks(audioRmsSamples, 5)
    logger.info(`Found ${audioPeaks.length} audio peaks`)

    // 3. AI视觉分析（可选增强，失败不影响本地信号）
    let frameAnalysis: FrameAnalysisResult[] = []
    if (aiAnalysis) {
      frameAnalysis = await this.analyzeFramesWithAI(videoPath, {
        aiService,
        aiConfig,
        contentType,
        videoDuration: duration,
        frameInterval,
        maxFrames,
      })
    }

    // 4. 融合信号为评分曲线，提取精彩片段
    const faceSignal = this.faceSamplesToSignal(faceSamples, duration)
    if (faceSamples.length > 0) {
      logger.info(`Face detection: ${faceSamples.length} face-present samples`)
    }

    const scoreCurve = buildScoreCurve({
      duration,
      motion: motionSamples.length > 0
        ? motionSamples.map(s => ({ timestamp: s.timestamp, value: s.score }))
        : undefined,
      audioRms: audioRmsSamples.length > 0 ? audioRmsSamples : undefined,
      aiFrames: frameAnalysis.length > 0
        ? frameAnalysis.map(f => ({ timestamp: f.timestamp, value: f.highlightScore }))
        : undefined,
      faces: faceSignal,
    })

    const windows = extractHighlightSegments(scoreCurve, {
      maxSegments,
      minDuration: minSegmentDuration,
      maxDuration: maxSegmentDuration,
      snapPoints: sceneChanges.map(c => c.timestamp),
    })

    const segments = windows.map(w => this.toClipSegment(w, frameAnalysis))

    // 5. 添加自定义规则片段（用户手动标记，直接采信）
    for (const rule of customRules) {
      segments.push({
        startTime: rule.startTime,
        endTime: rule.endTime,
        duration: rule.endTime - rule.startTime,
        score: Math.min(1, Math.max(0, rule.weight)),
        reason: '用户自定义片段',
        source: 'custom',
      })
    }
    segments.sort((a, b) => b.score - a.score)

    // 6. 生成摘要和标签
    let summary: string | undefined
    let tags: string[] = []

    if (frameAnalysis.length > 0) {
      const allTags = frameAnalysis.flatMap(f => f.tags || [])
      tags = [...new Set(allTags)].slice(0, 10)

      const topFrames = [...frameAnalysis]
        .sort((a, b) => b.highlightScore - a.highlightScore)
        .slice(0, 3)
      summary = topFrames.map(f => f.description).filter(Boolean).join('；')
    }

    logger.info(`Analysis complete: ${segments.length} highlight segments found`)

    return {
      segments,
      sceneChanges,
      audioPeaks,
      frameAnalysis,
      duration,
      summary,
      tags
    }
  }

  /**
   * 把人脸检测采样转换为评分信号
   * 采样点之间会被线性插值，因此为无人脸的采样时刻补零，避免跨间隙误插值
   * 评分构成：出镜基础分 0.3 + 人数分（每张脸 0.1，上限 4）+ 画面占比分（特写更高）
   */
  private faceSamplesToSignal(
    faceSamples: FaceSample[],
    duration: number
  ): SignalSample[] | undefined {
    if (faceSamples.length === 0) return undefined

    const byTimestamp = new Map<number, FaceSample>()
    for (const sample of faceSamples) {
      byTimestamp.set(Math.round(sample.timestamp / FACE_SAMPLE_INTERVAL), sample)
    }

    const signal: SignalSample[] = []
    for (let t = 0; t < duration; t += FACE_SAMPLE_INTERVAL) {
      const sample = byTimestamp.get(Math.round(t / FACE_SAMPLE_INTERVAL))
      if (sample) {
        const value = Math.min(
          1,
          0.3 + 0.1 * Math.min(sample.face_count, 4) + 3 * Math.min(sample.face_area, 0.2)
        )
        signal.push({ timestamp: t, value })
      } else {
        signal.push({ timestamp: t, value: 0 })
      }
    }
    return signal
  }

  /**
   * 从密集运动采样中派生场景切换点（间隔小于2秒的保留评分更高者）
   */
  private deriveSceneChanges(
    motionSamples: Array<{ timestamp: number; score: number }>,
    threshold: number
  ): SceneChange[] {
    const candidates = motionSamples
      .filter(s => s.score >= threshold)
      .sort((a, b) => a.timestamp - b.timestamp)

    if (candidates.length === 0) return []

    const result: SceneChange[] = [{ timestamp: candidates[0].timestamp, score: candidates[0].score }]
    for (let i = 1; i < candidates.length; i++) {
      const last = result[result.length - 1]
      const current = candidates[i]
      if (current.timestamp - last.timestamp < 2) {
        if (current.score > last.score) {
          result[result.length - 1] = { timestamp: current.timestamp, score: current.score }
        }
      } else {
        result.push({ timestamp: current.timestamp, score: current.score })
      }
    }
    return result
  }

  /**
   * 提取关键帧并调用 AI 视觉服务分析（真实抽帧发图，非文本描述）
   */
  private async analyzeFramesWithAI(
    videoPath: string,
    options: {
      aiService: string
      aiConfig?: AIServiceConfig
      contentType: string
      videoDuration: number
      frameInterval: number
      maxFrames: number
    }
  ): Promise<FrameAnalysisResult[]> {
    try {
      logger.info(`Performing AI frame analysis with ${options.aiService}...`)
      const aiServiceInstance = AIServiceFactory.getService(options.aiService, options.aiConfig)

      const frames = await ffmpegService.extractKeyFrames(
        videoPath,
        options.frameInterval,
        options.maxFrames
      )
      if (frames.length === 0) return []

      try {
        const frameAnalysis = await aiServiceInstance.analyzeFrames(
          frames.map(f => ({ timestamp: f.timestamp, path: f.path })),
          { contentType: options.contentType, videoDuration: options.videoDuration }
        )
        logger.info(`AI analyzed ${frameAnalysis.length} frames`)
        return frameAnalysis
      } finally {
        // 无论成功失败都清理临时帧文件
        const framesDir = path.dirname(frames[0].path)
        await ffmpegService.cleanupFrames(framesDir)
      }
    } catch (error: any) {
      logger.error('AI frame analysis failed:', error.message)
      // AI分析失败不影响本地信号分析结果
      return []
    }
  }

  /**
   * 把评分窗口转换为片段，根据信号贡献生成"识别原因"
   */
  private toClipSegment(
    window: HighlightWindow,
    frameAnalysis: FrameAnalysisResult[]
  ): ClipSegment {
    const contributions: Array<{ key: 'scene' | 'audio' | 'ai' | 'face'; label: string; value: number }> = [
      { key: 'scene' as const, label: '画面高能', value: window.components.motion },
      { key: 'audio' as const, label: '音频高潮', value: window.components.audio },
      { key: 'ai' as const, label: 'AI识别精彩', value: window.components.ai },
      { key: 'face' as const, label: '人物出镜', value: window.components.faces },
    ].sort((a, b) => b.value - a.value)

    const top = contributions[0]
    const second = contributions[1]
    const reason = second.value > 0.01 && top.value - second.value < 0.15
      ? `${top.label} + ${second.label}`
      : top.label

    // 关联片段范围内的 AI 帧描述与标签
    const framesInRange = frameAnalysis.filter(
      f => f.timestamp >= window.startTime && f.timestamp <= window.endTime
    )
    const bestFrame = framesInRange.sort((a, b) => b.highlightScore - a.highlightScore)[0]

    return {
      startTime: window.startTime,
      endTime: window.endTime,
      duration: window.endTime - window.startTime,
      score: window.score,
      reason,
      source: top.key,
      description: bestFrame?.description,
      tags: framesInRange.length > 0
        ? [...new Set(framesInRange.flatMap(f => f.tags || []))].slice(0, 5)
        : undefined,
    }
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

    // 按时间顺序排序（保持叙事连贯性）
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
