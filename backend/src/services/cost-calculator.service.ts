import { logger } from '../utils/logger'

/**
 * AI模型定价配置 (每1K tokens的价格，单位：美元)
 */
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  // OpenAI
  'gpt-4o': { input: 0.005, output: 0.015 },
  'gpt-4-turbo': { input: 0.01, output: 0.03 },
  'gpt-4': { input: 0.03, output: 0.06 },
  'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
  
  // Claude
  'claude-3-5-sonnet-20241022': { input: 0.003, output: 0.015 },
  'claude-3-opus': { input: 0.015, output: 0.075 },
  'claude-3-sonnet': { input: 0.003, output: 0.015 },
  'claude-3-haiku': { input: 0.00025, output: 0.00125 },
  
  // DeepSeek
  'deepseek-chat': { input: 0.00014, output: 0.00028 },
  'deepseek-coder': { input: 0.00014, output: 0.00028 },
  
  // 通义千问 (人民币转美元，按1:7汇率)
  'qwen-max': { input: 0.0286, output: 0.0857 },
  'qwen-plus': { input: 0.0057, output: 0.0171 },
  'qwen-turbo': { input: 0.0029, output: 0.0086 },
  
  // Gemini (免费额度内)
  'gemini-pro': { input: 0, output: 0 },
  'gemini-pro-vision': { input: 0, output: 0 },
  
  // Ollama (本地运行，免费)
  'llama3': { input: 0, output: 0 },
  'qwen': { input: 0, output: 0 },
  'mistral': { input: 0, output: 0 },
  'phi': { input: 0, output: 0 },
}

/**
 * 视频分析任务的token估算
 */
interface VideoAnalysisEstimate {
  inputTokens: number
  outputTokens: number
  description: string
}

/**
 * 成本估算结果
 */
export interface CostEstimate {
  modelId: string
  provider: string
  inputTokens: number
  outputTokens: number
  totalTokens: number
  inputCost: number
  outputCost: number
  totalCost: number
  currency: string
  breakdown: {
    videoAnalysis: number
    textGeneration: number
    tts?: number
  }
}

/**
 * 任务配置
 */
interface TaskConfig {
  videoDuration: number // 视频时长（秒）
  outputRatios: string[] // 输出比例
  contentType: string // 内容类型
  enableTTS?: boolean // 是否启用TTS
  enableSubtitles?: boolean // 是否启用字幕
}

/**
 * 成本计算服务
 */
export class CostCalculatorService {
  /**
   * 估算视频分析的token使用量
   */
  private estimateVideoAnalysisTokens(duration: number): VideoAnalysisEstimate {
    // 基础token：系统提示词 + 视频描述请求
    const baseTokens = 500
    
    // 每秒视频约需要10个token来描述
    const videoTokens = Math.ceil(duration * 10)
    
    // 输出：详细的视频分析结果
    const outputTokens = Math.ceil(duration * 20) + 500
    
    return {
      inputTokens: baseTokens + videoTokens,
      outputTokens,
      description: '视频内容分析和场景检测',
    }
  }

  /**
   * 估算文本生成的token使用量
   */
  private estimateTextGenerationTokens(
    contentType: string,
    outputCount: number
  ): VideoAnalysisEstimate {
    // 根据内容类型估算
    const basePromptTokens: Record<string, number> = {
      game: 300,
      movie: 350,
      tutorial: 400,
      entertainment: 300,
    }
    
    const promptTokens = basePromptTokens[contentType] || 300
    
    // 每个输出比例需要生成标题、描述等
    const outputTokensPerRatio = 200
    
    return {
      inputTokens: promptTokens,
      outputTokens: outputTokensPerRatio * outputCount,
      description: '文案和标题生成',
    }
  }

  /**
   * 估算TTS的token使用量
   */
  private estimateTTSTokens(textLength: number): VideoAnalysisEstimate {
    // TTS通常按字符计费，这里转换为token估算
    // 假设平均每个token约4个字符
    const tokens = Math.ceil(textLength / 4)
    
    return {
      inputTokens: tokens,
      outputTokens: 0, // TTS的输出是音频，不计token
      description: '语音合成',
    }
  }

