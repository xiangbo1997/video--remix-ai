import { Outlet } from 'react-router-dom'

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gradient mb-2">Video Remix AI</h1>
          <p className="text-text-secondary">智能视频二次剪辑工具</p>
        </div>
        
        <Outlet />
      </div>
    </div>
  )
}
