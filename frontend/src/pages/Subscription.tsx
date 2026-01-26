import { useState, useEffect } from 'react'
import { subscriptionService, SubscriptionPlan, CurrentSubscriptionResponse } from '@/services/subscription.service'

export default function Subscription() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [currentSub, setCurrentSub] = useState<CurrentSubscriptionResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly')
  const [processing, setProcessing] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [plansData, subData] = await Promise.all([
        subscriptionService.getPlans(),
        subscriptionService.getCurrentSubscription(),
      ])
      setPlans(plansData)
      setCurrentSub(subData)
    } catch (error) {
      console.error('Failed to load subscription data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubscribe = async (plan: SubscriptionPlan) => {
    if (processing) return

    if (currentSub?.plan?.code === plan.code) {
      alert('您已订阅此计划')
      return
    }

    const action = currentSub?.isFreePlan ? '订阅' : '变更为'
    if (!confirm(`确定要${action} ${plan.name} 吗？`)) return

    setProcessing(true)
    try {
      if (currentSub?.isFreePlan) {
        await subscriptionService.createSubscription({
          planId: plan._id,
          billingCycle,
        })
      } else {
        await subscriptionService.changeSubscription({
          planId: plan._id,
          billingCycle,
        })
      }
      alert('订阅成功！')
      loadData()
    } catch (error: any) {
      alert(error.message || '订阅失败')
    } finally {
      setProcessing(false)
    }
  }

  const handleCancel = async () => {
    if (!confirm('确定要取消订阅吗？取消后将在当前周期结束时降级为免费版。')) return

    setProcessing(true)
    try {
      await subscriptionService.cancelSubscription('用户主动取消')
      alert('订阅已取消')
      loadData()
    } catch (error: any) {
      alert(error.message || '取消失败')
    } finally {
      setProcessing(false)
    }
  }

  const getPrice = (plan: SubscriptionPlan) => {
    const price = billingCycle === 'yearly' ? plan.price.yearly : plan.price.monthly
    if (price === 0) return '免费'
    return `¥${price}/${billingCycle === 'yearly' ? '年' : '月'}`
  }

  const getSavings = (plan: SubscriptionPlan) => {
    if (plan.price.monthly === 0) return null
    const yearlyMonthly = plan.price.yearly / 12
    const savings = Math.round((1 - yearlyMonthly / plan.price.monthly) * 100)
    return savings > 0 ? savings : null
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="animate-pulse space-y-8">
          <div className="h-10 bg-bg-tertiary rounded w-1/3" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-96 bg-bg-tertiary rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-text-primary mb-2">订阅计划</h1>
        <p className="text-text-secondary">选择适合您的计划，解锁更多功能</p>

        {/* 当前订阅状态 */}
        {currentSub && !currentSub.isFreePlan && (
          <div className="mt-4 inline-block px-4 py-2 bg-brand-primary/10 border border-brand-primary rounded-lg">
            <span className="text-brand-primary">
              当前订阅: {currentSub.plan?.name} ({currentSub.subscription?.billingCycle === 'yearly' ? '年付' : '月付'})
            </span>
          </div>
        )}
      </div>

      {/* 计费周期切换 */}
      <div className="flex justify-center mb-8">
        <div className="bg-bg-tertiary rounded-lg p-1 flex">
          <button
            onClick={() => setBillingCycle('monthly')}
            className={`px-6 py-2 rounded-lg transition-all ${
              billingCycle === 'monthly'
                ? 'bg-gradient-brand text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            月付
          </button>
          <button
            onClick={() => setBillingCycle('yearly')}
            className={`px-6 py-2 rounded-lg transition-all ${
              billingCycle === 'yearly'
                ? 'bg-gradient-brand text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            年付 <span className="text-accent-success text-xs">省20%</span>
          </button>
        </div>
      </div>

      {/* 计划卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans.map((plan) => {
          const isCurrentPlan = currentSub?.plan?.code === plan.code
          const savings = getSavings(plan)

          return (
            <div
              key={plan._id}
              className={`relative bg-bg-tertiary border rounded-xl p-6 transition-all ${
                isCurrentPlan
                  ? 'border-brand-primary ring-2 ring-brand-primary/20'
                  : plan.code === 'pro'
                  ? 'border-accent-warning'
                  : 'border-border-primary hover:border-brand-primary/50'
              }`}
            >
              {/* 推荐标签 */}
              {plan.code === 'pro' && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-accent-warning text-white text-xs rounded-full">
                  推荐
                </div>
              )}

              {/* 当前计划标签 */}
              {isCurrentPlan && (
                <div className="absolute -top-3 right-4 px-3 py-1 bg-brand-primary text-white text-xs rounded-full">
                  当前
                </div>
              )}

              <div className="text-center mb-6">
                <h3 className="text-xl font-bold text-text-primary mb-2">{plan.name}</h3>
                <p className="text-text-secondary text-sm mb-4">{plan.description}</p>
                <div className="text-3xl font-bold text-text-primary">
                  {getPrice(plan)}
                </div>
                {billingCycle === 'yearly' && savings && (
                  <div className="text-accent-success text-sm mt-1">
                    节省 {savings}%
                  </div>
                )}
              </div>

              {/* 功能列表 */}
              <ul className="space-y-3 mb-6">
                <li className="flex items-center text-sm">
                  <span className="text-accent-success mr-2">✓</span>
                  <span className="text-text-secondary">
                    {plan.limits.monthlyTasks === -1 ? '无限' : plan.limits.monthlyTasks} 任务/月
                  </span>
                </li>
                <li className="flex items-center text-sm">
                  <span className="text-accent-success mr-2">✓</span>
                  <span className="text-text-secondary">
                    最长 {plan.limits.maxVideoDuration} 分钟视频
                  </span>
                </li>
                <li className="flex items-center text-sm">
                  <span className="text-accent-success mr-2">✓</span>
                  <span className="text-text-secondary">
                    {plan.limits.maxStorageGb} GB 存储空间
                  </span>
                </li>
                <li className="flex items-center text-sm">
                  <span className={plan.limits.watermarkFree ? 'text-accent-success' : 'text-text-secondary'} >
                    {plan.limits.watermarkFree ? '✓' : '✗'}
                  </span>
                  <span className={`ml-2 ${plan.limits.watermarkFree ? 'text-text-secondary' : 'text-text-secondary/50'}`}>
                    无水印导出
                  </span>
                </li>
                <li className="flex items-center text-sm">
                  <span className={plan.limits.priorityProcessing ? 'text-accent-success' : 'text-text-secondary'}>
                    {plan.limits.priorityProcessing ? '✓' : '✗'}
                  </span>
                  <span className={`ml-2 ${plan.limits.priorityProcessing ? 'text-text-secondary' : 'text-text-secondary/50'}`}>
                    优先处理
                  </span>
                </li>
                <li className="flex items-center text-sm">
                  <span className={plan.limits.apiAccess ? 'text-accent-success' : 'text-text-secondary'}>
                    {plan.limits.apiAccess ? '✓' : '✗'}
                  </span>
                  <span className={`ml-2 ${plan.limits.apiAccess ? 'text-text-secondary' : 'text-text-secondary/50'}`}>
                    API 访问
                  </span>
                </li>
              </ul>

              {/* 操作按钮 */}
              {isCurrentPlan ? (
                <button
                  onClick={handleCancel}
                  disabled={processing || plan.code === 'free'}
                  className="w-full py-3 border border-border-primary rounded-lg text-text-secondary hover:border-accent-error hover:text-accent-error transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {plan.code === 'free' ? '当前计划' : '取消订阅'}
                </button>
              ) : (
                <button
                  onClick={() => handleSubscribe(plan)}
                  disabled={processing}
                  className={`w-full py-3 rounded-lg transition-all disabled:opacity-50 ${
                    plan.code === 'pro'
                      ? 'bg-gradient-brand text-white hover:opacity-90'
                      : 'border border-brand-primary text-brand-primary hover:bg-brand-primary/10'
                  }`}
                >
                  {processing ? '处理中...' : plan.price.monthly === 0 ? '免费使用' : '立即订阅'}
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* 功能对比表 */}
      <div className="mt-16">
        <h2 className="text-2xl font-bold text-text-primary text-center mb-8">功能对比</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border-primary">
                <th className="text-left py-4 px-4 text-text-primary">功能</th>
                {plans.map((plan) => (
                  <th key={plan._id} className="text-center py-4 px-4 text-text-primary">
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border-primary">
                <td className="py-4 px-4 text-text-secondary">月任务数</td>
                {plans.map((plan) => (
                  <td key={plan._id} className="text-center py-4 px-4 text-text-primary">
                    {plan.limits.monthlyTasks === -1 ? '无限' : plan.limits.monthlyTasks}
                  </td>
                ))}
              </tr>
              <tr className="border-b border-border-primary">
                <td className="py-4 px-4 text-text-secondary">最大视频时长</td>
                {plans.map((plan) => (
                  <td key={plan._id} className="text-center py-4 px-4 text-text-primary">
                    {plan.limits.maxVideoDuration} 分钟
                  </td>
                ))}
              </tr>
              <tr className="border-b border-border-primary">
                <td className="py-4 px-4 text-text-secondary">存储空间</td>
                {plans.map((plan) => (
                  <td key={plan._id} className="text-center py-4 px-4 text-text-primary">
                    {plan.limits.maxStorageGb} GB
                  </td>
                ))}
              </tr>
              <tr className="border-b border-border-primary">
                <td className="py-4 px-4 text-text-secondary">输出格式</td>
                {plans.map((plan) => (
                  <td key={plan._id} className="text-center py-4 px-4 text-text-primary">
                    {plan.limits.outputFormats.length} 种
                  </td>
                ))}
              </tr>
              <tr className="border-b border-border-primary">
                <td className="py-4 px-4 text-text-secondary">AI 模型</td>
                {plans.map((plan) => (
                  <td key={plan._id} className="text-center py-4 px-4 text-text-primary">
                    {plan.limits.aiModels.length} 种
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* FAQ */}
      <div className="mt-16">
        <h2 className="text-2xl font-bold text-text-primary text-center mb-8">常见问题</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
            <h3 className="text-text-primary font-semibold mb-2">可以随时取消订阅吗？</h3>
            <p className="text-text-secondary text-sm">
              是的，您可以随时取消订阅。取消后，您仍可使用付费功能直到当前计费周期结束。
            </p>
          </div>
          <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
            <h3 className="text-text-primary font-semibold mb-2">支持哪些支付方式？</h3>
            <p className="text-text-secondary text-sm">
              我们支持支付宝、微信支付和信用卡支付。企业版还支持对公转账。
            </p>
          </div>
          <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
            <h3 className="text-text-primary font-semibold mb-2">升级后原有数据会保留吗？</h3>
            <p className="text-text-secondary text-sm">
              是的，升级或降级不会影响您已有的视频和任务数据。
            </p>
          </div>
          <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
            <h3 className="text-text-primary font-semibold mb-2">有试用期吗？</h3>
            <p className="text-text-secondary text-sm">
              新用户可以免费试用专业版 7 天，体验全部功能。
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
