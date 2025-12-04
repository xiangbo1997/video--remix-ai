import ffmpeg from 'fluent-ffmpeg'
import path from 'path'
import { fileURLToPath } from 'url'
import { logger } from '../utils/logger'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export interface VideoEffects {
  // 画面处理
  filter?: 'vintage' | 'blackwhite' | 'blur' | 'sharpen' | 'none'
  speed?: number  // 0.8 - 1.2
  mirror?: boolean
  crop?: {
    x: number
    y: number
    width: number
    height: number
  }
  
  // 文字和配音
  subtitles?: {
    text: string
    position: 'top' | 'bottom' | 'center'
    fontSize: number
    color: string
  }[]
  
  // 音频处理
  backgroundMusic?: string
  musicVolume?: number  // 0.0 - 1.0
  audioVolume?: number  // 0.0 - 2.0
  
  // 特效
  transition?: 'fade' | 'dissolve' | 'wipe' | 'none'
  watermark?: {
    imagePath: string
    position: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'
    opacity: number
  }
}

/**
 * 视频特效服务
 */
export class VideoEffectsService {
  /**
   * 应用视频滤镜
   */
  async applyFilter(
    inputPath: string,
    outputPath: string,
    filter: string
  ): Promise<string> {
    const filters: Record<string, string> = {
      vintage: 'curves=vintage',
      blackwhite: 'hue=s=0',
      blur: 'boxblur=2:1',
      sharpen: 'unsharp=5:5:1.0:5:5:0.0',
      none: '',
    }
    
    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath)
      
      if (filters[filter]) {
        command = command.videoFilters(filters[filter])
      }
      
      command
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => {
          logger.info(`Filter applied: ${filter}`)
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }
  
