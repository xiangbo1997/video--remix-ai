/**
 * 模板服务
 * 处理模板市场相关的 API 调用
 */

import { api } from './api'

const API_BASE = '/api/v1/templates'

export interface Template {
  _id: string
  name: string
  description: string
  category: string
  thumbnail: string
  previewVideo?: string
  config: {
    outputRatios: string[]
    maxDuration: number
    transitionStyle: string
    musicEnabled: boolean
    subtitleEnabled: boolean
    watermarkEnabled: boolean
    effects?: {
      filter?: string
      speed?: number
      colorGrading?: string
    }
    aiConfig?: {
      highlightCount: number
      temperature: number
      contentFocus?: string[]
    }
  }
  stats: {
    usageCount: number
    rating: number
    ratingCount: number
  }
  creatorId?: string
  creatorName?: string
  isSystem: boolean
  isPublic: boolean
  isPremium: boolean
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface TemplateListResponse {
  success: boolean
  data: {
    templates: Template[]
    pagination: {
      page: number
      limit: number
      total: number
      pages: number
    }
  }
}

export interface TemplateCategory {
  value: string
  label: string
  count: number
}

class TemplateService {
  /**
   * 获取模板列表
   */
  async getTemplates(params: {
    page?: number
    limit?: number
    category?: string
    search?: string
    sort?: 'popular' | 'rating' | 'newest'
  } = {}): Promise<TemplateListResponse['data']> {
    const queryParams: Record<string, any> = {}
    if (params.page) queryParams.page = params.page
    if (params.limit) queryParams.limit = params.limit
    if (params.category && params.category !== 'all') queryParams.category = params.category
    if (params.search) queryParams.search = params.search
    if (params.sort) queryParams.sort = params.sort

    const response = await api.get(API_BASE, { params: queryParams })
    return response.data.data
  }

  /**
   * 获取推荐模板
   */
  async getFeaturedTemplates(): Promise<Template[]> {
    const response = await api.get(`${API_BASE}/featured`)
    return response.data.data
  }

  /**
   * 获取单个模板详情
   */
  async getTemplate(id: string): Promise<Template> {
    const response = await api.get(`${API_BASE}/${id}`)
    return response.data.data
  }

  /**
   * 创建模板
   */
  async createTemplate(data: {
    name: string
    description: string
    category: string
    thumbnail?: string
    config?: Partial<Template['config']>
    tags?: string[]
    isPublic?: boolean
  }): Promise<Template> {
    const response = await api.post(API_BASE, data)
    return response.data.data
  }

  /**
   * 更新模板
   */
  async updateTemplate(id: string, data: Partial<Template>): Promise<Template> {
    const response = await api.put(`${API_BASE}/${id}`, data)
    return response.data.data
  }

  /**
   * 删除模板
   */
  async deleteTemplate(id: string): Promise<void> {
    await api.delete(`${API_BASE}/${id}`)
  }

  /**
   * 使用模板
   */
  async useTemplate(id: string): Promise<{ config: Template['config']; category: string }> {
    const response = await api.post(`${API_BASE}/${id}/use`)
    return response.data.data
  }

  /**
   * 评价模板
   */
  async rateTemplate(id: string, rating: number): Promise<{ rating: number; ratingCount: number }> {
    const response = await api.post(`${API_BASE}/${id}/rate`, { rating })
    return response.data.data
  }

  /**
   * 获取模板分类统计
   */
  async getCategories(): Promise<TemplateCategory[]> {
    const response = await api.get(`${API_BASE}/categories`)
    return response.data.data
  }
}

export const templateService = new TemplateService()
