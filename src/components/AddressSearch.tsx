import { useId, useState, type KeyboardEvent, type RefObject } from 'react'
import { useAddressSearch, type AddressMatch } from '../hooks/useAddressSearch.ts'
import { useLanguage } from '../i18n/index.ts'
import { StatusMessage } from './StatusMessage.tsx'

interface Props {
  input: RefObject<HTMLInputElement | null>
  online: boolean
  onSelect: (match: AddressMatch) => void
}

/** ARIA combobox: focus stays in the input and the active option is referenced by id. */
export function AddressSearch({ input, online, onSelect }: Props) {
  const { t, language } = useLanguage()
  const id = useId()
  const [text, setText] = useState('')
  const [searching, setSearching] = useState(false)
  const [active, setActive] = useState(-1)
  const [attempt, setAttempt] = useState(0)
  const search = useAddressSearch(searching && online ? text : '', language, attempt)
  const matches = search.status === 'ready' ? search.matches : []
  const open = matches.length > 0

  const choose = (match: AddressMatch) => {
    setText(match.label)
    setSearching(false)
    setActive(-1)
    onSelect(match)
  }

  const retry = () => {
    input.current?.focus()
    setAttempt((n) => n + 1)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setSearching(false)
      setActive(-1)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setSearching(true)
        return
      }
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i === -1 && step === -1 ? matches.length - 1 : (i + step + matches.length) % matches.length))
    } else if (event.key === 'Enter') {
      const match = matches[Math.max(active, 0)]
      if (match) choose(match)
      else setSearching(true)
    }
  }

  const status = !online
    ? t.addressOffline
    : search.status === 'loading'
      ? t.addressSearching
      : search.status === 'ready'
        ? open
          ? t.addressCount(matches.length)
          : t.addressEmpty
        : ''

  return (
    <div
      // Covers the retry button too, so pressing it doesn't dismiss the error first.
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setSearching(false)
      }}
    >
      <label htmlFor={`${id}-input`} className="mb-1 block font-semibold">
        {t.addressLabel}
      </label>
      <div className="relative">
        <input
          ref={input}
          id={`${id}-input`}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          placeholder={t.addressPlaceholder}
          disabled={!online}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
          aria-describedby={`${id}-status`}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setSearching(true)
            setActive(-1)
          }}
          onKeyDown={onKeyDown}
          className="min-h-12 w-full rounded-lg border border-soft bg-white px-3 placeholder:text-soft disabled:bg-page"
        />
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={t.addressLabel}
          hidden={!open}
          className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-line bg-white shadow-lg"
        >
          {matches.map((match, i) => (
            <li
              key={`${match.label}|${match.lat}|${match.lon}`}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              // Keep focus in the input so blur does not close the list first.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(match)}
              className="flex min-h-11 cursor-pointer items-center px-3 py-2 hover:bg-mint aria-selected:bg-mint"
            >
              {match.label}
            </li>
          ))}
        </ul>
      </div>
      <p id={`${id}-status`} role="status" className={open ? 'sr-only' : 'mt-1 text-sm text-soft empty:hidden'}>
        {status}
      </p>
      {(search.status === 'failed' || search.status === 'limited') && (
        <div role="alert" className="mt-2">
          <StatusMessage action={{ label: t.retry, onClick: retry }}>
            {search.status === 'limited' ? t.addressLimited : t.addressFailed}
          </StatusMessage>
        </div>
      )}
    </div>
  )
}
