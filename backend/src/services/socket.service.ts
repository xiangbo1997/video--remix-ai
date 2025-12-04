import { Server as SocketIOServer, Socket } from 'socket.io'
import { Server as HTTPServer } from 'http'
import { verifyToken } from '../utils/jwt'
import { logger } from '../utils/logger'

interface AuthenticatedSocket extends Socket {
  userId?: string
}

class SocketService {
  private io: SocketIOServer | null = null
  private userSockets: Map<string, Set<string>> = new Map()

  initialize(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: [
          'http://localhost:5173',
          'http://localhost:5174',
          'http://127.0.0.1:5173',
          'http://127.0.0.1:5174',
        ],
        credentials: true,
      },
    })

    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '')
        
        if (!token) {
          return next(new Error('Authentication error'))
        }

        const decoded = verifyToken(token)
        socket.userId = decoded.userId
        next()
      } catch (error) {
        next(new Error('Authentication error'))
      }
    })

    this.io.on('connection', (socket: AuthenticatedSocket) => {
      const userId = socket.userId!
      logger.info(`User ${userId} connected via WebSocket`)

      // 记录用户的socket连接
      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set())
      }
      this.userSockets.get(userId)!.add(socket.id)

      // 加入用户专属房间
      socket.join(`user:${userId}`)

      socket.on('disconnect', () => {
        logger.info(`User ${userId} disconnected`)
        const sockets = this.userSockets.get(userId)
        if (sockets) {
          sockets.delete(socket.id)
          if (sockets.size === 0) {
            this.userSockets.delete(userId)
          }
        }
      })

      // 心跳检测
      socket.on('ping', () => {
        socket.emit('pong')
      })
    })

    logger.info('WebSocket service initialized')
  }

  // 发送任务进度更新
  sendTaskProgress(userId: string, taskId: string, progress: {
    current: number
    total: number
    stage: string
    message?: string
  }) {
    this.io?.to(`user:${userId}`).emit('task:progress', {
      taskId,
      progress,
    })
  }

  // 发送任务状态更新
  sendTaskStatus(userId: string, taskId: string, status: string, data?: any) {
    this.io?.to(`user:${userId}`).emit('task:status', {
      taskId,
      status,
      data,
    })
  }

  // 发送任务完成通知
  sendTaskCompleted(userId: string, taskId: string, results: any) {
    this.io?.to(`user:${userId}`).emit('task:completed', {
      taskId,
      results,
    })
  }

  // 发送任务失败通知
  sendTaskFailed(userId: string, taskId: string, error: any) {
    this.io?.to(`user:${userId}`).emit('task:failed', {
      taskId,
      error,
    })
  }

  // 发送通知
  sendNotification(userId: string, notification: {
    type: 'info' | 'success' | 'warning' | 'error'
    title: string
    message: string
  }) {
    this.io?.to(`user:${userId}`).emit('notification', notification)
  }

  // 广播系统消息
  broadcast(event: string, data: any) {
    this.io?.emit(event, data)
  }

  // 获取在线用户数
  getOnlineUserCount(): number {
    return this.userSockets.size
  }

  // 检查用户是否在线
  isUserOnline(userId: string): boolean {
    return this.userSockets.has(userId)
  }
}

export const socketService = new SocketService()
