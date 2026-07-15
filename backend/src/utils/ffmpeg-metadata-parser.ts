/**
 * FFmpeg metadata=print / ametadata=print 输出解析器
 *
 * 滤镜输出格式（stderr，两行一组）：
 *   [Parsed_metadata_1 @ 0x...] frame:12   pts:307200  pts_time:12.34
 *   [Parsed_metadata_1 @ 0x...] lavfi.scene_score=0.352
 *
 * 帧时间戳与指标值分布在相邻两行，需配对解析。
 */

export interface MetadataSample {
  timestamp: number
  value: number
}

const PTS_TIME_PATTERN = /pts_time:\s*(-?\d+(?:\.\d+)?)/
const NEGATIVE_INFINITY_DB = -90

/**
 * 从 metadata=print 的 stderr 输出中提取指定 key 的时间序列
 * @param output 完整的 stderr 文本
 * @param key 指标名（如 lavfi.scene_score、lavfi.astats.Overall.RMS_level）
 */
export function parseMetadataPrintOutput(output: string, key: string): MetadataSample[] {
  const samples: MetadataSample[] = []
  const valuePattern = new RegExp(
    `${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=(-?(?:\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?|inf|nan))`,
    'i'
  )

  let lastTimestamp: number | null = null

  for (const line of output.split('\n')) {
    const ptsMatch = line.match(PTS_TIME_PATTERN)
    if (ptsMatch) {
      lastTimestamp = parseFloat(ptsMatch[1])
      continue
    }

    const valueMatch = line.match(valuePattern)
    if (valueMatch && lastTimestamp !== null && lastTimestamp >= 0) {
      const raw = valueMatch[1].toLowerCase()
      let value: number
      if (raw === 'nan') {
        lastTimestamp = null
        continue
      } else if (raw === '-inf' || raw === 'inf') {
        // 静音窗口 RMS 为 -inf，归一化为极低分贝值
        value = raw === '-inf' ? NEGATIVE_INFINITY_DB : 0
      } else {
        value = parseFloat(raw)
        if (!Number.isFinite(value)) continue
      }

      samples.push({ timestamp: lastTimestamp, value })
      lastTimestamp = null
    }
  }

  return samples
}
