import { useState, useEffect, type FormEvent } from 'react'
import type { VaultItemDetail, CustomField } from '../hooks/useVaultItems'
import { useVaultSuggestions } from '../hooks/useVaultSuggestions'
import { useTags } from '../hooks/useTags'
import AutocompleteInput from './AutocompleteInput'
import TagInput from './TagInput'

interface Props {
  initial?: VaultItemDetail | null
  onSave: (data: Omit<VaultItemDetail, 'id' | 'access_count' | 'created_at' | 'updated_at'>) => Promise<void>
  onCancel: () => void
}

function generatePassword(length = 16): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*'
  const arr = new Uint8Array(length)
  crypto.getRandomValues(arr)
  return Array.from(arr).map((n) => chars[n % chars.length]).join('')
}

export default function ItemForm({ initial, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [email, setEmail] = useState(initial?.email ?? '')
  const [password, setPassword] = useState(initial?.password ?? '')
  const [memo, setMemo] = useState(initial?.memo ?? '')
  const [tags, setTags] = useState<string[]>(initial?.tags ?? [])
  const [customFields, setCustomFields] = useState<CustomField[]>(
    initial?.custom_fields ?? []
  )
  const [nameError, setNameError] = useState('')
  const [saving, setSaving] = useState(false)

  const { emails, passwords, fieldLabels, customValues, fetchEmails, fetchPasswords, fetchFieldLabels, fetchCustomValues } = useVaultSuggestions()
  const { tags: allTags, fetchTags } = useTags()

  useEffect(() => {
    fetchFieldLabels()
    fetchTags()
  }, [fetchFieldLabels, fetchTags])

  function addCustomField() {
    setCustomFields((prev) => [
      ...prev,
      { field_label: '', field_value: '', display_order: prev.length },
    ])
  }

  function removeCustomField(index: number) {
    setCustomFields((prev) => prev.filter((_, i) => i !== index).map((f, i) => ({ ...f, display_order: i })))
  }

  function updateCustomField(index: number, key: 'field_label' | 'field_value', value: string) {
    setCustomFields((prev) =>
      prev.map((f, i) => (i === index ? { ...f, [key]: value } : f))
    )
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setNameError('名前は必須です')
      return
    }
    setSaving(true)
    try {
      await onSave({ name, url, email, password, memo, tags, custom_fields: customFields })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel() }}
    >
      <div className="bg-white rounded border border-slate-200 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
          <p className="text-xs font-semibold text-slate-700">
            {initial ? '編集' : '新規追加'}
          </p>
          <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-600 text-xs">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="px-4 py-3">
          <div className="space-y-1.5">
            {/* 名前 */}
            <div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-500 w-24 text-right shrink-0">
                  名前<span className="text-red-400 ml-0.5">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => { setName(e.target.value); setNameError('') }}
                  className={`border rounded px-2 py-1 text-xs flex-1 focus:outline-none focus:ring-1 focus:ring-blue-500 ${nameError ? 'border-red-400' : 'border-slate-300'}`}
                />
              </div>
              {nameError && (
                <div className="flex gap-2 mt-0.5">
                  <div className="w-24 shrink-0" />
                  <p className="text-xs text-red-500">{nameError}</p>
                </div>
              )}
            </div>

            {/* URL */}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 w-24 text-right shrink-0">URL</label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="border border-slate-300 rounded px-2 py-1 text-xs flex-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* メール */}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 w-24 text-right shrink-0">メール</label>
              <AutocompleteInput
                value={email}
                onChange={setEmail}
                suggestions={emails}
                onFetch={fetchEmails}
                type="email"
              />
            </div>

            {/* パスワード */}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 w-24 text-right shrink-0">パスワード</label>
              <div className="flex flex-1 gap-1">
                <AutocompleteInput
                  value={password}
                  onChange={setPassword}
                  suggestions={passwords}
                  onFetch={fetchPasswords}
                  type="text"
                  maskSuggestions
                  className="border border-slate-300 rounded px-2 py-1 text-xs flex-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setPassword(generatePassword())}
                  className="border border-slate-200 text-xs rounded px-2 py-0.5 text-slate-600 hover:bg-slate-50 shrink-0"
                >
                  生成
                </button>
              </div>
            </div>

            {/* メモ */}
            <div className="flex items-start gap-2">
              <label className="text-xs text-slate-500 w-24 text-right shrink-0 pt-1">メモ</label>
              <textarea
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                rows={3}
                className="border border-slate-300 rounded px-2 py-1 text-xs flex-1 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
              />
            </div>

            {/* タグ */}
            <div className="flex items-start gap-2">
              <label className="text-xs text-slate-500 w-24 text-right shrink-0 pt-1">タグ</label>
              <TagInput
                value={tags}
                onChange={setTags}
                suggestions={allTags.map((t) => t.name)}
              />
            </div>
          </div>

          {/* カスタムフィールド */}
          <div className="mt-3 pt-3 border-t border-slate-200">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">追加フィールド</p>
            <div className="space-y-1.5">
              {customFields.map((cf, i) => (
                <div key={i} className="flex items-center gap-1">
                  <div className="flex-1">
                    <AutocompleteInput
                      value={cf.field_label}
                      onChange={(v) => updateCustomField(i, 'field_label', v)}
                      suggestions={fieldLabels}
                      onFetch={() => fetchFieldLabels()}
                      placeholder="ラベル"
                      className="border border-slate-300 rounded px-2 py-1 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex-1">
                    <AutocompleteInput
                      value={cf.field_value}
                      onChange={(v) => updateCustomField(i, 'field_value', v)}
                      suggestions={customValues}
                      onFetch={(q) => fetchCustomValues(cf.field_label, q)}
                      placeholder="値"
                      className="border border-slate-300 rounded px-2 py-1 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCustomField(i)}
                    className="border border-red-200 text-xs rounded px-1.5 py-0.5 text-red-500 hover:bg-red-50 shrink-0"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addCustomField}
              className="mt-1.5 text-xs text-blue-600 hover:underline"
            >
              + フィールドを追加
            </button>
          </div>

          {/* ボタン */}
          <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onCancel}
              className="border border-slate-200 text-xs rounded px-3 py-1 text-slate-600 hover:bg-slate-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded transition-colors disabled:opacity-50"
            >
              保存
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
