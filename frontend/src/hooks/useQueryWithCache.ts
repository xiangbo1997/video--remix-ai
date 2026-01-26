/**
 * 带缓存的数据查询 Hook
 * 封装 React Query 的常用模式，提供统一的缓存策略
 */

import { useQuery, useMutation, useQueryClient, UseQueryOptions } from '@tanstack/react-query'

// 缓存时间常量
export const CACHE_TIME = {
  SHORT: 1 * 60 * 1000, // 1分钟
  MEDIUM: 5 * 60 * 1000, // 5分钟
  LONG: 30 * 60 * 1000, // 30分钟
  VERY_LONG: 60 * 60 * 1000, // 1小时
} as const

// 查询键工厂
export const queryKeys = {
  // 任务相关
  tasks: {
    all: ['tasks'] as const,
    lists: () => [...queryKeys.tasks.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.tasks.lists(), filters] as const,
    details: () => [...queryKeys.tasks.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.tasks.details(), id] as const,
  },
  // 视频相关
  videos: {
    all: ['videos'] as const,
    lists: () => [...queryKeys.videos.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.videos.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.videos.all, 'detail', id] as const,
  },
  // 模板相关
  templates: {
    all: ['templates'] as const,
    lists: () => [...queryKeys.templates.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.templates.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.templates.all, 'detail', id] as const,
  },
  // 音乐相关
  music: {
    all: ['music'] as const,
    lists: () => [...queryKeys.music.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.music.lists(), filters] as const,
  },
  // 用户相关
  user: {
    all: ['user'] as const,
    profile: () => [...queryKeys.user.all, 'profile'] as const,
    subscription: () => [...queryKeys.user.all, 'subscription'] as const,
  },
  // 分析相关
  analytics: {
    all: ['analytics'] as const,
    usage: () => [...queryKeys.analytics.all, 'usage'] as const,
    daily: (days: number) => [...queryKeys.analytics.all, 'daily', days] as const,
  },
  // AI 模型相关
  aiModels: {
    all: ['ai-models'] as const,
    list: () => [...queryKeys.aiModels.all, 'list'] as const,
  },
}

// 通用查询 Hook
export function useCachedQuery<TData>(
  queryKey: readonly unknown[],
  queryFn: () => Promise<TData>,
  options?: Omit<UseQueryOptions<TData, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey,
    queryFn,
    staleTime: CACHE_TIME.MEDIUM,
    ...options,
  })
}

// 带乐观更新的 Mutation Hook
export function useOptimisticMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options: {
    queryKey: readonly unknown[]
    onMutate?: (variables: TVariables) => TData | undefined
    onSuccess?: (data: TData, variables: TVariables) => void
    onError?: (error: Error, variables: TVariables, context: TData | undefined) => void
  }
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onMutate: async (variables) => {
      // 取消正在进行的查询
      await queryClient.cancelQueries({ queryKey: options.queryKey })

      // 保存之前的数据
      const previousData = queryClient.getQueryData<TData>(options.queryKey)

      // 乐观更新
      if (options.onMutate) {
        const newData = options.onMutate(variables)
        if (newData) {
          queryClient.setQueryData(options.queryKey, newData)
        }
      }

      return previousData
    },
    onError: (error, variables, context) => {
      // 回滚到之前的数据
      if (context) {
        queryClient.setQueryData(options.queryKey, context)
      }
      options.onError?.(error, variables, context)
    },
    onSuccess: (data, variables) => {
      options.onSuccess?.(data, variables)
    },
    onSettled: () => {
      // 重新获取数据
      queryClient.invalidateQueries({ queryKey: options.queryKey })
    },
  })
}

// 预取数据 Hook
export function usePrefetch() {
  const queryClient = useQueryClient()

  return {
    prefetch: <TData>(
      queryKey: readonly unknown[],
      queryFn: () => Promise<TData>,
      staleTime = CACHE_TIME.MEDIUM
    ) => {
      queryClient.prefetchQuery({
        queryKey,
        queryFn,
        staleTime,
      })
    },
  }
}

// 使缓存失效
export function useInvalidateQueries() {
  const queryClient = useQueryClient()

  return {
    invalidate: (queryKey: readonly unknown[]) => {
      queryClient.invalidateQueries({ queryKey })
    },
    invalidateAll: () => {
      queryClient.invalidateQueries()
    },
  }
}
