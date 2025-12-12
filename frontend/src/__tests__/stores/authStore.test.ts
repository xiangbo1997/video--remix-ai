import { describe, it, expect, beforeEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useAuthStore } from '@/stores/authStore'

describe('authStore', () => {
  // 每个测试前重置 store
  beforeEach(() => {
    const { result } = renderHook(() => useAuthStore())
    act(() => {
      result.current.logout()
    })
  })

  describe('初始状态', () => {
    it('默认未认证状态', () => {
      const { result } = renderHook(() => useAuthStore())

      expect(result.current.isAuthenticated).toBe(false)
      expect(result.current.user).toBeNull()
      expect(result.current.token).toBeNull()
      expect(result.current.refreshToken).toBeNull()
    })
  })

  describe('setAuth', () => {
    it('设置认证信息后状态正确更新', () => {
      const { result } = renderHook(() => useAuthStore())

      const mockUser = {
        id: 'user-123',
        username: 'testuser',
        email: 'test@example.com',
        subscription: {
          plan: 'free',
          status: 'active',
        },
        quota: {
          monthlyTasks: 10,
          usedTasks: 2,
          storageGb: 1,
          usedStorageGb: 0.5,
        },
      }

      act(() => {
        result.current.setAuth(mockUser, 'access-token', 'refresh-token')
      })

      expect(result.current.isAuthenticated).toBe(true)
      expect(result.current.user).toEqual(mockUser)
      expect(result.current.token).toBe('access-token')
      expect(result.current.refreshToken).toBe('refresh-token')
    })
  })

  describe('updateUser', () => {
    it('部分更新用户信息', () => {
      const { result } = renderHook(() => useAuthStore())

      const mockUser = {
        id: 'user-123',
        username: 'testuser',
        email: 'test@example.com',
        subscription: {
          plan: 'free',
          status: 'active',
        },
        quota: {
          monthlyTasks: 10,
          usedTasks: 2,
          storageGb: 1,
          usedStorageGb: 0.5,
        },
      }

      act(() => {
        result.current.setAuth(mockUser, 'token', 'refresh')
      })

      act(() => {
        result.current.updateUser({
          username: 'newusername',
          avatar: 'avatar-url',
        })
      })

      expect(result.current.user?.username).toBe('newusername')
      expect(result.current.user?.avatar).toBe('avatar-url')
      expect(result.current.user?.email).toBe('test@example.com') // 保持不变
    })

    it('未认证时更新用户信息返回 null', () => {
      const { result } = renderHook(() => useAuthStore())

      act(() => {
        result.current.updateUser({ username: 'newname' })
      })

      expect(result.current.user).toBeNull()
    })
  })

  describe('logout', () => {
    it('登出后清除所有认证信息', () => {
      const { result } = renderHook(() => useAuthStore())

      const mockUser = {
        id: 'user-123',
        username: 'testuser',
        email: 'test@example.com',
        subscription: {
          plan: 'free',
          status: 'active',
        },
        quota: {
          monthlyTasks: 10,
          usedTasks: 2,
          storageGb: 1,
          usedStorageGb: 0.5,
        },
      }

      act(() => {
        result.current.setAuth(mockUser, 'token', 'refresh')
      })

      expect(result.current.isAuthenticated).toBe(true)

      act(() => {
        result.current.logout()
      })

      expect(result.current.isAuthenticated).toBe(false)
      expect(result.current.user).toBeNull()
      expect(result.current.token).toBeNull()
      expect(result.current.refreshToken).toBeNull()
    })
  })
})
