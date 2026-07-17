import { Request, Response } from 'express'
import { AIModel } from '../models/AIModel.model'
import { logger } from '../utils/logger'
import { BadRequestError, NotFoundError } from '../utils/errors'
import { AIServiceFactory } from '../services/ai/ai-factory.service'
import { fetchAvailableModelsSafe } from '../services/ai/model-list.service'

/**
 * 获取AI模型列表
 */
export const getAIModels = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId
    const { provider, status } = req.query

    const query: any = { userId }
    if (provider) query.provider = provider
    if (status) query.status = status

    const models = await AIModel.find(query).sort({ createdAt: -1 })

    res.json({
      success: true,
      data: models,
    })
  } catch (error: any) {
    logger.error('Get AI models failed:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: error.message,
      },
    })
  }
}

/**
 * 获取单个AI模型
 */
export const getAIModel = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId
    const { id } = req.params

    const model = await AIModel.findOne({ _id: id, userId }).select('+apiKey')

    if (!model) {
      throw new NotFoundError('AI模型不存在')
    }

    res.json({
      success: true,
      data: model,
    })
  } catch (error: any) {
    logger.error('Get AI model failed:', error)
    res.status(error.statusCode || 500).json({
      success: false,
      error: {
        code: error.code || 'SERVER_ERROR',
        message: error.message,
      },
    })
  }
}

/**
 * 创建AI模型
 */
export const createAIModel = async (req: Request, res: Response) => {
  try {
    // 确保用户已认证
    if (!req.user || !req.user.userId) {
      logger.error('Create AI model failed: User not authenticated', { user: req.user })
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '用户未认证',
        },
      })
    }

    const userId = req.user.userId
    const {
      name,
      provider,
      modelId,
      apiKey,
      baseUrl,
      description,
      capabilities,
      config,
      isDefault,
    } = req.body

    // 验证必填字段
    if (!name || !provider || !modelId) {
      throw new BadRequestError('名称、提供商和模型ID为必填项')
    }

    // 创建模型
    const model = await AIModel.create({
      name,
      provider,
      modelId,
      apiKey,
      baseUrl,
      description,
      capabilities: capabilities || {
        textGeneration: true,
        imageGeneration: false,
        videoAnalysis: false,
        tts: false,
      },
      config: config || {},
      status: 'inactive', // 默认未激活，需要测试后激活
      isDefault: isDefault || false,
      userId,
    })

    logger.info(`AI model created: ${model._id}`)

    return res.status(201).json({
      success: true,
      data: model,
      message: 'AI模型创建成功',
    })
  } catch (error: any) {
    logger.error('Create AI model failed:', error)
    return res.status(error.statusCode || 500).json({
      success: false,
      error: {
        code: error.code || 'SERVER_ERROR',
        message: error.message,
      },
    })
  }
}

/**
 * 更新AI模型
 */
export const updateAIModel = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId
    const { id } = req.params
    const updates = req.body

    logger.info(`🔍 [更新模型] ID: ${id}`)
    logger.info(`🔍 [更新模型] 更新数据:`, JSON.stringify(updates, null, 2))

    const model = await AIModel.findOne({ _id: id, userId })

    if (!model) {
      throw new NotFoundError('AI模型不存在')
    }

    logger.info(`🔍 [更新模型] 更新前 capabilities:`, JSON.stringify(model.capabilities, null, 2))

    // 更新字段
    const allowedFields = [
      'name',
      'modelId',
      'apiKey',
      'baseUrl',
      'description',
      'capabilities',
      'config',
      'status',
      'isDefault',
    ]

    allowedFields.forEach((field) => {
      if (updates[field] !== undefined) {
        // 空 apiKey 视为"不修改"，避免编辑其它字段时误清空已保存的密钥
        if (field === 'apiKey' && (updates[field] === '' || updates[field] === null)) {
          return
        }
        ;(model as any)[field] = updates[field]
      }
    })

    await model.save()

    logger.info(`🔍 [更新模型] 更新后 capabilities:`, JSON.stringify(model.capabilities, null, 2))
    logger.info(`AI model updated: ${model._id}`)

    res.json({
      success: true,
      data: model,
      message: 'AI模型更新成功',
    })
  } catch (error: any) {
    logger.error('Update AI model failed:', error)
    res.status(error.statusCode || 500).json({
      success: false,
      error: {
        code: error.code || 'SERVER_ERROR',
        message: error.message,
      },
    })
  }
}

/**
 * 删除AI模型
 */
export const deleteAIModel = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId
    const { id } = req.params

    const model = await AIModel.findOne({ _id: id, userId })

    if (!model) {
      throw new NotFoundError('AI模型不存在')
    }

    await model.deleteOne()

    logger.info(`AI model deleted: ${id}`)

    res.json({
      success: true,
      message: 'AI模型删除成功',
    })
  } catch (error: any) {
    logger.error('Delete AI model failed:', error)
    res.status(error.statusCode || 500).json({
      success: false,
      error: {
        code: error.code || 'SERVER_ERROR',
        message: error.message,
      },
    })
  }
}

/**
 * 测试AI模型连接
 */
