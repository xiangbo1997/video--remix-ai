# 视频二次剪辑AI工具 - API接口规范文档

**文档版本**: v1.0  
**创建日期**: 2025-12-01  
**Base URL**: `https://api.videoremix.ai/v1`

---

## 一、通用规范

### 1.1 请求格式
- Content-Type: `application/json`
- 字符编码: `UTF-8`
- 时间格式: ISO 8601 (`2025-12-01T10:30:00Z`)

### 1.2 认证方式
```http
Authorization: Bearer {jwt_token}
```

### 1.3 响应格式

**成功响应**:
```json
{
  "success": true,
  "data": { /* 数据内容 */ },
  "message": "操作成功"
}
```

**错误响应**:
```json
{
  "success": false,
  "error": {
    "code": "INVALID_INPUT",
    "message": "参数错误",
    "details": { /* 详细错误信息 */ }
  }
}
```

### 1.4 HTTP状态码
- `200` - 成功
- `201` - 创建成功
- `400` - 请求参数错误
- `401` - 未认证
- `403` - 无权限
- `404` - 资源不存在
- `429` - 请求过于频繁
- `500` - 服务器错误

### 1.5 分页参数
```
GET /api/resource?page=1&limit=20&sort=-created_at
```
- `page`: 页码（从1开始）
- `limit`: 每页数量（默认20，最大100）
- `sort`: 排序字段（`-`表示降序）

**分页响应**:
```json
{
  "success": true,
  "data": {
    "items": [ /* 数据列表 */ ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 156,
      "pages": 8
    }
  }
}
```

---

## 二、认证接口

### 2.1 用户注册
```http
POST /auth/register
```

**请求体**:
```json
{
  "username": "user123",
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "username": "user123",
      "email": "user@example.com",
      "subscription": {
        "plan": "free",
        "status": "active"
      }
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

### 2.2 用户登录
```http
POST /auth/login
```

**请求体**:
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**响应**: 同注册

---

### 2.3 刷新Token
```http
POST /auth/refresh
```

**请求头**:
```
Authorization: Bearer {old_token}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "token": "new_jwt_token"
  }
}
```

---

### 2.4 登出
```http
POST /auth/logout
```

**响应**:
```json
{
  "success": true,
  "message": "登出成功"
}
```

---

## 三、用户接口

### 3.1 获取当前用户信息
```http
GET /users/me
```

**响应**:
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "username": "user123",
    "email": "user@example.com",
    "avatar": "https://cdn.example.com/avatars/user123.jpg",
    "subscription": {
      "plan": "pro",
      "status": "active",
      "expires_at": "2025-12-31T23:59:59Z"
    },
    "quota": {
      "monthly_tasks": 100,
      "used_tasks": 45,
      "storage_gb": 50,
      "used_storage_gb": 12.5
    },
    "stats": {
      "total_tasks": 156,
      "total_videos_processed": 423
    }
  }
}
```

---

### 3.2 更新用户信息
```http
PATCH /users/me
```

**请求体**:
```json
{
  "username": "new_username",
  "avatar": "https://cdn.example.com/avatars/new.jpg",
  "preferences": {
    "language": "zh-CN",
    "theme": "dark"
  }
}
```

---

### 3.3 更新AI密钥
```http
PUT /users/me/ai-keys
```

**请求体**:
```json
{
  "openai": "sk-xxx",
  "claude": "sk-ant-xxx",
  "qwen": "xxx"
}
```

---

## 四、视频接口

### 4.1 上传视频
```http
POST /videos/upload
Content-Type: multipart/form-data
```

**请求体**:
```
file: (binary)
content_type: "game"
tags: ["FPS", "精彩"]
```

**响应**:
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439012",
    "filename": "game_record_01.mp4",
    "file_size": 157286400,
    "duration": 180.5,
    "resolution": {
      "width": 1920,
      "height": 1080
    },
    "thumbnail": "https://cdn.example.com/thumbnails/xxx.jpg",
    "status": "processing"
  }
}
```

---

### 4.2 获取视频列表
```http
GET /videos?page=1&limit=20&content_type=game&sort=-created_at
```

**响应**:
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "507f1f77bcf86cd799439012",
        "filename": "game_record_01.mp4",
        "thumbnail": "https://cdn.example.com/thumbnails/xxx.jpg",
        "duration": 180.5,
        "content_type": "game",
        "tags": ["FPS", "精彩"],
        "created_at": "2025-12-01T10:30:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 50,
      "pages": 3
    }
  }
}
```

