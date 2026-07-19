import { Task, ITask, ISelectedClip } from '../models/Task.model'
import { Video } from '../models/Video.model'
import { AIModel } from '../models/AIModel.model'
import { Music } from '../models/Music.model'
import { logger } from '../utils/logger'
import { socketService } from './socket.service'
import { ffmpegService } from './ffmpeg.service'
import { clipAnalyzerService } from './clip-analyzer.service'
import { AIServiceFactory } from './ai/ai-factory.service'
import { AIServiceConfig, IAIService } from './ai/ai-service.interface'
import { videoEffectsService, AntiCopyrightConfig } from './video-effects.service'
import { speechToTextService } from './speech-to-text.service'
import { transcriptAnalyzerService } from './transcript-analyzer.service'
import { costCalculatorService } from './cost-calculator.service'
import { buildOutputCaptions, remapSourceTimeToOutput, SourceClip } from '../utils/highlight-timeline'
import { resolveEditingStyle, applyHookFirstOrdering } from '../utils/editing-style'

interface ProcessingStage {
  name: string
  weight: number // 权重，用于计算总进度
}

// 处理阶段（包含可选的语音分析阶段）
const PROCESSING_STAGES: ProcessingStage[] = [
  { name: 'analyzing', weight: 10 },
  { name: 'transcribing', weight: 15 },   // 语音转文字（可选）
  { name: 'extracting', weight: 15 },
  { name: 'generating', weight: 30 },
  { name: 'rendering', weight: 20 },
  { name: 'finalizing', weight: 10 },
]

class VideoProcessorService {
  private processingQueue: Map<string, boolean> = new Map()
  private cancelledTasks: Set<string> = new Set()
  private pausedTasks: Set<string> = new Set()  // 暂停的任务集合
  // 任务处理开始时间映射，用于计算预估剩余时间
  private taskStartTimes: Map<string, number> = new Map()
  // 每个任务累计的 AI 用量（token 为基于实际文本长度的估算值）
  private aiUsage: Map<string, { inputTokens: number; outputTokens: number }> = new Map()
  // 每个任务的 save 串行链：进度回调与阶段保存并发时避免 mongoose ParallelSaveError
  private taskSaveChains: Map<string, Promise<unknown>> = new Map()

  /**
   * 串行化同一任务文档的 save 操作
   * 渲染进度回调是 fire-and-forget 的，直接并发 save 会抛 ParallelSaveError
   */
  private saveTask(task: ITask): Promise<void> {
    const taskId = task._id.toString()
    const prev = this.taskSaveChains.get(taskId) || Promise.resolve()
    const next = prev.catch(() => {}).then(() => task.save())
    this.taskSaveChains.set(taskId, next)
    return next.then(() => undefined)
  }

  /**
   * 累计任务的 AI token 用量
   */
  private recordAiUsage(taskId: string, inputTokens: number, outputTokens: number): void {
    const usage = this.aiUsage.get(taskId) || { inputTokens: 0, outputTokens: 0 }
    this.aiUsage.set(taskId, {
      inputTokens: usage.inputTokens + Math.max(0, Math.round(inputTokens)),
      outputTokens: usage.outputTokens + Math.max(0, Math.round(outputTokens)),
    })
  }

  /**
   * 按实际文本长度估算并累计 token 用量（中英混合按 0.75 token/字符估算）
   */
  private recordAiUsageFromText(taskId: string, inputText: string, outputText: string): void {
    this.recordAiUsage(
      taskId,
      Math.ceil(inputText.length * 0.75),
      Math.ceil(outputText.length * 0.75)
    )
  }

  /**
   * 取消正在处理的任务
   */
  cancelTask(taskId: string): boolean {
    if (this.processingQueue.has(taskId)) {
      this.cancelledTasks.add(taskId)
      this.pausedTasks.delete(taskId)  // 取消时清除暂停状态
      logger.info(`Task marked for cancellation: ${taskId}`)
      return true
    }
    return false
  }

  /**
   * 暂停正在处理的任务
   */
  pauseTask(taskId: string): boolean {
    if (this.processingQueue.has(taskId) && !this.pausedTasks.has(taskId)) {
      this.pausedTasks.add(taskId)
      logger.info(`Task marked for pause: ${taskId}`)
      return true
    }
    return false
  }

  /**
   * 恢复暂停的任务
   */
  resumeTask(taskId: string): boolean {
    if (this.pausedTasks.has(taskId)) {
      this.pausedTasks.delete(taskId)
      logger.info(`Task resumed: ${taskId}`)
      return true
    }
    return false
  }

  /**
   * 检查任务是否被取消
   */
  private isTaskCancelled(taskId: string): boolean {
    return this.cancelledTasks.has(taskId)
  }

  /**
   * 检查任务是否被暂停，如果暂停则等待恢复
   */
  private async checkPausedAndWait(taskId: string, task: ITask): Promise<void> {
    if (this.pausedTasks.has(taskId)) {
      // 更新任务状态为暂停
      task.status = 'paused'
      task.progress = {
        ...task.progress,
        message: '任务已暂停，等待恢复...',
      }
      await this.saveTask(task)
      socketService.sendTaskStatus(task.userId.toString(), taskId, 'paused')

      logger.info(`Task ${taskId} is paused, waiting for resume...`)

      // 轮询等待恢复或取消
      while (this.pausedTasks.has(taskId) && !this.isTaskCancelled(taskId)) {
        await this.sleep(1000)  // 每秒检查一次
      }

      // 如果是被恢复而不是取消
      if (!this.isTaskCancelled(taskId)) {
        task.status = 'processing'
        task.progress = {
          ...task.progress,
          message: '任务已恢复，继续处理...',
        }
        await this.saveTask(task)
        socketService.sendTaskStatus(task.userId.toString(), taskId, 'processing')
        logger.info(`Task ${taskId} resumed processing`)
      }
    }
  }

