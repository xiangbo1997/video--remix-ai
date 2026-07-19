import ffmpeg from 'fluent-ffmpeg'
import path from 'path'
import { fileURLToPath } from 'url'
import { logger } from '../utils/logger'

const __filename = fileURLToPath(import.meta.url)
void path.dirname(__filename) // __dirname 保留以备后续使用

/**
 * 防侵权变换配置
 * 用于对视频进行足够的变换以规避平台内容检测
 */
export interface AntiCopyrightConfig {
  enabled: boolean
  // 画面变换
  mirrorHorizontal?: boolean    // 水平镜像
  mirrorVertical?: boolean      // 垂直镜像
  rotation?: number             // 轻微旋转角度 (-3 到 3 度)
  scale?: number                // 缩放比例 (0.9 - 1.1)
  cropPercent?: number          // 裁切百分比 (0 - 10%)
  // 速度变换
  speedFactor?: number          // 整体变速 (0.85 - 1.15)
  randomSpeedVariation?: boolean // 随机片段变速
  // 视觉干扰
  borderStyle?: 'none' | 'simple' | 'gradient' | 'blur'
  borderWidth?: number          // 边框宽度 (像素)
  borderColor?: string          // 边框颜色
  vignetteStrength?: number     // 暗角强度 (0 - 1)
  colorShift?: number           // 色调偏移 (-30 到 30)
  saturationAdjust?: number     // 饱和度调整 (0.8 - 1.2)
  brightnessAdjust?: number     // 亮度调整 (0.9 - 1.1)
  contrastAdjust?: number       // 对比度调整 (0.9 - 1.1)
  // 音频变换
  pitchShift?: number           // 音调偏移 (-5 到 5 半音)
  audioSpeed?: number           // 音频速度 (与视频同步或独立)
  backgroundMusicMix?: number   // 背景音乐混合比例 (0 - 0.5)
  // 水印遮挡
  coverOriginalWatermark?: boolean
  watermarkCoverPosition?: { x: number; y: number; width: number; height: number }
}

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

  // 防侵权配置
  antiCopyright?: AntiCopyrightConfig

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

  // 画中画效果
  pictureInPicture?: {
    overlayVideoPath: string
    position: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'center'
    scale: number  // 0.1 - 0.5（相对于主视频的比例）
    opacity?: number  // 0.0 - 1.0
    borderWidth?: number
    borderColor?: string
  }

  // 分屏效果
  splitScreen?: {
    layout: 'horizontal' | 'vertical' | 'grid2x2' | 'grid3x3'
    videos: string[]  // 视频路径数组
    gap?: number  // 分屏间隙（像素）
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
   * @param options.loop 音乐短于视频时循环铺底
   * @param options.videoHasAudio 视频无音轨时置 false，直接以音乐作为唯一音轨
   */
  async addBackgroundMusic(
    inputPath: string,
    outputPath: string,
    musicPath: string,
    musicVolume: number = 0.3,
    videoVolume: number = 1.0,
    options: { loop?: boolean; videoHasAudio?: boolean } = {}
  ): Promise<string> {
    const videoHasAudio = options.videoHasAudio !== false

    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath).input(musicPath)

      if (options.loop) {
        // -stream_loop 作用于最后添加的输入（音乐），amix duration=first 保证以视频时长为准
        command = command.inputOptions(['-stream_loop', '-1'])
      }

      if (videoHasAudio) {
        // normalize=0 关闭 amix 默认等分衰减，避免原声/配音被无故压低一半
        command = command
          .complexFilter([
            `[0:a]volume=${videoVolume}[a0]`,
            `[1:a]volume=${musicVolume}[a1]`,
            `[a0][a1]amix=inputs=2:duration=first:normalize=0[aout]`
          ])
          .outputOptions(['-map 0:v', '-map [aout]'])
      } else {
        // 视频无音轨：音乐直接作为音轨，-shortest 以视频时长截断循环音乐
        command = command
          .complexFilter([`[1:a]volume=${musicVolume}[aout]`])
          .outputOptions(['-map 0:v', '-map [aout]', '-shortest'])
      }

      // 只动音频，视频流直接 copy：省一次有损编码，也大幅缩短渲染时间
      command
        .outputOptions(['-c:v copy'])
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
   * 画中画效果（Picture-in-Picture）
   * 在主视频上叠加一个小窗口显示另一个视频
   */
  async applyPictureInPicture(
    mainVideoPath: string,
    overlayVideoPath: string,
    outputPath: string,
    options: {
      position?: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'center'
      scale?: number  // 0.1 - 0.5
      opacity?: number  // 0.0 - 1.0
      borderWidth?: number
      borderColor?: string
    } = {}
  ): Promise<string> {
    const {
      position = 'bottomRight',
      scale = 0.25,
      opacity = 1.0,
      borderWidth = 2,
      borderColor = 'white',
    } = options

    // 根据位置计算叠加坐标（基于主视频尺寸）
    const positionMap: Record<string, string> = {
      topLeft: '10:10',
      topRight: 'W-w-10:10',
      bottomLeft: '10:H-h-10',
      bottomRight: 'W-w-10:H-h-10',
      center: '(W-w)/2:(H-h)/2',
    }

    const overlayPos = positionMap[position] || positionMap.bottomRight

    // 构建复杂滤镜：缩放叠加视频 + 添加边框 + 调整透明度 + 叠加
    const filters: string[] = []

    // 缩放叠加视频为主视频的指定比例
    let pipFilter = `[1:v]scale=iw*${scale}:ih*${scale}`

    // 添加边框
    if (borderWidth > 0) {
      pipFilter += `,pad=iw+${borderWidth * 2}:ih+${borderWidth * 2}:${borderWidth}:${borderWidth}:${borderColor}`
    }

    // 调整透明度
    if (opacity < 1.0) {
      pipFilter += `,format=rgba,colorchannelmixer=aa=${opacity}`
    }

    pipFilter += '[pip]'
    filters.push(pipFilter)

    // 叠加到主视频
    filters.push(`[0:v][pip]overlay=${overlayPos}[out]`)

    return new Promise((resolve, reject) => {
      ffmpeg(mainVideoPath)
        .input(overlayVideoPath)
        .complexFilter(filters)
        .outputOptions(['-map [out]', '-map 0:a?'])
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => {
          logger.info(`Picture-in-Picture applied: position=${position}, scale=${scale}`)
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }

  /**
   * 分屏效果（Split Screen）
   * 将多个视频拼接在同一画面中显示
   */
  async applySplitScreen(
    videoPaths: string[],
    outputPath: string,
    options: {
      layout?: 'horizontal' | 'vertical' | 'grid2x2' | 'grid3x3'
      outputWidth?: number
      outputHeight?: number
      gap?: number  // 分屏间隙
      backgroundColor?: string
    } = {}
  ): Promise<string> {
    const {
      layout = 'horizontal',
      outputWidth = 1920,
      outputHeight = 1080,
      gap = 0,
      backgroundColor = 'black',
    } = options

    if (videoPaths.length === 0) {
      throw new Error('At least one video is required for split screen')
    }

    // 根据布局计算每个视频的尺寸和位置
    const layoutConfig = this.calculateSplitLayout(
      layout,
      videoPaths.length,
      outputWidth,
      outputHeight,
      gap
    )

    // 构建FFmpeg命令
    const command = ffmpeg()

    // 添加所有输入视频
    for (const videoPath of videoPaths) {
      command.input(videoPath)
    }

    // 构建复杂滤镜
    const filters: string[] = []

    // 创建背景画布
    filters.push(`color=c=${backgroundColor}:s=${outputWidth}x${outputHeight}:d=10[bg]`)

    // 缩放每个视频并叠加到背景
    let lastOutput = '[bg]'

    for (let i = 0; i < Math.min(videoPaths.length, layoutConfig.positions.length); i++) {
      const pos = layoutConfig.positions[i]
      const inputLabel = `[${i}:v]`
      const scaledLabel = `[v${i}]`
      const outputLabel = i === Math.min(videoPaths.length, layoutConfig.positions.length) - 1 ? '[out]' : `[tmp${i}]`

      // 缩放视频到指定尺寸
      filters.push(`${inputLabel}scale=${pos.width}:${pos.height}:force_original_aspect_ratio=decrease,pad=${pos.width}:${pos.height}:(ow-iw)/2:(oh-ih)/2${scaledLabel}`)

      // 叠加到背景
      filters.push(`${lastOutput}${scaledLabel}overlay=${pos.x}:${pos.y}${outputLabel}`)

      lastOutput = outputLabel
    }

    return new Promise((resolve, reject) => {
      command
        .complexFilter(filters)
        .outputOptions(['-map [out]', '-map 0:a?'])
        .videoCodec('libx264')
        .audioCodec('aac')
        .duration(10)  // 默认10秒，可根据最短视频调整
        .on('end', () => {
          logger.info(`Split screen applied: layout=${layout}, videos=${videoPaths.length}`)
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }

  /**
   * 计算分屏布局位置
   */
  private calculateSplitLayout(
    layout: string,
    videoCount: number,
    width: number,
    height: number,
    gap: number
  ): { positions: Array<{ x: number; y: number; width: number; height: number }> } {
    const positions: Array<{ x: number; y: number; width: number; height: number }> = []

    switch (layout) {
      case 'horizontal': {
        // 水平排列
        const cellWidth = Math.floor((width - gap * (videoCount - 1)) / videoCount)
        for (let i = 0; i < videoCount; i++) {
          positions.push({
            x: i * (cellWidth + gap),
            y: 0,
            width: cellWidth,
            height: height,
          })
        }
        break
      }

      case 'vertical': {
        // 垂直排列
        const cellHeight = Math.floor((height - gap * (videoCount - 1)) / videoCount)
        for (let i = 0; i < videoCount; i++) {
          positions.push({
            x: 0,
            y: i * (cellHeight + gap),
            width: width,
            height: cellHeight,
          })
        }
        break
      }

      case 'grid2x2': {
        // 2x2 网格布局
        const cellWidth = Math.floor((width - gap) / 2)
        const cellHeight = Math.floor((height - gap) / 2)
        const gridPositions = [
          { x: 0, y: 0 },
          { x: cellWidth + gap, y: 0 },
          { x: 0, y: cellHeight + gap },
          { x: cellWidth + gap, y: cellHeight + gap },
        ]
        for (let i = 0; i < Math.min(4, videoCount); i++) {
          positions.push({
            ...gridPositions[i],
            width: cellWidth,
            height: cellHeight,
          })
        }
        break
      }

      case 'grid3x3': {
        // 3x3 网格布局
        const cellWidth = Math.floor((width - gap * 2) / 3)
        const cellHeight = Math.floor((height - gap * 2) / 3)
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 3; col++) {
            if (positions.length < videoCount) {
              positions.push({
                x: col * (cellWidth + gap),
                y: row * (cellHeight + gap),
                width: cellWidth,
                height: cellHeight,
              })
            }
          }
        }
        break
      }

      default: {
        // 默认水平排列
        const defaultCellWidth = Math.floor(width / Math.max(1, videoCount))
        for (let i = 0; i < videoCount; i++) {
          positions.push({
            x: i * defaultCellWidth,
            y: 0,
            width: defaultCellWidth,
            height: height,
          })
        }
      }
    }

    return { positions }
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

      // 6. 画中画效果
      if (effects.pictureInPicture) {
        const tempPath = this.getTempPath(outputPath, tempIndex++)
        await this.applyPictureInPicture(
          currentPath,
          effects.pictureInPicture.overlayVideoPath,
          tempPath,
          {
            position: effects.pictureInPicture.position,
            scale: effects.pictureInPicture.scale,
            opacity: effects.pictureInPicture.opacity,
            borderWidth: effects.pictureInPicture.borderWidth,
            borderColor: effects.pictureInPicture.borderColor,
          }
        )
        currentPath = tempPath
      }

      // 7. 分屏效果（如果提供了分屏配置，则覆盖当前视频）
      if (effects.splitScreen && effects.splitScreen.videos.length > 0) {
        const tempPath = this.getTempPath(outputPath, tempIndex++)
        // 将当前视频作为第一个视频加入分屏
        const allVideos = [currentPath, ...effects.splitScreen.videos]
        await this.applySplitScreen(
          allVideos,
          tempPath,
          {
            layout: effects.splitScreen.layout,
            gap: effects.splitScreen.gap,
          }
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

  // ==================== 防侵权功能 ====================

  /**
   * 应用防侵权变换（一次性应用所有变换，提高效率）
   * 通过组合多种变换来规避平台的内容指纹检测
   */
  async applyAntiCopyrightTransform(
    inputPath: string,
    outputPath: string,
    config: AntiCopyrightConfig,
    options: { hasAudio?: boolean } = {}
  ): Promise<string> {
    if (!config.enabled) {
      // 如果未启用，直接复制文件
      const fs = await import('fs')
      await fs.promises.copyFile(inputPath, outputPath)
      return outputPath
    }

    const hasAudio = options.hasAudio !== false

    const videoFilters: string[] = []
    const audioFilters: string[] = []

    // 1. 画面变换
    // 水平镜像
    if (config.mirrorHorizontal) {
      videoFilters.push('hflip')
    }

    // 垂直镜像
    if (config.mirrorVertical) {
      videoFilters.push('vflip')
    }

    // 轻微旋转 + 缩放裁切（避免黑边）
    if (config.rotation && config.rotation !== 0) {
      const angle = config.rotation * Math.PI / 180
      // 旋转后需要放大以填充黑边
      const scaleFactor = 1 / Math.cos(Math.abs(angle)) * 1.02
      videoFilters.push(`rotate=${config.rotation}*PI/180:fillcolor=black`)
      videoFilters.push(`scale=iw*${scaleFactor}:ih*${scaleFactor}`)
      videoFilters.push('crop=iw/1.02:ih/1.02')
    }

    // 缩放
    if (config.scale && config.scale !== 1.0) {
      videoFilters.push(`scale=iw*${config.scale}:ih*${config.scale}`)
    }

    // 裁切（从边缘裁切一定百分比）
    if (config.cropPercent && config.cropPercent > 0) {
      const cropRatio = 1 - config.cropPercent / 100
      videoFilters.push(`crop=iw*${cropRatio}:ih*${cropRatio}`)
    }

    // 2. 色彩调整
    // 色调偏移
    if (config.colorShift && config.colorShift !== 0) {
      videoFilters.push(`hue=h=${config.colorShift}`)
    }

    // 饱和度调整
    if (config.saturationAdjust && config.saturationAdjust !== 1.0) {
      videoFilters.push(`eq=saturation=${config.saturationAdjust}`)
    }

    // 亮度调整
    if (config.brightnessAdjust && config.brightnessAdjust !== 1.0) {
      const brightness = (config.brightnessAdjust - 1) * 0.5
      videoFilters.push(`eq=brightness=${brightness}`)
    }

    // 对比度调整
    if (config.contrastAdjust && config.contrastAdjust !== 1.0) {
      videoFilters.push(`eq=contrast=${config.contrastAdjust}`)
    }

    // 3. 视觉干扰效果
    // 暗角效果
    if (config.vignetteStrength && config.vignetteStrength > 0) {
      videoFilters.push(`vignette=PI/${4 - config.vignetteStrength * 2}`)
    }

    // 边框效果
    if (config.borderStyle && config.borderStyle !== 'none' && config.borderWidth) {
      const bw = config.borderWidth
      const bc = config.borderColor || 'black'

      if (config.borderStyle === 'simple') {
        videoFilters.push(`pad=iw+${bw * 2}:ih+${bw * 2}:${bw}:${bw}:${bc}`)
      } else if (config.borderStyle === 'gradient') {
        // 渐变边框效果
        videoFilters.push(`pad=iw+${bw * 2}:ih+${bw * 2}:${bw}:${bw}:black`)
        videoFilters.push('vignette=PI/4')
      } else if (config.borderStyle === 'blur') {
        // 模糊边框效果（画面缩小，边缘用模糊填充）
        videoFilters.push(`split[main][blur]`)
        videoFilters.push(`[blur]scale=iw*1.1:ih*1.1,boxblur=20:20[blurred]`)
        videoFilters.push(`[blurred][main]overlay=(W-w)/2:(H-h)/2`)
      }
    }

    // 4. 水印遮挡（用模糊块覆盖原水印位置）
    if (config.coverOriginalWatermark && config.watermarkCoverPosition) {
      const pos = config.watermarkCoverPosition
      videoFilters.push(
        `delogo=x=${pos.x}:y=${pos.y}:w=${pos.width}:h=${pos.height}:show=0`
      )
    }

    // 5. 音频变换
    // 变速（音频）
    if (config.speedFactor && config.speedFactor !== 1.0) {
      // 视频变速
      videoFilters.push(`setpts=${1 / config.speedFactor}*PTS`)
      // 音频变速（使用 atempo，范围 0.5-2.0）
      const audioSpeed = Math.max(0.5, Math.min(2.0, config.speedFactor))
      audioFilters.push(`atempo=${audioSpeed}`)
    }

    // 音调偏移
    if (config.pitchShift && config.pitchShift !== 0) {
      // 使用 asetrate 和 atempo 组合实现变调不变速
      const pitchFactor = Math.pow(2, config.pitchShift / 12)
      audioFilters.push(`asetrate=44100*${pitchFactor},aresample=44100`)
    }

    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath)

      // 应用视频滤镜
      if (videoFilters.length > 0) {
        command = command.videoFilters(videoFilters)
      }

      // 应用音频滤镜（视频无音轨时跳过，避免滤镜链初始化失败）
      if (hasAudio && audioFilters.length > 0) {
        command = command.audioFilters(audioFilters)
      }

      command
        .videoCodec('libx264')
        .audioCodec('aac')
        .outputOptions(['-preset veryfast', '-crf 18'])
        .on('start', (cmd) => {
          logger.info(`Anti-copyright transform started: ${cmd}`)
        })
        .on('end', () => {
          logger.info('Anti-copyright transform completed')
          resolve(outputPath)
        })
        .on('error', (err) => {
          logger.error('Anti-copyright transform error:', err)
          reject(err)
        })
        .save(outputPath)
    })
  }

  /**
   * 生成随机防侵权配置
   * 自动生成一组随机但合理的变换参数
   */
  generateRandomAntiCopyrightConfig(strength: 'low' | 'medium' | 'high' = 'medium'): AntiCopyrightConfig {
    const random = (min: number, max: number) => Math.random() * (max - min) + min
    const randomBool = (probability: number = 0.5) => Math.random() < probability

    // 各档参数收敛在"观感不劣化"边界内：
    // 指纹扰动主要靠镜像（零画质损失）+ 轻裁切 + 微量色彩/速度偏移，
    // 大幅 hue 偏移会让肤色失真、变调会让人声发怪，属于"为防检测毁片"，一律不用
    const ranges = {
      low: {
        rotation: [0, 0],
        scale: [0.99, 1.01],
        cropPercent: [0, 1],
        speedFactor: [0.99, 1.02],
        colorShift: [-2, 2],
        saturation: [0.98, 1.02],
        brightness: [0.99, 1.01],
        contrast: [0.99, 1.01],
        pitchShift: [0, 0],
        mirrorProb: 0.3,
        vignetteProb: 0,
      },
      medium: {
        rotation: [-0.5, 0.5],
        scale: [0.98, 1.03],
        cropPercent: [1, 3],
        speedFactor: [0.98, 1.04],
        colorShift: [-4, 4],
        saturation: [0.96, 1.04],
        brightness: [0.98, 1.02],
        contrast: [0.98, 1.03],
        pitchShift: [0, 0],
        mirrorProb: 0.5,
        vignetteProb: 0.2,
      },
      high: {
        rotation: [-1, 1],
        scale: [0.95, 1.06],
        cropPercent: [3, 6],
        speedFactor: [0.95, 1.06],
        colorShift: [-8, 8],
        saturation: [0.92, 1.08],
        brightness: [0.96, 1.04],
        contrast: [0.95, 1.05],
        pitchShift: [-1, 1],
        mirrorProb: 0.7,
        vignetteProb: 0.4,
      },
    }

    const r = ranges[strength]

    return {
      enabled: true,
      mirrorHorizontal: randomBool(r.mirrorProb),
      mirrorVertical: false, // 垂直镜像通常不使用，会很奇怪
      rotation: random(r.rotation[0], r.rotation[1]),
      scale: random(r.scale[0], r.scale[1]),
      cropPercent: random(r.cropPercent[0], r.cropPercent[1]),
      speedFactor: random(r.speedFactor[0], r.speedFactor[1]),
      colorShift: random(r.colorShift[0], r.colorShift[1]),
      saturationAdjust: random(r.saturation[0], r.saturation[1]),
      brightnessAdjust: random(r.brightness[0], r.brightness[1]),
      contrastAdjust: random(r.contrast[0], r.contrast[1]),
      vignetteStrength: randomBool(r.vignetteProb) ? random(0.05, 0.15) : 0,
      pitchShift: random(r.pitchShift[0], r.pitchShift[1]),
      borderStyle: 'none',
    }
  }

  /**
   * 添加动态贴纸/表情层
   * 在视频上叠加动态元素增加原创性
   */
  async addDynamicOverlay(
    inputPath: string,
    outputPath: string,
    overlayConfig: {
      type: 'emoji' | 'sticker' | 'text'
      content: string
      position: 'random' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'
      startTime?: number
      duration?: number
      animation?: 'bounce' | 'fade' | 'slide' | 'none'
    }
  ): Promise<string> {
    const positions: Record<string, string> = {
      topLeft: '20:20',
      topRight: 'W-w-20:20',
      bottomLeft: '20:H-h-20',
      bottomRight: 'W-w-20:H-h-20',
      random: `${Math.floor(Math.random() * 100) + 50}:${Math.floor(Math.random() * 100) + 50}`,
    }

    const pos = positions[overlayConfig.position] || positions.bottomRight

    // 使用 drawtext 添加文字/表情
    const textFilter = `drawtext=text='${overlayConfig.content}':fontsize=48:fontcolor=white:x=${pos.split(':')[0]}:y=${pos.split(':')[1]}:enable='between(t,${overlayConfig.startTime || 0},${(overlayConfig.startTime || 0) + (overlayConfig.duration || 9999)})'`

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .videoFilters(textFilter)
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => {
          logger.info('Dynamic overlay added')
          resolve(outputPath)
        })
        .on('error', reject)
        .save(outputPath)
    })
  }

  /**
   * 智能水印检测区域（常见水印位置）
   * 返回可能存在水印的区域坐标
   */
  getCommonWatermarkPositions(width: number, height: number): Array<{ x: number; y: number; width: number; height: number; name: string }> {
    return [
      // 右下角（最常见）
      { x: Math.floor(width * 0.75), y: Math.floor(height * 0.85), width: Math.floor(width * 0.2), height: Math.floor(height * 0.1), name: 'bottomRight' },
      // 左下角
      { x: Math.floor(width * 0.05), y: Math.floor(height * 0.85), width: Math.floor(width * 0.2), height: Math.floor(height * 0.1), name: 'bottomLeft' },
      // 右上角
      { x: Math.floor(width * 0.75), y: Math.floor(height * 0.02), width: Math.floor(width * 0.2), height: Math.floor(height * 0.08), name: 'topRight' },
      // 左上角
      { x: Math.floor(width * 0.05), y: Math.floor(height * 0.02), width: Math.floor(width * 0.2), height: Math.floor(height * 0.08), name: 'topLeft' },
      // 中央底部（抖音/快手常见）
      { x: Math.floor(width * 0.3), y: Math.floor(height * 0.9), width: Math.floor(width * 0.4), height: Math.floor(height * 0.08), name: 'bottomCenter' },
    ]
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
