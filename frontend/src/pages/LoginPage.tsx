import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import client from '../api/client'

interface Props {
  onLogin: () => void
}

export default function LoginPage({ onLogin }: Props) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await client.post('/auth/login', { password })
      onLogin()
    } catch (err: unknown) {
      const e = err as { response?: { status?: number; data?: { detail?: string } } }
      if (e.response?.status === 401) {
        setError('パスワードが正しくありません')
      } else {
        setError(e.response?.data?.detail ?? 'サーバーエラーが発生しました')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white min-h-screen flex items-center justify-center">
      <div className="w-80">
        <div className="flex items-baseline gap-2 border-b border-slate-300 py-2 mb-6">
          <p className="text-sm font-semibold text-slate-900">PassVault</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 w-32 text-right shrink-0">
                マスターパスワード
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`border rounded px-2 py-1 text-xs w-52 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  error ? 'border-red-400' : 'border-slate-300'
                }`}
                autoFocus
              />
            </div>
            {error && (
              <div className="flex items-center gap-2">
                <div className="w-32 shrink-0" />
                <p className="text-xs text-red-500">{error}</p>
              </div>
            )}
            <div className="flex items-center gap-2">
              <div className="w-32 shrink-0" />
              <button
                type="submit"
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors disabled:opacity-50"
              >
                ログイン
              </button>
              <Link
                to="/reset-password"
                className="text-xs text-blue-600 hover:underline"
              >
                パスワードを忘れた方
              </Link>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
