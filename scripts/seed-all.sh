#!/bin/bash

# Video Remix AI 数据库种子数据初始化脚本

set -e

# 颜色定义
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# 获取项目根目录
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${CYAN}🌱 Video Remix AI 数据库种子初始化${NC}"
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# 检查 MongoDB 连接
check_mongodb() {
    echo -e "${BLUE}🔗 检查 MongoDB 连接...${NC}"

    # 检查 MongoDB 是否运行
    if ! pgrep -x mongod > /dev/null 2>&1; then
        if ! docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^mongodb$'; then
            echo -e "   ${RED}❌ MongoDB 未运行${NC}"
            echo -e "   ${YELLOW}请先启动 MongoDB:${NC}"
            echo "      brew services start mongodb-community"
            echo "      或: ./scripts/start-dev.sh"
            exit 1
        fi
    fi

    echo -e "   ${GREEN}✅ MongoDB 正在运行${NC}"
}

# 初始化用户
seed_users() {
    echo ""
    echo -e "${BLUE}👤 初始化默认用户...${NC}"

    cd "$PROJECT_ROOT/backend"

    if npx tsx src/scripts/seed-users.ts 2>/dev/null; then
        echo -e "   ${GREEN}✅ 用户初始化完成${NC}"
    else
        # 尝试使用 npm run seed
        if npm run seed 2>/dev/null; then
            echo -e "   ${GREEN}✅ 用户初始化完成${NC}"
        else
            echo -e "   ${YELLOW}⚠️  用户可能已存在，跳过${NC}"
        fi
    fi
}

# 初始化订阅计划
seed_subscription_plans() {
    echo ""
    echo -e "${BLUE}💳 初始化订阅计划...${NC}"

    cd "$PROJECT_ROOT/backend"

    # 创建临时脚本
    cat > /tmp/seed-plans.ts << 'EOF'
import mongoose from 'mongoose'
import dotenv from 'dotenv'

dotenv.config()

const planSchema = new mongoose.Schema({
  name: String,
  code: { type: String, unique: true },
  description: String,
  price: {
    monthly: Number,
    yearly: Number,
    currency: String,
  },
  limits: {
    monthlyTasks: Number,
    maxVideoDuration: Number,
    maxStorageGb: Number,
    maxVideoSize: Number,
    outputFormats: [String],
    aiModels: [String],
    watermarkFree: Boolean,
    priorityProcessing: Boolean,
    customTemplates: Boolean,
    apiAccess: Boolean,
  },
  features: [String],
  isActive: { type: Boolean, default: true },
  sortOrder: Number,
}, { timestamps: true })

const SubscriptionPlan = mongoose.model('SubscriptionPlan', planSchema)

async function seedPlans() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/videoremix'
  await mongoose.connect(mongoUri)
  console.log('Connected to MongoDB')

  const plans = [
    {
      name: '免费版',
      code: 'free',
      description: '适合个人用户体验',
      price: { monthly: 0, yearly: 0, currency: 'CNY' },
      limits: {
        monthlyTasks: 10,
        maxVideoDuration: 5,
        maxStorageGb: 1,
        maxVideoSize: 200,
        outputFormats: ['9:16'],
        aiModels: ['ollama'],
        watermarkFree: false,
        priorityProcessing: false,
        customTemplates: false,
        apiAccess: false,
      },
      features: ['基础视频剪辑', '标准AI分析', '社区支持'],
      sortOrder: 0,
    },
    {
      name: '基础版',
      code: 'basic',
      description: '适合内容创作者',
      price: { monthly: 29, yearly: 290, currency: 'CNY' },
      limits: {
        monthlyTasks: 50,
        maxVideoDuration: 15,
        maxStorageGb: 10,
        maxVideoSize: 500,
        outputFormats: ['9:16', '16:9', '1:1'],
        aiModels: ['ollama', 'openai'],
        watermarkFree: true,
        priorityProcessing: false,
        customTemplates: true,
        apiAccess: false,
      },
      features: ['无水印导出', '多种输出比例', '自定义模板', '邮件支持'],
      sortOrder: 1,
    },
    {
      name: '专业版',
      code: 'pro',
      description: '适合专业创作者和小团队',
      price: { monthly: 99, yearly: 990, currency: 'CNY' },
      limits: {
        monthlyTasks: 200,
        maxVideoDuration: 60,
        maxStorageGb: 50,
        maxVideoSize: 2000,
        outputFormats: ['9:16', '16:9', '1:1', '4:5'],
        aiModels: ['ollama', 'openai', 'claude', 'qwen'],
        watermarkFree: true,
        priorityProcessing: true,
        customTemplates: true,
        apiAccess: true,
      },
      features: ['优先处理', '全部AI模型', 'API访问', '高级模板', '优先支持'],
      sortOrder: 2,
    },
    {
      name: '企业版',
      code: 'enterprise',
      description: '适合企业和大型团队',
      price: { monthly: 499, yearly: 4990, currency: 'CNY' },
      limits: {
        monthlyTasks: -1,
        maxVideoDuration: 180,
        maxStorageGb: 500,
        maxVideoSize: 10000,
        outputFormats: ['9:16', '16:9', '1:1', '4:5', '21:9'],
        aiModels: ['ollama', 'openai', 'claude', 'qwen', 'deepseek', 'gemini'],
        watermarkFree: true,
        priorityProcessing: true,
        customTemplates: true,
        apiAccess: true,
      },
      features: ['无限任务', '全部功能', '专属客服', '定制开发', 'SLA保障'],
      sortOrder: 3,
    },
  ]

  for (const plan of plans) {
    const existing = await SubscriptionPlan.findOne({ code: plan.code })
    if (!existing) {
      await SubscriptionPlan.create(plan)
      console.log(`✅ Created plan: ${plan.name}`)
    } else {
      console.log(`⚠️  Plan ${plan.name} already exists`)
    }
  }

  await mongoose.disconnect()
  console.log('Done!')
}

