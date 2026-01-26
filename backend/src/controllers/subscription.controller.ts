import { Request, Response, NextFunction } from 'express'
import { Subscription, SubscriptionPlan } from '../models/Subscription.model'
import { User } from '../models/User.model'
import { NotFoundError, BadRequestError } from '../middleware/errorHandler'
import { logger } from '../utils/logger'

/**
 * 比较计划等级
 * @returns -1 if plan1 < plan2, 0 if equal, 1 if plan1 > plan2
 */
function comparePlans(plan1: string, plan2: string): number {
  const planOrder = ['free', 'basic', 'pro', 'enterprise']
  const index1 = planOrder.indexOf(plan1)
  const index2 = planOrder.indexOf(plan2)
  return index1 - index2
}

/**
 * 获取所有订阅计划
 */
export async function getPlans(_req: Request, res: Response, next: NextFunction) {
  try {
    const plans = await SubscriptionPlan.find({ isActive: true })
      .sort({ sortOrder: 1 })

    res.json({
      success: true,
      data: plans,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取单个订阅计划详情
 */
export async function getPlan(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params

    const plan = await SubscriptionPlan.findById(id)

    if (!plan || !plan.isActive) {
      throw new NotFoundError('订阅计划不存在')
    }

    res.json({
      success: true,
      data: plan,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取当前用户的订阅信息
 */
export async function getCurrentSubscription(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user?.userId

    const subscription = await Subscription.findOne({
      userId,
      status: { $in: ['active', 'trialing'] },
    }).populate('planId')

    if (!subscription) {
      // 返回免费计划
      const freePlan = await SubscriptionPlan.findOne({ code: 'free' })
      res.json({
        success: true,
        data: {
          plan: freePlan,
          subscription: null,
          isFreePlan: true,
        },
      })
      return
    }

    res.json({
      success: true,
      data: {
        plan: subscription.planId,
        subscription,
        isFreePlan: subscription.planCode === 'free',
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 创建订阅（订阅新计划）
 */
export async function createSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { planId, billingCycle = 'monthly', paymentProvider = 'manual' } = req.body

    // 验证计划存在
    const plan = await SubscriptionPlan.findById(planId)
    if (!plan || !plan.isActive) {
      throw new NotFoundError('订阅计划不存在')
    }

    // 检查是否已有活跃订阅
    const existingSubscription = await Subscription.findOne({
      userId,
      status: { $in: ['active', 'trialing'] },
    })

    if (existingSubscription) {
      throw new BadRequestError('您已有活跃的订阅，请先取消当前订阅或选择升级')
    }

    // 计算订阅时间
    const startDate = new Date()
    const endDate = new Date()
    if (billingCycle === 'yearly') {
      endDate.setFullYear(endDate.getFullYear() + 1)
    } else {
      endDate.setMonth(endDate.getMonth() + 1)
    }

    // 计算价格
    const amount = billingCycle === 'yearly' ? plan.price.yearly : plan.price.monthly

    // 创建订阅
    const subscription = new Subscription({
      userId,
      planId: plan._id,
      planCode: plan.code,
      status: amount === 0 ? 'active' : 'active', // 实际项目中付费计划应该等待支付确认
      billingCycle,
      startDate,
      endDate,
      payment: {
        provider: paymentProvider,
        amount,
        currency: plan.price.currency,
        lastPaymentDate: new Date(),
        nextPaymentDate: endDate,
      },
      autoRenew: true,
      history: [
        {
          action: 'created',
          toPlan: plan.code,
          date: new Date(),
        },
      ],
    })

    await subscription.save()

    // 更新用户配额
    const user = await User.findById(userId)
    if (user) {
      user.subscription.plan = plan.code as any
      user.quota.monthlyTasks = plan.limits.monthlyTasks
      user.quota.storageGb = plan.limits.maxStorageGb
      await user.save()
    }

    logger.info(`Subscription created: ${subscription._id} for user ${userId}, plan: ${plan.code}`)

    res.status(201).json({
      success: true,
      data: subscription,
      message: '订阅创建成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 升级/降级订阅
 */
export async function changeSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { planId, billingCycle } = req.body

    // 验证新计划
    const newPlan = await SubscriptionPlan.findById(planId)
    if (!newPlan || !newPlan.isActive) {
      throw new NotFoundError('订阅计划不存在')
    }

    // 获取当前订阅
    const currentSubscription = await Subscription.findOne({
      userId,
      status: { $in: ['active', 'trialing'] },
    }).populate('planId')

    if (!currentSubscription) {
      throw new BadRequestError('您没有活跃的订阅')
    }

    const oldPlanCode = currentSubscription.planCode
    const isUpgrade = comparePlans(oldPlanCode, newPlan.code) < 0

    // 更新订阅
    currentSubscription.planId = newPlan._id as any
    currentSubscription.planCode = newPlan.code
    if (billingCycle) {
      currentSubscription.billingCycle = billingCycle
    }

    // 记录历史
    currentSubscription.history.push({
      action: isUpgrade ? 'upgraded' : 'downgraded',
      fromPlan: oldPlanCode,
      toPlan: newPlan.code,
      date: new Date(),
    })

    await currentSubscription.save()

    // 更新用户配额
    const user = await User.findById(userId)
    if (user) {
      user.subscription.plan = newPlan.code as any
      user.quota.monthlyTasks = newPlan.limits.monthlyTasks
      user.quota.storageGb = newPlan.limits.maxStorageGb
      await user.save()
    }

    logger.info(`Subscription changed: ${currentSubscription._id}, from ${oldPlanCode} to ${newPlan.code}`)

    res.json({
      success: true,
      data: currentSubscription,
      message: isUpgrade ? '订阅升级成功' : '订阅降级成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 取消订阅
 */
export async function cancelSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { reason } = req.body

    const subscription = await Subscription.findOne({
      userId,
      status: { $in: ['active', 'trialing'] },
    })

    if (!subscription) {
      throw new BadRequestError('您没有活跃的订阅')
    }

    // 更新状态
    subscription.status = 'cancelled'
    subscription.cancelledAt = new Date()
    subscription.autoRenew = false

    // 记录历史
    subscription.history.push({
      action: 'cancelled',
      fromPlan: subscription.planCode,
      date: new Date(),
      reason,
    })

    await subscription.save()

    // 在订阅期结束时降级到免费计划（这里简化处理，实际可以保留到期结束）
    const user = await User.findById(userId)
    if (user) {
      const freePlan = await SubscriptionPlan.findOne({ code: 'free' })
      if (freePlan) {
        user.subscription.plan = 'free'
        user.quota.monthlyTasks = freePlan.limits.monthlyTasks
        user.quota.storageGb = freePlan.limits.maxStorageGb
        await user.save()
      }
    }

    logger.info(`Subscription cancelled: ${subscription._id} for user ${userId}`)

    res.json({
      success: true,
      message: '订阅已取消',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 恢复已取消的订阅
 */
export async function resumeSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId

    const subscription = await Subscription.findOne({
      userId,
      status: 'cancelled',
      endDate: { $gt: new Date() }, // 还未到期
    })

    if (!subscription) {
      throw new BadRequestError('没有可恢复的订阅')
    }

    // 恢复订阅
    subscription.status = 'active'
    subscription.cancelledAt = undefined
    subscription.autoRenew = true

    subscription.history.push({
      action: 'renewed',
      toPlan: subscription.planCode,
      date: new Date(),
      reason: '用户恢复订阅',
    })

    await subscription.save()

    // 恢复用户配额
    const plan = await SubscriptionPlan.findById(subscription.planId)
    if (plan) {
      const user = await User.findById(userId)
      if (user) {
        user.subscription.plan = plan.code as any
        user.quota.monthlyTasks = plan.limits.monthlyTasks
        user.quota.storageGb = plan.limits.maxStorageGb
        await user.save()
      }
    }

    logger.info(`Subscription resumed: ${subscription._id} for user ${userId}`)

    res.json({
      success: true,
      data: subscription,
      message: '订阅已恢复',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取订阅历史
 */
export async function getSubscriptionHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { page = 1, limit = 20 } = req.query

    const subscriptions = await Subscription.find({ userId })
      .populate('planId')
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))

    const total = await Subscription.countDocuments({ userId })

    res.json({
      success: true,
      data: {
        subscriptions,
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

/**
 * 检查功能是否可用（基于订阅）
 */
export async function checkFeature(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { feature } = req.params

    const subscription = await Subscription.findOne({
      userId,
      status: { $in: ['active', 'trialing'] },
    }).populate('planId')

    let plan: any
    if (subscription) {
      plan = subscription.planId
    } else {
      plan = await SubscriptionPlan.findOne({ code: 'free' })
    }

    if (!plan) {
      throw new NotFoundError('无法获取订阅计划')
    }

    // 检查特定功能
    let isAvailable = false
    let limit: any = null

    switch (feature) {
      case 'watermark_free':
        isAvailable = plan.limits.watermarkFree
        break
      case 'priority_processing':
        isAvailable = plan.limits.priorityProcessing
        break
      case 'custom_templates':
        isAvailable = plan.limits.customTemplates
        break
      case 'api_access':
        isAvailable = plan.limits.apiAccess
        break
      case 'monthly_tasks':
        isAvailable = true
        limit = plan.limits.monthlyTasks
        break
      case 'max_storage':
        isAvailable = true
        limit = plan.limits.maxStorageGb
        break
      case 'max_video_duration':
        isAvailable = true
        limit = plan.limits.maxVideoDuration
        break
      case 'ai_models':
        isAvailable = true
        limit = plan.limits.aiModels
        break
      default:
        isAvailable = plan.features.includes(feature)
    }

    res.json({
      success: true,
      data: {
        feature,
        isAvailable,
        limit,
        planCode: plan.code,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 初始化默认订阅计划（种子数据）
 */
export async function initDefaultPlans() {
  const defaultPlans = [
    {
      name: '免费版',
      code: 'free',
      description: '适合个人用户体验',
      price: { monthly: 0, yearly: 0, currency: 'CNY' },
      limits: {
        monthlyTasks: 10,
        maxVideoDuration: 5,
        maxStorageGb: 1,
        maxVideoSize: 200,
        outputFormats: ['9:16'],
        aiModels: ['ollama'],
        watermarkFree: false,
        priorityProcessing: false,
        customTemplates: false,
        apiAccess: false,
      },
      features: ['基础视频剪辑', '标准AI分析', '社区支持'],
      sortOrder: 0,
    },
    {
      name: '基础版',
      code: 'basic',
      description: '适合内容创作者',
      price: { monthly: 29, yearly: 290, currency: 'CNY' },
      limits: {
        monthlyTasks: 50,
        maxVideoDuration: 15,
        maxStorageGb: 10,
        maxVideoSize: 500,
        outputFormats: ['9:16', '16:9', '1:1'],
        aiModels: ['ollama', 'openai'],
        watermarkFree: true,
        priorityProcessing: false,
        customTemplates: true,
        apiAccess: false,
      },
      features: ['无水印导出', '多种输出比例', '自定义模板', '邮件支持'],
      sortOrder: 1,
    },
    {
      name: '专业版',
      code: 'pro',
      description: '适合专业创作者和小团队',
      price: { monthly: 99, yearly: 990, currency: 'CNY' },
      limits: {
        monthlyTasks: 200,
        maxVideoDuration: 60,
        maxStorageGb: 50,
        maxVideoSize: 2000,
        outputFormats: ['9:16', '16:9', '1:1', '4:5'],
        aiModels: ['ollama', 'openai', 'claude', 'qwen'],
        watermarkFree: true,
        priorityProcessing: true,
        customTemplates: true,
        apiAccess: true,
      },
      features: ['优先处理', '全部AI模型', 'API访问', '高级模板', '优先支持'],
      sortOrder: 2,
    },
    {
      name: '企业版',
      code: 'enterprise',
      description: '适合企业和大型团队',
      price: { monthly: 499, yearly: 4990, currency: 'CNY' },
      limits: {
        monthlyTasks: -1, // 无限制
        maxVideoDuration: 180,
        maxStorageGb: 500,
        maxVideoSize: 10000,
        outputFormats: ['9:16', '16:9', '1:1', '4:5', '21:9'],
        aiModels: ['ollama', 'openai', 'claude', 'qwen', 'deepseek', 'gemini'],
        watermarkFree: true,
        priorityProcessing: true,
        customTemplates: true,
        apiAccess: true,
      },
      features: ['无限任务', '全部功能', '专属客服', '定制开发', 'SLA保障'],
      sortOrder: 3,
    },
  ]

  for (const planData of defaultPlans) {
    const existing = await SubscriptionPlan.findOne({ code: planData.code })
    if (!existing) {
      await SubscriptionPlan.create(planData)
      logger.info(`Created subscription plan: ${planData.code}`)
    }
  }
}
