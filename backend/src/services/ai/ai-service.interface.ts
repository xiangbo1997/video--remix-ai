/**
 * AI服务接口定义
 */

export interface VideoAnalysisResult {
  scenes: Array<{
    timestamp: number
    description: string
    score: number
  }>
  highlights: Array<{
    startTime: number
    endTime: number
    reason: string
    score: number
  }>
  summary: string
  tags: string[]
}

export interface TextGenerationResult {
  text: string
  confidence: number
}

export interface TTSResult {
  audioPath: string
  duration: number
}

export interface AIServiceConfig {
  apiKey?: string
  baseUrl?: string
  model?: string
  temperature?: number
  maxTokens?: number
}

/**
 * AI服务基础接口
 */
export interface IAIService {
  /**
   * 分析视频内容
   */
  analyzeVideo(
    videoPath: string,
    options?: {
      extractFrames?: boolean
      analyzeAudio?: boolean
    }
  ): Promise<VideoAnalysisResult>

  /**
   * 生成文案
   */
  generateText(
    prompt: string,
    context?: string
  ): Promise<TextGenerationResult>

  /**
   * 语音合成
   */
  textToSpeech(
    text: string,
    options?: {
      voice?: string
      speed?: number
      language?: string
    }
  ): Promise<TTSResult>

  /**
   * 检查服务是否可用
   */
  isAvailable(): Promise<boolean>

  /**
   * 获取服务名称
   */
  getName(): string
}
