import { useState, useEffect } from 'react'
import api from '@/services/api'

interface AIModel {
  _id: string
  name: string
  provider: string
  modelId: string
  status: 'active' | 'inactive' | 'error'
  isDefault: boolean
  capabilities: {
    textGeneration: boolean
    imageGeneration: boolean
    videoAnalysis: boolean
    tts: boolean
  }
  description?: string
}

interface AIModelSelectorProps {
  value: string
  onChange: (modelId: string, provider: string) => void
  requiredCapability?: 'textGeneration' | 'videoAnalysis' | 'tts' | 'imageGeneration'
  className?: string
}

export default function AIModelSelector({
  value,
  onChange,
  requiredCapability,
  className = '',
}: AIModelSelectorProps) {
  const [models, setModels] = useState<AIModel[]>([])
  const [allModelsCount, setAllModelsCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchModels()
  }, [])

  const fetchModels = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await api.get('/ai-models', {
        params: { status: 'active' },
      })
      
      const allModels = response.data || []
      console.log('🔍 [AIModelSelector] 所有模型:', allModels)
      console.log('🔍 [AIModelSelector] 模型总数:', allModels.length)
      setAllModelsCount(allModels.length)
      
      // 过滤符合能力要求的模型
      let availableModels = allModels
      if (requiredCapability) {
        console.log('🔍 [AIModelSelector] 需要能力:', requiredCapability)
        availableModels = allModels.filter(
          (model: AIModel) => model.capabilities[requiredCapability]
        )
        console.log('🔍 [AIModelSelector] 符合条件的模型:', availableModels)
      }
      
      setModels(availableModels)
      console.log('🔍 [AIModelSelector] 最终设置的模型数量:', availableModels.length)
      
      // 如果没有选中的模型，自动选择默认模型
      if (!value && availableModels.length > 0) {
        const defaultModel = availableModels.find((m: AIModel) => m.isDefault) || availableModels[0]
        console.log('🔍 [AIModelSelector] 自动选择默认模型:', defaultModel._id, defaultModel.name)
        onChange(defaultModel._id, defaultModel.provider)
        console.log('🔍 [AIModelSelector] onChange 已调用')
      }
    } catch (err: any) {
      console.error('Failed to fetch AI models:', err)
      setError(err.message || '加载AI模型失败')
    } finally {
      setLoading(false)
    }
  }

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value
    const selectedModel = models.find((m) => m._id === selectedId)
    if (selectedModel) {
      onChange(selectedId, selectedModel.provider)
    }
  }

  const getProviderIcon = (provider: string) => {
    const icons: Record<string, string> = {
      openai: '🧠',
      claude: '💬',
      deepseek: '🔍',
      qwen: '🇨🇳',
      gemini: '✨',
      ollama: '🤖',
      other: '🔧',
    }
    return icons[provider] || '🤖'
  }

  const getProviderName = (provider: string) => {
    const names: Record<string, string> = {
      openai: 'OpenAI',
      claude: 'Claude',
      deepseek: 'DeepSeek',
      qwen: '通义千问',
      gemini: 'Gemini',
      ollama: 'Ollama',
      other: '其他',
    }
    return names[provider] || provider
  }

  if (loading) {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-brand-primary"></div>
        <span className="text-text-secondary text-sm">加载AI模型...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`p-3 bg-accent-error/10 border border-accent-error/30 rounded-lg ${className}`}>
        <div className="flex items-start space-x-2">
          <span className="text-accent-error">⚠️</span>
          <div className="flex-1">
            <div className="text-accent-error font-medium text-sm">加载失败</div>
            <div className="text-text-secondary text-xs mt-1">{error}</div>
            <button
              onClick={fetchModels}
              className="mt-2 text-xs text-brand-primary hover:underline"
            >
              重试
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (models.length === 0) {
    // 判断是完全没有模型，还是有模型但不支持所需能力
    const hasModelsButNoCapability = allModelsCount > 0 && requiredCapability
    
    return (
      <div className={`p-4 bg-accent-warning/10 border border-accent-warning/30 rounded-lg ${className}`}>
        <div className="flex items-start space-x-3">
          <span className="text-2xl">💡</span>
          <div className="flex-1">
            <div className="text-accent-warning font-semibold mb-1">
              {hasModelsButNoCapability ? '没有符合条件的模型' : '未配置AI模型'}
            </div>
            <div className="text-text-secondary text-sm mb-2">
              {hasModelsButNoCapability
                ? `您已配置 ${allModelsCount} 个模型，但没有支持${getCapabilityName(requiredCapability)}的模型。请在AI模型管理中添加或修改模型配置。`
                : '请先在AI模型管理中添加AI模型'}
            </div>
            <a
              href="/ai-models"
              className="inline-block px-3 py-1 bg-brand-primary text-white text-sm rounded hover:opacity-90 transition-opacity"
            >
              前往配置
            </a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={className}>
      <select
        value={value}
        onChange={handleModelChange}
        className="w-full px-4 py-2.5 bg-bg-tertiary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary transition-colors"
      >
        <option value="">选择AI模型</option>
        {models.map((model) => (
          <option key={model._id} value={model._id}>
            {getProviderIcon(model.provider)} {model.name} ({getProviderName(model.provider)})
            {model.isDefault ? ' - 默认' : ''}
          </option>
        ))}
      </select>
      
      {value && (
        <div className="mt-2 text-xs text-text-secondary">
          {(() => {
            const selectedModel = models.find((m) => m._id === value)
            if (!selectedModel) return null
            return (
              <div className="flex items-center space-x-2">
                <span>模型ID: {selectedModel.modelId}</span>
                {selectedModel.description && (
                  <>
                    <span>•</span>
                    <span>{selectedModel.description}</span>
                  </>
                )}
              </div>
            )
          })()}
        </div>
      )}
    </div>
  )
}

function getCapabilityName(capability: string): string {
  const names: Record<string, string> = {
    textGeneration: '文本生成',
    videoAnalysis: '视频分析',
    tts: '语音合成',
    imageGeneration: '图像生成',
  }
  return names[capability] || capability
}
