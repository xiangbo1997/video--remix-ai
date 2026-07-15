/**
 * clip-analyzer.service 单元测试
 * 覆盖新版时间轴评分算法的信号收集与片段提取流程
 * 采用 jest.spyOn 对单例服务打桩（兼容 ESM 模式）
 */

import { jest } from '@jest/globals'
import { clipAnalyzerService, ClipSegment } from '../services/clip-analyzer.service'
import { ffmpegService } from '../services/ffmpeg.service'
import { AIServiceFactory } from '../services/ai/ai-factory.service'
import { IAIService } from '../services/ai/ai-service.interface'

/** 生成一段密集运动采样：在 [start, end) 区间高分样本 */
function motionBurst(start: number, end: number, score: number, hitsPerSecond: number = 3) {
  const samples: Array<{ timestamp: number; score: number }> = []
  for (let t = start; t < end; t += 1 / hitsPerSecond) {
    samples.push({ timestamp: t, score })
  }
  return samples
}

/** 生成每秒一个的 RMS 采样，指定区间响度更高 */
function audioTrack(duration: number, loudRanges: Array<[number, number]>, base = -35, loud = -12) {
  const samples: Array<{ timestamp: number; rmsDb: number }> = []
  for (let t = 0; t < duration; t++) {
    const isLoud = loudRanges.some(([s, e]) => t >= s && t < e)
    samples.push({ timestamp: t, rmsDb: isLoud ? loud : base })
  }
  return samples
}

