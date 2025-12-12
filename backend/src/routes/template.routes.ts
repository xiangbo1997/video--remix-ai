import { Router } from 'express'
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.middleware'
import {
  getTemplates,
  getFeaturedTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  useTemplate,
  rateTemplate,
  getTemplateCategories,
} from '../controllers/template.controller'

const router = Router()

/**
 * 模板路由
 *
 * GET    /templates              - 获取模板列表（公开 + 用户自己的）
 * GET    /templates/featured     - 获取推荐模板
 * GET    /templates/categories   - 获取模板分类统计
 * GET    /templates/:id          - 获取模板详情
 * POST   /templates              - 创建模板
 * PUT    /templates/:id          - 更新模板
 * DELETE /templates/:id          - 删除模板
 * POST   /templates/:id/use      - 使用模板
 * POST   /templates/:id/rate     - 评价模板
 */

// 公开路由（可选认证，未登录用户只能看公开模板）
router.get('/', optionalAuthMiddleware, getTemplates)
router.get('/featured', getFeaturedTemplates)
router.get('/categories', getTemplateCategories)
router.get('/:id', optionalAuthMiddleware, getTemplate)

// 需要认证的路由
router.post('/', authMiddleware, createTemplate)
router.put('/:id', authMiddleware, updateTemplate)
router.delete('/:id', authMiddleware, deleteTemplate)
router.post('/:id/use', optionalAuthMiddleware, useTemplate)
router.post('/:id/rate', authMiddleware, rateTemplate)

export default router
