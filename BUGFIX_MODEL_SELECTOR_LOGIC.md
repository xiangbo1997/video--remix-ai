# AIModelSelector 逻辑优化

## 问题描述

原有的AIModelSelector组件逻辑不够清晰，无法区分以下两种情况：
1. **完全没有配置AI模型** - 模型库为空
2. **有模型但不支持所需能力** - 模型库有模型，但没有支持视频分析的模型

## 优化内容

### 1. 添加状态跟踪

新增 `allModelsCount` 状态来跟踪所有模型的总数：

```typescript
const [models, setModels] = useState<AIModel[]>([])           // 符合条件的模型
const [allModelsCount, setAllModelsCount] = useState(0)       // 所有模型的数量
const [loading, setLoading] = useState(true)
const [error, setError] = useState<string | null>(null)
```

### 2. 保存所有模型数量

在获取模型列表时，保存所有模型的数量：

```typescript
const allModels = response.data || []
setAllModelsCount(allModels.length)  // 保存总数

// 过滤符合能力要求的模型
let availableModels = allModels
if (requiredCapability) {
  availableModels = allModels.filter(
    (model: AIModel) => model.capabilities[requiredCapability]
  )
}

setModels(availableModels)  // 保存符合条件的模型
```

### 3. 智能提示逻辑

根据不同情况显示不同的提示信息：

```typescript
if (models.length === 0) {
  // 判断是完全没有模型，还是有模型但不支持所需能力
  const hasModelsButNoCapability = allModelsCount > 0 && requiredCapability
  
  return (
    <div className="...">
      <div className="text-accent-warning font-semibold mb-1">
        {hasModelsButNoCapability ? '没有符合条件的模型' : '未配置AI模型'}
      </div>
      <div className="text-text-secondary text-sm mb-2">
        {hasModelsButNoCapability
          ? `您已配置 ${allModelsCount} 个模型，但没有支持${getCapabilityName(requiredCapability)}的模型。请在AI模型管理中添加或修改模型配置。`
          : '请先在AI模型管理中添加AI模型'}
      </div>
      <a href="/ai-models">前往配置</a>
    </div>
  )
}
```

## 用户体验改进

### 场景1: 完全没有配置模型

**显示**:
```
💡 未配置AI模型
请先在AI模型管理中添加AI模型
[前往配置]
```

### 场景2: 有模型但不支持视频分析

**显示**:
```
💡 没有符合条件的模型
您已配置 3 个模型，但没有支持视频分析的模型。请在AI模型管理中添加或修改模型配置。
[前往配置]
```

### 场景3: 有符合条件的模型

**显示**:
```
[下拉选择框]
🤖 Ollama Llama3 (Ollama) - 默认
🧠 GPT-4o (OpenAI)
💬 Claude 3.5 Sonnet (Claude)
```

## 数据流

```
用户打开创建任务页面
↓
AIModelSelector 加载
↓
调用 GET /api/v1/ai-models?status=active
↓
获取所有活跃模型 (allModels)
↓
保存总数 (allModelsCount)
↓
根据 requiredCapability 过滤
↓
保存符合条件的模型 (models)
↓
判断显示内容:
  - models.length > 0 → 显示选择器
  - models.length === 0 && allModelsCount > 0 → "没有符合条件的模型"
  - models.length === 0 && allModelsCount === 0 → "未配置AI模型"
```

## 测试场景

### 测试1: 没有任何模型
1. 确保AI模型管理中没有任何模型
2. 打开创建任务页面
3. **预期**: 显示"未配置AI模型"提示

### 测试2: 有模型但不支持视频分析
1. 在AI模型管理中添加一个模型，但不勾选"视频分析"能力
2. 打开创建任务页面
3. **预期**: 显示"您已配置 1 个模型，但没有支持视频分析的模型"

### 测试3: 有支持视频分析的模型
1. 在AI模型管理中添加一个支持视频分析的模型
2. 打开创建任务页面
3. **预期**: 显示模型选择下拉框，并自动选择默认模型

### 测试4: 多个模型，部分支持视频分析
1. 配置3个模型：
   - 模型A: 只支持文本生成
   - 模型B: 支持视频分析 (默认)
   - 模型C: 支持视频分析
2. 打开创建任务页面
3. **预期**: 
   - 下拉框只显示模型B和模型C
   - 自动选择模型B（默认模型）

## 相关文件

- `frontend/src/components/AIModelSelector.tsx` - AI模型选择器组件
- `frontend/src/pages/CreateTask.tsx` - 创建任务页面

## 后续优化建议

1. **添加能力标签**: 在AI模型管理页面显示每个模型支持的能力
2. **快速配置**: 在提示中添加"快速配置"按钮，直接跳转到添加模型页面
3. **能力说明**: 添加工具提示，解释什么是"视频分析"能力
4. **批量操作**: 支持批量启用/禁用模型能力
