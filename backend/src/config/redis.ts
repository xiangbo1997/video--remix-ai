import Redis from 'ioredis'
import { logger } from '../utils/logger'

let redisClient: Redis | null = null

export async function connectRedis(): Promise<Redis> {
  try {
    const redisConfig = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0'),
      retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000)
        return delay
      },
      maxRetriesPerRequest: 3,
    }

    redisClient = new Redis(redisConfig)

    redisClient.on('connect', () => {
      logger.info('✅ Redis connected successfully')
      logger.info(`📦 Redis: ${redisConfig.host}:${redisConfig.port}`)
    })

    redisClient.on('error', (error) => {
      logger.error('Redis connection error:', error)
    })

    redisClient.on('close', () => {
      logger.warn('Redis connection closed')
    })

    redisClient.on('reconnecting', () => {
      logger.info('Redis reconnecting...')
    })

    // 测试连接
    await redisClient.ping()

    return redisClient
  } catch (error) {
    logger.error('Failed to connect to Redis:', error)
    throw error
  }
}

export function getRedisClient(): Redis {
  if (!redisClient) {
    throw new Error('Redis client not initialized. Call connectRedis() first.')
  }
  return redisClient
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit()
    redisClient = null
    logger.info('Redis disconnected')
  }
}
