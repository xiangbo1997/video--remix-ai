# 📹 预览和下载功能说明

## 🎯 当前状态

### 这是一个模拟系统
本项目是一个**视频处理系统的演示版本**，用于展示完整的业务流程和用户界面。

**当前功能**:
- ✅ 完整的任务创建流程
- ✅ 实时进度显示（WebSocket）
- ✅ 模拟的视频处理过程
- ✅ 完整的数据统计
- ⚠️ **模拟的预览和下载**（无实际视频文件）

---

## 📝 预览和下载说明

### 点击"预览"按钮
会显示视频信息：
```
📹 视频预览

格式: 9:16
分辨率: 1080x1920
时长: 35秒
大小: 18.00 MB

💡 这是模拟数据
在生产环境中会显示真实视频预览
```

### 点击"下载"按钮
会显示下载说明：
```
📥 下载视频

文件: 9:16 视频
大小: 18.00 MB

💡 这是模拟系统
集成FFmpeg后可生成真实视频文件
```

---

## 🔧 如何实现真实的预览和下载

### 方案1: 集成FFmpeg（推荐）

#### 1. 安装FFmpeg
```bash
# Mac
brew install ffmpeg

# Ubuntu
sudo apt-get install ffmpeg

# Docker
FROM node:20-alpine
RUN apk add --no-cache ffmpeg
```

#### 2. 创建视频处理服务
```typescript
import ffmpeg from 'fluent-ffmpeg'

class VideoProcessor {
  async processVideo(inputPath: string, outputPath: string, ratio: string) {
    return new Promise((resolve, reject) => {
      const dimensions = this.getRatioDimensions(ratio)
      
      ffmpeg(inputPath)
        .size(dimensions)
        .videoCodec('libx264')
        .audioCodec('aac')
        .on('end', () => resolve(outputPath))
        .on('error', reject)
        .save(outputPath)
    })
  }
  
  getRatioDimensions(ratio: string): string {
    const dimensions = {
      '9:16': '1080x1920',
      '16:9': '1920x1080',
      '1:1': '1080x1080',
      '4:5': '1080x1350',
    }
    return dimensions[ratio] || '1920x1080'
  }
}
```

#### 3. 更新视频处理服务
```typescript
// backend/src/services/video-processor.service.ts
private async renderVideo(task: Task) {
  const videoProcessor = new VideoProcessor()
  const inputVideo = await Video.findById(task.videoId)
  
  const results = []
  for (const ratio of task.config.outputRatios) {
    const outputPath = `./outputs/${task._id}_${ratio.replace(':', '-')}.mp4`
    
    // 真实的视频处理
    await videoProcessor.processVideo(
      inputVideo.filePath,
      outputPath,
      ratio
    )
    
    // 生成缩略图
    const thumbnailPath = await this.generateThumbnail(outputPath)
    
    // 获取文件信息
    const stats = await fs.promises.stat(outputPath)
    const metadata = await this.getVideoMetadata(outputPath)
    
    results.push({
      ratio,
      outputPath: `/api/v1/outputs/${path.basename(outputPath)}`,
      downloadUrl: `/api/v1/outputs/${path.basename(outputPath)}?download=true`,
      thumbnailPath,
      duration: metadata.duration,
      fileSize: stats.size,
      resolution: this.getRatioDimensions(ratio),
    })
  }
  
  task.results = results
  await task.save()
}
```

#### 4. 添加文件下载路由
```typescript
// backend/src/server.ts
import path from 'path'
import fs from 'fs'

app.get('/api/v1/outputs/:filename', async (req, res) => {
  const { filename } = req.params
  const isDownload = req.query.download === 'true'
  const filePath = path.join(__dirname, '../outputs', filename)
  
  // 检查文件是否存在
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: '文件不存在' })
  }
  
  // 设置响应头
  if (isDownload) {
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  }
  res.setHeader('Content-Type', 'video/mp4')
  
  // 流式传输文件
  const stream = fs.createReadStream(filePath)
  stream.pipe(res)
})
```

---

### 方案2: 云存储（推荐用于生产环境）

#### 1. 配置云存储（以阿里云OSS为例）
```typescript
import OSS from 'ali-oss'

const client = new OSS({
  region: process.env.OSS_REGION,
  accessKeyId: process.env.OSS_ACCESS_KEY_ID,
  accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET,
  bucket: process.env.OSS_BUCKET,
})

// 上传视频到OSS
async function uploadToOSS(localPath: string, remotePath: string) {
  const result = await client.put(remotePath, localPath)
  return result.url
}

// 生成临时下载链接
async function generateDownloadUrl(remotePath: string, expiresIn: number = 3600) {
  const url = client.signatureUrl(remotePath, {
    expires: expiresIn,
    response: {
      'content-disposition': `attachment; filename="${path.basename(remotePath)}"`,
    },
  })
  return url
}
```

