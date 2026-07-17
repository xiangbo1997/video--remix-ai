import express from 'express'
import {
  getAIModels,
  getAIModel,
  createAIModel,
  updateAIModel,
  deleteAIModel,
  testAIModel,
  testConnection,
  getProviders,
  listProviderModels,
} from '../controllers/ai-model.controller'
import { authMiddleware } from '../middleware/auth.middleware'

const router = express.Router()

// 获取支持的提供商列表（公开接口，不需要认证）
router.get('/providers', getProviders)

// 以下路由都需要认证
router.use(authMiddleware)

// 测试连接（不保存模型）
router.post('/test-connection', testConnection)

// 从提供商 API 拉取可用模型列表
router.post('/list-models', listProviderModels)

// AI模型CRUD
router.get('/', getAIModels)
router.get('/:id', getAIModel)
router.post('/', createAIModel)
router.put('/:id', updateAIModel)
router.delete('/:id', deleteAIModel)

// 测试已保存的模型连接
router.post('/:id/test', testAIModel)

export default router
