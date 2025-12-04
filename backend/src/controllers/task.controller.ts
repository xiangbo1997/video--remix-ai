import { Request, Response, NextFunction } from 'express'
import { Task } from '../models/Task.model'
import { Video } from '../models/Video.model'
import { User } from '../models/User.model'
import { AIModel } from '../models/AIModel.model'
import { NotFoundError, BadRequestError, QuotaExceededError } from '../middleware/errorHandler'
import { logger } from '../utils/logger'
import { videoProcessorService } from '../services/video-processor.service'
import { costCalculatorService } from '../services/cost-calculator.service'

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
      temperature: config.temperature || 0.7,
      highlightCount: config.highlightCount || 5,
      transitionStyle: config.transitionStyle || 'fade',
      musicEnabled: config.musicEnabled || false,
      musicId: config.musicId,
      subtitleEnabled: config.subtitleEnabled !== false,
      watermarkEnabled: config.watermarkEnabled || false,
    }
    
    logger.info(`🔍 [createTask] Task config before save:`, JSON.stringify(taskConfig, null, 2))
    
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

    task.status = 'cancelled'
    await task.save()

    logger.info(`Task cancelled: ${task._id}`)

    // TODO: 通知处理服务取消任务

    res.json({
      success: true,
      message: '任务已取消',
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

    await task.deleteOne()

    logger.info(`Task deleted: ${task._id}`)

    // TODO: 删除相关文件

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

// 估算任务成本
export async function estimateTaskCost(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { modelId, videoDuration, outputRatios, contentType, enableTTS } = req.body

    // 验证必填参数
    if (!modelId || !videoDuration || !outputRatios || !contentType) {
      throw new BadRequestError('缺少必填参数')
    }

    // 获取AI模型信息
    const aiModel = await AIModel.findOne({ _id: modelId, userId })
    if (!aiModel) {
      throw new NotFoundError('AI模型不存在')
    }

    // 计算成本
    const estimate = await costCalculatorService.estimateTaskCost(
      aiModel.modelId,
      aiModel.provider,
      {
        videoDuration,
        outputRatios,
        contentType,
        enableTTS,
      }
    )

    res.json({
      success: true,
      data: estimate,
    })
  } catch (error) {
    next(error)
  }
}
