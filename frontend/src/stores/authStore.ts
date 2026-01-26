import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface User {
  id: string
  username: string
  email: string
  avatar?: string
  subscription: {
    plan: string
    status: string
  }
  quota: {
    monthlyTasks: number
    usedTasks: number
    storageGb: number
    usedStorageGb: number
  }
  stats?: {
    totalTasks: number
    completedTasks: number
    totalVideos: number
    totalAiCost?: number
  }
  createdAt?: string
  lastLoginAt?: string
}

export interface AuthState {
  user: User | null
  token: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  setAuth: (user: User, token: string, refreshToken: string) => void
  updateUser: (user: Partial<User>) => void
  updateProfile: (data: { username?: string; email?: string; avatar?: string }) => Promise<void>
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      refreshToken: null,
      isAuthenticated: false,

      setAuth: (user, token, refreshToken) => {
        // 同时保存到 localStorage 以便其他服务使用
        localStorage.setItem('token', token)
        set({
          user,
          token,
          refreshToken,
          isAuthenticated: true,
        })
      },

      updateUser: (userData) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...userData } : null,
        })),

      updateProfile: async (data) => {
        const token = get().token
        if (!token) throw new Error('未登录')

        const response = await fetch('/api/v1/users/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(data),
        })

        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.message || '更新失败')
        }

        const result = await response.json()
        set((state) => ({
          user: state.user ? { ...state.user, ...result.data } : null,
        }))
      },

      logout: () => {
        localStorage.removeItem('token')
        set({
          user: null,
          token: null,
          refreshToken: null,
          isAuthenticated: false,
        })
      },
    }),
    {
      name: 'auth-storage',
    }
  )
)
