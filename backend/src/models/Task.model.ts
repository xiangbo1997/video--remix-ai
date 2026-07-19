import mongoose, { Schema, Document, Types } from 'mongoose'

// 用户选择的片段接口
export interface ISelectedClip {
  startTime: number
  endTime: number
  score: number
  reason: string
}

export interface ITask extends Document {
  userId: Types.ObjectId
  videoId: Types.ObjectId
  name: string
  contentType: 'game' | 'movie' | 'tutorial' | 'entertainment' | 'other'
  config: {
    outputRatios: string[]
    maxDuration: number
    aiService: string
    aiModel?: string
    aiModelId?: Types.ObjectId
    aiVisionEnabled?: boolean        // 是否启用 AI 视觉抽帧分析（默认跟随是否选择了 AI 模型）
    temperature?: number
    highlightCount?: number
    editingStyle?: 'viral' | 'beat' | 'cinematic' | 'healing' | 'retro' | 'classic'  // 剪辑风格（默认 viral 爆款）
    transitionStyle?: string
    musicEnabled: boolean
    musicId?: Types.ObjectId
    subtitleEnabled: boolean
    watermarkEnabled: boolean
    selectedClips?: ISelectedClip[]  // 用户选择的精彩片段
    // 语音分析配置
    speechAnalysisEnabled?: boolean   // 是否启用语音分析（提取音频→转文字→AI分析）
    speechAnalysisConfig?: {
      provider?: 'openai' | 'local'   // 语音转文字服务
      language?: string               // 语言代码（如 'zh', 'en'）
      generateSubtitles?: boolean     // 是否生成字幕
      highlightFromSpeech?: boolean   // 是否基于语音内容识别精彩片段
    }
    // 防侵权配置
    antiCopyrightEnabled?: boolean   // 是否启用防侵权处理（默认 true）
    antiCopyrightStrength?: 'low' | 'medium' | 'high'  // 防侵权强度
    antiCopyrightConfig?: {          // 自定义防侵权配置
      mirrorHorizontal?: boolean
      mirrorVertical?: boolean
      rotation?: number
      scale?: number
      cropPercent?: number
      speedFactor?: number
      colorShift?: number
      saturationAdjust?: number
      brightnessAdjust?: number
      contrastAdjust?: number
      vignetteStrength?: number
      pitchShift?: number
      borderStyle?: string
      borderWidth?: number
      borderColor?: string
    }
  }
  status: 'pending' | 'processing' | 'paused' | 'completed' | 'failed' | 'cancelled'
  progress: {
    current: number
    total: number
    stage: string
    message?: string
    estimatedTimeRemaining?: number  // 预估剩余时间（秒）
    startedAt?: Date                 // 阶段开始时间
  }
  results: {
    analysis?: {
      duration: number
      highlights: Array<{
        startTime: number
        endTime: number
        score: number
        reason: string
        tags?: string[]
        source?: string
      }>
      scenes?: any[]
      summary?: string
      tags?: string[]
      aiProvider?: string
    }
    // 语音转录结果
    transcription?: {
      text: string                    // 完整文本
      language: string                // 检测到的语言
      duration: number                // 音频时长
      segments: Array<{               // 带时间戳的片段
        startTime: number
        endTime: number
        text: string
      }>
      srtPath?: string                // SRT 字幕文件路径
    }
    // 基于转录的分析结果
    speechAnalysis?: {
      summary: string                 // 内容摘要
      topics: string[]                // 主题
      highlights: Array<{             // 基于语音内容的精彩片段
        startTime: number
        endTime: number
        score: number
        reason: string
        category: string
        text: string
        keywords: string[]
      }>
    }
    clips?: Array<{
      id: string
      start: number
      end: number
      score: number
      reason: string
    }>
    generated?: {
      title?: string
      description?: string
      tags?: string[]
      captions?: Array<{
        timestamp: number
        text: string
      }>
      voiceover?: {
        /** 逐条解说词的配音段：timestamp 为原视频时间轴，渲染时重映射到成片时间轴对齐混入 */
        segments: Array<{
          timestamp: number
          audioPath: string
          duration: number
        }>
      }
    }
    outputs?: Array<{
      ratio: string
      outputPath: string
      thumbnailPath?: string
      duration: number
      fileSize: number
      downloadUrl?: string
      resolution?: string
    }>
  }
  error?: {
    code: string
    message: string
    details?: any
  }
  cost: {
    aiTokens: number
    aiCost: number
    processingTime: number
  }
  createdAt: Date
  updatedAt: Date
  startedAt?: Date
  completedAt?: Date
}

