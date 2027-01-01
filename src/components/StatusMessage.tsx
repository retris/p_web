import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  action?: { label: string; onClick: () => void }
}

export function StatusMessage({ children, action }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-sun px-4 py-3 text-ink">
      <p className="min-w-0 flex-1 basis-56">{children}</p>
      {action && (
        <button type="button" className="btn-secondary" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  )
}
