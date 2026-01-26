import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { templateService, Template } from '@/services/template.service'

const CATEGORIES = [
  { value: 'all', label: '全部', icon: '📁' },
  { value: 'game', label: '游戏', icon: '🎮' },
  { value: 'movie', label: '影视', icon: '🎬' },
  { value: 'tutorial', label: '教程', icon: '📚' },
  { value: 'entertainment', label: '娱乐', icon: '🎉' },
  { value: 'music', label: '音乐', icon: '🎵' },
  { value: 'vlog', label: 'Vlog', icon: '📹' },
]

const SORT_OPTIONS = [
  { value: 'popular', label: '最热门' },
  { value: 'rating', label: '评分最高' },
  { value: 'newest', label: '最新' },
]

export default function TemplateMarket() {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'newest'>('popular')
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 })
  const [showCreateModal, setShowCreateModal] = useState(false)

  // 加载模板列表
  useEffect(() => {
    loadTemplates()
  }, [selectedCategory, sortBy, pagination.page])

  const loadTemplates = async () => {
    setLoading(true)
    try {
      const data = await templateService.getTemplates({
        page: pagination.page,
        limit: 12,
        category: selectedCategory,
        search: searchQuery || undefined,
        sort: sortBy,
      })
      setTemplates(data.templates)
      setPagination({
        page: data.pagination.page,
        total: data.pagination.total,
        pages: data.pagination.pages,
      })
    } catch (error) {
      console.error('Failed to load templates:', error)
    } finally {
      setLoading(false)
    }
  }

  // 搜索处理
  const handleSearch = () => {
    setPagination(prev => ({ ...prev, page: 1 }))
    loadTemplates()
  }

  // 使用模板
  const handleUseTemplate = async (template: Template) => {
    try {
      await templateService.useTemplate(template._id)
      // 跳转到创建任务页面，带上模板配置
      navigate(`/create?templateId=${template._id}`)
    } catch (error) {
      console.error('Failed to use template:', error)
      alert('应用模板失败')
    }
  }

  // 评价模板
  const handleRateTemplate = async (templateId: string, rating: number) => {
    try {
      const result = await templateService.rateTemplate(templateId, rating)
      // 更新本地状态
      setTemplates(prev =>
        prev.map(t =>
          t._id === templateId
            ? { ...t, stats: { ...t.stats, rating: result.rating, ratingCount: result.ratingCount } }
            : t
        )
      )
    } catch (error) {
      console.error('Failed to rate template:', error)
    }
  }

  // 获取缩略图显示
  const getThumbnailDisplay = (template: Template) => {
    if (template.thumbnail.startsWith('/') || template.thumbnail.startsWith('http')) {
      return <img src={template.thumbnail} alt={template.name} className="w-full h-full object-cover" />
    }
    // 使用 emoji 作为占位符
    const categoryEmojis: Record<string, string> = {
      game: '🎮',
      movie: '🎬',
      tutorial: '📚',
      entertainment: '🎉',
      music: '🎵',
      vlog: '📹',
      other: '📁',
    }
    return (
      <div className="w-full h-full flex items-center justify-center text-8xl">
        {categoryEmojis[template.category] || '📁'}
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text-primary mb-2">模板市场</h1>
        <p className="text-text-secondary">选择合适的模板，快速创建专业视频</p>
      </div>

      {/* 搜索和筛选 */}
      <div className="mb-6 space-y-4">
        {/* 搜索框 */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="搜索模板..."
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

        {/* 分类和排序 */}
        <div className="flex justify-between items-center">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {CATEGORIES.map((category) => (
              <button
                key={category.value}
                onClick={() => {
                  setSelectedCategory(category.value)
                  setPagination(prev => ({ ...prev, page: 1 }))
                }}
                className={`px-4 py-2 rounded-lg whitespace-nowrap transition-all ${
                  selectedCategory === category.value
                    ? 'bg-gradient-brand text-white'
                    : 'bg-bg-tertiary text-text-secondary hover:bg-bg-primary'
                }`}
              >
                <span className="mr-2">{category.icon}</span>
                {category.label}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-4 py-2 bg-bg-tertiary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 模板网格 */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden animate-pulse">
              <div className="aspect-video bg-bg-primary" />
              <div className="p-6 space-y-3">
                <div className="h-6 bg-bg-primary rounded w-3/4" />
                <div className="h-4 bg-bg-primary rounded w-full" />
                <div className="h-4 bg-bg-primary rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : templates.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-6xl mb-4">🔍</div>
          <div className="text-text-primary font-semibold mb-2">未找到相关模板</div>
          <div className="text-text-secondary">尝试其他搜索关键词或分类</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {templates.map((template) => (
            <div
              key={template._id}
              className="bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden hover:border-brand-primary transition-all group"
            >
              {/* 缩略图 */}
              <div className="aspect-video bg-gradient-brand relative">
                {getThumbnailDisplay(template)}
                {template.isPremium && (
                  <span className="absolute top-2 right-2 px-2 py-1 bg-accent-warning text-white text-xs rounded font-semibold">
                    PRO
                  </span>
                )}
                {template.isSystem && (
                  <span className="absolute top-2 left-2 px-2 py-1 bg-brand-primary text-white text-xs rounded font-semibold">
                    官方
                  </span>
                )}
              </div>

              {/* 内容 */}
              <div className="p-6">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-lg font-semibold text-text-primary group-hover:text-brand-primary transition-colors">
                    {template.name}
                  </h3>
                </div>

                <p className="text-text-secondary text-sm mb-4 line-clamp-2">
                  {template.description}
                </p>

                {/* 标签 */}
                <div className="flex flex-wrap gap-2 mb-4">
                  {template.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-1 bg-bg-primary text-text-secondary text-xs rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {/* 统计 */}
                <div className="flex items-center justify-between text-sm text-text-secondary mb-4">
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center">
                      <span className="text-accent-warning mr-1">⭐</span>
                      {template.stats.rating.toFixed(1)}
                      <span className="text-xs ml-1">({template.stats.ratingCount})</span>
                    </div>
                    <div className="flex items-center">
                      <span className="mr-1">📥</span>
                      {template.stats.usageCount}
                    </div>
                  </div>
                  {template.creatorName && (
                    <div className="text-xs">
                      by {template.creatorName}
                    </div>
                  )}
                </div>

                {/* 操作按钮 */}
                <div className="flex gap-2">
                  <button
                    onClick={() => handleUseTemplate(template)}
                    className="flex-1 px-4 py-2 bg-gradient-brand text-white rounded-lg text-center hover:opacity-90 transition-opacity"
                  >
                    使用模板
                  </button>
                  <button
                    onClick={() => {
                      const rating = prompt('请输入评分 (1-5):')
                      if (rating) {
                        const num = parseInt(rating)
                        if (num >= 1 && num <= 5) {
                          handleRateTemplate(template._id, num)
                        }
                      }
                    }}
                    className="px-4 py-2 border border-border-primary rounded-lg hover:border-brand-primary transition-colors"
                    title="评价模板"
                  >
                    ⭐
                  </button>
                </div>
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
              自定义模板
            </h3>
            <p className="text-text-secondary mb-4">
              没有找到合适的模板？您可以创建自己的模板，保存常用配置以便复用。
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
              >
                创建模板
              </button>
              <Link
                to="/create"
                className="px-6 py-2 border border-border-primary rounded-lg hover:border-brand-primary transition-colors text-text-primary"
              >
                直接创建任务
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 创建模板弹窗 */}
      {showCreateModal && (
        <CreateTemplateModal
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false)
            loadTemplates()
          }}
        />
      )}
    </div>
  )
}

// 创建模板弹窗组件
function CreateTemplateModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => void
}) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'game',
    tags: '',
    isPublic: true,
  })
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.description) {
      alert('请填写模板名称和描述')
      return
    }

    setSubmitting(true)
    try {
      await templateService.createTemplate({
        name: formData.name,
        description: formData.description,
        category: formData.category,
        tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean),
        isPublic: formData.isPublic,
      })
      alert('模板创建成功！')
      onCreated()
    } catch (error: any) {
      alert(error.message || '创建失败')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 w-full max-w-md">
        <h2 className="text-xl font-semibold text-text-primary mb-4">创建模板</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-text-primary text-sm mb-1">模板名称 *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2 bg-bg-tertiary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
              placeholder="输入模板名称"
            />
          </div>

          <div>
            <label className="block text-text-primary text-sm mb-1">描述 *</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-4 py-2 bg-bg-tertiary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
              rows={3}
              placeholder="描述模板的用途和特点"
            />
          </div>

          <div>
            <label className="block text-text-primary text-sm mb-1">分类</label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-4 py-2 bg-bg-tertiary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
            >
              <option value="game">游戏</option>
              <option value="movie">影视</option>
              <option value="tutorial">教程</option>
              <option value="entertainment">娱乐</option>
              <option value="music">音乐</option>
              <option value="vlog">Vlog</option>
              <option value="other">其他</option>
            </select>
          </div>

          <div>
            <label className="block text-text-primary text-sm mb-1">标签（逗号分隔）</label>
            <input
              type="text"
              value={formData.tags}
              onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
              className="w-full px-4 py-2 bg-bg-tertiary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
              placeholder="游戏, 精彩, 集锦"
            />
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="isPublic"
              checked={formData.isPublic}
              onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
              className="mr-2"
            />
            <label htmlFor="isPublic" className="text-text-secondary text-sm">
              公开模板（其他用户可以使用）
            </label>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-border-primary rounded-lg text-text-primary hover:bg-bg-tertiary transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {submitting ? '创建中...' : '创建'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
