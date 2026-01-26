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
  fps?: number
}

/**
 * 场景变化检测结果
 */
export interface SceneChange {
  timestamp: number      // 场景变化发生的时间点（秒）
  score: number          // 变化强度评分 (0-1)
}

/**
 * 音频峰值检测结果
 */
export interface AudioPeak {
  timestamp: number      // 峰值时间点（秒）
  volume: number         // 音量级别 (dB)
  duration: number       // 峰值持续时间（秒）
}

/**
 * 提取的视频帧信息
 */
export interface ExtractedFrame {
  timestamp: number      // 帧时间点（秒）
  path: string           // 帧图片路径
  width: number
  height: number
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
    const mergedPath = await this.mergeClips(clipPaths, mergedFilename)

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

  /**
   * 检测场景变化
   * 使用FFmpeg的scene滤镜分析视频中的场景切换点
   * @param inputPath 输入视频路径
   * @param threshold 场景变化阈值 (0-1)，值越小检测越敏感
   */
  async detectSceneChanges(
    inputPath: string,
    threshold: number = 0.3
  ): Promise<SceneChange[]> {
    return new Promise((resolve, _reject) => {
      const sceneChanges: SceneChange[] = []

      // 使用ffprobe配合select滤镜检测场景变化
      // 通过showinfo滤镜输出帧信息，然后解析scene score
      const command = ffmpeg(inputPath)
        .outputOptions([
          '-vf', `select='gt(scene,${threshold})',showinfo`,
          '-f', 'null'
        ])
        .output('-')

      let stderrData = ''

      command
        .on('start', (cmd) => {
          logger.info(`Detecting scene changes: ${cmd}`)
        })
        .on('stderr', (stderrLine: string) => {
          stderrData += stderrLine + '\n'

          // 解析showinfo输出，提取时间戳
          // 格式: [Parsed_showinfo_1 @ ...] n:0 pts:1234 pts_time:12.34 ...
          const ptsTimeMatch = stderrLine.match(/pts_time:(\d+\.?\d*)/)
          if (ptsTimeMatch) {
            const timestamp = parseFloat(ptsTimeMatch[1])
            // 从showinfo中提取scene score（如果有）
            const sceneMatch = stderrLine.match(/scene:(\d+\.?\d*)/)
            const score = sceneMatch ? parseFloat(sceneMatch[1]) : threshold

            sceneChanges.push({
              timestamp,
              score: Math.min(score, 1)
            })
          }
        })
        .on('end', () => {
          logger.info(`Detected ${sceneChanges.length} scene changes`)
          // 去重并按时间排序
          const uniqueChanges = this.deduplicateSceneChanges(sceneChanges)
          resolve(uniqueChanges)
        })
        .on('error', (err) => {
          logger.error('Scene detection error:', err)
          // 如果检测失败，返回空数组而不是抛出错误
          resolve([])
        })
        .run()
    })
  }

  /**
   * 去除过于接近的场景变化点（2秒内的合并为一个）
   */
  private deduplicateSceneChanges(changes: SceneChange[]): SceneChange[] {
    if (changes.length === 0) return []

    const sorted = [...changes].sort((a, b) => a.timestamp - b.timestamp)
    const result: SceneChange[] = [sorted[0]]

    for (let i = 1; i < sorted.length; i++) {
      const last = result[result.length - 1]
      const current = sorted[i]

      // 如果两个场景变化间隔小于2秒，保留评分更高的
      if (current.timestamp - last.timestamp < 2) {
        if (current.score > last.score) {
          result[result.length - 1] = current
        }
      } else {
        result.push(current)
      }
    }

    return result
  }

