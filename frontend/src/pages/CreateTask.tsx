import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { videoService, Video, ClipSegment } from '@/services/video.service'
import { taskService, EditingStyle } from '@/services/task.service'
import { templateService, Template } from '@/services/template.service'
import { musicService, Music } from '@/services/music.service'
import AIModelSelector from '@/components/AIModelSelector'
import CostEstimator from '@/components/CostEstimator'
import ClipPreview from '@/components/ClipPreview'

// 剪辑风格兜底列表：与后端 utils/editing-style.ts 保持一致，
// 仅在 GET /tasks/editing-styles 接口异常时使用，保证选择器始终可渲染
const FALLBACK_EDITING_STYLES: EditingStyle[] = [
  { key: 'viral', displayName: '爆款快节奏', description: '前3秒钩子开场 + 快切转场 + 大字幕 + 互动引导，对标抖音高完播率剪辑公式', isDefault: true },
  { key: 'beat', displayName: '高燃卡点', description: '1.5-4秒极速快切 + 闪白转场 + 高饱和高对比，适合游戏/运动/舞蹈等高能内容', isDefault: false },
  { key: 'cinematic', displayName: '电影感', description: '黑边遮幅 + 青橙色调 + 慢溶解转场 + 衬线字幕，适合旅拍/情绪片/故事化内容', isDefault: false },
  { key: 'healing', displayName: '治愈系', description: '暖调低饱和 + 缓慢淡入淡出 + 温柔文案，适合生活记录/风景/美食等舒缓内容', isDefault: false },
  { key: 'retro', displayName: '复古胶片', description: '泛黄褪色 + 胶片颗粒 + 怀旧文案，适合回忆杀/时尚/故事感内容', isDefault: false },
  { key: 'classic', displayName: '经典舒缓', description: '3-15秒长片段 + 时间顺序 + 慢转场，不加钩子和互动引导的朴素剪辑', isDefault: false },
]