  async processTask(task: ITask) {
    const taskId = task._id.toString()
    
    if (this.processingQueue.has(taskId)) {
      logger.warn(`Task ${taskId} is already being processed`)
      return
    }

    this.processingQueue.set(taskId, true)
    // 记录任务开始时间，用于计算预估剩余时间
    this.taskStartTimes.set(taskId, Date.now())

    try {
      logger.info(`Starting to process task ${taskId}`)

      // 更新任务状态为处理中
      task.status = 'processing'
      task.startedAt = new Date()
      task.progress = {
        current: 0,
        total: 100,
        stage: 'analyzing',
        startedAt: new Date(),
      }
      await this.saveTask(task)

      // 通知用户任务开始处理
      socketService.sendTaskStatus(task.userId.toString(), taskId, 'processing')

      // 执行各个处理阶段（每个阶段检查是否被取消或暂停）
      await this.checkPausedAndWait(taskId, task)
      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.analyzeVideo(task)

      // 语音分析阶段（如果启用）
      if (task.config.speechAnalysisEnabled) {
        await this.checkPausedAndWait(taskId, task)
        if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
        await this.transcribeAndAnalyze(task)
      }

      await this.checkPausedAndWait(taskId, task)
      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.extractClips(task)

      await this.checkPausedAndWait(taskId, task)
      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.generateContent(task)

      await this.checkPausedAndWait(taskId, task)
      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.renderVideo(task)

      await this.checkPausedAndWait(taskId, task)
      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.finalize(task)

      // 任务完成
      task.status = 'completed'
      task.progress = {
        current: 100,
        total: 100,
        stage: 'completed',
      }
      task.completedAt = new Date()

      // 统计成本：处理时长为实测值，AI 用量为按实际调用文本累计的估算值
      const processingTime = Math.floor(
        (Date.now() - (task.startedAt?.getTime() || task.createdAt.getTime())) / 1000
      )
      const usage = this.aiUsage.get(taskId) || { inputTokens: 0, outputTokens: 0 }
      const aiCost = costCalculatorService.calculateActualCost(
        task.config.aiModel || task.config.aiService,
        usage.inputTokens,
        usage.outputTokens
      )

      task.cost = {
        aiTokens: usage.inputTokens + usage.outputTokens,
        aiCost: parseFloat(aiCost.toFixed(4)),
        processingTime,
      }

      await this.saveTask(task)

      // 通知用户任务完成
      socketService.sendTaskCompleted(task.userId.toString(), taskId, {
        results: task.results,
        cost: task.cost,
      })

      logger.info(`Task ${taskId} completed successfully`)
    } catch (error: any) {
      // 检查是否是取消导致的错误
      if (this.isTaskCancelled(taskId) || error.message === '任务已被取消') {
        logger.info(`Task ${taskId} was cancelled`)
        task.status = 'cancelled'
        task.progress = {
          current: task.progress?.current || 0,
          total: 100,
          stage: 'cancelled',
          message: '任务已被用户取消',
        }
        await this.saveTask(task)
        socketService.sendTaskStatus(task.userId.toString(), taskId, 'cancelled')
      } else {
        logger.error(`Task ${taskId} failed:`, error)

        task.status = 'failed'
        task.error = {
          code: 'PROCESSING_ERROR',
          message: error.message || '视频处理失败',
          details: error.stack,
        }
        await this.saveTask(task)

        socketService.sendTaskFailed(task.userId.toString(), taskId, task.error)
      }
    } finally {
      this.processingQueue.delete(taskId)
      this.cancelledTasks.delete(taskId) // 清理取消标记
      this.pausedTasks.delete(taskId)    // 清理暂停标记
      this.taskStartTimes.delete(taskId) // 清理任务开始时间
      this.aiUsage.delete(taskId)        // 清理用量统计
      this.taskSaveChains.delete(taskId) // 清理 save 串行链
    }
  }

  private async analyzeVideo(task: ITask) {
    await this.updateProgress(task, 'analyzing', 0, 100)

    logger.info(`Analyzing video for task ${task._id}`)

    // 获取原始视频
    const video = await Video.findById(task.videoId)
    if (!video) {
      throw new Error('Source video not found')
    }

    await this.updateProgress(task, 'analyzing', 10, 100)

    // AI 视觉增强：默认在任务选择了 AI 模型时启用，可通过 aiVisionEnabled 显式关闭；
    // 本地信号（运动强度 + 音频能量）始终运行，AI 失败不影响结果
    const aiVisionEnabled = task.config.aiVisionEnabled ?? Boolean(task.config.aiModelId)
    let aiConfig: AIServiceConfig = {}

    if (aiVisionEnabled && task.config.aiModelId) {
      // 显式选择 apiKey 字段（默认被 select: false 隐藏）
      const aiModelDoc = await AIModel.findById(task.config.aiModelId).select('+apiKey')
      if (aiModelDoc) {
        aiConfig = {
          apiKey: aiModelDoc.apiKey,
          baseUrl: aiModelDoc.baseUrl,
          model: aiModelDoc.modelId,
        }
        logger.info(`AI vision enhancement: ${aiModelDoc.name} (${aiModelDoc.provider}/${aiModelDoc.modelId})`)
      }
    }

    await this.updateProgress(task, 'analyzing', 20, 100)

    // 基于真实信号的完整分析（画面运动 + 音频能量 + 可选 AI 视觉抽帧）
    // 片段节奏参数随剪辑风格：viral 用 2-6 秒短片段对标爆款快节奏
    const style = resolveEditingStyle(task.config.editingStyle)
    const analysis = await clipAnalyzerService.analyzeVideoFull(video.filePath, {
      sceneChange: true,
      audioPeak: true,
      aiAnalysis: aiVisionEnabled,
      aiService: task.config.aiService,
      aiConfig,
      contentType: task.contentType,
      maxSegments: style.maxSegments,
      minSegmentDuration: style.clipMinDuration,
      maxSegmentDuration: style.clipMaxDuration,
    })

    await this.updateProgress(task, 'analyzing', 90, 100)

    // 记录 AI 视觉分析用量（视觉调用按帧数估算：每帧约 850 输入 / 120 输出 token）
    if (analysis.frameAnalysis.length > 0) {
      this.recordAiUsage(
        task._id.toString(),
        analysis.frameAnalysis.length * 850,
        analysis.frameAnalysis.length * 120
      )
    }

    const highlights = analysis.segments.slice(0, 20).map(segment => ({
      startTime: segment.startTime,
      endTime: segment.endTime,
      score: segment.score,
      reason: segment.reason,
      tags: segment.tags || [],
      source: segment.source,
    }))

    await this.updateProgress(task, 'analyzing', 100, 100)

    // 保存分析结果
    task.results = {
      ...task.results,
      analysis: {
        duration: analysis.duration || video.duration || 0,
        highlights,
        scenes: analysis.sceneChanges,
        summary: analysis.summary
          || `检测到 ${analysis.sceneChanges.length} 个场景切换、${analysis.audioPeaks.length} 个音频高潮`,
        tags: analysis.tags || [],
        aiProvider: aiVisionEnabled ? task.config.aiService : 'local',
      },
    }
    await this.saveTask(task)

    logger.info(`Video analysis complete for task ${task._id}: ${highlights.length} total highlights`)
  }

