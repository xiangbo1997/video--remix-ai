/**
 * 剪辑风格档案（纯配置 + 纯函数，无 I/O）
 *
 * 内置 6 种风格，参数对标 2025-2026 平台流行剪辑流派的实测特征：
 * - viral   爆款快节奏（默认）：前 3 秒钩子、2-6 秒快切、大字幕、CTA
 * - beat    高燃卡点：1.5-4 秒极速切、闪白转场、高饱和高对比
 * - cinematic 电影感：黑边遮幅、青橙色调、慢溶解转场、衬线标题
 * - healing 治愈系：暖调低饱和、缓慢淡入淡出、温柔文案、时间顺序叙事
 * - retro   复古胶片：泛黄褪色、颗粒噪点、怀旧文案
 * - classic 旧版舒缓行为（兼容保留）
 */

export type EditingStyleKey = 'viral' | 'beat' | 'cinematic' | 'healing' | 'retro' | 'classic'

export interface EditingStyleProfile {
  key: EditingStyleKey
  /** 风格名称与一句话说明（供前端风格选择器展示） */
  displayName: string
  description: string
  /** 片段提取时长范围（秒） */
  clipMinDuration: number
  clipMaxDuration: number
  /** 评分曲线最多提取的候选片段数 */
  maxSegments: number
  /** 成片最多使用的片段数 */
  maxClips: number
  /** 是否把最高分片段置顶做开场钩子（其余保持时间顺序） */
  hookFirst: boolean
  /** 用户未指定转场时的默认转场（对应 ffmpeg.service TRANSITION_MAP 的键或 random） */
  defaultTransition: string
  /** 转场重叠时长（秒）；快切风格用短转场 */
  transitionDuration: number
  /** 字幕样式（基于 libass PlayResY=288 相对坐标） */
  caption: {
    fontSize: number
    outline: number
    marginV: number
  }
  /** 字幕字体（容器内置 Noto Sans/Serif CJK SC 两族） */
  fontName: string
  /** 单条解说词的最大字数（提示词约束） */
  captionMaxChars: number
  /** 解说词风格指令（拼入生成提示词） */
  captionToneInstruction: string
  /** 开场标题卡：前 3 秒顶部大字展示标题（黄金 3 秒视觉钩子） */
  hookOverlay: boolean
  /** 标题卡/CTA 文字颜色（ASS &HAABBGGRR 格式） */
  hookColor: string
  /** 结尾互动引导文案（点赞/关注引导是平台算法的互动加权项）；空串表示不加 */
  ctaText: string
  /** 发行编码时叠加轻锐化+微饱和（短视频平台高质感观感基线） */
  popFilter: boolean
  /** 发行编码时的调色滤镜链（ffmpeg -vf 片段）；空串表示不调色 */
  colorGrade: string
  /** 电影感黑边遮幅（上下各遮 11% 画面高） */
  cinematicBars: boolean
  /** 开场标题卡字号（libass PlayResY=288 相对坐标，超宽自动折行） */
  hookFontSize: number
  /** 结尾 CTA 字号（小一号保证竖屏单行容纳） */
  ctaFontSize: number
  /** TTS 配音音色覆盖；空串表示按内容类型自动选择 */
  ttsVoice: string
}

const VIRAL_PROFILE: EditingStyleProfile = {
  key: 'viral',
  displayName: '爆款快节奏',
  description: '前3秒钩子开场 + 快切转场 + 大字幕 + 互动引导，对标抖音高完播率剪辑公式',
  clipMinDuration: 2,
  clipMaxDuration: 6,
  maxSegments: 16,
  maxClips: 14,
  hookFirst: true,
  defaultTransition: 'random',
  transitionDuration: 0.35,
  caption: {
    fontSize: 22,
    outline: 2,
    marginV: 45,
  },
  fontName: 'Noto Sans CJK SC',
  captionMaxChars: 12,
  captionToneInstruction:
    '每句不超过12个字，口语化短句，用悬念/反差/数字冲击制造钩子感；' +
    '第一条解说词是全片开场钩子，必须让人想看下去；' +
    '禁止出现"大家好""然后""就是""接下来"等废话开场词',
  hookOverlay: true,
  hookColor: '&H0000FFFF',
  ctaText: '点赞收藏，下次不迷路',
  popFilter: true,
  colorGrade: '',
  cinematicBars: false,
  hookFontSize: 30,
  ctaFontSize: 18,
  ttsVoice: '',
}

