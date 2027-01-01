import { useCallback, useEffect, useState } from 'react'
import { loadPharmacies, type PharmacyData } from '../lib/pharmacies.ts'

type GetHours = typeof import('../lib/hours.ts').getHours

export type DataState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; data: PharmacyData; getHours: GetHours }

export function usePharmacyData() {
  const [state, setState] = useState<DataState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    Promise.all([loadPharmacies(), import('../lib/hours.ts')]).then(
      ([data, { getHours }]) => current && setState({ status: 'ready', data, getHours }),
      () => current && setState({ status: 'failed' }),
    )
    return () => {
      current = false
    }
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])
  return { state, retry }
}
