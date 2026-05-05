import { useState, useEffect, type FormEvent } from 'react'
import client from '../api/client'

interface Props {
  onClose: () => void
}

type Tab = 'db' | 'email' | 'security' | 'apikey'

interface Settings {
  db_path: string
  config_dir: string
  email: string
  smtp: {
    host: string
    port: number
    username: string
    use_tls: boolean
  }
}

interface ApiKeyItem {
  id: number
  name: string
  key_prefix: string
  scope: string
  expires_at: string | null
  last_used_at: string | null
  created_at: string
}

export default function SettingsModal({ onClose }: Props) {
  const [tab, setTab] = useState<Tab>('db')
  const [, setSettings] = useState<Settings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveError, setSaveError] = useState('')

  // DB tab
  const [dbPath, setDbPath] = useState('')
  const [configDir, setConfigDir] = useState('')

  // Email tab
  const [emailAddr, setEmailAddr] = useState('')
  const [smtpHost, setSmtpHost] = useState('')
  const [smtpPort, setSmtpPort] = useState('587')
  const [smtpUsername, setSmtpUsername] = useState('')
  const [smtpPassword, setSmtpPassword] = useState('')
  const [smtpUseTls, setSmtpUseTls] = useState(true)

  // Security tab
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [secErrors, setSecErrors] = useState<Record<string, string>>({})

  // APIキー tab
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([])
  const [apiKeysLoading, setApiKeysLoading] = useState(false)
  const [showCreateKeyForm, setShowCreateKeyForm] = useState(false)
  const [newKeyName, setNewKeyName] = useState('')
  const [newKeyScope, setNewKeyScope] = useState<'read' | 'write'>('write')
  const [newKeyExpiresAt, setNewKeyExpiresAt] = useState('')
  const [createdKey, setCreatedKey] = useState<string | null>(null)
  const [keyCopied, setKeyCopied] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        const res = await client.get('/settings')
        const s: Settings = res.data
        setSettings(s)
        setDbPath(s.db_path ?? '')
        setConfigDir(s.config_dir ?? '')
        setEmailAddr(s.email ?? '')
        setSmtpHost(s.smtp?.host ?? '')
        setSmtpPort(String(s.smtp?.port ?? 587))
        setSmtpUsername(s.smtp?.username ?? '')
        // SMTPパスワードはサーバーから返却されないため空のまま
        setSmtpUseTls(s.smtp?.use_tls ?? true)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  async function loadApiKeys() {
    setApiKeysLoading(true)
    try {
      const res = await client.get('/auth/api-keys')
      setApiKeys(res.data)
    } finally {
      setApiKeysLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'apikey') loadApiKeys()
  }, [tab])

  function flashSuccess(msg = '保存しました') {
    setSaveMsg(msg)
    setSaveError('')
    setTimeout(() => setSaveMsg(''), 2500)
  }

  function flashError(msg: string) {
    setSaveError(msg)
    setSaveMsg('')
    setTimeout(() => setSaveError(''), 3000)
  }

  async function saveDb(e: FormEvent) {
    e.preventDefault()
    try {
      await client.put('/settings/db-path', { new_db_path: dbPath })
      flashSuccess()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      flashError(e.response?.data?.detail ?? '保存に失敗しました')
    }
  }

  async function saveConfigDir(e: FormEvent) {
    e.preventDefault()
    try {
      await client.put('/settings/config-dir', { config_dir: configDir })
      flashSuccess('設定保管庫を変更しました')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      flashError(e.response?.data?.detail ?? '保存に失敗しました')
    }
  }

  async function saveSmtp(e: FormEvent) {
    e.preventDefault()
    try {
      await client.put('/settings/smtp', {
        email: emailAddr,
        host: smtpHost,
        port: parseInt(smtpPort),
        username: smtpUsername,
        password: smtpPassword,
        use_tls: smtpUseTls,
      })
      flashSuccess()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      flashError(e.response?.data?.detail ?? '保存に失敗しました')
    }
  }

  async function saveSecurity(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!currentPassword) errs.currentPassword = '必須です'
    if (newPassword.length < 4) errs.newPassword = '4文字以上にしてください'
    if (newPassword !== confirmPassword) errs.confirmPassword = 'パスワードが一致しません'
    if (Object.keys(errs).length > 0) { setSecErrors(errs); return }
    setSecErrors({})
    try {
      await client.put('/settings/master-password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      flashSuccess('パスワードを変更しました')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      flashError(e.response?.data?.detail ?? '変更に失敗しました')
    }
  }

  async function handleCreateKey() {
    if (!newKeyName.trim()) return
    try {
      const res = await client.post('/auth/api-keys', {
        name: newKeyName.trim(),
        scope: newKeyScope,
        expires_at: newKeyExpiresAt ? new Date(newKeyExpiresAt).toISOString() : null,
      })
      setCreatedKey(res.data.key)
      setKeyCopied(false)
      setShowCreateKeyForm(false)
      setNewKeyName('')
      setNewKeyScope('write')
      setNewKeyExpiresAt('')
      await loadApiKeys()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      flashError(e.response?.data?.detail ?? 'APIキーの生成に失敗しました')
    }
  }

  async function handleDeleteKey(id: number) {
    if (!window.confirm('このAPIキーを削除しますか？')) return
    try {
      await client.delete(`/auth/api-keys/${id}`)
      setApiKeys((prev) => prev.filter((k) => k.id !== id))
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } }
      flashError(e.response?.data?.detail ?? '削除に失敗しました')
    }
  }

  async function copyToClipboard(text: string) {
    await navigator.clipboard.writeText(text)
    setKeyCopied(true)
  }

  const tabClass = (t: Tab) =>
    `text-xs px-3 py-1.5 cursor-pointer border-b-2 ${
      tab === t
        ? 'border-blue-600 text-blue-600 font-medium'
        : 'border-transparent text-slate-500 hover:text-slate-700'
    }`

  const inputCls = (err?: string) =>
    `border rounded px-2 py-1 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-500 ${err ? 'border-red-400' : 'border-slate-300'}`

  return (
    <>
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded border border-slate-200 w-full max-w-md mx-4">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
          <p className="text-xs font-semibold text-slate-700">設定</p>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xs">✕</button>
        </div>

        {/* タブ */}
        <div className="flex border-b border-slate-200 px-4">
          <button className={tabClass('db')} onClick={() => setTab('db')}>データベース</button>
          <button className={tabClass('email')} onClick={() => setTab('email')}>メール</button>
          <button className={tabClass('security')} onClick={() => setTab('security')}>セキュリティ</button>
          <button className={tabClass('apikey')} onClick={() => setTab('apikey')}>APIキー</button>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-400 text-center">読み込み中...</div>
        ) : (
          <div className="px-4 py-3">
            {/* フィードバック */}
            {saveMsg && <p className="text-xs text-emerald-700 mb-2">{saveMsg}</p>}
            {saveError && <p className="text-xs text-red-500 mb-2">{saveError}</p>}

            {/* DB タブ */}
            {tab === 'db' && (
              <div className="space-y-3">
                <form onSubmit={saveDb} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 w-28 text-right shrink-0">DBファイルパス</label>
                    <input
                      type="text"
                      value={dbPath}
                      onChange={(e) => setDbPath(e.target.value)}
                      className={inputCls()}
                    />
                  </div>
                  <div className="flex justify-end mt-2">
                    <button type="submit"
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors">
                      保存
                    </button>
                  </div>
                </form>
                <hr className="border-slate-100" />
                <form onSubmit={saveConfigDir} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 w-28 text-right shrink-0">設定保管庫</label>
                    <input
                      type="text"
                      value={configDir}
                      onChange={(e) => setConfigDir(e.target.value)}
                      className={inputCls()}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-28 shrink-0" />
                    <p className="text-xs text-slate-400">config.json の保存先フォルダ（Git管理外を推奨）</p>
                  </div>
                  <div className="flex justify-end mt-2">
                    <button type="submit"
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors">
                      保存
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* メール タブ */}
            {tab === 'email' && (
              <form onSubmit={saveSmtp} className="space-y-1.5">
                {[
                  { label: '宛先メール', value: emailAddr, set: setEmailAddr, type: 'email' },
                  { label: 'SMTPホスト', value: smtpHost, set: setSmtpHost },
                  { label: 'SMTPポート', value: smtpPort, set: setSmtpPort },
                  { label: 'SMTPユーザー', value: smtpUsername, set: setSmtpUsername },
                  { label: 'SMTPパスワード', value: smtpPassword, set: setSmtpPassword, type: 'password' },
                ].map(({ label, value, set, type }) => (
                  <div key={label} className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 w-28 text-right shrink-0">{label}</label>
                    <input
                      type={type ?? 'text'}
                      value={value}
                      onChange={(e) => set(e.target.value)}
                      className={inputCls()}
                    />
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 w-28 text-right shrink-0">TLS</label>
                  <input
                    type="checkbox"
                    checked={smtpUseTls}
                    onChange={(e) => setSmtpUseTls(e.target.checked)}
                  />
                </div>
                <div className="flex justify-end mt-2">
                  <button type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors">
                    保存
                  </button>
                </div>
              </form>
            )}

            {/* セキュリティ タブ */}
            {tab === 'security' && (
              <form onSubmit={saveSecurity} className="space-y-1.5">
                {[
                  { key: 'currentPassword', label: '現在のパスワード', value: currentPassword, set: setCurrentPassword },
                  { key: 'newPassword', label: '新パスワード', value: newPassword, set: setNewPassword },
                  { key: 'confirmPassword', label: '確認', value: confirmPassword, set: setConfirmPassword },
                ].map(({ key, label, value, set }) => (
                  <div key={key}>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-500 w-28 text-right shrink-0">{label}</label>
                      <input
                        type="password"
                        value={value}
                        onChange={(e) => { set(e.target.value); setSecErrors((s) => ({ ...s, [key]: '' })) }}
                        className={inputCls(secErrors[key])}
                      />
                    </div>
                    {secErrors[key] && (
                      <div className="flex gap-2 mt-0.5">
                        <div className="w-28 shrink-0" />
                        <p className="text-xs text-red-500">{secErrors[key]}</p>
                      </div>
                    )}
                  </div>
                ))}
                <div className="flex justify-end mt-2">
                  <button type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors">
                    変更
                  </button>
                </div>
              </form>
            )}

            {/* APIキー タブ */}
            {tab === 'apikey' && (
              <div className="space-y-2">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowCreateKeyForm((v) => !v)}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors"
                  >
                    + 新規APIキー生成
                  </button>
                </div>

                {/* 生成フォーム */}
                {showCreateKeyForm && (
                  <div className="border border-slate-200 rounded p-3 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-500 w-20 text-right shrink-0">名前 *</label>
                      <input
                        type="text"
                        value={newKeyName}
                        onChange={(e) => setNewKeyName(e.target.value)}
                        className={inputCls()}
                        placeholder="例: 自宅スクリプト"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-500 w-20 text-right shrink-0">スコープ</label>
                      <div className="flex gap-4">
                        {(['write', 'read'] as const).map((s) => (
                          <label key={s} className="flex items-center gap-1 text-xs cursor-pointer">
                            <input
                              type="radio"
                              name="scope"
                              value={s}
                              checked={newKeyScope === s}
                              onChange={() => setNewKeyScope(s)}
                            />
                            {s === 'write' ? '読み書き (write)' : '読み取りのみ (read)'}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-500 w-20 text-right shrink-0">有効期限</label>
                      <input
                        type="date"
                        value={newKeyExpiresAt}
                        onChange={(e) => setNewKeyExpiresAt(e.target.value)}
                        className="border border-slate-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      {newKeyExpiresAt && (
                        <button
                          type="button"
                          onClick={() => setNewKeyExpiresAt('')}
                          className="text-xs text-slate-400 hover:text-slate-600"
                        >
                          クリア
                        </button>
                      )}
                    </div>
                    <div className="flex justify-end gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => { setShowCreateKeyForm(false); setNewKeyName('') }}
                        className="border border-slate-300 text-xs rounded px-3 py-1 text-slate-600 hover:bg-slate-50"
                      >
                        キャンセル
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateKey}
                        disabled={!newKeyName.trim()}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs px-3 py-1 rounded transition-colors"
                      >
                        生成
                      </button>
                    </div>
                  </div>
                )}

                {/* キー一覧 */}
                {apiKeysLoading ? (
                  <p className="text-xs text-slate-400 text-center py-2">読み込み中...</p>
                ) : apiKeys.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-2">APIキーはまだありません</p>
                ) : (
                  <div className="border border-slate-200 rounded">
                    <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 px-3 py-1.5 bg-slate-50 rounded-t text-xs text-slate-400 border-b border-slate-200">
                      <span>名前</span>
                      <span>スコープ</span>
                      <span>最終使用</span>
                      <span />
                    </div>
                    {apiKeys.map((k) => (
                      <div
                        key={k.id}
                        className="grid grid-cols-[1fr_auto_auto_auto] gap-2 px-3 py-1.5 border-b border-slate-100 last:border-0 items-center"
                      >
                        <div>
                          <p className="text-xs text-slate-800">{k.name}</p>
                          <p className="text-xs text-slate-400">{k.key_prefix}…</p>
                        </div>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${
                          k.scope === 'write' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {k.scope}
                        </span>
                        <span className="text-xs text-slate-400">
                          {k.last_used_at
                            ? new Date(k.last_used_at + 'Z').toLocaleDateString('ja-JP')
                            : '未使用'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteKey(k.id)}
                          className="text-xs text-red-500 hover:text-red-700"
                        >
                          削除
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>

    {/* 生成済みAPIキー表示モーダル */}
    {createdKey && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50">
        <div className="bg-white rounded border border-slate-200 w-full max-w-sm mx-4 p-4">
          <p className="text-xs font-semibold text-amber-600 mb-3">
            ⚠ このキーは一度しか表示されません。必ずコピーしてください。
          </p>
          <div className="flex items-center gap-2 mb-4">
            <code className="text-xs bg-slate-100 rounded px-2 py-1.5 flex-1 break-all select-all">
              {createdKey}
            </code>
            <button
              type="button"
              onClick={() => copyToClipboard(createdKey)}
              className="shrink-0 border border-slate-300 text-xs rounded px-2 py-1 text-slate-600 hover:bg-slate-50"
            >
              {keyCopied ? '✓ コピー済み' : 'コピー'}
            </button>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCreatedKey(null)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors"
            >
              閉じる
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
