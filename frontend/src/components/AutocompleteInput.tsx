import { useState, useRef, useEffect, type KeyboardEvent } from 'react'

interface Props {
  value: string
  onChange: (v: string) => void
  suggestions: string[]
  onFetch?: (q: string) => void
  placeholder?: string
  className?: string
  type?: string
  maskSuggestions?: boolean
}

export default function AutocompleteInput({
  value,
  onChange,
  suggestions,
  onFetch,
  placeholder,
  className,
  type = 'text',
  maskSuggestions = false,
}: Props) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(-1)
  const ref = useRef<HTMLDivElement>(null)

  const filtered = suggestions.filter((s) =>
    s.toLowerCase().includes(value.toLowerCase())
  )

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function handleChange(v: string) {
    onChange(v)
    if (onFetch) onFetch(v)
    setOpen(true)
    setCursor(-1)
  }

  function handleFocus() {
    if (onFetch) onFetch(value)
    setOpen(true)
  }

  function handleKey(e: KeyboardEvent<HTMLInputElement>) {
    if (!open) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => Math.min(c + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => Math.max(c - 1, -1))
    } else if (e.key === 'Enter' && cursor >= 0) {
      e.preventDefault()
      onChange(filtered[cursor])
      setOpen(false)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const inputClass =
    className ??
    'border border-slate-300 rounded px-2 py-1 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-500'

  return (
    <div ref={ref} className="relative w-full">
      <input
        type={type}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={handleFocus}
        onKeyDown={handleKey}
        placeholder={placeholder}
        className={inputClass}
        autoComplete="off"
      />
      {open && filtered.length > 0 && (
        <ul className="absolute z-50 top-full left-0 right-0 bg-white border border-slate-200 rounded shadow text-xs max-h-40 overflow-y-auto">
          {filtered.map((s, i) => (
            <li
              key={s}
              onMouseDown={(e) => {
                e.preventDefault()
                onChange(s)
                setOpen(false)
              }}
              className={`px-2 py-1 cursor-pointer hover:bg-blue-50 ${
                i === cursor ? 'bg-blue-50' : ''
              }`}
            >
              {maskSuggestions ? '••••••••' : s}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
