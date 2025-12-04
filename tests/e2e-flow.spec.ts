import { test, expect } from '@playwright/test'

test.describe('端到端完整流程', () => {
  test('完整的用户旅程：登录 → 浏览 → 创建任务', async ({ page }) => {
    // 1. 访问首页，应该重定向到登录
    await page.goto('/')
    await expect(page).toHaveURL('/login')
    
    // 2. 登录
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    
    // 3. 验证登录成功，跳转到仪表盘
    await expect(page).toHaveURL('/dashboard', { timeout: 10000 })
    await expect(page.getByText('✓ 已登录')).toBeVisible()
    
    // 4. 检查仪表盘内容
    await expect(page.getByRole('heading', { name: '仪表盘' })).toBeVisible()
    await expect(page.getByText('总任务数')).toBeVisible()
    await expect(page.getByText('存储使用')).toBeVisible()
    
    // 5. 浏览模板市场
    await page.getByText('模板市场').click()
    await expect(page).toHaveURL('/templates')
    await expect(page.getByText('游戏精彩集锦')).toBeVisible()
    
    // 6. 搜索模板
    await page.getByPlaceholder('搜索模板...').fill('游戏')
    await expect(page.getByText('游戏精彩集锦')).toBeVisible()
    
    // 7. 查看素材库
    await page.getByText('素材库').click()
    await expect(page).toHaveURL('/library')
    
    // 8. 访问创建任务页面
    await page.getByText('创建任务').click()
    await expect(page).toHaveURL('/create')
    await expect(page.getByText('选择视频素材')).toBeVisible()
    
    // 9. 查看我的任务
    await page.getByText('我的任务').click()
    await expect(page).toHaveURL('/tasks')
    await expect(page.getByRole('heading', { name: '我的任务' })).toBeVisible()
    
    // 10. 访问设置
    await page.getByText('设置').click()
    await expect(page).toHaveURL('/settings')
    await expect(page.getByRole('heading', { name: '设置' })).toBeVisible()
    
    // 11. 返回仪表盘
    await page.getByText('仪表盘').click()
    await expect(page).toHaveURL('/dashboard')
    
    // 12. 登出
    await page.getByText('admin').click()
    await page.getByText('登出').click()
    await expect(page).toHaveURL('/login')
  })

  test('模板市场到创建任务流程', async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 访问模板市场
    await page.goto('/templates')
    
    // 选择一个模板
    await page.getByRole('link', { name: '使用模板' }).first().click()
    
    // 应该跳转到创建任务页面，并带有模板参数
    await expect(page).toHaveURL(/\/create\?template=/)
    await expect(page.getByText('选择视频素材')).toBeVisible()
  })

  test('仪表盘快捷操作', async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 点击快捷操作：创建任务
    const createTaskButton = page.getByRole('link', { name: /创建任务/ }).first()
    if (await createTaskButton.isVisible()) {
      await createTaskButton.click()
      await expect(page).toHaveURL('/create')
    }
  })

  test('导航高亮状态', async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 访问不同页面，检查导航高亮
    const pages = [
      { name: '素材库', url: '/library' },
      { name: '我的任务', url: '/tasks' },
      { name: '模板市场', url: '/templates' },
      { name: '设置', url: '/settings' },
    ]
    
    for (const pageInfo of pages) {
      await page.getByText(pageInfo.name).click()
      await expect(page).toHaveURL(pageInfo.url)
      
      // 检查当前页面的导航项是否高亮
      const activeLink = page.locator(`a[href="${pageInfo.url}"]`)
      await expect(activeLink).toHaveClass(/bg-gradient-brand/)
    }
  })

  test('用户配额信息显示', async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 检查顶部导航栏的配额信息
    await expect(page.getByText('企业版')).toBeVisible()
    
    // 点击用户菜单
    await page.getByText('admin').click()
    
    // 应该显示配额信息
    await expect(page.getByText(/任务配额/)).toBeVisible()
  })
})
