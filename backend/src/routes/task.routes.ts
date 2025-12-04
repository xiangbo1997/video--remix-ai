import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import { taskCreationLimiter } from '../middleware/rateLimit.middleware'
import * as taskController from '../controllers/task.controller'

const router = Router()

// 所有路由都需要认证
router.use(authMiddleware)

// 任务路由
router.get('/', taskController.getTasks)
router.get('/stats', taskController.getTaskStats)
router.get('/:id', taskController.getTask)
router.post('/', taskCreationLimiter, taskController.createTask)
router.post('/estimate-cost', taskController.estimateTaskCost)
router.post('/:id/cancel', taskController.cancelTask)
router.delete('/:id', taskController.deleteTask)

export default router
