import api from './api'

export interface Video {
  _id: string
  filename: string
  originalFilename: string
  fileSize: number
  duration: number
  resolution: {
    width: number
    height: number
  }
  format: string
  contentType: string
  thumbnail?: string
  thumbnails: string[]
  tags: string[]
  status: string
  createdAt: string
}

export interface UploadProgress {
  loaded: number
  total: number
  percentage: number
}

export const videoService = {
  // 获取视频列表
  async getVideos(params?: {
    page?: number
    limit?: number
    contentType?: string
    search?: string
  }): Promise<{ videos: Video[]; pagination: any }> {
    const response = await api.get('/videos', { params })
    return response.data
  },

  // 获取视频详情
  async getVideo(id: string): Promise<Video> {
    const response = await api.get(`/videos/${id}`)
    return response.data
  },

  // 上传视频
  async uploadVideo(
    file: File,
    onProgress?: (progress: UploadProgress) => void
  ): Promise<Video> {
    const formData = new FormData()
    formData.append('video', file)

    const response = await api.post('/videos', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentage = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          )
          onProgress({
            loaded: progressEvent.loaded,
            total: progressEvent.total,
            percentage,
          })
        }
      },
    })

    return response.data
  },

  // 更新视频信息
  async updateVideo(
    id: string,
    data: { contentType?: string; tags?: string[] }
  ): Promise<Video> {
    const response = await api.patch(`/videos/${id}`, data)
    return response.data
  },

  // 删除视频
  async deleteVideo(id: string): Promise<void> {
    await api.delete(`/videos/${id}`)
  },

  // 获取视频统计
  async getVideoStats(): Promise<any> {
    const response = await api.get('/videos/stats')
    return response.data
  },
}
