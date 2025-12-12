/**
 * AI服务接口定义
 */

/**
 * 帧分析结果
 */
export interface FrameAnalysisResult {
  timestamp: number          // 帧时间点
  description: string        // 内容描述
  objects: string[]          // 识别到的物体
  actions: string[]          // 识别到的动作
  emotion: string            // 情感/氛围
  highlightScore: number     // 精彩程度评分 (0-1)
  tags: string[]             // 标签
}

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
   * 分析视频内容（基于视频路径）
   */
  analyzeVideo(
    videoPath: string,
    options?: {
      extractFrames?: boolean
      analyzeAudio?: boolean
    }
  ): Promise<VideoAnalysisResult>

  /**
   * 分析视频帧（多模态视觉分析）
   * @param frames 帧图片路径数组或Base64编码数组
   * @param context 上下文信息（如视频类型）
   */
  analyzeFrames(
    frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    context?: {
      contentType?: string
      videoDuration?: number
    }
  ): Promise<FrameAnalysisResult[]>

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
