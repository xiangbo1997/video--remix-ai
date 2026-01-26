import { test, expect } from '@playwright/test'

test.describe('个人资料', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/', { timeout: 10000 })

    // 通过用户菜单导航到个人资料
    await page.locator('button:has-text("admin")').click()
    await page.getByText('👤 个人资料').click()
    await expect(page).toHaveURL('/profile')
  })

  test('应该显示个人资料页面', async ({ page }) => {
    // 检查用户名显示
    await expect(page.getByRole('heading', { name: 'admin' })).toBeVisible()
  })

  test('应该显示用户头像区域', async ({ page }) => {
    // 检查头像区域
    const avatarArea = page.locator('.w-32.h-32')
    await expect(avatarArea).toBeVisible()
  })

  test('应该显示编辑资料按钮', async ({ page }) => {
    await expect(page.getByRole('button', { name: '编辑资料' })).toBeVisible()
  })

  test('应该能打开编辑表单', async ({ page }) => {
    // 点击编辑资料
    await page.getByRole('button', { name: '编辑资料' }).click()

    // 检查表单是否显示
    await expect(page.getByLabel('用户名')).toBeVisible()
    await expect(page.getByLabel('邮箱')).toBeVisible()
    await expect(page.getByRole('button', { name: '保存更改' })).toBeVisible()
  })

  test('应该能取消编辑', async ({ page }) => {
    // 点击编辑资料
    await page.getByRole('button', { name: '编辑资料' }).click()

    // 点击取消
    await page.getByRole('button', { name: '取消' }).click()

    // 表单应该隐藏
    await expect(page.getByRole('button', { name: '编辑资料' })).toBeVisible()
  })

  test('应该显示统计数据', async ({ page }) => {
    await page.waitForTimeout(1000)

    // 检查统计卡片
    await expect(page.getByText('总任务')).toBeVisible()
    await expect(page.getByText('视频数')).toBeVisible()
    await expect(page.getByText('完成率')).toBeVisible()
    await expect(page.getByText('已用存储')).toBeVisible()
  })

  test('应该显示订阅信息', async ({ page }) => {
    await page.waitForTimeout(1000)

    await expect(page.getByText('订阅信息')).toBeVisible()
    await expect(page.getByText('月度任务')).toBeVisible()
    await expect(page.getByText('存储空间')).toBeVisible()
  })

  test('应该显示功能权限', async ({ page }) => {
    await page.waitForTimeout(1000)

    await expect(page.getByText('功能权限')).toBeVisible()
    await expect(page.getByText('无水印导出')).toBeVisible()
    await expect(page.getByText('优先处理')).toBeVisible()
    await expect(page.getByText('自定义模板')).toBeVisible()
    await expect(page.getByText('API 访问')).toBeVisible()
  })

  test('应该显示账户信息', async ({ page }) => {
    await expect(page.getByText('账户信息')).toBeVisible()
    await expect(page.getByText('账户ID')).toBeVisible()
    await expect(page.getByText('注册时间')).toBeVisible()
    await expect(page.getByText('最后登录')).toBeVisible()
  })

  test('应该显示危险操作区域', async ({ page }) => {
    await expect(page.getByText('危险操作')).toBeVisible()
    await expect(page.getByRole('button', { name: '导出数据' })).toBeVisible()
    await expect(page.getByRole('button', { name: '注销账户' })).toBeVisible()
  })

  test('应该有升级/管理订阅链接', async ({ page }) => {
    await page.waitForTimeout(1000)

    // 检查订阅管理链接
    const subscriptionLink = page.locator('a[href="/subscription"]')
    await expect(subscriptionLink).toBeVisible()
  })
})
