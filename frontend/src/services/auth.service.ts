import api from './api'

export interface RegisterData {
  username: string
  email: string
  password: string
}

export interface LoginData {
  email: string
  password: string
}

export interface AuthResponse {
  user: {
    id: string
    username: string
    email: string
    avatar?: string
    subscription: any
    quota: any
  }
  token: string
  refreshToken: string
}

export const authService = {
  // 注册
  async register(data: RegisterData): Promise<AuthResponse> {
    const response = await api.post('/auth/register', data)
    return response.data
  },

  // 登录
  async login(data: LoginData): Promise<AuthResponse> {
    const response = await api.post('/auth/login', data)
    return response.data
  },

  // 登出
  async logout(): Promise<void> {
    await api.post('/auth/logout')
  },

  // 刷新token
  async refreshToken(refreshToken: string): Promise<{ token: string }> {
    const response = await api.post('/auth/refresh', { refreshToken })
    return response.data
  },

  // 更新个人资料
  async updateProfile(data: { username?: string; avatar?: string }): Promise<{
    id: string
    username: string
    email: string
    avatar?: string
  }> {
    const response = await api.patch('/users/me', data)
    return response.data
  },

  // 修改密码（需验证当前密码）
  async changePassword(data: { currentPassword: string; newPassword: string }): Promise<void> {
    await api.patch('/users/me/password', data)
  },
}
