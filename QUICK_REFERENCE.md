# 快速参考指南

## 📚 文档索引

### 核心文档
- **[API_UPDATES.md](./API_UPDATES.md)** - API 接口变更和使用说明
- **[FEATURE_UPDATES.md](./FEATURE_UPDATES.md)** - 功能更新日志和详细说明
- **[tests/README.md](./tests/README.md)** - 测试配置和避免硬编码指南
- **[FILES_GUIDE.md](./FILES_GUIDE.md)** - 项目文件分类和说明

### 测试文档
- **[TESTING_SOLUTION.md](./TESTING_SOLUTION.md)** - Playwright 测试方案
- **[tests/ai-models.spec.ts](./tests/ai-models.spec.ts)** - AI 模型管理测试用例

---

## 🚀 快速开始

### 启动服务
```bash
# 一键启动所有服务（MongoDB, Redis, 后端, 前端）
./scripts/start-dev.sh

# 停止所有服务
./scripts/stop-dev.sh
```

### 访问地址
- **前端**: http://localhost:5173
- **后端**: http://localhost:3000
- **MongoDB**: mongodb://localhost:27017
- **Redis**: redis://localhost:6379

### 默认账号
```
邮箱: admin@videoremix.ai
密码: admin123
```

---

## 🧪 运行测试

### Playwright 测试

```bash
# UI 模式（推荐，实时查看测试）
npx playwright test --ui

# 命令行模式
npx playwright test

# 运行特定测试
npx playwright test ai-models

# 带实时反馈
./test-with-feedback.sh
```

### 环境变量
```bash
# 自定义端口
FRONTEND_PORT=5173 BACKEND_PORT=3000 npx playwright test
```

---

## 🔧 AI 模型管理

### 添加新模型流程

1. **登录** → 进入 AI 模型管理
2. **点击"添加模型"**
3. **填写信息**:
   - 模型名称: `GPT-4 Turbo`
   - 提供商: `OpenAI`
   - 模型ID: `gpt-4-turbo`
   - API Key: `sk-...`（可选）
4. **测试连接** → 点击"测试连接"按钮
5. **查看结果** → 成功后点击"添加"

### 支持的提供商

| 提供商 | ID | 示例模型 | 定价 |
|--------|-----|----------|------|
| OpenAI | `openai` | gpt-4o, gpt-4-turbo | 付费 |
| Claude | `claude` | claude-3-5-sonnet-20241022 | 付费 |
| DeepSeek | `deepseek` | deepseek-chat | 超低价 |
| Google Gemini | `gemini` | gemini-pro | 免费额度 |
| Ollama | `ollama` | llama3, qwen | 免费 |

---

## 📡 API 快速参考

### 公开接口（无需认证）
```bash
# 获取提供商列表
GET /api/v1/ai-models/providers
```

### 需要认证的接口
```bash
# 测试连接（不保存）
POST /api/v1/ai-models/test-connection
Body: { provider, modelId, apiKey?, baseUrl? }

# 获取模型列表
GET /api/v1/ai-models

# 创建模型
POST /api/v1/ai-models
Body: { name, provider, modelId, apiKey?, baseUrl?, description?, isDefault? }

# 更新模型
PUT /api/v1/ai-models/:id

# 删除模型
DELETE /api/v1/ai-models/:id

# 测试已保存的模型
POST /api/v1/ai-models/:id/test
```

---

## 💻 前端开发

### 使用 API 实例

**✅ 正确方式**:
```typescript
import api from '@/services/api'

// 自动携带 token，自动处理错误
const response = await api.get('/ai-models')
const data = response.data
```

**❌ 错误方式**:
```typescript
import axios from 'axios'

// 不会携带 token，导致 401 错误
const response = await axios.get('/api/v1/ai-models')
```

### API 实例特性
- ✅ 自动添加 Authorization header
- ✅ 自动刷新过期的 token
- ✅ 统一错误处理
- ✅ 简化响应数据（自动返回 `response.data`）

---

## 🧪 测试配置

### 配置文件位置
```
tests/helpers/config.ts
```

