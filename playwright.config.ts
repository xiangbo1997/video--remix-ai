import { defineConfig, devices } from '@playwright/test'

// 环境变量配置
const FRONTEND_PORT = process.env.FRONTEND_PORT || '5174'
const BACKEND_PORT = process.env.BACKEND_PORT || '3000'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  // 使用多个reporter显示实时进度
  reporter: [
    ['list'], // 实时显示测试进度
    ['html'], // 生成HTML报告
    ['json', { outputFile: 'test-results.json' }], // JSON结果
  ],
  use: {
  // 基础URL配置（前端实际运行在5173端口）
  baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // 添加额外的上下文，供测试使用
    extraHTTPHeaders: {
      'X-Backend-URL': `http://localhost:${BACKEND_PORT}`,
    },
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // webServer 配置已注释，请手动启动服务
  // 运行 ./scripts/start-dev.sh 启动服务
  // webServer: [
  //   {
  //     command: 'cd backend && npm run dev',
  //     url: 'http://localhost:3000/health',
  //     reuseExistingServer: !process.env.CI,
  //     timeout: 120000,
  //   },
  //   {
  //     command: 'cd frontend && npm run dev',
  //     url: 'http://localhost:5173',
  //     reuseExistingServer: !process.env.CI,
  //     timeout: 120000,
  //   },
  // ],
})
