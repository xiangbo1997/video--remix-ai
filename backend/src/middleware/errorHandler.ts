import { Request, Response, NextFunction } from 'express'
import { logger } from '../utils/logger'

export interface ApiError extends Error {
  statusCode?: number
  code?: string
  details?: any
}

export function errorHandler(
  err: ApiError,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  // 记录错误
  logger.error('Error occurred:', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
  })

  // 默认错误状态码
  const statusCode = err.statusCode || 500
  const code = err.code || 'SERVER_ERROR'

  // 返回错误响应
  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message: err.message || '服务器内部错误',
      ...(process.env.NODE_ENV === 'development' && {
        stack: err.stack,
        details: err.details,
      }),
    },
  })
}

// 创建自定义错误的辅助函数
export function createError(
  message: string,
  statusCode: number = 500,
  code?: string,
  details?: any
): ApiError {
  const error = new Error(message) as ApiError
  error.statusCode = statusCode
  error.code = code
  error.details = details
  return error
}

// 常用错误类型
export class BadRequestError extends Error {
  statusCode = 400
  code = 'BAD_REQUEST'
  
  constructor(message: string, public details?: any) {
    super(message)
    this.name = 'BadRequestError'
  }
}

export class UnauthorizedError extends Error {
  statusCode = 401
  code = 'UNAUTHORIZED'
  
  constructor(message: string = '未授权') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends Error {
  statusCode = 403
  code = 'FORBIDDEN'
  
  constructor(message: string = '禁止访问') {
    super(message)
    this.name = 'ForbiddenError'
  }
}

export class NotFoundError extends Error {
  statusCode = 404
  code = 'NOT_FOUND'
  
  constructor(message: string = '资源不存在') {
    super(message)
    this.name = 'NotFoundError'
  }
}

export class ConflictError extends Error {
  statusCode = 409
  code = 'CONFLICT'
  
  constructor(message: string, public details?: any) {
    super(message)
    this.name = 'ConflictError'
  }
}

export class ValidationError extends Error {
  statusCode = 422
  code = 'VALIDATION_ERROR'
  
  constructor(message: string, public details?: any) {
    super(message)
    this.name = 'ValidationError'
  }
}

export class QuotaExceededError extends Error {
  statusCode = 429
  code = 'QUOTA_EXCEEDED'
  
  constructor(message: string = '配额已超限') {
    super(message)
    this.name = 'QuotaExceededError'
  }
}
