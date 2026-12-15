import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { authApi } from '@/api/client'
import { MIN_PASSWORD_LENGTH } from '@/lib/utils'

interface Props {
  open: boolean
  onClose: () => void
}

/** 修改密码弹窗 — 输入原密码与新密码，修改成功后展示结果。 */
export default function ChangePasswordDialog({ open, onClose }: Props) {
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  /* 每次打开时重置表单 */
  useEffect(() => {
    if (open) {
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setError('')
      setSubmitting(false)
      setDone(false)
    }
  }, [open])

  const inputStyle = {
    background: 'var(--bg-input)', border: `1px solid var(--border-input)`, color: 'var(--text-primary)',
  } as React.CSSProperties

  const handleSubmit = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      setError('请填写所有字段')
      return
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`新密码长度不能少于 ${MIN_PASSWORD_LENGTH} 位`)
      return
    }
    if (newPassword !== confirmPassword) {
      setError('两次输入的新密码不一致')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await authApi.changePassword({ old_password: oldPassword, new_password: newPassword })
      setDone(true)
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      setError(typeof detail === 'string' ? detail : '修改失败，请重试')
    } finally {
      setSubmitting(false)
    }
  }

  /* 顶栏带 backdrop-filter，会成为 fixed 定位的容器，因此弹窗通过 Portal 挂到 body 上全屏居中 */
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 overflow-y-auto bg-black/40 backdrop-blur-sm"
          onClick={onClose}>
          {/* 遮罩层可滚动：窗口比弹窗矮时上下留出边距并允许滚动，避免内容被裁掉 */}
          <div className="min-h-full flex items-center justify-center px-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-[400px] my-4 rounded-2xl p-8 shadow-2xl transition-colors duration-300"
            style={{ background: 'var(--bg-surface-elevated)', border: `1px solid var(--border-default)` }}
            onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-light tracking-[2px] mb-6 transition-colors duration-300"
                style={{ color: 'var(--text-primary)' }}>修改密码</h3>

            {done ? (
              <div className="space-y-4">
                <div className="rounded-xl p-4"
                     style={{ background: 'rgba(16,185,129,0.04)', border: '1px solid rgba(16,185,129,0.12)' }}>
                  <div className="text-xs" style={{ color: 'var(--accent-green-text)' }}>密码修改成功</div>
                </div>
                <button onClick={onClose}
                  className="w-full rounded-lg py-2.5 text-xs transition-colors duration-200"
                  style={{ color: 'var(--text-secondary)', border: `1px solid var(--border-default)` }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>完成</button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* 原密码 */}
                <div>
                  <label className="text-[10px] mb-1.5 block tracking-wide" style={{ color: 'var(--text-muted)' }}>原密码</label>
                  <input type="password" value={oldPassword} autoComplete="current-password"
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="请输入原密码"
                    className="w-full rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all duration-200"
                    style={inputStyle} />
                </div>
                {/* 新密码 */}
                <div>
                  <label className="text-[10px] mb-1.5 block tracking-wide" style={{ color: 'var(--text-muted)' }}>新密码</label>
                  <input type="password" value={newPassword} autoComplete="new-password"
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={`至少 ${MIN_PASSWORD_LENGTH} 位`}
                    className="w-full rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all duration-200"
                    style={inputStyle} />
                </div>
                {/* 确认新密码 */}
                <div>
                  <label className="text-[10px] mb-1.5 block tracking-wide" style={{ color: 'var(--text-muted)' }}>确认新密码</label>
                  <input type="password" value={confirmPassword} autoComplete="new-password"
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !submitting) handleSubmit() }}
                    placeholder="请再次输入新密码"
                    className="w-full rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all duration-200"
                    style={inputStyle} />
                </div>
                {error && (
                  <div className="text-xs rounded-lg px-3 py-2"
                       style={{ color: 'var(--danger)', background: 'var(--danger-bg)', border: `1px solid var(--danger-border)` }}>
                    {error}
                  </div>
                )}
                <div className="flex gap-3 pt-1">
                  <button onClick={onClose}
                    className="flex-1 rounded-lg py-2.5 text-xs transition-colors duration-200"
                    style={{ color: 'var(--text-muted)', border: `1px solid var(--border-default)` }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>取消</button>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                    onClick={handleSubmit} disabled={submitting}
                    className="flex-1 rounded-lg py-2.5 text-xs text-white tracking-wide transition-all duration-200
                               disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ background: 'rgba(139,92,246,0.20)', border: '1px solid rgba(139,92,246,0.25)' }}
                    onMouseEnter={(e) => { if (!submitting) e.currentTarget.style.background = 'rgba(139,92,246,0.28)' }}
                    onMouseLeave={(e) => { if (!submitting) e.currentTarget.style.background = 'rgba(139,92,246,0.20)' }}>
                    {submitting ? '提交中...' : '确认修改'}
                  </motion.button>
                </div>
              </div>
            )}
          </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
