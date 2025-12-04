import { test, expect } from '@playwright/test'

test.describe('用户认证', () => {
  test('应该显示登录页面', async ({ page }) => {
    await page.goto('/')
    
    // 应该重定向到登录页面
    await expect(page).toHaveURL('/login')
    
    // 检查登录表单元素
    await expect(page.getByPlaceholder('邮箱')).toBeVisible()
    await expect(page.getByPlaceholder('密码')).toBeVisible()
    await expect(page.getByRole('button', { name: '登录' })).toBeVisible()
  })

  test('应该成功登录', async ({ page }) => {
    await page.goto('/login')
    
    // 填写登录表单
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    
    // 点击登录按钮
    await page.getByRole('button', { name: '登录' }).click()
    
    // 等待跳转到仪表盘
    await expect(page).toHaveURL('/dashboard', { timeout: 10000 })
    
    // 检查是否显示用户名
    await expect(page.getByText('admin')).toBeVisible()
    
    // 检查认证调试面板
    await expect(page.getByText('✓ 已登录')).toBeVisible()
  })

  test('登录失败应该显示错误', async ({ page }) => {
    await page.goto('/login')
    
    // 填写错误的凭证
    await page.getByPlaceholder('邮箱').fill('wrong@email.com')
    await page.getByPlaceholder('密码').fill('wrongpassword')
    
    // 点击登录
    await page.getByRole('button', { name: '登录' }).click()
    
    // 应该显示错误消息
    await expect(page.getByText(/邮箱或密码错误/i)).toBeVisible({ timeout: 5000 })
  })

  test('应该成功登出', async ({ page }) => {
    // 先登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 点击用户菜单
    await page.getByText('admin').click()
    
    // 点击登出
    await page.getByText('登出').click()
    
    // 应该跳转回登录页面
    await expect(page).toHaveURL('/login')
  })
})
