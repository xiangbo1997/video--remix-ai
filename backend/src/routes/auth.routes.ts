import { Router } from 'express'
import * as authController from '../controllers/auth.controller'
import { validate } from '../middleware/validation.middleware'
import { loginLimiter, registerLimiter } from '../middleware/rateLimit.middleware'
import Joi from 'joi'

const router = Router()

// 验证规则
const registerSchema = Joi.object({
  username: Joi.string().min(3).max(30).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
})

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
})

// 路由
router.post('/register', registerLimiter, validate(registerSchema), authController.register)
router.post('/login', loginLimiter, validate(loginSchema), authController.login)
router.post('/refresh', authController.refreshToken)
router.post('/logout', authController.logout)

export default router
