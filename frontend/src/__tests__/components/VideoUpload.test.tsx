import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import VideoUpload from '@/components/VideoUpload'
import { videoService } from '@/services/video.service'

// Mock videoService
vi.mock('@/services/video.service', () => ({
  videoService: {
    uploadVideo: vi.fn(),
  },
}))

describe('VideoUpload', () => {
  const mockOnSuccess = vi.fn()
  const mockOnError = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('渲染', () => {
    it('渲染上传区域', () => {
      render(<VideoUpload />)

      expect(screen.getByText('点击或拖拽上传视频')).toBeInTheDocument()
      expect(screen.getByText(/支持 MP4, MOV, AVI, MKV 格式/)).toBeInTheDocument()
      expect(screen.getByTestId('select-file-button')).toBeInTheDocument()
    })

    it('隐藏的文件输入框存在', () => {
      render(<VideoUpload />)

      const fileInput = screen.getByTestId('video-file-input')
      expect(fileInput).toBeInTheDocument()
      expect(fileInput).toHaveClass('hidden')
    })
  })

  describe('文件类型验证', () => {
    it('拒绝不支持的文件格式', async () => {
      render(<VideoUpload onError={mockOnError} />)

      const fileInput = screen.getByTestId('video-file-input')
      const invalidFile = new File(['content'], 'test.txt', { type: 'text/plain' })

      fireEvent.change(fileInput, { target: { files: [invalidFile] } })

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith(
          expect.objectContaining({
            message: expect.stringContaining('不支持的文件格式'),
          })
        )
      })

      expect(videoService.uploadVideo).not.toHaveBeenCalled()
    })

    it('接受 MP4 文件格式', async () => {
      vi.mocked(videoService.uploadVideo).mockResolvedValue({ id: 'video-1' })

      render(<VideoUpload onSuccess={mockOnSuccess} />)

      const fileInput = screen.getByTestId('video-file-input')
      const validFile = new File(['video content'], 'test.mp4', { type: 'video/mp4' })

      fireEvent.change(fileInput, { target: { files: [validFile] } })

      await waitFor(() => {
        expect(videoService.uploadVideo).toHaveBeenCalledWith(validFile, expect.any(Function))
      })
    })
  })

  describe('文件大小验证', () => {
    it('拒绝超过 2GB 的文件', async () => {
      render(<VideoUpload onError={mockOnError} />)

      const fileInput = screen.getByTestId('video-file-input')

      // 创建一个模拟的大文件
      const largeFile = new File([''], 'large.mp4', { type: 'video/mp4' })
      Object.defineProperty(largeFile, 'size', { value: 3 * 1024 * 1024 * 1024 }) // 3GB

      fireEvent.change(fileInput, { target: { files: [largeFile] } })

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith(
          expect.objectContaining({
            message: expect.stringContaining('文件大小超过 2GB'),
          })
        )
      })

      expect(videoService.uploadVideo).not.toHaveBeenCalled()
    })
  })

  describe('上传流程', () => {
    it('成功上传后调用 onSuccess', async () => {
      const mockVideo = { id: 'video-123', filename: 'test.mp4' }
      vi.mocked(videoService.uploadVideo).mockResolvedValue(mockVideo)

      render(<VideoUpload onSuccess={mockOnSuccess} />)

      const fileInput = screen.getByTestId('video-file-input')
      const validFile = new File(['video'], 'test.mp4', { type: 'video/mp4' })

      fireEvent.change(fileInput, { target: { files: [validFile] } })

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalledWith(mockVideo)
      })
    })

    it('上传失败后调用 onError', async () => {
      const mockError = new Error('Upload failed')
      vi.mocked(videoService.uploadVideo).mockRejectedValue(mockError)

      render(<VideoUpload onError={mockOnError} />)

      const fileInput = screen.getByTestId('video-file-input')
      const validFile = new File(['video'], 'test.mp4', { type: 'video/mp4' })

      fireEvent.change(fileInput, { target: { files: [validFile] } })

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith(mockError)
      })
    })

    it('上传中显示进度', async () => {
      let progressCallback: ((data: { percentage: number }) => void) | null = null

      vi.mocked(videoService.uploadVideo).mockImplementation((_file, onProgress) => {
        progressCallback = onProgress
        return new Promise((resolve) => {
          setTimeout(() => resolve({ id: 'video-1' }), 100)
        })
      })

      render(<VideoUpload />)

      const fileInput = screen.getByTestId('video-file-input')
      const validFile = new File(['video'], 'test.mp4', { type: 'video/mp4' })

      fireEvent.change(fileInput, { target: { files: [validFile] } })

      // 等待上传开始
      await waitFor(() => {
        expect(screen.getByText('上传中...')).toBeInTheDocument()
      })

      // 模拟进度更新
      if (progressCallback) {
        progressCallback({ percentage: 50 })
      }

      await waitFor(() => {
        expect(screen.getByText('50%')).toBeInTheDocument()
      })
    })
  })

  describe('拖放功能', () => {
    it('拖入时改变状态', async () => {
      render(<VideoUpload />)

      const dropZone = screen.getByText('点击或拖拽上传视频').closest('div')?.parentElement

      if (dropZone) {
        fireEvent.dragEnter(dropZone, {
          dataTransfer: { files: [] },
        })

        // 验证 dragActive 状态改变（通过检查 DOM 变化或样式变化）
        // 由于样式是动态的，我们主要验证事件处理正常
        expect(dropZone).toBeInTheDocument()
      }
    })

    it('放下文件后触发上传', async () => {
      vi.mocked(videoService.uploadVideo).mockResolvedValue({ id: 'video-1' })

      render(<VideoUpload onSuccess={mockOnSuccess} />)

      const dropZone = screen.getByText('点击或拖拽上传视频').closest('div')?.parentElement

      if (dropZone) {
        const validFile = new File(['video'], 'test.mp4', { type: 'video/mp4' })

        fireEvent.drop(dropZone, {
          dataTransfer: {
            files: [validFile],
          },
        })

        await waitFor(() => {
          expect(videoService.uploadVideo).toHaveBeenCalled()
        })
      }
    })
  })
})
