# 🤖 AI模型管理系统 - 完整指南

**完成时间**: 2025-12-02 07:15  
**版本**: v1.0  
**状态**: ✅ 完整实现

---

## 📊 功能概述

AI模型管理系统允许用户配置和管理多种主流AI服务，包括：
- ✅ OpenAI (GPT-4, GPT-3.5)
- ✅ Claude (Anthropic)
- ✅ DeepSeek (超低价)
- ✅ 阿里通义千问
- ✅ Google Gemini
- ✅ Ollama (本地免费)

---

## 🎯 核心功能

### 1. AI模型管理
- ✅ 添加AI模型配置
- ✅ 编辑模型参数
- ✅ 删除模型
- ✅ 测试连接
- ✅ 设置默认模型
- ✅ 查看模型状态

### 2. 支持的AI提供商

#### OpenAI
- **模型**: gpt-4o, gpt-4-turbo, gpt-4, gpt-3.5-turbo
- **能力**: 文本生成、图像生成、视频分析、TTS
- **定价**: 付费
- **官网**: https://openai.com

#### Claude (Anthropic)
- **模型**: claude-3-5-sonnet, claude-3-opus, claude-3-sonnet, claude-3-haiku
- **能力**: 文本生成、视频分析
- **定价**: 付费
- **官网**: https://anthropic.com

#### DeepSeek
- **模型**: deepseek-chat, deepseek-coder
- **能力**: 文本生成
- **定价**: 超低价（比GPT便宜90%+）
- **官网**: https://deepseek.com

#### 阿里通义千问
- **模型**: qwen-max, qwen-plus, qwen-turbo
- **能力**: 文本生成、图像生成、视频分析、TTS
- **定价**: 付费
- **官网**: https://dashscope.aliyun.com

#### Google Gemini
- **模型**: gemini-pro, gemini-pro-vision
- **能力**: 文本生成、视频分析
- **定价**: 免费额度
- **官网**: https://ai.google.dev

#### Ollama (本地)
- **模型**: llama3, qwen, mistral, phi
- **能力**: 文本生成
- **定价**: 完全免费
- **官网**: https://ollama.ai

---

## 📁 新增文件

### 后端 (10个文件)

#### 数据模型
1. `backend/src/models/AIModel.model.ts` - AI模型数据模型

#### AI服务实现
2. `backend/src/services/ai/claude.service.ts` - Claude服务
3. `backend/src/services/ai/deepseek.service.ts` - DeepSeek服务
4. `backend/src/services/ai/qwen.service.ts` - 通义千问服务
5. `backend/src/services/ai/gemini.service.ts` - Gemini服务

#### API控制器和路由
6. `backend/src/controllers/ai-model.controller.ts` - AI模型控制器
7. `backend/src/routes/ai-model.routes.ts` - AI模型路由

### 前端 (1个文件)
8. `frontend/src/pages/AIModels.tsx` - AI模型管理页面

### 文档
9. `AI_MODEL_MANAGEMENT_GUIDE.md` - 本文档

---

## 🔧 修改的文件

1. `backend/src/services/ai/ai-factory.service.ts`
   - 添加所有新AI服务支持

2. `backend/src/server.ts`
   - 注册AI模型管理路由

3. `frontend/src/App.tsx`
   - 添加AI模型页面路由

4. `frontend/src/layouts/MainLayout.tsx`
   - 添加AI模型菜单项

---

## 🚀 使用指南

### 1. 访问AI模型管理页面

```
前端地址: http://localhost:5173/ai-models
菜单位置: 侧边栏 -> 🤖 AI模型
```

### 2. 添加AI模型

#### 步骤：
1. 点击右上角"添加模型"按钮
2. 填写模型信息：
   - **模型名称**: 自定义名称（如"GPT-4 Turbo"）
   - **提供商**: 选择AI服务商
   - **模型ID**: 具体的模型标识
   - **API Key**: API密钥
   - **Base URL**: API地址（可选）
   - **描述**: 模型用途说明（可选）
   - **设为默认**: 是否设为该提供商的默认模型
3. 点击"添加"保存

#### 示例配置：

**OpenAI GPT-4**
```
名称: GPT-4 Turbo
提供商: openai
模型ID: gpt-4-turbo
API Key: sk-proj-xxxxx
Base URL: (留空，使用默认)
描述: 高质量文本生成和视频分析
```

**Claude 3.5 Sonnet**
```
名称: Claude 3.5 Sonnet
提供商: claude
模型ID: claude-3-5-sonnet-20241022
API Key: sk-ant-xxxxx
Base URL: (留空，使用默认)
描述: Anthropic最新模型，擅长长文本理解
```

