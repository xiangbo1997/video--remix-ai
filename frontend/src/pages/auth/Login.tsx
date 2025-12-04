import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { authService } from '@/services/auth.service'
import { useAuthStore } from '@/stores/authStore'

export default function Login() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await authService.login(formData)
      console.log('登录成功:', response)
      
      // 设置认证状态
      setAuth(response.user, response.token, response.refreshToken)
      
      // 延迟跳转，确保状态已更新
      setTimeout(() => {
        navigate('/', { replace: true })
      }, 100)
    } catch (err: any) {
      console.error('登录失败:', err)
      setError(err.message || '登录失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-bg-tertiary border border-border-primary rounded-xl p-8">
      <h2 className="text-2xl font-bold text-text-primary mb-6">登录</h2>
      
      {error && (
        <div className="bg-accent-error/10 border border-accent-error/20 rounded-lg p-4 mb-6">
          <p className="text-accent-error text-sm">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-text-secondary text-sm mb-2">邮箱</label>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="w-full bg-bg-secondary border border-border-primary rounded-lg px-4 py-3 text-text-primary focus:outline-none focus:border-brand-primary"
            placeholder="your@email.com"
            required
          />
        </div>

        <div>
          <label className="block text-text-secondary text-sm mb-2">密码</label>
          <input
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            className="w-full bg-bg-secondary border border-border-primary rounded-lg px-4 py-3 text-text-primary focus:outline-none focus:border-brand-primary"
            placeholder="••••••••"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full gradient-brand text-white font-semibold py-3 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {loading ? '登录中...' : '登录'}
        </button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-text-secondary text-sm">
          还没有账号？{' '}
          <Link to="/register" className="text-brand-primary hover:underline">
            立即注册
          </Link>
        </p>
      </div>
    </div>
  )
}
