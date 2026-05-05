import { useState, useEffect, useCallback } from 'react'
import client from '../api/client'

export interface VaultItem {
  id: number
  name: string
  url?: string
  email?: string
  memo?: string
  tags: string[]
  access_count: number
  created_at: string
  updated_at: string
}

export interface CustomField {
  id?: number
  field_label: string
  field_value: string
  display_order: number
}

export interface VaultItemDetail extends VaultItem {
  password?: string
  custom_fields: CustomField[]
}

type SortType = 'access' | 'name_asc' | 'name_desc'

export function useVaultItems() {
  const [items, setItems] = useState<VaultItem[]>([])
  const [loading, setLoading] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortType>('access')
  const [selectedTag, setSelectedTag] = useState<string | null>(null)

  const fetch = useCallback(async (query: string, sortBy: SortType, tag: string | null) => {
    setLoading(true)
    try {
      const res = await client.get('/vault/items', {
        params: { q: query || undefined, sort: sortBy, tag: tag || undefined },
      })
      setItems(res.data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetch(q, sort, selectedTag)
  }, [q, sort, selectedTag, fetch])

  async function fetchDetail(id: number): Promise<VaultItemDetail> {
    const res = await client.get(`/vault/items/${id}`)
    return res.data
  }

  async function createItem(data: Omit<VaultItemDetail, 'id' | 'access_count' | 'created_at' | 'updated_at'>) {
    const res = await client.post('/vault/items', data)
    await fetch(q, sort, selectedTag)
    return res.data
  }

  async function updateItem(id: number, data: Omit<VaultItemDetail, 'id' | 'access_count' | 'created_at' | 'updated_at'>) {
    const res = await client.put(`/vault/items/${id}`, data)
    await fetch(q, sort, selectedTag)
    return res.data
  }

  async function deleteItem(id: number) {
    await client.delete(`/vault/items/${id}`)
    await fetch(q, sort, selectedTag)
  }

  async function incrementAccess(id: number) {
    await client.put(`/vault/items/${id}/access`)
  }

  return {
    items,
    loading,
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
    refresh: () => fetch(q, sort, selectedTag),
  }
}
