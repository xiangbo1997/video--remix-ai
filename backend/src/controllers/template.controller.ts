import { Request, Response, NextFunction } from 'express'
import { Template } from '../models/Template.model'
import { User } from '../models/User.model'
import { NotFoundError, BadRequestError, ForbiddenError } from '../middleware/errorHandler'
import { logger } from '../utils/logger'

/**
 * 获取模板列表（公开模板 + 用户自己的模板）
 */
export async function getTemplates(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { page = 1, limit = 20, category, search, sort = 'popular' } = req.query

    // 构建查询条件：公开模板 或 用户自己的模板
    const query: any = {
      $or: [
        { isPublic: true },
        { creatorId: userId },
      ],
    }

    if (category) {
      query.category = category
    }

    if (search) {
      query.$and = [
        query.$or ? { $or: query.$or } : {},
        {
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } },
            { tags: { $in: [search] } },
          ],
        },
      ]
      delete query.$or
    }

    // 排序选项
    let sortOption: any = { createdAt: -1 }
    switch (sort) {
      case 'popular':
        sortOption = { 'stats.usageCount': -1 }
        break
      case 'rating':
        sortOption = { 'stats.rating': -1 }
        break
      case 'newest':
        sortOption = { createdAt: -1 }
        break
    }

    const templates = await Template.find(query)
      .sort(sortOption)
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))

    const total = await Template.countDocuments(query)

    res.json({
      success: true,
      data: {
        templates,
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
 * 获取系统推荐模板
 */
export async function getFeaturedTemplates(_req: Request, res: Response, next: NextFunction) {
  try {
    const templates = await Template.find({
      isPublic: true,
      isSystem: true,
    })
      .sort({ 'stats.usageCount': -1 })
      .limit(6)

    res.json({
      success: true,
      data: templates,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取单个模板详情
 */
export async function getTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const template = await Template.findById(id)

    if (!template) {
      throw new NotFoundError('模板不存在')
    }

    // 检查访问权限：公开模板 或 用户自己的模板 或 系统模板
    if (!template.isPublic && !template.isSystem &&
        template.creatorId?.toString() !== userId) {
      throw new ForbiddenError('无权访问此模板')
    }

    res.json({
      success: true,
      data: template,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 创建模板
 */
export async function createTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { name, description, category, thumbnail, config, tags, isPublic } = req.body

    // 验证必填字段
    if (!name || !description || !category) {
      throw new BadRequestError('缺少必填字段')
    }

    // 获取用户信息
    const user = await User.findById(userId)
    if (!user) {
      throw new NotFoundError('用户不存在')
    }

    const template = new Template({
      name,
      description,
      category,
      thumbnail: thumbnail || '/api/v1/assets/default-template.jpg',
      config: config || {},
      tags: tags || [],
      isPublic: isPublic !== false,
      isSystem: false,
      isPremium: false,
      creatorId: userId,
      creatorName: user.username,
    })

    await template.save()

    logger.info(`Template created: ${template._id} by user ${userId}`)

    res.status(201).json({
      success: true,
      data: template,
      message: '模板创建成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 更新模板
 */
export async function updateTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params
    const updates = req.body

    const template = await Template.findById(id)

    if (!template) {
      throw new NotFoundError('模板不存在')
    }

    // 检查权限：只有创建者可以修改
    if (template.creatorId?.toString() !== userId) {
      throw new ForbiddenError('无权修改此模板')
    }

    // 更新允许的字段
    const allowedFields = ['name', 'description', 'category', 'thumbnail', 'config', 'tags', 'isPublic']
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        (template as any)[field] = updates[field]
      }
    }

    await template.save()

    logger.info(`Template updated: ${template._id}`)

    res.json({
      success: true,
      data: template,
      message: '模板更新成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 删除模板
 */
export async function deleteTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    const { id } = req.params

    const template = await Template.findById(id)

    if (!template) {
      throw new NotFoundError('模板不存在')
    }

    // 检查权限：只有创建者可以删除，系统模板不能删除
    if (template.isSystem) {
      throw new ForbiddenError('系统模板不能删除')
    }

    if (template.creatorId?.toString() !== userId) {
      throw new ForbiddenError('无权删除此模板')
    }

    await template.deleteOne()

    logger.info(`Template deleted: ${id}`)

    res.json({
      success: true,
      message: '模板删除成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 使用模板（增加使用次数）
 */
export async function useTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params

    const template = await Template.findById(id)

    if (!template) {
      throw new NotFoundError('模板不存在')
    }

    // 增加使用次数
    template.stats.usageCount += 1
    await template.save()

    // 返回模板配置
    res.json({
      success: true,
      data: {
        config: template.config,
        category: template.category,
      },
      message: '模板应用成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 评价模板
 */
export async function rateTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params
    const { rating } = req.body

    if (!rating || rating < 1 || rating > 5) {
      throw new BadRequestError('评分必须在 1-5 之间')
    }

    const template = await Template.findById(id)

    if (!template) {
      throw new NotFoundError('模板不存在')
    }

    // 计算新的平均评分
    const totalRating = template.stats.rating * template.stats.ratingCount + rating
    template.stats.ratingCount += 1
    template.stats.rating = parseFloat((totalRating / template.stats.ratingCount).toFixed(1))

    await template.save()

    logger.info(`Template rated: ${id}, rating: ${rating}, new average: ${template.stats.rating}`)

    res.json({
      success: true,
      data: {
        rating: template.stats.rating,
        ratingCount: template.stats.ratingCount,
      },
      message: '评价成功',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * 获取模板分类统计
 */
export async function getTemplateCategories(_req: Request, res: Response, next: NextFunction) {
  try {
    const categories = await Template.aggregate([
      { $match: { isPublic: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ])

    const categoryLabels: Record<string, string> = {
      game: '游戏',
      movie: '影视',
      tutorial: '教程',
      entertainment: '娱乐',
      music: '音乐',
      vlog: 'Vlog',
      other: '其他',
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
