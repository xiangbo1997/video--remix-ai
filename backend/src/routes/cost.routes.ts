import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import {
  estimateTaskCost,
  compareModelCosts,
  getCostHistory,
  getModelPricing,
  getBudgetStatus,
} from '../controllers/cost.controller'

const router = Router()

/**
 * 成本管理路由
 *
 * POST /costs/estimate      - 估算单个任务的成本
 * POST /costs/compare       - 比较多个模型的成本
 * GET  /costs/history       - 获取用户历史成本统计
 * GET  /costs/pricing       - 获取可用模型及其定价
 * GET  /costs/budget        - 获取成本预算和使用情况
 */

// 所有路由都需要认证
router.use(authMiddleware)

// 成本估算
router.post('/estimate', estimateTaskCost)

// 模型成本比较
router.post('/compare', compareModelCosts)

// 历史成本统计
router.get('/history', getCostHistory)

// 模型定价信息
router.get('/pricing', getModelPricing)

// 预算状态
router.get('/budget', getBudgetStatus)

export default router