const BEAT_PROFILE: EditingStyleProfile = {
  key: 'beat',
  displayName: '高燃卡点',
  description: '1.5-4秒极速快切 + 闪白转场 + 高饱和高对比，适合游戏/运动/舞蹈等高能内容',
  clipMinDuration: 1.5,
  clipMaxDuration: 4,
  maxSegments: 20,
  maxClips: 18,
  hookFirst: true,
  defaultTransition: 'flash',
  transitionDuration: 0.2,
  caption: {
    fontSize: 24,
    outline: 2.5,
    marginV: 45,
  },
  fontName: 'Noto Sans CJK SC',
  captionMaxChars: 8,
  captionToneInstruction:
    '每句不超过8个字，短促有力像喊出来的口号，用"炸了""秀翻""名场面"这类高能词；' +
    '第一条解说词必须是让人肾上腺素飙升的开场钩子；禁止任何铺垫和客套话',
  hookOverlay: true,
  hookColor: '&H0000FFFF',
  ctaText: '点赞，看更多高能',
  popFilter: false,
  // 高饱和高对比：卡点风格的冲击力观感
  colorGrade: 'eq=saturation=1.18:contrast=1.09',
  cinematicBars: false,
  hookFontSize: 32,
  ctaFontSize: 18,
  ttsVoice: 'zh-CN-YunxiNeural',
}

const CINEMATIC_PROFILE: EditingStyleProfile = {
  key: 'cinematic',
  displayName: '电影感',
  description: '黑边遮幅 + 青橙色调 + 慢溶解转场 + 衬线字幕，适合旅拍/情绪片/故事化内容',
  clipMinDuration: 4,
  clipMaxDuration: 10,
  maxSegments: 12,
  maxClips: 10,
  hookFirst: true,
  defaultTransition: 'dissolve',
  transitionDuration: 0.8,
  caption: {
    fontSize: 16,
    outline: 1.2,
    marginV: 58,
  },
  fontName: 'Noto Serif CJK SC',
  captionMaxChars: 16,
  captionToneInstruction:
    '每句不超过16个字，克制而有余味的文艺短句，像电影独白，可以留白；' +
    '不用感叹号，不喊口号，用画面感的词让人安静看下去',
  hookOverlay: true,
  hookColor: '&H00FFFFFF',
  ctaText: '',
  popFilter: false,
  // 青橙对比近似：阴影偏青、高光偏暖 + 微降饱和提对比
  colorGrade: 'colorbalance=rs=0.08:bs=-0.06:rh=0.03:bh=-0.03,eq=saturation=0.92:contrast=1.07',
  cinematicBars: true,
  hookFontSize: 26,
  ctaFontSize: 16,
  ttsVoice: 'zh-CN-YunzeNeural',
}

