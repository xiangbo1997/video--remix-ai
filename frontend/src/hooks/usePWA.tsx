/**
 * PWA 相关 Hook
 * 处理 Service Worker 更新、安装提示等
 */

import { useState, useEffect, useCallback } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface PWAState {
  // 是否可以安装
  canInstall: boolean
  // 是否已安装
  isInstalled: boolean
  // 是否有更新
  hasUpdate: boolean
  // 是否离线
  isOffline: boolean
}

export function usePWA() {
  const [state, setState] = useState<PWAState>({
    canInstall: false,
    isInstalled: false,
    hasUpdate: false,
    isOffline: !navigator.onLine,
  })

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)

  // 检查是否已安装
  useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    const isIOSStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true

    setState((prev) => ({
      ...prev,
      isInstalled: isStandalone || isIOSStandalone,
    }))
  }, [])

  // 监听安装提示事件
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setState((prev) => ({ ...prev, canInstall: true }))
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [])

  // 监听安装完成事件
  useEffect(() => {
    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setState((prev) => ({
        ...prev,
        canInstall: false,
        isInstalled: true,
      }))
    }

    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  // 监听网络状态
  useEffect(() => {
    const handleOnline = () => {
      setState((prev) => ({ ...prev, isOffline: false }))
    }

    const handleOffline = () => {
      setState((prev) => ({ ...prev, isOffline: true }))
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // 注册 Service Worker 并监听更新
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((reg) => {
        setRegistration(reg)

        // 监听更新
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setState((prev) => ({ ...prev, hasUpdate: true }))
              }
            })
          }
        })
      })

      // 监听控制器变化（更新后刷新）
      let refreshing = false
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true
          window.location.reload()
        }
      })
    }
  }, [])

  // 触发安装
  const install = useCallback(async () => {
    if (!deferredPrompt) return false

    try {
      await deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice

      if (outcome === 'accepted') {
        setDeferredPrompt(null)
        setState((prev) => ({ ...prev, canInstall: false }))
        return true
      }
      return false
    } catch (error) {
      console.error('PWA install error:', error)
      return false
    }
  }, [deferredPrompt])

  // 应用更新
  const applyUpdate = useCallback(() => {
    if (registration?.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' })
    }
  }, [registration])

  // 检查更新
  const checkForUpdate = useCallback(async () => {
    if (registration) {
      try {
        await registration.update()
      } catch (error) {
        console.error('Update check failed:', error)
      }
    }
  }, [registration])

  return {
    ...state,
    install,
    applyUpdate,
    checkForUpdate,
  }
}

// PWA 更新提示组件
export function PWAUpdatePrompt() {
  const { hasUpdate, applyUpdate } = usePWA()

  if (!hasUpdate) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-bg-tertiary border border-border-primary rounded-xl p-4 shadow-lg max-w-sm">
      <div className="flex items-start gap-3">
        <div className="text-2xl">🔄</div>
        <div className="flex-1">
          <h4 className="text-text-primary font-medium mb-1">有新版本可用</h4>
          <p className="text-text-secondary text-sm mb-3">
            应用已更新，刷新页面以获取最新功能。
          </p>
          <div className="flex gap-2">
            <button
              onClick={applyUpdate}
              className="px-4 py-1.5 bg-gradient-brand text-white text-sm rounded-lg hover:opacity-90 transition-opacity"
            >
              立即更新
            </button>
            <button
              onClick={() => {}}
              className="px-4 py-1.5 text-text-secondary text-sm hover:text-text-primary transition-colors"
            >
              稍后
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// 离线提示组件
export function OfflineIndicator() {
  const { isOffline } = usePWA()

  if (!isOffline) return null

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-accent-warning text-white text-center py-2 text-sm">
      📡 您当前处于离线状态，部分功能可能不可用
    </div>
  )
}

// 安装提示组件
export function InstallPrompt() {
  const { canInstall, install, isInstalled } = usePWA()
  const [dismissed, setDismissed] = useState(false)

  if (!canInstall || isInstalled || dismissed) return null

  return (
    <div className="fixed bottom-4 left-4 z-50 bg-bg-tertiary border border-border-primary rounded-xl p-4 shadow-lg max-w-sm">
      <button
        onClick={() => setDismissed(true)}
        className="absolute top-2 right-2 text-text-secondary hover:text-text-primary"
      >
        ✕
      </button>
      <div className="flex items-start gap-3">
        <div className="text-2xl">📱</div>
        <div className="flex-1">
          <h4 className="text-text-primary font-medium mb-1">安装应用</h4>
          <p className="text-text-secondary text-sm mb-3">
            将 Video Remix AI 安装到您的设备，获得更好的体验。
          </p>
          <button
            onClick={install}
            className="px-4 py-1.5 bg-gradient-brand text-white text-sm rounded-lg hover:opacity-90 transition-opacity"
          >
            安装
          </button>
        </div>
      </div>
    </div>
  )
}
