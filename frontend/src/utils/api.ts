/**
 * API 工具函数
 * 统一的请求处理、错误处理和响应解析
 */

// API 响应类型
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  message?: string
  error?: string
  code?: number
}

// API 错误类型
export class ApiError extends Error {
  code: number
  data?: unknown

  constructor(message: string, code: number, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.data = data
  }
}

// 获取认证头
export function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

// 处理响应
async function handleResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type')
  const isJson = contentType?.includes('application/json')

  if (!response.ok) {
    let errorMessage = '请求失败'
    let errorData: unknown

    if (isJson) {
      try {
        const errorBody = await response.json()
        errorMessage = errorBody.message || errorBody.error || errorMessage
        errorData = errorBody
      } catch {
        // 忽略 JSON 解析错误
      }
    }

    // 处理特定状态码
    switch (response.status) {
      case 401:
        errorMessage = '未授权，请重新登录'
        // 清除 token 并跳转登录
        localStorage.removeItem('token')
        window.location.href = '/login'
        break
      case 403:
        errorMessage = '没有权限执行此操作'
        break
      case 404:
        errorMessage = '资源不存在'
        break
      case 422:
        errorMessage = '输入验证失败'
        break
      case 429:
        errorMessage = '请求过于频繁，请稍后重试'
        break
      case 500:
        errorMessage = '服务器错误，请稍后重试'
        break
    }

    throw new ApiError(errorMessage, response.status, errorData)
  }

  if (isJson) {
    const data = await response.json()
    return data.data !== undefined ? data.data : data
  }

  return response.text() as unknown as T
}

// GET 请求
export async function get<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    headers: getAuthHeaders(),
    ...options,
  })
  return handleResponse<T>(response)
}

// POST 请求
export async function post<T>(
  url: string,
  data?: unknown,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: data ? JSON.stringify(data) : undefined,
    ...options,
  })
  return handleResponse<T>(response)
}

// PUT 请求
export async function put<T>(
  url: string,
  data?: unknown,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: data ? JSON.stringify(data) : undefined,
    ...options,
  })
  return handleResponse<T>(response)
}

// PATCH 请求
export async function patch<T>(
  url: string,
  data?: unknown,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: data ? JSON.stringify(data) : undefined,
    ...options,
  })
  return handleResponse<T>(response)
}

// DELETE 请求
export async function del<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    ...options,
  })
  return handleResponse<T>(response)
}

// 上传文件
export async function upload<T>(
  url: string,
  file: File | FormData,
  onProgress?: (progress: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const formData = file instanceof FormData ? file : new FormData()

    if (!(file instanceof FormData)) {
      formData.append('file', file)
    }

    // 进度监听
    if (onProgress) {
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const progress = Math.round((e.loaded / e.total) * 100)
          onProgress(progress)
        }
      })
    }

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText)
          resolve(response.data !== undefined ? response.data : response)
        } catch {
          resolve(xhr.responseText as unknown as T)
        }
      } else {
        let errorMessage = '上传失败'
        try {
          const errorBody = JSON.parse(xhr.responseText)
          errorMessage = errorBody.message || errorBody.error || errorMessage
        } catch {
          // 忽略
        }
        reject(new ApiError(errorMessage, xhr.status))
      }
    })

    xhr.addEventListener('error', () => {
      reject(new ApiError('网络错误', 0))
    })

    xhr.addEventListener('abort', () => {
      reject(new ApiError('上传已取消', 0))
    })

    xhr.open('POST', url)

    // 添加认证头
    const token = localStorage.getItem('token')
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    }

    xhr.send(formData)
  })
}

// 下载文件
export async function download(url: string, filename?: string): Promise<void> {
  const response = await fetch(url, {
    headers: getAuthHeaders(),
  })

  if (!response.ok) {
    throw new ApiError('下载失败', response.status)
  }

  const blob = await response.blob()
  const downloadUrl = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = downloadUrl

  // 从响应头或参数获取文件名
  const contentDisposition = response.headers.get('content-disposition')
  const filenameMatch = contentDisposition?.match(/filename="?([^"]+)"?/)
  link.download = filename || filenameMatch?.[1] || 'download'

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(downloadUrl)
}

// 重试请求
export async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 1000
): Promise<T> {
  let lastError: Error | undefined

  for (let i = 0; i < retries; i++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error as Error

      // 不重试 4xx 错误
      if (error instanceof ApiError && error.code >= 400 && error.code < 500) {
        throw error
      }

      if (i < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, delay * (i + 1)))
      }
    }
  }

  throw lastError
}
