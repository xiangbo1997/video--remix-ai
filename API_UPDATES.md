# API 更新文档

## AI 模型管理 API

### 最新更新 (2025-12-02)

#### 1. 提供商列表接口改为公开访问

**接口**: `GET /api/v1/ai-models/providers`

**变更**: 
- ✅ 之前：需要认证
- ✅ 现在：公开访问，无需登录

**原因**: 提供商列表是公开信息，用户在登录前也可能需要查看支持的AI服务

**响应示例**:
```json
{
  "success": true,
  "data": [
    {
      "id": "openai",
      "name": "OpenAI",
      "models": ["gpt-4o", "gpt-4-turbo", "gpt-4", "gpt-3.5-turbo"],
      "capabilities": {
        "textGeneration": true,
        "imageGeneration": true,
        "videoAnalysis": true,
        "tts": true
      },
      "pricing": "付费",
      "website": "https://openai.com"
    }
  ]
}
```

---

#### 2. 新增测试连接接口

**接口**: `POST /api/v1/ai-models/test-connection`

**认证**: 需要登录

**功能**: 在保存模型前测试配置是否正确

**请求体**:
```json
{
  "provider": "openai",        // 必填
  "modelId": "gpt-4-turbo",    // 必填
  "apiKey": "sk-...",          // 可选
  "baseUrl": "https://..."     // 可选
}
```

**成功响应**:
```json
{
  "success": true,
  "message": "连接测试成功！模型可以正常使用",
  "data": {
    "available": true
  }
}
```

**失败响应**:
```json
{
  "success": false,
  "message": "连接失败，请检查API Key和配置",
  "data": {
    "available": false
  }
}
```

**使用场景**:
- 添加新模型前验证配置
- 检查API Key是否有效
- 测试自定义Base URL是否可访问

---

#### 3. 创建模型接口增强

**接口**: `POST /api/v1/ai-models`

**变更**: 
- ✅ 添加用户认证检查
- ✅ 改进错误提示

**新增错误响应**:
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "用户未认证"
  }
}
```

---

## 完整的 AI 模型管理 API 列表

### 公开接口（无需认证）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/v1/ai-models/providers` | 获取支持的AI提供商列表 |

### 需要认证的接口

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/v1/ai-models/test-connection` | 测试模型连接（不保存） |
| GET | `/api/v1/ai-models` | 获取用户的AI模型列表 |
| GET | `/api/v1/ai-models/:id` | 获取单个AI模型详情 |
| POST | `/api/v1/ai-models` | 创建新的AI模型 |
| PUT | `/api/v1/ai-models/:id` | 更新AI模型 |
| DELETE | `/api/v1/ai-models/:id` | 删除AI模型 |
| POST | `/api/v1/ai-models/:id/test` | 测试已保存模型的连接 |

---

## 前端集成说明

### 使用配置好的 API 实例

**正确方式** ✅:
```typescript
import api from '@/services/api'

// 自动携带 token
const response = await api.get('/ai-models')
const models = response.data
```

**错误方式** ❌:
```typescript
import axios from 'axios'

// 不会携带 token，导致 401 错误
const response = await axios.get('/api/v1/ai-models')
```

### API 实例的优势

1. **自动认证**: 请求拦截器自动添加 Authorization header
2. **Token 刷新**: 401 错误时自动刷新 token 并重试
3. **统一错误处理**: 响应拦截器统一处理错误
4. **简化响应**: 自动返回 `response.data`

---

## 测试用例更新

新增测试用例：
- ✅ 测试模型连接功能
- ✅ 提供商列表公开访问
- ✅ 用户认证检查

详见: `/tests/ai-models.spec.ts`

---

## 配置文件

### 测试配置

所有测试 URL 和凭证统一在 `/tests/helpers/config.ts` 管理：

```typescript
export const API = {
  AUTH: {
    LOGIN: `${BACKEND_URL}/api/v1/auth/login`,
    REGISTER: `${BACKEND_URL}/api/v1/auth/register`,
  },
  AI_MODELS: {
    BASE: `${BACKEND_URL}/api/v1/ai-models`,
    PROVIDERS: `${BACKEND_URL}/api/v1/ai-models/providers`,
    TEST_CONNECTION: `${BACKEND_URL}/api/v1/ai-models/test-connection`,
  },
}

export const TEST_USER = {
  email: 'admin@videoremix.ai',
  password: 'admin123',
}
```

---

## 迁移指南

如果你的代码中使用了原始的 `axios`，请按以下步骤迁移：

### 步骤1: 修改导入
```typescript
// 修改前
import axios from 'axios'

// 修改后
import api from '@/services/api'
```

### 步骤2: 修改 API 调用
```typescript
// 修改前
const response = await axios.get('/api/v1/ai-models')
const data = response.data.data

// 修改后
const response = await api.get('/ai-models')
const data = response.data
```

### 步骤3: 修改错误处理
```typescript
// 修改前
catch (error: any) {
  alert(error.response?.data?.error?.message)
}

// 修改后
catch (error: any) {
  alert(error.message) // api 实例已处理错误格式
}
```

---

## 更新日志

### 2025-12-02
- ✅ 提供商列表接口改为公开访问
- ✅ 新增测试连接接口 `/test-connection`
- ✅ 创建模型接口增强用户认证检查
- ✅ 前端统一使用 api 实例
- ✅ 更新测试用例
- ✅ 更新配置文件

---

## 相关文档

- [测试配置说明](/tests/README.md)
- [API 服务配置](/frontend/src/services/api.ts)
- [AI 模型管理页面](/frontend/src/pages/AIModels.tsx)
- [后端路由配置](/backend/src/routes/ai-model.routes.ts)
