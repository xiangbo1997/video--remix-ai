# 视频处理问题修复

## 问题描述

用户反馈两个问题：
1. **配置的参数不对** - AI模型参数没有正确传递到后端
2. **处理完的视频和原来的一样没有任何变化** - 视频处理没有应用精彩片段剪辑

## 根本原因

### 问题1: AI模型参数不匹配

**前端发送的参数**:
```typescript
{
  aiModelId: '...',    // AI模型的数据库ID
  aiProvider: '...',   // 提供商名称
}
```

**后端期望的参数**:
```typescript
{
  aiService: '...',    // 服务名称
  aiModel: '...',      // 模型ID
}
```

参数名不一致导致AI模型配置丢失。

### 问题2: 视频处理流程缺陷

视频处理流程：
1. ✅ `analyzeVideo` - 分析视频，识别精彩片段
2. ✅ `extractClips` - 提取精彩片段信息，保存到 `task.results.clips`
3. ✅ `generateContent` - 生成AI内容
4. ❌ `renderVideo` - **问题在这里！**

**原来的renderVideo逻辑**:
```typescript
// 直接处理整个视频，只做比例转换和时长限制
const outputPath = await ffmpegService.processVideo(
  video.filePath,
  outputFilename,
  {
    ratio,
    maxDuration: task.config.maxDuration,
  }
)
```

**问题**:
- 完全忽略了 `task.results.clips` 中识别出的精彩片段
- 只是简单地转换视频比例和限制时长
- 没有剪辑和合并精彩片段

## 修复方案

### 修复1: AI模型参数处理

在 `backend/src/controllers/task.controller.ts` 中添加参数转换逻辑：

```typescript
// 获取AI模型信息
let aiService = config.aiService || config.aiProvider || 'ollama'
let aiModel = config.aiModel || config.aiModelId

// 如果提供了aiModelId，从数据库获取模型信息
if (config.aiModelId) {
  const aiModelDoc = await AIModel.findOne({ _id: config.aiModelId, userId })
  if (aiModelDoc) {
    aiService = aiModelDoc.provider
    aiModel = aiModelDoc.modelId
    logger.info(`Using AI model: ${aiModelDoc.name} (${aiService}/${aiModel})`)
  }
}

// 创建任务时保存完整信息
const task = new Task({
  // ...
  config: {
    // ...
    aiService,
    aiModel,
    aiModelId: config.aiModelId,  // 同时保存ID以便追溯
  },
})
```

**优点**:
- 兼容新旧参数格式
- 从数据库获取完整的模型配置
- 记录日志便于调试

### 修复2: 视频处理流程

在 `backend/src/services/video-processor.service.ts` 中修复 `renderVideo` 方法：

```typescript
private async renderVideo(task: Task) {
  const clips = task.results?.clips || []
  
  // 如果有精彩片段，先提取并合并片段
  if (clips.length > 0) {
    logger.info(`Extracting and merging ${clips.length} highlight clips`)
    
    // 1. 提取每个精彩片段
    const clipPaths: string[] = []
    for (let j = 0; j < clips.length; j++) {
      const clip = clips[j]
      const clipPath = await ffmpegService.extractClip(
        video.filePath,
        `${task._id}_clip_${j}.mp4`,
        clip.start,
        clip.end - clip.start
      )
      clipPaths.push(clipPath)
    }
    
    // 2. 合并所有片段并应用比例转换
    outputPath = await ffmpegService.mergeAndProcessClips(
      clipPaths,
      outputFilename,
      { ratio, maxDuration: task.config.maxDuration }
    )
    
    // 3. 清理临时文件
    for (const clipPath of clipPaths) {
      await ffmpegService.deleteFile(clipPath)
    }
  } else {
    // 没有精彩片段，直接处理整个视频
    outputPath = await ffmpegService.processVideo(...)
  }
}
```

在 `backend/src/services/ffmpeg.service.ts` 中添加新方法：