export default function CreateTask() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState({
    videoId: '',
    contentType: 'game',
    outputRatios: ['9:16'],
    aiModelId: '',
    aiProvider: '',
    maxDuration: 60,
    // 语音分析配置
    speechAnalysisEnabled: false,
    speechAnalysisConfig: {
      provider: 'openai' as 'openai' | 'local',
      language: 'zh',
      generateSubtitles: true,
      highlightFromSpeech: true,
    },
    // 防侵权配置
    antiCopyrightEnabled: true,
    antiCopyrightStrength: 'medium' as 'low' | 'medium' | 'high',
    // 剪辑效果配置
    editingStyle: 'viral',       // 剪辑风格（默认爆款快节奏）
    transitionStyle: '',         // 空=跟随所选风格的默认转场；用户可显式覆盖
    aiVisionEnabled: true,
    musicEnabled: false,
    musicId: '',
  })
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null)
  const [selectedClips, setSelectedClips] = useState<ClipSegment[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 模板相关状态
  const [featuredTemplates, setFeaturedTemplates] = useState<Template[]>([])
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null)
  const [loadingTemplates, setLoadingTemplates] = useState(false)

  // 背景音乐列表（首次启用背景音乐时加载）
  const [musicList, setMusicList] = useState<Music[]>([])
  const [musicLoaded, setMusicLoaded] = useState(false)

  // 内置剪辑风格列表（进入页面时加载，接口失败则回退到内置兜底列表）
  const [editingStyles, setEditingStyles] = useState<EditingStyle[]>([])

  const handleToggleMusic = async () => {
    const enabled = !formData.musicEnabled
    setFormData({ ...formData, musicEnabled: enabled })
    if (enabled && !musicLoaded) {
      try {
        const featured = await musicService.getFeaturedMusic()
        setMusicList(featured)
        setMusicLoaded(true)
      } catch {
        // 音乐列表加载失败不阻断流程，仅不显示可选项
        setMusicLoaded(true)
      }
    }
  }

  // 从URL参数获取videoId或templateId
  useEffect(() => {
    const videoId = searchParams.get('videoId')
    const templateId = searchParams.get('templateId')

    if (videoId) {
      setFormData(prev => ({ ...prev, videoId }))
      loadVideoInfo(videoId)
    }

    if (templateId) {
      loadAndApplyTemplate(templateId)
    }

    // 加载推荐模板
    loadFeaturedTemplates()
  }, [searchParams])

  // 加载内置剪辑风格列表（接口异常时回退到本地兜底列表，保证选择器可用）
  useEffect(() => {
    let cancelled = false
    taskService
      .getEditingStyles()
      .then((styles) => {
        if (!cancelled && styles.length > 0) setEditingStyles(styles)
      })
      .catch(() => {
        if (!cancelled) setEditingStyles(FALLBACK_EDITING_STYLES)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const loadFeaturedTemplates = async () => {
    setLoadingTemplates(true)
    try {
      const templates = await templateService.getFeaturedTemplates()
      setFeaturedTemplates(templates)
    } catch (error) {
      console.error('Failed to load featured templates:', error)
    } finally {
      setLoadingTemplates(false)
    }
  }

  const loadAndApplyTemplate = async (templateId: string) => {
    try {
      const result = await templateService.useTemplate(templateId)
      const template = await templateService.getTemplate(templateId)
      setSelectedTemplate(template)

      // 应用模板配置
      setFormData(prev => ({
        ...prev,
        contentType: result.category,
        outputRatios: result.config.outputRatios || ['9:16'],
        maxDuration: result.config.maxDuration || 60,
      }))
    } catch (error) {
      console.error('Failed to apply template:', error)
    }
  }

  const handleApplyTemplate = async (template: Template) => {
    try {
      const result = await templateService.useTemplate(template._id)
      setSelectedTemplate(template)

      // 应用模板配置
      setFormData(prev => ({
        ...prev,
        contentType: result.category,
        outputRatios: result.config.outputRatios || ['9:16'],
        maxDuration: result.config.maxDuration || 60,
      }))

      // 如果已选择视频，跳转到步骤2
      if (formData.videoId) {
        setStep(2)
      }
    } catch (error: any) {
      alert(error.message || '应用模板失败')
    }
  }

  const loadVideoInfo = async (videoId: string) => {
    try {
      const video = await videoService.getVideo(videoId)
      setSelectedVideo(video)
    } catch (error) {
      console.error('Failed to load video info:', error)
    }
  }

  // 5个步骤：选择素材 -> 配置参数 -> 智能识别 -> 预览确认 -> 提交任务
  const steps = [
    { number: 1, title: '选择素材', icon: '🎬' },
    { number: 2, title: '配置参数', icon: '⚙️' },
    { number: 3, title: '智能识别', icon: '🤖' },
    { number: 4, title: '预览确认', icon: '👀' },
    { number: 5, title: '提交任务', icon: '🚀' },
  ]

  const contentTypes = [
    { value: 'game', label: '游戏', icon: '🎮', desc: '游戏实况、精彩操作' },
    { value: 'movie', label: '影视', icon: '🎬', desc: '电影片段、剧集高光' },
    { value: 'tutorial', label: '教程', icon: '📚', desc: '教学视频、知识分享' },
    { value: 'entertainment', label: '娱乐', icon: '🎉', desc: '搞笑、才艺、生活' },
  ]

  const outputRatios = [
    { value: '9:16', label: '竖屏 9:16', icon: '📱', desc: '抖音、快手' },
    { value: '16:9', label: '横屏 16:9', icon: '🖥️', desc: 'B站、YouTube' },
    { value: '1:1', label: '方形 1:1', icon: '⬜', desc: '微信、Instagram' },
  ]

  const handleUploadClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // 验证文件类型
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska']
    if (!allowedTypes.includes(file.type)) {
      alert('不支持的文件格式，请上传 MP4, MOV, AVI 或 MKV 格式')
      return
    }

    // 验证文件大小 (2GB)
    const maxSize = 2 * 1024 * 1024 * 1024
    if (file.size > maxSize) {
      alert('文件大小超过 2GB 限制')
      return
    }

    setUploading(true)
    setUploadProgress(0)

    try {
      const video = await videoService.uploadVideo(file, (progress) => {
        setUploadProgress(progress.percentage)
      })

      // 上传成功，设置视频ID并跳到下一步
      setFormData({ ...formData, videoId: video._id })
      setSelectedVideo(video)
      setUploading(false)
      setUploadProgress(0)
      setStep(2)
    } catch (error: any) {
      setUploading(false)
      setUploadProgress(0)
      alert(error.message || '上传失败')
    }
  }

  // 处理精彩片段变化
  const handleClipsChange = (clips: ClipSegment[]) => {
    setSelectedClips(clips)
  }

  // 格式化时间
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handleSubmit = async () => {
    if (!formData.videoId) {
      alert('请先选择或上传视频')
      return
    }

    console.log('🔍 [CreateTask] 提交任务，formData:', formData)
    console.log('🔍 [CreateTask] 选中的片段:', selectedClips)

    setSubmitting(true)

    try {
      const taskData = {
        videoId: formData.videoId,
        name: `任务 - ${new Date().toLocaleString()}`,
        contentType: formData.contentType,
        config: {
          outputRatios: formData.outputRatios,
          maxDuration: formData.maxDuration,
          aiModelId: formData.aiModelId,
          aiProvider: formData.aiProvider,
          aiVisionEnabled: formData.aiVisionEnabled,
          subtitleEnabled: true,
          // 剪辑效果配置
          editingStyle: formData.editingStyle,
          // 空字符串表示跟随所选风格的默认转场，不覆盖
          transitionStyle: formData.transitionStyle || undefined,
          musicEnabled: formData.musicEnabled && Boolean(formData.musicId),
          musicId: formData.musicEnabled && formData.musicId ? formData.musicId : undefined,
          // 语音分析配置
          speechAnalysisEnabled: formData.speechAnalysisEnabled,
          speechAnalysisConfig: formData.speechAnalysisEnabled ? formData.speechAnalysisConfig : undefined,
          // 防侵权配置
          antiCopyrightEnabled: formData.antiCopyrightEnabled,
          antiCopyrightStrength: formData.antiCopyrightStrength,
          // 传递选中的精彩片段
          selectedClips: selectedClips.map(clip => ({
            startTime: clip.startTime,
            endTime: clip.endTime,
            score: clip.score,
            reason: clip.reason
          }))
        },
      }
      console.log('🔍 [CreateTask] 发送的任务数据:', taskData)
      const task = await taskService.createTask(taskData)

      alert('任务创建成功！')
      // 跳转到任务详情页
      navigate(`/tasks/${task._id}`)
    } catch (error: any) {
      alert(error.message || '任务创建失败')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text-primary mb-2">创建任务</h1>
        <p className="text-text-secondary">按照步骤配置您的视频处理任务</p>
      </div>

      {/* 步骤指示器 */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {steps.map((s, index) => (
            <div key={s.number} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-lg mb-2 transition-all ${
                    step >= s.number
                      ? 'bg-gradient-brand text-white'
                      : 'bg-bg-tertiary text-text-secondary border border-border-primary'
                  }`}
                >
                  {s.icon}
                </div>
                <div
                  className={`text-xs font-medium ${
                    step >= s.number ? 'text-brand-primary' : 'text-text-secondary'
                  }`}
                >
                  {s.title}
                </div>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`h-1 flex-1 mx-2 rounded transition-all ${
                    step > s.number ? 'bg-gradient-brand' : 'bg-bg-tertiary'
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 步骤内容 */}
      <div className="bg-bg-tertiary border border-border-primary rounded-xl p-8">
        {/* 步骤1：选择素材 */}
        {step === 1 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary mb-6">选择视频素材</h2>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/x-msvideo,video/x-matroska"
              onChange={handleFileChange}
              className="hidden"
            />

            {formData.videoId ? (
              <div className="border-2 border-accent-success rounded-xl p-8 text-center mb-6">
                <div className="text-5xl mb-4">✅</div>
                <div className="text-text-primary font-semibold mb-2">视频已选择</div>
                {selectedVideo && (
                  <div className="text-text-secondary text-sm mb-4">
                    {selectedVideo.originalFilename} ({formatTime(selectedVideo.duration)})
                  </div>
                )}
                <button
                  onClick={() => {
                    setFormData({ ...formData, videoId: '' })
                    setSelectedVideo(null)
                    setSelectedClips([])
                  }}
                  className="px-4 py-2 border border-border-primary rounded-lg text-text-primary hover:bg-bg-secondary transition-colors"
                >
                  重新选择
                </button>
              </div>
            ) : uploading ? (
              <div className="border-2 border-dashed border-border-primary rounded-xl p-12 text-center">
                <div className="text-5xl mb-4">⏳</div>
                <div className="text-text-primary font-semibold mb-2">上传中...</div>
                <div className="w-full max-w-md mx-auto bg-bg-primary rounded-full h-3 mb-2">
                  <div
                    className="bg-gradient-brand h-3 rounded-full transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <div className="text-text-secondary text-sm">{uploadProgress}%</div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 mb-6">
                <Link
                  to="/library"
                  className="border-2 border-dashed border-brand-primary/50 rounded-xl p-8 hover:border-brand-primary hover:bg-brand-primary/10 transition-all text-center group animate-pulse hover:animate-none"
                >
                  <div className="text-5xl mb-3">📁</div>
                  <div className="text-text-primary font-semibold mb-2 group-hover:text-brand-primary">
                    从素材库选择
                  </div>
                  <div className="text-text-secondary text-sm">
                    选择已上传的视频素材
                  </div>
                </Link>

                <div
                  onClick={handleUploadClick}
                  className="border-2 border-dashed border-brand-primary/50 rounded-xl p-8 hover:border-brand-primary hover:bg-brand-primary/10 transition-all text-center cursor-pointer group animate-pulse hover:animate-none"
                >
                  <div className="text-5xl mb-3">📤</div>
                  <div className="text-text-primary font-semibold mb-2 group-hover:text-brand-primary">
                    上传新素材
                  </div>
                  <div className="text-text-secondary text-sm">
                    上传本地视频文件
                  </div>
                </div>
              </div>
            )}

            <div className="bg-bg-primary rounded-lg p-4 text-text-secondary text-sm">
              💡 支持的格式：MP4, MOV, AVI, MKV | 最大文件大小：2GB
            </div>

            {/* 快速模板选择 */}
            {featuredTemplates.length > 0 && (
              <div className="mt-6">
                <h3 className="text-text-primary font-medium mb-3">快速使用模板</h3>
                <div className="grid grid-cols-3 gap-3">
                  {featuredTemplates.slice(0, 3).map((template) => (
                    <div
                      key={template._id}
                      onClick={() => handleApplyTemplate(template)}
                      className={`border rounded-lg p-3 cursor-pointer transition-all ${
                        selectedTemplate?._id === template._id
                          ? 'border-brand-primary bg-brand-primary/10'
                          : 'border-border-primary hover:border-brand-primary/50'
                      }`}
                    >
                      <div className="text-2xl mb-2">{
                        template.category === 'game' ? '🎮' :
                        template.category === 'movie' ? '🎬' :
                        template.category === 'tutorial' ? '📚' :
                        template.category === 'entertainment' ? '🎉' :
                        template.category === 'music' ? '🎵' :
                        template.category === 'vlog' ? '📹' : '📁'
                      }</div>
                      <div className="text-text-primary font-medium text-sm truncate">{template.name}</div>
                      <div className="text-text-secondary text-xs flex items-center gap-2 mt-1">
                        <span>⭐ {template.stats.rating.toFixed(1)}</span>
                        <span>•</span>
                        <span>{template.stats.usageCount} 次使用</span>
                      </div>
                    </div>
                  ))}
                </div>
                <Link
                  to="/templates"
                  className="block mt-3 text-center text-brand-primary hover:text-brand-secondary text-sm"
                >
                  查看更多模板 →
                </Link>
              </div>
            )}

            {selectedTemplate && (
              <div className="mt-4 p-4 bg-brand-primary/10 border border-brand-primary/30 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-brand-primary">✓</span>
                    <span className="text-text-primary">已选择模板：{selectedTemplate.name}</span>
                  </div>
                  <button
                    onClick={() => setSelectedTemplate(null)}
                    className="text-text-secondary hover:text-text-primary"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 步骤2：配置参数 */}
        {step === 2 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary mb-6">配置处理参数</h2>

            {/* 内容类型 */}
            <div className="mb-6">
              <label className="block text-text-primary font-medium mb-3">内容类型</label>
              <div className="grid grid-cols-2 gap-3">
                {contentTypes.map((type) => (
                  <div
                    key={type.value}
                    onClick={() => setFormData({ ...formData, contentType: type.value })}
                    className={`border rounded-lg p-4 cursor-pointer transition-all ${
                      formData.contentType === type.value
                        ? 'border-brand-primary bg-brand-primary/10'
                        : 'border-border-primary hover:border-brand-primary/50'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <span className="text-2xl">{type.icon}</span>
                      <div>
                        <div className="text-text-primary font-semibold">{type.label}</div>
                        <div className="text-text-secondary text-sm">{type.desc}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 输出比例 */}
            <div className="mb-6">
              <label className="block text-text-primary font-medium mb-3">输出比例</label>
              <div className="grid grid-cols-3 gap-3">
                {outputRatios.map((ratio) => (
                  <div
                    key={ratio.value}
                    onClick={() => {
                      const ratios = formData.outputRatios.includes(ratio.value)
                        ? formData.outputRatios.filter((r) => r !== ratio.value)
                        : [...formData.outputRatios, ratio.value]
                      setFormData({ ...formData, outputRatios: ratios })
                    }}
                    className={`border rounded-lg p-4 cursor-pointer transition-all ${
                      formData.outputRatios.includes(ratio.value)
                        ? 'border-brand-primary bg-brand-primary/10'
                        : 'border-border-primary hover:border-brand-primary/50'
                    }`}
                  >
                    <div className="text-center">
                      <div className="text-3xl mb-2">{ratio.icon}</div>
                      <div className="text-text-primary font-semibold text-sm">{ratio.label}</div>
                      <div className="text-text-secondary text-xs">{ratio.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* AI模型选择 */}
            <div className="mb-6">
              <label className="block text-text-primary font-medium mb-3">
                AI模型 <span className="text-accent-error">*</span>
              </label>
              <AIModelSelector
                value={formData.aiModelId}
                onChange={(modelId, provider) => {
                  console.log('🔍 [CreateTask] AIModelSelector onChange:', { modelId, provider })
                  setFormData({ ...formData, aiModelId: modelId, aiProvider: provider })
                }}
                requiredCapability="videoAnalysis"
              />
            </div>

            {/* 剪辑效果 */}
            <div className="mb-6">
              <label className="block text-text-primary font-medium mb-3">剪辑效果</label>
              <div className="bg-bg-primary rounded-lg p-4 border border-border-primary space-y-4">
                {/* 剪辑风格：父级决策，自带节奏/转场/调色/字幕/文案的整套预设 */}
                <div>
                  <div className="text-text-primary font-medium mb-1">剪辑风格</div>
                  <div className="text-text-secondary text-sm mb-3">
                    选一套整体风格，自动配置节奏、转场、调色、字幕与文案口吻
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {editingStyles.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        title={s.description}
                        onClick={() => setFormData({ ...formData, editingStyle: s.key })}
                        className={`text-left px-3 py-2.5 rounded-lg border transition-all ${
                          formData.editingStyle === s.key
                            ? 'border-brand-primary bg-brand-primary/10'
                            : 'border-border-primary hover:border-brand-primary/50'
                        }`}
                      >
                        <div
                          className={`text-sm font-medium ${
                            formData.editingStyle === s.key ? 'text-brand-primary' : 'text-text-primary'
                          }`}
                        >
                          {s.displayName}
                          {s.isDefault && (
                            <span className="ml-1 text-[10px] text-brand-primary/70">推荐</span>
                          )}
                        </div>
                        <div className="text-text-secondary text-xs mt-0.5 line-clamp-2">
                          {s.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 转场样式：默认跟随所选风格，可显式覆盖 */}
                <div>
                  <div className="text-text-primary font-medium mb-2">转场样式</div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { value: '', label: '跟随风格' },
                      { value: 'fade', label: '淡入淡出' },
                      { value: 'dissolve', label: '溶解' },
                      { value: 'wipe', label: '划像' },
                      { value: 'slide', label: '滑动' },
                      { value: 'circle', label: '圆形展开' },
                      { value: 'zoom', label: '缩放' },
                      { value: 'flash', label: '闪白' },
                      { value: 'random', label: '随机混搭' },
                      { value: 'none', label: '无转场' },
                    ].map((t) => (
                      <button
                        key={t.value || 'auto'}
                        type="button"
                        onClick={() => setFormData({ ...formData, transitionStyle: t.value })}
                        className={`px-3 py-2 text-sm rounded-lg border transition-all ${
                          formData.transitionStyle === t.value
                            ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                            : 'border-border-primary text-text-secondary hover:border-brand-primary/50'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI 视觉分析开关 */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-text-primary font-medium">AI 视觉抽帧分析</div>
                    <div className="text-text-secondary text-sm">
                      用所选 AI 模型分析画面内容提升识别精度（按量计费；关闭后仅用免费本地信号）
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, aiVisionEnabled: !formData.aiVisionEnabled })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${
                      formData.aiVisionEnabled ? 'bg-brand-primary' : 'bg-bg-tertiary'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1 w-5 h-5 bg-white rounded-full transition-transform ${
                        formData.aiVisionEnabled ? 'translate-x-8' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* 背景音乐 */}
                <div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-text-primary font-medium">背景音乐</div>
                      <div className="text-text-secondary text-sm">循环铺底并自动与原声混音</div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleMusic}
                      className={`relative w-14 h-7 rounded-full transition-colors ${
                        formData.musicEnabled ? 'bg-brand-primary' : 'bg-bg-tertiary'
                      }`}
                    >
                      <span
                        className={`absolute left-0 top-1 w-5 h-5 bg-white rounded-full transition-transform ${
                          formData.musicEnabled ? 'translate-x-8' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  {formData.musicEnabled && (
                    <div className="mt-3">
                      {musicList.length > 0 ? (
                        <select
                          value={formData.musicId}
                          onChange={(e) => setFormData({ ...formData, musicId: e.target.value })}
                          className="w-full bg-bg-tertiary border border-border-primary rounded-lg px-3 py-2 text-text-primary"
                        >
                          <option value="">请选择背景音乐</option>
                          {musicList.map((music) => (
                            <option key={music._id} value={music._id}>
                              {music.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="text-text-secondary text-sm">
                          {musicLoaded ? '暂无可用音乐，请先在音乐库上传' : '加载音乐列表中...'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 成本预估 */}
            {formData.aiModelId && selectedVideo && (
              <div className="mb-6">
                <CostEstimator
                  modelId={formData.aiModelId}
                  videoDuration={selectedVideo.duration}
                  outputRatios={formData.outputRatios}
                  contentType={formData.contentType}
                  enableTTS={false}
                />
              </div>
            )}

            {/* 语音分析设置 */}
            <div className="mb-6">
              <label className="block text-text-primary font-medium mb-3">
                语音分析 <span className="text-brand-primary text-sm font-normal">(智能识别精彩片段)</span>
              </label>
              <div className="bg-bg-primary rounded-lg p-4 border border-border-primary">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">🎙️</span>
                    <div>
                      <div className="text-text-primary font-medium">启用语音分析</div>
                      <div className="text-text-secondary text-sm">提取音频 → 转文字 → AI分析内容 → 识别精彩片段</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, speechAnalysisEnabled: !formData.speechAnalysisEnabled })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${
                      formData.speechAnalysisEnabled ? 'bg-brand-primary' : 'bg-bg-tertiary'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1 w-5 h-5 bg-white rounded-full transition-transform ${
                        formData.speechAnalysisEnabled ? 'translate-x-8' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {formData.speechAnalysisEnabled && (
                  <div className="pt-4 border-t border-border-primary space-y-4">
                    {/* 语言选择 */}
                    <div>
                      <div className="text-text-primary text-sm font-medium mb-2">语言</div>
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { value: 'zh', label: '中文', icon: '🇨🇳' },
                          { value: 'en', label: '英文', icon: '🇺🇸' },
                          { value: '', label: '自动识别', icon: '🌐' },
                        ].map((lang) => (
                          <div
                            key={lang.value}
                            onClick={() => setFormData({
                              ...formData,
                              speechAnalysisConfig: { ...formData.speechAnalysisConfig, language: lang.value }
                            })}
                            className={`border rounded-lg p-2 cursor-pointer transition-all text-center ${
                              formData.speechAnalysisConfig.language === lang.value
                                ? 'border-brand-primary bg-brand-primary/10'
                                : 'border-border-primary hover:border-brand-primary/50'
                            }`}
                          >
                            <span className="text-xl">{lang.icon}</span>
                            <div className="text-text-primary text-sm mt-1">{lang.label}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 选项开关 */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span>📝</span>
                          <span className="text-text-primary text-sm">生成字幕文件</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormData({
                            ...formData,
                            speechAnalysisConfig: { ...formData.speechAnalysisConfig, generateSubtitles: !formData.speechAnalysisConfig.generateSubtitles }
                          })}
                          className={`relative w-10 h-5 rounded-full transition-colors ${
                            formData.speechAnalysisConfig.generateSubtitles ? 'bg-brand-primary' : 'bg-bg-tertiary'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform ${
                              formData.speechAnalysisConfig.generateSubtitles ? 'translate-x-5' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span>✨</span>
                          <span className="text-text-primary text-sm">基于语音内容识别精彩片段</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormData({
                            ...formData,
                            speechAnalysisConfig: { ...formData.speechAnalysisConfig, highlightFromSpeech: !formData.speechAnalysisConfig.highlightFromSpeech }
                          })}
                          className={`relative w-10 h-5 rounded-full transition-colors ${
                            formData.speechAnalysisConfig.highlightFromSpeech ? 'bg-brand-primary' : 'bg-bg-tertiary'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform ${
                              formData.speechAnalysisConfig.highlightFromSpeech ? 'translate-x-5' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="p-3 bg-bg-tertiary rounded-lg">
                      <div className="text-text-secondary text-xs">
                        <div className="font-medium text-text-primary mb-1">💡 语音分析功能说明：</div>
                        <ul className="space-y-1">
                          <li>• 自动提取视频音频并转为文字</li>
                          <li>• AI 分析文字内容，识别关键时刻</li>
                          <li>• 基于语义理解找出精彩、搞笑、重要的片段</li>
                          <li>• 可自动生成 SRT 字幕文件</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 防侵权设置 */}
            <div className="mb-6">
              <label className="block text-text-primary font-medium mb-3">
                防侵权保护 <span className="text-accent-success text-sm font-normal">(推荐开启)</span>
              </label>
              <div className="bg-bg-primary rounded-lg p-4 border border-border-primary">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">🛡️</span>
                    <div>
                      <div className="text-text-primary font-medium">启用防侵权处理</div>
                      <div className="text-text-secondary text-sm">自动对视频进行变换，规避平台内容检测</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, antiCopyrightEnabled: !formData.antiCopyrightEnabled })}
                    className={`relative w-14 h-7 rounded-full transition-colors ${
                      formData.antiCopyrightEnabled ? 'bg-accent-success' : 'bg-bg-tertiary'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1 w-5 h-5 bg-white rounded-full transition-transform ${
                        formData.antiCopyrightEnabled ? 'translate-x-8' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {formData.antiCopyrightEnabled && (
                  <div className="pt-4 border-t border-border-primary">
                    <div className="text-text-primary text-sm font-medium mb-3">保护强度</div>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { value: 'low', label: '轻度', icon: '🔒', desc: '轻微变换，保持原貌' },
                        { value: 'medium', label: '中度', icon: '🔐', desc: '平衡变换，推荐使用' },
                        { value: 'high', label: '强力', icon: '🛡️', desc: '大幅变换，最强保护' },
                      ].map((level) => (
                        <div
                          key={level.value}
                          onClick={() => setFormData({ ...formData, antiCopyrightStrength: level.value as 'low' | 'medium' | 'high' })}
                          className={`border rounded-lg p-3 cursor-pointer transition-all text-center ${
                            formData.antiCopyrightStrength === level.value
                              ? 'border-accent-success bg-accent-success/10'
                              : 'border-border-primary hover:border-accent-success/50'
                          }`}
                        >
                          <div className="text-2xl mb-1">{level.icon}</div>
                          <div className="text-text-primary font-medium text-sm">{level.label}</div>
                          <div className="text-text-secondary text-xs">{level.desc}</div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 p-3 bg-bg-tertiary rounded-lg">
                      <div className="text-text-secondary text-xs">
                        <div className="font-medium text-text-primary mb-1">防侵权处理包括：</div>
                        <ul className="space-y-1">
                          <li>• 画面镜像/旋转/缩放变换</li>
                          <li>• 播放速度微调 (±3%-12%)</li>
                          <li>• 色调/饱和度/亮度调整</li>
                          <li>• 音频变调处理</li>
                          <li>• 暗角/边框效果</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 步骤3：智能识别 */}
        {step === 3 && selectedVideo && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary mb-6">智能片段识别</h2>
            <p className="text-text-secondary mb-6">
              系统将分析视频内容，自动识别精彩片段。您可以预览并选择要包含在最终视频中的片段。
            </p>

            <ClipPreview
              videoId={formData.videoId}
              videoDuration={selectedVideo.duration}
              aiModelId={formData.aiModelId}
              contentType={formData.contentType}
              onClipsChange={handleClipsChange}
            />
          </div>
        )}

        {/* 步骤4：预览确认 */}
        {step === 4 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary mb-6">预览配置</h2>
            <div className="space-y-4">
              <div className="flex justify-between py-3 border-b border-border-primary">
                <span className="text-text-secondary">视频文件</span>
                <span className="text-text-primary font-semibold">
                  {selectedVideo?.originalFilename || '未选择'}
                </span>
              </div>
              <div className="flex justify-between py-3 border-b border-border-primary">
                <span className="text-text-secondary">内容类型</span>
                <span className="text-text-primary font-semibold">
                  {contentTypes.find((t) => t.value === formData.contentType)?.label}
                </span>
              </div>
              <div className="flex justify-between py-3 border-b border-border-primary">
                <span className="text-text-secondary">输出比例</span>
                <span className="text-text-primary font-semibold">
                  {formData.outputRatios.join(', ')}
                </span>
              </div>
              <div className="flex justify-between py-3 border-b border-border-primary">
                <span className="text-text-secondary">AI模型</span>
                <span className="text-text-primary font-semibold">
                  {formData.aiModelId ? `已选择 (${formData.aiProvider})` : '未选择'}
                </span>
              </div>
              {selectedVideo && (
                <div className="flex justify-between py-3 border-b border-border-primary">
                  <span className="text-text-secondary">原视频时长</span>
                  <span className="text-text-primary font-semibold">
                    {formatTime(selectedVideo.duration)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-3 border-b border-border-primary">
                <span className="text-text-secondary">选中片段数</span>
                <span className="text-text-primary font-semibold">
                  {selectedClips.length} 个片段
                </span>
              </div>
              {selectedClips.length > 0 && (
                <div className="flex justify-between py-3 border-b border-border-primary">
                  <span className="text-text-secondary">片段总时长</span>
                  <span className="text-text-primary font-semibold">
                    {formatTime(selectedClips.reduce((sum, c) => sum + c.duration, 0))}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-3 border-b border-border-primary">
                <span className="text-text-secondary">语音分析</span>
                <span className={`font-semibold ${formData.speechAnalysisEnabled ? 'text-brand-primary' : 'text-text-secondary'}`}>
                  {formData.speechAnalysisEnabled ? `已启用 (${formData.speechAnalysisConfig.language === 'zh' ? '中文' : formData.speechAnalysisConfig.language === 'en' ? '英文' : '自动识别'})` : '未启用'}
                </span>
              </div>
              <div className="flex justify-between py-3 border-b border-border-primary">
                <span className="text-text-secondary">防侵权保护</span>
                <span className={`font-semibold ${formData.antiCopyrightEnabled ? 'text-accent-success' : 'text-text-secondary'}`}>
                  {formData.antiCopyrightEnabled ? `已启用 (${formData.antiCopyrightStrength === 'low' ? '轻度' : formData.antiCopyrightStrength === 'medium' ? '中度' : '强力'})` : '未启用'}
                </span>
              </div>
            </div>

            {/* 选中的片段预览 */}
            {selectedClips.length > 0 && (
              <div className="mt-6">
                <h3 className="text-text-primary font-medium mb-3">选中的精彩片段</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedClips.map((clip, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-bg-primary rounded-lg"
                    >
                      <div className="flex items-center space-x-3">
                        <span className="text-brand-primary font-medium">#{index + 1}</span>
                        <span className="text-text-primary text-sm">
                          {formatTime(clip.startTime)} - {formatTime(clip.endTime)}
                        </span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="text-text-secondary text-sm">{clip.reason}</span>
                        <span className="text-green-400 font-medium">
                          {Math.round(clip.score * 100)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 步骤5：提交任务 */}
        {step === 5 && (
          <div className="text-center py-8">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold text-text-primary mb-2">准备就绪！</h2>
            <p className="text-text-secondary mb-6">点击提交按钮开始处理您的视频</p>

            {selectedClips.length > 0 ? (
              <div className="inline-block p-4 bg-brand-primary/10 rounded-lg mb-4">
                <div className="text-brand-primary">
                  将处理 <span className="font-bold">{selectedClips.length}</span> 个精彩片段，
                  总时长 <span className="font-bold">{formatTime(selectedClips.reduce((sum, c) => sum + c.duration, 0))}</span>
                </div>
              </div>
            ) : (
              <div className="inline-block p-4 bg-accent-warning/10 rounded-lg mb-4">
                <div className="text-accent-warning">
                  未选择精彩片段，将自动识别处理
                </div>
              </div>
            )}
          </div>
        )}

        {/* 操作按钮 */}
        <div className="mt-8 pt-6 border-t border-border-primary">
          {/* 提示信息 */}
          {step === 1 && !formData.videoId && (
            <div className="mb-4 p-4 bg-accent-warning/10 border border-accent-warning/30 rounded-lg">
              <div className="flex items-start space-x-3">
                <span className="text-2xl">💡</span>
                <div>
                  <div className="text-accent-warning font-semibold mb-1">请先选择视频</div>
                  <div className="text-text-secondary text-sm">
                    点击"从素材库选择"或"上传新素材"来选择要处理的视频
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-between">
            <button
              onClick={() => setStep(Math.max(1, step - 1))}
              disabled={step === 1}
              className="px-6 py-2 border border-border-primary rounded-lg text-text-primary hover:bg-bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              上一步
            </button>

            {step < 5 ? (
              <button
                onClick={() => {
                  if (step === 1 && !formData.videoId) {
                    alert('请先选择或上传视频！')
                    return
                  }
                  setStep(Math.min(5, step + 1))
                }}
                disabled={step === 1 && !formData.videoId}
                className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                title={step === 1 && !formData.videoId ? '请先选择视频' : ''}
              >
                {step === 3 && selectedClips.length === 0 ? '跳过识别' : '下一步'}
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="px-8 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? '提交中...' : '提交任务'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