  /**
   * 语音转文字并分析
   * 流程：提取音频 → 语音转文字 → AI分析文本 → 合并结果
   */
  private async transcribeAndAnalyze(task: ITask) {
    await this.updateProgress(task, 'transcribing', 0, 100)

    logger.info(`Starting speech analysis for task ${task._id}`)

    // 获取原始视频
    const video = await Video.findById(task.videoId)
    if (!video) {
      throw new Error('Source video not found')
    }

    const speechConfig = task.config.speechAnalysisConfig || {}
    const { provider = 'openai', language, generateSubtitles = true, highlightFromSpeech = true } = speechConfig

    try {
      // 1. 提取音频
      await this.updateProgress(task, 'transcribing', 10, 100)
      logger.info('Extracting audio from video...')

      const audioPath = await ffmpegService.extractAudio(
        video.filePath,
        `${task._id}_audio.wav`,
        'wav'
      )
      logger.info(`Audio extracted: ${audioPath}`)

      // 2. 语音转文字
      await this.updateProgress(task, 'transcribing', 30, 100)
      logger.info(`Transcribing audio using ${provider}...`)

      const transcription = await speechToTextService.transcribe(audioPath, {
        provider,
        language,
        wordTimestamps: true,
      })
      logger.info(`Transcription complete: ${transcription.segments.length} segments, language: ${transcription.language}`)

      // 保存转录结果
      task.results = {
        ...task.results,
        transcription: {
          text: transcription.text,
          language: transcription.language,
          duration: transcription.duration,
          segments: transcription.segments.map(seg => ({
            startTime: seg.startTime,
            endTime: seg.endTime,
            text: seg.text,
          })),
        },
      }

      // 3. 生成字幕文件
      if (generateSubtitles) {
        await this.updateProgress(task, 'transcribing', 50, 100)
        const srtContent = speechToTextService.toSRT(transcription)
        const srtPath = audioPath.replace('.wav', '.srt')
        const fs = await import('fs')
        await fs.promises.writeFile(srtPath, srtContent, 'utf-8')

        task.results.transcription!.srtPath = srtPath
        logger.info(`SRT subtitles generated: ${srtPath}`)
      }

      // 4. AI 分析转录文本
      if (highlightFromSpeech && transcription.segments.length > 0) {
        await this.updateProgress(task, 'transcribing', 70, 100)
        logger.info('Analyzing transcript with AI...')

        // 获取 AI 配置
        let aiConfig: AIServiceConfig = {}
        if (task.config.aiModelId) {
          const aiModelDoc = await AIModel.findById(task.config.aiModelId).select('+apiKey')
          if (aiModelDoc) {
            aiConfig = {
              apiKey: aiModelDoc.apiKey,
              baseUrl: aiModelDoc.baseUrl,
              model: aiModelDoc.modelId,
            }
          }
        }

        const analysisResult = await transcriptAnalyzerService.analyze(transcription, {
          aiService: task.config.aiService,
          aiConfig,
          contentType: task.contentType,
          highlightCount: task.config.highlightCount || 5,
          minHighlightDuration: 5,
          maxHighlightDuration: 30,
        })

        // 记录转录分析的 AI 用量（输入为转录全文，输出按摘要+片段列表估算）
        this.recordAiUsageFromText(
          task._id.toString(),
          transcription.text,
          analysisResult.summary + JSON.stringify(analysisResult.highlights)
        )

        // 保存分析结果
        task.results = {
          ...task.results,
          speechAnalysis: {
            summary: analysisResult.summary,
            topics: analysisResult.topics,
            highlights: analysisResult.highlights,
          },
        }

        logger.info(`Speech analysis complete: ${analysisResult.highlights.length} highlights from text`)

        // 5. 合并语音分析的精彩片段到主分析结果
        if (analysisResult.highlights.length > 0) {
          const existingHighlights = task.results.analysis?.highlights || []
          const speechHighlights = analysisResult.highlights.map(h => ({
            startTime: h.startTime,
            endTime: h.endTime,
            score: h.score * 0.4, // 语音分析权重 40%
            reason: h.reason,
            tags: h.keywords,
            source: 'speech',
          }))

          // 合并并去重
          const mergedHighlights = this.mergeOverlappingHighlights([
            ...existingHighlights,
            ...speechHighlights,
          ])

          task.results.analysis = {
            ...task.results.analysis,
            duration: task.results.analysis?.duration || transcription.duration,
            highlights: mergedHighlights.sort((a, b) => b.score - a.score).slice(0, 20),
          }
        }
      }

      await this.updateProgress(task, 'transcribing', 100, 100)
      await this.saveTask(task)

      // 清理临时音频文件
      try {
        const fs = await import('fs')
        await fs.promises.unlink(audioPath)
      } catch {
        // 忽略清理错误
      }

      logger.info(`Speech analysis complete for task ${task._id}`)
    } catch (error: any) {
      logger.error(`Speech analysis failed: ${error.message}`)
      // 不阻断任务流程，继续执行
      task.results = {
        ...task.results,
        speechAnalysis: undefined,
      }
      await this.saveTask(task)
    }
  }

  /**
   * 合并重叠的精彩片段
   */
  private mergeOverlappingHighlights(highlights: any[]): any[] {
    if (highlights.length === 0) return []

    // 按开始时间排序
    const sorted = [...highlights].sort((a, b) => a.startTime - b.startTime)
    const merged: any[] = []

    let current = sorted[0]

    for (let i = 1; i < sorted.length; i++) {
      const next = sorted[i]

      // 如果重叠，合并并提高评分
      if (next.startTime <= current.endTime) {
        current.endTime = Math.max(current.endTime, next.endTime)
        current.score = Math.max(current.score, next.score) + 0.1 // 重叠加分
        current.reason = `${current.reason} + ${next.reason}`
        current.tags = [...new Set([...current.tags, ...next.tags])]
      } else {
        merged.push(current)
        current = next
      }
    }

    merged.push(current)
    return merged
  }

