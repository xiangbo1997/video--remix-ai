import mongoose, { Document, Schema } from 'mongoose'

export interface IAIModel extends Document {
  name: string
  provider: string // openai, claude, deepseek, qwen, gemini, ollama
  modelId: string // gpt-4, claude-3-opus, deepseek-chat, etc.
  apiKey?: string
  baseUrl?: string
  description?: string
  capabilities: {
    textGeneration: boolean
    imageGeneration: boolean
    videoAnalysis: boolean
    tts: boolean
  }
  config?: {
    temperature?: number
    maxTokens?: number
    topP?: number
    [key: string]: any
  }
  status: 'active' | 'inactive' | 'error'
  isDefault: boolean
  userId: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const aiModelSchema = new Schema<IAIModel>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    provider: {
      type: String,
      required: true,
      enum: ['openai', 'claude', 'deepseek', 'qwen', 'gemini', 'ollama', 'other'],
    },
    modelId: {
      type: String,
      required: true,
      trim: true,
    },
    apiKey: {
      type: String,
      trim: true,
      select: false, // 默认不返回API Key
    },
    baseUrl: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    capabilities: {
      textGeneration: {
        type: Boolean,
        default: true,
      },
      imageGeneration: {
        type: Boolean,
        default: false,
      },
      videoAnalysis: {
        type: Boolean,
        default: false,
      },
      tts: {
        type: Boolean,
        default: false,
      },
    },
    config: {
      type: Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'error'],
      default: 'active',
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
)

// 索引
aiModelSchema.index({ userId: 1, provider: 1 })
aiModelSchema.index({ userId: 1, isDefault: 1 })
aiModelSchema.index({ userId: 1, status: 1 })

// 确保每个用户每个provider只有一个默认模型
aiModelSchema.pre('save', async function (next) {
  if (this.isDefault && this.isModified('isDefault')) {
    await mongoose.model('AIModel').updateMany(
      {
        userId: this.userId,
        provider: this.provider,
        _id: { $ne: this._id },
      },
      { isDefault: false }
    )
  }
  next()
})

export const AIModel = mongoose.model<IAIModel>('AIModel', aiModelSchema)
