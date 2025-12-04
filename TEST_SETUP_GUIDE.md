# 测试设置指南

## 前提条件

1. ✅ 后端服务已启动 (http://localhost:3000)
2. ✅ 前端服务已启动 (http://localhost:5173)
3. ✅ MongoDB 已连接
4. ✅ 用户已注册并登录

## 步骤3: 配置AI模型

### 方式1: 通过前端UI配置（推荐）

1. 打开浏览器访问 http://localhost:5173
2. 登录系统
3. 导航到 "AI模型管理" 页面
4. 点击 "添加模型" 按钮
5. 配置一个测试模型（推荐使用Ollama本地模型）：

**Ollama 配置示例**:
```
名称: Ollama Llama3
提供商: ollama
模型ID: llama3
Base URL: http://localhost:11434
描述: 本地Ollama模型（免费）
能力:
  ✓ 文本生成
  ✓ 视频分析
状态: active
设为默认: ✓
```

**OpenAI 配置示例** (如果有API Key):
```
名称: GPT-4o
提供商: openai
模型ID: gpt-4o
API Key: sk-xxx...
描述: OpenAI GPT-4o 模型
能力:
  ✓ 文本生成
  ✓ 视频分析
状态: active
```

### 方式2: 通过API配置

使用以下curl命令添加测试模型：

```bash
# 1. 登录获取token
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "your_password"
  }'

# 2. 添加Ollama模型（使用上一步获取的token）
curl -X POST http://localhost:3000/api/v1/ai-models \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{
    "name": "Ollama Llama3",
    "provider": "ollama",
    "modelId": "llama3",
    "baseUrl": "http://localhost:11434",
    "description": "本地Ollama模型（免费）",
    "capabilities": {
      "textGeneration": true,
      "videoAnalysis": true,
      "imageGeneration": false,
      "tts": false
    },
    "isDefault": true
  }'
```

### 验证模型配置

1. 在前端 "AI模型管理" 页面查看已配置的模型
2. 点击 "测试连接" 按钮验证模型可用性
3. 确保至少有一个模型状态为 "active" 且支持 "视频分析"

## 步骤4: 测试任务创建流程

### 4.1 准备测试视频

1. 准备一个测试视频文件（建议30秒-2分钟的短视频）
2. 导航到 "视频管理" 页面
3. 上传测试视频

### 4.2 创建测试任务

1. 导航到 "创建任务" 页面
2. 选择刚上传的视频
3. 配置参数：
   - 内容类型: 游戏/影视/教程/娱乐
   - 输出比例: 9:16（竖屏）或其他
   - **AI模型**: 选择刚配置的模型
4. 观察 **成本预估** 组件是否正常显示：
   - ✓ 显示预估总成本
   - ✓ 显示成本明细（视频分析、文案生成）
   - ✓ 显示Token使用量
   - ✓ 显示成本等级标签
5. 预览配置
6. 提交任务

### 4.3 验证成本计算

检查以下内容：

1. **AIModelSelector 组件**:
   - ✓ 正确加载AI模型列表
   - ✓ 只显示支持视频分析的模型
   - ✓ 自动选择默认模型
   - ✓ 显示模型提供商图标和名称
   - ✓ 显示模型详细信息

2. **CostEstimator 组件**:
   - ✓ 实时计算成本
   - ✓ 显示正确的成本等级（免费/低成本/中等/高成本）
   - ✓ 显示成本明细
   - ✓ 显示Token统计
   - ✓ 对于免费模型显示"免费"标签
   - ✓ 对于高成本模型显示警告提示

3. **任务创建**:
   - ✓ 任务成功创建
   - ✓ 任务包含正确的aiModelId和aiProvider
   - ✓ 跳转到任务详情页

## 常见问题

### 1. AIModelSelector 显示"未配置AI模型"

**原因**: 没有配置支持视频分析的AI模型

**解决**:
- 确保至少配置一个模型
- 确保模型的 `capabilities.videoAnalysis` 为 `true`
- 确保模型状态为 `active`

### 2. CostEstimator 显示"成本估算失败"

**原因**: 
- 后端API未正确响应
- 模型ID无效
- 视频时长为0

**解决**:
- 检查浏览器控制台错误
- 确认后端 `/api/v1/tasks/estimate-cost` 端点正常
- 确认视频已正确加载且有时长信息

### 3. 成本显示为$0.0000但不是免费模型

**原因**: 模型定价配置可能不正确

**解决**:
- 检查 `backend/src/services/cost-calculator.service.ts` 中的 `MODEL_PRICING` 配置
- 确认模型ID与定价配置中的key匹配

### 4. Ollama模型连接失败

**原因**: Ollama服务未启动或端口不正确

**解决**:
```bash
# 启动Ollama
ollama serve

# 拉取模型
ollama pull llama3

# 测试连接
curl http://localhost:11434/api/tags
```

## 测试检查清单

- [ ] 后端服务正常运行
- [ ] 前端服务正常运行
- [ ] 用户已登录
- [ ] 至少配置一个支持视频分析的AI模型
- [ ] 模型连接测试通过
- [ ] 上传测试视频成功
- [ ] AIModelSelector 正常显示模型列表
- [ ] 选择模型后 CostEstimator 自动显示
- [ ] 成本估算数据正确
- [ ] 任务创建成功
- [ ] 任务包含正确的AI模型信息

## 下一步

完成以上测试后，可以：

1. 测试不同模型的成本对比
2. 测试不同视频时长的成本变化
3. 测试不同输出比例的成本影响
4. 优化Token估算算法
5. 添加更多AI模型配置
