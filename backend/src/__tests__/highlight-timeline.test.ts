/**
 * highlight-timeline 纯函数算法单元测试
 * 覆盖评分曲线构建、片段提取、音频峰值计算和字幕时间轴重映射
 */

import {
  buildScoreCurve,
  extractHighlightSegments,
  computeAudioPeaks,
  remapSourceTimeToOutput,
  buildOutputCaptions,
} from '../utils/highlight-timeline'

describe('buildScoreCurve', () => {
  it('高能区间的评分应显著高于平静区间', () => {
    const motion = []
    for (let t = 20; t < 30; t += 0.5) {
      motion.push({ timestamp: t, value: 0.7 })
    }

    const audioRms = []
    for (let t = 0; t < 60; t++) {
      audioRms.push({ timestamp: t, value: t >= 20 && t < 30 ? -10 : -35 })
    }

    const { curve } = buildScoreCurve({ duration: 60, motion, audioRms })

    expect(curve.length).toBe(60)
    expect(curve[25]).toBeGreaterThan(curve[5] + 0.2)
    expect(curve[25]).toBeGreaterThan(curve[50] + 0.2)
  })

  it('缺失信号时应按剩余信号重新归一化权重', () => {
    const motion = [{ timestamp: 10, value: 1 }]
    const { curve, components } = buildScoreCurve({ duration: 20, motion })

    expect(components.audio).toBeNull()
    expect(components.ai).toBeNull()
    // 仅有运动信号时，峰值秒的评分应接近该信号本身（含平滑衰减）
    expect(Math.max(...curve)).toBeGreaterThan(0.3)
  })

  it('无任何信号时曲线应全为0', () => {
    const { curve } = buildScoreCurve({ duration: 10 })
    expect(curve.every(v => v === 0)).toBe(true)
  })

  it('响度恒定的音频不应提供区分度', () => {
    const audioRms = []
    for (let t = 0; t < 30; t++) {
      audioRms.push({ timestamp: t, value: -20 })
    }
    const { components } = buildScoreCurve({ duration: 30, audioRms })
    // 恒定响度 → 全部 0.5，不产生峰值
    expect(new Set(components.audio).size).toBe(1)
  })

  it('人脸出镜区间的评分应高于无人区间', () => {
    // 每 2 秒一个采样：20-30 秒有人脸，其余补零
    const faces = []
    for (let t = 0; t < 60; t += 2) {
      faces.push({ timestamp: t, value: t >= 20 && t < 30 ? 0.7 : 0 })
    }

    const { curve, components } = buildScoreCurve({ duration: 60, faces })

    expect(components.faces).not.toBeNull()
    expect(curve[25]).toBeGreaterThan(curve[5] + 0.2)
    expect(curve[25]).toBeGreaterThan(curve[50] + 0.2)
  })
})

describe('extractHighlightSegments', () => {
  it('应提取覆盖峰值的片段并按评分排序', () => {
    const motion = []
    for (let t = 10; t < 18; t += 0.5) motion.push({ timestamp: t, value: 0.9 })
    for (let t = 40; t < 45; t += 0.5) motion.push({ timestamp: t, value: 0.5 })

    const scoreCurve = buildScoreCurve({ duration: 60, motion })
    const segments = extractHighlightSegments(scoreCurve, { maxSegments: 5 })

    expect(segments.length).toBeGreaterThanOrEqual(2)
    // 最高分片段应覆盖 10-18 区间的峰值
    expect(segments[0].startTime).toBeLessThanOrEqual(14)
    expect(segments[0].endTime).toBeGreaterThanOrEqual(14)
    // 按评分降序
    for (let i = 1; i < segments.length; i++) {
      expect(segments[i].score).toBeLessThanOrEqual(segments[i - 1].score)
    }
  })

  it('片段时长应在最小和最大限制之间', () => {
    const motion = []
    for (let t = 10; t < 40; t += 0.5) motion.push({ timestamp: t, value: 0.8 })

    const scoreCurve = buildScoreCurve({ duration: 60, motion })
    const segments = extractHighlightSegments(scoreCurve, {
      minDuration: 3,
      maxDuration: 12,
    })

    for (const segment of segments) {
      expect(segment.endTime - segment.startTime).toBeGreaterThanOrEqual(3)
      expect(segment.endTime - segment.startTime).toBeLessThanOrEqual(13) // 吸附可能有±1秒偏移
    }
  })

  it('片段之间不应重叠', () => {
    const motion = []
    for (let t = 0; t < 60; t += 0.5) motion.push({ timestamp: t, value: 0.5 + 0.4 * Math.sin(t / 5) })

    const scoreCurve = buildScoreCurve({ duration: 60, motion })
    const segments = extractHighlightSegments(scoreCurve, { maxSegments: 10 })
      .sort((a, b) => a.startTime - b.startTime)

    for (let i = 1; i < segments.length; i++) {
      expect(segments[i].startTime).toBeGreaterThanOrEqual(segments[i - 1].endTime)
    }
  })

  it('全零曲线不应提取任何片段', () => {
    const scoreCurve = buildScoreCurve({ duration: 30 })
    const segments = extractHighlightSegments(scoreCurve)
    expect(segments.length).toBe(0)
  })
})

