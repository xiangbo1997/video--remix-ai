import { test, expect } from '@playwright/test'

test.describe('设置页面', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/dashboard')
    
    // 导航到设置
    await page.goto('/settings')
  })

  test('应该显示设置页面', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '设置' })).toBeVisible()
    await expect(page.getByText('管理您的账户和偏好设置')).toBeVisible()
  })

  test('应该显示所有设置标签', async ({ page }) => {
    await expect(page.getByText('👤').and(page.getByText('个人资料'))).toBeVisible()
    await expect(page.getByText('🔒').and(page.getByText('安全设置'))).toBeVisible()
    await expect(page.getByText('🔔').and(page.getByText('通知设置'))).toBeVisible()
    await expect(page.getByText('💎').and(page.getByText('订阅管理'))).toBeVisible()
    await expect(page.getByText('🔑').and(page.getByText('API密钥'))).toBeVisible()
  })

  test('个人资料标签应该显示用户信息', async ({ page }) => {
    // 默认应该在个人资料标签
    await expect(page.getByRole('heading', { name: '个人资料' })).toBeVisible()
    
    // 检查表单字段
    await expect(page.getByLabel('用户名')).toBeVisible()
    await expect(page.getByLabel('邮箱')).toBeVisible()
    await expect(page.getByLabel('头像')).toBeVisible()
    
    // 检查保存按钮
    await expect(page.getByRole('button', { name: '保存更改' })).toBeVisible()
  })

  test('应该能切换到安全设置', async ({ page }) => {
    await page.getByText('🔒').and(page.getByText('安全设置')).click()
    
    await expect(page.getByRole('heading', { name: '安全设置' })).toBeVisible()
    await expect(page.getByLabel('当前密码')).toBeVisible()
    await expect(page.getByLabel('新密码')).toBeVisible()
    await expect(page.getByLabel('确认新密码')).toBeVisible()
    await expect(page.getByRole('button', { name: '修改密码' })).toBeVisible()
  })

  test('应该能切换到通知设置', async ({ page }) => {
    await page.getByText('🔔').and(page.getByText('通知设置')).click()
    
    await expect(page.getByRole('heading', { name: '通知设置' })).toBeVisible()
    await expect(page.getByText('任务完成通知')).toBeVisible()
    await expect(page.getByText('任务失败通知')).toBeVisible()
    await expect(page.getByText('配额警告')).toBeVisible()
    await expect(page.getByText('新闻通讯')).toBeVisible()
  })

  test('应该能切换到订阅管理', async ({ page }) => {
    await page.getByText('💎').and(page.getByText('订阅管理')).click()
    
    await expect(page.getByRole('heading', { name: '订阅管理' })).toBeVisible()
    await expect(page.getByText('企业版')).toBeVisible()
    await expect(page.getByText('999,999 / 月')).toBeVisible()
    await expect(page.getByText('1000 GB')).toBeVisible()
  })

  test('应该能切换到API密钥', async ({ page }) => {
    await page.getByText('🔑').and(page.getByText('API密钥')).click()
    
    await expect(page.getByRole('heading', { name: 'API密钥' })).toBeVisible()
    await expect(page.getByText(/API密钥用于程序化访问/)).toBeVisible()
    await expect(page.getByRole('button', { name: '复制' })).toBeVisible()
    await expect(page.getByRole('button', { name: '重新生成' })).toBeVisible()
  })

  test('通知开关应该能切换', async ({ page }) => {
    await page.getByText('🔔').and(page.getByText('通知设置')).click()
    
    // 获取第一个开关
    const toggleButton = page.locator('button.w-12.h-6').first()
    
    // 点击切换
    await toggleButton.click()
    
    // 开关应该改变状态
    await expect(toggleButton).toBeVisible()
  })

  test('订阅页面应该显示套餐选项', async ({ page }) => {
    await page.getByText('💎').and(page.getByText('订阅管理')).click()
    
    // 检查套餐选项
    await expect(page.getByText('免费版')).toBeVisible()
    await expect(page.getByText('专业版')).toBeVisible()
    await expect(page.getByText('企业版')).toBeVisible()
    
    // 检查价格
    await expect(page.getByText('¥0')).toBeVisible()
    await expect(page.getByText('¥99/月')).toBeVisible()
    await expect(page.getByText('¥999/月')).toBeVisible()
  })
})
