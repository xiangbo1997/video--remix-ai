import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { lazy, Suspense } from 'react'

// Components
import ProtectedRoute from '@/components/ProtectedRoute'
import AuthDebug from '@/components/AuthDebug'
import ErrorBoundary from '@/components/ErrorBoundary'
import { ToastProvider } from '@/components/Toast'
import { PWAUpdatePrompt, OfflineIndicator } from '@/hooks/usePWA'

// Layouts - 不懒加载，因为是核心布局
import MainLayout from '@/layouts/MainLayout'
import AuthLayout from '@/layouts/AuthLayout'

// 加载状态组件
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[400px]">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand-primary"></div>
  </div>
)

// 懒加载页面组件 - 优化首屏加载
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const CreateTask = lazy(() => import('@/pages/CreateTask'))
const TaskList = lazy(() => import('@/pages/TaskList'))
const TaskDetail = lazy(() => import('@/pages/TaskDetail'))
const VideoLibrary = lazy(() => import('@/pages/VideoLibrary'))
const TemplateMarket = lazy(() => import('@/pages/TemplateMarket'))
const MusicLibrary = lazy(() => import('@/pages/MusicLibrary'))
const Settings = lazy(() => import('@/pages/Settings'))
const AIModels = lazy(() => import('@/pages/AIModels'))
const Subscription = lazy(() => import('@/pages/Subscription'))
const Analytics = lazy(() => import('@/pages/Analytics'))
const Profile = lazy(() => import('@/pages/Profile'))
const Login = lazy(() => import('@/pages/auth/Login'))
const Register = lazy(() => import('@/pages/auth/Register'))

function App() {
  const { isAuthenticated } = useAuthStore()

  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
          <AuthDebug />
          <OfflineIndicator />
          <PWAUpdatePrompt />
          <Suspense fallback={<PageLoader />}>
          <Routes>
          {/* 公开路由 */}
          <Route element={<AuthLayout />}>
            <Route
              path="/login"
              element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
            />
            <Route
              path="/register"
              element={isAuthenticated ? <Navigate to="/" replace /> : <Register />}
            />
          </Route>

          {/* 受保护路由 */}
          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/create" element={<CreateTask />} />
              <Route path="/tasks" element={<TaskList />} />
              <Route path="/tasks/:id" element={<TaskDetail />} />
              <Route path="/library" element={<VideoLibrary />} />
              <Route path="/templates" element={<TemplateMarket />} />
              <Route path="/music" element={<MusicLibrary />} />
              <Route path="/ai-models" element={<AIModels />} />
              <Route path="/subscription" element={<Subscription />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
          </Route>

            {/* 404 */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ToastProvider>
  </ErrorBoundary>
  )
}

export default App
