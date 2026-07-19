/**
 * 剪辑风格档案单元测试
 * 执行者：Claude Code，日期：2026-07-19
 */
import { resolveEditingStyle, applyHookFirstOrdering, listEditingStyles } from '../utils/editing-style'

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

  it('beat 卡点风格：极短片段 + 闪白转场 + 高饱和调色', () => {
    const beat = resolveEditingStyle('beat')
    expect(beat.clipMaxDuration).toBeLessThanOrEqual(4)
    expect(beat.defaultTransition).toBe('flash')
    expect(beat.transitionDuration).toBeLessThanOrEqual(0.25)
    expect(beat.colorGrade).toContain('saturation=1.1')
  })

  it('cinematic 电影感：黑边遮幅 + 衬线字体 + 慢溶解 + 无 CTA', () => {
    const cinematic = resolveEditingStyle('cinematic')
    expect(cinematic.cinematicBars).toBe(true)
    expect(cinematic.fontName).toContain('Serif')
    expect(cinematic.defaultTransition).toBe('dissolve')
    expect(cinematic.transitionDuration).toBeGreaterThanOrEqual(0.6)
    expect(cinematic.ctaText).toBe('')
    expect(cinematic.colorGrade).toContain('colorbalance')
  })

  it('healing 治愈系：时间顺序叙事 + 暖调低饱和 + 温暖音色', () => {
    const healing = resolveEditingStyle('healing')
    expect(healing.hookFirst).toBe(false)
    expect(healing.colorGrade).toContain('saturation=0.85')
    expect(healing.ttsVoice).toBe('zh-CN-XiaochenNeural')
  })

  it('retro 复古胶片：vintage 曲线 + 颗粒噪点', () => {
    const retro = resolveEditingStyle('retro')
    expect(retro.colorGrade).toContain('curves=vintage')
    expect(retro.colorGrade).toContain('noise')
  })
})

describe('listEditingStyles', () => {
  it('返回全部 6 种风格且 viral 标记为默认', () => {
    const styles = listEditingStyles()
    expect(styles.length).toBe(6)
    expect(styles.map(s => s.key)).toEqual(
      expect.arrayContaining(['viral', 'beat', 'cinematic', 'healing', 'retro', 'classic'])
    )
    const defaults = styles.filter(s => s.isDefault)
    expect(defaults.length).toBe(1)
    expect(defaults[0].key).toBe('viral')
    for (const s of styles) {
      expect(s.displayName.length).toBeGreaterThan(0)
      expect(s.description.length).toBeGreaterThan(0)
    }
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
