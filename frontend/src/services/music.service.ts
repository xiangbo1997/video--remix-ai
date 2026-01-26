/**
 * 音乐服务
 * 处理音乐库相关的 API 调用
 */

import { api } from './api'

const API_BASE = '/api/v1/music'

export interface Music {
  _id: string
  name: string
  artist: string
  album?: string
  duration: number
  genre: string
  mood: string[]
  category: string
  bpm?: number
  key?: string
  filePath: string
  coverImage?: string
  waveform?: string
  stats: {
    playCount: number
    useCount: number
    rating: number
    ratingCount: number
  }
  isSystem: boolean
  isPublic: boolean
  isPremium: boolean
  tags: string[]
  uploaderId?: string
  uploaderName?: string
  createdAt: string
}

export interface MusicListResponse {
  success: boolean
  data: {
    music: Music[]
    pagination: {
      page: number
      limit: number
      total: number
      pages: number
    }
  }
}

class MusicService {
  /**
   * 获取音乐列表
   */
  async getMusicList(params: {
    page?: number
    limit?: number
    genre?: string
    mood?: string
    category?: string
    search?: string
    sort?: 'popular' | 'newest' | 'duration'
  } = {}): Promise<MusicListResponse['data']> {
    const response = await api.get(API_BASE, { params })
    return response.data.data
  }

  /**
   * 获取推荐音乐
   */
  async getFeaturedMusic(): Promise<Music[]> {
    const response = await api.get(`${API_BASE}/featured`)
    return response.data.data
  }

  /**
   * 获取音乐详情
   */
  async getMusic(id: string): Promise<Music> {
    const response = await api.get(`${API_BASE}/${id}`)
    return response.data.data
  }

  /**
   * 获取音乐分类
   */
  async getCategories(): Promise<{ value: string; label: string; count: number }[]> {
    const response = await api.get(`${API_BASE}/categories`)
    return response.data.data
  }

  /**
   * 获取音乐风格
   */
  async getGenres(): Promise<{ value: string; label: string; count: number }[]> {
    const response = await api.get(`${API_BASE}/genres`)
    return response.data.data
  }

  /**
   * 获取音乐情绪标签
   */
  async getMoods(): Promise<{ value: string; label: string; count: number }[]> {
    const response = await api.get(`${API_BASE}/moods`)
    return response.data.data
  }

  /**
   * 播放音乐（增加播放次数）
   */
  async playMusic(id: string): Promise<void> {
    await api.post(`${API_BASE}/${id}/play`)
  }

  /**
   * 使用音乐（增加使用次数）
   */
  async useMusic(id: string): Promise<void> {
    await api.post(`${API_BASE}/${id}/use`)
  }

  /**
   * 获取音乐流地址
   */
  getStreamUrl(id: string): string {
    return `${API_BASE}/stream/${id}`
  }

  /**
   * 上传音乐
   */
  async uploadMusic(file: File, metadata: {
    name: string
    artist: string
    genre: string
    mood: string[]
    category: string
    tags?: string[]
    isPublic?: boolean
  }): Promise<Music> {
    const formData = new FormData()
    formData.append('file', file)
    Object.entries(metadata).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        formData.append(key, JSON.stringify(value))
      } else if (value !== undefined) {
        formData.append(key, String(value))
      }
    })

    const response = await api.post(API_BASE, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })

    return response.data.data
  }

  /**
   * 删除音乐
   */
  async deleteMusic(id: string): Promise<void> {
    await api.delete(`${API_BASE}/${id}`)
  }
}

export const musicService = new MusicService()
