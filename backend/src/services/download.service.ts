/**
 * 批量下载服务
 * 支持将多个视频文件打包成 ZIP 下载
 */
import archiver from 'archiver'
import fs from 'fs/promises'
import { createWriteStream, existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { logger } from '../utils/logger'
import { Task } from '../models/Task.model'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 下载输出目录
const DOWNLOAD_DIR = path.join(__dirname, '../../outputs/downloads')

export interface BatchDownloadOptions {
  taskIds: string[]
  userId: string
  filename?: string
  includeMetadata?: boolean  // 是否包含任务元数据JSON
}

export interface DownloadResult {
  zipPath: string
  filename: string
  fileSize: number
  fileCount: number
  downloadUrl: string
}

class DownloadService {
  constructor() {
    this.ensureDownloadDir()
  }

  /**
   * 确保下载目录存在
   */
  private async ensureDownloadDir(): Promise<void> {
    try {
      await fs.mkdir(DOWNLOAD_DIR, { recursive: true })
    } catch (error) {
      // 目录已存在
    }
  }

  /**
   * 批量打包下载任务输出
   */
  async batchDownload(options: BatchDownloadOptions): Promise<DownloadResult> {
    const { taskIds, userId, filename, includeMetadata = true } = options

    await this.ensureDownloadDir()

    // 查询用户的任务
    const tasks = await Task.find({
      _id: { $in: taskIds },
      userId,
      status: 'completed',
    }).populate('videoId', 'originalFilename')

    if (tasks.length === 0) {
      throw new Error('没有找到可下载的已完成任务')
    }

    // 生成ZIP文件名
    const timestamp = Date.now()
    const zipFilename = filename || `video_remix_${timestamp}.zip`
    const zipPath = path.join(DOWNLOAD_DIR, zipFilename)

    // 创建ZIP文件
    const archive = archiver('zip', {
      zlib: { level: 6 },  // 压缩级别 0-9
    })

    const output = createWriteStream(zipPath)

    return new Promise((resolve, reject) => {
      let fileCount = 0

      output.on('close', async () => {
        try {
          const stats = await fs.stat(zipPath)
          logger.info(`Batch download created: ${zipFilename}, ${fileCount} files, ${stats.size} bytes`)

          resolve({
            zipPath,
            filename: zipFilename,
            fileSize: stats.size,
            fileCount,
            downloadUrl: `/api/v1/downloads/${zipFilename}`,
          })
        } catch (error) {
          reject(error)
        }
      })

      archive.on('error', (err: Error) => {
        logger.error('Archive error:', err)
        reject(err)
      })

      archive.pipe(output)

      // 遍历任务，添加输出文件到ZIP
      for (const task of tasks) {
        const outputs = task.results?.outputs || []
        const videoName = (task.videoId as any)?.originalFilename || task.name

        for (const output of outputs) {
          // 从相对路径转换为绝对路径
          const relativePath = output.outputPath.replace('/api/v1/outputs/videos/', '')
          const absolutePath = path.join(__dirname, '../../outputs/videos', relativePath)

          if (existsSync(absolutePath)) {
            // 使用任务名+比例作为文件名
            const ext = path.extname(relativePath)
            const archiveName = `${this.sanitizeFilename(videoName)}_${output.ratio.replace(':', '-')}${ext}`

            archive.file(absolutePath, { name: archiveName })
            fileCount++
          } else {
            logger.warn(`Output file not found: ${absolutePath}`)
          }

          // 添加缩略图
          if (output.thumbnailPath) {
            const thumbRelativePath = output.thumbnailPath.replace('/api/v1/outputs/thumbnails/', '')
            const thumbAbsolutePath = path.join(__dirname, '../../outputs/thumbnails', thumbRelativePath)

            if (existsSync(thumbAbsolutePath)) {
              const thumbName = `thumbnails/${this.sanitizeFilename(videoName)}_${output.ratio.replace(':', '-')}_thumb.jpg`
              archive.file(thumbAbsolutePath, { name: thumbName })
            }
          }
        }

        // 添加任务元数据
        if (includeMetadata) {
          const metadata = {
            taskId: task._id,
            name: task.name,
            contentType: task.contentType,
            status: task.status,
            config: task.config,
            results: {
              analysis: task.results?.analysis,
              generated: task.results?.generated,
              clips: task.results?.clips,
            },
            cost: task.cost,
            createdAt: task.createdAt,
            completedAt: task.completedAt,
          }

          const metadataName = `metadata/${this.sanitizeFilename(videoName)}_metadata.json`
          archive.append(JSON.stringify(metadata, null, 2), { name: metadataName })
        }
      }

      archive.finalize()
    })
  }

  /**
   * 清理文件名中的非法字符
   */
  private sanitizeFilename(filename: string): string {
    return filename
      .replace(/[<>:"/\\|?*]/g, '_')  // 移除非法字符
      .replace(/\s+/g, '_')            // 空格替换为下划线
      .substring(0, 100)               // 限制长度
  }

  /**
   * 获取下载文件路径
   */
  getDownloadPath(filename: string): string {
    return path.join(DOWNLOAD_DIR, filename)
  }

  /**
   * 检查下载文件是否存在
   */
  async downloadExists(filename: string): Promise<boolean> {
    const filePath = this.getDownloadPath(filename)
    return existsSync(filePath)
  }

  /**
   * 删除下载文件
   */
  async deleteDownload(filename: string): Promise<void> {
    const filePath = this.getDownloadPath(filename)
    try {
      await fs.unlink(filePath)
      logger.info(`Download file deleted: ${filename}`)
    } catch (error) {
      // 文件不存在
    }
  }

  /**
   * 清理过期的下载文件（默认1小时过期）
   */
  async cleanupExpiredDownloads(maxAgeMinutes: number = 60): Promise<number> {
    await this.ensureDownloadDir()

    const files = await fs.readdir(DOWNLOAD_DIR)
    const now = Date.now()
    const maxAgeMs = maxAgeMinutes * 60 * 1000
    let deletedCount = 0

    for (const file of files) {
      if (!file.endsWith('.zip')) continue

      const filePath = path.join(DOWNLOAD_DIR, file)
      try {
        const stats = await fs.stat(filePath)
        const age = now - stats.mtimeMs

        if (age > maxAgeMs) {
          await fs.unlink(filePath)
          deletedCount++
          logger.info(`Expired download deleted: ${file}`)
        }
      } catch (error) {
        // 忽略错误
      }
    }

    if (deletedCount > 0) {
      logger.info(`Cleaned up ${deletedCount} expired download files`)
    }

    return deletedCount
  }

  /**
   * 获取下载目录统计
   */
  async getDownloadStats(): Promise<{
    totalFiles: number
    totalSize: number
    files: Array<{ name: string; size: number; createdAt: Date }>
  }> {
    await this.ensureDownloadDir()

    const files = await fs.readdir(DOWNLOAD_DIR)
    const fileStats: Array<{ name: string; size: number; createdAt: Date }> = []
    let totalSize = 0

    for (const file of files) {
      if (!file.endsWith('.zip')) continue

      const filePath = path.join(DOWNLOAD_DIR, file)
      try {
        const stats = await fs.stat(filePath)
        fileStats.push({
          name: file,
          size: stats.size,
          createdAt: stats.birthtime,
        })
        totalSize += stats.size
      } catch (error) {
        // 忽略错误
      }
    }

    return {
      totalFiles: fileStats.length,
      totalSize,
      files: fileStats.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    }
  }
}

export const downloadService = new DownloadService()
