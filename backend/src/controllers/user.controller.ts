import { Request, Response, NextFunction } from 'express'
import { User } from '../models/User.model'
import { NotFoundError, BadRequestError } from '../middleware/errorHandler'
import { logger } from '../utils/logger'
import { encrypt, decrypt, maskSensitive } from '../utils/encryption'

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

// 修改密码（需验证当前密码，pre-save 钩子自动加密）
export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { currentPassword, newPassword } = req.body

    const user = await User.findById(userId).select('+password')

    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    const isMatch = await user.comparePassword(currentPassword)
    if (!isMatch) {
      throw new BadRequestError('当前密码不正确')
    }

    user.password = newPassword
    await user.save()

    logger.info(`User password changed: ${user.email}`)

    res.json({
      success: true,
      message: '密码修改成功',
    })
  } catch (error) {
    next(error)
  }
}

// 更新AI密钥（加密存储）
export async function updateAiKeys(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { openai, claude, qwen, deepseek, gemini } = req.body

    const user = await User.findById(userId)

    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    // 加密存储AI密钥
    const encryptedKeys: Record<string, string> = {}

    if (openai !== undefined) {
      encryptedKeys.openai = openai ? encrypt(openai) : ''
    } else if (user.aiKeys?.openai) {
      encryptedKeys.openai = user.aiKeys.openai
    }

    if (claude !== undefined) {
      encryptedKeys.claude = claude ? encrypt(claude) : ''
    } else if (user.aiKeys?.claude) {
      encryptedKeys.claude = user.aiKeys.claude
    }

    if (qwen !== undefined) {
      encryptedKeys.qwen = qwen ? encrypt(qwen) : ''
    } else if (user.aiKeys?.qwen) {
      encryptedKeys.qwen = user.aiKeys.qwen
    }

    if (deepseek !== undefined) {
      encryptedKeys.deepseek = deepseek ? encrypt(deepseek) : ''
    } else if (user.aiKeys?.deepseek) {
      encryptedKeys.deepseek = user.aiKeys.deepseek
    }

    if (gemini !== undefined) {
      encryptedKeys.gemini = gemini ? encrypt(gemini) : ''
    } else if (user.aiKeys?.gemini) {
      encryptedKeys.gemini = user.aiKeys.gemini
    }

    user.aiKeys = encryptedKeys as any
    await user.save()

    logger.info(`AI keys updated (encrypted) for user: ${user.email}`)

    res.json({
      success: true,
      message: 'AI密钥更新成功（已加密存储）',
      data: {
        // 返回掩码后的密钥用于显示
        openai: encryptedKeys.openai ? maskSensitive(decrypt(encryptedKeys.openai)) : null,
        claude: encryptedKeys.claude ? maskSensitive(decrypt(encryptedKeys.claude)) : null,
        qwen: encryptedKeys.qwen ? maskSensitive(decrypt(encryptedKeys.qwen)) : null,
        deepseek: encryptedKeys.deepseek ? maskSensitive(decrypt(encryptedKeys.deepseek)) : null,
        gemini: encryptedKeys.gemini ? maskSensitive(decrypt(encryptedKeys.gemini)) : null,
      }
    })
  } catch (error) {
    next(error)
  }
}

// 获取用户AI密钥（掩码显示）
export async function getAiKeys(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId

    const user = await User.findById(userId)

    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    // 返回掩码后的密钥
    const maskedKeys: Record<string, string | null> = {
      openai: null,
      claude: null,
      qwen: null,
      deepseek: null,
      gemini: null,
    }

    if (user.aiKeys) {
      if (user.aiKeys.openai) {
        maskedKeys.openai = maskSensitive(decrypt(user.aiKeys.openai))
      }
      if (user.aiKeys.claude) {
        maskedKeys.claude = maskSensitive(decrypt(user.aiKeys.claude))
      }
      if (user.aiKeys.qwen) {
        maskedKeys.qwen = maskSensitive(decrypt(user.aiKeys.qwen))
      }
      if ((user.aiKeys as any).deepseek) {
        maskedKeys.deepseek = maskSensitive(decrypt((user.aiKeys as any).deepseek))
      }
      if ((user.aiKeys as any).gemini) {
        maskedKeys.gemini = maskSensitive(decrypt((user.aiKeys as any).gemini))
      }
    }

    res.json({
      success: true,
      data: maskedKeys,
    })
  } catch (error) {
    next(error)
  }
}

// 删除指定的AI密钥
export async function deleteAiKey(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { provider } = req.params

    const validProviders = ['openai', 'claude', 'qwen', 'deepseek', 'gemini']
    if (!validProviders.includes(provider)) {
      throw new BadRequestError('无效的AI提供商')
    }

    const user = await User.findById(userId)

    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    if (user.aiKeys) {
      (user.aiKeys as any)[provider] = ''
    }
    await user.save()

    logger.info(`AI key deleted for provider ${provider}, user: ${user.email}`)

    res.json({
      success: true,
      message: `${provider} 密钥已删除`,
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
