import { ffmpegService } from './ffmpeg.service'
import { logger } from '../utils/logger'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export interface ClipSegment {
  startTime: number
  endTime: number
  duration: number
  score: number
  reason: string
}

export interface AnalysisOptions {
  sceneChange?: boolean      // 画面变化频率
  audioPeak?: boolean         // 音频高潮检测
  faceDetection?: boolean     // 人脸识别
  customRules?: {
    startTime: number
    endTime: number
    weight: number
  }[]
}

/**
 * 智能片段分析服务
 */
export class ClipAnalyzerService {
  /**
   * 分析视频并提取精彩片段
   */
  async analyzeVideo(
    videoPath: string,
    options: AnalysisOptions = {}
  ): Promise<ClipSegment[]> {
    logger.info(`Analyzing video: ${videoPath}`)
    
    const segments: ClipSegment[] = []
    
    // 获取视频元数据
    const metadata = await ffmpegService.getMetadata(videoPath)
    const duration = metadata.duration
    
    // 1. 场景变化检测
    if (options.sceneChange !== false) {
      const sceneSegments = await this.detectSceneChanges(videoPath, duration)
      segments.push(...sceneSegments)
    }
    
    // 2. 音频高潮检测
    if (options.audioPeak !== false) {
      const audioSegments = await this.detectAudioPeaks(videoPath, duration)
      segments.push(...audioSegments)
    }
    
    // 3. 人脸检测（简化版）
    if (options.faceDetection) {
      const faceSegments = await this.detectFaces(videoPath, duration)
      segments.push(...faceSegments)
    }
    
    // 4. 自定义规则
    if (options.customRules && options.customRules.length > 0) {
      const customSegments = options.customRules.map(rule => ({
        startTime: rule.startTime,
        endTime: rule.endTime,
        duration: rule.endTime - rule.startTime,
        score: rule.weight,
        reason: '用户自定义片段',
      }))
      segments.push(...customSegments)
    }
    
    // 合并重叠片段并排序
    const mergedSegments = this.mergeOverlappingSegments(segments)
    
    // 按分数排序
    mergedSegments.sort((a, b) => b.score - a.score)
    
    logger.info(`Found ${mergedSegments.length} highlight segments`)
    
    return mergedSegments
  }
  
  /**
   * 检测场景变化
   */
  private async detectSceneChanges(
    videoPath: string,
    duration: number
  ): Promise<ClipSegment[]> {
    // 简化实现：每10秒检测一次，模拟场景变化
    const segments: ClipSegment[] = []
    const segmentDuration = 10
    
    for (let i = 0; i < duration; i += segmentDuration) {
      const score = Math.random() * 0.5 + 0.3 // 0.3-0.8分
      
      segments.push({
        startTime: i,
        endTime: Math.min(i + segmentDuration, duration),
        duration: Math.min(segmentDuration, duration - i),
        score,
        reason: '场景变化',
      })
    }
    
    return segments
  }
  
  /**
   * 检测音频高潮
   */
  private async detectAudioPeaks(
    videoPath: string,
    duration: number
  ): Promise<ClipSegment[]> {
    // 简化实现：模拟音频高潮检测
    const segments: ClipSegment[] = []
    const peakCount = Math.floor(duration / 15) // 每15秒一个高潮
    
    for (let i = 0; i < peakCount; i++) {
      const startTime = Math.random() * duration
      const segmentDuration = 5 + Math.random() * 5 // 5-10秒
      const score = Math.random() * 0.4 + 0.5 // 0.5-0.9分
      
      segments.push({
        startTime,
        endTime: Math.min(startTime + segmentDuration, duration),
        duration: segmentDuration,
        score,
        reason: '音频高潮',
      })
    }
    
    return segments
  }
  
  /**
   * 人脸检测（简化版）
   */
  private async detectFaces(
    videoPath: string,
    duration: number
  ): Promise<ClipSegment[]> {
    // 简化实现：模拟人脸检测
    const segments: ClipSegment[] = []
    const faceCount = Math.floor(duration / 20) // 每20秒检测一次
    
    for (let i = 0; i < faceCount; i++) {
      const startTime = Math.random() * duration
      const segmentDuration = 3 + Math.random() * 4 // 3-7秒
      const score = Math.random() * 0.3 + 0.6 // 0.6-0.9分
      
      segments.push({
        startTime,
        endTime: Math.min(startTime + segmentDuration, duration),
        duration: segmentDuration,
        score,
        reason: '人脸出现',
      })
    }
    
    return segments
  }
  
  /**
   * 合并重叠片段
   */
  private mergeOverlappingSegments(segments: ClipSegment[]): ClipSegment[] {
    if (segments.length === 0) return []
    
    // 按开始时间排序
    segments.sort((a, b) => a.startTime - b.startTime)
    
    const merged: ClipSegment[] = [segments[0]]
    
    for (let i = 1; i < segments.length; i++) {
      const current = segments[i]
      const last = merged[merged.length - 1]
      
      // 如果重叠，合并
      if (current.startTime <= last.endTime) {
        last.endTime = Math.max(last.endTime, current.endTime)
        last.duration = last.endTime - last.startTime
        last.score = Math.max(last.score, current.score)
        last.reason += `, ${current.reason}`
      } else {
        merged.push(current)
      }
    }
    
    return merged
  }
  
  /**
   * 选择最佳片段组合
   */
  selectBestClips(
    segments: ClipSegment[],
    targetDuration: number,
    maxClips: number = 10
  ): ClipSegment[] {
    // 按分数排序
    const sorted = [...segments].sort((a, b) => b.score - a.score)
    
    const selected: ClipSegment[] = []
    let totalDuration = 0
    
    for (const segment of sorted) {
      if (selected.length >= maxClips) break
      if (totalDuration + segment.duration > targetDuration) continue
      
      // 检查是否与已选片段重叠
      const overlaps = selected.some(s => 
        (segment.startTime >= s.startTime && segment.startTime < s.endTime) ||
        (segment.endTime > s.startTime && segment.endTime <= s.endTime)
      )
      
      if (!overlaps) {
        selected.push(segment)
        totalDuration += segment.duration
      }
    }
    
    // 按时间顺序排序
    selected.sort((a, b) => a.startTime - b.startTime)
    
    return selected
  }
}

export const clipAnalyzerService = new ClipAnalyzerService()
