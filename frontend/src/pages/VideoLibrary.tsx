import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { videoService, Video } from '@/services/video.service'
import VideoUpload from '@/components/VideoUpload'

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 格式化时长
const formatDuration = (seconds: number): string => {
  if (!seconds) return '--:--'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export default function VideoLibrary() {
  const navigate = useNavigate()
  const [videos, setVideos] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)
  const [showUpload, setShowUpload] = useState(false)
  const [filter, setFilter] = useState('all')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  // 编辑状态
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadVideos()
  }, [filter])

  const loadVideos = async () => {
    try {
      setLoading(true)
      const params = filter !== 'all' ? { contentType: filter } : {}
      const data = await videoService.getVideos(params)
      setVideos(data.videos)
    } catch (error) {
      console.error('加载视频失败:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleUploadSuccess = () => {
    setShowUpload(false)
    loadVideos()
  }

  const handleUploadError = (error: Error) => {
    alert(error.message)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个视频吗？')) return

    try {
      await videoService.deleteVideo(id)
      loadVideos()
    } catch (error) {
      alert('删除失败')
    }
  }

  // 开始编辑名称
  const startEditing = (video: Video) => {
    setEditingId(video._id)
    setEditName(video.name || video.originalFilename)
  }

  // 保存名称
  const saveName = async (id: string) => {
    if (!editName.trim()) {
      alert('名称不能为空')
      return
    }

    setSaving(true)
    try {
      await videoService.updateVideo(id, { name: editName.trim() })
      setEditingId(null)
      loadVideos()
    } catch (error) {
      alert('保存失败')
    } finally {
      setSaving(false)
    }
  }

  // 取消编辑
  const cancelEditing = () => {
    setEditingId(null)
    setEditName('')
  }

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter') {
      saveName(id)
    } else if (e.key === 'Escape') {
      cancelEditing()
    }
  }

  const filters = [
    { value: 'all', label: '全部', icon: '📁' },
    { value: 'game', label: '游戏', icon: '🎮' },
    { value: 'movie', label: '影视', icon: '🎬' },
    { value: 'tutorial', label: '教程', icon: '📚' },
    { value: 'entertainment', label: '娱乐', icon: '🎉' },
  ]

  // 获取显示名称
  const getDisplayName = (video: Video) => video.name || video.originalFilename

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-text-primary">素材库</h1>
        <div className="flex items-center space-x-3">
          {/* 视图切换 */}
          <div className="flex bg-bg-tertiary rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                viewMode === 'grid'
                  ? 'bg-brand-primary text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
              title="网格视图"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                viewMode === 'list'
                  ? 'bg-brand-primary text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
              title="列表视图"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
            </button>
          </div>

          <button
            onClick={() => setShowUpload(!showUpload)}
            className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
          >
            {showUpload ? '取消上传' : '📤 上传视频'}
          </button>
        </div>
      </div>

      {/* 上传区域 */}
      {showUpload && (
        <div className="mb-6">
          <VideoUpload onSuccess={handleUploadSuccess} onError={handleUploadError} />
        </div>
      )}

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

      {/* 视频列表 */}
      {loading ? (
        <div className="text-center py-12">
          <div className="text-4xl mb-4">⏳</div>
          <div className="text-text-secondary">加载中...</div>
        </div>
      ) : videos.length === 0 ? (
        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-12 text-center">
          <div className="text-6xl mb-4">🎬</div>
          <div className="text-lg text-text-primary mb-2">暂无视频</div>
          <div className="text-text-secondary mb-4">上传您的第一个视频素材吧</div>
          <button
            onClick={() => setShowUpload(true)}
            className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
          >
            上传视频
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* 网格视图 */
        <div className="grid grid-cols-3 gap-6">
          {videos.map((video) => (
            <div
              key={video._id}
              className="bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden hover:border-brand-primary transition-all group"
            >
              {/* 缩略图/封面 */}
              <div className="aspect-video bg-bg-primary relative overflow-hidden">
                {video.thumbnail ? (
                  <img
                    src={video.thumbnail}
                    alt={getDisplayName(video)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-bg-secondary to-bg-tertiary">
                    <div className="text-6xl opacity-50">🎬</div>
                  </div>
                )}
                {/* 时长标签 */}
                <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 text-white text-xs rounded">
                  {formatDuration(video.duration)}
                </div>
                {/* 分辨率标签 */}
                {video.resolution && (
                  <div className="absolute top-2 left-2 px-2 py-1 bg-black/70 text-white text-xs rounded">
                    {video.resolution.width}x{video.resolution.height}
                  </div>
                )}
              </div>

              {/* 信息 */}
              <div className="p-4">
                {/* 名称（可编辑） */}
                {editingId === video._id ? (
                  <div className="mb-3">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, video._id)}
                      className="w-full px-3 py-2 bg-bg-primary border border-brand-primary rounded-lg text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      autoFocus
                      disabled={saving}
                    />
                    <div className="flex space-x-2 mt-2">
                      <button
                        onClick={() => saveName(video._id)}
                        disabled={saving}
                        className="flex-1 px-3 py-1.5 bg-brand-primary text-white rounded text-xs hover:opacity-90 disabled:opacity-50"
                      >
                        {saving ? '保存中...' : '保存'}
                      </button>
                      <button
                        onClick={cancelEditing}
                        disabled={saving}
                        className="flex-1 px-3 py-1.5 border border-border-primary rounded text-xs hover:bg-bg-secondary disabled:opacity-50"
                      >
                        取消
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="text-text-primary font-semibold mb-2 truncate cursor-pointer hover:text-brand-primary group/name flex items-center"
                    onClick={() => startEditing(video)}
                    title="点击编辑名称"
                  >
                    <span className="truncate">{getDisplayName(video)}</span>
                    <svg className="w-4 h-4 ml-1 opacity-0 group-hover/name:opacity-100 transition-opacity flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </div>
                )}

                {/* 文件信息 */}
                <div className="flex items-center justify-between text-text-secondary text-sm mb-3">
                  <span className="flex items-center">
                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
                    </svg>
                    {formatFileSize(video.fileSize)}
                  </span>
                  <span className="text-xs text-text-tertiary">
                    {video.format?.toUpperCase() || 'MP4'}
                  </span>
                </div>

                {/* 操作按钮 */}
                <div className="flex space-x-2">
                  <button
                    onClick={() => navigate(`/create?videoId=${video._id}`)}
                    className="flex-1 px-3 py-2 bg-brand-primary text-white rounded-lg hover:opacity-90 transition-opacity text-sm"
                  >
                    创建任务
                  </button>
                  <button
                    onClick={() => handleDelete(video._id)}
                    className="px-3 py-2 border border-border-primary rounded-lg hover:border-accent-error hover:text-accent-error transition-colors text-sm"
                    title="删除"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* 列表视图 */
        <div className="bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden">
          {/* 表头 */}
          <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-bg-secondary border-b border-border-primary text-text-secondary text-sm font-medium">
            <div className="col-span-1">封面</div>
            <div className="col-span-4">名称</div>
            <div className="col-span-2">大小</div>
            <div className="col-span-1">时长</div>
            <div className="col-span-2">分辨率</div>
            <div className="col-span-2 text-right">操作</div>
          </div>

          {/* 列表项 */}
          {videos.map((video) => (
            <div
              key={video._id}
              className="grid grid-cols-12 gap-4 px-4 py-3 border-b border-border-primary last:border-b-0 hover:bg-bg-secondary transition-colors items-center"
            >
              {/* 封面 */}
              <div className="col-span-1">
                <div className="w-16 h-10 rounded overflow-hidden bg-bg-primary">
                  {video.thumbnail ? (
                    <img
                      src={video.thumbnail}
                      alt={getDisplayName(video)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl">🎬</div>
                  )}
                </div>
              </div>

              {/* 名称 */}
              <div className="col-span-4">
                {editingId === video._id ? (
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, video._id)}
                      className="flex-1 px-2 py-1 bg-bg-primary border border-brand-primary rounded text-text-primary text-sm focus:outline-none"
                      autoFocus
                      disabled={saving}
                    />
                    <button
                      onClick={() => saveName(video._id)}
                      disabled={saving}
                      className="px-2 py-1 bg-brand-primary text-white rounded text-xs"
                    >
                      ✓
                    </button>
                    <button
                      onClick={cancelEditing}
                      disabled={saving}
                      className="px-2 py-1 border border-border-primary rounded text-xs"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div
                    className="text-text-primary truncate cursor-pointer hover:text-brand-primary flex items-center group"
                    onClick={() => startEditing(video)}
                    title="点击编辑名称"
                  >
                    <span className="truncate">{getDisplayName(video)}</span>
                    <svg className="w-3.5 h-3.5 ml-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </div>
                )}
              </div>

              {/* 大小 */}
              <div className="col-span-2 text-text-secondary text-sm">
                {formatFileSize(video.fileSize)}
              </div>

              {/* 时长 */}
              <div className="col-span-1 text-text-secondary text-sm">
                {formatDuration(video.duration)}
              </div>

              {/* 分辨率 */}
              <div className="col-span-2 text-text-secondary text-sm">
                {video.resolution ? `${video.resolution.width}x${video.resolution.height}` : '-'}
              </div>

              {/* 操作 */}
              <div className="col-span-2 flex justify-end space-x-2">
                <button
                  onClick={() => navigate(`/create?videoId=${video._id}`)}
                  className="px-3 py-1.5 bg-brand-primary text-white rounded text-sm hover:opacity-90 transition-opacity"
                >
                  创建任务
                </button>
                <button
                  onClick={() => handleDelete(video._id)}
                  className="px-2 py-1.5 border border-border-primary rounded hover:border-accent-error hover:text-accent-error transition-colors text-sm"
                  title="删除"
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 统计信息 */}
      {videos.length > 0 && (
        <div className="mt-6 flex items-center justify-between text-text-secondary text-sm">
          <span>共 {videos.length} 个素材</span>
          <span>
            总大小: {formatFileSize(videos.reduce((sum, v) => sum + v.fileSize, 0))}
          </span>
        </div>
      )}
    </div>
  )
}
