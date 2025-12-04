# AI 模型管理系统 - 完整指南

## 📖 目录

1. [系统概述](#系统概述)
2. [快速开始](#快速开始)
3. [功能详解](#功能详解)
4. [支持的 AI 服务](#支持的-ai-服务)
5. [使用教程](#使用教程)
6. [API 参考](#api-参考)
7. [最佳实践](#最佳实践)
8. [故障排查](#故障排查)
9. [高级配置](#高级配置)

---

## 系统概述

### 什么是 AI 模型管理系统？

AI 模型管理系统是 Video Remix AI 平台的核心组件，用于统一管理和配置各种 AI 服务提供商的模型。通过这个系统，你可以：

- ✅ 集中管理多个 AI 服务提供商
- ✅ 配置和测试 AI 模型连接
- ✅ 为不同任务选择合适的模型
- ✅ 监控模型状态和可用性
- ✅ 管理 API 密钥和配置

### 核心功能

| 功能 | 说明 |
|------|------|
| **模型配置** | 添加、编辑、删除 AI 模型配置 |
| **连接测试** | 在保存前测试模型连接是否正常 |
| **状态监控** | 实时显示模型状态（激活/未激活/错误） |
| **多提供商支持** | 支持 OpenAI、Claude、DeepSeek 等多个提供商 |
| **默认模型** | 为每个提供商设置默认模型 |

---

## 快速开始

### 1. 访问系统

```bash
# 启动服务
./scripts/start-dev.sh

# 访问地址
http://localhost:5173
```

### 2. 登录账号

```
邮箱: admin@videoremix.ai
密码: admin123
```

### 3. 进入 AI 模型管理

点击侧边栏的 **"AI模型"** 菜单

### 4. 添加第一个模型

1. 点击 **"添加模型"** 按钮
2. 填写模型信息
3. 点击 **"测试连接"**
4. 测试成功后点击 **"添加"**

---

## 功能详解

### 1. 模型列表

#### 显示内容
- **模型名称** - 自定义的模型名称
- **提供商** - AI 服务提供商（OpenAI、Claude 等）
- **模型ID** - 具体的模型标识符
- **状态标签** - 激活/未激活/错误
- **功能标签** - 支持的能力（文本生成、视频分析等）
- **操作按钮** - 测试、编辑、删除

#### 状态说明

| 状态 | 颜色 | 说明 |
|------|------|------|
| **激活** | 🟢 绿色 | 模型可正常使用 |
| **未激活** | ⚪ 灰色 | 模型未测试或未激活 |
| **错误** | 🔴 红色 | 模型连接失败 |

---

### 2. 添加模型

#### 必填字段

**模型名称** *
```
示例: GPT-4 Turbo
说明: 给模型起一个易于识别的名称
```

**提供商** *
```
选项: OpenAI, Claude, DeepSeek, Google Gemini, Ollama
说明: 选择 AI 服务提供商
```

**模型ID** *
```
示例: gpt-4-turbo, claude-3-5-sonnet-20241022
说明: 提供商的具体模型标识符
提示: 选择提供商后会显示可用模型列表
```

#### 可选字段

**API Key**
```
示例: sk-proj-xxxxxxxxxxxxx
说明: 提供商的 API 密钥
安全: 以密码形式存储，不会在界面显示
```

**Base URL**
```
示例: https://api.openai.com/v1
说明: 自定义 API 端点（用于代理或私有部署）
默认: 使用提供商的官方端点
```

**描述**
```
示例: 用于视频分析和内容生成的主力模型
说明: 模型的用途和特点说明
```

**设为默认模型**
```
选项: 是/否
说明: 该提供商的默认模型（优先使用）
```

---

### 3. 测试连接功能 🆕

#### 功能说明
在保存模型前，先测试配置是否正确，类似数据库连接测试。

#### 使用步骤

1. **填写基本信息**
   - 提供商（必填）
   - 模型ID（必填）
   - API Key（可选，但建议填写）

2. **点击测试连接**
   - 按钮位置：表单底部，"添加"按钮上方
   - 按钮状态：
     - 未填写必填项：禁用（灰色）
     - 可以测试：蓝色边框
     - 测试中：显示"测试中..."

3. **查看测试结果**
   - ✅ **成功**: 绿色提示框，显示"连接测试成功！模型可以正常使用"
   - ❌ **失败**: 红色提示框，显示具体错误信息

#### 测试结果示例

**成功**
```
┌────────────────────────────────────┐
│ ✅ 连接测试成功！                  │
│    模型可以正常使用                │
└────────────────────────────────────┘
```

**失败**
```
┌────────────────────────────────────┐
│ ⚠️ 连接失败，请检查API Key和配置   │
└────────────────────────────────────┘
```

#### 常见测试失败原因

1. **API Key 无效**
   - 检查 API Key 是否正确
   - 确认 API Key 是否过期

2. **网络问题**
   - 检查网络连接
   - 确认是否需要代理

3. **模型ID 错误**
   - 确认模型ID拼写正确
   - 查看提供商文档确认模型是否存在

4. **配额不足**
   - 检查 API 账户余额
   - 确认是否超出速率限制

---

### 4. 编辑模型

1. 点击模型卡片上的 **编辑** 按钮（铅笔图标）
2. 修改需要更改的字段
3. 可以重新测试连接
4. 点击 **保存** 保存更改

---

### 5. 删除模型

1. 点击模型卡片上的 **删除** 按钮（垃圾桶图标）
2. 确认删除操作
3. 模型将从系统中移除

⚠️ **注意**: 删除操作不可恢复，请谨慎操作

---

### 6. 测试已保存的模型

1. 点击模型卡片上的 **测试连接** 按钮
2. 系统将测试模型的可用性
3. 根据测试结果更新模型状态

---

## 支持的 AI 服务

### OpenAI

**提供商ID**: `openai`

**支持的模型**:
- `gpt-4o` - 最新的多模态模型
- `gpt-4-turbo` - GPT-4 Turbo
- `gpt-4` - GPT-4
- `gpt-3.5-turbo` - GPT-3.5 Turbo

**功能支持**:
- ✅ 文本生成
- ✅ 图像生成
- ✅ 视频分析
- ✅ 语音合成

**定价**: 付费

**官网**: https://openai.com

**配置示例**:
```
模型名称: GPT-4 Turbo
提供商: OpenAI
模型ID: gpt-4-turbo
API Key: sk-proj-xxxxxxxxxxxxx
Base URL: (留空使用默认)
```

---

### Claude (Anthropic)

**提供商ID**: `claude`

**支持的模型**:
- `claude-3-5-sonnet-20241022` - Claude 3.5 Sonnet (最新)
- `claude-3-opus` - Claude 3 Opus
- `claude-3-sonnet` - Claude 3 Sonnet
- `claude-3-haiku` - Claude 3 Haiku

**功能支持**:
- ✅ 文本生成
- ❌ 图像生成
- ✅ 视频分析
- ❌ 语音合成

**定价**: 付费

**官网**: https://anthropic.com

**配置示例**:
```
模型名称: Claude 3.5 Sonnet
提供商: Claude (Anthropic)
模型ID: claude-3-5-sonnet-20241022
API Key: sk-ant-xxxxxxxxxxxxx
Base URL: (留空使用默认)
```

---

### DeepSeek

**提供商ID**: `deepseek`

**支持的模型**:
- `deepseek-chat` - DeepSeek Chat
- `deepseek-coder` - DeepSeek Coder

**功能支持**:
- ✅ 文本生成
- ❌ 图像生成
- ❌ 视频分析
- ❌ 语音合成

**定价**: 超低价

**官网**: https://deepseek.com

**配置示例**:
```
模型名称: DeepSeek Chat
提供商: DeepSeek
模型ID: deepseek-chat
API Key: sk-xxxxxxxxxxxxx
Base URL: (留空使用默认)
```

---

### Google Gemini

**提供商ID**: `gemini`

**支持的模型**:
- `gemini-pro` - Gemini Pro
- `gemini-pro-vision` - Gemini Pro Vision

**功能支持**:
- ✅ 文本生成
- ❌ 图像生成
- ✅ 视频分析
- ❌ 语音合成

**定价**: 免费额度

**官网**: https://ai.google.dev

**配置示例**:
```
模型名称: Gemini Pro
提供商: Google Gemini
模型ID: gemini-pro
API Key: AIzaxxxxxxxxxxxxx
Base URL: (留空使用默认)
```

---

### Ollama (本地部署)

**提供商ID**: `ollama`

**支持的模型**:
- `llama3` - Llama 3
- `qwen` - 通义千问
- `mistral` - Mistral
- `phi` - Phi

**功能支持**:
- ✅ 文本生成
- ❌ 图像生成
- ❌ 视频分析
- ❌ 语音合成

**定价**: 免费

**官网**: https://ollama.ai

**配置示例**:
```
模型名称: Llama 3 本地
提供商: Ollama (本地)
模型ID: llama3
API Key: (留空)
Base URL: http://localhost:11434
```

⚠️ **注意**: 需要先在本地安装并启动 Ollama

---

## 使用教程

### 教程1: 添加 OpenAI GPT-4 模型

#### 步骤1: 获取 API Key
1. 访问 https://platform.openai.com
2. 登录账号
3. 进入 API Keys 页面
4. 创建新的 API Key
5. 复制 API Key（格式：`sk-proj-...`）

#### 步骤2: 添加模型
1. 进入 AI 模型管理页面
2. 点击 **"添加模型"**
3. 填写信息：
   ```
   模型名称: GPT-4 Turbo
   提供商: OpenAI
   模型ID: gpt-4-turbo
   API Key: [粘贴你的 API Key]
   描述: 主力文本生成模型
   ```

#### 步骤3: 测试连接
1. 点击 **"测试连接"** 按钮
2. 等待测试结果
3. 如果成功，显示绿色提示

#### 步骤4: 保存模型
1. 点击 **"添加"** 按钮
2. 模型添加成功
3. 在列表中查看新添加的模型

---

### 教程2: 配置本地 Ollama 模型

#### 步骤1: 安装 Ollama
```bash
# macOS
brew install ollama

# 或访问 https://ollama.ai 下载
```

#### 步骤2: 启动 Ollama
```bash
ollama serve
```

#### 步骤3: 下载模型
```bash
ollama pull llama3
```

#### 步骤4: 添加到系统
1. 进入 AI 模型管理页面
2. 点击 **"添加模型"**
3. 填写信息：
   ```
   模型名称: Llama 3 本地
   提供商: Ollama (本地)
   模型ID: llama3
   API Key: (留空)
   Base URL: http://localhost:11434
   描述: 本地部署的 Llama 3 模型
   ```

#### 步骤5: 测试连接
1. 确保 Ollama 正在运行
2. 点击 **"测试连接"**
3. 测试成功后保存

---

### 教程3: 使用代理配置 OpenAI

如果你在国内访问 OpenAI，可能需要使用代理。

#### 方法1: 使用代理服务
```
模型名称: GPT-4 (代理)
提供商: OpenAI
模型ID: gpt-4-turbo
API Key: sk-proj-xxxxxxxxxxxxx
Base URL: https://your-proxy.com/v1
```

#### 方法2: 使用 OpenAI 兼容接口
某些服务提供 OpenAI 兼容的 API：
```
模型名称: GPT-4 (第三方)
提供商: OpenAI
模型ID: gpt-4-turbo
API Key: [第三方提供的 Key]
Base URL: https://api.third-party.com/v1
```

---

## API 参考

### 获取提供商列表

**接口**: `GET /api/v1/ai-models/providers`

**认证**: 不需要

**响应**:
```json
{
  "success": true,
  "data": [
    {
      "id": "openai",
      "name": "OpenAI",
      "models": ["gpt-4o", "gpt-4-turbo"],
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

### 测试连接

**接口**: `POST /api/v1/ai-models/test-connection`

**认证**: 需要

**请求**:
```json
{
  "provider": "openai",
  "modelId": "gpt-4-turbo",
  "apiKey": "sk-proj-xxxxxxxxxxxxx",
  "baseUrl": "https://api.openai.com/v1"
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

---

### 创建模型

**接口**: `POST /api/v1/ai-models`

**认证**: 需要

**请求**:
```json
{
  "name": "GPT-4 Turbo",
  "provider": "openai",
  "modelId": "gpt-4-turbo",
  "apiKey": "sk-proj-xxxxxxxxxxxxx",
  "baseUrl": "https://api.openai.com/v1",
  "description": "主力文本生成模型",
  "isDefault": true
}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "_id": "...",
    "name": "GPT-4 Turbo",
    "provider": "openai",
    "modelId": "gpt-4-turbo",
    "status": "inactive",
    "isDefault": true,
    "createdAt": "2025-12-02T08:00:00.000Z"
  }
}
```

---

### 获取模型列表

**接口**: `GET /api/v1/ai-models`

**认证**: 需要

**响应**:
```json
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
        "imageGeneration": true,
        "videoAnalysis": true,
        "tts": true
      },
      "createdAt": "2025-12-02T08:00:00.000Z"
    }
  ]
}
```

---

## 最佳实践

### 1. 模型命名规范

**推荐格式**: `提供商 - 模型 - 用途`

示例:
```
✅ OpenAI GPT-4 - 视频分析
✅ Claude 3.5 - 内容生成
✅ DeepSeek - 代码辅助
✅ Ollama Llama3 - 本地测试
```

避免:
```
❌ 模型1
❌ test
❌ gpt4
```

---

### 2. API Key 管理

**安全建议**:
- ✅ 定期轮换 API Key
- ✅ 为不同环境使用不同的 Key
- ✅ 设置 API Key 的使用限额
- ✅ 监控 API Key 的使用情况
- ❌ 不要在代码中硬编码 API Key
- ❌ 不要共享 API Key

---

### 3. 模型选择策略

**按任务类型选择**:

| 任务类型 | 推荐模型 | 原因 |
|---------|---------|------|
| 视频分析 | GPT-4o, Claude 3.5 | 多模态能力强 |
| 文本生成 | GPT-4 Turbo | 质量高 |
| 代码生成 | DeepSeek Coder | 专门优化 |
| 快速响应 | GPT-3.5 Turbo | 速度快，成本低 |
| 本地测试 | Ollama Llama3 | 免费，隐私 |

---

### 4. 成本优化

**策略**:
1. **分层使用**
   - 简单任务用便宜的模型
   - 复杂任务用高级模型

2. **缓存结果**
   - 相同请求使用缓存
   - 减少重复调用

3. **批量处理**
   - 合并多个请求
   - 提高效率

4. **监控使用**
   - 定期检查 API 使用量
   - 设置预算告警

---

### 5. 测试建议

**添加新模型时**:
1. ✅ 先测试连接
2. ✅ 验证返回结果
3. ✅ 检查响应时间
4. ✅ 确认成本可接受

**定期维护**:
1. ✅ 每周测试所有模型
2. ✅ 更新过期的配置
3. ✅ 清理未使用的模型
4. ✅ 检查 API 余额

---

## 故障排查

### 问题1: 提供商列表为空

**症状**: 添加模型时，提供商下拉框为空

**原因**:
- 后端服务未启动
- API 请求失败
- 网络问题

**解决方案**:
1. 检查后端服务状态
   ```bash
   lsof -i:3000
   ```

2. 查看浏览器控制台错误

3. 刷新页面重试

4. 系统已内置默认提供商列表作为降级方案

---

### 问题2: 测试连接失败

**症状**: 点击"测试连接"后显示失败

**可能原因及解决方案**:

#### 原因1: API Key 无效
```
错误: Invalid API Key
解决: 检查 API Key 是否正确，是否过期
```

#### 原因2: 网络问题
```
错误: Network Error
解决: 检查网络连接，确认是否需要代理
```

#### 原因3: 模型ID 错误
```
错误: Model not found
解决: 确认模型ID拼写正确，查看提供商文档
```

#### 原因4: Base URL 错误
```
错误: Connection refused
解决: 检查 Base URL 是否正确，端口是否开放
```

---

### 问题3: 添加模型报错

**症状**: 点击"添加"后提示错误

**常见错误**:

#### 错误1: 用户未认证
```
错误: 用户未认证
解决: 重新登录系统
```

#### 错误2: 必填字段缺失
```
错误: 名称、提供商和模型ID为必填项
解决: 确保所有必填字段都已填写
```

#### 错误3: 模型已存在
```
错误: 该模型已存在
解决: 使用不同的名称或编辑现有模型
```

---

### 问题4: 模型状态显示错误

**症状**: 模型状态一直显示"错误"

**解决方案**:
1. 点击"测试连接"重新测试
2. 检查 API Key 是否有效
3. 确认提供商服务是否正常
4. 查看后端日志获取详细错误

---

### 问题5: 登录后仍提示未授权

**症状**: 已登录但访问 AI 模型管理提示未授权

**原因**: 前端使用了原始 axios 而不是 api 实例

**解决**: 已修复，确保使用最新代码

---

## 高级配置

### 1. 自定义 Base URL

**使用场景**:
- 使用代理服务
- 私有部署的 AI 服务
- 第三方兼容接口

**配置示例**:
```
# OpenAI 代理
Base URL: https://your-proxy.com/v1

# 私有部署
Base URL: https://ai.your-company.com/v1

# Ollama 本地
Base URL: http://localhost:11434
```

---

### 2. 环境变量配置

**前端环境变量** (`.env`):
```bash
VITE_API_URL=/api/v1
VITE_FRONTEND_PORT=5173
```

**后端环境变量** (`.env`):
```bash
PORT=3000
MONGODB_URI=mongodb://localhost:27017/videoremix
REDIS_URL=redis://localhost:6379
```

---

### 3. 批量导入模型

**准备 JSON 文件**:
```json
[
  {
    "name": "GPT-4 Turbo",
    "provider": "openai",
    "modelId": "gpt-4-turbo",
    "apiKey": "sk-proj-xxxxxxxxxxxxx"
  },
  {
    "name": "Claude 3.5",
    "provider": "claude",
    "modelId": "claude-3-5-sonnet-20241022",
    "apiKey": "sk-ant-xxxxxxxxxxxxx"
  }
]
```

**使用 API 导入**:
```bash
curl -X POST http://localhost:3000/api/v1/ai-models/batch \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d @models.json
```

---

### 4. 模型配置备份

**导出配置**:
```bash
curl -X GET http://localhost:3000/api/v1/ai-models \
  -H "Authorization: Bearer YOUR_TOKEN" \
  > models-backup.json
```

**恢复配置**:
```bash
curl -X POST http://localhost:3000/api/v1/ai-models/restore \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d @models-backup.json
```

---

## 附录

### A. 提供商对比表

| 提供商 | 文本生成 | 图像生成 | 视频分析 | 语音合成 | 定价 | 推荐度 |
|--------|---------|---------|---------|---------|------|--------|
| OpenAI | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | 付费 | ⭐⭐⭐⭐⭐ |
| Claude | ⭐⭐⭐⭐⭐ | ❌ | ⭐⭐⭐⭐ | ❌ | 付费 | ⭐⭐⭐⭐ |
| DeepSeek | ⭐⭐⭐⭐ | ❌ | ❌ | ❌ | 超低价 | ⭐⭐⭐ |
| Gemini | ⭐⭐⭐⭐ | ❌ | ⭐⭐⭐ | ❌ | 免费额度 | ⭐⭐⭐ |
| Ollama | ⭐⭐⭐ | ❌ | ❌ | ❌ | 免费 | ⭐⭐⭐ |

---

### B. 常用模型 ID 参考

**OpenAI**:
- `gpt-4o` - 最新多模态
- `gpt-4-turbo` - GPT-4 Turbo
- `gpt-4` - GPT-4
- `gpt-3.5-turbo` - GPT-3.5 Turbo

**Claude**:
- `claude-3-5-sonnet-20241022` - Claude 3.5 Sonnet
- `claude-3-opus-20240229` - Claude 3 Opus
- `claude-3-sonnet-20240229` - Claude 3 Sonnet
- `claude-3-haiku-20240307` - Claude 3 Haiku

**DeepSeek**:
- `deepseek-chat` - DeepSeek Chat
- `deepseek-coder` - DeepSeek Coder

**Gemini**:
- `gemini-pro` - Gemini Pro
- `gemini-pro-vision` - Gemini Pro Vision

**Ollama**:
- `llama3` - Llama 3
- `qwen` - 通义千问
- `mistral` - Mistral
- `phi` - Phi

---

### C. 相关链接

**官方文档**:
- OpenAI: https://platform.openai.com/docs
- Claude: https://docs.anthropic.com
- DeepSeek: https://platform.deepseek.com/docs
- Gemini: https://ai.google.dev/docs
- Ollama: https://ollama.ai/docs

**项目文档**:
- [快速参考](./QUICK_REFERENCE.md)
- [API 更新](./API_UPDATES.md)
- [功能更新](./FEATURE_UPDATES.md)
- [测试配置](./tests/README.md)

---

## 总结

AI 模型管理系统为 Video Remix AI 平台提供了强大而灵活的 AI 服务管理能力。通过本指南，你应该能够：

- ✅ 理解系统的核心功能
- ✅ 添加和配置各种 AI 模型
- ✅ 使用测试连接功能验证配置
- ✅ 选择合适的模型完成任务
- ✅ 解决常见问题
- ✅ 进行高级配置

如有任何问题，请参考相关文档或查看日志文件。

---

**文档版本**: 1.0.0  
**最后更新**: 2025-12-02  
**维护者**: Video Remix AI Team
