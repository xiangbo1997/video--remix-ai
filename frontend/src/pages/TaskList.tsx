import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { taskService, Task } from '@/services/task.service'
import { useSocket } from '@/hooks/useSocket'

export default function TaskList() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const { on } = useSocket()

  useEffect(() => {
    loadTasks()
  }, [filter])

  // 监听任务更新
  useEffect(() => {
    const unsubscribeProgress = on('task:progress', (data: any) => {
      setTasks((prevTasks) =>
        prevTasks.map((task) =>
          task._id === data.taskId ? { ...task, progress: data.progress } : task
        )
      )
    })

    const unsubscribeStatus = on('task:status', (data: any) => {
      if (data.status === 'completed' || data.status === 'failed') {
        loadTasks() // 重新加载列表
      } else {
        setTasks((prevTasks) =>
          prevTasks.map((task) =>
            task._id === data.taskId ? { ...task, status: data.status } : task
          )
        )
      }
    })

    return () => {
      unsubscribeProgress()
      unsubscribeStatus()
    }
  }, [on])

  const loadTasks = async () => {
    try {
      setLoading(true)
      const params = filter !== 'all' ? { status: filter } : {}
      const data = await taskService.getTasks(params)
      setTasks(data.tasks)
    } catch (error) {
      console.error('加载任务失败:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = async (id: string) => {
    if (!confirm('确定要取消这个任务吗？')) return

    try {
      await taskService.cancelTask(id)
      loadTasks()
    } catch (error) {
      alert('取消失败')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个任务吗？')) return

    try {
      await taskService.deleteTask(id)
      loadTasks()
    } catch (error) {
      alert('删除失败')
    }
  }

  const filters = [
    { value: 'all', label: '全部', icon: '📋' },
    { value: 'pending', label: '等待中', icon: '⏳' },
    { value: 'processing', label: '处理中', icon: '⚙️' },
    { value: 'completed', label: '已完成', icon: '✅' },
    { value: 'failed', label: '失败', icon: '❌' },
  ]

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'text-accent-warning'
      case 'processing':
        return 'text-accent-info'
      case 'completed':
        return 'text-accent-success'
      case 'failed':
        return 'text-accent-error'
      case 'cancelled':
        return 'text-text-secondary'
      default:
        return 'text-text-secondary'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return '等待中'
      case 'processing':
        return '处理中'
      case 'completed':
        return '已完成'
      case 'failed':
        return '失败'
      case 'cancelled':
        return '已取消'
      default:
        return status
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-text-primary">我的任务</h1>
        <Link
          to="/create"
          className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
        >
          ➕ 创建任务
        </Link>
      </div>

      {/* 筛选器 */}
      <div className="flex space-x-2 mb-6">
        {filters.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-4 py-2 rounded-lg transition-all ${
              filter === f.value
                ? 'bg-brand-primary text-white'
                : 'bg-bg-tertiary text-text-secondary hover:bg-bg-secondary'
            }`}
          >
            <span className="mr-2">{f.icon}</span>
            {f.label}
          </button>
        ))}
      </div>

      {/* 任务列表 */}
      {loading ? (
        <div className="text-center py-12">
          <div className="text-4xl mb-4">⏳</div>
          <div className="text-text-secondary">加载中...</div>
        </div>
      ) : tasks.length === 0 ? (
        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-12 text-center">
          <div className="text-6xl mb-4">📋</div>
          <div className="text-lg text-text-primary mb-2">暂无任务</div>
          <div className="text-text-secondary mb-4">创建您的第一个视频处理任务</div>
          <Link
            to="/create"
            className="inline-block px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
          >
            创建任务
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task) => (
            <div
              key={task._id}
              className="bg-bg-tertiary border border-border-primary rounded-xl p-6 hover:border-brand-primary transition-all"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <Link
                    to={`/tasks/${task._id}`}
                    className="text-lg font-semibold text-text-primary hover:text-brand-primary transition-colors"
                  >
                    {task.name}
                  </Link>
                  <div className="flex items-center space-x-4 mt-2 text-sm text-text-secondary">
                    <span>📁 {task.videoId?.originalFilename || '未知视频'}</span>
                    <span>🎬 {task.contentType}</span>
                    <span>🤖 {task.config.aiService}</span>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <span className={`font-semibold ${getStatusColor(task.status)}`}>
                    {getStatusText(task.status)}
                  </span>
                  
                  {task.status === 'processing' || task.status === 'pending' ? (
                    <button
                      onClick={() => handleCancel(task._id)}
                      className="px-3 py-1 text-sm border border-border-primary rounded-lg hover:border-accent-error hover:text-accent-error transition-colors"
                    >
                      取消
                    </button>
                  ) : null}
                  
                  <button
                    onClick={() => handleDelete(task._id)}
                    className="px-3 py-1 text-sm border border-border-primary rounded-lg hover:border-accent-error hover:text-accent-error transition-colors"
                  >
                    删除
                  </button>
                </div>
              </div>

              {/* 进度条 */}
              {task.status === 'processing' && (
                <div className="mb-4">
                  <div className="flex items-center justify-between text-sm text-text-secondary mb-2">
                    <span>{task.progress.stage}</span>
                    <span>{task.progress.current}%</span>
                  </div>
                  <div className="w-full bg-bg-primary rounded-full h-2">
                    <div
                      className="bg-gradient-brand h-2 rounded-full transition-all"
                      style={{ width: `${task.progress.current}%` }}
                    />
                  </div>
                </div>
              )}

              {/* 结果 */}
              {task.status === 'completed' && task.results?.outputs && task.results.outputs.length > 0 && (
                <div className="mb-4">
                  <div className="flex items-center space-x-2 mb-3">
                    <span className="text-text-secondary text-sm">输出:</span>
                    {task.results.outputs.map((result: any, index: number) => (
                      <div
                        key={index}
                        className="px-3 py-1 bg-bg-primary rounded-lg text-sm text-text-primary"
                      >
                        {result.ratio} ({result.fileSize ? (result.fileSize / (1024 * 1024)).toFixed(2) : '0.00'} MB)
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Link
                      to={`/tasks/${task._id}`}
                      className="px-4 py-2 border border-border-primary rounded-lg text-text-primary hover:border-brand-primary hover:text-brand-primary transition-all text-sm"
                    >
                      查看详情
                    </Link>
                    {task.results.outputs[0]?.outputPath && (
                      <>
                        <button
                          onClick={() => window.open(task.results.outputs![0].outputPath, '_blank')}
                          className="px-4 py-2 border border-border-primary rounded-lg text-text-primary hover:border-brand-primary hover:text-brand-primary transition-all text-sm"
                          title="在新窗口预览视频"
                        >
                          预览
                        </button>
                        <a
                          href={task.results.outputs![0].downloadUrl || task.results.outputs![0].outputPath}
                          download
                          className="px-4 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity text-sm"
                          title="下载视频文件"
                        >
                          下载
                        </a>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* 错误信息 */}
              {task.status === 'failed' && task.error && (
                <div className="bg-accent-error/10 border border-accent-error/20 rounded-lg p-3">
                  <div className="text-accent-error text-sm">{task.error.message}</div>
                </div>
              )}

              {/* 元信息 */}
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-border-primary text-xs text-text-secondary">
                <span>创建于 {new Date(task.createdAt).toLocaleString()}</span>
                {task.cost.processingTime > 0 && (
                  <span>处理时间: {task.cost.processingTime}s</span>
                )}
                {task.cost.aiCost > 0 && (
                  <span>AI成本: ¥{task.cost.aiCost.toFixed(2)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
