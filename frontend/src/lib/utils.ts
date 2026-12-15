import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** 合并 className，支持条件类和 Tailwind 冲突去重。 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Plane 自动创建的临时账号所带的单位名称。 */
export const AUTO_CREATED_ORGANIZATION = 'Plane 自动创建'

/** 新密码的最小长度（与后端保持一致）。 */
export const MIN_PASSWORD_LENGTH = 6

/** 随机密码使用的字符集，去掉了易混淆的 0/O、1/l/I。 */
const RANDOM_PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'

/** 判断用户是否为 Plane 自动创建的临时账号（这类账号只通过 Plane 使用，没有可用密码）。 */
export function isAutoCreatedUser(user: { organization?: string } | null | undefined): boolean {
  return user?.organization === AUTO_CREATED_ORGANIZATION
}

/** 生成指定长度的随机密码。 */
export function generateRandomPassword(length = 12): string {
  const values = new Uint32Array(length)
  crypto.getRandomValues(values)
  return Array.from(values, (v) => RANDOM_PASSWORD_CHARS[v % RANDOM_PASSWORD_CHARS.length]).join('')
}

/** 格式化 ISO 日期字符串为中文日期。 */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

/** 格式化 ISO 日期字符串为 "YYYY-MM-DD HH:mm"。 */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 获取邀请码状态的中文显示。 */
export function inviteStatusLabel(status: string): string {
  switch (status) {
    case 'active': return '有效'
    case 'disabled': return '已禁用'
    case 'expired': return '已过期'
    case 'used_up': return '已用完'
    default: return status
  }
}
