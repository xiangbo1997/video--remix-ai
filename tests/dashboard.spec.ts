import { test, expect } from '@playwright/test'

test.describe('仪表盘功能', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
  })

  test('应该显示统计卡片', async ({ page }) => {
    // 检查统计卡片
    await expect(page.getByText('总任务数')).toBeVisible()
    await expect(page.getByText('存储使用')).toBeVisible()
    await expect(page.getByText('AI成本')).toBeVisible()
  })

  test('应该显示快捷操作', async ({ page }) => {
    // 检查快捷操作按钮
    const createTaskLink = page.getByRole('link', { name: /创建任务/ }).first()
    await expect(createTaskLink).toBeVisible()
  })

  test('应该显示用户配额信息', async ({ page }) => {
    // 检查配额显示
    await expect(page.getByText('企业版')).toBeVisible()
  })

  test('点击创建任务应该跳转', async ({ page }) => {
    const createTaskButton = page.getByRole('link', { name: /创建任务/ }).first()
    if (await createTaskButton.isVisible()) {
      await createTaskButton.click()
      await expect(page).toHaveURL('/create')
    }
  })

  test('应该显示欢迎信息', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '仪表盘' })).toBeVisible()
  })
})
