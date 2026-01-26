/**
 * 组件统一导出
 */

// 错误处理
export { default as ErrorBoundary, PageErrorBoundary } from './ErrorBoundary'

// 骨架屏
export {
  Skeleton,
  SkeletonText,
  SkeletonAvatar,
  SkeletonButton,
  SkeletonCard,
  SkeletonTable,
  SkeletonTableRow,
  SkeletonList,
  SkeletonListItem,
  SkeletonVideoCard,
  SkeletonVideoGrid,
  SkeletonStatCard,
  SkeletonStatGrid,
  SkeletonPage,
  SkeletonDashboard,
  SkeletonTaskList,
  SkeletonProfile,
} from './Skeleton'

// 图片懒加载
export { default as LazyImage, LazyVideoThumbnail } from './LazyImage'

// 语言切换
export { default as LanguageSwitcher } from './LanguageSwitcher'

// Toast 通知
export { ToastProvider, useToast } from './Toast'
