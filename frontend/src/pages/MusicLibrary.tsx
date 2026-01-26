import { useState, useEffect, useRef } from 'react'
import { musicService, Music } from '@/services/music.service'

const GENRES = [
  { value: 'all', label: '全部', icon: '🎵' },
  { value: 'pop', label: '流行', icon: '🎤' },
  { value: 'electronic', label: '电子', icon: '🎹' },
  { value: 'rock', label: '摇滚', icon: '🎸' },
  { value: 'hiphop', label: '嘻哈', icon: '🎧' },
  { value: 'classical', label: '古典', icon: '🎻' },
  { value: 'ambient', label: '氛围', icon: '🌊' },
]

const MOODS = [
  { value: 'energetic', label: '活力', color: 'bg-red-500' },
  { value: 'happy', label: '欢快', color: 'bg-yellow-500' },
  { value: 'calm', label: '平静', color: 'bg-blue-500' },
  { value: 'sad', label: '忧伤', color: 'bg-purple-500' },
  { value: 'epic', label: '史诗', color: 'bg-orange-500' },
  { value: 'romantic', label: '浪漫', color: 'bg-pink-500' },
]

export default function MusicLibrary() {
  const [musicList, setMusicList] = useState<Music[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedGenre, setSelectedGenre] = useState('all')
  const [selectedMood, setSelectedMood] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 })
  const [currentPlaying, setCurrentPlaying] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    loadMusic()
  }, [selectedGenre, selectedMood, pagination.page])

  const loadMusic = async () => {
    setLoading(true)
    try {
      const data = await musicService.getMusicList({
        page: pagination.page,
        limit: 12,
        genre: selectedGenre !== 'all' ? selectedGenre : undefined,
        mood: selectedMood || undefined,
        search: searchQuery || undefined,
      })
      setMusicList(data.music)
      setPagination({
        page: data.pagination.page,
        total: data.pagination.total,
        pages: data.pagination.pages,
      })
    } catch (error) {
      console.error('Failed to load music:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => {
    setPagination(prev => ({ ...prev, page: 1 }))
    loadMusic()
  }

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handlePlay = async (music: Music) => {
    if (currentPlaying === music._id) {
      // 暂停
      audioRef.current?.pause()
      setCurrentPlaying(null)
    } else {
      // 播放新音乐
      if (audioRef.current) {
        audioRef.current.pause()
      }
      const audio = new Audio(musicService.getStreamUrl(music._id))
      audioRef.current = audio
      audio.play()
      setCurrentPlaying(music._id)

      // 记录播放
      musicService.playMusic(music._id).catch(console.error)

      audio.onended = () => setCurrentPlaying(null)
    }
  }

  const handleUseMusic = async (music: Music) => {
    try {
      await musicService.useMusic(music._id)
      alert(`已选择音乐: ${music.name}`)
    } catch (error: any) {
      alert(error.message || '使用音乐失败')
    }
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text-primary mb-2">音乐库</h1>
        <p className="text-text-secondary">为您的视频选择完美的背景音乐</p>
      </div>

      {/* 搜索和筛选 */}
      <div className="mb-6 space-y-4">
        {/* 搜索框 */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="搜索音乐..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="w-full px-4 py-3 pl-12 bg-bg-tertiary border border-border-primary rounded-xl text-text-primary placeholder-text-secondary focus:outline-none focus:border-brand-primary"
            />
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl">🔍</span>
          </div>
          <button
            onClick={handleSearch}
            className="px-6 py-3 bg-gradient-brand text-white rounded-xl hover:opacity-90 transition-opacity"
          >
            搜索
          </button>
        </div>

        {/* 风格筛选 */}
        <div className="flex gap-2 overflow-x-auto pb-2">
          {GENRES.map((genre) => (
            <button
              key={genre.value}
              onClick={() => {
                setSelectedGenre(genre.value)
                setPagination(prev => ({ ...prev, page: 1 }))
              }}
              className={`px-4 py-2 rounded-lg whitespace-nowrap transition-all ${
                selectedGenre === genre.value
                  ? 'bg-gradient-brand text-white'
                  : 'bg-bg-tertiary text-text-secondary hover:bg-bg-primary'
              }`}
            >
              <span className="mr-2">{genre.icon}</span>
              {genre.label}
            </button>
          ))}
        </div>

        {/* 情绪标签 */}
        <div className="flex gap-2 flex-wrap">
          {MOODS.map((mood) => (
            <button
              key={mood.value}
              onClick={() => {
                setSelectedMood(selectedMood === mood.value ? null : mood.value)
                setPagination(prev => ({ ...prev, page: 1 }))
              }}
              className={`px-3 py-1 rounded-full text-sm transition-all ${
                selectedMood === mood.value
                  ? `${mood.color} text-white`
                  : 'bg-bg-tertiary text-text-secondary hover:bg-bg-primary'
              }`}
            >
              {mood.label}
            </button>
          ))}
        </div>
      </div>

      {/* 音乐列表 */}
      {loading ? (
        <div className="space-y-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-bg-tertiary border border-border-primary rounded-xl p-4 animate-pulse">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-bg-primary rounded-lg" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 bg-bg-primary rounded w-1/3" />
                  <div className="h-4 bg-bg-primary rounded w-1/4" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : musicList.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-6xl mb-4">🎵</div>
          <div className="text-text-primary font-semibold mb-2">未找到相关音乐</div>
          <div className="text-text-secondary">尝试其他搜索关键词或筛选条件</div>
        </div>
      ) : (
        <div className="space-y-4">
          {musicList.map((music) => (
            <div
              key={music._id}
              className={`bg-bg-tertiary border rounded-xl p-4 transition-all ${
                currentPlaying === music._id
                  ? 'border-brand-primary bg-brand-primary/5'
                  : 'border-border-primary hover:border-brand-primary/50'
              }`}
            >
              <div className="flex items-center gap-4">
                {/* 封面/播放按钮 */}
                <button
                  onClick={() => handlePlay(music)}
                  className="w-16 h-16 bg-gradient-brand rounded-lg flex items-center justify-center text-3xl hover:opacity-90 transition-opacity"
                >
                  {currentPlaying === music._id ? '⏸️' : '▶️'}
                </button>

                {/* 信息 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-text-primary font-semibold truncate">{music.name}</h3>
                    {music.isPremium && (
                      <span className="px-2 py-0.5 bg-accent-warning/20 text-accent-warning text-xs rounded">
                        PRO
                      </span>
                    )}
                  </div>
                  <p className="text-text-secondary text-sm truncate">{music.artist}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-text-secondary">
                    <span>{formatDuration(music.duration)}</span>
                    <span>•</span>
                    <span>{music.genre}</span>
                    {music.bpm && (
                      <>
                        <span>•</span>
                        <span>{music.bpm} BPM</span>
                      </>
                    )}
                  </div>
                </div>

                {/* 标签 */}
                <div className="hidden md:flex gap-2">
                  {music.mood.slice(0, 2).map((m) => {
                    const moodInfo = MOODS.find(mood => mood.value === m)
                    return (
                      <span
                        key={m}
                        className={`px-2 py-1 rounded text-xs text-white ${moodInfo?.color || 'bg-gray-500'}`}
                      >
                        {moodInfo?.label || m}
                      </span>
                    )
                  })}
                </div>

                {/* 统计 */}
                <div className="hidden lg:flex items-center gap-4 text-sm text-text-secondary">
                  <div className="flex items-center gap-1">
                    <span>▶️</span>
                    <span>{music.stats.playCount}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span>⭐</span>
                    <span>{music.stats.rating.toFixed(1)}</span>
                  </div>
                </div>

                {/* 操作 */}
                <button
                  onClick={() => handleUseMusic(music)}
                  className="px-4 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
                >
                  使用
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 分页 */}
      {pagination.pages > 1 && (
        <div className="mt-8 flex justify-center gap-2">
          <button
            onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
            disabled={pagination.page === 1}
            className="px-4 py-2 border border-border-primary rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:border-brand-primary transition-colors"
          >
            上一页
          </button>
          <span className="px-4 py-2 text-text-secondary">
            {pagination.page} / {pagination.pages}
          </span>
          <button
            onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
            disabled={pagination.page === pagination.pages}
            className="px-4 py-2 border border-border-primary rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:border-brand-primary transition-colors"
          >
            下一页
          </button>
        </div>
      )}

      {/* 底部提示 */}
      <div className="mt-12 bg-bg-tertiary border border-border-primary rounded-xl p-6">
        <div className="flex items-start space-x-4">
          <div className="text-4xl">💡</div>
          <div>
            <h3 className="text-lg font-semibold text-text-primary mb-2">
              音乐使用说明
            </h3>
            <p className="text-text-secondary text-sm">
              所有音乐均已获得授权，可用于您的视频创作。PRO 标记的音乐需要专业版或更高订阅才能使用。
              音乐将自动匹配视频节奏，您也可以手动调整音量和淡入淡出效果。
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
