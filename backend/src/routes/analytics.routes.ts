import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'

const router = Router()

// 所有路由都需要认证
router.use(authMiddleware)

// TODO: 实现统计分析相关路由

export default router
