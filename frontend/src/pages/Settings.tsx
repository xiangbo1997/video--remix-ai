import { useState } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { authService } from '@/services/auth.service'

export default function Settings() {
  const { user, updateUser } = useAuthStore()
  const [activeTab, setActiveTab] = useState('profile')
  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [notifications, setNotifications] = useState({
    taskCompleted: true,
    taskFailed: true,
    quotaWarning: true,
    newsletter: false,
  })

  const tabs = [
    { id: 'profile', label: '个人资料', icon: '👤' },
    { id: 'security', label: '安全设置', icon: '🔒' },
    { id: 'notifications', label: '通知设置', icon: '🔔' },
    { id: 'subscription', label: '订阅管理', icon: '💎' },
    { id: 'api', label: 'API密钥', icon: '🔑' },
  ]

  const handleSaveProfile = async () => {
    if (!formData.username || formData.username.length < 3) {
      alert('用户名至少 3 个字符')
      return
    }
    setSavingProfile(true)
    try {
      const updated = await authService.updateProfile({ username: formData.username })
      updateUser({ username: updated.username })
      alert('个人资料已保存')
    } catch (error: any) {
      alert(error.message || '保存失败，请稍后重试')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async () => {
    if (!formData.currentPassword) {
      alert('请输入当前密码')
      return
    }
    if (formData.newPassword.length < 6) {
      alert('新密码至少 6 位')
      return
    }
    if (formData.newPassword !== formData.confirmPassword) {
      alert('两次输入的密码不一致')
      return
    }
    setChangingPassword(true)
    try {
      await authService.changePassword({
        currentPassword: formData.currentPassword,
        newPassword: formData.newPassword,
      })
      setFormData({ ...formData, currentPassword: '', newPassword: '', confirmPassword: '' })
      alert('密码修改成功')
    } catch (error: any) {
      alert(error.message || '密码修改失败，请检查当前密码是否正确')
    } finally {
      setChangingPassword(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text-primary mb-2">设置</h1>
        <p className="text-text-secondary">管理您的账户和偏好设置</p>
      </div>

      <div className="flex gap-6">
        {/* 侧边栏 */}
        <div className="w-64 flex-shrink-0">
          <div className="bg-bg-tertiary border border-border-primary rounded-xl p-2 space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full px-4 py-3 rounded-lg text-left transition-all ${
                  activeTab === tab.id
                    ? 'bg-gradient-brand text-white'
                    : 'text-text-secondary hover:bg-bg-primary'
                }`}
              >
                <span className="mr-3">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 内容区 */}
        <div className="flex-1">
          {activeTab === 'profile' && (
            <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
              <h2 className="text-xl font-semibold text-text-primary mb-6">个人资料</h2>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-text-primary font-medium mb-2">用户名</label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-4 py-3 bg-bg-primary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                  />
                </div>

                <div>
                  <label className="block text-text-primary font-medium mb-2">
                    邮箱 <span className="text-text-secondary text-sm font-normal">(注册后不可修改)</span>
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    disabled
                    className="w-full px-4 py-3 bg-bg-primary border border-border-primary rounded-lg text-text-secondary cursor-not-allowed opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-text-primary font-medium mb-2">头像</label>
                  <div className="flex items-center space-x-4">
                    <div className="w-20 h-20 bg-gradient-brand rounded-full flex items-center justify-center text-3xl text-white">
                      {user?.username?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <button className="px-4 py-2 border border-border-primary rounded-lg hover:border-brand-primary transition-colors text-text-primary">
                      更换头像
                    </button>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleSaveProfile}
                    disabled={savingProfile}
                    className="px-6 py-3 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {savingProfile ? '保存中...' : '保存更改'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
              <h2 className="text-xl font-semibold text-text-primary mb-6">安全设置</h2>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-text-primary font-medium mb-2">当前密码</label>
                  <input
                    type="password"
                    value={formData.currentPassword}
                    onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                    className="w-full px-4 py-3 bg-bg-primary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                  />
                </div>

                <div>
                  <label className="block text-text-primary font-medium mb-2">新密码</label>
                  <input
                    type="password"
                    value={formData.newPassword}
                    onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                    className="w-full px-4 py-3 bg-bg-primary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                  />
                </div>

                <div>
                  <label className="block text-text-primary font-medium mb-2">确认新密码</label>
                  <input
                    type="password"
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    className="w-full px-4 py-3 bg-bg-primary border border-border-primary rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleChangePassword}
                    disabled={changingPassword}
                    className="px-6 py-3 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {changingPassword ? '修改中...' : '修改密码'}
                  </button>
                </div>

                <div className="pt-6 border-t border-border-primary">
                  <h3 className="text-lg font-semibold text-text-primary mb-4">两步验证</h3>
                  <div className="flex items-center justify-between p-4 bg-bg-primary rounded-lg">
                    <div>
                      <div className="text-text-primary font-medium">启用两步验证</div>
                      <div className="text-text-secondary text-sm">增强账户安全性</div>
                    </div>
                    <button className="px-4 py-2 border border-border-primary rounded-lg hover:border-brand-primary transition-colors text-text-primary">
                      启用
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
              <h2 className="text-xl font-semibold text-text-primary mb-6">通知设置</h2>
              
              <div className="space-y-4">
                {[
                  { key: 'taskCompleted', label: '任务完成通知', desc: '任务处理完成时通知我' },
                  { key: 'taskFailed', label: '任务失败通知', desc: '任务处理失败时通知我' },
                  { key: 'quotaWarning', label: '配额警告', desc: '配额即将用完时提醒我' },
                  { key: 'newsletter', label: '新闻通讯', desc: '接收产品更新和优惠信息' },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between p-4 bg-bg-primary rounded-lg"
                  >
                    <div>
                      <div className="text-text-primary font-medium">{item.label}</div>
                      <div className="text-text-secondary text-sm">{item.desc}</div>
                    </div>
                    <button
                      onClick={() => setNotifications({ ...notifications, [item.key]: !notifications[item.key as keyof typeof notifications] })}
                      className={`w-12 h-6 rounded-full transition-colors ${
                        notifications[item.key as keyof typeof notifications]
                          ? 'bg-brand-primary'
                          : 'bg-border-primary'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 bg-white rounded-full transition-transform ${
                          notifications[item.key as keyof typeof notifications]
                            ? 'translate-x-6'
                            : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'subscription' && (
            <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
              <h2 className="text-xl font-semibold text-text-primary mb-6">订阅管理</h2>
              
              <div className="space-y-6">
                {/* 当前订阅 */}
                <div className="p-6 bg-gradient-brand rounded-xl text-white">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-2xl font-bold mb-1">
                        {user?.subscription?.plan === 'enterprise' ? '企业版' : '免费版'}
                      </div>
                      <div className="text-white/80">
                        {user?.subscription?.status === 'active' ? '有效期至 2099-12-31' : '已过期'}
                      </div>
                    </div>
                    <div className="text-5xl">💎</div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="text-white/80">月度任务</div>
                      <div className="font-semibold">999,999 / 月</div>
                    </div>
                    <div>
                      <div className="text-white/80">存储空间</div>
                      <div className="font-semibold">1000 GB</div>
                    </div>
                  </div>
                </div>

                {/* 升级选项 */}
                <div>
                  <h3 className="text-lg font-semibold text-text-primary mb-4">升级套餐</h3>
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { name: '免费版', price: '¥0', tasks: '10', storage: '1GB' },
                      { name: '专业版', price: '¥99/月', tasks: '1000', storage: '100GB' },
                      { name: '企业版', price: '¥999/月', tasks: '无限', storage: '1TB' },
                    ].map((plan) => (
                      <div
                        key={plan.name}
                        className="p-4 border border-border-primary rounded-lg hover:border-brand-primary transition-colors"
                      >
                        <div className="text-text-primary font-semibold mb-2">{plan.name}</div>
                        <div className="text-2xl font-bold text-brand-primary mb-4">{plan.price}</div>
                        <div className="space-y-2 text-sm text-text-secondary mb-4">
                          <div>✓ {plan.tasks} 任务/月</div>
                          <div>✓ {plan.storage} 存储</div>
                        </div>
                        <button className="w-full px-4 py-2 border border-border-primary rounded-lg hover:bg-brand-primary hover:text-white hover:border-brand-primary transition-all">
                          选择
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'api' && (
            <div className="bg-bg-tertiary border border-border-primary rounded-xl p-6">
              <h2 className="text-xl font-semibold text-text-primary mb-6">API密钥</h2>
              
              <div className="space-y-6">
                <div className="p-4 bg-accent-info/10 border border-accent-info/30 rounded-lg">
                  <div className="flex items-start space-x-3">
                    <div className="text-2xl">ℹ️</div>
                    <div className="text-sm text-text-secondary">
                      API密钥用于程序化访问我们的服务。请妥善保管您的密钥，不要与他人分享。
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-text-primary font-medium mb-2">API密钥</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value="sk_live_••••••••••••••••••••••••••••"
                      readOnly
                      className="flex-1 px-4 py-3 bg-bg-primary border border-border-primary rounded-lg text-text-primary"
                    />
                    <button className="px-4 py-3 border border-border-primary rounded-lg hover:border-brand-primary transition-colors text-text-primary">
                      复制
                    </button>
                    <button className="px-4 py-3 border border-border-primary rounded-lg hover:border-brand-primary transition-colors text-text-primary">
                      重新生成
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-text-primary mb-4">使用示例</h3>
                  <div className="p-4 bg-bg-primary rounded-lg font-mono text-sm text-text-secondary overflow-x-auto">
                    <div>curl -X POST https://api.videoremix.ai/v1/tasks \</div>
                    <div className="ml-4">-H "Authorization: Bearer YOUR_API_KEY" \</div>
                    <div className="ml-4">-H "Content-Type: application/json" \</div>
                    <div className="ml-4">-d '{"{"}"videoId": "...", "config": {"{"}...{"}"}{"}"}' </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
