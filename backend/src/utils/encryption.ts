import crypto from 'crypto'
import { logger } from './logger'

/**
 * 加密工具类
 * 用于敏感数据（如 API 密钥）的加密存储
 */

// 从环境变量获取加密密钥，如果没有则生成一个默认密钥（生产环境必须配置）
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'video-remix-ai-default-key-32ch'
const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 16
const AUTH_TAG_LENGTH = 16

/**
 * 确保密钥长度为 32 字节（256 位）
 */
function getKey(): Buffer {
  const key = crypto.createHash('sha256').update(ENCRYPTION_KEY).digest()
  return key
}

/**
 * 加密字符串
 * @param text 要加密的明文
 * @returns 加密后的字符串（格式：iv:authTag:encrypted）
 */
export function encrypt(text: string): string {
  if (!text) return ''

  try {
    const iv = crypto.randomBytes(IV_LENGTH)
    const key = getKey()

    const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
    let encrypted = cipher.update(text, 'utf8', 'hex')
    encrypted += cipher.final('hex')

    const authTag = cipher.getAuthTag()

    // 返回格式：iv:authTag:encrypted
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`
  } catch (error: any) {
    logger.error('Encryption failed:', error.message)
    throw new Error('加密失败')
  }
}

/**
 * 解密字符串
 * @param encryptedText 加密的字符串（格式：iv:authTag:encrypted）
 * @returns 解密后的明文
 */
export function decrypt(encryptedText: string): string {
  if (!encryptedText) return ''

  // 如果不是加密格式，直接返回（兼容旧数据）
  if (!encryptedText.includes(':')) {
    return encryptedText
  }

  try {
    const parts = encryptedText.split(':')
    if (parts.length !== 3) {
      // 格式不正确，可能是旧的明文数据
      return encryptedText
    }

    const iv = Buffer.from(parts[0], 'hex')
    const authTag = Buffer.from(parts[1], 'hex')
    const encrypted = parts[2]
    const key = getKey()

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
    decipher.setAuthTag(authTag)

    let decrypted = decipher.update(encrypted, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  } catch (error: any) {
    logger.error('Decryption failed:', error.message)
    // 解密失败，可能是旧的明文数据
    return encryptedText
  }
}

/**
 * 检查字符串是否已加密
 */
export function isEncrypted(text: string): boolean {
  if (!text) return false
  const parts = text.split(':')
  return parts.length === 3 &&
         parts[0].length === IV_LENGTH * 2 &&
         parts[1].length === AUTH_TAG_LENGTH * 2
}

/**
 * 掩码显示敏感信息（只显示前后几个字符）
 */
export function maskSensitive(text: string, showChars: number = 4): string {
  if (!text) return ''
  if (text.length <= showChars * 2) {
    return '*'.repeat(text.length)
  }
  const start = text.substring(0, showChars)
  const end = text.substring(text.length - showChars)
  const middle = '*'.repeat(Math.min(text.length - showChars * 2, 10))
  return `${start}${middle}${end}`
}