const HEALING_PROFILE: EditingStyleProfile = {
  key: 'healing',
  displayName: '治愈系',
  description: '暖调低饱和 + 缓慢淡入淡出 + 温柔文案，适合生活记录/风景/美食等舒缓内容',
  clipMinDuration: 4,
  clipMaxDuration: 8,
  maxSegments: 12,
  maxClips: 10,
  hookFirst: false,
  defaultTransition: 'fade',
  transitionDuration: 0.6,
  caption: {
    fontSize: 18,
    outline: 1.2,
    marginV: 48,
  },
  fontName: 'Noto Sans CJK SC',
  captionMaxChars: 14,
  captionToneInstruction:
    '每句不超过14个字，温柔治愈的口吻，像朋友轻声分享生活，' +
    '可以用"慢慢来""刚刚好""小确幸"这类温暖词汇；不制造焦虑，不用夸张词',
  hookOverlay: true,
  hookColor: '&H00CCF5FF',
  ctaText: '关注我，每天一点治愈',
  popFilter: false,
  // 暖调低饱和：色温偏暖 + 饱和度下压 + 轻提亮
  colorGrade: 'colorbalance=rs=0.06:gs=0.02:bs=-0.05,eq=saturation=0.85:brightness=0.03',
  cinematicBars: false,
  hookFontSize: 24,
  ctaFontSize: 16,
  ttsVoice: 'zh-CN-XiaochenNeural',
}

const RETRO_PROFILE: EditingStyleProfile = {
  key: 'retro',
  displayName: '复古胶片',
  description: '泛黄褪色 + 胶片颗粒 + 怀旧文案，适合回忆杀/时尚/故事感内容',
  clipMinDuration: 3,
  clipMaxDuration: 8,
  maxSegments: 12,
  maxClips: 10,
  hookFirst: true,
  defaultTransition: 'fade',
  transitionDuration: 0.5,
  caption: {
    fontSize: 18,
    outline: 1.2,
    marginV: 48,
  },
  fontName: 'Noto Serif CJK SC',
  captionMaxChars: 14,
  captionToneInstruction:
    '每句不超过14个字，带怀旧感的短句，像老照片背面的手写注脚，' +
    '可以用"那年""后来""老地方"这类时间词营造故事感',
  hookOverlay: true,
  hookColor: '&H00C8E6F5',
  ctaText: '',
  popFilter: false,
  // 复古胶片：vintage 曲线泛黄褪色 + 轻颗粒噪点
  colorGrade: 'curves=vintage,eq=saturation=0.82,noise=alls=6:allf=t',
  cinematicBars: false,
  hookFontSize: 24,
  ctaFontSize: 16,
  ttsVoice: 'zh-CN-YunzeNeural',
}

const CLASSIC_PROFILE: EditingStyleProfile = {
  key: 'classic',
  displayName: '经典舒缓',
  description: '3-15秒长片段 + 时间顺序 + 慢转场，不加钩子和互动引导的朴素剪辑',
  clipMinDuration: 3,
  clipMaxDuration: 15,
  maxSegments: 12,
  maxClips: 10,
  hookFirst: false,
  defaultTransition: 'fade',
  transitionDuration: 0.75,
  caption: {
    fontSize: 18,
    outline: 1.5,
    marginV: 45,
  },
  fontName: 'Noto Sans CJK SC',
  captionMaxChars: 20,
  captionToneInstruction: '风格要活泼有趣',
  hookOverlay: false,
  hookColor: '&H0000FFFF',
  ctaText: '',
  popFilter: false,
  colorGrade: '',
  cinematicBars: false,
  hookFontSize: 26,
  ctaFontSize: 16,
  ttsVoice: '',
}

const PROFILES: Record<EditingStyleKey, EditingStyleProfile> = {
  viral: VIRAL_PROFILE,
  beat: BEAT_PROFILE,
  cinematic: CINEMATIC_PROFILE,
  healing: HEALING_PROFILE,
  retro: RETRO_PROFILE,
  classic: CLASSIC_PROFILE,
}

export const EDITING_STYLE_KEYS = Object.keys(PROFILES) as EditingStyleKey[]

/**
 * 风格摘要列表（供 GET /tasks/editing-styles 返回给前端做选择器）
 */
export function listEditingStyles(): Array<{
  key: EditingStyleKey
  displayName: string
  description: string
  isDefault: boolean
}> {
  return EDITING_STYLE_KEYS.map(key => ({
    key,
    displayName: PROFILES[key].displayName,
    description: PROFILES[key].description,
    isDefault: key === 'viral',
  }))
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
