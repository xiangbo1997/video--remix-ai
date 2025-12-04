import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { useState } from 'react'

export default function MainLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const [showUserMenu, setShowUserMenu] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navItems = [
    { path: '/', label: '仪表盘', icon: '📊' },
    { path: '/create', label: '创建任务', icon: '➕' },
    { path: '/tasks', label: '我的任务', icon: '📋' },
    { path: '/library', label: '素材库', icon: '🎬' },
    { path: '/templates', label: '模板市场', icon: '🎨' },
    { path: '/ai-models', label: 'AI模型', icon: '🤖' },
    { path: '/settings', label: '设置', icon: '⚙️' },
  ]

  return (
    <div className="min-h-screen bg-bg-primary">
      {/* Header */}
      <header className="h-16 border-b border-border-primary bg-bg-primary/80 backdrop-blur-lg fixed top-0 left-0 right-0 z-50">
        <div className="h-full px-6 flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <h1 className="text-xl font-bold text-gradient">Video Remix AI</h1>
          </div>
          
          <div className="flex items-center space-x-4">
            <div className="text-text-secondary text-sm">
              {user?.subscription?.plan === 'enterprise' ? '🔥 企业版' : 
               user?.subscription?.plan === 'pro' ? '💎 专业版' : 
               user?.subscription?.plan === 'basic' ? '⭐ 基础版' : '🆓 免费版'}
            </div>
            
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-bg-tertiary transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-brand flex items-center justify-center text-white font-semibold">
                  {user?.username?.[0]?.toUpperCase() || 'U'}
                </div>
                <span className="text-text-primary text-sm">{user?.username}</span>
              </button>
              
              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-bg-tertiary border border-border-primary rounded-lg shadow-lg py-2">
                  <Link
                    to="/settings"
                    className="block px-4 py-2 text-text-primary hover:bg-bg-secondary transition-colors"
                    onClick={() => setShowUserMenu(false)}
                  >
                    ⚙️ 设置
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-accent-error hover:bg-bg-secondary transition-colors"
                  >
                    🚪 退出登录
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Sidebar */}
      <aside className="fixed left-0 top-16 bottom-0 w-60 border-r border-border-primary bg-bg-secondary">
        <nav className="p-4 space-y-2">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              data-testid={`nav-${item.path.replace('/', '')}`}
              className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-all ${
                location.pathname === item.path
                  ? 'bg-gradient-brand text-white'
                  : 'text-text-secondary hover:bg-bg-primary hover:text-text-primary'
              }`}
            >
              <span className="text-xl">{item.icon}</span>
              <span className="font-medium">{item.label}</span>
            </Link>
          ))}
        </nav>
        
        {/* 配额显示 */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-border-primary">
          <div className="bg-bg-tertiary rounded-lg p-3">
            <div className="text-text-secondary text-xs mb-2">本月配额</div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-text-primary text-sm">任务</span>
              <span className="text-text-primary text-sm font-semibold">
                {user?.quota?.usedTasks || 0}/{user?.quota?.monthlyTasks || 0}
              </span>
            </div>
            <div className="w-full bg-bg-primary rounded-full h-2">
              <div
                className="bg-gradient-brand h-2 rounded-full transition-all"
                style={{
                  width: `${Math.min(((user?.quota?.usedTasks || 0) / (user?.quota?.monthlyTasks || 1)) * 100, 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-60 mt-16 p-8">
        <Outlet />
      </main>
    </div>
  )
}