describe('ClipAnalyzerService', () => {
  let getMetadataSpy: jest.SpiedFunction<typeof ffmpegService.getMetadata>
  let analyzeMotionSpy: jest.SpiedFunction<typeof ffmpegService.analyzeMotion>
  let analyzeAudioEnergySpy: jest.SpiedFunction<typeof ffmpegService.analyzeAudioEnergy>
  let extractKeyFramesSpy: jest.SpiedFunction<typeof ffmpegService.extractKeyFrames>

  beforeEach(() => {
    getMetadataSpy = jest.spyOn(ffmpegService, 'getMetadata').mockResolvedValue({
      duration: 120,
      width: 1920,
      height: 1080,
      size: 1000,
      codec: 'h264',
      bitrate: 2000,
    })
    analyzeMotionSpy = jest.spyOn(ffmpegService, 'analyzeMotion').mockResolvedValue([])
    analyzeAudioEnergySpy = jest.spyOn(ffmpegService, 'analyzeAudioEnergy').mockResolvedValue([])
    extractKeyFramesSpy = jest.spyOn(ffmpegService, 'extractKeyFrames').mockResolvedValue([])
    jest.spyOn(ffmpegService, 'cleanupFrames').mockResolvedValue(undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('analyzeVideo', () => {
    it('应该从运动和音频信号中识别精彩片段', async () => {
      // 10-20 秒画面高能 + 音频高潮，其余时间平静
      analyzeMotionSpy.mockResolvedValue(motionBurst(10, 20, 0.6))
      analyzeAudioEnergySpy.mockResolvedValue(audioTrack(120, [[10, 20]]))

      const result = await clipAnalyzerService.analyzeVideo('/test/video.mp4', {
        sceneChange: true,
        audioPeak: true,
        aiAnalysis: false,
      })

      expect(analyzeMotionSpy).toHaveBeenCalledWith('/test/video.mp4')
      expect(analyzeAudioEnergySpy).toHaveBeenCalledWith('/test/video.mp4')
      expect(result.length).toBeGreaterThan(0)

      // 评分最高的片段应落在高能区间附近
      const top = result[0]
      expect(top.startTime).toBeGreaterThanOrEqual(5)
      expect(top.endTime).toBeLessThanOrEqual(25)
      expect(top.score).toBeGreaterThan(0.3)
    })

    it('禁用场景检测时不应调用analyzeMotion', async () => {
      await clipAnalyzerService.analyzeVideo('/test/video.mp4', {
        sceneChange: false,
        audioPeak: true,
        aiAnalysis: false,
      })

      expect(analyzeMotionSpy).not.toHaveBeenCalled()
      expect(analyzeAudioEnergySpy).toHaveBeenCalled()
    })

    it('禁用音频检测时不应调用analyzeAudioEnergy', async () => {
      await clipAnalyzerService.analyzeVideo('/test/video.mp4', {
        sceneChange: true,
        audioPeak: false,
        aiAnalysis: false,
      })

      expect(analyzeMotionSpy).toHaveBeenCalled()
      expect(analyzeAudioEnergySpy).not.toHaveBeenCalled()
    })

    it('自定义规则片段应被直接采信', async () => {
      const result = await clipAnalyzerService.analyzeVideo('/test/video.mp4', {
        sceneChange: false,
        audioPeak: false,
        aiAnalysis: false,
        customRules: [{ startTime: 30, endTime: 40, weight: 0.9 }],
      })

      const custom = result.find(s => s.source === 'custom')
      expect(custom).toBeDefined()
      expect(custom!.startTime).toBe(30)
      expect(custom!.endTime).toBe(40)
      expect(custom!.score).toBe(0.9)
    })
  })

  describe('analyzeVideoFull', () => {
    it('应该从运动信号派生真实评分的场景切换点', async () => {
      analyzeMotionSpy.mockResolvedValue([
        { timestamp: 10, score: 0.5 },
        { timestamp: 10.5, score: 0.8 },  // 与上一个间隔 <2s，保留高分者
        { timestamp: 30, score: 0.45 },
        { timestamp: 60, score: 0.1 },    // 低于阈值，不算场景切换
      ])

      const result = await clipAnalyzerService.analyzeVideoFull('/test/video.mp4', {
        sceneChange: true,
        audioPeak: false,
        aiAnalysis: false,
        sceneThreshold: 0.3,
      })

      expect(result.sceneChanges.length).toBe(2)
      expect(result.sceneChanges[0].timestamp).toBe(10.5)
      expect(result.sceneChanges[0].score).toBe(0.8)
      expect(result.sceneChanges[1].timestamp).toBe(30)
    })

    it('启用AI分析时应调用AI服务', async () => {
      const mockAIService = {
        analyzeFrames: jest.fn<IAIService['analyzeFrames']>().mockResolvedValue([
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

      getMetadataSpy.mockResolvedValue({
        duration: 60, width: 1920, height: 1080, size: 1000, codec: 'h264', bitrate: 2000,
      })
      extractKeyFramesSpy.mockResolvedValue([
        { timestamp: 10, path: '/tmp/frame_001.jpg', width: 1920, height: 1080 },
      ])
      const getServiceSpy = jest
        .spyOn(AIServiceFactory, 'getService')
        .mockReturnValue(mockAIService as unknown as IAIService)

      const result = await clipAnalyzerService.analyzeVideoFull('/test/video.mp4', {
        sceneChange: false,
        audioPeak: false,
        aiAnalysis: true,
        aiService: 'claude',
      })

      expect(getServiceSpy).toHaveBeenCalledWith('claude', undefined)
      expect(mockAIService.analyzeFrames).toHaveBeenCalled()
      expect(result.frameAnalysis.length).toBe(1)
      // AI 帧信号应产出片段
      expect(result.segments.length).toBeGreaterThan(0)
    })

    it('AI分析失败时不应影响其他分析结果', async () => {
      const mockAIService = {
        analyzeFrames: jest.fn<IAIService['analyzeFrames']>()
          .mockRejectedValue(new Error('AI服务不可用')),
      }

      getMetadataSpy.mockResolvedValue({
        duration: 60, width: 1920, height: 1080, size: 1000, codec: 'h264', bitrate: 2000,
      })
      analyzeMotionSpy.mockResolvedValue([{ timestamp: 10, score: 0.5 }])
      extractKeyFramesSpy.mockResolvedValue([
        { timestamp: 10, path: '/tmp/frame_001.jpg', width: 1920, height: 1080 },
      ])
      jest.spyOn(AIServiceFactory, 'getService')
        .mockReturnValue(mockAIService as unknown as IAIService)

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
      expect(selected.some(s => s.score === 0.9)).toBe(true)
      expect(selected.some(s => s.score === 0.7)).toBe(true)
    })

    it('不应选择重叠的片段', () => {
      const segments: ClipSegment[] = [
        { startTime: 0, endTime: 15, duration: 15, score: 0.9, reason: '测试1', source: 'scene' },
        { startTime: 10, endTime: 25, duration: 15, score: 0.8, reason: '测试2', source: 'ai' },
        { startTime: 30, endTime: 45, duration: 15, score: 0.7, reason: '测试3', source: 'audio' },
      ]

      const selected = clipAnalyzerService.selectBestClips(segments, 60, 10)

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

      expect(selected.length).toBe(1)
      expect(selected[0].score).toBe(0.9)
    })
  })
})
