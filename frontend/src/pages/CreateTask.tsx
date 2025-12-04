import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { videoService, Video } from '@/services/video.service'
import { taskService } from '@/services/task.service'
import AIModelSelector from '@/components/AIModelSelector'
import CostEstimator from '@/components/CostEstimator'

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
  })
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 从URL参数获取videoId
  useEffect(() => {
    const videoId = searchParams.get('videoId')
    if (videoId) {
      setFormData(prev => ({ ...prev, videoId }))
      // 加载视频信息
      loadVideoInfo(videoId)
    }
  }, [searchParams])

  const loadVideoInfo = async (videoId: string) => {
    try {
      const video = await videoService.getVideo(videoId)
      setSelectedVideo(video)
    } catch (error) {
      console.error('Failed to load video info:', error)
    }
  }

  const steps = [
    { number: 1, title: '选择素材', icon: '🎬' },
    { number: 2, title: '配置参数', icon: '⚙️' },
    { number: 3, title: '预览确认', icon: '👀' },
    { number: 4, title: '提交任务', icon: '🚀' },
  ]

  const contentTypes = [
    { value: 'game', label: '游戏', icon: '🎮', desc: '游戏实况、精彩操作' },
    { value: 'movie', label: '影视', icon: '🎬', desc: '电影片段、剧集高光' },
    { value: 'tutorial', label: '教程', icon: '📚', desc: '教学视频、知识分享' },
    { value: 'entertainment', label: '娱乐', icon: '🎉', desc: '搞笑、才艺、生活' },
  ]

  const aiServices = [
    { value: 'ollama', label: 'Ollama', desc: '本地运行，免费', icon: '🤖' },
    { value: 'openai', label: 'OpenAI', desc: 'GPT-4，高质量', icon: '🧠' },
    { value: 'claude', label: 'Claude', desc: 'Anthropic，准确', icon: '💬' },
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

  const handleSubmit = async () => {
    if (!formData.videoId) {
      alert('请先选择或上传视频')
      return
    }

    console.log('🔍 [CreateTask] 提交任务，formData:', formData)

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
          subtitleEnabled: true,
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
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-xl mb-2 transition-all ${
                    step >= s.number
                      ? 'bg-gradient-brand text-white'
                      : 'bg-bg-tertiary text-text-secondary border border-border-primary'
                  }`}
                >
                  {s.icon}
                </div>
                <div
                  className={`text-sm font-medium ${
                    step >= s.number ? 'text-brand-primary' : 'text-text-secondary'
                  }`}
                >
                  {s.title}
                </div>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`h-1 flex-1 mx-4 rounded transition-all ${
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
                <div className="text-text-secondary text-sm mb-4">
                  视频ID: {formData.videoId}
                </div>
                <button
                  onClick={() => setFormData({ ...formData, videoId: '' })}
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
          </div>
        )}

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
                  console.log('🔍 [CreateTask] formData updated')
                }}
                requiredCapability="videoAnalysis"
              />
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
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary mb-6">预览配置</h2>
            <div className="space-y-4">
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
                  <span className="text-text-secondary">视频时长</span>
                  <span className="text-text-primary font-semibold">
                    {Math.floor(selectedVideo.duration / 60)}分{Math.floor(selectedVideo.duration % 60)}秒
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="text-center py-8">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold text-text-primary mb-2">准备就绪！</h2>
            <p className="text-text-secondary mb-6">点击提交按钮开始处理您的视频</p>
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
            
            {step < 4 ? (
              <button
                onClick={() => {
                  if (step === 1 && !formData.videoId) {
                    alert('请先选择或上传视频！')
                    return
                  }
                  setStep(Math.min(4, step + 1))
                }}
                disabled={step === 1 && !formData.videoId}
                className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                title={step === 1 && !formData.videoId ? '请先选择视频' : ''}
              >
                下一步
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
