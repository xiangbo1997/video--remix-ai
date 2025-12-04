import { Request, Response, NextFunction } from 'express'
import { User } from '../models/User.model'
import { generateToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt'
import { ConflictError, UnauthorizedError, BadRequestError } from '../middleware/errorHandler'
import { logger } from '../utils/logger'
import { getRedisClient } from '../config/redis'

// 注册
export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { username, email, password } = req.body

    // 检查用户是否已存在
    const existingUser = await User.findOne({
      $or: [{ email }, { username }],
    })

    if (existingUser) {
      if (existingUser.email === email) {
        throw new ConflictError('该邮箱已被注册')
      }
      throw new ConflictError('该用户名已被使用')
    }

    // 创建新用户
    const user = new User({
      username,
      email,
      password,
    })

    await user.save()

    // 生成token
    const token = generateToken({
      userId: user._id.toString(),
      email: user.email,
      subscription: user.subscription.plan,
    })

    const refreshToken = generateRefreshToken({
      userId: user._id.toString(),
      email: user.email,
      subscription: user.subscription.plan,
    })

    logger.info(`New user registered: ${email}`)

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          subscription: user.subscription,
          quota: user.quota,
        },
        token,
        refreshToken,
      },
      message: '注册成功',
    })
  } catch (error) {
    next(error)
  }
}

// 登录
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body

    // 查找用户
    const user = await User.findOne({ email }).select('+password')
    
    if (!user) {
      throw new UnauthorizedError('邮箱或密码错误')
    }

    // 验证密码
    const isPasswordValid = await user.comparePassword(password)
    
    if (!isPasswordValid) {
      throw new UnauthorizedError('邮箱或密码错误')
    }

    // 检查账户状态
    if (!user.isActive) {
      throw new UnauthorizedError('账户已被禁用')
    }

    // 更新最后登录时间
    user.lastLoginAt = new Date()
    user.stats.lastLogin = new Date()
    await user.save()

    // 生成token
    const token = generateToken({
      userId: user._id.toString(),
      email: user.email,
      subscription: user.subscription.plan,
    })

    const refreshToken = generateRefreshToken({
      userId: user._id.toString(),
      email: user.email,
      subscription: user.subscription.plan,
    })

    logger.info(`User logged in: ${email}`)

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          avatar: user.avatar,
          subscription: user.subscription,
          quota: user.quota,
          stats: user.stats,
        },
        token,
        refreshToken,
      },
      message: '登录成功',
    })
  } catch (error) {
    next(error)
  }
}

// 刷新token
export async function refreshToken(req: Request, res: Response, next: NextFunction) {
  try {
    const { refreshToken } = req.body

    if (!refreshToken) {
      throw new BadRequestError('缺少刷新令牌')
    }

    // 验证refresh token
    const payload = verifyRefreshToken(refreshToken)

    // 查找用户
    const user = await User.findById(payload.userId)
    
    if (!user || !user.isActive) {
      throw new UnauthorizedError('无效的刷新令牌')
    }

    // 生成新token
    const newToken = generateToken({
      userId: user._id.toString(),
      email: user.email,
      subscription: user.subscription.plan,
    })

    res.json({
      success: true,
      data: {
        token: newToken,
      },
      message: '令牌刷新成功',
    })
  } catch (error) {
    next(error)
  }
}

// 登出
export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7)
      
      // 将token加入黑名单
      const redis = getRedisClient()
      const expiresIn = 7 * 24 * 60 * 60 // 7天
      await redis.setex(`blacklist:${token}`, expiresIn, 'revoked')
    }

    res.json({
      success: true,
      message: '登出成功',
    })
  } catch (error) {
    next(error)
  }
}
