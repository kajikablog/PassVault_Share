import { useState, useRef, useEffect, type KeyboardEvent } from 'react'

interface Props {
  value: string[]
  onChange: (tags: string[]) => void
  suggestions?: string[]
}

export default function TagInput({ value, onChange, suggestions = [] }: Props) {
  const [input, setInput] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = suggestions.filter(
    (s) => s.includes(input.toLowerCase()) && !value.includes(s)
  )

  function addTag(name: string) {
    const normalized = name.trim().toLowerCase()
    if (!normalized || value.includes(normalized)) return
    onChange([...value, normalized])
    setInput('')
    setShowSuggestions(false)
  }

  function removeTag(tag: string) {
    onChange(value.filter((t) => t !== tag))
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if ((e.key === 'Enter' || e.key === ',') && input.trim()) {
      e.preventDefault()
      addTag(input)
    } else if (e.key === 'Backspace' && !input && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  // 外側クリックでサジェスト閉じる
  const containerRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div ref={containerRef} className="relative flex-1">
      <div
        className="flex flex-wrap items-center gap-1 border border-slate-300 rounded px-2 py-1 min-h-[28px] cursor-text"
        onClick={() => inputRef.current?.focus()}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-0.5 bg-blue-50 text-blue-700 text-xs rounded px-1.5 py-0.5 border border-blue-200"
          >
            {tag}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); removeTag(tag) }}
              className="text-blue-400 hover:text-blue-600 leading-none"
            >
              ✕
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => { setInput(e.target.value); setShowSuggestions(true) }}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowSuggestions(true)}
          placeholder={value.length === 0 ? 'タグを入力...' : ''}
          className="flex-1 min-w-[80px] text-xs outline-none bg-transparent"
        />
      </div>

      {showSuggestions && filtered.length > 0 && (
        <ul className="absolute z-10 left-0 right-0 mt-0.5 bg-white border border-slate-200 rounded shadow-sm max-h-36 overflow-y-auto">
          {filtered.map((s) => (
            <li
              key={s}
              onMouseDown={(e) => { e.preventDefault(); addTag(s) }}
              className="px-3 py-1 text-xs text-slate-700 hover:bg-blue-50 cursor-pointer"
            >
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
