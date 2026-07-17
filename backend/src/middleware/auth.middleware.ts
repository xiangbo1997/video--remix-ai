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
    // 优先从请求头获取 token；媒体标签（<video>/<img>）无法设置请求头，
    // 因此也支持 query 参数 ?token= 传递（用于视频流、帧预览等场景）
    const authHeader = req.headers.authorization
    let token: string | undefined

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7)
    } else if (typeof req.query.token === 'string' && req.query.token) {
      token = req.query.token
    }

    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '未提供认证令牌',
        },
      })
      return
    }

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