  private async extractClips(task: ITask) {
    await this.updateProgress(task, 'extracting', 0, 100)

    logger.info(`Extracting clips for task ${task._id}`)

    // 获取原始视频
    const video = await Video.findById(task.videoId)
    if (!video) {
      throw new Error('Source video not found')
    }

    // 优先使用用户选择的片段
    let bestClips: any[] = []
    const style = resolveEditingStyle(task.config.editingStyle)
    const userSelectedClips = task.config.selectedClips || []

    // 调试日志：检查用户选择的片段
    logger.info(`🔍 [extractClips] task.config keys: ${Object.keys(task.config).join(', ')}`)
    logger.info(`🔍 [extractClips] task.config.selectedClips: ${JSON.stringify(userSelectedClips)}`)
    logger.info(`🔍 [extractClips] userSelectedClips.length: ${userSelectedClips.length}`)

    if (userSelectedClips.length > 0) {
      // 使用用户手动选择的片段
      logger.info(`Using ${userSelectedClips.length} user-selected clips`)
      bestClips = userSelectedClips.map((clip: ISelectedClip) => ({
        startTime: clip.startTime,
        endTime: clip.endTime,
        duration: clip.endTime - clip.startTime,
        score: clip.score || 1,
        reason: clip.reason || '用户选择',
        source: 'custom',
      }))
    } else {
      // 优先使用 analyzeVideo 阶段已识别的 highlights（AI分析结果）
      const analysisHighlights = task.results?.analysis?.highlights || []
      logger.info(`🔍 [extractClips] analysisHighlights from AI: ${analysisHighlights.length}`)

      if (analysisHighlights.length > 0) {
        // 使用AI分析阶段已识别的精彩片段
        logger.info(`Using ${analysisHighlights.length} highlights from AI analysis`)
        const targetDuration = task.config.maxDuration || 60

        // 将 highlights 转换为 ClipSegment 格式
        const segments = analysisHighlights.map((h: any) => ({
          startTime: h.startTime,
          endTime: h.endTime,
          duration: h.endTime - h.startTime,
          score: h.score || 0.8,
          reason: h.reason || 'AI识别',
          source: h.source || 'ai',
        }))

        // 选择最佳片段
        bestClips = clipAnalyzerService.selectBestClips(segments, targetDuration, style.maxClips)
        logger.info(`Selected ${bestClips.length} clips from AI highlights`)
      }

      // 如果AI分析没有结果，使用FFmpeg智能片段识别作为降级方案
      if (bestClips.length === 0) {
        logger.info('No AI highlights available, using FFmpeg-based clip detection')
        const segments = await clipAnalyzerService.analyzeVideo(video.filePath, {
          sceneChange: true,
          audioPeak: true,
          contentType: task.contentType,
          maxSegments: style.maxSegments,
          minSegmentDuration: style.clipMinDuration,
          maxSegmentDuration: style.clipMaxDuration,
        })

        const targetDuration = task.config.maxDuration || 60
        bestClips = clipAnalyzerService.selectBestClips(segments, targetDuration, style.maxClips)
        logger.info(`Selected ${bestClips.length} clips from FFmpeg analysis`)
      }

      // 爆款风格：最高分片段置顶做前 3 秒开场钩子，其余保持时间顺序
      if (style.hookFirst && bestClips.length > 1) {
        bestClips = applyHookFirstOrdering(bestClips)
        logger.info(`Hook-first ordering applied: opening with "${bestClips[0].reason}"`)
      }

      // 如果仍然没有片段，使用默认策略：提取视频开头、中间、结尾的片段
      if (bestClips.length === 0) {
        logger.warn('No clips detected, using fallback strategy: extracting default segments')
        const videoDuration = task.results?.analysis?.duration || video.duration || 120
        const targetDuration = task.config.maxDuration || 60
        const clipDuration = Math.min(20, targetDuration / 3) // 每个片段最多20秒

        // 提取开头、中间、结尾各一段
        bestClips = [
          {
            startTime: 0,
            endTime: clipDuration,
            duration: clipDuration,
            score: 0.7,
            reason: '视频开头',
            source: 'fallback',
          },
          {
            startTime: Math.max(0, videoDuration / 2 - clipDuration / 2),
            endTime: Math.min(videoDuration, videoDuration / 2 + clipDuration / 2),
            duration: clipDuration,
            score: 0.6,
            reason: '视频中间',
            source: 'fallback',
          },
          {
            startTime: Math.max(0, videoDuration - clipDuration),
            endTime: videoDuration,
            duration: clipDuration,
            score: 0.5,
            reason: '视频结尾',
            source: 'fallback',
          },
        ]
        logger.info(`Created ${bestClips.length} fallback clips`)
      }
    }

    await this.updateProgress(task, 'extracting', 50, 100)

    await this.updateProgress(task, 'extracting', 100, 100)

    // 保存提取结果
    task.results = {
      ...task.results,
      clips: bestClips.map((clip, index) => ({
        id: String(index + 1),
        start: clip.startTime,
        end: clip.endTime,
        score: clip.score,
        reason: clip.reason,
      })),
    }
    await this.saveTask(task)

    logger.info(`Extracted ${bestClips.length} clips`)
  }

