import mongoose, { Schema, Document } from 'mongoose'

/**
 * 模板接口定义
 */
export interface ITemplate extends Document {
  name: string
  description: string
  category: 'game' | 'movie' | 'tutorial' | 'entertainment' | 'music' | 'vlog' | 'other'
  thumbnail: string
  previewVideo?: string
  // 模板配置
  config: {
    outputRatios: string[]
    maxDuration: number
    transitionStyle: string
    musicEnabled: boolean
    subtitleEnabled: boolean
    watermarkEnabled: boolean
    // 特效配置
    effects?: {
      filter?: string
      speed?: number
      colorGrading?: string
    }
    // AI配置
    aiConfig?: {
      highlightCount: number
      temperature: number
      contentFocus?: string[]
    }
  }
  // 使用统计
  stats: {
    usageCount: number
    rating: number
    ratingCount: number
  }
  // 创建者信息（系统模板 creatorId 为空）
  creatorId?: mongoose.Types.ObjectId
  creatorName?: string
  isSystem: boolean
  isPublic: boolean
  isPremium: boolean
  tags: string[]
  createdAt: Date
  updatedAt: Date
}

const templateSchema = new Schema<ITemplate>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: true,
      maxlength: 500,
    },
    category: {
      type: String,
      enum: ['game', 'movie', 'tutorial', 'entertainment', 'music', 'vlog', 'other'],
      required: true,
    },
    thumbnail: {
      type: String,
      required: true,
    },
    previewVideo: String,
    config: {
      outputRatios: {
        type: [String],
        default: ['9:16'],
      },
      maxDuration: {
        type: Number,
        default: 60,
      },
      transitionStyle: {
        type: String,
        default: 'fade',
      },
      musicEnabled: {
        type: Boolean,
        default: false,
      },
      subtitleEnabled: {
        type: Boolean,
        default: true,
      },
      watermarkEnabled: {
        type: Boolean,
        default: false,
      },
      effects: {
        filter: String,
        speed: Number,
        colorGrading: String,
      },
      aiConfig: {
        highlightCount: {
          type: Number,
          default: 5,
        },
        temperature: {
          type: Number,
          default: 0.7,
        },
        contentFocus: [String],
      },
    },
    stats: {
      usageCount: {
        type: Number,
        default: 0,
      },
      rating: {
        type: Number,
        default: 0,
      },
      ratingCount: {
        type: Number,
        default: 0,
      },
    },
    creatorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    creatorName: String,
    isSystem: {
      type: Boolean,
      default: false,
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    isPremium: {
      type: Boolean,
      default: false,
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
)

// 索引
templateSchema.index({ category: 1 })
templateSchema.index({ isPublic: 1, isSystem: 1 })
templateSchema.index({ 'stats.usageCount': -1 })
templateSchema.index({ 'stats.rating': -1 })
templateSchema.index({ tags: 1 })
templateSchema.index({ creatorId: 1 })

export const Template = mongoose.model<ITemplate>('Template', templateSchema)
