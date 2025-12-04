# API响应数据访问问题修复

## 问题描述

用户已经配置了AI模型，但在创建任务页面的AIModelSelector组件中仍然显示"未配置AI模型"的提示。

## 根本原因

在 `frontend/src/services/api.ts` 中，响应拦截器已经处理了API响应：

```typescript
// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response.data  // ← 这里已经返回了 response.data
  },
  // ...
)
```

但在组件中，代码仍然尝试访问 `response.data.data`：

```typescript
// ❌ 错误的访问方式
let availableModels = response.data.data || []

// ✅ 正确的访问方式
let availableModels = response.data || []
```

## 修复内容

### 1. AIModelSelector.tsx

**修复前**:
```typescript
const response = await api.get('/ai-models', {
  params: { status: 'active' },
})

let availableModels = response.data.data || []  // ❌ 错误
```

**修复后**:
```typescript
const response = await api.get('/ai-models', {
  params: { status: 'active' },
})

let availableModels = response.data || []  // ✅ 正确
```

**错误处理修复前**:
```typescript
setError(err.response?.data?.error?.message || '加载AI模型失败')  // ❌ 错误
```

**错误处理修复后**:
```typescript
setError(err.message || '加载AI模型失败')  // ✅ 正确
```

### 2. CostEstimator.tsx

**修复前**:
```typescript
const response = await api.post('/tasks/estimate-cost', {
  modelId,
  videoDuration,
  outputRatios,
  contentType,
  enableTTS,
})

setEstimate(response.data.data)  // ❌ 错误
```

**修复后**:
```typescript
const response = await api.post('/tasks/estimate-cost', {
  modelId,
  videoDuration,
  outputRatios,
  contentType,
  enableTTS,
})

setEstimate(response.data)  // ✅ 正确
```

**错误处理修复前**:
```typescript
setError(err.response?.data?.error?.message || '成本估算失败')  // ❌ 错误
```

**错误处理修复后**:
```typescript
setError(err.message || '成本估算失败')  // ✅ 正确
```

## 为什么会出现这个问题？

1. **响应拦截器的作用**: API拦截器统一处理了响应格式，将 `response.data` 直接返回
2. **后端响应格式**: 后端返回的格式是 `{ success: true, data: [...] }`
3. **拦截器处理后**: 组件收到的就是 `{ success: true, data: [...] }`
4. **正确访问**: 应该直接访问 `response.data` 而不是 `response.data.data`

## 数据流示意图

```
后端响应
↓
{
  success: true,
  data: [模型列表]
}
↓
API拦截器 (response.data)
↓
{
  success: true,
  data: [模型列表]
}
↓
组件中访问
↓
response.data  ✅ 正确 → [模型列表]
response.data.data  ❌ 错误 → undefined
```

## 测试验证

修复后，请验证以下功能：

1. ✅ AIModelSelector 正确加载并显示已配置的AI模型
2. ✅ 选择模型后，CostEstimator 正确显示成本估算
3. ✅ 错误提示正确显示（如果有错误）
4. ✅ 任务创建流程正常工作

## 预防措施

为了避免类似问题，建议：

1. **统一API响应处理**: 确保所有组件都了解API拦截器的行为
2. **TypeScript类型定义**: 为API响应定义明确的类型
3. **代码审查**: 在添加新的API调用时，检查响应数据的访问方式
4. **单元测试**: 为API调用添加单元测试

## 相关文件

- `frontend/src/services/api.ts` - API配置和拦截器
- `frontend/src/components/AIModelSelector.tsx` - AI模型选择器组件
- `frontend/src/components/CostEstimator.tsx` - 成本估算组件
