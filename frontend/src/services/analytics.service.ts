/**
 * 分析统计服务
 * 处理用户使用统计相关的 API 调用
 */

import { api } from './api'

const API_BASE = '/api/v1/analytics'

export interface UsageStats {
  tasks: {
    total: number
    completed: number
    failed: number
    processing: number
    thisMonth: number
    lastMonth: number
  }
  videos: {
    total: number
    totalDuration: number
    totalSize: number
    thisMonth: number
  }
  storage: {
    used: number
    limit: number
    percentage: number
  }
  aiUsage: {
    totalTokens: number
    totalCost: number
    byProvider: Record<string, { tokens: number; cost: number }>
  }
}

export interface DailyStats {
  date: string
  tasks: number
  videos: number
  duration: number
}

export interface PopularTemplate {
  templateId: string
  templateName: string
  usageCount: number
  category: string
}

class AnalyticsService {
  /**
   * 获取用户使用统计概览
   * 对应后端: GET /analytics/dashboard
   */
  async getUsageStats(): Promise<UsageStats> {
    const response = await api.get(`${API_BASE}/dashboard`)
    
    // 转换后端格式到前端格式
    const data = response.data.data
    return {
      tasks: {
        total: data.overview?.totalTasks || 0,
        completed: data.overview?.completedTasks || 0,
        failed: data.overview?.failedTasks || 0,
        processing: data.overview?.processingTasks || 0,
        thisMonth: data.overview?.totalTasks || 0,
        lastMonth: 0,
      },
      videos: {
        total: data.overview?.totalVideos || 0,
        totalDuration: 0,
        totalSize: data.storage?.used || 0,
        thisMonth: data.overview?.totalVideos || 0,
      },
      storage: {
        used: data.storage?.used || 0,
        limit: (data.storage?.limit || 1) * 1024 * 1024 * 1024, // GB to bytes
        percentage: data.storage?.percentage || 0,
      },
      aiUsage: {
        totalTokens: 0,
        totalCost: 0,
        byProvider: {},
      },
    }
  }

  /**
   * 获取每日统计数据
   * 对应后端: GET /analytics/tasks?days=N
   */
  async getDailyStats(days = 30): Promise<DailyStats[]> {
    const response = await api.get(`${API_BASE}/tasks`, {
      params: { days }
    })

    // 转换后端格式到前端格式
    const dailyTrend = response.data.data?.dailyTrend || []
    return dailyTrend.map((item: any) => ({
      date: item._id,
      tasks: item.total || 0,
      videos: 0,
      duration: 0,
    }))
  }

  /**
   * 获取热门模板
   */
  async getPopularTemplates(limit = 5): Promise<PopularTemplate[]> {
    const response = await api.get('/api/v1/templates', {
      params: { sort: 'popular', limit }
    })

    return (response.data.data?.templates || []).map((t: any) => ({
      templateId: t._id,
      templateName: t.name,
      usageCount: t.stats?.usageCount || 0,
      category: t.category,
    }))
  }

  /**
   * 获取AI使用统计
   * 对应后端: GET /analytics/ai-usage
   */
  async getAIUsageStats(): Promise<{
    totalTokens: number
    totalCost: number
    byProvider: Record<string, { tokens: number; cost: number; requests: number }>
    byDay: Array<{ date: string; tokens: number; cost: number }>
  }> {
    const response = await api.get(`${API_BASE}/ai-usage`)
    const data = response.data.data

    // 转换后端格式
    const byProvider: Record<string, { tokens: number; cost: number; requests: number }> = {}
    if (data.byService) {
      data.byService.forEach((item: any) => {
        byProvider[item._id || 'unknown'] = {
          tokens: item.totalTokens || 0,
          cost: item.totalCost || 0,
          requests: item.count || 0,
        }
      })
    }

    return {
      totalTokens: data.totals?.totalTokens || 0,
      totalCost: data.totals?.totalCost || 0,
      byProvider,
      byDay: (data.tokenTrend || []).map((item: any) => ({
        date: item._id,
        tokens: item.tokens || 0,
        cost: item.cost || 0,
      })),
    }
  }

  /**
   * 获取存储使用详情
   * 对应后端: GET /analytics/videos
   */
  async getStorageDetails(): Promise<{
    total: number
    used: number
    available: number
    byType: Record<string, number>
    largestFiles: Array<{ name: string; size: number; type: string; createdAt: string }>
  }> {
    const response = await api.get(`${API_BASE}/videos`)
    const data = response.data.data

    // 转换后端格式
    const byType: Record<string, number> = {}
    if (data.byContentType) {
      data.byContentType.forEach((item: any) => {
        byType[item._id || 'unknown'] = item.totalSize || 0
      })
    }

    return {
      total: 10 * 1024 * 1024 * 1024, // 10GB default
      used: Object.values(byType).reduce((sum, size) => sum + size, 0),
      available: 10 * 1024 * 1024 * 1024,
      byType,
      largestFiles: (data.mostUsedVideos || []).map((v: any) => ({
        name: v.originalFilename || 'Unknown',
        size: 0,
        type: 'video',
        createdAt: v.createdAt || new Date().toISOString(),
      })),
    }
  }

  /**
   * 导出统计报告
   * 对应后端: GET /analytics/export
   */
  async exportReport(format: 'json' | 'csv' = 'json', days = 30): Promise<Blob> {
    const response = await api.get(`${API_BASE}/export`, {
      params: { format, days },
      responseType: 'blob'
    })

    return response.data
  }
}

export const analyticsService = new AnalyticsService()
