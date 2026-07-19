/**
 * 精彩片段时间轴评分算法（纯函数，无 I/O，便于单元测试）
 *
 * 思路：把运动强度、音频能量、AI 视觉评分统一到"每秒评分曲线"上，
 * 加权融合 → 平滑 → 取峰值扩展成片段，边界对齐场景切换点。
 * 替代旧版"每个场景变化点 ±4 秒、固定基础分"的粗糙逻辑。
 */

export interface SignalSample {
  timestamp: number
  value: number
}

export interface TimelineSignals {
  duration: number
  /** 帧间差异分序列（scene_score，0-1），密集采样 */
  motion?: SignalSample[]
  /** 每秒窗口 RMS 响度（dB） */
  audioRms?: SignalSample[]
  /** AI 帧分析精彩度（0-1），稀疏采样 */
  aiFrames?: SignalSample[]
  /** 人脸出镜信号（0-1，人数与画面占比合成），稀疏采样 */
  faces?: SignalSample[]
}

export interface TimelineWeights {
  motion: number
  audio: number
  ai: number
  faces: number
}

export const DEFAULT_TIMELINE_WEIGHTS: TimelineWeights = {
  motion: 0.3,
  audio: 0.3,
  ai: 0.2,
  faces: 0.2,
}

export interface ScoreCurve {
  /** 每秒综合评分 (0-1) */
  curve: number[]
  /** 各信号归一化后的分量曲线，用于解释片段来源 */
  components: {
    motion: number[] | null
    audio: number[] | null
    ai: number[] | null
    faces: number[] | null
  }
}

export interface HighlightWindow {
  startTime: number
  endTime: number
  score: number
  /** 片段内各信号的平均贡献，用于生成"识别原因" */
  components: { motion: number; audio: number; ai: number; faces: number }
}

export interface ExtractOptions {
  minDuration?: number
  maxDuration?: number
  maxSegments?: number
  /** 峰值低于该绝对分数时停止提取 */
  minPeakScore?: number
  /** 场景切换点，片段边界会吸附到最近的切换点 */
  snapPoints?: number[]
  snapTolerance?: number
}

export interface AudioPeakWindow {
  timestamp: number
  volume: number
  duration: number
}

function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0
  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.floor((sortedValues.length - 1) * p))
  )
  return sortedValues[index]
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function movingAverage(values: number[], windowSize: number): number[] {
  if (windowSize <= 1) return [...values]
  const half = Math.floor(windowSize / 2)
  return values.map((_, i) => {
    let sum = 0
    let count = 0
    for (let j = i - half; j <= i + half; j++) {
      if (j >= 0 && j < values.length) {
        sum += values[j]
        count++
      }
    }
    return count > 0 ? sum / count : 0
  })
}

/** 运动信号：按秒聚合帧间差异之和，p95 归一化 */
function buildMotionCurve(samples: SignalSample[], seconds: number): number[] | null {
  if (samples.length === 0) return null
  const sums = new Array<number>(seconds).fill(0)
  for (const sample of samples) {
    const second = Math.floor(sample.timestamp)
    if (second >= 0 && second < seconds) {
      sums[second] += Math.max(0, sample.value)
    }
  }
  const nonZero = sums.filter(v => v > 0).sort((a, b) => a - b)
  if (nonZero.length === 0) return null
  const scale = percentile(nonZero, 0.95) || 1
  return sums.map(v => clamp01(v / scale))
}

/** 音频信号：dB 值按视频自身响度分布（p10-p90）做 min-max 归一化 */
function buildAudioCurve(samples: SignalSample[], seconds: number): number[] | null {
  if (samples.length === 0) return null
  const values = new Array<number | null>(seconds).fill(null)
  for (const sample of samples) {
    const second = Math.floor(sample.timestamp)
    if (second >= 0 && second < seconds) {
      values[second] = values[second] === null
        ? sample.value
        : Math.max(values[second] as number, sample.value)
    }
  }
  const finite = values.filter((v): v is number => v !== null).sort((a, b) => a - b)
  if (finite.length === 0) return null
  const low = percentile(finite, 0.1)
  const high = percentile(finite, 0.9)
  const range = high - low
  if (range < 1e-6) {
    // 响度几乎恒定（如纯音乐垫底），该信号不具区分度
    return values.map(() => 0.5)
  }
  return values.map(v => (v === null ? 0 : clamp01((v - low) / range)))
}

