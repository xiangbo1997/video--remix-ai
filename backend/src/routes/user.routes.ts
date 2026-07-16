import { Router } from 'express'
import * as userController from '../controllers/user.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { validate } from '../middleware/validation.middleware'
import Joi from 'joi'

const router = Router()

// 所有路由都需要认证
router.use(authMiddleware)

// 验证规则
const updateProfileSchema = Joi.object({
  username: Joi.string().min(3).max(30),
  avatar: Joi.string().uri(),
  preferences: Joi.object({
    defaultContentType: Joi.string(),
    defaultOutputRatios: Joi.array().items(Joi.string()),
    defaultAiService: Joi.string(),
    language: Joi.string(),
    theme: Joi.string().valid('dark', 'light'),
    notifications: Joi.object({
      email: Joi.boolean(),
      push: Joi.boolean(),
      taskComplete: Joi.boolean(),
      taskFailed: Joi.boolean(),
    }),
  }),
})

const updateAiKeysSchema = Joi.object({
  openai: Joi.string().allow(''),
  claude: Joi.string().allow(''),
  qwen: Joi.string().allow(''),
})

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(6).required(),
})

// 路由
router.get('/me', userController.getCurrentUser)
router.patch('/me', validate(updateProfileSchema), userController.updateProfile)
router.patch('/me/password', validate(changePasswordSchema), userController.changePassword)
router.put('/me/ai-keys', validate(updateAiKeysSchema), userController.updateAiKeys)
router.get('/me/stats', userController.getUserStats)

export default router
