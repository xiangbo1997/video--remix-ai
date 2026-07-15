/**
 * ffmpeg-metadata-parser 单元测试
 * 验证 metadata=print / ametadata=print 输出的配对解析
 */

import { parseMetadataPrintOutput } from '../utils/ffmpeg-metadata-parser'

describe('parseMetadataPrintOutput', () => {
  it('应解析 scene_score 时间序列', () => {
    const output = [
      '[Parsed_metadata_1 @ 0x600] frame:12   pts:307200  pts_time:12.34',
      '[Parsed_metadata_1 @ 0x600] lavfi.scene_score=0.352',
      '[Parsed_metadata_1 @ 0x600] frame:30   pts:768000  pts_time:30.72',
      '[Parsed_metadata_1 @ 0x600] lavfi.scene_score=0.810',
    ].join('\n')

    const samples = parseMetadataPrintOutput(output, 'lavfi.scene_score')

    expect(samples).toEqual([
      { timestamp: 12.34, value: 0.352 },
      { timestamp: 30.72, value: 0.81 },
    ])
  })

  it('应解析 astats RMS 序列并处理静音 -inf', () => {
    const output = [
      '[Parsed_ametadata_3 @ 0x700] frame:5 pts:220500 pts_time:5.000000',
      '[Parsed_ametadata_3 @ 0x700] lavfi.astats.Overall.RMS_level=-25.421',
      '[Parsed_ametadata_3 @ 0x700] frame:6 pts:264600 pts_time:6.000000',
      '[Parsed_ametadata_3 @ 0x700] lavfi.astats.Overall.RMS_level=-inf',
    ].join('\n')

    const samples = parseMetadataPrintOutput(output, 'lavfi.astats.Overall.RMS_level')

    expect(samples.length).toBe(2)
    expect(samples[0]).toEqual({ timestamp: 5, value: -25.421 })
    // 静音归一化为极低分贝
    expect(samples[1].value).toBe(-90)
  })

  it('不匹配的 key 不应产出样本', () => {
    const output = [
      '[Parsed_metadata_1 @ 0x600] frame:12 pts:307200 pts_time:12.34',
      '[Parsed_metadata_1 @ 0x600] lavfi.scene_score=0.352',
    ].join('\n')

    expect(parseMetadataPrintOutput(output, 'lavfi.other_key').length).toBe(0)
  })

  it('无关日志行应被忽略', () => {
    const output = [
      'ffmpeg version 6.0 Copyright (c) 2000-2023',
      'Input #0, mov,mp4,m4a, from input.mp4:',
      '  Duration: 00:02:00.00, start: 0.000000, bitrate: 2000 kb/s',
      '[Parsed_metadata_1 @ 0x600] frame:1 pts:25600 pts_time:1.02',
      '[Parsed_metadata_1 @ 0x600] lavfi.scene_score=0.500',
      'frame= 3600 fps=240 q=-0.0 Lsize=N/A time=00:02:00.00',
    ].join('\n')

    const samples = parseMetadataPrintOutput(output, 'lavfi.scene_score')
    expect(samples).toEqual([{ timestamp: 1.02, value: 0.5 }])
  })

  it('nan 值应被跳过', () => {
    const output = [
      '[Parsed_ametadata_3 @ 0x700] frame:1 pts:44100 pts_time:1.0',
      '[Parsed_ametadata_3 @ 0x700] lavfi.astats.Overall.RMS_level=nan',
    ].join('\n')

    expect(parseMetadataPrintOutput(output, 'lavfi.astats.Overall.RMS_level').length).toBe(0)
  })
})
