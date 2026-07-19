import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import { taskCreationLimiter } from '../middleware/rateLimit.middleware'
import * as taskController from '../controllers/task.controller'
import * as costController from '../controllers/cost.controller'

const router = Router()

// 所有路由都需要认证
router.use(authMiddleware)

// 任务路由
router.get('/', taskController.getTasks)
router.get('/stats', taskController.getTaskStats)
// 内置剪辑风格列表（必须在 /:id 之前）
router.get('/editing-styles', taskController.getEditingStyles)

// 下载相关路由（必须在 /:id 之前，避免被误匹配为 id='downloads'）
router.get('/downloads/stats', taskController.getDownloadStats)
router.post('/downloads/cleanup', taskController.cleanupDownloads)

// 成本估算路由（使用 cost.controller）
router.post('/estimate-cost', costController.estimateTaskCost)

// 批量下载路由
router.post('/batch-download', taskController.batchDownload)

// 带 ID 的任务路由（必须放在具体路径之后）
router.get('/:id', taskController.getTask)
router.get('/:id/download-all', taskController.downloadTaskOutputs)
router.post('/:id/cancel', taskController.cancelTask)
router.post('/:id/pause', taskController.pauseTask)
router.post('/:id/resume', taskController.resumeTask)
router.delete('/:id', taskController.deleteTask)

// 创建任务路由
router.post('/', taskCreationLimiter, taskController.createTask)

export default router
