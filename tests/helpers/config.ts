/**
 * 测试配置辅助文件
 * 统一管理测试中使用的URL和配置
 */

// 从环境变量读取端口，提供默认值
export const FRONTEND_PORT = process.env.FRONTEND_PORT || '5174'
export const BACKEND_PORT = process.env.BACKEND_PORT || '3000'

// 构建URL
export const FRONTEND_URL = `http://localhost:${FRONTEND_PORT}`
export const BACKEND_URL = `http://localhost:${BACKEND_PORT}`

// API端点
export const API = {
  AUTH: {
    LOGIN: `${BACKEND_URL}/api/v1/auth/login`,
    REGISTER: `${BACKEND_URL}/api/v1/auth/register`,
    REFRESH: `${BACKEND_URL}/api/v1/auth/refresh`,
  },
  AI_MODELS: {
    BASE: `${BACKEND_URL}/api/v1/ai-models`,
    PROVIDERS: `${BACKEND_URL}/api/v1/ai-models/providers`,
    TEST_CONNECTION: `${BACKEND_URL}/api/v1/ai-models/test-connection`,
  },
  HEALTH: `${BACKEND_URL}/health`,
}

// 测试用户
export const TEST_USER = {
  email: 'admin@videoremix.ai',
  password: 'admin123',
}
