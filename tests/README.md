# 测试配置说明

## ✅ 避免硬编码的解决方案

### 1. 统一配置文件

所有URL和配置都集中在 `tests/helpers/config.ts` 中管理：

```typescript
import { API, TEST_USER } from './helpers/config'

// 使用配置
await request.post(API.AUTH.LOGIN, {
  data: {
    email: TEST_USER.email,
    password: TEST_USER.password
  }
})
```

### 2. 环境变量支持

可以通过环境变量自定义端口：

```bash
# 使用自定义端口
FRONTEND_PORT=5174 BACKEND_PORT=3000 npx playwright test

# 或使用默认端口（5174和3000）
npx playwright test
```

### 3. 相对路径

页面导航使用相对路径，自动使用 `playwright.config.ts` 中的 `baseURL`：

```typescript
// ✅ 推荐：使用相对路径
await page.goto('/login')
await page.waitForURL('/ai-models')

// ❌ 避免：硬编码URL
await page.goto('http://localhost:5173/login')
```

## 📁 配置文件结构

```
tests/
├── helpers/
│   └── config.ts          # 统一配置（URL、端口、测试用户）
├── ai-models.spec.ts      # 使用配置的测试
└── README.md              # 本文档
```

## 🔧 配置文件内容

### `tests/helpers/config.ts`

```typescript
// 端口配置（支持环境变量）
export const FRONTEND_PORT = process.env.FRONTEND_PORT || '5174'
export const BACKEND_PORT = process.env.BACKEND_PORT || '3000'

// URL构建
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
    TEST_CONNECTION: `${BACKEND_URL}/api/v1/ai-models/test-connection`, // 新增
  },
  HEALTH: `${BACKEND_URL}/health`,
}

// 测试用户
export const TEST_USER = {
  email: 'admin@videoremix.ai',
  password: 'admin123',
}
```

### `playwright.config.ts`

```typescript
// 环境变量配置
const FRONTEND_PORT = process.env.FRONTEND_PORT || '5174'
const BACKEND_PORT = process.env.BACKEND_PORT || '3000'

export default defineConfig({
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    // ...
  },
})
```

## 🎯 使用示例

### 页面测试

```typescript
import { test, expect } from '@playwright/test'
import { TEST_USER } from './helpers/config'

test('登录测试', async ({ page }) => {
  // 使用相对路径
  await page.goto('/login')
  
  // 使用配置的测试用户
  await page.fill('input[type="email"]', TEST_USER.email)
  await page.fill('input[type="password"]', TEST_USER.password)
  
  await page.click('button[type="submit"]')
  await page.waitForURL('/')
})
```

### API测试

```typescript
import { test, expect } from '@playwright/test'
import { API, TEST_USER } from './helpers/config'

test('API测试', async ({ request }) => {
  // 使用配置的API端点
  const response = await request.post(API.AUTH.LOGIN, {
    data: {
      email: TEST_USER.email,
      password: TEST_USER.password
    }
  })
  
  expect(response.ok()).toBeTruthy()
})
```

## 🚀 运行测试

```bash
# 使用默认端口
npx playwright test

# 使用自定义端口
FRONTEND_PORT=5173 BACKEND_PORT=3000 npx playwright test

# UI模式
npx playwright test --ui

# 运行特定测试
npx playwright test ai-models.spec.ts
```

## 📝 优点

1. **集中管理** - 所有配置在一个地方
2. **易于维护** - 修改端口只需改一处
3. **环境灵活** - 支持不同环境的端口配置
4. **类型安全** - TypeScript支持，有代码提示
5. **可读性强** - 代码更清晰，意图明确

## ⚠️ 注意事项

- 修改端口后需要重启测试
- 确保服务已启动在配置的端口上
- 测试用户需要在数据库中存在
