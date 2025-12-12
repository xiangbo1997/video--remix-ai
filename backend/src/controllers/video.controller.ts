import { Request, Response, NextFunction } from 'express'
import { Video } from '../models/Video.model'
import { User } from '../models/User.model'
import { AIModel } from '../models/AIModel.model'
import { logger } from '../utils/logger'
import { NotFoundError, BadRequestError } from '../utils/errors'
import { ffmpegService } from '../services/ffmpeg.service'
import { clipAnalyzerService, AnalysisResult, ClipSegment } from '../services/clip-analyzer.service'
import { fileCleanupService } from '../services/file-cleanup.service'
import path from 'path'
import fs from 'fs/promises'

// 获取用户视频列表
export async function getVideos(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { page = 1, limit = 20, contentType, search } = req.query

    const query: any = { userId, isDeleted: false }
    
    if (contentType) {
      query.contentType = contentType
    }
    
    if (search) {
      query.$or = [
        { originalFilename: { $regex: search, $options: 'i' } },
        { tags: { $in: [search] } },
      ]
    }

    const videos = await Video.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))

    const total = await Video.countDocuments(query)

    res.json({
      success: true,
      data: {
        videos,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      },
    })
  } catch (error) {
    next(error)
  }
}

// 获取单个视频详情
export async function getVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const video = await Video.findOne({ _id: id, userId, isDeleted: false })
    
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    res.json({
      success: true,
      data: video,
    })
  } catch (error) {
    next(error)
  }
}

// 上传视频（处理文件上传后的元数据）
export async function uploadVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const file = req.file

    if (!file) {
      throw new BadRequestError('未上传文件')
    }

    // 验证文件类型
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska']
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestError('不支持的文件格式')
    }

    // 创建视频记录
    const video = new Video({
      userId,
      filename: file.filename,
      originalFilename: file.originalname,
      filePath: file.path,
      fileSize: file.size,
      duration: 0, // 需要通过FFmpeg获取
      resolution: { width: 0, height: 0 }, // 需要通过FFmpeg获取
      format: path.extname(file.originalname).substring(1),
      status: 'processing',
    })

    await video.save()

    // 更新用户存储使用量
    const user = await User.findById(userId)
    if (user) {
      user.quota.usedStorageGb += file.size / (1024 * 1024 * 1024)
      await user.save()
    }

    logger.info(`Video uploaded: ${video._id} by user ${userId}`)

    // 异步获取视频元数据
    setImmediate(async () => {
      try {
        const metadata = await ffmpegService.getMetadata(file.path)
        video.duration = Math.floor(metadata.duration)
        video.resolution = {
          width: metadata.width,
          height: metadata.height,
        }
        video.status = 'ready'
        await video.save()
        logger.info(`Video metadata updated: ${video._id}`)
      } catch (error) {
        logger.error(`Failed to get video metadata: ${video._id}`, error)
        video.status = 'error'
        await video.save()
      }
    })

    res.status(201).json({
      success: true,
      data: video,
      message: '视频上传成功',
    })
  } catch (error) {
    next(error)
  }
}

// 更新视频信息
export async function updateVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params
    const { contentType, tags } = req.body

    const video = await Video.findOne({ _id: id, userId, isDeleted: false })
    
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    if (contentType) video.contentType = contentType
    if (tags) video.tags = tags

    await video.save()

    logger.info(`Video updated: ${video._id}`)

    res.json({
      success: true,
      data: video,
      message: '视频信息更新成功',
    })
  } catch (error) {
    next(error)
  }
}

// 删除视频
export async function deleteVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params
    const { permanent } = req.query // 是否永久删除

    const video = await Video.findOne({ _id: id, userId, isDeleted: false })

    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    // 更新用户存储使用量
    const user = await User.findById(userId)
    if (user) {
      user.quota.usedStorageGb -= video.fileSize / (1024 * 1024 * 1024)
      await user.save()
    }

    if (permanent === 'true') {
      // 永久删除：删除数据库记录和物理文件
      await video.deleteOne()

      // 异步清理物理文件
      setImmediate(async () => {
        try {
          await fileCleanupService.cleanupVideoFiles(
            video._id.toString(),
            video.filename,
            video.filePath
          )
          logger.info(`Video files cleaned up: ${video._id}`)
        } catch (error: any) {
          logger.error(`Failed to cleanup video files: ${video._id}`, error.message)
        }
      })

      logger.info(`Video permanently deleted: ${video._id}`)
    } else {
      // 软删除：标记为已删除
      video.isDeleted = true
      await video.save()
      logger.info(`Video soft deleted: ${video._id}`)
    }

    res.json({
      success: true,
      message: permanent === 'true' ? '视频已永久删除' : '视频删除成功',
    })
  } catch (error) {
    next(error)
  }
}

// 彻底清理已软删除的视频（管理员或定时任务使用）
export async function purgeDeletedVideos(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { days = 30 } = req.query // 默认清理30天前删除的视频

    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - Number(days))

    // 查找需要清理的视频
    const videosToDelete = await Video.find({
      userId,
      isDeleted: true,
      updatedAt: { $lt: cutoffDate },
    })

    let deletedCount = 0
    let failedCount = 0

    for (const video of videosToDelete) {
      try {
        // 清理物理文件
        await fileCleanupService.cleanupVideoFiles(
          video._id.toString(),
          video.filename,
          video.filePath
        )

        // 删除数据库记录
        await video.deleteOne()
        deletedCount++
      } catch (error: any) {
        logger.error(`Failed to purge video: ${video._id}`, error.message)
        failedCount++
      }
    }

    logger.info(`Purged ${deletedCount} videos, ${failedCount} failed`)

    res.json({
      success: true,
      message: `清理完成：${deletedCount} 个视频已彻底删除`,
      data: {
        deleted: deletedCount,
        failed: failedCount,
      },
    })
  } catch (error) {
    next(error)
  }
}

