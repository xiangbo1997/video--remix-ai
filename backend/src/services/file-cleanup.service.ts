import fs from 'fs/promises'
import path from 'path'
import { logger } from '../utils/logger'

/**
 * 文件清理服务
 * 负责清理视频、任务相关的物理文件
 */
class FileCleanupService {
  private outputDir: string
  private uploadsDir: string

  constructor() {
    // 使用 process.cwd() 获取项目根目录，兼容 ES 模块
    const projectRoot = process.cwd()
    this.outputDir = path.join(projectRoot, 'outputs')
    this.uploadsDir = path.join(projectRoot, 'uploads')
  }

  /**
   * 删除单个文件
   */
  async deleteFile(filePath: string): Promise<boolean> {
    try {
      await fs.unlink(filePath)
      logger.info(`File deleted: ${filePath}`)
      return true
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        // 文件不存在，视为成功
        logger.warn(`File not found (already deleted?): ${filePath}`)
        return true
      }
      logger.error(`Failed to delete file: ${filePath}`, error.message)
      return false
    }
  }

  /**
   * 删除视频相关的所有文件
   * @param videoId 视频ID
   * @param filename 原始文件名
   * @param filePath 原始文件路径
   */
  async cleanupVideoFiles(videoId: string, filename?: string, filePath?: string): Promise<void> {
    const deletedFiles: string[] = []
    const failedFiles: string[] = []

    // 1. 删除原始上传文件
    if (filePath) {
      const success = await this.deleteFile(filePath)
      if (success) {
        deletedFiles.push(filePath)
      } else {
        failedFiles.push(filePath)
      }
    }

    // 2. 删除缩略图
    const thumbnailPatterns = [
      path.join(this.outputDir, 'thumbnails', `${videoId}*`),
      path.join(this.outputDir, 'thumbnails', `${filename?.replace(/\.[^.]+$/, '')}*`),
    ]

    for (const pattern of thumbnailPatterns) {
      const files = await this.findFiles(path.dirname(pattern), path.basename(pattern).replace('*', ''))
      for (const file of files) {
        const success = await this.deleteFile(file)
        if (success) {
          deletedFiles.push(file)
        } else {
          failedFiles.push(file)
        }
      }
    }

    // 3. 删除帧提取目录
    const framesDir = path.join(this.outputDir, 'frames')
    const frameFolders = await this.findDirectories(framesDir, videoId)
    for (const folder of frameFolders) {
      await this.deleteDirectory(folder)
      deletedFiles.push(folder)
    }

    logger.info(`Video cleanup complete: ${videoId}`, {
      deleted: deletedFiles.length,
      failed: failedFiles.length,
    })
  }

  /**
   * 删除任务相关的所有文件
   * @param taskId 任务ID
   */
  async cleanupTaskFiles(taskId: string): Promise<void> {
    const deletedFiles: string[] = []
    const failedFiles: string[] = []

    // 1. 删除输出视频
    const videosDir = path.join(this.outputDir, 'videos')
    const videoFiles = await this.findFiles(videosDir, taskId)
    for (const file of videoFiles) {
      const success = await this.deleteFile(file)
      if (success) {
        deletedFiles.push(file)
      } else {
        failedFiles.push(file)
      }
    }

    // 2. 删除输出缩略图
    const thumbnailsDir = path.join(this.outputDir, 'thumbnails')
    const thumbnailFiles = await this.findFiles(thumbnailsDir, taskId)
    for (const file of thumbnailFiles) {
      const success = await this.deleteFile(file)
      if (success) {
        deletedFiles.push(file)
      } else {
        failedFiles.push(file)
      }
    }

    // 3. 删除临时片段文件
    const clipFiles = await this.findFiles(videosDir, `${taskId}_clip`)
    for (const file of clipFiles) {
      const success = await this.deleteFile(file)
      if (success) {
        deletedFiles.push(file)
      } else {
        failedFiles.push(file)
      }
    }

    logger.info(`Task cleanup complete: ${taskId}`, {
      deleted: deletedFiles.length,
      failed: failedFiles.length,
    })
  }

  /**
   * 清理过期的临时文件（超过指定天数）
   * @param days 过期天数
   */
  async cleanupExpiredFiles(days: number = 7): Promise<void> {
    const cutoffTime = Date.now() - days * 24 * 60 * 60 * 1000
    let deletedCount = 0

    // 清理临时目录
    const tempDirs = [
      path.join(this.outputDir, 'frames'),
      path.join(this.outputDir, 'temp'),
    ]

    for (const dir of tempDirs) {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true })

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name)
          try {
            const stats = await fs.stat(fullPath)

            if (stats.mtime.getTime() < cutoffTime) {
              if (entry.isDirectory()) {
                await this.deleteDirectory(fullPath)
              } else {
                await this.deleteFile(fullPath)
              }
              deletedCount++
            }
          } catch (error) {
            // 跳过无法访问的文件
          }
        }
      } catch (error) {
        // 目录不存在或无法访问
      }
    }

    logger.info(`Expired files cleanup complete: ${deletedCount} items deleted`)
  }

  /**
   * 查找匹配前缀的文件
   */
  private async findFiles(dir: string, prefix: string): Promise<string[]> {
    const files: string[] = []

    try {
      const entries = await fs.readdir(dir)
      for (const entry of entries) {
        if (entry.startsWith(prefix) || entry.includes(prefix)) {
          files.push(path.join(dir, entry))
        }
      }
    } catch (error) {
      // 目录不存在
    }

    return files
  }

  /**
   * 查找匹配前缀的目录
   */
  private async findDirectories(dir: string, prefix: string): Promise<string[]> {
    const directories: string[] = []

    try {
      const entries = await fs.readdir(dir, { withFileTypes: true })
      for (const entry of entries) {
        if (entry.isDirectory() && (entry.name.startsWith(prefix) || entry.name.includes(prefix))) {
          directories.push(path.join(dir, entry.name))
        }
      }
    } catch (error) {
      // 目录不存在
    }

    return directories
  }

  /**
   * 递归删除目录
   */
  private async deleteDirectory(dirPath: string): Promise<boolean> {
    try {
      await fs.rm(dirPath, { recursive: true, force: true })
      logger.info(`Directory deleted: ${dirPath}`)
      return true
    } catch (error: any) {
      logger.error(`Failed to delete directory: ${dirPath}`, error.message)
      return false
    }
  }

  /**
   * 获取存储统计信息
   */
  async getStorageStats(): Promise<{
    videos: { count: number; size: number }
    thumbnails: { count: number; size: number }
    uploads: { count: number; size: number }
    total: number
  }> {
    const stats = {
      videos: { count: 0, size: 0 },
      thumbnails: { count: 0, size: 0 },
      uploads: { count: 0, size: 0 },
      total: 0,
    }

    // 统计输出视频
    const videosDir = path.join(this.outputDir, 'videos')
    const videoStats = await this.getDirStats(videosDir)
    stats.videos = videoStats

    // 统计缩略图
    const thumbnailsDir = path.join(this.outputDir, 'thumbnails')
    const thumbnailStats = await this.getDirStats(thumbnailsDir)
    stats.thumbnails = thumbnailStats

    // 统计上传文件
    const uploadStats = await this.getDirStats(this.uploadsDir)
    stats.uploads = uploadStats

    stats.total = stats.videos.size + stats.thumbnails.size + stats.uploads.size

    return stats
  }

  /**
   * 获取目录统计
   */
  private async getDirStats(dir: string): Promise<{ count: number; size: number }> {
    let count = 0
    let size = 0

    try {
      const entries = await fs.readdir(dir)
      for (const entry of entries) {
        try {
          const stats = await fs.stat(path.join(dir, entry))
          if (stats.isFile()) {
            count++
            size += stats.size
          }
        } catch (error) {
          // 跳过无法访问的文件
        }
      }
    } catch (error) {
      // 目录不存在
    }

    return { count, size }
  }
}

export const fileCleanupService = new FileCleanupService()
