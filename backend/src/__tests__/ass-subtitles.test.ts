/**
 * ASS 字幕构建纯函数单元测试
 * 执行者：Claude Code，日期：2026-07-20
 */
import { buildAssSubtitles } from '../utils/ass-subtitles'

describe('buildAssSubtitles', () => {
  it('包含 Caption/Hook/Cta 三种样式定义，且字号可配置', () => {
    const ass = buildAssSubtitles([], { captionFontSize: 22, hookFontSize: 30, ctaFontSize: 18 })

    expect(ass).toContain('Style: Caption,Noto Sans CJK SC,22,')
    expect(ass).toContain('Style: Hook,Noto Sans CJK SC,30,')
    expect(ass).toContain('Style: Cta,Noto Sans CJK SC,18,')
    expect(ass).toContain('WrapStyle: 0')
    expect(ass).toContain('[Events]')
  })

  it('默认样式为 Caption，hook/cta 条目使用各自样式并带淡入淡出', () => {
    const ass = buildAssSubtitles([
      { startTime: 1, endTime: 3.5, text: '底部解说' },
      { startTime: 0.2, endTime: 3.2, text: '开场标题', style: 'hook' },
      { startTime: 9, endTime: 11.5, text: '点赞收藏', style: 'cta' },
    ])

    expect(ass).toContain('Dialogue: 0,0:00:01.00,0:00:03.50,Caption,,0,0,0,,底部解说')
    expect(ass).toContain('Dialogue: 0,0:00:00.20,0:00:03.20,Hook,,0,0,0,,{\\fad(150,150)}开场标题')
    expect(ass).toContain('Dialogue: 0,0:00:09.00,0:00:11.50,Cta,,0,0,0,,{\\fad(150,150)}点赞收藏')
  })

  it('时间格式为 h:mm:ss.cc（厘秒）且支持超过一小时', () => {
    const ass = buildAssSubtitles([
      { startTime: 3661.25, endTime: 3663, text: '跨小时' },
    ])

    expect(ass).toContain('1:01:01.25')
    expect(ass).toContain('1:01:03.00')
  })

  it('清理花括号并把换行转为 \\N，防止破坏 ASS 语法', () => {
    const ass = buildAssSubtitles([
      { startTime: 0, endTime: 2, text: '带{特殊}符号\n第二行' },
    ])

    expect(ass).toContain('带特殊符号\\N第二行')
    expect(ass).not.toContain('{特殊}')
  })

  it('字体与标题卡颜色可按风格定制（衬线/白色用于电影感）', () => {
    const ass = buildAssSubtitles([], {
      fontName: 'Noto Serif CJK SC',
      hookColor: '&H00FFFFFF',
    })

    expect(ass).toContain('Style: Caption,Noto Serif CJK SC,')
    expect(ass).toContain('Style: Hook,Noto Serif CJK SC,')
    expect(ass).toContain(',&H00FFFFFF,&H00FFFFFF,&H00000000,')
  })

  it('丢弃空文本与时长非正的条目', () => {
    const ass = buildAssSubtitles([
      { startTime: 5, endTime: 5, text: '零时长' },
      { startTime: 1, endTime: 2, text: '   ' },
      { startTime: 1, endTime: 2, text: '有效条目' },
    ])

    const dialogueCount = ass.split('\n').filter(l => l.startsWith('Dialogue:')).length
    expect(dialogueCount).toBe(1)
    expect(ass).toContain('有效条目')
  })
})
