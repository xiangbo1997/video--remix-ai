/**
 * 错误边界组件
 * 捕获子组件的 JavaScript 错误，显示友好的错误界面
 */

import { Component, ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
  onError?: (error: Error, errorInfo: ErrorInfo) => void
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    }
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo })

    // 调用自定义错误处理
    this.props.onError?.(error, errorInfo)

    // 在开发环境打印错误
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught an error:', error, errorInfo)
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
  }

  render() {
    if (this.state.hasError) {
      // 如果提供了自定义 fallback，使用它
      if (this.props.fallback) {
        return this.props.fallback
      }

      // 默认错误界面
      return (
        <div className="min-h-[400px] flex items-center justify-center p-8">
          <div className="text-center max-w-md">
            <div className="text-6xl mb-4">😵</div>
            <h2 className="text-xl font-bold text-text-primary mb-2">
              出错了
            </h2>
            <p className="text-text-secondary mb-6">
              页面遇到了一些问题，请尝试刷新页面或返回首页。
            </p>

            {import.meta.env.DEV && this.state.error && (
              <details className="mb-6 text-left">
                <summary className="cursor-pointer text-text-secondary text-sm mb-2">
                  查看错误详情
                </summary>
                <pre className="bg-bg-tertiary p-4 rounded-lg text-xs text-accent-error overflow-auto max-h-40">
                  {this.state.error.toString()}
                  {this.state.errorInfo?.componentStack}
                </pre>
              </details>
            )}

            <div className="flex gap-4 justify-center">
              <button
                onClick={this.handleRetry}
                className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
              >
                重试
              </button>
              <button
                onClick={() => window.location.href = '/'}
                className="px-6 py-2 border border-border-primary text-text-primary rounded-lg hover:bg-bg-tertiary transition-colors"
              >
                返回首页
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

// 页面级错误边界 - 带有更完整的错误界面
export function PageErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary
      fallback={
        <div className="min-h-screen bg-bg-primary flex items-center justify-center p-8">
          <div className="text-center max-w-lg">
            <div className="text-8xl mb-6">🔧</div>
            <h1 className="text-2xl font-bold text-text-primary mb-4">
              页面加载失败
            </h1>
            <p className="text-text-secondary mb-8">
              抱歉，页面遇到了技术问题。我们的团队已收到通知，正在努力修复中。
            </p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="px-8 py-3 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
              >
                刷新页面
              </button>
              <button
                onClick={() => window.location.href = '/'}
                className="px-8 py-3 border border-border-primary text-text-primary rounded-lg hover:bg-bg-tertiary transition-colors"
              >
                返回首页
              </button>
            </div>
          </div>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  )
}