  /**
   * 调整视频速度
   */
  async adjustSpeed(
    inputPath: string,
    outputPath: string,
    speed: number
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .videoFilters(`setpts=${1/speed}*PTS`)
        .audioFilters(`atempo=${speed}`)
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => {
          logger.info(`Speed adjusted: ${speed}x`)
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }
  
  /**
   * 镜像翻转
   */
  async mirrorVideo(
    inputPath: string,
    outputPath: string
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .videoFilters('hflip')
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => {
          logger.info('Video mirrored')
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }
  
  /**
   * 添加水印
   */
  async addWatermark(
    inputPath: string,
    outputPath: string,
    watermarkPath: string,
    position: string,
    opacity: number = 0.5
  ): Promise<string> {
    const positions: Record<string, string> = {
      topLeft: '10:10',
      topRight: 'W-w-10:10',
      bottomLeft: '10:H-h-10',
      bottomRight: 'W-w-10:H-h-10',
    }
    
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .input(watermarkPath)
        .complexFilter([
          `[1:v]format=rgba,colorchannelmixer=aa=${opacity}[watermark]`,
          `[0:v][watermark]overlay=${positions[position] || '10:10'}`
        ])
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => {
          logger.info('Watermark added')
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }
  
  /**
   * 添加字幕
   */
  async addSubtitles(
    inputPath: string,
    outputPath: string,
    subtitles: Array<{
      text: string
      startTime: number
      endTime: number
      position?: string
      fontSize?: number
      color?: string
    }>
  ): Promise<string> {
    // 创建字幕文件（SRT格式）
    const srtContent = subtitles.map((sub, index) => {
      const start = this.formatTime(sub.startTime)
      const end = this.formatTime(sub.endTime)
      return `${index + 1}\n${start} --> ${end}\n${sub.text}\n`
    }).join('\n')
    
    const srtPath = inputPath.replace(/\.[^.]+$/, '.srt')
    const fs = await import('fs')
    await fs.promises.writeFile(srtPath, srtContent)
    
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions([
          `-vf subtitles=${srtPath}:force_style='FontSize=24,PrimaryColour=&HFFFFFF&'`
        ])
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', async () => {
          // 删除临时字幕文件
          await fs.promises.unlink(srtPath).catch(() => {})
          logger.info('Subtitles added')
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }
  
  /**
   * 添加背景音乐
   */
  async addBackgroundMusic(
    inputPath: string,
    outputPath: string,
    musicPath: string,
    musicVolume: number = 0.3,
    videoVolume: number = 1.0
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .input(musicPath)
        .complexFilter([
          `[0:a]volume=${videoVolume}[a0]`,
          `[1:a]volume=${musicVolume}[a1]`,
          `[a0][a1]amix=inputs=2:duration=first[aout]`
        ])
        .outputOptions(['-map 0:v', '-map [aout]'])
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => {
          logger.info('Background music added')
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }
  
  /**
   * 添加转场效果
   */
  async addTransition(
    input1Path: string,
    input2Path: string,
    outputPath: string,
    transitionType: string = 'fade',
    duration: number = 1
  ): Promise<string> {
    const transitions: Record<string, string> = {
      fade: 'fade',
      dissolve: 'dissolve',
      wipe: 'wipeleft',
    }
    
    return new Promise((resolve, reject) => {
      ffmpeg(input1Path)
        .input(input2Path)
        .complexFilter([
          `[0:v][1:v]xfade=transition=${transitions[transitionType] || 'fade'}:duration=${duration}:offset=0[v]`
        ])
        .outputOptions(['-map [v]'])
        .videoCodec('libx264')
        .on('end', () => {
          logger.info(`Transition added: ${transitionType}`)
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }
  
  /**
   * 综合应用多种效果
   */
  async applyEffects(
    inputPath: string,
    outputPath: string,
    effects: VideoEffects
  ): Promise<string> {
    let currentPath = inputPath
    let tempIndex = 0
    
    try {
      // 1. 应用滤镜
      if (effects.filter && effects.filter !== 'none') {
        const tempPath = this.getTempPath(outputPath, tempIndex++)
        await this.applyFilter(currentPath, tempPath, effects.filter)
        currentPath = tempPath
      }
      
      // 2. 调整速度
      if (effects.speed && effects.speed !== 1.0) {
        const tempPath = this.getTempPath(outputPath, tempIndex++)
        await this.adjustSpeed(currentPath, tempPath, effects.speed)
        currentPath = tempPath
      }
      
      // 3. 镜像
      if (effects.mirror) {
        const tempPath = this.getTempPath(outputPath, tempIndex++)
        await this.mirrorVideo(currentPath, tempPath)
        currentPath = tempPath
      }
      
      // 4. 添加水印
      if (effects.watermark) {
        const tempPath = this.getTempPath(outputPath, tempIndex++)
        await this.addWatermark(
          currentPath,
          tempPath,
          effects.watermark.imagePath,
          effects.watermark.position,
          effects.watermark.opacity
        )
        currentPath = tempPath
      }
      
      // 5. 添加背景音乐
      if (effects.backgroundMusic) {
        const tempPath = this.getTempPath(outputPath, tempIndex++)
        await this.addBackgroundMusic(
          currentPath,
          tempPath,
          effects.backgroundMusic,
          effects.musicVolume,
          effects.audioVolume
        )
        currentPath = tempPath
      }
      
      // 最后移动到输出路径
      if (currentPath !== outputPath) {
        const fs = await import('fs')
        await fs.promises.copyFile(currentPath, outputPath)
      }
      
      return outputPath
    } finally {
      // 清理临时文件
      await this.cleanupTempFiles(outputPath, tempIndex)
    }
  }
  
  /**
   * 格式化时间为SRT格式
   */
  private formatTime(seconds: number): string {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    const ms = Math.floor((seconds % 1) * 1000)
    
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`
  }
  
  /**
   * 获取临时文件路径
   */
  private getTempPath(basePath: string, index: number): string {
    const dir = path.dirname(basePath)
    const ext = path.extname(basePath)
    const name = path.basename(basePath, ext)
    return path.join(dir, `${name}_temp${index}${ext}`)
  }
  
  /**
   * 清理临时文件
   */
  private async cleanupTempFiles(basePath: string, count: number): Promise<void> {
    const fs = await import('fs')
    for (let i = 0; i < count; i++) {
      const tempPath = this.getTempPath(basePath, i)
      await fs.promises.unlink(tempPath).catch(() => {})
    }
  }
}

export const videoEffectsService = new VideoEffectsService()
