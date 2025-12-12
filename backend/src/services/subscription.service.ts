import { User, IUser } from '../models/User.model'
import { logger } from '../utils/logger'

/**
 * 订阅计划配置
 */
export const SUBSCRIPTION_PLANS = {
  free: {
    name: '免费版',
    price: 0,
    monthlyTasks: 3,
    storageGb: 5,
    maxVideoLength: 300, // 5分钟
    maxFileSize: 500, // 500MB
    features: ['基础视频分析', '3次/月任务', '5GB存储'],
    aiModels: ['ollama'],
  },
  basic: {
    name: '基础版',
    price: 29,
    monthlyTasks: 30,
    storageGb: 50,
    maxVideoLength: 1800, // 30分钟
    maxFileSize: 2048, // 2GB
    features: ['智能视频分析', '30次/月任务', '50GB存储', '优先处理'],
    aiModels: ['ollama', 'deepseek', 'qwen'],
  },
  pro: {
    name: '专业版',
    price: 99,
    monthlyTasks: 100,
    storageGb: 200,
    maxVideoLength: 7200, // 2小时
    maxFileSize: 5120, // 5GB
    features: ['全部AI模型', '100次/月任务', '200GB存储', '优先处理', '高清输出', 'API访问'],
    aiModels: ['ollama', 'deepseek', 'qwen', 'claude', 'openai', 'gemini'],
  },
  enterprise: {
    name: '企业版',
    price: 299,
    monthlyTasks: -1, // 无限制
    storageGb: 1000,
    maxVideoLength: -1, // 无限制
    maxFileSize: 10240, // 10GB
    features: ['无限任务', '1TB存储', '专属客服', '自定义功能', 'SLA保障'],
    aiModels: ['ollama', 'deepseek', 'qwen', 'claude', 'openai', 'gemini'],
  },
} as const

export type PlanType = keyof typeof SUBSCRIPTION_PLANS

/**
 * 订阅服务类
 */
export class SubscriptionService {
  /**
   * 获取所有可用计划
   */
  getAvailablePlans() {
    return Object.entries(SUBSCRIPTION_PLANS).map(([key, plan]) => ({
      id: key,
      ...plan,
    }))
  }

  /**
   * 获取用户当前订阅信息
   */
  async getUserSubscription(userId: string) {
    const user = await User.findById(userId)
    if (!user) {
      throw new Error('用户不存在')
    }

    const plan = SUBSCRIPTION_PLANS[user.subscription.plan as PlanType]

    return {
      currentPlan: {
        id: user.subscription.plan,
        ...plan,
      },
      status: user.subscription.status,
      startedAt: user.subscription.startedAt,
      expiresAt: user.subscription.expiresAt,
      autoRenew: user.subscription.autoRenew,
      quota: {
        tasks: {
          used: user.quota.usedTasks,
          limit: user.quota.monthlyTasks,
          remaining: user.quota.monthlyTasks - user.quota.usedTasks,
        },
        storage: {
          used: user.quota.usedStorageGb,
          limit: user.quota.storageGb,
          remaining: user.quota.storageGb - user.quota.usedStorageGb,
        },
        resetDate: user.quota.resetDate,
      },
    }
  }

  /**
   * 升级/变更订阅计划
   */
  async changePlan(userId: string, newPlan: PlanType, paymentInfo?: {
    paymentMethod: string
    transactionId?: string
  }) {
    const user = await User.findById(userId)
    if (!user) {
      throw new Error('用户不存在')
    }

    const currentPlan = user.subscription.plan as PlanType
    const planConfig = SUBSCRIPTION_PLANS[newPlan]

    if (!planConfig) {
      throw new Error('无效的订阅计划')
    }

    // 计算价格差异（升级/降级）
    const currentPrice = SUBSCRIPTION_PLANS[currentPlan].price
    const newPrice = planConfig.price
    const isUpgrade = newPrice > currentPrice

    // 更新订阅信息
    const now = new Date()
    const expiresAt = new Date(now)
    expiresAt.setMonth(expiresAt.getMonth() + 1)

    user.subscription = {
      plan: newPlan,
      status: 'active',
      startedAt: now,
      expiresAt: expiresAt,
      autoRenew: true,
      paymentMethod: paymentInfo?.paymentMethod || user.subscription.paymentMethod,
    }

    // 更新配额
    user.quota = {
      monthlyTasks: planConfig.monthlyTasks === -1 ? 999999 : planConfig.monthlyTasks,
      usedTasks: 0, // 重置已用任务数
      storageGb: planConfig.storageGb,
      usedStorageGb: user.quota.usedStorageGb, // 保留已用存储
      resetDate: expiresAt,
    }

    await user.save()

    logger.info(`用户 ${user.email} 订阅变更: ${currentPlan} -> ${newPlan}`)

    return {
      success: true,
      message: isUpgrade ? '订阅升级成功' : '订阅变更成功',
      subscription: {
        plan: newPlan,
        status: 'active',
        startedAt: now,
        expiresAt: expiresAt,
      },
      quota: user.quota,
    }
  }

