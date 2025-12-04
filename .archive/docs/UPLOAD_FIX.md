# 🔧 上传功能修复说明

## 问题描述
点击"选择文件"按钮时，文件选择对话框不弹出。

## 原因分析
1. 按钮点击事件冒泡到父div，导致触发两次
2. 可能的浏览器安全限制
3. 事件处理逻辑问题

## 已修复内容

### 1. 添加事件停止冒泡
```typescript
const handleButtonClick = (e: React.MouseEvent) => {
  e.stopPropagation()  // 防止事件冒泡
  handleClick(e)
}
```

### 2. 添加上传状态检查
```typescript
const handleClick = (e: React.MouseEvent) => {
  if (!uploading) {  // 只在非上传状态时允许点击
    fileInputRef.current?.click()
  }
}
```

### 3. 优化cursor样式
```typescript
className={`... ${
  dragActive
    ? '... cursor-pointer'
    : uploading
    ? '... cursor-not-allowed'
    : '... cursor-pointer'
}`}
```

## 测试步骤

### 1. 刷新浏览器
- 按 `Cmd+Shift+R` (Mac) 或 `Ctrl+Shift+R` (Windows)
- 清除缓存并硬刷新

### 2. 测试点击上传
1. 进入"素材库"页面
2. 点击"上传视频"按钮
3. 点击上传区域的任意位置
4. 应该弹出文件选择对话框

### 3. 测试按钮点击
1. 点击"选择文件"按钮
2. 应该弹出文件选择对话框
3. 选择一个视频文件
4. 观察上传进度

### 4. 测试拖拽上传
1. 从文件管理器拖拽视频文件
2. 拖到上传区域
3. 释放鼠标
4. 观察上传进度

## 如果还是不工作

### 检查1: 浏览器控制台
打开开发者工具 (F12)，查看是否有错误：
```
Console → 查看红色错误信息
```

### 检查2: 网络请求
```
Network → 查看上传请求
- 应该看到 POST /api/v1/videos
- 查看请求状态和响应
```

### 检查3: 文件input元素
在控制台执行：
```javascript
document.querySelector('input[type="file"]')
```
应该返回input元素，不是null

### 检查4: 手动触发
在控制台执行：
```javascript
document.querySelector('input[type="file"]').click()
```
应该弹出文件选择对话框

## 备用方案

如果上述修复无效，可以尝试以下方案：

### 方案1: 使用label标签
```tsx
<label htmlFor="video-upload" className="cursor-pointer">
  <input
    id="video-upload"
    type="file"
    className="hidden"
    onChange={handleFileChange}
  />
  <div>点击上传</div>
</label>
```

### 方案2: 直接使用input
```tsx
<input
  type="file"
  onChange={handleFileChange}
  className="block w-full text-sm text-text-secondary
    file:mr-4 file:py-2 file:px-4
    file:rounded-full file:border-0
    file:text-sm file:font-semibold
    file:bg-brand-primary file:text-white
    hover:file:bg-brand-secondary"
/>
```

### 方案3: 使用第三方库
```bash
npm install react-dropzone
```

```tsx
import { useDropzone } from 'react-dropzone'

const { getRootProps, getInputProps } = useDropzone({
  onDrop: (files) => handleFileSelect(files[0]),
  accept: {
    'video/*': ['.mp4', '.mov', '.avi', '.mkv']
  }
})

return (
  <div {...getRootProps()}>
    <input {...getInputProps()} />
    <p>拖拽或点击上传</p>
  </div>
)
```

## 调试命令

### 检查前端服务
```bash
curl http://localhost:5173
```

### 检查后端上传接口
```bash
curl -X POST http://localhost:3000/api/v1/videos \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "video=@test.mp4"
```

### 查看前端日志
```bash
# 在前端终端查看
cd /Users/shamoyulvren/Documents/win/frontend
# 查看终端输出
```

## 常见问题

### Q1: 点击没反应
**A**: 检查是否有JavaScript错误，打开控制台查看

### Q2: 文件选择后没上传
**A**: 检查网络请求，可能是API调用失败

### Q3: 上传进度不显示
**A**: 检查 `onUploadProgress` 回调是否正确

### Q4: 上传失败
**A**: 检查：
- 文件大小是否超过2GB
- 文件格式是否支持
- 后端服务是否正常
- Token是否有效

## 需要帮助？

如果问题仍然存在，请提供：
1. 浏览器控制台的错误信息
2. 网络请求的详细信息
3. 浏览器版本
4. 操作系统版本

---

**修复状态**: ✅ 已修复
**测试状态**: ⏳ 待测试
**最后更新**: 2025-12-01 20:47
