import { Router } from 'express'
import multer from 'multer'
import path from 'path'
import { authMiddleware } from '../middleware/auth.middleware'
import * as videoController from '../controllers/video.controller'
import { uploadLimiter } from '../middleware/rateLimit.middleware'

const router = Router()

// 配置文件上传
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, 'uploads/videos/')
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, uniqueSuffix + path.extname(file.originalname))
  },
})

const upload = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024, // 2GB
  },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska']
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('不支持的文件格式'))
    }
  },
})

// 所有路由都需要认证
router.use(authMiddleware)

// 视频路由
router.get('/', videoController.getVideos)
router.get('/stats', videoController.getVideoStats)
router.get('/:id', videoController.getVideo)
router.get('/:id/stream', videoController.streamVideo)
router.get('/:id/frame', videoController.getVideoFrame)
router.get('/:id/quick-analyze', videoController.quickAnalyzeVideo)
router.post('/', uploadLimiter, upload.single('video'), videoController.uploadVideo)
router.post('/:id/analyze', videoController.analyzeVideoHighlights)
router.patch('/:id', videoController.updateVideo)
router.delete('/:id', videoController.deleteVideo)

export default router
