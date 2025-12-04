import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { videoService, Video } from '@/services/video.service'
import VideoUpload from '@/components/VideoUpload'

export default function VideoLibrary() {
  const navigate = useNavigate()
  const [videos, setVideos] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)
  const [showUpload, setShowUpload] = useState(false)
  const [filter, setFilter] = useState('all')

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

  const handleUploadSuccess = (video: Video) => {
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

  const filters = [
    { value: 'all', label: '全部', icon: '📁' },
    { value: 'game', label: '游戏', icon: '🎮' },
    { value: 'movie', label: '影视', icon: '🎬' },
    { value: 'tutorial', label: '教程', icon: '📚' },
    { value: 'entertainment', label: '娱乐', icon: '🎉' },
  ]

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-text-primary">素材库</h1>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
        >
          {showUpload ? '取消上传' : '📤 上传视频'}
        </button>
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
      ) : (
        <div className="grid grid-cols-3 gap-6">
          {videos.map((video) => (
            <div
              key={video._id}
              className="bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden hover:border-brand-primary transition-all group"
            >
              {/* 缩略图 */}
              <div className="aspect-video bg-bg-primary flex items-center justify-center">
                {video.thumbnail ? (
                  <img src={video.thumbnail} alt={video.originalFilename} className="w-full h-full object-cover" />
                ) : (
                  <div className="text-6xl">🎬</div>
                )}
              </div>

              {/* 信息 */}
              <div className="p-4">
                <div className="text-text-primary font-semibold mb-2 truncate">
                  {video.originalFilename}
                </div>
                <div className="flex items-center justify-between text-text-secondary text-sm mb-3">
                  <span>{(video.fileSize / (1024 * 1024)).toFixed(2)} MB</span>
                  <span>{video.duration ? `${video.duration}s` : '-'}</span>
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
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
