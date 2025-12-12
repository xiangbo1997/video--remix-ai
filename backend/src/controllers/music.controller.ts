import { Request, Response, NextFunction } from 'express'
import { Music } from '../models/Music.model'
import { User } from '../models/User.model'
import { NotFoundError, BadRequestError, ForbiddenError } from '../middleware/errorHandler'
import { logger } from '../utils/logger'
import { ffmpegService } from '../services/ffmpeg.service'
import path from 'path'
import fs from 'fs/promises'

/**
 * 获取音乐列表
 */
export async function getMusicList(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const {
      page = 1,
      limit = 20,
      category,
      genre,
      mood,
      license,
      search,
      sort = 'popular',
    } = req.query

    // 构建查询条件
    const query: any = {
      isActive: true,
      $or: [
        { isPublic: true },
        { uploaderId: userId },
      ],
    }

    if (category) {
      query.category = category
    }

    if (genre) {
      query.genre = genre
    }

    if (mood) {
      query.mood = { $in: Array.isArray(mood) ? mood : [mood] }
    }

    if (license) {
      query.license = license
    }

    if (search) {
      query.$text = { $search: search as string }
    }

    // 排序选项
    let sortOption: any = { createdAt: -1 }
    switch (sort) {
      case 'popular':
        sortOption = { 'stats.usageCount': -1 }
        break
      case 'newest':
        sortOption = { createdAt: -1 }
        break
      case 'duration':
        sortOption = { duration: 1 }
        break
      case 'name':
        sortOption = { name: 1 }
        break
    }

    const musicList = await Music.find(query)
      .sort(sortOption)
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))

    const total = await Music.countDocuments(query)

    res.json({
      success: true,
      data: {
        music: musicList,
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

/**
 * 获取推荐音乐
 */
export async function getFeaturedMusic(req: Request, res: Response, next: NextFunction) {
  try {
    const { category, limit = 10 } = req.query

    const query: any = {
      isActive: true,
      isPublic: true,
      source: { $in: ['system', 'library'] },
    }

    if (category) {
      query.category = category
    }

    const music = await Music.find(query)
      .sort({ 'stats.usageCount': -1 })
      .limit(Number(limit))

    res.json({
      success: true,
      data: music,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取单个音乐详情
 */
export async function getMusic(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const music = await Music.findById(id)

    if (!music || !music.isActive) {
      throw new NotFoundError('音乐不存在')
    }

    // 检查访问权限
    if (!music.isPublic && music.uploaderId?.toString() !== userId) {
      throw new ForbiddenError('无权访问此音乐')
    }

    res.json({
      success: true,
      data: music,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 上传音乐
 */
export async function uploadMusic(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const file = req.file

    if (!file) {
      throw new BadRequestError('未上传文件')
    }

    // 验证文件类型
    const allowedTypes = ['audio/mpeg', 'audio/wav', 'audio/aac', 'audio/ogg', 'audio/flac', 'audio/mp4']
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestError('不支持的音频格式')
    }

    const { name, artist, album, category, genre, mood, tags, license, isPublic } = req.body

    // 获取用户信息
    const user = await User.findById(userId)
    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    // 获取音频元数据
    const metadata = await ffmpegService.getMetadata(file.path)

    const music = new Music({
      name: name || file.originalname.replace(/\.[^/.]+$/, ''),
      artist,
      album,
      filename: file.filename,
      filePath: file.path,
      fileSize: file.size,
      duration: Math.floor(metadata.duration),
      format: path.extname(file.originalname).substring(1).toLowerCase(),
      category: category || 'background',
      genre,
      mood: mood ? (Array.isArray(mood) ? mood : [mood]) : [],
      tags: tags ? (Array.isArray(tags) ? tags : [tags]) : [],
      license: license || 'free',
      source: 'user',
      uploaderId: userId,
      uploaderName: user.username,
      isPublic: isPublic !== false,
    })

    await music.save()

    logger.info(`Music uploaded: ${music._id} by user ${userId}`)

    res.status(201).json({
      success: true,
      data: music,
      message: '音乐上传成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 更新音乐信息
 */
export async function updateMusic(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params
    const updates = req.body

    const music = await Music.findById(id)

    if (!music || !music.isActive) {
      throw new NotFoundError('音乐不存在')
    }

    // 检查权限：只有上传者可以修改
    if (music.uploaderId?.toString() !== userId) {
      throw new ForbiddenError('无权修改此音乐')
    }

    // 更新允许的字段
    const allowedFields = [
      'name', 'artist', 'album', 'category', 'genre',
      'mood', 'tags', 'license', 'licenseInfo', 'attribution',
      'bpm', 'key', 'isPublic',
    ]

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        (music as any)[field] = updates[field]
      }
    }

    await music.save()

    logger.info(`Music updated: ${music._id}`)

    res.json({
      success: true,
      data: music,
      message: '音乐信息更新成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 删除音乐
 */
export async function deleteMusic(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const music = await Music.findById(id)

    if (!music) {
      throw new NotFoundError('音乐不存在')
    }

    // 检查权限：系统音乐不能删除，只有上传者可以删除自己的音乐
    if (music.source === 'system') {
      throw new ForbiddenError('系统音乐不能删除')
    }

    if (music.uploaderId?.toString() !== userId) {
      throw new ForbiddenError('无权删除此音乐')
    }

    // 软删除
    music.isActive = false
    await music.save()

    // 异步删除物理文件
    setImmediate(async () => {
      try {
        await fs.unlink(music.filePath)
        logger.info(`Music file deleted: ${music.filePath}`)
      } catch (err) {
        logger.warn(`Failed to delete music file: ${music.filePath}`)
      }
    })

    logger.info(`Music deleted: ${id}`)

    res.json({
      success: true,
      message: '音乐删除成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 播放音乐（增加播放次数）
 */
export async function playMusic(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params

    const music = await Music.findById(id)

    if (!music || !music.isActive) {
      throw new NotFoundError('音乐不存在')
    }

    // 增加播放次数
    music.stats.playCount += 1
    await music.save()

    res.json({
      success: true,
      data: {
        url: `/api/v1/music/stream/${id}`,
        duration: music.duration,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 使用音乐（增加使用次数）
 */
export async function useMusic(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params

    const music = await Music.findById(id)

    if (!music || !music.isActive) {
      throw new NotFoundError('音乐不存在')
    }

    // 增加使用次数
    music.stats.usageCount += 1
    await music.save()

    res.json({
      success: true,
      data: {
        filePath: music.filePath,
        duration: music.duration,
        attribution: music.attribution,
      },
      message: '音乐已添加到项目',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取音乐分类统计
 */
export async function getMusicCategories(_req: Request, res: Response, next: NextFunction) {
  try {
    const categories = await Music.aggregate([
      { $match: { isPublic: true, isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ])

    const categoryLabels: Record<string, string> = {
      background: '背景音乐',
      effect: '音效',
      transition: '转场音效',
      intro: '片头音乐',
      outro: '片尾音乐',
    }

    const result = categories.map(c => ({
      value: c._id,
      label: categoryLabels[c._id] || c._id,
      count: c.count,
    }))

    res.json({
      success: true,
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取音乐风格统计
 */
export async function getMusicGenres(_req: Request, res: Response, next: NextFunction) {
  try {
    const genres = await Music.aggregate([
      { $match: { isPublic: true, isActive: true, genre: { $exists: true, $ne: null } } },
      { $group: { _id: '$genre', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ])

    res.json({
      success: true,
      data: genres.map(g => ({
        value: g._id,
        label: g._id,
        count: g.count,
      })),
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取音乐情绪标签
 */
export async function getMusicMoods(_req: Request, res: Response, next: NextFunction) {
  try {
    const moods = await Music.aggregate([
      { $match: { isPublic: true, isActive: true } },
      { $unwind: '$mood' },
      { $group: { _id: '$mood', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ])

    res.json({
      success: true,
      data: moods.map(m => ({
        value: m._id,
        label: m._id,
        count: m.count,
      })),
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 流式传输音乐（支持范围请求）
 */
export async function streamMusic(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params

    const music = await Music.findById(id)

    if (!music || !music.isActive) {
      throw new NotFoundError('音乐不存在')
    }

    const filePath = music.filePath
    const stat = await fs.stat(filePath)
    const fileSize = stat.size
    const range = req.headers.range

    if (range) {
      // 范围请求
      const parts = range.replace(/bytes=/, '').split('-')
      const start = parseInt(parts[0], 10)
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1
      const chunkSize = end - start + 1

      const fileStream = require('fs').createReadStream(filePath, { start, end })

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': `audio/${music.format}`,
      })

      fileStream.pipe(res)
    } else {
      // 完整文件
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': `audio/${music.format}`,
      })

      const fileStream = require('fs').createReadStream(filePath)
      fileStream.pipe(res)
    }
  } catch (error) {
    next(error)
  }
}
