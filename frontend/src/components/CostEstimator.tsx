import { useState, useEffect } from 'react'
import api from '@/services/api'

interface CostEstimate {
  modelId: string
  provider: string
  inputTokens: number
  outputTokens: number
  totalTokens: number
  inputCost: number
  outputCost: number
  totalCost: number
  currency: string
  breakdown: {
    videoAnalysis: number
    textGeneration: number
    tts?: number
  }
}

interface CostEstimatorProps {
  modelId: string
  videoDuration: number
  outputRatios: string[]
  contentType: string
  enableTTS?: boolean
  className?: string
}

export default function CostEstimator({
  modelId,
  videoDuration,
  outputRatios,
  contentType,
  enableTTS = false,
  className = '',
}: CostEstimatorProps) {
  const [estimate, setEstimate] = useState<CostEstimate | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (modelId && videoDuration > 0) {
      estimateCost()
    }
  }, [modelId, videoDuration, outputRatios, contentType, enableTTS])

  const estimateCost = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await api.post('/tasks/estimate-cost', {
        modelId,
        videoDuration,
        outputRatios,
        contentType,
        enableTTS,
      })
      
      setEstimate(response.data)
    } catch (err: any) {
      console.error('Cost estimation failed:', err)
      setError(err.message || '成本估算失败')
    } finally {
      setLoading(false)
    }
  }

  const formatCost = (cost: number): string => {
    if (cost === 0) {
      return '免费'
    }
    if (cost < 0.01) {
      return `$${(cost * 100).toFixed(2)}¢`
    }
    return `$${cost.toFixed(4)}`
  }

  const getCostLevel = (cost: number): {
    level: string
    label: string
    color: string
    bgColor: string
  } => {
    if (cost === 0) {
      return {
        level: 'free',
        label: '免费',
        color: 'text-accent-success',
        bgColor: 'bg-accent-success/10',
      }
    } else if (cost < 0.01) {
      return {
        level: 'low',
        label: '低成本',
        color: 'text-green-400',
        bgColor: 'bg-green-400/10',
      }
    } else if (cost < 0.05) {
      return {
        level: 'medium',
        label: '中等成本',
        color: 'text-accent-warning',
        bgColor: 'bg-accent-warning/10',
      }
    } else {
      return {
        level: 'high',
        label: '高成本',
        color: 'text-accent-error',
        bgColor: 'bg-accent-error/10',
      }
    }
  }

  if (!modelId || videoDuration === 0) {
    return null
  }

  if (loading) {
    return (
      <div className={`p-4 bg-bg-tertiary border border-border-primary rounded-lg ${className}`}>
        <div className="flex items-center space-x-3">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-brand-primary"></div>
          <span className="text-text-secondary text-sm">计算成本中...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`p-4 bg-accent-error/10 border border-accent-error/30 rounded-lg ${className}`}>
        <div className="flex items-start space-x-2">
          <span className="text-accent-error">⚠️</span>
          <div className="flex-1">
            <div className="text-accent-error font-medium text-sm">成本估算失败</div>
            <div className="text-text-secondary text-xs mt-1">{error}</div>
          </div>
        </div>
      </div>
    )
  }

  if (!estimate) {
    return null
  }

  const costLevel = getCostLevel(estimate.totalCost)

  return (
    <div className={`p-4 bg-bg-tertiary border border-border-primary rounded-lg ${className}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-2">
          <span className="text-lg">💰</span>
          <h3 className="text-text-primary font-semibold">预估成本</h3>
        </div>
        <div className={`px-2 py-1 rounded text-xs font-medium ${costLevel.bgColor} ${costLevel.color}`}>
          {costLevel.label}
        </div>
      </div>

      {/* 总成本 */}
      <div className="mb-4">
        <div className="text-3xl font-bold text-brand-primary mb-1">
          {formatCost(estimate.totalCost)}
        </div>
        <div className="text-xs text-text-secondary">
          预计 {estimate.totalTokens.toLocaleString()} tokens
        </div>
      </div>

      {/* 成本明细 */}
      <div className="space-y-2 mb-4">
        <div className="flex justify-between text-sm">
          <span className="text-text-secondary">视频分析</span>
          <span className="text-text-primary font-medium">
            {formatCost(estimate.breakdown.videoAnalysis)}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-text-secondary">文案生成</span>
          <span className="text-text-primary font-medium">
            {formatCost(estimate.breakdown.textGeneration)}
          </span>
        </div>
        {estimate.breakdown.tts !== undefined && (
          <div className="flex justify-between text-sm">
            <span className="text-text-secondary">语音合成</span>
            <span className="text-text-primary font-medium">
              {formatCost(estimate.breakdown.tts)}
            </span>
          </div>
        )}
      </div>

      {/* Token明细 */}
      <div className="pt-3 border-t border-border-primary">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <div className="text-text-secondary mb-1">输入 Tokens</div>
            <div className="text-text-primary font-medium">
              {estimate.inputTokens.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-text-secondary mb-1">输出 Tokens</div>
            <div className="text-text-primary font-medium">
              {estimate.outputTokens.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* 提示信息 */}
      {estimate.totalCost === 0 && (
        <div className="mt-3 p-2 bg-accent-success/10 border border-accent-success/30 rounded text-xs text-text-secondary">
          💡 此模型完全免费使用
        </div>
      )}
      
      {estimate.totalCost > 0.1 && (
        <div className="mt-3 p-2 bg-accent-warning/10 border border-accent-warning/30 rounded text-xs text-text-secondary">
          💡 成本较高，建议考虑使用更经济的模型
        </div>
      )}
    </div>
  )
}
