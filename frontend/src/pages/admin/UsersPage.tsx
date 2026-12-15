import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { adminApi, type UserInfo } from '@/api/client'
import { formatDate, generateRandomPassword, isAutoCreatedUser, MIN_PASSWORD_LENGTH } from '@/lib/utils'

/** 用户管理页 — 表格列表 + 启用/禁用 + 重置密码操作。 */
export default function UsersPage() {
  const [users, setUsers] = useState<UserInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [keyword, setKeyword] = useState('')

  const [resetTarget, setResetTarget] = useState<UserInfo | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState('')
  const [resetDone, setResetDone] = useState(false)

  const fetchUsers = async () => {
    try {
      setError('')
      const res = await adminApi.listUsers()
      setUsers(res.data)
    } catch {
      setError('加载用户列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchUsers() }, [])

  /* 用户列表一次全量加载，搜索在前端按用户名、单位即时过滤（不区分大小写） */
  const trimmedKeyword = keyword.trim().toLowerCase()
  const filteredUsers = trimmedKeyword
    ? users.filter((u) =>
        (u.username ?? '').toLowerCase().includes(trimmedKeyword)
        || (u.organization ?? '').toLowerCase().includes(trimmedKeyword))
    : users

  const openResetDialog = (u: UserInfo) => {
    setResetTarget(u)
    setNewPassword('')
    setResetError('')
    setResetting(false)
    setResetDone(false)
  }

  const handleReset = async () => {
    if (!resetTarget) return
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setResetError(`密码长度不能少于 ${MIN_PASSWORD_LENGTH} 位`)
      return
    }
    setResetError('')
    setResetting(true)
    try {
      await adminApi.resetUserPassword(resetTarget.user_id, newPassword)
      setResetDone(true)
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      setResetError(typeof detail === 'string' ? detail : '重置失败，请重试')
    } finally {
      setResetting(false)
    }
  }

  const inputStyle = {
    background: 'var(--bg-input)', border: `1px solid var(--border-input)`, color: 'var(--text-primary)',
  } as React.CSSProperties

  const toggleStatus = async (userId: string, current: string) => {
    const newStatus = current === 'active' ? 'disabled' : 'active'
    try {
      await adminApi.updateUserStatus(userId, newStatus)
      fetchUsers()
    } catch {
      setError('操作失败，请重试')
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-8 py-10 w-full">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {/* 页头 */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-8">
            <h2 className="text-lg font-light tracking-[3px] transition-colors duration-300"
                style={{ color: 'var(--text-primary)' }}>
              用户管理
            </h2>
            <div className="flex gap-6">
              <span className="text-[13px] pb-2 border-b"
                    style={{ color: 'var(--accent-blue-text)', borderColor: 'rgba(59,130,246,0.25)' }}>
                用户列表
              </span>
              <Link
                to="/admin/invites"
                className="text-[13px] pb-2 transition-colors duration-200"
                style={{ color: 'var(--text-muted)' }}
                onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
                onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
              >
                邀请码管理
              </Link>
              <Link
                to="/admin/feedback"
                className="text-[13px] pb-2 transition-colors duration-200"
                style={{ color: 'var(--text-muted)' }}
                onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
                onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
              >
                反馈管理
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {/* 搜索 */}
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索用户名或单位"
              className="w-56 rounded-lg px-3.5 py-2 text-xs focus:outline-none transition-all duration-200 placeholder:text-[var(--text-muted)] placeholder:opacity-70"
              style={inputStyle}
              onFocus={(e) => e.currentTarget.style.borderColor = 'var(--border-focus)'}
              onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border-input)'}
            />
            <span className="text-[11px] whitespace-nowrap" style={{ color: 'var(--text-muted)', opacity: 0.8 }}>
              {!loading && (trimmedKeyword ? `${filteredUsers.length} / 共 ${users.length} 个用户` : `共 ${users.length} 个用户`)}
            </span>
          </div>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="mb-4 text-xs rounded-lg px-4 py-2.5"
               style={{ color: 'var(--danger)', background: 'var(--danger-bg)', border: `1px solid var(--danger-border)` }}>
            {error}
          </div>
        )}

        {/* 表格 */}
        <div className="rounded-xl overflow-hidden transition-colors duration-300"
             style={{ background: 'var(--bg-surface)', border: `1px solid var(--border-subtle)` }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--border-subtle)`, color: 'var(--text-muted)' }}
                  className="text-xs">
                <Th>用户名</Th><Th>角色</Th><Th>单位</Th><Th>状态</Th><Th>创建时间</Th><Th>操作</Th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-3.5 h-3.5 border-2 rounded-full animate-spin"
                           style={{ borderColor: 'var(--spinner-track)', borderTopColor: 'var(--spinner-accent)' }} />
                      加载中...
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {trimmedKeyword ? '没有匹配的用户' : '暂无用户'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.user_id}
                      className="transition-colors duration-150"
                      style={{ borderBottom: `1px solid var(--border-subtle)`, color: 'var(--text-secondary)' }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                    <Td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{u.username}</Td>
                    <Td>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full font-medium"
                            style={{ background: u.role === 'admin' ? 'var(--bg-badge-admin)' : 'var(--bg-badge)',
                                     color: u.role === 'admin' ? 'var(--accent-blue-text)' : 'var(--text-muted)' }}>
                        {u.role === 'admin' ? '管理员' : '用户'}
                      </span>
                    </Td>
                    <Td style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                      {u.organization || '—'}
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 text-xs"
                            style={{ color: u.status === 'active' ? 'var(--success)' : 'var(--danger)' }}>
                        <span className="w-1.5 h-1.5 rounded-full"
                              style={{ background: u.status === 'active' ? 'var(--success)' : 'var(--danger)' }} />
                        {u.status === 'active' ? '正常' : '已禁用'}
                      </span>
                    </Td>
                    <Td style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                      {u.created_at ? formatDate(u.created_at) : '—'}
                    </Td>
                    <Td>
                      {u.role === 'admin' ? (
                        <span className="text-xs" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>—</span>
                      ) : isAutoCreatedUser(u) ? (
                        /* Plane 自动创建的账号没有可用密码，只通过 Plane 使用，不提供重置 */
                        <span className="text-xs" title="Plane 自动创建的账号通过 Plane 使用，无需密码"
                              style={{ color: 'var(--text-muted)', opacity: 0.5 }}>—</span>
                      ) : (
                        <button
                          onClick={() => openResetDialog(u)}
                          className="text-xs tracking-wide transition-colors duration-200"
                          style={{ color: 'var(--accent-blue-text)' }}
                          onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                          onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                        >
                          重置密码
                        </button>
                      )}
                      {u.role !== 'admin' && (
                        <button
                          onClick={() => toggleStatus(u.user_id, u.status)}
                          className="ml-4 text-xs tracking-wide transition-colors duration-200"
                          style={{ color: u.status === 'active' ? 'var(--danger)' : 'var(--success)' }}
                          onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                          onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                        >
                          {u.status === 'active' ? '禁用' : '启用'}
                        </button>
                      )}
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* 重置密码弹窗 */}
      <AnimatePresence>
        {resetTarget && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
            onClick={() => setResetTarget(null)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-[400px] rounded-2xl p-8 shadow-2xl transition-colors duration-300"
              style={{ background: 'var(--bg-surface-elevated)', border: `1px solid var(--border-default)` }}
              onClick={(e) => e.stopPropagation()}>
              <h3 className="text-base font-light tracking-[2px] mb-6 transition-colors duration-300"
                  style={{ color: 'var(--text-primary)' }}>重置密码</h3>

              {resetDone ? (
                <div className="space-y-4">
                  <div className="rounded-xl p-4"
                       style={{ background: 'rgba(16,185,129,0.04)', border: '1px solid rgba(16,185,129,0.12)' }}>
                    <div className="text-[10px] mb-1.5 tracking-wide" style={{ color: 'var(--text-muted)' }}>
                      「{resetTarget.username}」的新密码（请复制并线下告知用户）
                    </div>
                    <code className="text-sm break-all font-mono" style={{ color: 'var(--accent-green-text)' }}>{newPassword}</code>
                  </div>
                  <button onClick={() => setResetTarget(null)}
                    className="w-full rounded-lg py-2.5 text-xs transition-colors duration-200"
                    style={{ color: 'var(--text-secondary)', border: `1px solid var(--border-default)` }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>关闭</button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    正在为 <span style={{ color: 'var(--text-primary)' }}>{resetTarget.username}</span> 设置新密码
                  </div>
                  {/* 新密码：明文显示，便于直接复制后告知用户 */}
                  <div>
                    <label className="text-[10px] mb-1.5 block tracking-wide" style={{ color: 'var(--text-muted)' }}>新密码</label>
                    <div className="flex gap-2">
                      <input type="text" value={newPassword} autoComplete="off" spellCheck={false}
                        onChange={(e) => setNewPassword(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !resetting) handleReset() }}
                        placeholder={`至少 ${MIN_PASSWORD_LENGTH} 位`}
                        className="flex-1 min-w-0 rounded-lg px-3.5 py-2.5 text-sm font-mono focus:outline-none transition-all duration-200"
                        style={inputStyle} />
                      <button onClick={() => { setNewPassword(generateRandomPassword()); setResetError('') }}
                        className="shrink-0 rounded-lg px-3 py-2.5 text-xs transition-colors duration-200"
                        style={{ color: 'var(--text-secondary)', border: `1px solid var(--border-default)` }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>随机生成</button>
                    </div>
                  </div>
                  {resetError && (
                    <div className="text-xs rounded-lg px-3 py-2"
                         style={{ color: 'var(--danger)', background: 'var(--danger-bg)', border: `1px solid var(--danger-border)` }}>
                      {resetError}
                    </div>
                  )}
                  <div className="flex gap-3 pt-1">
                    <button onClick={() => setResetTarget(null)}
                      className="flex-1 rounded-lg py-2.5 text-xs transition-colors duration-200"
                      style={{ color: 'var(--text-muted)', border: `1px solid var(--border-default)` }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>取消</button>
                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                      onClick={handleReset} disabled={resetting}
                      className="flex-1 rounded-lg py-2.5 text-xs text-white tracking-wide transition-all duration-200
                                 disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{ background: 'rgba(139,92,246,0.20)', border: '1px solid rgba(139,92,246,0.25)' }}
                      onMouseEnter={(e) => { if (!resetting) e.currentTarget.style.background = 'rgba(139,92,246,0.28)' }}
                      onMouseLeave={(e) => { if (!resetting) e.currentTarget.style.background = 'rgba(139,92,246,0.20)' }}>
                      {resetting ? '重置中...' : '确认重置'}
                    </motion.button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="text-left font-normal px-6 py-3.5 tracking-wide">{children}</th>
}
function Td({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <td className="px-6 py-3.5" style={style}>{children}</td>
}
