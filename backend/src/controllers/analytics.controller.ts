import { Request, Response, NextFunction } from 'express'
import { Task } from '../models/Task.model'
import { Video } from '../models/Video.model'
import { User } from '../models/User.model'
import { Template } from '../models/Template.model'
import { Music } from '../models/Music.model'
import { Subscription } from '../models/Subscription.model'

/**
 * 获取用户仪表板统计
 */
export async function getDashboardStats(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId

    // 并行获取各项统计
    const [
      totalVideos,
      totalTasks,
      completedTasks,
      processingTasks,
      failedTasks,
      totalStorageUsed,
      user,
    ] = await Promise.all([
      Video.countDocuments({ userId, isDeleted: false }),
      Task.countDocuments({ userId }),
      Task.countDocuments({ userId, status: 'completed' }),
      Task.countDocuments({ userId, status: 'processing' }),
      Task.countDocuments({ userId, status: 'failed' }),
      Video.aggregate([
        { $match: { userId: userId, isDeleted: false } },
        { $group: { _id: null, total: { $sum: '$fileSize' } } },
      ]),
      User.findById(userId).select('quota subscription stats'),
    ])

    // 获取最近7天的任务趋势
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    const tasksTrend = await Task.aggregate([
      {
        $match: {
          userId: userId,
          createdAt: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
          },
          count: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ])

    res.json({
      success: true,
      data: {
        overview: {
          totalVideos,
          totalTasks,
          completedTasks,
          processingTasks,
          failedTasks,
          successRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        },
        storage: {
          used: totalStorageUsed[0]?.total || 0,
          usedGb: ((totalStorageUsed[0]?.total || 0) / (1024 * 1024 * 1024)).toFixed(2),
          limit: user?.quota.storageGb || 1,
          percentage: user
            ? Math.round(((totalStorageUsed[0]?.total || 0) / (user.quota.storageGb * 1024 * 1024 * 1024)) * 100)
            : 0,
        },
        quota: {
          used: user?.quota.usedTasks || 0,
          limit: user?.quota.monthlyTasks || 10,
          remaining: Math.max(0, (user?.quota.monthlyTasks || 10) - (user?.quota.usedTasks || 0)),
          percentage: user
            ? Math.round((user.quota.usedTasks / user.quota.monthlyTasks) * 100)
            : 0,
        },
        subscription: user?.subscription || 'free',
        tasksTrend,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取任务统计
 */
export async function getTaskAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { days = 30 } = req.query

    const startDate = new Date()
    startDate.setDate(startDate.getDate() - Number(days))

    // 按状态统计
    const byStatus = await Task.aggregate([
      { $match: { userId: userId, createdAt: { $gte: startDate } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])

    // 按内容类型统计
    const byContentType = await Task.aggregate([
      { $match: { userId: userId, createdAt: { $gte: startDate } } },
      { $group: { _id: '$contentType', count: { $sum: 1 } } },
    ])

    // 按AI服务统计
    const byAiService = await Task.aggregate([
      { $match: { userId: userId, createdAt: { $gte: startDate } } },
      { $group: { _id: '$config.aiService', count: { $sum: 1 } } },
    ])

    // 处理时间分布
    const processingTimes = await Task.aggregate([
      {
        $match: {
          userId: userId,
          status: 'completed',
          createdAt: { $gte: startDate },
          completedAt: { $exists: true },
        },
      },
      {
        $project: {
          processingTime: {
            $divide: [
              { $subtract: ['$completedAt', '$createdAt'] },
              1000, // 转换为秒
            ],
          },
        },
      },
      {
        $group: {
          _id: null,
          avgTime: { $avg: '$processingTime' },
          minTime: { $min: '$processingTime' },
          maxTime: { $max: '$processingTime' },
        },
      },
    ])

    // 每日任务趋势
    const dailyTrend = await Task.aggregate([
      { $match: { userId: userId, createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ])

    res.json({
      success: true,
      data: {
        byStatus,
        byContentType,
        byAiService,
        processingTime: processingTimes[0] || { avgTime: 0, minTime: 0, maxTime: 0 },
        dailyTrend,
        period: { days: Number(days), startDate, endDate: new Date() },
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取视频统计
 */
export async function getVideoAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { days = 30 } = req.query

    const startDate = new Date()
    startDate.setDate(startDate.getDate() - Number(days))

    // 按内容类型统计
    const byContentType = await Video.aggregate([
      { $match: { userId: userId, isDeleted: false, createdAt: { $gte: startDate } } },
      { $group: { _id: '$contentType', count: { $sum: 1 }, totalSize: { $sum: '$fileSize' } } },
    ])

    // 按格式统计
    const byFormat = await Video.aggregate([
      { $match: { userId: userId, isDeleted: false, createdAt: { $gte: startDate } } },
      { $group: { _id: '$format', count: { $sum: 1 } } },
    ])

    // 视频时长分布
    const durationDistribution = await Video.aggregate([
      { $match: { userId: userId, isDeleted: false, createdAt: { $gte: startDate } } },
      {
        $bucket: {
          groupBy: '$duration',
          boundaries: [0, 60, 300, 600, 1800, 3600, Infinity],
          default: 'other',
          output: { count: { $sum: 1 } },
        },
      },
    ])

    // 上传趋势
    const uploadTrend = await Video.aggregate([
      { $match: { userId: userId, isDeleted: false, createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          totalSize: { $sum: '$fileSize' },
        },
      },
      { $sort: { _id: 1 } },
    ])

    // 使用率最高的视频
    const mostUsedVideos = await Video.find({ userId, isDeleted: false })
      .sort({ 'usage.timesUsed': -1 })
      .limit(10)
      .select('originalFilename duration usage thumbnail')

    res.json({
      success: true,
      data: {
        byContentType,
        byFormat,
        durationDistribution,
        uploadTrend,
        mostUsedVideos,
        period: { days: Number(days), startDate, endDate: new Date() },
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取AI使用统计
 */
export async function getAiUsageAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { days = 30 } = req.query

    const startDate = new Date()
    startDate.setDate(startDate.getDate() - Number(days))

    // 按AI服务统计
    const byService = await Task.aggregate([
      { $match: { userId: userId, createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: '$config.aiService',
          count: { $sum: 1 },
          totalTokens: { $sum: '$cost.aiTokens' },
          totalCost: { $sum: '$cost.aiCost' },
        },
      },
    ])

    // 按AI模型统计
    const byModel = await Task.aggregate([
      { $match: { userId: userId, createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: '$config.aiModel',
          count: { $sum: 1 },
          totalTokens: { $sum: '$cost.aiTokens' },
        },
      },
    ])

    // 每日Token使用趋势
    const tokenTrend = await Task.aggregate([
      { $match: { userId: userId, createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          tokens: { $sum: '$cost.aiTokens' },
          cost: { $sum: '$cost.aiCost' },
        },
      },
      { $sort: { _id: 1 } },
    ])

    // 总计
    const totals = await Task.aggregate([
      { $match: { userId: userId, createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: null,
          totalTokens: { $sum: '$cost.aiTokens' },
          totalCost: { $sum: '$cost.aiCost' },
          avgTokensPerTask: { $avg: '$cost.aiTokens' },
        },
      },
    ])

    res.json({
      success: true,
      data: {
        byService,
        byModel,
        tokenTrend,
        totals: totals[0] || { totalTokens: 0, totalCost: 0, avgTokensPerTask: 0 },
        period: { days: Number(days), startDate, endDate: new Date() },
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取成本分析
 */
export async function getCostAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { days = 30 } = req.query

    const startDate = new Date()
    startDate.setDate(startDate.getDate() - Number(days))

    // 成本汇总
    const costSummary = await Task.aggregate([
      { $match: { userId: userId, status: 'completed', createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: null,
          totalAiCost: { $sum: '$cost.aiCost' },
          totalProcessingTime: { $sum: '$cost.processingTime' },
          totalStorageUsed: { $sum: '$cost.storageUsed' },
          taskCount: { $sum: 1 },
        },
      },
    ])

    // 每日成本趋势
    const dailyCost = await Task.aggregate([
      { $match: { userId: userId, status: 'completed', createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          aiCost: { $sum: '$cost.aiCost' },
          taskCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ])

    // 按内容类型的成本分布
    const costByContentType = await Task.aggregate([
      { $match: { userId: userId, status: 'completed', createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: '$contentType',
          totalCost: { $sum: '$cost.aiCost' },
          avgCost: { $avg: '$cost.aiCost' },
          count: { $sum: 1 },
        },
      },
    ])

    res.json({
      success: true,
      data: {
        summary: costSummary[0] || {
          totalAiCost: 0,
          totalProcessingTime: 0,
          totalStorageUsed: 0,
          taskCount: 0,
        },
        dailyCost,
        costByContentType,
        period: { days: Number(days), startDate, endDate: new Date() },
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取系统统计（管理员）
 */
export async function getSystemStats(_req: Request, res: Response, next: NextFunction) {
  try {
    // 这里应该有管理员权限检查
    const [
      totalUsers,
      totalVideos,
      totalTasks,
      totalTemplates,
      totalMusic,
      activeSubscriptions,
    ] = await Promise.all([
      User.countDocuments(),
      Video.countDocuments({ isDeleted: false }),
      Task.countDocuments(),
      Template.countDocuments({ isPublic: true }),
      Music.countDocuments({ isActive: true }),
      Subscription.countDocuments({ status: 'active' }),
    ])

    // 订阅分布
    const subscriptionDistribution = await Subscription.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$planCode', count: { $sum: 1 } } },
    ])

    // 最近注册用户数
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
    const newUsersThisWeek = await User.countDocuments({
      createdAt: { $gte: sevenDaysAgo },
    })

    // 活跃用户（7天内有任务）
    const activeUsers = await Task.distinct('userId', {
      createdAt: { $gte: sevenDaysAgo },
    })

    res.json({
      success: true,
      data: {
        overview: {
          totalUsers,
          totalVideos,
          totalTasks,
          totalTemplates,
          totalMusic,
          activeSubscriptions,
        },
        users: {
          newThisWeek: newUsersThisWeek,
          activeThisWeek: activeUsers.length,
        },
        subscriptionDistribution,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 导出统计报告
 */
export async function exportAnalyticsReport(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { format = 'json', days = 30 } = req.query

    const startDate = new Date()
    startDate.setDate(startDate.getDate() - Number(days))

    // 收集所有统计数据
    const [tasks, videos, user] = await Promise.all([
      Task.find({ userId, createdAt: { $gte: startDate } })
        .select('name status contentType config.aiService cost createdAt completedAt'),
      Video.find({ userId, isDeleted: false, createdAt: { $gte: startDate } })
        .select('originalFilename duration fileSize contentType usage createdAt'),
      User.findById(userId).select('username email quota subscription stats'),
    ])

    const report = {
      generatedAt: new Date(),
      period: { days: Number(days), startDate, endDate: new Date() },
      user: {
        username: user?.username,
        subscription: user?.subscription,
        quota: user?.quota,
        stats: user?.stats,
      },
      tasks: {
        total: tasks.length,
        completed: tasks.filter(t => t.status === 'completed').length,
        failed: tasks.filter(t => t.status === 'failed').length,
        details: tasks,
      },
      videos: {
        total: videos.length,
        totalSize: videos.reduce((sum, v) => sum + v.fileSize, 0),
        details: videos,
      },
    }

    if (format === 'csv') {
      // 简单CSV导出
      const csvLines = [
        'Type,Name,Status,Date',
        ...tasks.map(t => `Task,${t.name},${t.status},${t.createdAt}`),
        ...videos.map(v => `Video,${v.originalFilename},ready,${v.uploadedAt}`),
      ]
      res.setHeader('Content-Type', 'text/csv')
      res.setHeader('Content-Disposition', `attachment; filename=analytics-report-${Date.now()}.csv`)
      res.send(csvLines.join('\n'))
    } else {
      res.json({
        success: true,
        data: report,
      })
    }
  } catch (error) {
    next(error)
  }
}
