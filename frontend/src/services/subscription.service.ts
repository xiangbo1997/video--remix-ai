/**
 * 订阅服务
 * 处理订阅计划相关的 API 调用
 */

import { api } from './api'

const API_BASE = '/api/v1/subscriptions'

export interface SubscriptionPlan {
  _id: string
  name: string
  code: 'free' | 'basic' | 'pro' | 'enterprise'
  description: string
  price: {
    monthly: number
    yearly: number
    currency: string
  }
  limits: {
    monthlyTasks: number
    maxVideoDuration: number
    maxStorageGb: number
    maxVideoSize: number
    outputFormats: string[]
    aiModels: string[]
    watermarkFree: boolean
    priorityProcessing: boolean
    customTemplates: boolean
    apiAccess: boolean
  }
  features: string[]
  isActive: boolean
  sortOrder: number
}

export interface Subscription {
  _id: string
  userId: string
  planId: string
  planCode: string
  status: 'active' | 'trialing' | 'cancelled' | 'expired' | 'past_due'
  billingCycle: 'monthly' | 'yearly'
  startDate: string
  endDate: string
  cancelledAt?: string
  payment: {
    provider: string
    amount: number
    currency: string
    lastPaymentDate: string
    nextPaymentDate: string
  }
  autoRenew: boolean
  history: Array<{
    action: string
    fromPlan?: string
    toPlan?: string
    date: string
    reason?: string
  }>
}

export interface CurrentSubscriptionResponse {
  plan: SubscriptionPlan
  subscription: Subscription | null
  isFreePlan: boolean
}

class SubscriptionService {
  /**
   * 获取所有订阅计划
   */
  async getPlans(): Promise<SubscriptionPlan[]> {
    const response = await api.get(`${API_BASE}/plans`)
    return response.data.data
  }

  /**
   * 获取当前用户的订阅信息
   */
  async getCurrentSubscription(): Promise<CurrentSubscriptionResponse> {
    const response = await api.get(`${API_BASE}/current`)
    return response.data.data
  }

  /**
   * 创建订阅
   */
  async createSubscription(data: {
    planId: string
    billingCycle: 'monthly' | 'yearly'
    paymentProvider?: string
  }): Promise<Subscription> {
    const response = await api.post(API_BASE, data)
    return response.data.data
  }

  /**
   * 升级/降级订阅
   */
  async changeSubscription(data: {
    planId: string
    billingCycle?: 'monthly' | 'yearly'
  }): Promise<Subscription> {
    const response = await api.put(`${API_BASE}/change`, data)
    return response.data.data
  }

  /**
   * 取消订阅
   */
  async cancelSubscription(reason?: string): Promise<void> {
    await api.post(`${API_BASE}/cancel`, { reason })
  }

  /**
   * 恢复订阅
   */
  async resumeSubscription(): Promise<Subscription> {
    const response = await api.post(`${API_BASE}/resume`)
    return response.data.data
  }

  /**
   * 获取订阅历史
   */
  async getHistory(page = 1, limit = 20): Promise<{
    subscriptions: Subscription[]
    pagination: { page: number; limit: number; total: number; pages: number }
  }> {
    const response = await api.get(`${API_BASE}/history`, {
      params: { page, limit }
    })
    return response.data.data
  }

  /**
   * 检查功能是否可用
   */
  async checkFeature(feature: string): Promise<{
    feature: string
    isAvailable: boolean
    limit: any
    planCode: string
  }> {
    const response = await api.get(`${API_BASE}/check/${feature}`)
    return response.data.data
  }
}

export const subscriptionService = new SubscriptionService()
