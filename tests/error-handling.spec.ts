import { test, expect } from '@playwright/test'

test.describe('错误处理', () => {
  test('未登录访问受保护页面应该重定向', async ({ page }) => {
    // 直接访问仪表盘
    await page.goto('/dashboard')
    
    // 应该重定向到登录页面
    await expect(page).toHaveURL('/login')
  })

  test('未登录访问任务列表应该重定向', async ({ page }) => {
    await page.goto('/tasks')
    await expect(page).toHaveURL('/login')
  })

  test('未登录访问素材库应该重定向', async ({ page }) => {
    await page.goto('/library')
    await expect(page).toHaveURL('/login')
  })

  test('未登录访问设置应该重定向', async ({ page }) => {
    await page.goto('/settings')
    await expect(page).toHaveURL('/login')
  })

  test('访问不存在的页面应该显示404', async ({ page }) => {
    await page.goto('/non-existent-page')
    // 根据实际404页面实现调整断言
  })

  test('登录后访问登录页应该重定向到仪表盘', async ({ page }) => {
    // 先登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 再次访问登录页
    await page.goto('/login')
    
    // 应该重定向到仪表盘
    await expect(page).toHaveURL('/dashboard')
  })
})