#### 2. 更新视频处理流程
```typescript
private async renderVideo(task: Task) {
  // 1. 本地处理视频
  const localOutputPath = `./temp/${task._id}_${ratio}.mp4`
  await videoProcessor.processVideo(inputPath, localOutputPath, ratio)
  
  // 2. 上传到云存储
  const remoteOutputPath = `outputs/${task._id}_${ratio}.mp4`
  const outputUrl = await uploadToOSS(localOutputPath, remoteOutputPath)
  
  // 3. 生成下载链接
  const downloadUrl = await generateDownloadUrl(remoteOutputPath)
  
  // 4. 清理本地临时文件
  await fs.promises.unlink(localOutputPath)
  
  results.push({
    ratio,
    outputPath: outputUrl,
    downloadUrl,
    thumbnailPath: await uploadThumbnail(thumbnailPath),
    duration: metadata.duration,
    fileSize: stats.size,
  })
}
```

---

### 方案3: 使用AI视频生成服务

#### 集成第三方服务
```typescript
// 使用Runway、Pika等AI视频服务
import { RunwayClient } from 'runway-sdk'

const runway = new RunwayClient({
  apiKey: process.env.RUNWAY_API_KEY,
})

async function generateAIVideo(prompt: string, duration: number) {
  const result = await runway.generateVideo({
    prompt,
    duration,
    aspectRatio: '9:16',
  })
  
  return {
    videoUrl: result.url,
    thumbnailUrl: result.thumbnail,
    duration: result.duration,
  }
}
```

---

## 📦 依赖包

### FFmpeg相关
```json
{
  "dependencies": {
    "fluent-ffmpeg": "^2.1.2",
    "@ffmpeg-installer/ffmpeg": "^1.1.0",
    "@ffprobe-installer/ffprobe": "^1.4.1"
  }
}
```

### 云存储相关
```json
{
  "dependencies": {
    "ali-oss": "^6.18.0",
    "aws-sdk": "^2.1400.0",
    "@google-cloud/storage": "^7.0.0"
  }
}
```

---

## 🎯 实现步骤

### 阶段1: 本地FFmpeg处理
1. ✅ 安装FFmpeg
2. ✅ 创建视频处理服务
3. ✅ 实现视频裁剪、缩放
4. ✅ 生成缩略图
5. ✅ 添加文件下载路由

### 阶段2: 云存储集成
1. ✅ 配置云存储账号
2. ✅ 实现文件上传
3. ✅ 生成临时下载链接
4. ✅ 实现CDN加速

### 阶段3: AI功能集成
1. ✅ 集成AI视频分析
2. ✅ 自动识别精彩片段
3. ✅ AI生成字幕
4. ✅ 智能配乐

---

## 🔍 当前系统架构

### 模拟流程
```
用户上传视频
    ↓
创建任务
    ↓
模拟处理（5个阶段）
    ↓
生成模拟结果数据
    ↓
显示"预览(模拟)"和"下载(模拟)"按钮
    ↓
点击显示说明提示
```

### 真实流程（集成FFmpeg后）
```
用户上传视频
    ↓
创建任务
    ↓
FFmpeg处理视频
    ├── 分析视频
    ├── 裁剪片段
    ├── 调整比例
    ├── 添加字幕
    └── 渲染输出
    ↓
上传到云存储
    ↓
生成下载链接
    ↓
用户可以真实预览和下载
```

---

## 💡 开发建议

### 1. 先实现本地处理
- 使用FFmpeg处理视频
- 存储在本地文件系统
- 通过Express提供文件下载

### 2. 再集成云存储
- 处理后上传到OSS/S3
- 使用CDN加速分发
- 生成临时下载链接

### 3. 最后优化性能
- 使用队列系统（Bull/BullMQ）
- 多worker并行处理
- 实现断点续传
- 添加进度回调

---

## 📚 参考资源

### FFmpeg
- [FFmpeg官方文档](https://ffmpeg.org/documentation.html)
- [fluent-ffmpeg GitHub](https://github.com/fluent-ffmpeg/node-fluent-ffmpeg)

### 云存储
- [阿里云OSS文档](https://help.aliyun.com/product/31815.html)
- [AWS S3文档](https://aws.amazon.com/s3/)

### AI视频服务
- [Runway ML](https://runwayml.com/)
- [Pika Labs](https://pika.art/)

---

## 🎉 总结

### 当前状态
- ✅ 完整的UI和交互流程
- ✅ 实时进度显示
- ✅ 模拟的视频处理
- ⚠️ 预览和下载为模拟功能

### 下一步
1. 集成FFmpeg进行真实视频处理
2. 配置云存储保存处理结果
3. 实现真实的预览和下载
4. 集成AI服务增强功能

---

**当前版本**: v1.0.0 (演示版)
**状态**: ✅ UI完成，等待视频处理集成
**建议**: 先测试完整流程，再集成FFmpeg
