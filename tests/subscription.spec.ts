import { test, expect } from '@playwright/test'

test.describe('订阅管理', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/', { timeout: 10000 })

    // 导航到订阅管理
    await page.getByText('订阅管理').click()
    await expect(page).toHaveURL('/subscription')
  })

  test('应该显示订阅管理页面', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '订阅管理' })).toBeVisible()
    await expect(page.getByText('选择适合您的套餐')).toBeVisible()
  })

  test('应该显示计费周期切换', async ({ page }) => {
    await expect(page.getByText('月付')).toBeVisible()
    await expect(page.getByText('年付')).toBeVisible()
  })

  test('应该能切换计费周期', async ({ page }) => {
    // 点击年付
    await page.getByText('年付').click()

    // 检查年付按钮是否激活
    const yearlyBtn = page.locator('button:has-text("年付")')
    await expect(yearlyBtn).toHaveClass(/bg-gradient-brand/)
  })

  test('应该显示所有套餐', async ({ page }) => {
    // 检查套餐卡片
    await expect(page.getByText('免费版')).toBeVisible()
    await expect(page.getByText('基础版')).toBeVisible()
    await expect(page.getByText('专业版')).toBeVisible()
    await expect(page.getByText('企业版')).toBeVisible()
  })

  test('应该显示套餐价格', async ({ page }) => {
    // 检查价格显示
    await expect(page.getByText('¥0')).toBeVisible()
    await expect(page.getByText('¥29')).toBeVisible()
    await expect(page.getByText('¥99')).toBeVisible()
    await expect(page.getByText('¥299')).toBeVisible()
  })

  test('应该显示套餐功能列表', async ({ page }) => {
    // 检查功能列表
    await expect(page.getByText(/月度任务/)).toBeVisible()
    await expect(page.getByText(/存储空间/)).toBeVisible()
  })

  test('应该显示当前套餐标识', async ({ page }) => {
    // 检查是否有当前套餐标识
    const currentPlanBadge = page.getByText('当前套餐')
    const hasBadge = await currentPlanBadge.isVisible().catch(() => false)

    // 企业版用户应该看到当前套餐标识
    expect(hasBadge).toBeTruthy()
  })

  test('应该显示常见问题', async ({ page }) => {
    await expect(page.getByText('常见问题')).toBeVisible()
    await expect(page.getByText('如何升级套餐？')).toBeVisible()
    await expect(page.getByText('可以随时取消订阅吗？')).toBeVisible()
  })

  test('应该能展开常见问题', async ({ page }) => {
    // 点击第一个问题
    await page.getByText('如何升级套餐？').click()

    // 检查答案是否显示
    await expect(page.getByText(/选择您想要的套餐/)).toBeVisible()
  })
})
