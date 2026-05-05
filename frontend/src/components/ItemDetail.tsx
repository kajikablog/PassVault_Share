import { useState } from 'react'
import type { VaultItemDetail } from '../hooks/useVaultItems'
import CopyButton from './CopyButton'

interface Props {
  item: VaultItemDetail | null
  onEdit: () => void
  onDelete: () => void
}

export default function ItemDetail({ item, onEdit, onDelete }: Props) {
  const [showPassword, setShowPassword] = useState(false)

  if (!item) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-xs text-slate-400">アイテムを選択してください</p>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto p-4">
      {/* ヘッダー */}
      <div className="flex items-center justify-between border-b border-slate-300 py-2 mb-3">
        <p className="text-sm font-semibold text-slate-900">{item.name}</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onEdit}
            className="border border-slate-200 text-xs rounded px-2 py-0.5 text-slate-600 hover:bg-slate-50"
          >
            編集
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="border border-red-200 text-xs rounded px-2 py-0.5 text-red-500 hover:bg-red-50"
          >
            削除
          </button>
        </div>
      </div>

      {/* デフォルトフィールド */}
      <div className="divide-y divide-slate-100">
        {/* 名前 */}
        <div className="flex items-center gap-2 py-1.5">
          <span className="text-xs text-slate-400 w-24 shrink-0">名前</span>
          <span className="text-xs text-slate-800 flex-1 truncate">{item.name}</span>
          <CopyButton text={item.name} />
        </div>

        {/* URL */}
        {item.url && (
          <div className="flex items-center gap-2 py-1.5">
            <span className="text-xs text-slate-400 w-24 shrink-0">URL</span>
            <span className="text-xs text-slate-800 flex-1 truncate">{item.url}</span>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline text-xs shrink-0"
            >
              サイトへ
            </a>
            <CopyButton text={item.url} />
          </div>
        )}

        {/* メール */}
        {item.email && (
          <div className="flex items-center gap-2 py-1.5">
            <span className="text-xs text-slate-400 w-24 shrink-0">メール</span>
            <span className="text-xs text-slate-800 flex-1 truncate">{item.email}</span>
            <CopyButton text={item.email} />
          </div>
        )}

        {/* パスワード */}
        {item.password !== undefined && item.password !== null && (
          <div className="flex items-center gap-2 py-1.5">
            <span className="text-xs text-slate-400 w-24 shrink-0">パスワード</span>
            <span className="text-xs text-slate-800 flex-1 font-mono">
              {showPassword ? item.password : '••••••••••••'}
            </span>
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="border border-slate-200 text-xs rounded px-2 py-0.5 text-slate-600 hover:bg-slate-50 shrink-0"
            >
              {showPassword ? '非表示' : '表示'}
            </button>
            <CopyButton text={item.password} />
          </div>
        )}

        {/* メモ */}
        {item.memo && (
          <div className="flex items-start gap-2 py-1.5">
            <span className="text-xs text-slate-400 w-24 shrink-0 pt-0.5">メモ</span>
            <span className="text-xs text-slate-800 flex-1 whitespace-pre-wrap break-all">
              {item.memo}
            </span>
            <CopyButton text={item.memo} />
          </div>
        )}

        {/* タグ */}
        {item.tags && item.tags.length > 0 && (
          <div className="flex items-center gap-2 py-1.5">
            <span className="text-xs text-slate-400 w-24 shrink-0">タグ</span>
            <div className="flex flex-wrap gap-1 flex-1">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center bg-slate-100 text-slate-600 text-xs rounded px-1.5 py-0.5"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* カスタムフィールド */}
      {item.custom_fields.length > 0 && (
        <>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mt-3 mb-1">
            追加フィールド
          </p>
          <div className="divide-y divide-slate-100">
            {item.custom_fields.map((cf) => (
              <div key={cf.id ?? cf.field_label} className="flex items-center gap-2 py-1.5">
                <span className="text-xs text-slate-400 w-24 shrink-0">{cf.field_label}</span>
                <span className="text-xs text-slate-800 flex-1 truncate">{cf.field_value}</span>
                <CopyButton text={cf.field_value} />
              </div>
            ))}
          </div>
        </>
      )}

      {/* 日時情報 */}
      <div className="mt-4 pt-3 border-t border-slate-100">
        <div className="flex items-center gap-2 py-0.5">
          <span className="text-xs text-slate-400 w-24 shrink-0">作成日時</span>
          <span className="text-xs text-slate-400">
            {new Date(item.created_at).toLocaleString('ja-JP')}
          </span>
        </div>
        <div className="flex items-center gap-2 py-0.5">
          <span className="text-xs text-slate-400 w-24 shrink-0">更新日時</span>
          <span className="text-xs text-slate-400">
            {new Date(item.updated_at).toLocaleString('ja-JP')}
          </span>
        </div>
        <div className="flex items-center gap-2 py-0.5">
          <span className="text-xs text-slate-400 w-24 shrink-0">利用回数</span>
          <span className="text-xs text-slate-400">{item.access_count}</span>
        </div>
      </div>
    </div>
  )
}
