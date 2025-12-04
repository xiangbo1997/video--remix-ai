import { test, expect } from '@playwright/test'
import { API, TEST_USER } from './helpers/config'

test.describe('AI模型管理', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.fill('input[type="email"]', TEST_USER.email)
    await page.fill('input[type="password"]', TEST_USER.password)
    await page.click('button[type="submit"]')
    await page.waitForURL('/')
  })

  test('应该能访问AI模型管理页面', async ({ page }) => {
    // 点击AI模型菜单
    await page.click('text=AI模型')
    await page.waitForURL('/ai-models')
    
    // 验证页面标题
    await expect(page.locator('h1')).toContainText('AI模型管理')
  })

  test('应该显示添加模型按钮', async ({ page }) => {
    await page.goto('/ai-models')
    
    // 验证添加按钮存在
    const addButton = page.locator('button:has-text("添加模型")')
    await expect(addButton).toBeVisible()
  })

  test('应该能打开添加模型对话框', async ({ page }) => {
    await page.goto('/ai-models')
    
    // 点击添加模型
    await page.click('button:has-text("添加模型")')
    
    // 验证对话框打开
    await expect(page.locator('h2:has-text("添加模型")')).toBeVisible()
    
    // 验证表单字段
    await expect(page.locator('label:has-text("模型名称")')).toBeVisible()
    await expect(page.locator('label:has-text("提供商")')).toBeVisible()
    await expect(page.locator('label:has-text("模型ID")')).toBeVisible()
  })

  test('应该能测试模型连接', async ({ page }) => {
    await page.goto('/ai-models')
    await page.click('button:has-text("添加模型")')
    
    // 填写基本信息
    await page.fill('input[placeholder*="GPT-4"]', 'Test Model')
    await page.selectOption('select', 'openai')
    await page.fill('input[placeholder*="gpt-4"]', 'gpt-3.5-turbo')
    
    // 验证测试连接按钮存在
    const testButton = page.locator('button:has-text("测试连接")')
    await expect(testButton).toBeVisible()
    
    // 点击测试连接（注意：实际测试可能失败因为没有真实API Key）
    await testButton.click()
    
    // 等待测试结果（成功或失败都可以）
    await page.waitForSelector('text=/连接测试|测试中/', { timeout: 10000 })
  })

  test('应该显示提供商选项', async ({ page }) => {
    await page.goto('/ai-models')
    await page.click('button:has-text("添加模型")')
    
    // 点击提供商下拉框
    const providerSelect = page.locator('select').first()
    await providerSelect.click()
    
    // 验证提供商选项
    const options = await providerSelect.locator('option').allTextContents()
    expect(options.some(opt => opt.includes('OpenAI'))).toBeTruthy()
    expect(options.some(opt => opt.includes('Claude'))).toBeTruthy()
    expect(options.some(opt => opt.includes('DeepSeek'))).toBeTruthy()
    expect(options.some(opt => opt.includes('Ollama'))).toBeTruthy()
  })

  test('表单验证应该工作', async ({ page }) => {
    await page.goto('/ai-models')
    await page.click('button:has-text("添加模型")')
    
    // 不填写任何内容直接提交
    await page.click('button[type="submit"]:has-text("添加")')
    
    // HTML5验证应该阻止提交
    const nameInput = page.locator('input[placeholder*="GPT"]')
    const isInvalid = await nameInput.evaluate((el: HTMLInputElement) => !el.validity.valid)
    expect(isInvalid).toBeTruthy()
  })

  test('应该能关闭对话框', async ({ page }) => {
    await page.goto('/ai-models')
    await page.click('button:has-text("添加模型")')
    
    // 验证对话框打开
    await expect(page.locator('h2:has-text("添加模型")')).toBeVisible()
    
    // 点击取消
    await page.click('button:has-text("取消")')
    
    // 验证对话框关闭
    await expect(page.locator('h2:has-text("添加模型")')).not.toBeVisible()
  })

  test('空状态应该显示提示', async ({ page }) => {
    await page.goto('/ai-models')
    
    // 如果没有模型，应该显示空状态提示
    const emptyState = page.locator('text=还没有配置AI模型')
    const addButton = page.locator('text=点击添加第一个模型')
    
    // 至少有一个应该可见（取决于是否有数据）
    const hasEmptyState = await emptyState.isVisible().catch(() => false)
    const hasModels = await page.locator('.bg-gray-800\\/50').count() > 0
    
    expect(hasEmptyState || hasModels).toBeTruthy()
  })
})

test.describe('AI模型管理 - API测试', () => {
  let authToken: string

  test.beforeAll(async ({ request }) => {
    // 登录获取token
    const response = await request.post(API.AUTH.LOGIN, {
      data: {
        email: TEST_USER.email,
        password: TEST_USER.password
      }
    })
    const data = await response.json()
    authToken = data.data.token
  })

  test('应该能获取提供商列表', async ({ request }) => {
    const response = await request.get(API.AI_MODELS.PROVIDERS, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    })
    
    expect(response.ok()).toBeTruthy()
    const data = await response.json()
    expect(data.success).toBeTruthy()
    expect(Array.isArray(data.data)).toBeTruthy()
    expect(data.data.length).toBeGreaterThan(0)
    
    // 验证包含主要提供商
    const providers = data.data.map((p: any) => p.id)
    expect(providers).toContain('openai')
    expect(providers).toContain('claude')
    expect(providers).toContain('deepseek')
    expect(providers).toContain('ollama')
  })

  test('应该能获取AI模型列表', async ({ request }) => {
    const response = await request.get(API.AI_MODELS.BASE, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    })
    
    expect(response.ok()).toBeTruthy()
    const data = await response.json()
    expect(data.success).toBeTruthy()
    expect(Array.isArray(data.data)).toBeTruthy()
  })

  test('未认证请求应该返回401', async ({ request }) => {
    const response = await request.get(API.AI_MODELS.BASE)
    expect(response.status()).toBe(401)
  })
})