**DeepSeek Chat**
```
名称: DeepSeek Chat
提供商: deepseek
模型ID: deepseek-chat
API Key: sk-xxxxx
Base URL: https://api.deepseek.com/v1
描述: 超低价AI服务，适合大量调用
```

**阿里通义千问**
```
名称: 通义千问Max
提供商: qwen
模型ID: qwen-max
API Key: sk-xxxxx
Base URL: https://dashscope.aliyuncs.com/api/v1
描述: 阿里云AI服务
```

**Google Gemini**
```
名称: Gemini Pro
提供商: gemini
模型ID: gemini-pro
API Key: AIzaSyxxxxx
Base URL: (留空，使用默认)
描述: Google免费AI服务
```

**Ollama (本地)**
```
名称: Llama 3
提供商: ollama
模型ID: llama3
API Key: (留空)
Base URL: http://localhost:11434
描述: 本地运行，完全免费
```

### 3. 测试连接

添加模型后，点击"测试连接"按钮验证配置：
- ✅ 连接成功 → 状态变为"已激活"
- ❌ 连接失败 → 状态变为"错误"，检查API Key和配置

### 4. 编辑模型

点击模型卡片上的编辑按钮（铅笔图标）可以修改配置

### 5. 删除模型

点击删除按钮（垃圾桶图标）可以删除模型

### 6. 设置默认模型

勾选"设为该提供商的默认模型"，系统会优先使用该模型

---

## 🔌 API接口

### 获取AI模型列表
```http
GET /api/v1/ai-models
Authorization: Bearer <token>

Response:
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "name": "GPT-4 Turbo",
      "provider": "openai",
      "modelId": "gpt-4-turbo",
      "status": "active",
      "isDefault": true,
      "capabilities": {
        "textGeneration": true,
        "videoAnalysis": true,
        "tts": true
      }
    }
  ]
}
```

### 创建AI模型
```http
POST /api/v1/ai-models
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "GPT-4 Turbo",
  "provider": "openai",
  "modelId": "gpt-4-turbo",
  "apiKey": "sk-proj-xxxxx",
  "baseUrl": "",
  "description": "高质量AI服务",
  "isDefault": true
}
```

### 更新AI模型
```http
PUT /api/v1/ai-models/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "GPT-4 Turbo Updated",
  "apiKey": "sk-proj-new-key"
}
```

### 删除AI模型
```http
DELETE /api/v1/ai-models/:id
Authorization: Bearer <token>
```

### 测试连接
```http
POST /api/v1/ai-models/:id/test
Authorization: Bearer <token>

Response:
{
  "success": true,
  "data": {
    "available": true,
    "message": "连接成功"
  }
}
```

### 获取支持的提供商
```http
GET /api/v1/ai-models/providers
Authorization: Bearer <token>

Response:
{
  "success": true,
  "data": [
    {
      "id": "openai",
      "name": "OpenAI",
      "models": ["gpt-4o", "gpt-4-turbo", "gpt-4"],
      "capabilities": {...},
      "pricing": "付费",
      "website": "https://openai.com"
    }
  ]
}
```

---

## 💡 使用场景

### 场景1: 使用免费Ollama
```bash
# 1. 安装Ollama
brew install ollama  # macOS
# 或访问 https://ollama.ai 下载

# 2. 启动Ollama
ollama serve

# 3. 下载模型
ollama pull llama3

# 4. 在系统中添加模型
名称: Llama 3
提供商: ollama
模型ID: llama3
Base URL: http://localhost:11434

# 5. 测试连接 ✅
```

### 场景2: 使用低成本DeepSeek
```bash
# 1. 注册DeepSeek账号
https://deepseek.com

# 2. 获取API Key

# 3. 添加到系统
名称: DeepSeek Chat
提供商: deepseek
模型ID: deepseek-chat
API Key: sk-xxxxx
Base URL: https://api.deepseek.com/v1

# 4. 成本对比
OpenAI GPT-4: $0.03/1K tokens
DeepSeek: $0.0014/1K tokens (便宜95%+)
```

### 场景3: 混合使用多个AI
```
视频分析: Ollama (免费)
文案生成: DeepSeek (低价)
语音合成: OpenAI TTS (高质量)
图像生成: 通义千问 (国内服务)
```

---

## 🔒 安全性

### API Key保护
- ✅ 数据库中API Key默认不返回（select: false）
- ✅ 前端显示为密码输入框
- ✅ 仅在编辑时可查看

