/**
 * 剪辑风格档案（纯配置 + 纯函数，无 I/O）
 *
 * viral（默认）：对标抖音/快手爆款剪辑公式——
 *   前 3 秒钩子（最高分片段置顶开场）、单片段 2-6 秒快节奏、
 *   0.35 秒快切转场、大字号粗描边字幕、短句悬念式解说词。
 *   依据 2025-2026 平台实测：快节奏完播率比拖沓视频高 120%，
 *   前 3 秒留存决定推荐量级，80% 用户静音观看依赖字幕。
 * classic：保留旧版舒缓剪辑行为（3-15 秒片段、时间顺序、慢转场）。
 */

export type EditingStyleKey = 'viral' | 'classic'

export interface EditingStyleProfile {
  key: EditingStyleKey
  /** 片段提取时长范围（秒） */
  clipMinDuration: number
  clipMaxDuration: number
  /** 评分曲线最多提取的候选片段数 */
  maxSegments: number
  /** 成片最多使用的片段数 */
  maxClips: number
  /** 是否把最高分片段置顶做开场钩子（其余保持时间顺序） */
  hookFirst: boolean
  /** 转场重叠时长（秒）；快切风格用短转场 */
  transitionDuration: number
  /** 字幕样式（基于 libass PlayResY=288 相对坐标） */
  caption: {
    fontSize: number
    outline: number
    marginV: number
  }
  /** 单条解说词的最大字数（提示词约束） */
  captionMaxChars: number
  /** 解说词风格指令（拼入生成提示词） */
  captionToneInstruction: string
  /** 开场标题卡：前 3 秒顶部大字展示标题（黄金 3 秒视觉钩子） */
  hookOverlay: boolean
  /** 结尾互动引导文案（点赞/关注引导是平台算法的互动加权项）；空串表示不加 */
  ctaText: string
  /** 发行编码时叠加轻锐化+微饱和（短视频平台高质感观感基线） */
  popFilter: boolean
  /** 开场标题卡字号（libass PlayResY=288 相对坐标，超宽自动折行） */
  hookFontSize: number
  /** 结尾 CTA 字号（小一号保证竖屏单行容纳） */
  ctaFontSize: number
}

const VIRAL_PROFILE: EditingStyleProfile = {
  key: 'viral',
  clipMinDuration: 2,
  clipMaxDuration: 6,
  maxSegments: 16,
  maxClips: 14,
  hookFirst: true,
  transitionDuration: 0.35,
  caption: {
    fontSize: 22,
    outline: 2,
    marginV: 45,
  },
  captionMaxChars: 12,
  captionToneInstruction:
    '每句不超过12个字，口语化短句，用悬念/反差/数字冲击制造钩子感；' +
    '第一条解说词是全片开场钩子，必须让人想看下去；' +
    '禁止出现"大家好""然后""就是""接下来"等废话开场词',
  hookOverlay: true,
  ctaText: '点赞收藏，下次不迷路',
  popFilter: true,
  hookFontSize: 30,
  ctaFontSize: 18,
}

const CLASSIC_PROFILE: EditingStyleProfile = {
  key: 'classic',
  clipMinDuration: 3,
  clipMaxDuration: 15,
  maxSegments: 12,
  maxClips: 10,
  hookFirst: false,
  transitionDuration: 0.75,
  caption: {
    fontSize: 18,
    outline: 1.5,
    marginV: 45,
  },
  captionMaxChars: 20,
  captionToneInstruction: '风格要活泼有趣',
  hookOverlay: false,
  ctaText: '',
  popFilter: false,
  hookFontSize: 26,
  ctaFontSize: 16,
}

const PROFILES: Record<EditingStyleKey, EditingStyleProfile> = {
  viral: VIRAL_PROFILE,
  classic: CLASSIC_PROFILE,
}

/**
 * 解析剪辑风格；未指定或非法值时默认 viral（爆款风格）
 */
export function resolveEditingStyle(key?: string): EditingStyleProfile {
  if (key && key in PROFILES) {
    return PROFILES[key as EditingStyleKey]
  }
  return VIRAL_PROFILE
}

export interface OrderableClip {
  startTime: number
  score: number
  reason?: string
}

/**
 * 钩子优先排序：最高分片段置顶做开场（前 3 秒黄金钩子），
 * 其余片段保持时间顺序以维持叙事连贯
 */
export function applyHookFirstOrdering<T extends OrderableClip>(clips: T[]): T[] {
  if (clips.length < 2) return [...clips]

  const hookIndex = clips.reduce(
    (best, clip, index) => (clip.score > clips[best].score ? index : best),
    0
  )
  const hook = clips[hookIndex]
  const rest = clips
    .filter((_, index) => index !== hookIndex)
    .sort((a, b) => a.startTime - b.startTime)

  return [
    { ...hook, reason: hook.reason ? `开场钩子 · ${hook.reason}` : '开场钩子' },
    ...rest,
  ]
}
