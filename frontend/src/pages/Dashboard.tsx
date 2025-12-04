import { useAuthStore } from '@/stores/authStore'
import { Link } from 'react-router-dom'

export default function Dashboard() {
  const { user } = useAuthStore()

  const stats = [
    {
      label: '本月任务数',
      value: `${user?.quota?.usedTasks || 0}/${user?.quota?.monthlyTasks || 0}`,
      change: '+0%',
      changeType: 'success' as const,
      icon: '📊',
    },
    {
      label: '已用存储',
      value: `${(user?.quota?.usedStorageGb || 0).toFixed(2)}/${user?.quota?.storageGb || 0} GB`,
      change: '+0%',
      changeType: 'info' as const,
      icon: '💾',
    },
    {
      label: 'AI成本',
      value: `¥${(user?.stats?.totalAiCost || 0).toFixed(2)}`,
      change: '+0%',
      changeType: 'warning' as const,
      icon: '💰',
    },
  ]

  const quickActions = [
    { label: '创建任务', path: '/create', icon: '➕', color: 'brand' },
    { label: '上传素材', path: '/library', icon: '📤', color: 'success' },
    { label: '浏览模板', path: '/templates', icon: '🎨', color: 'info' },
  ]

  return (
    <div>
      {/* 欢迎区域 */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text-primary mb-2">
          欢迎回来，{user?.username}! 👋
        </h1>
        <p className="text-text-secondary">
          这是您的工作台，开始创建精彩的视频内容吧
        </p>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-3 gap-6 mb-8">
        {stats.map((stat, index) => (
          <div
            key={index}
            className="bg-bg-tertiary border border-border-primary rounded-xl p-6 hover:border-brand-primary/50 transition-colors"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="text-text-secondary text-sm">{stat.label}</div>
              <span className="text-2xl">{stat.icon}</span>
            </div>
            <div className="text-3xl font-bold text-text-primary mb-2">
              {stat.value}
            </div>
            <div
              className={`text-sm ${
                stat.changeType === 'success'
                  ? 'text-accent-success'
                  : stat.changeType === 'warning'
                  ? 'text-accent-warning'
                  : 'text-accent-info'
              }`}
            >
              {stat.change}
            </div>
          </div>
        ))}
      </div>

      {/* 快捷操作 */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-text-primary mb-4">快捷操作</h2>
        <div className="grid grid-cols-3 gap-4">
          {quickActions.map((action, index) => (
            <Link
              key={index}
              to={action.path}
              className="bg-bg-tertiary border border-border-primary rounded-xl p-6 hover:border-brand-primary hover:bg-brand-primary/5 transition-all group"
            >
              <div className="text-4xl mb-3">{action.icon}</div>
              <div className="text-text-primary font-semibold group-hover:text-brand-primary transition-colors">
                {action.label}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 最近任务 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-text-primary">最近任务</h2>
          <Link
            to="/tasks"
            className="text-brand-primary text-sm hover:underline"
          >
            查看全部 →
          </Link>
        </div>
        
        <div className="text-text-secondary text-center py-12">
          <div className="text-6xl mb-4">🎬</div>
          <div className="text-lg mb-2">暂无任务</div>
          <div className="text-sm mb-4">开始创建您的第一个视频任务吧！</div>
          <Link
            to="/create"
            className="inline-block px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
          >
            创建任务
          </Link>
        </div>
      </div>

      {/* 使用提示 */}
      <div className="mt-8 bg-brand-primary/10 border border-brand-primary/20 rounded-xl p-6">
        <div className="flex items-start space-x-3">
          <span className="text-2xl">💡</span>
          <div>
            <h3 className="text-text-primary font-semibold mb-2">快速开始指南</h3>
            <ul className="text-text-secondary text-sm space-y-1">
              <li>1. 上传您的原始视频素材到素材库</li>
              <li>2. 选择内容类型和输出比例</li>
              <li>3. 配置AI服务和处理参数</li>
              <li>4. 提交任务并等待处理完成</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
