import mongoose, { Schema, Document, Types } from 'mongoose'

export interface IVideo extends Document {
  userId: Types.ObjectId
  filename: string
  originalFilename: string
  name?: string              // 用户自定义名称
  filePath: string
  fileSize: number
  duration: number
  resolution: {
    width: number
    height: number
  }
  format: string
  codec: string
  bitrate: number
  fps: number
  contentType: 'game' | 'movie' | 'tutorial' | 'entertainment' | 'other'
  thumbnail?: string
  thumbnails: string[]
  tags: string[]
  analysis?: {
    sceneChanges: number[]
    audioPeaks: number[]
    facesDetected: boolean
    objects: string[]
    analyzedAt: Date
  }
  usage: {
    timesUsed: number
    lastUsed?: Date
  }
  uploadedAt: Date
  status: 'uploading' | 'processing' | 'ready' | 'failed' | 'deleted'
  isDeleted: boolean
}

const videoSchema = new Schema<IVideo>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    filename: {
      type: String,
      required: true,
    },
    originalFilename: {
      type: String,
      required: true,
    },
    name: {
      type: String,
    },
    filePath: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    duration: {
      type: Number,
      required: true,
    },
    resolution: {
      width: {
        type: Number,
        required: true,
      },
      height: {
        type: Number,
        required: true,
      },
    },
    format: {
      type: String,
      required: true,
    },
    codec: String,
    bitrate: Number,
    fps: Number,
    contentType: {
      type: String,
      enum: ['game', 'movie', 'tutorial', 'entertainment', 'other'],
      default: 'other',
    },
    thumbnail: String,
    thumbnails: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    analysis: {
      sceneChanges: [Number],
      audioPeaks: [Number],
      facesDetected: Boolean,
      objects: [String],
      analyzedAt: Date,
    },
    usage: {
      timesUsed: {
        type: Number,
        default: 0,
      },
      lastUsed: Date,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['uploading', 'processing', 'ready', 'failed', 'deleted'],
      default: 'uploading',
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
)

// 索引
videoSchema.index({ userId: 1, createdAt: -1 })
videoSchema.index({ userId: 1, contentType: 1 })
videoSchema.index({ tags: 1 })
videoSchema.index({ status: 1 })
videoSchema.index({ createdAt: -1 })

export const Video = mongoose.model<IVideo>('Video', videoSchema)
