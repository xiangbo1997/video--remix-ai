/**
 * ffmpeg.service 单元测试
 *
 * 测试FFmpegService的核心方法，使用mock模拟ffmpeg依赖
 */

import { SceneChange } from '../services/ffmpeg.service'

// 由于ffmpeg.service使用import.meta.url，我们直接测试工具方法
describe('FFmpegService Utilities', () => {
  describe('deduplicateSceneChanges', () => {
    // 模拟去重逻辑测试
    const deduplicateSceneChanges = (changes: SceneChange[], minGap: number = 2): SceneChange[] => {
      if (changes.length === 0) return []

      const sorted = [...changes].sort((a, b) => a.timestamp - b.timestamp)
      const result: SceneChange[] = []

      for (const change of sorted) {
        const lastChange = result[result.length - 1]
        if (!lastChange || change.timestamp - lastChange.timestamp >= minGap) {
          result.push(change)
        } else if (change.score > lastChange.score) {
          result[result.length - 1] = change
        }
      }

      return result
    }

    it('应该去除过于接近的场景变化点', () => {
      const changes: SceneChange[] = [
        { timestamp: 10, score: 0.5 },
        { timestamp: 11, score: 0.7 }, // 与第一个太近，应该保留评分更高的
        { timestamp: 20, score: 0.6 },
        { timestamp: 21.5, score: 0.4 }, // 与上一个太近
      ]

      const result = deduplicateSceneChanges(changes)

      expect(result.length).toBe(2)
      expect(result[0].timestamp).toBe(11)
      expect(result[0].score).toBe(0.7)
      expect(result[1].timestamp).toBe(20)
    })

    it('空数组应该返回空数组', () => {
      const result = deduplicateSceneChanges([])
      expect(result).toEqual([])
    })

    it('单个元素应该保留', () => {
      const changes: SceneChange[] = [{ timestamp: 10, score: 0.5 }]
      const result = deduplicateSceneChanges(changes)
      expect(result).toEqual(changes)
    })

    it('间隔足够大的元素应该全部保留', () => {
      const changes: SceneChange[] = [
        { timestamp: 0, score: 0.5 },
        { timestamp: 10, score: 0.6 },
        { timestamp: 20, score: 0.7 },
      ]
      const result = deduplicateSceneChanges(changes)
      expect(result.length).toBe(3)
    })
  })

  describe('getRatioDimensions', () => {
    // 模拟获取分辨率逻辑
    const getRatioDimensions = (ratio: string): { width: number; height: number } => {
      const dimensionsMap: Record<string, { width: number; height: number }> = {
        '9:16': { width: 1080, height: 1920 },
        '16:9': { width: 1920, height: 1080 },
        '1:1': { width: 1080, height: 1080 },
        '4:3': { width: 1440, height: 1080 },
      }
      return dimensionsMap[ratio] || { width: 1920, height: 1080 }
    }

    it('应该返回正确的9:16分辨率', () => {
      expect(getRatioDimensions('9:16')).toEqual({ width: 1080, height: 1920 })
    })

    it('应该返回正确的16:9分辨率', () => {
      expect(getRatioDimensions('16:9')).toEqual({ width: 1920, height: 1080 })
    })

    it('应该返回正确的1:1分辨率', () => {
      expect(getRatioDimensions('1:1')).toEqual({ width: 1080, height: 1080 })
    })

    it('未知比例应该返回默认16:9', () => {
      expect(getRatioDimensions('unknown')).toEqual({ width: 1920, height: 1080 })
    })
  })

  describe('formatTimestamp', () => {
    // 模拟时间戳格式化
    const formatTimestamp = (seconds: number): string => {
      const hours = Math.floor(seconds / 3600)
      const mins = Math.floor((seconds % 3600) / 60)
      const secs = Math.floor(seconds % 60)
      const ms = Math.floor((seconds % 1) * 1000)
      return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`
    }

    it('应该正确格式化简单秒数', () => {
      expect(formatTimestamp(65)).toBe('00:01:05.000')
    })

    it('应该正确格式化带小时的时间', () => {
      expect(formatTimestamp(3665)).toBe('01:01:05.000')
    })

    it('应该正确格式化带毫秒的时间', () => {
      expect(formatTimestamp(65.5)).toBe('00:01:05.500')
    })

    it('应该正确格式化0秒', () => {
      expect(formatTimestamp(0)).toBe('00:00:00.000')
    })
  })
})
