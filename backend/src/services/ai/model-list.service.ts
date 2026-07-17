/**
 * 拉取 AI 提供商的可用模型列表
 * 大多数提供商（OpenAI/DeepSeek/Qwen/自定义代理）兼容 OpenAI 的 GET /v1/models；
 * Ollama 使用 GET /api/tags。拉取失败时由调用方回退到预置列表。
 */
import axios from 'axios'
import { logger } from '../../utils/logger'

// 各提供商默认 baseUrl（与各 service 内的默认值保持一致）
const DEFAULT_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  ollama: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
}

// 走 OpenAI 兼容 /v1/models 协议的提供商
const OPENAI_COMPATIBLE = new Set(['openai', 'deepseek', 'qwen', 'gemini', 'custom'])

export interface FetchModelsParams {
  provider: string
  apiKey?: string
  baseUrl?: string
}

/**
 * 规范化 baseUrl 到 API 根（去掉结尾斜杠）
 */
function normalizeBaseUrl(provider: string, baseUrl?: string): string {
  const url = (baseUrl && baseUrl.trim()) || DEFAULT_BASE_URLS[provider] || DEFAULT_BASE_URLS.openai
  return url.replace(/\/+$/, '')
}

/**
 * 拉取可用模型 ID 列表
 * @returns 模型 ID 数组；无法拉取时抛出错误，由调用方决定回退
 */
export async function fetchAvailableModels(params: FetchModelsParams): Promise<string[]> {
  const { provider, apiKey } = params
  const baseUrl = normalizeBaseUrl(provider, params.baseUrl)

  // Ollama：GET /api/tags
  if (provider === 'ollama') {
    const { data } = await axios.get(`${baseUrl}/api/tags`, { timeout: 10000 })
    const models = (data?.models || []).map((m: any) => m.name).filter(Boolean)
    return dedupeSort(models)
  }

  // OpenAI 兼容：GET /v1/models（baseUrl 已含 /v1 时不重复拼接）
  if (OPENAI_COMPATIBLE.has(provider)) {
    const modelsUrl = baseUrl.endsWith('/v1') || baseUrl.includes('/v1/') || baseUrl.endsWith('/openai')
      ? `${baseUrl}/models`
      : `${baseUrl}/v1/models`

    const { data } = await axios.get(modelsUrl, {
      timeout: 10000,
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    })
    const models = (data?.data || []).map((m: any) => m.id).filter(Boolean)
    return dedupeSort(models)
  }

  throw new Error(`Provider ${provider} does not support model listing`)
}

function dedupeSort(models: string[]): string[] {
  return [...new Set(models)].sort((a, b) => a.localeCompare(b))
}

/**
 * 拉取模型列表，失败时记录并返回空数组（供调用方回退到预置列表）
 */
export async function fetchAvailableModelsSafe(params: FetchModelsParams): Promise<{
  models: string[]
  source: 'remote' | 'error'
  message?: string
}> {
  try {
    const models = await fetchAvailableModels(params)
    return { models, source: 'remote' }
  } catch (error: any) {
    const message = error.response?.data?.error?.message || error.message || '拉取失败'
    logger.warn(`Fetch models failed for ${params.provider}: ${message}`)
    return { models: [], source: 'error', message }
  }
}
