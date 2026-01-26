import { test, expect } from '@playwright/test'

test.describe('数据分析', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login')
    await page.getByPlaceholder('邮箱').fill('admin@videoremix.ai')
    await page.getByPlaceholder('密码').fill('admin123')
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL('/', { timeout: 10000 })

    // 导航到数据分析
    await page.getByText('数据分析').click()
    await expect(page).toHaveURL('/analytics')
  })

  test('应该显示数据分析页面', async ({ page }) => {
    await expect(page.getByRole('heading', { name: '数据分析' })).toBeVisible()
    await expect(page.getByText('查看您的使用统计和趋势')).toBeVisible()
  })

  test('应该显示时间范围选择器', async ({ page }) => {
    await expect(page.getByRole('button', { name: '7天' })).toBeVisible()
    await expect(page.getByRole('button', { name: '30天' })).toBeVisible()
    await expect(page.getByRole('button', { name: '90天' })).toBeVisible()
  })

  test('应该能切换时间范围', async ({ page }) => {
    // 点击7天
    await page.getByRole('button', { name: '7天' }).click()

    // 检查按钮是否激活
    const btn7days = page.getByRole('button', { name: '7天' })
    await expect(btn7days).toHaveClass(/bg-gradient-brand/)
  })

  test('应该显示概览卡片', async ({ page }) => {
    // 等待数据加载
    await page.waitForTimeout(1000)

    // 检查统计卡片
    await expect(page.getByText('总任务数')).toBeVisible()
    await expect(page.getByText('完成率')).toBeVisible()
    await expect(page.getByText('视频总时长')).toBeVisible()
    await expect(page.getByText('存储使用')).toBeVisible()
  })

  test('应该显示任务趋势图表', async ({ page }) => {
    await page.waitForTimeout(1000)
    await expect(page.getByText('任务趋势')).toBeVisible()
  })

  test('应该显示任务状态分布', async ({ page }) => {
    await page.waitForTimeout(1000)
    await expect(page.getByText('任务状态分布')).toBeVisible()
    await expect(page.getByText('已完成')).toBeVisible()
    await expect(page.getByText('处理中')).toBeVisible()
    await expect(page.getByText('失败')).toBeVisible()
  })

  test('应该显示AI使用统计', async ({ page }) => {
    await page.waitForTimeout(1000)
    await expect(page.getByText('AI 使用统计')).toBeVisible()
    await expect(page.getByText('总 Token 使用')).toBeVisible()
    await expect(page.getByText('总费用')).toBeVisible()
  })

  test('应该显示快速操作', async ({ page }) => {
    await page.waitForTimeout(1000)
    await expect(page.getByText('快速操作')).toBeVisible()
    await expect(page.getByText('导出报告')).toBeVisible()
    await expect(page.getByText('清理存储')).toBeVisible()
    await expect(page.getByText('配额设置')).toBeVisible()
  })
})
