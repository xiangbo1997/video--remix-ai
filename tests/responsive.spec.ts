import { test, expect, devices } from '@playwright/test'

test.describe('响应式设计', () => {
  test('桌面端应该正常显示', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    
    await page.goto('/login')
    await expect(page.getByPlaceholder('邮箱')).toBeVisible()
  })

  test('平板端应该正常显示', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    
    await page.goto('/login')
    await expect(page.getByPlaceholder('邮箱')).toBeVisible()
  })

  test('移动端应该正常显示', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    
    await page.goto('/login')
    await expect(page.getByPlaceholder('邮箱')).toBeVisible()
  })

  test('登录后桌面端导航应该可见', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 检查侧边栏可见
    await expect(page.getByText('仪表盘')).toBeVisible()
    await expect(page.getByText('创建任务')).toBeVisible()
  })
})
