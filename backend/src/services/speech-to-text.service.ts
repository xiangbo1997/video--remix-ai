/**
 * 语音转文字服务
 * 支持 OpenAI Whisper API 和本地 Whisper 模型
 */

import fs from 'fs'
import path from 'path'
import { exec, spawn } from 'child_process'
import { promisify } from 'util'
import { logger } from '../utils/logger'

const execAsync = promisify(exec)

/**
 * 转录片段（带时间戳）
 */
export interface TranscriptSegment {
  id: number
  startTime: number      // 开始时间（秒）
  endTime: number        // 结束时间（秒）
  text: string           // 文本内容
  confidence?: number    // 置信度
  words?: Array<{        // 单词级别时间戳（可选）
    word: string
    start: number
    end: number
  }>
}

/**
 * 转录结果
 */
export interface TranscriptionResult {
  text: string                    // 完整文本
  segments: TranscriptSegment[]   // 带时间戳的片段
  language: string                // 检测到的语言
  duration: number                // 音频时长
}

/**
 * 转录选项
 */
export interface TranscriptionOptions {
  language?: string               // 指定语言（如 'zh', 'en'）
  model?: 'tiny' | 'base' | 'small' | 'medium' | 'large'  // Whisper 模型大小
  wordTimestamps?: boolean        // 是否生成单词级时间戳
  provider?: 'openai' | 'local'   // 服务提供商
}

class SpeechToTextService {
  private openaiApiKey: string | null = null
  private whisperPath: string | null = null

  constructor() {
    this.openaiApiKey = process.env.OPENAI_API_KEY || null
    this.checkLocalWhisper()
  }

  /**
   * 检查本地 Whisper 是否可用
   */
  private async checkLocalWhisper(): Promise<void> {
    try {
      const { stdout } = await execAsync('which whisper')
      this.whisperPath = stdout.trim()
      logger.info(`Local Whisper found at: ${this.whisperPath}`)
    } catch {
      logger.info('Local Whisper not found, will use OpenAI API')
    }
  }

  /**
   * 转录音频文件
   * @param audioPath 音频文件路径
   * @param options 转录选项
   */
  async transcribe(
    audioPath: string,
    options: TranscriptionOptions = {}
  ): Promise<TranscriptionResult> {
    const { provider = this.getDefaultProvider() } = options

    logger.info(`Transcribing audio: ${audioPath} using ${provider}`)

    if (provider === 'openai') {
      return this.transcribeWithOpenAI(audioPath, options)
    } else {
      return this.transcribeWithLocalWhisper(audioPath, options)
    }
  }

  /**
   * 获取默认提供商
   */
  private getDefaultProvider(): 'openai' | 'local' {
    if (this.openaiApiKey) return 'openai'
    if (this.whisperPath) return 'local'
    return 'openai' // 默认尝试 OpenAI
  }

