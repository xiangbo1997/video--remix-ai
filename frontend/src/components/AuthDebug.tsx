import { useAuthStore } from '@/stores/authStore'

export default function AuthDebug() {
  const { user, token, isAuthenticated } = useAuthStore()

  // 仅在开发环境显示
  if (import.meta.env.PROD) return null

  return (
    <div className="fixed bottom-4 right-4 bg-bg-tertiary border border-border-primary rounded-lg p-4 max-w-sm text-xs">
      <div className="font-bold text-text-primary mb-2">认证状态调试</div>
      <div className="space-y-1 text-text-secondary">
        <div>
          认证状态: <span className={isAuthenticated ? 'text-accent-success' : 'text-accent-error'}>
            {isAuthenticated ? '✓ 已登录' : '✗ 未登录'}
          </span>
        </div>
        <div>用户: {user?.username || '无'}</div>
        <div>邮箱: {user?.email || '无'}</div>
        <div>Token: {token ? '✓ 存在' : '✗ 不存在'}</div>
        <div>订阅: {user?.subscription?.plan || '无'}</div>
      </div>
    </div>
  )
}
