import { useState, useCallback } from 'react'
import client from '../api/client'

export function useVaultSuggestions() {
  const [emails, setEmails] = useState<string[]>([])
  const [passwords, setPasswords] = useState<string[]>([])
  const [fieldLabels, setFieldLabels] = useState<string[]>([])
  const [customValues, setCustomValues] = useState<string[]>([])

  const fetchEmails = useCallback(async (q: string) => {
    if (!q) return
    const res = await client.get('/vault/suggestions/emails', { params: { q } })
    setEmails(res.data)
  }, [])

  const fetchPasswords = useCallback(async (q: string) => {
    if (!q) return
    const res = await client.get('/vault/suggestions/passwords', { params: { q } })
    setPasswords(res.data)
  }, [])

  const fetchFieldLabels = useCallback(async () => {
    const res = await client.get('/vault/suggestions/field-labels')
    setFieldLabels(res.data)
  }, [])

  const fetchCustomValues = useCallback(async (label: string, q: string) => {
    if (!label || !q) return
    const res = await client.get('/vault/suggestions/custom-values', {
      params: { label, q },
    })
    setCustomValues(res.data)
  }, [])

  return {
    emails,
    passwords,
    fieldLabels,
    customValues,
    fetchEmails,
    fetchPasswords,
    fetchFieldLabels,
    fetchCustomValues,
    setCustomValues,
  }
}
