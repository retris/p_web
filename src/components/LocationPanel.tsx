import { useEffect, useRef } from 'react'
import type { AddressMatch } from '../hooks/useAddressSearch.ts'
import type { LocationState } from '../hooks/useLocation.ts'
import { useLanguage } from '../i18n/index.ts'
import { AddressSearch } from './AddressSearch.tsx'
import { StatusMessage } from './StatusMessage.tsx'

interface Props {
  state: LocationState
  online: boolean
  onLocate: () => void
  onAddress: (match: AddressMatch) => void
}

export function LocationPanel({ state, online, onLocate, onAddress }: Props) {
  const { t } = useLanguage()
  const addressInput = useRef<HTMLInputElement>(null)
  const reason = state.status === 'failed' ? state.reason : null
  const canRetry = reason === 'unavailable' || reason === 'timeout'

  // Asking again can't help after a refusal, so move to the way forward.
  useEffect(() => {
    if (reason === 'denied' || reason === 'unsupported') addressInput.current?.focus()
  }, [reason])

  return (
    <section className="space-y-4 rounded-xl border border-line bg-white p-4 sm:p-5">
      <button
        type="button"
        className="btn-primary min-h-12 w-full text-lg"
        onClick={onLocate}
        aria-disabled={state.status === 'locating'}
      >
        {state.status === 'locating' ? t.locating : t.useLocation}
      </button>
      {reason && (
        <div role="alert">
          <StatusMessage action={canRetry ? { label: t.retry, onClick: onLocate } : undefined}>{t[reason]}</StatusMessage>
        </div>
      )}
      <AddressSearch input={addressInput} online={online} onSelect={onAddress} />
      <div className="text-sm text-soft">
        <p>{t.privacyShort}</p>
        <details className="mt-1">
          <summary className="inline-flex min-h-11 items-center font-semibold text-pine underline">{t.privacyTitle}</summary>
          <ul className="list-disc space-y-1 pl-5">
            <li>{t.privacyMap}</li>
            <li>{t.privacyAddress}</li>
            <li>{t.privacyDirections}</li>
          </ul>
        </details>
      </div>
    </section>
  )
}
