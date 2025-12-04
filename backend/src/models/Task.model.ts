import mongoose, { Schema, Document, Types } from 'mongoose'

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
    temperature?: number
    highlightCount?: number
    transitionStyle?: string
    musicEnabled: boolean
    musicId?: Types.ObjectId
    subtitleEnabled: boolean
    watermarkEnabled: boolean
  }
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'
  progress: {
    current: number
    total: number
    stage: string
    message?: string
  }
  results: Array<{
    ratio: string
    outputPath: string
    thumbnailPath?: string
    duration: number
    fileSize: number
    downloadUrl?: string
  }>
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
      temperature: Number,
      highlightCount: Number,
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
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'],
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
    },
    results: [
      {
        ratio: String,
        outputPath: String,
        thumbnailPath: String,
        duration: Number,
        fileSize: Number,
        downloadUrl: String,
      },
    ],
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
