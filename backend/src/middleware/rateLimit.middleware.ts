import rateLimit from 'express-rate-limit'
import { getRedisClient } from '../config/redis'

// 基础限流配置
export const basicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 100, // 最多100个请求
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: '请求过于频繁，请稍后再试',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
})

// 严格限流（用于敏感操作）
export const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: '请求过于频繁，请稍后再试',
    },
  },
})

// 登录限流
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // 15分钟内最多5次登录尝试
  skipSuccessfulRequests: true,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: '登录尝试次数过多，请15分钟后再试',
    },
  },
})

// 注册限流
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 3, // 1小时内最多3次注册
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: '注册请求过于频繁，请1小时后再试',
    },
  },
})

// 上传限流
export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: '上传请求过于频繁，请稍后再试',
    },
  },
})

// 基于用户订阅级别的自定义限流
export function createUserLimiter(planLimits: Record<string, number>) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: async (req) => {
      const user = (req as any).user
      if (!user) return 10 // 未登录用户
      
      const plan = user.subscription || 'free'
      return planLimits[plan] || planLimits.free || 10
    },
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: '请求过于频繁，请升级订阅以获得更高配额',
      },
    },
  })
}

// 任务创建限流（根据订阅级别）
export const taskCreationLimiter = createUserLimiter({
  free: 10,
  basic: 50,
  pro: 200,
  enterprise: 1000,
})
