import { Request, Response, NextFunction } from 'express'
import Joi from 'joi'
import { ValidationError } from './errorHandler'

export function validate(schema: Joi.ObjectSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    })

    if (error) {
      const details = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }))

      throw new ValidationError('请求参数验证失败', details)
    }

    // 用验证后的值替换原始body
    req.body = value
    next()
  }
}

export function validateQuery(schema: Joi.ObjectSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true,
    })

    if (error) {
      const details = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }))

      throw new ValidationError('查询参数验证失败', details)
    }

    req.query = value
    next()
  }
}

export function validateParams(schema: Joi.ObjectSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.params, {
      abortEarly: false,
      stripUnknown: true,
    })

    if (error) {
      const details = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }))

      throw new ValidationError('路径参数验证失败', details)
    }

    req.params = value
    next()
  }
}