/** AI 帧信号：稀疏采样点之间线性插值 */
function buildAiCurve(samples: SignalSample[], seconds: number): number[] | null {
  if (samples.length === 0) return null
  const sorted = [...samples].sort((a, b) => a.timestamp - b.timestamp)
  const curve = new Array<number>(seconds).fill(0)
  for (let s = 0; s < seconds; s++) {
    const t = s + 0.5
    if (t <= sorted[0].timestamp) {
      curve[s] = clamp01(sorted[0].value)
      continue
    }
    if (t >= sorted[sorted.length - 1].timestamp) {
      curve[s] = clamp01(sorted[sorted.length - 1].value)
      continue
    }
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i]
      const b = sorted[i + 1]
      if (t >= a.timestamp && t <= b.timestamp) {
        const ratio = (t - a.timestamp) / Math.max(1e-6, b.timestamp - a.timestamp)
        curve[s] = clamp01(a.value + (b.value - a.value) * ratio)
        break
      }
    }
  }
  return curve
}

/**
 * 人脸信号：稀疏采样点线性插值（复用 AI 曲线的插值逻辑，值已归一化 0-1）
 */
function buildFacesCurve(samples: SignalSample[], seconds: number): number[] | null {
  return buildAiCurve(samples, seconds)
}

/**
 * 构建每秒综合评分曲线
 * 缺失的信号会被剔除，剩余信号权重按比例重新归一化
 */
export function buildScoreCurve(
  signals: TimelineSignals,
  weights: TimelineWeights = DEFAULT_TIMELINE_WEIGHTS
): ScoreCurve {
  const seconds = Math.max(1, Math.ceil(signals.duration))

  const motion = signals.motion ? buildMotionCurve(signals.motion, seconds) : null
  const audio = signals.audioRms ? buildAudioCurve(signals.audioRms, seconds) : null
  const ai = signals.aiFrames ? buildAiCurve(signals.aiFrames, seconds) : null
  const faces = signals.faces ? buildFacesCurve(signals.faces, seconds) : null

  const active: Array<{ curve: number[]; weight: number }> = []
  if (motion) active.push({ curve: motion, weight: weights.motion })
  if (audio) active.push({ curve: audio, weight: weights.audio })
  if (ai) active.push({ curve: ai, weight: weights.ai })
  if (faces) active.push({ curve: faces, weight: weights.faces })

  const totalWeight = active.reduce((sum, item) => sum + item.weight, 0)
  const combined = new Array<number>(seconds).fill(0)

  if (totalWeight > 0) {
    for (let s = 0; s < seconds; s++) {
      let value = 0
      for (const item of active) {
        value += item.curve[s] * (item.weight / totalWeight)
      }
      combined[s] = clamp01(value)
    }
  }

  return {
    curve: movingAverage(combined, 3),
    components: { motion, audio, ai, faces },
  }
}

function snapToNearest(time: number, points: number[], tolerance: number): number {
  let best = time
  let bestDistance = tolerance
  for (const point of points) {
    const distance = Math.abs(point - time)
    if (distance <= bestDistance) {
      best = point
      bestDistance = distance
    }
  }
  return best
}

function meanInRange(values: number[] | null, start: number, end: number): number {
  if (!values) return 0
  let sum = 0
  let count = 0
  for (let s = Math.floor(start); s < Math.min(values.length, Math.ceil(end)); s++) {
    sum += values[s]
    count++
  }
  return count > 0 ? sum / count : 0
}

/**
 * 从评分曲线中提取精彩片段：
 * 反复取全局峰值 → 向两侧扩展到评分衰减处 → 边界吸附场景切换点 → 屏蔽已选区间
 */
