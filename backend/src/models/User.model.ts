import mongoose, { Schema, Document } from 'mongoose'
import bcrypt from 'bcryptjs'

export interface IUser extends Document {
  username: string
  email: string
  password: string
  avatar?: string
  subscription: {
    plan: 'free' | 'basic' | 'pro' | 'enterprise'
    status: 'active' | 'expired' | 'cancelled'
    startedAt?: Date
    expiresAt?: Date
    autoRenew: boolean
    paymentMethod?: string
  }
  quota: {
    monthlyTasks: number
    usedTasks: number
    storageGb: number
    usedStorageGb: number
    resetDate: Date
  }
  aiKeys?: {
    openai?: string
    claude?: string
    qwen?: string
    deepseek?: string
    gemini?: string
  }
  preferences: {
    defaultContentType?: string
    defaultOutputRatios: string[]
    defaultAiService?: string
    language: string
    theme: 'dark' | 'light'
    notifications: {
      email: boolean
      push: boolean
      taskComplete: boolean
      taskFailed: boolean
    }
  }
  stats: {
    totalTasks: number
    totalVideosProcessed: number
    totalStorageUsed: number
    totalAiCost: number
    lastLogin?: Date
  }
  points: {
    total: number
    level: number
    badges: string[]
  }
  createdAt: Date
  updatedAt: Date
  lastLoginAt?: Date
  isActive: boolean
  isVerified: boolean
  comparePassword(candidatePassword: string): Promise<boolean>
}

const userSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    avatar: String,
    subscription: {
      plan: {
        type: String,
        enum: ['free', 'basic', 'pro', 'enterprise'],
        default: 'free',
      },
      status: {
        type: String,
        enum: ['active', 'expired', 'cancelled'],
        default: 'active',
      },
      startedAt: Date,
      expiresAt: Date,
      autoRenew: {
        type: Boolean,
        default: false,
      },
      paymentMethod: String,
    },
    quota: {
      monthlyTasks: {
        type: Number,
        default: 3, // free plan
      },
      usedTasks: {
        type: Number,
        default: 0,
      },
      storageGb: {
        type: Number,
        default: 5, // free plan
      },
      usedStorageGb: {
        type: Number,
        default: 0,
      },
      resetDate: {
        type: Date,
        default: () => {
          const date = new Date()
          date.setMonth(date.getMonth() + 1)
          return date
        },
      },
    },
    aiKeys: {
      openai: String,
      claude: String,
      qwen: String,
      deepseek: String,
      gemini: String,
    },
    preferences: {
      defaultContentType: String,
      defaultOutputRatios: {
        type: [String],
        default: ['9:16', '16:9'],
      },
      defaultAiService: String,
      language: {
        type: String,
        default: 'zh-CN',
      },
      theme: {
        type: String,
        enum: ['dark', 'light'],
        default: 'dark',
      },
      notifications: {
        email: {
          type: Boolean,
          default: true,
        },
        push: {
          type: Boolean,
          default: false,
        },
        taskComplete: {
          type: Boolean,
          default: true,
        },
        taskFailed: {
          type: Boolean,
          default: true,
        },
      },
    },
    stats: {
      totalTasks: {
        type: Number,
        default: 0,
      },
      totalVideosProcessed: {
        type: Number,
        default: 0,
      },
      totalStorageUsed: {
        type: Number,
        default: 0,
      },
      totalAiCost: {
        type: Number,
        default: 0,
      },
      lastLogin: Date,
    },
    points: {
      total: {
        type: Number,
        default: 0,
      },
      level: {
        type: Number,
        default: 1,
      },
      badges: {
        type: [String],
        default: [],
      },
    },
    lastLoginAt: Date,
    isActive: {
      type: Boolean,
      default: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
)

// 索引
userSchema.index({ email: 1 })
userSchema.index({ username: 1 })
userSchema.index({ 'subscription.plan': 1 })
userSchema.index({ createdAt: -1 })

// 密码加密中间件
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next()

  try {
    const salt = await bcrypt.genSalt(10)
    this.password = await bcrypt.hash(this.password, salt)
    next()
  } catch (error: any) {
    next(error)
  }
})

// 比较密码方法
userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password)
}

// 转换为JSON时移除敏感字段
userSchema.methods.toJSON = function () {
  const obj = this.toObject()
  delete obj.password
  delete obj.aiKeys
  return obj
}

export const User = mongoose.model<IUser>('User', userSchema)
