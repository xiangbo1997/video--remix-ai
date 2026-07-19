import ffmpeg from 'fluent-ffmpeg'
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg'
import ffprobeInstaller from '@ffprobe-installer/ffprobe'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import { promisify } from 'util'
import { logger } from '../utils/logger'
import { parseMetadataPrintOutput } from '../utils/ffmpeg-metadata-parser'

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
 * 运动强度采样点（帧间差异分，0-1）
 */
export interface MotionSample {
  timestamp: number
  score: number
}

/**
 * 音频能量采样点（每秒窗口 RMS，dB）
 */
export interface AudioEnergySample {
  timestamp: number
  rmsDb: number
}

/**
 * 片段提取时的画面归一化参数（转场合并要求所有片段同尺寸同帧率）
 */
export interface ClipNormalizeOptions {
  width: number
  height: number
  fps?: number
  /** 源视频无音轨时置 false，避免音频滤镜链初始化失败 */
  includeAudio?: boolean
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

/**
 * 中间产物编码参数：多环节流水线会经历多次有损编码，
 * 中间环节用高质量快速档（crf 18 视觉近无损），避免代际画质衰减叠加
 */
const MEZZANINE_OPTIONS = ['-preset veryfast', '-crf 18']

/**
 * 成片发行编码参数：最终一次编码控制观感与体积
 */
const RELEASE_VIDEO_OPTIONS = ['-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p']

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
          ...MEZZANINE_OPTIONS,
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
   * @param normalize 归一化参数：统一分辨率/帧率/采样率，供后续 xfade 转场合并使用
   */
  async extractClip(
    inputPath: string,
    outputFilename: string,
    startTime: number,
    duration: number,
    normalize?: ClipNormalizeOptions
  ): Promise<string> {
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)

    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath)
        .setStartTime(startTime)
        .setDuration(duration)
        .videoCodec('libx264')
        .audioCodec('aac')
        .outputOptions([...MEZZANINE_OPTIONS])

      if (normalize) {
        const { width, height, fps = 30, includeAudio = true } = normalize
        command = command.videoFilters([
          `scale=${width}:${height}:force_original_aspect_ratio=decrease`,
          `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`,
          'setsar=1',
          `fps=${fps}`,
        ])

        if (includeAudio) {
          command = command.audioFilters(['aresample=44100']).audioChannels(2)
        } else {
          command = command.noAudio()
        }
      }

      command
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
   * 获取输出目录下的文件绝对路径
   */
  getOutputFilePath(kind: 'videos' | 'thumbnails' | 'audio', filename: string): string {
    return path.join(this.outputDir, kind, filename)
  }

  /**
   * 获取媒体文件时长（秒），兼容纯音频文件
   */
  async getMediaDuration(filePath: string): Promise<number> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (err, metadata) => {
        if (err) {
          return reject(err)
        }
        resolve(metadata.format.duration || 0)
      })
    })
  }

  /**
   * 检测文件是否包含音频流（无音轨的录屏/GIF 转码视频需走纯视频链路）
   */
  async hasAudioStream(inputPath: string): Promise<boolean> {
    return new Promise((resolve) => {
      ffmpeg.ffprobe(inputPath, (err, metadata) => {
        if (err) {
          logger.warn(`ffprobe failed for audio detection: ${err.message}`)
          return resolve(false)
        }
        resolve(metadata.streams.some(s => s.codec_type === 'audio'))
      })
    })
  }

  /**
   * 成片落盘：做一次发行编码（crf 20 控制观感与体积），可选对音频做 EBU R128 响度归一化
   * 中间环节均为 crf 18 高质量产物，发行编码是唯一决定最终观感的有损环节；
   * loudnorm I=-16 是短视频平台的通用目标响度，混剪片段间音量差会被抹平
   */
  async finalizeOutput(
    inputPath: string,
    outputFilename: string,
    options: { normalizeAudio?: boolean } = {}
  ): Promise<string> {
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)

    const audioOptions = options.normalizeAudio
      ? ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k']
      : ['-c:a', 'copy']

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions([
          ...RELEASE_VIDEO_OPTIONS,
          ...audioOptions,
          '-movflags', '+faststart',
        ])
        .on('start', (cmd) => {
          logger.info(`Finalizing with loudness normalization: ${cmd}`)
        })
        .on('end', () => {
          logger.info(`Output finalized: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', async (err) => {
          // 归一化失败不阻断出片，降级为直接拷贝
          logger.warn(`Loudness normalization failed, copying as-is: ${err.message}`)
          try {
            await fs.promises.copyFile(inputPath, outputPath)
            resolve(outputPath)
          } catch (copyErr) {
            reject(copyErr)
          }
        })
        .save(outputPath)
    })
  }

  /**
   * 裁剪视频到指定时长（重编码保证剪切点精确）
   */
  async trimVideo(
    inputPath: string,
    outputFilename: string,
    maxDuration: number
  ): Promise<string> {
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .duration(maxDuration)
        .videoCodec('libx264')
        .audioCodec('aac')
        .outputOptions([...MEZZANINE_OPTIONS, '-movflags +faststart'])
        .on('end', () => {
          logger.info(`Video trimmed to ${maxDuration}s: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', (err) => {
          logger.error('Trim error:', err)
          reject(err)
        })
        .save(outputPath)
    })
  }

  /**
   * xfade 支持的转场类型映射（配置值 → ffmpeg 滤镜参数）
   */
  private static readonly TRANSITION_MAP: Record<string, string> = {
    fade: 'fade',
    dissolve: 'dissolve',
    wipe: 'wipeleft',
    slide: 'slideleft',
    circle: 'circleopen',
    zoom: 'zoomin',
    flash: 'fadewhite',
  }

  /**
   * random 转场模式的候选池：每个衔接点随机挑选，成片更有变化感
   * 以快切类为主（fade/fadeblack/fadewhite 短时长下接近爆款视频的硬切+闪白节奏）
   */
  private static readonly TRANSITION_POOL: string[] = [
    'fade', 'fadeblack', 'fadewhite', 'slideleft', 'circleopen', 'smoothleft',
  ]

  /**
   * 带转场效果合并多个片段
   * 使用 xfade（画面）+ acrossfade（音频）级联；
   * 要求所有片段已通过 extractClip 的 normalize 参数统一了分辨率/帧率/采样率。
   * 转场会重叠消耗时长：总时长 = sum(片段) - (N-1) * 转场时长
   */
  async mergeClipsWithTransitions(
    clipPaths: string[],
    outputFilename: string,
    options: {
      transition?: string
      transitionDuration?: number
      maxDuration?: number
      /** 片段无音轨时置 false，跳过 acrossfade 链 */
      hasAudio?: boolean
    } = {}
  ): Promise<{ outputPath: string; transitionDuration: number; clipDurations: number[] }> {
    if (clipPaths.length === 0) {
      throw new Error('No clips to merge')
    }

    const hasAudio = options.hasAudio !== false
    const isRandom = options.transition === 'random'
    const transition = FFmpegService.TRANSITION_MAP[options.transition || 'fade'] || 'fade'
    // random 模式下每个衔接点独立随机挑选转场
    const pickTransition = (): string => isRandom
      ? FFmpegService.TRANSITION_POOL[Math.floor(Math.random() * FFmpegService.TRANSITION_POOL.length)]
      : transition
    const durations = await Promise.all(clipPaths.map(p => this.getMediaDuration(p)))
    const minDuration = Math.min(...durations)

    // 转场时长不能超过最短片段的 1/3，否则片段会被完全吃掉
    const transitionDuration = Math.min(options.transitionDuration ?? 0.75, minDuration / 3)

    // 片段太短或只有一个片段时退回普通拼接
    if (clipPaths.length < 2 || transitionDuration < 0.15) {
      const outputPath = await this.mergeClips(clipPaths, outputFilename)
      return { outputPath, transitionDuration: 0, clipDurations: durations }
    }

    const outputPath = path.join(this.outputDir, 'videos', outputFilename)
    const filters: string[] = []

    // 视频 xfade 级联：offset 为前序内容累计时长减去已消耗的转场重叠
    let offset = 0
    for (let i = 0; i < clipPaths.length - 1; i++) {
      const prevLabel = i === 0 ? '[0:v]' : `[v${i}]`
      const nextLabel = `[${i + 1}:v]`
      const outLabel = i === clipPaths.length - 2 ? '[vout]' : `[v${i + 1}]`
      offset += durations[i] - transitionDuration
      filters.push(
        `${prevLabel}${nextLabel}xfade=transition=${pickTransition()}:duration=${transitionDuration}:offset=${offset.toFixed(3)}${outLabel}`
      )
    }

    // 音频 acrossfade 级联（仅在片段包含音轨时）
    if (hasAudio) {
      for (let i = 0; i < clipPaths.length - 1; i++) {
        const prevLabel = i === 0 ? '[0:a]' : `[a${i}]`
        const nextLabel = `[${i + 1}:a]`
        const outLabel = i === clipPaths.length - 2 ? '[aout]' : `[a${i + 1}]`
        filters.push(
          `${prevLabel}${nextLabel}acrossfade=d=${transitionDuration}:c1=tri:c2=tri${outLabel}`
        )
      }
    }

    return new Promise((resolve, reject) => {
      let command = ffmpeg()
      for (const clipPath of clipPaths) {
        command = command.input(clipPath)
      }

      const mapOptions = hasAudio
        ? ['-map', '[vout]', '-map', '[aout]']
        : ['-map', '[vout]']

      command = command
        .complexFilter(filters)
        .outputOptions([
          ...mapOptions,
          '-movflags', '+faststart',
          '-preset', 'veryfast',
          '-crf', '18',
        ])
        .videoCodec('libx264')

      if (hasAudio) {
        command = command.audioCodec('aac')
      }

      if (options.maxDuration) {
        command = command.duration(options.maxDuration)
      }

      command
        .on('start', (cmd) => {
          logger.info(`Merging clips with ${transition} transitions: ${cmd}`)
        })
        .on('end', () => {
          logger.info(`Clips merged with transitions: ${outputPath}`)
          resolve({ outputPath, transitionDuration, clipDurations: durations })
        })
        .on('error', (err) => {
          logger.error('Transition merge error:', err)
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
  getRatioDimensions(ratio: string): { width: number; height: number } {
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
   * 执行一次"空输出"的 ffmpeg 分析遍历，收集完整 stderr 供解析
   */
  private runAnalysisPass(
    inputPath: string,
    outputOptions: string[],
    label: string
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let stderrData = ''

      ffmpeg(inputPath)
        .outputOptions(outputOptions)
        .output('-')
        .on('start', (cmd) => {
          logger.info(`${label}: ${cmd}`)
        })
        .on('stderr', (stderrLine: string) => {
          stderrData += stderrLine + '\n'
        })
        .on('end', () => {
          resolve(stderrData)
        })
        .on('error', (err) => {
          reject(err)
        })
        .run()
    })
  }

  /**
   * 分析画面运动强度
   * 单遍扫描：用低阈值 select + metadata=print 输出真实的 lavfi.scene_score，
   * 既是密集的运动强度曲线，也是场景切换检测的数据源
   * @param inputPath 输入视频路径
   * @param minScore 采样下限（过滤静止帧噪声）
   */
  async analyzeMotion(
    inputPath: string,
    minScore: number = 0.04
  ): Promise<MotionSample[]> {
    try {
      const stderr = await this.runAnalysisPass(
        inputPath,
        [
          '-vf', `select='gte(scene,${minScore})',metadata=print`,
          '-an',
          '-f', 'null',
        ],
        'Analyzing motion intensity'
      )

      const samples = parseMetadataPrintOutput(stderr, 'lavfi.scene_score')
        .map(s => ({ timestamp: s.timestamp, score: Math.min(1, Math.max(0, s.value)) }))

      logger.info(`Motion analysis: ${samples.length} samples collected`)
      return samples
    } catch (error) {
      logger.error('Motion analysis error:', error)
      return []
    }
  }

  /**
   * 分析音频能量曲线
   * 单遍扫描：asetnsamples 把音频切成每秒一帧，astats 输出每帧 RMS 响度，
   * 替代旧版"每 5 秒起一个 ffmpeg 进程"的低效实现
   * @param inputPath 输入视频路径
   */
  async analyzeAudioEnergy(inputPath: string): Promise<AudioEnergySample[]> {
    try {
      // 无音轨的视频直接返回空，避免音频滤镜链报错
      if (!(await this.hasAudioStream(inputPath))) {
        logger.info('No audio stream found, skipping audio energy analysis')
        return []
      }

      const stderr = await this.runAnalysisPass(
        inputPath,
        [
          '-vn',
          '-af', 'aresample=44100,asetnsamples=n=44100,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level',
          '-f', 'null',
        ],
        'Analyzing audio energy'
      )

      const samples = parseMetadataPrintOutput(stderr, 'lavfi.astats.Overall.RMS_level')
        .map(s => ({ timestamp: s.timestamp, rmsDb: s.value }))

      logger.info(`Audio energy analysis: ${samples.length} windows collected`)
      return samples
    } catch (error) {
      logger.error('Audio energy analysis error:', error)
      return []
    }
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
        // 混合音频（normalize=0 关闭 amix 默认的等分衰减，音量完全由前置 volume 控制）
        command = command
          .complexFilter([
            `[0:a]volume=${originalVolume}[a1]`,
            `[1:a]volume=${audioVolume}[a2]`,
            `[a1][a2]amix=inputs=2:duration=first:normalize=0[aout]`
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
   * 把多段配音按成片时间轴精确混入视频
   * 每段用 adelay 定位到指定起点；有原声时用 sidechaincompress 做闪避
   * （配音出现时原声自动压低，说完自动恢复），无原声时以静音轨为基底。
   * 视频流直接 copy，不产生画质损失。
   * @param segments 配音段列表，startTime 为成片时间轴上的起点（秒）
   */
  async mixVoiceoverIntoVideo(
    videoPath: string,
    segments: Array<{ audioPath: string; startTime: number }>,
    outputFilename: string,
    options: { videoHasAudio?: boolean } = {}
  ): Promise<string> {
    if (segments.length === 0) {
      throw new Error('No voiceover segments to mix')
    }

    const videoHasAudio = options.videoHasAudio !== false
    const outputPath = path.join(this.outputDir, 'videos', outputFilename)
    const videoDuration = await this.getMediaDuration(videoPath)

    const filters: string[] = []

    // 每段配音：统一采样率/声道 → adelay 定位到成片时间轴
    const segmentLabels: string[] = []
    for (let i = 0; i < segments.length; i++) {
      const delayMs = Math.max(0, Math.round(segments[i].startTime * 1000))
      const label = `[vo${i}]`
      filters.push(
        `[${i + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${delayMs}:all=1${label}`
      )
      segmentLabels.push(label)
    }

    // 汇成配音总线（多段间不做等分衰减）
    const busLabel = '[vobus]'
    if (segmentLabels.length > 1) {
      filters.push(
        `${segmentLabels.join('')}amix=inputs=${segmentLabels.length}:duration=longest:normalize=0${busLabel}`
      )
    } else {
      filters.push(`${segmentLabels[0]}acopy${busLabel}`)
    }

    if (videoHasAudio) {
      // 原声闪避：配音总线作为侧链触发压缩，混合时不再整体压低原声
      filters.push(`${busLabel}asplit=2[voduck][vomix]`)
      filters.push(
        `[0:a][voduck]sidechaincompress=threshold=0.02:ratio=8:attack=120:release=400[ducked]`
      )
      filters.push(`[ducked][vomix]amix=inputs=2:duration=first:normalize=0[aout]`)
    } else {
      // 无原声：静音轨定长为视频时长作基底，保证输出音轨与画面等长
      filters.push(
        `anullsrc=channel_layout=stereo:sample_rate=44100,atrim=0:${videoDuration.toFixed(3)}[silence]`
      )
      filters.push(`[silence]${busLabel}amix=inputs=2:duration=first:normalize=0[aout]`)
    }

    return new Promise((resolve, reject) => {
      let command = ffmpeg(videoPath)
      for (const segment of segments) {
        command = command.input(segment.audioPath)
      }

      command
        .complexFilter(filters)
        .outputOptions([
          '-map', '0:v',
          '-map', '[aout]',
          '-c:v', 'copy',
          '-c:a', 'aac',
          '-b:a', '192k',
        ])
        .on('start', (cmd) => {
          logger.info(`Mixing ${segments.length} voiceover segments: ${cmd}`)
        })
        .on('end', () => {
          logger.info(`Voiceover mixed: ${outputPath}`)
          resolve(outputPath)
        })
        .on('error', (err) => {
          logger.error('Voiceover mix error:', err)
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
      outline?: number
      marginV?: number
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

    const {
      fontSize = 18,
      fontColor = 'white',
      position = 'bottom',
      outline = 1.5,
      marginV,
    } = style

    // ASS 样式基于 libass 默认 PlayResY=288 的相对坐标系：
    // FontSize=18 约为画面高度 6%（爆款风格用 22 ≈ 7.6%），
    // 配合加粗 + 黑描边 + 软阴影，保证任意背景上可读
    const forceStyle = [
      'FontName=Noto Sans CJK SC',
      `FontSize=${fontSize}`,
      'Bold=1',
      `PrimaryColour=&H00${this.colorToASS(fontColor)}`,
      'OutlineColour=&H00000000',
      'BackColour=&H80000000',
      'BorderStyle=1',
      `Outline=${outline}`,
      'Shadow=0.8',
      `MarginV=${marginV ?? (position === 'bottom' ? 45 : 20)}`,
    ].join(',')

    return new Promise((resolve, reject) => {
      ffmpeg(videoPath)
        .outputOptions([
          '-vf', `subtitles=${srtPath}:force_style='${forceStyle}'`,
          ...MEZZANINE_OPTIONS,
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
