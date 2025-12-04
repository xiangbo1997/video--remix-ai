import mongoose from 'mongoose'
import { AIModel } from '../models/AIModel.model'
import { logger } from '../utils/logger'

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/videoremix'

async function fixModelCapabilities() {
  try {
    // 连接数据库
    await mongoose.connect(MONGODB_URI)
    logger.info('✅ Connected to MongoDB')

    // 查看当前所有模型
    const models = await AIModel.find({})
    logger.info(`📊 Found ${models.length} AI models:`)
    models.forEach(model => {
      logger.info(`  - ${model.name} (${model.provider})`)
      logger.info(`    capabilities: ${JSON.stringify(model.capabilities)}`)
    })

    // 更新所有Claude模型，添加videoAnalysis能力
    const result = await AIModel.updateMany(
      { provider: 'claude' },
      {
        $set: {
          'capabilities.videoAnalysis': true,
          'capabilities.textGeneration': true,
        }
      }
    )

    logger.info(`✅ Updated ${result.modifiedCount} Claude models with videoAnalysis capability`)

    // 验证更新
    const updatedModels = await AIModel.find({ provider: 'claude' })
    logger.info(`📊 Updated Claude models:`)
    updatedModels.forEach(model => {
      logger.info(`  - ${model.name}`)
      logger.info(`    capabilities: ${JSON.stringify(model.capabilities)}`)
    })

    process.exit(0)
  } catch (error) {
    logger.error('❌ Error:', error)
    process.exit(1)
  }
}

fixModelCapabilities()