  /**
   * 获取模型定价
   */
  private getModelPricing(modelId: string): { input: number; output: number } {
    return MODEL_PRICING[modelId] || { input: 0.001, output: 0.002 }
  }

  /**
   * 按实际用量计算成本（美元）
   * @param modelId 模型 ID（未知模型使用保守默认定价）
   */
  public calculateActualCost(
    modelId: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    const pricing = this.getModelPricing(modelId)
    return (inputTokens / 1000) * pricing.input + (outputTokens / 1000) * pricing.output
  }

  /**
   * 计算任务成本
   */
  public async estimateTaskCost(
    modelId: string,
    provider: string,
    config: TaskConfig
  ): Promise<CostEstimate> {
    try {
      const pricing = this.getModelPricing(modelId)
      
      // 1. 视频分析成本
      const videoAnalysis = this.estimateVideoAnalysisTokens(config.videoDuration)
      const videoAnalysisCost =
        (videoAnalysis.inputTokens / 1000) * pricing.input +
        (videoAnalysis.outputTokens / 1000) * pricing.output
      
      // 2. 文本生成成本
      const textGeneration = this.estimateTextGenerationTokens(
        config.contentType,
        config.outputRatios.length
      )
      const textGenerationCost =
        (textGeneration.inputTokens / 1000) * pricing.input +
        (textGeneration.outputTokens / 1000) * pricing.output
      
      // 3. TTS成本（如果启用）
      let ttsCost = 0
      let ttsTokens = { inputTokens: 0, outputTokens: 0 }
      if (config.enableTTS) {
        // 假设生成的文案约500字符
        ttsTokens = this.estimateTTSTokens(500)
        ttsCost = (ttsTokens.inputTokens / 1000) * pricing.input
      }
      
      // 总计
      const totalInputTokens =
        videoAnalysis.inputTokens +
        textGeneration.inputTokens +
        ttsTokens.inputTokens
      
      const totalOutputTokens =
        videoAnalysis.outputTokens +
        textGeneration.outputTokens +
        ttsTokens.outputTokens
      
      const totalCost = videoAnalysisCost + textGenerationCost + ttsCost
      
      return {
        modelId,
        provider,
        inputTokens: totalInputTokens,
        outputTokens: totalOutputTokens,
        totalTokens: totalInputTokens + totalOutputTokens,
        inputCost: (totalInputTokens / 1000) * pricing.input,
        outputCost: (totalOutputTokens / 1000) * pricing.output,
        totalCost,
        currency: 'USD',
        breakdown: {
          videoAnalysis: videoAnalysisCost,
          textGeneration: textGenerationCost,
          tts: config.enableTTS ? ttsCost : undefined,
        },
      }
    } catch (error) {
      logger.error('Cost estimation failed:', error)
      throw error
    }
  }

  /**
   * 比较多个模型的成本
   */
  public async compareModelCosts(
    models: Array<{ modelId: string; provider: string }>,
    config: TaskConfig
  ): Promise<CostEstimate[]> {
    const estimates = await Promise.all(
      models.map((model) =>
        this.estimateTaskCost(model.modelId, model.provider, config)
      )
    )
    
    // 按成本排序
    return estimates.sort((a, b) => a.totalCost - b.totalCost)
  }

  /**
   * 获取成本等级标签
   */
  public getCostLevel(cost: number): {
    level: 'free' | 'low' | 'medium' | 'high'
    label: string
    color: string
  } {
    if (cost === 0) {
      return { level: 'free', label: '免费', color: 'text-accent-success' }
    } else if (cost < 0.01) {
      return { level: 'low', label: '低成本', color: 'text-green-400' }
    } else if (cost < 0.05) {
      return { level: 'medium', label: '中等成本', color: 'text-accent-warning' }
    } else {
      return { level: 'high', label: '高成本', color: 'text-accent-error' }
    }
  }

  /**
   * 格式化成本显示
   */
  public formatCost(cost: number, currency: string = 'USD'): string {
    if (cost === 0) {
      return '免费'
    }
    
    if (currency === 'USD') {
      if (cost < 0.01) {
        return `$${(cost * 100).toFixed(2)}¢`
      }
      return `$${cost.toFixed(4)}`
    }
    
    return `${cost.toFixed(4)} ${currency}`
  }
}

// 导出单例
export const costCalculatorService = new CostCalculatorService()
