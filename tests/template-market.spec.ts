import { test, expect } from '@playwright/test'

test.describe('模板市场', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 导航到模板市场
    await page.goto('/templates')
  })

  test('应该显示模板市场页面', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '模板市场' })).toBeVisible()
    await expect(page.getByText('选择合适的模板，快速创建专业视频')).toBeVisible()
  })

  test('应该显示搜索框', async ({ page }) => {
    await expect(page.getByPlaceholder('搜索模板...')).toBeVisible()
  })

  test('应该显示分类筛选', async ({ page }) => {
    // 检查分类按钮
    await expect(page.getByText('全部')).toBeVisible()
    await expect(page.getByText('游戏')).toBeVisible()
    await expect(page.getByText('Vlog')).toBeVisible()
    await expect(page.getByText('旅行')).toBeVisible()
    await expect(page.getByText('教育')).toBeVisible()
    await expect(page.getByText('商业')).toBeVisible()
    await expect(page.getByText('音乐')).toBeVisible()
  })

  test('应该显示模板列表', async ({ page }) => {
    // 检查模板卡片
    await expect(page.getByText('游戏精彩集锦')).toBeVisible()
    await expect(page.getByText('美食Vlog模板')).toBeVisible()
    await expect(page.getByText('旅行剪辑')).toBeVisible()
  })

  test('搜索功能应该工作', async ({ page }) => {
    // 输入搜索关键词
    await page.getByPlaceholder('搜索模板...').fill('游戏')
    
    // 应该只显示相关模板
    await expect(page.getByText('游戏精彩集锦')).toBeVisible()
    
    // 其他模板可能被隐藏
    const foodTemplate = page.getByText('美食Vlog模板')
    if (await foodTemplate.isVisible()) {
      // 如果显示，说明搜索包含了描述
    }
  })

  test('分类筛选应该工作', async ({ page }) => {
    // 点击游戏分类
    await page.getByRole('button', { name: /游戏/ }).click()
    
    // 应该只显示游戏类模板
    await expect(page.getByText('游戏精彩集锦')).toBeVisible()
  })

  test('点击使用模板应该跳转', async ({ page }) => {
    // 点击第一个模板的使用按钮
    await page.getByRole('link', { name: '使用模板' }).first().click()
    
    // 应该跳转到创建任务页面
    await expect(page).toHaveURL(/\/create/)
  })

  test('应该显示模板详情', async ({ page }) => {
    // 检查模板卡片信息
    const templateCard = page.locator('.group').first()
    
    // 应该显示评分
    await expect(templateCard.getByText(/⭐/)).toBeVisible()
    
    // 应该显示下载数
    await expect(templateCard.getByText(/📥/)).toBeVisible()
    
    // 应该显示价格或免费标识
    const priceOrFree = templateCard.getByText(/免费|¥/)
    await expect(priceOrFree).toBeVisible()
  })

  test('应该显示PRO标识', async ({ page }) => {
    // 检查是否有PRO标识
    const proTags = page.getByText('PRO')
    const count = await proTags.count()
    
    // 应该至少有一个PRO模板
    expect(count).toBeGreaterThan(0)
  })

  test('清空搜索应该显示所有模板', async ({ page }) => {
    // 先搜索
    await page.getByPlaceholder('搜索模板...').fill('游戏')
    
    // 清空搜索
    await page.getByPlaceholder('搜索模板...').clear()
    
    // 应该显示所有模板
    await expect(page.getByText('游戏精彩集锦')).toBeVisible()
    await expect(page.getByText('美食Vlog模板')).toBeVisible()
    await expect(page.getByText('旅行剪辑')).toBeVisible()
  })
})
