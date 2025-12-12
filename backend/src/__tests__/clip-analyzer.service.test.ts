/**
 * clip-analyzer.service 单元测试
 */

// 模拟依赖
jest.mock('../services/ffmpeg.service', () => ({
  ffmpegService: {
    getMetadata: jest.fn(),
    detectSceneChanges: jest.fn(),
    detectAudioPeaks: jest.fn(),
    extractKeyFrames: jest.fn(),
    cleanupFrames: jest.fn(),
  },
}))

jest.mock('../services/ai/ai-factory.service', () => ({
  AIServiceFactory: {
    getService: jest.fn(),
  },
}))

import { clipAnalyzerService, ClipSegment } from '../services/clip-analyzer.service'
import { ffmpegService } from '../services/ffmpeg.service'
import { AIServiceFactory } from '../services/ai/ai-factory.service'

describe('ClipAnalyzerService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('analyzeVideo', () => {
    it('应该返回场景变化和音频峰值识别的片段', async () => {
      // 模拟FFmpeg服务返回值
      ;(ffmpegService.getMetadata as jest.Mock).mockResolvedValue({
        duration: 120,
        width: 1920,
        height: 1080,
      })

      ;(ffmpegService.detectSceneChanges as jest.Mock).mockResolvedValue([
        { timestamp: 10, score: 0.5 },
        { timestamp: 30, score: 0.7 },
        { timestamp: 60, score: 0.6 },
      ])

      ;(ffmpegService.detectAudioPeaks as jest.Mock).mockResolvedValue([
        { timestamp: 15, volume: -10, duration: 5 },
        { timestamp: 45, volume: -5, duration: 5 },
      ])

      const result = await clipAnalyzerService.analyzeVideo('/test/video.mp4', {
        sceneChange: true,
        audioPeak: true,
        aiAnalysis: false,
      })

      expect(result.length).toBeGreaterThan(0)
      expect(ffmpegService.detectSceneChanges).toHaveBeenCalledWith('/test/video.mp4', 0.3)
      expect(ffmpegService.detectAudioPeaks).toHaveBeenCalled()
    })

    it('禁用场景检测时不应调用detectSceneChanges', async () => {
      ;(ffmpegService.getMetadata as jest.Mock).mockResolvedValue({
        duration: 60,
        width: 1920,
        height: 1080,
      })

      ;(ffmpegService.detectAudioPeaks as jest.Mock).mockResolvedValue([])

      await clipAnalyzerService.analyzeVideo('/test/video.mp4', {
        sceneChange: false,
        audioPeak: true,
        aiAnalysis: false,
      })

      expect(ffmpegService.detectSceneChanges).not.toHaveBeenCalled()
      expect(ffmpegService.detectAudioPeaks).toHaveBeenCalled()
    })

    it('禁用音频检测时不应调用detectAudioPeaks', async () => {
      ;(ffmpegService.getMetadata as jest.Mock).mockResolvedValue({
        duration: 60,
        width: 1920,
        height: 1080,
      })

      ;(ffmpegService.detectSceneChanges as jest.Mock).mockResolvedValue([])

      await clipAnalyzerService.analyzeVideo('/test/video.mp4', {
        sceneChange: true,
        audioPeak: false,
        aiAnalysis: false,
      })

      expect(ffmpegService.detectSceneChanges).toHaveBeenCalled()
      expect(ffmpegService.detectAudioPeaks).not.toHaveBeenCalled()
    })
  })

  describe('analyzeVideoFull', () => {
    it('启用AI分析时应调用AI服务', async () => {
      const mockAIService = {
        analyzeFrames: jest.fn().mockResolvedValue([
          {
            timestamp: 10,
            description: '精彩片段',
            highlightScore: 0.9,
            emotion: '激动',
            objects: [],
            actions: [],
            tags: ['精彩'],
          },
        ]),
      }

      ;(ffmpegService.getMetadata as jest.Mock).mockResolvedValue({
        duration: 60,
        width: 1920,
        height: 1080,
      })

      ;(ffmpegService.detectSceneChanges as jest.Mock).mockResolvedValue([])
      ;(ffmpegService.detectAudioPeaks as jest.Mock).mockResolvedValue([])
      ;(ffmpegService.extractKeyFrames as jest.Mock).mockResolvedValue([
        { timestamp: 10, path: '/tmp/frame_001.jpg', width: 1920, height: 1080 },
      ])
      ;(ffmpegService.cleanupFrames as jest.Mock).mockResolvedValue(undefined)
      ;(AIServiceFactory.getService as jest.Mock).mockReturnValue(mockAIService)

      const result = await clipAnalyzerService.analyzeVideoFull('/test/video.mp4', {
        sceneChange: false,
        audioPeak: false,
        aiAnalysis: true,
        aiService: 'claude',
      })

      expect(AIServiceFactory.getService).toHaveBeenCalledWith('claude', undefined)
      expect(mockAIService.analyzeFrames).toHaveBeenCalled()
      expect(result.frameAnalysis.length).toBe(1)
    })

    it('AI分析失败时不应影响其他分析结果', async () => {
      const mockAIService = {
        analyzeFrames: jest.fn().mockRejectedValue(new Error('AI服务不可用')),
      }

      ;(ffmpegService.getMetadata as jest.Mock).mockResolvedValue({
        duration: 60,
        width: 1920,
        height: 1080,
      })

      ;(ffmpegService.detectSceneChanges as jest.Mock).mockResolvedValue([
        { timestamp: 10, score: 0.5 },
      ])
      ;(ffmpegService.detectAudioPeaks as jest.Mock).mockResolvedValue([])
      ;(ffmpegService.extractKeyFrames as jest.Mock).mockResolvedValue([
        { timestamp: 10, path: '/tmp/frame_001.jpg', width: 1920, height: 1080 },
      ])
      ;(AIServiceFactory.getService as jest.Mock).mockReturnValue(mockAIService)

      const result = await clipAnalyzerService.analyzeVideoFull('/test/video.mp4', {
        sceneChange: true,
        audioPeak: false,
        aiAnalysis: true,
        aiService: 'claude',
      })

      // 场景检测的结果应该仍然存在
      expect(result.sceneChanges.length).toBe(1)
      // AI分析应该为空
      expect(result.frameAnalysis.length).toBe(0)
    })
  })

  describe('selectBestClips', () => {
    it('应该按评分选择最佳片段', () => {
      const segments: ClipSegment[] = [
        { startTime: 0, endTime: 10, duration: 10, score: 0.5, reason: '测试1', source: 'scene' },
        { startTime: 20, endTime: 30, duration: 10, score: 0.9, reason: '测试2', source: 'ai' },
        { startTime: 40, endTime: 50, duration: 10, score: 0.7, reason: '测试3', source: 'audio' },
      ]

      const selected = clipAnalyzerService.selectBestClips(segments, 25, 2)

      expect(selected.length).toBe(2)
      // 应该选择评分最高的两个
      expect(selected.some(s => s.score === 0.9)).toBe(true)
      expect(selected.some(s => s.score === 0.7)).toBe(true)
    })

    it('不应选择重叠的片段', () => {
      const segments: ClipSegment[] = [
        { startTime: 0, endTime: 15, duration: 15, score: 0.9, reason: '测试1', source: 'scene' },
        { startTime: 10, endTime: 25, duration: 15, score: 0.8, reason: '测试2', source: 'ai' }, // 与第一个重叠
        { startTime: 30, endTime: 45, duration: 15, score: 0.7, reason: '测试3', source: 'audio' },
      ]

      const selected = clipAnalyzerService.selectBestClips(segments, 60, 10)

      // 第二个片段应该被跳过因为与第一个重叠
      expect(selected.length).toBe(2)
      expect(selected[0].startTime).toBe(0)
      expect(selected[1].startTime).toBe(30)
    })

    it('应该遵守目标时长限制', () => {
      const segments: ClipSegment[] = [
        { startTime: 0, endTime: 30, duration: 30, score: 0.9, reason: '测试1', source: 'scene' },
        { startTime: 40, endTime: 70, duration: 30, score: 0.8, reason: '测试2', source: 'ai' },
        { startTime: 80, endTime: 110, duration: 30, score: 0.7, reason: '测试3', source: 'audio' },
      ]

      const selected = clipAnalyzerService.selectBestClips(segments, 50, 10)

      // 只能选一个，因为目标时长是50秒
      expect(selected.length).toBe(1)
      expect(selected[0].score).toBe(0.9)
    })

    it('应该按时间顺序返回结果', () => {
      const segments: ClipSegment[] = [
        { startTime: 60, endTime: 70, duration: 10, score: 0.9, reason: '测试1', source: 'scene' },
        { startTime: 0, endTime: 10, duration: 10, score: 0.8, reason: '测试2', source: 'ai' },
        { startTime: 30, endTime: 40, duration: 10, score: 0.7, reason: '测试3', source: 'audio' },
      ]

      const selected = clipAnalyzerService.selectBestClips(segments, 60, 10)

      // 结果应该按开始时间排序
      expect(selected[0].startTime).toBe(0)
      expect(selected[1].startTime).toBe(30)
      expect(selected[2].startTime).toBe(60)
    })
  })

  describe('quickAnalyze', () => {
    it('应该只使用FFmpeg分析，不使用AI', async () => {
      ;(ffmpegService.getMetadata as jest.Mock).mockResolvedValue({
        duration: 60,
        width: 1920,
        height: 1080,
      })

      ;(ffmpegService.detectSceneChanges as jest.Mock).mockResolvedValue([])
      ;(ffmpegService.detectAudioPeaks as jest.Mock).mockResolvedValue([])

      await clipAnalyzerService.quickAnalyze('/test/video.mp4')

      expect(ffmpegService.detectSceneChanges).toHaveBeenCalled()
      expect(ffmpegService.detectAudioPeaks).toHaveBeenCalled()
      expect(AIServiceFactory.getService).not.toHaveBeenCalled()
    })
  })
})
