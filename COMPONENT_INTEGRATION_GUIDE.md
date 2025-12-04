# AI组件集成指南

## 概述

本文档描述了 `AIModelSelector` 和 `CostEstimator` 组件的实现和集成过程。

## 新增组件

### 1. AIModelSelector 组件

**位置**: `frontend/src/components/AIModelSelector.tsx`

**功能**:
- 从后端获取用户配置的AI模型列表
- 根据能力要求（如视频分析、文本生成等）过滤模型
- 自动选择默认模型
- 显示模型提供商和详细信息
- 处理加载状态和错误状态

**Props**:
```typescript
interface AIModelSelectorProps {
  value: string                    // 当前选中的模型ID
  onChange: (modelId: string, provider: string) => void  // 选择变化回调
  requiredCapability?: 'textGeneration' | 'videoAnalysis' | 'tts' | 'imageGeneration'
  className?: string
}
```

**使用示例**:
```tsx
<AIModelSelector
  value={formData.aiModelId}
  onChange={(modelId, provider) => {
    setFormData({ ...formData, aiModelId: modelId, aiProvider: provider })
  }}
  requiredCapability="videoAnalysis"
/>
```

### 2. CostEstimator 组件

**位置**: `frontend/src/components/CostEstimator.tsx`

**功能**:
- 实时计算任务预估成本
- 显示成本明细（视频分析、文案生成、TTS）
- 显示Token使用量统计
- 根据成本等级显示不同的标签和提示
- 支持免费模型和付费模型

**Props**:
```typescript
interface CostEstimatorProps {
  modelId: string          // AI模型ID
  videoDuration: number    // 视频时长（秒）
  outputRatios: string[]   // 输出比例
  contentType: string      // 内容类型
  enableTTS?: boolean      // 是否启用TTS
  className?: string
}
```

**使用示例**:
```tsx
<CostEstimator
  modelId={formData.aiModelId}
  videoDuration={selectedVideo.duration}
  outputRatios={formData.outputRatios}
  contentType={formData.contentType}
  enableTTS={false}
/>
```

## 后端服务

### 1. CostCalculatorService

**位置**: `backend/src/services/cost-calculator.service.ts`

**功能**:
- 计算视频分析、文本生成、TTS的Token使用量
- 根据模型定价计算成本
- 支持多种AI模型的定价配置
- 提供成本等级判断和格式化功能

**主要方法**:
```typescript
// 估算任务成本
estimateTaskCost(modelId: string, provider: string, config: TaskConfig): Promise<CostEstimate>

// 比较多个模型的成本
compareModelCosts(models: Array<{modelId: string, provider: string}>, config: TaskConfig): Promise<CostEstimate[]>

// 获取成本等级
getCostLevel(cost: number): {level: string, label: string, color: string}

// 格式化成本显示
formatCost(cost: number, currency?: string): string
```

**支持的模型定价**:
- OpenAI: GPT-4, GPT-4 Turbo, GPT-3.5 Turbo
- Claude: Claude 3.5 Sonnet, Opus, Sonnet, Haiku
- DeepSeek: DeepSeek Chat, DeepSeek Coder
- 通义千问: Qwen Max, Plus, Turbo
- Gemini: Gemini Pro (免费)
- Ollama: 本地模型 (免费)

### 2. API端点

**位置**: `backend/src/controllers/task.controller.ts`

**新增端点**: `POST /api/tasks/estimate-cost`

**请求体**:
```json
{
  "modelId": "模型ID",
  "videoDuration": 120,
  "outputRatios": ["9:16", "16:9"],
  "contentType": "game",
  "enableTTS": false
}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "modelId": "gpt-4o",
    "provider": "openai",
    "inputTokens": 1500,
    "outputTokens": 3000,
    "totalTokens": 4500,
    "inputCost": 0.0075,
    "outputCost": 0.045,
    "totalCost": 0.0525,
    "currency": "USD",
    "breakdown": {
      "videoAnalysis": 0.03,
      "textGeneration": 0.0225,
      "tts": 0
    }
  }
}
```

## CreateTask 页面集成

