import mongoose from 'mongoose'
import dotenv from 'dotenv'

dotenv.config()

// 模板 Schema（与 Template.model.ts 保持一致）
const templateSchema = new mongoose.Schema({
  name: String,
  description: String,
  category: String,
  thumbnail: String,
  previewVideo: String,
  config: {
    outputRatios: [String],
    maxDuration: Number,
    transitionStyle: String,
    musicEnabled: Boolean,
    subtitleEnabled: Boolean,
    watermarkEnabled: Boolean,
    effects: {
      filter: String,
      speed: Number,
      colorGrading: String,
    },
    aiConfig: {
      highlightCount: Number,
      temperature: Number,
      contentFocus: [String],
    },
  },
  stats: {
    usageCount: Number,
    rating: Number,
    ratingCount: Number,
  },
  creatorId: mongoose.Schema.Types.ObjectId,
  creatorName: String,
  isSystem: Boolean,
  isPublic: Boolean,
  isPremium: Boolean,
  tags: [String],
}, { timestamps: true })

const Template = mongoose.model('Template', templateSchema)

/**
 * 系统预设模板数据
 * 每个分类至少包含 2-3 个模板，涵盖不同风格和用途
 */
const systemTemplates = [
  // ==================== 游戏类模板 ====================
  {
    name: '游戏精彩集锦',
    description: '适用于各类游戏的精彩操作、击杀集锦，自动识别高光时刻，配合动感音效',
    category: 'game',
    thumbnail: '/templates/thumbnails/game-highlights.jpg',
    config: {
      outputRatios: ['9:16', '16:9'],
      maxDuration: 60,
      transitionStyle: 'zoom',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'vivid',
        speed: 1.0,
        colorGrading: 'gaming',
      },
      aiConfig: {
        highlightCount: 8,
        temperature: 0.7,
        contentFocus: ['击杀', '多杀', '胜利', '精彩操作'],
      },
    },
    stats: { usageCount: 0, rating: 4.8, ratingCount: 120 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['游戏', '集锦', '高光', 'FPS', 'MOBA'],
  },
  {
    name: '游戏搞笑时刻',
    description: '捕捉游戏中的搞笑失误、奇葩操作、有趣对话，适合轻松娱乐风格',
    category: 'game',
    thumbnail: '/templates/thumbnails/game-funny.jpg',
    config: {
      outputRatios: ['9:16', '1:1'],
      maxDuration: 45,
      transitionStyle: 'bounce',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'warm',
        speed: 1.0,
        colorGrading: 'vibrant',
      },
      aiConfig: {
        highlightCount: 6,
        temperature: 0.8,
        contentFocus: ['搞笑', '失误', '尴尬', '意外'],
      },
    },
    stats: { usageCount: 0, rating: 4.6, ratingCount: 85 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['游戏', '搞笑', '娱乐', '轻松'],
  },
  {
    name: '电竞赛事回顾',
    description: '专业电竞赛事风格，适合比赛精彩回顾、选手操作解析，画面专业大气',
    category: 'game',
    thumbnail: '/templates/thumbnails/esports.jpg',
    config: {
      outputRatios: ['16:9'],
      maxDuration: 90,
      transitionStyle: 'slide',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: true,
      effects: {
        filter: 'cinematic',
        speed: 1.0,
        colorGrading: 'professional',
      },
      aiConfig: {
        highlightCount: 10,
        temperature: 0.6,
        contentFocus: ['团战', '关键操作', '逆转', '胜负'],
      },
    },
    stats: { usageCount: 0, rating: 4.9, ratingCount: 200 },
    isSystem: true,
    isPublic: true,
    isPremium: true,
    tags: ['电竞', '赛事', '专业', '解说'],
  },

  // ==================== 影视类模板 ====================
  {
    name: '电影混剪',
    description: '电影级别的画面质感，适合影视作品的精彩片段混剪，支持多种比例输出',
    category: 'movie',
    thumbnail: '/templates/thumbnails/movie-mashup.jpg',
    config: {
      outputRatios: ['16:9', '2.35:1'],
      maxDuration: 120,
      transitionStyle: 'crossfade',
      musicEnabled: true,
      subtitleEnabled: false,
      watermarkEnabled: false,
      effects: {
        filter: 'cinematic',
        speed: 1.0,
        colorGrading: 'film',
      },
      aiConfig: {
        highlightCount: 12,
        temperature: 0.5,
        contentFocus: ['情感', '动作', '高潮', '转折'],
      },
    },
    stats: { usageCount: 0, rating: 4.7, ratingCount: 150 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['电影', '混剪', '影视', '大片'],
  },
  {
    name: '剧情解说',
    description: '适合影视剧情解说、电影速看，自动提取关键情节，配合解说字幕',
    category: 'movie',
    thumbnail: '/templates/thumbnails/movie-review.jpg',
    config: {
      outputRatios: ['9:16', '16:9'],
      maxDuration: 180,
      transitionStyle: 'fade',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'natural',
        speed: 1.2,
        colorGrading: 'neutral',
      },
      aiConfig: {
        highlightCount: 15,
        temperature: 0.6,
        contentFocus: ['剧情', '对话', '情节', '转折点'],
      },
    },
    stats: { usageCount: 0, rating: 4.5, ratingCount: 95 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['解说', '剧情', '速看', '影评'],
  },
  {
    name: '预告片风格',
    description: '模仿电影预告片的剪辑风格，紧凑节奏、悬念感十足，适合宣传推广',
    category: 'movie',
    thumbnail: '/templates/thumbnails/trailer.jpg',
    config: {
      outputRatios: ['16:9', '9:16'],
      maxDuration: 60,
      transitionStyle: 'flash',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'dramatic',
        speed: 1.0,
        colorGrading: 'contrast',
      },
      aiConfig: {
        highlightCount: 8,
        temperature: 0.7,
        contentFocus: ['悬念', '高潮', '动作', '情感'],
      },
    },
    stats: { usageCount: 0, rating: 4.8, ratingCount: 180 },
    isSystem: true,
    isPublic: true,
    isPremium: true,
    tags: ['预告片', '宣传', '电影', '悬念'],
  },

  // ==================== 教程类模板 ====================
  {
    name: '软件教程',
    description: '适合软件操作教程、功能演示，清晰的步骤划分和重点标注',
    category: 'tutorial',
    thumbnail: '/templates/thumbnails/software-tutorial.jpg',
    config: {
      outputRatios: ['16:9'],
      maxDuration: 300,
      transitionStyle: 'fade',
      musicEnabled: false,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'clear',
        speed: 1.0,
        colorGrading: 'neutral',
      },
      aiConfig: {
        highlightCount: 20,
        temperature: 0.4,
        contentFocus: ['操作', '步骤', '功能', '设置'],
      },
    },
    stats: { usageCount: 0, rating: 4.6, ratingCount: 110 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['教程', '软件', '操作', '学习'],
  },
  {
    name: '知识科普',
    description: '适合知识分享、科普内容，重点突出、易于理解，支持动态字幕',
    category: 'tutorial',
    thumbnail: '/templates/thumbnails/knowledge.jpg',
    config: {
      outputRatios: ['9:16', '16:9'],
      maxDuration: 180,
      transitionStyle: 'slide',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'natural',
        speed: 1.0,
        colorGrading: 'bright',
      },
      aiConfig: {
        highlightCount: 10,
        temperature: 0.5,
        contentFocus: ['知识点', '重点', '总结', '案例'],
      },
    },
    stats: { usageCount: 0, rating: 4.7, ratingCount: 130 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['科普', '知识', '学习', '教育'],
  },

  // ==================== 娱乐类模板 ====================
  {
    name: '综艺名场面',
    description: '捕捉综艺节目中的爆笑名场面、经典桥段，适合社交媒体传播',
    category: 'entertainment',
    thumbnail: '/templates/thumbnails/variety-show.jpg',
    config: {
      outputRatios: ['9:16', '1:1'],
      maxDuration: 60,
      transitionStyle: 'pop',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'vivid',
        speed: 1.0,
        colorGrading: 'vibrant',
      },
      aiConfig: {
        highlightCount: 6,
        temperature: 0.8,
        contentFocus: ['搞笑', '名场面', '互动', '反应'],
      },
    },
    stats: { usageCount: 0, rating: 4.6, ratingCount: 140 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['综艺', '搞笑', '名场面', '娱乐'],
  },
  {
    name: '热梗合集',
    description: '网络热梗、流行语集锦，快节奏剪辑，适合短视频平台传播',
    category: 'entertainment',
    thumbnail: '/templates/thumbnails/meme.jpg',
    config: {
      outputRatios: ['9:16'],
      maxDuration: 30,
      transitionStyle: 'shake',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'retro',
        speed: 1.1,
        colorGrading: 'saturated',
      },
      aiConfig: {
        highlightCount: 5,
        temperature: 0.9,
        contentFocus: ['热梗', '表情', '反应', '金句'],
      },
    },
    stats: { usageCount: 0, rating: 4.5, ratingCount: 200 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['热梗', '搞笑', '短视频', '流行'],
  },

  // ==================== 音乐类模板 ====================
  {
    name: '音乐MV混剪',
    description: '专业MV风格，画面与音乐完美同步，适合音乐相关内容创作',
    category: 'music',
    thumbnail: '/templates/thumbnails/music-mv.jpg',
    config: {
      outputRatios: ['16:9', '9:16'],
      maxDuration: 240,
      transitionStyle: 'beat',
      musicEnabled: true,
      subtitleEnabled: false,
      watermarkEnabled: false,
      effects: {
        filter: 'artistic',
        speed: 1.0,
        colorGrading: 'stylized',
      },
      aiConfig: {
        highlightCount: 15,
        temperature: 0.6,
        contentFocus: ['节奏', '情感', '画面美感', '氛围'],
      },
    },
    stats: { usageCount: 0, rating: 4.8, ratingCount: 160 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['音乐', 'MV', '混剪', '节奏'],
  },
  {
    name: '演唱会记录',
    description: '适合演唱会、音乐节现场记录，保留现场氛围感，多角度剪辑',
    category: 'music',
    thumbnail: '/templates/thumbnails/concert.jpg',
    config: {
      outputRatios: ['16:9', '9:16'],
      maxDuration: 180,
      transitionStyle: 'crossfade',
      musicEnabled: false,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'warm',
        speed: 1.0,
        colorGrading: 'concert',
      },
      aiConfig: {
        highlightCount: 12,
        temperature: 0.5,
        contentFocus: ['表演', '互动', '高潮', '现场'],
      },
    },
    stats: { usageCount: 0, rating: 4.7, ratingCount: 90 },
    isSystem: true,
    isPublic: true,
    isPremium: true,
    tags: ['演唱会', '现场', '音乐', '记录'],
  },

  // ==================== Vlog类模板 ====================
  {
    name: '日常Vlog',
    description: '记录日常生活的点滴，温馨治愈的剪辑风格，适合个人生活分享',
    category: 'vlog',
    thumbnail: '/templates/thumbnails/daily-vlog.jpg',
    config: {
      outputRatios: ['9:16', '16:9'],
      maxDuration: 180,
      transitionStyle: 'soft',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'soft',
        speed: 1.0,
        colorGrading: 'warm',
      },
      aiConfig: {
        highlightCount: 10,
        temperature: 0.6,
        contentFocus: ['日常', '生活', '美食', '风景'],
      },
    },
    stats: { usageCount: 0, rating: 4.6, ratingCount: 170 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['Vlog', '日常', '生活', '记录'],
  },
  {
    name: '旅行Vlog',
    description: '旅行记录专用，突出风景美感和旅途体验，电影级画面质感',
    category: 'vlog',
    thumbnail: '/templates/thumbnails/travel-vlog.jpg',
    config: {
      outputRatios: ['16:9', '9:16', '2.35:1'],
      maxDuration: 240,
      transitionStyle: 'cinematic',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'cinematic',
        speed: 1.0,
        colorGrading: 'travel',
      },
      aiConfig: {
        highlightCount: 15,
        temperature: 0.5,
        contentFocus: ['风景', '体验', '美食', '文化'],
      },
    },
    stats: { usageCount: 0, rating: 4.9, ratingCount: 250 },
    isSystem: true,
    isPublic: true,
    isPremium: true,
    tags: ['旅行', 'Vlog', '风景', '记录'],
  },
  {
    name: '美食探店',
    description: '美食类内容专用，突出食物质感和用餐体验，让观众垂涎欲滴',
    category: 'vlog',
    thumbnail: '/templates/thumbnails/food-vlog.jpg',
    config: {
      outputRatios: ['9:16', '1:1'],
      maxDuration: 90,
      transitionStyle: 'zoom',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'food',
        speed: 1.0,
        colorGrading: 'appetizing',
      },
      aiConfig: {
        highlightCount: 8,
        temperature: 0.7,
        contentFocus: ['美食', '特写', '制作', '品尝'],
      },
    },
    stats: { usageCount: 0, rating: 4.7, ratingCount: 180 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['美食', '探店', 'Vlog', '吃播'],
  },

  // ==================== 其他类模板 ====================
  {
    name: '通用快剪',
    description: '万能通用模板，适合各类视频内容的快速剪辑，平衡效果与效率',
    category: 'other',
    thumbnail: '/templates/thumbnails/general.jpg',
    config: {
      outputRatios: ['9:16', '16:9', '1:1'],
      maxDuration: 60,
      transitionStyle: 'fade',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: false,
      effects: {
        filter: 'auto',
        speed: 1.0,
        colorGrading: 'auto',
      },
      aiConfig: {
        highlightCount: 5,
        temperature: 0.7,
        contentFocus: ['精彩', '重点', '高光'],
      },
    },
    stats: { usageCount: 0, rating: 4.5, ratingCount: 300 },
    isSystem: true,
    isPublic: true,
    isPremium: false,
    tags: ['通用', '快剪', '万能', '便捷'],
  },
  {
    name: '商业宣传',
    description: '专业商业宣传风格，适合产品介绍、品牌推广、企业宣传片',
    category: 'other',
    thumbnail: '/templates/thumbnails/commercial.jpg',
    config: {
      outputRatios: ['16:9', '9:16', '1:1'],
      maxDuration: 90,
      transitionStyle: 'professional',
      musicEnabled: true,
      subtitleEnabled: true,
      watermarkEnabled: true,
      effects: {
        filter: 'professional',
        speed: 1.0,
        colorGrading: 'corporate',
      },
      aiConfig: {
        highlightCount: 8,
        temperature: 0.4,
        contentFocus: ['产品', '特点', '优势', '品牌'],
      },
    },
    stats: { usageCount: 0, rating: 4.8, ratingCount: 120 },
    isSystem: true,
    isPublic: true,
    isPremium: true,
    tags: ['商业', '宣传', '产品', '品牌'],
  },
]

