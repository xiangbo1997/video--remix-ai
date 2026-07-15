/**
 * AI服务工厂单元测试
 */

import { AIServiceFactory, getAIService } from '../services/ai/ai-factory.service'

describe('AIServiceFactory', () => {
  beforeEach(() => {
    // 清除缓存
    AIServiceFactory.clearCache()
  })

  describe('getService', () => {
    it('应该返回 Ollama 服务实例', () => {
      const service = AIServiceFactory.getService('ollama')
      expect(service).toBeDefined()
      expect(service.getName()).toBe('Ollama')
    })

    it('应该返回 OpenAI 服务实例', () => {
      const service = AIServiceFactory.getService('openai')
      expect(service).toBeDefined()
      expect(service.getName()).toBe('OpenAI')
    })

    it('应该返回 Claude 服务实例', () => {
      const service = AIServiceFactory.getService('claude')
      expect(service).toBeDefined()
      expect(service.getName()).toBe('Claude')
    })

    it('应该返回 DeepSeek 服务实例', () => {
      const service = AIServiceFactory.getService('deepseek')
      expect(service).toBeDefined()
      expect(service.getName()).toBe('DeepSeek')
    })

    it('应该返回 Qwen 服务实例', () => {
      const service = AIServiceFactory.getService('qwen')
      expect(service).toBeDefined()
      expect(service.getName()).toBe('Qwen')
    })

    it('应该返回 Gemini 服务实例', () => {
      const service = AIServiceFactory.getService('gemini')
      expect(service).toBeDefined()
      expect(service.getName()).toBe('Gemini')
    })

    it('应该返回 Edge-TTS 服务实例', () => {
      const service = AIServiceFactory.getService('edge-tts')
      expect(service).toBeDefined()
      expect(service.getName()).toBe('Edge TTS')
    })

    it('未知服务应该回退到 Ollama', () => {
      const service = AIServiceFactory.getService('unknown-service')
      expect(service).toBeDefined()
      expect(service.getName()).toBe('Ollama')
    })

    it('应该缓存服务实例', () => {
      const service1 = AIServiceFactory.getService('ollama')
      const service2 = AIServiceFactory.getService('ollama')
      expect(service1).toBe(service2)
    })

    it('不同配置应该创建不同实例', () => {
      const service1 = AIServiceFactory.getService('openai', { apiKey: 'key1' })
      const service2 = AIServiceFactory.getService('openai', { apiKey: 'key2' })
      expect(service1).not.toBe(service2)
    })
  })

  describe('clearCache', () => {
    it('应该清除所有缓存的服务实例', () => {
      const service1 = AIServiceFactory.getService('ollama')
      AIServiceFactory.clearCache()
      const service2 = AIServiceFactory.getService('ollama')
      expect(service1).not.toBe(service2)
    })
  })
})

describe('getAIService', () => {
  beforeEach(() => {
    AIServiceFactory.clearCache()
  })

  it('指定服务名时应该返回对应服务', async () => {
    const service = await getAIService('ollama')
    expect(service).toBeDefined()
    expect(service?.getName()).toBe('Ollama')
  })
})