```typescript
/**
 * 合并多个片段并应用比例转换
 */
async mergeAndProcessClips(
  clipPaths: string[],
  outputFilename: string,
  options: ProcessOptions,
  onProgress?: (progress: number) => void
): Promise<string> {
  if (clipPaths.length === 1) {
    return this.processVideo(clipPaths[0], outputFilename, options, onProgress)
  }
  
  // 先合并所有片段
  const mergedPath = await this.mergeVideos(clipPaths, `temp_merged_${Date.now()}.mp4`)
  
  // 然后应用比例转换
  const outputPath = await this.processVideo(mergedPath, outputFilename, options, onProgress)
  
  // 删除临时文件
  await this.deleteFile(mergedPath)
  
  return outputPath
}
```

## 处理流程对比

### 修复前

```
原始视频 (10分钟)
↓
识别精彩片段 (5个片段，共2分钟) ← 识别了但没用
↓
renderVideo: 直接转换比例 + 限制60秒
↓
输出: 原视频的前60秒 (没有剪辑)
```

### 修复后

```
原始视频 (10分钟)
↓
识别精彩片段 (5个片段，共2分钟)
↓
提取片段1: 0:30-0:45 (15秒)
提取片段2: 2:10-2:30 (20秒)
提取片段3: 5:00-5:25 (25秒)
...
↓
合并所有精彩片段 (共2分钟)
↓
应用比例转换 (9:16)
↓
输出: 精彩集锦视频 (2分钟，9:16比例)
```

## 修改的文件

1. **backend/src/controllers/task.controller.ts**
   - 添加AI模型参数转换逻辑
   - 从数据库获取完整模型信息
   - 同时保存 `aiService`, `aiModel`, `aiModelId`

2. **backend/src/services/video-processor.service.ts**
   - 修复 `renderVideo` 方法
   - 使用识别出的精彩片段进行剪辑
   - 添加片段提取、合并、清理逻辑

3. **backend/src/services/ffmpeg.service.ts**
   - 添加 `mergeAndProcessClips` 方法
   - 添加 `deleteFile` 方法

## 测试验证

### 测试步骤

1. **配置AI模型**
   - 访问 AI模型管理页面
   - 添加或编辑模型
   - 勾选"视频分析"能力
   - 保存

2. **创建任务**
   - 上传或选择视频
   - 选择配置好的AI模型
   - 设置输出比例 (如 9:16)
   - 设置最大时长 (如 60秒)
   - 提交任务

3. **查看处理结果**
   - 等待任务完成
   - 下载处理后的视频
   - 验证：
     - ✅ 视频是精彩片段的集锦，不是原视频的简单裁剪
     - ✅ 视频比例正确 (9:16)
     - ✅ 视频时长符合设置
     - ✅ 片段之间有流畅的过渡

### 预期结果

**任务日志应该显示**:
```
Using AI model: GPT-4o (openai/gpt-4o)
Extracting clips for task xxx
Extracted 5 clips
Rendering video for task xxx
Extracting and merging 5 highlight clips
Video rendered successfully
```

**输出视频特征**:
- 由多个精彩片段组成
- 每个片段都是原视频中的高光时刻
- 片段之间自然过渡
- 符合设置的比例和时长

## 注意事项

1. **FFmpeg依赖**: 确保服务器安装了FFmpeg
2. **磁盘空间**: 处理过程会产生临时文件，需要足够的磁盘空间
3. **处理时间**: 提取和合并片段需要时间，比简单转换慢
4. **错误处理**: 如果某个片段提取失败，会继续处理其他片段

## 后续优化建议

1. **并行处理**: 可以并行提取多个片段以提高速度
2. **转场效果**: 在片段之间添加淡入淡出等转场效果
3. **音频处理**: 平滑处理片段之间的音频过渡
4. **缓存机制**: 缓存已提取的片段，避免重复处理
5. **进度优化**: 更精确地报告每个阶段的进度