---

### 4.3 获取视频详情
```http
GET /videos/{video_id}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439012",
    "filename": "game_record_01.mp4",
    "file_size": 157286400,
    "duration": 180.5,
    "resolution": { "width": 1920, "height": 1080 },
    "content_type": "game",
    "tags": ["FPS", "精彩"],
    "thumbnail": "https://cdn.example.com/thumbnails/xxx.jpg",
    "thumbnails": [ /* 多个缩略图 */ ],
    "analysis": {
      "scene_changes": [15.2, 32.5, 58.9],
      "audio_peaks": [20.1, 45.6, 89.2]
    },
    "usage": {
      "times_used": 5,
      "last_used": "2025-12-01T10:30:00Z"
    },
    "created_at": "2025-12-01T10:30:00Z"
  }
}
```

---

### 4.4 删除视频
```http
DELETE /videos/{video_id}
```

---

### 4.5 预览精彩片段
```http
POST /videos/{video_id}/preview-clips
```

**请求体**:
```json
{
  "recognition_rules": {
    "scene_change": { "enabled": true, "weight": 0.3 },
    "audio_peak": { "enabled": true, "weight": 0.3 }
  }
}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "clips": [
      {
        "id": 1,
        "start": 15.2,
        "end": 23.5,
        "duration": 8.3,
        "score": 8.5,
        "reason": "画面激烈，音频高潮",
        "thumbnail": "https://cdn.example.com/clips/clip_1.jpg"
      },
      {
        "id": 2,
        "start": 45.6,
        "end": 52.3,
        "duration": 6.7,
        "score": 7.8,
        "reason": "场景切换频繁",
        "thumbnail": "https://cdn.example.com/clips/clip_2.jpg"
      }
    ]
  }
}
```

---

## 五、任务接口

### 5.1 创建任务
```http
POST /tasks
```

**请求体**:
```json
{
  "video_ids": [
    "507f1f77bcf86cd799439012",
    "507f1f77bcf86cd799439014"
  ],
  "config": {
    "content_type": "game",
    "target_duration": 60,
    "recognition_rules": {
      "scene_change": { "enabled": true, "weight": 0.3 },
      "audio_peak": { "enabled": true, "weight": 0.3 }
    },
    "effects": {
      "video": {
        "filter": "cinematic",
        "speed": 1.0
      },
      "text": {
        "generate_script": true,
        "generate_subtitles": true,
        "tts_enabled": true
      },
      "audio": {
        "background_music": true,
        "music_id": "bgm_001"
      }
    },
    "ai_services": {
      "video_analysis": "ollama",
      "text_generation": "deepseek",
      "tts": "edge_tts"
    },
    "output_ratios": ["9:16", "16:9"]
  }
}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "task_id": "507f1f77bcf86cd799439013",
    "status": "pending",
    "estimated_cost": 0.15,
    "estimated_time": 300
  }
}
```

---

### 5.2 获取任务列表
```http
GET /tasks?page=1&limit=20&status=completed
```

