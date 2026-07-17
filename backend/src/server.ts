import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import { createServer } from 'http'
import dotenv from 'dotenv'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
import { connectDB } from './config/database'
import { connectRedis } from './config/redis'
import { logger } from './utils/logger'
import { initDirectories } from './utils/init-directories'
import { errorHandler } from './middleware/errorHandler'
import { notFoundHandler } from './middleware/notFoundHandler'
import { socketService } from './services/socket.service'

// Routes
import authRoutes from './routes/auth.routes'
import userRoutes from './routes/user.routes'
import videoRoutes from './routes/video.routes'
import taskRoutes from './routes/task.routes'
import templateRoutes from './routes/template.routes'
import musicRoutes from './routes/music.routes'
import subscriptionRoutes from './routes/subscription.routes'
import analyticsRoutes from './routes/analytics.routes'
import aiModelRoutes from './routes/ai-model.routes'
import costRoutes from './routes/cost.routes'

// Load environment variables
dotenv.config()

const app = express()
const httpServer = createServer(app)

// CORS 配置 - 允许的前端地址
// 生产环境通过 CORS_ORIGIN 环境变量注入（支持逗号分隔的多个来源）
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  ...(process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
    : []),
]

// Middleware
app.use(helmet())
app.use(cors({
  origin: (origin, callback) => {
    // 允许没有 origin 的请求（比如移动端应用、Postman等）
    if (!origin) return callback(null, true)
    
    // 开发环境：允许所有localhost和127.0.0.1的请求
    if (process.env.NODE_ENV !== 'production') {
      if (origin?.includes('localhost') || origin?.includes('127.0.0.1')) {
        return callback(null, true)
      }
    }
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      logger.warn(`CORS blocked origin: ${origin}`)
      callback(new Error('Not allowed by CORS'))
    }
  },
  credentials: true,
}))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))
app.use(morgan('combined', { stream: { write: (message) => logger.info(message.trim()) } }))

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// 输出文件路由 - 视频和缩略图
app.get('/api/v1/outputs/:type/:filename', (req, res): void => {
  const { type, filename } = req.params
  const isDownload = req.query.download === 'true'

  const filePath = path.join(__dirname, '../outputs', type, filename)

  // 检查文件是否存在
  if (!fs.existsSync(filePath)) {
    res.status(404).json({
      error: '文件不存在',
      path: filePath
    })
    return
  }

  // 设置响应头
  if (isDownload) {
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  }

  // 设置Content-Type
  if (type === 'videos') {
    res.setHeader('Content-Type', 'video/mp4')
  } else if (type === 'thumbnails') {
    res.setHeader('Content-Type', 'image/jpeg')
  }

  // 流式传输文件
  const stream = fs.createReadStream(filePath)
  stream.pipe(res)
})

// 下载ZIP文件路由（批量打包下载）
import { downloadFile } from './controllers/task.controller'
import { authMiddleware } from './middleware/auth.middleware'
app.get('/api/v1/downloads/:filename', authMiddleware, downloadFile)

// API Routes
app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/users', userRoutes)
app.use('/api/v1/videos', videoRoutes)
app.use('/api/v1/tasks', taskRoutes)
app.use('/api/v1/templates', templateRoutes)
app.use('/api/v1/music', musicRoutes)
app.use('/api/v1/subscriptions', subscriptionRoutes)
app.use('/api/v1/analytics', analyticsRoutes)
app.use('/api/v1/ai-models', aiModelRoutes)
app.use('/api/v1/costs', costRoutes)

// Error handlers
app.use(notFoundHandler)
app.use(errorHandler)

// Start server
const PORT = process.env.PORT || 3000

async function startServer() {
  try {
    // Initialize directories
    await initDirectories()
    
    // Connect to databases
    await connectDB()
    await connectRedis()

    // Initialize WebSocket
    socketService.initialize(httpServer)

    // Start server
    httpServer.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT}`)
      logger.info(`📝 Environment: ${process.env.NODE_ENV || 'development'}`)
      logger.info(`🌐 CORS origin: ${process.env.CORS_ORIGIN || 'http://localhost:5173'}`)
      logger.info(`🔌 WebSocket service ready`)
    })
  } catch (error) {
    logger.error('Failed to start server:', error)
    process.exit(1)
  }
}

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason)
  process.exit(1)
})

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error)
  process.exit(1)
})

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully')
  httpServer.close(() => {
    logger.info('Server closed')
    process.exit(0)
  })
})

startServer()

export { app, httpServer, socketService }
