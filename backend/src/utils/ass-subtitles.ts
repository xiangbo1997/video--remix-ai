/**
 * ASS 字幕文件构建（纯函数，无 I/O，便于单元测试）
 *
 * 相比 SRT + force_style 的单一样式，ASS 支持多样式共存：
 * - Caption：底部解说字幕（白字黑描边）
 * - Hook：顶部居中大字（黄字粗描边），用于开场标题卡与结尾 CTA——
 *   对标爆款视频"前 3 秒视觉钩子 + 结尾互动引导"的排版惯例
 *
 * 定位全部用 Alignment + Margin 的相对方式，不依赖 PlayRes 绝对坐标，
 * 因此同一份字幕可适配 9:16 / 16:9 / 1:1 等任意输出比例。
 */

export type SubtitleStyleKey = 'caption' | 'hook' | 'cta'

export interface AssSubtitleEntry {
  startTime: number
  endTime: number
  text: string
  style?: SubtitleStyleKey
}

export interface AssStyleOptions {
  /** 底部解说字号（libass PlayResY=288 相对坐标，22 约为画面高 7.6%） */
  captionFontSize?: number
  captionOutline?: number
  captionMarginV?: number
  /** 顶部大字字号（开场标题卡，超宽自动换行成多行大字） */
  hookFontSize?: number
  /** 结尾 CTA 字号（比标题卡小一号，保证竖屏单行放得下） */
  ctaFontSize?: number
  /** 字体族（容器内置 Noto Sans/Serif CJK SC；衬线用于电影感/复古风格） */
  fontName?: string
  /** 标题卡与 CTA 的文字颜色（ASS &HAABBGGRR 格式，默认黄色） */
  hookColor?: string
}

function formatAssTime(seconds: number): string {
  const clamped = Math.max(0, seconds)
  const h = Math.floor(clamped / 3600)
  const m = Math.floor((clamped % 3600) / 60)
  const s = Math.floor(clamped % 60)
  const cs = Math.floor((clamped % 1) * 100)
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

/** 清理 ASS 特殊语法，防止文本中的花括号/换行破坏字幕结构 */
function sanitizeAssText(text: string): string {
  return text
    .replace(/[{}]/g, '')
    .replace(/\r?\n/g, '\\N')
    .trim()
}

/**
 * 生成完整 ASS 字幕文件内容
 * Hook 条目自带 150ms 淡入淡出，避免大字硬切突兀
 */
export function buildAssSubtitles(
  entries: AssSubtitleEntry[],
  options: AssStyleOptions = {}
): string {
  const {
    captionFontSize = 22,
    captionOutline = 2,
    captionMarginV = 45,
    hookFontSize = 30,
    ctaFontSize = 18,
    fontName = 'Noto Sans CJK SC',
    hookColor = '&H0000FFFF',
  } = options

  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    // WrapStyle 0 = 智能换行：竖屏下过宽的标题卡自动折成均衡的多行大字
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    // 底部解说：白字 + 黑描边 + 软阴影，Alignment=2（底部居中）
    `Style: Caption,${fontName},${captionFontSize},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,${captionOutline},0.8,2,20,20,${captionMarginV},1`,
    // 开场标题卡：风格色大字 + 粗黑描边，Alignment=8（顶部居中）
    `Style: Hook,${fontName},${hookFontSize},${hookColor},${hookColor},&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,1,8,20,20,36,1`,
    // 结尾 CTA：样式同标题卡但字号小一号，竖屏可单行容纳
    `Style: Cta,${fontName},${ctaFontSize},${hookColor},${hookColor},&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,2.5,1,8,20,20,40,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ]

  const styleNames: Record<SubtitleStyleKey, string> = {
    caption: 'Caption',
    hook: 'Hook',
    cta: 'Cta',
  }

  const dialogues = entries
    .filter(entry => entry.endTime > entry.startTime && sanitizeAssText(entry.text).length > 0)
    .map(entry => {
      const styleName = styleNames[entry.style ?? 'caption']
      const effect = entry.style === 'hook' || entry.style === 'cta' ? '{\\fad(150,150)}' : ''
      const text = sanitizeAssText(entry.text)
      return `Dialogue: 0,${formatAssTime(entry.startTime)},${formatAssTime(entry.endTime)},${styleName},,0,0,0,,${effect}${text}`
    })

  return [...header, ...dialogues, ''].join('\n')
}