**响应**:
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "507f1f77bcf86cd799439013",
        "status": "completed",
        "progress": {
          "percentage": 100,
          "current_step": "completed"
        },
        "results": [
          {
            "ratio": "9:16",
            "file_url": "https://cdn.example.com/results/xxx_9x16.mp4",
            "thumbnail": "https://cdn.example.com/thumbnails/xxx.jpg"
          }
        ],
        "cost": {
          "total": 0.15
        },
        "created_at": "2025-12-01T10:40:00Z",
        "completed_at": "2025-12-01T10:45:00Z"
      }
    ],
    "pagination": { /* ... */ }
  }
}
```

---

### 5.3 获取任务详情
```http
GET /tasks/{task_id}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439013",
    "video_ids": ["xxx", "yyy"],
    "config": { /* 完整配置 */ },
    "status": "completed",
    "progress": {
      "percentage": 100,
      "current_step": "completed",
      "started_at": "2025-12-01T10:40:00Z"
    },
    "results": [
      {
        "ratio": "9:16",
        "file_url": "https://cdn.example.com/results/xxx_9x16.mp4",
        "file_size": 45678900,
        "duration": 60.2,
        "thumbnail": "https://cdn.example.com/thumbnails/xxx.jpg"
      },
      {
        "ratio": "16:9",
        "file_url": "https://cdn.example.com/results/xxx_16x9.mp4",
        "file_size": 48765400,
        "duration": 60.2,
        "thumbnail": "https://cdn.example.com/thumbnails/yyy.jpg"
      }
    ],
    "cost": {
      "ai_cost": 0.10,
      "platform_fee": 0.05,
      "total": 0.15,
      "breakdown": {
        "video_analysis": 0.05,
        "text_generation": 0.03,
        "tts": 0.02
      }
    },
    "created_at": "2025-12-01T10:40:00Z",
    "completed_at": "2025-12-01T10:45:00Z"
  }
}
```

---

### 5.4 取消任务
```http
POST /tasks/{task_id}/cancel
```

---

### 5.5 重新处理任务
```http
POST /tasks/{task_id}/retry
```

---

### 5.6 提交任务反馈
```http
POST /tasks/{task_id}/feedback
```

**请求体**:
```json
{
  "rating": 5,
  "comment": "效果很好！",
  "issues": ["片段选择不准确"]
}
```

---

### 5.7 估算成本
```http
POST /tasks/estimate-cost
```

**请求体**: 同创建任务

**响应**:
```json
{
  "success": true,
  "data": {
    "estimated_cost": 0.15,
    "breakdown": {
      "video_analysis": 0.05,
      "text_generation": 0.08,
      "tts": 0.02
    },
    "estimated_time": 300,
    "recommendations": [
      {
        "service": "text_generation",
        "current": "gpt4",
        "alternative": "deepseek",
        "savings": 0.06
      }
    ]
  }
}
```

---

## 六、模板接口

### 6.1 获取模板列表
```http
GET /templates?page=1&limit=20&category=game&visibility=public
```

**响应**:
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "507f1f77bcf86cd799439014",
        "name": "游戏混剪模板 v2",
        "description": "适合FPS游戏的快节奏混剪模板",
        "thumbnail": "https://cdn.example.com/templates/xxx.jpg",
        "category": "game",
        "tags": ["FPS", "快节奏"],
        "downloads": 1234,
        "rating": 4.8,
        "is_paid": false,
        "price": 0
      }
    ],
    "pagination": { /* ... */ }
  }
}
```

---

### 6.2 获取模板详情
```http
GET /templates/{template_id}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439014",
    "name": "游戏混剪模板 v2",
    "description": "适合FPS游戏的快节奏混剪模板",
    "thumbnail": "https://cdn.example.com/templates/xxx.jpg",
    "config": { /* 完整配置 */ },
    "category": "game",
    "tags": ["FPS", "快节奏", "电音"],
    "downloads": 1234,
    "uses": 5678,
    "rating": 4.8,
    "rating_count": 156,
    "created_at": "2025-11-01T00:00:00Z"
  }
}
```

---

### 6.3 创建模板
```http
POST /templates
```

**请求体**:
```json
{
  "name": "我的游戏模板",
  "description": "自定义游戏混剪模板",
  "config": { /* 配置 */ },
  "category": "game",
  "tags": ["自定义"],
  "visibility": "private"
}
```

---

### 6.4 使用模板创建任务
```http
POST /templates/{template_id}/apply
```

**请求体**:
```json
{
  "video_ids": ["xxx", "yyy"]
}
```

**响应**: 返回创建的任务信息

---

## 七、音乐接口

### 7.1 获取音乐列表
```http
GET /music?category=game&mood=energetic&page=1&limit=20
```

