import { Router } from 'express'
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.middleware'
import {
  getMusicList,
  getFeaturedMusic,
  getMusic,
  uploadMusic,
  updateMusic,
  deleteMusic,
  playMusic,
  useMusic,
  getMusicCategories,
  getMusicGenres,
  getMusicMoods,
  streamMusic,
} from '../controllers/music.controller'
import multer from 'multer'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

// 配置音乐文件上传
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, path.join(process.cwd(), 'uploads', 'music'))
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname)
    cb(null, `${uuidv4()}${ext}`)
  },
})

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
  },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['audio/mpeg', 'audio/wav', 'audio/aac', 'audio/ogg', 'audio/flac', 'audio/mp4']
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('不支持的音频格式'))
    }
  },
})

const router = Router()

/**
 * 音乐路由
 *
 * GET    /music              - 获取音乐列表
 * GET    /music/featured     - 获取推荐音乐
 * GET    /music/categories   - 获取音乐分类
 * GET    /music/genres       - 获取音乐风格
 * GET    /music/moods        - 获取音乐情绪标签
 * GET    /music/:id          - 获取音乐详情
 * GET    /music/stream/:id   - 流式播放音乐
 * POST   /music              - 上传音乐
 * PUT    /music/:id          - 更新音乐信息
 * DELETE /music/:id          - 删除音乐
 * POST   /music/:id/play     - 播放音乐（增加播放次数）
 * POST   /music/:id/use      - 使用音乐（增加使用次数）
 */

// 公开路由
router.get('/', optionalAuthMiddleware, getMusicList)
router.get('/featured', getFeaturedMusic)
router.get('/categories', getMusicCategories)
router.get('/genres', getMusicGenres)
router.get('/moods', getMusicMoods)
router.get('/stream/:id', streamMusic)
router.get('/:id', optionalAuthMiddleware, getMusic)

// 需要认证的路由
router.post('/', authMiddleware, upload.single('file'), uploadMusic)
router.put('/:id', authMiddleware, updateMusic)
router.delete('/:id', authMiddleware, deleteMusic)
router.post('/:id/play', optionalAuthMiddleware, playMusic)
router.post('/:id/use', authMiddleware, useMusic)

export default router
