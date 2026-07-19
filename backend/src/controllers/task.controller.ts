import { Request, Response, NextFunction } from 'express'
import { Task } from '../models/Task.model'
import { Video } from '../models/Video.model'
import { User } from '../models/User.model'
import { AIModel } from '../models/AIModel.model'
import { NotFoundError, BadRequestError, QuotaExceededError } from '../middleware/errorHandler'
import { logger } from '../utils/logger'
import { videoProcessorService } from '../services/video-processor.service'
import { listEditingStyles } from '../utils/editing-style'
import { fileCleanupService } from '../services/file-cleanup.service'
import { socketService } from '../services/socket.service'
import { downloadService } from '../services/download.service'
import fs from 'fs'

// 获取任务列表
export async function getTasks(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { page = 1, limit = 20, status } = req.query

    const query: any = { userId }
    
    if (status) {
      query.status = status
    }

    const tasks = await Task.find(query)
      .populate('videoId', 'originalFilename thumbnail duration')
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))

    const total = await Task.countDocuments(query)

    res.json({
      success: true,
      data: {
        tasks,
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

// 获取任务详情
export async function getTask(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const task = await Task.findOne({ _id: id, userId })
      .populate('videoId')
    
    if (!task) {
      throw new NotFoundError('任务不存在')
    }

    res.json({
      success: true,
      data: task,
    })
  } catch (error) {
    next(error)
  }
}

// 创建任务
export async function createTask(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { videoId, name, contentType, config } = req.body
    
    logger.info(`🔍 [createTask] Received request body:`, JSON.stringify(req.body, null, 2))
    logger.info(`🔍 [createTask] config.aiModelId: ${config?.aiModelId}`)

    // 验证视频是否存在
    const video = await Video.findOne({ _id: videoId, userId, isDeleted: false })
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    // 检查用户配额
    const user = await User.findById(userId)
    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    if (user.quota.usedTasks >= user.quota.monthlyTasks) {
      throw new QuotaExceededError('本月任务配额已用完')
    }

    // 获取AI模型信息
    let aiService = config.aiService || config.aiProvider || 'ollama'
    let aiModel = config.aiModel || config.aiModelId
    
    // 如果提供了aiModelId，从数据库获取模型信息
    if (config.aiModelId) {
      const aiModelDoc = await AIModel.findOne({ _id: config.aiModelId, userId })
      if (aiModelDoc) {
        aiService = aiModelDoc.provider
        aiModel = aiModelDoc.modelId
        logger.info(`Using AI model: ${aiModelDoc.name} (${aiService}/${aiModel})`)
      }
    }

    // 创建任务
    const taskConfig = {
      outputRatios: config.outputRatios || ['9:16'],
      maxDuration: config.maxDuration || 60,
      aiService,
      aiModel,
      aiModelId: config.aiModelId,
      aiVisionEnabled: config.aiVisionEnabled,
      temperature: config.temperature || 0.7,
      highlightCount: config.highlightCount || 5,
      transitionStyle: config.transitionStyle || 'fade',
      musicEnabled: config.musicEnabled || false,
      musicId: config.musicId,
      subtitleEnabled: config.subtitleEnabled !== false,
      watermarkEnabled: config.watermarkEnabled || false,
      selectedClips: config.selectedClips || [],  // 保存用户选择的精彩片段
    }

    logger.info(`🔍 [createTask] Task config before save:`, JSON.stringify(taskConfig, null, 2))
    logger.info(`🔍 [createTask] selectedClips: ${JSON.stringify(config.selectedClips)}`)
    
    const task = new Task({
      userId,
      videoId,
      name: name || `${video.originalFilename} - ${new Date().toLocaleString()}`,
      contentType,
      config: taskConfig,
      status: 'pending',
    })

    await task.save()
    
    logger.info(`🔍 [createTask] Task saved, config.aiModelId: ${task.config.aiModelId}`)

    // 更新用户配额
    user.quota.usedTasks += 1
    user.stats.totalTasks += 1
    await user.save()

    // 更新视频使用次数
    video.usage.timesUsed += 1
    video.usage.lastUsed = new Date()
    await video.save()

    logger.info(`Task created: ${task._id} by user ${userId}`)

    // 异步开始处理任务
    videoProcessorService.processTask(task).catch(error => {
      logger.error(`Failed to process task ${task._id}:`, error)
    })

    res.status(201).json({
      success: true,
      data: task,
      message: '任务创建成功，开始处理',
    })
  } catch (error) {
    next(error)
  }
}

// 取消任务
export async function cancelTask(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const task = await Task.findOne({ _id: id, userId })

    if (!task) {
      throw new NotFoundError('任务不存在')
    }

    if (task.status === 'completed' || task.status === 'failed') {
      throw new BadRequestError('任务已完成或失败，无法取消')
    }

    if (task.status === 'cancelled') {
      throw new BadRequestError('任务已被取消')
    }

    // 更新任务状态
    const previousStatus = task.status
    task.status = 'cancelled'
    task.progress = {
      current: task.progress?.current || 0,
      total: 100,
      stage: 'cancelled',
      message: '任务已被用户取消',
    }
    await task.save()

    // 通知处理服务取消任务
    videoProcessorService.cancelTask(id)

    // 通过WebSocket通知客户端
    socketService.sendTaskStatus(userId!, id, 'cancelled')

    logger.info(`Task cancelled: ${task._id}, previous status: ${previousStatus}`)

    res.json({
      success: true,
      message: '任务已取消',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 暂停任务
 * POST /api/v1/tasks/:id/pause
 */
export async function pauseTask(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const task = await Task.findOne({ _id: id, userId })

    if (!task) {
      throw new NotFoundError('任务不存在')
    }

    if (task.status !== 'processing') {
      throw new BadRequestError('只有处理中的任务才能暂停')
    }

    // 通知处理服务暂停任务
    const paused = videoProcessorService.pauseTask(id)

    if (!paused) {
      throw new BadRequestError('任务暂停失败，可能已经暂停或不在处理中')
    }

    logger.info(`Task pause requested: ${task._id}`)

    res.json({
      success: true,
      message: '任务暂停请求已发送',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 恢复任务
 * POST /api/v1/tasks/:id/resume
 */
export async function resumeTask(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const task = await Task.findOne({ _id: id, userId })

    if (!task) {
      throw new NotFoundError('任务不存在')
    }

    if (task.status !== 'paused') {
      throw new BadRequestError('只有暂停中的任务才能恢复')
    }

    // 通知处理服务恢复任务
    const resumed = videoProcessorService.resumeTask(id)

    if (!resumed) {
      throw new BadRequestError('任务恢复失败')
    }

    logger.info(`Task resumed: ${task._id}`)

    res.json({
      success: true,
      message: '任务已恢复',
    })
  } catch (error) {
    next(error)
  }
}

// 删除任务
export async function deleteTask(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const task = await Task.findOne({ _id: id, userId })

    if (!task) {
      throw new NotFoundError('任务不存在')
    }

    // 如果任务正在处理中，先取消
    if (task.status === 'processing' || task.status === 'pending') {
      videoProcessorService.cancelTask(id)
    }

    // 异步清理相关文件
    setImmediate(async () => {
      try {
        await fileCleanupService.cleanupTaskFiles(task._id.toString())
        logger.info(`Task files cleaned up: ${task._id}`)
      } catch (error: any) {
        logger.error(`Failed to cleanup task files: ${task._id}`, error.message)
      }
    })

    // 删除数据库记录
    await task.deleteOne()

    logger.info(`Task deleted: ${task._id}`)

    res.json({
      success: true,
      message: '任务删除成功',
    })
  } catch (error) {
    next(error)
  }
}

// 获取任务统计
export async function getTaskStats(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId

    const total = await Task.countDocuments({ userId })
    const byStatus = await Task.aggregate([
      { $match: { userId: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])

    const recentTasks = await Task.find({ userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('videoId', 'originalFilename thumbnail')

    res.json({
      success: true,
      data: {
        total,
        byStatus,
        recentTasks,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 批量打包下载任务输出
 * POST /api/v1/tasks/batch-download
 *
 * 请求体:
 * {
 *   taskIds: string[],       // 任务ID数组
 *   filename?: string,       // 自定义ZIP文件名
 *   includeMetadata?: boolean // 是否包含元数据
 * }
 */
export async function batchDownload(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { taskIds, filename, includeMetadata = true } = req.body

    if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
      throw new BadRequestError('请提供要下载的任务ID')
    }

    if (taskIds.length > 20) {
      throw new BadRequestError('单次最多下载20个任务')
    }

    logger.info(`Batch download requested: ${taskIds.length} tasks by user ${userId}`)

    const result = await downloadService.batchDownload({
      taskIds,
      userId: userId!,
      filename,
      includeMetadata,
    })

    res.json({
      success: true,
      data: result,
      message: `已打包 ${result.fileCount} 个文件`,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 下载打包文件
 * GET /api/v1/downloads/:filename
 */
export async function downloadFile(req: Request, res: Response, next: NextFunction) {
  try {
    const { filename } = req.params

    // 安全检查：防止路径遍历
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new BadRequestError('无效的文件名')
    }

    const exists = await downloadService.downloadExists(filename)
    if (!exists) {
      throw new NotFoundError('下载文件不存在或已过期')
    }

    const filePath = downloadService.getDownloadPath(filename)
    const stats = fs.statSync(filePath)

    res.setHeader('Content-Type', 'application/zip')
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`)
    res.setHeader('Content-Length', stats.size)

    const fileStream = fs.createReadStream(filePath)
    fileStream.pipe(res)

    // 下载完成后异步删除文件（可选）
    fileStream.on('end', () => {
      // 延迟删除，给用户重试的机会
      setTimeout(async () => {
        try {
          await downloadService.deleteDownload(filename)
        } catch (error) {
          // 忽略错误
        }
      }, 5 * 60 * 1000)  // 5分钟后删除
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 清理过期下载文件（管理员接口）
 * POST /api/v1/downloads/cleanup
 */
export async function cleanupDownloads(req: Request, res: Response, next: NextFunction) {
  try {
    const { maxAgeMinutes = 60 } = req.body

    const deletedCount = await downloadService.cleanupExpiredDownloads(maxAgeMinutes)

    res.json({
      success: true,
      data: { deletedCount },
      message: `已清理 ${deletedCount} 个过期文件`,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取下载统计
 * GET /api/v1/downloads/stats
 */
export async function getDownloadStats(_req: Request, res: Response, next: NextFunction) {
  try {
    const stats = await downloadService.getDownloadStats()

    res.json({
      success: true,
      data: stats,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 下载任务所有输出（打包成ZIP）
 * GET /api/v1/tasks/:id/download-all
 */
export async function downloadTaskOutputs(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    // 获取任务
    const task = await Task.findOne({ _id: id, userId })
    if (!task) {
      throw new NotFoundError('任务不存在')
    }

    if (task.status !== 'completed') {
      throw new BadRequestError('任务尚未完成')
    }

    if (!task.results?.outputs || task.results.outputs.length === 0) {
      throw new BadRequestError('任务没有输出文件')
    }

    // 使用下载服务打包
    const result = await downloadService.batchDownload({
      taskIds: [id],
      userId: userId!,
      filename: `task-${id}-outputs.zip`,
      includeMetadata: true,
    })

    // 获取打包文件路径并流式返回
    const filePath = downloadService.getDownloadPath(result.filename)
    const stats = fs.statSync(filePath)

    res.setHeader('Content-Type', 'application/zip')
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
    res.setHeader('Content-Length', stats.size)

    const fileStream = fs.createReadStream(filePath)
    fileStream.pipe(res)

    // 下载完成后异步删除文件
    fileStream.on('end', () => {
      setTimeout(async () => {
        try {
          await downloadService.deleteDownload(result.filename)
        } catch (error) {
          // 忽略错误
        }
      }, 5 * 60 * 1000)  // 5分钟后删除
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取内置剪辑风格列表（供创建任务时的风格选择器使用）
 */
export async function getEditingStyles(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: listEditingStyles(),
    })
  } catch (error) {
    next(error)
  }
}