seedPlans().catch(console.error)
EOF

    if npx tsx /tmp/seed-plans.ts 2>/dev/null; then
        echo -e "   ${GREEN}✅ 订阅计划初始化完成${NC}"
    else
        echo -e "   ${YELLOW}⚠️  订阅计划初始化跳过${NC}"
    fi

    rm -f /tmp/seed-plans.ts
}

# 初始化 AI 模型配置
seed_ai_models() {
    echo ""
    echo -e "${BLUE}🤖 初始化 AI 模型配置...${NC}"

    cd "$PROJECT_ROOT/backend"

    # 创建临时脚本
    cat > /tmp/seed-ai-models.ts << 'EOF'
import mongoose from 'mongoose'
import dotenv from 'dotenv'

dotenv.config()

const aiModelSchema = new mongoose.Schema({
  name: String,
  provider: String,
  modelId: String,
  description: String,
  capabilities: {
    textGeneration: Boolean,
    imageGeneration: Boolean,
    videoAnalysis: Boolean,
    audioGeneration: Boolean,
  },
  pricing: {
    inputTokens: Number,
    outputTokens: Number,
    currency: String,
  },
  limits: {
    maxTokens: Number,
    maxImages: Number,
  },
  isActive: { type: Boolean, default: true },
  isDefault: { type: Boolean, default: false },
}, { timestamps: true })

const AIModel = mongoose.model('AIModel', aiModelSchema)

async function seedModels() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/videoremix'
  await mongoose.connect(mongoUri)
  console.log('Connected to MongoDB')

  const models = [
    {
      name: 'Ollama Llama3',
      provider: 'ollama',
      modelId: 'llama3',
      description: '本地运行的开源大模型，免费使用',
      capabilities: { textGeneration: true, imageGeneration: false, videoAnalysis: true, audioGeneration: false },
      pricing: { inputTokens: 0, outputTokens: 0, currency: 'CNY' },
      limits: { maxTokens: 8192 },
      isActive: true,
      isDefault: true,
    },
    {
      name: 'GPT-4o',
      provider: 'openai',
      modelId: 'gpt-4o',
      description: 'OpenAI 最新多模态模型',
      capabilities: { textGeneration: true, imageGeneration: false, videoAnalysis: true, audioGeneration: false },
      pricing: { inputTokens: 0.005, outputTokens: 0.015, currency: 'USD' },
      limits: { maxTokens: 128000 },
      isActive: true,
    },
    {
      name: 'GPT-4o-mini',
      provider: 'openai',
      modelId: 'gpt-4o-mini',
      description: 'OpenAI 轻量多模态模型，性价比高',
      capabilities: { textGeneration: true, imageGeneration: false, videoAnalysis: true, audioGeneration: false },
      pricing: { inputTokens: 0.00015, outputTokens: 0.0006, currency: 'USD' },
      limits: { maxTokens: 128000 },
      isActive: true,
    },
    {
      name: 'Claude 3.5 Sonnet',
      provider: 'claude',
      modelId: 'claude-3-5-sonnet-20241022',
      description: 'Anthropic 最新模型，擅长分析和创作',
      capabilities: { textGeneration: true, imageGeneration: false, videoAnalysis: true, audioGeneration: false },
      pricing: { inputTokens: 0.003, outputTokens: 0.015, currency: 'USD' },
      limits: { maxTokens: 200000 },
      isActive: true,
    },
    {
      name: 'Claude 3.5 Haiku',
      provider: 'claude',
      modelId: 'claude-3-5-haiku-20241022',
      description: 'Anthropic 快速轻量模型',
      capabilities: { textGeneration: true, imageGeneration: false, videoAnalysis: true, audioGeneration: false },
      pricing: { inputTokens: 0.001, outputTokens: 0.005, currency: 'USD' },
      limits: { maxTokens: 200000 },
      isActive: true,
    },
    {
      name: 'Qwen Max',
      provider: 'qwen',
      modelId: 'qwen-max',
      description: '阿里通义千问旗舰模型',
      capabilities: { textGeneration: true, imageGeneration: false, videoAnalysis: true, audioGeneration: false },
      pricing: { inputTokens: 0.04, outputTokens: 0.12, currency: 'CNY' },
      limits: { maxTokens: 32000 },
      isActive: true,
    },
    {
      name: 'DeepSeek V3',
      provider: 'deepseek',
      modelId: 'deepseek-chat',
      description: 'DeepSeek 高性价比模型',
      capabilities: { textGeneration: true, imageGeneration: false, videoAnalysis: true, audioGeneration: false },
      pricing: { inputTokens: 0.001, outputTokens: 0.002, currency: 'CNY' },
      limits: { maxTokens: 64000 },
      isActive: true,
    },
    {
      name: 'Gemini 1.5 Pro',
      provider: 'gemini',
      modelId: 'gemini-1.5-pro',
      description: 'Google 最新多模态模型',
      capabilities: { textGeneration: true, imageGeneration: false, videoAnalysis: true, audioGeneration: false },
      pricing: { inputTokens: 0.00125, outputTokens: 0.005, currency: 'USD' },
      limits: { maxTokens: 2000000 },
      isActive: true,
    },
  ]

  for (const model of models) {
    const existing = await AIModel.findOne({ modelId: model.modelId })
    if (!existing) {
      await AIModel.create(model)
      console.log(`✅ Created model: ${model.name}`)
    } else {
      console.log(`⚠️  Model ${model.name} already exists`)
    }
  }

  await mongoose.disconnect()
  console.log('Done!')
}

