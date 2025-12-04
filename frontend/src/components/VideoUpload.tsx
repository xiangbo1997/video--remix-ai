import { useState, useRef } from 'react'
import { videoService } from '@/services/video.service'

interface VideoUploadProps {
  onSuccess?: (video: any) => void
  onError?: (error: Error) => void
}

export default function VideoUpload({ onSuccess, onError }: VideoUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = async (file: File) => {
    // 验证文件类型
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska']
    if (!allowedTypes.includes(file.type)) {
      onError?.(new Error('不支持的文件格式，请上传 MP4, MOV, AVI 或 MKV 格式'))
      return
    }

    // 验证文件大小 (2GB)
    const maxSize = 2 * 1024 * 1024 * 1024
    if (file.size > maxSize) {
      onError?.(new Error('文件大小超过 2GB 限制'))
      return
    }

    setUploading(true)
    setProgress(0)

    try {
      const video = await videoService.uploadVideo(file, (progressData) => {
        setProgress(progressData.percentage)
      })

      setUploading(false)
      setProgress(0)
      onSuccess?.(video)
    } catch (error: any) {
      setUploading(false)
      setProgress(0)
      onError?.(error)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    const file = e.dataTransfer.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleClick = (e: React.MouseEvent) => {
    if (!uploading) {
      fileInputRef.current?.click()
    }
  }

  const handleButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    handleClick(e)
  }

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/x-msvideo,video/x-matroska"
        onChange={handleFileChange}
        className="hidden"
        data-testid="video-file-input"
      />

      <div
        onClick={handleClick}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${
          dragActive
            ? 'border-brand-primary bg-brand-primary/10 cursor-pointer'
            : uploading
            ? 'border-border-primary bg-bg-primary cursor-not-allowed'
            : 'border-border-primary hover:border-brand-primary hover:bg-brand-primary/5 cursor-pointer'
        }`}
      >
        {uploading ? (
          <div>
            <div className="text-5xl mb-4">⏳</div>
            <div className="text-text-primary font-semibold mb-2">上传中...</div>
            <div className="w-full max-w-md mx-auto bg-bg-primary rounded-full h-3 mb-2">
              <div
                className="bg-gradient-brand h-3 rounded-full transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="text-text-secondary text-sm">{progress}%</div>
          </div>
        ) : (
          <div>
            <div className="text-6xl mb-4">📤</div>
            <div className="text-text-primary font-semibold text-lg mb-2">
              点击或拖拽上传视频
            </div>
            <div className="text-text-secondary text-sm mb-4">
              支持 MP4, MOV, AVI, MKV 格式，最大 2GB
            </div>
            <button 
              onClick={handleButtonClick}
              className="px-6 py-2 bg-gradient-brand text-white rounded-lg hover:opacity-90 transition-opacity"
              data-testid="select-file-button"
            >
              选择文件
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