export const testAIModel = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId
    const { id } = req.params

    const model = await AIModel.findOne({ _id: id, userId }).select('+apiKey')

    if (!model) {
      throw new NotFoundError('AI模型不存在')
    }

    // 测试连接
    try {
      const service = AIServiceFactory.getService(model.provider, {
        apiKey: model.apiKey,
        baseUrl: model.baseUrl,
        model: model.modelId,
      })

      const isAvailable = await service.isAvailable()

      if (isAvailable) {
        // 更新状态为激活
        model.status = 'active'
        await model.save()

        res.json({
          success: true,
          data: {
            available: true,
            message: '连接成功',
          },
        })
      } else {
        // 更新状态为错误
        model.status = 'error'
        await model.save()

        res.json({
          success: false,
          data: {
            available: false,
            message: '连接失败，请检查API Key和配置',
          },
        })
      }
    } catch (testError: any) {
      // 更新状态为错误
      model.status = 'error'
      await model.save()

      logger.error('Test AI model failed:', testError.message || testError)

      res.json({
        success: false,
        data: {
          available: false,
          message: testError.message || '连接失败，请检查API Key和配置',
        },
      })
    }
  } catch (error: any) {
    logger.error('Test AI model failed:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: error.message,
      },
    })
  }
}

/**
 * 测试AI模型连接（不保存模型）
 */
export const testConnection = async (req: Request, res: Response) => {
  try {
    const { provider, modelId, apiKey, baseUrl } = req.body

    // 验证必填字段
    if (!provider || !modelId) {
      throw new BadRequestError('提供商和模型ID为必填项')
    }

    // 测试连接
    try {
      const service = AIServiceFactory.getService(provider, {
        apiKey: apiKey || '',
        baseUrl: baseUrl || undefined,
        model: modelId,
      })

      const isAvailable = await service.isAvailable()

      if (isAvailable) {
        res.json({
          success: true,
          message: '连接测试成功！模型可以正常使用',
          data: {
            available: true,
          },
        })
      } else {
        res.json({
          success: false,
          message: '连接失败，请检查API Key和配置',
          data: {
            available: false,
          },
        })
      }
    } catch (testError: any) {
      logger.error('Connection test failed:', testError.message || testError)

      // 返回详细的错误信息给前端
      res.json({
        success: false,
        message: testError.message || '连接测试失败，请检查配置',
        data: {
          available: false,
          errorDetails: testError.message,
        },
      })
    }
  } catch (error: any) {
    logger.error('Test connection failed:', error)
    res.status(500).json({
      success: false,
      error: {
        code: error.code || 'SERVER_ERROR',
        message: error.message,
      },
    })
  }
}

/**
 * 获取支持的AI提供商列表
 */
/**
 * 从提供商 API 拉取可用模型列表
 * 请求体：{ provider, apiKey?, baseUrl? }
 * 拉取失败时回退到该提供商的预置模型列表，前端仍可手动输入
 */
export const listProviderModels = async (req: Request, res: Response) => {
  try {
    const { provider, apiKey, baseUrl } = req.body

    if (!provider) {
      throw new BadRequestError('缺少 provider 参数')
    }

    const result = await fetchAvailableModelsSafe({ provider, apiKey, baseUrl })

    res.json({
      success: true,
      data: {
        models: result.models,
        source: result.source,       // 'remote' 表示 API 实拉，'error' 表示回退
        message: result.message,     // 拉取失败时的原因
      },
    })
  } catch (error: any) {
    logger.error('List provider models failed:', error)
    res.status(error.statusCode || 500).json({
      success: false,
      error: {
        code: 'LIST_MODELS_ERROR',
        message: error.message || '获取模型列表失败',
      },
    })
  }
}

export const getProviders = async (_req: Request, res: Response) => {
  try {
    const providers = [
      {
        id: 'openai',
        name: 'OpenAI',
        models: ['gpt-4o', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo'],
        capabilities: {
          textGeneration: true,
          imageGeneration: true,
          videoAnalysis: true,
          tts: true,
        },
        pricing: '付费',
        website: 'https://openai.com',
      },
      {
        id: 'claude',
        name: 'Claude (Anthropic)',
        models: ['claude-3-5-sonnet-20241022', 'claude-3-opus', 'claude-3-sonnet', 'claude-3-haiku'],
        capabilities: {
          textGeneration: true,
          imageGeneration: false,
          videoAnalysis: true,
          tts: false,
        },
        pricing: '付费',
        website: 'https://anthropic.com',
      },
      {
        id: 'deepseek',
        name: 'DeepSeek',
        models: ['deepseek-chat', 'deepseek-coder'],
        capabilities: {
          textGeneration: true,
          imageGeneration: false,
          videoAnalysis: false,
          tts: false,
        },
        pricing: '超低价',
        website: 'https://deepseek.com',
      },
      {
        id: 'qwen',
        name: '阿里通义千问',
        models: ['qwen-max', 'qwen-plus', 'qwen-turbo'],
        capabilities: {
          textGeneration: true,
          imageGeneration: true,
          videoAnalysis: true,
          tts: true,
        },
        pricing: '付费',
        website: 'https://dashscope.aliyun.com',
      },
      {
        id: 'gemini',
        name: 'Google Gemini',
        models: ['gemini-pro', 'gemini-pro-vision'],
        capabilities: {
          textGeneration: true,
          imageGeneration: false,
          videoAnalysis: true,
          tts: false,
        },
        pricing: '免费额度',
        website: 'https://ai.google.dev',
      },
      {
        id: 'ollama',
        name: 'Ollama (本地)',
        models: ['llama3', 'qwen', 'mistral', 'phi'],
        capabilities: {
          textGeneration: true,
          imageGeneration: false,
          videoAnalysis: false,
          tts: false,
        },
        pricing: '免费',
        website: 'https://ollama.ai',
      },
    ]

    res.json({
      success: true,
      data: providers,
    })
  } catch (error: any) {
    logger.error('Get providers failed:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: error.message,
      },
    })
  }
}