const taskSchema = new Schema<ITask>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    videoId: {
      type: Schema.Types.ObjectId,
      ref: 'Video',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    contentType: {
      type: String,
      enum: ['game', 'movie', 'tutorial', 'entertainment', 'other'],
      required: true,
    },
    config: {
      outputRatios: {
        type: [String],
        required: true,
      },
      maxDuration: {
        type: Number,
        default: 60,
      },
      aiService: {
        type: String,
        required: true,
      },
      aiModel: String,
      aiModelId: Schema.Types.ObjectId,
      aiVisionEnabled: Boolean,
      temperature: Number,
      highlightCount: Number,
      editingStyle: {
        type: String,
        enum: ['viral', 'beat', 'cinematic', 'healing', 'retro', 'classic'],
        default: 'viral',
      },
      transitionStyle: String,
      musicEnabled: {
        type: Boolean,
        default: false,
      },
      musicId: Schema.Types.ObjectId,
      subtitleEnabled: {
        type: Boolean,
        default: true,
      },
      watermarkEnabled: {
        type: Boolean,
        default: false,
      },
      selectedClips: [
        {
          startTime: Number,
          endTime: Number,
          score: Number,
          reason: String,
        },
      ],
      // 语音分析配置
      speechAnalysisEnabled: {
        type: Boolean,
        default: false,
      },
      speechAnalysisConfig: {
        provider: {
          type: String,
          enum: ['openai', 'local'],
          default: 'openai',
        },
        language: String,
        generateSubtitles: {
          type: Boolean,
          default: true,
        },
        highlightFromSpeech: {
          type: Boolean,
          default: true,
        },
      },
      // 防侵权配置
      antiCopyrightEnabled: {
        type: Boolean,
        default: true,  // 默认启用
      },
      antiCopyrightStrength: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium',
      },
      antiCopyrightConfig: {
        mirrorHorizontal: Boolean,
        mirrorVertical: Boolean,
        rotation: Number,
        scale: Number,
        cropPercent: Number,
        speedFactor: Number,
        colorShift: Number,
        saturationAdjust: Number,
        brightnessAdjust: Number,
        contrastAdjust: Number,
        vignetteStrength: Number,
        pitchShift: Number,
        borderStyle: String,
        borderWidth: Number,
        borderColor: String,
      },
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'paused', 'completed', 'failed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    progress: {
      current: {
        type: Number,
        default: 0,
      },
      total: {
        type: Number,
        default: 100,
      },
      stage: {
        type: String,
        default: 'pending',
      },
      message: String,
      estimatedTimeRemaining: Number,
      startedAt: Date,
    },
    results: {
      type: Schema.Types.Mixed,
      default: {},
    },
    error: {
      code: String,
      message: String,
      details: Schema.Types.Mixed,
    },
    cost: {
      aiTokens: {
        type: Number,
        default: 0,
      },
      aiCost: {
        type: Number,
        default: 0,
      },
      processingTime: {
        type: Number,
        default: 0,
      },
    },
    startedAt: Date,
    completedAt: Date,
  },
  {
    timestamps: true,
  }
)

// 索引
taskSchema.index({ userId: 1, createdAt: -1 })
taskSchema.index({ userId: 1, status: 1 })
taskSchema.index({ status: 1, createdAt: 1 })

export const Task = mongoose.model<ITask>('Task', taskSchema)
