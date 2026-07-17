import axios, { AxiosError, AxiosRequestConfig } from 'axios'
import { useAuthStore } from '@/stores/authStore'

// 使用相对路径，通过 Vite 代理转发到后端
// 开发环境: /api/v1 -> http://localhost:3000/api/v1 (通过 Vite 代理)
// 生产环境: 可以通过 VITE_API_URL 环境变量配置
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'

// 创建axios实例
export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // 允许携带 cookies
})

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    const { token } = useAuthStore.getState()
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response.data
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean }

    // 处理401错误（token过期）
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true

      try {
        const { refreshToken } = useAuthStore.getState()
        
        if (refreshToken) {
          // 刷新token
          const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
            refreshToken,
          })

          const { token: newToken } = response.data.data

          // 更新token
          useAuthStore.setState({ token: newToken })

          // 重试原始请求
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`
          }
          return api(originalRequest)
        }
      } catch (refreshError) {
        // 刷新失败，登出用户
        useAuthStore.getState().logout()
        window.location.href = '/login'
        return Promise.reject(refreshError)
      }
    }

    // 超时/网络错误没有 response body，需单独给出可读提示
    if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message)) {
      return Promise.reject(new Error('请求超时，视频分析耗时较长，请稍后重试或缩短视频'))
    }
    if (!error.response) {
      return Promise.reject(new Error('网络连接失败，请检查网络后重试'))
    }

    // 返回错误信息
    const errorData = error.response?.data as { error?: { message?: string }; message?: string } | undefined
    const errorMessage = errorData?.error?.message || errorData?.message || '请求失败'
    return Promise.reject(new Error(errorMessage))
  }
)

export default api
