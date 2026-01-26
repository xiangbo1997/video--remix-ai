import { Request, Response, NextFunction } from 'express'
import { verifyToken, JWTPayload } from '../utils/jwt'
import { logger } from '../utils/logger'

// 扩展Request类型
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    // 从请求头获取token
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '未提供认证令牌',
        },
      })
      return
    }

    const token = authHeader.substring(7) // 移除 "Bearer " 前缀

    // 验证token
    const payload = verifyToken(token)

    // 将用户信息附加到请求对象
    req.user = payload

    next()
  } catch (error) {
    logger.error('Auth middleware error:', error)
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: '无效或过期的令牌',
      },
    })
  }
}

// 可选的认证中间件（不强制要求登录）
export function optionalAuthMiddleware(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7)
      const payload = verifyToken(token)
      req.user = payload
    }
    
    next()
  } catch (error) {
    // 忽略错误，继续处理请求
    next()
  }
}