export function extractHighlightSegments(
  scoreCurve: ScoreCurve,
  options: ExtractOptions = {}
): HighlightWindow[] {
  const {
    minDuration = 3,
    maxDuration = 15,
    maxSegments = 12,
    minPeakScore = 0.2,
    snapPoints = [],
    snapTolerance = 1.5,
  } = options

  const seconds = scoreCurve.curve.length
  const working = [...scoreCurve.curve]
  const results: HighlightWindow[] = []

  while (results.length < maxSegments) {
    let peakIndex = -1
    let peakValue = -1
    for (let s = 0; s < seconds; s++) {
      if (working[s] > peakValue) {
        peakValue = working[s]
        peakIndex = s
      }
    }
    if (peakIndex < 0 || peakValue < minPeakScore) break

    // 从峰值向两侧扩展，直到评分跌破峰值一半（且不低于绝对下限）
    const expandThreshold = Math.max(peakValue * 0.5, 0.12)
    let start = peakIndex
    let end = peakIndex + 1
    while (
      end - start < maxDuration &&
      (
        (start > 0 && working[start - 1] >= expandThreshold) ||
        (end < seconds && working[end] >= expandThreshold)
      )
    ) {
      const leftValue = start > 0 ? working[start - 1] : -1
      const rightValue = end < seconds ? working[end] : -1
      if (leftValue >= rightValue) {
        start--
      } else {
        end++
      }
    }

    // 补足最小时长
    while (end - start < minDuration && (start > 0 || end < seconds)) {
      if (start > 0 && (end >= seconds || working[start - 1] >= (end < seconds ? working[end] : -1))) {
        start--
      } else if (end < seconds) {
        end++
      }
    }

    // 边界吸附场景切换点，让切口落在镜头边界上
    let startTime = snapToNearest(start, snapPoints, snapTolerance)
    let endTime = snapToNearest(end, snapPoints, snapTolerance)
    if (endTime - startTime < Math.max(1, minDuration / 2)) {
      startTime = start
      endTime = end
    }
    startTime = Math.max(0, startTime)
    endTime = Math.min(seconds, Math.max(endTime, startTime + 1))

    results.push({
      startTime,
      endTime,
      score: clamp01(meanInRange(scoreCurve.curve, startTime, endTime)),
      components: {
        motion: meanInRange(scoreCurve.components.motion, startTime, endTime),
        audio: meanInRange(scoreCurve.components.audio, startTime, endTime),
        ai: meanInRange(scoreCurve.components.ai, startTime, endTime),
        faces: meanInRange(scoreCurve.components.faces, startTime, endTime),
      },
    })

    // 屏蔽已选区间及前后 2 秒，避免重复选取
    const maskStart = Math.max(0, Math.floor(startTime) - 2)
    const maskEnd = Math.min(seconds, Math.ceil(endTime) + 2)
    for (let s = maskStart; s < maskEnd; s++) {
      working[s] = 0
    }
  }

  return results.sort((a, b) => b.score - a.score)
}

/**
 * 从每秒 RMS 序列计算音频高潮窗口
 * 阈值取"均值 + 0.6 倍标准差"（相对本视频响度分布），替代绝对 dB 阈值
 */
export function computeAudioPeaks(
  samples: SignalSample[],
  windowSeconds: number = 5
): AudioPeakWindow[] {
  if (samples.length === 0) return []

  const finite = samples.filter(s => Number.isFinite(s.value) && s.value > -80)
  if (finite.length === 0) return []

  const mean = finite.reduce((sum, s) => sum + s.value, 0) / finite.length
  const variance = finite.reduce((sum, s) => sum + (s.value - mean) ** 2, 0) / finite.length
  const std = Math.sqrt(variance)
  const threshold = Math.max(mean + 0.6 * std, -50)

  const sorted = [...finite].sort((a, b) => a.timestamp - b.timestamp)
  const peaks: AudioPeakWindow[] = []
  let runStart: number | null = null
  let runEnd = 0
  let runMax = -Infinity

  const flush = () => {
    if (runStart === null) return
    const duration = Math.max(1, runEnd - runStart)
    peaks.push({
      timestamp: runStart + duration / 2,
      volume: runMax,
      duration: Math.min(duration, windowSeconds * 2),
    })
    runStart = null
    runMax = -Infinity
  }

  for (const sample of sorted) {
    if (sample.value >= threshold) {
      if (runStart === null) {
        runStart = sample.timestamp
      } else if (sample.timestamp - runEnd > 1.5) {
        flush()
        runStart = sample.timestamp
      }
      runEnd = sample.timestamp + 1
      runMax = Math.max(runMax, sample.value)
    }
  }
  flush()

  return peaks
}

