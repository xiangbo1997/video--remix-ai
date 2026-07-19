/**
 * 剪辑风格档案单元测试
 * 执行者：Claude Code，日期：2026-07-19
 */
import { resolveEditingStyle, applyHookFirstOrdering } from '../utils/editing-style'

describe('resolveEditingStyle', () => {
  it('未指定风格时默认 viral（爆款风格）', () => {
    expect(resolveEditingStyle().key).toBe('viral')
    expect(resolveEditingStyle(undefined).key).toBe('viral')
  })

  it('非法值回退到 viral', () => {
    expect(resolveEditingStyle('whatever').key).toBe('viral')
  })

  it('classic 保留旧版舒缓节奏参数', () => {
    const classic = resolveEditingStyle('classic')
    expect(classic.clipMaxDuration).toBe(15)
    expect(classic.hookFirst).toBe(false)
    expect(classic.transitionDuration).toBe(0.75)
  })

  it('viral 是快节奏短片段 + 钩子置顶 + 快切转场', () => {
    const viral = resolveEditingStyle('viral')
    expect(viral.clipMaxDuration).toBeLessThanOrEqual(6)
    expect(viral.clipMinDuration).toBeGreaterThanOrEqual(2)
    expect(viral.hookFirst).toBe(true)
    expect(viral.transitionDuration).toBeLessThan(0.5)
    expect(viral.caption.fontSize).toBeGreaterThan(resolveEditingStyle('classic').caption.fontSize)
  })
})

describe('applyHookFirstOrdering', () => {
  const clips = [
    { startTime: 10, score: 0.5, reason: '画面高能' },
    { startTime: 30, score: 0.9, reason: '音频高潮' },
    { startTime: 50, score: 0.7, reason: '人物出镜' },
  ]

  it('最高分片段置顶做开场钩子，其余保持时间顺序', () => {
    const ordered = applyHookFirstOrdering(clips)

    expect(ordered.length).toBe(3)
    expect(ordered[0].startTime).toBe(30)
    expect(ordered[0].reason).toBe('开场钩子 · 音频高潮')
    expect(ordered[1].startTime).toBe(10)
    expect(ordered[2].startTime).toBe(50)
  })

  it('不修改原数组（不可变操作）', () => {
    const before = clips.map(c => ({ ...c }))
    applyHookFirstOrdering(clips)
    expect(clips).toEqual(before)
  })

  it('少于两个片段时原样返回', () => {
    const single = [{ startTime: 5, score: 0.8, reason: 'x' }]
    expect(applyHookFirstOrdering(single)).toEqual(single)
    expect(applyHookFirstOrdering([])).toEqual([])
  })
})
