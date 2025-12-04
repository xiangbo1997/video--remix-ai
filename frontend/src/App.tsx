import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

// Components
import ProtectedRoute from '@/components/ProtectedRoute'
import AuthDebug from '@/components/AuthDebug'

// Layouts
import MainLayout from '@/layouts/MainLayout'
import AuthLayout from '@/layouts/AuthLayout'

// Pages
import Dashboard from '@/pages/Dashboard'
import CreateTask from '@/pages/CreateTask'
import TaskList from '@/pages/TaskList'
import TaskDetail from '@/pages/TaskDetail'
import VideoLibrary from '@/pages/VideoLibrary'
import TemplateMarket from '@/pages/TemplateMarket'
import Settings from '@/pages/Settings'
import AIModels from '@/pages/AIModels'
import Login from '@/pages/auth/Login'
import Register from '@/pages/auth/Register'

function App() {
  const { isAuthenticated } = useAuthStore()

  return (
    <BrowserRouter>
      <AuthDebug />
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
            <Route path="/ai-models" element={<AIModels />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>

        {/* 404 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
