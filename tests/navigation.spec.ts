import { test, expect } from '@playwright/test'

test.describe('页面导航', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
  })

  test('应该显示所有导航菜单', async ({ page }) => {
    // 检查侧边栏导航
    await expect(page.getByText('仪表盘')).toBeVisible()
    await expect(page.getByText('创建任务')).toBeVisible()
    await expect(page.getByText('我的任务')).toBeVisible()
    await expect(page.getByText('素材库')).toBeVisible()
    await expect(page.getByText('模板市场')).toBeVisible()
    await expect(page.getByText('音乐库')).toBeVisible()
    await expect(page.getByText('AI模型')).toBeVisible()
    await expect(page.getByText('数据分析')).toBeVisible()
    await expect(page.getByText('订阅管理')).toBeVisible()
    await expect(page.getByText('设置')).toBeVisible()
  })

  test('应该能导航到仪表盘', async ({ page }) => {
    await page.getByText('仪表盘').click()
    await expect(page).toHaveURL('/dashboard')
    await expect(page.getByRole('heading', { name: '仪表盘' })).toBeVisible()
  })

  test('应该能导航到创建任务', async ({ page }) => {
    await page.getByText('创建任务').click()
    await expect(page).toHaveURL('/create')
    await expect(page.getByRole('heading', { name: '创建任务' })).toBeVisible()
  })

  test('应该能导航到我的任务', async ({ page }) => {
    await page.getByText('我的任务').click()
    await expect(page).toHaveURL('/tasks')
    await expect(page.getByRole('heading', { name: '我的任务' })).toBeVisible()
  })

  test('应该能导航到素材库', async ({ page }) => {
    await page.getByText('素材库').click()
    await expect(page).toHaveURL('/library')
    await expect(page.getByRole('heading', { name: '素材库' })).toBeVisible()
  })

  test('应该能导航到模板市场', async ({ page }) => {
    await page.getByText('模板市场').click()
    await expect(page).toHaveURL('/templates')
    await expect(page.getByRole('heading', { name: '模板市场' })).toBeVisible()
  })

  test('应该能导航到设置', async ({ page }) => {
    await page.getByText('设置').click()
    await expect(page).toHaveURL('/settings')
    await expect(page.getByRole('heading', { name: '设置' })).toBeVisible()
  })

  test('导航高亮应该正确', async ({ page }) => {
    // 点击素材库
    await page.getByText('素材库').click()
    
    // 检查当前页面的导航项是否高亮
    const activeLink = page.locator('a[href="/library"]')
    await expect(activeLink).toHaveClass(/bg-gradient-brand/)
  })
})
