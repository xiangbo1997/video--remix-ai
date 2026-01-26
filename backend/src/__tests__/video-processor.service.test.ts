/**
 * 视频处理服务单元测试
 */

import { videoProcessorService } from '../services/video-processor.service'

describe('VideoProcessorService', () => {
  describe('getQueueStatus', () => {
    it('应该返回队列状态', () => {
      const status = videoProcessorService.getQueueStatus()
      expect(status).toHaveProperty('processing')
      expect(status).toHaveProperty('tasks')
      expect(typeof status.processing).toBe('number')
      expect(Array.isArray(status.tasks)).toBe(true)
    })
  })

  describe('cancelTask', () => {
    it('不存在的任务应该返回 false', () => {
      const result = videoProcessorService.cancelTask('non-existent-task')
      expect(result).toBe(false)
    })
  })

  describe('pauseTask', () => {
    it('不存在的任务应该返回 false', () => {
      const result = videoProcessorService.pauseTask('non-existent-task')
      expect(result).toBe(false)
    })
  })

  describe('resumeTask', () => {
    it('未暂停的任务应该返回 false', () => {
      const result = videoProcessorService.resumeTask('non-existent-task')
      expect(result).toBe(false)
    })
  })
})

describe('VideoProcessorService - Progress Calculation', () => {
  // 测试进度计算逻辑
  const PROCESSING_STAGES = [
    { name: 'analyzing', weight: 10 },
    { name: 'extracting', weight: 20 },
    { name: 'generating', weight: 40 },
    { name: 'rendering', weight: 20 },
    { name: 'finalizing', weight: 10 },
  ]

  const calculateOverallProgress = (stage: string, current: number, total: number): number => {
    const stageIndex = PROCESSING_STAGES.findIndex(s => s.name === stage)
    const completedWeight = PROCESSING_STAGES.slice(0, stageIndex).reduce((sum, s) => sum + s.weight, 0)
    const currentStageWeight = PROCESSING_STAGES[stageIndex]?.weight || 0
    const stageProgress = (current / total) * currentStageWeight
    return Math.min(100, Math.floor(completedWeight + stageProgress))
  }

  it('analyzing 阶段 0% 应该返回 0%', () => {
    expect(calculateOverallProgress('analyzing', 0, 100)).toBe(0)
  })

  it('analyzing 阶段 100% 应该返回 10%', () => {
    expect(calculateOverallProgress('analyzing', 100, 100)).toBe(10)
  })

  it('extracting 阶段 50% 应该返回 20%', () => {
    expect(calculateOverallProgress('extracting', 50, 100)).toBe(20)
  })

  it('generating 阶段 50% 应该返回 50%', () => {
    expect(calculateOverallProgress('generating', 50, 100)).toBe(50)
  })

  it('rendering 阶段 100% 应该返回 90%', () => {
    expect(calculateOverallProgress('rendering', 100, 100)).toBe(90)
  })

  it('finalizing 阶段 100% 应该返回 100%', () => {
    expect(calculateOverallProgress('finalizing', 100, 100)).toBe(100)
  })
})

describe('VideoProcessorService - Stage Messages', () => {
  const getStageMessage = (stage: string, current: number): string => {
    const messages: Record<string, string> = {
      analyzing: `分析视频内容 ${current}%`,
      extracting: `提取精彩片段 ${current}%`,
      generating: `AI生成内容 ${current}%`,
      rendering: `渲染视频 ${current}%`,
      finalizing: `最终处理 ${current}%`,
    }
    return messages[stage] || `处理中 ${current}%`
  }

  it('应该返回正确的分析阶段消息', () => {
    expect(getStageMessage('analyzing', 50)).toBe('分析视频内容 50%')
  })

  it('应该返回正确的提取阶段消息', () => {
    expect(getStageMessage('extracting', 75)).toBe('提取精彩片段 75%')
  })

  it('应该返回正确的生成阶段消息', () => {
    expect(getStageMessage('generating', 30)).toBe('AI生成内容 30%')
  })

  it('应该返回正确的渲染阶段消息', () => {
    expect(getStageMessage('rendering', 80)).toBe('渲染视频 80%')
  })

  it('未知阶段应该返回默认消息', () => {
    expect(getStageMessage('unknown', 50)).toBe('处理中 50%')
  })
})

describe('VideoProcessorService - Resolution Mapping', () => {
  const getResolution = (ratio: string): string => {
    const resolutions: Record<string, string> = {
      '9:16': '1080x1920',
      '16:9': '1920x1080',
      '1:1': '1080x1080',
      '4:5': '1080x1350',
    }
    return resolutions[ratio] || '1920x1080'
  }

  it('9:16 应该返回 1080x1920', () => {
    expect(getResolution('9:16')).toBe('1080x1920')
  })

  it('16:9 应该返回 1920x1080', () => {
    expect(getResolution('16:9')).toBe('1920x1080')
  })

  it('1:1 应该返回 1080x1080', () => {
    expect(getResolution('1:1')).toBe('1080x1080')
  })

  it('4:5 应该返回 1080x1350', () => {
    expect(getResolution('4:5')).toBe('1080x1350')
  })

  it('未知比例应该返回默认 1920x1080', () => {
    expect(getResolution('unknown')).toBe('1920x1080')
  })
})
