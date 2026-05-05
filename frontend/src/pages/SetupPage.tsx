import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import client from '../api/client'

interface Props {
  onSetupDone: () => void
}

export default function SetupPage({ onSetupDone }: Props) {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    password: '',
    passwordConfirm: '',
    email: '',
    dbPath: '',
    smtpHost: '',
    smtpPort: '587',
    smtpUsername: '',
    smtpPassword: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState('')

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  function validate() {
    const errs: Record<string, string> = {}
    if (!form.password) errs.password = '必須です'
    if (form.password.length < 4) errs.password = '4文字以上にしてください'
    if (form.password !== form.passwordConfirm) errs.passwordConfirm = 'パスワードが一致しません'
    if (!form.email) errs.email = '必須です'
    if (!form.dbPath) errs.dbPath = '必須です'
    return errs
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }
    setLoading(true)
    setApiError('')
    try {
      await client.post('/auth/setup', {
        master_password: form.password,
        email: form.email,
        db_path: form.dbPath,
        smtp_host: form.smtpHost,
        smtp_port: parseInt(form.smtpPort) || 587,
        smtp_username: form.smtpUsername,
        smtp_password: form.smtpPassword,
        smtp_use_tls: true,
      })
      onSetupDone()
      navigate('/login')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      setApiError(e.response?.data?.detail ?? 'セットアップに失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const inputClass = (key: string) =>
    `border rounded px-2 py-1 text-xs w-64 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
      errors[key] ? 'border-red-400' : 'border-slate-300'
    }`

  const fields: Array<{ key: keyof typeof form; label: string; type?: string; required?: boolean }> = [
    { key: 'password', label: 'マスターパスワード', type: 'password', required: true },
    { key: 'passwordConfirm', label: 'パスワード確認', type: 'password', required: true },
    { key: 'email', label: 'メールアドレス', type: 'email', required: true },
    { key: 'dbPath', label: 'DBファイルパス', required: true },
    { key: 'smtpHost', label: 'SMTPホスト' },
    { key: 'smtpPort', label: 'SMTPポート' },
    { key: 'smtpUsername', label: 'SMTPユーザー名' },
    { key: 'smtpPassword', label: 'SMTPパスワード', type: 'password' },
  ]

  const smtpFields: Array<keyof typeof form> = ['smtpHost', 'smtpPort', 'smtpUsername', 'smtpPassword']

  return (
    <div className="bg-white min-h-screen flex items-center justify-center">
      <div className="w-[480px]">
        <div className="flex items-baseline gap-2 border-b border-slate-300 py-2 mb-6">
          <p className="text-sm font-semibold text-slate-900">PassVault</p>
          <span className="text-xs text-slate-400">初回セットアップ</span>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="space-y-1.5">
            {fields.filter((f) => !smtpFields.includes(f.key)).map((f) => (
              <div key={f.key}>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 w-36 text-right shrink-0">
                    {f.label}{f.required && <span className="text-red-400 ml-0.5">*</span>}
                  </label>
                  <input
                    type={f.type ?? 'text'}
                    value={form[f.key]}
                    onChange={(e) => set(f.key, e.target.value)}
                    className={inputClass(f.key)}
                  />
                </div>
                {errors[f.key] && (
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-36 shrink-0" />
                    <p className="text-xs text-red-500">{errors[f.key]}</p>
                  </div>
                )}
              </div>
            ))}

            {/* SMTP セクション */}
            <div className="pt-2 pb-0.5">
              <div className="flex items-center gap-2">
                <div className="w-36 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-slate-600">メール設定（任意）</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    パスワードリセット機能を使う場合のみ設定してください。<br />
                    設定しなくてもアプリは使えます。後から設定画面で変更できます。
                  </p>
                </div>
              </div>
            </div>
            {fields.filter((f) => smtpFields.includes(f.key)).map((f) => (
              <div key={f.key}>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 w-36 text-right shrink-0">
                    {f.label}
                  </label>
                  <input
                    type={f.type ?? 'text'}
                    value={form[f.key]}
                    onChange={(e) => set(f.key, e.target.value)}
                    className={inputClass(f.key)}
                  />
                </div>
                {errors[f.key] && (
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-36 shrink-0" />
                    <p className="text-xs text-red-500">{errors[f.key]}</p>
                  </div>
                )}
              </div>
            ))}
            {apiError && (
              <div className="flex items-center gap-2">
                <div className="w-36 shrink-0" />
                <p className="text-xs text-red-500">{apiError}</p>
              </div>
            )}
            <div className="flex items-center gap-2 pt-1">
              <div className="w-36 shrink-0" />
              <button
                type="submit"
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors disabled:opacity-50"
              >
                セットアップ完了
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
