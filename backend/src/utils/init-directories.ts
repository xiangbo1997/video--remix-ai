import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { logger } from './logger'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * 初始化所有必要的目录
 */
export async function initDirectories() {
  const directories = [
    'uploads/videos',
    'uploads/thumbnails',
    'outputs/videos',
    'outputs/thumbnails',
  ]

  for (const dir of directories) {
    const fullPath = path.join(__dirname, '../../', dir)
    try {
      if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true })
        logger.info(`Created directory: ${dir}`)
      }
    } catch (error) {
      logger.error(`Failed to create directory ${dir}:`, error)
    }
  }
}
