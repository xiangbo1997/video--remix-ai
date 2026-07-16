import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'

dotenv.config()

// 用户Schema（简化版）
const userSchema = new mongoose.Schema({
  username: String,
  email: String,
  password: String,
  subscription: Object,
  quota: Object,
  preferences: Object,
  stats: Object,
  points: Object,
  isActive: Boolean,
  isVerified: Boolean,
})

const User = mongoose.model('User', userSchema)

async function seedUsers() {
  try {
    // 连接数据库
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/videoremix'
    await mongoose.connect(mongoUri)
    console.log('✅ Connected to MongoDB')

    // 清空现有用户（可选）
    // await User.deleteMany({})
    // console.log('🗑️  Cleared existing users')

    // 生成密码哈希（生产环境务必通过环境变量覆盖默认密码）
    const adminPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10)
    const testPassword = await bcrypt.hash(process.env.TEST_PASSWORD || 'test123', 10)

    // 创建默认账号
    const defaultUsers = [
      {
        username: 'admin',
        email: 'admin@videoremix.ai',
        password: adminPassword,
        subscription: {
          plan: 'enterprise',
          status: 'active',
          startedAt: new Date(),
          expiresAt: new Date('2099-12-31'),
          autoRenew: false,
        },
        quota: {
          monthlyTasks: 999999,
          usedTasks: 0,
          storageGb: 1000,
          usedStorageGb: 0,
          resetDate: new Date(new Date().setMonth(new Date().getMonth() + 1)),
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
            taskFailed: true,
          },
        },
        stats: {
          totalTasks: 0,
          totalVideosProcessed: 0,
          totalStorageUsed: 0,
          totalAiCost: 0,
        },
        points: {
          total: 0,
          level: 1,
          badges: ['admin'],
        },
        isActive: true,
        isVerified: true,
      },
      {
        username: 'testuser',
        email: 'test@example.com',
        password: testPassword,
        subscription: {
          plan: 'free',
          status: 'active',
          startedAt: new Date(),
          autoRenew: false,
        },
        quota: {
          monthlyTasks: 3,
          usedTasks: 0,
          storageGb: 5,
          usedStorageGb: 0,
          resetDate: new Date(new Date().setMonth(new Date().getMonth() + 1)),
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
            taskFailed: true,
          },
        },
        stats: {
          totalTasks: 0,
          totalVideosProcessed: 0,
          totalStorageUsed: 0,
          totalAiCost: 0,
        },
        points: {
          total: 0,
          level: 1,
          badges: [],
        },
        isActive: true,
        isVerified: true,
      },
    ]

    // 插入用户
    for (const userData of defaultUsers) {
      const existingUser = await User.findOne({ email: userData.email })
      
      if (existingUser) {
        console.log(`⚠️  User ${userData.email} already exists, skipping...`)
        continue
      }

      await User.create(userData)
      console.log(`✅ Created user: ${userData.email}`)
    }

    console.log('\n🎉 Database seeding completed!')
    console.log('\n📝 Default accounts:')
    console.log('   👤 Admin: admin@videoremix.ai / admin123')
    console.log('   👤 Test User: test@example.com / test123')

    await mongoose.disconnect()
    process.exit(0)
  } catch (error) {
    console.error('❌ Error seeding database:', error)
    process.exit(1)
  }
}

seedUsers()