  /**
   * 检测音频峰值（高潮点）
   * 分析音频波形，识别音量突变和高能片段
   * @param inputPath 输入视频路径
   * @param segmentDuration 分析片段长度（秒）
   * @param peakThreshold 峰值阈值 (dB)，超过此值视为峰值
   */
  async detectAudioPeaks(
    inputPath: string,
    segmentDuration: number = 5,
    peakThreshold: number = -20
  ): Promise<AudioPeak[]> {
    return new Promise(async (resolve, _reject) => {
      try {
        // 首先获取视频时长
        const metadata = await this.getMetadata(inputPath)
        const duration = metadata.duration

        const peaks: AudioPeak[] = []
        const segments: { start: number; end: number }[] = []

        // 将视频分成多个片段进行分析
        for (let start = 0; start < duration; start += segmentDuration) {
          const end = Math.min(start + segmentDuration, duration)
          segments.push({ start, end })
        }

        // 对每个片段进行音量分析
        for (const segment of segments) {
          try {
            const volumeInfo = await this.analyzeSegmentVolume(
              inputPath,
              segment.start,
              segment.end - segment.start
            )

            if (volumeInfo.maxVolume > peakThreshold) {
              peaks.push({
                timestamp: segment.start + (segment.end - segment.start) / 2,
                volume: volumeInfo.maxVolume,
                duration: segment.end - segment.start
              })
            }
          } catch (err) {
            // 单个片段分析失败不影响整体
            logger.warn(`Failed to analyze segment ${segment.start}-${segment.end}:`, err)
          }
        }

        logger.info(`Detected ${peaks.length} audio peaks`)
        resolve(peaks)
      } catch (error) {
        logger.error('Audio peak detection error:', error)
        resolve([])
      }
    })
  }

  /**
   * 分析视频片段的音量
   */
  private analyzeSegmentVolume(
    inputPath: string,
    startTime: number,
    duration: number
  ): Promise<{ maxVolume: number; meanVolume: number }> {
    return new Promise((resolve, reject) => {
      let stderrData = ''

      ffmpeg(inputPath)
        .setStartTime(startTime)
        .setDuration(duration)
        .outputOptions([
          '-af', 'volumedetect',
          '-f', 'null'
        ])
        .output('-')
        .on('stderr', (line: string) => {
          stderrData += line + '\n'
        })
        .on('end', () => {
          // 解析volumedetect输出
          // 格式: [Parsed_volumedetect_0 @ ...] max_volume: -5.2 dB
          const maxMatch = stderrData.match(/max_volume:\s*([-\d.]+)\s*dB/)
          const meanMatch = stderrData.match(/mean_volume:\s*([-\d.]+)\s*dB/)

          resolve({
            maxVolume: maxMatch ? parseFloat(maxMatch[1]) : -100,
            meanVolume: meanMatch ? parseFloat(meanMatch[1]) : -100
          })
        })
        .on('error', (err) => {
          reject(err)
        })
        .run()
    })
  }

  /**
   * 提取视频关键帧用于AI分析
   * @param inputPath 输入视频路径
   * @param interval 提取间隔（秒），默认每5秒一帧
   * @param maxFrames 最大帧数，防止处理时间过长
   */
  async extractKeyFrames(
    inputPath: string,
    interval: number = 5,
    maxFrames: number = 20
  ): Promise<ExtractedFrame[]> {
    const framesDir = path.join(this.outputDir, 'frames', `${Date.now()}`)

    try {
      await mkdir(framesDir, { recursive: true })

      // 获取视频元数据
      const metadata = await this.getMetadata(inputPath)
      const duration = metadata.duration

      // 计算实际需要提取的帧数
      const frameCount = Math.min(Math.floor(duration / interval), maxFrames)

      if (frameCount === 0) {
        logger.warn('Video too short for frame extraction')
        return []
      }

      const frames: ExtractedFrame[] = []

      // 提取帧
      return new Promise((resolve, reject) => {
        const timestamps: number[] = []
        for (let i = 0; i < frameCount; i++) {
          timestamps.push(i * interval)
        }

        // 使用fps滤镜按间隔提取帧
        ffmpeg(inputPath)
          .outputOptions([
            '-vf', `fps=1/${interval}`,
            '-frames:v', String(maxFrames),
            '-q:v', '2'  // 高质量JPEG
          ])
          .output(path.join(framesDir, 'frame_%03d.jpg'))
          .on('end', async () => {
            // 读取生成的帧文件
            try {
              const files = await fs.promises.readdir(framesDir)
              const sortedFiles = files
                .filter(f => f.endsWith('.jpg'))
                .sort()

              for (let i = 0; i < sortedFiles.length; i++) {
                const framePath = path.join(framesDir, sortedFiles[i])
                frames.push({
                  timestamp: i * interval,
                  path: framePath,
                  width: metadata.width,
                  height: metadata.height
                })
              }

              logger.info(`Extracted ${frames.length} key frames`)
              resolve(frames)
            } catch (err) {
              reject(err)
            }
          })
          .on('error', (err) => {
            logger.error('Frame extraction error:', err)
            resolve([]) // 返回空数组而不是抛出错误
          })
          .run()
      })
    } catch (error) {
      logger.error('Failed to create frames directory:', error)
      return []
    }
  }

