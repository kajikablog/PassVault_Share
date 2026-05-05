import { useState } from 'react'
import type { VaultItem } from '../hooks/useVaultItems'
import type { TagSummary } from '../hooks/useTags'

interface Props {
  items: VaultItem[]
  selectedId: number | null
  q: string
  sort: string
  tags: TagSummary[]
  selectedTag: string | null
  onSelect: (item: VaultItem) => void
  onSearch: (q: string) => void
  onSortChange: (s: 'access' | 'name_asc' | 'name_desc') => void
  onTagChange: (tag: string | null) => void
  onNewItem: () => void
  width: number
}

function getFaviconUrl(url?: string): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return `${u.protocol}//${u.hostname}/favicon.ico`
  } catch {
    return null
  }
}

export default function ItemList({
  items,
  selectedId,
  q,
  sort,
  tags,
  selectedTag,
  onSelect,
  onSearch,
  onSortChange,
  onTagChange,
  onNewItem,
  width,
}: Props) {
  const TAG_COLLAPSE_LIMIT = 5
  const [tagsExpanded, setTagsExpanded] = useState(false)
  const visibleTags = tagsExpanded ? tags : tags.slice(0, TAG_COLLAPSE_LIMIT)
  return (
    <div className="shrink-0 border-r border-slate-200 h-full flex flex-col" style={{ width: `${width}px` }}>
      {/* ツールバー */}
      <div className="flex flex-col gap-1 px-2 py-2 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <svg
              className="absolute left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={q}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="検索..."
              className="border border-slate-200 rounded pl-6 pr-2 py-0.5 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={onNewItem}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs rounded px-2 py-0.5 flex items-center gap-1 shrink-0"
          >
            <span>+</span>
            <span>新規</span>
          </button>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-xs text-slate-400 shrink-0">並び順:</span>
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as 'access' | 'name_asc' | 'name_desc')}
            className="border border-slate-200 rounded px-1 py-0.5 text-xs flex-1"
          >
            <option value="access">利用回数順</option>
            <option value="name_asc">A→Z</option>
            <option value="name_desc">Z→A</option>
          </select>
        </div>

        {/* タグフィルタ */}
        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-xs text-slate-400 shrink-0">タグ:</span>
            <button
              type="button"
              onClick={() => onTagChange(null)}
              className={`text-xs rounded px-1.5 py-0.5 border ${
                selectedTag === null
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              すべて
            </button>
            {visibleTags.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onTagChange(selectedTag === t.name ? null : t.name)}
                className={`text-xs rounded px-1.5 py-0.5 border ${
                  selectedTag === t.name
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t.name}
              </button>
            ))}
            {tags.length > TAG_COLLAPSE_LIMIT && (
              <button
                type="button"
                onClick={() => setTagsExpanded((v) => !v)}
                className="text-xs text-blue-600 hover:underline px-0.5"
              >
                {tagsExpanded ? '折りたたむ' : `+${tags.length - TAG_COLLAPSE_LIMIT}件`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* リスト */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {items.length === 0 ? (
          <p className="text-xs text-slate-400 p-3">アイテムがありません</p>
        ) : (
          items.map((item) => {
            const favicon = getFaviconUrl(item.url)
            const isSelected = item.id === selectedId
            return (
              <div
                key={item.id}
                onClick={() => onSelect(item)}
                className={`flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-blue-50/30 ${
                  isSelected
                    ? 'bg-blue-50 border-l-2 border-l-blue-600'
                    : 'border-l-2 border-l-transparent'
                }`}
              >
                {favicon ? (
                  <img
                    src={favicon}
                    alt=""
                    onError={(e) => { e.currentTarget.style.display = 'none' }}
                    className="w-4 h-4 shrink-0"
                  />
                ) : (
                  <span className="w-4 h-4 shrink-0 text-slate-300 text-xs flex items-center justify-center">
                    🔒
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-xs text-slate-800 font-medium truncate">{item.name}</p>
                  {item.url && (
                    <p className="text-xs text-slate-400 truncate">{item.url}</p>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
