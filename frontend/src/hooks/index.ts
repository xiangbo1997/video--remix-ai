/**
 * Hooks 统一导出
 */

// 数据查询
export { useCachedQuery, useOptimisticMutation, usePrefetch, useInvalidateQueries, queryKeys, CACHE_TIME } from './useQueryWithCache'

// 防抖节流
export { useDebounce, useDebouncedCallback, useThrottle, useThrottledCallback } from './useDebounce'

// 国际化
export { useLocale } from './useLocale'

// PWA
export { usePWA, PWAUpdatePrompt, OfflineIndicator, InstallPrompt } from './usePWA.js'

// WebSocket
export { useSocket } from './useSocket'
