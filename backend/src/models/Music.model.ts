import mongoose, { Schema, Document } from 'mongoose'

/**
 * 音乐/背景音乐接口定义
 */
export interface IMusic extends Document {
  name: string
  artist?: string
  album?: string
  // 文件信息
  filename: string
  filePath: string
  fileSize: number
  duration: number // 秒
  format: string // mp3, wav, etc.
  // 分类与标签
  category: 'background' | 'effect' | 'transition' | 'intro' | 'outro'
  genre?: string // pop, rock, electronic, etc.
  mood?: string[] // happy, sad, energetic, calm, etc.
  tags: string[]
  // 预览与封面
  waveformUrl?: string
  coverUrl?: string
  previewUrl?: string // 30秒预览
  // 版权信息
  license: 'free' | 'premium' | 'royalty-free' | 'custom'
  licenseInfo?: string
  attribution?: string
  // 音频属性
  bpm?: number // 节拍
  key?: string // 音调 (C, D, E, etc.)
  // 使用统计
  stats: {
    playCount: number
    downloadCount: number
    usageCount: number
    favoriteCount: number
  }
  // 来源
  source: 'system' | 'user' | 'library'
  uploaderId?: mongoose.Types.ObjectId
  uploaderName?: string
  // 状态
  isPublic: boolean
  isPremium: boolean
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

const musicSchema = new Schema<IMusic>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    artist: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    album: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    filename: {
      type: String,
      required: true,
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
    format: {
      type: String,
      required: true,
      enum: ['mp3', 'wav', 'aac', 'ogg', 'flac', 'm4a'],
    },
    category: {
      type: String,
      enum: ['background', 'effect', 'transition', 'intro', 'outro'],
      default: 'background',
    },
    genre: {
      type: String,
      trim: true,
    },
    mood: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    waveformUrl: String,
    coverUrl: String,
    previewUrl: String,
    license: {
      type: String,
      enum: ['free', 'premium', 'royalty-free', 'custom'],
      default: 'free',
    },
    licenseInfo: String,
    attribution: String,
    bpm: Number,
    key: String,
    stats: {
      playCount: { type: Number, default: 0 },
      downloadCount: { type: Number, default: 0 },
      usageCount: { type: Number, default: 0 },
      favoriteCount: { type: Number, default: 0 },
    },
    source: {
      type: String,
      enum: ['system', 'user', 'library'],
      default: 'library',
    },
    uploaderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    uploaderName: String,
    isPublic: {
      type: Boolean,
      default: true,
    },
    isPremium: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
)

// 索引
musicSchema.index({ category: 1 })
musicSchema.index({ genre: 1 })
musicSchema.index({ mood: 1 })
musicSchema.index({ tags: 1 })
musicSchema.index({ license: 1 })
musicSchema.index({ isPublic: 1, isActive: 1 })
musicSchema.index({ 'stats.usageCount': -1 })
musicSchema.index({ name: 'text', artist: 'text', tags: 'text' })

export const Music = mongoose.model<IMusic>('Music', musicSchema)
