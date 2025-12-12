import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import {
  getDashboardStats,
  getTaskAnalytics,
  getVideoAnalytics,
  getAiUsageAnalytics,
  getCostAnalytics,
  getSystemStats,
  exportAnalyticsReport,
} from '../controllers/analytics.controller'

const router = Router()

/**
 * 统计分析路由
 *
 * GET /analytics/dashboard    - 获取仪表板统计
 * GET /analytics/tasks        - 获取任务统计
 * GET /analytics/videos       - 获取视频统计
 * GET /analytics/ai-usage     - 获取AI使用统计
 * GET /analytics/cost         - 获取成本分析
 * GET /analytics/system       - 获取系统统计（管理员）
 * GET /analytics/export       - 导出统计报告
 */

// 所有路由都需要认证
router.use(authMiddleware)

router.get('/dashboard', getDashboardStats)
router.get('/tasks', getTaskAnalytics)
router.get('/videos', getVideoAnalytics)
router.get('/ai-usage', getAiUsageAnalytics)
router.get('/cost', getCostAnalytics)
router.get('/system', getSystemStats)
router.get('/export', exportAnalyticsReport)

export default router