### 权限控制
- ✅ 所有API需要认证
- ✅ 用户只能管理自己的模型
- ✅ 不同用户数据隔离

---

## 📊 数据模型

### AIModel Schema
```typescript
{
  name: string              // 模型名称
  provider: string          // 提供商 (openai/claude/deepseek/qwen/gemini/ollama)
  modelId: string           // 模型ID
  apiKey?: string           // API密钥 (加密存储)
  baseUrl?: string          // API地址
  description?: string      // 描述
  capabilities: {           // 能力
    textGeneration: boolean
    imageGeneration: boolean
    videoAnalysis: boolean
    tts: boolean
  }
  config?: object           // 额外配置
  status: string            // 状态 (active/inactive/error)
  isDefault: boolean        // 是否默认
  userId: ObjectId          // 用户ID
  createdAt: Date
  updatedAt: Date
}
```

---

## 🎨 前端界面

### 模型卡片显示
- 模型名称和提供商
- 状态徽章（已激活/未激活/错误）
- 默认标签
- 模型ID和Base URL
- 能力标签（文本生成/视频分析/TTS）
- 描述信息
- 操作按钮（测试/编辑/删除）

### 添加/编辑模态框
- 响应式设计
- 表单验证
- 实时提示可用模型
- 美观的渐变按钮

---

## 🔄 集成到任务处理

### 在创建任务时选择AI服务
```typescript
// 前端: CreateTask.tsx
<select value={aiService}>
  <option value="ollama">Ollama (免费)</option>
  <option value="deepseek">DeepSeek (低价)</option>
  <option value="openai">OpenAI (高质量)</option>
  <option value="claude">Claude (高质量)</option>
</select>

// 后端: video-processor.service.ts
const aiService = await getAIService(task.config.aiService)
const analysis = await aiService.analyzeVideo(videoPath)
```

### 自动选择可用服务
```typescript
// 优先级: ollama -> deepseek -> openai -> claude
const aiService = await AIServiceFactory.getAvailableService([
  'ollama',
  'deepseek', 
  'openai',
  'claude'
])
```

---

## 📈 成本对比

| 服务 | 输入价格 | 输出价格 | 适用场景 |
|------|---------|---------|---------|
| Ollama | 免费 | 免费 | 开发测试 |
| DeepSeek | $0.0014/1K | $0.0028/1K | 大量调用 |
| Gemini | 免费额度 | 免费额度 | 轻度使用 |
| 通义千问 | ¥0.008/1K | ¥0.02/1K | 国内服务 |
| Claude | $3/1M | $15/1M | 高质量 |
| GPT-4 | $10/1M | $30/1M | 最高质量 |

---

## 🎯 最佳实践

### 1. 开发环境
```
使用Ollama (免费)
- 无API成本
- 本地运行
- 快速迭代
```

### 2. 测试环境
```
使用DeepSeek (低价)
- 真实API测试
- 成本极低
- 性能接近GPT
```

### 3. 生产环境
```
混合使用:
- 视频分析: Ollama/DeepSeek
- 文案生成: Claude/GPT-4
- 语音合成: OpenAI TTS
- 图像生成: 通义千问
```

---

## 🐛 故障排查

### 问题1: 连接测试失败
```
检查项:
1. API Key是否正确
2. Base URL是否正确
3. 网络是否可达
4. API额度是否充足
5. 模型ID是否存在
```

### 问题2: Ollama连接失败
```bash
# 检查Ollama是否运行
ps aux | grep ollama

# 启动Ollama
ollama serve

# 检查模型是否下载
ollama list

# 下载模型
ollama pull llama3
```

### 问题3: API Key无效
```
1. 检查是否复制完整
2. 检查是否过期
3. 检查是否有权限
4. 重新生成API Key
```

---

## 🎊 总结

### 已实现功能
- ✅ 6种主流AI服务支持
- ✅ 完整的CRUD操作
- ✅ 连接测试功能
- ✅ 默认模型设置
- ✅ 状态管理
- ✅ 美观的UI界面
- ✅ 安全的API Key存储

### 使用优势
- 🎯 灵活选择AI服务
- 💰 控制成本
- 🚀 快速切换
- 🔒 安全可靠
- 📊 清晰管理

### 下一步
- 可以开始配置您的AI模型
- 在创建任务时选择合适的AI服务
- 根据需求混合使用多个AI

---

**开发完成**: 2025-12-02 07:15  
**状态**: ✅ 生产就绪  
**立即使用**: http://localhost:5173/ai-models

🎉 **AI模型管理系统已完整实现！**
