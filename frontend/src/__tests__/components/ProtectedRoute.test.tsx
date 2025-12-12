import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import ProtectedRoute from '@/components/ProtectedRoute'
import { useAuthStore } from '@/stores/authStore'

// Mock useAuthStore
vi.mock('@/stores/authStore', () => ({
  useAuthStore: vi.fn(),
}))

describe('ProtectedRoute', () => {
  const mockUseAuthStore = vi.mocked(useAuthStore)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  const renderWithRouter = (initialPath: string = '/protected') => {
    return render(
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/protected" element={<div>Protected Content</div>} />
            <Route path="/dashboard" element={<div>Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )
  }

  describe('已认证用户', () => {
    beforeEach(() => {
      mockUseAuthStore.mockReturnValue({
        isAuthenticated: true,
        user: {
          id: 'user-1',
          username: 'testuser',
          email: 'test@example.com',
          subscription: { plan: 'free', status: 'active' },
          quota: { monthlyTasks: 10, usedTasks: 0, storageGb: 1, usedStorageGb: 0 },
        },
        token: 'valid-token',
        refreshToken: 'refresh-token',
        setAuth: vi.fn(),
        updateUser: vi.fn(),
        logout: vi.fn(),
      })
    })

    it('允许访问受保护的内容', () => {
      renderWithRouter('/protected')

      expect(screen.getByText('Protected Content')).toBeInTheDocument()
      expect(screen.queryByText('Login Page')).not.toBeInTheDocument()
    })

    it('允许访问仪表板', () => {
      renderWithRouter('/dashboard')

      expect(screen.getByText('Dashboard')).toBeInTheDocument()
    })
  })

  describe('未认证用户', () => {
    beforeEach(() => {
      mockUseAuthStore.mockReturnValue({
        isAuthenticated: false,
        user: null,
        token: null,
        refreshToken: null,
        setAuth: vi.fn(),
        updateUser: vi.fn(),
        logout: vi.fn(),
      })
    })

    it('重定向到登录页', () => {
      renderWithRouter('/protected')

      expect(screen.getByText('Login Page')).toBeInTheDocument()
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
    })

    it('访问仪表板时也重定向到登录页', () => {
      renderWithRouter('/dashboard')

      expect(screen.getByText('Login Page')).toBeInTheDocument()
      expect(screen.queryByText('Dashboard')).not.toBeInTheDocument()
    })
  })
})
