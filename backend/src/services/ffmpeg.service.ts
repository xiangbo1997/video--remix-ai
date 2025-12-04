import ffmpeg from 'fluent-ffmpeg'
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg'
import ffprobeInstaller from '@ffprobe-installer/ffprobe'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import { promisify } from 'util'
import { logger } from '../utils/logger'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 设置FFmpeg路径
ffmpeg.setFfmpegPath(ffmpegInstaller.path)
ffmpeg.setFfprobePath(ffprobeInstaller.path)

const mkdir = promisify(fs.mkdir)
const unlink = promisify(fs.unlink)
const stat = promisify(fs.stat)

export interface VideoMetadata {
  duration: number
  width: number
  height: number
  size: number
  codec: string
  bitrate: number
}

export interface ProcessOptions {
  ratio: string
  maxDuration?: number
  addSubtitles?: boolean
  watermark?: boolean
}

export class FFmpegService {
  private outputDir: string

  constructor() {
    this.outputDir = path.join(__dirname, '../../outputs')
    this.ensureOutputDir()
  }

  private async ensureOutputDir() {
    try {
      await mkdir(this.outputDir, { recursive: true })
      await mkdir(path.join(this.outputDir, 'videos'), { recursive: true })
      await mkdir(path.join(this.outputDir, 'thumbnails'), { recursive: true })
    } catch (error) {
      logger.error('Failed to create output directories:', error)
    }
  }

  /**
   * 获取视频元数据
   */
  async getMetadata(inputPath: string): Promise<VideoMetadata> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(inputPath, (err, metadata) => {
        if (err) {
          logger.error('FFprobe error:', err)
          return reject(err)
        }

        const videoStream = metadata.streams.find(s => s.codec_type === 'video')
        if (!videoStream) {
          return reject(new Error('No video stream found'))
        }

        resolve({
          duration: metadata.format.duration || 0,
          width: videoStream.width || 0,
          height: videoStream.height || 0,
          size: metadata.format.size || 0,
          codec: videoStream.codec_name || 'unknown',
          bitrate: metadata.format.bit_rate || 0,
        })
      })
    })
  }

  /**
   * 处理视频 - 调整比例和分辨率
   */
  async processVideo(
    inputPath: string,
    outputFilename: string,
    options: ProcessOptions,
    onProgress?: (progress: number) => void
  ): Promise<string> {
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)
    const { width, height } = this.getRatioDimensions(options.ratio)

    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath)
        .size(`${width}x${height}`)
        .aspect(options.ratio)
        .videoCodec('libx264')
        .audioCodec('aac')
        .outputOptions([
          '-preset fast',
          '-crf 23',
          '-movflags +faststart',
        ])

      // 限制时长
      if (options.maxDuration) {
        command = command.duration(options.maxDuration)
      }

      command
        .on('start', (commandLine) => {
          logger.info('FFmpeg command:', commandLine)
        })
        .on('progress', (progress) => {
          if (onProgress && progress.percent) {
            onProgress(Math.floor(progress.percent))
          }
        })
        .on('end', () => {
          logger.info(`Video processed successfully: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', (err) => {
          logger.error('FFmpeg error:', err)
          reject(err)
        })
        .save(outputPath)
    })
  }

  /**
   * 生成缩略图
   */
  async generateThumbnail(
    inputPath: string,
    outputFilename: string,
    timestamp: number = 1
  ): Promise<string> {
    const outputPath = path.join(this.outputDir, 'thumbnails', outputFilename)

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .screenshots({
          timestamps: [timestamp],
          filename: path.basename(outputPath),
          folder: path.dirname(outputPath),
          size: '640x360',
        })
        .on('end', () => {
          logger.info(`Thumbnail generated: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', (err) => {
          logger.error('Thumbnail generation error:', err)
          reject(err)
        })
    })
  }

  /**
   * 提取视频片段
   */
  async extractClip(
    inputPath: string,
    outputFilename: string,
    startTime: number,
    duration: number
  ): Promise<string> {
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .setStartTime(startTime)
        .setDuration(duration)
        .videoCodec('libx264')
        .audioCodec('aac')
        .outputOptions(['-preset fast', '-crf 23'])
        .on('end', () => {
          logger.info(`Clip extracted: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', (err) => {
          logger.error('Clip extraction error:', err)
          reject(err)
        })
        .save(outputPath)
    })
  }

  /**
   * 合并多个视频片段
   */
  async mergeClips(
    inputPaths: string[],
    outputFilename: string
  ): Promise<string> {
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)
    const listFile = path.join(this.outputDir, 'temp_list.txt')

    // 创建文件列表
    const listContent = inputPaths.map(p => `file '${p}'`).join('\n')
    await fs.promises.writeFile(listFile, listContent)

    return new Promise((resolve, reject) => {
      ffmpeg()
        .input(listFile)
        .inputOptions(['-f concat', '-safe 0'])
        .videoCodec('copy')
        .audioCodec('copy')
        .on('end', async () => {
          // 删除临时文件
          await unlink(listFile).catch(() => {})
          logger.info(`Clips merged: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', async (err) => {
          await unlink(listFile).catch(() => {})
          logger.error('Merge error:', err)
          reject(err)
        })
        .save(outputPath)
    })
  }

  /**
   * 获取文件大小
   */
  async getFileSize(filePath: string): Promise<number> {
    try {
      const stats = await stat(filePath)
      return stats.size
    } catch (error) {
      logger.error('Failed to get file size:', error)
      return 0
    }
  }

  /**
   * 根据比例获取分辨率
   */
  private getRatioDimensions(ratio: string): { width: number; height: number } {
    const dimensions: Record<string, { width: number; height: number }> = {
      '9:16': { width: 1080, height: 1920 },
      '16:9': { width: 1920, height: 1080 },
      '1:1': { width: 1080, height: 1080 },
      '4:5': { width: 1080, height: 1350 },
      '4:3': { width: 1440, height: 1080 },
    }
    return dimensions[ratio] || { width: 1920, height: 1080 }
  }

  /**
   * 合并多个片段并应用比例转换
   */
  async mergeAndProcessClips(
    clipPaths: string[],
    outputFilename: string,
    options: ProcessOptions,
    onProgress?: (progress: number) => void
  ): Promise<string> {
    if (clipPaths.length === 0) {
      throw new Error('No clips to merge')
    }

    // 如果只有一个片段，直接处理它
    if (clipPaths.length === 1) {
      return this.processVideo(clipPaths[0], outputFilename, options, onProgress)
    }

    // 先合并所有片段
    const mergedFilename = `temp_merged_${Date.now()}.mp4`
    const mergedPath = await this.mergeVideos(clipPaths, mergedFilename)

    // 然后应用比例转换
    const outputPath = await this.processVideo(mergedPath, outputFilename, options, onProgress)

    // 删除临时合并文件
    await this.deleteFile(mergedPath)

    return outputPath
  }

  /**
   * 删除文件
   */
  async deleteFile(filePath: string): Promise<void> {
    try {
      await unlink(filePath)
      logger.info(`Deleted file: ${filePath}`)
    } catch (error) {
      logger.error('Delete file error:', error)
      throw error
    }
  }

  /**
   * 清理临时文件
   */
  async cleanup(filePath: string): Promise<void> {
    try {
      await unlink(filePath)
      logger.info(`Cleaned up file: ${filePath}`)
    } catch (error) {
      logger.error('Cleanup error:', error)
    }
  }
}

export const ffmpegService = new FFmpegService()