  /**
   * 在指定时间点提取单帧
   */
  async extractFrameAt(
    inputPath: string,
    timestamp: number,
    outputPath?: string
  ): Promise<string> {
    const output = outputPath || path.join(
      this.outputDir,
      'frames',
      `frame_${Date.now()}_${timestamp}.jpg`
    )

    // 确保目录存在
    await mkdir(path.dirname(output), { recursive: true })

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .setStartTime(timestamp)
        .outputOptions([
          '-frames:v', '1',
          '-q:v', '2'
        ])
        .output(output)
        .on('end', () => {
          resolve(output)
        })
        .on('error', (err) => {
          logger.error(`Failed to extract frame at ${timestamp}:`, err)
          reject(err)
        })
        .run()
    })
  }

  /**
   * 清理帧提取目录
   */
  async cleanupFrames(framesDir: string): Promise<void> {
    try {
      const files = await fs.promises.readdir(framesDir)
      for (const file of files) {
        await unlink(path.join(framesDir, file)).catch(() => {})
      }
      await fs.promises.rmdir(framesDir).catch(() => {})
      logger.info(`Cleaned up frames directory: ${framesDir}`)
    } catch (error) {
      logger.warn('Failed to cleanup frames directory:', error)
    }
  }

  /**
   * 从视频中提取音频
   * @param inputPath 输入视频路径
   * @param outputFilename 输出音频文件名（可选，默认生成）
   * @param format 音频格式 (mp3, wav, aac)
   */
  async extractAudio(
    inputPath: string,
    outputFilename?: string,
    format: 'mp3' | 'wav' | 'aac' = 'mp3'
  ): Promise<string> {
    const audioDir = path.join(this.outputDir, 'audio')
    await mkdir(audioDir, { recursive: true })

    const filename = outputFilename || `audio_${Date.now()}.${format}`
    const outputPath = path.join(audioDir, filename)

    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath)
        .noVideo()
        .audioCodec(format === 'mp3' ? 'libmp3lame' : format === 'wav' ? 'pcm_s16le' : 'aac')

      if (format === 'mp3') {
        command = command.audioBitrate('192k')
      } else if (format === 'wav') {
        command = command.audioFrequency(16000).audioChannels(1) // Whisper 推荐格式
      }

      command
        .on('start', (cmd) => {
          logger.info(`Extracting audio: ${cmd}`)
        })
        .on('end', () => {
          logger.info(`Audio extracted: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', (err) => {
          logger.error('Audio extraction error:', err)
          reject(err)
        })
        .save(outputPath)
    })
  }

  /**
   * 将音频与视频合并
   * @param videoPath 视频路径
   * @param audioPath 音频路径
   * @param outputFilename 输出文件名
   * @param options 合并选项
   */
  async mergeAudioWithVideo(
    videoPath: string,
    audioPath: string,
    outputFilename: string,
    options: {
      replaceAudio?: boolean      // 是否替换原音频（默认 false，混合）
      audioVolume?: number        // 新音频音量 (0-2, 1=原始)
      originalVolume?: number     // 原音频音量 (0-2, 1=原始)
    } = {}
  ): Promise<string> {
    const { replaceAudio = false, audioVolume = 1, originalVolume = 0.3 } = options
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)

    return new Promise((resolve, reject) => {
      let command = ffmpeg()
        .input(videoPath)
        .input(audioPath)

      if (replaceAudio) {
        // 替换原音频
        command = command
          .outputOptions([
            '-map', '0:v',
            '-map', '1:a',
            '-c:v', 'copy',
            '-c:a', 'aac',
            '-shortest'
          ])
      } else {
        // 混合音频
        command = command
          .complexFilter([
            `[0:a]volume=${originalVolume}[a1]`,
            `[1:a]volume=${audioVolume}[a2]`,
            `[a1][a2]amix=inputs=2:duration=first[aout]`
          ])
          .outputOptions([
            '-map', '0:v',
            '-map', '[aout]',
            '-c:v', 'copy',
            '-c:a', 'aac'
          ])
      }

      command
        .on('start', (cmd) => {
          logger.info(`Merging audio with video: ${cmd}`)
        })
        .on('end', () => {
          logger.info(`Audio merged: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', (err) => {
          logger.error('Audio merge error:', err)
          reject(err)
        })
        .save(outputPath)
    })
  }

  /**
   * 添加字幕到视频
   * @param videoPath 视频路径
   * @param subtitles 字幕数组
   * @param outputFilename 输出文件名
   * @param style 字幕样式
   */
  async addSubtitlesToVideo(
    videoPath: string,
    subtitles: Array<{ startTime: number; endTime: number; text: string }>,
    outputFilename: string,
    style: {
      fontSize?: number
      fontColor?: string
      backgroundColor?: string
      position?: 'top' | 'center' | 'bottom'
    } = {}
  ): Promise<string> {
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)
    const srtPath = path.join(this.outputDir, 'temp', `${Date.now()}.srt`)

    await mkdir(path.dirname(srtPath), { recursive: true })

    // 生成 SRT 格式字幕文件
    const srtContent = subtitles.map((sub, index) => {
      const formatTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600)
        const m = Math.floor((seconds % 3600) / 60)
        const s = Math.floor(seconds % 60)
        const ms = Math.floor((seconds % 1) * 1000)
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`
      }
      return `${index + 1}\n${formatTime(sub.startTime)} --> ${formatTime(sub.endTime)}\n${sub.text}\n`
    }).join('\n')

    await fs.promises.writeFile(srtPath, srtContent, 'utf-8')

    const { fontSize = 24, fontColor = 'white', position = 'bottom' } = style

    return new Promise((resolve, reject) => {
      ffmpeg(videoPath)
        .outputOptions([
          '-vf', `subtitles=${srtPath}:force_style='FontSize=${fontSize},PrimaryColour=&H${this.colorToASS(fontColor)},MarginV=${position === 'bottom' ? 50 : 20}'`,
        ])
        .videoCodec('libx264')
        .audioCodec('copy')
        .on('start', (cmd) => {
          logger.info(`Adding subtitles: ${cmd}`)
        })
        .on('end', async () => {
          await unlink(srtPath).catch(() => {})
          logger.info(`Subtitles added: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', async (err) => {
          await unlink(srtPath).catch(() => {})
          logger.error('Subtitle error:', err)
          reject(err)
        })
        .save(outputPath)
    })
  }

  /**
   * 颜色转换为 ASS 格式
   */
  private colorToASS(color: string): string {
    const colors: Record<string, string> = {
      white: 'FFFFFF',
      black: '000000',
      red: '0000FF',
      green: '00FF00',
      blue: 'FF0000',
      yellow: '00FFFF',
    }
    return colors[color.toLowerCase()] || 'FFFFFF'
  }
}

export const ffmpegService = new FFmpegService()