  /**
   * 使用 OpenAI Whisper API 转录
   */
  private async transcribeWithOpenAI(
    audioPath: string,
    options: TranscriptionOptions
  ): Promise<TranscriptionResult> {
    if (!this.openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    const { language, wordTimestamps = true } = options

    // 读取音频文件
    const audioBuffer = fs.readFileSync(audioPath)
    const audioBlob = new Blob([audioBuffer], { type: 'audio/wav' })

    // 创建 FormData
    const formData = new FormData()
    formData.append('file', audioBlob, path.basename(audioPath))
    formData.append('model', 'whisper-1')
    formData.append('response_format', 'verbose_json')
    formData.append('timestamp_granularities[]', 'segment')
    if (wordTimestamps) {
      formData.append('timestamp_granularities[]', 'word')
    }
    if (language) {
      formData.append('language', language)
    }

    try {
      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.openaiApiKey}`,
        },
        body: formData,
      })

      if (!response.ok) {
        const error = await response.text()
        throw new Error(`OpenAI API error: ${error}`)
      }

      const result: any = await response.json()

      // 转换为统一格式
      return {
        text: result.text,
        segments: (result.segments || []).map((seg: any, index: number) => ({
          id: index,
          startTime: seg.start,
          endTime: seg.end,
          text: seg.text.trim(),
          confidence: seg.avg_logprob ? Math.exp(seg.avg_logprob) : undefined,
          words: wordTimestamps && result.words
            ? result.words
                .filter((w: any) => w.start >= seg.start && w.end <= seg.end)
                .map((w: any) => ({
                  word: w.word,
                  start: w.start,
                  end: w.end,
                }))
            : undefined,
        })),
        language: result.language || 'unknown',
        duration: result.duration || 0,
      }
    } catch (error: any) {
      logger.error(`OpenAI transcription error: ${error.message}`)
      throw error
    }
  }

  /**
   * 使用本地 Whisper 转录
   */
  private async transcribeWithLocalWhisper(
    audioPath: string,
    options: TranscriptionOptions
  ): Promise<TranscriptionResult> {
    const { language, model = 'base', wordTimestamps = false } = options

    const outputDir = path.dirname(audioPath)

    const args = [
      audioPath,
      '--model', model,
      '--output_dir', outputDir,
      '--output_format', 'json',
      '--fp16', 'False', // CPU 兼容
    ]

    if (language) {
      args.push('--language', language)
    }

    if (wordTimestamps) {
      args.push('--word_timestamps', 'True')
    }

    return new Promise((resolve, reject) => {
      const whisperProcess = spawn('whisper', args)

      let stderr = ''

      whisperProcess.stderr.on('data', (data) => {
        stderr += data.toString()
        logger.debug(`Whisper: ${data.toString()}`)
      })

      whisperProcess.on('close', async (code) => {
        if (code !== 0) {
          reject(new Error(`Whisper exited with code ${code}: ${stderr}`))
          return
        }

        try {
          // 查找生成的 JSON 文件
          const jsonFile = `${path.basename(audioPath, path.extname(audioPath))}.json`
          const jsonPath = path.join(outputDir, jsonFile)

          if (!fs.existsSync(jsonPath)) {
            throw new Error(`Whisper output file not found: ${jsonPath}`)
          }

          const result = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'))

          // 清理临时文件
          try {
            fs.unlinkSync(jsonPath)
          } catch {
            // 忽略清理错误
          }

          // 转换为统一格式
          resolve({
            text: result.text,
            segments: (result.segments || []).map((seg: any, index: number) => ({
              id: index,
              startTime: seg.start,
              endTime: seg.end,
              text: seg.text.trim(),
              words: seg.words?.map((w: any) => ({
                word: w.word,
                start: w.start,
                end: w.end,
              })),
            })),
            language: result.language || language || 'unknown',
            duration: result.segments?.length > 0
              ? result.segments[result.segments.length - 1].end
              : 0,
          })
        } catch (error) {
          reject(error)
        }
      })

      whisperProcess.on('error', (error) => {
        reject(new Error(`Failed to start Whisper: ${error.message}`))
      })
    })
  }

  /**
   * 检查服务是否可用
   */
  async isAvailable(): Promise<{ openai: boolean; local: boolean }> {
    const openai = !!this.openaiApiKey
    const local = !!this.whisperPath

    return { openai, local }
  }

  /**
   * 将转录结果转换为 SRT 格式
   */
  toSRT(result: TranscriptionResult): string {
    return result.segments.map((seg, index) => {
      const formatTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600)
        const m = Math.floor((seconds % 3600) / 60)
        const s = Math.floor(seconds % 60)
        const ms = Math.floor((seconds % 1) * 1000)
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`
      }
      return `${index + 1}\n${formatTime(seg.startTime)} --> ${formatTime(seg.endTime)}\n${seg.text}\n`
    }).join('\n')
  }

  /**
   * 将转录结果转换为 VTT 格式
   */
  toVTT(result: TranscriptionResult): string {
    const formatTime = (seconds: number) => {
      const h = Math.floor(seconds / 3600)
      const m = Math.floor((seconds % 3600) / 60)
      const s = Math.floor(seconds % 60)
      const ms = Math.floor((seconds % 1) * 1000)
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`
    }

    const cues = result.segments.map((seg) => {
      return `${formatTime(seg.startTime)} --> ${formatTime(seg.endTime)}\n${seg.text}`
    }).join('\n\n')

    return `WEBVTT\n\n${cues}`
  }
}

export const speechToTextService = new SpeechToTextService()
