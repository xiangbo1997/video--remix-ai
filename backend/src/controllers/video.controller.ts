import { Request, Response, NextFunction } from 'express'
import { Video } from '../models/Video.model'
import { User } from '../models/User.model'
import { logger } from '../utils/logger'
import { NotFoundError, BadRequestError } from '../utils/errors'
import { ffmpegService } from '../services/ffmpeg.service'
import path from 'path'
import fs from 'fs/promises'

// 获取用户视频列表
export async function getVideos(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { page = 1, limit = 20, contentType, search } = req.query

    const query: any = { userId, isDeleted: false }
    
    if (contentType) {
      query.contentType = contentType
    }
    
    if (search) {
      query.$or = [
        { originalFilename: { $regex: search, $options: 'i' } },
        { tags: { $in: [search] } },
      ]
    }

    const videos = await Video.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))

    const total = await Video.countDocuments(query)

    res.json({
      success: true,
      data: {
        videos,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      },
    })
  } catch (error) {
    next(error)
  }
}

// 获取单个视频详情
export async function getVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const video = await Video.findOne({ _id: id, userId, isDeleted: false })
    
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    res.json({
      success: true,
      data: video,
    })
  } catch (error) {
    next(error)
  }
}

// 上传视频（处理文件上传后的元数据）
export async function uploadVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const file = req.file

    if (!file) {
      throw new BadRequestError('未上传文件')
    }

    // 验证文件类型
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska']
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestError('不支持的文件格式')
    }

    // 创建视频记录
    const video = new Video({
      userId,
      filename: file.filename,
      originalFilename: file.originalname,
      filePath: file.path,
      fileSize: file.size,
      duration: 0, // 需要通过FFmpeg获取
      resolution: { width: 0, height: 0 }, // 需要通过FFmpeg获取
      format: path.extname(file.originalname).substring(1),
      status: 'processing',
    })

    await video.save()

    // 更新用户存储使用量
    const user = await User.findById(userId)
    if (user) {
      user.quota.usedStorageGb += file.size / (1024 * 1024 * 1024)
      await user.save()
    }

    logger.info(`Video uploaded: ${video._id} by user ${userId}`)

    // 异步获取视频元数据
    setImmediate(async () => {
      try {
        const metadata = await ffmpegService.getMetadata(file.path)
        video.duration = Math.floor(metadata.duration)
        video.resolution = {
          width: metadata.width,
          height: metadata.height,
        }
        video.status = 'ready'
        await video.save()
        logger.info(`Video metadata updated: ${video._id}`)
      } catch (error) {
        logger.error(`Failed to get video metadata: ${video._id}`, error)
        video.status = 'error'
        await video.save()
      }
    })

    res.status(201).json({
      success: true,
      data: video,
      message: '视频上传成功',
    })
  } catch (error) {
    next(error)
  }
}

// 更新视频信息
export async function updateVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params
    const { contentType, tags } = req.body

    const video = await Video.findOne({ _id: id, userId, isDeleted: false })
    
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    if (contentType) video.contentType = contentType
    if (tags) video.tags = tags

    await video.save()

    logger.info(`Video updated: ${video._id}`)

    res.json({
      success: true,
      data: video,
      message: '视频信息更新成功',
    })
  } catch (error) {
    next(error)
  }
}

// 删除视频
export async function deleteVideo(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const video = await Video.findOne({ _id: id, userId, isDeleted: false })
    
    if (!video) {
      throw new NotFoundError('视频不存在')
    }

    // 软删除
    video.isDeleted = true
    await video.save()

    // 更新用户存储使用量
    const user = await User.findById(userId)
    if (user) {
      user.quota.usedStorageGb -= video.fileSize / (1024 * 1024 * 1024)
      await user.save()
    }

    logger.info(`Video deleted: ${video._id}`)

    // TODO: 异步删除实际文件

    res.json({
      success: true,
      message: '视频删除成功',
    })
  } catch (error) {
    next(error)
  }
}

// 获取视频统计
export async function getVideoStats(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId

    const total = await Video.countDocuments({ userId, isDeleted: false })
    const byContentType = await Video.aggregate([
      { $match: { userId: userId, isDeleted: false } },
      { $group: { _id: '$contentType', count: { $sum: 1 } } },
    ])

    const totalSize = await Video.aggregate([
      { $match: { userId: userId, isDeleted: false } },
      { $group: { _id: null, total: { $sum: '$fileSize' } } },
    ])

    res.json({
      success: true,
      data: {
        total,
        byContentType,
        totalSize: totalSize[0]?.total || 0,
      },
    })
  } catch (error) {
    next(error)
  }
}