### 使用示例
```typescript
import { API, TEST_USER } from './helpers/config'

// 登录
await request.post(API.AUTH.LOGIN, {
  data: {
    email: TEST_USER.email,
    password: TEST_USER.password
  }
})

// 测试连接
await request.post(API.AI_MODELS.TEST_CONNECTION, {
  data: {
    provider: 'openai',
    modelId: 'gpt-4-turbo'
  }
})
```

### 环境变量
```typescript
// 支持自定义端口
FRONTEND_PORT=5173
BACKEND_PORT=3000
```

---

## 🐛 常见问题

### 1. 端口被占用
```bash
# 查看占用端口的进程
lsof -i:3000
lsof -i:5173

# 清理端口
lsof -ti:3000 | xargs kill -9
lsof -ti:5173 | xargs kill -9
```

### 2. 登录后仍提示未授权
**原因**: 使用了原始 `axios` 而不是 `api` 实例

**解决**:
```typescript
// 修改导入
import api from '@/services/api'

// 修改调用
const response = await api.get('/ai-models')
```

### 3. 提供商列表为空
**原因**: API 请求失败

**解决**: 
- 检查后端是否启动
- 查看浏览器控制台错误
- 已添加默认提供商降级方案

### 4. TypeScript 类型错误
**错误**: `找不到名称"process"`

**解决**: 
```bash
# 已安装 @types/node
npm install --save-dev @types/node

# 重启 IDE 或 TypeScript 服务器
```

---

## 📁 项目结构

```
/Users/shamoyulvren/Documents/win/
├── backend/                    # 后端服务
│   ├── src/
│   │   ├── controllers/       # 控制器
│   │   ├── routes/            # 路由
│   │   ├── models/            # 数据模型
│   │   ├── services/          # 服务层
│   │   └── middleware/        # 中间件
│   └── logs/                  # 日志文件
├── frontend/                   # 前端应用
│   └── src/
│       ├── pages/             # 页面组件
│       ├── services/          # API 服务
│       └── stores/            # 状态管理
├── tests/                      # Playwright 测试
│   ├── helpers/               # 测试辅助工具
│   └── *.spec.ts              # 测试用例
├── scripts/                    # 脚本工具
│   ├── start-dev.sh           # 启动脚本
│   └── stop-dev.sh            # 停止脚本
└── docs/                       # 文档
    ├── API_UPDATES.md
    ├── FEATURE_UPDATES.md
    └── QUICK_REFERENCE.md     # 本文档
```

---

## 🔗 相关链接

### 文档
- [API 更新文档](./API_UPDATES.md)
- [功能更新日志](./FEATURE_UPDATES.md)
- [测试配置说明](./tests/README.md)
- [文件分类指南](./FILES_GUIDE.md)

### 代码
- [AI 模型页面](./frontend/src/pages/AIModels.tsx)
- [AI 模型控制器](./backend/src/controllers/ai-model.controller.ts)
- [AI 模型路由](./backend/src/routes/ai-model.routes.ts)
- [API 服务配置](./frontend/src/services/api.ts)
- [测试用例](./tests/ai-models.spec.ts)
- [测试配置](./tests/helpers/config.ts)

---

## 📝 更新日志

### 2025-12-02
- ✅ 添加测试连接功能
- ✅ 修复 401 认证错误
- ✅ 修复提供商列表为空
- ✅ 统一使用 api 实例
- ✅ 更新所有相关文档
- ✅ 添加测试用例

---

## 💡 提示

### 开发建议
1. 使用 `api` 实例而不是原始 `axios`
2. 在 `tests/helpers/config.ts` 中管理测试配置
3. 使用 Playwright UI 模式查看测试实时反馈
4. 定期查看 `logs/backend.log` 和 `logs/frontend.log`

### 测试建议
1. 先启动服务再运行测试
2. 使用 `--ui` 模式获得最佳体验
3. 测试失败时查看截图和视频
4. 避免在测试中硬编码 URL 和凭证

### 安全建议
1. 不要在代码中硬编码 API Key
2. 使用环境变量管理敏感信息
3. 定期更新依赖包
4. 在生产环境使用 HTTPS

---

**需要帮助？** 查看相关文档或检查日志文件。
