import { IAIService, AIServiceConfig } from './ai-service.interface'
import { OllamaService } from './ollama.service'
import { OpenAIService } from './openai.service'
import { ClaudeService } from './claude.service'
import { DeepSeekService } from './deepseek.service'
import { QwenService } from './qwen.service'
import { GeminiService } from './gemini.service'
import { EdgeTTSService } from './edge-tts.service'
import { logger } from '../../utils/logger'

/**
 * AI服务工厂
 */
export class AIServiceFactory {
  private static services: Map<string, IAIService> = new Map()

  /**
   * 获取AI服务实例
   */
  static getService(serviceName: string, config?: AIServiceConfig): IAIService {
    const key = `${serviceName}_${JSON.stringify(config || {})}`

    if (!this.services.has(key)) {
      const service = this.createService(serviceName, config)
      this.services.set(key, service)
    }

    return this.services.get(key)!
  }

  /**
   * 创建AI服务实例
   */
  private static createService(serviceName: string, config?: AIServiceConfig): IAIService {
    logger.info(`Creating AI service: ${serviceName}`)

    switch (serviceName.toLowerCase()) {
      case 'ollama':
        return new OllamaService(config)

      case 'openai':
        return new OpenAIService(config)

      case 'claude':
        return new ClaudeService(config)

      case 'deepseek':
        return new DeepSeekService(config)

      case 'qwen':
        return new QwenService(config)

      case 'gemini':
        return new GeminiService(config)

      case 'edge-tts':
      case 'edgetts':
        return new EdgeTTSService(config)

      default:
        logger.warn(`Unknown AI service: ${serviceName}, falling back to Ollama`)
        return new OllamaService(config)
    }
  }

  /**
   * 获取可用的AI服务
   */
  static async getAvailableService(
    preferredServices: string[] = ['ollama', 'openai']
  ): Promise<IAIService | null> {
    for (const serviceName of preferredServices) {
      try {
        const service = this.getService(serviceName)
        const available = await service.isAvailable()

        if (available) {
          logger.info(`Using AI service: ${serviceName}`)
          return service
        }
      } catch (error: any) {
        logger.warn(`Failed to initialize ${serviceName}: ${error.message}`)
      }
    }

    logger.warn('No AI service available')
    return null
  }

  /**
   * 清除缓存的服务实例
   */
  static clearCache(): void {
    this.services.clear()
  }
}

// 导出便捷方法
export async function getAIService(serviceName?: string): Promise<IAIService | null> {
  if (serviceName) {
    return AIServiceFactory.getService(serviceName)
  }

  return AIServiceFactory.getAvailableService()
}
