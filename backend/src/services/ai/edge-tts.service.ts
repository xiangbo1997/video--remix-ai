/**
 * Edge TTS 服务实现（免费）
 * 使用 Microsoft Edge 的文本转语音服务
 */
import { spawn } from 'child_process'
import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import { IAIService, VideoAnalysisResult, TextGenerationResult, TTSResult, AIServiceConfig, FrameAnalysisResult } from './ai-service.interface'
import { ffmpegService } from '../ffmpeg.service'
import { logger } from '../../utils/logger'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * 可用的 Edge TTS 语音列表
 */
export const EDGE_TTS_VOICES = {
  // 中文语音
  'zh-CN-XiaoxiaoNeural': '晓晓（女声，温柔）',
  'zh-CN-YunxiNeural': '云希（男声，年轻）',
  'zh-CN-YunjianNeural': '云健（男声，新闻）',
  'zh-CN-XiaoyiNeural': '晓伊（女声，活泼）',
  'zh-CN-YunyangNeural': '云扬（男声，专业）',
  'zh-CN-XiaochenNeural': '晓辰（女声，温暖）',
  'zh-CN-XiaohanNeural': '晓涵（女声，情感）',
  'zh-CN-XiaomengNeural': '晓梦（女声，甜美）',
  'zh-CN-XiaomoNeural': '晓墨（女声，知性）',
  'zh-CN-XiaoqiuNeural': '晓秋（女声，成熟）',
  'zh-CN-XiaoruiNeural': '晓睿（女声，理性）',
  'zh-CN-XiaoshuangNeural': '晓双（女声，童声）',
  'zh-CN-XiaoxuanNeural': '晓萱（女声，甜美）',
  'zh-CN-XiaoyanNeural': '晓颜（女声，温和）',
  'zh-CN-XiaoyouNeural': '晓悠（女声，童声）',
  'zh-CN-YunfengNeural': '云枫（男声，成熟）',
  'zh-CN-YunhaoNeural': '云皓（男声，广告）',
  'zh-CN-YunxiaNeural': '云夏（男声，童声）',
  'zh-CN-YunzeNeural': '云泽（男声，旁白）',
  // 英文语音
  'en-US-JennyNeural': 'Jenny（女声，美式英语）',
  'en-US-GuyNeural': 'Guy（男声，美式英语）',
  'en-US-AriaNeural': 'Aria（女声，美式英语）',
  'en-US-DavisNeural': 'Davis（男声，美式英语）',
  'en-GB-SoniaNeural': 'Sonia（女声，英式英语）',
  'en-GB-RyanNeural': 'Ryan（男声，英式英语）',
}

/**
 * Edge TTS 服务（免费语音合成）
 * 注意：此服务不支持视频分析和文本生成，仅支持 TTS
 */
export class EdgeTTSService implements IAIService {
  private defaultVoice: string
  private outputDir: string

  constructor(config: AIServiceConfig = {}) {
    // 默认使用晓晓（女声）
    this.defaultVoice = config.model || 'zh-CN-XiaoxiaoNeural'
    this.outputDir = path.join(__dirname, '../../../outputs/audio')
    this.ensureOutputDir()
  }

  private async ensureOutputDir(): Promise<void> {
    try {
      await fs.mkdir(this.outputDir, { recursive: true })
    } catch (error) {
      // 目录已存在
    }
  }

  getName(): string {
    return 'Edge TTS'
  }

  async isAvailable(): Promise<boolean> {
    // 检查 edge-tts Python 包是否安装
    return new Promise((resolve) => {
      const process = spawn('edge-tts', ['--version'])

      process.on('close', (code) => {
        if (code === 0) {
          resolve(true)
        } else {
          // edge-tts 未安装，提示安装
          logger.warn('edge-tts not installed. Install with: pip install edge-tts')
          resolve(false)
        }
      })

      process.on('error', () => {
        logger.warn('edge-tts not installed. Install with: pip install edge-tts')
        resolve(false)
      })

      // 设置超时
      setTimeout(() => {
        process.kill()
        resolve(false)
      }, 5000)
    })
  }

