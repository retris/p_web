import { useEffect, useState } from 'react'
import type { Language } from '../i18n/index.ts'

export interface AddressMatch {
  label: string
  lat: number
  lon: number
}

export type AddressSearchState =
  | { status: 'idle' | 'loading' | 'failed' | 'limited' }
  | { status: 'ready'; matches: AddressMatch[] }

export const MIN_QUERY_LENGTH = 3
const DEBOUNCE_MS = 300
const IDLE: AddressSearchState = { status: 'idle' }

/** Suggestions for `query`. Pass an empty query to stop searching. */
export function useAddressSearch(query: string, language: Language, attempt: number): AddressSearchState {
  const text = query.trim()
  const key = text.length >= MIN_QUERY_LENGTH ? `${attempt}|${language}|${text}` : null
  const [result, setResult] = useState<{ key: string; state: AddressSearchState } | null>(null)

  useEffect(() => {
    if (key === null) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      let state: AddressSearchState
      try {
        // POST keeps the address out of URLs, and so out of access logs and history.
        const response = await fetch('/api/geocode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, language }),
          signal: controller.signal,
        })
        if (response.status === 429) state = { status: 'limited' }
        else if (!response.ok) state = { status: 'failed' }
        else {
          const { matches } = (await response.json()) as { matches: AddressMatch[] }
          state = { status: 'ready', matches }
        }
      } catch {
        state = { status: 'failed' }
      }
      if (!controller.signal.aborted) setResult({ key, state })
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, text, language])

  if (key === null) return IDLE
  return result?.key === key ? result.state : { status: 'loading' }
}