describe('computeAudioPeaks', () => {
  it('应识别相对响度高的窗口', () => {
    const samples = []
    for (let t = 0; t < 60; t++) {
      samples.push({ timestamp: t, value: t >= 20 && t < 25 ? -8 : -30 })
    }

    const peaks = computeAudioPeaks(samples, 5)

    expect(peaks.length).toBe(1)
    expect(peaks[0].timestamp).toBeGreaterThanOrEqual(20)
    expect(peaks[0].timestamp).toBeLessThanOrEqual(25)
    expect(peaks[0].volume).toBe(-8)
  })

  it('安静视频也能识别相对高潮（不依赖绝对阈值）', () => {
    const samples = []
    for (let t = 0; t < 60; t++) {
      samples.push({ timestamp: t, value: t >= 30 && t < 33 ? -35 : -55 })
    }

    const peaks = computeAudioPeaks(samples, 5)
    expect(peaks.length).toBe(1)
  })

  it('纯静音应返回空数组', () => {
    const samples = []
    for (let t = 0; t < 30; t++) {
      samples.push({ timestamp: t, value: -90 })
    }
    expect(computeAudioPeaks(samples).length).toBe(0)
  })
})

describe('remapSourceTimeToOutput', () => {
  const clips = [
    { start: 10, end: 20 },  // 输出 0-10
    { start: 50, end: 60 },  // 输出 10-20（无转场时）
  ]

  it('应把原视频时间映射到成片时间轴', () => {
    expect(remapSourceTimeToOutput(15, clips)).toBe(5)
    expect(remapSourceTimeToOutput(55, clips)).toBe(15)
  })

  it('片段之外的时间应返回null', () => {
    expect(remapSourceTimeToOutput(30, clips)).toBeNull()
    expect(remapSourceTimeToOutput(100, clips)).toBeNull()
  })

  it('应扣除转场重叠时长', () => {
    // 转场重叠 1 秒：第二个片段的输出起点是 9 而不是 10
    expect(remapSourceTimeToOutput(50, clips, { transitionOverlap: 1 })).toBe(9)
  })

  it('应按变速系数压缩时间轴', () => {
    expect(remapSourceTimeToOutput(55, clips, { speedFactor: 1.25 })).toBe(12)
  })

  it('提供实测片段时长时应按实测值累计偏移', () => {
    // 第一个片段标称 10s，实际提取出 9.5s → 第二个片段的输出起点是 9.5
    expect(
      remapSourceTimeToOutput(55, clips, { clipDurations: [9.5, 10] })
    ).toBe(14.5)
  })
})

describe('buildOutputCaptions', () => {
  const clips = [
    { start: 10, end: 20 },
    { start: 50, end: 60 },
  ]

  it('应重映射字幕时间并丢弃片段外的字幕', () => {
    const captions = [
      { timestamp: 12, text: '第一段解说' },
      { timestamp: 35, text: '不在片段内' },
      { timestamp: 52, text: '第二段解说' },
    ]

    const result = buildOutputCaptions(captions, clips)

    expect(result.length).toBe(2)
    expect(result[0].startTime).toBe(2)
    expect(result[0].text).toBe('第一段解说')
    expect(result[1].startTime).toBe(12)
  })

  it('相邻字幕不应重叠', () => {
    const captions = [
      { timestamp: 11, text: '甲' },
      { timestamp: 13, text: '乙' },
    ]

    const result = buildOutputCaptions(captions, clips, { displayDuration: 5 })

    expect(result.length).toBe(2)
    expect(result[0].endTime).toBeLessThanOrEqual(result[1].startTime)
  })

  it('字幕结束时间不应超过成片总时长', () => {
    const captions = [{ timestamp: 59, text: '结尾' }]
    const result = buildOutputCaptions(captions, clips)

    expect(result.length).toBe(1)
    // 成片总时长 20 秒
    expect(result[0].endTime).toBeLessThanOrEqual(20)
  })

  it('提供逐条显示时长时应优先于全局默认值（用于对齐配音时长）', () => {
    const captions = [
      { timestamp: 12, text: '有配音' },
      { timestamp: 52, text: '无配音' },
    ]

    const result = buildOutputCaptions(captions, clips, {
      displayDuration: 3.5,
      displayDurations: [5.2, undefined],
    })

    expect(result.length).toBe(2)
    expect(result[0].endTime - result[0].startTime).toBeCloseTo(5.2, 5)
    expect(result[1].endTime - result[1].startTime).toBeCloseTo(3.5, 5)
  })

  it('逐条显示时长不应随变速系数折算（配音叠加在成片时间轴上）', () => {
    const captions = [{ timestamp: 12, text: '解说' }]

    const result = buildOutputCaptions(captions, clips, {
      speedFactor: 2,
      displayDurations: [4],
    })

    expect(result.length).toBe(1)
    expect(result[0].endTime - result[0].startTime).toBeCloseTo(4, 5)
  })
})
