import { useState, useEffect } from 'react'
import { analyticsService, UsageStats, DailyStats } from '@/services/analytics.service'

export default function Analytics() {
  const [stats, setStats] = useState<UsageStats | null>(null)
  const [dailyStats, setDailyStats] = useState<DailyStats[]>([])
  const [loading, setLoading] = useState(true)
  const [timeRange, setTimeRange] = useState<7 | 30 | 90>(30)

  useEffect(() => {
    loadData()
  }, [timeRange])

  const loadData = async () => {
    setLoading(true)
    try {
      const [usageData, dailyData] = await Promise.all([
        analyticsService.getUsageStats(),
        analyticsService.getDailyStats(timeRange),
      ])
      setStats(usageData)
      setDailyStats(dailyData)
    } catch (error) {
      console.error('Failed to load analytics:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    if (hours > 0) return `${hours}小时${mins}分钟`
    return `${mins}分钟`
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-10 bg-bg-tertiary rounded w-1/4" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-bg-tertiary rounded-xl" />
            ))}
          </div>
          <div className="h-80 bg-bg-tertiary rounded-xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-text-primary mb-2">数据分析</h1>
          <p className="text-text-secondary">查看您的使用统计和趋势</p>
        </div>

        {/* 时间范围选择 */}
        <div className="flex gap-2">
          {[
            { value: 7, label: '7天' },
            { value: 30, label: '30天' },
            { value: 90, label: '90天' },
          ].map((option) => (
            <button
              key={option.value}
              onClick={() => setTimeRange(option.value as typeof timeRange)}
              className={`px-4 py-2 rounded-lg transition-all ${
                timeRange === option.value
                  ? 'bg-gradient-brand text-white'
                  : 'bg-bg-tertiary text-text-secondary hover:bg-bg-primary'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* 概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-text-secondary">总任务数</span>
            <span className="text-3xl">📊</span>
          </div>
          <div className="text-3xl font-bold text-text-primary mb-2">
            {stats?.tasks.total || 0}
          </div>
          <div className="flex items-center text-sm">
            <span className="text-accent-success">+{stats?.tasks.thisMonth || 0}</span>
            <span className="text-text-secondary ml-1">本月</span>
          </div>
        </div>

        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-text-secondary">完成率</span>
            <span className="text-3xl">✅</span>
          </div>
          <div className="text-3xl font-bold text-text-primary mb-2">
            {stats?.tasks.total
              ? Math.round((stats.tasks.completed / stats.tasks.total) * 100)
              : 0}%
          </div>
          <div className="flex items-center text-sm text-text-secondary">
            {stats?.tasks.completed || 0} / {stats?.tasks.total || 0} 任务
          </div>
        </div>

        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-text-secondary">视频总时长</span>
            <span className="text-3xl">🎬</span>
          </div>
          <div className="text-3xl font-bold text-text-primary mb-2">
            {formatDuration(stats?.videos.totalDuration || 0)}
          </div>
          <div className="flex items-center text-sm text-text-secondary">
            {stats?.videos.total || 0} 个视频
          </div>
        </div>

        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-text-secondary">存储使用</span>
            <span className="text-3xl">💾</span>
          </div>
          <div className="text-3xl font-bold text-text-primary mb-2">
            {formatBytes(stats?.storage.used || 0)}
          </div>
          <div className="w-full bg-bg-primary rounded-full h-2 mt-2">
            <div
              className="bg-gradient-brand h-2 rounded-full"
              style={{ width: `${stats?.storage.percentage || 0}%` }}
            />
          </div>
          <div className="text-sm text-text-secondary mt-1">
            {stats?.storage.percentage || 0}% 已使用
          </div>
        </div>
      </div>

      {/* 趋势图表 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">任务趋势</h3>
          <div className="h-64 flex items-end gap-1">
            {dailyStats.slice(-14).map((day, index) => {
              const maxTasks = Math.max(...dailyStats.map(d => d.tasks), 1)
              const height = (day.tasks / maxTasks) * 100
              return (
                <div
                  key={index}
                  className="flex-1 bg-gradient-brand rounded-t opacity-80 hover:opacity-100 transition-opacity"
                  style={{ height: `${Math.max(height, 5)}%` }}
                  title={`${day.date}: ${day.tasks} 任务`}
                />
              )
            })}
          </div>
          <div className="flex justify-between mt-2 text-xs text-text-secondary">
            <span>{dailyStats[dailyStats.length - 14]?.date || ''}</span>
            <span>{dailyStats[dailyStats.length - 1]?.date || ''}</span>
          </div>
        </div>

        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">任务状态分布</h3>
          <div className="space-y-4">
            {[
              { label: '已完成', value: stats?.tasks.completed || 0, color: 'bg-accent-success' },
              { label: '处理中', value: stats?.tasks.processing || 0, color: 'bg-accent-info' },
              { label: '失败', value: stats?.tasks.failed || 0, color: 'bg-accent-error' },
            ].map((item) => {
              const total = stats?.tasks.total || 1
              const percentage = Math.round((item.value / total) * 100)
              return (
                <div key={item.label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-text-secondary">{item.label}</span>
                    <span className="text-text-primary">{item.value} ({percentage}%)</span>
                  </div>
                  <div className="w-full bg-bg-primary rounded-full h-3">
                    <div
                      className={`${item.color} h-3 rounded-full transition-all`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* AI 使用统计 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6 mb-8">
        <h3 className="text-lg font-semibold text-text-primary mb-4">AI 使用统计</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center p-4 bg-bg-primary rounded-lg">
            <div className="text-3xl mb-2">🤖</div>
            <div className="text-2xl font-bold text-text-primary">
              {((stats?.aiUsage.totalTokens || 0) / 1000).toFixed(1)}K
            </div>
            <div className="text-text-secondary text-sm">总 Token 使用</div>
          </div>
          <div className="text-center p-4 bg-bg-primary rounded-lg">
            <div className="text-3xl mb-2">💰</div>
            <div className="text-2xl font-bold text-text-primary">
              ¥{(stats?.aiUsage.totalCost || 0).toFixed(2)}
            </div>
            <div className="text-text-secondary text-sm">总费用</div>
          </div>
          <div className="text-center p-4 bg-bg-primary rounded-lg">
            <div className="text-3xl mb-2">📈</div>
            <div className="text-2xl font-bold text-text-primary">
              {Object.keys(stats?.aiUsage.byProvider || {}).length}
            </div>
            <div className="text-text-secondary text-sm">使用的 AI 服务</div>
          </div>
        </div>

        {/* AI 服务使用详情 */}
        {stats?.aiUsage.byProvider && Object.keys(stats.aiUsage.byProvider).length > 0 && (
          <div className="mt-6">
            <h4 className="text-text-primary font-medium mb-3">各服务使用详情</h4>
            <div className="space-y-2">
              {Object.entries(stats.aiUsage.byProvider).map(([provider, data]) => (
                <div
                  key={provider}
                  className="flex items-center justify-between p-3 bg-bg-primary rounded-lg"
                >
                  <span className="text-text-primary capitalize">{provider}</span>
                  <div className="flex gap-4 text-sm">
                    <span className="text-text-secondary">
                      {(data.tokens / 1000).toFixed(1)}K tokens
                    </span>
                    <span className="text-text-primary font-medium">
                      ¥{data.cost.toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 快速操作 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
        <h3 className="text-lg font-semibold text-text-primary mb-4">快速操作</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button className="p-4 bg-bg-primary rounded-lg hover:bg-brand-primary/10 transition-colors text-left">
            <div className="text-2xl mb-2">📥</div>
            <div className="text-text-primary font-medium">导出报告</div>
            <div className="text-text-secondary text-sm">下载详细使用报告</div>
          </button>
          <button className="p-4 bg-bg-primary rounded-lg hover:bg-brand-primary/10 transition-colors text-left">
            <div className="text-2xl mb-2">🗑️</div>
            <div className="text-text-primary font-medium">清理存储</div>
            <div className="text-text-secondary text-sm">删除不需要的文件</div>
          </button>
          <button className="p-4 bg-bg-primary rounded-lg hover:bg-brand-primary/10 transition-colors text-left">
            <div className="text-2xl mb-2">⚙️</div>
            <div className="text-text-primary font-medium">配额设置</div>
            <div className="text-text-secondary text-sm">管理使用限制</div>
          </button>
        </div>
      </div>
    </div>
  )
}
