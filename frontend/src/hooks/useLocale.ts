/**
 * 本地化 Hook
 * 封装 i18n 相关功能，提供便捷的语言切换和格式化方法
 */

import { useTranslation } from 'react-i18next'
import { useCallback } from 'react'
import { supportedLanguages, SupportedLanguage } from '@/i18n'

export function useLocale() {
  const { t, i18n } = useTranslation()

  // 当前语言
  const currentLanguage = i18n.language as SupportedLanguage

  // 当前语言信息
  const currentLanguageInfo = supportedLanguages.find(
    (lang) => lang.code === currentLanguage
  ) || supportedLanguages[0]

  // 切换语言
  const changeLanguage = useCallback(
    (langCode: SupportedLanguage) => {
      i18n.changeLanguage(langCode)
    },
    [i18n]
  )

  // 格式化日期
  const formatDate = useCallback(
    (date: Date | string | number, options?: Intl.DateTimeFormatOptions) => {
      const d = new Date(date)
      const locale = currentLanguage === 'zh-CN' ? 'zh-CN' : 'en-US'
      return d.toLocaleDateString(locale, options)
    },
    [currentLanguage]
  )

  // 格式化时间
  const formatTime = useCallback(
    (date: Date | string | number, options?: Intl.DateTimeFormatOptions) => {
      const d = new Date(date)
      const locale = currentLanguage === 'zh-CN' ? 'zh-CN' : 'en-US'
      return d.toLocaleTimeString(locale, options)
    },
    [currentLanguage]
  )

  // 格式化日期时间
  const formatDateTime = useCallback(
    (date: Date | string | number, options?: Intl.DateTimeFormatOptions) => {
      const d = new Date(date)
      const locale = currentLanguage === 'zh-CN' ? 'zh-CN' : 'en-US'
      return d.toLocaleString(locale, options)
    },
    [currentLanguage]
  )

  // 格式化数字
  const formatNumber = useCallback(
    (num: number, options?: Intl.NumberFormatOptions) => {
      const locale = currentLanguage === 'zh-CN' ? 'zh-CN' : 'en-US'
      return num.toLocaleString(locale, options)
    },
    [currentLanguage]
  )

  // 格式化货币
  const formatCurrency = useCallback(
    (amount: number, currency = 'CNY') => {
      const locale = currentLanguage === 'zh-CN' ? 'zh-CN' : 'en-US'
      const currencyCode = currentLanguage === 'zh-CN' ? 'CNY' : currency
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currencyCode,
      }).format(amount)
    },
    [currentLanguage]
  )

  // 格式化相对时间
  const formatRelativeTime = useCallback(
    (date: Date | string | number) => {
      const d = new Date(date)
      const now = new Date()
      const diffMs = now.getTime() - d.getTime()
      const diffSec = Math.floor(diffMs / 1000)
      const diffMin = Math.floor(diffSec / 60)
      const diffHour = Math.floor(diffMin / 60)
      const diffDay = Math.floor(diffHour / 24)

      if (currentLanguage === 'zh-CN') {
        if (diffSec < 60) return '刚刚'
        if (diffMin < 60) return `${diffMin}分钟前`
        if (diffHour < 24) return `${diffHour}小时前`
        if (diffDay < 30) return `${diffDay}天前`
        return formatDate(d)
      } else {
        if (diffSec < 60) return 'just now'
        if (diffMin < 60) return `${diffMin} minute${diffMin > 1 ? 's' : ''} ago`
        if (diffHour < 24) return `${diffHour} hour${diffHour > 1 ? 's' : ''} ago`
        if (diffDay < 30) return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`
        return formatDate(d)
      }
    },
    [currentLanguage, formatDate]
  )

  // 格式化文件大小
  const formatFileSize = useCallback(
    (bytes: number) => {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      const size = parseFloat((bytes / Math.pow(k, i)).toFixed(2))
      return `${formatNumber(size)} ${sizes[i]}`
    },
    [formatNumber]
  )

  // 格式化时长
  const formatDuration = useCallback(
    (seconds: number) => {
      const hours = Math.floor(seconds / 3600)
      const mins = Math.floor((seconds % 3600) / 60)
      const secs = Math.floor(seconds % 60)

      if (currentLanguage === 'zh-CN') {
        if (hours > 0) return `${hours}小时${mins}分钟`
        if (mins > 0) return `${mins}分钟${secs}秒`
        return `${secs}秒`
      } else {
        if (hours > 0) return `${hours}h ${mins}m`
        if (mins > 0) return `${mins}m ${secs}s`
        return `${secs}s`
      }
    },
    [currentLanguage]
  )

  return {
    t,
    i18n,
    currentLanguage,
    currentLanguageInfo,
    supportedLanguages,
    changeLanguage,
    formatDate,
    formatTime,
    formatDateTime,
    formatNumber,
    formatCurrency,
    formatRelativeTime,
    formatFileSize,
    formatDuration,
  }
}
