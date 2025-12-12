import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import {
  getPlans,
  getPlan,
  getCurrentSubscription,
  createSubscription,
  changeSubscription,
  cancelSubscription,
  resumeSubscription,
  getSubscriptionHistory,
  checkFeature,
} from '../controllers/subscription.controller'

const router = Router()

/**
 * 订阅路由
 *
 * GET    /subscription/plans           - 获取所有订阅计划（公开）
 * GET    /subscription/plans/:id       - 获取单个订阅计划详情（公开）
 * GET    /subscription/current         - 获取当前用户的订阅信息
 * GET    /subscription/history         - 获取订阅历史
 * GET    /subscription/check/:feature  - 检查功能是否可用
 * POST   /subscription                 - 创建订阅
 * PUT    /subscription/change          - 升级/降级订阅
 * POST   /subscription/cancel          - 取消订阅
 * POST   /subscription/resume          - 恢复订阅
 */

// 公开路由（获取计划列表）
router.get('/plans', getPlans)
router.get('/plans/:id', getPlan)

// 需要认证的路由
router.use(authMiddleware)

router.get('/current', getCurrentSubscription)
router.get('/history', getSubscriptionHistory)
router.get('/check/:feature', checkFeature)
router.post('/', createSubscription)
router.put('/change', changeSubscription)
router.post('/cancel', cancelSubscription)
router.post('/resume', resumeSubscription)

export default router
