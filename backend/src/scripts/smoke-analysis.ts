/**
 * 分析与渲染链路冒烟测试（真实 FFmpeg，不依赖数据库）
 *
 * 用法: npx tsx src/scripts/smoke-analysis.ts <视频路径>
 * 验证: 运动分析 → 音频能量 → 片段提取 → 归一化切片 → 转场合并
 */
import { ffmpegService } from '../services/ffmpeg.service'
import { clipAnalyzerService } from '../services/clip-analyzer.service'

async function main() {
  const videoPath = process.argv[2]
  if (!videoPath) {
    console.error('用法: npx tsx src/scripts/smoke-analysis.ts <视频路径>')
    process.exit(1)
  }

  console.log('=== 1. 运动强度分析 ===')
  const motion = await ffmpegService.analyzeMotion(videoPath)
  console.log(`采样数: ${motion.length}`)
  console.log('前5个样本:', motion.slice(0, 5))
  if (motion.length === 0) console.warn('⚠️ 未采集到运动样本')

  console.log('\n=== 2. 音频能量分析 ===')
  const audio = await ffmpegService.analyzeAudioEnergy(videoPath)
  console.log(`窗口数: ${audio.length}`)
  console.log('前5个窗口:', audio.slice(0, 5))
  if (audio.length === 0) console.warn('⚠️ 未采集到音频窗口')

  console.log('\n=== 3. 完整片段分析 ===')
  const full = await clipAnalyzerService.analyzeVideoFull(videoPath, { aiAnalysis: false })
  console.log('场景切换:', full.sceneChanges)
  console.log('音频高潮:', full.audioPeaks)
  console.log('提取的片段:')
  for (const seg of full.segments) {
    console.log(
      `  [${seg.startTime.toFixed(1)}s - ${seg.endTime.toFixed(1)}s] ` +
      `分数=${seg.score.toFixed(2)} 原因=${seg.reason} 来源=${seg.source}`
    )
  }

  console.log('\n=== 4. 归一化切片 + 转场合并 ===')
  const duration = full.duration
  const clipA = await ffmpegService.extractClip(
    videoPath, 'smoke_clip_a.mp4', 0, Math.min(4, duration / 3),
    { width: 640, height: 360, fps: 30 }
  )
  const clipB = await ffmpegService.extractClip(
    videoPath, 'smoke_clip_b.mp4', duration / 2, Math.min(4, duration / 3),
    { width: 640, height: 360, fps: 30 }
  )
  console.log('片段A:', clipA, `${await ffmpegService.getMediaDuration(clipA)}s`)
  console.log('片段B:', clipB, `${await ffmpegService.getMediaDuration(clipB)}s`)

  const merged = await ffmpegService.mergeClipsWithTransitions(
    [clipA, clipB], 'smoke_merged.mp4', { transition: 'fade' }
  )
  const mergedDuration = await ffmpegService.getMediaDuration(merged.outputPath)
  console.log(`合并输出: ${merged.outputPath}`)
  console.log(`转场时长: ${merged.transitionDuration}s, 成片时长: ${mergedDuration}s`)

  // 校验转场重叠数学：成片时长 ≈ 片段之和 - 转场时长
  const expectedDuration =
    (await ffmpegService.getMediaDuration(clipA)) +
    (await ffmpegService.getMediaDuration(clipB)) -
    merged.transitionDuration
  const diff = Math.abs(mergedDuration - expectedDuration)
  console.log(`时长校验: 预期≈${expectedDuration.toFixed(2)}s, 实际=${mergedDuration.toFixed(2)}s, 偏差=${diff.toFixed(2)}s`)
  if (diff > 0.5) {
    console.error('❌ 转场合并时长偏差过大')
    process.exit(1)
  }

  console.log('\n✅ 冒烟测试全部通过')
  process.exit(0)
}

main().catch(err => {
  console.error('❌ 冒烟测试失败:', err)
  process.exit(1)
})