  /**
   * 取消订阅
   */
  async cancelSubscription(userId: string, reason?: string) {
    const user = await User.findById(userId)
    if (!user) {
      throw new Error('用户不存在')
    }

    if (user.subscription.plan === 'free') {
      throw new Error('免费计划无需取消')
    }

    // 取消自动续费，但保留当前周期的服务
    user.subscription.autoRenew = false
    user.subscription.status = 'cancelled'

    await user.save()

    logger.info(`用户 ${user.email} 取消订阅，原因: ${reason || '未提供'}`)

    return {
      success: true,
      message: '订阅已取消，当前周期结束前仍可使用所有功能',
      expiresAt: user.subscription.expiresAt,
    }
  }

  /**
   * 恢复订阅
   */
  async resumeSubscription(userId: string) {
    const user = await User.findById(userId)
    if (!user) {
      throw new Error('用户不存在')
    }

    if (user.subscription.status !== 'cancelled') {
      throw new Error('订阅状态无法恢复')
    }

    user.subscription.autoRenew = true
    user.subscription.status = 'active'

    await user.save()

    logger.info(`用户 ${user.email} 恢复订阅`)

    return {
      success: true,
      message: '订阅已恢复',
    }
  }

  /**
   * 检查用户配额
   */
  async checkQuota(userId: string, type: 'task' | 'storage', amount: number = 1) {
    const user = await User.findById(userId)
    if (!user) {
      throw new Error('用户不存在')
    }

    // 检查订阅是否过期
    if (user.subscription.expiresAt && new Date() > user.subscription.expiresAt) {
      // 过期后降级到免费版
      await this.downgradeToFree(userId)
      throw new Error('订阅已过期，已降级为免费版')
    }

    if (type === 'task') {
      const remaining = user.quota.monthlyTasks - user.quota.usedTasks
      if (remaining < amount && user.quota.monthlyTasks !== 999999) {
        return {
          allowed: false,
          reason: `本月任务配额已用完 (${user.quota.usedTasks}/${user.quota.monthlyTasks})`,
          remaining: remaining,
        }
      }
    } else if (type === 'storage') {
      const remaining = user.quota.storageGb - user.quota.usedStorageGb
      if (remaining < amount) {
        return {
          allowed: false,
          reason: `存储空间不足 (已用 ${user.quota.usedStorageGb}GB / ${user.quota.storageGb}GB)`,
          remaining: remaining,
        }
      }
    }

    return {
      allowed: true,
      remaining: type === 'task'
        ? user.quota.monthlyTasks - user.quota.usedTasks
        : user.quota.storageGb - user.quota.usedStorageGb,
    }
  }

  /**
   * 消耗配额
   */
  async consumeQuota(userId: string, type: 'task' | 'storage', amount: number = 1) {
    const user = await User.findById(userId)
    if (!user) {
      throw new Error('用户不存在')
    }

    if (type === 'task') {
      user.quota.usedTasks += amount
      user.stats.totalTasks += amount
    } else if (type === 'storage') {
      user.quota.usedStorageGb += amount
      user.stats.totalStorageUsed += amount
    }

    await user.save()

    return {
      success: true,
      quota: user.quota,
    }
  }

  /**
   * 重置月度配额（定时任务调用）
   */
  async resetMonthlyQuota(userId: string) {
    const user = await User.findById(userId)
    if (!user) {
      throw new Error('用户不存在')
    }

    const plan = SUBSCRIPTION_PLANS[user.subscription.plan as PlanType]

    user.quota.usedTasks = 0
    user.quota.monthlyTasks = plan.monthlyTasks === -1 ? 999999 : plan.monthlyTasks

    const nextResetDate = new Date()
    nextResetDate.setMonth(nextResetDate.getMonth() + 1)
    user.quota.resetDate = nextResetDate

    await user.save()

    logger.info(`用户 ${user.email} 月度配额已重置`)

    return {
      success: true,
      quota: user.quota,
    }
  }

  /**
   * 降级到免费版
   */
  private async downgradeToFree(userId: string) {
    const user = await User.findById(userId)
    if (!user) return

    const freePlan = SUBSCRIPTION_PLANS.free

    user.subscription = {
      plan: 'free',
      status: 'active',
      autoRenew: false,
    }

    user.quota = {
      monthlyTasks: freePlan.monthlyTasks,
      usedTasks: 0,
      storageGb: freePlan.storageGb,
      usedStorageGb: user.quota.usedStorageGb,
      resetDate: new Date(),
    }

    await user.save()

    logger.info(`用户 ${user.email} 已降级为免费版`)
  }

  /**
   * 获取订阅统计（管理员用）
   */
  async getSubscriptionStats() {
    const stats = await User.aggregate([
      {
        $group: {
          _id: '$subscription.plan',
          count: { $sum: 1 },
          totalRevenue: { $sum: '$stats.totalAiCost' },
        },
      },
    ])

    const planStats = stats.reduce((acc, stat) => {
      acc[stat._id] = {
        count: stat.count,
        revenue: stat.totalRevenue,
      }
      return acc
    }, {} as Record<string, { count: number; revenue: number }>)

    return {
      plans: planStats,
      total: stats.reduce((sum, s) => sum + s.count, 0),
    }
  }

  /**
   * 检查用户是否有权限使用指定AI模型
   */
  async canUseAiModel(userId: string, modelId: string): Promise<boolean> {
    const user = await User.findById(userId)
    if (!user) return false

    const plan = SUBSCRIPTION_PLANS[user.subscription.plan as PlanType]

    // 检查模型是否在计划允许范围内
    const modelProvider = modelId.split('-')[0].toLowerCase()
    return plan.aiModels.includes(modelProvider as any)
  }
}

export const subscriptionService = new SubscriptionService()
