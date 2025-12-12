import { Task } from '../models/Task.model'
import { Video } from '../models/Video.model'
import { AIModel } from '../models/AIModel.model'
import { logger } from '../utils/logger'
import { socketService } from './socket.service'
import { ffmpegService } from './ffmpeg.service'
import { clipAnalyzerService, ClipSegment } from './clip-analyzer.service'
import { videoEffectsService } from './video-effects.service'
import { AIServiceFactory } from './ai/ai-factory.service'
import { AIServiceConfig } from './ai/ai-service.interface'
import path from 'path'

interface ProcessingStage {
  name: string
  weight: number // 权重，用于计算总进度
}

const PROCESSING_STAGES: ProcessingStage[] = [
  { name: 'analyzing', weight: 10 },
  { name: 'extracting', weight: 20 },
  { name: 'generating', weight: 40 },
  { name: 'rendering', weight: 20 },
  { name: 'finalizing', weight: 10 },
]

class VideoProcessorService {
  private processingQueue: Map<string, boolean> = new Map()
  private cancelledTasks: Set<string> = new Set()

  /**
   * 取消正在处理的任务
   */
  cancelTask(taskId: string): boolean {
    if (this.processingQueue.has(taskId)) {
      this.cancelledTasks.add(taskId)
      logger.info(`Task marked for cancellation: ${taskId}`)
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

  async processTask(task: Task) {
    const taskId = task._id.toString()
    
    if (this.processingQueue.has(taskId)) {
      logger.warn(`Task ${taskId} is already being processed`)
      return
    }

    this.processingQueue.set(taskId, true)

    try {
      logger.info(`Starting to process task ${taskId}`)

      // 更新任务状态为处理中
      task.status = 'processing'
      task.progress = {
        current: 0,
        total: 100,
        stage: 'analyzing',
      }
      await task.save()

      // 通知用户任务开始处理
      socketService.sendTaskStatus(task.userId.toString(), taskId, 'processing')

      // 执行各个处理阶段（每个阶段检查是否被取消）
      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.analyzeVideo(task)

      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.extractClips(task)

      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.generateContent(task)

      if (this.isTaskCancelled(taskId)) throw new Error('任务已被取消')
      await this.renderVideo(task)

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
      const storageUsed = Math.floor(Math.random() * 500) + 100
      const aiCost = parseFloat((Math.random() * 2 + 0.5).toFixed(2))

      task.cost = {
        aiTokens,
        aiCost,
        processingTime,
        storageUsed,
        totalCost: aiCost,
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
    }
  }

  private async analyzeVideo(task: Task) {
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
    let audioSegments = []
    try {
      logger.info('Analyzing audio peaks...')
      const clipSegments = await clipAnalyzerService.analyzeVideo(video.filePath, {
        sceneChange: false,
        audioPeak: true,
        faceDetection: false,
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

  private async extractClips(task: Task) {
    await this.updateProgress(task, 'extracting', 0, 100)
    
    logger.info(`Extracting clips for task ${task._id}`)
    
    // 获取原始视频
    const video = await Video.findById(task.videoId)
    if (!video) {
      throw new Error('Source video not found')
    }

    // 使用智能片段识别
    const segments = await clipAnalyzerService.analyzeVideo(video.filePath, {
      sceneChange: true,
      audioPeak: true,
      faceDetection: task.config.contentType === 'entertainment',
    })
    
    await this.updateProgress(task, 'extracting', 50, 100)
    
    // 选择最佳片段
    const targetDuration = task.config.maxDuration || 60
    const bestClips = clipAnalyzerService.selectBestClips(segments, targetDuration, 10)
    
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

  private async generateContent(task: Task) {
    await this.updateProgress(task, 'generating', 0, 100)
    
    logger.info(`Generating content for task ${task._id}`)
    
    // 模拟AI生成过程
    for (let i = 0; i <= 100; i += 10) {
      await this.sleep(800)
      await this.updateProgress(task, 'generating', i, 100)
    }

    // 模拟生成结果
    task.results = {
      ...task.results,
      generated: {
        title: '精彩游戏集锦 - AI自动生成',
        description: '这是一段精彩的游戏视频，包含了多个高光时刻...',
        tags: ['游戏', '精彩', '集锦'],
        captions: [
          { timestamp: 10, text: '开局就是王者！' },
          { timestamp: 45, text: '这波操作太秀了！' },
          { timestamp: 90, text: '完美收官！' },
        ],
      },
    }
    await task.save()
  }

  private async renderVideo(task: Task) {
    await this.updateProgress(task, 'rendering', 0, 100)
    
    logger.info(`Rendering video for task ${task._id}`)
    
    // 获取原始视频
    const video = await Video.findById(task.videoId)
    if (!video) {
      throw new Error('Source video not found')
    }

    const outputRatios = task.config.outputRatios || ['9:16']
    const results = []
    const clips = task.results?.clips || []

    // 处理每个输出比例
    for (let i = 0; i < outputRatios.length; i++) {
      const ratio = outputRatios[i]
      const outputFilename = `${task._id}_${ratio.replace(':', '-')}.mp4`
      const thumbnailFilename = `${task._id}_${ratio.replace(':', '-')}_thumb.jpg`

      try {
        let outputPath: string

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
          outputPath = await ffmpegService.mergeAndProcessClips(
            clipPaths,
            outputFilename,
            {
              ratio,
              maxDuration: task.config.maxDuration,
            },
            (progress) => {
              const overallProgress = Math.floor((i / outputRatios.length + progress / 100 / outputRatios.length) * 100)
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
        } else {
          // 没有精彩片段，直接处理整个视频
          logger.info('No highlight clips found, processing entire video')
          outputPath = await ffmpegService.processVideo(
            video.filePath,
            outputFilename,
            {
              ratio,
              maxDuration: task.config.maxDuration,
            },
            (progress) => {
              const overallProgress = Math.floor((i / outputRatios.length + progress / 100 / outputRatios.length) * 100)
              this.updateProgress(task, 'rendering', overallProgress, 100)
            }
          )
        }

        // 生成缩略图
        const thumbnailPath = await ffmpegService.generateThumbnail(
          outputPath,
          thumbnailFilename,
          1
        )

        // 获取文件信息
        const fileSize = await ffmpegService.getFileSize(outputPath)
        const metadata = await ffmpegService.getMetadata(outputPath)

        results.push({
          ratio,
          outputPath: `/api/v1/outputs/videos/${outputFilename}`,
          downloadUrl: `/api/v1/outputs/videos/${outputFilename}?download=true`,
          thumbnailPath: `/api/v1/outputs/thumbnails/${thumbnailFilename}`,
          duration: Math.floor(metadata.duration),
          fileSize,
          resolution: this.getResolution(ratio),
        })

        logger.info(`Video rendered successfully: ${outputFilename}`)
      } catch (error: any) {
        logger.error(`Failed to render video for ratio ${ratio}:`, error)
        // 继续处理其他比例
      }
    }

    task.results = results
    await task.save()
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

  private async finalize(task: Task) {
    await this.updateProgress(task, 'finalizing', 0, 100)
    
    logger.info(`Finalizing task ${task._id}`)
    
    // 模拟最终处理
    for (let i = 0; i <= 100; i += 25) {
      await this.sleep(400)
      await this.updateProgress(task, 'finalizing', i, 100)
    }
  }

  private async updateProgress(task: Task, stage: string, current: number, total: number) {
    // 计算总体进度
    const stageIndex = PROCESSING_STAGES.findIndex(s => s.name === stage)
    const completedWeight = PROCESSING_STAGES.slice(0, stageIndex).reduce((sum, s) => sum + s.weight, 0)
    const currentStageWeight = PROCESSING_STAGES[stageIndex].weight
    const stageProgress = (current / total) * currentStageWeight
    const overallProgress = Math.min(100, Math.floor(completedWeight + stageProgress))

    task.progress = {
      current: overallProgress,
      total: 100,
      stage,
      message: this.getStageMessage(stage, current, total),
    }
    await task.save()

    // 实时推送进度
    socketService.sendTaskProgress(task.userId.toString(), task._id.toString(), task.progress)
  }

  private getStageMessage(stage: string, current: number, total: number): string {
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
