// 临时 Mock 数据库，用于在 MongoDB 未安装时测试
import { logger } from '../utils/logger'

interface MockUser {
  _id: string
  username: string
  email: string
  password: string
  subscription: any
  quota: any
  preferences: any
  stats: any
  points: any
  isActive: boolean
  isVerified: boolean
  createdAt: Date
  updatedAt: Date
}

class MockDatabase {
  private users: Map<string, MockUser> = new Map()
  private userIdCounter = 1

  constructor() {
    // 添加默认用户
    this.seedDefaultUsers()
  }

  private seedDefaultUsers() {
    const defaultUsers = [
      {
        _id: '1',
        username: 'admin',
        email: 'admin@videoremix.ai',
        // bcrypt hash of 'admin123'
        password: '$2b$10$YourHashedPasswordHere',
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
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]

    defaultUsers.forEach(user => {
      this.users.set(user.email, user as MockUser)
    })

    logger.info('Mock database seeded with default users')
  }

  findUserByEmail(email: string): MockUser | undefined {
    return this.users.get(email)
  }

  findUserById(id: string): MockUser | undefined {
    return Array.from(this.users.values()).find(u => u._id === id)
  }

  createUser(userData: Partial<MockUser>): MockUser {
    const user: MockUser = {
      _id: String(this.userIdCounter++),
      username: userData.username || '',
      email: userData.email || '',
      password: userData.password || '',
      subscription: userData.subscription || { plan: 'free', status: 'active' },
      quota: userData.quota || { monthlyTasks: 3, usedTasks: 0, storageGb: 5, usedStorageGb: 0 },
      preferences: userData.preferences || {},
      stats: userData.stats || {},
      points: userData.points || { total: 0, level: 1, badges: [] },
      isActive: true,
      isVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    this.users.set(user.email, user)
    return user
  }

  updateUser(id: string, updates: Partial<MockUser>): MockUser | undefined {
    const user = this.findUserById(id)
    if (!user) return undefined

    Object.assign(user, updates, { updatedAt: new Date() })
    return user
  }
}

export const mockDB = new MockDatabase()
export const useMockDB = process.env.USE_MOCK_DB === 'true'
