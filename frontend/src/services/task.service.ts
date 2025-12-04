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
  }
  cost: {
    aiTokens: number
    aiCost: number
    processingTime: number
  }
  createdAt: string
  updatedAt: string
}

export interface CreateTaskData {
  videoId: string
  name?: string
  contentType: string
  config: {
    outputRatios: string[]
    maxDuration?: number
    aiService: string
    aiModel?: string
    temperature?: number
    highlightCount?: number
    transitionStyle?: string
    musicEnabled?: boolean
    musicId?: string
    subtitleEnabled?: boolean
    watermarkEnabled?: boolean
  }
}

export const taskService = {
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
