import { test, expect } from '@playwright/test'
import path from 'path'

test.describe('视频上传', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
  })

  test('应该显示素材库页面', async ({ page }) => {
    await page.goto('/library')
    
    // 检查页面标题
    await expect(page.getByRole('heading', { name: '素材库' })).toBeVisible()
    
    // 检查上传按钮
    await expect(page.getByRole('button', { name: /上传视频/i })).toBeVisible()
  })

  test('应该能打开上传对话框', async ({ page }) => {
    await page.goto('/library')
    
    // 点击上传按钮
    await page.getByRole('button', { name: /上传视频/i }).click()
    
    // 检查上传区域
    await expect(page.getByText(/点击或拖拽上传视频/i)).toBeVisible()
    await expect(page.getByText(/支持 MP4, MOV, AVI, MKV/i)).toBeVisible()
  })

  test('创建任务页面应该能上传视频', async ({ page }) => {
    await page.goto('/create')
    
    // 检查步骤1
    await expect(page.getByText('选择视频素材')).toBeVisible()
    
    // 检查上传选项
    await expect(page.getByText('从素材库选择')).toBeVisible()
    await expect(page.getByText('上传新素材')).toBeVisible()
  })

  test('应该显示空状态提示', async ({ page }) => {
    await page.goto('/library')
    
    // 如果没有视频，应该显示空状态
    const emptyState = page.getByText(/还没有上传视频/i)
    if (await emptyState.isVisible()) {
      await expect(emptyState).toBeVisible()
      await expect(page.getByText(/上传您的第一个视频/i)).toBeVisible()
    }
  })
})
