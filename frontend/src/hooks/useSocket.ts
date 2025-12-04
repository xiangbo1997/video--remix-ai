import { useEffect, useCallback } from 'react'
import { socketService } from '@/services/socket.service'
import { useAuthStore } from '@/stores/authStore'

export function useSocket() {
  const { isAuthenticated } = useAuthStore()

  useEffect(() => {
    if (isAuthenticated) {
      socketService.connect()
    }

    return () => {
      if (!isAuthenticated) {
        socketService.disconnect()
      }
    }
  }, [isAuthenticated])

  const on = useCallback((event: string, callback: Function) => {
    return socketService.on(event, callback)
  }, [])

  const send = useCallback((event: string, data: any) => {
    socketService.send(event, data)
  }, [])

  const isConnected = useCallback(() => {
    return socketService.isConnected()
  }, [])

  return {
    on,
    send,
    isConnected,
  }
}

// 任务进度Hook
export function useTaskProgress(taskId: string | undefined, onProgress?: (data: any) => void) {
  const { on } = useSocket()

  useEffect(() => {
    if (!taskId || !onProgress) return

    const unsubscribe = on('task:progress', (data: any) => {
      if (data.taskId === taskId) {
        onProgress(data.progress)
      }
    })

    return unsubscribe
  }, [taskId, onProgress, on])
}

// 任务状态Hook
export function useTaskStatus(taskId: string | undefined, onStatusChange?: (data: any) => void) {
  const { on } = useSocket()

  useEffect(() => {
    if (!taskId || !onStatusChange) return

    const unsubscribe = on('task:status', (data: any) => {
      if (data.taskId === taskId) {
        onStatusChange(data)
      }
    })

    return unsubscribe
  }, [taskId, onStatusChange, on])
}

// 通知Hook
export function useNotification(onNotification?: (data: any) => void) {
  const { on } = useSocket()

  useEffect(() => {
    if (!onNotification) return

    const unsubscribe = on('notification', onNotification)
    return unsubscribe
  }, [onNotification, on])
}