// 获取视频统计
export async function getVideoStats(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId

    const total = await Video.countDocuments({ userId, isDeleted: false })
    const byContentType = await Video.aggregate([
      { $match: { userId: userId, isDeleted: false } },
      { $group: { _id: '$contentType', count: { $sum: 1 } } },
    ])

    const totalSize = await Video.aggregate([
      { $match: { userId: userId, isDeleted: false } },
      { $group: { _id: null, total: { $sum: '$fileSize' } } },
    ])

    res.json({
      success: true,
      data: {
        total,
        byContentType,
        totalSize: totalSize[0]?.total || 0,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 分析视频精彩片段（预览）
 * POST /api/v1/videos/:id/analyze
 *
 * 请求体:
 * {
 *   sceneChange?: boolean,     // 是否检测场景变化
 *   audioPeak?: boolean,       // 是否检测音频高潮
 *   aiAnalysis?: boolean,      // 是否使用AI分析
 *   aiModelId?: string,        // AI模型ID（如果启用AI分析）
 *   contentType?: string,      // 内容类型（game/movie/tutorial/entertainment）
 *   sceneThreshold?: number,   // 场景检测阈值 (0-1)
 *   frameInterval?: number,    // AI分析帧间隔（秒）
 * }
 */
export async function analyzeVideoHighlights(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params
    const {
      sceneChange = true,
      audioPeak = true,
      aiAnalysis = false,
      aiModelId,
      contentType,
      sceneThreshold = 0.3,
      frameInterval = 5
    } = req.body

    // 查找视频
    const video = await Video.findOne({ _id: id, userId, isDeleted: false })
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    if (video.status !== 'ready') {
      throw new BadRequestError('视频尚未处理完成')
    }

    logger.info(`Analyzing video highlights: ${video._id}`, {
      sceneChange,
      audioPeak,
      aiAnalysis,
      aiModelId,
      contentType
    })

    // 准备AI配置
    let aiConfig = undefined
    let aiService = 'ollama'

    if (aiAnalysis && aiModelId) {
      const aiModel = await AIModel.findById(aiModelId).select('+apiKey')
      if (aiModel) {
        aiService = aiModel.provider
        aiConfig = {
          apiKey: aiModel.apiKey,
          baseUrl: aiModel.baseUrl,
          model: aiModel.modelId
        }
        logger.info(`Using AI model: ${aiModel.name} (${aiModel.provider})`)
      }
    }

    // 执行分析
    const analysisResult = await clipAnalyzerService.analyzeVideoFull(video.filePath, {
      sceneChange,
      audioPeak,
      aiAnalysis,
      aiService,
      aiConfig,
      contentType: contentType || video.contentType,
      sceneThreshold,
      frameInterval,
      maxFrames: 20
    })

    // 更新视频的分析结果（缓存）
    video.analysis = {
      sceneChanges: analysisResult.sceneChanges.map(s => s.timestamp),
      audioPeaks: analysisResult.audioPeaks.map(p => p.timestamp),
      facesDetected: false, // TODO: 实现人脸检测
      objects: analysisResult.tags || [],
      analyzedAt: new Date()
    }
    await video.save()

    logger.info(`Video analysis complete: ${video._id}, found ${analysisResult.segments.length} segments`)

    res.json({
      success: true,
      data: {
        videoId: video._id,
        duration: analysisResult.duration,
        segments: analysisResult.segments,
        sceneChanges: analysisResult.sceneChanges,
        audioPeaks: analysisResult.audioPeaks,
        summary: analysisResult.summary,
        tags: analysisResult.tags,
        frameAnalysis: analysisResult.frameAnalysis.map(f => ({
          timestamp: f.timestamp,
          description: f.description,
          highlightScore: f.highlightScore,
          emotion: f.emotion,
          tags: f.tags
        }))
      }
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 快速分析视频（仅FFmpeg，不使用AI）
 * GET /api/v1/videos/:id/quick-analyze
 */
export async function quickAnalyzeVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params
    const { threshold = 0.3 } = req.query

    const video = await Video.findOne({ _id: id, userId, isDeleted: false })
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    if (video.status !== 'ready') {
      throw new BadRequestError('视频尚未处理完成')
    }

    logger.info(`Quick analyzing video: ${video._id}`)

    const segments = await clipAnalyzerService.quickAnalyze(
      video.filePath,
      Number(threshold)
    )

    res.json({
      success: true,
      data: {
        videoId: video._id,
        duration: video.duration,
        segments
      }
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取视频帧预览
 * GET /api/v1/videos/:id/frame?timestamp=10
 */
export async function getVideoFrame(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params
    const { timestamp = 0 } = req.query

    const video = await Video.findOne({ _id: id, userId, isDeleted: false })
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    const time = Math.min(Math.max(0, Number(timestamp)), video.duration)

    // 提取指定时间点的帧
    const framePath = await ffmpegService.extractFrameAt(video.filePath, time)

    // 读取帧文件并返回
    const frameBuffer = await fs.readFile(framePath)

    // 清理临时文件
    await fs.unlink(framePath).catch(() => {})

    res.set('Content-Type', 'image/jpeg')
    res.send(frameBuffer)
  } catch (error) {
    next(error)
  }
}