**响应**:
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "507f1f77bcf86cd799439015",
        "title": "Epic Battle Music",
        "artist": "AudioLibrary",
        "duration": 180,
        "category": "game",
        "mood": "energetic",
        "tags": ["战斗", "史诗"],
        "preview_url": "https://cdn.example.com/music/preview_xxx.mp3",
        "is_paid": false,
        "price": 0
      }
    ],
    "pagination": { /* ... */ }
  }
}
```

---

### 7.2 获取音乐详情
```http
GET /music/{music_id}
```

---

### 7.3 下载音乐
```http
GET /music/{music_id}/download
```

---

## 八、订阅与支付接口

### 8.1 获取订阅计划
```http
GET /subscriptions/plans
```

**响应**:
```json
{
  "success": true,
  "data": {
    "plans": [
      {
        "id": "free",
        "name": "免费版",
        "price": 0,
        "features": [
          "每月3次处理",
          "仅支持免费AI",
          "输出带水印"
        ]
      },
      {
        "id": "basic",
        "name": "基础版",
        "price": 29,
        "billing_cycle": "monthly",
        "features": [
          "每月50次处理",
          "支持所有AI服务",
          "无水印"
        ]
      },
      {
        "id": "pro",
        "name": "专业版",
        "price": 99,
        "billing_cycle": "monthly",
        "features": [
          "无限次处理",
          "优先队列",
          "高级功能"
        ]
      }
    ]
  }
}
```

---

### 8.2 创建订阅
```http
POST /subscriptions
```

**请求体**:
```json
{
  "plan": "pro",
  "billing_cycle": "monthly",
  "payment_method": "alipay"
}
```

**响应**:
```json
{
  "success": true,
  "data": {
    "subscription_id": "xxx",
    "payment_url": "https://pay.alipay.com/xxx",
    "qr_code": "https://cdn.example.com/qr/xxx.png"
  }
}
```

---

### 8.3 取消订阅
```http
POST /subscriptions/{subscription_id}/cancel
```

---

### 8.4 获取支付记录
```http
GET /payments?page=1&limit=20
```

---

## 九、统计接口

### 9.1 获取用户统计
```http
GET /analytics/user
```

**响应**:
```json
{
  "success": true,
  "data": {
    "overview": {
      "total_tasks": 156,
      "total_videos": 423,
      "total_storage": 12.5,
      "total_cost": 45.67
    },
    "monthly": {
      "tasks": 45,
      "videos": 120,
      "cost": 8.5
    },
    "charts": {
      "tasks_by_day": [
        { "date": "2025-12-01", "count": 5 },
        { "date": "2025-12-02", "count": 8 }
      ],
      "cost_by_service": [
        { "service": "video_analysis", "cost": 2.5 },
        { "service": "text_generation", "cost": 4.0 }
      ]
    }
  }
}
```

---

### 9.2 获取任务统计
```http
GET /analytics/tasks
```

---

## 十、WebSocket接口

### 10.1 连接
```javascript
const socket = io('wss://api.videoremix.ai', {
  auth: { token: 'jwt_token' }
});
```

### 10.2 订阅任务进度
```javascript
// 客户端发送
socket.emit('subscribe:task', taskId);

// 服务端推送
socket.on('task:progress', (data) => {
  console.log(data);
  // {
  //   task_id: "xxx",
  //   percentage: 45,
  //   current_step: "mixing",
  //   step_detail: "正在混剪视频...",
  //   estimated_time: 120
  // }
});
```

### 10.3 任务完成通知
```javascript
socket.on('task:complete', (data) => {
  console.log(data);
  // {
  //   task_id: "xxx",
  //   results: [ /* ... */ ]
  // }
});
```

### 10.4 任务失败通知
```javascript
socket.on('task:failed', (data) => {
  console.log(data);
  // {
  //   task_id: "xxx",
  //   error: { /* ... */ }
  // }
});
```

---

## 十一、错误码说明

| 错误码 | 说明 |
|--------|------|
| `INVALID_INPUT` | 输入参数错误 |
| `UNAUTHORIZED` | 未认证 |
| `FORBIDDEN` | 无权限 |
| `NOT_FOUND` | 资源不存在 |
| `QUOTA_EXCEEDED` | 配额超限 |
| `INSUFFICIENT_BALANCE` | 余额不足 |
| `TASK_FAILED` | 任务处理失败 |
| `UPLOAD_FAILED` | 上传失败 |
| `INVALID_FILE_FORMAT` | 文件格式不支持 |
| `FILE_TOO_LARGE` | 文件过大 |
| `RATE_LIMIT_EXCEEDED` | 请求过于频繁 |
| `SERVER_ERROR` | 服务器错误 |

---

## 十二、限流规则

| 用户等级 | 限流规则 |
|----------|----------|
| 免费版 | 10次/15分钟 |
| 基础版 | 50次/15分钟 |
| 专业版 | 200次/15分钟 |
| 企业版 | 无限制 |

---

**文档结束**

下一步: 初始化项目骨架
