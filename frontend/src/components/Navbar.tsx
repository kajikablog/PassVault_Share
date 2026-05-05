interface Props {
  onOpenSettings: () => void
  onLogout: () => void
}

export default function Navbar({ onOpenSettings, onLogout }: Props) {
  return (
    <nav className="fixed top-0 inset-x-0 z-40 bg-white border-b border-slate-200 flex items-center px-4 h-10">
      <span className="text-sm font-semibold text-slate-900 select-none">PassVault</span>
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSettings}
          className="border border-slate-200 text-xs rounded px-2 py-0.5 text-slate-600 hover:bg-slate-50"
        >
          設定
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="border border-slate-200 text-xs rounded px-2 py-0.5 text-slate-600 hover:bg-slate-50"
        >
          ログアウト
        </button>
      </div>
    </nav>
  )
}
