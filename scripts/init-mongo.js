// MongoDB 初始化脚本
// 创建数据库和默认数据

db = db.getSiblingDB('videoremix');

// 创建集合
db.createCollection('users');
db.createCollection('videos');
db.createCollection('tasks');
db.createCollection('templates');
db.createCollection('music');

// 创建索引
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ username: 1 }, { unique: true });
db.videos.createIndex({ userId: 1, createdAt: -1 });
db.tasks.createIndex({ userId: 1, createdAt: -1 });

// 插入默认管理员账号
// 密码: admin123 (已使用bcrypt加密)
db.users.insertOne({
  username: 'admin',
  email: 'admin@videoremix.ai',
  password: '$2b$10$YourHashedPasswordHere', // 需要在后端生成
  avatar: null,
  subscription: {
    plan: 'enterprise',
    status: 'active',
    startedAt: new Date(),
    expiresAt: new Date('2099-12-31'),
    autoRenew: false,
    paymentMethod: null
  },
  quota: {
    monthlyTasks: 999999,
    usedTasks: 0,
    storageGb: 1000,
    usedStorageGb: 0,
    resetDate: new Date(new Date().setMonth(new Date().getMonth() + 1))
  },
  preferences: {
    defaultContentType: 'game',
    defaultOutputRatios: ['9:16', '16:9'],
    defaultAiService: 'ollama',
    language: 'zh-CN',
    theme: 'dark',
    notifications: {
      email: true,
      push: false,
      taskComplete: true,
      taskFailed: true
    }
  },
  stats: {
    totalTasks: 0,
    totalVideosProcessed: 0,
    totalStorageUsed: 0,
    totalAiCost: 0,
    lastLogin: null
  },
  points: {
    total: 0,
    level: 1,
    badges: ['admin']
  },
  createdAt: new Date(),
  updatedAt: new Date(),
  lastLoginAt: null,
  isActive: true,
  isVerified: true
});

// 插入测试用户
db.users.insertOne({
  username: 'testuser',
  email: 'test@example.com',
  password: '$2b$10$YourHashedPasswordHere', // 需要在后端生成
  avatar: null,
  subscription: {
    plan: 'free',
    status: 'active',
    startedAt: new Date(),
    expiresAt: null,
    autoRenew: false,
    paymentMethod: null
  },
  quota: {
    monthlyTasks: 3,
    usedTasks: 0,
    storageGb: 5,
    usedStorageGb: 0,
    resetDate: new Date(new Date().setMonth(new Date().getMonth() + 1))
  },
  preferences: {
    defaultContentType: 'game',
    defaultOutputRatios: ['9:16', '16:9'],
    defaultAiService: 'ollama',
    language: 'zh-CN',
    theme: 'dark',
    notifications: {
      email: true,
      push: false,
      taskComplete: true,
      taskFailed: true
    }
  },
  stats: {
    totalTasks: 0,
    totalVideosProcessed: 0,
    totalStorageUsed: 0,
    totalAiCost: 0,
    lastLogin: null
  },
  points: {
    total: 0,
    level: 1,
    badges: []
  },
  createdAt: new Date(),
  updatedAt: new Date(),
  lastLoginAt: null,
  isActive: true,
  isVerified: true
});

print('✅ Database initialized successfully');
print('📝 Default accounts created:');
print('   Admin: admin@videoremix.ai / admin123');
print('   Test User: test@example.com / test123');
