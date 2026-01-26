/**
 * 骨架屏组件
 * 用于在数据加载时显示占位内容，提升用户体验
 */

import { ReactNode } from 'react'

interface SkeletonProps {
  className?: string
  animate?: boolean
}

// 基础骨架元素
export function Skeleton({ className = '', animate = true }: SkeletonProps) {
  return (
    <div
      className={`bg-bg-tertiary rounded ${animate ? 'animate-pulse' : ''} ${className}`}
    />
  )
}

// 文本骨架
export function SkeletonText({
  lines = 1,
  className = '',
}: {
  lines?: number
  className?: string
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={`h-4 ${i === lines - 1 && lines > 1 ? 'w-3/4' : 'w-full'}`}
        />
      ))}
    </div>
  )
}

// 头像骨架
export function SkeletonAvatar({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
  }

  return <Skeleton className={`rounded-full ${sizeClasses[size]} ${className}`} />
}

// 按钮骨架
export function SkeletonButton({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizeClasses = {
    sm: 'h-8 w-20',
    md: 'h-10 w-24',
    lg: 'h-12 w-32',
  }

  return <Skeleton className={`rounded-lg ${sizeClasses[size]} ${className}`} />
}

// 卡片骨架
export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-bg-tertiary border border-border-primary rounded-xl p-6 ${className}`}>
      <div className="flex items-center space-x-4 mb-4">
        <SkeletonAvatar size="lg" />
        <div className="flex-1">
          <Skeleton className="h-4 w-1/3 mb-2" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <SkeletonText lines={3} />
      <div className="flex gap-2 mt-4">
        <SkeletonButton size="sm" />
        <SkeletonButton size="sm" />
      </div>
    </div>
  )
}

// 表格行骨架
export function SkeletonTableRow({
  columns = 4,
  className = '',
}: {
  columns?: number
  className?: string
}) {
  return (
    <tr className={className}>
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <Skeleton className="h-4 w-full" />
        </td>
      ))}
    </tr>
  )
}

// 表格骨架
export function SkeletonTable({
  rows = 5,
  columns = 4,
  className = '',
}: {
  rows?: number
  columns?: number
  className?: string
}) {
  return (
    <div className={`bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden ${className}`}>
      <table className="w-full">
        <thead>
          <tr className="border-b border-border-primary">
            {Array.from({ length: columns }).map((_, i) => (
              <th key={i} className="px-4 py-3 text-left">
                <Skeleton className="h-4 w-20" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, i) => (
            <SkeletonTableRow key={i} columns={columns} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

// 列表项骨架
export function SkeletonListItem({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center space-x-4 p-4 ${className}`}>
      <SkeletonAvatar />
      <div className="flex-1">
        <Skeleton className="h-4 w-1/3 mb-2" />
        <Skeleton className="h-3 w-2/3" />
      </div>
      <Skeleton className="h-8 w-16 rounded-lg" />
    </div>
  )
}

// 列表骨架
export function SkeletonList({
  items = 5,
  className = '',
}: {
  items?: number
  className?: string
}) {
  return (
    <div className={`bg-bg-tertiary border border-border-primary rounded-xl divide-y divide-border-primary ${className}`}>
      {Array.from({ length: items }).map((_, i) => (
        <SkeletonListItem key={i} />
      ))}
    </div>
  )
}

// 视频卡片骨架
export function SkeletonVideoCard({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden ${className}`}>
      <Skeleton className="aspect-video w-full" />
      <div className="p-4">
        <Skeleton className="h-5 w-3/4 mb-2" />
        <Skeleton className="h-4 w-1/2 mb-3" />
        <div className="flex justify-between items-center">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
    </div>
  )
}

// 视频网格骨架
export function SkeletonVideoGrid({
  items = 6,
  className = '',
}: {
  items?: number
  className?: string
}) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${className}`}>
      {Array.from({ length: items }).map((_, i) => (
        <SkeletonVideoCard key={i} />
      ))}
    </div>
  )
}

// 统计卡片骨架
export function SkeletonStatCard({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-bg-tertiary border border-border-primary rounded-xl p-6 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-8 rounded-lg" />
      </div>
      <Skeleton className="h-8 w-24 mb-2" />
      <Skeleton className="h-3 w-16" />
    </div>
  )
}

// 统计网格骨架
export function SkeletonStatGrid({
  items = 4,
  className = '',
}: {
  items?: number
  className?: string
}) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 ${className}`}>
      {Array.from({ length: items }).map((_, i) => (
        <SkeletonStatCard key={i} />
      ))}
    </div>
  )
}

// 页面骨架包装器
export function SkeletonPage({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`animate-pulse ${className}`}>
      {children}
    </div>
  )
}

// 仪表盘骨架
export function SkeletonDashboard() {
  return (
    <SkeletonPage>
      <div className="mb-8">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-64" />
      </div>
      <SkeletonStatGrid className="mb-8" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </SkeletonPage>
  )
}

// 任务列表骨架
export function SkeletonTaskList() {
  return (
    <SkeletonPage>
      <div className="flex justify-between items-center mb-8">
        <div>
          <Skeleton className="h-8 w-32 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
        <SkeletonButton size="lg" />
      </div>
      <SkeletonTable rows={8} columns={5} />
    </SkeletonPage>
  )
}

// 个人资料骨架
export function SkeletonProfile() {
  return (
    <SkeletonPage className="max-w-4xl mx-auto">
      <div className="bg-bg-tertiary border border-border-primary rounded-xl overflow-hidden mb-6">
        <Skeleton className="h-32 w-full" />
        <div className="px-6 pb-6">
          <div className="flex items-end -mt-16 mb-4">
            <Skeleton className="w-32 h-32 rounded-full border-4 border-bg-tertiary" />
            <div className="ml-4 mb-2">
              <Skeleton className="h-6 w-32 mb-2" />
              <Skeleton className="h-4 w-48" />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonStatCard key={i} />
            ))}
          </div>
        </div>
      </div>
      <SkeletonCard className="mb-6" />
      <SkeletonCard />
    </SkeletonPage>
  )
}
