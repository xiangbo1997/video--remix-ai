import { io, Socket } from 'socket.io-client'
import { useAuthStore } from '@/stores/authStore'

class SocketService {
  private socket: Socket | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private listeners: Map<string, Set<Function>> = new Map()

  connect() {
    const token = useAuthStore.getState().token
    if (!token) {
      console.warn('No token available for WebSocket connection')
      return
    }

    if (this.socket?.connected) {
      console.log('WebSocket already connected')
      return
    }

    // 生产环境默认同源连接（经反向代理转发 /socket.io），开发环境直连后端
    const url = import.meta.env.VITE_WS_URL
      || (import.meta.env.PROD ? window.location.origin : 'http://localhost:3000')

    this.socket = io(url, {
      auth: {
        token,
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: this.maxReconnectAttempts,
    })

    this.socket.on('connect', () => {
      console.log('✅ WebSocket connected')
      this.reconnectAttempts = 0
      this.emit('connected', {})
    })

    this.socket.on('disconnect', (reason) => {
      console.log('❌ WebSocket disconnected:', reason)
      this.emit('disconnected', { reason })
    })

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error)
      this.reconnectAttempts++
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached')
        this.disconnect()
      }
    })

    // 任务相关事件
    this.socket.on('task:progress', (data) => {
      this.emit('task:progress', data)
    })

    this.socket.on('task:status', (data) => {
      this.emit('task:status', data)
    })

    this.socket.on('task:completed', (data) => {
      this.emit('task:completed', data)
    })

    this.socket.on('task:failed', (data) => {
      this.emit('task:failed', data)
    })

    // 通知事件
    this.socket.on('notification', (data) => {
      this.emit('notification', data)
    })

    // 心跳
    setInterval(() => {
      if (this.socket?.connected) {
        this.socket.emit('ping')
      }
    }, 30000)
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
      this.listeners.clear()
    }
  }

  // 订阅事件
  on(event: string, callback: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event)!.add(callback)

    // 返回取消订阅函数
    return () => {
      this.off(event, callback)
    }
  }

  // 取消订阅
  off(event: string, callback: Function) {
    const callbacks = this.listeners.get(event)
    if (callbacks) {
      callbacks.delete(callback)
      if (callbacks.size === 0) {
        this.listeners.delete(event)
      }
    }
  }

  // 触发事件
  private emit(event: string, data: any) {
    const callbacks = this.listeners.get(event)
    if (callbacks) {
      callbacks.forEach((callback) => {
        try {
          callback(data)
        } catch (error) {
          console.error(`Error in ${event} callback:`, error)
        }
      })
    }
  }

  // 发送消息
  send(event: string, data: any) {
    if (this.socket?.connected) {
      this.socket.emit(event, data)
    } else {
      console.warn('WebSocket not connected, cannot send:', event)
    }
  }

  // 检查连接状态
  isConnected(): boolean {
    return this.socket?.connected || false
  }
}

export const socketService = new SocketService()
