import mongoose, { Schema, Document } from 'mongoose'

/**
 * 订阅计划接口定义
 */
export interface ISubscriptionPlan extends Document {
  name: string
  code: 'free' | 'basic' | 'pro' | 'enterprise'
  description: string
  // 价格
  price: {
    monthly: number
    yearly: number
    currency: string
  }
  // 功能限制
  limits: {
    monthlyTasks: number
    maxVideoDuration: number // 分钟
    maxStorageGb: number
    maxVideoSize: number // MB
    outputFormats: string[]
    aiModels: string[] // 可用的AI模型
    watermarkFree: boolean
    priorityProcessing: boolean
    customTemplates: boolean
    apiAccess: boolean
  }
  // 功能特性
  features: string[]
  isActive: boolean
  sortOrder: number
  createdAt: Date
  updatedAt: Date
}

/**
 * 用户订阅接口定义
 */
export interface ISubscription extends Document {
  userId: mongoose.Types.ObjectId
  planId: mongoose.Types.ObjectId
  planCode: string
  // 订阅状态
  status: 'active' | 'cancelled' | 'expired' | 'past_due' | 'trialing'
  // 订阅周期
  billingCycle: 'monthly' | 'yearly'
  // 时间
  startDate: Date
  endDate: Date
  cancelledAt?: Date
  // 支付信息
  payment: {
    provider: 'stripe' | 'paypal' | 'alipay' | 'wechat' | 'manual'
    customerId?: string
    subscriptionId?: string
    lastPaymentDate?: Date
    nextPaymentDate?: Date
    amount: number
    currency: string
  }
  // 试用
  trial: {
    isTrialing: boolean
    trialEndDate?: Date
  }
  // 自动续费
  autoRenew: boolean
  // 历史记录
  history: Array<{
    action: 'created' | 'renewed' | 'upgraded' | 'downgraded' | 'cancelled' | 'expired'
    fromPlan?: string
    toPlan?: string
    date: Date
    reason?: string
  }>
  createdAt: Date
  updatedAt: Date
}

// 订阅计划 Schema
const subscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      enum: ['free', 'basic', 'pro', 'enterprise'],
      required: true,
      unique: true,
    },
    description: {
      type: String,
      required: true,
    },
    price: {
      monthly: { type: Number, default: 0 },
      yearly: { type: Number, default: 0 },
      currency: { type: String, default: 'CNY' },
    },
    limits: {
      monthlyTasks: { type: Number, default: 10 },
      maxVideoDuration: { type: Number, default: 10 },
      maxStorageGb: { type: Number, default: 1 },
      maxVideoSize: { type: Number, default: 500 },
      outputFormats: { type: [String], default: ['9:16'] },
      aiModels: { type: [String], default: ['ollama'] },
      watermarkFree: { type: Boolean, default: false },
      priorityProcessing: { type: Boolean, default: false },
      customTemplates: { type: Boolean, default: false },
      apiAccess: { type: Boolean, default: false },
    },
    features: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
)

// 用户订阅 Schema
const subscriptionSchema = new Schema<ISubscription>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    planId: {
      type: Schema.Types.ObjectId,
      ref: 'SubscriptionPlan',
      required: true,
    },
    planCode: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'cancelled', 'expired', 'past_due', 'trialing'],
      default: 'active',
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'yearly'],
      default: 'monthly',
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    cancelledAt: Date,
    payment: {
      provider: {
        type: String,
        enum: ['stripe', 'paypal', 'alipay', 'wechat', 'manual'],
        default: 'manual',
      },
      customerId: String,
      subscriptionId: String,
      lastPaymentDate: Date,
      nextPaymentDate: Date,
      amount: { type: Number, default: 0 },
      currency: { type: String, default: 'CNY' },
    },
    trial: {
      isTrialing: { type: Boolean, default: false },
      trialEndDate: Date,
    },
    autoRenew: {
      type: Boolean,
      default: true,
    },
    history: [
      {
        action: {
          type: String,
          enum: ['created', 'renewed', 'upgraded', 'downgraded', 'cancelled', 'expired'],
        },
        fromPlan: String,
        toPlan: String,
        date: { type: Date, default: Date.now },
        reason: String,
      },
    ],
  },
  {
    timestamps: true,
  }
)

// 索引
subscriptionPlanSchema.index({ code: 1 })
subscriptionPlanSchema.index({ isActive: 1, sortOrder: 1 })

subscriptionSchema.index({ userId: 1 })
subscriptionSchema.index({ status: 1 })
subscriptionSchema.index({ endDate: 1 })
subscriptionSchema.index({ userId: 1, status: 1 })

export const SubscriptionPlan = mongoose.model<ISubscriptionPlan>('SubscriptionPlan', subscriptionPlanSchema)
export const Subscription = mongoose.model<ISubscription>('Subscription', subscriptionSchema)
