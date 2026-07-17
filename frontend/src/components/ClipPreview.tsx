import { useState, useEffect, useRef } from 'react'
import { videoService, ClipSegment, VideoAnalysisResult } from '@/services/video.service'

interface ClipPreviewProps {
  videoId: string
  videoDuration: number
  aiModelId?: string
  contentType?: string
  onClipsChange?: (clips: ClipSegment[]) => void
  onAnalysisComplete?: (result: VideoAnalysisResult) => void
}

/**
 * 精彩片段预览组件
 * 分析视频并展示识别到的精彩片段，支持预览和调整
 */
export default function ClipPreview({
  videoId,
  videoDuration,
  aiModelId,
  contentType,
  onClipsChange,
  onAnalysisComplete
}: ClipPreviewProps) {
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<VideoAnalysisResult | null>(null)
  const [selectedClips, setSelectedClips] = useState<ClipSegment[]>([])
  const [previewClip, setPreviewClip] = useState<ClipSegment | null>(null)
  const [useAI, setUseAI] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  // 格式化时间显示
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // 获取来源标签样式
  const getSourceStyle = (source: string) => {
    switch (source) {
      case 'scene':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      case 'audio':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'ai':
        return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
      case 'face':
        return 'bg-pink-500/20 text-pink-400 border-pink-500/30'
      case 'custom':
        return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  // 获取来源标签文字
  const getSourceLabel = (source: string) => {
    switch (source) {
      case 'scene': return '场景'
      case 'audio': return '音频'
      case 'ai': return 'AI'
      case 'face': return '人物'
      case 'custom': return '自定义'
      default: return source
    }
  }

  // 获取评分颜色
  const getScoreColor = (score: number) => {
    if (score >= 0.8) return 'text-green-400'
    if (score >= 0.6) return 'text-yellow-400'
    return 'text-gray-400'
  }

  // 开始分析
  const startAnalysis = async () => {
    setAnalyzing(true)
    setError(null)

    try {
      const result = await videoService.analyzeVideo(videoId, {
        sceneChange: true,
        audioPeak: true,
        aiAnalysis: useAI,
        aiModelId: useAI ? aiModelId : undefined,
        contentType
      })

      setAnalysisResult(result)
      // 默认选中评分最高的前5个片段
      const topClips = result.segments.slice(0, 5)
      setSelectedClips(topClips)
      onClipsChange?.(topClips)
      onAnalysisComplete?.(result)
    } catch (err: any) {
      setError(err.message || '分析失败')
    } finally {
      setAnalyzing(false)
    }
  }

  // 快速分析（不使用AI）
  const quickAnalysis = async () => {
    setAnalyzing(true)
    setError(null)

    try {
      const result = await videoService.quickAnalyzeVideo(videoId)
      // 转换为完整的分析结果格式
      const fullResult: VideoAnalysisResult = {
        videoId: result.videoId,
        duration: result.duration,
        segments: result.segments,
        sceneChanges: [],
        audioPeaks: [],
        frameAnalysis: []
      }
      setAnalysisResult(fullResult)
      const topClips = result.segments.slice(0, 5)
      setSelectedClips(topClips)
      onClipsChange?.(topClips)
    } catch (err: any) {
      setError(err.message || '分析失败')
    } finally {
      setAnalyzing(false)
    }
  }

  // 切换片段选中状态
  const toggleClipSelection = (clip: ClipSegment) => {
    const isSelected = selectedClips.some(
      c => c.startTime === clip.startTime && c.endTime === clip.endTime
    )

    let newSelected: ClipSegment[]
    if (isSelected) {
      newSelected = selectedClips.filter(
        c => !(c.startTime === clip.startTime && c.endTime === clip.endTime)
      )
    } else {
      newSelected = [...selectedClips, clip]
    }

    setSelectedClips(newSelected)
    onClipsChange?.(newSelected)
  }

  // 检查片段是否被选中
  const isClipSelected = (clip: ClipSegment) => {
    return selectedClips.some(
      c => c.startTime === clip.startTime && c.endTime === clip.endTime
    )
  }

  // 预览片段
  const previewClipSegment = (clip: ClipSegment) => {
    setPreviewClip(clip)
    if (videoRef.current) {
      videoRef.current.currentTime = clip.startTime
      videoRef.current.play()
    }
  }

  // 监听视频播放，到达片段结束时暂停
  useEffect(() => {
    const video = videoRef.current
    if (!video || !previewClip) return

    const handleTimeUpdate = () => {
      if (video.currentTime >= previewClip.endTime) {
        video.pause()
        video.currentTime = previewClip.startTime
      }
    }

    video.addEventListener('timeupdate', handleTimeUpdate)
    return () => video.removeEventListener('timeupdate', handleTimeUpdate)
  }, [previewClip])

  // 计算选中片段的总时长
  const totalSelectedDuration = selectedClips.reduce((sum, clip) => sum + clip.duration, 0)

  return (
    <div className="space-y-6">
      {/* 分析控制区 */}
      {!analysisResult && (
        <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">
            智能片段识别
          </h3>
          <p className="text-text-secondary text-sm mb-4">
            分析视频内容，自动识别精彩片段。可选择使用AI进行更精准的内容识别。
          </p>

          {/* AI选项 */}
          <div className="flex items-center space-x-4 mb-4">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useAI}
                onChange={(e) => setUseAI(e.target.checked)}
                className="w-4 h-4 rounded border-border-primary text-brand-primary focus:ring-brand-primary"
              />
              <span className="text-text-primary text-sm">启用AI视觉分析</span>
            </label>
            {useAI && !aiModelId && (
              <span className="text-accent-warning text-xs">
                请先选择AI模型
              </span>
            )}
          </div>

          {/* 分析按钮 */}
          <div className="flex space-x-3">
            <button
              onClick={quickAnalysis}
              disabled={analyzing}
              className="px-4 py-2 border border-border-primary rounded-lg text-text-primary hover:bg-bg-secondary transition-colors disabled:opacity-50"
            >
              {analyzing ? '分析中...' : '快速分析'}
            </button>
            <button
              onClick={startAnalysis}
              disabled={analyzing || (useAI && !aiModelId)}
              className="px-4 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {analyzing ? '分析中...' : useAI ? 'AI深度分析' : '开始分析'}
            </button>
          </div>

          {/* 分析进度 */}
          {analyzing && (
            <div className="mt-4">
              <div className="flex items-center space-x-3">
                <div className="animate-spin w-5 h-5 border-2 border-brand-primary border-t-transparent rounded-full" />
                <span className="text-text-secondary text-sm">
                  正在分析视频内容，请稍候...
                </span>
              </div>
            </div>
          )}

          {/* 错误提示 */}
          {error && (
            <div className="mt-4 p-3 bg-accent-error/10 border border-accent-error/30 rounded-lg">
              <p className="text-accent-error text-sm">{error}</p>
            </div>
          )}
        </div>
      )}

      {/* 分析结果 */}
      {analysisResult && (
        <div className="space-y-4">
          {/* 结果摘要 */}
          <div className="bg-bg-tertiary border border-border-primary rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-text-primary">
                分析结果
              </h3>
              <button
                onClick={() => {
                  setAnalysisResult(null)
                  setSelectedClips([])
                  setPreviewClip(null)
                }}
                className="text-text-secondary hover:text-text-primary text-sm"
              >
                重新分析
              </button>
            </div>

            <div className="grid grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-bg-primary rounded-lg">
                <div className="text-2xl font-bold text-brand-primary">
                  {analysisResult.segments.length}
                </div>
                <div className="text-text-secondary text-xs">识别片段</div>
              </div>
              <div className="p-3 bg-bg-primary rounded-lg">
                <div className="text-2xl font-bold text-blue-400">
                  {analysisResult.sceneChanges.length}
                </div>
                <div className="text-text-secondary text-xs">场景变化</div>
              </div>
              <div className="p-3 bg-bg-primary rounded-lg">
                <div className="text-2xl font-bold text-green-400">
                  {analysisResult.audioPeaks.length}
                </div>
                <div className="text-text-secondary text-xs">音频峰值</div>
              </div>
              <div className="p-3 bg-bg-primary rounded-lg">
                <div className="text-2xl font-bold text-purple-400">
                  {analysisResult.frameAnalysis.length}
                </div>
                <div className="text-text-secondary text-xs">AI分析帧</div>
              </div>
            </div>

            {/* 摘要和标签 */}
            {analysisResult.summary && (
              <div className="mt-3 p-3 bg-bg-primary rounded-lg">
                <p className="text-text-secondary text-sm">{analysisResult.summary}</p>
              </div>
            )}
            {analysisResult.tags && analysisResult.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {analysisResult.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="px-2 py-1 bg-brand-primary/20 text-brand-primary text-xs rounded"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 选中统计 */}
          <div className="flex items-center justify-between p-3 bg-brand-primary/10 border border-brand-primary/30 rounded-lg">
            <div className="flex items-center space-x-4">
              <span className="text-text-primary">
                已选择 <span className="font-bold text-brand-primary">{selectedClips.length}</span> 个片段
              </span>
              <span className="text-text-secondary text-sm">
                总时长: {formatTime(totalSelectedDuration)}
              </span>
            </div>
            <button
              onClick={() => {
                const allClips = analysisResult.segments.slice(0, 10)
                setSelectedClips(allClips)
                onClipsChange?.(allClips)
              }}
              className="text-brand-primary text-sm hover:underline"
            >
              选择前10个
            </button>
          </div>

          {/* 片段列表和预览 */}
          <div className="grid grid-cols-2 gap-4">
            {/* 片段列表 */}
            <div className="bg-bg-tertiary border border-border-primary rounded-xl p-4 max-h-[500px] overflow-y-auto">
              <h4 className="text-text-primary font-medium mb-3">精彩片段</h4>
              <div className="space-y-2">
                {analysisResult.segments.map((clip, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-lg border cursor-pointer transition-all ${
                      isClipSelected(clip)
                        ? 'border-brand-primary bg-brand-primary/10'
                        : 'border-border-primary hover:border-brand-primary/50'
                    }`}
                    onClick={() => toggleClipSelection(clip)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={isClipSelected(clip)}
                          onChange={() => toggleClipSelection(clip)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-4 h-4 rounded"
                        />
                        <span className="text-text-primary text-sm font-medium">
                          #{index + 1}
                        </span>
                        <span className={`px-2 py-0.5 text-xs rounded border ${getSourceStyle(clip.source)}`}>
                          {getSourceLabel(clip.source)}
                        </span>
                      </div>
                      <span className={`font-bold ${getScoreColor(clip.score)}`}>
                        {Math.round(clip.score * 100)}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-text-secondary">
                        {formatTime(clip.startTime)} - {formatTime(clip.endTime)}
                      </span>
                      <span className="text-text-secondary">
                        {formatTime(clip.duration)}
                      </span>
                    </div>

                    <div className="mt-1 text-xs text-text-secondary truncate">
                      {clip.description || clip.reason}
                    </div>

                    {/* 预览按钮 */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        previewClipSegment(clip)
                      }}
                      className="mt-2 text-brand-primary text-xs hover:underline"
                    >
                      预览此片段
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 视频预览 */}
            <div className="bg-bg-tertiary border border-border-primary rounded-xl p-4">
              <h4 className="text-text-primary font-medium mb-3">片段预览</h4>
              <div className="aspect-video bg-black rounded-lg overflow-hidden mb-3">
                <video
                  ref={videoRef}
                  src={videoService.getStreamUrl(videoId)}
                  className="w-full h-full object-contain"
                  controls
                />
              </div>

              {previewClip && (
                <div className="p-3 bg-bg-primary rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-text-primary font-medium">当前预览</span>
                    <span className={`px-2 py-0.5 text-xs rounded border ${getSourceStyle(previewClip.source)}`}>
                      {getSourceLabel(previewClip.source)}
                    </span>
                  </div>
                  <div className="text-text-secondary text-sm">
                    {formatTime(previewClip.startTime)} - {formatTime(previewClip.endTime)}
                    <span className="ml-2">({formatTime(previewClip.duration)})</span>
                  </div>
                  <div className="text-text-secondary text-xs mt-1">
                    {previewClip.description || previewClip.reason}
                  </div>
                </div>
              )}

              {!previewClip && (
                <div className="p-3 bg-bg-primary rounded-lg text-center text-text-secondary text-sm">
                  点击片段的"预览此片段"按钮进行预览
                </div>
              )}

              {/* 时间轴可视化 */}
              <div className="mt-4">
                <div className="text-text-secondary text-xs mb-2">时间轴</div>
                <div className="relative h-8 bg-bg-primary rounded overflow-hidden">
                  {/* 选中的片段 */}
                  {selectedClips.map((clip, i) => (
                    <div
                      key={i}
                      className="absolute h-full bg-brand-primary/50"
                      style={{
                        left: `${(clip.startTime / videoDuration) * 100}%`,
                        width: `${(clip.duration / videoDuration) * 100}%`
                      }}
                      title={`${formatTime(clip.startTime)} - ${formatTime(clip.endTime)}`}
                    />
                  ))}
                  {/* 当前预览位置 */}
                  {previewClip && (
                    <div
                      className="absolute h-full w-0.5 bg-accent-error"
                      style={{
                        left: `${(previewClip.startTime / videoDuration) * 100}%`
                      }}
                    />
                  )}
                </div>
                <div className="flex justify-between text-xs text-text-secondary mt-1">
                  <span>0:00</span>
                  <span>{formatTime(videoDuration)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