/**
 * 种子脚本主函数
 */
async function seedTemplates() {
  try {
    // 连接数据库
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/videoremix'
    await mongoose.connect(mongoUri)
    console.log('✅ Connected to MongoDB')

    // 统计
    let created = 0
    let skipped = 0
    let updated = 0

    // 插入模板
    for (const templateData of systemTemplates) {
      const existingTemplate = await Template.findOne({
        name: templateData.name,
        isSystem: true
      })

      if (existingTemplate) {
        // 可选：更新已存在的系统模板
        const updateOption = process.argv.includes('--update')
        if (updateOption) {
          await Template.updateOne(
            { _id: existingTemplate._id },
            { $set: templateData }
          )
          console.log(`🔄 Updated template: ${templateData.name}`)
          updated++
        } else {
          console.log(`⚠️  Template "${templateData.name}" already exists, skipping...`)
          skipped++
        }
        continue
      }

      await Template.create(templateData)
      console.log(`✅ Created template: ${templateData.name} (${templateData.category})`)
      created++
    }

    console.log('\n' + '='.repeat(50))
    console.log('🎉 Template seeding completed!')
    console.log(`   ✅ Created: ${created}`)
    console.log(`   ⚠️  Skipped: ${skipped}`)
    console.log(`   🔄 Updated: ${updated}`)
    console.log('='.repeat(50))

    // 显示分类统计
    console.log('\n📊 Templates by category:')
    const categoryStats = await Template.aggregate([
      { $match: { isSystem: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ])
    for (const stat of categoryStats) {
      console.log(`   ${stat._id}: ${stat.count}`)
    }

    await mongoose.disconnect()
    process.exit(0)
  } catch (error) {
    console.error('❌ Error seeding templates:', error)
    process.exit(1)
  }
}

// 显示帮助信息
if (process.argv.includes('--help')) {
  console.log(`
Usage: tsx src/scripts/seed-templates.ts [options]

Options:
  --update    Update existing system templates instead of skipping
  --help      Show this help message

Examples:
  tsx src/scripts/seed-templates.ts           # Create new templates only
  tsx src/scripts/seed-templates.ts --update  # Create and update templates
`)
  process.exit(0)
}

seedTemplates()
