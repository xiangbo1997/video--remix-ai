import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, TestTube, Check, X, AlertCircle } from 'lucide-react'
import api from '@/services/api'

interface AIModel {
  _id: string
  name: string
  provider: string
  modelId: string
  apiKey?: string
  baseUrl?: string
  description?: string
  capabilities: {
    textGeneration: boolean
    imageGeneration: boolean
    videoAnalysis: boolean
    tts: boolean
  }
  status: 'active' | 'inactive' | 'error'
  isDefault: boolean
  createdAt: string
}

interface Provider {
  id: string
  name: string
  models: string[]
  capabilities: {
    textGeneration: boolean
    imageGeneration: boolean
    videoAnalysis: boolean
    tts: boolean
  }
  pricing: string
  website: string
}

export default function AIModels() {
  const [models, setModels] = useState<AIModel[]>([])
  const [providers, setProviders] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingModel, setEditingModel] = useState<AIModel | null>(null)
  const [testing, setTesting] = useState<string | null>(null)
  const [testingConnection, setTestingConnection] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  // 从提供商 API 拉取的模型列表（下拉可选）
  const [fetchedModels, setFetchedModels] = useState<string[]>([])
  const [fetchingModels, setFetchingModels] = useState(false)
  const [fetchModelsHint, setFetchModelsHint] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    provider: '',
    modelId: '',
    apiKey: '',
    baseUrl: '',
    description: '',
    isDefault: false,
    capabilities: {
      textGeneration: true,
      imageGeneration: false,
      videoAnalysis: true,
      tts: false,
    },
  })

  useEffect(() => {
    fetchModels()
    fetchProviders()
  }, [])

  const fetchModels = async () => {
    try {
      const response = await api.get('/ai-models')
      setModels(response.data)
    } catch (error: any) {
      console.error('Failed to fetch models:', error)
      // 如果是401未授权，提示用户登录
      if (error.response?.status === 401) {
        alert('请先登录后再访问AI模型管理')
        window.location.href = '/login'
      }
    } finally {
      setLoading(false)
    }
  }

  const fetchProviders = async () => {
    try {
      const response = await api.get('/ai-models/providers') as unknown as { success?: boolean; data?: Provider[] }
      if (response.success && Array.isArray(response.data)) {
        setProviders(response.data)
      } else {
        console.error('Invalid providers data:', response)
        // 设置默认提供商列表
        setDefaultProviders()
      }
    } catch (error) {
      console.error('Failed to fetch providers:', error)
      // 设置默认提供商列表
      setDefaultProviders()
    }
  }

  const setDefaultProviders = () => {
    setProviders([
      {
        id: 'openai',
        name: 'OpenAI',
        models: ['gpt-4o', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo'],
        capabilities: {
          textGeneration: true,
          imageGeneration: true,
          videoAnalysis: true,
          tts: true,
        },
        pricing: '付费',
        website: 'https://openai.com',
      },
      {
        id: 'claude',
        name: 'Claude (Anthropic)',
        models: ['claude-3-5-sonnet-20241022', 'claude-3-opus', 'claude-3-sonnet'],
        capabilities: {
          textGeneration: true,
          imageGeneration: false,
          videoAnalysis: true,
          tts: false,
        },
        pricing: '付费',
        website: 'https://anthropic.com',
      },
      {
        id: 'deepseek',
        name: 'DeepSeek',
        models: ['deepseek-chat', 'deepseek-coder'],
        capabilities: {
          textGeneration: true,
          imageGeneration: false,
          videoAnalysis: false,
          tts: false,
        },
        pricing: '超低价',
        website: 'https://deepseek.com',
      },
      {
        id: 'ollama',
        name: 'Ollama (本地)',
        models: ['llama3', 'qwen', 'mistral'],
        capabilities: {
          textGeneration: true,
          imageGeneration: false,
          videoAnalysis: false,
          tts: false,
        },
        pricing: '免费',
        website: 'https://ollama.ai',
      },
    ])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      console.log('🔍 [提交] formData:', formData)
      
      if (editingModel) {
        console.log('🔍 [提交] 更新模型:', editingModel._id)
        const response = await api.put(`/ai-models/${editingModel._id}`, formData)
        console.log('🔍 [提交] 更新响应:', response)
      } else {
        console.log('🔍 [提交] 创建新模型')
        const response = await api.post('/ai-models', formData)
        console.log('🔍 [提交] 创建响应:', response)
      }

      await fetchModels()
      handleCloseModal()
      alert('保存成功！')
    } catch (error: any) {
      console.error('🔍 [提交] 错误:', error)
      alert(error.message || '操作失败')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个AI模型吗？')) return

    try {
      await api.delete(`/ai-models/${id}`)
      fetchModels()
    } catch (error: any) {
      alert(error.response?.data?.error?.message || '删除失败')
    }
  }

  const handleTest = async (id: string) => {
    setTesting(id)
    try {
      const response = await api.post(`/ai-models/${id}/test`) as unknown as { success?: boolean; message?: string }
      if (response.success) {
        alert('连接测试成功！')
        fetchModels()
      } else {
        alert('连接测试失败：' + (response.message || '未知错误'))
      }
    } catch (error: any) {
      alert(error.message || '测试失败')
    } finally {
      setTesting(null)
    }
  }

  const handleEdit = (model: AIModel) => {
    setEditingModel(model)
    setFetchedModels([])
    setFetchModelsHint(null)
    setFormData({
      name: model.name,
      provider: model.provider,
      modelId: model.modelId,
      // 出于安全考虑不回填已保存的密钥；留空表示"保持不变"（后端空值不覆盖）
      apiKey: '',
      baseUrl: model.baseUrl || '',
      description: model.description || '',
      isDefault: model.isDefault,
      capabilities: model.capabilities || {
        textGeneration: true,
        imageGeneration: false,
        videoAnalysis: true,
        tts: false,
      },
    })
    setShowModal(true)
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setEditingModel(null)
    setTestResult(null)
    setFetchedModels([])
    setFetchModelsHint(null)
    setFormData({
      name: '',
      provider: '',
      modelId: '',
      apiKey: '',
      baseUrl: '',
      description: '',
      isDefault: false,
      capabilities: {
        textGeneration: true,
        imageGeneration: false,
        videoAnalysis: true,
        tts: false,
      },
    })
  }

  const handleTestConnection = async () => {
    // 验证必填字段
    if (!formData.provider || !formData.modelId) {
      setTestResult({ success: false, message: '请先填写提供商和模型ID' })
      return
    }

    setTestingConnection(true)
    setTestResult(null)

    try {
      // 创建临时模型配置进行测试
      const testConfig = {
        provider: formData.provider,
        modelId: formData.modelId,
        apiKey: formData.apiKey,
        baseUrl: formData.baseUrl,
      }

      const response = await api.post('/ai-models/test-connection', testConfig) as unknown as { success?: boolean; message?: string }

      if (response.success) {
        setTestResult({ success: true, message: response.message || '连接测试成功！模型可以正常使用' })
      } else {
        setTestResult({ success: false, message: response.message || '连接测试失败' })
      }
    } catch (error: any) {
      setTestResult({ 
        success: false, 
        message: error.message || '连接测试失败，请检查配置是否正确' 
      })
    } finally {
      setTestingConnection(false)
    }
  }

  const getProviderInfo = (providerId: string) => {
    return providers.find((p) => p.id === providerId)
  }

  // 从提供商 API 拉取可用模型列表（填了 Base URL / API Key 后可用）
  const handleFetchModels = async () => {
    if (!formData.provider) {
      setFetchModelsHint('请先选择提供商')
      return
    }

    setFetchingModels(true)
    setFetchModelsHint(null)

    try {
      const response = await api.post('/ai-models/list-models', {
        provider: formData.provider,
        apiKey: formData.apiKey,
        baseUrl: formData.baseUrl,
      }) as unknown as { success?: boolean; data?: { models: string[]; source: string; message?: string } }

      const models = response.data?.models || []
      if (models.length > 0) {
        setFetchedModels(models)
        setFetchModelsHint(`已拉取 ${models.length} 个模型`)
        // 未选择时自动选第一个
        if (!formData.modelId) {
          setFormData((prev) => ({ ...prev, modelId: models[0] }))
        }
      } else {
        setFetchedModels([])
        setFetchModelsHint(response.data?.message || '未拉取到模型，可手动输入模型 ID')
      }
    } catch (error: any) {
      setFetchedModels([])
      setFetchModelsHint(error.message || '拉取失败，可手动输入模型 ID')
    } finally {
      setFetchingModels(false)
    }
  }

  const getStatusBadge = (status: string) => {
    const styles = {
      active: 'bg-green-500/20 text-green-400 border-green-500/30',
      inactive: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
      error: 'bg-red-500/20 text-red-400 border-red-500/30',
    }

    const icons = {
      active: <Check className="w-3 h-3" />,
      inactive: <AlertCircle className="w-3 h-3" />,
      error: <X className="w-3 h-3" />,
    }

    const labels = {
      active: '已激活',
      inactive: '未激活',
      error: '错误',
    }

    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border ${styles[status as keyof typeof styles]}`}>
        {icons[status as keyof typeof icons]}
        {labels[status as keyof typeof labels]}
      </span>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-gray-400">加载中...</div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">AI模型管理</h1>
          <p className="text-gray-400">配置和管理您的AI服务</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/50 transition-all"
        >
          <Plus className="w-5 h-5" />
          添加模型
        </button>
      </div>

      {/* Models Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {models.map((model) => {
          const providerInfo = getProviderInfo(model.provider)

          return (
            <div
              key={model._id}
              className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-lg p-4 hover:border-purple-500/50 transition-all"
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-lg font-semibold text-white">{model.name}</h3>
                    {model.isDefault && (
                      <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded-full border border-purple-500/30">
                        默认
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-400">{providerInfo?.name || model.provider}</p>
                </div>
                {getStatusBadge(model.status)}
              </div>

              {/* Model Info */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">模型ID:</span>
                  <span className="text-white font-mono text-xs">{model.modelId}</span>
                </div>
                {model.baseUrl && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-400">Base URL:</span>
                    <span className="text-white font-mono text-xs truncate max-w-[150px]">
                      {model.baseUrl}
                    </span>
                  </div>
                )}
              </div>

              {/* Capabilities */}
              <div className="flex flex-wrap gap-1 mb-4">
                {model.capabilities.textGeneration && (
                  <span className="px-2 py-1 bg-blue-500/20 text-blue-400 text-xs rounded border border-blue-500/30">
                    文本生成
                  </span>
                )}
                {model.capabilities.videoAnalysis && (
                  <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded border border-green-500/30">
                    视频分析
                  </span>
                )}
                {model.capabilities.tts && (
                  <span className="px-2 py-1 bg-yellow-500/20 text-yellow-400 text-xs rounded border border-yellow-500/30">
                    语音合成
                  </span>
                )}
              </div>

              {/* Description */}
              {model.description && (
                <p className="text-sm text-gray-400 mb-4 line-clamp-2">{model.description}</p>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleTest(model._id)}
                  disabled={testing === model._id}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors disabled:opacity-50"
                >
                  <TestTube className="w-4 h-4" />
                  {testing === model._id ? '测试中...' : '测试连接'}
                </button>
                <button
                  onClick={() => handleEdit(model)}
                  className="p-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(model._id)}
                  className="p-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )
        })}

        {models.length === 0 && (
          <div className="col-span-full text-center py-12">
            <p className="text-gray-400 mb-4">还没有配置AI模型</p>
            <button
              onClick={() => setShowModal(true)}
              className="text-purple-400 hover:text-purple-300 transition-colors"
            >
              点击添加第一个模型
            </button>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h2 className="text-2xl font-bold text-white mb-6">
                {editingModel ? '编辑模型' : '添加模型'}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    模型名称 *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-purple-500"
                    placeholder="例如: GPT-4 Turbo"
                  />
                </div>

                {/* Provider */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    提供商 *
                  </label>
                  <select
                    required
                    value={formData.provider}
                    onChange={(e) => {
                      // 切换提供商时清空已拉取的模型列表（不同提供商模型不通用）
                      setFetchedModels([])
                      setFetchModelsHint(null)
                      setFormData({ ...formData, provider: e.target.value })
                    }}
                    className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="">选择提供商</option>
                    {providers.length === 0 && (
                      <option value="" disabled>
                        加载中...
                      </option>
                    )}
                    {providers.map((provider) => (
                      <option key={provider.id} value={provider.id}>
                        {provider.name} ({provider.pricing})
                      </option>
                    ))}
                  </select>
                  {providers.length === 0 && (
                    <p className="mt-1 text-xs text-yellow-400">
                      ⚠️ 提供商列表加载失败，请刷新页面重试
                    </p>
                  )}
                </div>

                {/* Model ID：支持从 API 拉取下拉选择 + 手动输入 */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-300">
                      模型ID *
                    </label>
                    <button
                      type="button"
                      onClick={handleFetchModels}
                      disabled={fetchingModels || !formData.provider}
                      className="text-xs px-2 py-1 rounded bg-purple-600/30 text-purple-300 hover:bg-purple-600/50 transition-colors disabled:opacity-40"
                    >
                      {fetchingModels ? '拉取中...' : '⟳ 拉取模型列表'}
                    </button>
                  </div>

                  {/* 拉取到模型时显示下拉框，选择后同步到手输框；选"自定义"可手输 */}
                  {(fetchedModels.length > 0 ||
                    (formData.provider && (getProviderInfo(formData.provider)?.models.length ?? 0) > 0)) && (
                    <select
                      value={
                        [...fetchedModels, ...(getProviderInfo(formData.provider)?.models || [])].includes(formData.modelId)
                          ? formData.modelId
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setFormData({ ...formData, modelId: e.target.value })
                        }
                      }}
                      className="w-full px-4 py-2 mb-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-purple-500"
                    >
                      {fetchedModels.length > 0 && (
                        <optgroup label="从 API 拉取">
                          {fetchedModels.map((m) => (
                            <option key={`f-${m}`} value={m}>{m}</option>
                          ))}
                        </optgroup>
                      )}
                      {getProviderInfo(formData.provider)?.models && (
                        <optgroup label="常用模型">
                          {getProviderInfo(formData.provider)!.models
                            .filter((m) => !fetchedModels.includes(m))
                            .map((m) => (
                              <option key={`p-${m}`} value={m}>{m}</option>
                            ))}
                        </optgroup>
                      )}
                      <option value="__custom__">✎ 自定义（手动输入）</option>
                    </select>
                  )}

                  {/* 手动输入框（始终可用，与下拉双向同步） */}
                  <input
                    type="text"
                    required
                    value={formData.modelId}
                    onChange={(e) => setFormData({ ...formData, modelId: e.target.value })}
                    className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-purple-500"
                    placeholder="例如: gpt-4-turbo"
                  />

                  {fetchModelsHint && (
                    <p className="mt-1 text-xs text-gray-400">{fetchModelsHint}</p>
                  )}
                  {!fetchModelsHint && formData.provider && getProviderInfo(formData.provider) && (
                    <p className="mt-1 text-xs text-gray-400">
                      填好 Base URL / API Key 后可点「拉取模型列表」，或直接手动输入
                    </p>
                  )}
                </div>

                {/* API Key */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    API Key
                  </label>
                  <input
                    type="password"
                    value={formData.apiKey}
                    onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                    className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-purple-500"
                    placeholder={editingModel ? '留空则保持原有 API Key 不变' : 'sk-...'}
                  />
                  {editingModel && (
                    <p className="mt-1 text-xs text-gray-400">
                      编辑时无需重填；仅在需要更换密钥时输入
                    </p>
                  )}
                </div>

                {/* Base URL */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Base URL (可选)
                  </label>
                  <input
                    type="text"
                    value={formData.baseUrl}
                    onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })}
                    className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-purple-500"
                    placeholder="https://api.openai.com/v1"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    描述 (可选)
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-purple-500"
                    rows={3}
                    placeholder="模型的用途和特点..."
                  />
                </div>

                {/* Capabilities */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-3">
                    模型能力 *
                  </label>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="textGeneration"
                        checked={formData.capabilities.textGeneration}
                        onChange={(e) => setFormData({ 
                          ...formData, 
                          capabilities: { ...formData.capabilities, textGeneration: e.target.checked }
                        })}
                        className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-blue-500 focus:ring-blue-500"
                      />
                      <label htmlFor="textGeneration" className="text-sm text-gray-300">
                        📝 文本生成
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="videoAnalysis"
                        checked={formData.capabilities.videoAnalysis}
                        onChange={(e) => setFormData({ 
                          ...formData, 
                          capabilities: { ...formData.capabilities, videoAnalysis: e.target.checked }
                        })}
                        className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-green-500 focus:ring-green-500"
                      />
                      <label htmlFor="videoAnalysis" className="text-sm text-gray-300">
                        🎥 视频分析 <span className="text-yellow-400">(创建任务必需)</span>
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="imageGeneration"
                        checked={formData.capabilities.imageGeneration}
                        onChange={(e) => setFormData({ 
                          ...formData, 
                          capabilities: { ...formData.capabilities, imageGeneration: e.target.checked }
                        })}
                        className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-purple-500 focus:ring-purple-500"
                      />
                      <label htmlFor="imageGeneration" className="text-sm text-gray-300">
                        🎨 图像生成
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="tts"
                        checked={formData.capabilities.tts}
                        onChange={(e) => setFormData({ 
                          ...formData, 
                          capabilities: { ...formData.capabilities, tts: e.target.checked }
                        })}
                        className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-yellow-500 focus:ring-yellow-500"
                      />
                      <label htmlFor="tts" className="text-sm text-gray-300">
                        🔊 语音合成 (TTS)
                      </label>
                    </div>
                  </div>
                </div>

                {/* Is Default */}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isDefault"
                    checked={formData.isDefault}
                    onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                    className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-purple-500 focus:ring-purple-500"
                  />
                  <label htmlFor="isDefault" className="text-sm text-gray-300">
                    设为该提供商的默认模型
                  </label>
                </div>

                {/* Test Connection Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testingConnection || !formData.provider || !formData.modelId}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <TestTube className="w-4 h-4" />
                    {testingConnection ? '测试中...' : '测试连接'}
                  </button>
                  
                  {/* Test Result */}
                  {testResult && (
                    <div
                      className={`mt-3 p-3 rounded-lg border flex items-start gap-2 ${
                        testResult.success
                          ? 'bg-green-500/10 border-green-500/30 text-green-400'
                          : 'bg-red-500/10 border-red-500/30 text-red-400'
                      }`}
                    >
                      {testResult.success ? (
                        <Check className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      )}
                      <span className="text-sm">{testResult.message}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 pt-4">
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:shadow-lg hover:shadow-purple-500/50 transition-all"
                  >
                    {editingModel ? '保存' : '添加'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="flex-1 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
                  >
                    取消
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
