import api from './api'

export interface Task {
  _id: string
  userId: string
  videoId: any
  name: string
  contentType: string
  config: {
    outputRatios: string[]
    maxDuration: number
    aiService: string
    aiModel?: string
    musicEnabled: boolean
    subtitleEnabled: boolean
  }
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'
  progress: {
    current: number
    total: number
    stage: string
    message?: string
  }
  results: {
    analysis?: {
      duration: number
      highlights: Array<{
        startTime: number
        endTime: number
        score: number
        reason: string
        tags?: string[]
        source?: string
      }>
      scenes?: any[]
      summary?: string
      tags?: string[]
      aiProvider?: string
    }
    clips?: Array<{
      id: string
      start: number
      end: number
      score: number
      reason: string
    }>
    generated?: {
      title?: string
      description?: string
      tags?: string[]
      captions?: Array<{
        timestamp: number
        text: string
      }>
    }
    outputs?: Array<{
      ratio: string
      outputPath: string
      thumbnailPath?: string
      duration: number
      fileSize: number
      downloadUrl?: string
      resolution?: string
    }>
  }
  error?: {
    code: string
    message: string
  }
  cost: {
    aiTokens: number
    aiCost: number
    processingTime: number
  }
  createdAt: string
  updatedAt: string
  startedAt?: string
  completedAt?: string
}

// 用户选择的片段接口
export interface SelectedClip {
  startTime: number
  endTime: number
  score: number
  reason: string
}

export interface CreateTaskData {
  videoId: string
  name?: string
  contentType: string
  config: {
    outputRatios: string[]
    maxDuration?: number
    aiModelId?: string      // AI 模型 ID
    aiProvider?: string     // AI 提供商
    aiService?: string      // AI 服务（兼容旧字段）
    aiModel?: string        // AI 模型名称（兼容旧字段）
    temperature?: number
    highlightCount?: number
    editingStyle?: string   // 剪辑风格：viral/beat/cinematic/healing/retro/classic
    transitionStyle?: string
    musicEnabled?: boolean
    musicId?: string
    subtitleEnabled?: boolean
    watermarkEnabled?: boolean
    selectedClips?: SelectedClip[]  // 用户选择的精彩片段
  }
}

// 内置剪辑风格摘要（来自 GET /tasks/editing-styles）
export interface EditingStyle {
  key: string
  displayName: string
  description: string
  isDefault: boolean
}

export const taskService = {
  // 获取内置剪辑风格列表
  async getEditingStyles(): Promise<EditingStyle[]> {
    const response = await api.get('/tasks/editing-styles')
    return response.data
  },

  // 获取任务列表
  async getTasks(params?: {
    page?: number
    limit?: number
    status?: string
  }): Promise<{ tasks: Task[]; pagination: any }> {
    const response = await api.get('/tasks', { params })
    return response.data
  },

  // 获取任务详情
  async getTask(id: string): Promise<Task> {
    const response = await api.get(`/tasks/${id}`)
    return response.data
  },

  // 创建任务
  async createTask(data: CreateTaskData): Promise<Task> {
    const response = await api.post('/tasks', data)
    return response.data
  },

  // 取消任务
  async cancelTask(id: string): Promise<void> {
    await api.post(`/tasks/${id}/cancel`)
  },

  // 删除任务
  async deleteTask(id: string): Promise<void> {
    await api.delete(`/tasks/${id}`)
  },

  // 获取任务统计
  async getTaskStats(): Promise<any> {
    const response = await api.get('/tasks/stats')
    return response.data
  },
}