seedModels().catch(console.error)
EOF

    if npx tsx /tmp/seed-ai-models.ts 2>/dev/null; then
        echo -e "   ${GREEN}✅ AI 模型配置初始化完成${NC}"
    else
        echo -e "   ${YELLOW}⚠️  AI 模型配置初始化跳过${NC}"
    fi

    rm -f /tmp/seed-ai-models.ts
}

# 初始化默认模板
seed_templates() {
    echo ""
    echo -e "${BLUE}📋 初始化默认模板...${NC}"

    cd "$PROJECT_ROOT/backend"

    # 创建临时脚本
    cat > /tmp/seed-templates.ts << 'EOF'
import mongoose from 'mongoose'
import dotenv from 'dotenv'

dotenv.config()

const templateSchema = new mongoose.Schema({
  name: String,
  description: String,
  category: String,
  thumbnail: String,
  config: Object,
  tags: [String],
  isPublic: Boolean,
  isSystem: Boolean,
  isPremium: Boolean,
  stats: {
    usageCount: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
}, { timestamps: true })

const Template = mongoose.model('Template', templateSchema)

async function seedTemplates() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/videoremix'
  await mongoose.connect(mongoUri)
  console.log('Connected to MongoDB')

  const templates = [
    {
      name: '游戏精彩集锦',
      description: '自动识别游戏中的击杀、胜利等精彩时刻',
      category: 'game',
      thumbnail: '/templates/game-highlights.jpg',
      config: {
        clipStrategy: 'highlight',
        minClipDuration: 3,
        maxClipDuration: 15,
        transitionType: 'fade',
        musicCategory: 'energetic',
      },
      tags: ['游戏', '精彩', '集锦', 'FPS', 'MOBA'],
      isPublic: true,
      isSystem: true,
      isPremium: false,
    },
    {
      name: '电影混剪',
      description: '适合影视内容的混剪模板',
      category: 'movie',
      thumbnail: '/templates/movie-remix.jpg',
      config: {
        clipStrategy: 'emotion',
        minClipDuration: 2,
        maxClipDuration: 8,
        transitionType: 'crossfade',
        musicCategory: 'cinematic',
      },
      tags: ['电影', '混剪', '影视', '剪辑'],
      isPublic: true,
      isSystem: true,
      isPremium: false,
    },
    {
      name: '教程快剪',
      description: '将长教程视频剪成精华片段',
      category: 'tutorial',
      thumbnail: '/templates/tutorial-cut.jpg',
      config: {
        clipStrategy: 'speech',
        minClipDuration: 5,
        maxClipDuration: 30,
        transitionType: 'cut',
        keepSubtitles: true,
      },
      tags: ['教程', '学习', '知识', '精华'],
      isPublic: true,
      isSystem: true,
      isPremium: false,
    },
    {
      name: 'Vlog 快剪',
      description: '日常 Vlog 快速剪辑',
      category: 'vlog',
      thumbnail: '/templates/vlog-quick.jpg',
      config: {
        clipStrategy: 'scene',
        minClipDuration: 2,
        maxClipDuration: 10,
        transitionType: 'slide',
        musicCategory: 'upbeat',
      },
      tags: ['Vlog', '日常', '生活', '记录'],
      isPublic: true,
      isSystem: true,
      isPremium: false,
    },
    {
      name: '音乐 MV 风格',
      description: '节奏感强的音乐视频风格',
      category: 'music',
      thumbnail: '/templates/music-mv.jpg',
      config: {
        clipStrategy: 'beat',
        minClipDuration: 1,
        maxClipDuration: 5,
        transitionType: 'beat-sync',
        syncToMusic: true,
      },
      tags: ['音乐', 'MV', '节奏', '卡点'],
      isPublic: true,
      isSystem: true,
      isPremium: true,
    },
    {
      name: '竖屏短视频',
      description: '适合抖音、快手的竖屏格式',
      category: 'entertainment',
      thumbnail: '/templates/vertical-short.jpg',
      config: {
        clipStrategy: 'highlight',
        outputRatio: '9:16',
        minClipDuration: 2,
        maxClipDuration: 15,
        transitionType: 'zoom',
        addCaptions: true,
      },
      tags: ['抖音', '快手', '短视频', '竖屏'],
      isPublic: true,
      isSystem: true,
      isPremium: false,
    },
  ]

  for (const template of templates) {
    const existing = await Template.findOne({ name: template.name, isSystem: true })
    if (!existing) {
      await Template.create(template)
      console.log(`✅ Created template: ${template.name}`)
    } else {
      console.log(`⚠️  Template ${template.name} already exists`)
    }
  }

  await mongoose.disconnect()
  console.log('Done!')
}

seedTemplates().catch(console.error)
EOF

    if npx tsx /tmp/seed-templates.ts 2>/dev/null; then
        echo -e "   ${GREEN}✅ 默认模板初始化完成${NC}"
    else
        echo -e "   ${YELLOW}⚠️  默认模板初始化跳过${NC}"
    fi

    rm -f /tmp/seed-templates.ts
}

# 显示帮助
show_help() {
    echo "用法: $0 [命令]"
    echo ""
    echo "命令:"
    echo "  all         初始化所有种子数据 (默认)"
    echo "  users       仅初始化用户"
    echo "  plans       仅初始化订阅计划"
    echo "  models      仅初始化 AI 模型"
    echo "  templates   仅初始化模板"
    echo "  help        显示帮助"
}

# 显示完成信息
show_complete() {
    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}🎉 种子数据初始化完成！${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "${BLUE}默认账号:${NC}"
    echo "   管理员: admin@videoremix.ai / admin123"
    echo "   测试:   test@example.com / test123"
    echo ""
}

# ========== 主流程 ==========

case "${1:-all}" in
    all)
        check_mongodb
        seed_users
        seed_subscription_plans
        seed_ai_models
        seed_templates
        show_complete
        ;;
    users)
        check_mongodb
        seed_users
        ;;
    plans)
        check_mongodb
        seed_subscription_plans
        ;;
    models)
        check_mongodb
        seed_ai_models
        ;;
    templates)
        check_mongodb
        seed_templates
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        echo -e "${RED}未知命令: $1${NC}"
        show_help
        exit 1
        ;;
esac

echo ""
