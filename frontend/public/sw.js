// 自毁 Service Worker（占据旧的 /sw.js 注册地址）
// 背景：旧版 sw.js 曾被 Cloudflare 按 immutable 长期缓存，导致老客户端
// 永远拿不到新版本。新 SW 已改名 sw-v2.js。此文件的唯一职责：
// 老客户端一旦拉到它，立即清空全部缓存、解除旧注册并重载页面，
// 让页面回到网络加载并注册新的 sw-v2.js。请勿删除此文件。
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.map((key) => caches.delete(key)))
      await self.registration.unregister()
      const clients = await self.clients.matchAll({ type: 'window' })
      clients.forEach((client) => client.navigate(client.url))
    })()
  )
})
