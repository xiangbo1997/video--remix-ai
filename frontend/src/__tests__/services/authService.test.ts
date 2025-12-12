import { describe, it, expect, vi, beforeEach } from 'vitest'
import { authService } from '@/services/auth.service'
import api from '@/services/api'

// Mock api
vi.mock('@/services/api', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
  },
}))

describe('authService', () => {
  const mockApi = vi.mocked(api)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('register', () => {
    it('成功注册返回用户信息和token', async () => {
      const mockResponse = {
        data: {
          user: {
            id: 'user-123',
            username: 'newuser',
            email: 'new@example.com',
            subscription: { plan: 'free', status: 'active' },
            quota: { monthlyTasks: 10, usedTasks: 0 },
          },
          token: 'access-token',
          refreshToken: 'refresh-token',
        },
      }

      mockApi.post.mockResolvedValue(mockResponse)

      const result = await authService.register({
        username: 'newuser',
        email: 'new@example.com',
        password: 'password123',
      })

      expect(mockApi.post).toHaveBeenCalledWith('/auth/register', {
        username: 'newuser',
        email: 'new@example.com',
        password: 'password123',
      })
      expect(result).toEqual(mockResponse.data)
    })

    it('注册失败时抛出错误', async () => {
      const mockError = new Error('Email already exists')
      mockApi.post.mockRejectedValue(mockError)

      await expect(
        authService.register({
          username: 'existing',
          email: 'existing@example.com',
          password: 'password',
        })
      ).rejects.toThrow('Email already exists')
    })
  })

  describe('login', () => {
    it('成功登录返回用户信息和token', async () => {
      const mockResponse = {
        data: {
          user: {
            id: 'user-123',
            username: 'testuser',
            email: 'test@example.com',
            subscription: { plan: 'pro', status: 'active' },
            quota: { monthlyTasks: 100, usedTasks: 25 },
          },
          token: 'new-access-token',
          refreshToken: 'new-refresh-token',
        },
      }

      mockApi.post.mockResolvedValue(mockResponse)

      const result = await authService.login({
        email: 'test@example.com',
        password: 'password123',
      })

      expect(mockApi.post).toHaveBeenCalledWith('/auth/login', {
        email: 'test@example.com',
        password: 'password123',
      })
      expect(result).toEqual(mockResponse.data)
    })

    it('登录失败时抛出错误', async () => {
      const mockError = new Error('Invalid credentials')
      mockApi.post.mockRejectedValue(mockError)

      await expect(
        authService.login({
          email: 'wrong@example.com',
          password: 'wrongpassword',
        })
      ).rejects.toThrow('Invalid credentials')
    })
  })

  describe('logout', () => {
    it('调用登出API', async () => {
      mockApi.post.mockResolvedValue({ data: {} })

      await authService.logout()

      expect(mockApi.post).toHaveBeenCalledWith('/auth/logout')
    })
  })

  describe('refreshToken', () => {
    it('成功刷新token', async () => {
      const mockResponse = {
        data: {
          token: 'new-access-token',
        },
      }

      mockApi.post.mockResolvedValue(mockResponse)

      const result = await authService.refreshToken('old-refresh-token')

      expect(mockApi.post).toHaveBeenCalledWith('/auth/refresh', {
        refreshToken: 'old-refresh-token',
      })
      expect(result).toEqual({ token: 'new-access-token' })
    })

    it('刷新token失败时抛出错误', async () => {
      const mockError = new Error('Invalid refresh token')
      mockApi.post.mockRejectedValue(mockError)

      await expect(authService.refreshToken('invalid-token')).rejects.toThrow(
        'Invalid refresh token'
      )
    })
  })
})
