import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { taskService, Task } from '@/services/task.service'
import { useTaskProgress, useTaskStatus } from '@/hooks/useSocket'
import { useToast } from '@/components/Toast'

export default function TaskDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()
  const [task, setTask] = useState<Task | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloadingAll, setDownloadingAll] = useState(false)

  useEffect(() => {
    if (id) {
      loadTask()
    }
  }, [id])

  // 实时进度更新
  useTaskProgress(id, (progress) => {
    if (task) {
      setTask({ ...task, progress })
    }
  })

  // 实时状态更新
  useTaskStatus(id, (data) => {
    if (data.status === 'completed' || data.status === 'failed') {
      loadTask() // 重新加载完整数据
    } else if (task) {
      setTask({ ...task, status: data.status })
    }
  })

  const loadTask = async () => {
    try {
      setLoading(true)
      const data = await taskService.getTask(id!)
      setTask(data)
    } catch (error) {
      console.error('加载任务失败:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = async () => {
    if (!confirm('确定要取消这个任务吗？')) return

    try {
      await taskService.cancelTask(id!)
      toast.success('任务已取消')
      loadTask()
    } catch (error) {
      toast.error('取消失败')
    }
  }

  const handleDelete = async () => {
    if (!confirm('确定要删除这个任务吗？')) return

    try {
      await taskService.deleteTask(id!)
      toast.success('任务已删除')
      navigate('/tasks')
    } catch (error) {
      toast.error('删除失败')
    }
  }

  // 批量下载所有视频
  const handleDownloadAll = async () => {
    if (!task?.results?.outputs || task.results.outputs.length === 0) return

    setDownloadingAll(true)
    try {
      // 使用后端批量下载 API
      const response = await fetch(`/api/v1/tasks/${id}/download-all`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      })

      if (!response.ok) {
        throw new Error('下载失败')
      }

      // 获取文件名
      const contentDisposition = response.headers.get('Content-Disposition')
      const filename = contentDisposition
        ? contentDisposition.split('filename=')[1]?.replace(/"/g, '')
        : `task-${id}-videos.zip`

      // 创建 Blob 并下载
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error: any) {
      toast.error(error.message || '批量下载失败')
    } finally {
      setDownloadingAll(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-accent-warning/10 text-accent-warning border-accent-warning/20'
      case 'processing':
        return 'bg-accent-info/10 text-accent-info border-accent-info/20'
      case 'completed':
        return 'bg-accent-success/10 text-accent-success border-accent-success/20'
      case 'failed':
        return 'bg-accent-error/10 text-accent-error border-accent-error/20'
      default:
        return 'bg-bg-tertiary text-text-secondary border-border-primary'
    }
  }

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="text-4xl mb-4">⏳</div>
        <div className="text-text-secondary">加载中...</div>
      </div>
    )
  }

  if (!task) {
    return (
      <div className="text-center py-12">
        <div className="text-4xl mb-4">❌</div>
        <div className="text-text-primary mb-4">任务不存在</div>
        <Link
          to="/tasks"
          className="inline-block px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
        >
          返回任务列表
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* 头部 */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link
            to="/tasks"
            className="text-text-secondary hover:text-brand-primary transition-colors mb-2 inline-block"
          >
            ← 返回任务列表
          </Link>
          <h1 className="text-3xl font-bold text-text-primary">{task.name}</h1>
        </div>

        <div className="flex items-center space-x-3">
          <span className={`px-4 py-2 rounded-lg border font-semibold ${getStatusColor(task.status)}`}>
            {task.status === 'pending' && '⏳ 等待中'}
            {task.status === 'processing' && '⚙️ 处理中'}
            {task.status === 'completed' && '✅ 已完成'}
            {task.status === 'failed' && '❌ 失败'}
            {task.status === 'cancelled' && '🚫 已取消'}
          </span>

          {(task.status === 'processing' || task.status === 'pending') && (
            <button
              onClick={handleCancel}
              className="px-4 py-2 border border-border-primary rounded-lg hover:border-accent-error hover:text-accent-error transition-colors"
            >
              取消任务
            </button>
          )}

          <button
            onClick={handleDelete}
            className="px-4 py-2 border border-border-primary rounded-lg hover:border-accent-error hover:text-accent-error transition-colors"
          >
            删除
          </button>
        </div>
      </div>

      {/* 进度 */}
      {(task.status === 'processing' || task.status === 'pending') && (
        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-text-primary mb-4">处理进度</h2>
          <div className="mb-4">
            <div className="flex items-center justify-between text-sm text-text-secondary mb-2">
              <span>{task.progress?.stage || 'pending'}</span>
              <span>{task.progress?.current || 0}%</span>
            </div>
            <div className="w-full bg-bg-primary rounded-full h-3">
              <div
                className="bg-gradient-brand h-3 rounded-full transition-all duration-500"
                style={{ width: `${task.progress?.current || 0}%` }}
              />
            </div>
          </div>
          {task.progress?.message && (
            <div className="text-text-secondary text-sm">{task.progress.message}</div>
          )}
          
          {/* 阶段说明 */}
          <div className="mt-4 grid grid-cols-5 gap-2 text-xs">
            {['analyzing', 'extracting', 'generating', 'rendering', 'finalizing'].map((stage, index) => (
              <div
                key={stage}
                className={`text-center py-2 rounded ${
                  task.progress?.stage === stage
                    ? 'bg-brand-primary text-white'
                    : (task.progress?.current || 0) > index * 20
                    ? 'bg-accent-success/20 text-accent-success'
                    : 'bg-bg-primary text-text-secondary'
                }`}
              >
                {stage === 'analyzing' && '分析'}
                {stage === 'extracting' && '提取'}
                {stage === 'generating' && 'AI生成'}
                {stage === 'rendering' && '渲染'}
                {stage === 'finalizing' && '完成'}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 错误信息 */}
      {task.status === 'failed' && task.error && (
        <div className="bg-accent-error/10 border border-accent-error/20 rounded-xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-accent-error mb-2">错误信息</h2>
          <div className="text-text-primary">{task.error.message}</div>
          {task.error.code && (
            <div className="text-text-secondary text-sm mt-2">错误代码: {task.error.code}</div>
          )}
        </div>
      )}

      {/* 输出结果 */}
      {task.status === 'completed' && task.results?.outputs && task.results.outputs.length > 0 && (
        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-text-primary">输出结果</h2>
            {task.results.outputs.length > 1 && (
              <button
                onClick={handleDownloadAll}
                disabled={downloadingAll}
                className="px-4 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-2"
              >
                {downloadingAll ? (
                  <>
                    <span className="animate-spin">⏳</span>
                    打包中...
                  </>
                ) : (
                  <>
                    📦 批量下载全部
                  </>
                )}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {task.results.outputs.map((result: any, index: number) => (
              <div
                key={index}
                className="border border-border-primary rounded-lg p-4 hover:border-brand-primary transition-all"
              >
                <div className="aspect-video bg-bg-primary rounded-lg mb-3 flex items-center justify-center relative group">
                  {result.thumbnailPath ? (
                    <img src={result.thumbnailPath} alt={result.ratio} className="w-full h-full object-cover rounded-lg" />
                  ) : (
                    <div className="text-center">
                      <div className="text-4xl mb-2">🎬</div>
                      <div className="text-text-secondary text-sm">{result.ratio}</div>
                    </div>
                  )}
                </div>
                <div className="text-text-primary font-semibold mb-2">{result.ratio}</div>
                <div className="text-text-secondary text-sm space-y-1 mb-3">
                  <div>时长: {result.duration || 0}s</div>
                  <div>大小: {result.fileSize ? (result.fileSize / (1024 * 1024)).toFixed(2) : '0.00'} MB</div>
                </div>
                <div className="flex gap-2">
                  {result.outputPath && (
                    <>
                      <button
                        onClick={() => window.open(result.outputPath, '_blank')}
                        className="flex-1 px-4 py-2 border border-border-primary text-text-primary text-center rounded-lg hover:border-brand-primary hover:text-brand-primary transition-all"
                        title="在新窗口预览视频"
                      >
                        预览
                      </button>
                      <a
                        href={result.downloadUrl || result.outputPath}
                        download
                        className="flex-1 px-4 py-2 bg-gradient-brand text-white text-center rounded-lg hover:opacity-90 transition-opacity"
                        title="下载视频文件"
                      >
                        下载
                      </a>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 配置信息 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6 mb-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">配置信息</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-text-secondary text-sm mb-1">源视频</div>
            <div className="text-text-primary">{task.videoId?.originalFilename || '未知'}</div>
          </div>
          <div>
            <div className="text-text-secondary text-sm mb-1">内容类型</div>
            <div className="text-text-primary">{task.contentType}</div>
          </div>
          <div>
            <div className="text-text-secondary text-sm mb-1">输出比例</div>
            <div className="text-text-primary">{task.config.outputRatios.join(', ')}</div>
          </div>
          <div>
            <div className="text-text-secondary text-sm mb-1">AI服务</div>
            <div className="text-text-primary">{task.config.aiService}</div>
          </div>
          <div>
            <div className="text-text-secondary text-sm mb-1">最大时长</div>
            <div className="text-text-primary">{task.config.maxDuration}秒</div>
          </div>
          <div>
            <div className="text-text-secondary text-sm mb-1">字幕</div>
            <div className="text-text-primary">{task.config.subtitleEnabled ? '启用' : '禁用'}</div>
          </div>
        </div>
      </div>

      {/* 成本统计 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
        <h2 className="text-lg font-semibold text-text-primary mb-4">成本统计</h2>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="text-text-secondary text-sm mb-1">AI Token</div>
            <div className="text-2xl font-bold text-text-primary">{task.cost.aiTokens}</div>
          </div>
          <div>
            <div className="text-text-secondary text-sm mb-1">AI成本</div>
            <div className="text-2xl font-bold text-text-primary">¥{task.cost.aiCost.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-text-secondary text-sm mb-1">处理时间</div>
            <div className="text-2xl font-bold text-text-primary">{task.cost.processingTime}s</div>
          </div>
        </div>
      </div>

      {/* 时间信息 */}
      <div className="mt-6 text-text-secondary text-sm space-y-1">
        <div>创建时间: {new Date(task.createdAt).toLocaleString()}</div>
        {task.startedAt && <div>开始时间: {new Date(task.startedAt).toLocaleString()}</div>}
        {task.completedAt && <div>完成时间: {new Date(task.completedAt).toLocaleString()}</div>}
      </div>
    </div>
  )
}