  private async generateContent(task: ITask) {
    await this.updateProgress(task, 'generating', 0, 100)

    logger.info(`Generating content for task ${task._id}`)

    // 获取分析结果
    const analysis = task.results?.analysis
    const clips = task.results?.clips || []
    const contentTypeLabels: Record<string, string> = {
      game: '游戏',
      movie: '影视',
      tutorial: '教程',
      entertainment: '娱乐',
      other: '视频',
    }
    const contentLabel = contentTypeLabels[task.contentType] || '视频'
    const style = resolveEditingStyle(task.config.editingStyle)

    let generated: {
      title?: string
      description?: string
      tags?: string[]
      captions?: Array<{ timestamp: number; text: string }>
      voiceover?: {
        segments: Array<{ timestamp: number; audioPath: string; duration: number }>
      }
    } = {}

    try {
      // 获取AI服务配置
      let aiConfig: AIServiceConfig = {}
      if (task.config.aiModelId) {
        const aiModelDoc = await AIModel.findById(task.config.aiModelId).select('+apiKey')
        if (aiModelDoc) {
          aiConfig = {
            apiKey: aiModelDoc.apiKey,
            baseUrl: aiModelDoc.baseUrl,
            model: aiModelDoc.modelId,
          }
        }
      }

      // 创建AI服务
      const aiService = AIServiceFactory.getService(task.config.aiService, aiConfig)

      await this.updateProgress(task, 'generating', 20, 100)

      // 1. 生成标题和描述
      if (aiService && typeof aiService.generateText === 'function') {
        try {
          const summaryContext = analysis?.summary || '精彩视频内容'
          const highlightReasons = clips.slice(0, 5).map((c: any) => c.reason).join('、') || '精彩片段'

          // 爆款风格：短标题 + 悬念/数字/反差结构（标题会同时用作开场标题卡大字）
          const titlePrompt = style.key === 'viral'
            ? `请为以下${contentLabel}内容生成一个爆款短视频标题（不超过16个字），用悬念、反差或数字冲击制造点击欲，禁止用书名号和感叹号堆砌：
内容摘要：${summaryContext}
精彩亮点：${highlightReasons}
只返回标题文本，不要其他内容。`
            : `请为以下${contentLabel}内容生成一个吸引人的标题（不超过30字）：
内容摘要：${summaryContext}
精彩亮点：${highlightReasons}
只返回标题文本，不要其他内容。`

          const titleResult = await aiService.generateText(titlePrompt)
          this.recordAiUsageFromText(task._id.toString(), titlePrompt, titleResult.text)
          generated.title = titleResult.text.trim().replace(/^["'「『]|["'」』]$/g, '')

          await this.updateProgress(task, 'generating', 40, 100)

          // 生成描述
          const descPrompt = `请为这个${contentLabel}写一段简短的描述（50-100字），用于社交媒体发布：
标题：${generated.title}
内容摘要：${summaryContext}
精彩亮点：${highlightReasons}
只返回描述文本，不要其他内容。`

          const descResult = await aiService.generateText(descPrompt)
          this.recordAiUsageFromText(task._id.toString(), descPrompt, descResult.text)
          generated.description = descResult.text.trim()

          await this.updateProgress(task, 'generating', 50, 100)
        } catch (error: any) {
          logger.warn(`AI text generation failed: ${error.message}`)
        }
      }

      // 2. 生成字幕/解说词（风格约束随剪辑风格：爆款风格用短句钩子文案）
      if (clips.length > 0) {
        try {
          const captionPrompt = `请为以下视频片段逐条生成解说词，每个片段一句话。要求：${style.captionToneInstruction}。
${clips.map((c: any, i: number) => `片段${i + 1}（${c.start}秒-${c.end}秒）：${c.reason}`).join('\n')}

请按以下JSON格式返回，timestamp 必须使用对应片段的开始秒数：
[{"timestamp": 时间戳, "text": "解说词"}]
只返回JSON数组，不要其他内容。`

          if (aiService && typeof aiService.generateText === 'function') {
            const captionResult = await aiService.generateText(captionPrompt)
            this.recordAiUsageFromText(task._id.toString(), captionPrompt, captionResult.text)
            const captionText = captionResult.text.trim()

            // 尝试解析JSON
            try {
              const jsonMatch = captionText.match(/\[[\s\S]*\]/)
              if (jsonMatch) {
                generated.captions = JSON.parse(jsonMatch[0])
              }
            } catch {
              // 解析失败，使用默认字幕
              generated.captions = clips.map((c: any) => ({
                timestamp: c.start,
                text: c.reason || '精彩时刻',
              }))
            }
          }

          await this.updateProgress(task, 'generating', 70, 100)
        } catch (error: any) {
          logger.warn(`Caption generation failed: ${error.message}`)
        }
      }

      // 3. 生成语音配音（如果启用）：逐条解说词独立合成，
      // 保留与源时间戳的绑定关系，渲染时重映射到成片时间轴对齐混入
      if (task.config.subtitleEnabled && generated.captions && generated.captions.length > 0) {
        try {
          // 优先使用 Edge TTS（免费），然后 OpenAI TTS
          let ttsService: IAIService | null = null

          try {
            const edgeTTS = AIServiceFactory.getService('edge-tts')
            if (await edgeTTS.isAvailable()) {
              ttsService = edgeTTS
              logger.info('Using Edge TTS for voice generation')
            }
          } catch {
            // Edge TTS 不可用
          }

          if (!ttsService && task.config.aiService === 'openai') {
            ttsService = aiService
            logger.info('Using OpenAI TTS for voice generation')
          }

          if (ttsService && typeof ttsService.textToSpeech === 'function') {
            // 音色优先随剪辑风格（如治愈系用温暖女声），未指定时按内容类型选择
            const voice = style.ttsVoice
              || (task.contentType === 'game' ? 'zh-CN-YunxiNeural' : 'zh-CN-XiaoxiaoNeural')
            const segments: Array<{ timestamp: number; audioPath: string; duration: number }> = []

            for (const caption of generated.captions) {
              try {
                // 语速略快（+10%）：解说更利落，也降低相邻片段解说叠读的概率
                const ttsResult = await ttsService.textToSpeech(caption.text, {
                  voice,
                  speed: 1.1,
                })
                segments.push({
                  timestamp: caption.timestamp,
                  audioPath: ttsResult.audioPath,
                  duration: ttsResult.duration,
                })
              } catch (error: any) {
                // 单条失败跳过，不影响其余配音
                logger.warn(`TTS failed for caption at ${caption.timestamp}s: ${error.message}`)
              }
            }

            if (segments.length > 0) {
              generated.voiceover = { segments }
              logger.info(`Voice generated: ${segments.length}/${generated.captions.length} segments`)
            }
          }

          await this.updateProgress(task, 'generating', 90, 100)
        } catch (error: any) {
          logger.warn(`TTS generation failed: ${error.message}`)
        }
      }

      // 4. 生成标签
      generated.tags = [
        contentLabel,
        ...(analysis?.tags || []).slice(0, 5),
        '精彩',
        'AI剪辑',
      ].filter((v, i, a) => a.indexOf(v) === i).slice(0, 10) // 去重并限制数量

    } catch (error: any) {
      logger.error(`Content generation error: ${error.message}`)
    }

    // 使用默认值填充缺失字段
    if (!generated.title) {
      generated.title = `精彩${contentLabel}集锦 - AI自动生成`
    }
    if (!generated.description) {
      generated.description = `这是一段精彩的${contentLabel}，包含了${clips.length}个高光时刻，由AI智能剪辑生成。`
    }
    if (!generated.tags) {
      generated.tags = [contentLabel, '精彩', '集锦', 'AI剪辑']
    }
    if (!generated.captions || generated.captions.length === 0) {
      generated.captions = clips.slice(0, 5).map((c: any) => ({
        timestamp: c.start,
        text: c.reason || '精彩时刻',
      }))
    }

    await this.updateProgress(task, 'generating', 100, 100)

    // 保存生成结果
    task.results = {
      ...task.results,
      generated,
    }
    await this.saveTask(task)

    logger.info(`Content generated for task ${task._id}: title="${generated.title}"`)
  }

  private async renderVideo(task: ITask) {
    await this.updateProgress(task, 'rendering', 0, 100)

    logger.info(`Rendering video for task ${task._id}`)

    // 获取原始视频
    const video = await Video.findById(task.videoId)
    if (!video) {
      throw new Error('Source video not found')
    }

    const outputRatios = task.config.outputRatios || ['9:16']
    const renderResults = []

    // 从数据库重新加载任务以确保获取最新的 results
    const refreshedTask = await Task.findById(task._id)
    const clips = refreshedTask?.results?.clips || task.results?.clips || []
    const generated = refreshedTask?.results?.generated || task.results?.generated

    // 剪辑风格（转场时长/字幕样式随风格变化）
    const editingStyle = resolveEditingStyle(task.config.editingStyle)

    // 获取防侵权配置（同一任务的所有比例使用同一组变换参数）
    const antiCopyrightConfig = this.getAntiCopyrightConfig(task)
    if (antiCopyrightConfig.enabled) {
      logger.info(`Anti-copyright protection enabled with strength: ${task.config.antiCopyrightStrength || 'medium'}`)
    }

    // 预加载背景音乐（所有比例共用）
    const musicPath = await this.resolveMusicPath(task)

    // 源视频是否有音轨（无音轨的录屏/GIF 需走纯视频链路）
    const hasSourceAudio = await ffmpegService.hasAudioStream(video.filePath)
    if (!hasSourceAudio) {
      logger.info('Source video has no audio stream, using video-only pipeline')
    }

    // 处理每个输出比例
    for (let i = 0; i < outputRatios.length; i++) {
      const ratio = outputRatios[i]
      const ratioSafe = ratio.replace(':', '-')
      const outputFilename = `${task._id}_${ratioSafe}.mp4`
      const thumbnailFilename = `${task._id}_${ratioSafe}_thumb.jpg`
      const tempFiles: string[] = []

      const reportProgress = async (stagePercent: number) => {
        const overall = Math.floor(((i + stagePercent / 100) / outputRatios.length) * 100)
        await this.updateProgress(task, 'rendering', overall, 100)
      }

      try {
        const { width, height } = ffmpegService.getRatioDimensions(ratio)
        let workingPath: string
        let transitionOverlap = 0
        // 每个片段提取后的实测时长（供字幕时间轴重映射，消除标称时长偏差）
        let clipDurations: number[] = []

        if (clips.length > 0) {
          // 1. 提取并归一化每个片段（统一分辨率/帧率，为转场合并做准备）
          logger.info(`Extracting ${clips.length} highlight clips for ${ratio}`)
          const clipPaths: string[] = []
          for (let j = 0; j < clips.length; j++) {
            const clip = clips[j]
            const clipPath = await ffmpegService.extractClip(
              video.filePath,
              `${task._id}_${ratioSafe}_clip_${j}.mp4`,
              clip.start,
              clip.end - clip.start,
              { width, height, fps: 30, includeAudio: hasSourceAudio }
            )
            clipPaths.push(clipPath)
            clipDurations.push(await ffmpegService.getMediaDuration(clipPath))
            await reportProgress(Math.floor(((j + 1) / clips.length) * 30))
          }
          tempFiles.push(...clipPaths)

          // 2. 合并片段（按配置应用转场，失败时降级为直接拼接）
          // 用户未指定转场时用风格默认值（beat=闪白 / cinematic=溶解 / viral=随机快切）
          const transitionStyle = task.config.transitionStyle || editingStyle.defaultTransition
          const mergedFilename = `${task._id}_${ratioSafe}_merged.mp4`

          if (clipPaths.length > 1 && transitionStyle !== 'none') {
            try {
              const merged = await ffmpegService.mergeClipsWithTransitions(
                clipPaths,
                mergedFilename,
                {
                  transition: transitionStyle,
                  transitionDuration: editingStyle.transitionDuration,
                  maxDuration: task.config.maxDuration,
                  hasAudio: hasSourceAudio,
                }
              )
              workingPath = merged.outputPath
              transitionOverlap = merged.transitionDuration
              clipDurations = merged.clipDurations
              logger.info(`Merged with ${transitionStyle} transitions (overlap=${transitionOverlap}s)`)
            } catch (error: any) {
              logger.warn(`Transition merge failed, falling back to concat: ${error.message}`)
              workingPath = await ffmpegService.mergeClips(clipPaths, mergedFilename)
            }
          } else {
            workingPath = await ffmpegService.mergeClips(clipPaths, mergedFilename)
          }
          tempFiles.push(workingPath)

          // 直接拼接不支持时长上限，超出时精确裁剪
          if (task.config.maxDuration) {
            const mergedDuration = await ffmpegService.getMediaDuration(workingPath)
            if (mergedDuration > task.config.maxDuration + 0.25) {
              logger.info(`Merged duration ${mergedDuration.toFixed(1)}s exceeds max ${task.config.maxDuration}s, trimming`)
              workingPath = await ffmpegService.trimVideo(
                workingPath,
                `${task._id}_${ratioSafe}_trimmed.mp4`,
                task.config.maxDuration
              )
              tempFiles.push(workingPath)
            }
          }
        } else {
          // 没有精彩片段，直接处理整个视频
          logger.info('No highlight clips found, processing entire video')
          workingPath = await ffmpegService.processVideo(
            video.filePath,
            `${task._id}_${ratioSafe}_base.mp4`,
            { ratio, maxDuration: task.config.maxDuration },
            (progress) => { void reportProgress(Math.floor(progress * 0.4)) }
          )
          tempFiles.push(workingPath)
        }

        await reportProgress(45)

        // 3. 防侵权变换（画面/色彩/变速等，变速会压缩输出时间轴）
        const speedFactor = antiCopyrightConfig.enabled
          ? (antiCopyrightConfig.speedFactor || 1)
          : 1

        if (antiCopyrightConfig.enabled) {
          logger.info(`Applying anti-copyright transform for ${ratio}`)
          const acPath = ffmpegService.getOutputFilePath('videos', `${task._id}_${ratioSafe}_ac.mp4`)
          await videoEffectsService.applyAntiCopyrightTransform(
            workingPath,
            acPath,
            antiCopyrightConfig,
            { hasAudio: hasSourceAudio }
          )
          workingPath = acPath
          tempFiles.push(acPath)
        }

        await reportProgress(65)

        // 字幕与配音共享同一张源片段时间轴映射
        const sourceClips: SourceClip[] = clips.length > 0
          ? clips.map((c: any) => ({ start: c.start, end: c.end }))
          : [{ start: 0, end: video.duration || task.results?.analysis?.duration || 0 }]
        const remapOptions = {
          transitionOverlap,
          speedFactor,
          clipDurations: clips.length > 0 ? clipDurations : undefined,
        }
        const voiceoverSegments = generated?.voiceover?.segments || []

        // 4. 字幕烧录：把原视频时间轴的解说词重映射到成片时间轴；
        // 有对应配音的字幕，显示时长跟随配音时长（略留 0.3s 收尾），避免"音未落字已消"；
        // 爆款风格额外叠加开场标题卡（前 3 秒顶部大字）与结尾互动引导（CTA）
        const captions = generated?.captions || []
        if (task.config.subtitleEnabled) {
          const voiceDurationByTimestamp = new Map(
            voiceoverSegments.map(s => [s.timestamp, s.duration])
          )
          const displayDurations = captions.map((c: { timestamp: number }) => {
            const voiceDuration = voiceDurationByTimestamp.get(c.timestamp)
            return voiceDuration ? Math.min(8, voiceDuration + 0.3) : undefined
          })

          const outputCaptions = buildOutputCaptions(captions, sourceClips, {
            ...remapOptions,
            displayDurations,
          })

          const subtitleEntries: Array<{
            startTime: number
            endTime: number
            text: string
            style?: 'caption' | 'hook' | 'cta'
          }> = [...outputCaptions]

          if (editingStyle.hookOverlay || editingStyle.ctaText) {
            const outputDuration = await ffmpegService.getMediaDuration(workingPath)

            // 开场标题卡：黄金 3 秒的视觉钩子
            if (editingStyle.hookOverlay && generated?.title) {
              subtitleEntries.push({
                startTime: 0.2,
                endTime: Math.min(3.2, Math.max(1.2, outputDuration - 0.5)),
                text: generated.title.slice(0, 18),
                style: 'hook',
              })
            }

            // 结尾 CTA：互动引导是平台算法的点赞/关注加权项，太短的成片不加
            if (editingStyle.ctaText && outputDuration > 8) {
              subtitleEntries.push({
                startTime: Math.max(0, outputDuration - 2.6),
                endTime: outputDuration - 0.2,
                text: editingStyle.ctaText,
                style: 'cta',
              })
            }
          }

          if (subtitleEntries.length > 0) {
            logger.info(`Burning ${subtitleEntries.length} subtitle entries into ${ratio} output`)
            const subtitledPath = await ffmpegService.addSubtitlesToVideo(
              workingPath,
              subtitleEntries,
              `${task._id}_${ratioSafe}_sub.mp4`,
              {
                fontSize: editingStyle.caption.fontSize,
                outline: editingStyle.caption.outline,
                marginV: editingStyle.caption.marginV,
                hookFontSize: editingStyle.hookFontSize,
                ctaFontSize: editingStyle.ctaFontSize,
                fontName: editingStyle.fontName,
                hookColor: editingStyle.hookColor,
              }
            )
            workingPath = subtitledPath
            tempFiles.push(subtitledPath)
          }
        }

        await reportProgress(75)

        // 当前成片是否已有音轨（决定后续混音方式）
        let outputHasAudio = hasSourceAudio

        // 5. TTS 配音混音：逐条重映射到成片时间轴，adelay 精确定位，
        // 有原声时用侧链闪避（配音期间原声自动压低，说完恢复）
        if (voiceoverSegments.length > 0) {
          try {
            const placed = voiceoverSegments
              .map(seg => {
                const startTime = remapSourceTimeToOutput(seg.timestamp, sourceClips, remapOptions)
                return startTime === null
                  ? null
                  : { audioPath: seg.audioPath, startTime, duration: seg.duration }
              })
              .filter((s): s is { audioPath: string; startTime: number; duration: number } => s !== null)
              .sort((a, b) => a.startTime - b.startTime)

            // 与前一条叠读超过 0.3 秒的解说直接丢弃，避免两条人声同时说话
            const scheduled: typeof placed = []
            for (const seg of placed) {
              const prev = scheduled[scheduled.length - 1]
              if (prev && seg.startTime < prev.startTime + prev.duration - 0.3) continue
              scheduled.push(seg)
            }

            if (scheduled.length > 0) {
              logger.info(`Mixing ${scheduled.length} aligned voiceover segments into ${ratio} output`)
              const voicedPath = await ffmpegService.mixVoiceoverIntoVideo(
                workingPath,
                scheduled,
                `${task._id}_${ratioSafe}_vo.mp4`,
                { videoHasAudio: outputHasAudio }
              )
              workingPath = voicedPath
              tempFiles.push(voicedPath)
              outputHasAudio = true
            }
          } catch (error: any) {
            logger.warn(`Voiceover mix failed, keeping original audio: ${error.message}`)
          }
        }

        await reportProgress(85)

        // 6. 背景音乐（循环铺底，低音量混合）
        if (musicPath) {
          try {
            logger.info(`Mixing background music into ${ratio} output`)
            const musicMixedPath = ffmpegService.getOutputFilePath('videos', `${task._id}_${ratioSafe}_bgm.mp4`)
            await videoEffectsService.addBackgroundMusic(
              workingPath,
              musicMixedPath,
              musicPath,
              0.25,
              1.0,
              { loop: true, videoHasAudio: outputHasAudio }
            )
            workingPath = musicMixedPath
            tempFiles.push(musicMixedPath)
            outputHasAudio = true
          } catch (error: any) {
            logger.warn(`Background music mix failed: ${error.message}`)
          }
        }

        await reportProgress(92)

        // 7. 落盘为最终文件名（有音轨时做响度归一化，抹平片段间音量差；
        // 按风格叠加调色/黑边遮幅/锐化），生成缩略图
        const finalPath = await ffmpegService.finalizeOutput(workingPath, outputFilename, {
          normalizeAudio: outputHasAudio,
          enhanceVideo: editingStyle.popFilter,
          colorGrade: editingStyle.colorGrade || undefined,
          cinematicBars: editingStyle.cinematicBars,
        })

        await ffmpegService.generateThumbnail(finalPath, thumbnailFilename, 1)

        // 获取文件信息
        const fileSize = await ffmpegService.getFileSize(finalPath)
        const metadata = await ffmpegService.getMetadata(finalPath)

        renderResults.push({
          ratio,
          outputPath: `/api/v1/outputs/videos/${outputFilename}`,
          downloadUrl: `/api/v1/outputs/videos/${outputFilename}?download=true`,
          thumbnailPath: `/api/v1/outputs/thumbnails/${thumbnailFilename}`,
          duration: Math.floor(metadata.duration),
          fileSize,
          resolution: this.getResolution(ratio),
          antiCopyrightApplied: antiCopyrightConfig.enabled,
        })

        await reportProgress(100)
        logger.info(`Video rendered successfully: ${outputFilename}`)
      } catch (error: any) {
        logger.error(`Failed to render video for ratio ${ratio}:`, error)
        // 继续处理其他比例
      } finally {
        // 清理本比例的所有中间文件
        for (const tempFile of tempFiles) {
          await ffmpegService.cleanup(tempFile)
        }
      }
    }

    // 保留已有的 results 数据（如 analysis、clips），只更新 outputs
    task.results = {
      ...task.results,
      outputs: renderResults,
    }
    await this.saveTask(task)

    logger.info(`Rendering complete for task ${task._id}: ${renderResults.length}/${outputRatios.length} outputs`)
  }

  /**
   * 解析任务配置的背景音乐文件路径（未启用或文件缺失时返回 null）
   */
  private async resolveMusicPath(task: ITask): Promise<string | null> {
    if (!task.config.musicEnabled || !task.config.musicId) {
      return null
    }
    try {
      const music = await Music.findById(task.config.musicId)
      if (!music?.filePath) {
        logger.warn(`Music ${task.config.musicId} not found, skipping background music`)
        return null
      }
      const fs = await import('fs')
      await fs.promises.access(music.filePath)
      return music.filePath
    } catch {
      logger.warn(`Music file inaccessible for task ${task._id}, skipping background music`)
      return null
    }
  }

  /**
   * 获取防侵权配置
   * 根据任务配置生成防侵权参数
   */
  private getAntiCopyrightConfig(task: ITask): AntiCopyrightConfig {
    // 检查是否启用防侵权
    const enabled = task.config.antiCopyrightEnabled !== false // 默认启用

    if (!enabled) {
      return { enabled: false }
    }

    // 获取强度设置
    const strength = (task.config.antiCopyrightStrength as 'low' | 'medium' | 'high') || 'medium'

    // 如果有自定义配置，使用自定义配置
    if (task.config.antiCopyrightConfig) {
      return {
        enabled: true,
        ...task.config.antiCopyrightConfig,
        borderStyle: (task.config.antiCopyrightConfig.borderStyle as 'none' | 'simple' | 'gradient' | 'blur') || 'none',
      }
    }

    // 否则生成随机配置
    return videoEffectsService.generateRandomAntiCopyrightConfig(strength)
  }

  private getResolution(ratio: string): string {
    const resolutions: Record<string, string> = {
      '9:16': '1080x1920',
      '16:9': '1920x1080',
      '1:1': '1080x1080',
      '4:5': '1080x1350',
    }
    return resolutions[ratio] || '1920x1080'
  }

  private async finalize(task: ITask) {
    await this.updateProgress(task, 'finalizing', 0, 100)

    logger.info(`Finalizing task ${task._id}`)

    const outputs = task.results?.outputs || []
    if (outputs.length === 0) {
      throw new Error('渲染阶段未产出任何视频文件')
    }

    // 校验每个输出文件真实存在且非空
    const fs = await import('fs')
    for (let i = 0; i < outputs.length; i++) {
      const output = outputs[i]
      const filename = output.outputPath.split('/').pop() || ''
      const filePath = ffmpegService.getOutputFilePath('videos', filename)

      const stats = await fs.promises.stat(filePath).catch(() => null)
      if (!stats || stats.size === 0) {
        throw new Error(`输出文件校验失败: ${filename}`)
      }

      await this.updateProgress(task, 'finalizing', Math.floor(((i + 1) / outputs.length) * 80), 100)
    }

    // 清理配音临时音频（已混入成片）
    const voiceoverSegments = task.results?.generated?.voiceover?.segments || []
    for (const segment of voiceoverSegments) {
      if (segment.audioPath) {
        await fs.promises.unlink(segment.audioPath).catch(() => {})
      }
    }

    await this.updateProgress(task, 'finalizing', 100, 100)
    logger.info(`Task ${task._id} finalized: ${outputs.length} outputs verified`)
  }

  private async updateProgress(task: ITask, stage: string, current: number, total: number) {
    const taskId = task._id.toString()

    // 计算总体进度
    const stageIndex = PROCESSING_STAGES.findIndex(s => s.name === stage)
    const completedWeight = PROCESSING_STAGES.slice(0, stageIndex).reduce((sum, s) => sum + s.weight, 0)
    const currentStageWeight = PROCESSING_STAGES[stageIndex].weight
    const stageProgress = (current / total) * currentStageWeight
    const overallProgress = Math.min(100, Math.floor(completedWeight + stageProgress))

    // 计算预估剩余时间（基于已用时间和进度百分比）
    let estimatedTimeRemaining: number | undefined
    const startTime = this.taskStartTimes.get(taskId)
    if (startTime && overallProgress > 0) {
      const elapsedTime = (Date.now() - startTime) / 1000 // 已用时间（秒）
      const remainingProgress = 100 - overallProgress
      // 基于当前速率预估剩余时间：已用时间 / 已完成进度 * 剩余进度
      estimatedTimeRemaining = Math.ceil((elapsedTime / overallProgress) * remainingProgress)
      // 防止预估时间过长（最大 2 小时）
      estimatedTimeRemaining = Math.min(estimatedTimeRemaining, 7200)
    }

    task.progress = {
      current: overallProgress,
      total: 100,
      stage,
      message: this.getStageMessage(stage, current),
      estimatedTimeRemaining,
      startedAt: task.progress?.startedAt || new Date(),
    }
    await this.saveTask(task)

    // 实时推送进度
    socketService.sendTaskProgress(task.userId.toString(), taskId, task.progress)
  }

  private getStageMessage(stage: string, current: number): string {
    const messages: Record<string, string> = {
      analyzing: `分析视频内容 ${current}%`,
      extracting: `提取精彩片段 ${current}%`,
      generating: `AI生成内容 ${current}%`,
      rendering: `渲染视频 ${current}%`,
      finalizing: `最终处理 ${current}%`,
    }
    return messages[stage] || `处理中 ${current}%`
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  // 获取处理队列状态
  getQueueStatus() {
    return {
      processing: this.processingQueue.size,
      tasks: Array.from(this.processingQueue.keys()),
    }
  }
}

export const videoProcessorService = new VideoProcessorService()
