import { useState, useEffect } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { analyticsService, UsageStats } from '@/services/analytics.service'
import { subscriptionService, CurrentSubscriptionResponse } from '@/services/subscription.service'
import { useToast } from '@/components/Toast'

export default function Profile() {
  const { user, updateProfile } = useAuthStore()
  const toast = useToast()
  const [stats, setStats] = useState<UsageStats | null>(null)
  const [subscription, setSubscription] = useState<CurrentSubscriptionResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
  })

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [statsData, subData] = await Promise.all([
        analyticsService.getUsageStats(),
        subscriptionService.getCurrentSubscription(),
      ])
      setStats(statsData)
      setSubscription(subData)
    } catch (error) {
      console.error('Failed to load profile data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      await updateProfile(formData)
      setEditing(false)
      toast.success('资料更新成功')
    } catch (error: any) {
      toast.error(error.message || '更新失败')
    }
  }

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getPlanBadge = (plan: string) => {
    const badges: Record<string, { label: string; color: string }> = {
      free: { label: '免费版', color: 'bg-gray-500' },
      basic: { label: '基础版', color: 'bg-blue-500' },
      pro: { label: '专业版', color: 'bg-purple-500' },
      enterprise: { label: '企业版', color: 'bg-accent-warning' },
    }
    return badges[plan] || badges.free
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-48 bg-bg-tertiary rounded-xl" />
          <div className="h-64 bg-bg-tertiary rounded-xl" />
        </div>
      </div>
    )
  }

  const planBadge = getPlanBadge(subscription?.plan?.code || 'free')

  return (
    <div className="max-w-4xl mx-auto">
      {/* 个人信息卡片 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden mb-6">
        {/* 封面背景 */}
        <div className="h-32 bg-gradient-brand" />

        {/* 头像和基本信息 */}
        <div className="px-6 pb-6">
          <div className="flex items-end -mt-16 mb-4">
            <div className="w-32 h-32 bg-bg-secondary border-4 border-bg-tertiary rounded-full flex items-center justify-center text-5xl">
              {user?.avatar ? (
                <img src={user.avatar} alt="avatar" className="w-full h-full rounded-full object-cover" />
              ) : (
                user?.username?.[0]?.toUpperCase() || '👤'
              )}
            </div>
            <div className="ml-4 mb-2">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-text-primary">{user?.username}</h1>
                <span className={`px-2 py-1 ${planBadge.color} text-white text-xs rounded`}>
                  {planBadge.label}
                </span>
              </div>
              <p className="text-text-secondary">{user?.email}</p>
            </div>
            <button
              onClick={() => setEditing(!editing)}
              className="ml-auto px-4 py-2 border border-border-primary rounded-lg hover:border-brand-primary transition-colors text-text-primary"
            >
              {editing ? '取消' : '编辑资料'}
            </button>
          </div>

          {/* 编辑表单 */}
          {editing && (
            <div className="bg-bg-primary rounded-lg p-4 mb-4 space-y-4">
              <div>
                <label className="block text-text-primary text-sm mb-1">用户名</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full px-4 py-2 bg-bg-tertiary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                />
              </div>
              <div>
                <label className="block text-text-primary text-sm mb-1">邮箱</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2 bg-bg-tertiary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                />
              </div>
              <button
                onClick={handleSave}
                className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
              >
                保存更改
              </button>
            </div>
          )}

          {/* 统计数据 */}
          <div className="grid grid-cols-4 gap-4">
            <div className="text-center p-4 bg-bg-primary rounded-lg">
              <div className="text-2xl font-bold text-text-primary">{stats?.tasks.total || 0}</div>
              <div className="text-text-secondary text-sm">总任务</div>
            </div>
            <div className="text-center p-4 bg-bg-primary rounded-lg">
              <div className="text-2xl font-bold text-text-primary">{stats?.videos.total || 0}</div>
              <div className="text-text-secondary text-sm">视频数</div>
            </div>
            <div className="text-center p-4 bg-bg-primary rounded-lg">
              <div className="text-2xl font-bold text-text-primary">
                {stats?.tasks.total ? Math.round((stats.tasks.completed / stats.tasks.total) * 100) : 0}%
              </div>
              <div className="text-text-secondary text-sm">完成率</div>
            </div>
            <div className="text-center p-4 bg-bg-primary rounded-lg">
              <div className="text-2xl font-bold text-text-primary">
                {formatBytes(stats?.storage.used || 0)}
              </div>
              <div className="text-text-secondary text-sm">已用存储</div>
            </div>
          </div>
        </div>
      </div>

      {/* 订阅信息 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6 mb-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">订阅信息</h2>
        <div className="flex items-center justify-between p-4 bg-bg-primary rounded-lg">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-text-primary font-semibold">{subscription?.plan?.name || '免费版'}</span>
              <span className={`px-2 py-0.5 ${planBadge.color} text-white text-xs rounded`}>
                {subscription?.subscription?.status === 'active' ? '有效' : '免费'}
              </span>
            </div>
            <div className="text-text-secondary text-sm">
              {subscription?.subscription?.endDate
                ? `有效期至 ${new Date(subscription.subscription.endDate).toLocaleDateString()}`
                : '永久免费'}
            </div>
          </div>
          <a
            href="/subscription"
            className="px-4 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
          >
            {subscription?.isFreePlan ? '升级套餐' : '管理订阅'}
          </a>
        </div>

        {/* 配额使用 */}
        <div className="mt-4 space-y-3">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-text-secondary">月度任务</span>
              <span className="text-text-primary">
                {stats?.tasks.thisMonth || 0} / {subscription?.plan?.limits.monthlyTasks === -1 ? '无限' : subscription?.plan?.limits.monthlyTasks || 10}
              </span>
            </div>
            <div className="w-full bg-bg-primary rounded-full h-2">
              <div
                className="bg-gradient-brand h-2 rounded-full"
                style={{
                  width: `${Math.min(
                    ((stats?.tasks.thisMonth || 0) / (subscription?.plan?.limits.monthlyTasks || 10)) * 100,
                    100
                  )}%`,
                }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-text-secondary">存储空间</span>
              <span className="text-text-primary">
                {formatBytes(stats?.storage.used || 0)} / {subscription?.plan?.limits.maxStorageGb || 1} GB
              </span>
            </div>
            <div className="w-full bg-bg-primary rounded-full h-2">
              <div
                className="bg-gradient-brand h-2 rounded-full"
                style={{ width: `${stats?.storage.percentage || 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 功能权限 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6 mb-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">功能权限</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: '无水印导出', enabled: subscription?.plan?.limits.watermarkFree, icon: '🎬' },
            { label: '优先处理', enabled: subscription?.plan?.limits.priorityProcessing, icon: '⚡' },
            { label: '自定义模板', enabled: subscription?.plan?.limits.customTemplates, icon: '📝' },
            { label: 'API 访问', enabled: subscription?.plan?.limits.apiAccess, icon: '🔑' },
          ].map((feature) => (
            <div
              key={feature.label}
              className={`p-4 rounded-lg text-center ${
                feature.enabled ? 'bg-accent-success/10 border border-accent-success/30' : 'bg-bg-primary'
              }`}
            >
              <div className="text-2xl mb-2">{feature.icon}</div>
              <div className={`text-sm ${feature.enabled ? 'text-accent-success' : 'text-text-secondary'}`}>
                {feature.label}
              </div>
              <div className={`text-xs mt-1 ${feature.enabled ? 'text-accent-success' : 'text-text-secondary/50'}`}>
                {feature.enabled ? '已启用' : '未启用'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 账户信息 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">账户信息</h2>
        <div className="space-y-4">
          <div className="flex justify-between items-center p-4 bg-bg-primary rounded-lg">
            <div>
              <div className="text-text-primary font-medium">账户ID</div>
              <div className="text-text-secondary text-sm font-mono">{user?.id || 'N/A'}</div>
            </div>
            <button className="text-brand-primary text-sm hover:underline">复制</button>
          </div>
          <div className="flex justify-between items-center p-4 bg-bg-primary rounded-lg">
            <div>
              <div className="text-text-primary font-medium">注册时间</div>
              <div className="text-text-secondary text-sm">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
              </div>
            </div>
          </div>
          <div className="flex justify-between items-center p-4 bg-bg-primary rounded-lg">
            <div>
              <div className="text-text-primary font-medium">最后登录</div>
              <div className="text-text-secondary text-sm">
                {user?.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : '刚刚'}
              </div>
            </div>
          </div>
        </div>

        {/* 危险操作 */}
        <div className="mt-6 pt-6 border-t border-border-primary">
          <h3 className="text-accent-error font-medium mb-4">危险操作</h3>
          <div className="flex gap-4">
            <button className="px-4 py-2 border border-accent-error text-accent-error rounded-lg hover:bg-accent-error/10 transition-colors">
              导出数据
            </button>
            <button className="px-4 py-2 border border-accent-error text-accent-error rounded-lg hover:bg-accent-error/10 transition-colors">
              注销账户
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
