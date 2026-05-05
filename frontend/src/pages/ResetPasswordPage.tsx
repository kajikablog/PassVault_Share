import { useState, type FormEvent } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import client from '../api/client'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [step1Sent, setStep1Sent] = useState(false)
  const [step1Error, setStep1Error] = useState('')
  const [step1Loading, setStep1Loading] = useState(false)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [step2Errors, setStep2Errors] = useState<Record<string, string>>({})
  const [step2Error, setStep2Error] = useState('')
  const [step2Done, setStep2Done] = useState(false)
  const [step2Loading, setStep2Loading] = useState(false)

  async function handleRequestReset(e: FormEvent) {
    e.preventDefault()
    setStep1Error('')
    setStep1Loading(true)
    try {
      await client.post('/auth/reset-request')
      setStep1Sent(true)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      setStep1Error(e.response?.data?.detail ?? 'メール送信に失敗しました')
    } finally {
      setStep1Loading(false)
    }
  }

  async function handleConfirmReset(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (newPassword.length < 8) errs.newPassword = '8文字以上にしてください'
    if (newPassword !== confirmPassword) errs.confirmPassword = 'パスワードが一致しません'
    if (Object.keys(errs).length > 0) {
      setStep2Errors(errs)
      return
    }
    setStep2Error('')
    setStep2Loading(true)
    try {
      await client.post('/auth/reset-confirm', { token, new_password: newPassword })
      setStep2Done(true)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      setStep2Error(e.response?.data?.detail ?? 'リセットに失敗しました')
    } finally {
      setStep2Loading(false)
    }
  }

  return (
    <div className="bg-white min-h-screen flex items-center justify-center">
      <div className="w-80">
        <div className="flex items-baseline gap-2 border-b border-slate-300 py-2 mb-6">
          <p className="text-sm font-semibold text-slate-900">PassVault</p>
          <span className="text-xs text-slate-400">パスワードのリセット</span>
        </div>

        {/* Step 2: token あり */}
        {token ? (
          step2Done ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">パスワードを変更しました。</p>
              <Link to="/login" className="text-xs text-blue-600 hover:underline">
                ログインへ
              </Link>
            </div>
          ) : (
            <form onSubmit={handleConfirmReset}>
              <div className="space-y-1.5">
                <div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 w-32 text-right shrink-0">
                      新パスワード
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value)
                        setStep2Errors((s) => ({ ...s, newPassword: '' }))
                      }}
                      className={`border rounded px-2 py-1 text-xs w-48 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                        step2Errors.newPassword ? 'border-red-400' : 'border-slate-300'
                      }`}
                    />
                  </div>
                  {step2Errors.newPassword && (
                    <div className="flex gap-2 mt-0.5">
                      <div className="w-32 shrink-0" />
                      <p className="text-xs text-red-500">{step2Errors.newPassword}</p>
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 w-32 text-right shrink-0">
                      確認
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value)
                        setStep2Errors((s) => ({ ...s, confirmPassword: '' }))
                      }}
                      className={`border rounded px-2 py-1 text-xs w-48 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                        step2Errors.confirmPassword ? 'border-red-400' : 'border-slate-300'
                      }`}
                    />
                  </div>
                  {step2Errors.confirmPassword && (
                    <div className="flex gap-2 mt-0.5">
                      <div className="w-32 shrink-0" />
                      <p className="text-xs text-red-500">{step2Errors.confirmPassword}</p>
                    </div>
                  )}
                </div>
                {step2Error && (
                  <div className="flex gap-2">
                    <div className="w-32 shrink-0" />
                    <p className="text-xs text-red-500">{step2Error}</p>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <div className="w-32 shrink-0" />
                  <button
                    type="submit"
                    disabled={step2Loading}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors disabled:opacity-50"
                  >
                    パスワードを変更
                  </button>
                </div>
              </div>
            </form>
          )
        ) : (
          /* Step 1: メール送信 */
          step1Sent ? (
            <div className="space-y-2">
              <p className="text-xs text-slate-600">リセットメールを送信しました。メールのリンクをクリックしてください。</p>
              <Link to="/login" className="text-xs text-blue-600 hover:underline">
                ログインへ戻る
              </Link>
            </div>
          ) : (
            <form onSubmit={handleRequestReset}>
              <div className="space-y-1.5">
                <p className="text-xs text-slate-600 mb-3">
                  設定済みメールアドレスにリセットリンクを送信します。
                </p>
                {step1Error && <p className="text-xs text-red-500">{step1Error}</p>}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={step1Loading}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors disabled:opacity-50"
                  >
                    リセットメールを送信
                  </button>
                  <Link to="/login" className="text-xs text-blue-600 hover:underline">
                    キャンセル
                  </Link>
                </div>
              </div>
            </form>
          )
        )}
      </div>
    </div>
  )
}