// ==================== 输出时间轴重映射 ====================

export interface SourceClip {
  start: number
  end: number
}

export interface RemapOptions {
  /** 相邻片段的转场重叠时长（秒） */
  transitionOverlap?: number
  /** 防侵权变速系数（>1 加速，输出时间轴被压缩） */
  speedFactor?: number
  /** 每个片段的实测时长（秒）；提取后的真实时长与 end-start 可能有偏差，提供后可消除字幕漂移 */
  clipDurations?: number[]
}

/**
 * 把原视频时间戳映射到混剪成片的时间轴
 * @returns 输出时间轴位置（秒）；时间点不在任何片段内时返回 null
 */
export function remapSourceTimeToOutput(
  sourceTime: number,
  clips: SourceClip[],
  options: RemapOptions = {}
): number | null {
  const { transitionOverlap = 0, speedFactor = 1, clipDurations } = options

  let outputOffset = 0
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i]
    const clipDuration = clipDurations?.[i] ?? Math.max(0, clip.end - clip.start)
    if (sourceTime >= clip.start && sourceTime <= clip.end) {
      // 片段内位置不超过实测时长（提取的真实片段可能比标称略短）
      const offsetWithin = Math.min(sourceTime - clip.start, clipDuration)
      const rawOutput = outputOffset + offsetWithin
      return rawOutput / (speedFactor || 1)
    }
    // 每个转场吃掉 overlap 秒的输出时长
    outputOffset += clipDuration - (i < clips.length - 1 ? transitionOverlap : 0)
  }
  return null
}

export interface OutputCaption {
  startTime: number
  endTime: number
  text: string
}

/**
 * 把基于原视频时间轴的字幕重映射到成片时间轴
 * 落在片段之外的字幕会被丢弃
 * @param options.displayDurations 逐条显示时长（成片时间轴秒数，如对齐配音时长）；
 *   缺失的条目回退到全局 displayDuration
 */
export function buildOutputCaptions(
  captions: Array<{ timestamp: number; text: string }>,
  clips: SourceClip[],
  options: RemapOptions & {
    displayDuration?: number
    displayDurations?: Array<number | undefined>
  } = {}
): OutputCaption[] {
  const { displayDuration = 3.5, displayDurations, ...remapOptions } = options
  const speed = remapOptions.speedFactor || 1

  const totalOutputDuration =
    clips.reduce(
      (sum, clip, i) =>
        sum + (remapOptions.clipDurations?.[i] ?? Math.max(0, clip.end - clip.start)),
      0
    ) / speed -
    ((remapOptions.transitionOverlap || 0) * Math.max(0, clips.length - 1)) / speed

  const mapped = captions
    .map((caption, index) => {
      const startTime = remapSourceTimeToOutput(caption.timestamp, clips, remapOptions)
      if (startTime === null) return null
      // 逐条时长已是成片时间轴秒数，不再按变速折算；全局默认值保持旧行为
      const duration = displayDurations?.[index] ?? displayDuration / speed
      return {
        startTime,
        endTime: Math.min(totalOutputDuration, startTime + duration),
        text: caption.text,
      }
    })
    .filter((c): c is OutputCaption => c !== null && c.endTime > c.startTime)
    .sort((a, b) => a.startTime - b.startTime)

  // 相邻字幕不重叠：前一条最晚在后一条开始时结束
  for (let i = 0; i < mapped.length - 1; i++) {
    if (mapped[i].endTime > mapped[i + 1].startTime) {
      mapped[i] = { ...mapped[i], endTime: mapped[i + 1].startTime }
    }
  }

  return mapped.filter(c => c.endTime - c.startTime >= 0.3)
}
