import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface ClearableFieldProps {
  hasValue: boolean
  label: string
  onClear: () => void
  children: ReactNode
}

export function ClearableField({
  hasValue,
  label,
  onClear,
  children,
}: ClearableFieldProps) {
  return (
    <div className="relative">
      {children}
      {hasValue && (
        <button
          type="button"
          aria-label="Limpar campo"
          title={`Limpar ${label}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClear}
          className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-[#F6F2EA] hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-[#E95D13]"
        >
          <X
            strokeWidth={2}
            absoluteStrokeWidth
            className="h-3.5 w-3.5"
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  )
}
