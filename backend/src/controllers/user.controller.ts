import { Request, Response, NextFunction } from 'express'
import { User } from '../models/User.model'
import { NotFoundError } from '../middleware/errorHandler'
import { logger } from '../utils/logger'

// 获取当前用户信息
export async function getCurrentUser(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId

    const user = await User.findById(userId)
    
    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    res.json({
      success: true,
      data: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        subscription: user.subscription,
        quota: user.quota,
        preferences: user.preferences,
        stats: user.stats,
        points: user.points,
        createdAt: user.createdAt,
      },
    })
  } catch (error) {
    next(error)
  }
}

// 更新用户资料
export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const updates = req.body

    const user = await User.findById(userId)
    
    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    // 更新允许的字段
    if (updates.username) user.username = updates.username
    if (updates.avatar) user.avatar = updates.avatar
    if (updates.preferences) {
      user.preferences = { ...user.preferences, ...updates.preferences }
    }

    await user.save()

    logger.info(`User profile updated: ${user.email}`)

    res.json({
      success: true,
      data: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        preferences: user.preferences,
      },
      message: '资料更新成功',
    })
  } catch (error) {
    next(error)
  }
}

// 更新AI密钥
export async function updateAiKeys(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { openai, claude, qwen } = req.body

    const user = await User.findById(userId)
    
    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    // TODO: 加密存储AI密钥
    user.aiKeys = {
      openai: openai || user.aiKeys?.openai,
      claude: claude || user.aiKeys?.claude,
      qwen: qwen || user.aiKeys?.qwen,
    }

    await user.save()

    logger.info(`AI keys updated for user: ${user.email}`)

    res.json({
      success: true,
      message: 'AI密钥更新成功',
    })
  } catch (error) {
    next(error)
  }
}

// 获取用户统计信息
export async function getUserStats(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId

    const user = await User.findById(userId)
    
    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    res.json({
      success: true,
      data: {
        overview: {
          totalTasks: user.stats.totalTasks,
          totalVideos: user.stats.totalVideosProcessed,
          totalStorage: user.stats.totalStorageUsed,
          totalCost: user.stats.totalAiCost,
        },
        monthly: {
          tasks: user.quota.usedTasks,
          tasksLimit: user.quota.monthlyTasks,
          storage: user.quota.usedStorageGb,
          storageLimit: user.quota.storageGb,
        },
        subscription: {
          plan: user.subscription.plan,
          status: user.subscription.status,
          expiresAt: user.subscription.expiresAt,
        },
      },
    })
  } catch (error) {
    next(error)
  }
}