**位置**: `frontend/src/pages/CreateTask.tsx`

**主要变更**:

1. **导入组件**:
```typescript
import AIModelSelector from '@/components/AIModelSelector'
import CostEstimator from '@/components/CostEstimator'
import { Video } from '@/services/video.service'
```

2. **状态管理**:
```typescript
const [formData, setFormData] = useState({
  videoId: '',
  contentType: 'game',
  outputRatios: ['9:16'],
  aiModelId: '',      // 新增：AI模型ID
  aiProvider: '',     // 新增：AI提供商
  maxDuration: 60,
})
const [selectedVideo, setSelectedVideo] = useState<Video | null>(null)  // 新增
```

3. **视频信息加载**:
```typescript
const loadVideoInfo = async (videoId: string) => {
  try {
    const video = await videoService.getVideo(videoId)
    setSelectedVideo(video)
  } catch (error) {
    console.error('Failed to load video info:', error)
  }
}
```

4. **UI集成**:
- 在步骤2（配置参数）中添加 `AIModelSelector`
- 在选择AI模型后显示 `CostEstimator`
- 在步骤3（预览确认）中显示选中的AI模型信息

5. **任务创建**:
```typescript
const task = await taskService.createTask({
  videoId: formData.videoId,
  name: `任务 - ${new Date().toLocaleString()}`,
  contentType: formData.contentType,
  config: {
    outputRatios: formData.outputRatios,
    maxDuration: formData.maxDuration,
    aiModelId: formData.aiModelId,      // 新增
    aiProvider: formData.aiProvider,    // 新增
    subtitleEnabled: true,
  },
})
```

## 数据流

```
用户选择AI模型
    ↓
AIModelSelector 调用 /api/ai-models 获取模型列表
    ↓
用户选择模型，触发 onChange
    ↓
更新 formData.aiModelId 和 aiProvider
    ↓
CostEstimator 自动调用 /api/tasks/estimate-cost
    ↓
显示预估成本和Token使用量
    ↓
用户确认后提交任务
    ↓
任务创建时包含 aiModelId 和 aiProvider
```

## 成本计算逻辑

### Token估算

1. **视频分析**:
   - 基础Token: 500 (系统提示词)
   - 视频Token: 视频时长(秒) × 10
   - 输出Token: 视频时长(秒) × 20 + 500

2. **文本生成**:
   - 输入Token: 根据内容类型 (300-400)
   - 输出Token: 输出比例数量 × 200

3. **TTS** (可选):
   - 输入Token: 文本长度 / 4
   - 输出Token: 0 (音频输出)

### 成本等级

- **免费**: $0
- **低成本**: < $0.01
- **中等成本**: $0.01 - $0.05
- **高成本**: > $0.05

## 使用建议

1. **模型选择**:
   - 对于测试和开发，推荐使用 Ollama 本地模型（免费）
   - 对于生产环境，根据质量和成本平衡选择合适的模型
   - DeepSeek 提供了较好的性价比

2. **成本优化**:
   - 控制视频时长，避免处理过长的视频
   - 减少输出比例数量
   - 对于简单任务，使用成本较低的模型

3. **错误处理**:
   - 确保用户已配置至少一个支持视频分析的AI模型
   - 提供清晰的错误提示和配置引导
   - 在成本过高时给予警告提示

## 测试建议

1. **组件测试**:
   - 测试无AI模型配置的情况
   - 测试模型加载失败的情况
   - 测试成本计算API失败的情况

2. **集成测试**:
   - 测试完整的任务创建流程
   - 测试不同模型的成本计算
   - 测试不同视频时长和配置的成本变化

3. **用户体验测试**:
   - 确保加载状态清晰
   - 确保错误提示友好
   - 确保成本信息易于理解

## 未来改进

1. **功能增强**:
   - 支持批量任务的成本估算
   - 添加历史成本统计
   - 支持成本预算设置和警告

2. **性能优化**:
   - 缓存模型列表
   - 防抖成本计算请求
   - 优化Token估算算法

3. **用户体验**:
   - 添加模型对比功能
   - 提供成本优化建议
   - 支持自定义定价配置
