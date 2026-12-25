import { useState } from 'react'
import SheetHead from './SheetHead.tsx'
import { signInWithEmail, signUpWithEmail, type AuthUser } from '../auth.ts'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (user: AuthUser) => void
}

export default function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      let user: AuthUser
      if (mode === 'login') {
        user = await signInWithEmail(email, password)
      } else {
        user = await signUpWithEmail(email, password)
      }
      onSuccess?.(user)
      onClose()
    } catch (err) {
      setError((err as Error).message || 'Đã xảy ra lỗi, vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="sheetbg" onClick={() => !loading && onClose()} style={{ zIndex: 9999 }}>
      <form className="sheet dl" onClick={e => e.stopPropagation()} onSubmit={handleSubmit}>
        <SheetHead title={mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'} onClose={() => !loading && onClose()} />
        <div className="seg">
          {(['login', 'register'] as const).map(m => (
            <button
              key={m}
              type="button"
              className={mode === m ? 'on' : ''}
              onClick={() => {
                setMode(m)
                setError(null)
              }}
            >
              {m === 'login' ? 'Đăng nhập' : 'Đăng ký'}
            </button>
          ))}
        </div>
        <p className="mut" style={{ fontSize: 14, margin: '0 4px 12px' }}>
          {mode === 'login' ? 'Dữ liệu tự đồng bộ trên mọi điện thoại và máy tính.' : 'Dành cho bạn hoặc người nhà dùng chung app.'}
        </p>
        <div className="card dl-rows">
          <label className="dl-row">
            <span className="lb">Email</span>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
          </label>
          <label className="dl-row">
            <span className="lb">Mật khẩu</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Từ 6 ký tự' : '••••••••'}
            />
          </label>
        </div>
        <button type="button" className="ov-link dl-full mut" disabled={loading} onClick={onClose}>
          Dùng thử không cần tài khoản
        </button>
        <div className="dl-foot">
          {error && <p className="exp" role="alert">{error}</p>}
          <button type="submit" className="btn pri" disabled={loading}>
            {loading ? 'Đang kết nối…' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
          </button>
        </div>
      </form>
    </div>
  )
}
