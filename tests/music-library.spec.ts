import { test, expect } from '@playwright/test'

test.describe('音乐库', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/', { timeout: 10000 })

    // 导航到音乐库
    await page.getByText('音乐库').click()
    await expect(page).toHaveURL('/music')
  })

  test('应该显示音乐库页面', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '音乐库' })).toBeVisible()
    await expect(page.getByText('发现适合您视频的完美配乐')).toBeVisible()
  })

  test('应该显示搜索框', async ({ page }) => {
    await expect(page.getByPlaceholder('搜索音乐...')).toBeVisible()
  })

  test('应该显示分类筛选', async ({ page }) => {
    await expect(page.getByText('全部')).toBeVisible()
    await expect(page.getByText('流行')).toBeVisible()
    await expect(page.getByText('电子')).toBeVisible()
    await expect(page.getByText('古典')).toBeVisible()
  })

  test('应该能切换分类', async ({ page }) => {
    // 点击电子分类
    await page.getByRole('button', { name: '电子' }).click()

    // 检查按钮是否高亮
    const electronicBtn = page.getByRole('button', { name: '电子' })
    await expect(electronicBtn).toHaveClass(/bg-gradient-brand/)
  })

  test('应该能搜索音乐', async ({ page }) => {
    const searchInput = page.getByPlaceholder('搜索音乐...')
    await searchInput.fill('happy')

    // 等待搜索结果
    await page.waitForTimeout(500)
  })

  test('应该显示音乐列表或空状态', async ({ page }) => {
    // 检查是否有音乐列表或空状态提示
    const hasMusicList = await page.locator('.bg-bg-tertiary').count() > 0
    const hasEmptyState = await page.getByText('暂无音乐').isVisible().catch(() => false)

    expect(hasMusicList || hasEmptyState).toBeTruthy()
  })

  test('应该显示上传按钮', async ({ page }) => {
    await expect(page.getByRole('button', { name: /上传音乐/ })).toBeVisible()
  })
})
