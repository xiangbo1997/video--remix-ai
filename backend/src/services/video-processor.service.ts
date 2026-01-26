import { Task, ITask, ISelectedClip } from '../models/Task.model'
import { Video } from '../models/Video.model'
import { AIModel } from '../models/AIModel.model'
import { logger } from '../utils/logger'
import { socketService } from './socket.service'
import { ffmpegService } from './ffmpeg.service'
import { clipAnalyzerService } from './clip-analyzer.service'
import { AIServiceFactory } from './ai/ai-factory.service'
import { AIServiceConfig, IAIService } from './ai/ai-service.interface'
import { videoEffectsService, AntiCopyrightConfig } from './video-effects.service'
import { speechToTextService } from './speech-to-text.service'
import { transcriptAnalyzerService } from './transcript-analyzer.service'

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
      await task.save()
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
        await task.save()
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
      await task.save()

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

      // 计算成本（模拟）
      const processingTime = Math.floor((Date.now() - task.createdAt.getTime()) / 1000)
      const aiTokens = Math.floor(Math.random() * 5000) + 1000
      const aiCost = parseFloat((Math.random() * 2 + 0.5).toFixed(2))

      task.cost = {
        aiTokens,
        aiCost,
        processingTime,
      }

      await task.save()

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
        await task.save()
        socketService.sendTaskStatus(task.userId.toString(), taskId, 'cancelled')
      } else {
        logger.error(`Task ${taskId} failed:`, error)

        task.status = 'failed'
        task.error = {
          code: 'PROCESSING_ERROR',
          message: error.message || '视频处理失败',
          details: error.stack,
        }
        await task.save()

        socketService.sendTaskFailed(task.userId.toString(), taskId, task.error)
      }
    } finally {
      this.processingQueue.delete(taskId)
      this.cancelledTasks.delete(taskId) // 清理取消标记
      this.pausedTasks.delete(taskId)    // 清理暂停标记
      this.taskStartTimes.delete(taskId) // 清理任务开始时间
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

    await this.updateProgress(task, 'analyzing', 20, 100)

    // 1. AI 视觉分析（使用用户选择的 AI 模型）
    let aiAnalysis = null
    try {
      // 获取AI模型配置
      let aiConfig: AIServiceConfig = {}
      
      logger.info(`Task config aiModelId: ${task.config.aiModelId}`)
      
      if (task.config.aiModelId) {
        // 显式选择 apiKey 字段（默认被 select: false 隐藏）
        const aiModelDoc = await AIModel.findById(task.config.aiModelId).select('+apiKey')
        logger.info(`AI Model Doc found: ${aiModelDoc ? 'YES' : 'NO'}`)
        if (aiModelDoc) {
          aiConfig = {
            apiKey: aiModelDoc.apiKey,
            baseUrl: aiModelDoc.baseUrl,
            model: aiModelDoc.modelId,
          }
          logger.info(`Using AI model: ${aiModelDoc.name} (${aiModelDoc.provider}/${aiModelDoc.modelId})`)
          logger.info(`API Key loaded: ${aiModelDoc.apiKey ? '✓' : '✗'}, Base URL: ${aiModelDoc.baseUrl || 'default'}`)
        }
      } else {
        logger.warn(`No aiModelId in task config`)
      }
      
      // 创建AI服务实例
      const aiService = AIServiceFactory.getService(task.config.aiService, aiConfig)
      
      if (aiService) {
        logger.info(`Using AI service: ${aiService.getName()} for video analysis`)
        aiAnalysis = await aiService.analyzeVideo(video.filePath, {
          extractFrames: true,
          analyzeAudio: false,
        })
        logger.info(`AI analysis complete: ${aiAnalysis.highlights?.length || 0} highlights found`)
        await this.updateProgress(task, 'analyzing', 60, 100)
      }
    } catch (error: any) {
      logger.error(`AI analysis failed: ${error.message}`)
      logger.warn('Continuing with fallback analysis...')
    }

    // 2. 音频分析（使用 clip-analyzer 的增强功能）
    let audioSegments: Array<{ startTime: number; endTime: number; score: number; reason: string }> = []
    try {
      logger.info('Analyzing audio peaks...')
      const clipSegments = await clipAnalyzerService.analyzeVideo(video.filePath, {
        sceneChange: false,
        audioPeak: true,
      })
      audioSegments = clipSegments.filter(s => s.reason === '音频高潮')
      logger.info(`Audio analysis complete: ${audioSegments.length} audio peaks found`)
      await this.updateProgress(task, 'analyzing', 80, 100)
    } catch (error: any) {
      logger.warn(`Audio analysis failed: ${error.message}`)
    }

    // 3. 综合分析结果
    const combinedHighlights = this.combineAnalysisResults(aiAnalysis, audioSegments)

    await this.updateProgress(task, 'analyzing', 100, 100)

    // 保存分析结果
    task.results = {
      ...task.results,
      analysis: {
        duration: video.duration || 120,
        highlights: combinedHighlights,
        scenes: aiAnalysis?.scenes || [],
        summary: aiAnalysis?.summary || '视频分析完成',
        tags: aiAnalysis?.tags || [],
        aiProvider: task.config.aiService,
      },
    }
    await task.save()
    
    logger.info(`Video analysis complete for task ${task._id}: ${combinedHighlights.length} total highlights`)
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
      await task.save()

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
      await task.save()
    }
  }

  /**
   * 综合 AI 分析和音频分析结果
   */
  private combineAnalysisResults(
    aiAnalysis: any,
    audioSegments: any[]
  ): any[] {
    const highlights: any[] = []

    // 1. 添加 AI 识别的精彩片段（权重 70%）
    if (aiAnalysis?.highlights && Array.isArray(aiAnalysis.highlights)) {
      highlights.push(...aiAnalysis.highlights.map((h: any) => ({
        startTime: h.startTime || h.timestamp || 0,
        endTime: h.endTime || (h.startTime || h.timestamp || 0) + 10,
        score: (h.score || 0.8) * 0.7, // AI 权重 70%
        reason: h.reason || h.description || 'AI 识别的精彩片段',
        tags: h.tags || [],
        source: 'ai',
      })))
    }

    // 2. 添加音频高潮片段（权重 30%）
    if (audioSegments && audioSegments.length > 0) {
      highlights.push(...audioSegments.map((s: any) => ({
        startTime: s.startTime,
        endTime: s.endTime,
        score: s.score * 0.3, // 音频权重 30%
        reason: '音频高潮',
        tags: ['音频'],
        source: 'audio',
      })))
    }

    // 3. 合并重叠的片段（提高评分）
    const mergedHighlights = this.mergeOverlappingHighlights(highlights)

    // 4. 按评分排序
    mergedHighlights.sort((a, b) => b.score - a.score)

    // 5. 限制最多返回 20 个精彩片段
    return mergedHighlights.slice(0, 20)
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
        bestClips = clipAnalyzerService.selectBestClips(segments, targetDuration, 10)
        logger.info(`Selected ${bestClips.length} clips from AI highlights`)
      }

      // 如果AI分析没有结果，使用FFmpeg智能片段识别作为降级方案
      if (bestClips.length === 0) {
        logger.info('No AI highlights available, using FFmpeg-based clip detection')
        const segments = await clipAnalyzerService.analyzeVideo(video.filePath, {
          sceneChange: true,
          audioPeak: true,
          contentType: task.contentType,
        })

        const targetDuration = task.config.maxDuration || 60
        bestClips = clipAnalyzerService.selectBestClips(segments, targetDuration, 10)
        logger.info(`Selected ${bestClips.length} clips from FFmpeg analysis`)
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
    await task.save()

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

    let generated: {
      title?: string
      description?: string
      tags?: string[]
      captions?: Array<{ timestamp: number; text: string }>
      voiceover?: { audioPath: string; duration: number }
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

          const titlePrompt = `请为以下${contentLabel}内容生成一个吸引人的标题（不超过30字）：
内容摘要：${summaryContext}
精彩亮点：${highlightReasons}
只返回标题文本，不要其他内容。`

          const titleResult = await aiService.generateText(titlePrompt)
          generated.title = titleResult.text.trim().replace(/^["'「『]|["'」』]$/g, '')

          await this.updateProgress(task, 'generating', 40, 100)

          // 生成描述
          const descPrompt = `请为这个${contentLabel}写一段简短的描述（50-100字），用于社交媒体发布：
标题：${generated.title}
内容摘要：${summaryContext}
精彩亮点：${highlightReasons}
只返回描述文本，不要其他内容。`

          const descResult = await aiService.generateText(descPrompt)
          generated.description = descResult.text.trim()

          await this.updateProgress(task, 'generating', 50, 100)
        } catch (error: any) {
          logger.warn(`AI text generation failed: ${error.message}`)
        }
      }

      // 2. 生成字幕/解说词
      if (clips.length > 0) {
        try {
          const captionPrompt = `请为以下视频片段生成简短的解说词，每个片段一句话（10-20字），风格要活泼有趣：
${clips.map((c: any, i: number) => `片段${i + 1}（${c.start}秒-${c.end}秒）：${c.reason}`).join('\n')}

请按以下JSON格式返回：
[{"timestamp": 时间戳, "text": "解说词"}]
只返回JSON数组，不要其他内容。`

          if (aiService && typeof aiService.generateText === 'function') {
            const captionResult = await aiService.generateText(captionPrompt)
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

      // 3. 生成语音配音（如果启用）
      if (task.config.subtitleEnabled && generated.captions && generated.captions.length > 0) {
        try {
          // 合并所有字幕文本
          const voiceText = generated.captions.map(c => c.text).join('。')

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
            const ttsResult = await ttsService.textToSpeech(voiceText, {
              voice: task.contentType === 'game' ? 'zh-CN-YunxiNeural' : 'zh-CN-XiaoxiaoNeural',
              speed: 1.0,
            })
            generated.voiceover = {
              audioPath: ttsResult.audioPath,
              duration: ttsResult.duration,
            }
            logger.info(`Voice generated: ${ttsResult.audioPath}`)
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
    await task.save()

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

    logger.info(`🔍 [renderVideo] task.results keys: ${Object.keys(task.results || {}).join(', ')}`)
    logger.info(`🔍 [renderVideo] clips from task: ${JSON.stringify(clips)}`)

    // 获取防侵权配置
    const antiCopyrightConfig = this.getAntiCopyrightConfig(task)
    if (antiCopyrightConfig.enabled) {
      logger.info(`Anti-copyright protection enabled with strength: ${task.config.antiCopyrightStrength || 'medium'}`)
    }

    // 处理每个输出比例
    for (let i = 0; i < outputRatios.length; i++) {
      const ratio = outputRatios[i]
      const outputFilename = `${task._id}_${ratio.replace(':', '-')}.mp4`
      const thumbnailFilename = `${task._id}_${ratio.replace(':', '-')}_thumb.jpg`

      try {
        let outputPath: string
        let tempOutputPath: string | null = null

        // 如果有精彩片段，先提取并合并片段
        if (clips.length > 0) {
          logger.info(`Extracting and merging ${clips.length} highlight clips`)

          // 提取每个精彩片段
          const clipPaths: string[] = []
          for (let j = 0; j < clips.length; j++) {
            const clip = clips[j]
            const clipFilename = `${task._id}_clip_${j}.mp4`
            const clipPath = await ffmpegService.extractClip(
              video.filePath,
              clipFilename,
              clip.start,
              clip.end - clip.start
            )
            clipPaths.push(clipPath)
          }

          // 合并所有片段并应用比例
          const mergedFilename = antiCopyrightConfig.enabled
            ? `${task._id}_${ratio.replace(':', '-')}_temp.mp4`
            : outputFilename

          tempOutputPath = await ffmpegService.mergeAndProcessClips(
            clipPaths,
            mergedFilename,
            {
              ratio,
              maxDuration: task.config.maxDuration,
            },
            (progress) => {
              const overallProgress = Math.floor((i / outputRatios.length + progress / 100 / outputRatios.length) * 70)
              this.updateProgress(task, 'rendering', overallProgress, 100)
            }
          )

          // 清理临时片段文件
          for (const clipPath of clipPaths) {
            try {
              await ffmpegService.deleteFile(clipPath)
            } catch (err) {
              logger.warn(`Failed to delete temp clip: ${clipPath}`)
            }
          }

          outputPath = tempOutputPath
        } else {
          // 没有精彩片段，直接处理整个视频
          logger.info('No highlight clips found, processing entire video')
          const processedFilename = antiCopyrightConfig.enabled
            ? `${task._id}_${ratio.replace(':', '-')}_temp.mp4`
            : outputFilename

          tempOutputPath = await ffmpegService.processVideo(
            video.filePath,
            processedFilename,
            {
              ratio,
              maxDuration: task.config.maxDuration,
            },
            (progress) => {
              const overallProgress = Math.floor((i / outputRatios.length + progress / 100 / outputRatios.length) * 70)
              this.updateProgress(task, 'rendering', overallProgress, 100)
            }
          )

          outputPath = tempOutputPath
        }

        // 应用防侵权变换
        if (antiCopyrightConfig.enabled && tempOutputPath) {
          logger.info(`Applying anti-copyright transform for ${ratio}`)
          await this.updateProgress(task, 'rendering', 70 + (i / outputRatios.length) * 25, 100)

          const finalOutputPath = tempOutputPath.replace('_temp.mp4', '.mp4')
          await videoEffectsService.applyAntiCopyrightTransform(
            tempOutputPath,
            finalOutputPath,
            antiCopyrightConfig
          )

          // 删除临时文件
          try {
            await ffmpegService.deleteFile(tempOutputPath)
          } catch (err) {
            logger.warn(`Failed to delete temp file: ${tempOutputPath}`)
          }

          outputPath = finalOutputPath
        }

        // 生成缩略图
        await ffmpegService.generateThumbnail(
          outputPath,
          thumbnailFilename,
          1
        )

        // 获取文件信息
        const fileSize = await ffmpegService.getFileSize(outputPath)
        const metadata = await ffmpegService.getMetadata(outputPath)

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

        logger.info(`Video rendered successfully: ${outputFilename}`)
      } catch (error: any) {
        logger.error(`Failed to render video for ratio ${ratio}:`, error)
        // 继续处理其他比例
      }
    }

    // 保留已有的 results 数据（如 analysis、clips），只更新 outputs
    task.results = {
      ...task.results,
      outputs: renderResults,
    }
    await task.save()

    logger.info(`🔍 [renderVideo] Final task.results: ${JSON.stringify(task.results)}`)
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
    
    // 模拟最终处理
    for (let i = 0; i <= 100; i += 25) {
      await this.sleep(400)
      await this.updateProgress(task, 'finalizing', i, 100)
    }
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
    await task.save()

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