  /**
   * 语音合成
   * 使用 edge-tts 命令行工具生成音频
   */
  async textToSpeech(
    text: string,
    options?: { voice?: string; speed?: number; language?: string }
  ): Promise<TTSResult> {
    await this.ensureOutputDir()

    const voice = options?.voice || this.defaultVoice
    const speed = options?.speed || 1.0

    // 生成输出文件名
    const filename = `tts_edge_${Date.now()}.mp3`
    const audioPath = path.join(this.outputDir, filename)

    logger.info(`Generating speech with Edge TTS: voice=${voice}, speed=${speed}`)

    // 构建 edge-tts 命令
    const args = [
      '--voice', voice,
      '--text', text,
      '--write-media', audioPath,
    ]

    // 添加速度调整（使用 rate 参数）
    if (speed !== 1.0) {
      // speed 1.0 = +0%, 0.8 = -20%, 1.2 = +20%
      const ratePercent = Math.round((speed - 1) * 100)
      const rateStr = ratePercent >= 0 ? `+${ratePercent}%` : `${ratePercent}%`
      args.push('--rate', rateStr)
    }

    return new Promise((resolve, reject) => {
      const process = spawn('edge-tts', args)

      let stderr = ''
      process.stderr.on('data', (data) => {
        stderr += data.toString()
      })

      process.on('close', async (code) => {
        if (code === 0) {
          try {
            // 检查文件是否生成
            const stats = await fs.stat(audioPath)

            // 用 ffprobe 实测音频时长；探测失败时按字数估算兜底
            let duration: number
            try {
              duration = await ffmpegService.getMediaDuration(audioPath)
            } catch {
              const isChinese = /[\u4e00-\u9fa5]/.test(text)
              duration = isChinese
                ? (text.replace(/[^\u4e00-\u9fa5]/g, '').length * 0.3) / speed
                : (text.split(/\s+/).length * 0.4) / speed
              logger.warn('ffprobe duration failed, using estimated TTS duration')
            }

            logger.info(`Edge TTS generated: ${audioPath} (${stats.size} bytes, ${duration.toFixed(1)}s)`)

            resolve({
              audioPath,
              duration: Math.max(1, duration),
            })
          } catch (error) {
            reject(new Error(`Failed to generate audio: file not created`))
          }
        } else {
          reject(new Error(`Edge TTS failed: ${stderr || 'Unknown error'}`))
        }
      })

      process.on('error', (error) => {
        reject(new Error(`Edge TTS process error: ${error.message}`))
      })

      // 设置超时（60秒）
      setTimeout(() => {
        process.kill()
        reject(new Error('Edge TTS timeout'))
      }, 60000)
    })
  }

  /**
   * 获取可用语音列表
   */
  async getAvailableVoices(): Promise<Array<{ id: string; name: string; language: string }>> {
    return new Promise((resolve, reject) => {
      const process = spawn('edge-tts', ['--list-voices'])

      let stdout = ''
      process.stdout.on('data', (data) => {
        stdout += data.toString()
      })

      process.on('close', (code) => {
        if (code === 0) {
          const voices: Array<{ id: string; name: string; language: string }> = []
          const lines = stdout.split('\n')

          for (const line of lines) {
            // 解析格式: Name: zh-CN-XiaoxiaoNeural
            const match = line.match(/Name:\s*(\S+)/)
            if (match) {
              const id = match[1]
              const language = id.split('-').slice(0, 2).join('-')
              const name = EDGE_TTS_VOICES[id as keyof typeof EDGE_TTS_VOICES] || id
              voices.push({ id, name, language })
            }
          }

          resolve(voices)
        } else {
          reject(new Error('Failed to list voices'))
        }
      })

      process.on('error', (error) => {
        reject(error)
      })
    })
  }

  // 以下方法 Edge TTS 不支持，返回错误或默认值

  async analyzeVideo(
    _videoPath: string,
    _options?: { extractFrames?: boolean; analyzeAudio?: boolean }
  ): Promise<VideoAnalysisResult> {
    throw new Error('Edge TTS does not support video analysis. Please use OpenAI, Claude, or other AI services.')
  }

  async analyzeFrames(
    _frames: Array<{ timestamp: number; path?: string; base64?: string }>,
    _context?: { contentType?: string; videoDuration?: number }
  ): Promise<FrameAnalysisResult[]> {
    throw new Error('Edge TTS does not support frame analysis. Please use OpenAI, Claude, or other AI services.')
  }

  async generateText(
    _prompt: string,
    _context?: string
  ): Promise<TextGenerationResult> {
    throw new Error('Edge TTS does not support text generation. Please use OpenAI, Claude, or other AI services.')
  }
}
