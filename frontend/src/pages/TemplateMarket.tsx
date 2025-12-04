import { useState } from 'react'
import { Link } from 'react-router-dom'

interface Template {
  id: string
  name: string
  description: string
  category: string
  thumbnail: string
  rating: number
  downloads: number
  price: number
  isPremium: boolean
  tags: string[]
}

const MOCK_TEMPLATES: Template[] = [
  {
    id: '1',
    name: '游戏精彩集锦',
    description: '自动提取游戏中的精彩时刻，适合FPS、MOBA等竞技游戏',
    category: 'game',
    thumbnail: '🎮',
    rating: 4.8,
    downloads: 1234,
    price: 0,
    isPremium: false,
    tags: ['游戏', '竞技', '集锦'],
  },
  {
    id: '2',
    name: '美食Vlog模板',
    description: '美食视频专用模板，自动添加字幕和背景音乐',
    category: 'vlog',
    thumbnail: '🍔',
    rating: 4.6,
    downloads: 856,
    price: 9.9,
    isPremium: true,
    tags: ['美食', 'Vlog', '生活'],
  },
  {
    id: '3',
    name: '旅行剪辑',
    description: '旅行视频智能剪辑，自动配乐和转场效果',
    category: 'travel',
    thumbnail: '✈️',
    rating: 4.9,
    downloads: 2341,
    price: 0,
    isPremium: false,
    tags: ['旅行', '风景', 'Vlog'],
  },
  {
    id: '4',
    name: '教程讲解',
    description: '教程视频模板，自动添加章节标记和重点提示',
    category: 'education',
    thumbnail: '📚',
    rating: 4.7,
    downloads: 567,
    price: 19.9,
    isPremium: true,
    tags: ['教程', '教育', '知识'],
  },
  {
    id: '5',
    name: '产品展示',
    description: '产品视频模板，专业的展示效果和转场',
    category: 'business',
    thumbnail: '📦',
    rating: 4.5,
    downloads: 432,
    price: 29.9,
    isPremium: true,
    tags: ['产品', '商业', '展示'],
  },
  {
    id: '6',
    name: '音乐MV',
    description: '音乐视频模板，节奏感强的剪辑和特效',
    category: 'music',
    thumbnail: '🎵',
    rating: 4.8,
    downloads: 1890,
    price: 0,
    isPremium: false,
    tags: ['音乐', 'MV', '艺术'],
  },
]

const CATEGORIES = [
  { value: 'all', label: '全部', icon: '📁' },
  { value: 'game', label: '游戏', icon: '🎮' },
  { value: 'vlog', label: 'Vlog', icon: '📹' },
  { value: 'travel', label: '旅行', icon: '✈️' },
  { value: 'education', label: '教育', icon: '📚' },
  { value: 'business', label: '商业', icon: '💼' },
  { value: 'music', label: '音乐', icon: '🎵' },
]

export default function TemplateMarket() {
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const filteredTemplates = MOCK_TEMPLATES.filter((template) => {
    const matchesCategory = selectedCategory === 'all' || template.category === selectedCategory
    const matchesSearch = template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         template.description.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesCategory && matchesSearch
  })

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text-primary mb-2">模板市场</h1>
        <p className="text-text-secondary">选择合适的模板，快速创建专业视频</p>
      </div>

      {/* 搜索和筛选 */}
      <div className="mb-6 space-y-4">
        {/* 搜索框 */}
        <div className="relative">
          <input
            type="text"
            placeholder="搜索模板..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-3 pl-12 bg-bg-tertiary border border-border-primary rounded-xl text-text-primary placeholder-text-secondary focus:outline-none focus:border-brand-primary"
          />
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl">🔍</span>
        </div>

        {/* 分类筛选 */}
        <div className="flex gap-2 overflow-x-auto pb-2">
          {CATEGORIES.map((category) => (
            <button
              key={category.value}
              onClick={() => setSelectedCategory(category.value)}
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
      </div>

      {/* 模板网格 */}
      {filteredTemplates.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-6xl mb-4">🔍</div>
          <div className="text-text-primary font-semibold mb-2">未找到相关模板</div>
          <div className="text-text-secondary">尝试其他搜索关键词或分类</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map((template) => (
            <div
              key={template.id}
              className="bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden hover:border-brand-primary transition-all group"
            >
              {/* 缩略图 */}
              <div className="aspect-video bg-gradient-brand flex items-center justify-center text-8xl">
                {template.thumbnail}
              </div>

              {/* 内容 */}
              <div className="p-6">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-lg font-semibold text-text-primary group-hover:text-brand-primary transition-colors">
                    {template.name}
                  </h3>
                  {template.isPremium && (
                    <span className="px-2 py-1 bg-accent-warning/20 text-accent-warning text-xs rounded">
                      PRO
                    </span>
                  )}
                </div>

                <p className="text-text-secondary text-sm mb-4 line-clamp-2">
                  {template.description}
                </p>

                {/* 标签 */}
                <div className="flex flex-wrap gap-2 mb-4">
                  {template.tags.map((tag) => (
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
                      {template.rating}
                    </div>
                    <div className="flex items-center">
                      <span className="mr-1">📥</span>
                      {template.downloads}
                    </div>
                  </div>
                  <div className="font-semibold text-text-primary">
                    {template.price === 0 ? '免费' : `¥${template.price}`}
                  </div>
                </div>

                {/* 操作按钮 */}
                <div className="flex gap-2">
                  <Link
                    to={`/create?template=${template.id}`}
                    className="flex-1 px-4 py-2 bg-gradient-brand text-white rounded-lg text-center hover:opacity-90 transition-opacity"
                  >
                    使用模板
                  </Link>
                  <button className="px-4 py-2 border border-border-primary rounded-lg hover:border-brand-primary transition-colors">
                    预览
                  </button>
                </div>
              </div>
            </div>
          ))}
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
              没有找到合适的模板？您可以创建自己的模板，或者联系我们定制专属模板。
            </p>
            <div className="flex gap-3">
              <button className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity">
                创建模板
              </button>
              <button className="px-6 py-2 border border-border-primary rounded-lg hover:border-brand-primary transition-colors text-text-primary">
                联系客服
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
