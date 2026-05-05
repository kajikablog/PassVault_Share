import { useState, useCallback } from 'react'
import client from '../api/client'

export interface TagSummary {
  id: number
  name: string
  item_count: number
}

export function useTags() {
  const [tags, setTags] = useState<TagSummary[]>([])

  const fetchTags = useCallback(async () => {
    const res = await client.get<TagSummary[]>('/vault/tags')
    setTags(res.data)
  }, [])

  return { tags, fetchTags }
}
