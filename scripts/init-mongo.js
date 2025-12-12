// MongoDB 初始化脚本
// 创建数据库、集合和索引

// 切换到 videoremix 数据库
db = db.getSiblingDB('videoremix');

print('🚀 开始初始化 Video Remix AI 数据库...\n');

// ========== 创建集合 ==========
print('📦 创建集合...');

const collections = [
  'users',
  'videos',
  'tasks',
  'templates',
  'music',
  'subscriptionplans',
  'subscriptions',
  'aimodels',
];

collections.forEach(name => {
  if (!db.getCollectionNames().includes(name)) {
    db.createCollection(name);
    print(`   ✅ 创建集合: ${name}`);
  } else {
    print(`   ⚠️  集合已存在: ${name}`);
  }
});

// ========== 创建索引 ==========
print('\n📑 创建索引...');

// Users 索引
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ username: 1 }, { unique: true });
db.users.createIndex({ 'subscription.plan': 1 });
db.users.createIndex({ isActive: 1 });
db.users.createIndex({ createdAt: -1 });
print('   ✅ users 索引');

// Videos 索引
db.videos.createIndex({ userId: 1, uploadedAt: -1 });
db.videos.createIndex({ status: 1 });
db.videos.createIndex({ filename: 1 });
db.videos.createIndex({ uploadedAt: -1 });
db.videos.createIndex({ 'metadata.duration': 1 });
print('   ✅ videos 索引');

// Tasks 索引
db.tasks.createIndex({ userId: 1, createdAt: -1 });
db.tasks.createIndex({ status: 1 });
db.tasks.createIndex({ videoId: 1 });
db.tasks.createIndex({ createdAt: -1 });
db.tasks.createIndex({ 'progress.percent': 1 });
db.tasks.createIndex({ status: 1, createdAt: -1 });
print('   ✅ tasks 索引');

// Templates 索引
db.templates.createIndex({ category: 1 });
db.templates.createIndex({ isPublic: 1, isSystem: 1 });
db.templates.createIndex({ creatorId: 1 });
db.templates.createIndex({ 'stats.usageCount': -1 });
db.templates.createIndex({ 'stats.rating': -1 });
db.templates.createIndex({ tags: 1 });
db.templates.createIndex(
  { name: 'text', description: 'text', tags: 'text' },
  { weights: { name: 10, tags: 5, description: 1 } }
);
print('   ✅ templates 索引');

// Music 索引
db.music.createIndex({ category: 1 });
db.music.createIndex({ genre: 1 });
db.music.createIndex({ mood: 1 });
db.music.createIndex({ license: 1 });
db.music.createIndex({ uploaderId: 1 });
db.music.createIndex({ isPublic: 1, isActive: 1 });
db.music.createIndex({ 'stats.usageCount': -1 });
db.music.createIndex({ duration: 1 });
db.music.createIndex(
  { name: 'text', artist: 'text', tags: 'text' },
  { weights: { name: 10, artist: 5, tags: 1 } }
);
print('   ✅ music 索引');

// Subscription Plans 索引
db.subscriptionplans.createIndex({ code: 1 }, { unique: true });
db.subscriptionplans.createIndex({ isActive: 1 });
db.subscriptionplans.createIndex({ sortOrder: 1 });
print('   ✅ subscriptionplans 索引');

// Subscriptions 索引
db.subscriptions.createIndex({ userId: 1 });
db.subscriptions.createIndex({ status: 1 });
db.subscriptions.createIndex({ planCode: 1 });
db.subscriptions.createIndex({ userId: 1, status: 1 });
db.subscriptions.createIndex({ endDate: 1 });
print('   ✅ subscriptions 索引');

// AI Models 索引
db.aimodels.createIndex({ provider: 1 });
db.aimodels.createIndex({ modelId: 1 }, { unique: true });
db.aimodels.createIndex({ isActive: 1 });
db.aimodels.createIndex({ isDefault: 1 });
print('   ✅ aimodels 索引');

// ========== 插入默认订阅计划 ==========
print('\n💳 初始化订阅计划...');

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
    isActive: true,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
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
    isActive: true,
    sortOrder: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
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
    isActive: true,
    sortOrder: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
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
    isActive: true,
    sortOrder: 3,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

plans.forEach(plan => {
  const existing = db.subscriptionplans.findOne({ code: plan.code });
  if (!existing) {
    db.subscriptionplans.insertOne(plan);
    print(`   ✅ 创建计划: ${plan.name}`);
  } else {
    print(`   ⚠️  计划已存在: ${plan.name}`);
  }
});

// ========== 插入默认 AI 模型 ==========
print('\n🤖 初始化 AI 模型配置...');

const aiModels = [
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
    createdAt: new Date(),
    updatedAt: new Date(),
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
    isDefault: false,
    createdAt: new Date(),
    updatedAt: new Date(),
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
    isDefault: false,
    createdAt: new Date(),
    updatedAt: new Date(),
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
    isDefault: false,
    createdAt: new Date(),
    updatedAt: new Date(),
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
    isDefault: false,
    createdAt: new Date(),
    updatedAt: new Date(),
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
    isDefault: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

aiModels.forEach(model => {
  const existing = db.aimodels.findOne({ modelId: model.modelId });
  if (!existing) {
    db.aimodels.insertOne(model);
    print(`   ✅ 创建模型: ${model.name}`);
  } else {
    print(`   ⚠️  模型已存在: ${model.name}`);
  }
});

// ========== 插入默认模板 ==========
print('\n📋 初始化默认模板...');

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
    },
    tags: ['游戏', '精彩', '集锦'],
    isPublic: true,
    isSystem: true,
    isPremium: false,
    stats: { usageCount: 0, rating: 0, ratingCount: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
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
    },
    tags: ['电影', '混剪', '影视'],
    isPublic: true,
    isSystem: true,
    isPremium: false,
    stats: { usageCount: 0, rating: 0, ratingCount: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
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
    },
    tags: ['抖音', '快手', '短视频'],
    isPublic: true,
    isSystem: true,
    isPremium: false,
    stats: { usageCount: 0, rating: 0, ratingCount: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

templates.forEach(template => {
  const existing = db.templates.findOne({ name: template.name, isSystem: true });
  if (!existing) {
    db.templates.insertOne(template);
    print(`   ✅ 创建模板: ${template.name}`);
  } else {
    print(`   ⚠️  模板已存在: ${template.name}`);
  }
});

// ========== 完成 ==========
print('\n' + '━'.repeat(50));
print('✅ Video Remix AI 数据库初始化完成！');
print('━'.repeat(50));
print('\n📝 提示:');
print('   - 运行 npm run seed 创建默认用户');
print('   - 默认账号: admin@videoremix.ai / admin123');
print('   - 测试账号: test@example.com / test123');
print('');
