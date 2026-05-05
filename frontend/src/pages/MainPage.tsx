import { useState, useEffect, useRef } from 'react'
import Navbar from '../components/Navbar'
import ItemList from '../components/ItemList'
import ItemDetail from '../components/ItemDetail'
import ItemForm from '../components/ItemForm'
import SettingsModal from '../components/SettingsModal'
import { useVaultItems } from '../hooks/useVaultItems'
import { useTags } from '../hooks/useTags'
import type { VaultItem, VaultItemDetail } from '../hooks/useVaultItems'
import client from '../api/client'

interface Props {
  onLogout: () => void
}

export default function MainPage({ onLogout }: Props) {
  const {
    items,
    q,
    setQ,
    sort,
    setSort,
    selectedTag,
    setSelectedTag,
    fetchDetail,
    createItem,
    updateItem,
    deleteItem,
    incrementAccess,
  } = useVaultItems()

  const { tags, fetchTags } = useTags()

  useEffect(() => {
    fetchTags()
  }, [fetchTags])

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detail, setDetail] = useState<VaultItemDetail | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<VaultItemDetail | null>(null)
  const [showSettings, setShowSettings] = useState(false)

  const STORAGE_KEY = 'passvault.listWidth'
  const DEFAULT_WIDTH = 288
  const MIN_WIDTH = 180
  const MAX_WIDTH = 560

  function loadListWidth(): number {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return DEFAULT_WIDTH
    const n = parseInt(stored, 10)
    return isNaN(n) ? DEFAULT_WIDTH : Math.min(Math.max(n, MIN_WIDTH), MAX_WIDTH)
  }

  const [listWidth, setListWidth] = useState<number>(loadListWidth)
  const isDragging = useRef(false)

  function handleDividerMouseDown(e: React.MouseEvent) {
    e.preventDefault()
    isDragging.current = true
    const startX = e.clientX
    const startWidth = listWidth

    function onMouseMove(ev: MouseEvent) {
      const delta = ev.clientX - startX
      const next = Math.min(Math.max(startWidth + delta, MIN_WIDTH), MAX_WIDTH)
      setListWidth(next)
    }

    function onMouseUp(ev: MouseEvent) {
      isDragging.current = false
      const delta = ev.clientX - startX
      const next = Math.min(Math.max(startWidth + delta, MIN_WIDTH), MAX_WIDTH)
      localStorage.setItem(STORAGE_KEY, String(next))
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  async function handleSelectItem(item: VaultItem) {
    setSelectedId(item.id)
    const d = await fetchDetail(item.id)
    setDetail(d)
    await incrementAccess(item.id)
  }

  function handleNewItem() {
    setEditTarget(null)
    setShowForm(true)
  }

  function handleEditItem() {
    if (!detail) return
    setEditTarget(detail)
    setShowForm(true)
  }

  async function handleDeleteItem() {
    if (!detail) return
    if (!confirm(`「${detail.name}」を削除しますか？`)) return
    await deleteItem(detail.id)
    setSelectedId(null)
    setDetail(null)
    fetchTags()
  }

  async function handleSave(data: Omit<VaultItemDetail, 'id' | 'access_count' | 'created_at' | 'updated_at'>) {
    if (editTarget) {
      await updateItem(editTarget.id, data)
      const updated = await fetchDetail(editTarget.id)
      setDetail(updated)
    } else {
      const created = await createItem(data)
      setSelectedId(created.id)
      const d = await fetchDetail(created.id)
      setDetail(d)
    }
    setShowForm(false)
    setEditTarget(null)
    fetchTags()
  }

  async function handleLogout() {
    try {
      await client.post('/auth/logout')
    } finally {
      onLogout()
    }
  }

  return (
    <div className="bg-white min-h-screen">
      <Navbar onOpenSettings={() => setShowSettings(true)} onLogout={handleLogout} />
      <div className="flex pt-10 h-screen select-none">
        <ItemList
          items={items}
          selectedId={selectedId}
          q={q}
          sort={sort}
          tags={tags}
          selectedTag={selectedTag}
          onSelect={handleSelectItem}
          onSearch={setQ}
          onSortChange={setSort}
          onTagChange={setSelectedTag}
          onNewItem={handleNewItem}
          width={listWidth}
        />
        <div
          className="w-1 shrink-0 bg-slate-200 hover:bg-blue-400 cursor-col-resize transition-colors"
          onMouseDown={handleDividerMouseDown}
        />
        <ItemDetail
          item={detail}
          onEdit={handleEditItem}
          onDelete={handleDeleteItem}
        />
      </div>

      {showForm && (
        <ItemForm
          initial={editTarget}
          onSave={handleSave}
          onCancel={() => { setShowForm(false); setEditTarget(null) }}
        />
      )}

      {showSettings && (
        <SettingsModal onClose={() => setShowSettings(false)} />
      )}
    </div>
  )
}
