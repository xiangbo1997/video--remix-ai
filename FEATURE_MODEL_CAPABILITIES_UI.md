# AI模型能力选择UI功能

## 问题描述

用户在AI模型管理页面添加或编辑模型时，没有地方可以勾选模型的能力（如视频分析、文本生成等），导致：
1. 所有新添加的模型默认没有启用视频分析能力
2. 在创建任务页面无法选择这些模型
3. 用户不知道如何配置模型能力

## 解决方案

在AI模型管理页面的添加/编辑模型表单中，添加了"模型能力"选择区域。

## 新增功能

### 1. 模型能力选择UI

在表单中添加了4个复选框，用于选择模型支持的能力：

- **📝 文本生成** (`textGeneration`)
- **🎥 视频分析** (`videoAnalysis`) - 标注为"创建任务必需"
- **🎨 图像生成** (`imageGeneration`)
- **🔊 语音合成** (`tts`)

### 2. 默认值设置

新建模型时的默认能力配置：
```typescript
capabilities: {
  textGeneration: true,   // 默认启用
  imageGeneration: false,
  videoAnalysis: true,    // 默认启用（重要！）
  tts: false,
}
```

### 3. 编辑模型时加载现有能力

编辑模型时，会自动加载并显示该模型当前的能力配置。

## 使用方法

### 添加新模型

1. 访问 http://localhost:5173/ai-models
2. 点击"添加模型"按钮
3. 填写基本信息（名称、提供商、模型ID等）
4. **在"模型能力"区域勾选模型支持的能力**
5. ⚠️ **重要：如果要在创建任务时使用，必须勾选"🎥 视频分析"**
6. 点击"测试连接"验证配置
7. 点击"保存"

### 编辑现有模型

1. 在模型卡片上点击"编辑"按钮
2. 修改"模型能力"区域的复选框
3. ⚠️ **确保勾选了"🎥 视频分析"**
4. 点击"保存"

## 修改的文件

### frontend/src/pages/AIModels.tsx

**1. 添加capabilities到formData**
```typescript
const [formData, setFormData] = useState({
  name: '',
  provider: '',
  modelId: '',
  apiKey: '',
  baseUrl: '',
  description: '',
  isDefault: false,
  capabilities: {
    textGeneration: true,
    imageGeneration: false,
    videoAnalysis: true,  // 默认启用
    tts: false,
  },
})
```

**2. 编辑时加载capabilities**
```typescript
const handleEdit = (model: AIModel) => {
  setEditingModel(model)
  setFormData({
    // ... 其他字段
    capabilities: model.capabilities || {
      textGeneration: true,
      imageGeneration: false,
      videoAnalysis: true,
      tts: false,
    },
  })
  setShowModal(true)
}
```

**3. 添加UI组件**
```tsx
{/* Capabilities */}
<div>
  <label className="block text-sm font-medium text-gray-300 mb-3">
    模型能力 *
  </label>
  <div className="space-y-2">
    <div className="flex items-center gap-2">
      <input
        type="checkbox"
        id="videoAnalysis"
        checked={formData.capabilities.videoAnalysis}
        onChange={(e) => setFormData({ 
          ...formData, 
          capabilities: { ...formData.capabilities, videoAnalysis: e.target.checked }
        })}
        className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-green-500 focus:ring-green-500"
      />
      <label htmlFor="videoAnalysis" className="text-sm text-gray-300">
        🎥 视频分析 <span className="text-yellow-400">(创建任务必需)</span>
      </label>
    </div>
    {/* 其他能力复选框... */}
  </div>
</div>
```

## 视觉效果

表单中新增的"模型能力"区域：

```
模型能力 *
□ 📝 文本生成
☑ 🎥 视频分析 (创建任务必需)
□ 🎨 图像生成
□ 🔊 语音合成 (TTS)
```

## 数据流

```
用户勾选能力
↓
formData.capabilities 更新
↓
提交表单
↓
POST/PUT /api/v1/ai-models
↓
后端保存 capabilities 到数据库
↓
创建任务时，AIModelSelector 过滤支持 videoAnalysis 的模型
↓
只显示勾选了"视频分析"的模型
```

## 立即使用

1. **刷新浏览器页面** (Cmd+Shift+R 或 Ctrl+Shift+R)
2. 访问 AI模型管理页面
3. 编辑你现有的模型
4. **勾选"🎥 视频分析"能力**
5. 保存
6. 返回创建任务页面
7. 现在应该能看到你的模型了！

## 注意事项

1. **视频分析能力是必需的**：如果不勾选此项，模型将不会出现在创建任务页面的模型选择器中
2. **默认值**：新建模型时，"文本生成"和"视频分析"默认是勾选的
3. **编辑现有模型**：如果你之前添加的模型没有能力配置，编辑时会使用默认值
4. **能力标签**：在模型列表中，每个模型卡片会显示其支持的能力标签

## 常见问题

### Q: 我勾选了视频分析，为什么还是看不到模型？

A: 请检查：
1. 模型状态是否为"已激活"
2. 是否保存了修改
3. 是否刷新了浏览器页面
4. 浏览器控制台是否有错误

### Q: 能力选择对模型功能有实际影响吗？

A: 目前主要用于：
1. **前端过滤**：在不同场景下只显示支持相应能力的模型
2. **用户提示**：帮助用户了解每个模型的功能
3. **未来扩展**：为后续功能（如图像生成、TTS）做准备

### Q: 可以同时勾选多个能力吗？

A: 可以！根据你的模型实际支持的功能勾选即可。例如GPT-4o支持文本生成、视频分析和图像生成。

## 测试步骤

1. ✅ 添加新模型时能看到能力选择
2. ✅ 默认勾选了"文本生成"和"视频分析"
3. ✅ 可以自由勾选/取消勾选各项能力
4. ✅ 保存后能力配置正确保存到数据库
5. ✅ 编辑模型时正确加载现有能力配置
6. ✅ 创建任务页面只显示支持视频分析的模型
7. ✅ 模型列表中显示能力标签
