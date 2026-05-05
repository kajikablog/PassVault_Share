import { useClipboard } from '../hooks/useClipboard'

interface Props {
  text: string
  className?: string
}

export default function CopyButton({ text, className }: Props) {
  const { copied, copy } = useClipboard()

  return (
    <button
      type="button"
      onClick={() => copy(text)}
      className={
        className ??
        'border border-slate-200 text-xs rounded px-2 py-0.5 text-slate-600 hover:bg-slate-50 shrink-0'
      }
    >
      {copied ? '✓' : 'コピー'}
    </button>
  )
}
